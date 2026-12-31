// Each walker has its own gait, turn rate and jumping sequence. Guests can
// reserve a place on the floor, never a copy of the primary actor's pose.
import {Journey} from './journey.js';
import {bookSeat} from './seatPlaces.js';

const H=globalThis.QPetHabitat;
const angles=[0,.57,-.57,1.18,-1.18,1.97,-1.97,2.58,-2.58,Math.PI];
const point=(p,yaw,d)=>({x:p.x+d*Math.sin(yaw),z:p.z+d*Math.cos(yaw),...(p.deck?{deck:1}:{})});
const same=(a,b)=>H.deckOf(a)===H.deckOf(b);
const sq=v=>v*v;
const radius=w=>Math.max(.24,w.space.radius);
const span=(a,b)=>radius(a)+radius(b)+.123;

export function bearing(a,b){return Math.atan2(b.x-a.x,b.z-a.z);}
export function turnTo(walk,p,dt){
  const e=bearing(walk.at,p)-walk.heading;
  const yaw=walk.heading+Math.max(-dt*3.33,Math.min(dt*3.33,Math.atan2(Math.sin(e),Math.cos(e))));
  walk.heading=Math.atan2(Math.sin(yaw),Math.cos(yaw));
}

function miss(a,b,c,d){
  if(!same(a,c)&&!a.stair&&!c.stair)return true;
  const dx=b.x-a.x,dz=b.z-a.z;
  const dot=(c.x-a.x)*dx+(c.z-a.z)*dz;
  if(dot<=0)return true; // already going away from the other pet
  const f=Math.min(1,dot/(dx*dx+dz*dz));
  return sq(c.x-a.x-dx*f)+sq(c.z-a.z-dz*f)>d*d;
}
const routeEnd=w=>{
  let at=w.at;
  for(const s of w.sequence){
    if(s.mode==='walk'||s.mode==='leap')at=s.to;
  }
  return at;
};
const floorAt=w=>w.ground||w.at;
const quietPose=new Set(['lie','loaf','loaf_paws','doze','sleep','dream','belly','nap','eat','drink']);
function settled(h,m){
  return !m.actor||m.walk.perch||m.walk.inTray||m.record?.sick||m.record?.sleeping||
    h.supper?.table?.m===m||m.actor.habitatGesture?.guest||m.actor.mods?.sleeping||
    !m.walk.moving&&quietPose.has(m.actor.action);
}

