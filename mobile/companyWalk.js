// Each walker has its own gait, turn rate and jumping sequence. Guests can
// reserve a place on the floor, never a copy of the primary actor's pose.
import {Journey} from './journey.js';

const H=globalThis.QPetHabitat;
const angles=[0,.57,-.57,1.18,-1.18,1.97,-1.97,2.58,-2.58,Math.PI];
const point=(p,yaw,d)=>({x:p.x+d*Math.sin(yaw),z:p.z+d*Math.cos(yaw)});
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

// Away from meetings the static collision map costs nothing extra. Only
// a predicted crossing asks the floor solver for a short local detour.
export class CompanyWalk{
  constructor(home){
    this.home=home;
    this.others=[];
  }
  peers(member){
    const walks=this.others.filter(m=>m!==member).map(m=>m.walk);
    if(member)walks.unshift(this.home.walk);
    return walks;
  }
  occupied(member,p,includeGoals=true){
    return this.peers(member).some(w=>{
      const apart=span(member.walk,w)+.066;
      return H.gap(w.at,p)<apart||includeGoals&&H.gap(routeEnd(w),p)<apart;
    });
  }
  floor(w,peers){
    const block=[];
    for(const other of peers){
      const c=other.at;
      if(c.y>.63||H.gap(c,w.at)<span(w,other)-.02)continue;
      const r=radius(other)+.137;
      block.push({x:c.x,z:c.z,w:2*r,d:2*r});
    }
    if(!block.length)return w.space;
    const dynamic=new H.Floor(this.home.layout,w.space.radius,block);
    return dynamic.free(floorAt(w))?dynamic:w.space;
  }
  // The garden path runs all the way to the gate. If a player added a
  // flowerpot there, pick the closest reachable spot inside the boundary.
  gate(member){
    const w=member.walk;
    for(const z of [H.bounds.f-.59,H.bounds.f-1.38,H.bounds.f-2.2]){
      for(const x of [0,.89,-.89,1.95,-1.95,3,-3]){
        const p={x,z};
        if(!this.occupied(member,p)&&w.space.free(p)&&w.space.route(floorAt(this.home.walk),p,.13))return p;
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
        if(margin&&H.gap(p,this.home.walk.at)<margin)continue;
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
    const path=route||(item?w.space.approach(origin,item):w.space.route(origin,p,.09));
    if(!path)return false;
    const goal=path.at(-1)||origin;
    if(this.occupied(m,goal))return false;
    if(w.moving)w.interrupt();
    if(!w.follow(p,item,use,species,()=>{
      m.stalled=0;m.target=null;
      arrive?.(m);
    },{swift,slow,stalk,route:path,yaw:yaw??(face?bearing(goal,face):undefined)}))return false;
    m.target={x:goal.x,z:goal.z,item:item?.id};
    m.stalled=0;
    return true;
  }
  // Activate a spur only if the original endpoint remains exact. Long
  // corridors with no passing place need the other walker to step aside.
  detour(w,step,peers){
    if(step.mode!=='walk'||w.perch)return false;
    const path=this.floor(w,peers).route(w.at,step.to,.01);
    if(!path||path.length<2||path.length>8)return false;
    if(peers.some(other=>!miss(w.at,path[0],other.at,span(w,other))))return false;
    const bends=path.slice(0,-1).map(p=>({mode:'walk',to:{x:p.x,z:p.z,y:0},speed:step.speed,
      swift:false,stalk:step.stalk,toy:step.toy,detour:true}));
    w.sequence.unshift(...bends);
    return true;
  }
  yieldTo(m,w,to){
    const j=m.walk;
    if(j.airborne||m.yielding>this.home.age)return false;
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
  // Returns false only when the actor really stops. The animator then
  // holds its feet still and doesn't emit footsteps on a blocked frame.
  proceed(m,dt){
    if(!this.others.length)return true;
    const h=this.home,w=m?.walk||h.walk,step=w.sequence[0];
    if(!step?.to||!['walk','leap'].includes(step.mode)||step.launched)return true;
    const leap=step.mode==='leap',d=H.gap(w.at,step.to);
    if(d<.003)return true;
    const peers=this.peers(m);
    for(const other of peers){
      if(other.at.y>.66&&!other.moving&&!leap||Math.abs(step.to.y-other.at.y)>.78&&leap)continue;
      const gap=span(w,other),at=other.at;
      // While a pet is airborne, its landing point is already reserved.
      const obstacle=other.airborne?other.sequence[0].to:at;
      const distance=H.gap(w.at,obstacle);
      if(distance>gap+(leap?d:1.16)||miss(w.at,step.to,obstacle,gap))continue;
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
