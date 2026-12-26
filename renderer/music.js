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
  theme_samoyed:'第一片雪',theme_shiba:'枫叶庭院',theme_yorkie:'茶会上的蝴蝶结'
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
  const pick=(...pool)=>pool.find(id=>id!==previous&&!recent.includes(id)) || pool.find(id=>id!==previous) || pool[0];
  const sleep=state.sleeping||state.doze||action==='sleep';
  if(birthday&&!sleep&&!state.sick&&!recent.includes('candle')&&previous!=='candle')return 'candle';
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
  if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(t);
  else{
    const value=param.value;
    param.cancelScheduledValues(t);
    param.setValueAtTime(value,t);
  }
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
  configure(prefs, quiet, docked=false) {
    this.prefs = prefs;
    this.quiet = quiet;
    this.nextCheck = 0;
    if (quiet || !prefs.music || !prefs.musicVolume) this.stop(.4);
    this.dock(docked);
  }
  // Let the hardware mixer finish the ramp even while the renderer is parked.
  // A quick pull-out reverses the ramp on the same source. For a longer stay
  // keep the decoded buffer and offset, so the next frame resumes the phrase.
  dock(on) {
    if(this.docked===on)return;
    this.docked=on;
    clearTimeout(this.parkTimer);
    if(!this.gate)return;
    const t=this.ctx.currentTime, param=this.gate.gain;
    hold(param,t);
    param.linearRampToValueAtTime(on?0:1,t+(on?2.55:2.3));
    if(!on){
      this.lastInput=Date.now();
      this.nextCheck=0;
      return;
    }
    this.parkTimer=setTimeout(()=>{
      if(!this.docked)return;
      const v=this.playing;
      if(!v)return;
      const offset=this.ctx.currentTime-v.started;
      if(v.ends-this.ctx.currentTime>4.6)this.parked={id:v.id,offset,buffer:v.source.buffer,breed:this.pet};
      this.playing=null;
      v.source.stop();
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
    hold(gain,t);
    gain.linearRampToValueAtTime(0, t + seconds);
    voice.source.stop(t + seconds + 0.02);
    this.tails.add(voice);
  }
  stop(seconds=2.35) {
    this.parked=null;
    this.cue = null;
    this.serial++;
    this.pending = null;
    if (!this.ctx) return;
    if (this.playing) this.fade(this.playing,seconds);
    if(seconds<1)for(const tail of this.tails)if(tail!==this.playing)this.fade(tail,seconds);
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
  async start(id, fadeSeconds = 3.8, resume=null) {
    if (!this.ctx || this.ctx.state !== 'running' || !Object.hasOwn(tracks,id)) return false;
    const serial = ++this.serial;
    this.pending = id;
    try {
      const ctx = this.ctx;
      let buffer=resume?.buffer;
      if(!buffer){
        const response = await fetch(new URL('../assets/music/' + id + '.mp3', import.meta.url));
        if(!response.ok)throw Error('Missing local track');
        if(serial!==this.serial)return false;
        const data=await response.arrayBuffer();
        if(serial!==this.serial)return false;
        buffer=await ctx.decodeAudioData(data);
      }
      if(this.docked)return false;
      if (serial !== this.serial || this.quiet || ctx.state !== 'running') return false;
      const t = ctx.currentTime;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      const offset=resume?.offset||0;
      const voice = { source, gain, id, started:t-offset, ends:t + buffer.duration-offset };
      source.connect(gain).connect(this.mix);
      source.onended = () => {
        if (this.playing === voice) this.playing = null;
        this.tails.delete(voice);
        gain.disconnect();
        source.disconnect();
      };
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(scoreGain(id), t + fadeSeconds);
      source.start(t,offset);
      if(this.tails.size)for(const tail of this.tails)if(!tail.short){tail.short=true;this.fade(tail,.25);}
      this.recent=[id,...this.recent.filter(x=>x!==id)].slice(0,3);
      if (this.playing) this.fade(this.playing, fadeSeconds);
      this.playing = voice;
      return true;
    } catch {
      this.retryAt = Date.now() + 45000;
      return false;
    } finally {
      if (serial === this.serial) this.pending = null;
    }
  }
  update(state, actor, options = {}) {
    if (this.docked || !this.ctx || !state?.pet || this.ctx.state !== 'running') return;
    const now = Date.now();
    if (now < this.nextCheck) return;
    this.nextCheck = now + 300;
    const prefs = this.prefs;
    const sleep = state.sleeping;
    const idle = this.lastInput && now - this.lastInput > 180000;
    if (sleep || this.cue?.until <= now || this.cue?.breed !== state.pet.breed) this.cue = null;
    if (!prefs.music || !prefs.musicVolume || this.quiet || options.night || state.preferences?.quiet ||
        (idle && !options.welcome && !options.immersive)) {
      if (this.playing || this.pending || this.parked) this.stop(options.night?1.7:2.55);
      return;
    }
    const focus = this.audition ? 0 : options.duck ? 0.34 : options.busy ? 0.66 : sleep ? 0.60 : 1;
    const cutoff=sleep?2150:options.weather==='rain'?4200:options.welcome?17500:14000;
    if(this.colour && this.cutoff!==cutoff){
      this.colour.frequency.setTargetAtTime(cutoff,this.ctx.currentTime,1.35);
      this.cutoff=cutoff;
    }
    this.volume(Math.pow(prefs.musicVolume / 100, 1.12) * focus * (options.listening ? .14 : 1));
    if (now < this.retryAt) return;
    if(this.parked){
      const clip=this.parked;
      this.parked=null;
      if(state.pet.breed===clip.breed&&!options.welcome)return void this.start(clip.id,.72,clip);
    }
    if (this.pet !== state.pet.breed) {
      // The first gesture may unlock the mixer and set a scene before its
      // first frame. Only a switch away from a known pet invalidates it.
      if (this.pet) this.scene = null;
      this.pet = state.pet.breed;
      this.reselect = true;
    }
    const scene = this.scene?.until > now && !sleep ? this.scene.id : '';
    const id = scene || actor?.action;
    const voice = this.playing;
    const t = this.ctx.currentTime;
    const ending = voice && voice.ends - t <= 4.5;
    const audition=options.welcome && Object.hasOwn(tracks,options.previewTrack) ? options.previewTrack : null;
    const choice = audition || this.cue?.id || chooseTrack(state,id,{
      previous: ending ? voice.id : null, visitor: scene === 'visitor', weather:options.weather,
      birthday:!!options.birthday, recent:ending?this.recent:[]
    });
    if (this.pending === choice) return;
    if (this.pending) { this.serial++; this.pending = null; }
    const lullaby = lullabies.has(voice?.id);
    const switchWeather=this.weather!==options.weather;
    this.weather=options.weather;
    const immediate = audition || (this.cue && (!voice || t - voice.started > 18)) ||
      (sleep && !lullaby && !options.weather) || switchWeather || (options.birthday&&choice==='candle') || this.reselect || (lullaby && id === 'wake');
    this.reselect = false;
    if (!voice || ending || (choice !== voice.id && (immediate ||
        (t - voice.started > 18 && (scene || state.sick || state.doze || state.stats?.mood < 32))))) {
      this.start(choice, voice ? (audition?1.23:3.88) : 2.35);
    }
  }
}
