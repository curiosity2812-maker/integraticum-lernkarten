import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,collection,setDoc,getDocsFromServer,getDocFromServer,runTransaction,onSnapshot,query,where,writeBatch,serverTimestamp} from 'firebase/firestore';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';

const env=await initializeTestEnvironment({projectId:'demo-integraticum',firestore:{rules:readFileSync('firestore.rules','utf8')}});
const percentile=(values,p)=>{const s=[...values].sort((a,b)=>a-b);return Math.round(s[Math.max(0,Math.ceil(s.length*p)-1)]);};
const timeout=(promise,ms=90000)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Server synchronization timeout')),ms);})]).finally(()=>clearTimeout(timer));};
const modes=['choice','typing','cards','recall','article','plural','reverse_choice','verb_forms','conjugation','verb_government','listening','dictation','matching','synonyms','antonyms','word_formation','context_choice','context_prep','context_case','context_form','context_write'];
const stats=(samples)=>({count:samples.length,p50Ms:percentile(samples,.5),p95Ms:percentile(samples,.95),maxMs:Math.round(Math.max(...samples))});
async function scenario(n){
 const group='load-'+n,teacherUid='teacher-'+n;
 const teacher=env.authenticatedContext(teacherUid,{email:teacherUid+'@example.test'}).firestore();
 const users=Array.from({length:n},(_,i)=>{
  const uid='load-'+n+'-'+i;
  return {uid,db:env.authenticatedContext(uid,{email:uid+'@example.test'}).firestore(),observer:env.authenticatedContext(uid,{email:uid+'@example.test'}).firestore()};
 });
 await env.withSecurityRulesDisabled(async c=>{
  const d=c.firestore(),b=writeBatch(d);
  b.set(doc(d,'users',teacherUid),{role:'teacher',email:teacherUid+'@example.test',name:teacherUid});
  b.set(doc(d,'groups',group),{name:'Load test',level:'A1',code:'TEST'+n,ownerUid:teacherUid,ownerName:'Test',createdAt:serverTimestamp()});
  b.set(doc(d,'courseSets',group),{name:'Test set',level:'A1',ownerUid:teacherUid,ownerName:'Test',visibility:'group',groupId:group,words:[{id:'word-0',de:'Haus',ru:'дом'}],createdAt:serverTimestamp()});
  for(const {uid} of users){
   b.set(doc(d,'users',uid),{role:'student',email:uid+'@example.test',name:uid});
   b.set(doc(d,'joinRequests',group+'_'+uid),{groupId:group,studentUid:uid,studentEmail:uid+'@example.test',studentName:uid,status:'approved',createdAt:serverTimestamp()});
   b.set(doc(d,'memberships',group+'_'+uid),{groupId:group,uid,joinedAt:serverTimestamp()});
  }
  await b.commit();
 });
 const stops=[],latencies=[],syncTimes=[],activityTimes=[],workspaceTimes=[];
 const start=performance.now();
 const errors=[];
 try{
  const expected=21, baseAt=Date.now();
  const subscribers=users.map(u=>{
   const path='personalProgress/'+u.uid+'/answers';
   let readyResolve,readyReject,doneResolve,doneReject,started=0;
   const ready=new Promise((a,b)=>{readyResolve=a;readyReject=b;});
   const done=new Promise((a,b)=>{doneResolve=a;doneReject=b;});
   // Handle subscription errors before awaiting so one failed client cannot trigger an unhandled rejection.
   ready.catch(()=>{});done.catch(()=>{});
   const stop=onSnapshot(collection(u.observer,path),{includeMetadataChanges:true},snap=>{
    if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
    readyResolve();
    if(snap.size===expected){doneResolve(performance.now()-started);}
   },err=>{readyReject(err);doneReject(err);});
   stops.push(stop);
   return {u,path,ready,done,mark:()=>{started=performance.now();}};
  });
  await timeout(Promise.all(subscribers.map(s=>s.ready)));
  const workload=performance.now();
  const outcomes=await Promise.allSettled(subscribers.map(async s=>{
   const {uid,db,observer}=s.u;
   s.mark();
   // Each simulated student executes every supported exercise mode once, with overlapping clients.
   for(let i=0;i<expected;i++){
    const entry={id:'word-'+(i%7),ok:i%3!==0,mode:modes[i],partial:false,errorType:i%3===0?'meaning':'correct',at:baseAt+i};
    const begin=performance.now();
    await timeout(setDoc(doc(db,s.path,'event-'+i),entry));
    latencies.push(performance.now()-begin);
   }
   syncTimes.push(await timeout(s.done));
   const workspace=doc(db,'personalProgress',uid,'workspace','sets%3Aload-set');
   const payload={kind:'sets',key:'load-set',payload:JSON.stringify({id:'load-set',name:'Load set',wordIds:['word-0','word-1']}),deleted:false};
   const workspaceStart=performance.now();
   await timeout(runTransaction(db,async tx=>{await tx.get(workspace);tx.set(workspace,payload);}));
   const read=await timeout(getDocFromServer(doc(observer,workspace.path)));
   assert.deepEqual(read.data(),payload,'Second-device set restoration '+uid);
   workspaceTimes.push(performance.now()-workspaceStart);
   const summary={exercises:expected,words:7,weekStart:Math.floor(baseAt/86400000)-6,days:[0,0,0,0,0,0,expected]};
   const activityStart=performance.now();
   await timeout(Promise.all([doc(db,'learningActivity',uid),doc(db,'groups',group,'activity',uid)].map(r=>runTransaction(db,async tx=>{const previous=await tx.get(r);if(!previous.exists()||previous.data().exercises<expected)tx.set(r,summary);}))));
   activityTimes.push(performance.now()-activityStart);
   const remote=await timeout(getDocsFromServer(collection(observer,s.path)));
   assert.equal(remote.size,expected,'Answer count '+uid);
   assert.equal(new Set(remote.docs.map(d=>d.id)).size,expected,'Answer IDs '+uid);
   for(const d of remote.docs){const i=Number(d.id.slice(6));assert.equal(d.data().mode,modes[i]);assert.equal(d.data().ok,i%3!==0);}
   const teacherSummary=await timeout(getDocFromServer(doc(teacher,'groups',group,'activity',uid)));
   assert.deepEqual(teacherSummary.data(),summary,'Teacher aggregate '+uid);
   assert.equal((await timeout(getDocFromServer(doc(db,'courseSets',group)))).exists(),true,'Group access '+uid);
  })));
  for(let i=0;i<outcomes.length;i++)if(outcomes[i].status==='rejected')errors.push({uid:users[i].uid,message:String(outcomes[i].reason)});
  assert.equal(errors.length,0,JSON.stringify(errors));
  const roster=await timeout(getDocsFromServer(query(collection(teacher,'memberships'),where('groupId','==',group))));
  assert.equal(roster.size,n);
  await assertFails(getDocFromServer(doc(users[0].db,'personalProgress',users[1].uid,'answers','event-0')));
  await assertFails(getDocFromServer(doc(teacher,'personalProgress',users[0].uid,'answers','event-0')));
  const result={students:n,answers:n*expected,confirmedAnswers:latencies.length,secondDeviceConfirmations:syncTimes.length,workspaceConfirmations:workspaceTimes.length,activityConfirmations:activityTimes.length,failures:errors.length,elapsedMs:Math.round(performance.now()-start),workloadMs:Math.round(performance.now()-workload),answerWrite:stats(latencies),secondDeviceAllAnswers:stats(syncTimes),workspaceRoundTrip:stats(workspaceTimes),activityRoundTrip:stats(activityTimes)};
  console.log('LOAD_RESULT '+JSON.stringify(result));
  return result;
 }finally{for(const stop of stops)stop();}
}
try{
 const results=[];
 for(const n of [10,25,50])results.push(await scenario(n));
 console.log('LOAD_SUMMARY '+JSON.stringify(results));
}finally{await env.cleanup();}
