// Local, cancellable links between the longer routines selected by the
// companion. Time is measured in active room seconds, never care time.
const H=globalThis.QPetHabitat,C=globalThis.QPetCore;
const lively=p=>['mischievous','goofy','lively'].includes(p.personality);
const dog=p=>C.getBreed(p.breed).species==='dog';
const soft=new Set(['lie','loaf','loaf_paws','sit','stand','look','listen','company','idle','daze','gaze','slow_blink','look_back']);
const rests=['soft','warm','rest','tent','perch','high','climb'];
export function burstChance(state,weather,tray=false){
  const pet=state.pet;
  if(dog(pet)||state.stats.energy<45||state.preferences?.quiet||state.doze||state.sleeping||state.sick)return 0;
  const keen=lively(pet),calm=pet.personality==='lazy';
  const dark=weather?.isDay===false;
  const h=weather?.hour??12,dusk=h>17&&h<22||h>4.8&&h<7.8;
  return (tray?(keen?.78:calm?.13:.43):dusk?(keen?.48:calm?.05:.21):dark?(keen?.21:.04):(keen?.13:.026))*
    Math.min(1,state.stats.energy/63);
}
export class Ramble{
  constructor(h,random=Math.random){
    this.h=h;this.roll=random;this.reset();
  }
  reset(){
    this.cool=0;this.after=null;this.damp=null;
    this.waiting=null;this.recent=[];this.bankAt=44;
    this.lastSample=-1;this.lastWarm=null;this.choice='';this.lastEar=0;
  }
  throughTray(state,weather){
    const h=this.h;
    if(!h.calls.pending&&h.age>=this.cool&&this.roll()<burstChance(state,weather,true))
      this.after={breed:state.pet.breed,until:h.age+5.1};
  }
  survey(state,weather){
    const h=this.h,w=h.walk;
    if(!weather||this.lastSample>h.age)return;
    this.lastSample=h.age+.74;
    const air=H.comfort(h.layout,w.at,state.pet,weather);
    if(!air.shelter&&air.damp&&dog(state.pet))this.damp=h.age+14;
    if(this.damp>h.age&&air.shelter&&!w.moving&&!w.perch&&h.available()&&h.ui.free()&&!state.doze&&!state.preferences?.quiet){
      this.damp=null;h.api.homeMotion('shake',2.45);
    }
    const retreat=(air.frost||air.damp||air.cold&&!air.shelter)&&
      (!air.hardy||w.perch||!air.frost||state.stats.energy<45);
    if(retreat||this.lastWarm&&this.lastWarm.fire&&!air.fire&&weather.tempC<15){
      h.delay=Math.min(h.delay,air.hardy?8:2.9);
      if(h.effect&&!h.effect.script&&rests.includes(h.effect.use))h.effect.duration=Math.min(h.effect.duration,h.age-h.effect.start+1.6);
    }
    this.lastWarm=air;
  }
  // Pick a short, clear lane. Sprint and cruise use the same stride solver
  // as a call. No loop, no delayed setTimeout that could outrun a pet swap.
  lane(state,swift,afterTray=false){
    const h=this.h,w=h.walk;
    if(w.perch||w.airborne||w.at.stair)return false;
    const other=h.company?.others||[],start=w.at,seed=this.roll()*1.44-.72;
    const distance=swift?2.9+this.roll()*1.86:1.08+this.roll()*1.76;
    const out=!this.lastWarm?.shelter&&this.lastWarm?.damp;
    const yaw=out?Math.atan2(-start.x,3-start.z):w.heading+seed;
    for(const factor of [1,.72,.48])for(const d of [0,.68,-.68,1.44,-1.44,2.42,-2.42,Math.PI]){
      const dir=yaw+d;
      const point={x:start.x+Math.sin(dir)*distance*factor,z:start.z+Math.cos(dir)*distance*factor,...(start.deck?{deck:1}:{})};
      if(!w.space.clear(start,point)||other.some(m=>H.deckOf(m.at)===H.deckOf(start)&&H.gap(m.at,point)<.91))continue;
      if(out&&Math.hypot(point.x,point.z-3)>Math.hypot(start.x,start.z-3)+.15||
        this.lastWarm?.shelter&&h.ui.snapshot().weather?.rainRate>.12&&H.outside(point,4))continue;
      if(h.move(null,point,()=>{
        const next=afterTray?'groom':dog(state.pet)?'sniff':swift?'look_back':this.roll()<.51?'listen':'stretch';
        h.api.homeMotion(next,next==='groom'?4.72:3.08);
        return true;
      },false,{swift,stalk:!swift&&state.pet.personality==='mischievous'&&this.roll()<.51})){
        if(swift)this.cool=h.age+58+this.roll()*105;
        this.choice=swift?'burst':'patrol';return true;
      }
    }
    return false;
  }
  visitWarm(state,weather){
    const h=this.h,w=h.walk;
    const current=H.comfort(h.layout,w.at,state.pet,weather);
    const warming=weather.tempC<16&&!current.hardy&&weather.fireLit!==false;
    const retreat=!current.shelter&&(current.damp||current.cold||current.hot);
    if(!retreat&&(!warming||current.fire||this.roll()>.54))return false;
    const occupied=h.company?.blocked||h.company?.supports||[];
    const spots=h.layout.items.filter(f=>!H.outside(f)&&f.id!==w.perch?.id&&!occupied.includes(f.id)&&
      (['bed','sofa','nest','cushion','mat'].includes(f.type)||warming&&f.type==='hearth'));
    const score=f=>(warming&&f.type==='hearth'?19:0)-H.gap(w.at,f)-(H.deckOf(f)===H.deckOf(w.at)?0:3);
    for(const f of spots.sort((a,b)=>score(b)-score(a)).slice(0,4)){
      if(!w.space.approach(w.ground||w.at,f))continue;
      if(h.move(f)){this.choice='warmth';return true;}
    }
    if(retreat&&h.move(null,{x:0,z:1.99},()=>{h.api.homeMotion('listen',3);return true;}))return true;
    return false;
  }
  update(actor,dt){
    const h=this.h,{state:s,weather,config,llm}=h.ui.snapshot();
    if(s.preferences?.quiet||window.QPetPlatform.night(config.experience)||C.mind.meeting(s,Date.now()))return;
    this.survey(s,weather);
    const now=Date.now(),online=h.api.homeMind();
    const hold=s.behavior?.mode==='hold'&&s.stats.energy>41&&weather?.isDay!==false&&
      now-s.behavior.startedAt>(lively(s.pet)?9500:17500);
    const activePlan=online&&s.behavior?.source==='llm'&&s.behavior.endsAt>now&&!hold;
    h.delay-=dt;
    if(h.effect||!soft.has(actor.action)||s.pendingOffer||h.layout.moveIn)return;
    // Hunger overrides a slow network call. A long model-authored sequence
    // can hold a pose but cannot suppress local meals until the next turn.
    if(h.supper?.seek()||activePlan)return;
    if(!online||!llm?.busy)this.waiting=null;
    const after=this.after;
    if(after&&h.age<after.until&&after.breed===s.pet.breed&&!llm?.busy&&!h.calls.pending){
      this.after=null;
      if(this.lane(s,true,true))return;
    }
    if(online&&llm?.busy){
      this.waiting??=h.age;
      if(this.lastEar<h.age&&!h.life.notice){
        actor.interestCue={life:1.84,side:this.roll()<.5?-1:1,yaw:this.roll()-.5,nod:.36};
        this.lastEar=h.age+3.7;
      }
      if(h.age-this.waiting<4.4)return;
    }
    if(h.life.continueTrip()||h.reactToOwner(s,dt))return;
    if(h.delay>0||online&&now-(llm?.lastAt||0)<4300)return;
    h.delay=5+this.roll()*4;
    if(weather&&this.visitWarm(s,weather))return;
    if(h.age>=this.cool&&this.roll()<burstChance(s,weather)&&this.lane(s,true))return;
    if(h.life.visitWindow(s,weather))return;
    const alert=s.stats.energy>39;
    // The river is a longer outing. Cold, a pending cast and repeated trips
    // to the same bank must never pull a pet away from the hearth.
    if(alert&&s.stats.energy>54&&s.stats.mood>35&&h.age>=this.bankAt&&weather?.isDay!==false&&
       H.shoreOpen(weather)&&!h.riverside?.active&&this.roll()<(h.walk.at.z>5?.26:dog(s.pet)?.12:.069)){
      this.bankAt=h.age+188+this.roll()*106;
      if(h.visit?.(10000003)){this.choice='river';return;}
    }
    const wander=alert&&weather?.isDay!==false&&(lively(s.pet)?.36:.21);
    if(this.choice!=='patrol'&&wander&&this.roll()<wander&&this.lane(s,false))return;
    // If the first draw is unreachable or a friend is already sitting on
    // it, try another one without interrupting a still valid/current pose.
    const reserved=h.company?.blocked||h.company?.supports||[];
    if(h.lastId&&this.recent[0]!==h.lastId)this.recent=[h.lastId,...this.recent.slice(0,3)];
    let last=h.lastId;
    for(let n=0;n<4;n++){
      const f=H.choose(h.layout,s,h.walk.at,last,this.roll,{weather,now,avoid:this.recent});
      if(!f)break;
      last=f.id;
      const use=H.affordance(f,s.pet,h.layout);
      if(!use||reserved.includes(f.id)||f.id===h.walk.perch?.id||!h.walk.space.approach(h.walk.ground||h.walk.at,f))continue;
      const swift=alert&&lively(s.pet)&&weather?.isDay!==false&&this.roll()<.27;
      if(h.move(f,null,null,false,{swift})){this.choice=use;return;}
    }
    if(!this.lane(s,false)){
      if(h.walk.perch&&h.walk.ground&&alert)h.move(null,h.walk.ground);
      else h.api.homeMotion(dog(s.pet)?'sniff':'slow_blink',2.9);
    }
  }
}
