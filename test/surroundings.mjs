import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import platform from '../shared/platform.js';
import {PetSound} from '../renderer/sound.js';
import {gardenBuffer,visitors} from '../renderer/gardenSounds.js';
import {listenAt} from '../renderer/surroundings.js';

globalThis.QPetHabitat=H;
const prefs=platform.preferences({ambiance:true,ambianceVolume:100,purrVolume:46,music:false});
const house={
  layout:H.fresh(),world:{aim:{x:0,y:.2,z:-6.08},yaw:0,t:0,range:3.92,warmth:.84},
  actor:{action:'loaf'},walk:{moving:false}
};
const sky={windSpeed:13,windGust:28,rainRate:4,condition:'rain',tempC:14,
  isDay:true,fireLit:true,windowOpen:false,ground:{wet:.83,snow:0,drip:.73}};
const byFire=listenAt(house,sky);
assert.ok(byFire.fireplace>1.4&&!byFire.outside);
assert.equal(listenAt(house,{...sky,fireLit:false}).fireplace,0);
house.world.aim={x:-7.79,z:1.45};
const closed=listenAt(house,sky),opened=listenAt(house,{...sky,windowOpen:true});
assert.ok(opened.exposure>closed.exposure*1.8);
assert.ok(opened.layers[1][3]>closed.layers[1][3]);
assert.ok(closed.fireplace<byFire.fireplace*.1);
house.world.aim={x:0,z:8};
const garden=listenAt(house,sky);
assert.equal(garden.exposure,1);
assert.ok(garden.layers[1][1]>byFire.layers[1][1]);
assert.ok(garden.accents.some(a=>a.id==='puddle'));
const thaw=listenAt(house,{...sky,rainRate:0});
assert.equal(thaw.layers[1][1],0);
assert.ok(thaw.accents.some(a=>a.id==='drip'));
house.world.aim={x:5.47,z:-1.08};
const full=listenAt(house,sky);assert.ok(full.layers[3][1]>.338);
house.supper={lastInfo:{bowls:[]}};
assert.equal(listenAt(house,sky).layers[3][1],0);
house.world.range=52;
assert.ok(listenAt(house,sky).detail<full.detail*.48);

