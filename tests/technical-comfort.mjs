import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync('index.html','utf8');
const slice=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const code=[
 slice('const exerciseRegistry=','/* Versioned lexical question contract.'),
 slice('function learningModeOptions(','function isSupportedLearningMode('),
 slice('function germanSpeechVoices(','function speechVoiceOptions('),
 slice('function normalizeComfort(','function comfortPrefs('),
 slice('function thematicSearchNormalize(','const thematicDesign='),
 slice('function learningThematicMatches(','function learningThematicOptions(')
].join('\n');
const api=new Function(code+'\n'+
 'let audio=true; function uiText(a,b){return a;} function wordAudioAvailable(){return audio;} function folderOf(s){return s.folder;} function thematicFolderName(k){return k==="home"?["Жильё","Wohnen"]:["Еда","Essen"];} return {learningModeGroups,learningModeOptions,chooseGermanVoice,normalizeComfort,learningThematicMatches,setAudio:v=>audio=v};')();
const groups=api.learningModeGroups();
assert.equal(groups.length,5);
assert.equal(groups.flatMap(g=>g.options).length,22);
assert.deepEqual(groups.flatMap(g=>g.options.map(x=>x[0])).sort(),api.learningModeOptions().map(x=>x[0]).sort());
api.setAudio(false);assert.equal(api.learningModeGroups().flatMap(g=>g.options).length,20);
assert.ok(!api.learningModeGroups().some(g=>g.id==='audio'));
const voices=[{voiceURI:'en',lang:'en-US'},{voiceURI:'de',lang:'de-DE'},{voiceURI:'ch',lang:'de-CH'}];
assert.equal(api.chooseGermanVoice(voices,'','ch').voiceURI,'ch');
assert.equal(api.chooseGermanVoice(voices,'','de').voiceURI,'de');
assert.equal(api.chooseGermanVoice(voices,'de','ch').voiceURI,'de');
assert.equal(api.chooseGermanVoice(voices,'en','ch').voiceURI,'ch');
assert.equal(api.chooseGermanVoice(voices.slice(0,2),'missing','ch').voiceURI,'de');
assert.equal(api.chooseGermanVoice(voices.slice(0,1),'','ch'),null);
assert.equal(api.normalizeComfort(null).speechRate,0.85);
assert.equal(api.normalizeComfort({speechRate:0.65}).speechRate,0.65);
assert.equal(api.normalizeComfort({speechRate:2}).speechRate,0.85);
assert.equal(api.normalizeComfort({speechVoice:'ch'}).speechVoice,'ch');
const sets=[{id:'a',level:'A1',ru:'Мебель',de:'Möbel',folder:'home'},{id:'b',level:'B1',ru:'Мебель',de:'Möbel',folder:'home'},{id:'c',level:'A1',ru:'Еда',de:'Essen',folder:'food'}];
assert.deepEqual(api.learningThematicMatches(sets,'A1','möbel').map(s=>s.id),['a']);
assert.deepEqual(api.learningThematicMatches(sets,'all','мебель').map(s=>s.id),['a','b']);
assert.deepEqual(api.learningThematicMatches(sets,'B1','').map(s=>s.id),['b']);
assert.deepEqual(api.learningThematicMatches(sets,'A1','unknown','a').map(s=>s.id),['a']);
assert.deepEqual(api.learningThematicMatches(sets,'A1','unknown'),[]);
const url='https://integraticum.web.app/';
assert.ok(s.includes('<link rel="canonical" href="'+url+'">'));
assert.ok(!s.includes('www.integraticum.web.app'));
assert.ok(!/\b(?:src|href|action)\s*=\s*["']http:\/\//i.test(s),'no literal insecure resource or link');
const sharing=new Function(slice('const OFFICIAL_SITE_URL=','async function copyOfficialLink(')+'\nlet german=false; function uiText(a,b){return german?b:a;} return {siteInvitationText,setGerman:v=>german=v};')();
assert.equal(sharing.siteInvitationText('INT-ABC123'),'Integraticum · Dein Lernraum\nСайт: '+url+'\nКод приглашения: INT-ABC123');
sharing.setGerman(true);
assert.equal(sharing.siteInvitationText('INT-ABC123'),'Integraticum · Dein Lernraum\nWebsite: '+url+'\nEinladungscode: INT-ABC123');
assert.equal((s.match(/<\/html>/g)||[]).length,1);
console.log('TECHNICAL_COMFORT PASS 26 checks');