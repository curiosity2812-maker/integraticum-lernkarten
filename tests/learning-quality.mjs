import {readFileSync} from 'node:fs';
import senseReview from '../js/catalog-sense-review.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const s=read('index.html');
const a=s.indexOf('const exerciseRegistry='),b=s.indexOf('function startSession('),c=s.indexOf('function norm(s)'),d=s.indexOf('function checkTyped()'),l=s.indexOf('function reviewedCatalogLevel(');
const m=s.indexOf('function refreshPendingVerbQuestions('),n=s.indexOf('function resumeLearning(i)',m);
const u=s.indexOf('function learningInstruction('),v=s.indexOf('function lexicalControls(',u);
const code=s.slice(u,v)+'\n'+s.slice(a,b)+'\n'+s.slice(c,d)+'\n'+s.slice(l,s.indexOf('\n  }',l)+4)+'\n'+s.slice(m,n);
const lists=['data/integraticum_a1_reviewed.json','data/integraticum_a2_reviewed.json',...Array.from({length:11},(_,i)=>'data/b1_catalog/cards_'+String(i+1).padStart(2,'0')+'.json')].map(p=>JSON.parse(read(p)));
const sets=JSON.parse(read('data/thematic_sets/reviewed.json'));
const bank=JSON.parse(read('data/context_training/reviewed.json'));
// Every reviewed synonym pair needs a bilingual, answer-independent sense cue.
const parseInlineConstant=(name,open,close)=>{
 const line=s.split('\n').find(row=>row.startsWith('const '+name+'=Object.freeze('));
 if(!line)throw Error('Missing constant '+name);
 return JSON.parse(line.slice(line.indexOf(open),line.lastIndexOf(close)+1));
};
const synonymRows=parseInlineConstant('lexicalRelationRows','[',']').filter(row=>row[0]==='synonyms');
const synonymCues=parseInlineConstant('synonymPromptCues','{','}');
const reviewedById=new Map(lists.flat().map(w=>[w.id,w]));
const wordTokens=value=>String(value||'').toLowerCase().normalize('NFC').match(/[\p{L}]+/gu)||[];
const containsLemma=(cue,lemma)=>{
 const words=wordTokens(lemma.replace(/^(der|die|das|sich)\s+/i,''));
 const tokens=wordTokens(cue);
 return words.length>0&&tokens.some((_,i)=>words.every((word,j)=>tokens[i+j]===word));
};
for(const [,from,to,ru,de] of synonymRows){
 const cue=synonymCues[ru+'\u0000'+de];
 if(!Array.isArray(cue)||cue.length!==2||cue.some(t=>typeof t!=='string'||!t.trim()))throw Error('Missing bilingual synonym context '+from+' '+to);
 if(/[A-Za-zÄÖÜäöüß]/.test(cue[0]))throw Error('German text exposed in Russian context '+from+' '+to);
 for(const id of [from,to]){
  const word=reviewedById.get(id);
  if(!word)throw Error('Unknown synonym ID '+id);
  if(containsLemma(cue[1],word.de))throw Error('Synonym context exposes lemma '+id+': '+cue[1]);
 }
}
console.log('SYNONYM_CONTEXT_CHECK '+JSON.stringify({pairs:synonymRows.length,uniqueContexts:Object.keys(synonymCues).length}));
// Exercise the actual cue function in both directions, not just the stored explanations.
const cueStart=s.indexOf('const formationPromptCues=');
const cueEnd=s.indexOf('for(const [mode,from,to,ru,de] of lexicalRelationRows)',cueStart);
if(cueStart<0||cueEnd<=cueStart)throw Error('Relation cue implementation missing');
const cueApi=new Function(s.slice(cueStart,cueEnd)+'\nreturn {relationPromptCue,reverseFormationCues};')();
let antonymCount=0,formationCount=0,reverseCount=0;
const checkCue=(cue,targets,label)=>{
 if(!Array.isArray(cue)||cue.length!==2||cue.some(t=>typeof t!=='string'||!t.trim()))throw Error('Missing bilingual relation context '+label);
 if(/[A-Za-zÄÖÜäöüß]/.test(cue[0]))throw Error('German text exposed in Russian context '+label);
 for(const word of targets)if(containsLemma(cue[1],word.de))throw Error('Relation context exposes answer '+label+': '+cue[1]);
};
for(const [mode,from,to,ru,de] of parseInlineConstant('lexicalRelationRows','[',']')){
 if(mode==='synonyms')continue;
 const a=reviewedById.get(from),b=reviewedById.get(to);
 if(!a||!b)throw Error('Unknown relation card '+from+' '+to);
 if(mode==='antonyms'){
  antonymCount++;
  checkCue(cueApi.relationPromptCue(mode,a,{ru,de},'de'),[a,b],from+' '+to);
 }else if(mode==='word_formation'){
  formationCount++;
  checkCue(cueApi.relationPromptCue(mode,a,{ru,de},'de'),[b],from+' '+to);
  if(cueApi.reverseFormationCues[to]){
   reverseCount++;
   checkCue(cueApi.reverseFormationCues[to],[a],to+' '+from);
  }
 }
}
console.log('OTHER_RELATION_CONTEXT_CHECK '+JSON.stringify({antonyms:antonymCount,formations:formationCount,reverseFormations:reverseCount}));
const run=new Function('lists','reviewedThematicSets','bank',code+'\n'+String.raw`
const uiText=(ru,de)=>ru;
const pool=lists.flatMap((rows,i)=>rows.map(w=>({...w,part:({adjective:'adj',adverb:'adv',conjunction:'conj',expression:'phrase'})[w.part]||w.part,official:true,level:i<2?w.level:reviewedCatalogLevel(w),level_verified:i<2||!!reviewedCatalogLevel(w),a1Reviewed:i===0,a2Reviewed:i===1,b1Reviewed:i>=2,dictionary_duplicate:!!w.combined_into,ru:w.translations_ru.join('; '),uk:w.uk||''}))).filter(reviewedLexeme);
const byId=new Map(pool.map(w=>[w.id,w]));
let checks=0;
const assert=(ok,message)=>{if(!ok)throw Error(message);checks++};
const coverage={};
const seed=()=>.5;
const reviewedAmbiguityExamples=[
 ['dict_961db19e767063292466','dict_c4fb7d294eb1dcd206af'],
 ['dict_f1061c6bc79f3ca0eddb','dict_9936f0644a872fee84dc'],
 ['b1-einnahme-revenue','b1-einkommen-income'],
 ['b1-anklopfen-door','b1-klopfen-surface'],
 ['b1-schliessen-hours','dict_1e78e84cabafea8814a9'],
 ['b1-gleich-indifferent','a1-268-3'],
 ['b1-eventuell-possibly','b1-offenbar-apparently'],
 ['a1-251-4','a1-422-1'],
 ['a1-251-4','a1-532-1'],
 ['dict_f99cd1f30038ccbfadd0','dict_f17206340434c44bb501']
];
for(const [a,b] of reviewedAmbiguityExamples){
 const x=byId.get(a),y=byId.get(b);
 assert(x&&y,'missing reviewed ambiguity example '+a+' '+b);
 assert(qualityConflict(x,y,'ru')&&qualityConflict(y,x,'ru'),'context-dependent distractor exclusion '+a+' '+b);
}
// Regression fixtures based on the actual update 19 screenshots.
// A valid fallback is preferable to three unrelated distractors.
const screenshotCases=[
 ['bank-seat',['das Schwimmbad','das Kino','das Lokal','die Tür','die Tasche','die Lampe','der Dank']],
 ['moment-time',['der Regen']],
 ['ein-bisschen-amount',['das Glas','am besten','wie viel']]
];
for(const [id,blocked] of screenshotCases){
 const w=byId.get(id);assert(!!w,'missing screenshot fixture '+id);
 for(const mode of ['translation','reverse_choice','listening']){
  const out=qualityDistractors(w,pool,'ru',seed,3,()=>true,mode);
  assert(!out.some(x=>blocked.includes(x.de)),'screenshot distractor regression '+id+' '+mode);
  if(mode==='translation')assert(out.every(x=>qualityGroups(w).some(g=>qualityGroups(x).includes(g))),'semantic class missing '+id);
 }
}
assert(!qualityGroups({id:'bank-seat',de:'die Bank'}).some(g=>qualityGroups({id:'bank-finance',de:'die Bank'}).includes(g)),'Bank homonym conflated');
const seat=byId.get('bank-seat'),moment=byId.get('moment-time');
const unrelated={...seat,id:'fake-cinema',de:'das Kino',ru:'кинотеатр',topic:seat.topic,topics:seat.topics};
assert(!qualityRank(seat,[unrelated],'ru',seed).length,'shared broad topic accepted');
const oldChoices={mode:'reverse_choice',index:1,correct:1,results:[{ok:true}],queue:[{id:moment.id,exercise:'cards'},{id:seat.id,question:{mode:'reverse_choice',options:['das Schwimmbad','das Kino','die Bank','das Lokal']}}]};
assert(refreshPendingPedagogicalQuestions(oldChoices,id=>byId.get(id),pool,'ru',seed),'legacy weak choices not migrated');
assert(oldChoices.index===1&&oldChoices.correct===1&&oldChoices.results.length===1&&oldChoices.queue[0].exercise==='cards','completed progress lost in quality migration');
assert(!oldChoices.queue[1].question?.options?.includes('das Kino'),'legacy weak options retained');
assert(!refreshPendingPedagogicalQuestions(oldChoices,id=>byId.get(id),pool,'ru',seed),'quality migration is not idempotent');
contextTrainingRows=bank;
assert(!contextualQuestion('context_choice',seat,'ru',seed)?.options.includes('Tasche'),'reported context still offered');
const cached=new Map();
for(const w of pool){
 const out=qualityDistractors(w,pool,'ru',seed);
 cached.set(w.id,out);
 const level=w.level||'unknown',stat=coverage[level]??(coverage[level]={cards:0,fourOptions:0,fallback:0,sets:0,setCards:0});
 stat.cards++;
 if(out.length===3)stat.fourOptions++;else stat.fallback++;
 assert(out.every(x=>x.part===w.part&&!qualityConflict(w,x,'ru')),'invalid distractor '+w.id);
 assert(new Set([w,...out].map(x=>x.id)).size===out.length+1,'duplicate '+w.id);
 assert(out.every(x=>!/[A-Za-zÄÖÜäöüß]/.test(exerciseGloss(x,'ru'))),'German answer leak '+w.id);
 const reverse=lexicalQuestion('reverse_choice',w,pool,'ru',seed);
 if(reverse){
  assert(reverse.options.length===4&&reverse.options.includes(w.de),'reverse '+w.id);
  const article=qualityArticle(w);
  assert(!article||reverse.optionDetails.some(x=>x.id!==w.id&&qualityArticle(x)===article),'unique correct gender '+w.id);
 }
}
const a1Audit={cards:0,classified:0,unclassified:0,translationFour:0,reverseFour:0,byPart:{},unclassifiedIds:[]};
const actualAudit={seededQuestions:0,genderLeaks:0,formationQuestions:0,ambiguousListening:0,ambiguousMatching:0,examples:[]};
for(const w of pool.filter(x=>x.level==='A1')){
 const groups=qualityGroups(w),out=cached.get(w.id);
 const rev=qualityDistractors(w,pool,'ru',seed,3,()=>true,'reverse_choice');
 const part=a1Audit.byPart[w.part]??={cards:0,classified:0,translationFour:0,reverseFour:0};
 a1Audit.cards++;part.cards++;
 if(groups.length){a1Audit.classified++;part.classified++;}else{a1Audit.unclassified++;a1Audit.unclassifiedIds.push(w.id);}
 if(out.length===3){a1Audit.translationFour++;part.translationFour++;}
 if(rev.length===3){a1Audit.reverseFour++;part.reverseFour++;}
 assert(out.every(x=>x.level==='A1'&&qualityGroups(x).some(g=>groups.includes(g))),'A1 translation without semantic evidence '+w.id);
 assert(rev.every(x=>x.level==='A1'&&!qualityConflict(w,x,'ru')),'A1 invalid reverse choice '+w.id);
 for(const value of [.13,.51,.89]){
  const rng=()=>value;
  const q=lexicalQuestion('reverse_choice',w,pool,'ru',rng);
  if(q){
   actualAudit.seededQuestions++;
   const article=qualityArticle(w);
   const leak=article&&!q.optionDetails.some(x=>x.id!==w.id&&qualityArticle(x)===article);
   if(leak)actualAudit.genderLeaks++;
   assert(!leak,'unique correct gender '+w.id);
  }
  const formation=lexicalQuestion('word_formation',w,pool,'ru',rng);
  if(formation){
   actualAudit.formationQuestions++;
   const target=byId.get(formation.relation.targetId);
   assert(formation.optionDetails.filter(x=>x.id!==target.id).every(x=>qualityFormationClose(target,x)),'formation lacks morphological evidence '+w.id);
  }
 }
 if(qualityHasMultipleSenses(w,pool,'ru')){
  if(lexicalQuestion('listening',w,pool,'ru',seed))actualAudit.ambiguousListening++;
  if(lexicalQuestion('matching',w,pool,'ru',seed))actualAudit.ambiguousMatching++;
  assert(!lexicalQuestion('listening',w,pool,'ru',seed)&&!lexicalQuestion('matching',w,pool,'ru',seed),'ambiguous isolated prompt '+w.id);
 }
 if(['bank-seat','bank-finance','moment-time','ein-bisschen-amount','anfangen-begin'].includes(w.id))actualAudit.examples.push({id:w.id,de:w.de,translation:out.map(x=>x.de),reverse:rev.map(x=>x.de),formation:lexicalQuestion('word_formation',w,pool,'ru',seed)?.options||[]});
}
assert(a1Audit.cards===a1Audit.classified+a1Audit.unclassified,'A1 classification accounting');
assert(!qualityGroups(byId.get('goethe-4f1d834edd0c274ec66b-1')).includes('phase-verbs'),'place-specific anfangen conflated');
assert(!qualityGroups(byId.get('a1-251-3')).includes('movement'),'gehen functioning conflated');
console.log('A1_CONTRAST_AUDIT '+JSON.stringify({...a1Audit,unclassifiedIds:a1Audit.unclassifiedIds.slice(0,25)}));
console.log('A1_ACTUAL_QUESTIONS '+JSON.stringify(actualAudit));
const a2Audit={cards:0,classified:0,translationFour:0,reverseFour:0,seededQuestions:0,formationQuestions:0,genderLeaks:0,ambiguousListening:0,ambiguousMatching:0,unclassifiedIds:[],examples:[]};
for(const w of pool.filter(x=>x.level==='A2')){
 a2Audit.cards++;
 const groups=qualityGroups(w),out=cached.get(w.id);
 if(groups.length)a2Audit.classified++;else a2Audit.unclassifiedIds.push(w.id);
 if(out.length===3)a2Audit.translationFour++;
 assert(out.every(x=>withinLearningLevel(w,x)&&groups.some(g=>qualityGroups(x).includes(g))&&!qualityConflict(w,x,'ru')),'A2 invalid translation '+w.id);
 const reverse=qualityDistractors(w,pool,'ru',seed,3,()=>true,'reverse_choice');
 if(reverse.length===3)a2Audit.reverseFour++;
 for(const value of [.13,.51,.89]){
  const q=lexicalQuestion('reverse_choice',w,pool,'ru',()=>value);
  if(q){
   a2Audit.seededQuestions++;
   const article=qualityArticle(w);
   const leak=article&&!q.optionDetails.some(x=>x.id!==w.id&&qualityArticle(x)===article);
   if(leak)a2Audit.genderLeaks++;
   assert(!leak,'A2 unique gender '+w.id);
   assert(q.optionDetails.every(x=>withinLearningLevel(w,byId.get(x.id))),'A2 above level '+w.id);
  }
  const form=lexicalQuestion('word_formation',w,pool,'ru',()=>value);
  if(form){
   a2Audit.formationQuestions++;
   const target=byId.get(form.relation.targetId);
   assert(form.optionDetails.filter(x=>x.id!==target.id).every(x=>qualityFormationClose(target,x)),'A2 formation lacks morphological evidence '+w.id);
  }
 }
 if(qualityHasMultipleSenses(w,pool,'ru')){
  if(lexicalQuestion('listening',w,pool,'ru',seed))a2Audit.ambiguousListening++;
  if(lexicalQuestion('matching',w,pool,'ru',seed))a2Audit.ambiguousMatching++;
  assert(!lexicalQuestion('listening',w,pool,'ru',seed)&&!lexicalQuestion('matching',w,pool,'ru',seed),'A2 ambiguous isolated prompt '+w.id);
 }
 if(['dict_ed6a73d23a2869705d34','a2-schloss-lock-reviewed','dict_1222775efb369844871e','dict_1222775efb369844871e-medical','dict_c4fb7d294eb1dcd206af','dict_c4fb7d294eb1dcd206af-leaf','dict_96b8b60d685f9dbfbec7','dict_7fce3b69d8926de1a8e7'].includes(w.id))a2Audit.examples.push({id:w.id,de:w.de,translation:out.map(x=>x.de),reverse:reverse.map(x=>x.de)});
}
for(const [x,y] of [['dict_ed6a73d23a2869705d34','a2-schloss-lock-reviewed'],['dict_1222775efb369844871e','dict_1222775efb369844871e-medical'],['dict_c4fb7d294eb1dcd206af','dict_c4fb7d294eb1dcd206af-leaf'],['dict_6ee39f61981a72bc6c0d','a2-creme-food-reviewed'],['dict_506024344073c1f12e19','a2-dunkel-colour-reviewed']]){
 assert(byId.has(x)&&byId.has(y),'missing A2 homonym fixture '+x);
 assert(!qualityGroups(byId.get(x)).some(g=>qualityGroups(byId.get(y)).includes(g)),'A2 homonym groups overlap '+x);
}
console.log('A2_CONTRAST_AUDIT '+JSON.stringify(a2Audit));
const b1Audit={cards:0,classified:0,pass1:0,translationFour:0,fallback:0,seededQuestions:0,genderLeaks:0};
for(const [name,ids] of Object.entries(b1ContrastSpecs)){
 assert(ids.length>=4&&new Set(ids).size===ids.length,'invalid B1 group '+name);
 assert(ids.every(id=>byId.get(id)?.level==='B1'),'unverified B1 group '+name);
 assert(new Set(ids.map(id=>byId.get(id).part)).size===1,'mixed parts in B1 group '+name);
}
for(const w of pool){
 const groups=qualityGroups(w);
 if(w.level!=='B1'){assert(!groups.some(g=>String(g).startsWith('b1:')),'B1 group leaked to lower level '+w.id);continue;}
 b1Audit.cards++;if(groups.length)b1Audit.classified++;
 const out=cached.get(w.id);if(out.length===3)b1Audit.translationFour++;else b1Audit.fallback++;
 assert(out.every(x=>withinLearningLevel(w,x)&&groups.some(g=>qualityGroups(x).includes(g))&&!qualityConflict(w,x,'ru')),'B1 translation without evidence '+w.id);
 if(b1ContrastGroups(w).length)b1Audit.pass1++;
 for(const value of [.13,.51,.89]){
  const q=lexicalQuestion('reverse_choice',w,pool,'ru',()=>value);if(!q)continue;
  b1Audit.seededQuestions++;
  const article=qualityArticle(w),leak=article&&!q.optionDetails.some(x=>x.id!==w.id&&qualityArticle(x)===article);
  if(leak)b1Audit.genderLeaks++;
  assert(!leak&&q.optionDetails.every(x=>withinLearningLevel(w,byId.get(x.id))),'B1 reverse gender or level '+w.id);
 }
 if(qualityHasMultipleSenses(w,pool,'ru'))assert(!lexicalQuestion('listening',w,pool,'ru',seed)&&!lexicalQuestion('matching',w,pool,'ru',seed),'B1 ambiguous isolated prompt '+w.id);
}
// B1 pass 2: contextual equivalents must never be alternative isolated answers.
assert(b1Audit.cards===2080,'B1 verified catalogue count changed');
for(const key of b1AmbiguousPairs){
 const [x,y]=key.split('\u0000');const left=pool.filter(w=>qualityCore(w.de)===x),right=pool.filter(w=>qualityCore(w.de)===y);
 for(const a of left)for(const b of right)if(a.level==='B1'||b.level==='B1')assert(qualityConflict(a,b,'ru')&&qualityConflict(b,a,'ru'),'B1 ambiguous alternative '+key);
}
const b1InventoryIds=new Set(Object.values(b1ContrastSpecs).flat());
assert(b1InventoryIds.size===1772,'B1 inventory count mismatch after seven obsolete part-of-speech group memberships were removed');
const b1FinalReviewIds=["b1-abonnieren-subscribe","b1-absolut-complete","b1-altenheim-residential-care","b1-allgemein-widely","b1-aenderung-change","b1-anhaben-wear","b1-annehmen-suppose","b1-anstellen-turn-on","b1-anstellen-join-queue","b1-anstrengen-tire","b1-auffordern-ask-to-act","b1-auffordern-ask-to-dance","b1-aufhalten-hold-open","b1-aufheben-keep-for-later","b1-aufmerksam-draw-attention","b1-aufwaerts-improve","b1-essensausgabe-food-serving-counter","b1-ausmachen-not-mind","b1-ausmachen-make-arrangement","b1-aeusserlich-external-use","b1-aussen-from-outside","b1-bedeuten-imply-consequence","b1-bedienen-serve-customer","b1-bereich-field-of-work","b1-bereitliegen-be-ready-for-collection","b1-beschaeftigen-engage-with-topic","b1-beschaeftigen-be-employed","b1-betrieb-bustle","b1-bewegen-move-body-part","b1-bieten-offer-a-price","b1-bieten-provide-opportunity","b1-blitzen-sparkle-eyes","b1-blitz-camera-flash","b1-bloss-warning-emphasis","b1-bloss-wish-emphasis","b1-boot-small-boat","b1-brauchen-no-need-to","b1-brechen-break-a-bone","b1-brechen-bone-breaks","b1-brennen-fire-at-a-place","b1-brennen-burn-with-flame","b1-brennen-light-on","b1-dekorieren-decorate","b1-denken-remember-to","b1-derselbe-the-very-same","b1-diaet-diet-for-weight-loss","b1-dienen-purpose","b1-dienen-as","b1-dienen-service","b1-dienst-shift","b1-doch-wish","b1-dokument-historical-evidence","b1-dreck-own-business","b1-drehen-reflexive-rotate","b1-drehen-about-topic","b1-drin-container","b1-druck-act-pressing","b1-durch-duration","b1-durch-means-cause","b1-durcheinander-simultaneous","b1-duerfen-past-reproach","b1-eben-resigned-acceptance","b1-ebenfalls-also","b1-ebenso-likewise","b1-egal-concessive","b1-eher-earlier","b1-eher-preference","b1-ehrlich-earned","b1-eigentlich-actual","b1-eignen-suitable","b1-eilig-hurry","b1-einbrecher-burglar","b1-eindruck-machen","b1-einfach-intensifier","b1-einfuehren-import","b1-einkauf-shopping","b1-auf-einmal-suddenly","b1-einrichten-furnish","b1-einschliesslich-inclusive","b1-einzelheit-detail","b1-empfangen-signal","b1-empfangen-guests","b1-empfang-receipt","b1-energie-vitality","b1-entfernt-distance","b1-enthalten-contain","b1-enthalten-included","b1-entlang-postposition","b1-entscheiden-decide","b1-unentschieden-draw","b1-entschliessen-resolve","b1-entspannend-relaxing","b1-entstehen-originate","b1-erde-soil","b1-erde-ground","b1-erfuellen-wish","b1-erhoehen-reflexive","b1-erkennen-realize","b1-erleben-experience","b1-ernaehren-support-family","b1-ernst-serious","b1-ernsthaft-seriously","b1-eroeffnen-business","b1-eroeffnen-account","b1-erreichen-achieve","b1-erschrecken-transitive","b1-ersatz-replacement","b1-erst-not-until","b1-erst-before-next","b1-erst-initially","b1-erste-stelle-priority","b1-erwachsen-adult","b1-erwarten-await","b1-es-passive-placeholder","b1-es-identification","b1-etwa-question-particle","b1-fachleute-specialists","b1-fahren-move-vehicle","b1-fallen-decrease","b1-fangen-ball","b1-fangen-animal","b1-farbe-paint","b1-fassen-capture","b1-fassen-resolution","b1-fest-sleep","b1-fest-fixed","b1-festhalten-grip","b1-festlegen-commit","b1-feststehen-confirmed","b1-feststellen-notice","b1-fett-fat-animal","b1-feucht-damp","b1-feucht-humid","b1-flexibel-flexible","b1-fliessend-water","b1-folgen-come-next","b1-form-shape","b1-frei-prescription-free","b1-frei-unrestricted-choice","b1-im-freien-outdoors","b1-frisch-air","b1-fuehren-guide","b1-fuehren-road","b1-funktionieren-relationship","b1-fuer-price","b1-fuer-benchmark","b1-fuer-substitute","b1-fuer-viewpoint","b1-garantieren-guarantee","b1-gebiet-field","b1-gegen-rule","b1-gegen-payment","b1-gegen-time-approx","b1-gegner-opponent-views","b1-gegenueber-attitude","b1-geheimnis-secret","b1-gehen-progress","b1-gehen-fit","b1-gehen-window-facing","b1-gehen-route-direction","b1-gelten-as","b1-gemeinsam-together","b1-genauso-comparison","b1-geniessen-benefit","b1-gerade-straight","b1-geschmack-flavor","b1-gewohnt-accustomed","b1-gott-deity","b1-gott-sei-dank","b1-zugreifen-help-yourself","b1-gross-grown","b1-gruendlich-thorough","b1-gucken-look","b1-nachgucken-look-up","b1-haben-good-situation","b1-halbtags-part-time","b1-halt-modal-particle","b1-halten-maintain-state","b1-halten-food-keep","b1-heim-institution","b1-heimlich-secretly","b1-heissen-meaning","b1-held-hero","b1-helfen-remedy","b1-herr-man","b1-heute-nowadays","b1-humor-style","b1-inhalt-contents","b1-inklusive-included","b1-innerhalb-space","b1-innerhalb-time","b1-irgendein-unspecified","b1-ja-concession","b1-ja-shared-knowledge","b1-ja-warning","b1-je-nach-depending","b1-jung-stay","b1-kabel-wire","b1-kaffee-product","b1-kakao-drink","b1-kandidat-exam","b1-karte-travel-ticket","b1-karte-map","b1-kaum-hardly","b1-klasse-great","b1-kommen-belong","b1-koenig-monarch","b1-konkurrenz-rivalry","b1-konkurrenz-competitors","b1-konsum-consumption","b1-kopieren-paper","b1-koerperlich-physical","b1-kosten-effort","b1-kraeftig-intense","b1-kraftwerk-powerplant","b1-kreativ-creative","b1-kreis-circle","b1-kreis-district","b1-kuss-kiss","b1-noch-lange-nicht","b1-langsam-gradual","b1-laerm-noise","b1-lassen-commission","b1-lassen-permission","b1-laufen-business","b1-laut-source","b1-leben-income","b1-leiden-circumstances","b1-lieb-well-behaved","b1-limonade-soft-drink","b1-link-left-adjective","b1-liste-list","b1-lohnen-worthwhile","b1-los-start-command","b1-los-whats-wrong","b1-loeschen-extinguish","b1-loesen-solve","b1-loesen-buy-ticket","b1-mangel-shortage","b1-material-substance","b1-medizin-treatment","b1-medizin-discipline","b1-mehrere-several","b1-meister-champion","b1-mild-weather","b1-gemischt-varied","b1-mitten-space","b1-moebliert-furnished","b1-moechten-polite-directive","b1-moeglichst-degree","b1-moeglichst-preference","b1-musikalisch-talented","b1-musikalisch-related","b1-naechste-person","b1-nagel-metal","b1-negativ-pessimistic","b1-netz-mesh","b1-netzwerk-social","b1-nichtraucherbereich-area","b1-nie-impossible","b1-nun-mal","b1-ob-whether","b1-oeffentlichkeit-in-public","b1-ordentlich-person","b1-ordentlich-tidy","b1-organisation-planning","b1-organisation-institution","b1-panne-mishap","b1-partner-cooperation","b1-passen-convenient","b1-passiv-inactive","b1-peinlich-embarrassed","b1-pension-go","b1-pensioniert-werden","b1-per-means","b1-persoenlich-own","b1-platz-space","b1-populaer-popular","b1-positiv-favorable","b1-praktisch-almost","b1-prima-excellent","b1-profi-expert","b1-prost-toast","b1-prozess-trial","b1-punkt-punctuation","b1-reagieren-react","b1-realistisch-realistic","b1-recht-law","b1-rein-material","b1-rein-clean","b1-ruhig-permission","b1-runde-lap","b1-runde-group","b1-saemtlich-all","b1-scheinen-seem","b1-schiessen-goal","b1-schlafen-stay","b1-schlagen-heart","b1-schlange-queue","b1-schliessen-automatic","b1-abschliessen-contract","b1-einschliessen-lock","b1-schliessen-business","b1-schliesslich-justification","b1-schnell-brief","b1-schokolade-drink","b1-schon-urge","b1-schon-reassurance","b1-schon-concession","b1-schon-contrast","b1-schoen-agreement","b1-schreiben-pen","b1-schreien-shout","b1-schreien-baby","b1-schritt-step","b1-schuld-blame","b1-schutz-protection-cold","b1-sehen-wait","b1-sichtbar-visible","b1-sinken-ship","b1-sitzen-fit","b1-so-without","b1-so-casual-question","b1-sogenannt-label","b1-sogenannt-ironic","b1-solch-kind","b1-sollen-reported","b1-sondern-correction","b1-soviel-knowledge","b1-sowieso-anyway","b1-sowohl-both","b1-stammen-origin","b1-station-ward","b1-statt-instead","b1-stehen-score","b1-stehen-suit","b1-stelle-passage","b1-stempel-imprint","b1-stil-personal","b1-still-quiet","b1-still-motionless","b1-stinken-smell","b1-strom-electricity","b1-stueck-unit","b1-hinunterstuerzen-fall","b1-sucht-medication","b1-system-method","b1-szene-make","b1-tafel-chocolate","b1-taste-stop","b1-taub-reproach","b1-technik-technology","b1-technisch-interest","b1-teilen-share","b1-zum-teil-partly","b1-tempo-zone","b1-haustier-pet","b1-tod-death","b1-tragen-costs","b1-traene-tear","b1-sport-treiben","b1-trennung-separation","b1-treten-step","b1-treten-kick","b1-trotz-concession","b1-tun-put","b1-typ-person","b1-typ-category","b1-ueber-via","b1-ueber-duration","b1-um-difference","b1-umdrehen-object","b1-umso-intensifier","b1-ungefaehr-approx","b1-unheimlich-intense","b1-vegetarisch-food","b1-veraendern-change","b1-veraendern-reflexive","b1-verdienen-deserve","b1-verlag-publisher","b1-verlangen-price","b1-verlangen-phone","b1-vernuenftig-person","b1-vernuenftig-proposal","b1-verraten-reveal","b1-verrueckt-person","b1-verrueckt-idea","b1-verschwinden-disappear","b1-versicherung-company","b1-versuch-experiment","b1-verwandt-related","b1-video-medium","b1-vielleicht-exclamation","b1-virus-computer","b1-visitenkarte-contact","b1-vor-cause","b1-vor-allem-mainly","b1-voraus-ahead","b1-vorbei-ended","b1-wachsen-size","b1-wachsen-plants","b1-wahl-choice","b1-wahnsinnig-reckless","b1-waehrend-clause","b1-waehrend-preposition","b1-weder-noch","b1-wenden-turn","b1-werk-factory","b1-weshalb-question","b1-weshalb-result","b1-wild-behavior","b1-wieso-reason","b1-wirkung-effect","b1-wirt-host","b1-wohl-assumption","b1-worueber-topic","b1-worum-matter","b1-wunder-miracle","b1-zaehlen-count-objects","b1-zaehlen-rely","b1-zeichen-signal","b1-ziehen-draught","b1-zu-price","b1-zu-score","b1-zufaellig-chance","b1-zugehen-close","b1-zuhause-home","b1-zurechtkommen-manage","b1-zusammenschreiben-orthography","b1-zustand-condition"];
const b1FinalFallbackIds=["b1-abonnieren-subscribe","b1-absolut-complete","b1-altenheim-residential-care","b1-allgemein-widely","b1-aenderung-change","b1-anstellen-turn-on","b1-anstellen-join-queue","b1-anstrengen-tire","b1-auffordern-ask-to-dance","b1-aufhalten-hold-open","b1-aufheben-keep-for-later","b1-aufmerksam-draw-attention","b1-ausmachen-not-mind","b1-ausmachen-make-arrangement","b1-aeusserlich-external-use","b1-aussen-from-outside","b1-bedeuten-imply-consequence","b1-bedienen-serve-customer","b1-bereitliegen-be-ready-for-collection","b1-beschaeftigen-engage-with-topic","b1-beschaeftigen-be-employed","b1-betrieb-bustle","b1-bewegen-move-body-part","b1-bieten-offer-a-price","b1-bieten-provide-opportunity","b1-blitzen-sparkle-eyes","b1-blitz-camera-flash","b1-bloss-warning-emphasis","b1-bloss-wish-emphasis","b1-brauchen-no-need-to","b1-denken-remember-to","b1-derselbe-the-very-same","b1-dienen-service","b1-doch-wish","b1-dokument-historical-evidence","b1-dreck-own-business","b1-drehen-about-topic","b1-druck-act-pressing","b1-durch-duration","b1-durch-means-cause","b1-durcheinander-simultaneous","b1-duerfen-past-reproach","b1-eben-resigned-acceptance","b1-ebenfalls-also","b1-ebenso-likewise","b1-egal-concessive","b1-eher-earlier","b1-eher-preference","b1-ehrlich-earned","b1-eigentlich-actual","b1-eilig-hurry","b1-eindruck-machen","b1-einfach-intensifier","b1-einfuehren-import","b1-auf-einmal-suddenly","b1-einrichten-furnish","b1-einschliesslich-inclusive","b1-einzelheit-detail","b1-empfangen-signal","b1-empfangen-guests","b1-empfang-receipt","b1-energie-vitality","b1-entfernt-distance","b1-enthalten-contain","b1-enthalten-included","b1-entlang-postposition","b1-entscheiden-decide","b1-unentschieden-draw","b1-entschliessen-resolve","b1-entstehen-originate","b1-erde-ground","b1-erleben-experience","b1-ernst-serious","b1-ernsthaft-seriously","b1-ersatz-replacement","b1-erst-not-until","b1-erst-before-next","b1-erst-initially","b1-erste-stelle-priority","b1-erwachsen-adult","b1-erwarten-await","b1-es-passive-placeholder","b1-es-identification","b1-etwa-question-particle","b1-fahren-move-vehicle","b1-farbe-paint","b1-fassen-resolution","b1-fest-sleep","b1-fest-fixed","b1-festlegen-commit","b1-fett-fat-animal","b1-feucht-humid","b1-flexibel-flexible","b1-fliessend-water","b1-folgen-come-next","b1-form-shape","b1-frei-prescription-free","b1-im-freien-outdoors","b1-frisch-air","b1-fuehren-guide","b1-fuehren-road","b1-funktionieren-relationship","b1-fuer-price","b1-fuer-benchmark","b1-fuer-substitute","b1-fuer-viewpoint","b1-gegen-rule","b1-gegen-payment","b1-gegen-time-approx","b1-gegner-opponent-views","b1-gegenueber-attitude","b1-geheimnis-secret","b1-gehen-progress","b1-gehen-window-facing","b1-gehen-route-direction","b1-gelten-as","b1-gemeinsam-together","b1-genauso-comparison","b1-geniessen-benefit","b1-gerade-straight","b1-geschmack-flavor","b1-gewohnt-accustomed","b1-gott-deity","b1-gott-sei-dank","b1-zugreifen-help-yourself","b1-gross-grown","b1-gruendlich-thorough","b1-gucken-look","b1-nachgucken-look-up","b1-haben-good-situation","b1-halbtags-part-time","b1-halt-modal-particle","b1-halten-maintain-state","b1-halten-food-keep","b1-heim-institution","b1-heimlich-secretly","b1-heissen-meaning","b1-held-hero","b1-helfen-remedy","b1-herr-man","b1-humor-style","b1-inhalt-contents","b1-inklusive-included","b1-innerhalb-space","b1-innerhalb-time","b1-irgendein-unspecified","b1-ja-concession","b1-ja-shared-knowledge","b1-ja-warning","b1-je-nach-depending","b1-jung-stay","b1-kandidat-exam","b1-karte-travel-ticket","b1-karte-map","b1-konkurrenz-rivalry","b1-konsum-consumption","b1-kopieren-paper","b1-kosten-effort","b1-kraeftig-intense","b1-kraftwerk-powerplant","b1-kreativ-creative","b1-kreis-circle","b1-noch-lange-nicht","b1-laerm-noise","b1-lassen-commission","b1-lassen-permission","b1-laufen-business","b1-laut-source","b1-leben-income","b1-liste-list","b1-lohnen-worthwhile","b1-los-start-command","b1-los-whats-wrong","b1-loesen-solve","b1-loesen-buy-ticket","b1-mangel-shortage","b1-material-substance","b1-medizin-discipline","b1-mehrere-several","b1-mild-weather","b1-moechten-polite-directive","b1-musikalisch-related","b1-naechste-person","b1-negativ-pessimistic","b1-netz-mesh","b1-netzwerk-social","b1-nichtraucherbereich-area","b1-nie-impossible","b1-nun-mal","b1-ob-whether","b1-oeffentlichkeit-in-public","b1-organisation-planning","b1-panne-mishap","b1-pension-go","b1-pensioniert-werden","b1-per-means","b1-persoenlich-own","b1-platz-space","b1-praktisch-almost","b1-prost-toast","b1-prozess-trial","b1-reagieren-react","b1-ruhig-permission","b1-runde-lap","b1-runde-group","b1-saemtlich-all","b1-schiessen-goal","b1-schlafen-stay","b1-schlagen-heart","b1-schlange-queue","b1-schliessen-automatic","b1-abschliessen-contract","b1-schliesslich-justification","b1-schon-urge","b1-schon-reassurance","b1-schon-concession","b1-schon-contrast","b1-schoen-agreement","b1-schreiben-pen","b1-schreien-shout","b1-schreien-baby","b1-schritt-step","b1-schutz-protection-cold","b1-sehen-wait","b1-sinken-ship","b1-so-without","b1-so-casual-question","b1-sogenannt-label","b1-sogenannt-ironic","b1-solch-kind","b1-sollen-reported","b1-sondern-correction","b1-soviel-knowledge","b1-sowohl-both","b1-statt-instead","b1-stehen-score","b1-stempel-imprint","b1-stil-personal","b1-still-quiet","b1-still-motionless","b1-stinken-smell","b1-stueck-unit","b1-system-method","b1-szene-make","b1-tafel-chocolate","b1-taste-stop","b1-taub-reproach","b1-technik-technology","b1-technisch-interest","b1-zum-teil-partly","b1-tempo-zone","b1-haustier-pet","b1-tod-death","b1-tragen-costs","b1-sport-treiben","b1-trotz-concession","b1-typ-person","b1-typ-category","b1-ueber-via","b1-ueber-duration","b1-um-difference","b1-umdrehen-object","b1-umso-intensifier","b1-ungefaehr-approx","b1-veraendern-change","b1-veraendern-reflexive","b1-verdienen-deserve","b1-verlangen-price","b1-vernuenftig-proposal","b1-verraten-reveal","b1-verrueckt-person","b1-verschwinden-disappear","b1-verwandt-related","b1-video-medium","b1-vielleicht-exclamation","b1-vor-cause","b1-vor-allem-mainly","b1-vorbei-ended","b1-wahl-choice","b1-waehrend-clause","b1-waehrend-preposition","b1-weder-noch","b1-weshalb-question","b1-weshalb-result","b1-wieso-reason","b1-wirkung-effect","b1-wirt-host","b1-wohl-assumption","b1-worueber-topic","b1-worum-matter","b1-wunder-miracle","b1-zaehlen-count-objects","b1-zaehlen-rely","b1-zeichen-signal","b1-zu-price","b1-zu-score","b1-zufaellig-chance","b1-zugehen-close","b1-zuhause-home","b1-zusammenschreiben-orthography","b1-zustand-condition"];
// These two previously grouped senses are now constructions; keep safe fallback rather than force mixed-part options.
b1FinalFallbackIds.push('b1-aufwaerts-improve','b1-ziehen-draught');
assert(b1FinalReviewIds.length===430&&new Set(b1FinalReviewIds).size===430,'B1 final batch integrity');
assert(b1FinalReviewIds.every(id=>byId.get(id)?.level==='B1'),'B1 final batch verified level');
assert(b1FinalFallbackIds.every(id=>!b1InventoryIds.has(id))&&b1FinalReviewIds.every(id=>b1InventoryIds.has(id)||b1FinalFallbackIds.includes(id)),'B1 final batch disposition');
console.log('B1_FINAL_BATCH '+JSON.stringify({reviewed:b1FinalReviewIds.length,addedToGroups:b1FinalReviewIds.length-b1FinalFallbackIds.length,existingSafeFallback:b1FinalFallbackIds.length}));
let b1Effective=0;for(const id of b1InventoryIds){const w=byId.get(id);if(qualityGroups(w).some(g=>String(g).startsWith('b1:')))b1Effective++;}
for(const [group,id] of [["family-people","b1-nachwuchs-talent"],["family-people","b1-naechste-person"],["financial-transaction-verbs","b1-ueberweisen-medical"],["financial-transaction-verbs","b1-verdienen-deserve"],["food-drinks","b1-oel-heating"],["food-drinks","b1-essig-vinegar"],["measure-parts","b1-punkt-punctuation"],["verb-food-body","b1-ernaehren-support-family"],["verb-food-body","b1-einnehmen-medication"],["verb-health-illness","b1-leiden-circumstances"],["verb-exchange","b1-versichern-insure"],["verb-exchange","b1-kosten-effort"],["verb-achieving","b1-eignen-suitable"],["food-regional-ingredients","b1-marmelade-jam"]])assert(!(b1ContrastSpecs[group]||[]).includes(id),'B1 cross-sense regression '+group+' '+id);
console.log('B1_CONTRAST_FINAL '+JSON.stringify({...b1Audit,inventory:b1InventoryIds.size,effective:b1Effective,groups:Object.keys(b1ContrastSpecs).length,ambiguityPairs:b1AmbiguousPairs.size}));
for(const set of reviewedThematicSets){
 const stat=coverage[set.level];if(!stat)continue;
 stat.sets++;for(const id of set.wordIds)if(byId.has(id)){stat.setCards++;assert(cached.has(id),'missing coverage '+id);}
}
const examples=['b1-glatt-slippery','b1-hageln-weather','b1-frieren-weather-frost','b1-nebel-fog','b1-eis-frozen-water','b1-tropfen-liquid'].map(id=>{
 const w=byId.get(id),out=cached.get(id);
 // Two suitable options are preferable to inventing a third; an isolated phrase has no compatible verb options.
 const expectedCount=id==='b1-hageln-weather'?2:id==='b1-frieren-weather-frost'?0:3;
 assert(w&&Array.isArray(out)&&out.length===expectedCount,'screenshot case '+id);
 if(id==='b1-frieren-weather-frost')assert(w.part==='phrase'&&out.every(x=>x.part==='phrase'),'obsolete weather verb distractors '+id);
 assert(out.every(x=>x.topic===w.topic||qualityGroups(w).some(g=>qualityGroups(x).includes(g))),'unrelated screenshot option '+id);
 return {id,prompt:exerciseGloss(w,'ru'),options:[w,...out].map(x=>x.de)};
});

const senseFixtures=[
 ['moment-time',['a1-559-1','a1-500-1']],
 ['b1-glatt-slippery',['b1-feucht-humid','b1-rein-clean','b1-dicht-tightly-sealed','b1-trocken-wine','b1-fest-belief']],
 ['b1-nebel-fog',['b1-stern-star','b1-mond-moon','b1-schatten-shade']],
 ['b1-hageln-weather',['b1-frieren-feel-cold','b1-ziehen-draught','b1-blitzen-sparkle-eyes','b1-donnern-loud-motion']],
 ['b1-tropfen-liquid',['b1-tropfen-medicine','b1-donner-thunder','b1-stern-star']],
 ['b1-eis-frozen-water',['dict_e87bd3277e0afc756882','b1-donner-thunder','b1-stern-star']]
];
for(const [id,bad] of senseFixtures){
 const w=byId.get(id);
 for(const mode of ['translation','reverse_choice','listening']){
  for(const x of qualityDistractors(w,pool,'ru',seed,3,()=>true,mode))assert(!bad.includes(x.id),'wrong sense in '+id+' '+mode+' '+x.id);
 }
}
const randomFrom=n=>()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
const fullAudit={};
for(const w of pool){
 const stat=fullAudit[w.level]??={cards:0,translation:0,reverse:0,listening:0,formation:0,synonyms:0,antonyms:0,shapeLeaks:0};
 stat.cards++;
 for(const key of [17,901]){
  const rng=randomFrom(key);
  const other=qualityDistractors(w,pool,'ru',rng);
  if(other.length===3){
   stat.translation++;
   const words=[w,...other];
   assert(words.every((x,i)=>words.slice(i+1).every(y=>!qualityConflict(x,y,'ru'))),'seeded translation overlap '+w.id);
   assert(other.every(x=>withinLearningLevel(w,x)&&x.part===w.part&&qualityGroups(w).some(g=>qualityGroups(x).includes(g))),'seeded semantic mismatch '+w.id);
  }
  for(const mode of ['reverse_choice','listening','word_formation','synonyms','antonyms']){
   const q=lexicalQuestion(mode,w,pool,'ru',randomFrom(key));if(!q)continue;
   stat[mode==='reverse_choice'?'reverse':mode==='word_formation'?'formation':mode]++;
   assert(q.options.length===4&&new Set(q.options).size===4&&q.options.includes(q.correct),'seeded options '+w.id+' '+mode);
   const details=q.optionDetails.map(x=>byId.get(x.id));
   assert(details.every(Boolean)&&details.every((x,i)=>details.slice(i+1).every(y=>!qualityConflict(x,y,'ru'))),'seeded conflicting alternatives '+w.id+' '+mode);
   assert(details.every(x=>withinLearningLevel(w,x)),'seeded higher level '+w.id+' '+mode);
   if(mode!=='listening'){
    const target=mode==='reverse_choice'?w:byId.get(q.relation.targetId);
    const compatible=details.some(x=>x.id!==target.id&&(!qualityArticle(target)||qualityArticle(x)===qualityArticle(target))&&qualityDisplayPattern(x)===qualityDisplayPattern(target));
    if(!compatible)stat.shapeLeaks++;
    assert(compatible,'seeded unique visual format '+w.id+' '+mode);
   }
  }
 }
}
console.log('PEDAGOGICAL_SEEDED_AUDIT '+JSON.stringify(fullAudit));

const air=byId.get('b1-frisch-air');
assert(classifyTyped('frische Luft',air).ok,'bare phrase');
assert(classifyTyped('die frische Luft',air).ok,'valid optional article');
assert(classifyTyped('der frische Luft',air).errorType==='article_wrong','wrong article');
assert(exerciseGloss({ru:'идти (о граде); идёт град (es hagelt)'},'ru')==='идти (о граде); идёт град','inline German removed');
assert(exerciseGloss({uk:'іде град (es hagelt)'},'uk')==='іде град','Ukrainian leak removed');

const verb=(de,level,forms)=>({id:level+'-'+de,de,part:'verb',level,forms,official:true,level_verified:true,a1Reviewed:true,ru:'учить'});
const fixtures=[
 [verb('lernen','A1','lernt · lernte · hat gelernt'),['Präsens','Perfekt']],
 [verb('lernen','A2','lernt · lernte · hat gelernt'),['Präsens','Perfekt']],
 [verb('lernen','B1','lernt · lernte · hat gelernt'),['Präsens','Präteritum','Perfekt']],
 [verb('sein','A2','ist · war · ist gewesen'),['Präsens','Präteritum','Perfekt']],
 [verb('haben','A2','hat · hatte · hat gehabt'),['Präsens','Präteritum','Perfekt']],
 [verb('können','A2','kann · konnte · hat gekonnt'),['Präsens','Präteritum','Perfekt']]
];
for(const [w,expected] of fixtures){
 const allowed=allowedVerbTenses(w).map(i=>['Präsens','Präteritum','Perfekt'][i]);
 assert(JSON.stringify(allowed)===JSON.stringify(expected),'tense gate '+w.id);
 for(let n=0;n<30;n++){
  const q=verbLexicalQuestion('verb_forms',w,[w],'ru',()=>n/30);
  if(!q)continue;
  assert(q.detail.startsWith('er / sie / es · '),'missing person '+w.id);
  assert(expected.includes(q.detail.split(' · ')[1]),'wrong tense '+w.id);
  assert(q.options.length===4&&new Set(q.options).size===4&&q.options.includes(q.correct),'wrong options '+w.id);
 }
}
const beginner=fixtures[0][0];
const old={mode:'smart',index:1,results:[{ok:true}],queue:[{id:beginner.id,exercise:'cards'},{id:beginner.id,exercise:'verb_forms',question:{detail:'Präteritum',correct:'lernte'}}]};
assert(refreshPendingVerbQuestions(old,()=>beginner,[beginner],'ru',()=>.5),'legacy question not refreshed');
assert(old.index===1&&old.results.length===1&&old.queue[0].exercise==='cards','completed progress modified');
assert(old.queue[1].question.detail==='er / sie / es · Perfekt','old tense persisted');


const legacyValid=verbLexicalQuestion('verb_forms',beginner,[beginner],'ru',()=>0);
delete legacyValid.verbRevision;
const current=verbLexicalQuestion('verb_forms',beginner,[beginner],'ru',()=>0);
const invalid={...beginner,id:'unverified',level_verified:false};
const pending={mode:'verb_forms',index:1,correct:1,results:[{ok:true}],queue:[{id:beginner.id,question:legacyValid},{id:beginner.id,question:legacyValid},{id:beginner.id,question:current},{id:invalid.id,question:legacyValid}]};
const lookup=id=>id===invalid.id?invalid:beginner;
assert(refreshPendingVerbQuestions(pending,lookup,[beginner],'ru',()=>.5),'valid-looking legacy question not replaced');
assert(pending.queue.length===4&&pending.index===1&&pending.correct===1&&pending.results.length===1,'queue or progress lost');
assert(pending.queue[0].question===legacyValid&&pending.queue[1].question.verbRevision===verbQuestionRevision,'legacy migration scope');
assert(pending.queue[2].question===current,'current question unnecessarily replaced');
assert(pending.queue[3].exercise==='recall'&&!pending.queue[3].question,'fallback not retained');
assert(!refreshPendingVerbQuestions(pending,lookup,[beginner],'ru',()=>.5),'migration not idempotent');


const levelPool=[
 {...beginner,id:'low',de:'lernen',ru:'учить',topic:'Arbeit'},
 {...beginner,id:'high',de:'erlernen',ru:'учить',level:'B1',topic:'Arbeit'},
 {...beginner,id:'wrong',de:'arbeiten',ru:'работать',topic:'Arbeit'},
 {...beginner,id:'mid',de:'studieren',ru:'учиться',level:'A2',topic:'Arbeit'}
];
assert(qualityRank(levelPool[0],levelPool,'ru',seed).every(x=>x.level==='A1'),'distractor above level');
assert(classifyVocabularyAnswer('erlernen',levelPool[0],levelPool,'ru').ok,'equivalent reviewed answer');
assert(!classifyVocabularyAnswer('arbeiten',levelPool[0],levelPool,'ru').ok,'different meaning rejected');
for(const row of bank){
 const w={level:row.level,de:'lernen'};
 if(/Passiv|Konjunktiv|Plusquamperfekt|Futur/i.test(row.rule))assert(!contextRowAllowed(row,w),'advanced grammar allowed');
 if(row.level!=='B1'&&(row.kasus==='Genitiv'||/\bGenitiv\b/i.test(row.rule)))assert(!contextRowAllowed(row,w),'genitive above level');
}
const passive={id:'legacy-passive',de:'installieren',level:'B1',part:'verb',official:true,level_verified:true,b1Reviewed:true,ru:'устанавливать'};
const savedContext={mode:'context_form',index:0,queue:[{id:passive.id,question:{contextRule:'Passiv: wurde installiert'}}]};
assert(refreshPendingVerbQuestions(savedContext,()=>passive,[passive],'ru',seed),'legacy passive retained');
assert(savedContext.queue[0].exercise==='recall'&&!savedContext.queue[0].question,'legacy passive fallback');

for(const mode of Object.keys(exerciseRegistry)){
 assert(learningInstruction(mode,{level:'A1'},{detail:'er / sie / es · Präsens'}).length>15,'missing instruction '+mode);
}
for(const mode of Object.keys(exerciseRegistry))for(const revealed of [false,true])for(const feedback of [false,true]){
 assert(canHearLearningWord(mode,revealed,feedback)===['listening','dictation'].includes(mode),'audio visibility '+mode);
}
for(const [v,correct,selected,checked,expected] of [['a','a','b',true,'right'],['b','a','b',true,'wrong'],['c','a','b',true,'incorrect'],['a','a','b',false,''],['b','a','b',false,'picked'],['a','a','a',false,'picked'],['a','a','a',true,'right'],['b','a','a',true,'incorrect']]){
 assert(learningChoiceState(v,correct,selected,checked)===expected,'answer button state '+expected);
}
for(const tense of ['Präsens','Perfekt','Präteritum'])assert(learningInstruction('verb_forms',{}, {detail:'er / sie / es · '+tense}).includes(tense),'missing tense '+tense);

for(const row of bank){
 assert(!!row.explanation?.ru?.trim()&&!!row.explanation?.de?.trim(),'missing bilingual explanation '+row.level+' '+row.id);
}
const feedbackFixtures=[
 [{mode:'article',correct:'der',prompt:'Tisch'},'die','Tisch'],
 [{mode:'plural',correct:'die Bücher',prompt:'das Buch'},'die Buch','Bücher'],
 [{mode:'context_prep',correct:'auf',contextRule:'warten auf + Akkusativ'},'mit','mit'],
 [{mode:'context_choice',correct:'obwohl',contextRule:'Nebensatz'},'weil','weil'],
 [{mode:'context_case',correct:'Dativ',detail:'mit + ?',contextRule:'mit + Dativ'},'Akkusativ','Akkusativ'],
 [{mode:'synonyms',prompt:'anfangen',correct:'beginnen',relation:{targetMeaning:'начинать',ru:'Начало действия',de:'Beginn'},optionDetails:[{de:'beginnen',gloss:'начинать'},{de:'aufhören',gloss:'заканчивать'}]},'aufhören','заканчивать'],
 [{mode:'antonyms',prompt:'groß',correct:'klein',relation:{targetMeaning:'маленький',ru:'Размер предмета',de:'Größe'},optionDetails:[{de:'klein',gloss:'маленький'},{de:'jung',gloss:'молодой'}]},'jung','молодой'],
 [{mode:'word_formation',prompt:'wohnen',correct:'die Wohnung',relation:{targetMeaning:'квартира',ru:'основа wohn-',de:'Stamm wohn-'},optionDetails:[{de:'die Wohnung',gloss:'квартира'},{de:'das Haus',gloss:'дом'}]},'das Haus','дом']
];
for(const [q,selected,detail] of feedbackFixtures){
 const out=learningAnswerExplanation(q,{},selected);
 assert(out.includes(selected)&&out.includes(detail),'wrong answer feedback '+q.mode);
 const correct=learningAnswerExplanation(q,{},q.correct);
 assert(correct.length>0&&!correct.includes('Твой ответ:'),'correct answer feedback '+q.mode);
}
const match={options:['стол','стул'],pairs:[{de:'der Tisch',translation:'стол'},{de:'der Stuhl',translation:'стул'}]};
assert(matchingAnswerExplanation(match,match.pairs[0],1).includes('der Stuhl'),'matching wrong answer explanation');
assert(matchingAnswerExplanation(match,match.pairs[0],0)==='','matching correct answer explanation');
return {checks,coverage,examples};
`);
console.log('LEARNING_QUALITY '+JSON.stringify(run(lists,sets,bank)));


