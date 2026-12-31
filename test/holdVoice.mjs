import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import platform from '../shared/platform.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const old={voiceCaptions:true,voice:true,purr:true,music:false,volume:65};
const prefs=platform.preferences(old,{voiceCaptions:true});
assert.equal(prefs.voiceCaptions,undefined);
assert.deepEqual([prefs.voice,prefs.purr,prefs.music,prefs.volume],[true,true,false,65]);
const index=read('renderer/index.html');
assert.match(index,/id="chatInput" type="text"/);
assert.match(index,/id="chatSend"/);
for(const path of ['renderer/index.html','renderer/app.js','renderer/settings.html','preload/preload.js',
  'mobile/bridge.js','main/main.js','scripts/build-caret.cjs','package.json',
  'android/app/build.gradle','android/app/src/main/AndroidManifest.xml']) {
  assert.doesNotMatch(read(path),/dictate|voiceCaptions?|#chatMode|holdToTalk|NSMicrophoneUsageDescription|RECORD_AUDIO|vosk|android\.speech|dictation[.]/i,path);
}
console.log('Text chat: legacy settings preserve sound and cannot re-enable dictation.');
