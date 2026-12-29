import * as T from '../renderer/three.js';
import {paperTips} from './flight.js';

// One preallocated strip for both tips. The origin is the room, so each
// sample remains where the paper passed even as the wings roll away.
const count=36,period=1/72;
export class WingWake{
  constructor(group){
    const geo=new T.BufferGeometry(),indices=[];
    this.positions=new T.BufferAttribute(new Float32Array(count*4*3),3).setUsage(T.DynamicDrawUsage);
    this.colors=new T.BufferAttribute(new Float32Array(count*4*4),4).setUsage(T.DynamicDrawUsage);
    this.samples=new Float32Array(count*7);
    for(let i=0;i<count*4;i++){
      this.colors.setXYZW(i,.92,.981,1,0);
      if(i%2===0&&i>=4)indices.push(i-4,i-3,i,i,i-3,i+1);
    }
    geo.setAttribute('position',this.positions);geo.setAttribute('color',this.colors);geo.setIndex(indices);
    const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
    material.forceSinglePass=true;
    this.mesh=new T.Mesh(geo,material);this.mesh.frustumCulled=false;
    this.mesh.name='Wingtip vortices';
    this.tip=new T.Vector3();this.width=new T.Vector3();this.point=new T.Vector3();
    this.tips=[new T.Vector3(),new T.Vector3()];
    this.lastWidth=[new T.Vector3(),new T.Vector3()];
    group.add(this.mesh);this.clear();
  }
  clear(){
    this.n=this.time=this.nextStamp=0;
    this.mesh.visible=false;this.mesh.geometry.setDrawRange(0,0);
  }
  draw(paper,g,eye,dt){
    if(g.stopped||!paper.visible||g.rebound>0||dt>.16){this.clear();return;}
    if(!(dt>0))return;
    const s=this.samples;
    for(let side=0;side<2;side++){
      const v=this.tips[side].fromArray(paperTips[side]).multiply(paper.scale).applyQuaternion(paper.quaternion).add(paper.position);
      if(this.n&&this.point.fromArray(s,1+side*3).distanceTo(v)>.08+(g.speed+5)*dt)this.clear();
    }
    // Keep the live head welded to each tip. Store the history at fixed
    // times, even when the screen presents two or three frames per sample.
    const end=this.time+dt;
    if(!this.n){this.n=1;this.nextStamp=end;}
    while(this.nextStamp<end-1e-6){
      const u=(this.nextStamp-this.time)/dt;
      s.copyWithin(14,7,7*Math.min(this.n,count-1));
      s[7]=this.nextStamp;
      for(let side=0;side<2;side++){
        const offset=1+side*3;
        this.point.fromArray(s,offset).lerp(this.tips[side],u).toArray(s,offset+7);
      }
      this.n=Math.min(this.n+1,count);this.nextStamp+=period;
    }
    this.time=s[0]=end;
    this.tips[0].toArray(s,1);this.tips[1].toArray(s,4);
    if(this.n<2)return;
    const strength=Math.min(1,.11+g.speed*.09+Math.abs(g.bank)*.52+Math.abs(g.pitch)*.3);
    const life=.19+strength*.26;
    let rows=0;
    for(let j=0;j<this.n;j++){
      const t=Math.min(1,(this.time-s[j*7])/life);
      for(let k=0;k<2;k++){
        const ix=4*j+2*k,offset=j*7+1+3*k;
        const p=this.point.fromArray(s,offset);
        const w=this.width.subVectors(eye,p);
        this.tip.fromArray(s,j?offset-7:offset);
        const tail=j+1<this.n?offset+7:offset;
        this.tip.x-=s[tail];this.tip.y-=s[tail+1];this.tip.z-=s[tail+2];
        w.cross(this.tip);
        if(w.lengthSq()<1e-10)w.set(1,0,0);
        if(j&&w.dot(this.lastWidth[k])<0)w.negate();
        w.setLength((.004+strength*.006)*(1+.62*t));
        this.lastWidth[k].copy(w);
        this.positions.setXYZ(ix,p.x-w.x,p.y-w.y,p.z-w.z);
        this.positions.setXYZ(ix+1,p.x+w.x,p.y+w.y,p.z+w.z);
        const opacity=strength*(1-t)**1.55*.79;
        this.colors.setW(ix,opacity);this.colors.setW(ix+1,opacity);
      }
      rows++;
      if(t>=1)break;
    }
    this.mesh.visible=rows>=2;this.mesh.geometry.setDrawRange(0,12*Math.max(0,rows-1));
    this.colors.needsUpdate=this.positions.needsUpdate=true;
  }
  dispose(){
    this.clear();this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();
  }
}
