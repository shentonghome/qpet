import { clamp, TAU } from './math.js';

// Keep the camera independent from the animal's heading and joints.
// Capture ahead of the normal click / stroke / desktop drag recognisers.
export class Orbit {
  constructor(view) {
    this.view = view;
    this.points = new Map();
    this.active = false;
    this.reset();
  }
  reset() {
    const view = this.view;
    const yaw = view.orbitYaw || 0;
    // Ease home via the shortest arc even after several complete rotations.
    const turns = Math.round(yaw / TAU) * TAU;
    if (view.ready) view.theta -= turns;
    view.orbitYaw = 0;
    view.orbitPitch = 0;
    view.zoom = 1;
  }
  rotate(dx, dy, span) {
    this.view.orbitYaw -= dx * TAU / Math.max(205, span * 1.37);
    this.view.orbitPitch = clamp(this.view.orbitPitch + dy * 2.39 / span, this.view.throwing ? -1.3 : -0.24, this.view.throwing ? .66 : 0.93);
  }
  interrupt() {
    if(this.points.size)this.finish?.();
  }
  bind(canvas, { allowed, cancel, release, empty, tap, pan, slide, center, desktopWorld, takeOver, anchor, touchPan }) {
    const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const finish = this.finish = () => {
      for(const id of this.points.keys()){
        if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
      }
      this.points.clear();
      this.active = false;
      canvas.classList.remove('orbiting');
      release();
    };
    const capture = (id) => {
      try { canvas.setPointerCapture(id); } catch {}
    };
    const down = (e,marker=false) => {
      if (!allowed(e) && !this.points.size) return;
      const touch = e.pointerType === 'touch';
      const floorClick=!touch&&desktopWorld?.()&&e.button===0&&!e.shiftKey&&empty?.(e);
      const rightPan=!touch&&desktopWorld?.()&&e.button===2&&empty?.(e);
      if (!touch && !floorClick && !rightPan && !(e.button === 1 || (e.button === 0 && e.shiftKey))) return;
      if(this.points.size>=2)return;
      if(!this.points.size){
        this.single=!!floorClick;this.multi=false;
        this.panning=touch?!!touchPan?.():!!rightPan||desktopWorld?.()&&e.button===1;
        this.down=[e.clientX,e.clientY];
        this.tolerance=touch?7:4;
        this.dragged=false;
        this.didPan=false;
      }
      this.points.set(e.pointerId, [e.clientX, e.clientY]);
      if(touch&&this.points.size===1){
        this.single=!marker&&!!empty?.(e);
        this.multi=false;
        if(!this.single&&!this.active)return;
      }
      if(this.points.size>1){
        this.multi=true;
        this.pair=this.measure();
        this.pair.mode='';
        this.pair.zoom=this.view.zoom||1;
        this.pair.lastX=this.pair.x;this.pair.lastY=this.pair.y;
      }
      stop(e);
      if (!this.active) {
        this.active = true;
        this.travel = 0;
        cancel();
        canvas.classList.add('orbiting');
      }
      for (const id of this.points.keys()) capture(id);
    };
    canvas.addEventListener('pointerdown',down,true);
    document.addEventListener('pointermove', (e) => {
      const last = this.points.get(e.pointerId);
      if (!last) return;
      const other=this.points.size===2;
      this.points.set(e.pointerId, [e.clientX, e.clientY]);
      if (!this.active) return;
      stop(e);
      if (e.pointerType === 'touch' && this.points.size < 2 && this.multi) return;
      if(other){
        // Pointer events arrive separately for each finger. A temporary
        // midpoint drift while pinching must not detach the follow camera.
        const now=this.measure(),base=this.pair;
        const span=Math.abs(now.span-base.span);
        const drift=Math.hypot(now.x-base.x,now.y-base.y);
        this.travel=Math.max(this.travel,span,drift);
        if(!base.mode){
          if(span<6&&drift<9)return;
          base.mode=span>=drift*1.18?'zoom':'pan';
          this.dragged=true;takeOver?.();
        }
        if(base.mode==='pan'){
          if(pan?.(now.x-base.lastX,now.y-base.lastY))this.didPan=true;
          base.lastX=now.x;base.lastY=now.y;
          if(!base.pinned){base.pinned=true;base.zoom=this.view.zoom||1;}
        }
        if(base.mode==='zoom'||span>12)this.view.zoom=clamp(base.zoom*base.span/now.span,.62,2.3);
        return;
      }
      // Never start moving the world underneath a tap. The origin owns
      // the whole gesture even when a drag later crosses an animal.
      const prev=!this.dragged?this.down:last;
      const dx=(e.clientX-prev[0])/this.points.size,dy=(e.clientY-prev[1])/this.points.size;
      if(!this.dragged&&Math.hypot(dx,dy)<this.tolerance)return;
      this.dragged=true;
      this.travel+=Math.hypot(dx,dy);
      if(!this.travel)return;
      takeOver?.();
      if((this.panning||slide?.())&&pan?.(dx,dy))this.didPan=true;
      else this.rotate(dx,dy,Math.min(canvas.clientWidth,canvas.clientHeight));
    }, true);
    // A touch can synthesize a click on a dialog opened by the same
    // pointerup. Consume only that compatibility event. A new finger,
    // mouse press or a keyboard activation always gets through.
    let handled;
    document.addEventListener('pointerdown',e=>{
      handled=null;
      // A projected marker belongs to the scene for a two-finger gesture.
      // Keep a lone tap on its button until a second touch takes over.
      if(e.pointerType==='touch'&&e.target.closest?.('[data-orbit-pin]'))down(e,true);
    },true);
    document.addEventListener('click',e=>{
      const p=handled;handled=null;
      if(p&&e.detail&&e.timeStamp-p.at<520&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<9)stop(e);
    },true);
    const up = (e) => {
      if (!this.points.delete(e.pointerId) || !this.active) return;
      stop(e);
      if(e.type==='pointercancel'){finish();return;}
      if (this.points.size) return;
      const short=e.type==='pointerup'&&(this.multi?!this.dragged&&this.travel<7:!this.dragged&&
        Math.hypot(e.clientX-this.down[0],e.clientY-this.down[1])<this.tolerance);
      if(short&&this.multi){this.reset();center?.();}
      else if(this.didPan&&e.type==='pointerup')anchor?.(!this.multi);
      finish();
      if(short&&this.single&&!this.multi){
        if(e.pointerType==='touch')handled={x:e.clientX,y:e.clientY,at:e.timeStamp};
        tap?.(e);
      }
    };
    for (const name of ['pointerup', 'pointercancel']) document.addEventListener(name, up, true);
    canvas.addEventListener('wheel', (e) => {
      if ((!desktopWorld?.()&&!e.shiftKey) || !allowed(e)) return;
      takeOver?.();
      if(desktopWorld?.()&&!e.shiftKey){
        stop(e);
        const factor=Math.exp(clamp(e.deltaY*(e.deltaMode?.075:.0011),-.35,.35));
        this.view.zoom=clamp((this.view.zoom||1)*factor,.62,2.3);
        return;
      }
      stop(e);
      this.view.orbitYaw += clamp((e.deltaY || e.deltaX) * (e.deltaMode ? 0.1 : 0.0036), -0.46, 0.46);
    }, { capture: true, passive: false });
    window.addEventListener('blur', () => this.interrupt());
  }
  measure(){
    const [[ax,ay],[bx,by]]=this.points.values();
    return {x:(ax+bx)*.5,y:(ay+by)*.5,span:Math.max(10,Math.hypot(ax-bx,ay-by))};
  }
}
