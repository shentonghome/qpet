import { touchdown } from './flight.js';
import { hold } from './music.js';
import { TAU, smooth } from './math.js';

// The mixer pre-schedules the next breath. Each source has a short overlap
// with its predecessor, so even a slightly irregular recording can rest.
export class BedPlayer {
  constructor(mixer,sink) {
    this.mixer=mixer;
    this.sink=sink;
    this.nodes=new Set();
    this.version=0;
  }
  update(clip, level, rate=1) {
    const {ctx,volume}=this.mixer;
    if(!clip || !level || !volume || ctx?.state!=='running')return this.stop();
    if(clip!==this.clip) {
      this.stop();
      this.clip=clip;
      const serial=++this.version;
      this.mixer.buffer(clip).then(data=>{
        if(this.version!==serial)return;
        if(!data || ctx.state!=='running')return this.stop();
        this.bus=ctx.createGain();
        this.bus.connect(this.sink||(clip==='purr' ? this.mixer.purrBus : this.mixer.ambianceBus||this.mixer.master));
        this.bus.gain.value=0;
        this.bus.gain.linearRampToValueAtTime(this.level,ctx.currentTime+3.3);
        this.data=data;
        this.next=this.start=ctx.currentTime;
        this.cycle=0;
        this.schedule();
      });
    }
    this.rate=rate;
    if(this.level!==level) {
      this.level=level;
      if(this.bus){
        hold(this.bus.gain,ctx.currentTime);
        this.bus.gain.setTargetAtTime(level,ctx.currentTime,.59);
      }
    }
    this.schedule();
  }
  schedule() {
    const ctx=this.mixer.ctx;
    if(!this.bus || this.next>ctx.currentTime+1.58)return;
    const purr=this.clip==='purr';
    const xfade=purr?1.85:2.37;
    const at=Math.max(this.next,ctx.currentTime);
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    const bus=this.bus;
    const rate=this.rate*(purr?[1,.965,.981,1.017,.96,1.007][this.cycle++%6]:1);
    const offset=purr?.28+.09*(this.cycle%3):0;
    const end=at+(this.data.duration-offset)/rate-(purr?.5:0);
    source.buffer=this.data;
    source.playbackRate.value=rate;
    source.connect(gain).connect(bus);
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(.75,at+.5*xfade);
    gain.gain.linearRampToValueAtTime(1,at+xfade);
    gain.gain.setValueAtTime(1,end-xfade);
    gain.gain.linearRampToValueAtTime(.75,end-.5*xfade);
    gain.gain.linearRampToValueAtTime(0,end);
    this.nodes.add(source);
    bus.activeSources=(bus.activeSources||0)+1;
    source.onended=()=>{
      gain.disconnect();
      source.disconnect();
      this.nodes.delete(source);
      if(!--bus.activeSources&&this.bus!==bus){bus.disconnect();bus.drained?.();}
    };
    source.start(at,offset);
    source.stop(end);
    this.next=end-xfade;
  }
  stop(fade=2.6,drained) {
    if(!this.clip){drained?.();return;}
    this.clip=null;
    this.version++;
    this.data=null;
    if(!this.bus){drained?.();return;}
    const t=this.mixer.ctx.currentTime;
    const gain=this.bus.gain;
    hold(gain,t);
    gain.linearRampToValueAtTime(0,t+fade);
    for(const node of this.nodes)node.stop(t+fade+.02);
    this.nodes.clear();
    if(!this.bus.activeSources){this.bus.disconnect();drained?.();}
    else this.bus.drained=drained;
    this.bus=null;
  }
}

export function weatherKind(config,now=Date.now()){
  const w=config?.weatherStatus;
  if(!config?.weather?.enabled||!w?.hasData||w.error||!w.fetchedAt||
     now-w.fetchedAt>Math.max(10800000,120000*(config.weather.refreshMinutes||0)))return '';
  const condition=w.data?.condition||'';
  if(/无雨|无雪|无降水|no rain|no snow/i.test(condition))return '';
  if(/雪|snow|sleet/i.test(condition))return 'snow';
  return /雨|rain|shower|drizzle/i.test(condition)?'rain':'';
}

export const restful=new Set(['loaf','loaf_paws','sleep','curl','lie','company','chin_rest','belly_sun','sunbathe','doze']);

// One small mono buffer per cue. A single source lets the mixer fade the
// entire call immediately if the bird is startled between syllables.
export function doveBuffer(ctx, kind) {
  const rate = 24000;
  const buffer = ctx.createBuffer(1, rate * (kind === 'coo' ? 1.22 : 1), rate);
  const out = buffer.getChannelData(0);
  if (kind === 'coo') {
    // Short pickup, full rolling middle coo, softer descending answer.
    for (const [at, length, hz, dip, strength] of [
      [0, .235, 433, 19, .69], [.27, .407, 477, 29, 1], [.74, .347, 432, 46, .75]
    ]) {
      let phase = 0, breath = 0;
      const start = Math.round(at * rate);
      for (let i = 0; i < length * rate; i++) {
        const t = i / rate, u = t / length;
        const attack = smooth(0, .03, t);
        const envelope = attack * smooth(1, .47, u);
        const roll = Math.sin(TAU * (24 * t - 8 * t * t));
        breath += .13 * (Math.random() * 2 - 1 - breath);
        const pitch = hz - 68 * (1 - attack) - dip * u * u + (12 - 8 * u) * roll + 15 * breath;
        phase += TAU * pitch / rate;
        const throat = Math.sin(phase) + (.27 - .19 * u) * Math.sin(2 * phase + .6)
          + .19 * (1 - u) * Math.sin(.5 * phase);
        out[start + i] = strength * envelope * ((1 + .22 * roll) * throat + .24 * breath);
      }
    }
  } else {
    // A low rush of air on each downstroke and a lighter feather rustle
    // on the return. The strokes lose both brightness and level in flight.
    const strokes = [1, .76, .58, .35, .16];
    for (const [index, strength] of strokes.entries()) {
      let air = 0, body = 0, feather = 0;
      const start = Math.round(index * rate / 5.75); // Match the wing cycle in dove.js.
      for (let i = 0; i < .17 * rate; i++) {
        const t = i / rate;
        const down = smooth(0, .021, t) * smooth(.12, .036, t);
        const up = smooth(.077, .108, t) * smooth(.17, .113, t);
        const noise = Math.random() * 2 - 1;
        feather += .29 * (noise - feather);
        const cutoff = .095 - .061 * smooth(.012, .064, t);
        body += cutoff * (noise - air - .68 * body);
        air += cutoff * body;
        out[start + i] += strength * (down * (air + .32 * body) +
          (.09 + .1 * strength) * (down + 1.18 * up) * feather);
      }
    }
  }
  // Quiet early reflections soften the dry pulses, without a live reverb node.
  for (let i = out.length - 1; i >= 0; i--) {
    if (i >= 419) out[i] += .185 * out[i - 419];
    if (i >= 1011) out[i] += .128 * out[i - 1011];
    if (i >= 1743) out[i] += .087 * out[i - 1743];
    if (i >= 2783) out[i] += .044 * out[i - 2783];
  }
  return buffer;
}

export function eventCue(kind,t,dog) {
  if(kind==='ufo'){
    // The pop in the recording meets the instant the pet disappears.
    if(t>=1.02 && t<1.38)return {clip:'saucer',rate:.824,level:.38};
    if(t>=touchdown && t<touchdown+.24)return {clip:'touchdown'};
  }
  if(kind==='bubble' && t>=4.04 && t<4.31)return {clip:'bubble',level:.36,rate:1.08};
  return null;
}
