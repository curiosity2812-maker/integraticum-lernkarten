const assert=require('node:assert/strict');
const {resolve,read,clean}=require('../js/catalog-translations.js');
const cases=[
()=>assert.deepEqual(resolve({id:'a',ru:'дом',uk:'будинок'}),{ru:'дом',uk:'будинок'}),
()=>assert.equal(read({translations_ru:[' дом ','дом','—','жильё']},'ru'),'дом; жильё'),
()=>assert.equal(resolve({id:'a',uk:'новий'},{id:'a',uk:'старий'},{sameSense:true}).uk,'новий'),
()=>assert.equal(resolve({id:'a'},{id:'a',uk:'дім'},{sameSense:true}).uk,'дім'),
()=>assert.equal(resolve({id:'a'},{id:'a',uk:'дім'}).uk,''),
()=>assert.equal(resolve({id:'a'},{id:'b',uk:'дім'},{sameSense:true}).uk,''),
()=>assert.equal(resolve({ru:'дом'}).uk,''),
()=>assert.equal(resolve({uk:'дім'}).ru,''),
()=>assert.equal(read({translation_candidates_ru:['дом']},'ru'),'дом'),
()=>assert.equal(read({translations_uk:['—'],uk:'дім'},'uk'),'дім'),
()=>assert.equal(clean([null,42,' ','-']),''),
()=>assert.equal(read({ru:'дом'},'de'),''),
()=>assert.deepEqual(resolve(null),{ru:'',uk:''})
];
cases.forEach(fn=>fn());
console.log(cases.length+' translation tests passed');
