import {clamp,lerp,smooth,V} from './math.js';

const still = new Set(['idle','sit','stand','loaf','loaf_paws','daze','company','lie','sunbathe','gaze','look','chin_rest']);
const gate=(t,start,end,width)=>smooth(start,start+width,t)*(1-smooth(end-width,end,t));
const ease=(dt,rate)=>1-Math.exp(-dt*rate);

export function decideVisit(state,point,random=Math.random) {
  if(state.sleeping||state.sick||state.stats.energy<26||state.stats.mood<38||
    state.feeling?.until>Date.now()||state.preferences?.quiet)return null;
  const {breed,personality}=state.pet;
  const close=clamp((state.life?.bond||0)/72);
  const eager=personality==='clingy'||['golden','bichon','samoyed','calico'].includes(breed);
  const chance=.34+.22*close+.13*smooth(47,90,state.stats.mood)+(eager?.18:0);
  if(random()>chance)return null;
  // A chin can only come to rest below the eyes. Use a glance for a
  // pointer near the very top rather than cropping away the whole face.
  if(point.y>.48||Math.abs(point.x)>.63||random()<.12)return 'glance';
  if(point.y>.085)return 'sniff';
  const roll=random();
  if(roll<(breed==='siamese'?.57:eager?.43:.27))return 'chin';
  return roll<.72?'rub':'sniff';
}

export class CursorVisit {
  constructor(onChange,random=Math.random){
    this.onChange=onChange;
    this.random=random;
    this.readyAt=0;
    this.point=null;
    this.current=null;
  }
  move(x,y,over,at){
    if(this.current){
      const v=this.current;
      if(Math.hypot(x-v.x,y-v.y)>.37||Math.abs(x)>.78||y>.57)this.leave();
      else {v.tx=x;v.ty=y;}
    }
    if(!over){this.point=null;return;}
    if(!this.point||Math.hypot(x-this.point.x,y-this.point.y)>.072)
      this.point={x,y,since:at,delay:3.25+this.random()*.78};
  }
  leave(immediate=false){
    this.point=null;
    if(!this.current)return;
    if(!immediate){this.current.leaving=true;return;}
    this.current=null;
    this.onChange(false);
  }
  tick(actor,state,t,dt,blocked,hit){
    if(!actor)return;
    if(blocked||!still.has(actor.action)||actor.touch||actor.encounter||actor.sceneShot){
      this.point=null;
      this.leave(true);
    }
    if(!this.current&&this.point&&t>=this.readyAt&&t-this.point.since>=this.point.delay){
      const point=this.point;
      this.point=null;
      if(!hit())return;
      const kind=decideVisit(state,point,this.random);
      this.readyAt=t+(kind?175+145*this.random():35);
      if(kind){
        this.current={kind,x:point.x,y:point.y,tx:point.x,ty:point.y,hx:point.x,hy:point.y,
          eyeX:point.x,eyeY:point.y,start:t,weight:0,side:point.x<0?-1:1};
        this.onChange(true);
      }
    }
    const v=this.current;
    if(v){
      v.time=t-v.start;
      if(v.time>(v.kind==='glance'?2.9:v.kind==='sniff'?5.8:7.25))v.leaving=true;
      v.weight=lerp(v.weight,v.leaving?0:1,ease(dt,v.leaving?6:4.2));
      v.eyeX=lerp(v.eyeX,v.tx,ease(dt,17));v.eyeY=lerp(v.eyeY,v.ty,ease(dt,17));
      v.hx=lerp(v.hx,v.tx,ease(dt,5.8));v.hy=lerp(v.hy,v.ty,ease(dt,5.8));
      if(v.leaving&&v.weight<.015)this.leave(true);
    }
    actor.cursorVisit=this.current;
  }
}

