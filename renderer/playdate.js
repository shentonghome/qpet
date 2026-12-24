import { V, TAU, smooth, lerp, clamp } from './math.js';
import { group, bead, stem, discard } from './miniatures.js';
import { PetAnimator } from './animator.js';
import { hitsPet } from './framing.js';
import { gate } from './moves/gestures.js';
const {sin,cos,PI}=Math;
const bump=(t,at,d)=>Math.exp(-(((t-at)/d)**2));

export function yarnBall(scene) {
  const ball=group(scene);
  bead(ball,[0xc33949,0xffaa68],0,0,0,.198);
  for(let i=0;i<9;i++){
    const ring=group(ball);
    ring.rotation.set(i*.443,.82*sin(i),.41*i);
    const points=Array.from({length:12},(_,j)=>[.187*cos(j*.57),.187*sin(j*.57),.066]);
    stem(ring,i%3===1?0xffe695:0xf97669,points,.014);
  }
  ball.visible=false;
  return ball;
}
const nose=actor=>actor.rig.head.localToWorld(actor.rig.face.noseTip.clone());
// Align noses even for a kitten with a large retriever. Feet stay on the
// ground. Neck correction is applied to the next frame before the IK solve.
export function meetNoses(left,right,weight,dt) {
  if(!weight)return;
  const a=nose(left),b=nose(right);
  const gap=.072;
  // A muzzle can clear its partner while the temple still overlaps during
  // a turn. Project a rounded head onto the line joining their centres.
  const center=actor=>actor.rig.head.getWorldPosition(V());
  const radius=actor=>{
    const {S,root,head}=actor.rig;
    const axis=head.getWorldDirection(V());
    return root.scale.x*lerp(1.231*S.head[0],1.086*S.head[2],axis.x**2);
  };
  const centres=center(right).sub(center(left));
  const minGap=Math.sqrt(Math.max(0,(radius(left)+radius(right))**2-centres.y**2-centres.z**2));
  const gapLeft=b.x-a.x-gap;
  const delta=.5*Math.min(centres.x-minGap,gapLeft,Math.min(.91,gapLeft)*weight);
  const h=(b.y-a.y)*.42;
  for(const [pet,s] of [[left,1],[right,-1]]){
    pet.rig.root.position.x+=delta*s;
    pet.rig.root.position.z+=.46*(b.z-a.z)*weight*s;
    pet.meetLift=lerp(pet.meetLift||0,clamp(h*s+(pet.meetLift||0),-.239,.239),clamp(dt*10));
    pet.rig.root.updateMatrixWorld(true);
  }
}
// Both the handoff and the longer visit share one ground plane and a single
// perspective camera. The framing accounts for the tails of grown-up dogs.
export function pairDistance(actors,target,direction,camera) {
  const right=V(0,1,0).cross(direction).normalize(),up=direction.clone().cross(right);
  const tan=Math.tan(camera.fov*PI/360),ratio=tan*camera.aspect;
  const v=V();
  let d=0;
  for(const {rig} of actors){
    const {S,kit,head,tail,legs,root}=rig;
    function fit(point,r,h=r){
      v.copy(point).applyMatrix4(kit.matrixWorld).sub(target);
      const depth=v.dot(direction);
      const sx=(Math.abs(v.dot(right))+r*root.scale.x)/(.954*ratio);
      const sy=(Math.abs(v.dot(up))+h*root.scale.x)/(.932*tan);
      d=Math.max(d,depth+sx,depth+sy);
    }
    fit(head.position,1.331*S.head[0],S.drop?1.36:1.88);
    for(const joint of tail)fit(joint,.322*S.build[4]);
    for(const leg of legs)fit(leg.foot.position,.363);
  }
  return d;
}
export class Playdate {
  constructor(scene,host,guest,record,signal) {
    this.host=host;
    this.guest=new PetAnimator(guest.rig,guest,host.clock);
    this.guest.setModifiers(record.view,record.view.life,{awake:1,seed:.421});
    this.guest.nextLight=host.nextLight;
    this.guest.hour=host.hour;
    this.record=record;
    this.token=record.token;
    this.plan=record.plan;
    this.signal=signal;
    this.ball=yarnBall(scene);
    this.start=host.clock();
    this.taps=[-5,-5];
    this.turn=0;
    this.age=0;
    for(const actor of [host,this.guest]){
      actor.meetLift=0;
      actor.setDragTarget({active:false});
      actor.setCuriousTarget({active:false});
      actor.play('sit',60000,'朋友来玩',{mode:'hold'});
    }
    this.guest.blendFrom=null;
    scene.add(guest.group);
    this.signal(this.token,'ready');
  }
  suggest(token,plan) {
    if(this.token!==token||!plan)return;
    if(this.age<3.12)this.plan=plan;
    else this.next=plan;
  }
  pick(camera,x,y) {
    if(this.leaving)return '';
    if(this.ball.visible){
      const p=this.ball.position.clone().project(camera);
      if(Math.hypot((x-p.x)*camera.aspect,y-p.y)<.117)return 'ball';
    }
    if(hitsPet(camera,this.guest.rig,x,y))return 'guest';
    return hitsPet(camera,this.host.rig,x,y)?'host':'';
  }
  touch(which) {
    if(which==='ball'){
      this.takenAt=this.age;
      return;
    }
    const i=which==='guest'?1:0;
    this.taps[i]=this.age;
  }
  goodbye() {
    if(!this.leaving)this.leaving=this.age+.001;
  }
  update(dt){
    const t=this.age=Math.max(0,this.host.clock()-this.start);
    const out=this.leaving?t-this.leaving:-1;
    if(out>1.69)return false;
    const enter=smooth(.08,1.53,t),exit=smooth(.07,1.62,out);
    const align=gate(t,1.36,3.82,.579)*(1-smooth(0,.71,out));
    const arrival=gate(t,.12,2.464,.588)*(1-exit);
    const hello=gate(t,.41,3.87,.816)*(1-smooth(0,.43,out));
    const cycle=Math.floor(Math.max(0,t-3.48)/20);
    if(cycle!==this.turn){
      this.turn=cycle;
      const alternatives=['mimic','greet','ball','nap'];
      const allowPlay=[this.host,this.guest].every(a=>a.mods.energy>=27&&a.mods.mood>=26&&!a.mods.thirst&&!a.mods.hunger);
      const game=!allowPlay?'nap':alternatives[(alternatives.indexOf(this.plan.game)+1)%4];
      this.plan=(allowPlay&&this.next)||{...this.plan,game,first:this.plan.first==='guest'?'host':'guest'};
      this.next=this.takenAt=null;
    }
    const {game,first,pause}=this.plan;
    const phase=t-3.48-cycle*20;
    const w=gate(phase,.06,19.71,1.04)*(1-smooth(0,.83,out));
    const ball=game==='ball'?gate(phase,.63,11.98,.579)*(1-smooth(0,.335,out))*
      (this.takenAt==null?1:1-smooth(0,.271,t-this.takenAt)):0;
    const nap=game==='nap'?w:gate(phase,12.8,19.58,1.58)*(1-smooth(0,.73,out));
    const beat=Math.max(0,(phase-1.79)/2.12);
    const firstSide=first==='guest'?1:-1;
    const partnerW=enter*(1-exit);
    for(let i=0;i<2;i++){
      const a=i?this.guest:this.host,dog=a.rig.S.dog;
      const s=i?1:-1;
      const lead=firstSide===s;
      const u=phase-(lead?0:pause);
      const happy=bump(t-this.taps[i],.41,.39);
      const copying=bump(t-this.taps[1-i],.86,.316);
      const mirroring=game==='mimic'?w:0;
      const wave=mirroring*(gate(u,1.18,3.367,.418)+gate(u,7.68,9.66,.56));
      const listen=bump(u,4.62,.635)*mirroring;
      const toward=game==='greet'?gate(u,.911,4.873,.99)*w:0;
      const blink=game==='greet'?bump(u,2.726,.45):.126*bump(u,4.73,.434);
      const towardsBall=ball*bump(beat,Math.max(0,Math.round((beat-(lead?0:1))/2)*2+(lead?0:1)),.147);
      const lift=.223*towardsBall+wave*(dog?.512:.562)+toward*.159;
      const yaw=lerp(.185+.153*ball+.225*toward+.526*nap,PI*.5,hello);
      const near=lerp(1.58+.265*ball+.549*nap+.165*toward,2.297+(dog?.155:0),hello);
      const x=i?lerp(7.52,near,partnerW):-near*partnerW;
      const stand=Math.max(nap,arrival,hello,smooth(0,.41,out));
      a.encounter={
        x,z:nap*.096*s,yaw:i?lerp(-PI*.5,-yaw,enter)+PI*.969*smooth(0,.732,out):-s*yaw*partnerW,
        look:-s*(.069*(1-hello)+.178*toward+.188*ball+.095*copying-.616*nap),
        walk:gate(t,.081,1.561,.445)*(i?1:.43)+gate(out,.137,1.682,.35)*(i?1:.42),
        stand,lie:nap,loaf:dog?0:nap*.991,cuffs:lead?0:nap,tailSide:t>.86&&out<.58?s:1,
        jaw:dog?.32*(1-hello)*(1-nap):0,tongue:dog?.348*(1-hello)*(1-nap):0,
        headY:(a.meetLift||0)*align+.034*sin(t*11.2)*hello-.08*listen+(dog?.104:.267)*nap,
        nod:.084*hello+.241*ball+.043*listen-.087*happy+.094*blink,
        tilt:clamp((-.13*listen+.142*happy-.093*copying+.086*mirroring*sin(u*2.61))*s,-.18,.18),
        gazeX:-s*(.19*ball+.123*toward),gazeY:-.236*ball,
        wag:(dog?.48:.153)*sin(t*(dog?6.45:1.84))*(1-.723*nap)+.224*happy,
        ears:.16*happy,earR:.18*sin(7*t)*listen,earL:.132*copying,
        pawL:i?lift:0,pawR:i?0:lift,shift:s*lift*.234,
        eyes:clamp(1-.79*happy-.846*blink-(.931+.061*cos(2.2*u))*nap,.018,1),smile:.55+.416*happy,
        pupil:.18+.2*ball
      };
      a.update(dt);
    }
    meetNoses(this.host,this.guest,align,dt);
    this.ball.visible=ball>.01;
    if(this.ball.visible){
      const foot=(actor,side)=>actor.rig.legs.find(l=>l.front&&l.s===side).foot.getWorldPosition(V());
      const left=foot(this.host,1),right=foot(this.guest,-1);
      const travel=.5+.5*firstSide*cos(PI*beat);
      const x=lerp(left.x+.39,right.x-.39,travel);
      const z=lerp(left.z,right.z,travel)+.23+Math.abs(sin(PI*beat))*.312;
      this.ball.position.set(x,.198+.063*Math.abs(sin(TAU*beat)),z);
      this.ball.rotation.z=-x/.19;
      this.ball.scale.setScalar(ball);
    }
    if(t>8.46&&!this.remembered&&!this.leaving){
      this.remembered=true;
      this.signal(this.token,'memory',game);
    }
    this.partnerW=partnerW;
    this.hello=hello;
    this.nap=nap;
    this.dt=dt;
    return true;
  }
  frame(camera,view){
    const w=this.partnerW;
    if(!w)return;
    const target=V(0,1.99-.723*this.nap,.275*this.nap);
    const theta=clamp(view.orbitYaw||0,-.49,.49);
    const pitch=clamp(.162+(view.orbitPitch||0)+.317*this.nap,.09,.716);
    const tan=Math.tan(camera.fov*PI/360);
    const width=3.55+1.039*this.hello+.217*this.ball.visible-.228*this.nap;
    const direction=V(sin(theta)*cos(pitch),sin(pitch),cos(theta)*cos(pitch));
    const base=Math.max(2.49/tan,width/(tan*camera.aspect))+1.21;
    const fit=pairDistance([this.host,this.guest],target,direction,camera);
    const d=Math.max(base,lerp(base,fit,smooth(.844,1,w)));
    this.d=lerp(this.d||d,d,clamp(this.dt*(this.d>d?4:10)));
    const eye=direction.multiplyScalar(Math.max(.981*d,this.d)).add(target);
    const aim=camera.getWorldDirection(V()).multiplyScalar(13).add(camera.position);
    camera.position.lerp(eye,w);camera.lookAt(aim.lerp(target,w));
    camera.updateMatrixWorld();
  }
  dispose(){
    this.signal(this.token,'end');
    discard(this.ball);
    this.host.encounter=null;
    this.host.meetLift=0;
    if(this.host.lastPose)Object.assign(this.host.lastPose,{x:0,z:0,yaw:0});
    this.host.petX=this.host.petYaw=0;
  }
}
