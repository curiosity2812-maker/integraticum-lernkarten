import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const beforeRef='9fbc5032ea480c8f0893b5f47bf2914288e0fac2^';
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
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/before/'||path==='/after/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(versions[path.split('/')[1]]);}
 const file=resolve(root,path.replace(/^\/(?:before|after)\//,'').replace(/^\/+/,''));
 if(!file.startsWith(root+sep)){res.statusCode=403;return res.end();}
 try{const ext=file.split('.').at(-1);res.setHeader('Content-Type',({json:'application/json',css:'text/css',svg:'image/svg+xml',png:'image/png',ico:'image/x-icon',webmanifest:'application/manifest+json'})[ext]||'application/octet-stream');res.end(readFileSync(file));}catch{res.statusCode=404;res.end();}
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
  const catalog=await p.evaluate(async()=>{const bytes=new TextEncoder().encode(JSON.stringify(CATALOG));const hash=await crypto.subtle.digest('SHA-256',bytes);const identity=CATALOG.map(w=>[w.id,w.level,w.a1Reviewed,w.a2Reviewed,w.b1Reviewed]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));const identityHash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(identity)));return {total:CATALOG.length,visible:window.integraticumDictionaryCount,ids:new Set(CATALOG.map(w=>w.id)).size,identityHash:Array.from(new Uint8Array(identityHash),b=>b.toString(16).padStart(2,'0')).join(''),contentHash:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')};});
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
 // The historical performance baseline predates reviewed linguistic corrections.
 const {contentHash:beforeHash,...beforeIdentity}=before.catalog;
 const {contentHash:afterHash,...afterIdentity}=after.catalog;
 assert.deepEqual(afterIdentity,beforeIdentity,'Catalog counts, exact IDs and reviewed level metadata must remain equal');
 assert.equal(after.catalog.ids,after.catalog.total,'Catalog IDs must be unique');
 // Pin both known fingerprints from regression run 152; do not silently accept new content changes.
 assert.equal(beforeHash,'d091fb13bef6fb86bbdea57e6f452129d4be52512a52053bf7960176efa59277','Historical catalog fingerprint changed');
 assert.equal(afterHash,'7677bac79ef6ff53173dcb6acd19bd727f1bd0e03c64ca253237faa850793cd7','Updated catalog fingerprint changed; review catalog differences before refreshing fingerprint');
 console.log('PERFORMANCE_COMPARISON '+JSON.stringify({baseline:beforeRef,before,after}));
}finally{server.close();}