// Regression: real legacy rows, noun/verb ambiguity and feedback styling.
const primaryManifest=senseReview.primaryManifest(JSON.parse(read('data/integraticum_dictionary_cards_unverified.json')));
const legacyManifest=senseReview.compactManifest(JSON.parse(read('data/legacy_compact/manifest.json')),primaryManifest);
const legacyRows=legacyManifest.files.flatMap(p=>JSON.parse(read('data/legacy_compact/'+p)).map(senseReview.decodeLegacyRow));
const reviewIndex=senseReview.embeddedLegacyReviews(legacyRows,primaryManifest);
const legacyApi=new Function('window',"const uiText=(ru,de)=>ru;const qualityCore=s=>norm(s).replace(/^(der|die|das)\\s+/,'');"+s.slice(s.indexOf('function reviewedLexeme('),s.indexOf('function nounLearningForms('))+'\n'+s.slice(s.indexOf('function lexicalTranslation('),s.indexOf('const qualityPools='))+'\n'+s.slice(s.indexOf('function learningInstruction('),s.indexOf('// Pronunciation inside training'))+'\n'+s.slice(s.indexOf('function norm(s)'),s.indexOf('function checkTyped()'))+'\nreturn {legacyVerbGlosses,legacyCardPresentation,hasLearningCard,learningInstruction,classifyVocabularyAnswer};')({integraticumSenseReview:senseReview});
const verbGlosses=legacyApi.legacyVerbGlosses(legacyRows);
const legacyCards=legacyRows.map(row=>({id:'dict_'+row.id,...legacyApi.legacyCardPresentation(row,verbGlosses,senseReview.legacyReviewFor(row,reviewIndex)),official:true,dictionary_unverified:!row.translation_verified}));
let legacyChecks=0,removedArticles=0,blocked=0;
const legacyAssert=(ok,msg)=>{if(!ok)throw Error(msg);legacyChecks++};
legacyAssert(legacyRows.length===legacyManifest.rows,'legacy manifest row count');
for(let i=0;i<legacyRows.length;i++){
 const row=legacyRows[i],card=legacyCards[i];
 legacyAssert(card.id==='dict_'+row.id,'legacy ID changed');
 if(card.learningBlocked){blocked++;legacyAssert(!legacyApi.hasLearningCard(card),'ambiguous legacy row admitted to training');}
 if(row.gender&&['adj','adv','verb','num','pron','intj','conj','prep','adjective','adverb','preposition','pronoun','conjunction','numeral','interjection'].includes(row.part_of_speech)&&!/^(der|die|das)\s/i.test(row.word.trim())){
  legacyAssert(!/^(der|die|das)\s/i.test(card.de),'article inserted on non-noun '+card.id);removedArticles++;
 }
}
const legacyGet=id=>legacyCards.find(c=>c.id==='dict_'+id);
const tanken=legacyGet('f9eacca87303ddc01404'),reservation=legacyGet('d82e500edf291a8b62e9'),zukuenftig=legacyGet('8cf7b5ee566ff14c7eb4');
const legacyAnswer=(input,card)=>legacyApi.classifyVocabularyAnswer(input,card,[],'ru');
legacyAssert(tanken.de==='das Tanken'&&tanken.ru.includes('заправка')&&legacyApi.hasLearningCard(tanken),'Tanken noun correction');
legacyAssert(legacyAnswer('das Tanken',tanken).ok,'Tanken correct');
legacyAssert(!legacyAnswer('tanken',tanken).ok&&legacyAnswer('tanken',tanken).explanation.includes('глагол'),'Tanken verb distinction');
legacyAssert(legacyAnswer('die Buchung',reservation).ok&&legacyAnswer('die Buchung',reservation).alternative,'Buchung alternative');
legacyAssert(legacyAnswer('die Reservierung',reservation).ok,'Reservierung exact');
legacyAssert(!legacyAnswer('die Bestellung',reservation).ok,'unrelated noun');
legacyAssert(legacyAnswer('Buchung',reservation).errorType==='article_missing','Buchung article');
legacyAssert(!legacyAnswer('die buchung',reservation).ok,'Buchung capitalization');
legacyAssert(zukuenftig.de==='zukünftig'&&zukuenftig.part==='adj'&&legacyAnswer('zukünftig',zukuenftig).ok,'zukünftig correction');
legacyAssert(!legacyAnswer('der zukünftig',zukuenftig).ok&&legacyAnswer('der zukünftig',zukuenftig).explanation.includes('die Zukunft'),'zukünftig explanation');
legacyAssert(legacyApi.learningInstruction('typing',tanken).includes('существительное'),'noun prompt');
legacyAssert(legacyApi.learningInstruction('typing',{part:'verb'}).includes('немецкий глагол'),'verb prompt');
legacyAssert(legacyApi.learningInstruction('recall',zukuenftig).includes('наречном'),'adverbial hint');
legacyAssert(s.includes('.learning-session-card .learning-feedback')&&s.includes('background:#F0E8DA'),'neutral feedback styling');
console.log('LEGACY_LINGUISTICS '+JSON.stringify({rows:legacyRows.length,removedArticles,blocked,checks:legacyChecks}));


