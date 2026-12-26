import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync('index.html','utf8');
assert.equal((s.match(/<\/html>/g)||[]).length,1,'single HTML document');
assert.equal((s.match(/id="authEmail"/g)||[]).length,1,'single account form template');
const scripts=[...s.matchAll(/<script\b[^>]*>/g)].map(m=>m[0]);
assert.deepEqual(scripts,[
 '<script src="js/catalog-translations.js">',
 '<script src="js/catalog-sense-review.js">',
 '<script>',
 '<script type="module">'
],'exactly one of each required catalog helper and application script, in order');
assert.equal((s.match(/<\/script>/g)||[]).length,scripts.length,'matching script tags');
const from=s.indexOf('function norm(s)'),to=s.indexOf('function checkTyped()',from);
const exercise=s.slice(s.indexOf('const exerciseRegistry='),s.indexOf('function startSession('));
const helpers=s.slice(s.indexOf('function qualityHasMultipleSenses('),s.indexOf('function choiceSenseCue('));
const prefs=s.slice(s.indexOf('function normalizeComfort('),s.indexOf('function comfortPrefs('));
const api=new Function(exercise+'\n'+helpers+'\n'+s.slice(from,to)+'\n'+prefs+'\n'+
  'let preference="ch"; function uiText(a,b){return a;} function comfortPrefs(){return {orthography:preference};} return {classifyTyped,classifyDictation,orthographyEqual,swissSpelling,displayGerman,normalizeComfort,qualityConflict,qualityHasMultipleSenses,prepareLexicalPool,swissLexicalSame,setPreference:v=>preference=v};')();
const noun=(de,ru='улица',id=de)=>({id,de,ru,part:'noun',official:true,level:'A1',level_verified:true,a1Reviewed:true});
const street=noun('die Straße'),foot=noun('der Fuß'),water=noun('das Wasser');
let checks=0;
for(const [w,good,bad] of [
 [street,['die Straße','die Strasse'],['die Strase','der Strasse','die strasse','Strasse']],
 [foot,['der Fuß','der Fuss'],['der Fus','die Fuss','der fuss']],
 [water,['das Wasser'],['das Waßer','das Waser','das wasser']],
 [{...street,de:'heißen',part:'verb'},['heißen','heissen'],['heisen','Heißen']]
]){
 for(const pref of ['ch','de']){
  api.setPreference(pref);
  for(const input of good){assert.equal(api.classifyTyped(input,w).ok,true,input);assert.equal(api.classifyDictation(input,w).ok,true,input);checks+=2;}
  for(const input of bad){assert.equal(api.classifyTyped(input,w).ok,false,input);assert.equal(api.classifyDictation(input,w).ok,false,input);checks+=2;}
 }
}
assert.equal(api.classifyTyped('der Strasse',street).errorType,'article_wrong');
assert.equal(api.classifyTyped('Strasse',street).errorType,'article_missing');
assert.equal(api.classifyTyped('die strasse',street).errorType,'spelling');
assert.equal(api.orthographyEqual('Er heisst Paul.','Er heißt Paul.'),true);
assert.equal(api.orthographyEqual('Er heist Paul.','Er heißt Paul.'),false);
assert.equal(api.orthographyEqual('Waßer','Wasser'),false);
assert.equal(api.orthographyEqual('das Schloß an der Strasse','das Schloss an der Straße'),false);
assert.equal(api.classifyTyped('das Schloß an der Strasse',noun('das Schloss an der Straße')).ok,false);
assert.equal(api.normalizeComfort(null).orthography,'ch');
assert.equal(api.normalizeComfort({orthography:'de'}).orthography,'de');
assert.equal(api.normalizeComfort({orthography:'invalid'}).orthography,'ch');
api.setPreference('ch');assert.equal(api.displayGerman('die Straße · groß · heißen · der Fuß'),'die Strasse · gross · heissen · der Fuss');
api.setPreference('de');assert.equal(api.displayGerman('die Straße · groß · heißen · der Fuß'),'die Straße · groß · heißen · der Fuß');
const mass=noun('die Masse','масса','mass'),measure=noun('die Maße','размеры','measure');
const pool=api.prepareLexicalPool([mass,measure]);
assert.deepEqual(api.swissLexicalSame(pool,'die Maße').map(w=>w.id),['mass','measure']);
assert.equal(api.qualityConflict(mass,measure,'ru'),true);
assert.equal(api.qualityHasMultipleSenses(measure,pool,'ru'),true);
assert.notEqual(mass.id,measure.id);
assert.equal(measure.de,'die Maße');
console.log('SWISS_ORTHOGRAPHY PASS '+(checks+19)+' checks');