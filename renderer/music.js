// Local instrumental recordings. Automatic choices depend on the companion,
// then on the current scene. A short gesture never restarts the player.
export const tracks = Object.freeze({
  court: '金色庭院', lake: '湖畔来信', meadow: '追着风跑', pudding: '布丁圆舞曲', pillow: '小窝月光',
  veranda: '檐下的午后', windpath: '追风的小路', lantern: '窗边的流萤',
  tea:'花园早茶', clover:'三叶草小径', ripple:'鱼游过的午后', kite:'风车跑起来', socks:'趿拉小袜子',
  rainbloom:'雨落花开', mist:'夜雨敲窗', ember:'炉火正暖', snowglass:'雪落玻璃窗',
  drift:'星星漂流记', moonmilk:'月亮牛奶', candle:'吹熄小蜡烛',
  theme_siamese:'宫檐落珠',theme_british:'端端的花园舞步',theme_orange:'稻田里的晚风',
  theme_american:'牧场小马靴',theme_calico:'花窗小铃铛',theme_tuxedo:'少了半拍的脚印',
  theme_ragdoll:'枕边云',theme_devon:'卷耳捉迷藏',theme_husky:'雪谷回音',
  theme_golden:'金色山坡',theme_bichon:'奶油小圆舞曲',theme_collie:'风过羊群',
  theme_samoyed:'第一片雪',theme_shiba:'枫叶庭院',theme_yorkie:'茶会上的蝴蝶结',
  sicily_morning:'柠檬树醒了',sicily_square:'午后的石板广场',sicily_harbor:'港湾的晚风'
});
const home = {
  siamese: ['court','pudding','lake'], british: ['lake','court','pillow'],
  orange: ['lake','pudding','court'], american: ['meadow','pudding','lake'],
  husky: ['meadow','lake','court'], golden: ['lake','meadow','clover'],
  calico:['ripple','pudding','tea'], tuxedo:['mist','court','ripple'], ragdoll:['moonmilk','lake','tea'],
  devon:['kite','clover','meadow'], bichon:['socks','pudding','tea'], collie:['clover','windpath','kite'],
  samoyed:['snowglass','ember','tea'], shiba:['tea','veranda','clover'], yorkie:['pudding','socks','court']
};
const playful = new Set(['play','tease','invite','pounce','dance','hop','stalk','play_bow','dig','run','bat_ball','pom','duck','hide_box','glass_pair']);
const chasing = new Set(['bat_ball','pom','duck','hide_box','glass_single','glass_pair','glass_high','stroll']);
const close = new Set(['nose_touch','peekaboo','nuzzle','gaze','rub','welcome_wag','flex_paw']);
const restful = new Set(['lie','loaf','loaf_paws','belly_sun','company','sunbathe','chin_rest','curl','yawn']);
const lullabies=new Set(['pillow','lantern','moonmilk','drift']);
export function chooseTrack(state, action, options={}) {
  const { previous, hour=new Date().getHours(), visitor=false, weather, birthday, recent=[] }=options;
  const { pet, stats = {} } = state;
  const pick=(...pool)=>pool.find(id=>id!==previous&&!recent.includes(id)) ||
    recent.findLast(id=>id!==previous&&pool.includes(id)) || pool.find(id=>id!==previous) || pool[0];
  const sleep=state.sleeping||state.doze||action==='sleep';
  if(birthday&&!sleep&&!state.sick&&!recent.includes('candle')&&previous!=='candle')return 'candle';
  // A home's palette follows the shared clock indoors and outdoors. Keep
  // the quieter pieces in rotation during rest, even for a playful guest.
  if(options.house==='dog'){
    const morning='sicily_morning',square='sicily_square',harbor='sicily_harbor';
    const gentle=sleep||state.sick||stats.energy<22||stats.mood<32||state.intent?.type==='comfort_owner';
    if(gentle||weather==='rain'||weather==='snow'||hour>=21||hour<5)return pick(harbor,morning);
    if(playful.has(action)||chasing.has(action)||visitor)
      return pet.personality==='lazy'&&action!=='dance'?pick(morning,square,harbor):pick(square,morning,harbor);
    if(hour>=17)return pick(harbor,morning,square);
    if(hour<11)return pick(morning,square,harbor);
    if(restful.has(action)||pet.personality==='lazy')return pick(morning,harbor,square);
    return pick(square,morning,harbor);
  }
  if(weather==='rain')return pick(...(hour>=19||hour<7?['mist','rainbloom']:['rainbloom','mist']),'ripple','drift');
  if(weather==='snow')return pick(...(sleep||state.blanket?['ember','snowglass']:['snowglass','ember']),'moonmilk','lantern');
  if (sleep) return state.sleepStyle || state.blanket || state.doze ?
    pick('lantern','moonmilk','drift','pillow') : pick('pillow','lantern','drift','moonmilk');
  if (state.sick || stats.mood < 32 || stats.energy < 19 || state.intent?.type === 'comfort_owner')
    return pick('lake','veranda','ripple','tea');
  if (chasing.has(action)) return pick('windpath',pet.personality==='lazy'?'pudding':'meadow','socks','kite');
  if (playful.has(action) || visitor)
    return pick(pet.personality === 'lazy' && action !== 'dance' ? 'pudding' : 'meadow','kite','socks','windpath');
  if (close.has(action) || action === 'pet' || action === 'pat') return pick('pudding','veranda','tea','clover');
  if (hour >= 21 || hour < 7) return pick('pillow','lantern','moonmilk','drift');
  if (restful.has(action)) return pick('veranda',pet.breed === 'siamese' ? 'court' : 'lake','ripple','tea');
  const choices = home[pet.breed] || home.golden;
  const playfulMood = stats.mood > 84 && stats.energy > 50;
  const first = playfulMood ? (['lively','goofy','mischievous'].includes(pet.personality)
    ? 'meadow' : 'pudding') : choices[0];
  const own='theme_'+pet.breed;
  if(Object.hasOwn(tracks,own)&&!recent.includes(own)&&own!==previous)return own;
  return pick(first,...choices,hour<11?'tea':'clover','ripple');
}

