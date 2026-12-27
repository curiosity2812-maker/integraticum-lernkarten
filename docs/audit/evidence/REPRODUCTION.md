# Reproduction scripts — audit only, do not modify or deploy the app

Use exact main SHA. The scripts run in a sibling audit-work directory, relative to audit-baseline. For catalogue script run from audit-baseline (node ../audit-work/catalog-audit.mjs); for remaining scripts run from audit-work. These are evidence artifacts only; no Firebase network calls.

## catalog-audit.mjs

```js
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync('index.html','utf8');
const extract=(a,b)=>{const start=src.indexOf(a),end=src.indexOf(b,start+a.length);assert.ok(start>=0&&end>start,a);return src.slice(start,end);};
const eligibility=extract('function reviewedLexeme(', 'function nounLearningForms(');
const dueSource=extract('function due(w)', 'function uniqueIds(');
const plan=extract('function dailyPlanModel(', 'function currentDailyPlan(');
const manifest=JSON.parse(readFileSync('data/legacy_compact/manifest.json'));
const rows=manifest.files.flatMap(f=>JSON.parse(readFileSync('data/legacy_compact/'+f)).map(row=>Object.fromEntries(row.map((v,i)=>[manifest.keys[i],v]))));
assert.equal(rows.length,manifest.rows);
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

const api=new Function(eligibility+'\nreturn {reviewedLexeme,hasLearningCard};')();
const visible=catalog.filter(w=>!w.dictionary_duplicate);
const summary=Object.fromEntries(['A1','A2','B1','reserve'].map(level=>{
  const group=visible.filter(w=>level==='reserve'?!w.level_verified:w.level_verified&&w.level===level);
  return [level,{visible:group.length,eligible:group.filter(api.hasLearningCard).length,blocked:group.filter(w=>w.learningBlocked).length,reviewed:group.filter(api.reviewedLexeme).length,unverified:group.filter(w=>w.dictionary_unverified).length}];
}));
console.log(JSON.stringify({total:catalog.length,visible:visible.length,aliases:catalog.length-visible.length,eligible:catalog.filter(api.hasLearningCard).length,eligibleAliases:catalog.filter(w=>w.dictionary_duplicate&&api.hasLearningCard(w)).length,eligibleUnreviewed:catalog.filter(w=>!api.reviewedLexeme(w)&&api.hasLearningCard(w)).length,summary},null,2));
import {writeFileSync} from 'node:fs';
writeFileSync('../audit-work/catalog.json',JSON.stringify(catalog));
writeFileSync('../audit-work/catalog-summary.json',JSON.stringify(summary,null,2));

```

## generator-audit.mjs