// Stable IDs, corrected senses, examples and learning decisions.
let nounRestored=0,nounHeld=0,nounSeen=0;
for(let i=0;i<legacyRows.length;i++){
 const raw=legacyRows[i],card=legacyCards[i],review=reviewIndex.get(raw.id)?.presentation;
 const correction=review?.when==='ambiguous_noun'?review.fields:null;
 if(!correction)continue;
 nounSeen++;
 legacyAssert(card.languageCorrection==='legacy_noun_sense','noun correction not applied '+raw.id);
 legacyAssert(card.de==='das '+raw.word&&card.part==='noun'&&card.ru===correction.ru,'noun form or sense '+raw.id);
 legacyAssert(card.example===correction.example&&card.example_ru===correction.example_ru,'unrelated source example retained '+raw.id);
 if(correction.learningBlocked){nounHeld++;legacyAssert(card.learningBlocked&&!legacyApi.hasLearningCard(card),'held register admitted '+raw.id);continue;}
 nounRestored++;
 legacyAssert(legacyApi.hasLearningCard(card),'corrected noun not eligible '+raw.id);
 legacyAssert(legacyAnswer(card.de,card).ok,'correct noun rejected '+raw.id);
 const bare=legacyAnswer(raw.word.toLocaleLowerCase('de'),card);
 legacyAssert(!bare.ok&&bare.partial&&bare.errorType==='article_missing'&&bare.explanation.includes(card.de),'noun/verb feedback '+raw.id);
 legacyAssert(legacyApi.learningInstruction('typing',card).includes('существительное'),'missing noun cue '+raw.id);
 if(correction.nounSenseKind==='process')legacyAssert(legacyApi.learningInstruction('typing',card).includes('инфинитива'),'missing nominalization cue '+raw.id);
}
legacyAssert(nounSeen===342&&nounRestored===331&&nounHeld===11,'unexpected noun review coverage');
console.log('LEGACY_NOUN_REVIEW '+JSON.stringify({seen:nounSeen,restored:nounRestored,held:nounHeld,checks:legacyChecks}));


