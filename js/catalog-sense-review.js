/* Data-driven catalog sense review. No per-word rules live in this module. */
(function(root){
  'use strict';
  const parts=new Set(['noun','name','phrase','abbrev','verb','adj','adv','prep','pron','conj','num','intj','particle','article','postp','other']);
  const modes=new Set(['noun','ambiguous_noun','always']);
  const hasText=v=>typeof v==='string'&&v.trim().length>0;
  const grammarKeys=['forms','definition_de','grammar_hint'];
  function sourceGrammar(card){
    return Object.fromEntries(grammarKeys.filter(k=>typeof card?.[k]==='string').map(k=>[k,card[k]]));
  }
  function completeGrammar(grammar){
    return !!grammar&&grammarKeys.every(k=>hasText(grammar[k]))&&Object.keys(grammar).every(k=>grammarKeys.includes(k));
  }
  function reviewedGrammarReady(card){
    const review=card?.sense_review;
    if(!review)return true;
    // Reject a stale structural review at source validation instead of blanking fields at display time.
    if(review.grammar_needs_review===true)return false;
    const previous=review.previous;
    const changed=previous&&(previous.de!==card.de||previous.part!==card.part);
    if(!review.grammar_review)return !changed;
    return ['retained','adapted'].includes(review.grammar_review.status)&&hasText(card.forms)&&hasText(card.definition_de)&&
      (card.grammar_hint===undefined||typeof card.grammar_hint==='string');
  }
  function mergeReviewedSource(previous,reviewed){
    // Same-ID legacy records are not proof of equal meaning: grammar belongs to the reviewed row.
    const {forms,definition_de,grammar_hint,...older}=previous||{};
    return {...older,...reviewed};
  }
  function indexLegacyReviews(document){
    const rows=document?.records;
    if(document?.version!==1||!Array.isArray(rows)||!rows.length||document.rows!==rows.length)throw Error('Missing or incomplete legacy sense review dictionary');
    const result=new Map();
    for(const row of rows){
      if(!row||!hasText(row.id)||!hasText(row.expected_word)||!hasText(row.expected_part)||result.has(row.id)||(!row.sense&&!row.presentation))throw Error('Invalid legacy sense review record');
      const s=row.sense,p=row.presentation;
      if(s&&(!['hold','corrected'].includes(s.status)||(s.status==='corrected'&&(!hasText(s.ru)||!Array.isArray(s.translations_ru)||!s.translations_ru.length||s.translations_ru.some(v=>!hasText(v))||s.translations_ru.join('; ')!==s.ru))||s.grammar_needs_review===true))throw Error('Invalid legacy sense review: '+row.id);
      if(s&&(s.de!==undefined||s.part!==undefined||s.grammar!==undefined)&&
        (s.status!=='corrected'||!hasText(s.de)||!parts.has(s.part)||!completeGrammar(s.grammar)))throw Error('Incomplete structural grammar review: '+row.id);
      if(p&&(!modes.has(p.when)||!p.fields||typeof p.fields.learningBlocked!=='boolean'||!hasText(p.fields.ru)||!hasText(p.fields.languageCorrection)||typeof p.fields.example!=='string'||typeof p.fields.example_ru!=='string'||(p.fields.de!==undefined&&!hasText(p.fields.de))||(p.fields.part!==undefined&&!parts.has(p.fields.part))||Object.keys(p.fields).some(k=>!['de','part','ru','example','example_ru','learningBlocked','languageCorrection','nounSenseKind'].includes(k))))throw Error('Invalid legacy presentation review: '+row.id);
      result.set(row.id,row);
    }
    return result;
  }
  function legacyReviewFor(row,index){
    const review=index.get(row.id);
    if(review&&(String(row.word||'').trim()!==review.expected_word||row.part_of_speech!==review.expected_part))throw Error('Legacy review source mismatch: '+row.id);
    return review;
  }
  function legacyPresentation(base,review,ambiguous){
    const p=review?.presentation;
    if(!p||(p.when==='noun'&&base.part!=='noun')||(p.when==='ambiguous_noun'&&!ambiguous))return base;
    return {...base,...p.fields};
  }
  function finalize(card){
    const {legacySenseReview,...clean}=card;
    const reviewed=card.a1Reviewed||card.a2Reviewed||card.b1Reviewed;
    if(reviewed)return clean;
    if(!legacySenseReview)return clean;
    if(legacySenseReview.status==='hold')return {...clean,learningBlocked:true,ru:'Перевод на проверке',translations_ru:[],example:'',example_ru:''};
    return {...clean,ru:legacySenseReview.ru,translations_ru:legacySenseReview.translations_ru,
      ...(legacySenseReview.de!==undefined?{de:legacySenseReview.de,part:legacySenseReview.part,lemma:legacySenseReview.de,...sourceGrammar(legacySenseReview.grammar)}:{}),
      ...(clean.dictionary_unverified?{example:'',example_ru:''}:{})};
  }
  // Preserve existing duplicate decisions during this migration. The originals are
  // retained in the source audit metadata, never used to display a translation.
  function comparison(card){
    return card.sense_review?.previous?{...card,...card.sense_review.previous}:card;
  }
  const api=Object.freeze({indexLegacyReviews,legacyReviewFor,legacyPresentation,sourceGrammar,reviewedGrammarReady,mergeReviewedSource,finalize,comparison});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.integraticumSenseReview=api;
})(typeof globalThis!=='undefined'?globalThis:this);
