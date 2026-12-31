import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import platform from '../shared/platform.js';
import {PetSound} from '../renderer/sound.js';
import {gardenBuffer,visitors} from '../renderer/gardenSounds.js';
import {listenAt} from '../renderer/surroundings.js';
import {loadDoves} from '../renderer/doveSounds.js';
import {readFile} from 'node:fs/promises';
import * as T from '../renderer/three.js';
import {cascade} from '../mobile/cascade.js';
import {release} from '../mobile/craft.js';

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
const morning={...sky,rainRate:0,windSpeed:6,windGust:11,condition:'sunshine',season:'spring',hour:7};
// Each landmark stays in the two reserved outcrops, keeps the path
// between them clear, and borrows the room clock and existing sound bed.
for(const kind of ['cat','dog']){
  const china=new T.ShaderMaterial({uniforms:{time:{value:5.4}}});
  const landmark=cascade({china},kind);
  assert.equal(landmark.children.length,2);
  const [rocks,water]=landmark.children;
  assert.equal(rocks.material,china);
  assert.equal(water.material.uniforms.time,china.uniforms.time);
  assert.equal(water.material.uniforms.coast.value,Number(kind==='dog'));
  for(const {geometry:g} of landmark.children){
    const pos=g.attributes.position;
    assert(g.index.count/3<61000);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      assert(Number.isFinite(y));
      assert(x>=-28.4&&x<=-16.4&&z>=-12&&z<=-4.6||x>=-26&&x<=-22&&z>=-1&&z<=3);
    }
  }
  const layer=(x,yaw=0)=>{
    const world={room:{kind},range:4,aim:{x,z:-6.7},yaw};
    const sound=listenAt({...house,world},morning);
    assert.equal(sound.exposure,1);
    return sound.layers.find(([id])=>id===(kind==='dog'?'surf':'spring'));
  };
  assert(layer(-21)[1]>layer(-10)[1]*2);
  assert(layer(-21)[2]*layer(-21,Math.PI)[2]<0);
  let disposed=0;
  water.material.addEventListener('dispose',()=>disposed++);
  release(landmark);
  assert.equal(disposed,1);
  china.dispose();
}
const song=()=>listenAt(house,morning);
assert.deepEqual(song().birds.map(b=>b.id),['finch','woodDove','warbler','cuckoo']);
assert.equal(song().layers.find(([id])=>id==='surf')[1],0);
assert.equal(garden.birds.length,0);
for(const skyChange of [{isDay:false},{snowRate:1},{windSpeed:39},{tempC:1}]){
  assert.equal(listenAt(house,{...morning,...skyChange}).birds.length,0);
}
assert.ok(song().layers[2][1]<listenAt(house,{...morning,windSpeed:18}).layers[2][1]);
const left=song().birds.at(-1).pan;
house.world.yaw=Math.PI;assert.ok(left*song().birds.at(-1).pan<0);
house.world.yaw=0;house.world.aim={x:3.6,z:21.19};
const textures=changes=>listenAt(house,{...morning,tempC:24,...changes}).accents.map(a=>a.id);
const summerNight=textures({isDay:false});
assert.ok(summerNight.includes('cricket')&&summerNight.includes('frog')&&!summerNight.includes('cicada'));
assert.ok(textures({}).includes('cicada')&&textures({}).includes('leaves'));
assert.ok(!textures({}).includes('cricket')&&!textures({}).includes('frog'));
assert.ok(!textures({isDay:false,season:'winter',tempC:0}).includes('frog'));
assert.ok(!textures({isDay:false,rainRate:11}).includes('cricket'));
assert.ok(!song().birds.some(b=>b.id==='gull'));
const shallows=song().layers.at(-1)[1];
house.layout=H.fresh('dog');
assert.ok(song().birds.some(b=>b.id==='gull'));
assert.ok(!song().birds.some(b=>b.id==='cuckoo'));
assert.ok(song().layers.at(-1)[1]>shallows*2);
assert.ok(song().layers.find(([id])=>id==='surf')[1]>.24);
assert.ok(listenAt(house,{...morning,isDay:false}).layers.at(-1)[1]>.2);
house.layout=H.fresh();
assert.ok(await loadDoves(async url=>({ok:true,arrayBuffer:async()=>Uint8Array.from(await readFile(url)).buffer})));
house.world.aim={x:5.47,z:-1.08};
assert.ok(!textures({isDay:false}).includes('frog'));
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
for(const id of [...visitors,'wind','spring','thunder','crackle','puddle','drip','window','roof','canopy','mill','finch','breezeBell',
                  'warbler','cuckoo','gull','surf','leaves','frog','cicada']){
  const data=gardenBuffer(ctx,id).getChannelData(0);
  let energy=0,peak=0,edges=0,last=0;
  for(const x of data){energy+=x*x;peak=Math.max(peak,Math.abs(x));edges+=(x-last)**2;last=x;}
  signatures.add((edges/energy).toFixed(4)+'-'+data.length);
  assert.ok(energy>1&&peak<=.821&&peak>.03,id);
}
assert.equal(signatures.size,24);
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
house.world.aim={x:3,z:21};
const calls=[];
for(let i=0;i<8*300;i++){
  tick(.125);m.surroundings(house,morning,.125);
  const room=m.garden;
  room.random=()=>.32;
  const active=[...room.shots].filter(a=>a.bird);
  assert.ok(active.length<=1);
  if(active.length&&active[0]!==calls.at(-1)){
    assert.notEqual(active[0].id,calls.at(-1)?.id);
    calls.push(active[0]);
  }
}
assert.ok(calls.length>10&&calls.length<39);
assert.ok(m.garden.layers.has('surf'));
assert.ok(m.garden.clip('woodDove').duration>1);
house.world.aim={x:0,z:1};
for(let i=0;i<24;i++){tick(.125);m.surroundings(house,{...morning,isDay:false},.125);}
assert.ok(!m.garden.layers.has('surf')&&![...m.garden.shots].some(a=>a.bird));
m.surroundings(null,morning,.016);tick(4);
assert.equal(pending.size,0);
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
console.log('Garden: 24 textures and recorded doves, 1 hour of travel, independent buses, 35 exits; peak '+peak+' sources, '+peakBuffers+' cached details, no retained connections.');