// Expanded noun/verb homograph audit on the actual compact production dictionary.
const otherMap=Object.fromEntries([...reviewIndex].filter(([,r])=>r.presentation?.when==='noun').map(([id,r])=>[id,{...r.presentation.fields,word:r.expected_word}]));
let otherFixed=0,otherHeld=0;
for(const [id,correction] of Object.entries(otherMap)){
 const raw=legacyRows.find(r=>r.id===id);
 const card=legacyGet(id);
 legacyAssert(raw?.word===correction.word&&raw.part_of_speech==='noun'&&card?.part==='noun','source identity '+id);
 legacyAssert(card.languageCorrection==='legacy_other_noun_sense'&&!card.example&&!card.example_ru,'presentation '+id);
 legacyAssert(card.learningBlocked===correction.learningBlocked,'hold state '+id);
 if(correction.learningBlocked){otherHeld++;legacyAssert(!legacyApi.hasLearningCard(card),'held card trainable '+id);legacyAssert(card.ru===correction.ru,'unreviewed translation still visible '+id);}
 else{otherFixed++;legacyAssert(card.ru===correction.ru&&legacyApi.hasLearningCard(card),'corrected translation '+id);}
}
legacyAssert(otherFixed===134&&otherHeld===136,'expanded review coverage');
const overlapApi=new Function("const norm=s=>String(s||'').normalize('NFC').trim().toLocaleLowerCase('de').replace(/\\s+/g,' ');"+s.slice(s.indexOf('function lexicalTranslation('),s.indexOf('const qualityPools='))+'\nreturn {lexicalSenseConflict};')();
legacyAssert(overlapApi.lexicalSenseConflict({ru:'по́ездка'},{ru:'поездка'},'ru'),'accented translation overlap');
legacyAssert(overlapApi.lexicalSenseConflict({ru:'приём'},{ru:'прием'},'ru'),'yo/e translation overlap');
console.log('LEGACY_OTHER_NOUN_REVIEW '+JSON.stringify({fixed:otherFixed,held:otherHeld,checks:legacyChecks}));
