// Local rig units, +X towards the right paw, +Z towards the toy.
// Integrate at small bounded intervals even after an interrupted frame.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// World metres, not rig units. Passive nudges and the playable toys share
// the exact swept-disc check, bounded substeps and surface resistance.
// The optional guard is a second swept segment test (e.g. the player's
// reach). Position and velocity stay together so a bump cannot be applied
// twice by a slow frame.
export function rollStep(track,body,dt,{drag=1.65,restitution=.54,loss=.13,guard}={}){
  let distance=0,bumps=0;
  if(!Number.isFinite(dt)||!Number.isFinite(body.vx)||!Number.isFinite(body.vz))return {distance,bumps};
  const clear=p=>track.clear(body,p)&&(!guard||guard(body,p));
  let remaining=clamp(dt,0,.2);
  while(remaining>1e-7){
    const step=Math.min(.01,remaining);
    remaining-=step;
    const speed=Math.hypot(body.vx,body.vz);
    if(speed<.008){body.vx=body.vz=0;break;}
    const decay=Math.max(0,Math.exp(-drag*step)-loss*step/speed);
    body.vx*=decay;body.vz*=decay;
    const {x,z}=body;
    const dest={x:x+body.vx*step,z:z+body.vz*step};
    if(clear(dest)){body.x=dest.x;body.z=dest.z;}
    else{
      const alongX=clear({x:dest.x,z}),alongZ=clear({x,z:dest.z});
      if(alongX&&(!alongZ||Math.abs(body.vx)>Math.abs(body.vz))){
        body.x=dest.x;body.vz*=-restitution;
      }else if(alongZ){
        body.z=dest.z;body.vx*=-restitution;
      }else{
        body.vx*=-restitution;body.vz*=-restitution;
      }
      bumps++;
    }
    distance+=Math.hypot(body.x-x,body.z-z);
  }
  return {distance,bumps};
}

export class RollingBall {
  constructor(track,item,at,meter){
    this.track=track;
    this.item=item;
    this.meter=meter;
    this.radius=track.radius/meter;
    this.rebase(at,item);
  }
  rebase(at,point){
    const meter=this.meter;
    this.at={x:at.x,z:at.z};
    this.yaw=Math.atan2(point.x-at.x,point.z-at.z);
    this.s=Math.sin(this.yaw)*meter;this.c=Math.cos(this.yaw)*meter;
    this.vx=this.vz=this.ax=this.az=this.x=0;
    this.z=Math.hypot(point.x-at.x,point.z-at.z)/meter;
    this.start=this.z;
  }
  put(point){
    const dx=point.x-this.at.x,dz=point.z-this.at.z;
    this.x=(dx*this.c-dz*this.s)/(this.meter*this.meter);
    this.z=(dz*this.c+dx*this.s)/(this.meter*this.meter);
  }
  point(x=this.x,z=this.z){
    return {x:this.at.x+this.c*x+this.s*z,y:0,z:this.at.z+this.c*z-this.s*x,
      ...(this.track.deck?{deck:1}:{})};
  }
  input(x,z,view){
    // A swipe to the right follows the screen, even mid-camera turn.
    const c=Math.cos(view-this.yaw),s=Math.sin(view-this.yaw);
    return [x*c+z*s,z*c-x*s];
  }
  pass(){
    const target=this.x<0?-.41:.41;
    this.flick((target-this.x)*2.3,-6.8);
  }
  vx=0;
  vz=0;
  seconds=0;
  hits=0;
  ax=0;
  az=0;
  paw=null;
  next=0;

  tilt(x,z) {
    this.ax=clamp(Number(x)||0,-1,1)*12;
    this.az=clamp(Number(z)||0,-1,1)*12;
  }
  flick(dx,dz) {
    if(!Number.isFinite(dx) || !Number.isFinite(dz)) return;
    const factor=Math.min(1,9/Math.max(Math.hypot(dx,dz),0.001));
    this.vx=dx*factor;
    this.vz=dz*factor;
  }
  advance(dt,size=1) {
    let remaining=clamp(dt,0,0.12);
    while (remaining>1e-6) {
      const h=Math.min(remaining,1/100);
      this.step(h, size);
      remaining-=h;
    }
  }
  step(h,size) {
    this.seconds+=h;
    if(this.paw) {
      const p=this.paw;
      p.age+=h;
      if(p.age<0.158) return;
      if(!p.hit) {
        p.hit=true;
        this.hits++;
        this.vz=5.6+0.46*Math.cos(this.hits*2.8);
        this.vx=-p.side*(0.9+1.19*Math.sin(this.hits*2.15));
        this.next=this.seconds+0.85;
      }
      if(p.age>=0.52) this.paw=null;
    }
    const speed=Math.hypot(this.vx,this.vz);
    const drag=Math.exp(-1.07*h*(this.dragMultiplier||1))*Math.max(0,1-0.31*h/Math.max(speed,0.001));
    this.vx=this.vx*drag+this.ax*h;
    this.vz=this.vz*drag+this.az*h;
    if(!this.vx&&!this.vz)return;
    const x=this.x+this.vx*h,z=this.z+this.vz*h;
    // Keep a clear line to the toy's original spot so putting it away
    // cannot cut through a chair or another ball after a diagonal flick.
    if(this.vx){
      if(Math.abs(x)>2.16||!this.track.clear(this.item,this.point(x,this.z)))this.vx*=-.53;
      else this.x=x;
    }
    // The paw taps the lower hemisphere of a full-size ball. Compute its
    // actual reach at paw height rather than using the ball's widest part.
    const contact=1.356*size+Math.sqrt(Math.max(0,(this.radius+.217*size)**2-(this.radius-.364*size)**2));
    if(this.vz){
      if(z>Math.max(5.48,this.start)||!this.track.clear(this.item,this.point(this.x,Math.max(contact,z))))this.vz*=-.58;
      else this.z=z;
    }
    if(this.z<=contact && Math.abs(this.x)<1.12*size && this.vz<0 &&
        this.seconds>=this.next && !this.paw) {
      this.paw={side:this.x<0?-1:1,age:0,hit:false,x:this.x/size};
      this.vx=this.vz=0;
      this.z=contact;
    } else if (this.z<contact) {
      this.z=contact;
      this.vz=Math.abs(this.vz)*0.55;
    }
  }
}
