import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync('index.html','utf8');
const a=source.indexOf('function reviewRecord('),b=source.indexOf('\n',a);
const reviewRecord=new Function(source.slice(a,b)+'\nreturn reviewRecord;')();
const m=source.indexOf('const merged=new Map();',source.indexOf('function syncProgress(')),n=source.indexOf('data.records=records;save();',m);
assert.ok(a>=0&&m>=0&&n>m,'production history reconciliation must exist');
const sync=new Function('data','snapshot','reviewRecord','save',source.slice(m,n)+'data.records=records;save();');
const now=Date.UTC(2026,11,9,18),hour=3600000;
const event=(id,at,ok=true)=>({id,at,ok,mode:'typing',eventId:id+':'+at});
function run(events,history=[],records={}){
 const data={history:structuredClone(history),records:structuredClone(records)};
 const snapshot={docs:events.map(({eventId,...h})=>({id:eventId,data:()=>h}))};
 sync(data,snapshot,reviewRecord,()=>{});
 return data;
}
function fullRecords(events){const records={};for(const h of [...events].sort((a,b)=>a.at-b.at))records[h.id]=reviewRecord(records[h.id],h);return records;}
const due=records=>Object.values(records).filter(r=>r.due<=now).length;
for(const size of [500,1000,2000,2053,5000,10000]){
 const older=Array.from({length:53},(_,i)=>event('old'+i,now-(2400+i)*hour,false));
 const three=Array.from({length:3},(_,i)=>event('recent'+i,now-(10+i)*hour,false));
 const active=Array.from({length:size-56},(_,i)=>event('active',now-2000000+i*100));
 const all=[...older,...three,...active].sort((a,b)=>a.at-b.at);
 const expected=fullRecords(all),result=run(all);
 assert.equal(due(expected),56);
 assert.equal(due(result.records),56,'overdue words recovered from all '+size+' answers');
 assert.deepEqual(result.records,expected);
 assert.equal(result.history.length,Math.min(size,2000));
 assert.equal(Object.values(result.records).reduce((sum,r)=>sum+r.seen,0),size);
 const repeat=run(all,result.history,result.records);
 assert.deepEqual(repeat.records,result.records,'idempotent sync');
 assert.deepEqual(run(all,result.history).records,expected,'overlapping local/cloud events deduplicated');
 const cached=run(all.slice(-20),result.history,result.records);
 assert.deepEqual(cached.records,result.records,'partial cache preserves known history');
 const pending=event('pending',now-hour,false);
 assert.deepEqual(run(all,[pending],{}).records,fullRecords([...all,pending]),'local-only event retained');
 console.log('REVIEW_HISTORY_PASS '+JSON.stringify({answers:size,due:due(result.records),localHistory:result.history.length,records:Object.keys(result.records).length}));
}
console.log('REVIEW_HISTORY_REGRESSION PASS');
