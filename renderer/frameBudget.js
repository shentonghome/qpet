export function styleFor(prefs,c,inRoom){
  return c?.floating?prefs.floatingQuality:inRoom||c?.worldActive?prefs.worldQuality:prefs.quality;
}

// Count presented frames, not vsync callbacks. Ignore startup, suspend,
// compilation stalls and the intentionally slow settings background.
export class FrameBudget{
  scale=1;
  begin(mode,quality){
    const key=mode+'-'+quality;
    if(this.key===key)return false;
    this.key=key;this.scale=1;this.clear();return true;
  }
  clear(){this.seconds=0;this.count=0;this.good=0;}
  sample(dt,limited){
    if(!(dt>0&&dt<.26)||limited){this.clear();return false;}
    this.seconds+=dt;
    this.count++;
    if(this.seconds<3.8)return false;
    const fps=this.count/this.seconds,old=this.scale;
    this.good=fps>28?this.good+1:0;
    if(fps<21)this.scale=Math.max(.68,old-.16);
    if(this.good>=3){this.scale=Math.min(1,old+.08);this.good=0;}
    this.seconds=this.count=0;
    return this.scale!==old;
  }
}

const restful=new Set(['idle','daze','loaf','loaf_paws','sit','stand','lie','chin_rest',
  'company','sunbathe','belly_sun','herd_watch','curl','paws_sleep','pillow_chin','sleep']);

// A tiny companion shares the display with a foreground app. Limit both the
// drawing buffer and the number of GPU submissions, including on 120 Hz phones.
// The clock for actions and the wall clock for the pet's needs stay independent.
export function overlayRatio(w,h,dpr,quality,conserve=false){
  const [limit,pixels]=conserve||quality==='battery'?[1.2,48000]:
    quality==='ultra'?[2.6,240000]:quality==='fine'?[2.15,154000]:[1.65,90000];
  return Math.min(dpr||1,limit,Math.sqrt(pixels/Math.max(w*h,1)));
}

export function overlayCadence(quality,action,interactive,motion,conserve=false){
  const low=quality==='battery'||conserve;
  if(interactive)return low?20:30;
  if(motion||!restful.has(action))return low?12:quality==='auto'?20:24;
  if(action==='sleep'||action==='curl'||action==='paws_sleep')return low?4:6;
  return low?7:quality==='auto'?10:12;
}

// Do not ask the compositor for every vsync while only drawing a few times
// a second. Keep exactly one timer OR animation callback, even during rapid
// reparenting, pointer bursts and screen lock. New input bypasses an idle wait.
export class SurfaceFrames{
  constructor(draw,host=window){
    this.host=host;
    this.render=t=>{this.raf=0;draw(t);};
    this.wake=()=>{
      this.timer=0;
      if(!this.raf)this.raf=host.requestAnimationFrame(this.render);
    };
  }
  get pending(){return !!(this.timer||this.raf);}
  cancel(){
    if(this.raf)this.host.cancelAnimationFrame(this.raf);
    if(this.timer)this.host.clearTimeout(this.timer);
    this.timer=this.raf=0;
  }
  soon(){
    if(this.timer)this.host.clearTimeout(this.timer);
    this.wake();
  }
  next(hz,t){
    if(this.pending)return;
    const wait=hz?t+1000/hz-this.host.performance.now()-10:0;
    if(wait>5)this.timer=this.host.setTimeout(this.wake,wait);
    else this.wake();
  }
}
