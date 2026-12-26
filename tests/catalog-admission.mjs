import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync('index.html','utf8');
const extract=(a,b)=>{const start=src.indexOf(a),end=src.indexOf(b,start+a.length);assert.ok(start>=0&&end>start,a);return src.slice(start,end);};
const eligibility=extract('function reviewedLexeme(', 'function nounLearningForms(');
const dueSource=extract('function due(w)', 'function uniqueIds(');
const plan=extract('function dailyPlanModel(', 'function currentDailyPlan(');
const local={records:{}};
const api=new Function('data','dailySplit','progressAnalysis','uiText',eligibility+'\n'+dueSource+'\n'+plan+'\nfunction rec(id){return data.records[id]}\nreturn {reviewedLexeme,legacyVerbGlosses,legacyCardPresentation,hasLearningCard,canStudyQueueItem,due,dailyPlanModel};')(
 local,()=>({fresh:[],review:[],today:new Set()}),()=>[],(a,b)=>a
);
const a1={id:'a1',official:true,level:'A1',level_verified:true,a1Reviewed:true,de:'das Haus',ru:'дом'};
const reserve={id:'reserve',official:true,level_verified:false,de:'das Haus',ru:'дом',dictionary_unverified:true};
const alias={...a1,id:'alias',dictionary_duplicate:true};
const quarantined={...a1,id:'held',learningBlocked:true};
const b2={...a1,id:'b2',level:'B2'};
const unlevelled={...a1,id:'unlevelled',level:''};
const partial={...a1,id:'partial',ru:'—'};
const personal={id:'personal',official:false,de:'das Haus',uk:'будинок'};
const cards=[a1,reserve,alias,quarantined,b2,unlevelled,partial,personal];
assert.equal(api.hasLearningCard(a1),true,'existing reviewed A1 still eligible');
assert.equal(api.hasLearningCard(personal),true,'personal cards stay available for personal practice');
for(const w of [reserve,alias,quarantined,b2,unlevelled,partial])assert.equal(api.hasLearningCard(w),false,'official ineligible entry must stay out: '+w.id);
const now=new Date(),records=Object.fromEntries(cards.map(w=>[w.id,{seen:1,due:+now-1,streak:1}]));
local.records=records;
for(const w of cards)assert.equal(api.due(w),['a1','personal'].includes(w.id),'due counter '+w.id);
const lookup=id=>cards.find(w=>w.id===id);
assert.equal(api.canStudyQueueItem({id:'a1'},lookup),true);
assert.equal(api.canStudyQueueItem({id:'reserve'},lookup),false);
assert.equal(api.canStudyQueueItem({id:'a1',question:{targetIds:['a1','reserve']}},lookup),false);
assert.equal(api.canStudyQueueItem({id:'a1',question:{targetIds:['a1','personal']}},lookup),true);
const before=JSON.stringify(records);
const p=api.dailyPlanModel(cards,cards.map(w=>w.id),records,[],{planLevel:'A1',newGoal:10,reviewGoal:20},now);
assert.equal(p.dueTotal,2);
assert.deepEqual(new Set(p.review),new Set(['a1','personal']));
assert.equal(JSON.stringify(records),before,'quarantine must not mutate review records');
const fresh=api.dailyPlanModel(cards,cards.map(w=>w.id),{},[],{planLevel:'A1',newGoal:20,reviewGoal:20},now);
assert.deepEqual(new Set(fresh.fresh),new Set(['a1','personal']));
const manifest=JSON.parse(readFileSync('data/legacy_compact/manifest.json'));
const rows=manifest.files.flatMap(f=>JSON.parse(readFileSync('data/legacy_compact/'+f)).map(row=>Object.fromEntries(row.map((v,i)=>[manifest.keys[i],v]))));
assert.equal(rows.length,manifest.rows);
const verbs=api.legacyVerbGlosses(rows);
let excluded=0;
for(const r of rows){
 const w={...api.legacyCardPresentation(r,verbs),id:'dict_'+r.id,official:true,level:r.cefr_level||'',dictionary_unverified:!r.translation_verified};
 assert.equal(api.hasLearningCard(w),false,'unreviewed reserve admitted: '+w.id);excluded++;
}
console.log('CATALOG_ADMISSION_PASS '+JSON.stringify({reserveRowsExcluded:excluded,reviewCount:p.dueTotal,freshCount:fresh.fresh.length}));

// Exercise actual catalogue assembly, not only raw rows. It replaces reviewed
// same-ID legacy entries and preserves aliases and progress lookup IDs.
const readJson=p=>JSON.parse(readFileSync(p,'utf8'));
const rawA1=readJson('data/integraticum_a1_reviewed.json'),rawA2=readJson('data/integraticum_a2_reviewed.json');
const b1Manifest=readJson('data/b1_catalog/manifest.json');
const rawB1=b1Manifest.files.flatMap(f=>readJson('data/b1_catalog/'+f));
const loader=extract('const CATALOG=[','const KEY=')+'\n'+extract('const reviewedParts =','const nativeWordView')+'\n'+
 eligibility+'\n'+extract('function norm(s)','function classifyTyped(').split('\n')[0]+'\n'+
 extract('const fold = text =>','let dictionaryIndex=')+'\n'+
 extract('async function adaptLegacy(rows)','async function loadDictionary(source')+'\n'+
 `const builtIn=[...CATALOG],page='audit',status={reviewed:'ready',legacy:'ready',a2:'ready'},b1State='ready';
 let reviewed=rawA1.map(w=>({...w,part:reviewedParts[w.part]||w.part,official:true,level_verified:true,a1Reviewed:true})),
 a2Reviewed=rawA2,b1Reviewed=rawB1,imported=[];
 const catalogLoadMetrics={legacyYieldCount:0,rebuilds:[]};const window={integraticumReleaseDictionaryCaches(){}};
 imported=await adaptLegacy(rows);refreshCatalog();return CATALOG;`;
const catalog=await new (Object.getPrototypeOf(async function(){}).constructor)('rows','rawA1','rawA2','rawB1',loader)(structuredClone(rows),rawA1,rawA2,rawB1);
assert.equal(new Set(catalog.map(w=>w.id)).size,catalog.length,'all assembled IDs unique');
const visible=catalog.filter(w=>!w.dictionary_duplicate);
const byLevel=Object.fromEntries(['A1','A2','B1'].map(level=>[level,{visible:visible.filter(w=>w.level_verified&&w.level===level).length,eligible:visible.filter(w=>w.level===level&&api.hasLearningCard(w)).length,withoutUkrainian:visible.filter(w=>w.level_verified&&w.level===level&&!w.uk?.trim()).length}]));
assert.deepEqual(Object.fromEntries(Object.entries(byLevel).map(([k,v])=>[k,v.visible])),{A1:918,A2:786,B1:2080});
assert.ok(catalog.filter(api.hasLearningCard).every(w=>api.reviewedLexeme(w)),'assembled official catalogue');
console.log('ASSEMBLED_CATALOG_AUDIT '+JSON.stringify({total:catalog.length,visible:visible.length,unlabelled:visible.filter(w=>!w.level_verified).length,aliases:catalog.length-visible.length,explicitlyBlocked:catalog.filter(w=>w.learningBlocked).length,eligible:catalog.filter(api.hasLearningCard).length,byLevel}));
