import * as T from './three.js';

// Preview time is independent of the pet's real clock. Pausing does not
// suspend the host, change a save, or cause elapsed care time on exit.
export class Lab {
  constructor(){this.rate=1;}
  start(actor,command,onRepeat){
    this.onRepeat=onRepeat;
    this.underlying=actor.clock;
    this.now=actor.clock();
    this.at=this.now;
    actor.clock=()=>this.now;
    this.active=true;
    this.paused=false;
    this.step=0;
    this.command(command||{});
  }
  command({rate=1,bones,offline,side,loop,op,face,fragment,strength=1}){
    Object.assign(this,{rate,bones,offline,side,loop,face,fragment,strength});
    if(op==='pause'||op==='step')this.paused=true;
    if(op==='resume')this.paused=false;
    if(op==='step')this.step+=1/30;
  }
  advance(a,dt){
    if(!this.active)return dt;
    a.facePreview={face:this.face,fragment:this.fragment,strength:this.strength};
    const progress=(this.paused?0:Math.min(.12,dt)*this.rate)+this.step;
    this.step=0;
    this.now+=progress;
    if(this.now-this.at>=a.dur){
      if(!this.loop)return -1;
      this.at=this.now;
      a.play(a.action,a.dur*1000,a.actionLabel,{mode:a.mode});
      this.onRepeat?.();
    }
    return progress;
  }
  end(actor){
    if(actor&&this.underlying){
      actor.facePreview=null;
      actor.clock=this.underlying;
      actor.nextBlink=actor.clock()+1.17;
      actor.nextLight=0;
      actor.sleepStart=null;
      actor.sleepSince=null;
    }
    this.active=false;
    this.underlying=null;
    this.onRepeat=null;
    if(this.lines)this.lines.visible=false;
  }
  draw(rig){
    if(this.lines)this.lines.visible=false;
    if(!this.active||!this.bones)return;
    if(!this.lines){
      const geo=new T.BufferGeometry();
      const points=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(new Float32Array(4*6*3),3));
      points.setAttribute('position',geo.getAttribute('position'));
      const lines=this.lines=new T.LineSegments(geo,new T.LineBasicMaterial({
        color:0x176d6d,transparent:true,opacity:.97,depthTest:false,depthWrite:false
      }));
      const dots=new T.Points(points,new T.PointsMaterial({
        size:4,color:0xffb322,transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:false
      }));
      lines.add(dots);
      lines.frustumCulled=dots.frustumCulled=false;
      lines.renderOrder=997;dots.renderOrder=998;
    }
    if(this.lines.parent!==rig.kit)rig.kit.add(this.lines);
    this.lines.visible=true;
    let at=0;
    const attr=this.lines.geometry.getAttribute('position');
    for(const l of rig.legs)for(const v of [l.base,l.joint,l.joint,l.wrist,l.wrist,l.foot.position])
      attr.setXYZ(at++,v.x,v.y,v.z);
    attr.needsUpdate=true;
  }
}
