import { BedPlayer, restful, eventCue } from './ambience.js';
import { MusicDirector, hold } from './music.js';
import { MotionCues, motionClips } from './motionAudio.js';

// A single local mixer per surface. An explicit interaction unlocks audio
// on touch devices. No audio element, download, timer or autoplay on launch.
export const voices = {
  siamese: { calls: ['mew', 'plead', 'hello', 'chirp', 'bright'], pitch: 1.08, chance: 0.72, purr: 1.03 },
  british: { calls: ['mellow', 'chirp', 'mew', 'trill'], pitch: 0.88, chance: 0.19, purr: 0.89 },
  orange: { calls: ['chirp', 'mellow', 'hello', 'trill'], pitch: 0.93, chance: 0.35, purr: 0.96 },
  american: { calls: ['pip', 'mew', 'chirp', 'bright'], pitch: 1.14, chance: 0.5, purr: 1.11 },
  husky: { calls: ['talk', 'ruff', 'double', 'woop'], pitch: 0.92, chance: 0.48 },
  golden: { calls: ['ruff', 'woof', 'double', 'woop'], pitch: 0.84, chance: 0.34 },
  calico: { calls:['bright','plead','chirp','pip','trill'], pitch:1.13, chance:.82, purr:1.056 },
  tuxedo: { calls:['hello','trill','mellow','pip'], pitch:.99, chance:.37, purr:.974 },
  ragdoll: { calls:['mellow','plead','hello'], pitch:.95, chance:.26, purr:.918 },
  devon: { calls:['pip','trill','chirp','bright'], pitch:1.18, chance:.64, purr:1.087 },
  bichon: { calls:['woop','double','ruff'], pitch:1.28, chance:.56 },
  collie: { calls:['ruff','woof','woop'], pitch:1.018, chance:.35 },
  samoyed: { calls:['talk','woop','woof'], pitch:.93, chance:.42 },
  shiba: { calls:['ruff','talk','woop','double'], pitch:1.082, chance:.28 },
  yorkie: { calls:['woop','ruff','double'], pitch:1.32, chance:.62 }
};
const foley = {
  shake: ['shake', 0.19, 0.23],
  dance: ['taps', 0.14, 0.34],
  blanket: ['tuck', 0, 0.19], dig: ['taps', 0.36, 0.25], sneeze: ['huff', 0.51, 0.12]
};
export const soundNames = [...new Set([
  ...motionClips, 'firewood','rainroom','saucer','dreamcat','dreamdog','lip','bubble','growl', 'hiss',
  ...Object.values(voices).flatMap((p) => p.calls), 'howl', 'woo', 'purr', ...Object.values(foley).map((f) => f[0])
])];

export function chooseSound(event, state, random = Math.random, last) {
  const breed = state.pet.breed;
  const voice = voices[breed];
  if (!voice) return null;
  const id = event.actionId;
  const touch = event.touch;
  if (id === 'purr' && voice.purr && !state.sick)
    return { clip:'purr', rate:voice.purr, level:state.sleeping ? 0.52 : 0.69, delay:0.12, duration:10.3 };
  if (id === 'blanket' && state.blanket) return { clip: 'tuck', rate: 0.92, level: 0.19 };
  if (touch && ['dodge', 'dislike', 'highfive'].includes(touch.style)) return null;
  if (voice.purr && (id === 'pet' || (id === 'pat' && touch?.favorite) ||
      (id === 'nuzzle' && !state.sleeping)) && !state.sick) {
    const happy = touch?.favorite || touch?.part === 'chin' || touch?.style === 'cuddle';
    if (happy || state.sleeping || random() < 0.55) {
      return { clip: 'purr', rate: voice.purr, level: state.sleeping ? 0.52 : 0.69,
        delay: 0.23, duration: happy ? 9.8 : 6.5 };
    }
  }
  if (state.sleeping) return null;
  if (id === 'hiss' && voice.purr) return { clip:'hiss', rate:voice.pitch, level:0.26 };
  if (id === 'growl' && !voice.purr) return { clip:'growl', rate:voice.pitch, level:0.33 };
  if (id === 'reply') {
    const pool = voice.purr ? (breed === 'american' ? ['pip','trill','bright'] : ['trill','chirp','mew'])
      : ['woop','ruff',breed === 'husky' ? 'talk' : 'woof'];
    const choices = pool.filter(x => x !== last);
    return { clip:choices[Math.floor(random()*choices.length)] || pool[0],
      rate:voice.pitch * (0.97 + 0.07 * random()), level:voice.purr ? 0.56 : 0.38 };
  }
  if (id === 'howl' && breed === 'husky')
    return { clip: random() < 0.5 ? 'howl' : 'woo', rate: 0.91, level: 0.48, delay: 0.38 };
  if (id === 'meow' || id === 'bark' || (id === 'welcome_wag' && random() < voice.chance)) {
    const choices = voice.calls.filter((x) => x !== last);
    const clip = choices[Math.floor(random() * choices.length)] || voice.calls[0];
    const level = voice.purr ? 0.67 : 0.43;
    const kitten = state.life?.met && Date.now() - state.life.met < 7 * 86400000;
    return { clip, rate: voice.pitch * (kitten ? 1.042 : 1) * (0.96 + random() * 0.08), level, delay: 0.21 };
  }
  if (!voice.purr && ['pet', 'nose_touch'].includes(id) && random() < 0.25)
    return { clip: 'huff', rate: 0.75, level: 0.12, delay: 0.4 };
  const action = foley[id];
  if (action) return { clip: action[0], delay: action[1] * Math.min(event.dur || 1800, 5800) / 1000,
    level: action[2], rate: voice.pitch };
  return null;
}

