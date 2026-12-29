import assert from 'node:assert/strict';
import { MusicDirector,chooseTrack } from '../renderer/music.js';
import { PetSound } from '../renderer/sound.js';
import { Listening } from '../renderer/listening.js';

// A controllable Web Audio clock. A suspended device stops advancing, but
// the renderer's parking timer can still release its references to PCM.
const timers=new Map(),live=new Set(),reads=[],decoded=[];
let now=0,key=0,inFlight=0,peak=0,voices=0,block=null,readBlock=false,aborts=0;
const later=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
const original={fetch,setTimeout,clearTimeout};
const param=()=>({cancelAndHoldAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){}});
const node=()=>({connect(next){return next;},disconnect(){}});
const ctx={
  state:'running',currentTime:0,
  createGain:()=>({...node(),gain:param()}),
  createBiquadFilter:()=>({...node(),frequency:param(),Q:param()}),
  createBufferSource:()=>({
    ...node(),playbackRate:{},
    start(t=ctx.currentTime,offset=0){
      this.end=this.until=t+this.buffer.duration-offset;
      live.add(this);
      voices=Math.max(voices,live.size);
    },
    stop(t=ctx.currentTime){this.until=Math.min(t,this.end);}
  }),
  async decodeAudioData(id){
    decoded.push(id);
    peak=Math.max(peak,++inFlight);
    if(block)await block.promise;
    inFlight--;
    return {id,duration:62};
  }
};
function tick(ms) {
  for(let n=0;n<ms;n+=10){
    now+=10;
    if(ctx.state==='running'){
      ctx.currentTime+=.01;
      for(const s of live)if(ctx.currentTime>=s.until){live.delete(s);s.onended?.();}
    }
    for(const [k,t] of timers)if(now>=t.at){timers.delete(k);t.cb();}
  }
}
const music=new MusicDirector(),prefs={music:true,musicVolume:90};
const state={pet:{breed:'siamese'}},first='theme_siamese';
function update(extra={}){
  music.nextCheck=0;
  music.update(state,{action:'idle'},{welcome:true,previewTrack:first,...extra});
  return music.task;
}
try {
  globalThis.setTimeout=(cb,ms)=>{timers.set(++key,{cb,at:now+ms});return key;};
  globalThis.clearTimeout=k=>timers.delete(k);
  globalThis.fetch=async(url,{signal})=>{
    const id=url.pathname.split('/').pop().split('.')[0];
    reads.push(id);
    if(readBlock)await new Promise(resolve=>signal.addEventListener('abort',()=>{aborts++;resolve();},{once:true}));
    return {ok:true,arrayBuffer:async()=>id};
  };
  music.attach(ctx);music.configure(prefs,false);
  const start=update();
  assert.equal(music.start(first),start);
  assert.ok(await start);
  const source=music.playing;
  tick(1700);
  for(let i=0;i<12;i++){
    music.configure(prefs,false,true);tick(100);
    music.configure(prefs,false);await update();
  }
  assert.equal(music.playing,source);
  assert.equal(timers.size,0);
  music.configure(prefs,false,true);tick(2690);
  assert.equal(music.playing,null);
  const parked=music.parked;
  assert.equal(parked.buffer,source.source.buffer);
  music.configure(prefs,false);await update();
  assert.equal(music.playing.source.buffer,parked.buffer);
  assert.ok(Math.abs(ctx.currentTime-music.playing.started-parked.offset)<.01);

  // A short background switch reverses the same fade. Repeated quiet
  // snapshots may never push a fade's deadline back.
  const originalVoice=music.playing;
  for(let i=0;i<10;i++){
    music.configure(prefs,true);tick(120);
    music.configure(prefs,false);await update();
    assert.equal(music.playing,originalVoice);
  }
  for(let i=0;i<8;i++){music.configure(prefs,true);tick(100);}
  assert.equal(music.tails.size,0);
  music.configure(prefs,false);await update();
  assert.deepEqual(reads,[first]);
  music.configure(prefs,false,true);tick(15000);
  assert.equal(music.parked.buffer,null);
  assert.equal(live.size,0);
  const seek=music.parked.offset;
  music.configure(prefs,false);
  await update({listening:true});
  assert.equal(reads.length,1);
  block=later();
  const loading=update();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(inFlight,1);
  music.configure(prefs,true);music.configure(prefs,false);
  const again=update();
  block.resolve();block=null;
  assert.deepEqual(await Promise.all([loading,again]),[false,true]);
  assert.equal(reads.length,2);
  assert.ok(Math.abs(ctx.currentTime-music.playing.started-seek)<.01);

  // During a native decode only the last requested track survives.
  block=later();
  const a=music.start('tea');
  await new Promise(resolve=>setImmediate(resolve));
  const b=music.start('kite'),c=music.start('ripple');
  block.resolve();block=null;
  assert.deepEqual(await Promise.all([a,b,c]),[false,false,true]);
  assert.deepEqual(decoded,[first,first,'tea','ripple']);
  assert.equal(peak,1);
  const queued=music.start('clover');
  assert.ok(music.waiting);
  assert.ok(await music.start(first));
  assert.equal(await queued,false);
  assert.equal(music.waiting,null);
  assert.equal(reads.length,4);
  const next=music.start('socks');
  tick(320);
  assert.ok(await next);
  assert.equal(voices,2);
  assert.equal(music.playing.id,'socks');
  tick(5200);
  assert.equal(music.tails.size,0);
  readBlock=true;
  const cancelled=music.start('mist');
  music.configure({...prefs,music:false},false);
  assert.equal(await cancelled,false);
  assert.equal(aborts,1);
  assert.equal(music.retryAt,0);
  assert.equal(music.parked,null);
  assert.equal(music.loading,null);
  tick(650);
  assert.equal(live.size,0);

  // A locked screen may suspend the output before a fade's ended event.
  readBlock=false;
  music.configure(prefs,false);await update();
  music.configure(prefs,true);ctx.state='suspended';
  tick(14000);
  assert.equal(music.parked.buffer,null);
  assert.equal(music.tails.size,0);
  assert.equal(ctx.state,'suspended');
  assert.equal(timers.size,0);
  music.stop();
  // The native edge drag and screen unlock can arrive without generating
  // any DOM pointer event. Restore only the audio that was actually playing.
  let wakes=0;
  ctx.state='running';
  ctx.suspend=async()=>{ctx.state='suspended';};
  ctx.resume=async()=>{ctx.state='running';wakes++;};
  tick(100);
  const mixer=new PetSound(),listen=new Listening();
  const settings={...prefs,voice:true,autoVoice:true,sound:true,volume:100,systemEvents:true,listenAlong:true,floatingMusic:true};
  mixer.ctx=ctx;
  mixer.master=ctx.createGain();
  mixer.buffer=async()=>({duration:1.2});
  mixer.music.attach(ctx);
  const morning='sicily_morning',square='sicily_square',harbor='sicily_harbor';
  const dog={pet:{breed:'golden',personality:'lively'}};
  const pick=(hour,action='sit',extra={})=>chooseTrack(dog,action,{house:'dog',hour,...extra});
  assert.equal(pick(7),morning);
  assert.equal(pick(13),square);
  assert.equal(pick(19),harbor);
  assert.equal(pick(13,'run',{weather:'rain'}),harbor);
  assert.equal(pick(8,'run'),square);
  assert.equal(pick(13,'lie'),morning);
  assert.equal(pick(13,'sit',{recent:[morning,square],previous:square}),harbor);
  assert.equal(pick(13,'sit',{birthday:true}),'candle');
  const songs=[];
  for(let i=0;i<12;i++){
    songs.unshift(pick(13,'sit',{recent:songs.slice(0,3),previous:songs[0]}));
    if(songs.length>=3)assert.equal(new Set(songs.slice(0,3)).size,3);
  }
  const home=async(extra={})=>{
    mixer.music.nextCheck=0;
    mixer.sample({action:'sit'},dog,{house:'dog',hour:8,scoreWeather:'',...extra});
    await mixer.music.task;
  };
  mixer.configure(settings);
  await home();
  const day=mixer.music.playing;
  assert.equal(day.id,morning);
  tick(21000);
  dog.pet={breed:'husky',personality:'lazy'};
  await home({hour:15});
  assert.equal(mixer.music.playing,day);
  const before=reads.length;
  for(let n=0;n<20;n++){
    mixer.configure({...settings,muted:true});tick(58);
    mixer.configure(settings);await home();
    assert.equal(mixer.music.playing,day);
    assert.equal(live.size,1);
  }
  for(const reason of ['mute','volume','floating','background','audition','night']){
    if(reason==='audition')mixer.music.audition=true;
    mixer.configure({...settings,muted:reason==='mute',musicVolume:reason==='volume'?0:90,floatingMusic:false},
      reason==='background',false,reason==='floating');
    await home({night:reason==='night'});
    const seek=mixer.music.parked.offset;
    assert.ok(seek>21);
    tick(260);
    assert.equal(live.size,0,reason);
    mixer.music.audition=false;
    mixer.configure(settings);
    await home();
    assert.equal(mixer.music.playing.id,morning);
    assert.ok(Math.abs(ctx.currentTime-mixer.music.playing.started-seek)<.01,reason);
    tick(640);
  }
  assert.equal(reads.length,before);
  await home({house:'cat',hour:12});
  assert.equal(mixer.music.playing.id,'theme_husky');
  mixer.music.stop(.1);tick(500);
  assert.equal(live.size,0);
  assert.equal(timers.size,0);
  console.log('Sicily: day, rain, activity, dog focus, quick mute, slider, overlay, night and audition resume passed.');
  function configure(paused,docked,v=settings){
    mixer.configure(v,paused,docked,true);
    listen.surface(!paused&&!docked,now);
  }
  function frame(actor={action:'idle'}){
    mixer.music.nextCheck=0;
    const listening=listen.tick(actor,true,true,now);
    mixer.sample(actor,state,{listening,playbackPending:listen.pending,welcome:true,previewTrack:first});
  }
  configure(false,false);
  listen.receive({players:0},true,now);
  frame();
  assert.ok(await mixer.music.task);
  configure(false,true);tick(15500);
  assert.equal(mixer.napping,true);
  const pausedAt=mixer.music.parked.offset;
  configure(false,false);frame();
  assert.equal(wakes,0);
  for(let i=0;i<3;i++){
    tick(10600);
    listen.receive({players:1},false,now);frame();
    assert.equal(wakes,0);
  }
  listen.receive({players:0},false,now);
  frame();await mixer.waking;
  frame();await mixer.music.task;
  assert.equal(wakes,1);
  assert.ok(Math.abs(ctx.currentTime-mixer.music.playing.started-pausedAt)<.01);
  configure(true,false);tick(4200);
  configure(false,false);frame();
  assert.equal(wakes,1);
  listen.receive({players:0},false,now);frame();await mixer.waking;
  frame();await mixer.music.task;
  assert.equal(wakes,2);
  assert.equal(mixer.music.playing.id,first);
  configure(true,false);tick(4200);
  configure(false,false,{...settings,music:false,voice:false});frame();
  listen.receive({players:0},false,now);frame();
  assert.equal(await mixer.play({actionId:'meow',source:'ui'},state),false);
  assert.equal(wakes,2);
  configure(false,false,{...settings,music:false});
  const rand=Math.random;
  try{
    Math.random=()=>0;
    mixer.begin({actionId:'meow',source:'local'},state,{direct:false});
    frame({action:'meow',lastPose:{jaw:.01}});
    assert.equal(wakes,2);
    frame({action:'meow',lastPose:{jaw:.34}});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(wakes,3);
    assert.ok(mixer.source);
  }finally{Math.random=rand;}
  tick(1800);frame();tick(17000);frame();
  assert.equal(mixer.napping,true);
  assert.equal(live.size,0);
  assert.equal(timers.size,0);
  console.log('Music: one decode, two voices, quick resume, cold seek, quiet lock, external playback and auto voice wake passed.');
} finally {
  Object.assign(globalThis,original);
}
