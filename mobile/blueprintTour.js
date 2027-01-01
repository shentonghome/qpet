import * as T from '../renderer/three.js';
import {CloudFlight} from './cloudFlight.js';
import {clamp,lerp,smooth} from '../renderer/math.js';

// Use the resident renderer, light rig and cottage. A proposal is presented
// to the view only. No second canvas or copy of the garden is allocated.
const H=globalThis.QPetHabitat;
const porch={x:.08,y:0,z:5.9};
const front=-.19;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const entrance=3.75;

function outline(){
  const B=H.blueprint,w=B.right-B.left,d=B.front-B.back;
  const slab=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({
    transparent:true,opacity:.26,depthWrite:false,color:'#acf6ed'
  }));
  const edge=new T.LineSegments(new T.EdgesGeometry(slab.geometry),new T.LineDashedMaterial({
    color:'#fffce1',transparent:true,depthWrite:false,dashSize:.34,gapSize:.22
  }));
  edge.computeLineDistances();
  slab.rotation.x=-Math.PI/2;
  slab.position.set(0,B.height,(B.front+B.back)/2);
  slab.add(edge);
  return slab;
}

// Fit in camera space, leaving room for the controls on a wide phone.
// Measured in metres in the actual building, including both storeys.
export function frameHome(camera,yaw,pitch,inside,loft,close){
  const side=Math.sin(yaw),face=Math.cos(yaw),up=Math.cos(pitch),down=Math.sin(pitch);
  const half=Math.tan(camera.fov*Math.PI/360),wide=camera.aspect>1.24;
  const attic=loft?3:0;
  const y=inside?.5+attic:(wide&&!close?1.45+attic*.14:3.3+attic*.48);
  const z=inside?-2:(close?-.96:wide?8.1:4.75);
  let distance=0;
  const fit=(width,back,front,h)=>{
    for(let i=0;i<4;i++){
      const x=i&1?width:-width,dz=(i&2?back:front)-z;
      const d=x*side+dz*face;
      const rise=(h-y)*up-d*down;
      const horizontal=Math.abs(x*face-dz*side)/camera.aspect;
      distance=Math.max(distance,d*up+(h-y)*down+Math.max(horizontal/.91,
        rise/(wide?.89:.82),-rise/(wide?.53:.75))/half);
    }
  };
  if(!inside){
    fit(9.1,-8.43,4.31,3.1+attic);
    fit(8.92,-2.38,-1.63,5.61+attic);
    fit(3.38,-8.43,5.55,6.48+attic);
    if(!close)fit(9.55,4.25,22.7,-.35);
  }
  fit(8.65,-7.86,3.92,inside?attic:0);
  return {x:0,y,z,distance,azimuth:yaw,elevation:pitch,unfold:inside?0:1};
}

function dissolve(a,b,t){
  return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t),
    distance:lerp(a.distance,b.distance,t),azimuth:a.azimuth+wrap(b.azimuth-a.azimuth)*t,
    elevation:lerp(a.elevation,b.elevation,t),unfold:lerp(a.unfold,b.unfold,t)};
}

