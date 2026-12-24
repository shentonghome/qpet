import { Matrix4, Vector3 } from './three.js';
import { clamp, lerp } from './math.js';

// The cloth and the rig share root coordinates. Each sample supports the
// duvet above the visible coat, not the untranslated bind-pose bounding box.
// A spread of parabolas bridges the gaps at the waist and the base of the
// tail. A separable filter rounds the edge where the quilt meets the bed.
const n = 53, scale = 10, ox = 26, oz = 31;
export class QuiltFit {
  heights = new Float32Array(n*n);
  tmp = new Float32Array(n*n);
  matrix = new Matrix4();
  point = new Vector3();

  support(x,y,z) {
    if (y < 0.025 || z > 1.38) return;
    const cx = x*scale+ox, cz = z*scale+oz;
    const rise = y + 0.208;
    const reach = Math.sqrt(rise / 0.037);
    const x0 = Math.max(0, Math.ceil(cx-reach)), x1 = Math.min(n-1, Math.floor(cx+reach));
    const j0 = Math.max(0, Math.ceil(cz-reach)), j1 = Math.min(n-1, Math.floor(cz+reach));
    const grid = this.heights;
    for (let j = j0; j <= j1; j++) {
      const h = rise - 0.037*(cz-j)**2;
      for (let i = x0, at = j*n+i; i <= x1; i++, at++) {
        const k = h - 0.037*(cx-i)**2;
        if (k > grid[at]) grid[at] = k;
      }
    }
  }

  sample(mesh, transform) {
    mesh.updateMatrix();
    const m = this.matrix.multiplyMatrices(transform, mesh.matrix);
    const pos = mesh.geometry.attributes.position, p = this.point;
    const sections = mesh.material.uniforms?.sections?.value;
    // Stride across successive latitude rings, including both flanks.
    for (let i = 0; i < pos.count; i += 7) {
      p.fromBufferAttribute(pos, i);
      if (sections) {
        const f = clamp(16*(1+p.y), 0, 32), a = Math.min(31, Math.floor(f));
        const l = sections[a], r = sections[a+1];
        p.x = lerp(p.x*l.x+l.z, p.x*r.x+r.z, f-a);
        p.z = lerp(p.z*l.y+l.w, p.z*r.y+r.w, f-a);
      }
      p.applyMatrix4(m);
      this.support(p.x,p.y,p.z);
    }
  }

  update({kit, torso, chest, legs, tail, S}) {
    this.heights.fill(0);
    kit.updateMatrix();
    this.sample(torso,kit.matrix);
    this.sample(chest,kit.matrix);
    for (const leg of legs) {
      if (leg.thigh) this.sample(leg.thigh,kit.matrix);
      // The toes can stick out of the turned-down front, the ankles cannot.
      for (const joint of [leg.joint,leg.wrist,leg.foot.position]) {
        const p = this.point.copy(joint).applyMatrix4(kit.matrix);
        this.support(p.x,p.y+0.28,p.z);
      }
    }
    for (let i = 1; i < tail.length; i++) {
      for (let j = 0; j < 6; j++) {
        const p = this.point.copy(tail[i-1]).lerp(tail[i],j/6).applyMatrix4(kit.matrix);
        this.support(p.x, p.y+0.286*S.build[4], p.z);
      }
    }
    const f = this.heights, b = this.tmp;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < f.length-1; i++) b[i] = (f[i-1]+2*f[i]+f[i+1])*0.25;
      for (let i = n; i < f.length-n; i++) f[i] = (b[i-n]+2*b[i]+b[i+n])*0.25;
    }
  }

  at(x,z) {
    const u = clamp(x*scale+ox, 0, n-1.01), v = clamp(z*scale+oz, 0, n-1.01);
    const i = Math.floor(u), j = Math.floor(v), k = i+n*j;
    const f = this.heights;
    return lerp(lerp(f[k],f[k+1],u-i),lerp(f[k+n],f[k+n+1],u-i),v-j);
  }
}
