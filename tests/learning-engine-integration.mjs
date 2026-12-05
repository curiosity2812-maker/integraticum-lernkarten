import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
function extract(s){
 const start=s.indexOf('function reviewedCatalogLevel(');
 const iconStart=s.indexOf('function uiIcon(id) {'),iconEnd=s.indexOf('\nfunction closeMenu(',iconStart);
 return s.slice(iconStart,iconEnd)+'\n'+s.slice(s.indexOf('const exerciseRegistry='),s.indexOf('function reviewView('))+'\n'+s.slice(start,s.indexOf('\n  }',start)+4)+'\n'+s.slice(s.indexOf('function resumeLearning('),s.indexOf('function unifiedLearningSets('));
}
const lists=["data/integraticum_a1_reviewed.json","data/integraticum_a2_reviewed.json","data/b1_catalog/cards_01.json","data/b1_catalog/cards_02.json","data/b1_catalog/cards_03.json","data/b1_catalog/cards_04.json","data/b1_catalog/cards_05.json","data/b1_catalog/cards_06.json","data/b1_catalog/cards_07.json","data/b1_catalog/cards_08.json","data/b1_catalog/cards_09.json","data/b1_catalog/cards_10.json","data/b1_catalog/cards_11.json"].map(p=>JSON.parse(read(p)));
const bank=JSON.parse(read('data/context_training/reviewed.json'));
const run=new Function('lists','bank',extract(read('index.html'))+'\n'+"\nconst pool=lists.flatMap((rows,i)=>rows.map(w=>({...w,part:({adjective:'adj',adverb:'adv',conjunction:'conj',expression:'phrase'})[w.part]||w.part,official:true,level:i<2?w.level:reviewedCatalogLevel(w),level_verified:i<2||!!reviewedCatalogLevel(w),a1Reviewed:i===0,a2Reviewed:i===1,b1Reviewed:i>=2,dictionary_duplicate:!!w.combined_into,ru:w.translations_ru.join('; '),uk:w.uk||''}))).filter(reviewedLexeme);\nconst byId=new Map(pool.map(w=>[w.id,w]));let data,session,answer,revealed,feedback,learningSetup,page,uiLanguage,cloud,alerts,stored,seq=0,checks=0;\nconst window={integraticumAuthReady:true,speechSynthesis:{},integraticumSpeakText:()=>{},integraticumCloud:{record(h){cloud.push(JSON.parse(JSON.stringify(h)))}}};\nconst SpeechSynthesisUtterance=function(){};const crypto={randomUUID:()=>String(++seq)};\nconst structuredClone=x=>JSON.parse(JSON.stringify(x));\nconst uiText=(ru,de)=>uiLanguage==='de'?de:ru;\nconst e=x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;').replace(/'/g,'&#39;');\nconst word=id=>byId.get(id),allWords=()=>pool,rec=id=>data.records[id],translation=w=>lexicalTranslation(w,data.lang);\nconst grammarSupportHtml=()=>'',btn=(label,fn)=>'<button onclick=\"'+fn+'\">'+label+'</button>';\nconst render=()=>session?sessionView():'',go=p=>{page=p;render()},save=()=>{stored=JSON.stringify(data)},alert=m=>alerts.push(m),showNotice=m=>alerts.push(m),confirm=()=>true;\nconst assert=(ok,msg)=>{if(!ok)throw Error(msg);checks++};\nfunction reset(lang='ru',ui='ru'){data={history:[],records:{},writing:'yes',lang,learningSessions:[]};session=null;answer='';revealed=false;feedback=null;cloud=[];alerts=[];stored='';uiLanguage=ui;page='plan'}\nconst modes=Object.values(exerciseRegistry).filter(x=>x.enabled).map(x=>x.id);\nconst indexedPool=prepareLexicalPool([...pool]);\nfor(const w of pool){assert(JSON.stringify(lexicalSame(indexedPool,w.de).map(x=>x.id))===JSON.stringify(lexicalSame(pool,w.de).map(x=>x.id)),'indexed homographs '+w.id);if(w.part==='noun'){const stem=w.de.replace(/^(der|die|das) /,'');assert(JSON.stringify(lexicalNouns(indexedPool,stem).map(x=>x.id))===JSON.stringify(lexicalNouns(pool,stem).map(x=>x.id)),'indexed noun '+w.id);}}\ncontextTrainingRows=bank;\nconst sample={};for(const mode of modes){sample[mode]=isLexicalMode(mode)?pool.find(w=>lexicalQuestion(mode,w,pool,'ru',()=>0.3)):pool.find(w=>w.de==='die Wohnung');assert(!!sample[mode],'sample '+mode);}\nfunction respond(ok){\n const item=session.queue[session.index],w=word(item.id),m=exerciseMode(item),q=item.question;\n if(m==='matching'){const picks=q.pairs.map(p=>q.options.indexOf(p.translation));if(!ok)[picks[0],picks[1]]=[picks[1],picks[0]];picks.forEach((v,i)=>pickMatching(i,String(v)));checkMatching();}\n else if(m==='cards'||m==='recall'){revealed=true;finishRecall(ok);return;}\n else if(m==='context_write'){answer=ok?q.correct:'nonsense';checkContextWrite();}\n else if(m==='typing'||m==='dictation'){answer=ok?w.de:'nonsense';m==='typing'?checkTyped():checkDictation();}\n else if(m==='choice'){pick(ok?w.id:choices(w).find(x=>x.id!==w.id).id);checkChoice();}\n else {pickLexical(q.options.indexOf(ok?q.correct:q.options.find(x=>x!==q.correct)));checkLexical();}\n assert(!!feedback,'feedback '+m);nextQuestion();\n}\nconst results={};\nfor(const m of modes){\n for(const [lang,ui] of [['ru','ru'],['uk','de']]){\n  reset(lang,ui);startSession([sample[m].id],m);assert(session&&session.queue.length,'start '+m);\n  const item=session.queue[0],html=sessionView();assert(html.includes('button')&&!html.includes('undefined'),'render '+m);\n  if(['dictation','listening'].includes(m))assert(!html.includes(e(word(item.id).de)),'no written audio answer '+m);\n  const id=session.learningId;respond(false);assert(data.history.length>=1,'history '+m);assert(!data.history[0].ok,'wrong recorded '+m);assert(cloud.length===data.history.length,'cloud dispatch '+m);\n  assert(session.queue.length===2&&session.queue[1].tries===1&&exerciseMode(session.queue[1])===m,'same retry '+m);\n  const savedIndex=session.index,savedQuestion=JSON.stringify(session.queue[session.index].question);\n  pauseSession();assert(session===null,'pause');data=JSON.parse(stored);resumeLearning(0);\n  assert(session?.learningId===id&&session.index===savedIndex,'resume '+m);\n  assert(JSON.stringify(session.queue[session.index].question)===savedQuestion,'question persisted '+m);\n  respond(true);assert(session.index===session.queue.length,'complete '+m);\n  assert(data.history.at(-1).ok&&data.history.at(-1).mode===m,'correct result '+m);\n  assert(cloud.every(x=>x.eventId&&typeof x.at==='number'),'event IDs '+m);\n  assert(sessionView().includes('Gut gemacht'),'completion view '+m);assert(alerts.length===0,'no alerts '+m);\n }\n results[m]='passed';\n}\nreset();const ids=[...new Set(Object.values(sample).map(w=>w.id))];startSession(ids,'smart');\nconst before=session.queue.map(x=>exerciseMode(x));assert(modes.every(m=>before.includes(m)),'all modes present in mixed fixture');\nlet n=0;while(session.index<session.queue.length&&n++<2000)respond(true);\nassert(session.index===session.queue.length,'mixed completion');assert(data.history.every(h=>h.ok),'mixed correct');assert(new Set(cloud.map(h=>h.eventId)).size===cloud.length,'unique cloud events');\nconst mixed={queue:before.length,answers:data.history.length,types:new Set(before).size,payload:JSON.stringify(session).length};\nreset();data.writing='no';startSession(ids,'smart');assert(!session.queue.some(x=>['typing','dictation','context_write'].includes(x.exercise)),'writing disabled');\nreset();delete window.speechSynthesis;startSession(ids,'smart');assert(!session.queue.some(x=>['dictation','listening'].includes(x.exercise)),'audio unsupported');window.speechSynthesis={};\nconst at=1000,intervals=[24,72,168,336,720,1440];let r=null;for(const h of intervals){r=reviewRecord(r,{ok:true,at,mode:'choice'});assert(r.due===at+h*3600000,'interval '+h)}\nassert(reviewRecord(r,{ok:false,partial:true,at,mode:'typing'}).due===at+12*3600000,'partial interval');assert(reviewRecord(r,{ok:false,at,mode:'choice'}).due===at+4*3600000,'error interval');\nreturn {checks,results,mixed,pool:pool.length};\n");
console.log(JSON.stringify(run(lists,bank),null,2));

 // Exercise the production workspace capture code with isolated state.
 {
  const source=read('index.html');
  const begin=source.indexOf('function workspaceCapture(){');
  const end=source.indexOf('function workspaceEqual(',begin);
  if(begin<0||end<0)throw Error('workspace capture source not found');
  const runCapture=new Function(source.slice(begin,end)+`
   let workspaceApplying=false,workspaceUid='u',accountDataUid='u',workspaceBase=new Map(),workspaceRemote=new Map(),workspacePending=new Map(),next=new Map(),stores=0,flushes=0;
   const workspaceItems=()=>new Map(next),workspaceStore=()=>stores++,workspaceFlush=()=>flushes++;
   const check=(condition,label)=>{if(!condition)throw Error('Workspace optimization: '+label);};
   workspaceCapture();check(stores===0&&flushes===0,'unchanged empty state');
   const item={kind:'sets',key:'x',payload:'one',deleted:false};
   next.set('sets:x',item);workspaceCapture();check(stores===1&&flushes===1&&workspacePending.size===1,'new set persisted');
   workspaceCapture();check(stores===1&&flushes===2,'unchanged pending state retries without storage write');
   workspacePending.clear();workspaceRemote.set('sets:x',item);workspaceCapture();check(stores===1&&flushes===2,'acknowledged unchanged state');
   next.set('sets:x',{...item,payload:'two'});workspaceCapture();check(stores===2&&workspacePending.get('sets:x').base===item,'edit retains conflict base');
   next.delete('sets:x');workspaceCapture();check(stores===3&&workspacePending.get('sets:x').deleted===true&&workspacePending.get('sets:x').base===item,'deletion preserves conflict base');
   workspaceApplying=true;workspaceCapture();check(stores===3,'remote apply guard');
   workspaceApplying=false;accountDataUid='other';workspaceCapture();check(stores===3,'account guard');
  `);
  runCapture();
  console.log('Workspace optimization: 8 isolated checks passed');
 }

