"""Run from the project root with Python Playwright. No Firebase or student accounts."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

def local_only(route):
    url = route.request.url.split('?')[0]
    if not url.startswith('http://localhost/'):
        return route.abort()
    path = Path(url.removeprefix('http://localhost/') or 'index.html')
    if path.is_absolute() or '..' in path.parts or not path.is_file():
        return route.abort()
    if path.name == 'index.html':
        page = path.read_text().split('<script type="module">')[0]
        return route.fulfill(body=page, content_type='text/html')
    return route.fulfill(path=str(path))

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', local_only)
    page.goto('http://localhost/')
    page.wait_for_function("window.integraticumFullCatalog==='ready'")
    result = page.evaluate("""()=>{
      const cards=allWords(),pool=reviewedLearningPool(),bad=[];
      const check=(ok,msg)=>{if(!ok)bad.push(msg)};
      let variants=0,held=0;
      for(const w of cards){
        if(w.learningBlocked){held++;check(!hasLearningCard(w),w.id);continue}
        if(!hasLearningCard(w))continue;
        for(const lang of ['ru','uk']){
          const gloss=exerciseGloss(w,lang);
          check(gloss.length>0,w.id+' empty '+lang);
          if(['adj','noun','verb'].includes(w.part))check(!gloss.includes('?'),w.id+' question '+gloss);
        }
        if(w.official&&(w.a1Reviewed||w.a2Reviewed||w.b1Reviewed)){
          for(const de of writtenVariants(w.de)){
            variants++;
            check(classifyVocabularyAnswer(de,w,pool,'ru').ok,w.id+' '+de);
          }
        }
      }
      for(const [id,de,no] of [
        ['a1-210-2','Was fehlt Ihnen?','fehlen'],
        ['a1-517-3','Mir ist kalt.','sein'],
        ['a1-251-4','Geht das?','gehen'],
        ['b1-haben-request','Kann ich bitte ein Glas Wasser haben?','haben'],
        ['b1-duerfen-polite-offer','Darf ich Ihnen einen Kaffee bringen?','dürfen']
      ]){
        const w=word(id);
        check(w.de===de&&w.part==='phrase',id+' target');
        check(classifyVocabularyAnswer(de,w,pool,'ru').ok,id+' correct');
        check(!classifyVocabularyAnswer(no,w,pool,'ru').ok,id+' fragment');
      }
      for(const [de,ru] of [['wetten','заключать пари'],['überfragen','ставить в тупик вопросом'],['feilen','обрабатывать напильником'],['geschlossen','закрытый']])
        check(cards.some(w=>w.de===de&&w.official&&!hasLearningCard(w)&&w.ru.includes(ru)),de);
      const q=cards.find(w=>w.de==='nach jemandem / etwas fragen');
      check(!classifyVocabularyAnswer('etwas fragen',q,pool,'ru').ok,'missing nach');
      check(classifyVocabularyAnswer('nach etwas fragen',q,pool,'ru').ok,'shared verb');
      const blocked=cards.find(w=>w.learningBlocked);
      const plan=dailyPlanModel([blocked],[blocked.id],{[blocked.id]:{seen:1,due:1}},[],comfortPrefs());
      check(!plan.dueTotal&&!plan.fresh.length,'blocked daily plan');
      return {total:cards.length,held,variants,bad};
    }""")
    print(result)
    assert not errors, errors
    assert result['total']>30000 and result['variants']>300 and not result['bad']
    browser.close()