export function visitPose(v,p,dog){
  if(!v)return;
  const t=v.time,w=v.weight;
  p.gazeX=lerp(p.gazeX,.145*v.eyeX,w);
  p.gazeY=lerp(p.gazeY,.135*v.eyeY,w);
  p.earL-=w*.21*gate(t,0,1.2,.32);
  p.earR+=w*.13*gate(t,.16,1.42,.34);
  p.look=lerp(p.look,.45*v.hx,w);
  if(v.kind==='glance'){
    p.nod=lerp(p.nod,-.25*v.hy,w);
    p.tilt=lerp(p.tilt,-.114*v.side,w);
    return;
  }
  const run=gate(t,.58,2.14,.41),rise=smooth(.17,.93,t),arrive=smooth(1.72,2.59,t);
  const rub=v.kind==='rub'?Math.sin(4.17*(t-2.35))*gate(t,2.37,5.97,.69):0;
  const sniff=v.kind==='sniff'?Math.sin(12*t)*gate(t,2.33,4.12,.26):0;
  const rest=v.kind==='chin'?arrive:0;
  const greet=rise*w;
  for(const key of ['loaf','cuffs','lie','curl','nest','bow','yaw','headY','headZ','tailFan','shift','walk'])
    p[key]*=1-greet;
  p.stand=lerp(p.stand,1,greet);
  p.run=lerp(p.run,.59*run,w);
  p.walk+=.287*run*w;
  p.z=lerp(p.z,-.24+1.73*smooth(.63,2.25,t),greet);
  p.x=lerp(p.x,.39*v.hx,greet);
  p.headX=lerp(p.headX,.29*v.hx+.153*rub,greet);
  p.headZ+=(.158*arrive+.046*sniff)*greet;
  p.headY+=(-.196*rest+.061*sniff+.17*v.hy)*greet;
  p.nod=lerp(p.nod,.029-.14*v.hy-.169*rest+.052*sniff,greet);
  p.tilt=lerp(p.tilt,-.085*v.side*arrive+.125*rub,greet);
  p.look+=.175*rub*greet;
  p.wag+=w*(dog?.78:.32)*Math.sin((dog?11:4.6)*t);
  p.smile=lerp(p.smile,.92+.17*rest,greet);
  p.eyes*=1-w*(.64*gate(t,3.08,3.91,.39)+.23*rest);
  p.pupil+=.19*run*w;
}

// Push the lens towards the actual moving muzzle, then truck the camera
// within a small envelope to keep the contact point under the pointer.
// Limb lengths and the physical position of the system cursor never change.
export function visitFrame(camera,actor){
  const v=actor.cursorVisit;
  if(!v||v.kind==='glance')return;
  const rig=actor.rig,head=rig.head,scale=rig.root.scale.x,t=v.time;
  const face=head.getWorldPosition(V());
  const forward=smooth(.57,2.36,t),inFrame=forward*v.weight;
  const pull=gate(t,.05,1.81,.74)*v.weight;
  const distance=(rig.S.dog?8.78:8.12)+Math.max(0,v.y+.23)*3.92;
  camera.translateZ(2.6*scale*pull);
  camera.position.lerp(face.clone().addScaledVector(V(0,.186,distance),scale),inFrame);
  const anchor=rig.face.noseTip.clone();
  if(v.kind==='chin')anchor.add(V(0,-.38,-.177));
  if(v.kind==='rub')anchor.add(V(.53*v.side,-.135,-.29));
  const center=face.clone().addScaledVector(V(0,-.43,0),scale);
  camera.updateMatrixWorld(true);
  const at=camera.getWorldDirection(V()).multiplyScalar(camera.position.distanceTo(center)).add(camera.position);
  camera.lookAt(at.lerp(center,inFrame));
  camera.updateMatrixWorld(true);
  const local=head.localToWorld(anchor).applyMatrix4(camera.matrixWorldInverse);
  const weight=smooth(1.17,2.63,t)*v.weight;
  const nx=clamp(v.hx,-.59,.59),ny=clamp(v.hy+.013,-.79,v.kind==='chin'?.17:.36);
  const proj=camera.projectionMatrix.elements;
  camera.translateX(clamp(local.x+nx*local.z/proj[0],-1.63*scale,1.63*scale)*weight);
  camera.translateY(clamp(local.y+ny*local.z/proj[5],-1.59*scale,1.59*scale)*weight);
  camera.updateMatrixWorld(true);
}
