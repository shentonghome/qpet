import * as T from './three.js';
import {clamp,lerp,smooth,V} from './math.js';

const {sin,cos,PI}=Math;
const group=(parent,x=0,y=0,z=0)=>{
  const g=new T.Group();
  g.position.set(x,y,z);parent.add(g);return g;
};
function mesh(g,geo,mat,x,y,z){
  const m=new T.Mesh(geo,mat);
  m.position.set(x,y,z);g.add(m);return m;
}
const box=(g,c,w,h,d,x=0,y=0,z=0)=>mesh(g,new T.BoxGeometry(w,h,d),c,x,y,z);
const dot=(g,c,x,y,z,w,h,d)=>{
  const m=mesh(g,new T.SphereGeometry(1,18,13),c,x,y,z);
  m.scale.set(w,h,d);return m;
};
function loop(g,side,mat){
  // A strand of satin with its broad side facing the viewer.
  const path=new T.CatmullRomCurve3([[0,0,0],[.37,.45,.055],[.82,.53,.01],[.9,.26,-.034],
    [.63,.09,-.08],[.25,.05,-.13],[0,.04,-.09]].map(([x,y,z])=>V(x*side,y,z)));
  const pos=[],index=[];
  for(let i=0;i<=30;i++){
    const t=i/30,p=path.getPoint(t),dir=path.getTangent(t);
    const w=V(-dir.y,dir.x,.72+sin(2*PI*t)).normalize().multiplyScalar(.127);
    pos.push(...p.clone().sub(w).toArray(),...p.clone().add(w).toArray());
    const k=i*2;
    if(k)index.push(k-2,k-1,k,k,k-1,k+1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(index);geo.computeVertexNormals();
  mesh(g,geo,mat,0,0,0);
}

export class Parcel {
  constructor(scene,pet,arrival=false,{manual=false,brief=false,reduced=false}={}){
    this.scene=scene;
    this.age=0;
    this.duration=brief?2.04:arrival?3.34:2.31;
    this.arrival=arrival;
    // Keep the rig, lid and camera on one timeline. The idle clock is
    // separate so even a long wait can't advance the opening pose.
    this.idle=0;
    this.opened=!manual;
    this.reduced=manual&&reduced;
    this.peek=0;
    this.idleLean=0;
    this.jump=({bichon:.32,husky:.29,tuxedo:.25,devon:.19,ragdoll:.035,british:.045,calico:.1})[pet.breed]??.14;
    this.peekSide=['siamese','devon','shiba','collie'].includes(pet.breed)?-1:1;
    this.pet=pet;
    this.dog=pet.species==='dog';
    const world=this.world=group(scene);
    this.inside=group(scene);
    this.inside.add(pet.group);
    this.walls=[];
    this.carton=group(world);
    const material=(color,metalness=.04)=>new T.MeshStandardMaterial({
      color,roughness:.69,metalness,side:T.DoubleSide});
    const cream=material(0xffe3ab),toast=material(0xde8c55),side=material(0xefab66);
    const blush=material(0xca5154),rose=material(0xea7770),gold=material(0xffb64e,.38);
    const card=material(0xffffe9);
    const h=2.08;
    for(let i=0;i<4;i++){
      const face=group(this.carton);
      face.rotation.y=i*PI/2;
      const wall=group(face,0,0,i%2?1.59:1.33);
      this.walls.push(wall);
      const width=i%2?2.69:3.25;
      box(wall,i%2?side:cream,width,h,.06,0,h/2,0);
      box(wall,toast,width,.067,.071,0,.079,0);
      box(wall,blush,.338,h,.073,0,h/2,0);
      box(wall,rose,.046,h,.08,.119,h/2,0);
      for(const dir of [-1,1]){
        for(let j=0;j<4;j++){
          const a=.41+j*.307;
          box(wall,card,.165,.018,.01,dir*a,h-.442,.034);
        }
      }
      if(!i){
        const medallion=group(wall,0,1.08,.064);
        dot(medallion,gold,0,0,0,.498,.498,.062);
        dot(medallion,card,0,0,.027,.443,.443,.061);
        dot(medallion,blush,0,-.102,.089,.209,.152,.028);
        for(const k of [-1.5,-.5,.5,1.5]){
          dot(medallion,blush,k*.16,.188-.066*k*k,.085,.071,.096,.032).rotation.z=-.275*k;
        }
        for(const dir of [-1,1])for(let j=0;j<2;j++){
          const twinkle=group(wall,(.84+.36*j)*dir,.69+.39*j,.043);
          twinkle.rotation.z=PI/4;
          const size=j===0?.086:.134;
          box(twinkle,toast,size,size,.015);
        }
      }
    }
    this.base=box(this.carton,toast,3.17,.058,2.63,0,.034,0);
    const lid=this.lid=group(world,0,h,0);
    box(lid,toast,3.43,.309,2.88);
    box(lid,side,3.44,.216,2.89,0,.05,0);
    box(lid,rose,.357,.33,2.91);
    box(lid,blush,3.455,.331,.316);
    const bow=group(lid,0,.236,.151);
    loop(bow,1,rose);loop(bow,-1,rose);
    dot(bow,blush,0,.104,.014,.234,.211,.182);
    dot(bow,gold,0,.093,.181,.095,.108,.066);
    this.stars=Array.from({length:10},(_,i)=>mesh(world,new T.OctahedronGeometry(.074+i%3*.023),
      [gold,rose,card][i%3],0,0,0));
    this.shade=dot(world,new T.MeshBasicMaterial({color:0x754b41,transparent:true,opacity:.134,
      depthWrite:false}),0,-.076,0,2.03,.014,1.66);
    this.draw(this.reduced?.31:0);
  }

  unwrap(){
    if(this.opened)return false;
    this.opened=true;
    return true;
  }

  // Only the box and the illustrated invitation open the parcel. This
  // deliberately leaves the edges of the screen safe for stray taps.
  hit(x,y,width,height){
    const unit=Math.min(width,height);
    return Math.abs(x-width/2)<unit*.41&&Math.abs(y-height/2)<unit*.38;
  }

  draw(progress){
    const u=clamp(progress), dog=this.dog;
    const spin=smooth(0,.31,u), bounce=smooth(.22,.26,u)*(1-smooth(.26,.31,u));
    const a=smooth(.31,.466,u), lift=smooth(.43,.643,u), out=smooth(.57,.843,u);
    const tilt=sin(u*53)*smooth(.31,.35,u)*(1-smooth(.36,.426,u));
    const settle=1-smooth(.413,.721,u);
    const {world,inside,lid}=this;
    const s=.016+.984*smooth(0,.214,u);
    const lean=this.idleLean,peek=this.peek;
    world.position.y=1.57*(1-smooth(.07,.277,u))+.168*bounce+1.57*Math.abs(lean);
    world.rotation.y=(this.arrival?.43:PI+.21)*(1-spin)+.136*settle;
    world.rotation.z=lean;
    world.scale.set(s*(1+.043*bounce),s*(1-.113*bounce),s*(1+.043*bounce));
    lid.rotation.z=.061*tilt+.164*a+.348*lift+peek*this.peekSide*.087;
    lid.position.set(-.348*lift,2.08+.062*tilt+1.26*a+1.31*lift+.91*peek*(1-a),-1.25*lift);
    lid.rotation.x=-.5*lift;
    lid.scale.setScalar(Math.max(.001,1-smooth(.471,.623,u)));
    for(const [j,wall] of this.walls.entries()){
      const f=smooth(.547+j*.016,.797+j*.013,u);
      wall.rotation.x=f*PI*.49;
      wall.scale.y=Math.max(.001,1-smooth(.68,.854,u));
    }
    this.carton.scale.setScalar(Math.max(.001,1-smooth(.683,.864,u)));
    this.shade.scale.x=2.03*this.carton.scale.x;
    this.shade.scale.z=1.66*this.carton.scale.x;
    // Peek with the top of the very same rig. The lifted lid clears both
    // ears before the whole weight shifts forward and lands on the desk.
    const rise=Math.max(smooth(.319,.578,u),.42*peek);
    inside.visible=u>.268;
    const size=.41+.255*rise+.335*out;
    inside.scale.setScalar(size);
    const hop=sin(PI*out);
    inside.position.set(.17*this.peekSide*peek,
      .056+.697*rise*(1-smooth(.588,.796,u))+this.jump*hop,-.12+out*.12+.13*hop);
    inside.rotation.z=-.05*this.peekSide*peek;
    inside.rotation.y=(dog?.093:-.136)*(1-out);
    for(let i=0;i<this.stars.length;i++){
      const star=this.stars[i], t=clamp((u-.433-.012*(i%4))/.397);
      star.position.set((i%2?-1:1)*(.63+(1.17+.23*cos(i*1.98))*t),2.23+sin(PI*t)*(1.13+.36*sin(i*1.52))-.77*t,cos(i*2.75));
      star.scale.setScalar(Math.max(.001,sin(PI*t)));
      star.rotation.set(i+4*t,i-3*t,6*t);
    }
    world.visible=u<.872;
    world.updateMatrixWorld(true);inside.updateMatrixWorld(true);
  }

  frame(dt,camera){
    if(this.reduced&&this.opened)return false;
    const delta=this.reduced?0:Math.min(.08,dt);
    if(this.reduced)this.age=this.duration*.31;
    this.age+=delta;
    if(!this.opened&&this.age>=this.duration*.31){
      this.age=this.duration*.31;
      this.idle+=delta;
      // Rock from corner to corner, then peek while the carton is steady.
      const t=this.idle%3.8;
      this.idleLean=.182*sin(12*t)*smooth(.02,.29,t)*(1-smooth(.83,1.34,t));
      this.peek=smooth(1.57,2.03,t)*(1-smooth(2.72,3.16,t));
    }else{
      // A tap in the middle of the peek mustn't slam the lid on the ears.
      this.idleLean*=Math.exp(-delta*14);
    }
    const u=clamp(this.age/this.duration);
    if(this.opened&&this.peek)this.peek=Math.min(this.peek,1-smooth(.444,.57,u));
    this.draw(u);
    const mix=1-smooth(.677,1,u);
    const dist=Math.max(11.46,10.44/camera.aspect);
    const backup=camera.position.clone();
    const rotation=camera.quaternion.clone();
    camera.position.set(.067,4.1,dist);
    camera.lookAt(0,lerp(1.57,1.88,smooth(.19,.76,u)),0);
    camera.position.lerp(backup,1-mix);
    camera.quaternion.slerp(rotation,1-mix);
    return u<1;
  }
  dispose(){
    this.world.removeFromParent();
    this.inside.removeFromParent();
    if(this.pet.group.parent===this.inside)this.scene.add(this.pet.group);
    const mats=new Set();
    this.world.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)mats.add(o.material);});
    for(const m of mats)m.dispose();
  }
}
