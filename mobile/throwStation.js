import {Vector3} from '../renderer/three.js';
import {clamp,smooth} from '../renderer/math.js';

// Keep the observer, the point of release and the pet's return marker separate.
export class ThrowStation {
  constructor(source,yaw,track,camera){
    this.base=yaw;this.pitch=.55;this.yaw=yaw;
    this.firstPerson=true;this.distance=1;
    this.target=new Vector3();this.camera=camera;
    this.fov=camera.fov;this.near=camera.near;
    this.deck=track.deck||0;
    const rear={...source};
    for(let i=1;i<=8;i++){
      const p={x:source.x+.12*i*Math.sin(yaw),z:source.z+.12*i*Math.cos(yaw),deck:this.deck};
      if(!track.clear(rear,p))break;
      Object.assign(rear,p);
    }
    this.eye=new Vector3(rear.x,this.deck*3+1.52,rear.z);
  }
  update(view={},frozen=false){
    view.throwing=true;
    if(!frozen){
      this.yaw=this.base+(view.orbitYaw||0);
      this.pitch=clamp(.66+(view.orbitPitch||0),-.64,1.32);
    }
    const c=Math.cos(this.pitch);
    this.target.set(-Math.sin(this.yaw)*c,-Math.sin(this.pitch),-Math.cos(this.yaw)*c).add(this.eye);
    const fov=this.camera.aspect>1.3?76:70;
    if(this.camera.fov!==fov){this.camera.fov=fov;this.camera.updateProjectionMatrix();}
  }
  releasePoint(track,bottom,low=false){
    const p={x:this.eye.x,z:this.eye.z,deck:this.deck};
    const angle=clamp(this.pitch+.16,-.52,1.18);
    const reach=low?.96:Math.cos(angle)*1.27;
    for(let i=1;i<=12;i++){
      const q={x:this.eye.x-reach*i/12*Math.sin(this.yaw),z:this.eye.z-reach*i/12*Math.cos(this.yaw),deck:this.deck};
      if(!track.clear(p,q))break;
      Object.assign(p,q);
    }
    const length=Math.hypot(p.x-this.eye.x,p.z-this.eye.z);
    p.y=Math.max(.18,1.52-bottom-length*Math.tan(angle));
    if(low){
      const settle=smooth(.54,.9,length)*smooth(.24,.65,this.pitch);
      p.y+=(.214-p.y)*settle;
    }
    return p;
  }
  close(){
    this.camera.fov=this.fov;this.camera.near=this.near;this.camera.updateProjectionMatrix();
  }
}
