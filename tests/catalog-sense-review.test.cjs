const {test}=require('node:test');
const assert=require('node:assert/strict');
const review=require('../js/catalog-sense-review.js');
const row={id:'sample',word:'fehlen',part_of_speech:'verb'};
const sense={status:'corrected',ru:'не хватать; отсутствовать',translations_ru:['не хватать','отсутствовать']};
const doc=records=>({version:1,rows:records.length,records});
const record={id:'sample',expected_word:'fehlen',expected_part:'verb',sense};
test('dictionary records indexed and checked against original identity',()=>{
  const index=review.indexLegacyReviews(doc([record]));
  assert.equal(review.legacyReviewFor(row,index),record);
  assert.throws(()=>review.legacyReviewFor({...row,word:'fühlen'},index),/source mismatch/);
  assert.throws(()=>review.indexLegacyReviews(doc([record,record])),/Invalid/);
  assert.throws(()=>review.indexLegacyReviews({...doc([record]),rows:2}),/incomplete/);
});
test('validated correction supplies only Russian translation, retains Ukrainian and verified example',()=>{
  const card={id:'dict_sample',de:'fehlen',part:'verb',uk:'бракувати',forms:'fehlt · fehlte · hat gefehlt',example:'Das Geld fehlt.',legacySenseReview:sense};
  const actual=review.finalize(card);
  assert.equal(actual.ru,sense.ru);
  assert.deepEqual(actual.translations_ru,sense.translations_ru);
  assert.equal(actual.uk,card.uk);
  assert.equal(actual.forms,card.forms);
  assert.equal(actual.example,card.example);
  assert.ok(!('legacySenseReview' in actual));
});
test('hold never enters learning and does not become a translation',()=>{
  const actual=review.finalize({id:'dict_sample',ru:'wrong',example:'wrong',example_ru:'wrong',legacySenseReview:{status:'hold'}});
  assert.equal(actual.learningBlocked,true);
  assert.deepEqual(actual.translations_ru,[]);
  assert.equal(actual.example,'');
  assert.equal(actual.example_ru,'');
});
test('noun rules preserve the original ambiguity guard',()=>{
  const base={de:'das Lernen',part:'noun',ru:'учить',learningBlocked:true};
  const patch={presentation:{when:'ambiguous_noun',fields:{ru:'обучение',learningBlocked:false,example:'',example_ru:'',languageCorrection:'legacy_noun_sense'}}};
  assert.equal(review.legacyPresentation(base,patch,false),base);
  assert.equal(review.legacyPresentation(base,patch,true).ru,'обучение');
});
test('reviewed dictionary data wins even when older legacy record shares ID',()=>{
  const card={id:'dict_sample',a2Reviewed:true,de:'fehlen',ru:'не хватать',legacySenseReview:{status:'hold'}};
  assert.equal(review.finalize(card).ru,'не хватать');
  assert.equal(review.finalize(card).learningBlocked,undefined);
});
test('structural review preserves source grammar and old dedup signature without displaying incompatible forms',()=>{
  const card={id:'x',b1Reviewed:true,part:'phrase',de:'Mir ist kalt.',ru:'Мне холодно.',forms:'ist · war · ist gewesen',sense_review:{grammar_needs_review:true,previous:{de:'sein',part:'verb',translations_ru:['быть']}}};
  assert.equal(review.finalize(card).forms,'');
  assert.equal(card.forms,'ist · war · ist gewesen');
  assert.equal(review.comparison(card).de,'sein');
  assert.equal(review.finalize(card).de,'Mir ist kalt.');
});
