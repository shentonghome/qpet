import { BedPlayer, restful, eventCue, doveBuffer } from './ambience.js';
import { MusicDirector, hold } from './music.js';
import { MotionCues, motionClips } from './motionAudio.js';
import { WorldSound } from './worldSound.js';

import { voices, vocalCue, CallHistory } from './voices.js';
import { effectsGain, detailGain, callGain, outputBus, purrBus, purrGain } from './mix.js';
export {voices};

// A single local mixer per surface. Touch devices unlock it on interaction.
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
      (id === 'nuzzle' && !state.sleeping && touch?.favorite)) && !state.sick) {
    const happy = touch?.favorite || touch?.part === 'chin' || touch?.style === 'cuddle';
    if (happy || state.sleeping || random() < 0.55) {
      return { clip: 'purr', rate: voice.purr, level: state.sleeping ? 0.52 : 0.69,
        delay: 0.23, duration: happy ? 9.8 : 6.5 };
    }
  }
  if (state.sleeping) return null;
  if (id === 'hiss' && voice.purr) return { clip:'hiss', rate:voice.pitch, level:0.26 };
  if (id === 'growl' && !voice.purr) return { clip:'growl', rate:voice.pitch, level:0.33 };
  if (['meow','bark','reply','howl','talk_back','nuzzle','twice_rub'].includes(id) ||
      (['welcome_wag','nose_touch','knead','rub','pet','pat'].includes(id)&&random()<voice.chance*.7)) {
    return vocalCue(event,state,random,last);
  }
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
    this.dovePlayed = new WeakMap();
    this.history = new CallHistory();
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
    const purr=purrGain(prefs);
    if(this.purrBus)this.purrBus.gain.setTargetAtTime(purr,this.ctx.currentTime,.23);
    if(!prefs.voice||!purr||!this.volume)this.breath.stop();
    if (prefs.voice===false || (!purr && this.clip === 'purr')) this.stopVoice();
    for (const cue of this.cues) {
      if ((!prefs.chimes && cue.bell) || (prefs.voice === false && cue.clip === 'dove-coo')) this.fadeCue(cue);
    }
    if (this.master) this.master.gain.setTargetAtTime(effectsGain(this.volume), this.ctx.currentTime, docked?.58:.16);
  }
  unlock() {
    this.music.lastInput = Date.now();
    if (this.quiet || (!this.volume && !(this.prefs?.music && this.prefs?.musicVolume)) || !globalThis.AudioContext) return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain();
        this.master.gain.value = effectsGain(this.volume);
        // Share headroom between calls, purring, room tone and the score.
        const mix=outputBus(this.ctx);
        this.purrBus=purrBus(this.ctx,this.master,this.prefs);
        this.master.connect(mix);
        this.music.attach(this.ctx,mix);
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
    this.worldSounds?.stop();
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
    const length = cue.owner?.kind === 'dove' ? .075 : cue.owner?.visitor ? .55 : .18;
    cue.gain.gain.linearRampToValueAtTime(0,t+length);
    cue.source.stop(t+length+.02);
  }
  async effect(cue, motion, owner=null) {
    if (!this.volume || !this.ctx || this.ctx.state !== 'running') return;
    const data = await this.buffer(cue.clip);
    if (!data || (owner?owner!==this.special:motion!==this.motion) || !this.volume || this.ctx.state !== 'running') return;
    this.startEffect(cue, data, owner);
  }
  // Ground contacts must not restart the minutes-long voice cooldown,
  // interrupt a chirp or duck the music on every single paw.
  foley(kind,opts) {
    if(!this.volume||this.quiet||this.ctx?.state!=='running'||!this.master)return false;
    try {
      this.worldSounds??=new WorldSound(this.ctx,this.master);
      return this.worldSounds.play(kind,opts);
    } catch { return false; }
  }
  doveCue(kind, owner = null) {
    if (!this.volume || this.quiet || this.ctx?.state !== 'running') return;
    if (kind !== 'coo' && kind !== 'wings') return;
    if (kind === 'coo' && this.prefs.voice === false) return;
    if (kind === 'wings') {
      for (const cue of this.cues) if (cue.clip === 'dove-coo') this.fadeCue(cue);
    }
    const clip = 'dove-' + kind;
    if (!this.cache.has(clip)) this.cache.set(clip, doveBuffer(this.ctx, kind));
    this.startEffect({clip, level:kind === 'coo' ? .037 : .155, rate:.986 + Math.random() * .028},
      this.cache.get(clip), owner);
  }
  startEffect(cue, data, owner) {
    const bell = ['chime','jingle','tinkle'].includes(cue.clip);
    if (bell && !this.prefs.chimes) return;
    if (this.cues.size >= 3) this.fadeCue(this.cues.values().next().value);
    const ctx = this.ctx;
    const gain = ctx.createGain(), source = ctx.createBufferSource();
    const playing = {gain, source, bell, clip:cue.clip, owner};
    gain.gain.value = cue.level*detailGain(cue.clip);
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
    if (['pet','pat','nuzzle','shake','sneeze','dig','dance','nose_touch','welcome_wag',
         'rub','twice_rub','knead'].includes(id) && !event.need)
      this.play({...event, directed:true},state);
  }
  scene(actor,state,opts) {
    const direct=opts.feature?.preview;
    const silent=this.quiet||!this.volume||opts.night||state.preferences?.quiet||this.ctx?.state!=='running';
    if(silent)this.worldSounds?.stop();
    const dream=actor.dream;
    const dog=!voices[state.pet.breed]?.purr;
    const v=this.prefs;
    const purring=!!(opts.purr&&!dog&&!silent&&purrGain(v)&&v.voice&&!state.sick&&restful.has(actor.layer?.base||actor.action));
    if(purring && this.clip==='purr')this.stopVoice();
    this.breath.update(purring?'purr':null, .79,voices[state.pet.breed]?.purr);
    const duck=!!(this.clip||this.cues.size);
    const room=(!silent&&v.ambiance&&opts.weather&&(opts.immersive||opts.weatherBrief))?
        (opts.weather==='rain'?'rainroom':'firewood'):null;
    this.room.update(room, v.ambianceVolume/100*(room==='firewood'?1.53:.67)*(duck||opts.busy ? .43 : 1));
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
      if(feature.obj?.story){
        const [id,age,clip,level,rate]=feature.obj.sound||[];
        if(age>=0&&age<.36&&feature.obj.lastSound!==id&&
          !(id==='twinkle'&&!v.chimes)&&!(clip==='huff'&&!v.voice)){
          feature.obj.lastSound=id;
          this.effect({clip,level,rate,bell:clip==='tinkle'||clip==='chime'},null,feature);
        }
        return;
      }
      if (feature.kind === 'dove') {
        const takeoff = feature.obj.takeoff;
        const flying = opts.elapsed >= takeoff;
        const kind = flying ? 'wings' : 'coo';
        const age = opts.elapsed - (flying ? takeoff : 2.15);
        // Keep this per visit even if the mixer is briefly muted and resumed.
        const last = this.dovePlayed.get(feature);
        if (age >= 0 && age < .35 && last !== kind && last !== 'wings') {
          this.dovePlayed.set(feature, kind);
          this.doveCue(kind, feature);
        }
        return;
      }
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
      const event={...m.event,actionId:cue.actionId,pose:m.id,expression:actor.expression,directed:true};
      const voice=chooseSound(event,state,Math.random,this.history);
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
    if (!opts.preview && !opts.contact && (now < this.nextCue && id !== 'purr' || (!user &&
        (now < this.nextAuto || !this.prefs.autoVoice || Math.random() >= (voices[state.pet.breed]?.chance || 0)))))
      return false;
    const cue = opts.cue || chooseSound(event, state, Math.random, this.history);
    if (this.prefs.voice===false || !cue || (cue.clip === 'purr' && !purrGain(this.prefs))) return false;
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
    const t = ctx.currentTime + (opts.preview ? 0 : cue.delay || 0);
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
      const level=cue.level*callGain(cue.clip);
      gain.gain.linearRampToValueAtTime(level, t + 0.024);
      gain.gain.setValueAtTime(level, t + dur - 0.064);
      gain.gain.linearRampToValueAtTime(0, t + dur);
    }
    source.connect(gain).connect(cue.clip==='purr' ? this.purrBus : this.master);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (this.source === source) this.source = this.clip = null;
    };
    source.start(t);
    source.stop(t + dur);
    this.history.remember(cue);
    this.nextCue = now + (cue.clip === 'purr' ? 2600 : 1450);
    this.nextAuto = now + (180 + 240 * Math.random()) * 1000;
    return true;
  }
}