```js
import {readFileSync} from 'node:fs';
const read=p=>readFileSync('../audit-baseline/'+p,'utf8');
const s=read('index.html');
const a=s.indexOf('const exerciseRegistry='),b=s.indexOf('function startSession('),c=s.indexOf('function norm(s)'),d=s.indexOf('function checkTyped()'),l=s.indexOf('function reviewedCatalogLevel(');
const m=s.indexOf('function refreshPendingVerbQuestions('),n=s.indexOf('function resumeLearning(i)',m);
const u=s.indexOf('function learningInstruction('),v=s.indexOf('function lexicalControls(',u);
const code=s.slice(u,v)+'\n'+s.slice(a,b)+'\n'+s.slice(c,d)+'\n'+s.slice(l,s.indexOf('\n  }',l)+4)+'\n'+s.slice(m,n);

const catalog=JSON.parse(readFileSync('catalog.json','utf8'));
const sets=JSON.parse(read('data/thematic_sets/reviewed.json'));
const bank=JSON.parse(read('data/context_training/reviewed.json'));
const run=new Function('catalog','reviewedThematicSets','bank',code+'\n'+String.raw`
const uiText=(ru,de)=>ru;
const pool=prepareLexicalPool(catalog.filter(reviewedLexeme));
contextTrainingRows=bank;
const modes=['article','plural','reverse_choice','verb_forms','conjugation','verb_government','listening','dictation','matching','synonyms','antonyms','word_formation','context_choice','context_prep','context_case','context_form','context_write'];
const stats={},ledger=[],failures=[];
for(const w of pool){
 const level=w.level, stat=stats[level]??={cards:0,typedPass:0,typedFail:0,translation4:0,translationFallback:0,modes:{}};
 stat.cards++;
 const row={id:w.id,level,mask:0,flags:[]};
 const seed=()=>.51;
 try{const typed=classifyVocabularyAnswer(w.de,w,pool,'ru');if(typed.ok)stat.typedPass++;else{stat.typedFail++;row.flags.push('SELF_TYPED');failures.push({id:w.id,mode:'typing',de:w.de,ru:w.ru,error:typed.errorType});}}catch(e){row.flags.push('TYPED_EXCEPTION');failures.push({id:w.id,mode:'typing',error:String(e)})}
 try{const distractors=qualityDistractors(w,pool,'ru',seed);if(distractors.length===3)stat.translation4++;else stat.translationFallback++;}catch(e){row.flags.push('DISTRACTOR_EXCEPTION');failures.push({id:w.id,mode:'translation',error:String(e)})}
 for(let i=0;i<modes.length;i++){
  const mode=modes[i],m=stat.modes[mode]??={generated:0,notApplicable:0,failed:0};
  try{
   const q=lexicalQuestion(mode,w,pool,'ru',seed);
   if(!q){m.notApplicable++;continue;}
   row.mask|=1<<i;m.generated++;
   if(q.wordId!==w.id||q.mode!==mode||(!q.pair&&(!Array.isArray(q.options)||!q.options.includes(q.correct)||new Set(q.options).size!==q.options.length||!validateLexicalAnswer(q,q.correct)?.ok))){row.flags.push(mode+'_CONTRACT');m.failed++;failures.push({id:w.id,mode,q});}
  }catch(e){m.failed++;row.flags.push(mode+'_EXCEPTION');failures.push({id:w.id,mode,error:String(e)});}
 }
 if(!w.definition_de?.trim())row.flags.push('DEFINITION_EMPTY');
 if(['noun','verb','adj'].includes(w.part)&&!w.forms?.trim())row.flags.push('FORMS_EMPTY');
 if(w.part==='noun'&&!/^(der|die|das) /.test(w.de))row.flags.push('NOUN_NO_ARTICLE_CANDIDATE');
 if(!exerciseGloss(w,'ru'))row.flags.push('GLOSS_EMPTY');
 ledger.push(row);
}
return {stats,ledger,failures,modes};`);
const results=run(catalog,sets,bank);
import {writeFileSync} from 'node:fs';
writeFileSync('generator-results.json',JSON.stringify(results,null,2));
console.log(JSON.stringify({stats:results.stats,failures:results.failures.slice(0,20),totalFailures:results.failures.length},null,2));

```

## sync-audit.mjs

