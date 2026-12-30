import {clamp,smooth} from '../renderer/math.js';
import {discard,fade,group,mount} from '../renderer/miniatures.js';
import {scenery} from '../renderer/scenery.js';
import {NestMotion} from './nestMotion.js';

const travel=new Set(['wander','run']);
const calm=new Set(['idle','stand','sit','loaf','loaf_paws','lie','company','daze','chin_rest','look']);
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));

// Positions are model-space ground coordinates. A single companion can
// stroll past the camera, leave the aisle free, and sleep where it stopped.
// Keep this coordinate system separate from the house and overlay cameras.
export class NookWalk{
  constructor(h,ui,random=Math.random){
    this.h=h;this.ui=ui;this.random=random;
    this.motion=h.api.trackParallax?new NestMotion(h.api,random):null;
    this.places=new Map();this.delay=13+random()*18;
    this.time=0;this.alpha=0;
  }
  cancel(){
    if(this.journey)this.stopped=this.journey.start;
    this.journey=this.outing=null;
  }
  dress(place,simple){
    if(place===this.place&&simple===this.simple)return;
    if(place!==this.place)this.cancel();
    this.place=place;this.simple=simple;
    discard(this.layer);
    this.layer=this.swing=null;this.alpha=0;
    if(!place)return;
    this.layer=group(this.ui.scene);
    this.layer.name='Nook · '+place;
    this.swing=scenery(this.layer,place,{nest:true,simple});
    this.layer.visible=false;
  }
  destination(at,side,kind) {
    // The ornaments occupy the two outer wings. Resolve those wings in
    // camera space, so looking from the far side still sends a pet towards
    // the visible flower rather than away from it.
    const yaw=this.ui.view.orbitYaw||0;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const x=kind==='owner'?.085*side:kind==='keepsake'?1.47*side:1.27*side;
    const z=kind==='owner'?1.12:kind==='keepsake'?.03:-1.22;
    return {x:c*x+s*z,z:c*z-s*x,yaw,kind,side};
  }
  depart(a,at,state){
    const yaw=this.ui.view.orbitYaw||0;
    const horizontal=at.x*Math.cos(yaw)-at.z*Math.sin(yaw);
    const side=Math.abs(horizontal)>.37?-Math.sign(horizontal):this.random()<.5?-1:1;
    const seek=this.place&&this.lastPlace!==this.place||this.place&&this.random()<.58;
    const kind=seek?'keepsake':'corner';
    const route=[{id:'wander',seconds:4.7,target:this.destination(at,side,kind)},
      {id:seek?'sniff':'look',seconds:2.55}];
    const friendly=state.pet.personality==='clingy'||state.pet.personality==='lively';
    if(state.stats.energy>47&&this.random()<(friendly?.85:.62)){
      route.push({id:'run',seconds:2.6,target:this.destination(at,-side,'owner')},
        {id:'nose_touch',seconds:3.8});
    }
    route.push({id:a.rig.S.dog?'lie':this.random()<.5?'loaf':'lie',seconds:14+9*this.random()});
    this.outing={breed:state.pet.breed,place:this.place,route};
    this.advance();
  }
  advance(){
    const plan=this.outing;
    const current=plan.route.shift();
    if(!current){this.cancel();return;}
    this.journey=null;
    plan.current=current;
    plan.started=null;
    plan.wait=0;
    if(this.h.api.homeMotion(current.id,current.seconds)===false)this.cancel();
  }
  before(a,dt){
    const h=this.h,{state:s,config:c}=this.ui.snapshot();
    a.nookAt=null;
    a.nestMotion=null;
    const off=h.enabled||c.floating||c.paused||c.docked||!this.ui.stage(true)||h.retrieve?.active;
    const tilt=!!(this.motion&&!off&&c.capabilities?.tilt&&!c.settingsOpen&&!document.hidden&&
      c.experience.nestParallax&&!h.reducePeek&&!h.book.open&&!h.photo?.active&&
      !c.conserve&&!(c.thermal>=3)&&c.experience.quality!=='battery'&&!a.lastPose?.closeUp);
    if(this.motion&&!tilt)this.motion.step(0,false);
    if(off){
      this.cancel();return;
    }
    const breed=s.pet.breed;
    if(!this.places.has(breed))this.places.set(breed,{x:0,z:0});
    const at=this.places.get(breed);
    a.nookAt=at;
    if(c.settingsOpen||document.hidden){this.cancel();return;}
    dt=clamp(dt,0,.1);
    this.time+=dt;
    const awake=!s.sleeping&&!s.waking&&!s.doze&&!s.sick&&!a.mods.sleeping;
    const walking=awake&&travel.has(a.action);
    const available=awake&&s.stats.energy>=33&&!s.preferences?.quiet&&!s.pendingOffer&&
      !h.book.open&&!a.touch&&!a.layer&&!a.moment&&!(a.carried>.01)&&
      this.ui.free()&&this.ui.stage()&&!window.QPetPlatform.night(c.experience)&&
      !(s.behavior?.source==='llm'&&s.behavior.endsAt>Date.now());
    const plan=this.outing;
    if(tilt){
      const manual=this.ui.manualView()||!!a.touch||a.carried>.01;
      const curious=available&&!plan&&calm.has(a.action)&&Math.abs(this.ui.view.orbitYaw||0)<.9;
      const sniff=this.motion.step(dt,true,manual,curious,s.pet,!!this.place);
      a.nestMotion=this.motion;
      if(sniff&&this.h.api.homeMotion('sniff',2.55)!==false){
        this.delay=Math.max(this.delay,8);
        return;
      }
    }
    if(plan){
      if(!available||plan.breed!==breed||plan.place!==this.place){
        this.cancel();
        return;
      }
      if(plan.started==null){
        if(a.action!==plan.current.id){
          plan.wait+=dt;
          if(plan.wait>.42)this.cancel();
          return;
        }
        plan.started=a.start;
        plan.elapsed=0;
      }
      if(a.start!==plan.started||a.action!==plan.current.id){
        this.cancel();
        return;
      }
      plan.elapsed+=dt;
      const duration=Math.min(a.dur,plan.current.seconds);
      if(plan.elapsed>=duration-Math.min(.19,duration*.055)){
        if(plan.current.target?.kind==='keepsake')this.lastPlace=plan.place;
        this.advance();
        return;
      }
    }
    if(!walking){
      this.journey=null;
      if(plan||!available||!calm.has(a.action))return;
      this.delay-=dt;
      if(this.delay<=0){
        this.delay=35+this.random()*42;
        this.depart(a,at,s);
      }
      return;
    }
    if(this.stopped===a.start)return;
    const fast=a.action==='run';
    if(this.journey?.start!==a.start||this.journey?.breed!==breed){
      const side=Math.abs(at.x)>.36?-Math.sign(at.x):a.wanderDir||1;
      const goal=plan?.current.target;
      const x=goal?.x??side*(.84+.45*this.random());
      const z=goal?.z??(at.z<-.24?.63:at.z>.33?-.76:this.random()<.54?-.82:.56);
      const dx=x-at.x,dz=z-at.z;
      const duration=Math.min(a.dur,fast?2.62:4.35);
      this.journey={start:a.start,breed,at:{...at},dx,dz,length:Math.hypot(dx,dz),
        yaw:Math.atan2(dx,dz),duration,age:0,goal};
      this.delay=30+this.random()*45;
    }
    const j=this.journey;
    j.age+=dt;
    const u=clamp(j.age/j.duration);
    const turn=smooth(.01,.224,u)*(1-smooth(.764,.959,u));
    const advance=smooth(.224,.764,u);
    const prevX=at.x,prevZ=at.z;
    at.x=j.at.x+j.dx*advance;at.z=j.at.z+j.dz*advance;
    const speed=Math.hypot(at.x-prevX,at.z-prevZ)/Math.max(dt,.001);
    const stride=(fast?1.67:1.13)*a.rig.root.scale.x;
    const pace=clamp(speed/stride,.0,fast?2.73:2.13);
    const run=fast?smooth(.73,1.57,speed):0;
    const tip=Math.sin(u*Math.PI);
    const interest=j.goal?.kind==='keepsake'?j.goal.side*smooth(.73,.89,u):0;
    a.stroll={x:0,z:0,ready:smooth(0,.16,u)*(1-smooth(.9,.96,u)),
      walk:clamp(pace*1.2)*(1-run),run,yaw:wrap(j.yaw*turn),cadence:pace,
      watch:.2*tip-.34*Math.abs(interest),turn:Math.sin(u*2*Math.PI)*Math.sign(j.yaw),
      look:clamp(j.yaw*.4,-.5,.5)*(1-turn)*tip+.39*interest,gaze:-.17*tip+.43*interest};
  }
  frame(camera){
    this.motion?.frame(camera,this.ui.view);
    if(!this.layer)return;
    const h=this.h,c=this.ui.snapshot().config;
    const show=!h.enabled&&!c.floating&&!c.paused&&!c.docked&&this.ui.stage(true)&&
      !h.book.open&&!h.retrieve?.active;
    if(!show){this.layer.visible=false;this.alpha=0;return;}
    const dt=h.dt||.016;
    this.alpha=Math.min(1,this.alpha+dt*2.25);
    const motion=h.reducePeek?0:this.time;
    const limit=Math.min(1.3,Math.max(0,1/camera.aspect-1)*.7);
    this.swing(motion,limit,Math.min(.90,Math.max(0,camera.aspect-1)*.61),this.motion);
    // Set the near and far ornaments behind the whiskers. The glass pane is
    // a separate CSS layer, so the physical pieces and coat stay in focus.
    mount(this.layer,camera,Math.max(26,Math.min(51,camera.position.length()+8)));
    const offset=this.layer.scale.x;
    this.layer.translateX(offset*(.045*(this.motion?.x||0)-.058*Math.sin(this.ui.view.orbitYaw||0)));
    this.layer.translateY(offset*(.042*Math.sin(this.ui.view.orbitPitch||0)-.033*(this.motion?.y||0)));
    fade(this.layer,this.alpha*(c.experience.quality==='battery'?.64:.88));
  }
}
