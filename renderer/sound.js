import { BedPlayer, restful, eventCue, doveBuffer } from './ambience.js';
import { MusicDirector, hold } from './music.js';
import { MotionCues, motionClips } from './motionAudio.js';
import { WorldSound } from './worldSound.js';
import { Surroundings } from './surroundings.js';
import { visitors } from './gardenSounds.js';
import { loadPaws } from './pawSounds.js';
import { loadDoves, dovePosition, doveTakes, followDove } from './doveSounds.js';

import { voices, vocalCue, CallHistory } from './voices.js';
import { effectsGain, detailGain, callGain, outputBus, purrBus, purrGain } from './mix.js';
export {voices};

// The bird can keep flapping while the cat turns to look at the player.
const windowDove=Object.freeze({kind:'dove',visitor:true});
const voiceDetails=new Set(['huff','dreamcat','dreamdog','dove-coo']);
const amount=(prefs,key)=>Math.min(100,Math.max(0,prefs?.[key]??100))*.01;

// A single local mixer per surface. Touch devices unlock it on interaction.
const foley = {
  shake: ['shake', 0.19, 0.23],
  blanket: ['tuck', 0, 0.19], sneeze: ['huff', 0.51, 0.12]
};
export const soundNames = [...new Set([
  ...motionClips, 'taps', 'firewood','rainroom','saucer','dreamcat','dreamdog','lip','bubble','growl', 'hiss',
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
    this.effectsEpoch = 0;
  }
  configure(prefs, quiet = false, docked=false, floating=false) {
    const pauseScore=!!(prefs.music&&(prefs.muted||floating&&prefs.floatingMusic!==true));
    const unmuting=this.prefs?.muted&&!prefs.muted;
    if(prefs.muted||floating)prefs={...prefs,
      music:!prefs.muted&&prefs.music&&(!floating||prefs.floatingMusic===true),
      sound:!prefs.muted&&prefs.sound&&(!floating||prefs.floatingSound!==false)};
    const oldLevel=this.volume, oldPurr=this.prefs&&purrGain(this.prefs);
    if(floating&&!this.floating){
      this.worldSounds?.stop();
      this.worldSounds=null;
      for(const cue of this.cues)if(cue.owner===windowDove)this.fadeCue(cue);
      this.trimCache(12);
    }
    if(!floating)this.waitForMedia=false;
    else if(!this.floating||this.quiet)this.waitForMedia=!!(prefs.systemEvents&&prefs.listenAlong);
    this.floating=floating;
    this.prefs = prefs;
    this.quiet = quiet || docked;
    this.music.configure(prefs, quiet, docked, pauseScore);
    this.volume = prefs.sound && !this.quiet ? Math.pow(prefs.volume / 100, 1.28) : 0;
    // On a muted cold start pointerdown saw the previous preference. Use
    // this same tap to open the mixer once the saved update is delivered.
    if(unmuting&&globalThis.navigator?.userActivation?.isActive)this.unlock();
    if (!this.volume) this.stop(true);
    else if(!floating&&typeof document!=='undefined'){
      loadPaws();
      if(prefs.voice&&prefs.autoVoice)loadDoves();
    }
    this.levels();
    if(!prefs.ambiance||!prefs.ambianceVolume||this.quiet)this.room.stop();
    if(floating||this.quiet||!prefs.ambiance||!prefs.ambianceVolume)this.leaveGarden(.22);
    const purr=purrGain(prefs);
    if(this.purrBus&&oldPurr!==purr)this.purrBus.gain.setTargetAtTime(purr,this.ctx.currentTime,.23);
    if(!prefs.voice||!purr||!this.volume)this.breath.stop();
    if (prefs.voice===false || (!purr && this.clip === 'purr')) this.stopVoice();
    for (const cue of this.cues) {
      if ((!prefs.chimes && cue.bell) || ((!prefs.voice||!prefs.autoVoice) && cue.clip === 'dove-coo')) this.fadeCue(cue);
    }
    if (this.master&&oldLevel!==this.volume){
      const at=this.ctx.currentTime,gain=this.master.gain;
      hold(gain,at);
      gain.linearRampToValueAtTime(effectsGain(this.volume),at+(this.volume?oldLevel?.11:.28:.115));
    }

    // A parked surface stops drawing. Give existing tails and the dock ramp
    // time to finish without keeping an audio output open indefinitely.
    if(floating&&this.quiet){
      if(this.ctx?.state==='running'&&!this.idleTimer)
        this.idleTimer=setTimeout(()=>{this.idleTimer=null;this.rest();},3400);
    }else{
      clearTimeout(this.idleTimer);
      this.idleTimer=null;
      if(!floating&&!this.quiet&&(this.volume||prefs.music&&prefs.musicVolume))this.wake();
    }
  }
  levels(){
    if(!this.ctx)return;
    for(const key of ['effect','voice','ambiance']){
      const bus=this[key+'Bus'];
      if(!bus)continue;
      const muted=key==='voice'&&this.prefs.voice===false||key==='ambiance'&&!this.prefs.ambiance;
      const value=muted?0:amount(this.prefs,key+'Volume');
      if(bus.level===value)continue;
      if(bus.level==null)bus.gain.value=value;
      else{
        hold(bus.gain,this.ctx.currentTime);
        bus.gain.setTargetAtTime(value,this.ctx.currentTime,.092);
      }
      bus.level=value;
    }
  }
  leaveGarden(fade=.55){
    if(!this.garden)return;
    this.garden.stop(fade);this.garden=null;
  }
  surroundings(house,weather,dt){
    this.inWorld=!!house;
    const action=house?.actor?.layer?.base||house?.actor?.action;
    const cozy=!!(house?.world&&this.prefs?.autoVoice&&restful.has(action)&&
      !house.walk?.moving&&!house.tools?.open&&!house.actor.carried&&!this.floating&&!this.quiet&&
      (house.world.warmth>.29||house.walk?.perch||house.actor.mods?.sleeping));
    if(!cozy)this.settled=0;
    else this.settled=(this.settled||0)+Math.min(.25,Math.max(0,dt||0));
    // A small warm spell after settling, with a long quiet space before
    // the next one. The owner's continuous purr timer stays independent.
    const resting=this.settled%149;
    const distance=house?.world?.range||4;
    this.housePurr=cozy&&resting>3.64&&resting<31.2?
      .63/(1+.047*Math.max(0,distance-4)**2):0;
    if(this.housePurr<.035)this.housePurr=0;
    if(house)this.room.stop(.52);
    if(!house||this.sceneMuted||!this.volume||this.floating||this.quiet||!this.master||
        !this.prefs.ambiance||!this.prefs.ambianceVolume||this.ctx?.state!=='running'){
      this.leaveGarden();
      return;
    }
    this.garden??=new Surroundings(this);
    this.garden.update(house,weather||{},dt);
  }
  // Only resume a suspension requested by this mixer. OS focus loss or an
  // initial autoplay block must still wait for a real user interaction.
  rest(){
    const ctx=this.ctx;
    if(!this.floating||this.napping||this.waking||ctx?.state!=='running'||!ctx.suspend)return;
    this.napping=true;
    this.idleAt=null;
    this.cache.clear();
    ctx.suspend().catch(()=>{this.napping=false;});
  }
  wake(){
    this.idleAt=null;
    if(!this.napping||this.quiet)return this.waking;
    this.napping=false;
    this.waking=this.ctx.resume().catch(()=>{}).finally(()=>{this.waking=null;});
    return this.waking;
  }
  checkIdle(){
    if(!this.floating||this.ctx?.state!=='running'||this.napping||this.waking)return;
    if(this.clip||this.cues.size||this.room.clip||this.breath.clip||
        this.music.playing||this.music.pending||this.music.tails.size){
      this.idleAt=null;
      return;
    }
    this.idleAt??=this.ctx.currentTime+16;
    if(this.ctx.currentTime>=this.idleAt)this.rest();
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
        for(const key of ['voiceBus','effectBus','ambianceBus']){
          this[key]=this.ctx.createGain();this[key].connect(this.master);
        }
        this.levels();
        this.master.connect(mix);
        this.music.attach(this.ctx,mix);
      }
      if (!this.wake()&&this.ctx.state==='suspended') this.ctx.resume().catch(() => {});
    } catch { /* Audio is optional on devices without an output route. */ }
  }
  trimCache(limit=this.floating?12:32) {
    while(this.cache.size>limit)this.cache.delete(this.cache.keys().next().value);
  }
  async buffer(name) {
    if (!this.ctx || !soundNames.includes(name)) return null;
    if (!this.cache.has(name)) {
      const url = new URL('../assets/sounds/' + name + '.mp3', import.meta.url);
      const data = fetch(url).then((r) => {
        if (!r.ok) throw Error('Missing local sound ' + name);
        return r.arrayBuffer();
      }).then((bytes) => this.ctx.decodeAudioData(bytes)).catch(() => {
        if(this.cache.get(name)===data)this.cache.delete(name);
        return null;
      });
      this.cache.set(name, data);
      this.trimCache();
    }else{
      const hit=this.cache.get(name);
      this.cache.delete(name);
      this.cache.set(name,hit);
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
  stop(silence=false) {
    this.effectsEpoch++;
    this.leaveGarden(silence?.11:.182);
    this.worldSounds?.stop();
    this.breath.stop(silence?.11:undefined);
    this.room.stop(silence?.11:undefined);
    this.special=null;
    this.motion = null;
    this.stopVoice(silence);
    for (const cue of this.cues) this.fadeCue(cue,silence);
  }
  stopVoice(silence=false) {
    this.epoch++;
    const length=silence?.11:this.clip==='purr'?2.76:.28;
    this.clip = null;
    if (!this.source) return;
    const t = this.ctx.currentTime;
    hold(this.gain.gain,t);
    this.gain.gain.linearRampToValueAtTime(0,t+length);
    this.source.stop(t+length+.02);
    this.source = null;
  }
  fadeCue(cue,silence=false) {
    if (!this.cues.delete(cue)) return;
    const t = this.ctx.currentTime;
    hold(cue.gain.gain,t);
    const length = cue.owner?.kind === 'dove' ? .075 : silence ? .11 : cue.owner?.visitor ? .55 : .18;
    cue.gain.gain.linearRampToValueAtTime(0,t+length);
    cue.source.stop(t+length+.02);
  }
  async effect(cue, motion, owner=null) {
    if(this.sceneQuiet||!this.detailLevel(cue.clip))return;
    const epoch=this.effectsEpoch;
    if (this.volume&&(this.napping||this.waking))await this.wake();
    if (!this.volume || !this.ctx || this.ctx.state !== 'running') return;
    const data = await this.buffer(cue.clip);
    if (!data || epoch!==this.effectsEpoch || (owner?owner!==this.special:motion!==this.motion) || !this.volume || this.ctx.state !== 'running') return;
    this.startEffect(cue, data, owner);
  }
  // Ground contacts must not restart the minutes-long voice cooldown,
  // interrupt a chirp or duck the music on every single paw.
  foley(kind,opts) {
    if(this.floating||!this.volume||this.quiet||this.sceneQuiet||this.ctx?.state!=='running'||!this.master)return false;
    if(visitors.has(kind)){
      if(this.sceneMuted||!this.prefs.ambiance||!this.prefs.ambianceVolume)return false;
      this.garden??=new Surroundings(this);
      return this.garden.cue(kind,opts);
    }
    if(kind==='dove-coo'||kind==='dove-wings')
      return this.doveCue(kind==='dove-coo'?'coo':'wings',windowDove,opts);
    if(!amount(this.prefs,'effectVolume'))return false;
    if(kind==='bite'||kind==='lap'){
      this.effect({clip:kind==='bite'?'crunch':'lap',level:kind==='bite'?.28:.31,
        rate:(opts?.dog?.96:1.05)+.032*(opts?.beat%3||0)},this.motion);
      return true;
    }
    try {
      this.worldSounds??=new WorldSound(this.ctx,this.effectBus||this.master);
      return this.worldSounds.play(kind,opts);
    } catch { return false; }
  }
  doveCue(kind, owner=null, opts={}) {
    if (!this.volume || this.quiet || this.sceneMuted || this.ctx?.state !== 'running') return false;
    if (kind !== 'coo' && kind !== 'wings') return false;
    if (kind === 'coo' && (!this.prefs.voice||!this.prefs.autoVoice)) return false;
    const clip = 'dove-' + kind;
    if(owner===windowDove){
      // The world offers a second call after about eleven seconds. Leave
      // some visits quiet and never replay a missed response on resume.
      if(kind==='wings')this.sillCall=null;
      else{
        const gap=this.ctx.currentTime-this.sillCall;
        if(this.sillCall!=null&&gap>6&&gap<21&&Math.random()<.43)return false;
        this.sillCall=this.ctx.currentTime;
      }
    }
    // Cancel a call even when the player has turned wing effects down to zero.
    for(const cue of this.cues)if(cue.clip==='dove-coo')this.fadeCue(cue);
    if(!this.detailLevel(clip))return false;
    const coo=kind==='coo';
    const take=coo?(this.lastDove===undefined?Math.floor(Math.random()*doveTakes):
      (this.lastDove+1+Math.floor(Math.random()*(doveTakes-1)))%doveTakes):0;
    const key=clip+take;
    if (!this.cache.has(key)) {
      const data=doveBuffer(this.ctx,kind,take);
      if(!data)return false;
      this.cache.set(key,data);
      this.trimCache();
    }
    if(coo)this.lastDove=take;
    const position=dovePosition(opts);
    const follow=opts.follow||(owner?.obj?.soundPosition?()=>owner.obj.soundPosition:null);
    this.startEffect({clip,level:coo?.151:.18,rate:coo?1:.976+Math.random()*.048,position,follow},
      this.cache.get(key),owner);
    return true;
  }
  detailLevel(clip){
    return amount(this.prefs,voiceDetails.has(clip)?'voiceVolume':'effectVolume');
  }
  startEffect(cue, data, owner) {
    if(!this.detailLevel(cue.clip))return;
    const bell = ['chime','jingle','tinkle'].includes(cue.clip);
    if (bell && !this.prefs.chimes) return;
    if (this.cues.size >= 3) this.fadeCue(this.cues.values().next().value);
    const ctx = this.ctx;
    const gain = ctx.createGain(), source = ctx.createBufferSource();
    const playing = {gain, source, bell, clip:cue.clip, owner};
    gain.gain.value = cue.level*detailGain(cue.clip);
    source.buffer = data;
    source.playbackRate.value = cue.rate;
    let tail=source.connect(gain);
    if(cue.position){
      playing.base=gain.gain.value;
      playing.follow=cue.follow;
      playing.nextPosition=ctx.currentTime+.065;
      gain.gain.value=playing.base*cue.position.gain;
      if(ctx.createBiquadFilter&&(cue.follow||cue.position.cutoff<8500)){
        const filter=playing.filter=ctx.createBiquadFilter();
        filter.type='lowpass';
        filter.frequency.value=cue.position.cutoff;
        filter.Q.value=-3;
        tail=tail.connect(filter);
      }
      if(ctx.createStereoPanner&&(cue.follow||cue.position.pan)){
        const pan=playing.pan=ctx.createStereoPanner();
        pan.pan.value=cue.position.pan;
        tail=tail.connect(pan);
      }
    }
    tail.connect((voiceDetails.has(cue.clip)?this.voiceBus:this.effectBus)||this.master);
    source.onended = () => {
      this.cues.delete(playing);
      source.disconnect();
      gain.disconnect();
      playing.filter?.disconnect();
      playing.pan?.disconnect();
    };
    this.cues.add(playing);
    source.start();
    if(!cue.position)this.nextAuto = Date.now() + (180 + Math.random()*240)*1000;
  }
  // Register the clip once. Short sounds are attached to visible contacts
  // in sample(), independently of a continuing purr or a spoken reaction.
  begin(event, state, { direct, busy = false, night = false } = {}) {
    const id = event.actionId;
    this.music.activity(id, direct);
    if(event.source==='birthday')this.partyUntil=Date.now()+14500;
    this.motion = null;
    for (const cue of this.cues) if(!cue.owner)this.fadeCue(cue);
    if (!this.volume || night || this.sceneQuiet || (this.ctx?.state !== 'running'&&!this.napping&&!this.waking) || state.preferences?.quiet ||
        event.vitals?.quiet || id === 'sleep' || (state.sleeping && !['pet','pat','wake'].includes(id))) {
      if (id === 'sleep' || event.vitals?.quiet) this.stopVoice();
      return;
    }
    if (!direct && (night || busy || this.waitForMedia || !this.prefs.autoVoice || Date.now() < this.nextAuto ||
        Math.random() >= (voices[state.pet.breed]?.chance || 0))) return;
    if (id==='keyboard')this.buffer('keytap');
    if (id==='sharpen_claws')this.buffer('sisal');
    const dog = !voices[state.pet.breed]?.purr;
    this.motion = new MotionCues(event,dog,direct);
    if (['feed','water','hop','pounce','tease','play','dance','meow','bark','howl','hiss','growl','yawn','talk_back','pom','bat_ball','duck'].includes(id))
      this.stopVoice();
    if (id === 'feed' || id === 'water') this.buffer(id === 'feed' ? 'crunch' : 'lap');
    if (['pet','pat','nuzzle','shake','sneeze','nose_touch','welcome_wag',
         'rub','twice_rub','knead'].includes(id) && !event.need)
      this.play({...event, directed:true},state);
  }
  scene(actor,state,opts) {
    const direct=opts.feature?.preview;
    const quiet=!!(opts.night||state.preferences?.quiet);
    if(quiet&&!this.sceneQuiet){
      this.stop(true);
      this.music.nextCheck=0;
    }
    this.sceneQuiet=quiet;
    this.waitForMedia=this.floating&&(opts.playbackPending||opts.listening);
    if(this.napping){
      if(this.quiet||opts.night||state.preferences?.quiet||this.waitForMedia)return;
      const welcome=direct||(!opts.busy&&this.prefs.autoVoice);
      const v=this.prefs;
      const weather=v.ambiance&&v.ambianceVolume&&opts.weather&&(opts.immersive||opts.weatherBrief);
      const purr=opts.purr&&v.voice&&purrGain(v)&&voices[state.pet.breed]?.purr&&!state.sick&&
        restful.has(actor.layer?.base||actor.action);
      const visitor=welcome&&(opts.feature?.visitor||actor.dream&&v.voice);
      // Dragging the native edge handle need not produce any DOM input.
      // Resume an interrupted score on the next clear frame. A quiet pet
      // with no score or audible gesture leaves the output asleep.
      const score=this.music.parked&&v.music&&v.musicVolume&&!this.music.idle(Date.now(),opts);
      if(score||this.volume&&(weather||purr||visitor))this.wake();
      return;
    }
    const silent=this.quiet||!this.volume||opts.night||state.preferences?.quiet||this.ctx?.state!=='running';
    this.sceneMuted=silent;
    if(silent){this.worldSounds?.stop();this.leaveGarden(.182);}
    else for(const cue of this.cues)if(cue.follow)followDove(cue,this.ctx.currentTime);
    const dream=actor.dream;
    const dog=!voices[state.pet.breed]?.purr;
    const v=this.prefs;
    const purring=!!((opts.purr||this.housePurr)&&!dog&&!silent&&purrGain(v)&&v.voice&&!state.sick&&restful.has(actor.layer?.base||actor.action));
    if(purring && this.clip==='purr')this.stopVoice();
    const intensity=this.housePurr&&!opts.purr?Math.round(this.housePurr*20)/20:.79;
    this.breath.update(purring?'purr':null, intensity,voices[state.pet.breed]?.purr);
    const duck=!!(this.clip||this.cues.size);
    const room=(!silent&&!this.inWorld&&v.ambiance&&v.ambianceVolume&&opts.weather&&(opts.immersive||opts.weatherBrief))?
        (opts.weather==='rain'?'rainroom':'firewood'):null;
    this.room.update(room, (this.ambianceBus?1:v.ambianceVolume/100)*(room==='firewood'?1.53:.67)*(duck||opts.busy ? .43 : 1));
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
        // Keep this per visit even if the mixer is briefly muted and resumed.
        let visit=this.dovePlayed.get(feature);
        if(!visit){
          visit={reply:Math.random()<.43?5.02+Math.random()*.46:Infinity};
          this.dovePlayed.set(feature,visit);
        }
        const phase=flying?'wings':opts.elapsed>=visit.reply?'reply':'coo';
        const at=flying?takeoff:phase==='reply'?visit.reply:2.17;
        if(opts.elapsed>=at&&opts.elapsed-at<.35&&!visit[phase+'Played']&&!visit.wingsPlayed){
          visit[phase+'Played']=true;
          this.doveCue(flying?'wings':'coo',feature,feature.obj.soundPosition);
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
      if(cue.clip==='touchdown')this.foley('land',{dog,breed:state.pet.breed,speed:1});
      else this.effect(cue,null,feature);
    }
  }
  sample(actor,state,options={}) {
    this.scene(actor,state,options);
    this.checkIdle();
    const m = this.motion;
    if (!m || !this.volume || (this.ctx?.state !== 'running'&&!this.napping&&!this.waking)) return;
    if (m.id !== actor.action || (!m.direct && (options.busy || options.night || this.waitForMedia || !this.prefs.autoVoice))) {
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
    const dormant=this.napping||this.waking;
    if(!this.volume||this.sceneQuiet||!this.ctx||(!dormant&&this.ctx.state!=='running')||!state?.pet)return false;
    if(!user&&this.waitForMedia)return false;
    if (!opts.preview && (state?.preferences?.quiet || event.vitals?.quiet || opts.busy)) return false;
    if (this.clip === 'purr' && ['pat','pet','nuzzle'].includes(id) && !opts.preview &&
        !['dodge', 'dislike'].includes(event.touch?.style)) return false;
    if (id === 'purr' && this.clip === 'purr' && this.source) return true;
    if (!opts.preview && !opts.contact && (now < this.nextCue && id !== 'purr' || (!user &&
        (now < this.nextAuto || !this.prefs.autoVoice || Math.random() >= (voices[state.pet.breed]?.chance || 0)))))
      return false;
    const cue = opts.cue || chooseSound(event, state, Math.random, this.history);
    if (this.prefs.voice===false || !cue || (cue.clip === 'purr' && !purrGain(this.prefs))) return false;
    if(cue.clip!=='purr'&&!amount(this.prefs,'voiceVolume'))return false;
    if(dormant){
      const before=this.epoch;
      await this.wake();
      if(before!==this.epoch||!this.volume||this.ctx.state!=='running'||(!user&&this.waitForMedia))return false;
    }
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
    source.connect(gain).connect(cue.clip==='purr' ? this.purrBus : this.voiceBus||this.master);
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