```js
import {readFileSync} from 'node:fs';
const source=readFileSync('../audit-baseline/index.html','utf8');
const take=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)+a.length));
const resolution=new Function(take('function workspaceEqual(','function workspaceFlush(')+'\nreturn workspaceResolve;')();
const item={kind:'sets',key:'s1',payload:'{broken',deleted:false},remote={...item,payload:'{"id":"s1","name":"Valid"}'};
let workspace;
try{resolution(item,remote,null,'conflict');workspace='no error'}catch(e){workspace=e.name+': '+e.message}
console.log('WORKSPACE_CONFLICT',JSON.stringify({workspace}));
const progress=new Function(take('function reviewRecord(','function adaptiveMode(')+take('function nextQuestion(){','function releaseSessionView(')+take('function syncProgress(user)','let workspaceStop=')+`
let progressUnsubscribe=null,accountDataUid='u',callback,feedback,answer='',revealed=false;
const reviewDiagnosticEnabled=false,auth={currentUser:{uid:'u'}},db={},data={history:[],records:{}};
const session={queue:[{id:'w',tries:0}],index:0,results:[],correct:0};
const word=id=>({id}),rec=id=>data.records[id],exerciseMode=()=> 'choice',persistLearning=()=>{},render=()=>{};
let n=0;const crypto={randomUUID:()=> 'e'+(++n)},sent=[],first=[];
const window={integraticumCloud:{record:(h)=>first.push(h.eventId)}};
const collection=()=>({}),onSnapshot=(r,o,fn)=>{callback=fn;return ()=>{}},save=()=>{},progressStatus=()=>{},captureActivity=()=>{};
for(let i=0;i<2501;i++){session.index=0;feedback={ok:true};nextQuestion()}
// Simulate all cloud writes failing and browser reload; there is no persistent SDK queue in source.
window.integraticumCloud.record=h=>sent.push(h.eventId);
syncProgress({uid:'u'});callback({docs:[],docChanges:()=>[],metadata:{fromCache:false,hasPendingWrites:false}});
return {attempted:first.length,localHistory:data.history.length,localSeen:data.records.w.seen,retried:sent.length,missing:first.filter(id=>!sent.includes(id)).length,firstRetried:sent[0]};`)();
console.log('OFFLINE',JSON.stringify(progress));

```

## noun-audit.mjs

```js
import {readFileSync} from 'node:fs';
const read=p=>readFileSync('../audit-baseline/'+p,'utf8');
const s=read('index.html');
const a=s.indexOf('const exerciseRegistry='),b=s.indexOf('function startSession('),c=s.indexOf('function norm(s)'),d=s.indexOf('function checkTyped()'),l=s.indexOf('function reviewedCatalogLevel(');
const m=s.indexOf('function refreshPendingVerbQuestions('),n=s.indexOf('function resumeLearning(i)',m);
const u=s.indexOf('function learningInstruction('),v=s.indexOf('function lexicalControls(',u);
const code=s.slice(u,v)+'\n'+s.slice(a,b)+'\n'+s.slice(c,d)+'\n'+s.slice(l,s.indexOf('\n  }',l)+4)+'\n'+s.slice(m,n);

const catalog=JSON.parse(readFileSync('catalog.json','utf8'));
const sets=JSON.parse(read('data/thematic_sets/reviewed.json'));
const bank=JSON.parse(read('data/context_training/reviewed.json'));
const run=new Function('catalog','reviewedThematicSets','bank',code+'\n'+String.raw`
const uiText=(ru,de)=>ru;
const pool=prepareLexicalPool(catalog.filter(reviewedLexeme));
contextTrainingRows=bank;
const modes=['article','plural','reverse_choice','verb_forms','conjugation','verb_government','listening','dictation','matching','synonyms','antonyms','word_formation','context_choice','context_prep','context_case','context_form','context_write'];

const keys=['dict_ca8c924901404bf30186','dict_62580b4434f23e318ced','dict_e1adb38997e75ddb454a','dict_3dc5a6d7ce6d8be32e4a'];
const output=keys.map(id=>{
 const w=pool.find(w=>w.id===id);
 const correct=w.forms.split(' · ')[0];
 return {id,de:w.de,forms:w.forms,correctInput:correct,correctResult:classifyVocabularyAnswer(correct,w,pool,'ru'),storedResult:classifyVocabularyAnswer(w.de,w,pool,'ru'),articleQuestion:lexicalQuestion('article',w,pool,'ru',()=>.51)};
});
return output;
`);
const results=run(catalog,sets,bank);
console.log(JSON.stringify(results,null,2));
```

## Recorded results

