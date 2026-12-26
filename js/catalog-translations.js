/* Pure translation normalization. No cross-language fallback or inferred translations. */
(function(root){
  'use strict';
  function clean(value){
    const values=Array.isArray(value)?value:[value];
    return [...new Set(values.filter(v=>typeof v==='string').map(v=>v.trim().normalize('NFC')).filter(v=>v&&v!=='—'&&v!=='-'))].join('; ');
  }
  function read(card,lang){
    if(!card||!['ru','uk'].includes(lang))return '';
    return clean(card['translations_'+lang])||clean(card[lang])||clean(card['translation_candidates_'+lang]);
  }
  function resolve(card,previous,options={}){
    const sameSense=options.sameSense===true&&!!card?.id&&card.id===previous?.id;
    const result={};
    for(const lang of ['ru','uk']){
      result[lang]=read(card,lang)||(sameSense?read(previous,lang):'');
    }
    return result;
  }
  const api=Object.freeze({clean,read,resolve});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.integraticumTranslations=api;
})(typeof globalThis!=='undefined'?globalThis:this);
