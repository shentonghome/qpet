import * as T from './three.js';
import { clamp, lerp, smooth, TAU } from './math.js';

// Fabric, binding, stitches and motif. Draw once per pet. No images, remote
// fonts, extra textures per frame or platform-specific emoji are needed.
const fabric = {
  siamese: ['#72a3cd', '#cee8f3', '#fff5cc', '#fff0a2'],
  british: ['#a399c5', '#e4d9f0', '#fff5ec', '#725a9a'],
  orange: ['#ffdb99', '#ef9461', '#fff2dc', '#e67631'],
  american: ['#80cbbb', '#d2ebe1', '#fef2c3', '#fff4bf'],
  husky: ['#5287b2', '#bbdfef', '#effcff', '#d5f5ff'],
  golden: ['#eba653', '#ffe4ae', '#9d5525', '#fffbe6']
};
const { cos, sin, abs, PI } = Math;
function pattern(breed) {
  const [base, trim, thread, accent] = fabric[breed];
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 640;
  const pen = c.getContext('2d');
  pen.fillStyle = base;
  pen.fillRect(0, 0, c.width, c.height);
  function oval(x, y, w, h, color, tilt = 0) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.ellipse(x, y, w, h, tilt, 0, TAU);
    pen.fill();
  }
  function motif() {
    if (breed === 'siamese') {
      pen.fillStyle = accent;
      pen.beginPath();
      pen.arc(0, 0, 25, 0.32, PI * 1.51);
      pen.bezierCurveTo(-9, 3, 8, 13, 24, 8);
      pen.fill();
      oval(16, -14, 4, 4, '#fff8ed');
    } else if (breed === 'orange') {
      oval(0, 1, 21, 20, accent);
      oval(8, -18, 12, 5, '#779360', -0.46);
      oval(-10, -6, 3, 5, trim, 0.47);
    } else if (breed === 'american') {
      pen.fillStyle = accent;
      pen.beginPath();
      for (let k = 0; k < 10; k++) {
        const t = TAU * k / 10, r = k % 2 === 0 ? 25 : 12;
        pen.lineTo(sin(t) * r, -cos(t) * r);
      }
      pen.fill();
    } else if (breed === 'husky') {
      pen.strokeStyle = accent;
      pen.lineWidth = 4;
      pen.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        pen.rotate(TAU / 6);
        pen.beginPath();
        pen.moveTo(0, 0);
        pen.lineTo(0, 27);
        pen.moveTo(-7, 20);
        pen.lineTo(0, 14);
        pen.lineTo(7, 20);
        pen.stroke();
      }
    } else if (breed === 'golden') {
      for (let k = 0; k < 6; k++) {
        pen.rotate(TAU / 6);
        oval(0, 14, 7.3, 12.5, accent);
      }
      oval(0, 0, 7, 7, '#c97440');
    }
  }
  if (breed === 'british') {
    for (let i = 0; i < c.width; i += 80) {
      for (const [offset, w, tint] of [[0, 32, '#fffbef62'], [41, 6, '#7565a683']]) {
        pen.fillStyle = tint;
        pen.fillRect(i + offset, 0, w, c.height);
        pen.fillRect(0, i + offset, c.width, w);
      }
    }
  } else {
    for (let j = 0; j < 5; j++) {
      for (let i = 0; i < 7; i++) {
        pen.save();
        pen.translate(57 + i * 113 + (j % 2) * 49, 100 + j * 106);
        pen.rotate(0.25 * sin(5 * j + 2 * i));
        motif();
        oval(48, 45, 4, 4, thread);
        pen.restore();
      }
    }
  }
  pen.strokeStyle = trim;
  pen.lineWidth = 54;
  pen.strokeRect(0, 0, c.width, c.height);
  pen.fillStyle = trim;
  pen.fillRect(0, 0, c.width, 54);
  pen.strokeStyle = thread;
  pen.lineWidth = 4;
  pen.setLineDash([10, 7]);
  pen.strokeRect(16, 39, c.width - 32, c.height - 55);
  // Thin alternating diagonal threads pick up the light across each fold.
  for (let i = -640; i < c.width; i += 6) {
    pen.strokeStyle = i % 12 ? '#fff9e91e' : '#65456013';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(i, 0); pen.lineTo(i + 640, 640); pen.stroke();
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

const across = 46, along = 38;
export class Blanket {
  constructor(root) {
    this.root = root;
    this.amount = 0;
  }

  build(breed) {
    const geometry = new T.PlaneGeometry(1, 1, across, along);
    geometry.attributes.position.setUsage(T.DynamicDrawUsage);
    const props = typeof document === 'undefined' ? { color: fabric[breed][0] } : { map: pattern(breed) };
    const material = new T.MeshPhongMaterial({ ...props, shininess: 5, specular: 0x111319,
      side: T.DoubleSide, transparent: true });
    this.sheet = new T.Mesh(geometry, material);
    this.sheet.frustumCulled = false;
    this.sheet.name = 'sleep-blanket';
    this.root.add(this.sheet);
  }

  update(a, dt) {
    const p = a.lastPose;
    const show = a.covered && Math.cos(p.flip) > 0.92 && !a.encounter && p.sleep > 0.72 && (a.action === 'sleep' || a.mods.sleeping);
    this.amount = clamp(this.amount + clamp(dt, 0, 0.1) * (show ? 1.3 : -3.2));
    const k = a.quiltWeight = smooth(0, 1, this.amount);
    if (!k) {
      if (this.sheet) this.sheet.visible = false;
      return;
    }
    if (!this.sheet) this.build(a.breed);
    const { kit, root, torso, chest, head, S } = a.rig;
    const mesh = this.sheet;
    mesh.visible = true;
    mesh.material.opacity = smooth(0, 0.49, k);
    mesh.position.copy(root.position);
    mesh.scale.copy(root.scale);
    mesh.quaternion.copy(root.quaternion);
    // Remain on top when a pet rolls onto its back. Sample the posed spine
    // in the unrolled root frame. The leading edge curves behind the cheek.
    kit.updateMatrix();
    const center = torso.position.clone().applyMatrix4(kit.matrix);
    const shoulders = chest.position.clone().applyMatrix4(kit.matrix);
    const cheek = head.position.clone().applyMatrix4(kit.matrix);
    const width = 1.228 * S.build[0] + 0.074 * p.bellyUp;
    const length = 1.68 + 0.98 * (S.build[1] - 1);
    const position = mesh.geometry.attributes.position;
    const tail = center.z - length;
    for (let j = 0; j <= along; j++) {
      const v = j / along, hem = Math.exp(-(((v - 0.037) * 28) ** 2));
      const bend = smooth(0.59, 1.016, v);
      const axis = lerp(shoulders.x, center.x, smooth(0, 0.58, v));
      const height = lerp(shoulders.y + 0.677, center.y + 0.764,
        smooth(0, 0.4, v)) + 0.098 * sin(v * PI) + 0.06 * hem;
      for (let i = 0; i <= across; i++) {
        const u = 2 * i / across - 1, flank = abs(u);
        const fold = sin(17.3 * u + 1.4 * v) + 0.52 * sin(28 * u - 3 * v);
        const x = axis + (sin(u * 1.34) + 0.054 * u + 0.024 * fold * flank) *
          width * (1 - 0.43 * bend + 0.05 * v) * (1 - 0.123 * smooth(0.23, 0, v));
        const neck = smooth(1.31, 0, abs(x - cheek.x));
        const front = shoulders.z + 0.29 - 0.643 * neck + 0.042 * fold - 0.32 * flank ** 5;
        const z = lerp(lerp(tail + 0.47, front, k), tail + 0.24 * u * u, v);
        const drape = Math.pow(Math.max(0, cos(PI * u * 0.5)), 0.76) * (1 - bend);
        const y = 0.026 + 0.023 * sin(7 * u + 3 * v) + drape *
          (height + 0.048 * fold - 0.082 * neck * (1 - v) + 0.33 * (1 - k));
        position.setXYZ(j * (across + 1) + i, x, y, z);
      }
    }
    position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }
}
