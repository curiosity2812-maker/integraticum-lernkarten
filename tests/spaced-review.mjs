import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync('index.html','utf8');
const a=source.indexOf('function reviewRecord('),b=source.indexOf('\n',a);
const reviewRecord=new Function(source.slice(a,b)+'\nreturn reviewRecord;')();
const H=3600000,D=24*H,now=Date.UTC(2026,11,12,17);
const event=(id,at,ok=true,partial=false)=>({id,at,ok,partial,mode:'typing',eventId:id+':'+at});
let record=reviewRecord(null,event('w',now));
assert.equal(record.due,now+D);
for(let i=1;i<=12;i++){record=reviewRecord(record,event('w',now+i*60000));assert.equal(record.due,now+D);assert.equal(record.reviewStage,1);}
assert.equal(record.streak,13);assert.equal(record.seen,13);
for(const [stage,days] of [[2,3],[3,7],[4,14],[5,30],[6,60],[6,60]]){
 const at=record.due;
 record=reviewRecord(record,event('w',at));
 assert.equal(record.due,at+days*D);assert.equal(record.reviewStage,stage);
 const before=record.due;record=reviewRecord(record,event('w',at+H));assert.equal(record.due,before);
}
const wrong=reviewRecord(record,event('w',record.due-H,false));
assert.equal(wrong.reviewStage,0);assert.equal(wrong.streak,0);assert.equal(wrong.due,record.due);
const lateWrong=reviewRecord(record,event('w',record.due,false));
assert.equal(lateWrong.due,record.due+4*H);
assert.equal(reviewRecord(lateWrong,event('w',record.due+H)).due,lateWrong.due);
assert.equal(reviewRecord(lateWrong,event('w',lateWrong.due)).reviewStage,1);
assert.equal(reviewRecord(null,event('w',now,false,true)).due,now+12*H);
const oldFn=(r,h)=>{r=r||{seen:0,streak:0};const streak=h.ok?r.streak+1:0;const hours=h.ok?[24,72,168,336,720,1440][Math.min(streak-1,5)]:h.partial?12:4;return {seen:r.seen+1,streak,due:h.at+hours*H,lastMode:h.mode};};
const events=[];
for(let i=0;i<53;i++)for(let j=0;j<6;j++)events.push(event('w'+i,now-2*D+j*60000));
for(let i=0;i<3;i++)events.push(event('overdue'+i,now-D,false));
events.sort((a,b)=>a.at-b.at);
const fold=fn=>{const records={};for(const h of events)records[h.id]=fn(records[h.id],h);return records;};
const old=fold(oldFn),expected=fold(reviewRecord),due=r=>Object.values(r).filter(x=>x.due<=now).length;
assert.equal(due(old),3);assert.equal(due(expected),56);
const m=source.indexOf('const merged=new Map();',source.indexOf('function syncProgress(')),n=source.indexOf('data.records=records;save();',m);
const sync=new Function('data','snapshot','reviewRecord','save',source.slice(m,n)+'data.records=records;save();');
const snapshot={docs:events.map(({eventId,...h})=>({id:eventId,data:()=>h}))};
const legacyOnly={seen:50,streak:5,due:now+30*D,lastMode:'typing'};
const data={records:{...old,legacyOnly},history:events.slice(-10)};
sync(data,snapshot,reviewRecord,()=>{});
assert.equal(due(data.records),56);assert.deepEqual(data.records.legacyOnly,legacyOnly);
for(const id of Object.keys(expected)){assert.deepEqual(data.records[id],expected[id]);assert.equal(data.records[id].seen,old[id].seen);assert.equal(data.records[id].streak,old[id].streak);}
const before=JSON.stringify(data);sync(data,snapshot,reviewRecord,()=>{});assert.equal(JSON.stringify(data),before);
console.log('SPACED_REVIEW_PASS '+JSON.stringify({earlyAnswers:12,oldDue:due(old),newDue:due(data.records),preservedEvents:events.length,legacyOnlyPreserved:true}));
