import {pawBuffer,takes} from './pawSounds.js';

// Props and building use small procedural cues. All paw contacts are recorded.
const rate=24000;
const levels={wood:.96,tile:1,stone:.95,grass:.72,sand:.8,fabric:.61,snow:.88,damp:.779};
const sizes={husky:.91,golden:.89,samoyed:.9,collie:.95,shiba:1.04,bichon:1.16,yorkie:1.21,
  british:.93,ragdoll:.95,devon:1.1};
// Buffer duration in seconds and nominal gain before the user's effects bus.
const clips={
  step:[.236,.039],land:[.32,.075],place:[.24,.14],build:[.39,.165],
  paint:[.22,.105],turn:[.21,.105],store:[.23,.11],finish:[.21,.12],bounce:[.36,.134],
  plant:[.26,.115],water:[.59,.135],harvest:[.32,.13],weave:[.4,.135],
  cook:[.53,.13],serve:[.28,.13],wear:[.2,.09],
  paperFly:[.46,.085],paperTap:[.216,.104],
  riverCast:[.34,.111],riverReel:[.204,.082],riverSplash:[.564,.136],
  throw:[.223,.084],disc:[.417,.097],chirpToy:[.243,.091],fetchDrop:[.261,.106]
};

function makeClip(ctx,kind,surface){
  const buffer=ctx.createBuffer(1,Math.ceil(rate*clips[kind][0]),rate);
  const samples=buffer.getChannelData(0);
  let seed=1597;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // A damped resonance with a little pitch movement on impact.
  function ring(at,length,hz,end,amp,attack=.001){
    const count=Math.floor(length*rate),start=Math.round(at*rate);
    let phase=0;
    for(let i=0;i<count&&i+start<samples.length;i++){
      const u=i/count;
      phase+=2*Math.PI/rate*(hz+(end-hz)*u);
      samples[start+i]+=amp*Math.sin(phase)*Math.min(1,i/(attack*rate))*(1-u)**4;
    }
  }
  // Two low-pass filters isolate the part of a scrape that carries through
  // phone speakers. The envelope starts and ends at zero, including grains.
  function brush(at,length,lo,hi,amp,attack=.13){
    const count=Math.floor(length*rate),start=Math.round(at*rate);
    const low=1-Math.exp(-2*Math.PI*lo/rate),high=1-Math.exp(-2*Math.PI*hi/rate);
    let a=0,b=0;
    for(let i=0;i<count&&i+start<samples.length;i++){
      const u=i/count,v=rnd()*2-1;
      a+=high*(v-a);b+=low*(v-b);
      const envelope=u<attack?u/attack:(1-u)/(1-attack);
      samples[start+i]+=amp*(a-b)*envelope*envelope;
    }
  }
  function grains(at,length,count,hz,amp){
    for(let i=0;i<count;i++){
      const t=at+length*(i+rnd())/count;
      brush(t,.006+rnd()*.015,hz*.24,hz*(.69+.47*rnd()),amp*(.3+.7*rnd()));
    }
  }
  function knock(at,hz,amp){
    brush(at,.035,320,3800,.6*amp,.05);
    ring(at,.113,hz,hz*.86,.75*amp);
    ring(at,.071,hz*2.46,hz*2.42,.4*amp);
  }
  function bowl(at,amp){
    knock(at,465,.62*amp);
    ring(at,.152,1490,1483,.42*amp);
    ring(at,.118,2471,2460,.19*amp);
  }
  switch(kind){
    case 'build':
      knock(0,371,.84);knock(.097,429,.68);knock(.231,304,1);
      brush(.202,.155,140,1900,.56,.37);break;
    case 'place':
      if(surface==='fabric'){
        brush(0,.21,220,1640,1,.27);ring(.03,.169,212,92,.26,.014);
      }else if(surface==='stone')bowl(.007,1);
      else if(surface==='sand'){knock(.008,317,.63);grains(.027,.169,41,3350,.71);}
      else {knock(.004,267,.95);knock(.056,354,.48);}
      break;
    case 'bounce':
      for(const [at,weight] of [[0,1],[.146,.57],[.239,.32]]){
        ring(at,.104,493,251,.71*weight,.002);
        ring(at,.077,831,561,.31*weight);
        brush(at,.053,210,2280,.65*weight);
      }
      break;
    case 'throw':
    case 'disc':{
      const disc=kind==='disc',n=disc?.382:.197;
      brush(.008,n,168,991,.72,.337);
      brush(.023,n*.82,551,3670,.372,.29);
      if(disc)for(let i=0;i<6;i++)brush(.042*i,.124,390,2191,.306-i*.035,.47);
      break;
    }
    case 'chirpToy':
      brush(.004,.117,294,1682,.531,.193);
      ring(.041,.111,1045,1520,.222,.024);ring(.116,.119,1273,791,.107,.008);
      break;
    case 'paperFly':
      // The leading edge passes the listener first, then the softer
      // paper flutter catches up with the turn.
      brush(0,.332,580,5620,.48,.54);
      brush(.092,.354,167,1840,1.05,.31);
      for(let i=0;i<7;i++)brush(.185+i*.033,.046,1100,6400,.3-i*.024,.28);
      break;
    case 'paperTap':
      brush(0,.067,148,1760,.87,.073);
      brush(.026,.121,851,5920,.91,.125);
      grains(.071,.1,25,5520,.74);
      break;
    case 'riverCast':
      brush(.001,.153,251,2390,.89,.095);
      ring(.013,.113,311,1079,.52);
      ring(.071,.086,568,1576,.35);
      grains(.041,.219,24,4860,.55);
      break;
    case 'riverReel':
      brush(.003,.157,380,3720,.37,.27);
      for(let i=0;i<7;i++){
        const at=.022*i+.00086*i*i;
        brush(at,.018,610,5170,.74-i*.053,.055);
        ring(at,.025,1470-i*37,1300-i*42,.23);
      }
      break;
    case 'riverSplash':
      brush(.004,.261,98,1540,.82,.095);
      brush(.024,.37,710,6725,.427,.173);
      grains(.047,.406,85,5210,.733);
      for(let i=0;i<11;i++){
        const hz=182+rnd()*883;
        ring(.02+rnd()*.33,.093,hz,hz*1.94,.26+rnd()*.14);
      }
      break;
    case 'fetchDrop':
      brush(.002,.174,141,1866,.795,.197);
      brush(.122,.106,421,2242,.352,.207);knock(.065,312,.157);
      break;
    case 'turn': brush(0,.13,180,1540,1,.33);knock(.083,492,.39);break;
    case 'store': brush(0,.172,180,2330,1,.58);ring(.11,.11,372,610,.29);break;
    case 'paint': brush(0,.164,550,3380,.92,.28);brush(.084,.126,360,1960,.75,.48);break;
    case 'finish': knock(0,643,.44);knock(.077,452,.69);break;
    case 'plant': grains(0,.122,13,3720,.94);brush(.083,.161,152,1380,1,.31);break;
    case 'water':
      brush(.017,.495,420,4220,.42,.35);grains(0,.492,68,5350,.49);
      for(let i=0;i<13;i++){
        const h=520+rnd()*1180;
        ring((i+rnd())*.039,.057,h,h*1.92,.17+.22*rnd(),.002);
      }
      break;
    case 'harvest':
      brush(0,.159,570,3980,.84,.48);ring(.101,.095,310,930,.46,.003);
      grains(.123,.132,10,4260,.66);knock(.198,265,.32);break;
    case 'weave':
      for(const t of [0,.157]){
        brush(t,.218,160,2020,.9,.44);
        knock(t+.065,944,.32);knock(t+.091,1261,.16);
      }
      break;
    case 'cook':
      brush(0,.426,1150,5580,.54,.27);grains(0,.367,57,6400,.64);bowl(.358,.61);break;
    case 'serve': bowl(.005,1);ring(.044,.21,1072,1062,.23);break;
    case 'wear': brush(0,.183,320,1960,.86,.4);grains(.05,.096,7,4860,.48);break;
  }
  // Balance the textures by energy while leaving headroom for short clicks.
  let peak=0,power=0;
  for(const v of samples){peak=Math.max(peak,Math.abs(v));power+=v*v;}
  const scale=Math.min(.91/peak,.145/Math.sqrt(power/samples.length));
  for(let i=0;i<samples.length;i++)samples[i]*=scale;
  return buffer;
}

