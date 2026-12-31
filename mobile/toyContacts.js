import {Quaternion,Vector3} from '../renderer/three.js';
import {rollStep} from './rolling.js';
import {floorLift} from './floorContact.js';

const H=globalThis.QPetHabitat;
const type=f=>H.catalog[f.type];
const rolling=f=>type(f)?.use==='ball'||f.type==='fetchBall';
const loose=H.looseToy;
const radius=w=>w.space?.radius||.29;
const clamp=(t,a=0,b=1)=>Math.max(a,Math.min(b,t));
const y=p=>p.y??H.baseY(p);
const snap=x=>Math.round(x*20)/20;
const upright=new Vector3(0,1,0);
const spin=new Quaternion(),axis=new Vector3();
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const offsets=[0,.38,-.38,.83,-.83,1.29,-1.29,1.58,-1.58];
const same=(a,b)=>a&&b&&a.type===b.type&&a.id===b.id&&H.deckOf(a)===H.deckOf(b)&&
  a.x===b.x&&a.z===b.z&&!b.y&&!b.on;
const point=f=>({x:f.x,z:f.z,y:H.baseY(f)+(f.y||0),deck:H.deckOf(f)});
const near=(at,p,r)=>y(at)-p.y<p.h&&p.y-y(at)<.58&&gap(at,p)<r;

// Swept contact between the two moving footprints. Clip the time interval
// to the part of the step where the animal and toy overlap vertically.
// Returning the first hit rather than testing only the two endpoints
// prevents tunnelling on a fast stride or a frame after an interruption.
export function pawHit(a,b,p,q,reach,height=.34,body=.61){
  const x=a.x-p.x,z=a.z-p.z,h=y(a)-y(p);
  const dx=b.x-q.x-x,dz=b.z-q.z-z,dy=y(b)-y(q)-h;
  let lo=0,hi=1;
  if(Math.abs(dy)<1e-8){
    if(h>=height||h<=-body)return null;
  }else{
    const u=(-body-h)/dy,v=(height-h)/dy;
    lo=Math.max(0,Math.min(u,v));hi=Math.min(1,Math.max(u,v));
    if(lo>=hi)return null;
  }
  const A=dx*dx+dz*dz,B=x*dx+z*dz,C=x*x+z*z-reach*reach;
  if(A<1e-12)return C<0&&lo>0?lo:null;
  const d=B*B-A*C;
  if(d<=0)return null;
  const root=Math.sqrt(d),t=Math.max(lo,(-B-root)/A);
  if(t>hi||(-B+root)/A<=lo)return null;
  // If an old save starts with touching paws, always allow separation.
  if(!lo&&!t&&B>=-1e-9)return null;
  return t;
}