```text
WORKSPACE_CONFLICT SyntaxError: Expected property name or closing brace in JSON at position 1
OFFLINE {"attempted":2501,"localHistory":2000,"localSeen":2501,"retried":2000,"missing":501,"firstRetried":"e502"}
```

## stem-audit.mjs

```js
import {readFileSync} from 'node:fs';
const read=p=>readFileSync('../audit-baseline/'+p,'utf8');
const s=read('index.html');
const a=s.indexOf('const exerciseRegistry='),b=s.indexOf('function startSession('),c=s.indexOf('function norm(s)'),d=s.indexOf('function checkTyped()'),l=s.indexOf('function reviewedCatalogLevel(');
const m=s.indexOf('function refreshPendingVerbQuestions('),n=s.indexOf('function resumeLearning(i)',m);
const u=s.indexOf('function learningInstruction('),v=s.indexOf('function lexicalControls(',u);
const code=s.slice(u,v)+'\n'+s.slice(a,b)+'\n'+s.slice(c,d)+'\n'+s.slice(l,s.indexOf('\n  }',l)+4)+'\n'+s.slice(m,n);

const catalog=JSON.parse(readFileSync('catalog.json','utf8'));
const sets=JSON.parse(read('data/thematic_sets/reviewed.json'));
const bank=JSON.parse(read('data/context_training/reviewed.json'));
const run=new Function('catalog','reviewedThematicSets','bank',code+'\n'+String.raw`
const uiText=(ru,de)=>ru;
const pool=prepareLexicalPool(catalog.filter(reviewedLexeme));
contextTrainingRows=bank;
const modes=['article','plural','reverse_choice','verb_forms','conjugation','verb_government','listening','dictation','matching','synonyms','antonyms','word_formation','context_choice','context_prep','context_case','context_form','context_write'];


const cases=[['goethe-0b191a931e3071bbd50b-1','andere'],['b1-inner-adjective','innere'],['b1-letzt-previous','letzte'],['b1-letzt-final','letzter'],['b1-lieblings-prefix','Lieblingsbuch'],['b1-link-left-adjective','linke'],['b1-was-fuer-ein','was für einen']];
const output=cases.map(([id,answer])=>{
 const w=pool.find(w=>w.id===id);
 return {id,level:w.level,de:w.de,ru:w.ru,answer,result:classifyVocabularyAnswer(answer,w,pool,'ru'),target:classifyVocabularyAnswer(w.de,w,pool,'ru'),gloss:exerciseGloss(w,'ru')};
});
return output;
`);
const results=run(catalog,sets,bank);
console.log(JSON.stringify(results,null,2));
```

## AUD-015

Reproduced using an inert local marker. Private evidence maintained separately for the owner; the public repository does not contain the reproduction input. No production test.

## import-audit.mjs

```js
import {readFileSync} from 'node:fs';
const s=readFileSync('../audit-baseline/index.html','utf8');
const take=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+a.length));
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
const f=new AsyncFunction(take('async function importData(file)','\nwindow.integraticumBridge')+take('function workspaceCapture(){','function workspaceEqual(')+`
let workspaceUid='u',accountDataUid='u',workspaceApplying=false,workspacePending=new Map(),workspaceRemote=new Map(),workspaceBase=new Map(),saved=0;
const defaults={version:2,sets:[],custom:[],records:{},history:[]};
let data={...structuredClone(defaults),sets:[{id:'existing',wordIds:[]}],custom:[{id:'word',de:'Haus'}]};
const workspaceItems=()=>new Map(['sets','custom'].flatMap(kind=>data[kind].map(w=>[kind+':'+w.id,{kind,key:w.id,payload:JSON.stringify(w),deleted:false}])));
workspaceBase=workspaceItems();workspaceRemote=new Map(workspaceBase);
const workspaceStore=()=>{},workspaceFlush=()=>{},uiText=(a,b)=>a,confirm=()=>true,go=()=>{},showNotice=()=>{},save=()=>{saved++;workspaceCapture()};
await importData({text:async()=>JSON.stringify(defaults)});
return {saved,cloudQueue:[...workspacePending].map(([key,entry])=>({key,deleted:entry.deleted}))};
`);
console.log(JSON.stringify(await f()));

```