// Audio clock and source ownership without a real system audio device.
const pending=new Set(),links=new Set();
let nodes=0;
const param=()=>({value:0,cancelAndHoldAtTime(){},
  setValueAtTime(value){assert.ok(Number.isFinite(value));this.value=value;},
  linearRampToValueAtTime(value,time){this.setValueAtTime(value);this.end=time;},
  setTargetAtTime(value,time,fade){this.setValueAtTime(value);this.fade=fade;}
});
function node(){
  nodes++;
  return {connect(to){assert.ok(to);this.to=to;links.add(this);return to;},
    disconnect(){links.delete(this);this.to=null;}};
}
const ctx={
  currentTime:0,state:'running',destination:node(),
  createBuffer(channels,size,sampleRate){
    const samples=new Float32Array(size);
    return {sampleRate,getChannelData:()=>samples,duration:size/sampleRate};
  },
  createBufferSource(){
    return {...node(),playbackRate:param(),start(t=ctx.currentTime){
      this.end=this.loop?Infinity:t+this.buffer.duration/(this.playbackRate.value||1);
      pending.add(this);
    },stop(t=ctx.currentTime){this.end=t;}};
  },
  createGain:()=>({...node(),gain:param()}),createStereoPanner:()=>({...node(),pan:param()}),
  createBiquadFilter:()=>({...node(),frequency:param(),gain:param(),Q:param()}),
  createDynamicsCompressor:()=>({...node(),threshold:param(),ratio:param(),attack:param(),release:param(),knee:param()})
};
function tick(dt){
  ctx.currentTime+=dt;house.world.t+=dt;
  for(const source of pending)if(source.end<=ctx.currentTime){
    pending.delete(source);source.onended();
    assert.ok(!source.to,'disconnected source after the tail');
  }
}
const signatures=new Set();
for(const id of [...visitors,'wind','spring','thunder','crackle','puddle','drip','window','roof','canopy','mill','finch','breezeBell']){
  const data=gardenBuffer(ctx,id).getChannelData(0);
  let energy=0,peak=0,edges=0,last=0;
  for(const x of data){energy+=x*x;peak=Math.max(peak,Math.abs(x));edges+=(x-last)**2;last=x;}
  signatures.add((edges/energy).toFixed(4)+'-'+data.length);
  assert.ok(energy>1&&peak<=.821&&peak>.03,id);
}
assert.equal(signatures.size,17);
assert.equal(gardenBuffer(ctx,'toString'),null);
const m=new PetSound();m.configure(prefs);
globalThis.AudioContext=class {constructor(){return ctx;}};
try{m.unlock();}finally{delete globalThis.AudioContext;}
m.buffer=async()=>({duration:24});
const permanent=links.size;
const state={pet:{breed:'siamese'},stats:{mood:79,energy:78}};
const weather={...sky};
house.world.range=4;delete house.supper;
function frame(dt=.125){
  tick(dt);m.scene(house.actor,state,{immersive:true,weather:'rain'});
  m.surroundings(house,weather,dt);
}
for(let i=0;i<52;i++){frame();await Promise.resolve();}
assert.equal(m.room.clip,null);
assert.equal(m.breath.clip,'purr');
assert.equal(m.garden.layers.size,4);
const bus=m.garden.layers.get('rainroom');
assert.equal(bus.gain.gain.fade,.425);
for(const id of visitors){
  tick(4);assert.ok(m.foley(id,{pan:.48,distance:2}));
  assert.equal(m.foley(id),false);
}
m.configure({...prefs,effectVolume:0,voiceVolume:0,ambianceVolume:46});
assert.equal(m.foley('place'),false);
assert.equal(m.voiceBus.gain.value,0);
assert.equal(m.effectBus.gain.value,0);
assert.equal(m.ambianceBus.gain.value,.46);
assert.equal(m.breath.clip,'purr');
assert.equal(await m.play({actionId:'reply',source:'ui'},state),false);
m.configure({...prefs,ambianceVolume:0});
assert.equal(m.garden,null);
assert.equal(m.foley('wings'),false);
m.configure(prefs);
let peak=0,seen=0,peakBuffers=0;
// One hour of uninterrupted orbital motion through changing weather.
for(let i=0;i<8*3600;i++){
  const t=i*.125;
  house.world.aim={x:6.468*Math.sin(.184*t),z:1.55+7.9*Math.cos(t*.142)};
  house.world.yaw=t*.237;house.world.range=3.261+35.59*(.5+.5*Math.cos(.231*t))**8;
  house.walk.moving=true;
  weather.rainRate=(i>>7)%3===0?14:0;
  weather.snowRate=(i>>7)%3===1?2.5:0;
  weather.windowOpen=!!((i>>8)%2);
  weather.fireLit=!!((i>>9)%2);
  frame();
  if(!(i%8))await Promise.resolve();
  peak=Math.max(peak,pending.size);
  peakBuffers=Math.max(peakBuffers,m.garden.cache.size);
  assert.ok(m.garden.layers.size<=4&&m.garden.shots.size<=4);
  for(const layer of m.garden.layers.values()){
    if(layer.stereo?.pan.fade){
      assert.ok(layer.stereo.pan.fade>=.19&&Math.abs(layer.stereo.pan.value)<=.82);
      seen++;
    }
  }
}
assert.ok(seen>10000&&peak<=14&&peakBuffers<=17);
m.stop();tick(4);
assert.equal(pending.size,0);
assert.equal(links.size,permanent);
for(let i=0;i<35;i++){
  m.configure(prefs);frame();await Promise.resolve();
  if(i%3===0)m.configure(prefs,true);
  else if(i%3===1)m.configure(prefs,false,false,true);
  else m.surroundings(null,weather,.016);
  assert.equal(m.garden,null);tick(4);
  assert.equal(pending.size,0);assert.equal(links.size,permanent);
}
ctx.state='suspended';m.configure(prefs);frame();assert.equal(m.garden,null);
assert.equal(m.foley('pigeon'),false);
console.log('Garden: 17 sound textures, 1 hour of travel, independent buses, 35 exits; peak '+peak+' sources, '+peakBuffers+' cached details, no retained connections.');
