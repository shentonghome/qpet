// Time-continuous root motion on the same floor as the visible furniture.
// The controller has no references to scene nodes or a specific skeleton.
import {seats} from './seatPlaces.js';
const H=globalThis.QPetHabitat;
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const range=(a,b,u)=>a+(b-a)*u;
const pulse=(t,start,end)=>Math.sin(Math.PI*clamp((t-start)/(end-start)));
const yawTo=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const plane=p=>({x:p.x,z:p.z,y:H.baseY(p),...(p.deck?{deck:1}:{})});
const sameSeat=(a,b)=>a&&b&&a.id===b.id&&a.type===b.type&&a.x===b.x&&a.z===b.z&&a.q===b.q&&H.deckOf(a)===H.deckOf(b);
const makeSeat=(item,ground,levels,index)=>({
  id:item.id,type:item.type,x:item.x,z:item.z,q:item.q,level:index,tray:item.type==='litter',
  ...(item.deck?{deck:1}:{}),
  back:[plane(ground),...levels.slice(0,index)].reverse()
});

// A clear target behind a wall is not a request to stop on this side of
// the wall. Only project a tap if the point itself was under an obstacle.
export function reachable(space,from,point,slack=1.35){
  if(!Number.isFinite(point?.x)||!Number.isFinite(point?.z))return;
  const {l,r,b,f}=H.bounds;
  const target={x:Math.max(l,Math.min(r,point.x)),z:Math.max(b,Math.min(f,point.z)),...(point.deck?{deck:1}:{})};
  const path=space.route(from,target,space.free(target)?.22:slack);
  if(path)return {...(path.at(-1)||from),face:point.face};
}