Recorded: stem test seven exact strings accepted and six problematic inflected answer rejections plus one exercise-type candidate; wordView marker=1; imported synthetic backup yielded two queued deletion tombstones.

## Checkpoint 08
All original code is read only (main SHA listed in MASTER-AUDIT). Run multiseed-audit.mjs.txt and variants-audit.mjs.txt as local .mjs scripts in audit-work/ next to the reconstructed catalog.json; they read ../audit-baseline. Counts in each multiseed TSV cell represent how many of the three specified seeds returned a non-null question, not whether the particular card is linguistically correct. Resume-audit.mjs.txt uses only a synthetic 2-card saved session and a stub word lookup, no cloud or credentials. Duplicate candidates determined by normalized German (casefold, collapsed whitespace, stripped trailing space/period/exclamation/question/ellipsis) with nonempty intersection of normalized semicolon-separated Russian glosses; 72 pairs, 21 cross-level, 7 manually identified groups. No automated deduplication. 

## Checkpoint 09
Run gloss-audit.mjs.txt and overlap-audit.mjs.txt as .mjs in audit-work next to catalog.json, using the same immutable main input as checkpoint 08. Each candidate pair is identified by the set of two IDs, exact normalized segment in exerciseGloss and equal part; exclude equal normalized German headword. Call original classifyVocabularyAnswer for each orientation; ab/ba in TSV indicate whether other DE accepted. A true result is not in itself an error: distinguish verified equivalents versus separate recorded senses. Eleven manually confirmed examples (two-way) saved in overlap-summary.json; remaining pairs require individual analysis. Context rows use original data + generated context-audit results.

## Checkpoint 10
Execute template-audit.mjs.txt as .mjs beside catalog.json from audit-work; source same immutable main. It extracts original exerciseRegistry, lexicalQuestion, classifier and learningInstruction. Run each supplied answer via classifyVocabularyAnswer. For broad template candidates generate dictation; 58 resulting records, 16 explicit meta-symbol/head-stem records. Four dictation fixtures (10 input strings) invoke original classifyDictation using question.prompt as de. The generated string is sent to speakWord by source playExerciseAudio; actual browser pronunciation has not been tested. Primary inspection coverage stored separately from source-based verification.

## Checkpoint 11
Run gender-context-audit.mjs.txt as .mjs from audit-work beside catalog.json, on identical baseline. It extracts original functions including checkContextWrite, with isolated synthetic session state and a no-op render. For each combined two-gender noun run classifier on two split forms and combined value, then original article/plural question constructors; results split in gender-audit-1..3.json. explicit-plural-skips-audit.json has all narrow regex clean-form candidate skips. context-and-form-audit.json contains seven source context-write fixtures and targeted spelling/grammar controls, including negative controls; a rejected input alone does not establish linguistic error. Actual generation at context 928 and 989 comes from previous context-audit matrix and stored source rows. No production sessions or personal data.

## Checkpoint 12
Run verb-coverage-audit.mjs.txt as .mjs from audit-work beside catalog.json, adjacent audit-baseline (same immutable source). Extracts original generator/classifier, calls each permitted tense independently via deterministic RNG and original buildLearningQueue on synthetic fixtures; no changes to source or data. Per-ID ledger TSV; summary JSON includes full batch retained/excluded IDs, control fixtures, classifier and plural tests. Partial 1..8 carry exact 110 candidate question and queue objects, including null cases. Candidate JSON records 130 non-simple IDs with parsed forms but no questions, 2 simple skips, 84 weak-looking conjugation skips, 25 governed-case records; not all are established defects. Outputs can be regenerated by the preserved script. No production credentials, no live student data, no deployment.