export class PetSound {
  constructor() {
    this.music = new MusicDirector();
    this.room=new BedPlayer(this);
    this.breath=new BedPlayer(this);
    this.cues = new Set();
    this.cache = new Map();
    this.volume = 0;
    this.nextAuto = 0;
    this.nextCue = 0;
    this.epoch = 0;
  }
  configure(prefs, quiet = false, docked=false) {
    this.prefs = prefs;
    this.quiet = quiet || docked;
    this.music.configure(prefs, quiet, docked);
    this.volume = prefs.sound && !this.quiet ? Math.pow(prefs.volume / 100, 1.28) : 0;
    if (!this.volume) this.stop();
    if(!prefs.ambiance||this.quiet)this.room.stop();
    if(!prefs.voice||!prefs.purr||!prefs.purrVolume||!this.volume)this.breath.stop();
    if (prefs.voice===false || (!prefs.purr && this.clip === 'purr')) this.stopVoice();
    if (!prefs.chimes) for (const cue of this.cues) if (cue.bell) this.fadeCue(cue);
    if (this.master) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, docked?.58:.16);
  }
  unlock() {
    this.music.lastInput = Date.now();
    if (this.quiet || (!this.volume && !(this.prefs?.music && this.prefs?.musicVolume)) || !globalThis.AudioContext) return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);
        this.music.attach(this.ctx);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch { /* Audio is optional on devices without an output route. */ }
  }
  async buffer(name) {
    if (!this.ctx || !soundNames.includes(name)) return null;
    if (!this.cache.has(name)) {
      const url = new URL('../assets/sounds/' + name + '.mp3', import.meta.url);
      const data = fetch(url).then((r) => {
        if (!r.ok) throw Error('Missing local sound ' + name);
        return r.arrayBuffer();
      }).then((bytes) => this.ctx.decodeAudioData(bytes)).catch(() => {
        this.cache.delete(name);
        return null;
      });
      this.cache.set(name, data);
    }
    return this.cache.get(name);
  }
  get purrLevel() {
    if(this.breath.bus && this.ctx?.state==='running')return Math.min(1,(this.ctx.currentTime-this.breath.start)/3.3)*(.78-.21*Math.cos(this.ctx.currentTime*2.03));
    if (this.clip !== 'purr' || !this.source || this.ctx.state !== 'running') return 0;
    const time = this.ctx.currentTime - this.purrStart;
    return Math.max(0, Math.min(1, time / 2.63, (this.purrLength - time) / 3.12)) *
      (0.84 - 0.16 * Math.cos(time * 2.14));
  }
  stop() {
    this.breath.stop();
    this.room.stop();
    this.special=null;
    this.motion = null;
    this.stopVoice();
    for (const cue of this.cues) this.fadeCue(cue);
  }
  stopVoice() {
    this.epoch++;
    const length=this.clip==='purr'?2.76:.28;
    this.clip = null;
    if (!this.source) return;
    const t = this.ctx.currentTime;
    hold(this.gain.gain,t);
    this.gain.gain.linearRampToValueAtTime(0,t+length);
    this.source.stop(t+length+.02);
    this.source = null;
  }
  fadeCue(cue) {
    if (!this.cues.delete(cue)) return;
    const t = this.ctx.currentTime;
    hold(cue.gain.gain,t);
    const length=cue.owner?.visitor?.55:.18;
    cue.gain.gain.linearRampToValueAtTime(0,t+length);
    cue.source.stop(t+length+.02);
  }
  async effect(cue, motion, owner=null) {
    if (!this.volume || !this.ctx || this.ctx.state !== 'running') return;
    const data = await this.buffer(cue.clip);
    if (!data || (owner?owner!==this.special:motion!==this.motion) || !this.volume || this.ctx.state !== 'running') return;
    const bell = ['chime','jingle','tinkle'].includes(cue.clip);
    if (bell && !this.prefs.chimes) return;
    if (this.cues.size >= 3) this.fadeCue(this.cues.values().next().value);
    const ctx = this.ctx;
    const gain = ctx.createGain(), source = ctx.createBufferSource();
    const playing = {gain, source, bell, clip:cue.clip, owner};
    gain.gain.value = cue.level;
    source.buffer = data;
    source.playbackRate.value = cue.rate;
    source.connect(gain).connect(this.master);
    source.onended = () => {
      this.cues.delete(playing);
      source.disconnect();
      gain.disconnect();
    };
    this.cues.add(playing);
    source.start();
    this.nextAuto = Date.now() + (180 + Math.random()*240)*1000;
  }
  // Register the clip once. Short sounds are attached to visible contacts
  // in sample(), independently of a continuing purr or a spoken reaction.
  begin(event, state, { direct, busy = false, night = false } = {}) {
    const id = event.actionId;
    this.music.activity(id, direct);
    if(event.source==='birthday')this.partyUntil=Date.now()+14500;
    this.motion = null;
    for (const cue of this.cues) if(!cue.owner)this.fadeCue(cue);
    if (!this.volume || this.ctx?.state !== 'running' || state.preferences?.quiet ||
        event.vitals?.quiet || id === 'sleep' || (state.sleeping && !['pet','pat','wake'].includes(id))) {
      if (id === 'sleep' || event.vitals?.quiet) this.stopVoice();
      return;
    }
    if (id==='keyboard')this.buffer('keytap');
    if (id==='sharpen_claws')this.buffer('sisal');
    if (!direct && (night || busy || !this.prefs.autoVoice || Date.now() < this.nextAuto ||
        Math.random() >= (voices[state.pet.breed]?.chance || 0))) return;
    const dog = !voices[state.pet.breed]?.purr;
    this.motion = new MotionCues(event,dog,direct);
    if (['feed','water','hop','pounce','tease','play','dance','meow','bark','howl','hiss','growl','yawn','talk_back','pom','bat_ball','duck'].includes(id))
      this.stopVoice();
    if (id === 'feed' || id === 'water') this.buffer(id === 'feed' ? 'crunch' : 'lap');
    if (id === 'hop' || id === 'pounce' || id === 'pom' || id === 'bat_ball') this.buffer(dog ? 'paw_dog' : 'paw_soft');
    if (['pet','pat','nuzzle','shake','sneeze','dig','dance','nose_touch','welcome_wag'].includes(id))
      this.play({...event, directed:true},state);
  }
  scene(actor,state,opts) {
    const direct=opts.feature?.preview;
    const silent=this.quiet||!this.volume||opts.night||state.preferences?.quiet||this.ctx?.state!=='running';
    const dream=actor.dream;
    const dog=!voices[state.pet.breed]?.purr;
    const v=this.prefs;
    const purring=!!(opts.purr&&!dog&&!silent&&v.purr&&v.voice&&!state.sick&&restful.has(actor.layer?.base||actor.action));
    if(purring && this.clip==='purr')this.stopVoice();
    this.breath.update(purring?'purr':null, v.purrVolume/58,voices[state.pet.breed]?.purr);
    const duck=!!(this.clip||this.cues.size||opts.busy);
    const room=(!silent&&v.ambiance&&opts.weather&&(opts.immersive||opts.weatherBrief))?
        (opts.weather==='rain'?'rainroom':'firewood'):null;
    this.room.update(room, v.ambianceVolume/100*(room==='firewood'?1.53:.67)*(duck?.43:1));
    this.music.update(state,actor,{...opts,birthday:this.partyUntil>Date.now(), duck:duck||purring});
    const feature=!silent && (direct||(!opts.busy&&v.autoVoice)) ?
      (opts.feature?.visitor ? opts.feature : dream&&v.voice ? actor.sleepStart+'-'+dream.slot : null) : null;
    if(feature!==this.special) {
      for(const cue of this.cues)if(cue.owner)this.fadeCue(cue);
      this.special=feature;
      this.played=null;
      if(feature?.kind==='ufo')this.buffer('saucer');
    }
    if(!feature)return;
    let cue;
    if(feature.visitor) {
      if(feature.kind==='bubble'&&feature.obj?.at!==undefined)return;
      cue=eventCue(feature.kind,opts.elapsed,dog);
      if(feature.kind==='snowball'&&opts.elapsed>3.56&&opts.elapsed<3.89)cue={clip:'huff',level:.154,rate:1.13};
    }
    else if(dream?.kind!=='chase'&&dream?.t>.95&&dream.t<1.35){
      cue={clip:dream.kind==='snack'?'lip':dog?'dreamdog':'dreamcat',rate:voices[state.pet.breed].pitch,level:.35};
    }
    if(cue&&this.played!==cue.clip){
      this.played=cue.clip;
      this.effect(cue,null,feature);
    }
  }
  sample(actor,state,options={}) {
    this.scene(actor,state,options);
    const m = this.motion;
    if (!m || !this.volume || this.ctx?.state !== 'running') return;
    if (m.id !== actor.action || (!m.direct && (options.busy || options.night || !this.prefs.autoVoice))) {
      this.motion = null;
      return;
    }
    m.sample(actor,this.ctx.currentTime,this.prefs, cue => {
      if (!cue.voice) return this.effect(cue,m);
      if (this.clip === 'purr' || (cue.actionId === 'reply' && this.clip)) return;
      const event = {actionId:cue.actionId,directed:true};
      const voice = chooseSound(event,state,Math.random,this.previous);
      if (voice) this.play(event,state,{cue:{...voice, delay:0}, contact:true});
    });
  }
  async reply(actor,state) {
    if (!this.prefs?.replies || !this.volume || state.sleeping || actor?.mods?.sleeping ||
        actor?.vitals.quiet || !actor || this.clip || !['idle','sit','lie','loaf','loaf_paws','company','curl','stand','chin_rest','look','daze','sunbathe'].includes(actor.action)) return;
    const before = actor.start;
    if (await this.play({actionId:'reply', source:'ui'},state) && actor.start === before) {
      actor.chirp = { start:actor.clock(), duration:Math.min(1.08,this.source?.buffer.duration || 0.46) };
    }
  }
  async play(event, state, opts = {}) {
    const now = Date.now();
    const id = event.actionId, user = event.directed || ['ui','command','preview'].includes(event.source);
    if (this.breath.clip && ['purr','pet','pat'].includes(id))return id==='purr';
    if (!this.volume || !this.ctx || this.ctx.state !== 'running' || !state?.pet) return false;
    if (!opts.preview && (state?.preferences?.quiet || event.vitals?.quiet || opts.busy)) return false;
    if (this.clip === 'purr' && ['pat','pet','nuzzle'].includes(id) && !opts.preview &&
        !['dodge', 'dislike'].includes(event.touch?.style)) return false;
    if (id === 'purr' && this.clip === 'purr' && this.source) return true;
    if (this.clip && !['idle','sit','lie','loaf','chin_rest','gaze','slow_blink'].includes(id) && !(this.clip === 'purr' && id === 'reply')) this.stopVoice();
    if (!opts.preview && !opts.contact && (now < this.nextCue && id !== 'purr' || (!user &&
        (now < this.nextAuto || !this.prefs.autoVoice || Math.random() >= (voices[state.pet.breed]?.chance || 0)))))
      return false;
    const cue = opts.cue || chooseSound(event, state, Math.random, this.previous);
    if (this.prefs.voice===false || !cue || (cue.clip === 'purr' && !this.prefs.purr)) return false;
    this.stopVoice();
    const ticket = this.epoch;
    this.clip = cue.clip;
    const data = await this.buffer(cue.clip);
    if (!data || !this.volume || ticket !== this.epoch || this.ctx.state !== 'running') {
      if (ticket === this.epoch) this.clip = null;
      return false;
    }
    const ctx = this.ctx;
    const source = this.source = ctx.createBufferSource();
    const gain = this.gain = ctx.createGain();
    source.buffer = data;
    source.playbackRate.value = cue.rate;
    const dur = Math.min(data.duration / cue.rate, cue.duration || 12);
    const t = ctx.currentTime + (cue.delay || 0);
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, t);
    if (cue.clip === 'purr') {
      this.purrStart = t;
      this.purrLength = dur;
      // Each breath has a gentler exhale. Let the cat settle back to silence.
      for (let j = 1; j <= 48; j++) {
        const x = dur * j / 48;
        const cycle = 0.84 - 0.16 * Math.cos(x * 2.14);
        const fade = Math.max(0, Math.min(1, x / 2.63, (dur - x) / 3.12));
        gain.gain.linearRampToValueAtTime(cue.level * cycle * fade, t + x);
      }
    } else {
      gain.gain.linearRampToValueAtTime(cue.level, t + 0.024);
      gain.gain.setValueAtTime(cue.level, t + dur - 0.064);
      gain.gain.linearRampToValueAtTime(0, t + dur);
    }
    source.connect(gain).connect(this.master);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (this.source === source) this.source = this.clip = null;
    };
    source.start(t);
    source.stop(t + dur);
    this.previous = cue.clip;
    this.nextCue = now + (cue.clip === 'purr' ? 2600 : 1450);
    this.nextAuto = now + (180 + 240 * Math.random()) * 1000;
    return true;
  }
}
