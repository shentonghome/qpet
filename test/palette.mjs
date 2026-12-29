import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PetAnimator } from '../renderer/animator.js';
import { buildPet,disposePet } from '../renderer/petModel.js';
import {footContacts} from '../renderer/pawTiming.js';
import { MotionCues } from '../renderer/motionAudio.js';
import { chooseSound, soundNames, voices } from '../renderer/sound.js';
import { chooseTrack, tracks, MusicDirector } from '../renderer/music.js';
import { places } from '../renderer/scenery.js';
import core from '../shared/petCore.js';
import platform from '../shared/platform.js';

const prefs=platform.preferences();
assert.equal(prefs.musicVolume,90);
assert.equal(prefs.volume,100);
assert.equal(platform.preferences({musicVolume:0}).musicVolume,0);
assert.equal(platform.preferences({volume:28}).volume,28);
assert.equal(platform.preferences({sound:false}).music,false);
assert.equal(platform.preferences({music:true,sound:false}).music,true);
assert.deepEqual(platform.preferences(prefs,{score:'../x', musicVolume:590}),{...prefs,musicVolume:100});
assert.deepEqual(Object.keys(tracks),platform.scores.slice(1));
assert.equal(soundNames.length,119);
for(const [name,files] of [['sounds',soundNames],['music',Object.keys(tracks)]]) {
  const path = new URL('../assets/'+name+'/', import.meta.url);
  const actual = fs.readdirSync(path).filter(n=>n.endsWith('.mp3'));
  assert.deepEqual(actual.sort(),files.map(v=>v+'.mp3').sort());
}

const jumps={siamese:3,british:1,american:2,orange:2,husky:2,golden:2};
const bells = ['chime','tinkle','jingle'];
for(const {id:breed,species,family} of core.BREEDS) {
  const pet=buildPet(breed), state=core.createState(breed), dog=species==='dog';
  assert.ok(tracks[places[breed].music]);
  assert.ok(fs.statSync(new URL('../renderer/places/'+breed+'.webp', import.meta.url)).size>100000);
  const collect=(actionId,say='',options={})=>{
    let time=0;
    const cues=[], motion=new MotionCues({actionId,say},dog,true);
    const a=new PetAnimator(pet.rig,pet,()=>time);
    const {dur,kind}=core.ACTIONS[actionId];
    a.play(actionId,dur,'',{say,mode:kind});
    for(;time<Math.min(6,dur/1000);time+=0.056){
      const phase=a.phase;
      a.update(0.056);
      for(const foot of footContacts(a,phase))if(foot.kind==='land'||['dance','dig'].includes(actionId))cues.push(foot.kind);
      motion.sample(a,time,{...prefs,...options},cue=>cues.push(cue.clip||cue.actionId));
    }
    return cues;
  };
  assert.ok(collect('dance').filter(s=>s==='step').length>=4,breed+' dance contacts');
  assert.equal(chooseSound({actionId:'dance'},state),null);
  if(dog)assert.ok(collect('dig').filter(s=>s==='step').length>=4,breed+' digging contacts');
  assert.ok(collect('keyboard').filter(s=>s==='keytap').length>=4,breed+' keys');
  if(!dog){
    assert.ok(collect('sharpen_claws').filter(s=>s==='sisal').length>=2,breed+' sisal');
    const play=collect('pom');
    assert.equal(play.filter(x=>x==='land').length,1,breed+' pom');
    assert.equal(play.some(x=>bells.includes(x)),pet.rig.S.charm==='bell');
  }
  if(breed==='husky')assert.deepEqual(collect('talk_back'),['howl']);
  const hop=collect('hop');
  assert.equal(hop.filter(x=>x==='land').length,jumps[family||breed],breed);
  assert.equal(hop.some(x=>bells.includes(x)),pet.rig.S.charm==='bell');
  if(breed==='siamese')assert.ok(collect('hop','',{chimes:false}).every(x=>!bells.includes(x)));
  assert.deepEqual(collect('yawn'),[dog?'dog_yawn':'cat_yawn']);
  assert.deepEqual(collect('feed'),['crunch','crunch']);
  assert.deepEqual(collect('water'),['lap','lap']);
  const voice=dog?'bark':'meow';
  assert.deepEqual(collect(voice),[voice]);
  assert.deepEqual(collect('look','今天过得怎么样呀？'),['reply']);
  assert.deepEqual(collect('look','一起玩吧',{replies:false}),[]);
  assert.ok(voices[breed].calls.includes(chooseSound({actionId:voice},state).clip));
  assert.ok(voices[breed].pools.reply
    .includes(chooseSound({actionId:'reply'},state).clip));
  assert.deepEqual(collect('groom'),[]);
  assert.equal(chooseTrack({...state,sleeping:true},'hop'),'pillow');
  assert.equal(chooseTrack(state,'dance'),'meadow');
  assert.equal(chooseTrack(state,'company',{hour:14}),'veranda');
  assert.equal(chooseTrack(state,dog?'duck':'pom'),'windpath');
  assert.equal(chooseTrack({...state,sleepStyle:'paws_sleep',sleeping:true},'sleep'),'lantern');
  assert.equal(chooseTrack({...state,sleeping:true},'sleep',{previous:'pillow'}),'lantern');
  assert.equal(chooseTrack(state,'nuzzle'),'pudding');
  assert.equal(chooseTrack({...state,sick:true},'hop'),'lake');
  assert.equal(chooseTrack(state,'idle',{hour:23}),'pillow');
  const theme=chooseTrack(state,'idle',{hour:12});
  assert.equal(theme,places[breed].music);
  assert.notEqual(chooseTrack(state,'idle',{hour:12,recent:[theme]}),theme);
  disposePet(pet);
}
const s=core.createState('siamese');
assert.equal(chooseTrack(s,'idle',{hour:12}),'theme_siamese');
s.stats.mood=20;
assert.equal(chooseTrack(s,'idle',{hour:12}),'lake');
s.stats.mood=92;
s.pet.personality='lazy';
assert.equal(chooseTrack(s,'hop'),'pudding');
s.pet.personality='lively';
assert.equal(chooseTrack(s,'hop'),'meadow');
const director=new MusicDirector(), pending=[];
s.pet.personality='lazy';
s.stats.mood=54;
director.ctx={state:'running',currentTime:9};
director.volume=()=>{};
director.start=id=>pending.push(id);
director.configure(prefs,false);
director.activity('dance',true);
director.update(s,{action:'sit'});
assert.equal(director.scene?.id,'dance');
assert.deepEqual(pending,['meadow']);
director.lastInput=Date.now()-190000;
director.nextCheck=0;
director.update(s);
assert.deepEqual(pending,['meadow']);
director.suggest({id:'lake',until:Date.now()+30000},s.pet.breed);
director.update(s);
assert.deepEqual(pending,['meadow']);
director.activity('look',true);
director.update(s);
assert.deepEqual(pending,['meadow','lake']);
director.configure(prefs,true);
director.update(s);
assert.equal(pending.length,2);
director.configure(prefs,false);
for(const {id} of core.BREEDS) {
  const previewTrack=places[id].music;
  director.nextCheck=0;
  director.update(core.createState(id),{action:'dance'},{welcome:true,previewTrack});
  assert.equal(pending.at(-1),previewTrack);
}
assert.equal(new Set(Object.values(places).map(p=>p.music)).size,15);
console.log('Audio: 119 effects, 38 scores, 15 scenes, real paw, jaw, meal and collar timing, preferences and quiet time passed.');
