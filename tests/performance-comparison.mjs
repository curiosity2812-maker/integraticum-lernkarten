import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const beforeRef='65d16a2dac22e6e1781cfdc0756afb538f8b9de9'; // Published update 19: same corrected dictionary as update 20.
const original=execFileSync('git',['show',beforeRef+':index.html'],{encoding:'utf8',maxBuffer:4*1024*1024});
const optimized=readFileSync('index.html','utf8');
const instruments=['getDoc','getDocFromServer','getDocs','getDocsFromServer','setDoc','updateDoc','addDoc','deleteDoc','runTransaction','onSnapshot'];
function instrument(source){
 let html=source.replace("projectId:'integraticum'","projectId:'demo-integraticum'").replace("import {getAuth,","import {connectAuthEmulator,getAuth,").replace("import {getFirestore,","import {connectFirestoreEmulator,getFirestore,").replace("auth.languageCode=uiLanguage;","connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8080);auth.languageCode=uiLanguage;");
 assert.ok(html.includes("projectId:'demo-integraticum'")&&html.includes("connectAuthEmulator(auth,'http://127.0.0.1:9099'")&&html.includes("connectFirestoreEmulator(db,'127.0.0.1',8080)"),'Emulator injection required');
 const marker="import {connectFirestoreEmulator,getFirestore,";
 const a=html.indexOf(marker),b=html.indexOf(';',a)+1;
 assert.ok(a>=0&&b>a);
 let line=html.slice(a,b);
 for(const name of instruments){const regex=new RegExp('\\b'+name+'\\b');assert.ok(regex.test(line),'Missing SDK import '+name);line=line.replace(regex,name+' as raw_'+name);}
 const wrapper=
 'const bench=window.__bench={calls:{},txReads:{},txWrites:{},activeListeners:0};'+
 'const bump=(o,k)=>o[k]=(o[k]||0)+1;'+
 instruments.filter(n=>!['runTransaction','onSnapshot'].includes(n)).map(n=>'const '+n+'=(...args)=>{bump(bench.calls,"'+n+'");return raw_'+n+'(...args);};').join('')+
 'const runTransaction=(db,fn,...rest)=>{bump(bench.calls,"runTransaction");return raw_runTransaction(db,tx=>fn(new Proxy(tx,{get(target,key){const value=target[key];if(typeof value!=="function")return value;return (...args)=>{if(key==="get")bump(bench.txReads,args[0]?.path?.replace(/[^/]+$/,"*")||"unknown");if(["set","update","delete"].includes(key))bump(bench.txWrites,args[0]?.path?.replace(/[^/]+$/,"*")||"unknown");return value.apply(target,args);};}})),...rest);};'+
 'const onSnapshot=(...args)=>{bump(bench.calls,"onSnapshot");const stop=raw_onSnapshot(...args);bench.activeListeners++;let active=true;return ()=>{if(active){active=false;bench.activeListeners--;}return stop();};};';
 return html.slice(0,a)+line+'\n'+wrapper+html.slice(b);
}
const versions={before:instrument(original),after:instrument(optimized)};
const root=resolve('.');
const primaryManifest=JSON.parse(readFileSync('data/integraticum_dictionary_cards_unverified.json','utf8'));
const originalLegacy=JSON.stringify(primaryManifest.files.flatMap(file=>JSON.parse(readFileSync('data/'+file,'utf8'))).map(({legacy_review,...row})=>row));
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/before/data/integraticum_dictionary_cards_unverified.json'){res.setHeader('Content-Type','application/json');return res.end(originalLegacy);}
 if(path==='/before/'||path==='/after/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(versions[path.split('/')[1]]);}
 const file=resolve(root,path.replace(/^\/(?:before|after)\//,'').replace(/^\/+/,''));
 if(!file.startsWith(root+sep)){res.statusCode=403;return res.end();}
 try{const ext=file.split('.').at(-1);res.setHeader('Content-Type',({js:'application/javascript; charset=utf-8',json:'application/json',css:'text/css',svg:'image/svg+xml',png:'image/png',ico:'image/x-icon',webmanifest:'application/manifest+json'})[ext]||'application/octet-stream');res.end(readFileSync(file));}catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(8766,'127.0.0.1',r));
const delta=(a,b)=>Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].map(k=>[k,(b[k]||0)-(a[k]||0)]));
async function measure(version){
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext();
  const p=await context.newPage();
  const cdp=await context.newCDPSession(p);
  let transport=0;
  p.on('request',r=>{const url=r.url();if(url.includes('127.0.0.1:8080')||url.includes('localhost:8080'))transport++;});
  const start=performance.now();
  await p.goto('http://127.0.0.1:8766/'+version+'/');
  await p.waitForFunction(()=>window.integraticumAuthReady&&window.integraticumFullCatalog==='ready',{},{timeout:120000});
  const startupMs=Math.round(performance.now()-start);
  const catalog=await p.evaluate(async()=>{
   const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))),b=>b.toString(16).padStart(2,'0')).join('');
   const identity=cards=>cards.map(w=>[w.id,w.level,w.a1Reviewed,w.a2Reviewed,w.b1Reviewed,w.level_verified,w.dictionary_duplicate]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
   const payment=CATALOG.filter(w=>w.id==='b1-zahlung-payment');
   if(payment.length!==1)throw Error('Expected one payment card');
   // Both versions load the same current JSON assets. Only this documented CEFR
   // correction is permitted to differ from the historical runtime.
   const normalized=CATALOG.map(w=>w.id==='b1-zahlung-payment'?{...w,level:'',level_verified:false}:w);
   const stable=cards=>[...cards].sort((a,b)=>String(a.id).localeCompare(String(b.id)));
   return {total:CATALOG.length,visible:window.integraticumDictionaryCount,ids:new Set(CATALOG.map(w=>w.id)).size,
    payment:{id:payment[0].id,de:payment[0].de,level:payment[0].level,verified:payment[0].level_verified},
    identityHash:await sha(identity(CATALOG)),contentHash:await sha(stable(CATALOG)),
    normalizedIdentityHash:await sha(identity(normalized)),normalizedContentHash:await sha(stable(normalized))};
  });
  await p.evaluate(()=>go('account'));
  await p.locator('#authEmail').fill('bench-'+version+'-'+randomUUID()+'@example.test');
  await p.locator('#authPassword').fill('Test-only-123');
  await p.getByRole('button',{name:'Зарегистрироваться',exact:true}).click();
  await p.waitForFunction(()=>!!window.integraticumUser&&window.integraticumWorkspace?.ready(),{},{timeout:60000});
  await p.evaluate(async()=>{await window.integraticumCourse.reload();});
  await p.evaluate(()=>{startSession([CATALOG.find(w=>w.a1Reviewed).id],'recall');finishRecall(true);endSession();});
  await p.waitForFunction(()=>Object.entries(window.__bench.txReads).some(([k,v])=>k.startsWith('learningActivity/')&&v>0),{},{timeout:60000});
  await p.waitForTimeout(2000);
  const first=await p.evaluate(()=>structuredClone(window.__bench));
  const transportStart=transport;
  for(let i=0;i<3;i++){await p.evaluate(async()=>{await window.integraticumCourse.reload();});await p.waitForTimeout(1200);}
  const last=await p.evaluate(()=>structuredClone(window.__bench));
  const reloads={sdkCalls:delta(first.calls,last.calls),transactionReads:delta(first.txReads,last.txReads),transactionWrites:delta(first.txWrites,last.txWrites),activeListenersBefore:first.activeListeners,activeListenersAfter:last.activeListeners,httpTransportRequests:transport-transportStart};
  await p.evaluate(()=>{go('library');go('home');go('plan');go('home');});
  async function heap(){await cdp.send('HeapProfiler.collectGarbage');const h=await cdp.send('Runtime.getHeapUsage');const d=await cdp.send('Memory.getDOMCounters');return {heapBytes:h.usedSize,documents:d.documents,nodes:d.nodes,jsEventListeners:d.jsEventListeners};}
  const memory=[await heap()],cycleMs=[];
  for(let batch=0;batch<3;batch++){
   const elapsed=await p.evaluate(()=>{const t=performance.now();for(let i=0;i<10;i++){go('library');go('plan');go('home');}return performance.now()-t;});
   cycleMs.push(Math.round(elapsed));memory.push(await heap());
  }
  await p.evaluate(()=>go('library'));
  const searchMs=await p.evaluate(()=>{const saved={...filter},t=performance.now();try{for(let i=0;i<5;i++)for(const q of ['Haus','schön','Straße','дом','']){filter={q,level:'all',topic:'all',part:'all',ch:false};dictionaryResults();}return performance.now()-t;}finally{filter=saved;}});
  const searchHeap=await heap();await p.evaluate(()=>go('home'));const postSearchHeap=await heap();
  return {startupMs,catalog,reloads,memory,cycleMs,searchMs:Math.round(searchMs),searchHeap,postSearchHeap};
 }finally{await browser.close();}
}
try{
 const before=await measure('before'),after=await measure('after');
 // This is a comparison of two runtimes with identical current JSON assets,
 // not a comparison against stale content fingerprints from an older dataset.
 const a=before.catalog,b=after.catalog;
 for(const k of ['total','visible','ids'])assert.equal(b[k],a[k],'Catalog '+k+' changed');
 assert.equal(a.ids,a.total,'Historical catalog IDs must be unique');
 assert.equal(b.ids,b.total,'Updated catalog IDs must be unique');
 assert.deepEqual(a.payment,{id:'b1-zahlung-payment',de:'die Zahlung',level:'A2',verified:true},'Unexpected update 19 CEFR classification');
 assert.deepEqual(b.payment,a.payment,'CEFR classification changed');
 assert.equal(b.identityHash,a.identityHash,'Catalog IDs or reviewed metadata changed');
 assert.equal(b.contentHash,a.contentHash,'Catalog content changed');
 console.log('PERFORMANCE_COMPARISON '+JSON.stringify({baseline:beforeRef,before,after}));
}finally{server.close();}
