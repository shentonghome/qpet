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
    this.view.orbitPitch = clamp(this.view.orbitPitch + dy * 2.39 / span, -0.24, 0.93);
  }
  interrupt() {
    if(this.points.size)this.finish?.();
  }
  bind(canvas, { allowed, cancel, release, empty, tap, pan, slide, center, desktopWorld, takeOver }) {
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
    canvas.addEventListener('pointerdown', (e) => {
      if (!allowed(e) && !this.points.size) return;
      const touch = e.pointerType === 'touch';
      const floorClick=!touch&&desktopWorld?.()&&e.button===0&&!e.shiftKey&&empty?.(e);
      if (!touch && !floorClick && !(e.button === 1 || (e.button === 0 && e.shiftKey))) return;
      if(!this.points.size){
        this.single=!!floorClick;this.multi=false;
        this.panning=!touch&&desktopWorld?.()&&e.button===1;
      }
      this.points.set(e.pointerId, [e.clientX, e.clientY]);
      if(touch&&this.points.size===1){
        this.single=!!empty?.(e);
        this.multi=false;
        if(!this.single&&!this.active)return;
      }
      if(this.points.size>1)this.multi=true;
      stop(e);
      if (!this.active) {
        this.active = true;
        this.travel = 0;
        cancel();
        canvas.classList.add('orbiting');
      }
      for (const id of this.points.keys()) capture(id);
    }, true);
    document.addEventListener('pointermove', (e) => {
      const last = this.points.get(e.pointerId);
      if (!last) return;
      const other=this.points.size===2&&[...this.points].find(([id])=>id!==e.pointerId)?.[1];
      this.points.set(e.pointerId, [e.clientX, e.clientY]);
      if (!this.active) return;
      stop(e);
      if (e.pointerType === 'touch' && this.points.size < 2 && this.multi) return;
      const dx = (e.clientX - last[0]) / this.points.size;
      const dy = (e.clientY - last[1]) / this.points.size;
      this.travel += Math.hypot(dx, dy);
      if(!this.travel)return;
      takeOver?.();
      // Pin a room preset before zooming so the first pinch is not lost.
      if(!(other||this.panning||slide?.())||!pan?.(dx,dy))this.rotate(dx, dy, Math.min(canvas.clientWidth, canvas.clientHeight));
      if(other){
        const dist=(x,y)=>Math.max(10,Math.hypot(x-other[0],y-other[1]));
        const ratio=dist(last[0],last[1])/dist(e.clientX,e.clientY);
        this.view.zoom=clamp((this.view.zoom||1)*ratio,.62,2.3);
      }
    }, true);
    const up = (e) => {
      if (!this.points.delete(e.pointerId) || !this.active) return;
      stop(e);
      if (this.points.size) return;
      const short=e.type==='pointerup'&&this.travel<7;
      if(short&&this.multi){this.reset();center?.();}
      finish();
      if(short&&this.single&&!this.multi)tap?.(e);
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
}