export class HouseTour{
  constructor(studio,replacing){
    this.studio=studio;
    this.h=studio.h;
    this.dialog=studio.chooser;
    this.world=this.h.world;
    this.savedFloor=this.world.floorChoice;
    this.reduced=!!window.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
    this.world.homecoming=this;
    this.stagePet=replacing?null:porch;
    this.heading=replacing?undefined:Math.PI;
    this.elapsed=this.reduced||replacing?entrance:0;
    this.yaw=this.aimYaw=front;
    this.pitch=this.aimPitch=.44;
    this.indoor=0;
    this.upper=0;
    if(!this.elapsed)this.flight=new CloudFlight(this.world);
    this.phase(this.elapsed?'choose':'arrival');
  }
  phase(value){
    this.dialog.dataset.phase=value;
    this.status=value;
    if(value!=='arrival'){this.flight?.dispose();this.flight=null;}
  }
  preview(layout,inside,floor){
    const {world}=this;
    this.coast=H.styleOf(layout)==='dog';
    if(world.layout!==layout)world.setLayout(layout);
    if(inside!==this.inside){
      this.aimYaw=front;
      this.aimPitch=inside?.91:.44;
      this.close=false;
    }
    this.inside=inside;
    this.deck=floor;
    this.empty=!layout.plan?.stairs;
    if(this.status!=='arrival')this.phase(inside?'inside':'choose');
    if(!this.empty&&this.slab)this.slab.visible=false;
  }
  orbit(dx,dy){
    if(this.status==='arrival'||this.status==='entering')return;
    this.close=true;
    this.aimYaw-=dx*5.4;
    this.aimPitch=clamp(this.aimPitch+dy*1.9,this.inside?.48:.18,this.inside?1.38:.94);
  }
  enter(){
    const h=this.h;
    this.phase('entering');
    this.elapsed=0;
    this.start=this.last;
    this.world.floorChoice=0;
    this.stagePet=null;
    h.walk.cancel();
    if(this.awake()){
      h.walk.at={...h.walk.space.anchor(porch),y:0};
      h.walk.heading=Math.PI;
    }
    this.heading=undefined;
  }
  awake(){
    const {state}=this.h.ui.snapshot();
    return !state.sleeping&&!state.sick;
  }
  tick(dt){
    const h=this.h;
    if(document.hidden||h.ui.snapshot().config.paused)return;
    // Loading the first shader may span several display frames. Always
    // present the start of the descent, even on a cold mobile launch.
    if(this.status==='arrival')dt=this.last?Math.min(.065,dt):0;
    this.elapsed+=dt;
    const t=this.elapsed;
    if(this.status==='entering'){
      if(!this.started&&t>1.19){
        this.started=true;
        if(this.awake())h.api.homeMotion('sniff',1.36);
      }
      if(!this.walking&&t>2.36){
        this.walking=true;
        // The walk points into the house. At the doorway turn on the paws
        // before handing the camera back, so our host greets us face to face.
        if(this.awake())h.goTo({x:0,z:2.52},{yaw:-.11,swift:true});
      }
      if(this.walking&&!h.walk.moving)this.studio.finishMove();
      return;
    }
    if(this.status==='arrival'){
      if(t>3.35&&this.flight){this.flight.dispose();this.flight=null;}
      if(this.awake()){
        this.heading=Math.PI*(1-smooth(2.39,3.52,t));
        if(t>2.4&&!this.looked){
          this.looked=true;
          h.api.homeMotion('look',2.47);
        }
      }
      if(t>=entrance)this.phase('choose');
    }
    const k=this.reduced?1:1-Math.exp(-dt*9);
    this.yaw+=wrap(this.aimYaw-this.yaw)*k;
    this.pitch=lerp(this.pitch,this.aimPitch,k);
    this.indoor=clamp(this.indoor+(this.inside?1:-1)*(this.reduced?1:dt*1.34),0,1);
    this.upper=lerp(this.upper,this.deck||0,k);
    this.detail=lerp(this.detail||0,this.close?1:0,k);
    this.world.floorChoice=this.inside?this.deck:0;
    if(this.inside&&this.empty&&!this.slab){
      this.slab=outline();this.world.group.add(this.slab);
    }
    if(this.slab){
      this.slab.visible=this.empty&&this.indoor>.26;
      this.slab.material.opacity=(.1+.22*this.upper)*this.indoor;
      this.slab.children[0].material.opacity=this.indoor;
    }
  }
  shot(camera,target){
    const t=this.elapsed;
    const fit=(inside,loft,close)=>frameHome(camera,this.yaw,this.pitch,inside,loft,close);
    const broad=fit(false,!this.empty,false),cottage=fit(false,!this.empty,true);
    const approach=Math.max(0,1-cottage.distance/broad.distance);
    const outside=dissolve(broad,cottage,lerp(Math.min(.81,.16/Math.max(.01,approach)),1,this.detail));
    const inside=dissolve(fit(true,false,true),fit(true,true,true),this.upper);
    let shot=dissolve(outside,inside,smooth(0,1,this.indoor));
    const portrait=Math.max(1,.84/camera.aspect);
    if(this.status==='arrival'){
      const side=this.coast?1:-1;
      // Keep the stream and the house in view through the opening in the
      // clouds. Save the first pet close-up until after the player chooses.
      const high={x:side*6.8,y:1,z:9,distance:broad.distance*2.25,azimuth:side*.72,elevation:1.22,unfold:1};
      const estate=frameHome(camera,-.19,.82,false,!this.empty,false);
      shot=dissolve(high,estate,smooth(0,2.68,t));
      shot=dissolve(shot,outside,smooth(2.24,entrance,t));
    }
    if(this.status==='entering'){
      const at=this.h.walk.at;
      const step=smooth(1.35,2.32,t);
      const door={x:at.x,y:Math.max(0,at.y)+.56,z:at.z-.22,
        distance:(4.62+.7*portrait)*(1-.14*step),azimuth:-.9+.78*step,elevation:.24+.24*step,unfold:0};
      shot=dissolve(this.start||inside,door,this.reduced?1:smooth(0,1.42,t));
    }
    this.last=shot;
    target.set(shot.x,shot.y,shot.z);
    return shot;
  }
  dispose(){
    this.flight?.dispose();this.flight=null;
    if(this.slab){
      this.slab.removeFromParent();
      this.slab.traverse(node=>{node.geometry.dispose();node.material.dispose();});
    }
    this.world.homecoming=null;
    this.world.floorChoice=this.savedFloor;
  }
}