export class WorldSound{
  constructor(ctx,master,random=Math.random){
    this.random=random;
    this.ctx=ctx;this.master=master;
    this.cache=new Map();this.active=new Set();this.next=new Map();this.recent=[];
  }
  alternate(){
    // Exclude both previous takes, even if there is a quick four-paw turn.
    const available=takes-this.recent.length;
    let slot=Math.floor(this.random()*available);
    for(const used of [...this.recent].sort())if(slot>=used)slot++;
    this.recent.push(slot);
    if(this.recent.length>2)this.recent.shift();
    return slot;
  }
  play(kind,opts={}){
    if(typeof kind!=='string'||!Object.hasOwn(clips,kind)||!opts||this.ctx.state!=='running')return false;
    const now=this.ctx.currentTime;
    const step=kind==='step',foot=step||kind==='land';
    if(now<(this.next.get(kind)||0))return false;
    let surface=typeof opts.surface==='string'&&Object.hasOwn(levels,opts.surface)?opts.surface:'wood';
    if(foot&&(surface==='stone'||surface==='grass')){
      if(opts.snow>.084)surface='snow';
      else if(opts.wet>.41)surface='damp';
    }
    const dog=foot&&opts.dog===true,paw=Number.isInteger(opts.paw)?opts.paw&3:0;
    // Two different paws can land inside one display frame. Only suppress
    // repeats of the same paw. Preserve a tiny separation on a slow display.
    const gate=step?'paw'+paw:kind;
    if(step&&now<(this.next.get(gate)||0))return false;
    const start=step?Math.min(now+.026,Math.max(now,(this.lastStep??-1)+.022)):now;
    const speed=Number.isFinite(opts.speed)?Math.min(1,Math.max(0,opts.speed)):.5;
    const size=typeof opts.breed==='string'&&Object.hasOwn(sizes,opts.breed)?sizes[opts.breed]:1;
    const take=foot?this.alternate():0;
    const material=foot||kind==='place'?surface:'wood';
    const key=kind+'/'+material+'/'+dog+'/'+take;
    if(!this.cache.has(key)){
      const buffer=foot?pawBuffer(this.ctx,kind,material,dog,take):makeClip(this.ctx,kind,material);
      if(!buffer)return false;
      this.cache.set(key,buffer);
    }
    if(kind==='land'){
      this.next.set('step',now+.105);
      for(const cue of this.active)if(cue.kind==='step')this.fade(cue);
    }
    if(this.active.size>=4){
      const oldest=step?[...this.active].find(c=>c.kind==='step'):this.active.values().next().value;
      if(!oldest)return false;
      this.fade(oldest);
    }
    if(step)this.lastStep=start;
    this.next.set(gate,now+(step?.095:foot?.15:.073));
    const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();
    const cue={source,gain,kind};
    source.buffer=this.cache.get(key);
    const pitch=foot?.938+.124*this.random():.97+.06*this.random();
    source.playbackRate.value=pitch*(foot?size*(.96+.07*speed+(paw%2?.019:-.019)):1);
    const distance=Number.isFinite(opts.distance)?Math.max(0,opts.distance):0;
    const depth=1/Math.sqrt(1+Math.pow(Math.max(0,distance-3.2)/3.4,2));
    // Hind paws are often barely audible beneath the diagonally opposite
    // forepaw. Keep the contact, but let occasional soft steps fall away.
    const shape=step&&paw>1?(dog?.41:.21):1;
    const force=step?.13+1.03*this.random()**1.27:.92+.12*this.random();
    const pressure=(.47+.59*speed)*shape*(1-.68*(size-1))*force;
    const touch=opts.stealth?.26:opts.turn?.68:opts.run?1.13:1;
    const weight=foot?(dog?1.82:1)*levels[surface]*pressure*depth*(step?touch:1):
      kind==='place'&&surface==='fabric'?.69:depth;
    gain.gain.value=clips[kind][1]*weight;
    source.connect(gain);
    if(Number.isFinite(opts.pan)&&this.ctx.createStereoPanner){
      cue.pan=this.ctx.createStereoPanner();
      cue.pan.pan.value=Math.max(-.84,Math.min(.84,opts.pan*.77));
      gain.connect(cue.pan).connect(this.master);
    }else gain.connect(this.master);
    source.onended=()=>{
      this.active.delete(cue);source.disconnect();gain.disconnect();cue.pan?.disconnect();
    };
    this.active.add(cue);
    source.start(start);
    return true;
  }
  fade(cue){
    if(!this.active.delete(cue))return;
    const t=this.ctx.currentTime;
    cue.gain.gain.setValueAtTime(cue.gain.gain.value,t);
    cue.gain.gain.linearRampToValueAtTime(0,t+.035);
    cue.source.stop(t+.04);
  }
  stop(){for(const cue of this.active)this.fade(cue);}
}
