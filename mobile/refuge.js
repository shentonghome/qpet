// A short move to dry bedding belongs to the same nap. It has no care
// transaction, no extra sleep reward and never clears a tucked blanket.
import {bookSeat} from './seatPlaces.js';
const H=globalThis.QPetHabitat,C=globalThis.QPetCore;
const species=pet=>C.getBreed(pet.breed).species;
const seatTypes=['bed','sofa','nest','cushion','hammock','strawNest'];
const unsafe=(h,w,s,weather)=>!H.canRest(h.layout,w.at,s.pet,weather);
const resting=['sleep','paws_sleep','loaf','loaf_paws','lie','daze','chin_rest','sunbathe','curl','belly_sun','nod_off'];

function safeFloor(h,walk,space,record,peers,weather){
  const from=walk.ground||walk.at,landing=H.deckOf(from);
  const floor=[];
  // Prefer a space by an indoor rug or window, away from busy doorways.
  for(const f of h.layout.items){
    if(H.outside(f)||f.on)continue;
    if(H.catalog[f.type]?.use==='soft')floor.push(f);
    if(f.type==='hearth'&&weather?.fireLit!==false&&weather?.tempC<16)
      floor.unshift(H.local(f,0,1.24));
  }
  for(const [x,z] of [[.73,1.85],[-.82,1.97],[0,.77],[0,-2],[-5,1.35],[4,1.62],[5,-4],[-4.55,-4.59]])
    floor.push({x,z,...(landing?{deck:1}:{})});
  const valid=p=>p&&space.free(p)&&H.canRest(h.layout,p,record.pet,weather)&&!p.stair&&
    !H.doorsFor(h.layout,H.deckOf(p)).some(d=>H.gap(d,p)<.81)&&peers.every(other=>
      H.deckOf(other.at)!==H.deckOf(p)||H.gap(other.at,p)>walk.space.radius+other.space.radius+.21);
  for(const aim of floor){
    const p=space.anchor(aim);
    if(!valid(p)||H.outside(p))continue;
    const path=space.route(from,p,.06),end=path?.at(-1)||from;
    if(path&&!H.outside(end)&&valid(end))return {point:end,route:path};
  }
}

// Route against actual occupied positions. A failed joint booking cannot
// fall through to the centre of the bed on top of a companion.
export function refugeFor(h,member,record,weather,avoid){
  const w=member?.walk||h.walk,from=w.ground||w.at;
  const peers=h.company?.peers?.(member)||[];
  const space=peers.length?h.company.floor(w,peers):w.space;
  const taken=new Set([...peers.flatMap(p=>[p.perch?.id,...p.sequence.map(s=>s.support?.id)]),avoid]);
  const routeTo=f=>{
    if(!f||f===avoid||f.id===avoid||w.perch?.id===f.id||!H.canRest(h.layout,f,record.pet,weather))return;
    const use=H.affordance(f,record.pet,h.layout);
    const place=bookSeat(w,f,use,peers,space);
    if(!use||place===null||taken.has(f.id)&&!place)return;
    const route=place?.route||space.approach(from,f);
    if(!route)return;
    const dest=place?.seat||f;
    if(!H.canRest(h.layout,dest,record.pet,weather))return;
    return {item:f,use,route,seat:place?.seat};
  };
  const options=h.layout.items.filter(f=>!H.outside(f)&&seatTypes.includes(f.type)&&!f.on);
  const rank=f=>{
    const comfort=H.comfort(h.layout,f,record.pet,weather);
    const warm=weather?.tempC<16&&!comfort.hardy;
    const favorite=H.habits.likes(record.pet.breed,f.type)||1;
    return H.gap(from,f)+(H.deckOf(from)!==H.deckOf(f)?7:0)-
      (warm&&comfort.fire?4.2:0)-Math.min(3,Math.sqrt(favorite))-(f.type==='nest'?1.8:0);
  };
  const indoor=options.map(item=>({item,score:rank(item)})).sort((a,b)=>a.score-b.score);
  for(const option of indoor){
    const bed=routeTo(option.item);
    if(bed){
      if(record.sick||record.stats.energy<12){
        const distance=bed.route.reduce((sum,to,i,path)=>sum+H.gap(to,path[i-1]||from),0);
        if(distance>8){
          const close=safeFloor(h,w,space,record,peers,weather);
          if(close&&close.route.reduce((sum,to,i,path)=>sum+H.gap(to,path[i-1]||from),0)+3<distance)return close;
        }
      }
      return bed;
    }
  }
  const fallback=safeFloor(h,w,space,record,peers,weather);
  if(fallback)return fallback;
  for(const f of h.layout.items.filter(f=>f.type==='tent'||f.type==='kennel').sort((a,b)=>H.gap(from,a)-H.gap(from,b))){
    const cover=routeTo(f);
    if(cover)return cover;
  }
  for(const x of [-.72,.72,0]){
    const p={x,z:4.02};
    if(!space.free(p))continue;
    const route=space.route(from,p,.04);
    if(route&&H.canRest(h.layout,route.at(-1)||from,record.pet,weather))return {point:p,route};
  }
}

function idleInRain(actor){
  return resting.includes(actor.action)||actor.mods?.sleeping;
}

