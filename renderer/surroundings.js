import {BedPlayer} from './ambience.js';
import {gardenBuffer,gardenClip,visitors} from './gardenSounds.js';
import {cooBuffer,doveTakes} from './doveSounds.js';
import {hold} from './music.js';

const cap=(x,lo=0,hi=1)=>Number.isFinite(x)?Math.min(hi,Math.max(lo,x)):lo;
const falloff=(d,r)=>1/(1+(d/r)**2);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const ground=Object.freeze({x:0,z:0});
const closest=(array,point,test)=>array?.reduce((best,v)=>
  (!test||test(v))&&(!best||dist(point,v)<dist(point,best))?v:best,null);
const windowFallback=[{x:0,z:3.6}];

// Listen at the framing point, not at the perspective camera. A portrait
// camera sits metres behind the cutaway wall, often outside the house.
export function listenAt(house,weather={}){
  const world=house.world||{},layout=world.layout||house.layout||{};
  const H=globalThis.QPetHabitat;
  const at=world.aim||house.walk?.at||ground,yaw=world.yaw||0;
  const right=Math.cos(yaw),forward=Math.sin(yaw);
  const point=loc=>{
    const dx=(loc?.x??at.x)-at.x,dz=(loc?.z??at.z)-at.z;
    const d=Math.hypot(dx,dz);
    const pan=(dx*right-dz*forward)/(1.2+d)*.772;
    return {distance:d,pan};
  };
  const wide=cap((world.range-5)/21);
  const outside=Math.max(cap((at.z-3.18)/.86),cap((Math.abs(at.x)-8.14)/.58));
  const nearest=closest(H?.windows||windowFallback,at);
  const sill=point(nearest);
  const open=H?.windowGap?H.windowGap(world.windowStates?world:weather,nearest,world.deck):Number(!!weather.windowOpen);
  const door=point(windowFallback[0]),yard=point({x:0,z:6.3});
  const mill=point(H?.landmarks?.[0]||{x:-7.45,z:10.02});
  const pane=falloff(sill.distance,2.48);
  const gap=.09+.50*open;
  const spill=cap(.144+pane*gap+.59*falloff(door.distance,1.8));
  const exposure=outside+(1-outside)*spill;
  const hearth=closest(layout.items,at,f=>f.type==='hearth');
  const bowls=house.supper?.lastInfo?.bowls||world.crops?.info?.bowls;
  const fountain=closest(layout.items,at,f=>f.type==='water'&&
    (!bowls||bowls.some(b=>b.item===f.id&&b.qty>0)));
  const fire=point(hearth),water=point(fountain);
  const walls=H?.walls||[];
  function transmission(source){
    if(!source)return 0;
    let amount=1;
    const dx=source.x-at.x,dz=source.z-at.z;
    for(const w of walls){
      const a=w.along;
      const k=a?(w.z-at.z)/dz:(w.x-at.x)/dx;
      if(k>.015&&k<.982&&Math.abs(a?at.x+dx*k-w.x:at.z+dz*k-w.z)<(a?w.w:w.d)*.5)
        amount*=w.outer?.21+.22*open:.37;
    }
    return amount;
  }
  const fireplace=hearth&&weather.fireLit!==false?
    (1.98*falloff(fire.distance,2.51)+.209*falloff(fire.distance,9))*transmission(hearth):0;
  const stream=fountain?.493*falloff(water.distance,1.73)*transmission(fountain):0;
  const gust=cap(weather.windGust,0,109),breeze=cap(weather.windSpeed,0,100);
  const pulse=.5+.5*Math.sin((world.t||0)*1.423);
  const wind=cap((breeze+.383*pulse*Math.max(0,gust-breeze))/39);
  const rain=cap(Math.sqrt(cap(weather.rainRate,0,45)/14));
  const snow=cap(Math.sqrt(cap(weather.snowRate,0,16)/4));
  const drip=cap(weather.ground?.drip);
  const night=weather.isDay==null?!!world.day?.night:!weather.isDay;
  const rainPower=rain>0?.21+.719*rain:0;
  const outdoorPan=outside?yard.pan:door.pan+(sill.pan-door.pan)*open;
  const windPan=Math.sin((weather.windDirection||0)*Math.PI/180-yaw);
  const detail=(1-.66*wide)*(night?.83:1);
  const muffled=941+11980*exposure;
  // A broad bank, rather than a point source in the centre of the bridge.
  // Match the actual horizon, including a custom home with a different
  // exterior and visits by a companion of another species.
  const coast=(world.room?.kind||H?.styleOf?.(layout)||layout.kind)==='dog';
  // Near the west footpath the cascade (or wave-cut arch) takes over
  // the existing water bed. Don't run another audio loop in the distance.
  const falls=point({x:-22.1,z:-6.7});
  const rush=outside*cap(1-falls.distance/12)*falloff(falls.distance,5.4);
  const spring=coast?0:rush*(.85-.36*snow);
  const springSource=spring>stream?falls:water;
  const bank=point({x:cap(at.x,-10,10),z:22.3});
  const shore=cap((at.z-11)/8)*falloff(bank.distance,7);
  const waterline=coast?.31*exposure+.69*shore+.98*rush:.46*shore;
  const waves=waterline*(.235+.23*wind)*(1-.53*rain)*(1-.72*snow);
  const air=.019+(coast?.133:.095)*Math.sqrt(wind)+.47*wind**1.29;
  const layers=[
    ['firewood',detail*fireplace,fire.pan,1980+9421*falloff(fire.distance,4)],
    ['rainroom',detail*rainPower*(.36+.68*exposure),.35*outdoorPan,muffled],
    ['wind',detail*air*exposure*(1-.59*snow),windPan*.396,488+exposure*(1280+2496*wind)],
    ['spring',detail*Math.max(stream,spring),springSource.pan,2400+9110*falloff(springSource.distance,2.93)],
    ['surf',detail*waves,coast&&rush>.05?falls.pan*.72:bank.pan*.56,950+exposure*(coast?820:210)+2300*(shore+(coast?rush:0))]
  ];
  const accents=[];
  const add=(id,weight,pan,interval,cutoff)=>{
    if(weight*detail>.042)accents.push({id,weight:detail*weight,pan,interval,cutoff});
  };
  add('crackle',fireplace*.46,fire.pan,4.1);
  add('mill',wind*falloff(mill.distance,4.73),mill.pan,9);
  add('breezeBell',wind*exposure*falloff(door.distance,6.35),door.pan,night?50:16);
  const reeds=point({x:-5.6,z:20.8});
  if(!snow&&rain<.43&&weather.season!=='winter'){
    add('leaves',exposure*(coast?.53:1)*Math.sqrt(wind)*(1-.55*rain),
      outside?windPan*.58:outdoorPan,coast?27:16,muffled);
    if(night&&weather.tempC>=13&&wind<.5){
      // Only wet banks host frogs. A little rain carries them further inland.
      const pond=falloff(reeds.distance,10)*(.52+.3*cap(weather.ground?.wet));
      add('frog',pond*exposure,outside?reeds.pan:outdoorPan,rain||drip?41:67,muffled);
    }
    if(!night&&!rain&&weather.tempC>=16&&wind<.49){
      const summer=weather.season==='summer'||weather.tempC>25;
      add('cicada',exposure*(summer?.74:.47)*(coast?.61:1),
        outside?point({x:-7,z:10}).pan:outdoorPan,summer?14:28,muffled);
    }
  }
  if(rain>0){
    add('window',rainPower*(.126+pane)*(1-outside),sill.pan,1.37/(.29+rain));
    add('roof',rainPower*(.856-.39*outside),-.258*sill.pan,.807/(.34+rain),3407+3728*outside);
    add('canopy',rainPower*exposure,windPan*.411,1.459/(.27+rain),muffled);
    add('puddle',rain*exposure*cap(weather.ground?.wet),yard.pan,.773/(.24+rain),muffled);
    if(/雷|thunder|storm/i.test(weather.condition||''))add('thunder',.356+.46*exposure,windPan*.24,64,1480);
  }else{
    add('drip',drip*exposure*(.34+.74*falloff(door.distance,5.973)),door.pan,2.84,muffled);
    if(!snow&&night&&weather.tempC>7&&wind<.59&&weather.season!=='winter')
      add('cricket',exposure*.75,outside?windPan*.467:outdoorPan,weather.tempC>18?11:19,muffled);
  }
  // One distant voice at a time. Trees stay put when the player turns.
  const birds=[];
  if(!night&&!snow&&!rain&&wind<.75){
    const morning=weather.hour>=5&&weather.hour<10;
    const warm=weather.tempC>7;
    const leaf=warm&&weather.season!=='winter';
    const bird=(id,odds,x,z)=>{
      if(odds<=0)return;
      const place=point({x,z});
      const weight=exposure*detail*(1-.52*wind)*(.46+.54*falloff(place.distance,14));
      if(weight>.048)birds.push({id,odds,weight,pan:outside?place.pan:outdoorPan,cutoff:muffled});
    };
    if(warm){
      bird('finch',1,-8,7);
      bird('woodDove',.92,6,9);
      if(leaf){
        bird('warbler',morning?2:1,9,14);
        if(!coast&&weather.season!=='autumn')bird('cuckoo',morning?1.6:.85,-12,16);
      }
    }
    if(coast)bird('gull',1.2+shore*3,7,26);
  }
  return {outside,wide,exposure,fireplace,rain,snow,layers,accents,detail,birds};
}

