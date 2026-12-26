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
test('reviewed structural card retains source grammar, meaning and old dedup signature',()=>{
  const card={id:'x',b1Reviewed:true,part:'phrase',de:'Mir ist kalt.',ru:'Мне холодно.',forms:'sein: ist · war · ist gewesen',definition_de:'Die sprechende Person empfindet Kälte.',grammar_hint:'Dativ: mir, dir, ihm',sense_review:{grammar_review:{status:'adapted'},previous:{de:'sein',part:'verb',translations_ru:['быть']}}};
  assert.equal(review.reviewedGrammarReady(card),true);
  assert.deepEqual(review.finalize(card),card);
  assert.equal(review.comparison(card).de,'sein');
  assert.equal(review.finalize(card).de,'Mir ist kalt.');
});
test('incomplete or stale structural reviewed data is rejected by source validation',()=>{
  const card={de:'Mir ist kalt.',part:'phrase',forms:'ist · war · ist gewesen',definition_de:'Kälte empfinden',sense_review:{previous:{de:'sein',part:'verb'},grammar_needs_review:true}};
  assert.equal(review.reviewedGrammarReady(card),false);
  assert.equal(review.reviewedGrammarReady({...card,sense_review:{previous:{de:'sein',part:'verb'}}}),false);
  assert.equal(review.reviewedGrammarReady({...card,forms:'',sense_review:{previous:{de:'sein',part:'verb'},grammar_review:{status:'adapted'}}}),false);
  assert.equal(review.reviewedGrammarReady({de:'Haus',part:'noun'}),true);
  assert.equal(review.reviewedGrammarReady({de:'Haus',part:'noun',sense_review:{previous:{de:'Haus',part:'noun'}}}),true);
});
test('legacy structural correction requires a complete explicit grammar record and uses only its own fields',()=>{
  const grammar={forms:'eignet sich · eignete sich · hat sich geeignet',definition_de:'Für einen Zweck passen.',grammar_hint:'für + Akkusativ'};
  const correction={...record,sense:{...sense,de:'sich eignen',part:'verb',grammar}};
  assert.equal(review.indexLegacyReviews(doc([correction])).size,1);
  assert.throws(()=>review.indexLegacyReviews(doc([{...correction,sense:{...correction.sense,grammar:undefined}}])),/Incomplete structural grammar/);
  assert.throws(()=>review.indexLegacyReviews(doc([{...correction,sense:{...correction.sense,grammar_needs_review:true}}])),/Invalid legacy sense review/);
  assert.throws(()=>review.indexLegacyReviews(doc([{...correction,sense:{...correction.sense,grammar:{...grammar,ru:'overwritten'}}}])),/Incomplete structural grammar/);
  const card={id:'dict_sample',de:'eignen',part:'verb',forms:'unrelated',definition_de:'unrelated',grammar_hint:'unrelated',dictionary_unverified:true,legacySenseReview:correction.sense};
  const actual=review.finalize(card);
  assert.equal(actual.de,'sich eignen');
  assert.deepEqual(review.sourceGrammar(actual),grammar);
  assert.equal(actual.dictionary_unverified,true);
});
test('legacy loader reads actual source grammar without creating or replacing missing values',()=>{
  const source={forms:'die Häuser',definition_de:'Ein Gebäude.',grammar_hint:'Plural',ru:'дом'};
  assert.deepEqual(review.sourceGrammar(source),{forms:source.forms,definition_de:source.definition_de,grammar_hint:source.grammar_hint});
  assert.deepEqual(review.sourceGrammar({ru:'дом'}),{});
});
test('same ID older source does not lend grammar to a reviewed A2 sense',()=>{
  const older={id:'same',forms:'unrelated',definition_de:'unrelated',grammar_hint:'unrelated',topic:'A'};
  const reviewed={id:'same',de:'sich merken',definition_de:'Etwas behalten.'};
  assert.deepEqual(review.mergeReviewedSource(older,reviewed),{...reviewed,topic:'A'});
  assert.deepEqual(review.mergeReviewedSource(older,{...reviewed,forms:'merkt sich · merkte sich · hat sich gemerkt'}).forms,'merkt sich · merkte sich · hat sich gemerkt');
});
