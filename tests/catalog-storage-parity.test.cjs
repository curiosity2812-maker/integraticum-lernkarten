const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const review=require('../js/catalog-sense-review.js');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const primary=review.primaryManifest(read('data/integraticum_dictionary_cards_unverified.json'));
const compact=review.compactManifest(read('data/legacy_compact/manifest.json'),primary);
const raw=primary.files.flatMap(f=>read('data/'+f));
const packed=compact.files.flatMap(f=>read('data/legacy_compact/'+f).map(review.decodeLegacyRow));
const sha=rows=>{const b=Buffer.from(JSON.stringify(rows.map(row=>review.decodeLegacyRow(review.encodeLegacyRow(row)))));return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
test('every primary dictionary row and field round trips through compact storage',()=>{
 assert.equal(raw.length,primary.rows);
 assert.deepEqual(packed,raw);
 assert.equal(sha(raw),primary.sourceBlob);
 assert.equal(sha(packed),primary.sourceBlob);
});
test('both storage formats embed identical reviewed data and hold states',()=>{
 const a=review.embeddedLegacyReviews(raw,primary),b=review.embeddedLegacyReviews(packed,primary);
 assert.equal(a.size,primary.reviews);
 assert.deepEqual(a,b);
 assert.equal(raw.filter(x=>x.legacy_review?.sense?.status==='hold'||x.legacy_review?.presentation?.fields?.learningBlocked===true).length,primary.holds);
});
test('all four compact row shapes are lossless; unknown or truncated row schemas fail',()=>{
 const shapes=new Set(raw.map(row=>review.encodeLegacyRow(row).length));
 assert.deepEqual([...shapes].sort(),[14,15,16,17]);
 assert.throws(()=>review.decodeLegacyRow([1,2,3]),/Invalid compact/);
 assert.throws(()=>review.encodeLegacyRow({...raw[0],unknown:'drop me'}),/Unrecognized/);
});
test('stale compact manifests and partial or misplaced review records are rejected',()=>{
 assert.throws(()=>review.compactManifest({...compact,sourceBlob:'0'.repeat(40)},primary),/not synchronized/);
 assert.throws(()=>review.embeddedLegacyReviews(raw.slice(1),primary),/Incomplete legacy dictionary/);
 const i=raw.findIndex(row=>row.legacy_review);
 const misplaced=raw.slice();misplaced[i]={...raw[i],legacy_review:{...raw[i].legacy_review,id:'wrong-id'}};
 assert.throws(()=>review.embeddedLegacyReviews(misplaced,primary),/source mismatch/);
 const missing=raw.slice();const {legacy_review,...rest}=raw[i];missing[i]=rest;
 assert.throws(()=>review.embeddedLegacyReviews(missing,primary),/Incomplete embedded review coverage/);
});
