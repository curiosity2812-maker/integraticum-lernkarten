import senseReview from '../js/catalog-sense-review.js';
import {chromium,firefox,webkit} from 'playwright';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const html=readFileSync('index.html','utf8').replace("projectId:'integraticum'","projectId:'demo-integraticum'").replace("import {getAuth,","import {connectAuthEmulator,getAuth,").replace("import {getFirestore,","import {connectFirestoreEmulator,getFirestore,").replace("auth.languageCode=uiLanguage;","connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8080);auth.languageCode=uiLanguage;");
assert.ok(html.includes("connectAuthEmulator(auth,'http://127.0.0.1:9099'")&&html.includes("connectFirestoreEmulator(db,'127.0.0.1',8080)")&&html.includes("projectId:'demo-integraticum'"),'Firebase emulator injection must succeed before opening the browser');
const primaryManifest=senseReview.primaryManifest(JSON.parse(readFileSync('data/integraticum_dictionary_cards_unverified.json','utf8')));
const originalLegacy=primaryManifest.files.flatMap(file=>JSON.parse(readFileSync('data/'+file,'utf8')));
const canonical=originalLegacy.map(row=>senseReview.decodeLegacyRow(senseReview.encodeLegacyRow(row)));
const sourceBytes=Buffer.from(JSON.stringify(canonical));
const compactManifestBytes=readFileSync('data/legacy_compact/manifest.json');
const compactManifest=senseReview.compactManifest(JSON.parse(compactManifestBytes),primaryManifest);
const compactParts=compactManifest.files.map(f=>readFileSync('data/legacy_compact/'+f));
const sourceBlob=createHash('sha1').update('blob '+sourceBytes.length+'\0').update(sourceBytes).digest('hex');
assert.equal(primaryManifest.sourceBlob,sourceBlob,'Primary dictionary fingerprint');
assert.equal(compactManifest.sourceBlob,sourceBlob,'Compact dictionary must be regenerated when its original changes');
const decodedLegacy=compactParts.flatMap(part=>JSON.parse(part).map(senseReview.decodeLegacyRow));
assert.deepEqual(decodedLegacy,originalLegacy,'Lossless compact dictionary parity, all rows and fields');
assert.equal(decodedLegacy.length,compactManifest.rows);
assert.equal(senseReview.embeddedLegacyReviews(originalLegacy,primaryManifest).size,primaryManifest.reviews);
assert.equal(senseReview.embeddedLegacyReviews(decodedLegacy,primaryManifest).size,primaryManifest.reviews);
const compactBytes=compactManifestBytes.length+compactParts.reduce((n,p)=>n+p.length,0);
assert.ok(compactBytes<sourceBytes.length);
console.log('Lossless dictionary packaging: '+JSON.stringify({rows:originalLegacy.length,reviews:primaryManifest.reviews,holds:primaryManifest.holds,originalBytes:sourceBytes.length,compactBytes}));
const server=createServer((req,res)=>{req.url=new URL(req.url,'http://127.0.0.1').pathname;if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}else if(req.url==='/integraticum.css'||req.url==='/integraticum-emblem.svg'){res.setHeader('Content-Type',req.url.endsWith('.css')?'text/css':'image/svg+xml');res.end(readFileSync(req.url.slice(1)));}else if(/^\/data\/brand\/[a-z0-9.-]+$/.test(req.url)){const ext=req.url.split('.').at(-1);res.setHeader('Content-Type',({png:'image/png',svg:'image/svg+xml',ico:'image/x-icon',webmanifest:'application/manifest+json'})[ext]||'application/octet-stream');try{res.end(readFileSync(req.url.slice(1)));}catch{res.statusCode=404;res.end();}}else if(/^\/js\/(catalog-translations|catalog-sense-review)\.js$/.test(req.url)){res.setHeader('Content-Type','application/javascript; charset=utf-8');res.end(readFileSync(req.url.slice(1)));}else if(req.url.endsWith('.json')){res.setHeader('Content-Type','application/json');try{res.end(readFileSync(req.url.slice(1)));}catch{res.statusCode=404;res.end('[]');}}else{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(8765,'127.0.0.1',r));
try{for(const [name,engine] of Object.entries({chromium,firefox,webkit})){
const dir=await mkdtemp(join(tmpdir(),'integraticum-'));let context;
try{context=await engine.launchPersistentContext(dir,{headless:true});let p=context.pages()[0];await p.goto('http://127.0.0.1:8765/');await p.waitForFunction(()=>window.integraticumAuthReady===true,{},{timeout:60000});await p.evaluate(()=>go('account'));await p.locator('#authEmail').fill(name+'@example.test');await p.locator('#authPassword').fill('Test-only-123');await p.getByRole('button',{name:'Зарегистрироваться',exact:true}).click();await p.waitForFunction(()=>!!window.integraticumUser,{},{timeout:60000});const uid=await p.evaluate(()=>window.integraticumUser.uid);await p.waitForTimeout(1500);await context.setOffline(true);await p.evaluate(()=>{const b=window.integraticumBridge;b.data.custom.push({id:'browser-test',de:'Haus',ru:'дом'});b.save();});await context.close();context=await engine.launchPersistentContext(dir,{headless:true});p=context.pages()[0];await p.goto('http://127.0.0.1:8765/');await p.waitForFunction(()=>!!window.integraticumUser,{},{timeout:60000});assert.equal(await p.evaluate(()=>window.integraticumUser.uid),uid);assert.equal(await p.evaluate(()=>window.integraticumBridge.data.custom.some(x=>x.id==='browser-test')),true);console.log(name+': registration, persistent login and offline local data after restart passed');
const branding=await p.evaluate(async()=>{const manifestLink=document.querySelector('link[rel=manifest]'),m=await fetch(manifestLink.href).then(r=>r.json());const iconLinks=[...document.querySelectorAll('link[rel=icon],link[rel=apple-touch-icon]')];const sources=[...iconLinks.map(x=>x.href),...m.icons.map(x=>new URL(x.src,manifestLink.href).href),new URL('./integraticum-emblem.svg',location.href).href];const result=await Promise.all(sources.map(async url=>{const r=await fetch(url);if(!r.ok||!r.headers.get('content-type')?.startsWith('image/'))return false;const path=new URL(url).pathname;if(path.endsWith('.png')){const img=new Image();img.src=url;await img.decode();const expected=path.includes('apple-touch')?180:path.includes('favicon-16')?16:path.includes('favicon-32')?32:path.includes('192')?192:512;return img.naturalWidth===expected&&img.naturalHeight===expected;}return true;}));return {valid:result.every(Boolean),display:m.display,scope:new URL(m.scope,manifestLink.href).pathname,start:new URL(m.start_url,manifestLink.href).pathname};});assert.deepEqual(branding,{valid:true,display:'standalone',scope:'/',start:'/'});console.log(name+': emblem, browser favicon, home-screen icons and manifest passed');
assert.equal(await p.locator('.brand-symbol > rect').count(),0);assert.equal(await p.locator('.brand-symbol .mark-first .mark-body').count(),1);assert.equal(await p.locator('.brand-symbol .mark-second .mark-body').count(),1);assert.equal(await p.locator('.brand-symbol .mark-accent-dot').count(),1);await p.emulateMedia({reducedMotion:'reduce'});assert.equal(await p.locator('.brand-symbol .mark-body').first().evaluate(el=>getComputedStyle(el).animationName),'none');await p.emulateMedia({reducedMotion:'no-preference'});console.log(name+': transparent emblem, independently animated components and reduced motion passed');


await p.evaluate(()=>go('settings'));
await p.locator('#uiLanguage').selectOption('de');
await p.getByText('Sprache der Website',{exact:true}).waitFor();
assert.equal(await p.locator('html').getAttribute('lang'),'de');
assert.equal((await p.locator('#nav [data-page="library"]').innerText()).trim(),'Wörterbuch');
assert.equal(await p.locator('#lang').inputValue(),'ru');
await p.locator('#lang').selectOption('uk');
await p.evaluate(()=>go('account'));
await p.getByRole('heading',{name:'Mein Konto',exact:true}).waitFor();
await p.reload();
await p.waitForFunction(()=>!!window.integraticumUser,{},{timeout:60000});
assert.equal(await p.evaluate(()=>uiLanguage),'de');
assert.equal(await p.evaluate(()=>window.integraticumUser.uid),uid);
assert.ok(await p.evaluate(()=>data.custom.some(x=>x.id==='browser-test')));
await p.evaluate(()=>go('settings'));
assert.equal(await p.locator('#uiLanguage').inputValue(),'de');
assert.equal(await p.locator('#lang').inputValue(),'uk');
await p.locator('#lang').selectOption('ru');
await p.locator('#uiLanguage').selectOption('ru');
assert.equal(await p.locator('html').getAttribute('lang'),'ru');
console.log(name+': independent UI language, reload, account and local data passed');
await p.evaluate(()=>{go('home');guideOpen(true)});assert.equal(await p.locator('#guideTitle').textContent(),'Выбери тему и уровень');await p.getByRole('button',{name:'Далее',exact:true}).click();assert.equal(await p.locator('#guideTitle').textContent(),'Найди нужное слово');await p.getByRole('button',{name:'Открыть этот раздел',exact:false}).click();assert.equal(await p.evaluate(()=>page),'library');await p.getByRole('button',{name:'Вернуться к знакомству',exact:true}).click();assert.equal(await p.locator('#guideTitle').textContent(),'Найди нужное слово');await p.getByRole('button',{name:'Пропустить',exact:true}).click();assert.equal(await p.evaluate(()=>guideStatus()),'skipped');assert.equal(await p.locator('.guide-welcome').count(),0);await p.evaluate(()=>go('settings'));await p.getByRole('button',{name:'Повторить знакомство с сайтом',exact:true}).click();await p.evaluate(()=>setUiLanguage('de'));assert.equal(await p.locator('#guideTitle').textContent(),'Thema und Niveau wählen');await p.evaluate(()=>{guideStep=5;render()});await p.getByRole('button',{name:'Fertig',exact:true}).click();assert.equal(await p.evaluate(()=>guideStatus()),'done');await p.evaluate(()=>setUiLanguage('ru'));await p.locator('#menuButton').click();assert.equal(await p.locator('#siteMenu [data-menu-page]').count(),14);await p.keyboard.press('Escape');assert.equal(await p.locator('#siteMenu').count(),0);console.log(name+': optional guide, replay, language, real-section return and menu navigation passed');

await p.evaluate(()=>{const w=word('browser-test');w.part='noun';w.topic='Test';openWord('browser-test')});
await p.locator('[data-favorite="word:browser-test"]').click();
assert.equal(await p.locator('[data-favorite="word:browser-test"]').getAttribute('aria-pressed'),'true');
await p.evaluate(()=>go('favorites'));
await p.getByText('Haus',{exact:true}).waitFor();
await p.evaluate(()=>go('settings'));
await p.locator('#newGoal').selectOption('30');
await p.locator('#textSize').selectOption('larger');
assert.equal(await p.locator('html').getAttribute('data-text-size'),'larger');
await p.reload();
await p.waitForFunction(()=>window.integraticumUser&&comfortPrefs().newGoal===30&&comfortPrefs().favorites.includes('word:browser-test'),{},{timeout:60000});
assert.equal(await p.locator('#textSize').inputValue(),'larger');
await p.locator('#newGoal').selectOption('20');
await p.locator('#textSize').selectOption('normal');
await p.evaluate(()=>startSession(['browser-test'],'recall'));
await p.locator('.focus-toolbar button').click();
assert.ok(await p.locator('body').evaluate(b=>b.classList.contains('training-focus')));
assert.equal(await p.locator('#nav').isVisible(),false);
await p.locator('.focus-toolbar button').click();
assert.equal(await p.locator('#nav').isVisible(),true);
assert.equal(await p.evaluate(()=>session.index),0);
await p.evaluate(()=>{const id=session.learningId;data.learningSessions=data.learningSessions.filter(x=>x.learningId!==id);session=null;save();go('favorites')});
await p.locator('[data-favorite="word:browser-test"]').click();
assert.ok(await p.evaluate(()=>!comfortPrefs().favorites.includes('word:browser-test')));
console.log(name+': favorites, local preference reload, text scaling and focus toggle passed');
await p.evaluate(()=>{data.sets.push({id:'quick-add-test',name:'Quick add fixture',level:'A1',topic:'Test',wordIds:[]});save();filter={q:'Haus',level:'all',part:'all',topic:'all',ch:false};go('library')});
await p.locator('#search').fill('Haus');
await p.waitForFunction(()=>document.querySelector('#results .quick-add-button'));
const quickWord=await p.locator('#results .quick-add-button').first().getAttribute('data-word');
const beforeFilter=await p.locator('#search').inputValue();
await p.locator('#results .quick-add-button').first().click();
await p.locator('#quickAddDialog [data-set="quick-add-test"]').click();
await p.locator('#quickAddDialog').waitFor({state:'detached'});
assert.equal(await p.evaluate(id=>data.sets.find(s=>s.id==='quick-add-test').wordIds.filter(x=>x===id).length,quickWord),1);
assert.equal(await p.locator('#search').inputValue(),beforeFilter);
assert.equal(await p.evaluate(()=>page),'library');
await p.locator('#results .quick-add-button').first().click();
await p.waitForFunction(()=>document.querySelector('#quickAddDialog [data-set="quick-add-test"]')?.disabled);
await p.locator('#quickAddDialog button[onclick="closeQuickAdd()"]').click();
await p.locator('#quickAddDialog').waitFor({state:'detached'});
await p.evaluate(()=>{data.sets=data.sets.filter(s=>s.id!=='quick-add-test');save();resetFilter()});
console.log(name+': dictionary quick add, duplicate guard and preserved filters passed');
const perfParity=await p.evaluate(()=>{const saved={...filter};try{const original=q=>norm(q).replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').normalize('NFD').replace(/\u0301/g,'').normalize('NFC').replace(/ё/g,'е');for(const q of ['Haus','schön','schon','Straße','дом','']){filter={q,level:'all',topic:'all',part:'all',ch:false};const expected=allWords().filter(w=>!w.dictionary_duplicate&&(!q||original(w.de+' '+(w.lemma||'')+' '+w.ru+' '+w.uk+' '+(w.equivalent||'')+' '+(w.usageSearch||'')).includes(original(q)))).map(w=>w.id);if(JSON.stringify(expected)!==JSON.stringify(dictionaryResults().map(w=>w.id)))return false;}return true;}finally{filter=saved;}});assert.ok(perfParity,'cached dictionary results must preserve exact order and search matches');console.log(name+': optimized search parity passed');

await p.waitForFunction(()=>thematicSets().length===291,{},{timeout:60000});
await p.evaluate(()=>thematicNavigate('B1','grammar'));
await p.locator('#view [data-folder="grammar/prep"]').click();
assert.equal(await p.locator('.thematic-breadcrumbs [aria-current="page"]').textContent(),'Предлоги и управление');
const thematicId=await p.locator('.thematic-set-card').first().getAttribute('data-set-design');
await p.locator('.thematic-set-card').first().getByRole('button',{name:'Список слов',exact:true}).click();
assert.equal(await p.evaluate(()=>thematicSelected),thematicId);
await p.locator('#view .item').first().getByRole('button',{name:'Открыть',exact:true}).click();
await p.getByRole('button',{name:'← К набору',exact:true}).click();
assert.equal(await p.evaluate(()=>page),'thematicSet');
await p.locator('.thematic-breadcrumbs [data-folder-path="grammar"]').click();
assert.equal(await p.evaluate(()=>thematicFolder),'grammar');
console.log(name+': full catalog, semantic set colors and nested navigation passed');
await p.waitForFunction(()=>masteryReady(),{},{timeout:60000});
const mastery=await p.evaluate(()=>{const model=masteryData();return model.map(x=>({level:x.level,total:x.stats.total,sets:x.setCount,unique:new Set(x.ids).size,partition:x.stats.mastered+x.stats.learning+x.stats.newCount}));});
assert.deepEqual(mastery.map(x=>x.sets),[75,61,155]);assert.ok(mastery.every(x=>x.total>0&&x.unique===x.total&&x.partition===x.total));
await p.evaluate(()=>masteryOpen());await p.locator('.mastery-card').first().waitFor();assert.equal(await p.locator('.mastery-card').count(),3);
await p.locator('[data-mastery-level="B1"]').click();await p.locator('[data-mastery-topic="grammar"]').click();await p.locator('.mastery-actions button').first().waitFor();
await p.locator('.mastery-actions button').first().click();assert.equal(await p.evaluate(()=>page),'thematicSet');
await p.evaluate(()=>{masteryOpen();setUiLanguage('de')});await p.getByRole('heading',{name:'Wortschatz-Lernkarte',exact:true}).waitFor();await p.evaluate(()=>setUiLanguage('ru'));
console.log(name+': mastery map, unique IDs, level partitions, topic drill-down, training links and languages passed');
const performanceAudit=await p.evaluate(()=>{
 const saved={...filter},originalCustom=data.custom;
 const normalize=q=>norm(q).replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').normalize('NFD').replace(/\u0301/g,'').normalize('NFC').replace(/ё/g,'е');
 const ids=rows=>JSON.stringify(rows.map(w=>w.id));
 const samples=[
  {level:'A1',part:'noun',topic:'all',q:'',ch:false},
  {level:'A2',part:'verb',topic:'all',q:'',ch:false},
  {level:'B1',part:'all',topic:'all',q:'',ch:false},
  {level:'unknown',part:'all',topic:'all',q:'дом',ch:false},
  {level:'all',part:'all',topic:'all',q:'',ch:true},
  {level:'all',part:'all',topic:CATALOG.find(w=>w.topic)?.topic||'all',q:'',ch:false}
 ];
 try{
  data.custom=[...originalCustom,{id:'perf-custom-check',de:'Testwort',ru:'дом',part:'noun',topic:'Без темы',level:'A1',level_verified:true}];
  let referenceMs=0,indexedMs=0;
  for(const f of samples){
   filter=f;const query=normalize(f.q),start=performance.now();
   const expected=allWords().filter(w=>!w.dictionary_duplicate&&(f.level==='all'||(f.level==='unknown'?!w.level_verified:w.level_verified===true&&w.level===f.level))&&(f.topic==='all'||w.topic===f.topic||w.topics?.includes(f.topic))&&(f.part==='all'||w.part===f.part)&&(!f.ch||w.ch)&&(!query||normalize(w.de+' '+(w.lemma||'')+' '+w.ru+' '+w.uk+' '+(w.equivalent||'')+' '+(w.usageSearch||'')).includes(query)));
   referenceMs+=performance.now()-start;
   const t=performance.now(),actual=dictionaryResults();indexedMs+=performance.now()-t;
   if(ids(actual)!==ids(expected))throw Error('Facet result/order mismatch: '+JSON.stringify(f));
  }
  data.custom[data.custom.length-1].ru='изменённый перевод';
  filter={level:'all',topic:'all',part:'all',q:'изменённый перевод',ch:false};
  if(!dictionaryResults().some(w=>w.id==='perf-custom-check'))throw Error('Personal word edit was not indexed live');
  const actual=masteryData(),expected=masteryModel(CATALOG,thematicSets(),data.records,actual[0].now);
  if(JSON.stringify(expected)!==JSON.stringify(actual))throw Error('Mastery cache model mismatch');
  const t=performance.now();for(let n=0;n<5;n++)masteryData();
  return {cards:CATALOG.length,filterCases:samples.length,referenceMs,indexedMs,masteryFiveRunsMs:performance.now()-t};
 }finally{filter=saved;data.custom=originalCustom;}
});
console.log(name+': performance parity and timings '+JSON.stringify(performanceAudit));
await p.waitForFunction(()=>window.integraticumFullCatalog==='ready',{},{timeout:90000});
const startupAudit=await p.evaluate(()=>{
 const metrics=window.integraticumCatalogLoadMetrics;
 const legacy=metrics.requests.find(r=>r.source==='data/integraticum_dictionary_cards_unverified.json');
 return {legacyRows:legacy?.rows,legacyFormat:legacy?.format,legacyLoadMs:legacy?.elapsedMs,legacyAdaptMs:metrics.legacyAdaptMs,yields:metrics.legacyYieldCount,requests:metrics.requests.length,rebuilds:metrics.rebuilds,totalCards:CATALOG.length,visibleCount:window.integraticumDictionaryCount,visibleFromCatalog:CATALOG.filter(w=>!w.dictionary_duplicate).length,uniqueIds:new Set(CATALOG.map(w=>w.id)).size===CATALOG.length};
});
console.log(name+': startup catalog audit '+JSON.stringify(startupAudit));
assert.equal(startupAudit.legacyRows,originalLegacy.length);
assert.equal(startupAudit.legacyFormat,'compact');
assert.equal(startupAudit.totalCards,35566);
assert.equal(startupAudit.visibleCount,startupAudit.visibleFromCatalog);
assert.ok(startupAudit.uniqueIds&&Number.isFinite(startupAudit.legacyAdaptMs));
await p.evaluate(()=>{setComfort('newGoal',10);setComfort('reviewGoal',20);setComfort('planLevel','A2');openDailyPlan();});
await p.getByRole('heading',{name:'Персональный план на сегодня',exact:true}).waitFor();
assert.equal(await p.locator('[data-daily-step]').count(),4);
const daily=await p.evaluate(()=>{const x=currentDailyPlan();return {fresh:x.fresh,review:x.review,errors:x.errors,consolidation:x.consolidation,done:[...x.done.today]};});
const queued=[...daily.fresh,...daily.review,...daily.errors,...daily.consolidation];assert.equal(new Set(queued).size,queued.length);assert.ok(queued.every(id=>!daily.done.includes(id)));
await p.evaluate(()=>go('settings'));assert.equal(await p.locator('#newGoal').inputValue(),'10');assert.equal(await p.locator('#reviewGoal').inputValue(),'20');assert.equal(await p.locator('#planLevel').inputValue(),'A2');
console.log(name+': separated daily goals, personal plan, unique queues and settings passed');


const visualDir='test-visual/'+name;await mkdir(visualDir,{recursive:true});
for(const [width,height] of [[320,568],[820,1180],[1440,900]]){
 await p.setViewportSize({width,height});
 for(const language of ['ru','de']){
  await p.evaluate(lang=>{setUiLanguage(lang);setComfort('textSize','larger');},language);
  for(const [label,navigate] of [
   ['home',()=>go('home')],['favorites',()=>go('favorites')],['notifications',()=>go('notifications')],['review',()=>go('review')],['calendar',()=>go('calendar')],['thematic-topics',()=>thematicNavigate('B1','')],['thematic-prepositions',()=>thematicNavigate('B1','grammar/prep')],['thematic-detail',()=>openThematicSet(thematicSets().find(x=>x.level==='B1'&&x.subgroup==='prep').id)],['word',()=>openWord('browser-test')]
  ]){
   await p.evaluate(navigate);
   await p.waitForTimeout(180);
   const visual=await p.evaluate(()=>{const view=document.getElementById('view');return {width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,buttons:[...view.querySelectorAll('button')].filter(x=>x.getBoundingClientRect().width>0).map(x=>({label:x.textContent.trim(),height:x.getBoundingClientRect().height})),page:view.dataset.view};});
   assert.ok(visual.scroll<=visual.width+2,name+' '+language+' '+width+' '+label+' horizontal overflow '+JSON.stringify(visual));
   assert.ok(visual.buttons.every(x=>x.height>=43.5),name+' '+language+' '+width+' '+label+' small buttons '+JSON.stringify(visual));
   if(language==='ru'&&[820,1440].includes(width))await p.screenshot({path:visualDir+'/'+width+'-'+label+'.png',animations:'disabled'});
  }
 }
}
await p.evaluate(()=>{setUiLanguage('ru');setComfort('textSize','normal');});
await p.setViewportSize({width:820,height:1180});
console.log(name+': extended visual audit, Russian/German and large fonts passed');




await p.evaluate(()=>{const b=window.integraticumBridge;b.data.history=[{id:'browser-test',ok:false,mode:'typing',errorType:'spelling',at:Date.now()}];b.data.sets.push({id:'browser-set',name:'Test set',wordIds:['browser-test']});go('progress');});await p.getByRole('heading',{name:'Динамика обучения'}).waitFor();await p.getByRole('heading',{name:'Прогресс по наборам'}).waitFor();await p.getByText('Test set',{exact:true}).waitFor();await p.getByText('Орфография · 1 слов',{exact:true}).waitFor();await p.getByRole('button',{name:'Тренировать',exact:true}).click();await p.waitForFunction(()=>typeof session!=='undefined'&&session?.mode==='typing'&&session.queue[0]?.id==='browser-test');console.log(name+': progress view, set statistics and targeted training passed');
const weak=await p.evaluate(()=>{const now=Date.now(),h=[{id:'a',ok:false,mode:'article',errorType:'article_wrong',at:now-30},{id:'a',ok:true,mode:'choice',at:now-20},{id:'a',ok:true,mode:'choice',at:now-10}];return weaknessModel(h,now).find(x=>x.key==='article');});assert.equal(weak.words.length,1);assert.equal(weak.accuracy,null);
console.log(name+': skill-specific error retention and insufficient-sample guard passed');
await p.evaluate(()=>go('progress'));await p.locator('.stat-period button').last().click();assert.equal(await p.locator('.stat-chart').first().locator('.stat-column').count(),30);await p.locator('.stat-period button').first().click();assert.equal(await p.locator('.stat-chart').first().locator('.stat-column').count(),7);await p.locator('.stat-details summary').first().click();assert.equal(await p.locator('.stat-table tbody tr').count(),7);console.log(name+': statistics periods, chart and accessible daily data passed');

await p.evaluate(()=>{const b=window.integraticumBridge;b.data.writing='yes';b.data.custom.push({id:'adaptive-test',de:'Haus',ru:'дом'});b.data.history=b.data.history.filter(h=>h.id!=='adaptive-test');delete b.data.records['adaptive-test'];startSession(['adaptive-test'],'smart');});assert.deepEqual(await p.evaluate(()=>session.queue.map(x=>x.exercise).sort()),['cards','choice','recall','typing']);await p.getByRole('button',{name:/Показать/}).click();await p.getByRole('button',{name:'Не вспомнил',exact:true}).click();await p.waitForFunction(()=>session.index===1&&session.queue.length===5);assert.equal(await p.evaluate(()=>{const h=data.history.filter(x=>x.id==='adaptive-test').at(-1);return data.records['adaptive-test'].due-h.at;}),4*3600000);await p.evaluate(()=>{while(session.index<session.queue.length){feedback={ok:true};nextQuestion();}});await p.getByRole('heading',{name:'Занятие завершено'}).waitFor();const mixed=await p.evaluate(()=>{const ids=Array.from({length:5},(_,i)=>'mix-'+i);for(const id of ids)data.custom.push({id,de:id,ru:id});startSession(ids,'smart');const q=session.queue;return {length:q.length,types:ids.every(id=>new Set(q.filter(x=>x.id===id).map(x=>x.exercise)).size===4),first:ids.every(id=>q.find(x=>x.id===id).exercise==='cards'),interleaved:q.slice(0,5).some(x=>x.exercise!=='cards')};});assert.equal(mixed.length,20);assert.ok(mixed.types&&mixed.first&&mixed.interleaved);console.log(name+': mixed session traversed all four exercise types and interleaved five words');const checks=await p.evaluate(()=>{const h={id:'x',ok:false,errorType:'spelling',mode:'typing',at:1000};const good={...h,ok:true};return [adaptiveMode([h],'x','yes')==='typing',adaptiveMode([h],'x','no')==='recall',adaptiveMode([{...h,errorType:'meaning'}],'x','yes')==='choice',reviewRecord(null,{...h,partial:true}).due-h.at===12*3600000,[24,72,168,336,720,1440].every((hours,i)=>{let r=null,at=good.at;for(let j=0;j<=i;j++){at=r?r.due:good.at;r=reviewRecord(r,{...good,at});}return r.due-at===hours*3600000;}),Array.from({length:6},(_,i)=>({...good,at:good.at+i*60000})).reduce(reviewRecord,null).due===good.at+24*3600000];});assert.ok(checks.every(Boolean));console.log(name+': adaptive exercise, retry and spaced repetition passed');await p.evaluate(()=>{const b=window.integraticumBridge;b.data.custom.push({id:'cloud-test',de:'Baum',ru:'дерево'},{id:'cloud-test-2',de:'Buch',ru:'книга'});b.data.sets.push({id:'cloud-set',name:'Cloud set',wordIds:['cloud-test','cloud-test-2']});b.save();startSession(['cloud-test','cloud-test-2'],'recall');finishRecall(true);});const checkpoint=await p.evaluate(()=>session.learningId);const secondDir=await mkdtemp(join(tmpdir(),'integraticum-second-'));let second;try{second=await engine.launchPersistentContext(secondDir,{headless:true});const q=second.pages()[0];await q.goto('http://127.0.0.1:8765/');await q.waitForFunction(()=>window.integraticumAuthReady===true,{},{timeout:60000});await q.evaluate(()=>go('account'));await q.locator('#authEmail').fill(name+'@example.test');await q.locator('#authPassword').fill('Test-only-123');await q.getByRole('button',{name:'Войти',exact:true}).click();await q.waitForFunction(()=>!!window.integraticumUser,{},{timeout:60000});assert.equal(await q.evaluate(()=>window.integraticumUser.uid),uid);await q.waitForFunction(()=>data.custom.some(x=>x.id==='cloud-test')&&data.sets.some(x=>x.id==='cloud-set')&&data.history.some(x=>x.id==='cloud-test'&&x.ok),{},{timeout:60000});await q.waitForFunction(id=>data.learningSessions.some(x=>x.learningId===id&&x.index===1),checkpoint,{timeout:60000});await q.evaluate(id=>{const i=data.learningSessions.findIndex(x=>x.learningId===id);if(i<0)throw Error('Checkpoint not found');resumeLearning(i);},checkpoint);assert.equal(await q.evaluate(()=>session.index),1);assert.equal(await q.evaluate(()=>session.queue[session.index].id),'cloud-test-2');await q.evaluate(()=>finishRecall(true));await p.waitForFunction(()=>data.history.some(x=>x.id==='cloud-test-2'&&x.ok),{},{timeout:60000});console.log(name+': independent profile cloud restoration, session resume and reverse answer sync passed');
await Promise.all([p,q].map(view=>view.waitForFunction(()=>window.integraticumWorkspace.ready(),{},{timeout:60000})));
await p.evaluate(()=>go('settings'));
await p.locator('#orthography').selectOption('de');
assert.equal(await p.evaluate(()=>displayGerman('die Straße')),'die Straße');
await q.waitForFunction(()=>comfortPrefs().orthography==='de',{},{timeout:60000});
await q.evaluate(()=>go('settings'));
assert.equal(await q.locator('#orthography').inputValue(),'de');
await q.locator('#orthography').selectOption('ch');
await p.waitForFunction(()=>comfortPrefs().orthography==='ch',{},{timeout:60000});
assert.equal(await p.evaluate(()=>displayGerman('die Straße')),'die Strasse');
assert.ok(await p.evaluate(()=>classifyTyped('die Strasse',{de:'die Straße',part:'noun'}).ok));
console.log(name+': orthography selector, normative answer and cross-device sync passed');
await p.evaluate(()=>{toggleFavorite('word:cloud-test');rememberRecent('personal','cloud-set');setComfort('newGoal',30);setComfort('textSize','larger');setComfort('focus',true);});
await q.waitForFunction(()=>{const c=comfortPrefs();return c.favorites.includes('word:cloud-test')&&c.recent.includes('personal:cloud-set')&&c.newGoal===30&&c.textSize==='larger'&&c.focus;},{},{timeout:60000});
assert.equal(await q.locator('html').getAttribute('data-text-size'),'larger');
await q.evaluate(()=>{toggleFavorite('word:cloud-test-2');setComfort('newGoal',10);});
await p.waitForFunction(()=>comfortPrefs().favorites.includes('word:cloud-test-2')&&comfortPrefs().newGoal===10,{},{timeout:60000});
await context.setOffline(true);
await p.evaluate(()=>{toggleFavorite('word:cloud-test');rememberRecent('thematic','A1:furniture');});
await q.evaluate(()=>{toggleFavorite('word:c0');rememberRecent('thematic','A2:weather');});
await context.setOffline(false);
for(const view of [p,q])await view.waitForFunction(()=>{const c=comfortPrefs();return !c.favorites.includes('word:cloud-test')&&c.favorites.includes('word:cloud-test-2')&&c.favorites.includes('word:c0')&&c.recent.includes('thematic:A1:furniture')&&c.recent.includes('thematic:A2:weather');},{},{timeout:60000});
await q.reload();
await q.waitForFunction(()=>window.integraticumWorkspace?.ready()&&comfortPrefs().newGoal===10&&comfortPrefs().favorites.includes('word:c0')&&!comfortPrefs().favorites.includes('word:cloud-test'),{},{timeout:60000});
await q.evaluate(()=>{toggleFavorite('word:cloud-test-2');toggleFavorite('word:c0');setComfort('newGoal',20);setComfort('textSize','normal');setComfort('focus',false);});
await p.waitForFunction(()=>{const c=comfortPrefs();return c.textSize==='normal'&&!c.focus&&c.newGoal===20&&!c.favorites.includes('word:c0')&&!c.favorites.includes('word:cloud-test-2');},{},{timeout:60000});
console.log(name+': account comfort sync, independent favorites, offline removal, merged recent sets and settings restore passed');

const cefrIds=['b1-abbiegen-turn','b1-arbeitserlaubnis-work-permit','b1-besetzen-phone-line-busy','b1-bescheid-official-notice','b1-glace-icecream-ch'];
for(const view of [p,q])await view.waitForFunction(ids=>ids.every(id=>!!word(id)),cefrIds,{timeout:60000});
const cefrCheckpoint=await p.evaluate(ids=>{
 data.sets.push({id:'cefr-regression-set',name:'CEFR regression',level:'B1',description:'Old IDs',topic:'Test',wordIds:ids});
 save();startSession(ids,'recall');finishRecall(true);return {id:session.learningId,answer:data.history.at(-1),record:data.records[ids[0]]};
},cefrIds);
await q.waitForFunction(({id,answer})=>data.sets.some(s=>s.id==='cefr-regression-set')&&data.learningSessions.some(s=>s.learningId===id&&s.index===1)&&data.history.some(h=>h.eventId===answer.eventId),cefrCheckpoint,{timeout:60000});
await q.reload();
await q.waitForFunction(({id,answer,ids})=>window.integraticumUser&&ids.every(x=>!!word(x))&&data.sets.some(s=>s.id==='cefr-regression-set')&&data.learningSessions.some(s=>s.learningId===id&&s.index===1)&&data.history.some(h=>h.eventId===answer.eventId),{...cefrCheckpoint,ids:cefrIds},{timeout:60000});
const restoredCEFR=await q.evaluate(({id,answer,ids})=>{
 const set=data.sets.find(s=>s.id==='cefr-regression-set');
 const i=data.learningSessions.findIndex(s=>s.learningId===id);
 resumeLearning(i);
 return {ids:set.wordIds,record:data.records[ids[0]],events:data.history.filter(h=>h.eventId===answer.eventId).length,index:session.index,queue:session.queue.map(x=>x.id),levels:ids.map(x=>word(x).level)};
},{...cefrCheckpoint,ids:cefrIds});
assert.deepEqual(restoredCEFR.ids,cefrIds);
assert.deepEqual(restoredCEFR.queue,cefrIds);
assert.deepEqual(restoredCEFR.record,cefrCheckpoint.record);
assert.equal(restoredCEFR.events,1);
assert.equal(restoredCEFR.index,1);
assert.deepEqual(restoredCEFR.levels,['B1','A2','A1','','']);
await q.evaluate(()=>finishRecall(true));
await p.waitForFunction(id=>data.history.some(h=>h.id===id&&h.ok),cefrIds[1],{timeout:60000});
console.log(name+': CEFR old IDs, personal set, alias, answer history, intervals and unfinished session survive reload and cloud sync');
await context.setOffline(true);await p.evaluate(()=>{const b=window.integraticumBridge;b.data.custom.push({id:'offline-cloud',de:'Tisch',ru:'стол'});b.data.sets.push({id:'offline-set',name:'Offline set',wordIds:['offline-cloud']});b.save();startSession(['offline-cloud'],'recall');finishRecall(true);});const offlineEvent=await p.evaluate(()=>data.history.find(x=>x.id==='offline-cloud').eventId);assert.equal(await q.evaluate(()=>data.history.some(x=>x.id==='offline-cloud')),false);await context.close();context=await engine.launchPersistentContext(dir,{headless:true});p=context.pages()[0];await p.goto('http://127.0.0.1:8765/');await p.waitForFunction(()=>!!window.integraticumUser,{},{timeout:60000});await q.waitForFunction(id=>data.history.some(x=>x.eventId===id)&&data.custom.some(x=>x.id==='offline-cloud')&&data.sets.some(x=>x.id==='offline-set'),offlineEvent,{timeout:60000});await context.setOffline(true);await context.setOffline(false);await p.reload();await p.waitForFunction(id=>window.integraticumUser&&data.history.some(x=>x.eventId===id),offlineEvent,{timeout:60000});assert.equal(await q.evaluate(id=>data.history.filter(x=>x.eventId===id).length,offlineEvent),1);assert.equal(await p.evaluate(id=>data.history.filter(x=>x.eventId===id).length,offlineEvent),1);console.log(name+': offline answers and sets survive restart, reconnect and deduplication passed');

 // Concurrent set edits, an unfinished training and repeated network interruptions.
 const resilienceId='resilience-set';
 const resilienceWords=['cloud-test','cloud-test-2','offline-cloud'];
 const queueDrained=async view=>view.waitForFunction(()=>window.integraticumWorkspace?.ready()&&JSON.parse(localStorage.getItem(KEY+':workspacePending:'+window.integraticumUser.uid)||'[]').length===0,{},{timeout:60000});
 await p.evaluate(({id,ids})=>{data.sets.push({id,name:'Resilience original',level:'A1',topic:'Test',wordIds:ids});save();},{id:resilienceId,ids:resilienceWords});
 await q.waitForFunction(id=>data.sets.some(x=>x.id===id&&x.name==='Resilience original'),resilienceId,{timeout:60000});
 await Promise.all([queueDrained(p),queueDrained(q)]);
 await context.setOffline(true);
 const interruption=await p.evaluate(({id,ids})=>{
  data.sets.find(s=>s.id===id).name='Resilience offline edit';save();
  startSession(ids,'recall');finishRecall(true);finishRecall(false);
  return {id:session.learningId,index:session.index,queue:session.queue.map(x=>x.id),events:data.history.slice(-2).map(h=>h.eventId)};
 },{id:resilienceId,ids:resilienceWords});
 assert.equal(interruption.index,2);
 assert.equal(interruption.queue.length,4);
 assert.ok(await q.evaluate(ids=>ids.every(id=>!data.history.some(h=>h.eventId===id)),interruption.events),'Unsent events must stay local during interruption');
 await q.evaluate(id=>{data.sets.find(s=>s.id===id).name='Resilience online edit';save();},resilienceId);
 await queueDrained(q);
 // Close the disconnected browser before its pending changes are acknowledged.
 await context.close();context=await engine.launchPersistentContext(dir,{headless:true});p=context.pages()[0];
 await p.goto('http://127.0.0.1:8765/');
 await p.waitForFunction(()=>window.integraticumUser&&window.integraticumWorkspace?.ready(),{},{timeout:60000});
 const restored=async view=>view.waitForFunction(({id,interruption})=>data.sets.some(s=>s.id===id&&s.name==='Resilience online edit')&&data.sets.some(s=>s.id!==id&&s.name.startsWith('Resilience offline edit'))&&data.learningSessions.some(x=>x.learningId===interruption.id&&x.index===2)&&interruption.events.every(event=>data.history.filter(h=>h.eventId===event).length===1),{id:resilienceId,interruption},{timeout:90000});
 await Promise.all([restored(p),restored(q)]);
 await Promise.all([queueDrained(p),queueDrained(q)]);
 const restoredQueue=await p.evaluate(id=>{resumeLearning(data.learningSessions.findIndex(s=>s.learningId===id));return {index:session.index,queue:session.queue.map(x=>x.id)};},interruption.id);
 assert.deepEqual(restoredQueue,{index:interruption.index,queue:interruption.queue});
 // Complete the remaining questions during two additional connection interruptions.
 const allEvents=[...interruption.events];
 for(let round=0;round<2;round++){
  await context.setOffline(true);
  const event=await p.evaluate(()=>{finishRecall(true);return data.history.at(-1).eventId;});
  allEvents.push(event);
  await context.setOffline(false);
  await q.waitForFunction(id=>data.history.filter(h=>h.eventId===id).length===1,event,{timeout:60000});
 }
 await q.waitForFunction(id=>data.learningSessions.some(s=>s.learningId===id&&s.index===s.queue.length),interruption.id,{timeout:60000});
 await Promise.all([queueDrained(p),queueDrained(q)]);
 for(const view of [p,q]){
  const final=await view.evaluate(({id,events})=>({events:events.map(id=>data.history.filter(h=>h.eventId===id).length),copies:data.sets.filter(s=>s.name.startsWith('Resilience offline edit')).length,original:data.sets.find(s=>s.id===id)?.name}),{id:resilienceId,events:allEvents});
  assert.deepEqual(final.events,[1,1,1,1]);assert.equal(final.copies,1);assert.equal(final.original,'Resilience online edit');
 }
 console.log(name+': three network interruptions, offline restart, exact unfinished queue and concurrent set conflict copy passed');
 for(const [width,height] of [[320,568],[390,844],[667,375],[768,1024],[820,1180],[1024,768],[1180,820],[1440,900]]){await p.setViewportSize({width,height});for(const pageName of ['home','account','plan','progress','sets','courses','settings','library','thematic','mastery']){await p.evaluate(n=>go(n),pageName);await p.locator('#view h1').first().waitFor();const layout=await p.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,buttons:[...document.querySelectorAll('#view button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>({text:b.textContent.trim(),width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height}))}));assert.ok(layout.scroll<=layout.width+2,name+' '+width+' '+pageName+' horizontal overflow '+JSON.stringify(layout));assert.ok(layout.buttons.every(b=>b.width>0&&b.height>=44-0.5),name+' '+width+' '+pageName+' undersized button '+JSON.stringify(layout));const nav=await p.evaluate(()=>{const a=document.querySelector('.app').getBoundingClientRect(),n=document.querySelector('.nav').getBoundingClientRect(),direction=getComputedStyle(document.querySelector('.nav')).flexDirection;return {direction,appLeft:a.left,navRight:n.right,navBottom:n.bottom,height:innerHeight};});assert.equal(nav.direction,width>=1024&&height>=540?'column':'row',name+' navigation '+width+'x'+height);if(nav.direction==='column')assert.ok(nav.navRight<=nav.appLeft+1,name+' sidebar overlaps content');else assert.ok(nav.navBottom<=height+1,name+' bottom navigation outside viewport');}console.log(name+': responsive layout at '+width+'px passed');}const roleUrl='http://127.0.0.1:8080/v1/projects/demo-integraticum/databases/(default)/documents/users/'+uid;
const roleResponse=await fetch(roleUrl,{method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields:{role:{stringValue:'teacher'}}})});assert.ok(roleResponse.ok,await roleResponse.text());
await p.reload();await p.waitForFunction(()=>window.integraticumCourse?.accountProfile()?.role==='teacher',{},{timeout:60000});
for(const [button,id] of [['Добавить курс','courseCreate'],['Приглашения','courseInvitations'],['Заявки учеников','courseRequests'],['Опубликовать набор','coursePublish'],['Преподаватели группы','courseTeachers']]){await p.evaluate(()=>go('account'));await p.getByRole('button',{name:button,exact:true}).click();await p.locator('#'+id).waitFor({state:'visible'});}
console.log(name+': teacher account navigation and five management sections passed');
await p.evaluate(()=>go('library'));
await p.waitForFunction(()=>window.integraticumFullCatalog==='ready',{},{timeout:60000});
assert.equal(await p.locator('.dictionary-state').count(),0,'No redundant dictionary totals banner');
await p.waitForFunction(()=>window.integraticumWordIndex && [...window.integraticumWordIndex.values()].filter(w=>w.b1Reviewed).length===3659,{},{timeout:60000});
const cefrCounts=await p.evaluate(()=>{
 const catalog=[...window.integraticumWordIndex.values()].filter(w=>w.b1Reviewed);
 const visible=dictionaryCards().filter(w=>w.b1Reviewed);
 return {total:catalog.length,unique:new Set(catalog.map(w=>w.id)).size,aliases:catalog.filter(w=>w.dictionary_duplicate).length,
 A1:visible.filter(w=>w.level_verified&&w.level==='A1').length,A2:visible.filter(w=>w.level_verified&&w.level==='A2').length,
 B1:visible.filter(w=>w.level_verified&&w.level==='B1').length,unknown:visible.filter(w=>!w.level_verified).length};
});
assert.deepEqual(cefrCounts,{total:3659,unique:3659,aliases:1006,A1:86,A2:156,B1:2080,unknown:331});
for(const [level,id] of [['A1','b1-besetzen-phone-line-busy'],['A2','b1-arbeitserlaubnis-work-permit'],['A2','b1-zahlung-payment'],['B1','b1-abbiegen-turn'],['unknown','b1-bescheid-official-notice']]){
 await p.evaluate(()=>{go('library');filter={...filter,q:'',level:'all',part:'all',topic:'all',ch:false};render();});
 await p.locator('#filterLevel').selectOption(level);
 const result=await p.evaluate(({level,id})=>{
  const old=learningFilter,source=learningSource;
  try{learningSource='library';learningFilter={level,part:'all',topic:'all'};
   const ids=dictionaryResults().filter(w=>w.b1Reviewed).map(w=>w.id).sort();
   const learn=learningPool().filter(w=>w.b1Reviewed).map(w=>w.id).sort();
   return {found:ids.includes(id),equal:JSON.stringify(ids)===JSON.stringify(learn),aliases:ids.includes('b1-glace-icecream-ch')};
  }finally{learningFilter=old;learningSource=source;}
 },{level,id});
 assert.deepEqual(result,{found:true,equal:true,aliases:false});
 await p.evaluate(id=>openWord(id),id);
 const badge=p.locator('#view .hero .sub .tag');
 if(level==='unknown')assert.equal(await badge.count(),0);else assert.equal(await badge.textContent(),level);
}
await p.evaluate(()=>{filter={...filter,q:'',level:'all',part:'all',topic:'all',ch:false};go('library');});
console.log(name+': CEFR counts, level filters, training filter parity, badges and alias exclusion passed');

const counts=await p.evaluate(()=>{const all=dictionaryCards();return {total:all.length,a1:all.filter(w=>w.a1Reviewed).length,a2:all.filter(w=>w.a2Reviewed).length,unknown:all.filter(w=>!w.level_verified).length};});
assert.equal(counts.a1,832);assert.equal(counts.a2,630);assert.ok(counts.total>1462&&counts.unknown>0);
await p.locator('#filterLevel').selectOption('A2');
assert.equal(await p.evaluate(()=>dictionaryResults().length),786);
assert.equal(await p.evaluate(()=>dictionaryResults().every(w=>w.topic&&w.topic!=='Без темы'&&w.topics.includes(w.topic))),true);
for(const [topic,translation] of [['Еда и напитки','рецепт блюда'],['Здоровье и тело','рецепт врача']]){
  await p.locator('#filterTopic').selectOption(topic);
  const matching=await p.evaluate(()=>dictionaryResults().filter(w=>w.de==='das Rezept').map(w=>w.ru));
  assert.equal(matching.length,1);
  assert.ok(matching[0].includes(translation));
  const learning=await p.evaluate(topic=>{
    const filters=learningFilter;
    learningFilter={level:'A2',topic,part:'all'};
    try{return learningPool().filter(w=>w.de==='das Rezept').map(w=>w.ru);}
    finally{learningFilter=filters;}
  },topic);
  assert.deepEqual(learning,matching);
}
await p.locator('#filterTopic').selectOption('all');
await p.locator('#filterPart').selectOption('conj');
await p.locator('#search').fill('weil');
await p.locator('#results').getByRole('button',{name:'Открыть',exact:true}).first().click();
await p.locator('.grammar-support').getByText('Nebensatz · глагол в конце',{exact:true}).waitFor();
for(const [width,height] of [[390,844],[768,1024],[1440,900]]){
 await p.setViewportSize({width,height});
 for(const [id,label] of [['dict_25c911117321203d0b6d','Nebensatz · глагол в конце'],['conjunction-denn-reason','Hauptsatz · обычный порядок слов'],['a1-320-1','Wo? · Dativ'],['a1-320-2','Wohin? · Akkusativ'],['a1-320-3','Время · Dativ'],['a1-647-1','Dativ'],['dict_2483930c6658347aa523','zu + Infinitiv']]){
  await p.evaluate(id=>openWord(id),id);
  await p.locator('.grammar-chip').getByText(label,{exact:true}).waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),name+' '+width+' '+id+' overflow');
  assert.ok(await p.locator('.grammar-support').isVisible());
 }
}
const grammarId='dict_25c911117321203d0b6d';
const verbFinalRule='В придаточной части предложения ставим спрягаемый глагол в конец.';
for(const id of [grammarId,'dict_506798d74aff752349b1','a2-wenn-temporal-reviewed','dict_1db2bd023e7a29397bb7']){
  await p.evaluate(id=>openWord(id),id);
  await p.locator('.grammar-rule').getByText(verbFinalRule,{exact:true}).waitFor();
  assert.ok(await p.evaluate(()=>{
    const rule=document.querySelector('.grammar-rule');
    const example=[...document.querySelectorAll('#view b')].find(label=>label.textContent==='Пример:');
    return Boolean(rule.compareDocumentPosition(example)&Node.DOCUMENT_POSITION_FOLLOWING);
  }));
}
for(const id of ['dict_a96cf27c24d2ba08b1a6','dict_0c34654f5e5f13725e57']){
  await p.evaluate(id=>openWord(id),id);
  await p.locator('.grammar-support').waitFor();
  assert.equal(await p.locator('.grammar-rule').count(),0);
}
for(const mode of ['cards','recall','typing','choice']){
 await p.evaluate(({id,mode})=>startSession([id],mode),{id:grammarId,mode});
 assert.equal(await p.locator('.grammar-support').count(),0);
 if(mode==='cards'||mode==='recall')await p.getByRole('button',{name:'Показать ответ',exact:true}).click();
 else if(mode==='typing'){await p.locator('#typed').fill('weil');await p.getByRole('button',{name:'Проверить',exact:true}).click();}
 else {await p.evaluate(id=>pick(id),grammarId);await p.getByRole('button',{name:'Проверить',exact:true}).click();}
 await p.locator('.grammar-support').getByText('Nebensatz · глагол в конце',{exact:true}).waitFor();
 await p.locator('.grammar-rule').getByText(verbFinalRule,{exact:true}).waitFor();
}
await p.evaluate(()=>{session=null;go('library');});
await p.locator('#search').fill('');await p.locator('#filterPart').selectOption('all');await p.locator('#filterLevel').selectOption('all');
console.log(name+': A2 search, sense-aware grammar chips at three screen sizes, and four learning modes passed');

/* Learning engine v2: test all modes with real DOM and isolated emulator, never production. */
await p.waitForFunction(()=>typeof contextTrainingRows!=='undefined'&&contextTrainingRows.length>0,{},{timeout:60000});
const newModes=await p.evaluate(()=>{
 const pool=allWords().filter(reviewedLexeme);
 return Object.values(exerciseRegistry).filter(x=>x.enabled).map(x=>({mode:x.id,id:(x.id==='choice'?pool.find(w=>pedagogicalSenseCue(w,pool,'ru')!==null&&qualityDistractors(w,pool,'ru',()=>0.3).length===3):isLexicalMode(x.id)?pool.find(w=>lexicalQuestion(x.id,w,pool,'ru',()=>0.3)):pool.find(w=>w.de==='die Wohnung'))?.id}));
});
assert.equal(newModes.length,21);
const exerciseEvents=[];
const canSpeak=await p.evaluate(()=>wordAudioAvailable());
for(const {mode,id} of newModes){
 assert.ok(id,name+' missing eligible word '+mode);
 if(['listening','dictation'].includes(mode)&&!canSpeak){console.log(name+': '+mode+' skipped: browser has no speech API');continue;}
 await p.evaluate(({mode,id})=>startSession([id],mode),{mode,id});
 await p.locator('#view .card').first().waitFor();
 const state=await p.evaluate(()=>({q:session.queue[session.index].question,w:word(session.queue[session.index].id),before:data.history.length,learningId:session.learningId}));
 const audioMode=['listening','dictation'].includes(mode);
 assert.equal(await p.locator('#view button.speak').count(),audioMode?1:0,name+' audio button count '+mode);
 assert.equal(await p.locator('#view button[onclick="playExerciseAudio()"]').count(),audioMode?1:0,name+' dedicated audio '+mode);
 for(const [width,height] of [[390,844],[768,1024],[1440,900]]){
  await p.setViewportSize({width,height});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),name+' overflow '+mode+' at '+width);
 }
 if(mode==='cards'||mode==='recall'){
  await p.getByRole('button',{name:'Показать ответ',exact:true}).click();
  assert.equal(await p.locator('#view button.speak').count(),0,name+' no audio after reveal '+mode);
  await p.getByRole('button',{name:'Вспомнил',exact:true}).click();
 }else{
  if(['dictation','listening'].includes(mode))assert.ok(!(await p.locator('#view .card').first().innerText()).includes(state.w.de),name+' audio answer visible');
  if(mode==='context_write')await p.locator('#typed').fill(state.q.correct);
  else if(mode==='typing'||mode==='dictation')await p.locator('#typed').fill(state.w.de);
  else if(mode==='matching'){
   for(let i=0;i<state.q.pairs.length;i++)await p.locator('#view .card select').nth(i).selectOption(String(state.q.options.indexOf(state.q.pairs[i].translation)));
  }else if(mode==='choice')await p.evaluate(id=>pick(id),id);
  else await p.locator('#view button.choice').nth(state.q.options.indexOf(state.q.correct)).click();
  await p.getByRole('button',{name:'Проверить',exact:true}).click();
  assert.equal(await p.locator('#view button.speak').count(),audioMode?1:0,name+' audio after feedback '+mode);
  if(await p.locator('#view button.choice').count()){
   assert.equal(await p.locator('#view button.choice.right').count(),1,name+' one green correct choice '+mode);
   assert.equal(await p.locator('#view button.choice.right').evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(220, 235, 217)',name+' correct color '+mode);
   assert.equal(await p.locator('#view button.choice.incorrect').first().evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(242, 239, 233)',name+' neutral distractor '+mode);
  }
  await p.getByRole('button',{name:'Далее',exact:true}).click();
 }
 const result=await p.evaluate(({before,mode})=>({done:session.index===session.queue.length,events:data.history.slice(before).filter(h=>h.mode===mode)}),{before:state.before,mode});
 assert.ok(result.done&&result.events.length&&result.events.every(h=>h.ok),name+' grading '+mode);
 exerciseEvents.push(...result.events.map(h=>h.eventId));
}
// Exercise the intentional fallback using the actual DOM, without pretending it is choice.
await p.evaluate(()=>{const pool=allWords().filter(reviewedLexeme);const w=pool.find(w=>pedagogicalSenseCue(w,pool,'ru')===null||qualityDistractors(w,pool,'ru',()=>0.3).length!==3);if(!w)throw Error('Missing fallback fixture');startSession([w.id],'choice');});
assert.equal(await p.evaluate(()=>exerciseMode(session.queue[session.index])),'recall',name+' unsafe choice fallback');
await p.getByRole('button',{name:'Показать ответ',exact:true}).click();
await p.getByRole('button',{name:'Вспомнил',exact:true}).click();
assert.ok(await p.evaluate(()=>session.index===session.queue.length&&data.history.at(-1).ok&&data.history.at(-1).mode==='recall'),name+' fallback grading');
// Exercise wrong-answer feedback without changing the completed-mode assertions.
const wrongFixture=newModes.find(x=>x.mode==='article');
await p.evaluate(id=>startSession([id],'article'),wrongFixture.id);
const wrongIndex=await p.evaluate(()=>session.queue[session.index].question.options.findIndex(x=>x!==session.queue[session.index].question.correct));
await p.locator('#view button.choice').nth(wrongIndex).click();
assert.equal(await p.locator('#view button.choice.picked').count(),1,name+' selection before grading');
await p.getByRole('button',{name:'Проверить',exact:true}).click();
assert.equal(await p.locator('#view button.choice.wrong').count(),1,name+' selected wrong answer');
assert.equal(await p.locator('#view button.choice.wrong').evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(246, 217, 213)',name+' wrong answer color');
assert.equal(await p.locator('#view button.choice.right').evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(220, 235, 217)',name+' correct answer color');
assert.equal(await p.locator('#view button.speak').count(),0,name+' no audio after wrong answer');
await q.waitForFunction(ids=>ids.every(id=>data.history.some(h=>h.eventId===id)),exerciseEvents,{timeout:60000});
await p.evaluate(()=>{endSession();go('library');});
console.log(name+': exercise DOM, responsive layout and emulator answer sync passed for supported modes; actual speech playback requires device verification');


await p.locator('#filterLevel').selectOption('unknown');assert.ok(await p.evaluate(()=>dictionaryResults().length>0&&dictionaryResults().every(w=>!w.level_verified)));
await p.locator('#filterLevel').selectOption('A1');assert.ok(await p.evaluate(()=>dictionaryResults().length>0&&dictionaryResults().every(w=>w.level_verified&&w.level==='A1')));
await p.locator('#filterPart').selectOption('noun');assert.ok(await p.evaluate(()=>dictionaryResults().length>0&&dictionaryResults().every(w=>w.part==='noun')));
const sample=await p.evaluate(()=>dictionaryResults().find(w=>w.ru&&w.de));
await p.locator('#search').fill(sample.de);assert.ok(await p.evaluate(id=>dictionaryResults().some(w=>w.id===id),sample.id));
await p.locator('#search').fill(sample.ru.split(';')[0].trim());assert.ok(await p.evaluate(id=>dictionaryResults().some(w=>w.id===id),sample.id));
await p.locator('#search').fill('');await p.locator('#filterPart').selectOption('all');await p.locator('#filterLevel').selectOption('all');
assert.equal(await p.locator('#results .item').count(),80);await p.getByRole('button',{name:'Вперёд →',exact:true}).click();await p.getByText(/Страница 2 из/).waitFor();
await p.locator('#results').getByRole('button',{name:'Открыть',exact:true}).first().click();
assert.ok(await p.evaluate(()=>page==='word'&&!!word(selectedWord)));
console.log(name+': real dictionary loading, search, filters, pagination and word opening passed '+JSON.stringify(counts));
await p.evaluate(()=>go('library'));
const parts=await p.locator('#filterPart option').evaluateAll(xs=>xs.map(x=>x.value).filter(x=>x!=='all'));
for(const part of parts){await p.locator('#filterPart').selectOption(part);assert.ok(await p.evaluate(v=>dictionaryResults().every(w=>w.part===v),part));}
await p.locator('#filterPart').selectOption('all');
const topic=await p.evaluate(()=>dictionaryCards().find(w=>w.a1Reviewed&&w.topic).topic);
await p.locator('#filterTopic').selectOption(topic);assert.ok(await p.evaluate(t=>dictionaryResults().length>0&&dictionaryResults().every(w=>w.topic===t||w.topics?.includes(t)),topic));
await p.locator('#filterTopic').selectOption('all');
const uk=await p.evaluate(()=>dictionaryCards().find(w=>w.a1Reviewed&&w.uk));
await p.locator('#search').fill(uk.uk);assert.ok(await p.evaluate(id=>dictionaryResults().some(w=>w.id===id),uk.id));
await p.evaluate(()=>openWord('c0'));
await p.getByText('die Wohnungen',{exact:false}).first().waitFor();
await p.getByText('Räume, in denen jemand lebt.',{exact:false}).waitFor();
await p.evaluate(()=>{window.testSpeech=[];Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{cancel(){},getVoices(){return [{lang:'de-DE'}]},speak(u){window.testSpeech.push({text:u.text,lang:u.lang,rate:u.rate})}}});window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};});
await p.getByRole('button',{name:'Произнести слово',exact:true}).click();await p.getByRole('button',{name:/Произнести пример/}).click();
assert.deepEqual(await p.evaluate(()=>window.testSpeech),[{text:'die Wohnung',lang:'de-DE',rate:0.85},{text:'Ich wohne in einer kleinen Wohnung.',lang:'de-DE',rate:0.85}]);
console.log(name+': part and topic filters, Ukrainian search, forms, definition and speech dispatch passed');
await p.evaluate(()=>go('library'));
const categories=await p.locator('#filterPart option').evaluateAll(xs=>xs.map(x=>x.value).filter(x=>x!=='all'));
for(const part of categories){await p.locator('#filterPart').selectOption(part);await p.locator('#partHint').waitFor({state:'visible'});assert.equal(await p.locator('#partHint p').textContent(),await p.evaluate(v=>partHints[v],part));}
await p.locator('#filterPart').selectOption('all');assert.equal(await p.locator('#partHint').count(),0);
await p.locator('#filterPart').selectOption('intj');await p.locator('#filterLevel').selectOption('unknown');await p.locator('#filterTopic').selectOption(topic);await p.locator('#search').fill('ach');
await p.evaluate(()=>{filter.ch=true;refreshResults();});
await p.reload();await p.locator('#filterPart').waitFor();assert.equal(await p.locator('#filterPart').inputValue(),'intj');assert.equal(await p.locator('#filterLevel').inputValue(),'unknown');assert.equal(await p.locator('#search').inputValue(),'ach');await p.waitForFunction(()=>window.integraticumFullCatalog==='ready',{},{timeout:60000});assert.equal(await p.locator('#filterTopic').inputValue(),topic);assert.equal(await p.evaluate(()=>filter.ch),true);await p.locator('#partHint').waitFor({state:'visible'});
for(const section of ['account','progress','sets','courses','calendar','settings','plan']){await p.evaluate(v=>go(v),section);await p.reload();await p.waitForFunction(v=>page===v,section);}
await p.waitForFunction(()=>window.integraticumAuthReady&&window.integraticumUser&&word('c0'));
const reloadCheckpoint=await p.evaluate(()=>{startSession(['c0','cloud-test','cloud-test-2'],'recall');finishRecall(true);finishRecall(true);return {id:session.learningId,index:session.index};});
await p.reload();await p.waitForFunction(()=>page==='home'&&window.integraticumAuthReady&&window.integraticumUser);
await p.evaluate(()=>go('plan'));
await p.waitForFunction(id=>data.learningSessions.some(x=>x.learningId===id),reloadCheckpoint.id);
await p.evaluate(id=>resumeLearning(data.learningSessions.findIndex(x=>x.learningId===id)),reloadCheckpoint.id);
assert.deepEqual(await p.evaluate(()=>({id:session.learningId,index:session.index})),reloadCheckpoint);
console.log(name+': interrupted training returns home and resumes saved reloadCheckpoint');
console.log(name+': all grammar panels and navigation/filter restoration passed');
assert.equal(reloadCheckpoint.index,2);
const adminRole=await fetch(roleUrl,{method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields:{role:{stringValue:'super_admin'}}})});assert.ok(adminRole.ok);
await p.reload();await p.waitForFunction(()=>window.integraticumCourse?.accountProfile()?.role==='super_admin',{},{timeout:60000});
await p.evaluate(()=>go('calendar'));
const month=await p.locator('#view h2').first().textContent();
await p.getByRole('button',{name:'›',exact:true}).click();
await p.waitForFunction(previous=>document.querySelector('#view h2')?.textContent!==previous,month,{timeout:10000});
assert.notEqual(await p.locator('#view h2').first().textContent(),month);
await p.getByRole('button',{name:'‹',exact:true}).click();
await p.waitForFunction(previous=>document.querySelector('#view h2')?.textContent===previous,month,{timeout:10000});
assert.equal(await p.locator('#view h2').first().textContent(),month);
const observers=[];
try{
for(const role of ['student','teacher']){
 const ctx=await engine.launch();const v=await ctx.newPage();observers.push({ctx,v,role});
 await v.goto('http://127.0.0.1:8765/');await v.waitForFunction(()=>window.integraticumAuthReady===true);await v.evaluate(()=>go('account'));
 await v.locator('#authName').fill('Test '+role+' '+name);
 await v.locator('#authEmail').fill(name+'-'+role+'@example.test');await v.locator('#authPassword').fill('Test-only-123');await v.getByRole('button',{name:'Зарегистрироваться',exact:true}).click();
 await v.waitForFunction(()=>!!window.integraticumUser);const observerUid=await v.evaluate(()=>window.integraticumUser.uid);assert.notEqual(observerUid,uid);
 const base='http://127.0.0.1:8080/v1/projects/demo-integraticum/databases/(default)/documents/';
 const seed=async(path,fields)=>{const res=await fetch(base+path,{method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields:Object.fromEntries(Object.entries(fields).map(([k,value])=>[k,{stringValue:value}]))})});assert.ok(res.ok);};
 const gid='calendar-'+name+'-'+role;
 await v.waitForFunction(expected=>window.integraticumUser.displayName===expected,'Test '+role+' '+name);
 await seed('users/'+observerUid,{role,name:'Test '+role+' '+name,email:name+'-'+role+'@example.test'});await seed('groups/'+gid,{ownerUid:role==='teacher'?observerUid:uid,name:'Calendar test',level:'A1',code:gid});
 if(role==='student')await seed('memberships/'+gid+'_'+observerUid,{groupId:gid,uid:observerUid});
 await v.reload();await v.waitForFunction(r=>window.integraticumCourse?.accountProfile()?.role===r&&window.integraticumCourse.hasMembership(),role,{timeout:60000});await v.evaluate(()=>go('notifications'));
}
await p.locator('#calType').selectOption('holiday');await p.locator('#calNote').fill('Browser holiday '+name);
const calendarDialogs=[];p.on('dialog',d=>{calendarDialogs.push(d.message());console.log(name+': calendar dialog '+d.type()+' '+d.message());void d.accept().catch(error=>{console.log(name+': dialog acknowledgement failed: '+error.message);});});
const calendarBefore=await p.evaluate(()=>Object.fromEntries(['calType','calStart','calEnd','calGroup','calNote'].map(id=>[id,document.getElementById(id).value])));
console.log(name+': calendar form before save '+JSON.stringify(calendarBefore));
await p.getByRole('button',{name:'Сохранить',exact:true}).click();
try{await p.getByText('Browser holiday '+name,{exact:false}).first().waitFor({timeout:15000});}catch(e){const remote=await fetch('http://127.0.0.1:8080/v1/projects/demo-integraticum/databases/(default)/documents/calendarEvents',{headers:{Authorization:'Bearer owner'}});console.log(name+': calendar diagnostic '+JSON.stringify({dialogs:calendarDialogs,remote:await remote.json(),client:await p.evaluate(()=>window.integraticumCourse.calendarEvents())}));throw e;}
await q.waitForFunction(note=>window.integraticumCourse.calendarEvents().some(e=>e.note===note),'Browser holiday '+name,{timeout:60000});
for(const {v} of observers){await v.getByText('Browser holiday '+name,{exact:false}).first().waitFor({timeout:60000});assert.ok(await v.evaluate(()=>unreadCalendar()>0));}
await observers[0].v.getByRole('button',{name:'Отметить прочитанными',exact:true}).click();assert.equal(await observers[0].v.evaluate(()=>unreadCalendar()),0);assert.ok(await observers[1].v.evaluate(()=>unreadCalendar()>0));
await p.evaluate(()=>go('notifications'));
await p.getByText('Browser holiday '+name,{exact:false}).first().waitFor();
assert.ok(await p.evaluate(()=>unreadCalendar()>0&&!document.getElementById('notificationDot').hidden));
await p.getByRole('button',{name:'Отметить прочитанными',exact:true}).click();
assert.equal(await p.evaluate(()=>unreadCalendar()),0);
await p.reload();await p.waitForFunction(expected=>window.integraticumUser&&window.integraticumCourse?.accountProfile()?.role==='super_admin'&&calendarNotices().some(e=>e.note===expected),'Browser holiday '+name,{timeout:60000});
assert.equal(await p.evaluate(()=>unreadCalendar()),0);
const openCalendar=p.getByRole('button',{name:'Открыть календарь',exact:true});
await openCalendar.waitFor({state:'visible'});
assert.equal(await p.evaluate(()=>{
 const button=document.getElementById('notificationCalendarLink');
 backgroundRender();backgroundRender();
 return button?.isConnected&&button===document.getElementById('notificationCalendarLink');
}),true,'Calendar navigation control remains mounted during refresh');
await p.evaluate(()=>{
 window.calendarPointerRefreshTest=false;
 document.addEventListener('pointerdown',event=>{
  if(!event.target.closest('#notificationCalendarLink'))return;
  window.calendarPointerRefreshTest=true;
  backgroundRender();
 },{once:true,capture:true});
});
await openCalendar.click();
assert.equal(await p.evaluate(()=>window.calendarPointerRefreshTest),true,'Refresh was injected during the actual pointer action');
try{
 await p.getByRole('heading',{name:'Добавить событие',exact:true}).waitFor({timeout:15000});
}catch(error){
 console.log(name+': calendar navigation diagnostic '+JSON.stringify(await p.evaluate(()=>({page,view:document.getElementById('view')?.dataset.view,headings:[...document.querySelectorAll('#view h1,#view h2')].map(node=>node.textContent),role:window.integraticumCourse?.accountProfile(),calendarEdit,language:uiLanguage,authReady:window.integraticumAuthReady}))));
 throw error;
}
console.log(name+': calendar navigation survived a background refresh during pointer interaction');
const currentHoliday=p.locator('#view .calendar-event').filter({hasText:'Browser holiday '+name});
await currentHoliday.getByRole('button',{name:'Изменить',exact:true}).click();
await p.getByRole('heading',{name:'Редактировать событие'}).waitFor();
assert.equal(await p.locator('#calNote').inputValue(),'Browser holiday '+name);
await p.locator('#calNote').fill('Updated holiday '+name);
await p.getByRole('button',{name:'Сохранить',exact:true}).click();
await p.getByText('Updated holiday '+name,{exact:false}).first().waitFor();
await q.waitForFunction(note=>window.integraticumCourse.calendarEvents().some(e=>e.note===note),'Updated holiday '+name,{timeout:60000});
for(const {v} of observers){await v.getByText('Updated holiday '+name,{exact:false}).first().waitFor({timeout:60000});assert.ok(await v.evaluate(()=>unreadCalendar()>0));}
await p.waitForFunction(()=>unreadCalendar()>0);
await p.evaluate(()=>go('notifications'));
await p.getByText('Updated holiday '+name,{exact:false}).first().waitFor();
await p.getByRole('button',{name:'Открыть календарь',exact:true}).click();
const calendarDeleteEvent=p.locator('#view .calendar-event').filter({hasText:'Updated holiday '+name});
await calendarDeleteEvent.getByRole('button',{name:'Удалить',exact:true}).click();
await p.evaluate(()=>backgroundRender());
await calendarDeleteEvent.getByRole('button',{name:'Отмена удаления',exact:true}).click();
assert.equal(await p.evaluate(note=>window.integraticumCourse.calendarEvents().some(e=>e.note===note),'Updated holiday '+name),true);
await calendarDeleteEvent.getByRole('button',{name:'Удалить',exact:true}).click();
await calendarDeleteEvent.getByRole('button',{name:'Подтвердить удаление',exact:true}).click();
await Promise.all([p,q].map(browserPage=>browserPage.waitForFunction(note=>!window.integraticumCourse.calendarEvents().some(e=>e.note===note),'Updated holiday '+name,{timeout:60000})));
await calendarDeleteEvent.waitFor({state:'detached',timeout:60000});
console.log(name+': calendar month navigation, UI create edit delete and second profile synchronization passed');
assert.equal(await p.evaluate(()=>unreadCalendar()),0);
console.log(name+': calendar notifications, read persistence, edited event unread and deletion passed');
for(const {v} of observers)await v.waitForFunction(note=>!calendarNotices().some(e=>e.note===note),'Updated holiday '+name,{timeout:60000});
console.log(name+': distinct student and teacher accounts received calendar notices and independent read status');
const studentPage=observers.find(x=>x.role==='student').v;
const teacherPage=observers.find(x=>x.role==='teacher').v;
const studentUid=await studentPage.evaluate(()=>window.integraticumUser.uid);
const teacherUid=await teacherPage.evaluate(()=>window.integraticumUser.uid);
for(const learner of [studentPage,teacherPage]){
 await learner.evaluate(()=>go('account'));
 assert.equal(await learner.getByRole('button',{name:'Управление',exact:true}).count(),0);
 for(const route of ['admin','adminUsers','adminGroups','adminSets','adminActivity']){
  await learner.evaluate(route=>go(route),route);
  await learner.getByText('Раздел доступен сотрудникам с соответствующими правами.').waitFor();
 }
}
await p.evaluate(()=>go('account'));
await p.getByRole('button',{name:'Управление',exact:true}).click();
await p.getByRole('heading',{name:'Управление',exact:true}).waitFor();
for(const [width,height] of [[390,844],[768,1024],[1440,900]]){
 await p.setViewportSize({width,height});
 for(const section of ['Пользователи','Группы','Наборы','Активность','Календарь']){
  await p.locator('#view').getByRole('button',{name:section,exact:true}).click();
  await p.locator('#view h1').waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),
   name+' '+width+'px: overflow in '+section);
  await p.evaluate(()=>go('admin'));
 }
}
await p.getByRole('button',{name:'Пользователи',exact:true}).click();
await p.getByRole('heading',{name:`Test student ${name}`,exact:true}).waitFor();
assert.equal(await p.getByRole('button',{name:'Добавить пользователя',exact:true}).count(),0);
const searchInput=p.locator('#adminUserSearch');
await searchInput.fill(`Test student ${name}`);
assert.equal(await p.locator('.admin-user').count(),1);
await searchInput.fill(`${name}-student@example.test`);
assert.equal(await p.locator('.admin-user').count(),1);
await p.locator('#adminUserRole').selectOption('teacher');
assert.equal(await p.locator('.admin-user').count(),0);
await p.locator('#adminUserRole').selectOption('student');
const studentCard=p.locator('.admin-user');
const courseConfirmation=p.locator('#courseConfirmDialog');
const acceptCourseConfirmation=async()=>{await courseConfirmation.waitFor({state:'visible'});await courseConfirmation.getByRole('button',{name:'Подтвердить',exact:true}).click();await courseConfirmation.waitFor({state:'detached'});};

await studentCard.locator('select').selectOption('teacher');
await studentCard.getByRole('button',{name:'Изменить роль',exact:true}).click();
await courseConfirmation.waitFor({state:'visible'});
await courseConfirmation.getByRole('button',{name:'Отмена',exact:true}).click();
await courseConfirmation.waitFor({state:'detached'});
assert.equal(await studentPage.evaluate(()=>window.integraticumCourse.accountProfile().role),'student');
await studentCard.getByRole('button',{name:'Изменить роль',exact:true}).click();
await acceptCourseConfirmation();
await studentPage.waitForFunction(()=>window.integraticumCourse.accountProfile().role==='teacher');
await p.getByText('Роль изменена.',{exact:true}).waitFor();
await p.locator('#adminUserRole').selectOption('teacher');
await studentCard.locator('select').selectOption('student');
await studentCard.getByRole('button',{name:'Изменить роль',exact:true}).click();
await acceptCourseConfirmation();
await studentPage.waitForFunction(()=>window.integraticumCourse.accountProfile().role==='student');
const teacherEmail=`${name}-teacher@example.test`;
await p.getByRole('button',{name:'Управление',exact:true}).click();
await p.getByRole('button',{name:'Группы',exact:true}).click();
const groupName=`Группа администратора ${name}`;
await p.locator('#groupName').fill(groupName);
await p.getByRole('button',{name:'Создать группу',exact:true}).click();
await p.getByRole('button',{name:groupName,exact:true}).click();
const code=await p.getByText('Код группы',{exact:false}).locator('strong').textContent();
await p.locator('#adminTeacher').selectOption(teacherUid);
await p.getByRole('button',{name:'Назначить',exact:true}).click();
await acceptCourseConfirmation();
await p.getByText(teacherEmail,{exact:true}).waitFor();
await teacherPage.evaluate(()=>window.integraticumCourse.reload());
await teacherPage.evaluate(()=>go('courses'));
await teacherPage.getByRole('button',{name:groupName,exact:true}).waitFor();
await studentPage.evaluate(()=>openCourseSection('courseJoin'));
await studentPage.evaluate(()=>window.integraticumCourse.reload());
await studentPage.locator('#joinCode').fill(code);
await studentPage.getByRole('button',{name:'Отправить заявку',exact:true}).click();
await studentPage.getByText('Заявка отправлена. Преподаватель должен её подтвердить.',{exact:true}).waitFor();
await p.locator('#courseRequests').getByRole('button',{name:'Принять',exact:true}).click();
await p.locator('#selectedCourseDetails').getByText(`Test student ${name}`,{exact:true}).waitFor();
await studentPage.evaluate(()=>openCourseSection('courseOwnRequests'));
await studentPage.getByText(groupName+': Принята',{exact:true}).waitFor();
await studentPage.evaluate(()=>{
 startSession(['c0'],'recall');
 finishRecall(true);
});
const groupId=await teacherPage.getByRole('button',{name:groupName,exact:true}).getAttribute('data-id');
await p.getByRole('button',{name:'Управление',exact:true}).click();
await p.getByRole('button',{name:'Активность',exact:true}).click();
await p.locator('#adminActivityGroup').selectOption(groupId);
const waitForActivity=async view=>{
 for(let i=0;i<15;i++){
  await view.locator('#activityExercises').waitFor();
  if(await view.locator('#activityExercises').textContent()==='1')return;
  await new Promise(resolve=>setTimeout(resolve,600));
  await view.evaluate(()=>window.integraticumCourse.reloadManagement());
 }
 throw Error('Expected one cloud-saved exercise in group');
};
await waitForActivity(p);
assert.equal(await p.locator('#activityActive').textContent(),'1');
assert.equal(await p.locator('#activityWords').textContent(),'1');
await teacherPage.getByRole('button',{name:groupName,exact:true}).click();
await teacherPage.getByRole('button',{name:'Активность группы',exact:true}).click();
await waitForActivity(teacherPage);
assert.equal(await teacherPage.locator('#adminActivityGroup').count(),0);
await teacherPage.getByText('Упражнений 1 · Изучаемых слов 1',{exact:true}).waitFor();
for(let attempt=0;attempt<20;attempt++){
 if(await teacherPage.locator('.review-teacher-diagnostic').count())break;
 await new Promise(resolve=>setTimeout(resolve,500));
 await teacherPage.evaluate(()=>window.integraticumCourse.reloadManagement());
 await teacherPage.locator('#activityExercises').waitFor();
}
await teacherPage.locator('.review-teacher-diagnostic summary').click();
assert.ok((await teacherPage.locator('.review-teacher-diagnostic').innerText()).includes('Карточек в облачной истории'));
assert.equal(await teacherPage.locator('.review-teacher-diagnostic dd').nth(0).textContent(),'1');
assert.equal(await teacherPage.locator('.review-teacher-diagnostic dd').nth(1).textContent(),'0');
const diagnosticLayout=await teacherPage.locator('.review-diagnostic-grid').evaluate(el=>({columns:getComputedStyle(el).gridTemplateColumns.split(' ').map(parseFloat),overflow:el.scrollWidth>el.clientWidth}));
assert.ok(diagnosticLayout.columns.every(n=>n>=150)&&!diagnosticLayout.overflow,'readable diagnostic cards');
const earlyReview=await studentPage.evaluate(()=>{const at=Date.now(),first=reviewRecord(null,{ok:true,at,mode:'typing'});let next=first;for(let i=1;i<=6;i++)next=reviewRecord(next,{ok:true,at:at+i*60000,mode:'choice'});return {firstDue:first.due,finalDue:next.due,stage:next.reviewStage,seen:next.seen};});
assert.equal(earlyReview.firstDue,earlyReview.finalDue);assert.equal(earlyReview.stage,1);assert.equal(earlyReview.seen,7);
console.log(name+': due-date scheduler and readable teacher diagnostics passed');
console.log(name+': teacher read-only aggregate review diagnosis passed');
await teacherPage.evaluate(()=>{
 data.sets.push({id:'test-publication',name:'Материал для модерации',level:'A1',wordIds:['c0']});
 save();
 openCourseSection('coursePublish');
});
await teacherPage.locator('#publishSet').selectOption('test-publication');
await teacherPage.getByRole('button',{name:'Опубликовать копию',exact:true}).click();
await teacherPage.getByText('Копия набора опубликована.',{exact:true}).waitFor();
await p.getByRole('button',{name:'Управление',exact:true}).click();
await p.getByRole('button',{name:'Наборы',exact:true}).click();
const publication=p.getByRole('article').filter({has:p.getByRole('heading',{name:'Материал для модерации',exact:true})});
await publication.getByText('Общий доступ',{exact:true}).waitFor();
await publication.getByRole('button',{name:'Снять с публикации',exact:true}).click();
await acceptCourseConfirmation();
await p.getByText('Набор снят с публикации.',{exact:true}).waitFor();
await publication.waitFor({state:'detached'});
assert.ok(await teacherPage.evaluate(()=>data.sets.some(set=>set.id==='test-publication')));
await p.getByRole('button',{name:'Управление',exact:true}).click();
await p.getByRole('button',{name:'Группы',exact:true}).click();
await p.getByRole('button',{name:groupName,exact:true}).click();
await p.getByRole('button',{name:'Отозвать доступ',exact:true}).click();
await acceptCourseConfirmation();
await p.getByText('Доступ преподавателя отозван.',{exact:true}).waitFor();
await teacherPage.evaluate(()=>window.integraticumCourse.reload());
await teacherPage.evaluate(()=>{go('account');go('courses');});
await teacherPage.getByRole('heading',{name:'Учебные группы',exact:true}).waitFor();
assert.equal(await teacherPage.getByRole('button',{name:groupName,exact:true}).count(),0);
await p.locator('#selectedCourseDetails').getByRole('button',{name:'Удалить из группы',exact:true}).click();
await acceptCourseConfirmation();
await p.getByText('Ученик удалён из группы.',{exact:true}).waitFor();
assert.equal(await studentPage.evaluate(()=>window.integraticumUser.uid),studentUid);
console.log(name+': administrator permissions, profiles, role changes, group management, set moderation, activity and responsive layout passed');
}finally{for(const {ctx} of observers)await ctx.close();}





}finally{await second?.close();await rm(secondDir,{recursive:true,force:true});}}finally{await context?.close();await rm(dir,{recursive:true,force:true});}
}}finally{server.close();}