export function hold(param,t){
  // cancelAndHoldAtTime inserts no point if the previous ramp has already
  // ended. Anchor this instant as well, or Chrome can backdate the next
  // linear ramp to the old endpoint and jump on the first output sample.
  const value=param.value;
  if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(t);
  else param.cancelScheduledValues(t);
  if(Number.isFinite(value))param.setValueAtTime(value,t);
}

// Use the audio hardware clock to fade two actual recordings over one another.
// Keep at most the playing buffer and one incoming buffer, including on Android.
import {scoreGain} from './mix.js';
export class MusicDirector {
  constructor() {
    this.serial = 0;
    this.playing = null;
    this.tails = new Set();
    this.nextCheck = 0;
    this.retryAt = 0;
    this.recent = [];
    this.docked=false;
  }
  attach(ctx,output=ctx.destination) {
    if (this.ctx === ctx) return;
    this.ctx = ctx;
    this.mix = ctx.createGain();
    this.mix.gain.value = 0;
    this.gate=ctx.createGain();
    this.gate.gain.value=this.docked?0:1;
    this.colour=ctx.createBiquadFilter();
    this.colour.type='lowpass';
    this.colour.Q.value=-2;
    this.colour.frequency.value=19000;
    this.mix.connect(this.colour).connect(this.gate).connect(output);
  }
  configure(prefs, quiet, docked=false, paused=false) {
    this.prefs = prefs;
    this.nextCheck = 0;
    quiet=!!(quiet||paused||prefs.muted||!prefs.musicVolume);
    if(!prefs.music&&!paused&&!prefs.muted)this.stop(.14);
    else if(quiet&&!this.quiet)this.stop(.17,true);
    this.quiet=quiet;
    this.dock(docked);
  }
  clearParked(){
    clearTimeout(this.coolTimer);
    this.coolTimer=null;
    this.parked=null;
  }
  park(id,offset,buffer,breed){
    this.clearParked();
    if(buffer.duration-offset<=4.6)return;
    this.parked={id,offset,buffer,breed,house:this.house};
    // A full stereo track can occupy 35 MiB. Keep it for quick returns
    // only. After that, retain the seek position and reload on demand.
    this.coolTimer=setTimeout(()=>{
      this.coolTimer=null;
      if(!this.parked)return;
      this.parked.buffer=null;
      // A backgrounded WebView may have frozen the audio clock before the
      // fade could complete. Such tails cannot receive an ended event yet.
      if((this.quiet||this.docked)&&this.ctx.state!=='running'){
        for(const tail of this.tails)this.release(tail);
      }
    },12000);
    this.coolTimer.unref?.();
  }
  // The hardware mixer finishes the ramp even while rendering is parked.
  dock(on) {
    if(this.docked===on)return;
    this.docked=on;
    clearTimeout(this.parkTimer);
    this.parkTimer=null;
    if(!this.gate)return;
    const t=this.ctx.currentTime, param=this.gate.gain;
    hold(param,t);
    param.linearRampToValueAtTime(on?0:1,t+(on?2.55:2.3));
    if(!on){
      this.lastInput=Date.now();
      this.nextCheck=0;
      return;
    }
    if(!this.playing)return;
    this.parkTimer=setTimeout(()=>{
      this.parkTimer=null;
      if(!this.docked)return;
      const v=this.playing;
      if(!v)return;
      const offset=Math.min(t+2.55,this.ctx.currentTime)-v.started;
      this.park(v.id,offset,v.source.buffer,v.breed);
      this.release(v);
    },2580);
  }
  suggest(cue, breed, now = Date.now()) {
    if (!cue || !Object.hasOwn(tracks,cue.id) || !Number.isFinite(cue.until) || cue.until <= now) return;
    this.cue = {breed, id:cue.id, until:Math.min(now+120000,cue.until)};
    this.nextCheck = 0;
  }
  activity(id, direct, now = Date.now()) {
    if (direct) this.lastInput = now;
    if (id === 'wake' || id === 'sleep') this.scene = this.cue = null;
    if (playful.has(id) || chasing.has(id) || close.has(id) || id === 'pet' || id === 'visitor')
      this.scene = { id, until: now + (id === 'dance' ? 32000 : 22500), direct };
    this.nextCheck = 0;
  }
  fade(voice, seconds) {
    if (!voice) return;
    const t = this.ctx.currentTime;
    const gain = voice.gain.gain;
    const stopAt=t+seconds+.02;
    if(voice.stopAt&&voice.stopAt<=stopAt)return;
    voice.stopAt=stopAt;
    hold(gain,t);
    gain.linearRampToValueAtTime(0, t + seconds);
    voice.source.stop(stopAt);
    this.tails.add(voice);
  }
  stop(seconds=2.35,pause=false) {
    clearTimeout(this.parkTimer);
    this.parkTimer=null;
    const v=this.playing;
    if(pause&&v){
      const fade=this.ctx.state==='running'?seconds:0;
      this.park(v.id,this.ctx.currentTime-v.started+fade,v.source.buffer,v.breed);
    }
    if(!pause)this.clearParked();
    this.cue = null;
    this.cancelPending();
    if (!this.ctx) return;
    if(this.ctx.state!=='running'){
      if(v)this.release(v);
      for(const tail of this.tails)this.release(tail);
    }else{
      if(v)this.fade(v,seconds);
      if(seconds<1)for(const tail of this.tails)if(tail!==v)this.fade(tail,seconds);
    }
    this.playing = null;
    this.level = null;
    this.scene = null;
  }
  volume(level) {
    if (this.level === level) return;
    const t = this.ctx.currentTime;
    this.mix.gain.setTargetAtTime(level, t, level < (this.level || 0) ? 0.32 : 0.72);
    this.level = level;
  }
  release(voice,ended=false) {
    if(this.playing===voice)this.playing=null;
    this.tails.delete(voice);
    voice.source.onended=null;
    if(!ended)voice.source.stop();
    voice.source.disconnect();
    voice.gain.disconnect();
    if(this.waiting?.voice===voice)this.finishWait();
  }
  finishWait(){
    this.waiting?.resolve();
    this.waiting=null;
  }
  cancelPending(nextId) {
    this.finishWait();
    this.serial++;
    this.pending=null;
    const job=this.loading;
    if(job&&!job.decoding&&job.id!==nextId)job.controller.abort();
  }
  // The browser cannot cancel decodeAudioData once native decoding started.
  // Wait for that one job before letting the newest choice allocate PCM.
  load(id) {
    const job=this.loading={id,controller:new AbortController()};
    const {signal}=job.controller;
    job.result=(async()=>{
      try {
        const response=await fetch(new URL('../assets/music/'+id+'.mp3',import.meta.url),{signal});
        if(!response.ok||signal.aborted)return null;
        const bytes=await response.arrayBuffer();
        if(signal.aborted||this.ctx.state!=='running')return null;
        job.decoding=true;
        return await this.ctx.decodeAudioData(bytes);
      } catch {
        return null;
      } finally {
        this.loading=null;
      }
    })();
  }
  start(id,fadeSeconds=3.8,resume=null) {
    if(this.ctx?.state!=='running'||!Object.hasOwn(tracks,id)||this.quiet||this.docked)
      return Promise.resolve(false);
    if(this.pending===id)return this.task;
    this.cancelPending(id);
    if(this.playing?.id===id&&this.playing.ends-this.ctx.currentTime>4.5)return Promise.resolve(true);
    this.pending=id;
    return this.task=this.startLatest(id,fadeSeconds,resume,this.serial);
  }
  async startLatest(id,fadeSeconds,resume,serial) {
    const ctx=this.ctx;
    const valid=()=>this.serial===serial&&!this.quiet&&ctx.state==='running';
    try {
      // A brief background pause or a fast A/B/A switch can simply reverse
      // a scheduled fade on the original source, preserving its playhead.
      for(const tail of this.tails){
        const t=ctx.currentTime;
        if(tail.id!==id||tail.ends-t<=4.5||tail.stopAt-t<.04)continue;
        tail.source.stop(tail.ends);
        tail.stopAt=null;
        this.tails.delete(tail);
        hold(tail.gain.gain,t);
        tail.gain.gain.linearRampToValueAtTime(scoreGain(id),t+fadeSeconds);
        this.switchTo(tail,fadeSeconds);
        return true;
      }
      // Don't begin decoding a third full track during an existing blend.
      // The current one remains audible until the replacement is ready.
      while(this.tails.size+(this.playing?1:0)>=2){
        const old=this.tails.values().next().value;
        // If a swipe interrupts a crossfade, shorten both sides together.
        // Otherwise the old voice can fade to silence while the new one is
        // still barely audible and the next decode is waiting to start.
        const t=ctx.currentTime;
        const fade=Math.max(.02,Math.min(.24,old.stopAt-t-.02));
        this.fade(old,fade);
        if(this.playing){
          const gain=this.playing.gain.gain;
          hold(gain,t);
          gain.linearRampToValueAtTime(scoreGain(this.playing.id),t+fade);
        }
        await new Promise(resolve=>{this.waiting={voice:old,resolve};});
        if(!valid()||this.docked)return false;
      }
      let buffer=resume?.buffer||(this.playing?.id===id&&this.playing.source.buffer);
      if(!buffer){
        if(this.loading&&(this.loading.id!==id||this.loading.controller.signal.aborted)){
          await this.loading.result;
          if(!valid()||this.docked)return false;
        }
        if(!this.loading)this.load(id);
        buffer=await this.loading.result;
      }
      if(!valid())return false;
      if(!buffer)throw Error('Missing local track');
      const offset=resume?.offset||0;
      if(this.docked){
        if(!this.playing)this.park(id,offset,buffer,this.pet);
        return false;
      }
      const t=ctx.currentTime;
      const source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=buffer;
      const voice={source,gain,id,breed:this.pet,started:t-offset,ends:t+buffer.duration-offset};
      source.connect(gain).connect(this.mix);
      source.onended=()=>this.release(voice,true);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(scoreGain(id),t+fadeSeconds);
      source.start(t,offset);
      this.switchTo(voice,fadeSeconds);
      return true;
    } catch {
      if(valid())this.retryAt=Date.now()+45000;
      return false;
    } finally {
      if(serial===this.serial)this.pending=null;
    }
  }
  switchTo(voice,seconds){
    this.retryAt=0;
    this.clearParked();
    this.recent=[voice.id,...this.recent.filter(x=>x!==voice.id)].slice(0,3);
    if(this.playing)this.fade(this.playing,seconds);
    this.playing=voice;
  }
  idle(now,options) {
    return this.lastInput&&now-this.lastInput>180000&&!options.welcome&&!options.immersive;
  }
  update(state, actor, options = {}) {
    if (this.docked || this.quiet || !this.ctx || !state?.pet || this.ctx.state !== 'running') return;
    const now = Date.now();
    if (now < this.nextCheck) return;
    this.nextCheck = now + 300;
    const prefs = this.prefs;
    const sleep = state.sleeping;
    if (sleep || this.cue?.until <= now || this.cue?.breed !== state.pet.breed) this.cue = null;
    if (this.audition || options.night || state.preferences?.quiet) {
      if (this.playing || this.pending) this.stop(.16,true);
      return;
    }
    if (!prefs.music || !prefs.musicVolume || this.idle(now,options)) {
      if (this.playing || this.pending || this.parked) this.stop(2.55);
      return;
    }
    const house=options.floating?this.house:options.house;
    const weather=options.floating&&house?this.weather:(options.scoreWeather??options.weather);
    const focusSwitch=house==='dog'&&this.house===house&&this.pet!==state.pet.breed;
    if (this.pet !== state.pet.breed || house !== this.house) {
      // A focus change in the same dog house never starts a new song.
      // A brief visit to the overlay keeps the current room and playhead.
      if (this.pet) this.scene = null;
      this.pet = state.pet.breed;
      this.house=house;
      this.reselect=!focusSwitch;
    }
    const focus = options.duck ? 0.34 : options.busy ? 0.66 : sleep ? 0.60 : 1;
    const cutoff=sleep?2150:weather==='rain'?4200:options.welcome?17500:14000;
    if(this.colour && this.cutoff!==cutoff){
      this.colour.frequency.setTargetAtTime(cutoff,this.ctx.currentTime,1.35);
      this.cutoff=cutoff;
    }
    this.volume(Math.pow(prefs.musicVolume / 100, 1.12) * focus * (options.listening ? .14 : 1) * (house==='dog'?.78:1));
    // Follow external playback without opening a new track over it.
    if(options.playbackPending||options.listening){
      if(this.pending)this.cancelPending();
      return;
    }
    if (now < this.retryAt) return;
    if(this.parked){
      const clip=this.parked;
      if(house===clip.house&&(state.pet.breed===clip.breed||house==='dog')&&(!options.welcome||options.previewTrack===clip.id)){
        this.reselect=false;
        if(!this.pending)this.start(clip.id,.72,clip);
        return;
      }
      this.clearParked();
    }
    const scene = this.scene?.until > now && !sleep ? this.scene.id : '';
    const id = scene || actor?.action;
    const voice = this.playing;
    const t = this.ctx.currentTime;
    const ending = voice && voice.ends - t <= 4.5;
    const audition=options.welcome && Object.hasOwn(tracks,options.previewTrack) ? options.previewTrack : null;
    const choice = audition || this.cue?.id || chooseTrack(state,id,{
      previous: ending ? voice.id : null, visitor: scene === 'visitor', weather,house,hour:options.hour,
      birthday:!!options.birthday, recent:ending?this.recent:[]
    });
    if (this.pending === choice) return;
    if (this.pending)this.cancelPending(choice);
    const lullaby = lullabies.has(voice?.id);
    const switchWeather=this.weather!==weather;
    this.weather=weather;
    const immediate = audition || (this.cue && (!voice || t - voice.started > 18)) ||
      (sleep && !lullaby && !weather && house!=='dog') || switchWeather || (options.birthday&&choice==='candle') || this.reselect || (lullaby && id === 'wake');
    this.reselect = false;
    const newMood=house!=='dog'&&(state.sick||state.doze||state.stats?.mood<32);
    const request=immediate||(voice&&t-voice.started>18&&(scene||newMood));
    if (!voice || ending || (choice !== voice.id && request)) {
      this.start(choice, voice ? (audition?1.23:3.88) : 2.35);
    }
  }
}
