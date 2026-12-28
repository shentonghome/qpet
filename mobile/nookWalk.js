import {clamp,smooth} from '../renderer/math.js';
import {discard,fade,group,mount} from '../renderer/miniatures.js';
import {scenery} from '../renderer/scenery.js';

const travel=new Set(['wander','run']);
const calm=new Set(['idle','stand','sit','loaf','loaf_paws','lie','company','daze','chin_rest','look']);
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));

// Positions are model-space ground coordinates. A single companion can
// stroll past the camera, leave the aisle free, and sleep where it stopped.
// Keep this coordinate system separate from the house and overlay cameras.
export class NookWalk{
  constructor(h,ui,random=Math.random){
    this.h=h;this.ui=ui;this.random=random;
    this.places=new Map();this.delay=13+random()*18;
    this.time=0;this.alpha=0;
  }
  dress(place,simple){
    if(place===this.place&&simple===this.simple)return;
    this.place=place;this.simple=simple;
    discard(this.layer);
    this.layer=this.swing=null;this.alpha=0;
    if(!place)return;
    this.layer=group(this.ui.scene);
    this.layer.name='Nook · '+place;
    this.swing=scenery(this.layer,place,{nest:true,simple});
    this.layer.visible=false;
  }
  before(a,dt){
    const h=this.h,{state:s,config:c}=this.ui.snapshot();
    a.nookAt=null;
    if(h.enabled||c.floating||c.paused||c.docked||!this.ui.stage(true)||h.retrieve?.active){
      this.journey=null;return;
    }
    const breed=s.pet.breed;
    if(!this.places.has(breed))this.places.set(breed,{x:0,z:0});
    const at=this.places.get(breed);
    a.nookAt=at;
    if(c.settingsOpen||document.hidden)return;
    dt=clamp(dt,0,.1);
    this.time+=dt;
    const awake=!s.sleeping&&!s.waking&&!s.doze&&!s.sick&&!a.mods.sleeping;
    const walking=awake&&travel.has(a.action);
    if(!walking){
      this.journey=null;
      if(!awake||s.stats.energy<33||s.preferences?.quiet||s.pendingOffer||!this.ui.free()||
        h.book.open||!calm.has(a.action)||a.touch||a.layer||a.moment||a.carried>.01||
        window.QPetPlatform.night(c.experience)||s.behavior?.source==='llm'&&s.behavior.endsAt>Date.now())return;
      this.delay-=dt;
      if(this.delay<=0){
        this.delay=35+this.random()*42;
        h.api.homeMotion('wander',4.4);
      }
      return;
    }
    const fast=a.action==='run';
    if(this.journey?.start!==a.start||this.journey?.breed!==breed){
      const side=Math.abs(at.x)>.36?-Math.sign(at.x):a.wanderDir||1;
      const x=side*(.84+.45*this.random());
      const z=at.z<-.24?.63:at.z>.33?-.76:this.random()<.54?-.82:.56;
      const dx=x-at.x,dz=z-at.z;
      const duration=Math.min(a.dur,fast?2.62:4.35);
      this.journey={start:a.start,breed,at:{...at},dx,dz,length:Math.hypot(dx,dz),
        yaw:Math.atan2(dx,dz),duration,age:0};
      this.delay=30+this.random()*45;
    }
    const j=this.journey;
    j.age+=dt;
    const u=clamp(j.age/j.duration);
    const turn=smooth(.015,.26,u)*(1-smooth(.74,.987,u));
    const advance=smooth(.215,.806,u);
    const prevX=at.x,prevZ=at.z;
    at.x=j.at.x+j.dx*advance;at.z=j.at.z+j.dz*advance;
    const speed=Math.hypot(at.x-prevX,at.z-prevZ)/Math.max(dt,.001);
    const stride=(fast?1.67:1.13)*a.rig.root.scale.x;
    const pace=clamp(speed/stride,.0,fast?2.73:2.13);
    const run=fast?smooth(.73,1.57,speed):0;
    const tip=Math.sin(u*Math.PI);
    a.stroll={x:0,z:0,ready:smooth(0,.16,u)*(1-smooth(.92,1,u)),
      walk:clamp(pace*1.2)*(1-run),run,yaw:wrap(j.yaw*turn),cadence:pace,
      watch:.2*tip,turn:Math.sin(u*2*Math.PI)*Math.sign(j.yaw),look:clamp(j.yaw*.4,-.5,.5)*(1-turn)*tip,
      gaze:-.17*tip};
  }
  frame(camera){
    if(!this.layer)return;
    const h=this.h,c=this.ui.snapshot().config;
    const show=!h.enabled&&!c.floating&&!c.paused&&!c.docked&&this.ui.stage(true)&&
      !h.book.open&&!h.retrieve?.active;
    if(!show){this.layer.visible=false;this.alpha=0;return;}
    const dt=h.dt||.016;
    this.alpha=Math.min(1,this.alpha+dt*2.25);
    const motion=h.reducePeek?0:this.time;
    const limit=Math.min(.73,Math.max(0,1/camera.aspect-1)*.54);
    this.swing(motion,limit);
    // Set the near and far ornaments behind the whiskers. The glass pane is
    // a separate CSS layer, so the physical pieces and coat stay in focus.
    mount(this.layer,camera,Math.max(26,Math.min(51,camera.position.length()+8)));
    const offset=this.layer.scale.x;
    this.layer.translateX(-offset*.058*Math.sin(this.ui.view.orbitYaw||0));
    this.layer.translateY(offset*.042*Math.sin(this.ui.view.orbitPitch||0));
    fade(this.layer,this.alpha*(c.experience.quality==='battery'?.64:.88));
  }
}
