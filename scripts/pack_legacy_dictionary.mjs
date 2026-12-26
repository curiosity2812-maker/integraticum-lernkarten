// Regenerate the compact dictionary from canonical primary object-row shards.
// Update the declared row/review/hold counts deliberately if a reviewed migration changes them.
import {readFileSync,writeFileSync,mkdirSync,readdirSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import review from '../js/catalog-sense-review.js';
const source='data/integraticum_dictionary_cards_unverified.json',base='data/legacy_compact/';
const main=review.primaryManifest(JSON.parse(readFileSync(source,'utf8')));
const raw=main.files.flatMap(file=>JSON.parse(readFileSync('data/'+file,'utf8')));
review.embeddedLegacyReviews(raw,main);
const rows=raw.map(row=>review.decodeLegacyRow(review.encodeLegacyRow(row)));
assert.deepEqual(rows,raw,'Primary dictionary conversion must be lossless');
const original=Buffer.from(JSON.stringify(rows));
const sourceBlob=createHash('sha1').update('blob '+original.length+'\0').update(original).digest('hex');
const chunks=[],files=[];
for(let i=0;i<rows.length;i+=3500){
 const part=rows.slice(i,i+3500).map(review.encodeLegacyRow);
 assert.deepEqual(part.map(review.decodeLegacyRow),rows.slice(i,i+3500),'Compact round trip');
 files.push('cards_'+String(files.length+1).padStart(2,'0')+'.json');
 chunks.push(JSON.stringify(part));
}
const primary={...main,sourceBlob};
const manifest={version:2,rows:primary.rows,reviews:primary.reviews,holds:primary.holds,sourceBlob,format:'compact-array-rows',keys:review.legacyKeys,reviewKey:'legacy_review',files};
review.compactManifest(manifest,primary);
mkdirSync(base,{recursive:true});
for(const f of readdirSync(base))if(/^cards_[0-9]{2}\.json$/.test(f)&&!files.includes(f))unlinkSync(base+f);
files.forEach((f,i)=>writeFileSync(base+f,chunks[i]));
writeFileSync(base+'manifest.json',JSON.stringify(manifest));
writeFileSync(source,JSON.stringify(primary));
console.log(JSON.stringify({rows:rows.length,reviews:primary.reviews,holds:primary.holds,sourceBlob,originalBytes:original.length,compactBytes:Buffer.byteLength(JSON.stringify(manifest))+chunks.reduce((n,s)=>n+Buffer.byteLength(s),0)}));
