import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const take=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return source.slice(i,j);};
const translation=source.match(/function translation\(w\)\{[^}]*\}/)[0];
const due=source.match(/function due\(w\)\{[^}]*\}/)[0];
const program=[
 take('function reviewedLexeme(w)','function legacyVerbGlosses'),
 take('function hasLearningCard(w)','function cardSourceNote(w)'),
 take('function lexicalTranslation(w,lang)','function lexicalSenseConflict'),
 translation,due,
 take('function dailyPlanModel(','function currentDailyPlan('),
 take('function nextReviewText(','function reviewView('),
 take('let learningSource=','function v6StartLearning('),
 take('function setTranslationLanguage(','function settingsView('),
 take('function resultsHtml(arr)','function openWord(')
].join('\n');
const run=new Function('assert',program+String.raw`
const ru={id:'ru',de:'das Haus',ru:'дом',uk:'',part:'noun',level:'A1',official:true,level_verified:true,a1Reviewed:true};
const uk={id:'uk',de:'das Buch',ru:'',uk:'книга',part:'noun',level:'A1'};
const both={id:'both',de:'der Tisch',ru:'стол',uk:'стіл',part:'noun',level:'A1',official:true,level_verified:true,a1Reviewed:true};
const held={...both,id:'held',learningBlocked:true};
const cards=[ru,uk,both,held],lookup=new Map(cards.map(w=>[w.id,w]));
const data={lang:'uk',sets:[{id:'set',wordIds:cards.map(w=>w.id)}],history:[],records:Object.fromEntries(cards.map(w=>[w.id,{seen:1,due:1}]))};
let session=null,saves=0,renders=0,snapshots=0;
const persistLearning=()=>snapshots++,releaseSessionView=()=>{session=null},save=()=>saves++,render=()=>renders++;
const word=id=>lookup.get(id),allWords=()=>cards,dictionaryCards=()=>cards,rec=id=>data.records[id];
const thematicSets=()=>[{id:'set',wordIds:cards.map(w=>w.id)}],window={integraticumCourse:{learningWords:()=>cards}};
const difficultWords=()=>cards.map(w=>({w})),uniqueIds=ids=>[...new Set(ids)];
const learningLevelMatches=()=>true,learningTopicKey=()=>true,isLexicalMode=()=>false;
const dailySplit=()=>({fresh:[],review:[],today:new Set()}),progressAnalysis=()=>[];
const uiText=(ru,de)=>ru,e=x=>String(x??''),eg=e,topicLabel=e,typeName=e,dictionaryQuickActions=()=>'',emptyState=()=>'',reviewWordCount=n=>n+' слов';
const prefs={planLevel:'A1',newGoal:5,reviewGoal:5};
assert.equal(translation(ru),'Український переклад відсутній');
assert.equal(translation(both),'стіл');
assert.equal(translation(uk),'книга');
assert.equal(lexicalTranslation(ru,'uk'),'');
assert.equal(lexicalTranslation(uk,'ru'),'');
assert.equal(lexicalTranslation({ru:'дом',uk:' — '},'uk'),'');
assert.equal(lexicalTranslation({ru:'дом',uk:'-'},'uk'),'');
assert.equal(lexicalTranslation({ru:'дом',uk:'  '},'uk'),'');
assert.equal(translationLabel(uk,'ru'),'Русский перевод отсутствует');
assert.equal(translationLabel({ru:'Перевод на проверке',learningBlocked:true},'uk'),'Переклад на перевірці');
assert.ok(hasLearningCard(ru)&&hasLearningCard(uk)&&hasLearningCard(both)&&!hasLearningCard(held));
assert.ok(canLearnInLanguage(both,'uk')&&!canLearnInLanguage(ru,'uk')&&!canLearnInLanguage(held,'uk'));
const html=resultsHtml([ru,both]);
assert.ok(html.includes('Український переклад відсутній')&&html.includes('стіл')&&!html.includes('дом'));
for(const source of ['library','personal','thematic','course','mistakes','review']){
 learningSource=source;learningSet='set';learningOrder='all';learningMode='cards';
 assert.deepEqual(learningCandidates().map(w=>w.id).sort(),['both','uk'],source+' Ukrainian candidates');
}
assert.ok(due(both)&&due(uk)&&!due(ru)&&!due(held));
const plan=dailyPlanModel(cards,cards.map(w=>w.id),data.records,[],prefs,new Date(10),'uk');
assert.deepEqual(plan.review.sort(),['both','uk']);assert.equal(plan.dueTotal,2);
const newPlan=dailyPlanModel(cards,cards.map(w=>w.id),{},[],prefs,new Date(10),'uk');
assert.deepEqual(newPlan.fresh.sort(),['both','uk']);
assert.equal(nextReviewText([ru],{ru:{due:60000}},0,'uk'),'');
assert.ok(nextReviewText([both],{both:{due:60000}},0,'uk'));
session={index:1,queue:[{id:'both'}],results:[{ok:true}]};
setTranslationLanguage('ru');
assert.equal(data.lang,'ru');assert.equal(snapshots,1);assert.equal(session,null);assert.equal(saves,1);assert.equal(renders,1);
assert.equal(translation(ru),'дом');assert.equal(translation(uk),'Русский перевод отсутствует');assert.ok(!due(uk)&&due(ru));
learningSource='library';learningOrder='all';assert.deepEqual(learningCandidates().map(w=>w.id).sort(),['both','ru']);
const ruPlan=dailyPlanModel(cards,cards.map(w=>w.id),data.records,[],prefs,new Date(10),'ru');
assert.deepEqual(ruPlan.review.sort(),['both','ru']);
console.log('LANGUAGE_ISOLATION_PASS dictionary, six learning sources, due/new plans, upcoming review, settings and progress snapshot');
`);
run(assert);
