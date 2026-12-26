/* Reproduce the production catalog loaders offline, without DOM, accounts or Firebase.
 * Run from any directory: node scripts/audit_catalog.mjs [--output=FILE]
 * Exit 1 on confirmed source/loader integrity errors; completeness findings are separate.
 */
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {isDeepStrictEqual} from 'node:util';
import sense from '../js/catalog-sense-review.js';
import translations from '../js/catalog-translations.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const json=p=>JSON.parse(read(p));
const src=read('index.html');
const slice=(a,b)=>{
 const i=src.indexOf(a),j=src.indexOf(b,i+a.length);
 if(i<0||j<0)throw Error('Production extraction boundary changed: '+a+' / '+b);
 return src.slice(i,j);
};
const one=pattern=>{const m=src.match(pattern);if(!m)throw Error('Missing production function: '+pattern);return m[0];};
const primary=sense.primaryManifest(json('data/integraticum_dictionary_cards_unverified.json'));
const compact=sense.compactManifest(json('data/legacy_compact/manifest.json'),primary);
const legacy=primary.files.flatMap(p=>json('data/'+p));
const packed=compact.files.flatMap(p=>json('data/legacy_compact/'+p).map(sense.decodeLegacyRow));
const sets=json('data/thematic_sets/reviewed.json'),context=json('data/context_training/reviewed.json');
const reviewed={
 A1:json('data/integraticum_a1_reviewed.json'),A2:json('data/integraticum_a2_reviewed.json'),
 B1:json('data/b1_catalog/manifest.json').files.flatMap(p=>json('data/b1_catalog/'+p))
};
const code=[
 slice('const CATALOG=[',"const KEY='integraticum-v02'"),
 slice("  const LEGACY_SOURCE = ", "  const nativeWordView"),
 slice("  const builtIn = [...CATALOG];","  let dictionaryPage"),
 one(/function norm\(s\)\{[^}]*\}/),
 slice('  const fold = text','  let dictionaryIndex'),
 slice('function reviewedLexeme(w)','function cardSourceNote(w)'),
 slice('function nounLearningForms(w)','function lexicalGlosses(w,lang)'),
 slice('function verbLearningForms(w)','function regularConjugation(w)'),
];
code.push(
 slice('function governedCases(w)','/* Index only production pools'),
 slice('function allowedVerbTenses(w)','function sameTenseVerbOptions'),
 slice('function contextRowAllowed(r,w)','function contextualQuestion'),
 slice('function thematicSets()','function thematicTitle(set)'),
 one(/function translation\(w\)\{[^}]*\}/),
 slice('  const catalogLoadMetrics=','})();\n\n\nfunction topicIcon')
   .replace("  loadDictionary(LEGACY_SOURCE, 'legacy'", "  const loadingLegacy=loadDictionary(LEGACY_SOURCE, 'legacy'")
   .replace("  fetchCards('data/context_training/reviewed.json')","  const loadingContext=fetchCards('data/context_training/reviewed.json')")
   .replace("  fetchCards('data/thematic_sets/reviewed.json')","  const loadingSets=fetchCards('data/thematic_sets/reviewed.json')")
   .replace("  Promise.all([loadingA1,loadingA2,loadingB1Rows])","  const loadingB1=Promise.all([loadingA1,loadingA2,loadingB1Rows])")
);
const run=new Function('window','fetch','performance','console',[
 'return (async()=>{let page="audit",contextTrainingRows=[],reviewedThematicSets=[],thematicLoadFailed=false,thematicValidationCache=null;const data={lang:"ru"};',
 ...code,
 'await Promise.all([loadingA1,loadingA2,loadingLegacy,loadingContext,loadingSets,loadingB1]);',
 'return {cards:CATALOG,parts:reviewedParts,metrics:catalogLoadMetrics,context:contextTrainingRows,sets:thematicSets(),status:{...status,b1:b1State,full:window.integraticumFullCatalog},visible:window.integraticumDictionaryCount,api:{hasLearningCard,canLearnInLanguage,reviewedLexeme,nounLearningForms,verbLearningForms,governedCases,contextRowAllowed,lexicalTranslation,translation:(w,lang)=>{data.lang=lang;return translation(w)},reviewedCatalogLevel}};})()'
].join('\n'));
async function assemble(forcePrimary){
 const window={integraticumSenseReview:sense,integraticumTranslations:translations,integraticumReleaseDictionaryCaches(){}};
 const logs=[];
 const fetch=async path=>{
  if(forcePrimary&&path==='data/legacy_compact/manifest.json')return {ok:false,status:503};
  return {ok:true,status:200,json:async()=>json(path)};
 };
 const logger={error:(...args)=>logs.push(['error',...args.map(String)]),warn:(...args)=>logs.push(['warn',...args.map(String)])};
 const r=await run(window,fetch,performance,logger);
 r.logs=logs;
 return r;
}
const [runtime,fallback]=await Promise.all([assemble(false),assemble(true)]);
const {cards,api,parts}=runtime;
const byId=new Map(cards.map(w=>[w.id,w]));
const visible=cards.filter(w=>!w.dictionary_duplicate);
const critical={};
const issue=(key,detail)=>{(critical[key]??=[]).push(detail);};
const buckets=(items,fn)=>Object.fromEntries([...items.reduce((m,w)=>{const k=fn(w);m.set(k,(m.get(k)||0)+1);return m;},new Map())].sort(([a],[b])=>a.localeCompare(b)));
const text=v=>typeof v==='string'&&v.trim()!==''&&!['—','-','Перевод на проверке'].includes(v.trim());
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const fmt=r=>r.metrics.requests.find(x=>x.format)?.format;
if(!isDeepStrictEqual(legacy,packed))issue('storageParity','Primary and compact decoded records differ');
for(const [name,r] of [['compact',runtime],['primary',fallback]]){
 if(r.status.full!=='ready'||fmt(r)!==name||r.logs.some(l=>l[0]==='error'))issue('loaderFailure',{name,status:r.status,logs:r.logs});
 if(r.cards.length!==new Set(r.cards.map(w=>w.id)).size)issue('duplicateRuntimeIds',name);
}
if(!isDeepStrictEqual(cards,fallback.cards))issue('runtimeParity','Compact and fallback runtime cards differ');
if(runtime.visible!==visible.length)issue('visibleCount',{expected:visible.length,actual:runtime.visible});
const sourceStats={};
for(const [source,rows] of Object.entries(reviewed)){
 const directFields=['forms','definition_de','grammar_hint','example','example_ru','source_evidence','translations_ru','translations_uk'];
 let aliases=0,retained=0,adapted=0;
 for(const r of rows){
  const w=byId.get(r.id);
  if(!w){issue('missingReviewedId',r.id);continue;}
  if(w.de!==r.de||w.part!==(parts[r.part]||r.part))issue('reviewedIdentity',{id:r.id,source});
  for(const k of directFields)if(!isDeepStrictEqual(w[k],r[k]))issue('reviewedFieldMismatch',{id:r.id,source,field:k});
  for(const lang of ['ru','uk']){
   if(w[lang]!==translations.read(r,lang))issue('reviewedTranslationMismatch',{id:r.id,source,lang});
   const direct=translations.clean(r[lang]),list=translations.clean(r['translations_'+lang]);
   if(direct&&list&&direct!==list)issue('sourceTranslationFieldConflict',{id:r.id,source,lang,direct,list});
  }
  const level=source==='B1'?api.reviewedCatalogLevel(r):source;
  if(w.level!==level||w.level_verified!==Boolean(level))issue('reviewedLevelMismatch',{id:r.id,source,level});
  if(r.combined_into){
   aliases++;
   const target=byId.get(r.combined_into);
   if(!w.dictionary_duplicate||!target||target.dictionary_duplicate||!target.usageVariants?.some(v=>v.id===r.id))issue('aliasIntegrity',{id:r.id,target:r.combined_into});
  }else if(w.dictionary_duplicate)issue('unexpectedReviewedDuplicate',r.id);
  if(r.sense_review?.grammar_review?.status==='retained')retained++;
  if(r.sense_review?.grammar_review?.status==='adapted')adapted++;
 }
 sourceStats[source]={rows:rows.length,aliases,retainedGrammar:retained,adaptedGrammar:adapted,sourceRussian:rows.filter(r=>text(translations.read(r,'ru'))).length,sourceUkrainian:rows.filter(r=>text(translations.read(r,'uk'))).length,effectiveLevels:buckets(rows.map(r=>byId.get(r.id)).filter(Boolean),w=>w.level||'unknown')};
}
const reviews=sense.embeddedLegacyReviews(legacy,primary);
const legacyStats={rows:legacy.length,embeddedReviews:reviews.size,sameIdReviewedReplacements:0,senseHolds:0,additionalPresentationHolds:0,sourceRussianRows:0,sourceUkrainianRows:0,correctedSenses:0,structuralCorrections:0};
const holdIds=[];
for(const r of legacy){
 const id='dict_'+r.id,w=byId.get(id),rev=r.legacy_review,s=rev?.sense;
 if(text(translations.clean(r.translation_candidates_ru)))legacyStats.sourceRussianRows++;
 if(text(translations.read(r,'uk')))legacyStats.sourceUkrainianRows++;
 if(s?.status==='hold')legacyStats.senseHolds++;
 else if(rev?.presentation?.fields?.learningBlocked)legacyStats.additionalPresentationHolds++;
 if(s?.status==='corrected')legacyStats.correctedSenses++;
 if(s?.grammar)legacyStats.structuralCorrections++;
 if(!w){issue('missingLegacyId',id);continue;}
 if(w.a1Reviewed||w.a2Reviewed||w.b1Reviewed){legacyStats.sameIdReviewedReplacements++;continue;}
 if(s?.status==='hold'||rev?.presentation?.fields?.learningBlocked){
  holdIds.push(id);
  if(!w.learningBlocked||api.hasLearningCard(w))issue('heldCardTrainable',id);
 }
 if(s?.status==='corrected'){
  if(w.ru!==s.ru||!isDeepStrictEqual(w.translations_ru,s.translations_ru))issue('legacySenseMismatch',id);
  if(s.grammar)for(const k of ['de','part','forms','definition_de','grammar_hint']){
   if(w[k]!==(['de','part'].includes(k)?s[k]:s.grammar[k]))issue('legacyGrammarMismatch',{id,field:k});
  }
 }
 if(w.uk!==translations.read(r,'uk'))issue('legacyUkrainianMismatch',id);
}
const origin=w=>w.a1Reviewed?'A1':w.a2Reviewed?'A2':w.b1Reviewed?'B1':w.id.startsWith('dict_')?'legacy':'builtin';
const coverage={};
for(const name of ['A1','A2','B1','legacy','builtin','all']){
 const all=cards.filter(w=>name==='all'||origin(w)===name),shown=all.filter(w=>!w.dictionary_duplicate),train=shown.filter(api.hasLearningCard);
 const stat=rows=>({total:rows.length,ru:rows.filter(w=>text(w.ru)).length,uk:rows.filter(w=>text(w.uk)).length,both:rows.filter(w=>text(w.ru)&&text(w.uk)).length,neither:rows.filter(w=>!text(w.ru)&&!text(w.uk)).length,ruFallbackInUk:rows.filter(w=>!text(w.uk)&&text(w.ru)&&api.lexicalTranslation(w,'uk')===w.ru.trim()).length,ukFallbackInRu:rows.filter(w=>!text(w.ru)&&text(w.uk)&&api.lexicalTranslation(w,'ru')===w.uk.trim()).length});
 coverage[name]={assembled:stat(all),visible:stat(shown),learnable:stat(train),blocked:all.filter(w=>w.learningBlocked).length,hiddenDuplicates:all.length-shown.length,levels:buckets(shown,w=>w.level_verified?w.level:'unknown')};
}
const exactGlossGroups=new Map();
for(const w of visible.filter(api.hasLearningCard)){
 if(!text(w.ru))continue;
 const k=JSON.stringify([w.de.trim().normalize('NFC'),w.part,w.ru.trim().normalize('NFC')]);
 (exactGlossGroups.get(k)||exactGlossGroups.set(k,[]).get(k)).push(w.id);
}
const duplicates=[...exactGlossGroups.entries()].filter(([,ids])=>ids.length>1).map(([key,ids])=>({key:JSON.parse(key),ids}));
const verified=visible.filter(api.reviewedLexeme);
const verifiedTranslationCoverage=Object.fromEntries(['A1','A2','B1'].map(level=>{
 const group=verified.filter(w=>w.level===level),uk=group.filter(w=>text(w.uk)).length;
 return [level,{cards:group.length,ru:group.filter(w=>text(w.ru)).length,uk,missingUk:group.length-uk}];
}));
const grammar={reviewed:verified.length,parts:buckets(verified,w=>w.part),nounArticleExercise:0,nounPluralExercise:0,verbFormsExercise:0,verbGovernanceExercise:0,nounNoForms:[],verbNoForms:[],nounParserExcluded:[],verbParserExcluded:[]};
for(const w of verified){
 if(w.part==='noun'){
  if(!text(w.forms))grammar.nounNoForms.push(w.id);
  const f=api.nounLearningForms(w);
  if(f){grammar.nounArticleExercise++;if(f.plurals.length)grammar.nounPluralExercise++;}else grammar.nounParserExcluded.push(w.id);
 }
 if(w.part==='verb'){
  if(!text(w.forms))grammar.verbNoForms.push(w.id);
  if(api.verbLearningForms(w))grammar.verbFormsExercise++;else grammar.verbParserExcluded.push(w.id);
  if(api.governedCases(w).length)grammar.verbGovernanceExercise++;
 }
}
const setIds=new Set(runtime.sets.map(s=>s.id)),setRejected=[];
for(const set of sets){
 if(setIds.has(set.id))continue;
 const invalid=set.wordIds.filter(id=>{const w=byId.get(id);return !api.reviewedLexeme(w)||w.level!==set.level||!api.lexicalTranslation(w,'ru');});
 setRejected.push({id:set.id,invalid});
}
if(setRejected.length)issue('thematicSetsRejected',setRejected);
const contextStats={source:context.length,passedLoader:runtime.context.length,eligible:0,missingCard:[],wrongLevel:[],notReviewed:[],excludedByGrammar:[],other:[]};
for(const r of runtime.context){
 const w=byId.get(r.id),key=r.id+' | '+r.prompt;
 if(!w)contextStats.missingCard.push(key);
 else if(w.level!==r.level)contextStats.wrongLevel.push(key);
 else if(!api.reviewedLexeme(w))contextStats.notReviewed.push(key);
 else if(!api.contextRowAllowed(r,w))contextStats.excludedByGrammar.push(key);
 else contextStats.eligible++;
}
if(runtime.context.length!==context.length)issue('invalidContextRows',{source:context.length,loaded:runtime.context.length});
if(contextStats.missingCard.length)issue('danglingContextCardIds',contextStats.missingCard);
if(contextStats.wrongLevel.length)issue('wrongContextCardLevel',contextStats.wrongLevel);
// A translation's absence is never allowed to become another language's gloss or an exercise.
const languageGuard={};
for(const lang of ['ru','uk']){
 const other=lang==='ru'?'uk':'ru';
 const missing=cards.filter(w=>!text(w[lang]));
 const own=cards.filter(w=>text(w[lang]));
 const fallback=missing.filter(w=>api.lexicalTranslation(w,lang)!=='');
 const eligibleMissing=missing.filter(w=>api.canLearnInLanguage(w,lang));
 const ordinaryFallback=missing.filter(w=>text(w[other])&&api.translation(w,lang)===w[other].trim());
 const altered=own.filter(w=>api.lexicalTranslation(w,lang)!==w[lang].trim()||api.translation(w,lang)!==w[lang].trim());
 for(const [key,list] of [['lexicalFallback',fallback],['eligibleWithoutTranslation',eligibleMissing],['ordinaryFallback',ordinaryFallback],['alteredOwnTranslation',altered]])
  if(list.length)issue('translationLanguageGuard',{lang,key,ids:list.map(w=>w.id)});
 languageGuard[lang]={missing:missing.length,own:own.length,lexicalFallback:fallback.length,eligibleWithoutTranslation:eligibleMissing.length,ordinaryFallback:ordinaryFallback.length,alteredOwnTranslation:altered.length,visibleLearnable:visible.filter(w=>api.canLearnInLanguage(w,lang)).length,visibleMissingExcludingBlocked:visible.filter(w=>api.hasLearningCard(w)&&!api.canLearnInLanguage(w,lang)).length};
}
const report={
 version:2,scope:'Offline audit of production dictionary loaders and final assembled official catalog; no browser, Firebase, student data or independent semantic certification.',
 storage:{primaryFiles:primary.files.length,compactFiles:compact.files.length,rows:primary.rows,rawEqual:isDeepStrictEqual(legacy,packed),rawSha256:hash(legacy),runtimeEqual:isDeepStrictEqual(cards,fallback.cards),runtimeSha256:hash(cards),compactStatus:runtime.status,primaryFallbackStatus:fallback.status},
 sources:sourceStats,legacy:legacyStats,
 totals:{assembled:cards.length,visible:visible.length,hiddenDuplicates:cards.length-visible.length,learningBlocked:cards.filter(w=>w.learningBlocked).length,visibleLearningBlocked:visible.filter(w=>w.learningBlocked).length,visibleLearnable:visible.filter(api.hasLearningCard).length,allLearnable:cards.filter(api.hasLearningCard).length,verified:verified.length,effectiveLevels:buckets(visible,w=>w.level_verified?w.level:'unknown'),heldIds:holdIds},
 translationCoverage:coverage,verifiedTranslationCoverage,
 languageGuard,
 displayFallback:{confirmed:Object.values(languageGuard).some(x=>x.ordinaryFallback||x.lexicalFallback),visibleLearnableOrdinaryDisplay:visible.filter(w=>api.hasLearningCard(w)&&!text(w.uk)&&text(w.ru)&&api.translation(w,'uk')===w.ru).length,description:'Missing translations are labelled for display and excluded from language-specific learning; data completeness remains a separate issue.'},
 duplicates:{note:'Exact German headword + part + Russian text only; candidates for editorial review, not a safe basis for automatic deletion.',groups:duplicates.length,cards:duplicates.reduce((n,g)=>n+g.ids.length,0),candidates:duplicates},
 grammar:{...grammar,note:'Exercise parser exclusions are not proof of linguistic errors; complex and plural-only forms are intentionally excluded.'},
 thematic:{source:sets.length,active:runtime.sets.length,byLevel:buckets(runtime.sets,s=>s.level),rejected:setRejected},
 context:{...contextStats,note:'Rows may deliberately be ineligible because of the CEFR and grammar filters. No semantic review of question alternatives is implied.'},
 critical,criticalCategories:Object.keys(critical).length,
 remainingCodeIssues:{publishedSetProjection:'publishSet copies only de/ru/uk/part/level/topic/forms/example/note, defaults an absent level to A1 and does not retain provenance or blocking state; analysis only, actual account data not inspected.'}
};
const opts=process.argv.slice(2),out=opts.find(s=>s.startsWith('--output='));
if(out)writeFileSync(out.slice(9),JSON.stringify(report,null,2)+'\n');
else console.log(JSON.stringify(report,null,2));
if(report.criticalCategories)process.exitCode=1;
