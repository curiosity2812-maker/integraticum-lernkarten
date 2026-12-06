import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const helpers=source.slice(source.indexOf('const exerciseRegistry='),source.indexOf('function startSession('))+'\n'+source.slice(source.indexOf('function qualityHasMultipleSenses('),source.indexOf('function choiceSenseCue('));
const typed=source.slice(source.indexOf('function norm(s)'),source.indexOf('function checkTyped()'));
// Keep helpers and test assertions in the same function scope.
const run=new Function(helpers+'\n'+typed+'\n'+"\nfunction uiText(ru,de){return ru}\nfunction adaptiveMode(){return 'cards'}\nfunction assert(ok,message){if(!ok)throw Error(message);checks++}\nlet checks=0;\nconst pool=[\n{id:'w1',de:'das Haus',ru:'дом',uk:'будинок',part:'noun'},\n{id:'w2',de:'das Buch',ru:'книга',uk:'книга',part:'noun'},\n{id:'w3',de:'der Tisch',ru:'стол',uk:'стіл',part:'noun'},\n{id:'w4',de:'der Stuhl',ru:'стул',uk:'стілець',part:'noun'},\n{id:'w5',de:'die Wohnung',ru:'дом; квартира',uk:'будинок; квартира',part:'noun'},
{id:'w6',de:'das Sofa',ru:'диван',uk:'диван',part:'noun'},
{id:'w7',de:'das Bett',ru:'кровать',uk:'ліжко',part:'noun'},
{id:'w8',de:'der Schrank',ru:'шкаф',uk:'шафа',part:'noun'},
{id:'w9',de:'das Apartment',ru:'апартаменты',uk:'апартаменти',part:'noun'},
{id:'w10',de:'das Haus',ru:'здание',uk:'будівля',part:'noun'}\n].map(w=>({...w,official:true,level_verified:true,a1Reviewed:true,level:'A1',topic:'Жильё'}));\nconst random=()=>0.41, questionFor=(m,id)=>lexicalQuestion(m,pool.find(w=>w.id===id),pool,'ru',random);\nconst l=questionFor('listening','w3');\nassert(l.options.length===4,'listening options');\nassert(!l.options.includes('дом; квартира'),'ambiguous meaning excluded');\nassert(validateLexicalAnswer(l,l.correct).ok,'listening correct');\nassert(!validateLexicalAnswer(l,l.options.find(x=>x!==l.correct)).ok,'listening wrong');\nassert(lexicalQuestion('listening',pool[2],pool,'uk',random).correct==='стіл','Ukrainian translation');\nassert(classifyDictation('das Haus',pool[0]).ok,'dictation exact');\nassert(classifyDictation('das haus',pool[0]).errorType==='spelling','capitalization');\nassert(classifyDictation('Haus',pool[0]).errorType==='article_missing','missing article');\nassert(classifyDictation('der Haus',pool[0]).errorType==='article_wrong','incorrect article');\nassert(!lexicalQuestion('dictation',{...pool[0],part:'phrase'},pool),'phrases excluded');\nassert(!lexicalQuestion('dictation',{...pool[0],level_verified:false},pool),'unverified excluded');\nconst makeQueue=(ids,mode,writing='yes')=>groupMatchingQueue(buildLearningQueue(ids,mode,[],writing,()=>true,random,questionFor),mode,pool,'ru',random);\nassert(questionFor('listening','w1')===null,'ambiguous homograph listening excluded');
const q=makeQueue(['w3','w4','w6','w7'],'matching');\nassert(q.length===1&&q[0].question.targetIds.length===4,'four distinct target words grouped');\nconst m=q[0].question,a=Object.fromEntries(m.pairs.map((p,i)=>[i,m.options.indexOf(p.translation)]));\nassert(validateMatching(m,a).every(p=>p.ok),'matching correct');\nassert(validateMatching(m,{})===null,'matching incomplete');\nassert(validateMatching(m,{0:0,1:0,2:0,3:0})===null,'matching duplicate');\nconst wrong={...a,0:a[1],1:a[0]};\nassert(validateMatching(m,wrong).filter(p=>!p.ok).length===2,'wrong pairs scored individually');\nconst one=makeQueue(['w3'],'matching')[0].question;\nassert(one.pairs.length===2&&one.targetIds.length===1,'auxiliary word not scored');\nconst conflicted=makeQueue(['w1','w5'],'matching');\nassert(conflicted.every(x=>!x.question||!(x.question.pairs.some(p=>p.id==='w1')&&x.question.pairs.some(p=>p.id==='w5'))),'ambiguous pair excluded');\nconst smart=makeQueue(['w3','w4','w6','w7'],'smart','no');\nassert(!smart.some(x=>['dictation','typing'].includes(x.exercise)),'writing preference');\nassert(smart.some(x=>x.exercise==='listening')&&smart.some(x=>x.exercise==='matching'),'new modes in mixed session');\nassert(['cards','recall','choice'].every(m=>smart.some(x=>x.exercise===m)),'old modes retained');\nconst cup={...pool[0],id:'cup',de:'die Tasse',ru:'чашка'},bag={...pool[0],id:'bag',de:'die Tasche',ru:'сумка'},learn={...pool[0],id:'learn',de:'lernen',ru:'учить',part:'verb'},learnAlt={...learn,id:'learn-alt',de:'erlernen'};const feedbackPool=[cup,bag,learn,learnAlt];\nassert(classifyTyped('das haus',pool[0]).errorType==='spelling','typing capitalization');\nassert(classifyTyped('das Huas',pool[0]).errorType==='spelling','adjacent letter swap');\nassert(classifyTyped('das Huas',pool[0]).explanation.includes('ua'),'exact swapped fragment');\nassert(classifyTyped('Haus',pool[0]).explanation.includes('das'),'missing article explanation');\nassert(classifyTyped('der Haus',pool[0]).explanation.includes('der')&&classifyTyped('der Haus',pool[0]).explanation.includes('das'),'wrong article comparison');\nassert(classifyVocabularyAnswer('die Tasche',cup,feedbackPool,'ru').errorType==='meaning','real similar word not typo');\nassert(classifyVocabularyAnswer('die Tasche',cup,feedbackPool,'ru').explanation.includes('сумка'),'actual wrong word meaning');\nassert(classifyVocabularyAnswer('erlernen',learn,feedbackPool,'ru').ok,'valid alternative accepted');\nassert(classifyVocabularyAnswer('Erlernen',learn,feedbackPool,'ru').errorType==='spelling','alternative capitalization');\nassert(classifyDictation('die Wohnung',pool[0]).errorType==='listening'&&classifyDictation('die Wohnung',pool[0]).explanation.includes('das Haus'),'dictation contrast');\nassert(writtenDifference('Huas','Haus').includes('ua')&&writtenDifference('Huas','Haus').includes('au'),'specific spelling comparison');\nreturn checks;");
console.log('Audio and matching regression checks passed:',run());

