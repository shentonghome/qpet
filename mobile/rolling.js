// Metres in the pet's play space, +X right, +Z toward the owner.
// Integrate at small bounded intervals even after an interrupted frame.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export class RollingBall {
  radius=0.337;
  x=-1.18;
  z=4.36;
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
    this.x+=this.vx*h;
    this.z+=this.vz*h;
    const limit=2.16;
    if(Math.abs(this.x)>limit) {
      this.x=clamp(this.x,-limit,limit);
      this.vx*=-0.53;
    }
    if(this.z>5.48) { this.z=5.48; this.vz*=-0.58; }
    const contact=1.358*size+this.radius+0.218;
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
