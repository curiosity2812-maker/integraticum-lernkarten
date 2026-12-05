import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const s=read('index.html');
const a=s.indexOf('const exerciseRegistry='),b=s.indexOf('function startSession('),c=s.indexOf('function norm(s)'),d=s.indexOf('function checkTyped()'),l=s.indexOf('function reviewedCatalogLevel(');
const code=s.slice(a,b)+'\n'+s.slice(c,d)+'\n'+s.slice(l,s.indexOf('\n  }',l)+4);
const lists=['data/integraticum_a1_reviewed.json','data/integraticum_a2_reviewed.json',...Array.from({length:11},(_,i)=>'data/b1_catalog/cards_'+String(i+1).padStart(2,'0')+'.json')].map(p=>JSON.parse(read(p)));
const sets=JSON.parse(read('data/thematic_sets/reviewed.json'));
const run=new Function('lists','reviewedThematicSets',code+'\n'+String.raw`
const uiText=(ru,de)=>ru;
const pool=lists.flatMap((rows,i)=>rows.map(w=>({...w,part:({adjective:'adj',adverb:'adv',conjunction:'conj',expression:'phrase'})[w.part]||w.part,official:true,level:i<2?w.level:reviewedCatalogLevel(w),level_verified:i<2||!!reviewedCatalogLevel(w),a1Reviewed:i===0,a2Reviewed:i===1,b1Reviewed:i>=2,dictionary_duplicate:!!w.combined_into,ru:w.translations_ru.join('; '),uk:w.uk||''}))).filter(reviewedLexeme);
const byId=new Map(pool.map(w=>[w.id,w]));
let checks=0;
const assert=(ok,message)=>{if(!ok)throw Error(message);checks++};
const coverage={};
const seed=()=>.5;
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
 if(out.length===3){
  const reverse=lexicalQuestion('reverse_choice',w,pool,'ru',seed);
  assert(reverse?.options.length===4&&reverse.options.includes(w.de),'reverse '+w.id);
 }
}
for(const set of reviewedThematicSets){
 const stat=coverage[set.level];if(!stat)continue;
 stat.sets++;for(const id of set.wordIds)if(byId.has(id)){stat.setCards++;assert(cached.has(id),'missing coverage '+id);}
}
const examples=['b1-glatt-slippery','b1-hageln-weather','b1-frieren-weather-frost','b1-nebel-fog','b1-eis-frozen-water','b1-tropfen-liquid'].map(id=>{
 const w=byId.get(id),out=cached.get(id);
 assert(w&&out?.length===3,'screenshot case '+id);
 assert(out.every(x=>x.topic===w.topic||qualityGroups(w).some(g=>qualityGroups(x).includes(g))),'unrelated screenshot option '+id);
 return {id,prompt:exerciseGloss(w,'ru'),options:[w,...out].map(x=>x.de)};
});
const air=byId.get('b1-frisch-air');
assert(classifyTyped('frische Luft',air).ok,'bare phrase');
assert(classifyTyped('die frische Luft',air).ok,'valid optional article');
assert(classifyTyped('der frische Luft',air).errorType==='article_wrong','wrong article');
assert(exerciseGloss({ru:'идти (о граде); идёт град (es hagelt)'},'ru')==='идти (о граде); идёт град','inline German removed');
assert(exerciseGloss({uk:'іде град (es hagelt)'},'uk')==='іде град','Ukrainian leak removed');
return {checks,coverage,examples};
`);
console.log('LEARNING_QUALITY '+JSON.stringify(run(lists,sets)));
