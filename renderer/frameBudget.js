export function styleFor(prefs,c,inRoom){
  return c?.floating?prefs.floatingQuality:inRoom||c?.worldActive?prefs.worldQuality:prefs.quality;
}

// A requested refresh rate is not a measured frame rate. A panel may be
// running in a lower mode, or the WebView may only receive 60 callbacks/s.
export function foregroundRate(quality,refresh,thermal=0){
  if(thermal>=2||quality!=='ultra')return 60;
  return refresh>=88?90:60;
}

// Count frames submitted by the renderer. Never feed a deliberate pause
// or an idle overlay's slow cadence into the room's resolution controller.
export class FrameBudget{
  scale=1;
  bins=new Uint16Array(81);
  begin(mode,quality){
    const key=mode+'-'+quality;
    if(this.key===key)return false;
    this.key=key;this.room=mode==='world';this.scale=1;this.simple=false;
    this.quality=quality;this.retries=0;this.clear();return true;
  }
  clear(){this.seconds=0;this.count=0;this.good=0;this.bins.fill(0);}
  sample(dt,limited,target=60,thermal=0){
    if(!(dt>0&&dt<.26)||limited){
      if(this.count||this.good)this.clear();
      return false;
    }
    this.bins[Math.min(80,Math.round(dt*1000))]++;
    this.seconds+=dt;
    this.count++;
    if(this.seconds<2.4)return false;
    const fps=this.count/this.seconds,old=this.scale,simple=this.simple;
    let p95=0,n=0;
    while(p95<80&&(n+=this.bins[p95])<this.count*.95)p95++;
    this.bins.fill(0);
    this.fps=fps;this.p95=p95;
    const stable60=target>60&&fps>=57&&fps<=62&&p95<=19;
    const aim=stable60?60:target;
    const late=fps<aim*.91||p95>1550/aim;
    const ceiling=thermal>=3?.76:thermal>=2?.88:1;
    const floor=this.quality==='ultra'?.76:.68;
    this.good=!late&&fps>=aim*.96&&p95<=1260/aim&&thermal<2?this.good+1:0;
    if(late||old>ceiling||thermal>=2&&this.room&&!simple){
      if(this.room&&!simple)this.simple=true;
      else this.scale=Math.max(floor,Math.min(ceiling,old-(fps<aim*.65?.16:.08)));
      if(old!==this.scale||simple!==this.simple)this.retries=Math.min(6,this.retries+1);
    }else if(this.good>=3+this.retries){
      if(old<1)this.scale=Math.min(1,old+.08);
      else this.simple=false;
      if(!this.simple&&this.scale===1)this.retries=0;
      this.good=0;
    }
    this.seconds=this.count=0;
    return this.scale!==old||simple!==this.simple;
  }
}

const restful=new Set(['idle','daze','loaf','loaf_paws','sit','stand','lie','chin_rest',
  'company','sunbathe','belly_sun','herd_watch','curl','paws_sleep','pillow_chin','sleep']);

// A tiny companion shares the display with a foreground app. Limit both the
// drawing buffer and the number of GPU submissions, including on 120 Hz phones.
// The clock for actions and the wall clock for the pet's needs stay independent.
export function overlayRatio(w,h,dpr,quality,conserve=false){
  const [limit,pixels]=conserve||quality==='battery'?[1.2,48000]:
    quality==='ultra'?[3,254000]:quality==='fine'?[2.5,178000]:[2.18,116000];
  return Math.min(dpr||1,limit,Math.sqrt(pixels/Math.max(w*h,1)));
}

export function overlayCadence(quality,action,interactive,motion,conserve=false){
  const low=quality==='battery'||conserve;
  if(interactive)return low?24:60;
  if(motion||!restful.has(action))return low?15:30;
  if(action==='sleep'||action==='curl'||action==='paws_sleep')return low?4:6;
  return low?8:12;
}

// Anticipate a reflex by one quiet frame. Keep the faster cadence through
// the full blink, ear rebound or raised tail, even when the body is still.
export function reflexInMotion(a){
  if(!a)return false;
  const t=a.now,awake=!a.mods?.sleeping;
  return !!(a.chirp||a.dream?.active||a.reaction?.remaining>0||
    awake&&(a.blinkStart>0||a.nextBlink-t<.1||a.nextEar?.some(n=>n-t<.1)||
      a.earStart?.some(n=>n>0)||Math.abs(a.lastPose?.wag)>.32));
}

// Do not ask the compositor for every vsync while only drawing a few times
// a second. Keep exactly one timer OR animation callback, even during rapid
// reparenting, pointer bursts and screen lock. New input bypasses an idle wait.
export class SurfaceFrames{
  constructor(draw,host=window){
    this.host=host;
    this.render=t=>{
      this.raf=0;
      if(this.due&&t<this.due-1.1)this.wake();
      else draw(t);
    };
    this.wake=()=>{
      this.timer=0;
      if(!this.raf)this.raf=host.requestAnimationFrame(this.render);
    };
  }
  get pending(){return !!(this.timer||this.raf);}
  cancel(){
    if(this.raf)this.host.cancelAnimationFrame(this.raf);
    if(this.timer)this.host.clearTimeout(this.timer);
    this.timer=this.raf=this.due=this.rate=0;
  }
  soon(){
    if(this.timer)this.host.clearTimeout(this.timer);
    this.due=this.rate=0;
    this.wake();
  }
  next(hz,t){
    if(this.pending)return;
    // Keep phase on the display clock. Chaining 33ms timers from the *last*
    // presented frame used to slip a whole vsync on 60/90/120Hz panels.
    // Skip missed deadlines on resume instead of replaying late frames.
    if(!hz){this.due=this.rate=0;this.wake();return;}
    const period=1000/hz;
    this.due=hz!==this.rate||!this.due||t-this.due>=period-1.1?t+period:this.due+period;
    this.rate=hz;
    const wait=this.due-this.host.performance.now()-19;
    if(hz<25&&wait>5)this.timer=this.host.setTimeout(this.wake,wait);
    else this.wake();
  }
}
