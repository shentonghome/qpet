import * as T from '../renderer/three.js';
import { disposePet } from '../renderer/petModel.js';
import { clamp, smooth, TAU, V } from '../renderer/math.js';
import { Stroll } from './stroll.js';
import { RollingBall } from './rolling.js';

// Separate strands follow great circles drawn in overlapping bundles. One
// indexed mesh keeps the draw call cost independent of the amount of yarn.
function skein(radius,dog) {
  const color=dog ? 0x17a397 : 0xe85c63;
  const material=new T.MeshPhongMaterial({color,shininess:6});
  const ball=new T.Mesh(new T.SphereGeometry(radius*0.947,32,21),material);
  const vertices=[],indices=[],colors=[],normal=V(),tangent=V(),axis=V(),p=V();
  const tints=(dog?[0x59d5bf,0x30b2b7,0x98e5d6,0x2faf9e]:[0xff9778,0xf36775,0xffcba8,0xff8191]).map(c=>new T.Color(c));
  for(let i=0;i<8;i++) {
    axis.setFromSphericalCoords(1,0.385+i*0.537,i*1.957);
    const a=V(0,1,0).cross(axis).normalize(), b=axis.clone().cross(a);
    for(let thread=-4;thread<=4;thread++) {
      const start=vertices.length/3;
      const tint=tints[(i+(thread===-3?1:0))%4];
      for(let j=0;j<64;j++) {
        const angle=TAU*j/64;
        normal.copy(a).multiplyScalar(Math.cos(angle)).addScaledVector(b,Math.sin(angle))
          .addScaledVector(axis,thread*0.091+0.023*Math.cos(3*angle+i)).normalize();
        tangent.copy(axis).addScaledVector(normal,-axis.dot(normal)).normalize();
        for(let k=0;k<5;k++) {
          const arc=k*TAU/5;
          p.copy(normal).multiplyScalar(radius*(0.938+0.006*i+0.05*Math.cos(arc)))
            .addScaledVector(tangent,0.05*radius*Math.sin(arc));
          vertices.push(p.x,p.y,p.z);
          colors.push(tint.r,tint.g,tint.b);
          const u=start+j*5,v=start+((j+1)%64)*5,next=(k+1)%5;
          indices.push(u+k,v+k,u+next,u+next,v+k,v+next);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  ball.add(new T.Mesh(geo,new T.MeshPhongMaterial({vertexColors:true,shininess:7})));
  return ball;
}

function playMat(dog) {
  const canvas=document.createElement('canvas');
  canvas.width=768;
  canvas.height=1024;
  const g=canvas.getContext('2d');
  g.beginPath();
  g.roundRect(42,38,684,948,146);
  g.shadowColor='#49392934';
  g.shadowBlur=27;
  g.shadowOffsetY=15;
  const wash=g.createLinearGradient(55,52,691,950);
  wash.addColorStop(0,dog?'#ffecd0':'#dcf1de');
  wash.addColorStop(1,dog?'#f6cf99':'#9dd8c9');
  g.fillStyle=wash;
  g.fill();
  g.shadowColor='transparent';
  g.lineWidth=12;
  g.strokeStyle='#fff9ea';
  g.stroke();
  g.save();
  g.clip();
  for(let i=-950;i<768;i+=11) {
    g.beginPath();
    g.moveTo(i,0);
    g.lineTo(i+992,1024);
    g.strokeStyle='#fff7f343';
    g.lineWidth=3;
    g.stroke();
  }
  g.restore();
  g.setLineDash([10,10]);
  g.lineWidth=4;
  g.strokeStyle='#fff9e4';
  g.beginPath();
  g.roundRect(59,55,650,914,133);
  g.stroke();
  g.setLineDash([]);
  for (const x of [128,640]) for (const y of [206,882]) {
    g.save();
    g.translate(x,y); g.rotate((x<384?-1:1)*0.41);
    g.fillStyle='#fffdf6a5';
    for (const [cx,cy,r] of [[0,0,24],[-29,-26,9],[-10,-43,11],[12,-42,11],[30,-24,9]]) {
      g.beginPath(); g.ellipse(cx,cy,r,r*0.87,0,0,TAU);g.fill();
    }
    g.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const mat=new T.Mesh(new T.PlaneGeometry(6.27,8.12),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  mat.rotation.x=-Math.PI/2;
  mat.position.set(0,-0.074,2.082);
  mat.renderOrder=-12;
  return mat;
}

function shade() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const g=canvas.getContext('2d');
  const fade=g.createRadialGradient(48,48,0,48,48,47);
  fade.addColorStop(0,'#51382a81');
  fade.addColorStop(1,'#64595900');
  g.fillStyle=fade;
  g.fillRect(0,0,96,96);
  const m=new T.Mesh(new T.PlaneGeometry(1.17,0.85),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false
  }));
  m.rotation.x=-Math.PI/2;
  m.renderOrder=-9;
  return m;
}

export class YarnGame {
  active=false;
  mix=0;
  rollAxis=V();
  constructor(api,ui,room) {
    this.api=api;
    this.ui=ui;
    this.root=room;
    const pad=this.pad=room.querySelector('#yarnPad');
    this.counter=room.querySelector('#yarnHits');
    this.note=room.querySelector('#yarnHint');
    room.querySelector('#roomYarn').onclick=()=>this.start();
    room.querySelector('#roomWalk').onclick=()=>this.start('stroll');
    const ray = new T.Raycaster(), floor=new T.Plane(V(0,1,0),0), point=V();
    const guide=e=>{
      if (!this.active || !this.walk || !this.camera) return;
      if(this.ui.home)return this.ui.home.directWalk(e.clientX,e.clientY);
      ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},this.camera);
      if (ray.ray.intersectPlane(floor,point)) this.walk.aim(point.x,point.z);
    };
    pad.onpointermove=e=>{ if (this.pointer?.id===e.pointerId) guide(e); };
    room.querySelector('#yarnStop').onclick=()=>this.finish();
    api.onTilt(({x,y})=>{if(this.active && this.sensing) (this.walk||this.ball).tilt(x,y);});
    api.onConfig(c=>{if(c.floating || c.paused || c.docked) this.finish(true);});
    api.onReset(()=>this.finish(true));
    api.onUi(v=>{if(v==='stop-toy')this.finish();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.finish(true);});
    window.addEventListener('pagehide',()=>this.finish(true));
    pad.onpointerdown=e=>{
      if(!this.active || this.pointer) return;
      this.pointer={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now()};
      pad.setPointerCapture(e.pointerId);
      guide(e);
    };
    pad.onpointercancel=pad.onlostpointercapture=()=>{this.pointer=null;};
    pad.onpointerup=e=>{
      const start=this.pointer;
      if(!this.active || e.pointerId!==start?.id) return;
      this.pointer=null;
      if(this.walk) return guide(e);
      const dx=e.clientX-start.x, dy=e.clientY-start.y;
      if(Math.hypot(dx,dy)<11) {
        // A tap is a gentle pass to the closest waiting paw.
        const target=this.ball.x<0?-0.41:0.41;
        this.ball.flick((target-this.ball.x)*2.3,-6.8);
      } else {
        const k=0.051*clamp(235/Math.max(100,performance.now()-start.t),0.72,1.75);
        this.ball.flick(dx*k,dy*k*1.5);
      }
    };
  }
  start(mode='yarn') {
    if(this.active || !this.ui.ready()) return;
    if(this.group) this.finish(true);
    const {state,config}=this.ui.snapshot();
    if(state.sleeping) return this.ui.toast('等它睡醒再一起玩吧');
    if(state.sick || state.stats.energy<16) return this.ui.toast('今天先陪它休息一会儿吧');
    if(!this.api.playYarn(true,0,mode)) return;
    this.mode=mode;
    // The desktop owner acknowledges the toy over IPC. Until its first
    // posture arrives, the previous rendered pose is not an interruption.
    this.awaitPose=this.api.desktop?2.5:0;
    this.walk=mode==='stroll'?new Stroll():null;
    this.active=true;
    this.sensing=config.capabilities.tilt && config.experience.tilt;
    this.ball=this.walk?null:new RollingBall();
    const dog=window.QPetCore.getBreed(state.pet.breed).species==='dog';
    const group=this.group=new T.Group();
    const mat=this.ui.home?null:playMat(dog);
    if(mat)group.add(mat);
    if (this.walk) {
      if(mat){mat.position.z=0;mat.scale.set(1.29,1.14,1);}
      const marker=this.marker=new T.Mesh(new T.RingGeometry(.176,.209,32),
        new T.MeshBasicMaterial({color:0xfffcdd,transparent:true,opacity:.84,depthWrite:false}));
      marker.rotation.x=-Math.PI/2;
      marker.renderOrder=-8;
      marker.visible=false;
      group.add(marker);
    } else {
      this.wool=skein(this.ball.radius,dog);
      this.shadow=shade();
      group.add(this.shadow,this.wool);
    }
    this.ui.scene.add(group);
    this.ui.playMusic(this.walk?'stroll':'play');
    this.root.style.setProperty('--vista','url("../renderer/places/'+state.pet.breed+'.webp")');
    document.body.classList.add('playing-yarn');
    this.counter.textContent='接球 0 次';
    this.note.textContent=this.api.desktop?'拖动毛线球，或点击传球':
      this.sensing?'轻轻倾斜，或轻点传球':'手指拨球，或轻点传球';
    if(this.walk){
      this.counter.textContent='一起散步';
      this.note.textContent=this.ui.home?(this.sensing?'轻倾或点地面，唤它来散步':'点点地面，唤它来散步'):
        this.sensing?'轻倾设备带路，也可以点地面':'点点地面，带它走一走';
      this.pad.setAttribute('aria-label',this.ui.home?'点点地面，唤它来散步':'点地面带伙伴散步');
    } else this.pad.setAttribute('aria-label','拨动毛线球');
    this.pad.focus({preventScroll:true});
  }
  finish(immediately=false) {
    if(!this.active && !this.group) return;
    if(immediately) this.mix=0;
    if(this.active) {
      this.active=false;
      this.pointer=null;
      document.body.classList.remove('playing-yarn');
      if(this.walk)this.ui.home?.endGuide();
      this.api.playYarn(false,this.walk?.steps??this.ball.hits,this.mode);
      if(this.ball?.hits && !immediately) this.ui.toast('一起接了 '+this.ball.hits+' 次球');
    }
    if(this.actor) this.actor.stroll=this.actor.yarn=null;
    if(!this.mix && this.group) {
      disposePet({group:this.group});
      this.group=this.shadow=this.wool=this.actor=this.marker=this.walk=this.camera=null;
    }
  }
  before(actor,dt) {
    if(!this.group || !actor) return;
    this.actor=actor;
    const ball=this.ball;
    const ready=actor.action===(this.walk?'stand':'sit');
    if(ready)this.awaitPose=0;
    if(this.active&&!ready&&!actor.mods.sleeping&&this.awaitPose>0){
      this.awaitPose-=dt;
      this.group.visible=false;
      return;
    }
    this.group.visible=true;
    if(this.active&&(actor.mods.sleeping||!ready||(this.walk?this.walk.time:ball.seconds)>90))this.finish();
    this.mix=clamp(this.mix+dt*(this.active?2.2:-3.6));
    if(!this.mix) return this.finish(true);
    const k=smooth(0,1,this.mix);
    this.group.scale.setScalar(k);
    if(!this.active) return;
    if (this.walk) {
      if(this.ui.home)this.ui.home.guided(actor,dt,this.walk,this.marker);
      else this.walk.advance(dt,actor);
      const goal=this.walk.destination;
      if(!this.ui.home)this.marker.visible=!!goal;
      if(goal) {
        this.marker.position.set(goal.x,.024,goal.z);
        this.marker.scale.setScalar(1+.15*Math.sin(this.walk.time*4.6));
      }
      const n=this.walk.steps;
      if(n!==this.previousSteps && !(this.walk.time<this.walk.pauseUntil)) {
        this.counter.textContent=n?'一起走了 '+n+' 步':'一起散步';
        this.previousSteps=n;
      }
      return;
    }
    const {x,z,hits}=ball;
    ball.advance(dt,actor.rig.root.scale.x);
    if (hits!==ball.hits) {
      this.counter.textContent='接球 '+ball.hits+' 次';
      this.ui.hit();
    }
    this.shadow.position.set(ball.x,this.ui.home?.world?.group?.visible?.11:-.009,ball.z);
    this.wool.position.set(ball.x,ball.radius+(this.ui.home?.12:.035),ball.z);
    const distance=Math.hypot(ball.x-x,ball.z-z);
    if (distance>0.0001) {
      this.rollAxis.set(ball.z-z,0,x-ball.x).normalize();
      this.wool.rotateOnWorldAxis(this.rollAxis,distance/ball.radius);
    }
    actor.triggerNotice(clamp(ball.x/2.25,-1,1),0.19,true);
    actor.yarn={x:ball.x,z:ball.z,paw:ball.paw,focus:k};
  }
  frame(camera) {
    if(!this.group) return;
    const k=smooth(0,1,this.mix);
    this.camera=camera;
    const tan=Math.tan(camera.fov*Math.PI/360);
    const distance=this.walk ? Math.max(22.8,3.95/(tan*camera.aspect)+3.6) :
      Math.max(21.7,2.96/(tan*camera.aspect)+2.9);
    const target=this.walk?V(.18*this.walk.x,.88,.13*this.walk.z):V(0,1.17,1.91);
    const eye=(this.walk?V(0,.658,.753):V(0,.52,.854)).multiplyScalar(distance).add(target);
    const pos=camera.position.clone(), dir=camera.quaternion.clone();
    camera.position.copy(eye);
    camera.lookAt(target);
    camera.position.lerp(pos,1-k);
    camera.quaternion.slerp(dir,1-k);
  }
}