## Checkpoint 13
Run grammar-coverage-audit.mjs.txt as .mjs from audit-work beside catalog.json with unchanged ../audit-baseline. The script extracts actual production functions without edits, calls governedCases / lexicalQuestion for all 910 reviewed verbs and tests all 5 person slots for each 129 conjugation-eligible record. Independent audit-only Unicode-aware regex is for comparison, not replacement code. Three parser-only synthetic controls hold ID constant and change hint in fixture only; no linguistic assertion for fabricated hint. All reviewed nouns scanned for identical headword/parsed plural; 21 narrow flags and targeted fixtures. TSVs preserve every verb hint/pattern and actual q, all 645 actual conjugation question options/targets. Examples JSON preserves exact cases, controls, classifier, plural validator and raw fields. Goethe A1 headword/page checked against official PDF using actual extracted lines; positions 1–12; does not establish all dictionary forms, translation, CEFR semantic scope or examples. No live account or dataset modification.

## Checkpoint 14
Run variant-mastery-audit.mjs.txt as .mjs from audit-work beside catalog.json with unchanged ../audit-baseline. Direct source functions; normalized forms in independent shallow copies only. Synthetic four choice events at 1-second intervals, one separate typing spelling error + three choice successes; no account/live data. Actual JSON stored. A1 page evidence rows 13–30 official Goethe PDF, one phrase in example rather than headword; review exact scope before interpreting.

## Checkpoint 15
Run selection-search-audit.mjs.txt as .mjs from audit-work beside catalog.json and unchanged ../audit-baseline; actual source functions; boundary startSession captures chosen IDs, document/getElementById and go/save stubs; cards mode only for selection; no real auth/network or UI. Full 291 rows in thematic-selection-ledger-1..3.tsv; summary and remaining fixtures selection-search-audit.json. Actual source filter optimized vs direct predicate for 180 deterministic cases. schrank-source-audit.mjs.txt calls production classifier on A1 c2. Historical exact API patches/excerpts in history-review-audit.json. Independent Goethe rows 31–75 and source sense/forms/translation fields first 12, see ledger (examples manual, not copied from external sources); full exercise certification remains pending.

## Checkpoint 16
Run session-import-audit.mjs.txt and pause-answer-audit.mjs.txt as .mjs inside audit-work, catalog.json beside scripts, unchanged ../audit-baseline/index.html. Actual source snippets and synthetic arrays. Workspace transport, account, DOM and persistence boundaries stubbed; no remote operations. Import fixtures test valid/malformed backups and delayed file read with synthetic account transition. Pause fixture actual classifier c0; save/UI stubbed, refresh routines actual; no confirmed event loss. Evidence JSON and source ledgers saved.

## Checkpoint 17
Run date-deletion-audit.mjs.txt, activity-audit.mjs.txt and swiss-ticket-audit.mjs.txt as .mjs in audit-work, catalog.json beside script, unchanged ../audit-baseline/index.html. Actual source functions, synthetic dates, fake snapshot/transaction, no network or production writes. NaN is local model only. Teacher diagnostics explicit snapshot timestamp, false acknowledgment reproduced independently. Source ledgers and overlaps updated.

## Checkpoint 18
- Run node audit-work/personal-set-audit.mjs in audit scratch with immutable baseline; results personal-set-audit.json. All storage/transports simulated.
- Public guest: open https://integraticum.web.app/, Заучивание → Начать новое заучивание; library all/new shows 33302; set A1, count 5, typing, turn save selection off. First question die Wohnung, click Проверить (not Далее), pause confirmed, plan 0/5, resume same question, blank input. Observe duplicate instruction. Public dictionary Billett search. See evidence/live-browser-checkpoint18.json.
- Source ledgers: exact printed Goethe rows 256–395, source links in TSV, independent fields 36–43; overlap candidates 641–720. Never treat a partial/source check as full certification.
