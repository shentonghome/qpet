// Local instrumental recordings. Automatic choices depend on the companion,
// then on the current scene. A short gesture never restarts the player.
export const tracks = Object.freeze({
  court: '金色庭院', lake: '湖畔来信', meadow: '追着风跑', pudding: '布丁圆舞曲', pillow: '小窝月光',
  veranda: '檐下的午后', windpath: '追风的小路', lantern: '窗边的流萤'
});
const home = {
  siamese: ['court','pudding','lake'], british: ['lake','court','pillow'],
  orange: ['lake','pudding','court'], american: ['meadow','pudding','lake'],
  husky: ['meadow','lake','court'], golden: ['lake','meadow','pudding']
};
const playful = new Set(['play','tease','invite','pounce','dance','hop','stalk','play_bow','dig','run','bat_ball','pom','duck','hide_box','glass_pair']);
const chasing = new Set(['bat_ball','pom','duck','hide_box','glass_single','glass_pair','glass_high','stroll']);
const close = new Set(['nose_touch','peekaboo','nuzzle','gaze','rub','welcome_wag','flex_paw']);
const restful = new Set(['lie','loaf','loaf_paws','belly_sun','company','sunbathe','chin_rest','curl','yawn']);
export function chooseTrack(state, action, { previous, hour = new Date().getHours(), visitor = false } = {}) {
  const { pet, stats = {} } = state;
  const alternate = (a,b) => previous === a ? b : a;
  if (state.sleeping || state.doze || action === 'sleep') {
    return state.sleepStyle || state.blanket || state.doze ? alternate('lantern','pillow') : alternate('pillow','lantern');
  }
  if (state.sick || stats.mood < 32 || stats.energy < 19 || state.intent?.type === 'comfort_owner')
    return alternate('lake','veranda');
  if (chasing.has(action)) return alternate('windpath',pet.personality==='lazy'?'pudding':'meadow');
  if (playful.has(action) || visitor)
    return alternate(pet.personality === 'lazy' && action !== 'dance' ? 'pudding' : 'meadow','windpath');
  if (close.has(action) || action === 'pet' || action === 'pat') return alternate('pudding','veranda');
  if (hour >= 21 || hour < 7) return alternate('pillow','lantern');
  if (restful.has(action)) return alternate('veranda',pet.breed === 'siamese' ? 'court' : 'lake');
  const choices = home[pet.breed] || home.golden;
  const playfulMood = stats.mood > 84 && stats.energy > 50;
  const first = playfulMood ? (['lively','goofy','mischievous'].includes(pet.personality)
    ? 'meadow' : 'pudding') : choices[0];
  return previous !== first ? first : choices.find(id => id !== previous);
}

// Use the audio hardware clock to fade two actual recordings over one another.
// Keep at most the playing buffer and one incoming buffer, including on Android.
export class MusicDirector {
  constructor() {
    this.serial = 0;
    this.playing = null;
    this.tails = new Set();
    this.nextCheck = 0;
    this.retryAt = 0;
  }
  attach(ctx) {
    if (this.ctx === ctx) return;
    this.ctx = ctx;
    this.mix = ctx.createGain();
    this.mix.gain.value = 0;
    this.mix.connect(ctx.destination);
  }
  configure(prefs, quiet) {
    this.prefs = prefs;
    this.quiet = quiet;
    this.nextCheck = 0;
    if (quiet || !prefs.music || !prefs.musicVolume) this.stop();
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
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(t);
    else {
      const value = gain.value;
      gain.cancelScheduledValues(t);
      gain.setValueAtTime(value,t);
    }
    gain.linearRampToValueAtTime(0, t + seconds);
    voice.source.stop(t + seconds + 0.02);
    this.tails.add(voice);
  }
  stop() {
    this.cue = null;
    this.serial++;
    this.pending = null;
    if (!this.ctx) return;
    if (this.playing) this.fade(this.playing, 0.29);
    for (const voice of this.tails) this.fade(voice, 0.22);
    this.playing = null;
    this.level = null;
    this.scene = null;
  }
  volume(level) {
    if (this.level === level) return;
    const t = this.ctx.currentTime;
    this.mix.gain.setTargetAtTime(level, t, level < (this.level || 0) ? 0.115 : 0.56);
    this.level = level;
  }
  async start(id, fadeSeconds = 2.55) {
    if (!this.ctx || this.ctx.state !== 'running' || !Object.hasOwn(tracks,id)) return false;
    const serial = ++this.serial;
    this.pending = id;
    try {
      const ctx = this.ctx;
      const response = await fetch(new URL('../assets/music/' + id + '.mp3', import.meta.url));
      if (!response.ok || serial !== this.serial) return false;
      const data = await response.arrayBuffer();
      if (serial !== this.serial) return false;
      const buffer = await ctx.decodeAudioData(data);
      if (serial !== this.serial || this.quiet || ctx.state !== 'running') return false;
      const t = ctx.currentTime;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      const voice = { source, gain, id, started:t, ends:t + buffer.duration };
      source.connect(gain).connect(this.mix);
      source.onended = () => {
        if (this.playing === voice) this.playing = null;
        this.tails.delete(voice);
        gain.disconnect();
        source.disconnect();
      };
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(1, t + fadeSeconds);
      source.start(t);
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
    if (!this.ctx || !state?.pet || this.ctx.state !== 'running') return;
    const now = Date.now();
    if (now < this.nextCheck) return;
    this.nextCheck = now + 300;
    const prefs = this.prefs;
    const sleep = state.sleeping;
    const idle = this.lastInput && now - this.lastInput > 180000;
    if (sleep || this.cue?.until <= now || this.cue?.breed !== state.pet.breed) this.cue = null;
    if (!prefs.music || !prefs.musicVolume || this.quiet || options.night || state.preferences?.quiet ||
        (idle && !options.welcome)) {
      if (this.playing || this.pending) this.stop();
      return;
    }
    const focus = options.duck ? 0.2 : options.busy ? 0.4 : sleep ? 0.53 : 1;
    this.volume(Math.pow(prefs.musicVolume / 100, 1.12) * focus);
    if (now < this.retryAt) return;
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
    const ending = voice && voice.ends - t <= 3.3;
    const audition=options.welcome && Object.hasOwn(tracks,options.previewTrack) ? options.previewTrack : null;
    const choice = audition || this.cue?.id || chooseTrack(state,id,{
      previous: ending ? voice.id : null, visitor: scene === 'visitor'
    });
    if (this.pending === choice) return;
    if (this.pending) { this.serial++; this.pending = null; }
    const lullaby = voice?.id === 'pillow' || voice?.id === 'lantern';
    const immediate = audition || (this.cue && (!voice || t - voice.started > 18)) ||
      (sleep && !lullaby) || this.reselect || (lullaby && id === 'wake');
    this.reselect = false;
    if (!voice || ending || (choice !== voice.id && (immediate ||
        (t - voice.started > 18 && (scene || state.sick || state.doze || state.stats?.mood < 32))))) {
      this.start(choice, voice ? 2.7 : 1.6);
    }
  }
}
