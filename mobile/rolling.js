// Local rig units, +X towards the right paw, +Z towards the toy.
// Integrate at small bounded intervals even after an interrupted frame.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export class RollingBall {
  constructor(track,item,at,meter){
    this.track=track;
    this.item=item;
    this.at={x:at.x,z:at.z};
    this.radius=track.radius/meter;
    this.yaw=Math.atan2(item.x-at.x,item.z-at.z);
    this.s=Math.sin(this.yaw)*meter;this.c=Math.cos(this.yaw)*meter;
    this.x=0;
    this.z=Math.hypot(item.x-at.x,item.z-at.z)/meter;
    this.start=this.z;
  }
  point(x=this.x,z=this.z){
    return {x:this.at.x+this.c*x+this.s*z,y:0,z:this.at.z+this.c*z-this.s*x};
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
    const drag=Math.exp(-1.07*h)*Math.max(0,1-0.31*h/Math.max(speed,0.001));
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
