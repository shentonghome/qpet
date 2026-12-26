import { clamp, smooth, lerp } from '../renderer/math.js';

const angle = x => Math.atan2(Math.sin(x),Math.cos(x));
const follow = (v,to,dt,k) => lerp(v,to,1-Math.exp(-dt*k));
const xEdge=2.16, zEdge=2.68;

// Coordinates are on the floor in front of the camera. A positive pitch
// signal means "towards me", so it becomes +Z, never a screen Y offset.
export class Stroll {
  x=0; z=0; yaw=0; time=0;
  speed=0; travel=0; steps=0;
  dx=0; dz=0; signal=-1;
  tilt(right,down) {
    if (!Number.isFinite(right)||!Number.isFinite(down)) return;
    this.dx=clamp(right,-1,1);
    this.dz=clamp(down,-1,1);
    this.signal=this.time;
  }
  aim(x,z) {
    if(!Number.isFinite(x)||!Number.isFinite(z))return;
    this.destination={x:clamp(x,-xEdge,xEdge),z:clamp(z,-zEdge,zEdge)};
  }
  advance(dt,actor) {
    dt=clamp(dt,0,.09);
    this.time+=dt;
    let dx=0,dz=0;
    if (this.destination) {
      const d=this.destination;
      dx=d.x-this.x;dz=d.z-this.z;
      const gap=Math.hypot(dx,dz);
      if (gap<.11) {this.destination=null;dx=dz=0;}
    } else if (this.time-this.signal<.58) {
      dx=this.dx;dz=this.dz;
    }
    // Slow down at a boundary without blocking motion along the other axis.
    dx*=smooth(0,.37,xEdge-this.x*Math.sign(dx));
    dz*=smooth(0,.42,zEdge-this.z*Math.sign(dz));
    const strength=smooth(.075,.86,Math.hypot(dx,dz));
    const target=strength>.01 ? Math.atan2(dx,dz) : this.yaw;
    const error=angle(target-this.yaw);
    const ready=smooth(.21,1.05,this.time);
    const turn=clamp(error*4.8,-2.32,2.32)*ready;
    const k=Math.min(dt,Math.abs(error/turn)||dt);
    this.yaw+=k*turn;
    // Pivot on short alternating steps, then lengthen the stride. Match
    // world speed to the rearward foot travel in the stance phase.
    const aligned=smooth(1.09,.2,Math.abs(error));
    this.speed=follow(this.speed,strength*aligned*ready,dt,8.6);
    const pivot=Math.abs(turn)/2.32;
    const walk=Math.max(.61*pivot,Math.sqrt(this.speed));
    const gait=actor.moves.gait;
    const cadence=gait.walkHz*walk;
    const size=actor.avatar?.dimensions();
    const stride=gait.stride*(size?size.step/size.meter:actor.rig.root.scale.x);
    const distance=dt*cadence*stride*walk*aligned;
    const x=clamp(this.x+Math.sin(this.yaw)*distance,-xEdge,xEdge);
    const z=clamp(this.z+Math.cos(this.yaw)*distance,-zEdge,zEdge);
    this.travel+=Math.hypot(x-this.x,z-this.z);
    this.steps=Math.floor(2*this.travel/stride);
    this.x=x; this.z=z;
    this.look=follow(this.look||0,clamp(error,-.74,.74),dt,11);
    this.gaze=follow(this.gaze||0,clamp(error,-.45,.45),dt,18);
    this.rest=walk<.065 ? (this.rest||0)+dt : 0;
    const watch=smooth(1.4,2.66,this.rest)*(1-smooth(.62,1.82,Math.abs(angle(this.yaw))));
    actor.stroll={x,z,yaw:this.yaw,walk,cadence,turn,look:this.look-this.yawToViewer()*watch*.81,
      gaze:this.gaze,watch,ready};
  }
  yawToViewer() { return angle(this.yaw+Math.atan2(this.x,14-this.z)); }
}