export function landing(f,use,species){
  const spec=H.catalog[f.type];
  const high=['high','perch','climb'].includes(use);
  if(species==='dog'&&high)return [];
  const at=(x,z,y)=>({...H.local(f,x,z),y:H.baseY(f)+y});
  if(use==='climb')return [at(-.322,.309,.44),at(.316,.314,.813),at(0,-.204,1.425)];
  if(use==='high')return [at(0,0,spec.h)];
  if(['perch','hide','dig','tent','rest'].includes(use)){
    const z=f.type==='bed'?.25:f.type==='sofa'?.11:f.type==='desk'?.113:0;
    return [at(0,z,spec.h)];
  }
  return [];
}
export class Journey {
  constructor(layout,radius){
    this.space=new H.Floor(layout,radius);
    this.at={...this.space.anchor({x:0,z:.4}),y:0};
    this.heading=0;
    this.time=0;this.steps=0;this.traveled=0;this.speed=0;
    this.sequence=[];
  }
  get moving(){return !!this.sequence.length;}
  get inTray(){return !!this.perch?.tray;}
  get enteringTray(){return !!this.sequence[0]?.support?.tray;}
  get airborne(){const step=this.sequence[0];return step?.mode==='leap'&&step.launched||!!(step?.stair&&this.at.stair);}
  get canRetarget(){
    return this.moving&&!this.perch&&!this.sequence[0].stair&&this.at.y-H.baseY(this.at)<.001&&['turn','walk'].includes(this.sequence[0].mode);
  }
  // A touch can supersede a route on any video frame. Keep support under
  // the paws. Only a leap that has actually left the floor must finish.
  interrupt(){
    const current=this.sequence[0];
    this.sequence=this.airborne?[current]:[];
    this.speed=0;
  }
  setFloor(layout,radius){
    const seat=this.perch,was=seat&&layout.items.find(f=>sameSeat(seat,f));
    this.space=new H.Floor(layout,radius);
    if(was&&!seat.tray&&(!layout.items.some(o=>o.on===was.id)||seats(was,layout).some(s=>H.gap(s.seat,this.at)<.06))&&this.ground&&this.space.free(this.ground)){
      this.sequence=[];this.speed=0;return;
    }
    this.cancel();
  }
  cancel(){
    const landing=this.sequence[0]?.support;
    const floor=landing?.tray?landing.back.at(-1):this.ground;
    this.sequence=[];
    this.perch=null;
    this.speed=0;
    const at=this.space.anchor(floor||this.at);
    this.at=plane(at||{x:0,z:.4});this.ground=null;
  }
  // Save the last safe contact, never a mid-air point. Live mode switches
  // retain the actual airborne phase in memory. A cold start resumes at the
  // closest confirmed contact and rebuilds the remaining route.
  contact(){
    const step=this.sequence[0];
    const arrived=step?.mode==='leap'&&step.landed;
    const seat=arrived?step.support:this.perch;
    const ground=seat?.back.at(-1);
    const at=arrived?step.to:step?.mode==='leap'&&step.from||this.at;
    if(seat?.tray)return {...plane(ground),heading:this.heading};
    const r={...at,heading:this.heading};
    if(seat){
      const {id,type,x,z,q,level}=seat;
      r.perch={id,type,x,z,q,level,...(seat.deck?{deck:1}:{})};r.ground=plane(ground);
    }
    return r;
  }
  restore(record,species){
    this.sequence=[];this.speed=0;this.ground=this.perch=null;
    this.heading=wrap(record.heading);
    const {layout}=this.space;
    const flight=record.stair&&H.blueprint.onFlight(layout.plan,record);
    if(flight){
      this.at=flight;
      if(!record.goal){
        const target=H.blueprint.landing(layout.plan,H.deckOf(flight));
        this.follow(target,null,null,species);
      }
      return;
    }
    const f=record.perch&&layout.items.find(f=>sameSeat(record.perch,f));
    if(f&&f.type!=='litter'&&record.ground&&this.space.free(record.ground)){
      const levels=landing(f,H.affordance(f,{species},layout),species),i=record.perch.level;
      if(levels.length===1){
        const match=seats(f,layout).find(s=>H.gap(s.seat,record)<.06);
        if(match)levels[0]=match.seat;
        else if(layout.items.some(o=>o.on===f.id))levels.length=0;
      }
      if(levels[i]&&H.gap(record,levels[i])<.06&&Math.abs(record.y-levels[i].y)<.08){
        this.at={...levels[i]};this.ground=plane(record.ground);
        this.perch=makeSeat(f,this.ground,levels,i);
        return;
      }
    }
    this.at=plane(this.space.anchor(record.ground||record)||this.at);
  }
  leaveTray(){
    if(!this.inTray||this.moving)return;
    const p=this.ground;
    if(p&&this.space.free(p)){
      // Jump back onto the known approach, then take a few clear steps.
      // Trays against walls may only have room to leave sideways.
      const yaw=Math.atan2(p.x-this.at.x,p.z-this.at.z);
      for(const turn of [0,.78,-.78,1.57,-1.57]){
        const target={x:p.x+.74*Math.sin(yaw+turn),z:p.z+.74*Math.cos(yaw+turn),...(p.deck?{deck:1}:{})};
        if(this.space.clear(p,target)&&this.follow(target))return;
      }
      if(this.follow(p))return;
    }
    this.cancel();
  }
  follow(target,item,use,species,onDone,approach={}){
    if(this.moving&&!this.canRetarget)return false;
    const from=this.ground||this.at;
    const route=approach.route||(item?this.space.approach(from,item):this.space.route(from,target,.73));
    if(!route)return false;
    const next=[];
    const dog=species==='dog',speed=approach.slow?.69:1;
    const leap=(start,to,support,skip=false)=>{
      const yaw=yawTo(start,to);
      if(H.gap(start,to)>.13)next.push({mode:'turn',yaw});
      next.push({to,mode:'leap',support,dog,skip,slow:!!approach.slow});
    };
    const levels=item?landing(item,use,species):[];
    if(levels.length===1&&approach.seat)levels[0]=approach.seat;
    const onSeat=item&&this.perch?.id===item.id&&levels.length;
    if(this.perch&&!onSeat){
      const {back}=this.perch;
      // Straighten on the cushion before turning or gathering for the
      // jump. Otherwise the first route frame forces a full standing pose.
      if(['sofa','bed','longtable'].includes(this.perch.type))
        next.push({mode:'rise',time:approach.slow?.54:.42});
      back.forEach((p,i)=>leap(back[i-1]||this.at,p,
        i===back.length-1?null:{...this.perch,back:back.slice(i+1),level:back.length-2-i}));
    }
    if(!onSeat){
      const last=route.at(-1);
      for(const point of route){
        const previous=next.at(-1)?.to||from,to=plane(point),distance=H.gap(previous,to);
        if(distance<.01)continue;
        if(last===point&&approach.skip&&!point.stair&&distance<=1.5&&distance>.26&&this.space.clear(previous,to)){
          leap(previous,to,null,true);continue;
        }
        next.push({to,mode:'walk',swift:!!approach.swift&&!point.stair,speed:point.stair?speed*.84:speed,
          leadPace:point.stair?1:approach.leadPace,
          stair:!!point.stair,stalk:!!approach.stalk&&!point.stair});
      }
    }
    const ground=plane(onSeat?from:(route.at(-1)||from));
    if(!onSeat&&item&&H.solid(item)){
      next.push({mode:'turn',yaw:yawTo(ground,route.at(-1)?.face||item)});
      if(use==='climb')next.push({mode:'scratch',time:2.8});
      else if(levels.length&&levels.at(-1).y-ground.y>.24)
        next.push({mode:'look',time:levels.at(-1).y-ground.y>.63?.5:dog?.36:.25});
    }
    levels.forEach((to,i)=>{
      if(!onSeat||i>this.perch.level)leap(levels[i-1]||ground,to,makeSeat(item,ground,levels,i));
    });
    const yaw=Number.isFinite(approach.yaw)?approach.yaw:
      item&&levels.length?item.q*Math.PI/2:item&&H.solid(item)?null:
      item&&H.looseToy(item)?Math.atan2(item.x-ground.x,item.z-ground.z):
      target?.face?Math.atan2(target.face.x-ground.x,target.face.z-ground.z):0;
    if(yaw!=null)next.push({mode:'turn',yaw:wrap(yaw)});
    next.push({mode:'arrive',run:()=>onDone?.(false)});
    this.sequence=next;
    return true;
  }
  // Keep carry cues on the route itself. Replacing a route automatically
  // releases the toy, without persisting a handoff across a pet switch.
  carryHome(){
    if(!this.moving||this.perch||this.sequence.at(-1).mode!=='arrive')return false;
    for(const step of this.sequence)step.toy=true;
    this.sequence.unshift({mode:'pick',time:.56});
    this.sequence.splice(-1,0,{mode:'drop',time:.68});
    return true;
  }
  // Catching a disc is a short, timed jump. It uses the usual landing
  // callback and cannot be redirected while the feet are off the ground.
  intercept(catchPlan){
    if(this.moving||this.perch||this.at.stair||Math.abs(this.at.y-H.baseY(this.at))>.01||
       H.deckOf(this.at)!==H.deckOf(catchPlan.to)||!this.space.free(catchPlan.to)||
       !(catchPlan.lane||this.space).clear(this.at,catchPlan.to))return;
    const step={mode:'leap',dog:true,to:catchPlan.to,support:null,catchPlan};
    this.sequence=[step];
    return step;
  }
  advance(actor,dt,callback=()=>{}){
    const step=this.sequence[0];
    if(!step)return;
    dt=Math.min(.09,dt);
    const {walkHz,stride,runHz,sprint}=actor.moves.gait;
    const dims=actor.avatar.dimensions();
    this.time+=dt;
    const at=this.at;
    const done=()=>{this.sequence.shift();};
    if(step.mode==='arrive'){
      done();this.speed=0;
      step.run();
      return;
    }
    if(!step.from){
      step.from={...at};step.age=0;
      if(step.mode==='scratch')callback('scratch');
    }
    step.age+=dt;
    let turn=0,gait=0,aim=0,tempo=1.96;
    const nav={x:0,z:0,walk:0,run:0,yaw:this.heading,turn:0,look:0,gaze:0,cadence:0,watch:0,ready:1};
    if(step.toy)nav.carry=1;
    if(step.mode==='rise'){
      nav.ready=ease(step.age/step.time);
      nav.rising=1;
      if(step.age>=step.time)done();
    }else if(step.mode==='pick'||step.mode==='drop'){
      const pick=step.mode==='pick',u=clamp(step.age/step.time);
      nav.carry=pick?ease((u-.25)/.45):1-ease((u-.41)/.49);
      nav.watch=-.48*Math.sin(Math.PI*u);
      if(u>=1)done();
    }else if(step.mode==='walk'||step.mode==='turn'){
      const moving=step.mode==='walk',dist=moving?H.gap(at,step.to):0;
      const desired=moving?yawTo(at,step.to):step.yaw;
      const error=wrap(desired-this.heading);
      turn=Math.sign(error)*Math.min(Math.abs(error),dt*(moving?4.76:4.42));
      this.heading=wrap(this.heading+turn);aim=error;
      if(moving){
        const brake=this.sequence[1]?.mode==='walk'?1:.18+.82*ease(dist/.34);
        const cruising=clamp(1-Math.abs(error)*.86)*clamp(step.age*4+.22)*brake;
        this.speed=range(this.speed,cruising,1-Math.exp(-dt*10));
        // A sharp corner can keep old momentum for a few frames. Turn
        // the shoulders first, then advance with the same stride as the paws.
        const forward=clamp(1-Math.abs(error-turn)/.84);
        this.speed=Math.min(this.speed,forward);
        // Walk and run use different stance lengths. The paws' effective
        // span times their cadence is precisely the distance of this step.
        const run=step.swift&&runHz&&sprint?ease((this.speed-.44)/.46)*ease((dist-.22)/.67):0;
        tempo=(step.swift?2.38:1.96+.24*clamp((dist-2.3)*1.5))*step.speed;
        const foot=dims.step*range(stride,sprint||stride,run);
        // A skipped guide stop can hurry a clear run. The same clock
        // drives travel, gait animation and foot contacts; turns and
        // stairs keep their ordinary cadence.
        const hz=range(walkHz*tempo,(runHz||walkHz)*1.53*(step.leadPace||1),run);
        const travel=Math.min(dist,dt*foot*hz*this.speed);
        if(dist>.00001){
          const k=dist-travel<.005?1:travel/dist;
          const x=at.x+(step.to.x-at.x)*k,z=at.z+(step.to.z-at.z)*k;
          if(k>0&&this.contacts?.toys.length){
            const p={x,z,y:at.y,deck:H.deckOf(at)};
            const next=step.stair&&H.blueprint.onFlight(this.space.layout.plan,p)||p;
            if(!this.contacts.cross(this,next,dt,step)){
              this.speed=0;nav.yaw=this.heading;nav.watch=-.39;
              actor.stroll=nav;return;
            }
          }
          at.x=x;at.z=z;
          this.traveled+=travel;this.steps=Math.floor(2*this.traveled/foot);
        }
        if(step.stair){
          const point=H.blueprint.onFlight(this.space.layout.plan,at);
          if(point){
            at.y=point.y;at.stair=true;
            if(point.deck)at.deck=1;else delete at.deck;
            const slope=Math.min(1,point.y*3,(H.blueprint.height-point.y)*3);
            const up=step.to.y>step.from.y;
            nav.pitch=(up?-.23:.19)*slope;
            nav.watch=(up?.36:-.47)*slope;
          }
        }
        const impulse=Math.sqrt(clamp(travel/(Math.max(dt,.00001)*foot*hz)));
        gait=impulse*(1-run);nav.run=impulse*run;
        nav.cadence=impulse*hz;
        if(step.stalk)nav.stalk=.82*impulse;
        if(dist-travel<.005){
          if(step.stair){delete at.stair;delete at.deck;}
          Object.assign(at,step.to);done();
        }
      }else{
        this.speed*=.43;gait=.31*clamp(Math.abs(error));
        if(Math.abs(error)<.035)done();
      }
    }else if(step.mode==='leap'){
      const start=step.from,end=step.to,dy=end.y-start.y;
      const distance=H.gap(start,end),height=Math.abs(dy),up=dy>=0;
      const small=!step.skip&&height<.2;
      const disc=step.catchPlan;
      const gather=disc?.gather??(small?.17:step.skip?.32:step.dog?.37:.29);
      const duration=disc?.span??((small?.38:.412)+Math.sqrt(height)*.205+distance*.118);
      const cushion=disc?.22:small?.14:step.dog?.294:.246;
      step.span=(gather+duration+cushion)/(step.slow?.84:1);
      const elapsed=step.age*(step.slow?.84:1);
      const u=clamp((elapsed-gather)/duration),settle=clamp((elapsed-gather-duration)/cushion);
      step.launched=u>0;
      this.speed=0;
      const arc=disc?.height??(small?.071+distance*.031:(step.skip?.138:.152)+.084*distance);
      // Rise before crossing an edge. On the way down the front feet clear
      // the lip first and the rump follows before all four touch the floor.
      const lead=small?.05:Math.min(.29,.122+.105*height);
      const cross=disc?u:step.skip?ease(u):up?ease((u-lead)/(1-lead)):ease(u/(1-lead));
      const power=3+height*.87;
      if(!step.reserved&&this.contacts?.toys.length){
        const path=[];
        for(let i=1;i<=12;i++){
          const f=i/12,k=disc?f:step.skip?ease(f):up?ease((f-lead)/(1-lead)):ease(f/(1-lead));
          path.push({x:range(start.x,end.x,k),z:range(start.z,end.z,k),
            y:range(start.y,end.y,up?1-(1-f)**power:f**power)+4*arc*f*(1-f)});
        }
        if(!this.contacts.launch(this,step,dt,path)){
          step.launched=false;step.age=0;nav.watch=-.37;actor.stroll=nav;
          return;
        }
        step.reserved=true;
      }
      at.x=range(start.x,end.x,cross);
      at.z=range(start.z,end.z,cross);
      at.y=range(start.y,end.y,up?1-(1-u)**power:u**power)+4*arc*u*(1-u);
      const tension=pulse(elapsed/gather,0,1),impact=pulse(settle,0,1);
      const strength=disc?1:small?.52:1;
      nav.air=pulse(u,0,.93)*strength;
      nav.hind=clamp(pulse(u,.14,1.18)+.39*(1-ease(settle/.71))*ease((u-.89)/.11))*strength;
      if(settle>0)nav.hind*=1-ease(settle/.69);
      nav.spring=(tension+.59*impact)*strength;
      nav.press=(.119*tension+.17*impact)*strength;
      nav.pitch=(up?-.302:.25)*nav.air+.13*strength*pulse(u,.62,1)+.04*impact;
      nav.reach=.443*strength*pulse(u,.19,1);
      nav.watch=(up?.84:-.42)*(1-ease(u/.7))*(small?.28:1);
      nav.prepare=tension;
      nav.impact=impact;
      if(disc){
        const amount=wrap(disc.yaw-this.heading);
        turn=Math.sign(amount)*Math.min(Math.abs(amount),dt*4.62);
        this.heading=wrap(this.heading+turn);
        nav.pitch=-.124*nav.air+.11*impact;
        nav.watch=.16+.19*tension-.22*settle;
        nav.retrieve=u>.31;
      }
      if(u===1&&!step.landed){
        step.landed=true;
        callback('land',step.support?.id,Math.min(1,.32+.4*Math.abs(dy)));
      }
      if(settle>=1){
        Object.assign(at,end);
        this.perch=step.support;
        this.ground=step.support?.back.at(-1)||null;
        done();
      }
    }else if(step.mode==='scratch'){
      if(step.age>step.time)done();
      actor.homeYaw=this.heading;
      return;
    }else if(step.mode==='look'){
      nav.watch=ease(step.age/step.time)*.84;
      if(step.age>step.time)done();
    }
    const pivot=Math.min(1,Math.abs(turn)/(4.76*Math.max(dt,.001)));
    const pivotGait=.42*pivot;
    nav.walk=Math.max(gait,pivotGait*(1-nav.run));
    if(nav.cadence<.01)nav.cadence=walkHz*nav.walk*tempo;
    nav.yaw=this.heading;nav.turn=Math.sign(turn)*pivot;
    nav.look=Math.max(-.67,Math.min(.67,aim*.48));
    nav.gaze=nav.look*.63;
    actor.stroll=nav;
  }
}
