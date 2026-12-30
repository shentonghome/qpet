import {clamp} from '../renderer/math.js';

// All axes use the current display orientation. Positive is right / down.
// Sensor callbacks only change targets. Motion is integrated at render time
// so a slow sensor doesn't make the scene move in visible steps.
// Stronger response to small everyday movements, with unchanged end stops.
function axis(v){
  if(!Number.isFinite(v))return 0;
  const t=clamp((Math.abs(v)-.026)/.974);
  return Math.sign(v)*t*(1.84-.84*t);
}
const ease=(v,t,rate,dt)=>Math.abs(v-t)<.00015?t:v+(t-v)*-Math.expm1(-rate*dt);

export class NestMotion {
  constructor(api,random=Math.random){
    this.api=api;
    this.random=random;
    this.enabled=false;
    this.time=0;
    this.next=4;
    this.reset();
    api.onParallax?.(sample=>this.sample(sample));
  }
  reset(){
    this.tx=this.ty=this.x=this.y=this.depth=0;
    this.sway=this.speed=this.eyeX=this.eyeY=this.headX=this.headY=this.ear=0;
    this.peek=this.side=this.sequence=0;
    this.lastTurn=-10;
    this.paint();
  }
  sample({x,y,reset}){
    if(!this.enabled)return;
    if(reset){this.reset();return;}
    this.tx=axis(x);
    this.ty=axis(y);
  }
  step(dt,enable,manual,curious,pet,randomize=true){
    if(enable!==this.enabled){
      this.enabled=enable;
      this.api.trackParallax(enable);
      if(!enable)this.reset();
    }
    if(!this.enabled)return false;
    dt=clamp(dt,0,.1);
    this.time+=dt;
    const x=manual?0:this.tx,y=manual?0:this.ty;
    this.depth=ease(this.depth,1,6,dt);
    this.x=ease(this.x,x,11,dt);
    this.y=ease(this.y,y,11,dt);
    // A lightly damped pendant lags the hand and settles independently.
    for(let left=dt;left>0;left-=1/90){
      const step=Math.min(left,1/90);
      this.speed+=((this.x-this.sway)*91-11.6*this.speed)*step;
      this.sway=clamp(this.sway+this.speed*step,-1.2,1.2);
    }
    const side=Math.sign(this.x);
    const interested=!manual&&curious;
    let sniff=false;
    if(!interested){
      this.sequence=this.side=this.peek=0;
    }else if(Math.abs(this.x)>.37&&side!==this.side){
      this.sequence=this.time-this.lastTurn<1.8?this.sequence+1:1;
      this.side=side;
      this.lastTurn=this.time;
      this.ear=side;
      if(this.sequence>=3&&this.time>=this.next&&randomize){
        const lively=['clingy','lively','mischievous','curious'].includes(pet.personality);
        this.next=this.time+26+this.random()*24;
        this.sequence=0;
        this.peek=1.7;
        sniff=this.random()<(lively?.52:.29);
      }
    }
    this.peek=Math.max(0,this.peek-dt);
    this.ear=ease(this.ear,0,6,dt);
    // Normally look towards the viewer. Glance down at the swinging toy
    // for a moment when it crosses the scene several times in succession.
    const look=interested?1:0;
    const glance=Math.min(1,this.peek*3);
    this.eyeX=ease(this.eyeX,look*(-x*(1-glance)+this.sway*glance),19,dt);
    this.eyeY=ease(this.eyeY,look*(y*(1-glance)-.62*glance),19,dt);
    this.headX=ease(this.headX,this.eyeX,5.6,dt);
    this.headY=ease(this.headY,this.eyeY,5.6,dt);
    this.paint();
    return sniff;
  }
  paint(){
    const pane=this.pane;
    if(!pane)return;
    // Overscan grows before the translation, including at extreme tilt.
    const k=Math.max(this.depth,Math.abs(this.x),Math.abs(this.y));
    const transform=k&&!pane.hidden?'translate3d('+(-4.65*this.x).toFixed(2)+'%,'+
      (-3.1*this.y).toFixed(2)+'%,0) scale('+(1+.102*k).toFixed(4)+')':'';
    if(this.last!==transform){pane.style.transform=transform;this.last=transform;}
  }
  frame(camera,view){
    if(!this.enabled||!view.ready)return;
    // Apply only to this draw. framePet fits the subject afresh each frame.
    // No angular offsets or zoom are ever written into the saved controls.
    const distance=view.dist*(view.zoom||1);
    // A narrow screen has room above the ears but little space beside
    // the whiskers. Reserve the margin once, so rocking the phone never
    // causes a zoom pulse. On a wide phone protect the foreground paws.
    const margin=.069*this.depth*clamp((.9-camera.aspect)/.35);
    const wide=clamp((camera.aspect-1)/.6);
    if(!(this.x||this.y||margin))return;
    camera.translateZ(-distance);
    camera.rotateY(-.098*this.x*(1-.07*wide));
    camera.rotateX(-.051*this.y*(1-.58*wide));
    camera.translateZ(distance*(1+margin));
    camera.updateMatrixWorld();
  }
}
