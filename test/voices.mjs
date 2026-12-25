import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {CallHistory,vocalCue,voiceEmotion,voices} from '../renderer/voices.js';
import {chooseSound,soundNames,PetSound} from '../renderer/sound.js';
import core from '../shared/petCore.js';
import platform from '../shared/platform.js';

const common=['reply','hungry','affection','happy','sad'];
const signature=new Set(),hashes=new Map();
const recordings=soundNames.filter(name=>name.startsWith('voice_'));
assert.equal(recordings.length,76);
for(const name of soundNames) {
  const data=readFileSync(new URL('../assets/sounds/'+name+'.mp3',import.meta.url));
  hashes.set(name,createHash('sha256').update(data).digest('hex'));
}
assert.equal(new Set(recordings.map(c=>hashes.get(c))).size,recordings.length);
let groups=0;
for(const {id,species} of core.BREEDS) {
  const state=core.createState(id);
  const dog=species==='dog';
  const actionId=dog?'bark':'meow';
  const profile=voices[id],history=new CallHistory();
  assert.equal(!!profile.purr,!dog);
  const lead=vocalCue({actionId,emotion:'reply'},state,()=>0);
  signature.add(lead.clip);
  for(const emotion of common)assert.ok(profile.pools[emotion],id+' '+emotion);
  for(const [emotion,clips] of Object.entries(profile.pools)) {
    groups++;
    assert.ok(new Set(clips.map(c=>hashes.get(c))).size>=4,id+' '+emotion);
    const recent=[],seen=new Set();
    for(let i=0;i<24;i++) {
      const v=chooseSound({actionId,emotion},state,()=>((i*11)%17)/17,history);
      assert.equal(v.emotion,emotion);
      assert.ok(!recent.includes(v.clip),id+' '+emotion+' repeated '+v.clip);
      assert.ok(v.level>0 && v.level<.8 && v.rate>.65 && v.rate<1.4);
      assert.ok(soundNames.includes(v.clip));
      seen.add(v.clip);
      history.remember(v);
      recent.unshift(v.clip);
      recent.length=Math.min(2,recent.length);
      if(i%4===1){
        const aside=vocalCue({emotion:emotion==='happy'?'reply':'happy'},state,()=>.6,history);
        assert.notEqual(v.clip,aside.clip);
        history.remember(aside);
      }
    }
    assert.ok(seen.size>=4,id+' '+emotion+' did not use four takes');
  }
  assert.equal(core.getBreedPlanActions(id).includes('howl'),id==='husky');
  assert.equal(core.getBreedToolActions(id).includes('howl'),id==='husky');
  assert.equal(!!chooseSound({actionId:'howl'},state),id==='husky');
  assert.equal(core.speciesCommand(id,core.parseCommand('对天狼嚎')),id==='husky'?'howl':actionId);
  assert.equal(voiceEmotion({actionId:'reply',source:'local',need:'hungry'},state),'hungry');
  assert.equal(voiceEmotion({actionId:'reply',source:'birthday'},state),'happy');
  assert.equal(voiceEmotion({actionId,pose:'rub'},state),'affection');
  state.stats.mood=20;
  assert.equal(chooseSound({actionId},state).emotion,'sad');
  state.stats.fullness=18;
  assert.equal(chooseSound({actionId},state).emotion,'hungry');
  assert.equal(chooseSound({actionId:'reply',source:'ui'},state).emotion,'reply');
  assert.equal(chooseSound({actionId:'nuzzle'},state).emotion,'affection');
  if(!dog)assert.equal(chooseSound({actionId:'pet',touch:{part:'chin'}},state).clip,'purr');
  state.sleeping=true;
  assert.equal(chooseSound({actionId},state),null);
}
assert.equal(signature.size,core.BREEDS.length);
for(const large of ['golden','samoyed','husky'])
  for(const small of ['yorkie','bichon'])assert.ok(voices[small].pitch>voices[large].pitch*1.17);
assert.equal(core.parseCommand('先别狼嚎'),null);

// A jaw contact must retain its actual cause (a need or a reply). No audio
// hardware is required for this decision path. Playback is tested in Electron.
const state=core.createState('siamese');
const mixer=new PetSound(),prefs=platform.preferences(),played=[];
mixer.ctx={state:'running',currentTime:2};
mixer.scene=()=>{};
mixer.play=(event,s,opts)=>{if(opts?.cue)played.push(opts.cue.emotion);};
const actor={action:'look',lastPose:{jaw:.04}};
mixer.configure(prefs);
mixer.begin({actionId:'look',need:'hungry',say:'饿啦'},state,{direct:true});
mixer.sample(actor,state);
assert.equal(played.length,0);
actor.lastPose.jaw=.48;
mixer.sample(actor,state);
mixer.sample(actor,state);
assert.deepEqual(played,['hungry']);
mixer.begin({actionId:'look',chat:true,say:'在呀'},state,{direct:true});
mixer.sample(actor,state);
assert.deepEqual(played,['hungry','reply']);
mixer.configure({...prefs,autoVoice:false});
mixer.begin({actionId:'look',say:'在呀'},state,{direct:false});
assert.equal(mixer.motion,null);
mixer.configure(prefs,true);
mixer.begin({actionId:'meow'},state,{direct:true});
assert.equal(mixer.motion,null);
assert.equal(mixer.volume,0);
console.log('Voices:',groups,'pet/mood pools, 15 distinct signatures, true clip variation, call history, jaw cues and quiet gating passed.');
