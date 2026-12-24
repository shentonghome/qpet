import { touchdown } from './flight.js';
import { hold } from './music.js';

// The mixer pre-schedules the next breath. Each source has a short overlap
// with its predecessor, so even a slightly irregular recording can rest.
export class BedPlayer {
  constructor(mixer) {
    this.mixer=mixer;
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
        this.bus.connect(this.mixer.master);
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
      if(!--bus.activeSources&&this.bus!==bus)bus.disconnect();
    };
    source.start(at,offset);
    source.stop(end);
    this.next=end-xfade;
  }
  stop(fade=2.6) {
    if(!this.clip)return;
    this.clip=null;
    this.version++;
    this.data=null;
    if(!this.bus)return;
    const t=this.mixer.ctx.currentTime;
    const gain=this.bus.gain;
    hold(gain,t);
    gain.linearRampToValueAtTime(0,t+fade);
    for(const node of this.nodes)node.stop(t+fade+.02);
    this.nodes.clear();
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
export function eventCue(kind,t,dog) {
  if(kind==='ufo'){
    // The pop in the recording meets the instant the pet disappears.
    if(t>=1.02 && t<1.38)return {clip:'saucer',rate:.824,level:.38};
    if(t>=touchdown && t<touchdown+.24)return {clip:dog?'paw_dog':'paw_soft',rate:.91,level:.4};
  }
  if(kind==='bubble' && t>=4.04 && t<4.31)return {clip:'bubble',level:.36,rate:1.08};
  return null;
}