// Away from meetings the static collision map costs nothing extra. Only
// a predicted crossing asks the floor solver for a short local detour.
export class CompanyWalk{
  constructor(home){
    this.home=home;
    this.others=[];
  }
  peers(member){
    const walks=this.others.filter(m=>m!==member).map(m=>m.walk);
    if(member&&member.walk!==this.home.walk)walks.unshift(this.home.walk);
    return walks;
  }
  occupied(member,p,includeGoals=true){
    return this.peers(member).some(w=>{
      const apart=span(member.walk,w)+.066;
      const end=includeGoals&&routeEnd(w);
      return same(w.at,p)&&H.gap(w.at,p)<apart||!!(end&&same(end,p)&&H.gap(end,p)<apart);
    });
  }
  // Keep the first choice when it is clear. At an occupied endpoint try
  // the nearest free approach, including the destinations of incoming
  // visitors. A temporary queue must never look like a sealed doorway.
  callRoute(item,target){
    if(!this.others.length)return null;
    const w=this.home.walk,from=floorAt(w),blocks=[];
    for(const member of this.others){
      const other=member.walk;
      // Let a standing friend give way. An incoming guest already has a
      // destination, and a sleeping or dining guest must keep its place.
      if(!item&&target&&!other.moving&&!member.fetch&&!member.inMeeting&&!member.leaving&&
         same(other.at,target)&&H.gap(other.at,target)<span(w,other)+.066&&
         !settled(this.home,member)&&this.yieldTo(member,w,target))continue;
      const r=radius(other)+.157;
      // Keep the landing at the foot of an occupied seat clear. Otherwise
      // a caller could reach the sofa and trap its guest there indefinitely.
      for(const p of new Set([other.at,routeEnd(other),other.ground].filter(Boolean))){
        if(p.y-H.baseY(p)>.69||same(from,p)&&H.gap(p,from)<span(w,other))continue;
        blocks.push({x:p.x,z:p.z,w:2*r,d:2*r,deck:H.deckOf(p)});
      }
    }
    const dish=this.home.supper?.table?.site;
    if(dish)blocks.push({x:dish.x,z:dish.z,w:.36,d:.36,deck:H.deckOf(dish)});
    if(!blocks.length||!item&&!dish&&!this.occupied({walk:w},target))return null;
    const space=new H.Floor(this.home.layout,w.space.radius,blocks);
    if(!space.free(from))return null;
    let trail=item?space.approach(from,item):space.route(from,target,1.34);
    if(!trail&&item&&this.others.some(m=>m.walk.perch?.id===item.id)){
      const landing=w.space.approach(from,item)?.at(-1);
      if(landing)trail=space.route(from,landing,1.24);
    }
    if(trail&&!item&&trail.length)trail.at(-1).face=target.face||target;
    return trail;
  }
  floor(w,peers){
    const block=[];
    for(const other of peers){
      const c=other.at;
      if(c.y-H.baseY(c)>.63||same(c,w.at)&&H.gap(c,w.at)<span(w,other)-.02)continue;
      const r=radius(other)+.137;
      block.push({x:c.x,z:c.z,w:2*r,d:2*r,deck:H.deckOf(c)});
    }
    if(!block.length)return w.space;
    const dynamic=new H.Floor(this.home.layout,w.space.radius,block);
    return dynamic.free(floorAt(w))?dynamic:w.space;
  }
  // Friends come in from the garden path by the windmill. Keep the same
  // short walk to the house when the meadow expands all the way to the river.
  // If the family is already fishing, greet them from the near bank instead.
  gate(member){
    const w=member.walk,start=floorAt(this.home.walk);
    const available=p=>!this.occupied(member,p)&&w.space.free(p)&&w.space.route(start,p,.13);
    // Out on a side terrace a friend can follow the painted footpath
    // from the same side. Do not cross the entire garden to say hello.
    if(!H.deckOf(start)&&Math.abs(start.x)>H.blueprint.right){
      for(const delta of [5.5,-5.5,4.4,-4.4,6.6,-6.6]){
        const x=start.x-Math.sign(start.x)*delta;
        const p={x,z:H.gardenPath(x)};
        if(available(p))return p;
      }
    }
    const path=start.z>13?[H.bounds.f-.59,H.bounds.f-1.38,15.9]:[8.85,9.72,10.48];
    for(const z of path){
      for(const x of [0,.89,-.89,1.95,-1.95,3,-3]){
        const p={x,z};
        if(available(p))return p;
      }
    }
    return this.place(member,floorAt(this.home.walk),{distance:1.82});
  }
  make(record,actor){
    const breed=record.pet.breed;
    const m={breed,record,name:record.pet.name,actor,walk:new Journey(this.home.layout,actor.avatar.dimensions().radius),
      get at(){return this.walk.at;}};
    return m;
  }
  place(m,center,{yaw,distance=1.05,margin=0,sight=false,spread=true,escape}={}){
    const w=m.walk,from=floorAt(w);
    yaw??=bearing(center,from);
    let best,score=Infinity;
    for(const r of spread?[distance,distance+.48,distance+.95]:[distance]){
      for(const a of angles){
        const p=point(center,yaw+a,r);
        if(!w.space.free(p)||this.occupied(m,p))continue;
        if(sight&&!w.space.clear(p,center))continue;
        if(margin&&same(p,this.home.walk.at)&&H.gap(p,this.home.walk.at)<margin)continue;
        if(escape){
          if(!w.space.clear(from,p)||!miss(escape.at,escape.to,p,escape.gap))continue;
          if(this.peers(m).some(other=>!miss(from,p,other.at,span(w,other))))continue;
        }
        const cost=Math.abs(a)*.48+H.gap(from,p)*.14+Math.abs(r-distance)*.57;
        if(cost>=score)continue;
        if(!w.space.route(from,p,.08))continue;
        best=p;score=cost;
        if(cost<.14)return p;
      }
      if(best)return best;
    }
  }
  // Reserve the exact destination of the primary actor. Three pets sent
  // to the same tap end up on separate sides, with room for their tails.
  reserve(m,center,yaw,options={}){
    const p=this.place(m,center,{...options,yaw});
    return p&&this.to(m,p,{...options,yaw:options.heading,face:options.face||center});
  }
  to(m,p,{face,swift=false,slow=false,stalk=false,arrive,item,use,yaw,route}={}){
    const w=m.walk;
    if(w.airborne||!p&&!item)return false;
    const species=m.actor.rig.S.dog?'dog':'cat';
    const origin=floorAt(w);
    const space=!route&&this.floor(w,this.peers(m));
    const plan=map=>item?map.approach(origin,item):map.route(origin,p,.09);
    const place=bookSeat(w,item,use,this.peers(m),space||w.space);
    if(place===null)return false;
    const path=place?.route||route||plan(space)||(space!==w.space&&plan(w.space));
    if(!path)return false;
    const goal=path.at(-1)||origin;
    if(this.occupied(m,goal))return false;
    if(w.moving)w.interrupt();
    if(!w.follow(p,item,use,species,()=>{
      m.stalled=0;m.target=null;
      arrive?.(m);
    },{swift,slow,stalk,route:path,seat:place?.seat,yaw:yaw??(face?bearing(goal,face):undefined)}))return false;
    m.target={x:goal.x,z:goal.z,item:item?.id,...(goal.deck?{deck:1}:{})};
    m.stalled=0;
    return true;
  }
  // Activate a spur only if the original endpoint remains exact. Long
  // corridors with no passing place need the other walker to step aside.
  detour(w,step,peers){
    if(step.mode!=='walk'||w.perch||step.stair)return false;
    const path=this.floor(w,peers).route(w.at,step.to,.01);
    if(!path||path.length<2||path.length>8)return false;
    if(peers.some(other=>!miss(w.at,path[0],other.at,span(w,other))))return false;
    const bends=path.slice(0,-1).map(p=>({mode:'walk',to:{x:p.x,z:p.z,y:H.baseY(p),...(p.deck?{deck:1}:{})},speed:step.speed,
      swift:false,stalk:step.stalk,toy:step.toy,detour:true}));
    w.sequence.unshift(...bends);
    return true;
  }
  yieldTo(m,w,to){
    const j=m.walk;
    if(j.airborne||m.yielding>this.home.age||settled(this.home,m))return false;
    const c=floorAt(j),yaw=bearing(w.at,to);
    const escape={at:w.at,to,gap:span(j,w)+.16};
    // At a narrow doorway the safe route may be to back out by turning
    // around, then follow the leader through the doorway again.
    const ahead=point(c,yaw,1.02);
    let p=this.place(m,c,{distance:.88,yaw:yaw+Math.PI/2,escape});
    if(!p&&j.space.clear(c,ahead)&&!this.occupied(m,ahead))p=ahead;
    if(!p)return false;
    if(!this.to(m,p,{face:to,swift:true}))return false;
    m.yielding=this.home.age+.74;
    return true;
  }
  // The stairwell is one lane even though the floor maps are independent.
  // Check both landings before stepping onto it. Once a walker is on the
  // flight, keep the exit clear until its last paw is on the level floor.
  stairPass(m,w,step,peers){
    if(w.at.stair)return true;
    const h=this.home;
    for(const other of peers){
      if(!other.at.stair&&(!same(step.to,other.at)||H.gap(other.at,step.to)>span(w,other)+.13))continue;
      const next=other.sequence[0];
      if(!other.at.stair&&next?.to&&!next.stair&&H.gap(next.to,step.to)>1.04)continue;
      if(!(w.avoidUntil>h.age)){
        w.avoidUntil=h.age+.51;
        const member=this.others.find(o=>o.walk===other);
        if(member&&!other.at.stair)this.yieldTo(member,w,step.to);
        else if(m)this.yieldTo(m,other,next?.to||w.at);
      }
      w.speed=0;return false;
    }
    return true;
  }
  // Returns false only when the actor really stops. The animator then
  // holds its feet still and doesn't emit footsteps on a blocked frame.
  proceed(m,dt){
    if(!this.others.length)return true;
    const h=this.home,w=m?.walk||h.walk,step=w.sequence[0];
    if(!step?.to||!['walk','leap'].includes(step.mode)||step.launched)return true;
    const leap=step.mode==='leap',d=H.gap(w.at,step.to);
    if(d<.003)return true;
    const peers=this.peers(m);
    if(step.stair)return this.stairPass(m,w,step,peers);
    for(const other of peers){
      if(!same(w.at,other.at)&&!step.stair&&!other.at.stair)continue;
      if(other.at.y-H.baseY(other.at)>.66&&!other.moving&&!leap||Math.abs(step.to.y-other.at.y)>.78&&leap)continue;
      const gap=span(w,other),at=other.at;
      // While a pet is airborne, its landing point is already reserved.
      const obstacle=other.airborne?other.sequence[0].to:at;
      const distance=H.gap(w.at,obstacle);
      if(distance>gap+(leap?d:1.16)||miss(w.at,step.to,obstacle,gap))continue;
      // A group photo only asks for a place beside the host. They can
      // settle on our approach after we planned it. Stay on this actual
      // contact rather than repeatedly edging towards an occupied bend.
      if(!leap&&m?.wish==='here'&&other===h.walk&&!other.moving&&!h.calls.pending&&
          !w.perch&&!w.at.stair&&same(w.at,at)&&distance>=gap&&distance<=1.12&&
          H.gap(m.stimulus,at)<.45&&w.space.clear(w.at,at)){
        w.interrupt();
        m.docked='here';m.target=null;m.stalled=0;m.due=h.age;
        return false;
      }
      // The runner is deliberately in front of the chasing pet. Ease up
      // behind it instead of detouring around its last known position.
      const tag=this.meeting;
      if(!leap&&tag?.kind==='tag'&&tag.it.walk===w&&tag.runner.walk===other){
        const room=distance-gap-.046;
        if(room<dt*2.7){w.speed=0;return false;}
        w.speed=Math.min(w.speed,room/.41);
        continue;
      }
      const priority=other!==h.walk&&(!m||this.others.indexOf(m)<this.others.findIndex(v=>v.walk===other));
      if(!(w.avoidUntil>h.age)){
        w.avoidUntil=h.age+.51;
        if(this.detour(w,step,peers))return true;
        if(priority)this.yieldTo(this.others.find(v=>v.walk===other),w,step.to);
      }
      const lead=Math.min(d,dt*(step.swift?2.6:1.08)+.041);
      if(!leap&&distance>gap+lead)continue;
      w.speed=0;
      if(m){
        m.stalled=(m.stalled||0)+dt;
        if(m.stalled>.81){
          m.stalled=0;
          // Never tunnel through a stationary pet or play a remote arrival.
          // Leave a lower-priority path and choose another position.
          if(!this.yieldTo(m,other,other.sequence[0]?.to||w.at)){
            w.interrupt();m.target=null;m.retry=h.age+.84;
          }
        }
      }
      return false;
    }
    if(m)m.stalled=0;
    return true;
  }
}