export class ToyContacts{
  constructor(home){
    this.home=home;
    this.active=new Map();
    this.walkers=[];
    this.toys=[];
  }
  tick(dt){
    const h=this.home;
    if(this.layout!==h.layout){
      this.active.clear();
      this.layout=h.layout;
      this.sources=null;
      this.projectile=null;
    }
    this.walkers.length=0;
    this.walkers.push(h.walk);
    for(const m of h.company?.others||[])if(m.walk)this.walkers.push(m.walk);
    for(const w of this.walkers)w.contacts=this;
    if(h.tools?.open){
      if(this.sources||this.toys.length)this.flush();
      return;
    }
    if(this.sources!==h.layout.items||this.count!==h.layout.items.length){
      this.sources=h.layout.items;this.count=this.sources.length;
      this.pool=this.sources.filter(loose);
    }
    this.toys.length=0;
    const game=h.retrieve;
    const prop=game?.active?game:game?.idle;
    const activeId=prop?.item?.id;
    for(const item of this.pool){
      if(item.id===activeId||h.game?.group&&item.id===h.game.ball?.item?.id)continue;
      let ball=this.active.get(item.id);
      if(!ball){
        const spec=type(item);
        ball={...point(item),item,r:spec.w*.5,h:spec.h,vx:0,vz:0};
      }
      const use=h.effect?.item;
      const held=h.effect?.use==='ball'&&(use===item||use?.id===item.id||use===item.id);
      ball.locked=!!(!rolling(item)||item.on||item.y||held||h.trip?.item===item.id||h.calls?.pending?.id===item.id||
        h.company?.others?.some(m=>m.target?.item===item.id));
      if(held&&!ball.track){
        const pos=h.world?.furniture?.get(item.id)?.position;
        if(pos){ball.x=pos.x;ball.z=pos.z;}
      }
      this.toys.push(ball);
    }
    // The fetch system borrows a real object. Do not collide with a
    // second copy left at its old location, or with a toy in a mouth.
    const prior=this.projectile;
    this.projectile=null;
    if(prop&&!(game.active&&(!game.world||game.held>.03))){
      const p=game.active?game.point:prop;
      if(p&&Number.isFinite(p.x)&&Number.isFinite(p.z)){
        const r=prop.size?.radius||.117,deck=H.deckOf(game.active?game.source||prop.item||p:p);
        const pos={x:p.x,z:p.z,y:deck*H.blueprint.height+(p.y||0),deck};
        const from=prior&&game.active&&prior.id===game.id&&prior.deck===deck&&
          gap(prior,pos)<Math.min(1.52,dt*14+.05)?prior:null;
        if(game.active)this.projectile={...pos,id:game.id};
        this.toys.push({...pos,r,h:prop.size?.bottom*2||r*2,locked:true,fetch:true,from});
      }
    }
    for(const [id,body] of this.active){
      if(!this.toys.includes(body)||!this.sources.includes(body.item)){
        this.active.delete(id);continue;
      }
      body.from={x:body.x,z:body.z,y:body.y};
      if(body.locked){body.vx=body.vz=0;body.rest=body.rest<0?body.rest+dt:1;}
      else if(body.vx||body.vz)this.roll(body,dt);
      else body.rest+=dt;
    }
    if(this.active.size)this.settle(false);
  }
  scripted(item,p){
    const body=this.toys.find(b=>b.item===item);
    if(!body)return true;
    if(!this.safe(body,p))return false;
    // A visiting walker advances after this interaction. Give it the new
    // position immediately rather than the stale point from last frame.
    body.x=p.x;body.z=p.z;
    return true;
  }
  // A toy is swept against the feet of everybody in the room as well as
  // the other rolling toys. Reserve the landing spot before a leap.
  safe(body,p,ignore){
    const q={x:p.x,z:p.z,y:body.y};
    for(const w of this.walkers){
      if(w===ignore)continue;
      const reach=radius(w)+body.r+.018;
      if(pawHit(w.at,w.at,body,q,reach,body.h)!=null)return false;
      const step=w.sequence?.[0];
      if(step?.mode==='leap'&&pawHit(step.to,step.to,body,q,reach,body.h)!=null)return false;
    }
    for(const other of this.toys){
      if(other===body)continue;
      if(pawHit(other,other,body,q,other.r+body.r+.012,body.h,other.h)!=null)return false;
    }
    return true;
  }
  pose(body,x,z){
    const h=this.home,item=body.item,obj=h.world?.furniture?.get(item.id);
    if(!obj)return;
    obj.position.set(body.x,body.y+floorLift(h.layout,body),body.z);
    const dx=body.x-x,dz=body.z-z,dist=Math.hypot(dx,dz);
    if(dist<.000001)return;
    const shell=obj.getObjectByName?.('rolling');
    if(shell){
      axis.set(dz,0,-dx).normalize().applyAxisAngle(upright,-item.q*Math.PI/2);
      shell.quaternion.premultiply(spin.setFromAxisAngle(axis,dist/body.r));
    }
  }
  roll(body,dt){
    const h=this.home,{x,z}=body;
    const soft=['wool','pomBall'].includes(body.item.type);
    const carpet=h.layout.items.some(f=>type(f).category===5&&H.deckOf(f)===body.deck&&H.edge(f,body)>0);
    const outside=H.outside(body,3.62),depth=outside?Math.min(1,(h.world?.snowDepth||0)*.53):0;
    const drag=(soft?2.84:1.87)+(carpet?2.63:outside?1.28+depth*3.6:0);
    rollStep(body.track,body,dt,{drag,restitution:soft?.14:.37,loss:.41,guard:(a,b)=>this.safe(body,b)});
    this.pose(body,x,z);
  }
  nudge(body,w,dest,dt,t){
    const a=w.at,dx=dest.x-a.x,dz=dest.z-a.z;
    const x=body.x,z=body.z,reach=body.r+radius(w)+.026;
    const nx=x-a.x-dx*t,nz=z-a.z-dz*t;
    const aim=Math.hypot(nx,nz)>.0001?Math.atan2(nx,nz):Math.atan2(dx,dz);
    const speed=clamp(Math.hypot(dx,dz)/Math.max(.01,dt),.14,3.6);
    const impulse=clamp(speed*1.36+.31,.46,3.55);
    // The dynamic guard already tests current toy positions. Omitting
    // the old anchors avoids a phantom collision where a ball used to be.
    const track=body.track||H.toyTrack({...this.layout,
      items:this.layout.items.filter(f=>!loose(f))},body.item);
    const side=dx*nz-dz*nx<0?1:-1;
    for(const off of offsets){
      const angle=aim+side*off,vx=Math.sin(angle),vz=Math.cos(angle);
      // Advance only enough to clear this stride. The remaining energy
      // will roll the sphere forward, with friction, in subsequent ticks.
      const forward=(x-dest.x)*vx+(z-dest.z)*vz;
      const gap2=(x-dest.x)**2+(z-dest.z)**2;
      const needed=Math.sqrt(Math.max(0,forward*forward-gap2+reach*reach))-forward;
      const distance=clamp(needed+.006,.011,Math.max(.037,dt*impulse));
      const p={x:x+vx*distance,z:z+vz*distance,y:body.y};
      if(!track.clear(body,p)||!this.safe(body,p,w)||gap(p,a)<Math.min(gap(body,a),reach)-1e-5)continue;
      const clear=pawHit(a,dest,body,p,reach-.011,body.h)==null;
      if(!clear&&Math.abs(off)<1.22)continue;
      body.x=p.x;body.z=p.z;
      body.vx=vx*impulse;body.vz=vz*impulse;
      body.rest=0;body.refused=0;body.track=track;
      this.active.set(body.item.id,body);
      this.pose(body,x,z);
      return clear;
    }
    return false;
  }
  detour(w,step,body){
    if(step.mode!=='walk'||step.stair||step.avoid||w.perch)return false;
    const a=w.at,goal=step.to,span=gap(a,goal);
    if(span<.13)return false;
    const dx=(goal.x-a.x)/span,dz=(goal.z-a.z)/span;
    const r=radius(w)+body.r+.063;
    const valid=(p,q)=>w.space.clear(p,q)&&
      this.toys.every(b=>pawHit(p,q,b,b,radius(w)+b.r+.018,b.h)==null)&&
      this.walkers.every(other=>other===w||pawHit(p,q,other.at,other.at,radius(w)+radius(other)+.029,.47)==null);
    // Two local tangent points keep the original arrival action, held
    // toy, stairs and return journey intact. Never rebuild a flood grid
    // every frame just to avoid a stationary plaything.
    for(const s of [1,-1])for(const d of [1,1.36]){
      const p={...a,x:a.x+dz*r*d*s,z:a.z-dx*r*d*s};
      const q={...a,x:body.x+dz*r*d*s+dx*r,z:body.z-dx*r*d*s+dz*r};
      if(!valid(a,p)||!valid(p,q)||!valid(q,goal))continue;
      const wrap=to=>({mode:'walk',to,speed:step.speed,stalk:step.stalk,toy:step.toy,avoid:true});
      w.sequence.unshift(wrap(p),wrap(q));return true;
    }
    return false;
  }
  blocked(w,step,body,dt){
    if(!step)return false;
    step.waitToy=(step.waitToy||0)+dt;
    if(step.waitToy<.129)return false;
    if(this.detour(w,step,body)){step.waitToy=0;return false;}
    if(step.waitToy<.735)return false;
    const h=this.home,call=h.trip?.call;
    if(w===h.walk){
      if(h.stopRoute)h.stopRoute('toy');else w.interrupt();
      if(call&&!h.calls.pending){call.retry=(h.age||0)+.67;h.calls.pending=call;}
    }else{
      w.interrupt();
      const member=h.company?.others?.find(m=>m.walk===w);
      if(member){member.target=null;member.due=h.age+.71;}
    }
    return false;
  }
  cross(w,dest,dt,step){
    if(!this.toys.length)return true;
    for(const ball of this.toys){
      if(ball.fetch&&this.home.retrieve?.active&&this.home.retrieve?.phase==='grab')continue;
      const reach=radius(w)+ball.r+.018;
      const hit=pawHit(w.at,dest,ball,ball,reach,ball.h);
      if(hit==null&&ball.from&&pawHit(w.at,dest,ball.from,ball,reach,ball.h)!=null){
        // A rolling toy crossed the next stride but already cleared its
        // endpoint. Wait one beat; never redirect towards its old position.
        return false;
      }
      if(hit==null)continue;
      if(!ball.locked&&this.nudge(ball,w,dest,dt,hit))continue;
      return this.blocked(w,step,ball,dt);
    }
    if(step)step.waitToy=0;
    return true;
  }
  // Reserve just the part of the real jump that can touch the toy.
  // An overhead leap should not kick a ball across an entire room.
  launch(w,step,dt,path){
    if(!this.toys.length)return true;
    for(const ball of this.toys){
      if(ball.fetch&&step.catchPlan)continue;
      const reach=radius(w)+ball.r+.018;
      let prev=w.at;
      for(const p of path){
        if(pawHit(prev,p,ball,ball,reach,ball.h)!=null){
          if(step.skip){
            // A playful hop with no support changes can safely become a
            // grounded stride, where the animal can nudge the toy aside.
            step.mode='walk';step.speed=step.slow?.69:1;step.age=0;
            return false;
          }
          return this.blocked(w,step,ball,dt);
        }
        prev=p;
      }
    }
    return true;
  }
  anchor(item){
    const world=this.home.world;
    if(!world?.position)return;
    const shell=world.furniture?.get(item.id)?.getObjectByName?.('rolling');
    // Snap the centre to the save grid without rewinding the stitches.
    const q=shell?.quaternion.clone();
    world.position(item);
    if(q)shell.quaternion.copy(q);
  }
  destination(body,draft){
    const item=body.item,r=body.r;
    const test=(x,z)=>{
      const q={...item,x:snap(x),z:snap(z)};
      if(!H.valid(draft,q)||!body.track.clear(body,q))return;
      const target={...body,x:q.x,z:q.z};
      if(this.walkers.some(w=>near(w.at,target,r+radius(w)+.024)))return;
      if(this.toys.some(b=>b!==body&&near(b,target,r+b.r+.013)))return;
      if(!this.safe(body,q))return;
      return q;
    };
    // Doors are walkable but never valid storage. If a ball stops across
    // a threshold, guide it to the closest legal edge on its own floor.
    const centre=test(body.x,body.z);
    if(centre)return centre;
    for(const span of [.057,.11,.19,.32,.52,.73,.91,1.17,1.51])for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      const goal=test(body.x+Math.sin(a)*span,body.z+Math.cos(a)*span);
      if(goal)return goal;
    }
    return test(item.x,item.z);
  }
  settle(now){
    const h=this.home;
    if(this.saving){if(now)this.flushAfter=this.layout;return;}
    const ready=[];
    for(const body of this.active.values())if(now||body.rest>.135)ready.push(body);
    if(!ready.length)return;
    const live=this.layout,draft=h.api?.homeLayout?.()||{...live,items:live.items.map(f=>({...f}))};
    if(!draft||draft.kind!==live.kind||h.layout!==live)return;
    const commits=[];
    for(const body of ready){
      const item=body.item,old=draft.items.find(f=>f.id===item.id);
      if(!same(item,old)||!live.items.includes(item)){
        // A newer room edit wins over a delayed animation or IPC reply.
        this.active.delete(item.id);continue;
      }
      const next=this.destination(body,draft);
      if(!next){body.rest=-.49;continue;}
      const distance=gap(body,next);
      if(!now&&!body.locked&&distance>.056){
        const speed=Math.min(1.23,distance*6.6);
        body.vx=(next.x-body.x)*speed/distance;body.vz=(next.z-body.z)*speed/distance;
        body.rest=0;continue;
      }
      body.vx=body.vz=0;
      if(gap(item,next)<.0001){
        this.active.delete(item.id);this.anchor(item);continue;
      }
      commits.push({body,old:{...old},next,x:body.x,z:body.z});
      Object.assign(old,{x:next.x,z:next.z});
    }
    if(!commits.length)return;
    const finish=ok=>{
      if(h.layout!==live)return;
      for(const {body,old,next,x,z} of commits){
        const f=body.item;
        if(this.active.get(f.id)!==body||!same(old,f)||!live.items.includes(f))continue;
        if(!ok){
          body.refused=(body.refused||0)+1;
          // A failed disk write cannot pull a ball back through a pet.
          // Keep the visual spot, bound retries, and retry once on exit.
          body.rest=body.refused>2?-Infinity:-1.65;
          continue;
        }
        f.x=next.x;f.z=next.z;
        if(x===body.x&&z===body.z){
          this.active.delete(f.id);
          if(!h.tools?.open)this.anchor(f);
        }
      }
    };
    let saved;
    try{saved=h.api?.saveLayout?h.api.saveLayout(draft):true;}
    catch{finish(false);return;}
    if(saved?.then){
      this.saving=Promise.resolve(saved).then(finish,()=>finish(false)).finally(()=>{
        this.saving=null;
        const pending=this.flushAfter;
        this.flushAfter=null;
        if(pending&&pending===h.layout&&pending===this.layout)this.settle(true);
      });
    }else finish(saved);
  }
  flush(){
    if(this.active.size)this.settle(true);
    this.toys.length=0;
    this.sources=null;
    this.projectile=null;
    if(!this.saving)this.walkers.length=0;
  }
}
