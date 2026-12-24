// A single local mixer per surface. An explicit interaction unlocks audio
// on touch devices. No audio element, download, timer or autoplay on launch.
export const voices = {
  siamese: { calls: ['mew', 'plead', 'hello', 'chirp'], pitch: 1.08, chance: 0.72, purr: 1.03 },
  british: { calls: ['mellow', 'chirp', 'mew'], pitch: 0.88, chance: 0.19, purr: 0.89 },
  orange: { calls: ['chirp', 'mellow', 'hello'], pitch: 0.93, chance: 0.35, purr: 0.96 },
  american: { calls: ['pip', 'mew', 'chirp'], pitch: 1.14, chance: 0.5, purr: 1.11 },
  husky: { calls: ['talk', 'ruff', 'double'], pitch: 0.92, chance: 0.48 },
  golden: { calls: ['ruff', 'woof', 'double'], pitch: 0.84, chance: 0.34 }
};
const foley = {
  feed: ['crunch', 0.35, 0.32], water: ['lap', 0.32, 0.35], shake: ['shake', 0.19, 0.23],
  dance: ['taps', 0.14, 0.4], hop: ['land', 0.63, 0.27], pounce: ['land', 0.7, 0.31],
  blanket: ['tuck', 0, 0.19], dig: ['taps', 0.36, 0.25], sneeze: ['huff', 0.51, 0.12]
};
export const soundNames = [...new Set([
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
    this.cache = new Map();
    this.volume = 0;
    this.nextAuto = 0;
    this.nextCue = 0;
    this.epoch = 0;
  }
  configure(prefs, quiet = false) {
    this.prefs = prefs;
    this.volume = prefs.sound && !quiet ? Math.pow(prefs.volume / 100, 1.28) : 0;
    if (!this.volume || (!prefs.purr && this.clip === 'purr')) this.stop();
    if (this.master) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.055);
  }
  unlock() {
    if (!this.volume || !globalThis.AudioContext) return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);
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
    if (this.clip !== 'purr' || !this.source || this.ctx.state !== 'running') return 0;
    const time = this.ctx.currentTime - this.purrStart;
    return Math.max(0, Math.min(1, time / 0.81, (this.purrLength - time) / 1.54)) *
      (0.84 - 0.16 * Math.cos(time * 2.14));
  }
  stop() {
    this.epoch++;
    this.clip = null;
    if (!this.source) return;
    const t = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(t);
    this.gain.gain.setTargetAtTime(0, t, 0.058);
    this.source.stop(t + 0.29);
    this.source = null;
  }
  async play(event, state, opts = {}) {
    const now = Date.now();
    const id = event.actionId, user = event.directed || ['ui','command','preview'].includes(event.source);
    if (!this.volume || !this.ctx || this.ctx.state !== 'running' || !state?.pet) return false;
    if (!opts.preview && (state.preferences?.quiet || event.vitals?.quiet || opts.busy)) return false;
    if (this.clip === 'purr' && ['pat','pet','nuzzle'].includes(id) && !opts.preview &&
        !['dodge', 'dislike'].includes(event.touch?.style)) return false;
    if (id === 'purr' && this.clip === 'purr' && this.source) return true;
    if (this.clip && !['idle','sit','lie','loaf','chin_rest','gaze','slow_blink'].includes(id)) this.stop();
    if (!opts.preview && (now < this.nextCue && id !== 'purr' || (!user &&
        (now < this.nextAuto || !this.prefs.autoVoice || Math.random() >= (voices[state.pet.breed]?.chance || 0)))))
      return false;
    const cue = opts.cue || chooseSound(event, state, Math.random, this.previous);
    if (!cue || (cue.clip === 'purr' && !this.prefs.purr)) return false;
    this.stop();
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
        const fade = Math.max(0, Math.min(1, x / 0.81, (dur - x) / 1.54));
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