export class Refuge {
  constructor(h){this.home=h;}
  reset(){
    const h=this.home;
    if(h.actor)h.actor.seekingShelter=false;
    this.task=null;this.next=0;this.avoid=null;
  }
  check(actor,state,weather){
    const h=this.home,w=h.walk,age=h.age;
    const slumber=state.sleeping||state.doze;
    if(!this.task&&(!slumber&&!state.sick&&!idleInRain(actor)||age<this.next))return false;
    if(h.calls.pending||h.trip?.call||w.inTray||h.tools.open||h.game.active||h.riverside?.active||
       h.supper?.swallowing||h.retrieve?.active||h.lenses?.driving||h.layout.moveIn||!h.ui.stage()){
      if(this.task){
        if(h.trip?.source==='refuge')h.stopRoute('interrupt');
        this.reset();
      }
      return false;
    }
    if(!this.task){
      if(w.moving||w.at.stair||w.airborne)return false;
      this.next=age+.64;
      if(!unsafe(h,w,state,weather))return false;
      // Brief sniffing and water play can finish. A drowsy or unwell pet
      // does not have to wait for the next autonomous planning window.
      if(!slumber&&!state.sick&&(h.effect?.script||h.company?.busy||h.supper?.busy||
        h.guests?.current||!h.ui.free()))return false;
      const plan=refugeFor(h,null,state,weather,this.avoid);
      this.avoid=null;
      if(!plan){this.next=age+2.9;return false;}
      h.life.stop();
      h.company?.finish();
      this.task={start:age,plan,layout:h.layout,actor,breed:state.pet.breed,
        destination:plan.item&&{...plan.item},
        beganAsleep:!!state.sleeping,cover:!!state.blanket};
      actor.interestCue={life:1.1,side:-1,yaw:-.14,nod:.23};
      h.delay=13;
    }
    const job=this.task,elapsed=age-job.start;
    if(job.actor!==actor||job.layout!==h.layout||job.breed!==state.pet.breed||
       job.beganAsleep&&!state.sleeping||elapsed>72){
      if(h.trip?.source==='refuge')h.stopRoute('interrupt');
      this.reset();
      return false;
    }
    const {item,point,route,use,seat}=job.plan;
    if(item&&!w.airborne&&(!h.layout.items.includes(item)||H.gap(item,job.destination)>.01||
        H.deckOf(item)!==H.deckOf(job.destination)||item.q!==job.destination.q)){
      if(h.trip?.source==='refuge')h.stopRoute('changed');
      if(w.perch?.id===item.id)w.setFloor(h.layout,w.space.radius);
      this.reset();
      return true;
    }
    if(job.arrived!=null){
      if(age-job.arrived>=.52){
        this.reset();
        if(state.sleeping)actor.play?.('sleep',3600000,'睡觉',{mode:'hold'});
        else if(!state.sick)h.api.homeMotion(species(state.pet)==='dog'?'lie':'loaf',8);
        h.remember('arrive',true);
      }
      return true;
    }
    if(!job.stood){
      if(elapsed<.29)return true;
      job.stood=true;
      actor.seekingShelter=true;
      actor.play?.('stand',75000,'',{mode:'hold'});
    }
    if(!job.walking){
      if(elapsed<(job.beganAsleep?1.51:1.06))return true;
      if((item&&!h.layout.items.includes(item))||!H.canRest(h.layout,seat||item||point,state.pet,weather)){
        this.reset();return true;
      }
      const done=()=>{
        if(this.task!==job)return;
        h.trip=null;
        job.arrived=h.age;
        if(unsafe(h,w,h.ui.snapshot().state,h.ui.snapshot().weather)){
          this.reset();return;
        }
        h.remember('arrive',true);
      };
      const swift=!state.sick&&state.stats.energy>19;
      if(!w.follow(point,item,use,species(state.pet),done,{route,seat,swift,slow:!!state.sick})){
        this.reset();this.next=age+.72;return false;
      }
      job.walking=true;job.traveled=w.traveled;job.progress=age;
      h.trip={source:'refuge',item:item?.id,point,onCancel:()=>this.reset()};
      h.remember('depart',true);
    }
    if(!w.moving||h.trip?.source!=='refuge'){
      this.reset();return false;
    }
    if(w.airborne||Math.abs(w.traveled-job.traveled)>.08){
      job.progress=age;job.traveled=w.traveled;
    }else if(age-job.progress>3.15){
      h.stopRoute('blocked');
      this.avoid=item?.id;
      this.next=age+.35;
    }
    return true;
  }
}

// Companions have their own stride, rest clock and support reservations.
// A passing shower may make a visitor move without waking the host.
export function shelterGuest(c,m){
  const h=c.home,w=m.walk;
  if(w.moving||w.airborne||m.leaving||m.fetch||m.wish||m.inMeeting||m.outing||
    c.pair?.guest===m||h.supper?.table?.m===m||m.shelterCheck>h.age)return false;
  m.shelterCheck=h.age+.7;
  const {state,weather}=h.ui.snapshot();
  if(!idleInRain(m.actor)&&!state.sleeping&&!m.record.sick&&!m.record.sleeping&&m.record.stats.energy>31)return false;
  if(!unsafe(h,w,m.record,weather))return false;
  const plan=refugeFor(h,m,m.record,weather);
  if(!plan){m.shelterCheck=h.age+2.4;return false;}
  const {item,use,point,route}=plan;
  const swift=!m.record.sick&&m.record.stats.energy>30;
  if(!c.to(m,point,{item,use,route,swift,slow:!!m.record.sick,arrive:()=>{
    if(unsafe(h,w,m.record,h.ui.snapshot().weather)){m.due=0;return;}
    m.play(m.dog?'lie':'loaf',13);
    m.due=h.age+13;
  }}))return false;
  m.play('stand',48);
  return true;
}