{
 const source=read('index.html');
 const take=(start,end)=>{const a=source.indexOf(start),b=source.indexOf(end,a);if(a<0||b<0)throw Error('Missing optimization source '+start);return source.slice(a,b);};
 const choiceCode=take('function choices(w)','function matchingControls(');
 const choiceTest=new Function(choiceCode+`
  let checks=0,reads=0,session={index:0},pool=[];
  const allWords=()=>pool,translation=w=>{reads++;return w.ru||'—';};
  const reference=w=>{const p=allWords().filter(x=>x.id!==w.id&&(!w.a1Reviewed||x.a1Reviewed)&&translation(x)!=='—'&&translation(x)!==translation(w));const same=p.filter(x=>x.part===w.part).slice(0,3);if(same.length<3)same.push(...p.filter(x=>!same.includes(x)).slice(0,3-same.length));const seed=session.index*3+w.id.length;return [w,...same].sort((a,b)=>hash(a.id+seed)-hash(b.id+seed));};
  const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
  pool=Array.from({length:180},(_,i)=>({id:'w'+i,part:['noun','verb','adj','prep'][i%4],ru:i%11===0?'—':'m'+(i%9),a1Reviewed:i%3===0}));
  pool.push({id:'rare',part:'other',ru:'rare'},{id:'rare2',part:'other',ru:'rare2'});
  for(const w of pool){session.index=checks%7;check(JSON.stringify(choices(w))===JSON.stringify(reference(w)),'choice parity '+w.id);}
  pool=Array.from({length:35566},(_,i)=>({id:'p'+i,part:'noun',ru:'m'+i}));
  reads=0;const before=reference(pool[0]);const oldReads=reads;reads=0;const after=choices(pool[0]);const newReads=reads;
  check(JSON.stringify(before)===JSON.stringify(after),'large catalog parity');check(newReads<oldReads,'translation lookup reduction');
  return {checks,oldReads,newReads};
 `);
 const progressCode=take('function reviewRecord(','function adaptiveMode(')+take('function syncProgress(user)','let workspaceStop=');
 const progressTest=new Function(progressCode+`
  let checks=0,saves=0,activity=0,retries=0,callback,progressUnsubscribe=null,accountDataUid='u';
  const auth={currentUser:{uid:'u'}},db={},data={history:[],records:{}};
  const collection=()=>({}),onSnapshot=(ref,options,fn)=>{callback=fn;return ()=>{};},save=()=>saves++,progressStatus=()=>{},captureActivity=()=>activity++,window={integraticumCloud:{record:()=>retries++}};
  const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
  const doc=(id,value)=>({id,data:()=>value});
  const answer=(id,at,ok)=>({id,at,ok,mode:'choice'});
  const docs=[doc('e1',answer('w',100,true)),doc('e2',answer('w',200,false)),doc('e3',answer('w',300,true))];
  const emit=(docs,changed,fromCache=false,hasPendingWrites=false)=>callback({docs,docChanges:()=>changed?[{}]:[],metadata:{fromCache,hasPendingWrites}});
  syncProgress({uid:'u'});emit(docs,true,true);check(saves===1&&data.history.length===3,'initial snapshot');
  const expected=docs.map(d=>d.data()).reduce(reviewRecord,null);
  check(JSON.stringify(data.records.w)===JSON.stringify(expected),'record parity');
  emit(docs,false);check(saves===1&&activity===1,'metadata-only confirmation still publishes activity');
  data.history.push({...answer('local',400,true),eventId:'local'});emit(docs,false);check(retries===1&&saves===1,'offline retry preserved');
  emit([...docs,doc('local',answer('local',400,true))],true);check(saves===2&&data.history.length===4,'new cloud event deduplicated');
  data.records.w={seen:99,streak:4,due:900,lastMode:'choice'};
  emit(docs,true);check(data.records.w.seen===99,'older record preserved');
  const big=Array.from({length:2500},(_,i)=>doc('big'+i,answer('other',1000+i,true)));
  emit(big,true);check(data.history.length===2000&&data.history[0].eventId==='big500','history cap and ordering');
  accountDataUid='other';emit([],true);check(saves===4,'account isolation');
  return {checks};
 `);
 console.log('Optimization parity:',JSON.stringify({choices:choiceTest(),progress:progressTest()}));
}

