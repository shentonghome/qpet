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
  }
  rotate(dx, dy, span) {
    this.view.orbitYaw -= dx * TAU / Math.max(205, span * 1.37);
    this.view.orbitPitch = clamp(this.view.orbitPitch + dy * 2.39 / span, -0.24, 0.93);
  }
  bind(canvas, { allowed, cancel, release }) {
    const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const finish = () => {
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
      if (!touch && !(e.button === 1 || (e.button === 0 && e.shiftKey))) return;
      this.points.set(e.pointerId, [e.clientX, e.clientY]);
      if (touch && this.points.size < 2 && !this.active) return;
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
      this.points.set(e.pointerId, [e.clientX, e.clientY]);
      if (!this.active) return;
      stop(e);
      if (e.pointerType === 'touch' && this.points.size < 2) return;
      const dx = (e.clientX - last[0]) / this.points.size;
      const dy = (e.clientY - last[1]) / this.points.size;
      this.travel += Math.hypot(dx, dy);
      this.rotate(dx, dy, Math.min(canvas.clientWidth, canvas.clientHeight));
    }, true);
    const up = (e) => {
      if (!this.points.delete(e.pointerId) || !this.active) return;
      stop(e);
      if (this.points.size) return;
      if (e.type === 'pointerup' && this.travel < 6) this.reset();
      finish();
    };
    for (const name of ['pointerup', 'pointercancel']) document.addEventListener(name, up, true);
    canvas.addEventListener('wheel', (e) => {
      if (!e.shiftKey || !allowed(e)) return;
      stop(e);
      this.view.orbitYaw += clamp((e.deltaY || e.deltaX) * (e.deltaMode ? 0.1 : 0.0036), -0.46, 0.46);
    }, { capture: true, passive: false });
    window.addEventListener('blur', () => { if (this.points.size) finish(); });
  }
}
