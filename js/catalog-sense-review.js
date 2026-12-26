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
  // Version 2: one canonical object-row dictionary and one lossless compact encoding.
  const legacyKeys=Object.freeze(['id','word','part_of_speech','gender','translation_candidates_ru','translation_verified','example_de','example_ru','example_sense_verified','example_source','example_audio','pronunciation','example_count','publication_status','cefr_level','cefr_source']);
  const reviewKey='legacy_review';
  function manifestBase(m,format,pattern){
    if(m?.version!==2||m.format!==format||!Number.isInteger(m.rows)||m.rows<1||
      !Number.isInteger(m.reviews)||m.reviews<1||m.reviews>m.rows||
      !Number.isInteger(m.holds)||m.holds<0||m.holds>m.reviews||
      !/^[0-9a-f]{40}$/.test(m.sourceBlob||'')||
      !Array.isArray(m.files)||!m.files.length||new Set(m.files).size!==m.files.length||m.files.some(f=>typeof f!=='string'||!pattern.test(f)))throw Error('Invalid legacy dictionary manifest');
    return m;
  }
  function primaryManifest(m){
    return manifestBase(m,'sharded-json-objects',/^legacy_main\/cards_[0-9]{2}\.json$/);
  }
  function compactManifest(m,primary){
    manifestBase(m,'compact-array-rows',/^cards_[0-9]{2}\.json$/);
    if(JSON.stringify(m.keys)!==JSON.stringify(legacyKeys)||m.reviewKey!==reviewKey||
       ['version','rows','reviews','holds','sourceBlob'].some(k=>m[k]!==primary[k]))throw Error('Compact dictionary is not synchronized with primary');
    return m;
  }
  function encodeLegacyRow(row){
    if(!row||typeof row!=='object'||Array.isArray(row))throw Error('Invalid primary dictionary row');
    const n=Object.hasOwn(row,'cefr_level')?16:14,reviewed=Object.hasOwn(row,reviewKey);
    if(Object.keys(row).length!==n+Number(reviewed)||!legacyKeys.slice(0,n).every(k=>Object.hasOwn(row,k)))throw Error('Unrecognized primary dictionary fields: '+row.id);
    const a=legacyKeys.slice(0,n).map(k=>row[k]);
    if(reviewed)a.push(row[reviewKey]);
    return a;
  }
  function decodeLegacyRow(row){
    if(!Array.isArray(row)||![14,15,16,17].includes(row.length))throw Error('Invalid compact dictionary row');
    const reviewed=row.length===15||row.length===17,n=row.length-Number(reviewed);
    const out=Object.fromEntries(row.slice(0,n).map((v,k)=>[legacyKeys[k],v]));
    if(reviewed)out[reviewKey]=row[n];
    return out;
  }
  function embeddedLegacyReviews(rows,manifest){
    if(!Array.isArray(rows)||rows.length!==manifest.rows||new Set(rows.map(r=>r?.id)).size!==rows.length||rows.some(r=>!hasText(r?.id)))throw Error('Incomplete legacy dictionary');
    const reviews=[];
    let holds=0;
    for(const row of rows){
      encodeLegacyRow(row); // Reject missing or unknown base fields rather than silently dropping them.
      if(!Object.hasOwn(row,reviewKey))continue;
      const x=row[reviewKey];
      if(!x||x.id!==row.id||x.expected_word!==String(row.word||'').trim()||x.expected_part!==row.part_of_speech)throw Error('Embedded review source mismatch: '+row.id);
      reviews.push(x);
      if(x.sense?.status==='hold'||x.presentation?.fields?.learningBlocked===true)holds++;
    }
    if(reviews.length!==manifest.reviews||holds!==manifest.holds)throw Error('Incomplete embedded review coverage');
    return indexLegacyReviews({version:1,rows:manifest.reviews,records:reviews});
  }
  // Preserve existing duplicate decisions during this migration. The originals are
  // retained in the source audit metadata, never used to display a translation.
  function comparison(card){
    return card.sense_review?.previous?{...card,...card.sense_review.previous}:card;
  }
  const api=Object.freeze({indexLegacyReviews,legacyReviewFor,legacyPresentation,sourceGrammar,reviewedGrammarReady,mergeReviewedSource,finalize,comparison,legacyKeys,primaryManifest,compactManifest,encodeLegacyRow,decodeLegacyRow,embeddedLegacyReviews});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.integraticumSenseReview=api;
})(typeof globalThis!=='undefined'?globalThis:this);