{
 const source=read('index.html'),a=source.indexOf('function savedLearningSnapshot('),b=source.indexOf('function persistLearning(',a);
 if(a<0||b<0)throw Error('Missing completed session compaction');
 const check=new Function('structuredClone',source.slice(a,b)+`
 const original={learningId:'example',index:1,mode:'smart',correct:1,results:[{id:'a',ok:true}],queue:[{id:'a',tries:0,exercise:'context',question:{prompt:'one',options:['a','b']}},{id:'b',tries:1,exercise:'matching',question:{pairs:[{id:'b'}],targetIds:['b']}}]};
 let checks=0;const test=(ok,msg)=>{if(!ok)throw Error(msg);checks++;};
 const pending=savedLearningSnapshot(original);
 test(JSON.stringify(pending)===JSON.stringify(original),'pending queue unchanged');
 pending.queue[0].question.options[0]='changed';test(original.queue[0].question.options[0]==='a','pending clone isolation');
 original.index=2;const complete=savedLearningSnapshot(original);
 test(complete.index===2&&complete.queue.length===2,'completed index and length retained');
 test(complete.queue.every(x=>!('question' in x)),'completed question payload released');
 test(complete.queue.map(x=>x.id).join(',')==='a,b'&&complete.queue[1].tries===1,'queue identities retained');
 test(JSON.stringify(complete.results)===JSON.stringify(original.results)&&complete.correct===original.correct,'result summary retained');
 test(!!original.queue[1].question,'active completion screen unaffected');
 test(JSON.stringify(complete).length<JSON.stringify(original).length,'compact payload');
 return {checks,originalBytes:JSON.stringify(original).length,compactBytes:JSON.stringify(complete).length};
 `);
 console.log('Completed session compaction: '+JSON.stringify(check(structuredClone)));
}