function approach(param,value,t,seconds){
  if(!param)return;
  hold(param,t);
  param.setTargetAtTime(value,t,seconds);
}
function route(ctx,outlet,level,pan,cutoff){
  const gain=ctx.createGain();
  gain.gain.value=level;
  let last=gain,filter,stereo;
  if(ctx.createBiquadFilter){
    filter=ctx.createBiquadFilter();
    filter.type='lowpass';filter.Q.value=-3;
    filter.frequency.value=cutoff||14000;
    last=last.connect(filter);
  }
  if(ctx.createStereoPanner){
    stereo=ctx.createStereoPanner();stereo.pan.value=cap(pan,-.82,.82);
    last=last.connect(stereo);
  }
  last.connect(outlet);
  return {gain,filter,stereo,disconnect(){
    gain.disconnect();filter?.disconnect();stereo?.disconnect();
  }};
}

// One set of beds shared by the entire world. Looping streams, wind,
// fireplace and rain can overlap. Timed details have their own voice cap.
export class Surroundings{
  constructor(mixer,random=Math.random){
    this.mixer=mixer;this.ctx=mixer.ctx;this.random=random;
    this.layers=new Map();this.cache=new Map();this.wait=new Map();
    this.next=new Map();this.shots=new Set();this.at=0;
  }
  clip(id){
    if(id==='woodDove'){
      this.take=((this.take??-1)+1)%doveTakes;
      const key=id+this.take;
      if(!this.cache.has(key)){
        const b=cooBuffer(this.ctx,this.take);
        if(!b)return null;
        this.cache.set(key,b);
      }
      return this.cache.get(key);
    }
    if(!this.cache.has(id))this.cache.set(id,gardenBuffer(this.ctx,id));
    return this.cache.get(id);
  }
  layer(id,amount,pan,hz,t){
    let l=this.layers.get(id);
    if(!l&&amount<.006)return;
    if(!l){
      l=route(this.ctx,this.mixer.ambianceBus||this.mixer.master,0,pan,hz);
      if(id==='firewood'||id==='rainroom')l.bed=new BedPlayer(this.mixer,l.gain);
      else{
        const s=l.source=this.ctx.createBufferSource();
        s.buffer=this.clip(id);s.loop=true;s.loopStart=Math.round(.094*s.buffer.sampleRate)/s.buffer.sampleRate;
        s.connect(l.gain);s.onended=()=>s.disconnect();s.start(t);
      }
      this.layers.set(id,l);
    }
    if(amount<.002){
      l.ending??=t+1.56;
      if(t>l.ending){this.release(id,l);return;}
      amount=0;
    }else l.ending=null;
    if(l.bed&&t>=(l.retry||0)){
      // A failed local decode can be retried, never once per frame.
      if(!l.bed.clip)l.retry=t+1;
      l.bed.update(id,1);
    }
    if(l.level==null||Math.abs(l.level-amount)>.003||(amount===0&&l.level)){
      approach(l.gain.gain,amount,t,amount===0?.299:.425);l.level=amount;
    }
    if(l.pan==null||Math.abs(pan-l.pan)>.017){
      approach(l.stereo?.pan,pan,t,.211);l.pan=pan;
    }
    if(l.hz==null||Math.abs(hz-l.hz)>63){
      approach(l.filter?.frequency,hz,t,.284);l.hz=hz;
    }
  }
  release(id,l){
    l.bed?.stop(.04);l.source?.stop();l.disconnect();this.layers.delete(id);
  }
  cue(id,opts={}){
    const clip=id==='woodDove'?[1.18,.089,10]:gardenClip(id),ctx=this.ctx,t=ctx.currentTime;
    if(!clip||this.next.get(id)>t||ctx.state!=='running'||!this.mixer.volume)return false;
    if(!this.mixer.prefs?.chimes&&(id==='breezeBell'||id==='thunder'))return false;
    if(visitors.has(id)&&this.shots.size>=3){
      const soft=[...this.shots].find(c=>!visitors.has(c.id));
      if(soft)this.mute(soft,.056);
    }
    if(this.shots.size>=4)return false;
    const buffer=this.clip(id);
    if(!buffer)return false;
    const s=ctx.createBufferSource(),check=cap(opts.distance,0,1000);
    const amount=clip[1]*cap(opts.weight??1,0,1.5)*Math.sqrt(falloff(Math.max(0,check-1.464),4.17));
    const l=route(ctx,this.mixer.ambianceBus||this.mixer.master,amount,opts.pan||0,opts.cutoff);
    const live={...l,source:s,id,bird:opts.bird};
    s.buffer=buffer;s.playbackRate.value=id==='woodDove'?1:.932+.132*this.random();
    s.connect(l.gain);
    s.onended=()=>{this.shots.delete(live);s.disconnect();l.disconnect();};
    this.shots.add(live);this.next.set(id,t+clip[2]);s.start(t);
    return true;
  }
  mute(l,seconds){
    const t=this.ctx.currentTime;
    hold(l.gain.gain,t);
    l.gain.gain.linearRampToValueAtTime(0,t+seconds);
    l.source.stop(t+seconds+.017);this.shots.delete(l);
  }
  chorus(birds,t,weather){
    const busy=this.mixer.clip&&this.mixer.clip!=='purr'||this.mixer.cues?.size||
      [...this.shots].some(c=>visitors.has(c.id));
    if(!birds.length||busy){
      if(this.nextBird!=null){
        for(const s of this.shots)if(s.bird)this.mute(s,.36);
        this.nextBird=null;
      }
      return;
    }
    this.nextBird??=t+3+this.random()*5;
    if(t<this.nextBird||this.shots.size>=2)return;
    const choices=birds.length>1?birds.filter(b=>b.id!==this.lastBird):birds;
    let roll=this.random()*choices.reduce((sum,b)=>sum+b.odds,0);
    const b=choices.find(b=>(roll-=b.odds)<=0)||choices[0];
    const morning=weather.hour>=5&&weather.hour<10;
    if(this.cue(b.id,{...b,bird:true,weight:b.weight*(.85+.3*this.random())}))this.lastBird=b.id;
    this.nextBird=t+(morning?8:12)+this.random()*(morning?11:18);
  }
  update(house,weather,dt){
    const t=this.ctx.currentTime;
    // Audio parameters interpolate on the audio thread. Sample room state
    // at 10 Hz; do not queue one filter event per display refresh.
    if(t<this.at)return;
    this.at=t+.099;
    const plan=listenAt(house,weather);
    const duck=this.mixer.clip&&this.mixer.clip!=='purr'?.63:this.mixer.breath.clip?.82:1;
    for(const [id,amount,pan,hz] of plan.layers)this.layer(id,amount*duck,pan,hz,t);
    // Vary the wash very gradually, independently of the shorter gust loop.
    const surf=this.layers.get('surf');
    if(surf&&t>=(surf.nextSwell||0)){
      approach(surf.source.playbackRate,.78+.11*Math.sin(t*.53)+.065*Math.sin(t*.217),t,1.1);
      surf.nextSwell=t+1.45;
    }
    this.chorus(plan.birds,t,weather);
    const live=new Set(plan.accents.map(a=>a.id));
    for(const id of this.wait.keys())if(!live.has(id))this.wait.delete(id);
    for(const a of plan.accents){
      if(!this.wait.has(a.id))this.wait.set(a.id,t+Math.min(a.interval,a.id==='frog'?36:12)*(.33+this.random()*.56));
      if(this.wait.get(a.id)>t)continue;
      this.wait.set(a.id,t+a.interval*(.56+this.random()*.989));
      if(this.shots.size<3&&this.cue(a.id,{...a,weight:a.weight*duck*(.667+.433*this.random())}))break;
    }
  }
  stop(seconds=.32){
    const t=this.ctx.currentTime;
    for(const l of this.layers.values()){
      const g=l.gain.gain;
      hold(g,t);g.linearRampToValueAtTime(0,t+seconds);
      if(l.bed)l.bed.stop(seconds,()=>l.disconnect());
      if(l.source){
        const s=l.source;
        s.onended=()=>{s.disconnect();l.disconnect();};
        s.stop(t+seconds+.021);
      }
    }
    for(const l of this.shots)this.mute(l,seconds);
    this.layers.clear();this.next.clear();this.wait.clear();this.cache.clear();this.at=0;
    this.lastBird=this.nextBird=null;
  }
}
