// Regenerate lossless compact legacy dictionary after any change to the original.
import {readFileSync,writeFileSync,mkdirSync,readdirSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const original=readFileSync('data/integraticum_dictionary_cards_unverified.json');
const rows=JSON.parse(original),base='data/legacy_compact/';
const keys=['id','word','part_of_speech','gender','translation_candidates_ru','translation_verified','example_de','example_ru','example_sense_verified','example_source','example_audio','pronunciation','example_count','publication_status','cefr_level','cefr_source'];
const chunks=[],files=[];
for(let i=0;i<rows.length;i+=3500){
 const part=rows.slice(i,i+3500).map(row=>{
  const n=Object.hasOwn(row,'cefr_level')?16:14;
  assert.equal(Object.keys(row).length,n);
  assert.ok(keys.slice(0,n).every(k=>Object.hasOwn(row,k)));
  const encoded=keys.slice(0,n).map(k=>row[k]);
  assert.deepEqual(Object.fromEntries(encoded.map((v,j)=>[keys[j],v])),row);
  return encoded;
 });
 files.push('cards_'+String(files.length+1).padStart(2,'0')+'.json');
 chunks.push(JSON.stringify(part));
}
const manifest=JSON.stringify({version:1,sourceBlob:createHash('sha1').update('blob '+original.length+'\0').update(original).digest('hex'),keys,rows:rows.length,files});
mkdirSync(base,{recursive:true});
for(const f of readdirSync(base))if(/^cards_[0-9]{2}\.json$/.test(f)&&!files.includes(f))unlinkSync(base+f);
files.forEach((f,i)=>writeFileSync(base+f,chunks[i]));
writeFileSync(base+'manifest.json',manifest);
console.log(JSON.stringify({rows:rows.length,originalBytes:original.length,compactBytes:Buffer.byteLength(manifest)+chunks.reduce((n,s)=>n+Buffer.byteLength(s),0)}));
