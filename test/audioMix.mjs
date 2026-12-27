import {PetSound} from '../renderer/sound.js';
import {tracks} from '../renderer/music.js';
import {scoreGain, effectsGain, detailGain, callGain, purrGain} from '../renderer/mix.js';

const platform=(await import('../shared/platform.js')).default ?? globalThis.QPetPlatform;
const prefs=platform.preferences();
const state={pet:{breed:'siamese'},stats:{mood:75,energy:80}};
const pat={actionId:'pet',source:'ui',touch:{favorite:true}};
const actor={action:'loaf'};

// Exercise PetSound.unlock itself. Never create a hardware audio context.
function open(ctx,settings=prefs) {
  const mixer=new PetSound();
  mixer.configure(settings);
  const original=globalThis.AudioContext;
  try {
    globalThis.AudioContext=class { constructor(){return ctx;} };
    mixer.unlock();
  } finally {
    if(original)globalThis.AudioContext=original;
    else delete globalThis.AudioContext;
  }
  if(mixer.ctx!==ctx)throw Error('Offline mixer failed to start');
  return mixer;
}

if(typeof window==='undefined') {
  const {default:assert}=await import('node:assert/strict');
  const param=()=>({
    value:1, setValueAtTime(value){this.value=value;},
    linearRampToValueAtTime(value,time){this.value=value;this.end=time;},
    setTargetAtTime(value,time,seconds){this.value=value;this.fade=seconds;},
    cancelAndHoldAtTime(){}
  });
  const node=()=>({connect(next){this.to=next;return next;},disconnect(){}});
  const ctx={
    state:'running',currentTime:0,destination:node(),
    createGain:()=>({...node(),gain:param()}),
    createBufferSource:()=>({...node(),playbackRate:param(),start(){},stop(){}}),
    createBiquadFilter:()=>({...node(),frequency:param(),Q:param(),gain:param()}),
    createDynamicsCompressor:()=>({...node(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()})
  };
  for(const id of Object.keys(tracks))assert.ok(scoreGain(id)>1.5&&scoreGain(id)<2.3,id);
  assert.equal(effectsGain(0),0);
  for(let i=1;i<=100;i++)assert.ok(effectsGain(i/100)>effectsGain((i-1)/100));
  assert.ok(effectsGain(1)>2 && detailGain('keytap')>1);
  assert.ok(callGain('voice_collie1')>callGain('woof')&&callGain('bright')<1);
  assert.equal(purrGain(prefs),1);

  const m=open(ctx);
  m.buffer=async()=>({duration:12});
  m.music.start=()=>{};
  const compressor=m.master.to;
  assert.equal(m.music.gate.to,compressor);
  assert.ok(compressor.threshold.value<0 && compressor.to.gain.value<=.84);
  assert.equal(compressor.to.to,ctx.destination);
  assert.equal(m.music.mix.gain.value,0);
  const musicLevel=(opts={})=>{
    m.music.nextCheck=0;
    m.scene(actor,state,opts);
    return m.music.level;
  };
  const normal=musicLevel(),busy=musicLevel({busy:true});
  assert.ok(busy>normal*.5&&busy<normal);
  assert.equal(await m.play(pat,state),true);
  assert.equal(m.gain.to,m.purrBus);
  assert.ok(musicLevel({busy:true})<busy);
  m.configure({...prefs,purrVolume:15});
  assert.ok(m.purrBus.gain.value<.5&&m.purrBus.gain.fade>0);
  m.configure({...prefs,purrVolume:0});
  assert.equal(m.source,null);
  assert.equal(m.purrBus.gain.value,0);
  assert.equal(await m.play(pat,state,{preview:true}),false);
  assert.equal(musicLevel({purr:true}),normal);
  assert.ok(!m.breath.clip);
  m.configure(prefs);
  musicLevel({purr:true});
  await Promise.resolve();
  assert.equal(m.breath.bus.to,m.purrBus);
  m.configure({...prefs,voice:false});
  assert.equal(m.breath.bus,null);
  assert.equal(await m.play(pat,state,{preview:true}),false);
  m.configure({...prefs,music:false});
  assert.equal(m.music.level,null);
  m.configure(prefs,true);
  assert.equal(m.master.gain.value,0);
  assert.equal(await m.play(pat,state,{preview:true}),false);
  // Simulate a full day split between long purring, quiet overlay time,
  // incoming calls and re-entering the room. Keep a real audio-clock model:
  // suspended devices must not advance and each completed node must detach.
  let suspends=0,wakes=0,peak=0;
  const active=new Set(),device={
    ...ctx,currentTime:0,
    async suspend(){this.state='suspended';suspends++;},
    async resume(){this.state='running';wakes++;},
    createBufferSource(){
      return {...node(),playbackRate:param(),start(){active.add(this);},stop(end){this.end=end;}};
    }
  };
  function tick(seconds){
    if(device.state!=='running')return;
    device.currentTime+=seconds;
    for(const n of active)if(n.end<=device.currentTime){active.delete(n);n.onended();}
    peak=Math.max(peak,active.size);
  }
  const settings={...prefs,music:false,ambiance:true,ambianceVolume:50};
  const overlay=open(device,settings);
  overlay.buffer=async()=>({duration:14});
  overlay.configure(settings,false,false,true);
  for(let i=0;i<72;i++)overlay.cache.set('cue'+i,{});
  overlay.trimCache();
  assert.equal(overlay.cache.size,12);
  assert.equal(overlay.foley('step'),false);
  for(let i=0;i<12*3600*6;i++){
    tick(1/6);
    overlay.sample(actor,state,{purr:true,weather:'rain',immersive:true});
    if(i===0)await Promise.resolve();
  }
  assert.equal(suspends,0);
  assert.ok(peak>=3&&peak<=4);
  assert.ok(overlay.breath.nodes.size<=2&&overlay.room.nodes.size<=2);
  for(let i=0;i<12*3600*6;i++){
    tick(1/6);
    overlay.sample(actor,state);
  }
  assert.equal(suspends,1);
  assert.equal(device.state,'suspended');
  assert.equal(active.size+overlay.cache.size+overlay.cues.size,0);
  assert.ok(await overlay.play({actionId:'meow',source:'ui'},state));
  assert.equal(wakes,1);
  assert.equal(device.state,'running');
  tick(16);
  for(let i=0;i<80;i++){
    overlay.configure(settings,false,false,true);
    overlay.sample(actor,state);
    tick(17);
    overlay.sample(actor,state);
    assert.equal(device.state,'suspended');
    overlay.configure(settings);
    await overlay.waking;
    assert.equal(device.state,'running');
    assert.equal(overlay.ctx,device);
  }
  assert.equal(wakes,suspends);
  assert.equal(active.size,0);
  device.state='suspended'; // OS interruption, not requested by QPet.
  overlay.configure(settings);
  overlay.sample(actor,state,{purr:true});
  assert.equal(device.state,'suspended');
  console.log('Audio mix: score normalization, shared output, purr, 24h floating playback/idle, 80 re-entries and OS mute passed.');
}

// Optional real MP3 / Web Audio check. On a blank page served from the project
// in Chrome run await (await import('/test/audioMix.mjs')).offlineMix()
export async function offlineMix() {
  const results=[];
  for(const rate of [44100,48000])for(const id of ['mutedPat','pat','snow','rain']) {
    const ctx=new OfflineAudioContext(2,rate*12,rate);
    // Offline contexts start suspended. The game checks that the surface is
    // active before scheduling. Only startRendering below advances the clock.
    const graph=new Proxy(ctx,{get(target,key) {
      if(key==='state')return 'running';
      const value=Reflect.get(target,key,target);
      return typeof value==='function'?value.bind(target):value;
    }});
    const m=open(graph,{...prefs,volume:100,musicVolume:100,ambianceVolume:100,purrVolume:id==='mutedPat'?0:100});
    if(id==='pat'||id==='mutedPat')await m.play(pat,state);
    else {
      await Promise.all([m.buffer('purr'),m.buffer(id==='rain'?'rainroom':'firewood')]);
      const start=m.music.start.bind(m.music);
      let track;
      m.music.start=(...args)=>track=start(...args);
      m.scene(actor,state,{immersive:true,purr:true,weather:id,welcome:true,previewTrack:'theme_siamese'});
      if(!await track||!m.breath.bus||!m.room.bus)throw Error('Incomplete mix '+id);
    }
    const buffer=await ctx.startRendering();
    let peak=0,power=0,attack=0;
    for(let ch=0;ch<buffer.numberOfChannels;ch++){
      const samples=buffer.getChannelData(ch);
      for(const x of samples.subarray(0,rate/20))attack=Math.max(attack,Math.abs(x));
      for(const x of samples){peak=Math.max(peak,Math.abs(x));power+=x*x;}
    }
    const rms=Math.sqrt(power/(buffer.length*buffer.numberOfChannels));
    const meter={id,rate,peak,rms,attack};
    if(!(id==='mutedPat'?peak===0:peak<.93&&rms>.05&&attack<.01))throw Error(JSON.stringify(meter));
    results.push(meter);
  }
  return results;
}