const personalSource=source.slice(source.indexOf('const exerciseRegistry='),source.indexOf('function reviewView('))+'\n'+source.slice(source.indexOf('function grammarSupport(w)'),source.indexOf('/* Integraticum: load dictionary'))+'\n'+source.slice(source.indexOf('function refreshPendingVerbQuestions('),source.indexOf('function unifiedLearningSets('));
const personalFactory=new Function('uiText','e','word','allWords','data','session',personalSource+'\nreturn {reviewedLexeme,hasLearningCard,cardSourceNote,grammarSupportHtml,classifyVocabularyAnswer,lexicalQuestion,choices,exerciseMode,refreshPendingVerbQuestions,isLexicalMode,exerciseRegistry};');
const reviewed={id:'good',de:'die Tasse',ru:'чашка',part:'noun',level:'A1',forms:'die Tassen',official:true,level_verified:true,a1Reviewed:true};
const personal={...reviewed,id:'u1',de:'der Tasse',official:false};
const teacher={id:'course:1:0',de:'mit',ru:'с',part:'prep',level:'B1',official:false,a1Reviewed:true,grammar_hint:'unverified'};
const incomplete={id:'u2',de:'Haus',official:false,ru:'',uk:''};
const uk={id:'u3',de:'das Haus',uk:'будинок',official:false,part:'noun'};
const personalPool=[reviewed,personal,teacher,incomplete,uk],lookup=id=>personalPool.find(w=>w.id===id);
let personalChecks=0;
const verify=(ok,msg)=>{if(!ok)throw Error(msg);personalChecks++};
for(const lang of ['ru','de']){
 const session={mode:'choice',index:0,queue:[{id:personal.id,choiceIds:[personal.id,reviewed.id]}]};
 const api=personalFactory((a,b)=>lang==='ru'?a:b,String,lookup,()=>personalPool,{lang:'ru',history:[],writing:'yes'},session);
 const note=lang==='ru'?'не подтверждены':'nicht redaktionell geprüft';
 verify(!api.reviewedLexeme(personal)&&!api.reviewedLexeme(teacher),'unverified source');
 verify(api.hasLearningCard(uk)&&!api.hasLearningCard(incomplete),'minimum card data');
 verify(api.grammarSupportHtml(teacher)===''&&api.grammarSupportHtml(personal)==='','no inherited grammar hints');
 verify(api.cardSourceNote(reviewed)===''&&api.cardSourceNote(personal).includes(note),'source warning');
 const exact=api.classifyVocabularyAnswer('der Tasse',personal,[reviewed],'ru');
 verify(exact.ok&&exact.errorType==='card_match','exact card comparison, not verified correctness');
 const mismatch=api.classifyVocabularyAnswer('die Tasse',personal,[reviewed],'ru');
 verify(!mismatch.ok&&mismatch.errorType==='card_mismatch'&&mismatch.explanation.includes(note),'no asserted article error');
 verify(api.classifyVocabularyAnswer('der tasse',personal,[reviewed],'ru').partial,'case comparison');
 verify(api.classifyVocabularyAnswer('das Haus',uk,[reviewed],'uk').ok,'Ukrainian card');
 for(const mode of Object.keys(api.exerciseRegistry).filter(api.isLexicalMode))verify(api.lexicalQuestion(mode,personal,[reviewed],'ru')===null,'unsafe exercise '+mode);
 verify(api.choices(personal).length===1&&api.exerciseMode(session.queue[0])==='recall','choice fallback');
 const previous={id:reviewed.id,exercise:'article',question:{correct:'die'}},pending={id:personal.id,exercise:'article',question:{correct:'der'}};
 const saved={mode:'article',index:1,queue:[previous,pending],results:[{ok:true}],correct:1,learningId:'same'};
 verify(api.refreshPendingVerbQuestions(saved,lookup,[reviewed],'ru'),'resume migration');
 verify(saved.queue[0]===previous&&saved.queue[1].exercise==='recall'&&!saved.queue[1].question&&saved.index===1&&saved.correct===1&&saved.learningId==='same','history preserved');
 verify(!api.refreshPendingVerbQuestions(saved,lookup,[reviewed],'ru'),'migration idempotent');
 const matching={mode:'matching',index:0,queue:[{id:reviewed.id,question:{pairs:[{id:reviewed.id},{id:personal.id}],targetIds:[reviewed.id,personal.id]}}]};
 verify(api.refreshPendingVerbQuestions(matching,lookup,[reviewed],'ru')&&matching.queue.length===2&&matching.queue.every(x=>x.exercise==='recall'),'matching targets preserved');
}
const weakStart=source.indexOf('function answerWeaknessSkill('),weakEnd=source.indexOf('function weaknessModel(',weakStart);
const skill=new Function(source.slice(weakStart,weakEnd)+'\nreturn answerWeaknessSkill;')();
verify(skill({id:'u1',ok:false,mode:'typing',errorType:'card_mismatch'})===null,'no false linguistic weakness');
verify(skill({id:'u1',ok:true,mode:'typing',errorType:'card_match'})===null,'no false confirmed skill');
console.log('Personal and teacher card regression checks passed:',personalChecks);
