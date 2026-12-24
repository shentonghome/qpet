// Tiny stage props use the pet's lights. Coordinates on a stage are in
// half-widths of the shorter side, so a star stays round even on a phone.
import * as T from './three.js';
import { clamp, V } from './math.js';

export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  if (parent) parent.add(g);
  g.position.set(x, y, z);
  return g;
}
export function mount(layer, camera, depth) {
  const height = Math.tan(camera.fov * Math.PI / 360) * depth;
  const unit = height * Math.min(1, camera.aspect);
  layer.quaternion.copy(camera.quaternion);
  layer.position.set(0, 0, -depth).applyQuaternion(camera.quaternion).add(camera.position);
  layer.scale.setScalar(unit);
}
export function fade(layer, weight) {
  const k = clamp(weight);
  layer.visible = k > 0.004;
  if (!layer.visible || layer.userData.fade === k) return;
  layer.userData.fade = k;
  layer.traverse(({ material: m }) => {
    if (!m) return;
    if (m.uniforms) m.uniforms.alpha.value = k * m.userData.level;
    else m.opacity = k * (m.userData.level ?? 1);
  });
}
export function discard(root) {
  if (!root) return;
  root.removeFromParent();
  root.traverse(o => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
}
function shape(parent, geometry, color, x, y, z) {
  const shaded = Array.isArray(color);
  if (shaded) {
    const [lo, hi] = color.map(c => new T.Color(c));
    const pos = geometry.attributes.position;
    const tints = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const q = clamp(0.57 + pos.getY(i) * 0.47 - pos.getX(i) * 0.16);
      lo.clone().lerp(hi, q).toArray(tints, i * 3);
    }
    geometry.setAttribute('color', new T.BufferAttribute(tints, 3));
  }
  const m = new T.MeshPhongMaterial({
    color: shaded ? 0xffffff : color, vertexColors: shaded,
    shininess: 23, specular: 0x34302c, transparent: true,
    depthWrite: false, toneMapped: false
  });
  const obj = new T.Mesh(geometry, m);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
export function bead(parent, color, x, y, z, rx, ry = rx, rz = rx, deform) {
  const g = new T.SphereGeometry(1, deform ? 32 : 16, deform ? 20 : 12);
  if (deform) {
    const pos = g.attributes.position;
    const p = V();
    for (let i = 0; i < pos.count; i++) {
      deform(p.fromBufferAttribute(pos, i));
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    g.computeVertexNormals();
  }
  const obj = shape(parent, g, color, x, y, z);
  obj.scale.set(rx, ry, rz);
  return obj;
}
export function stem(parent, tint, points, radius) {
  const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => V(x, y, z || 0)));
  return shape(parent, new T.TubeGeometry(path, 10, radius, 6, false), tint, 0, 0, 0);
}
export function star(parent, x, y, size, color = 0xffb128) {
  return bead(parent, [color, 0xffecac], x, y, 0, size * 0.84, size, size * 0.37, p => {
    const diagonal = Math.abs(Math.sin(Math.atan2(p.y, p.x) * 2));
    const s = 1 - 0.52 * Math.pow(diagonal, 0.62) * Math.hypot(p.x, p.y);
    p.x *= s;
    p.y *= s;
  });
}
export function heart(parent, size) {
  const m = bead(parent, [0xe5325c, 0xff9b8d], 0, 0, 0, size, size, size * 0.57, p => {
    const d = Math.abs(p.x);
    p.x *= 0.95 + 0.41 * p.y;
    p.y += 0.12 * (1 - p.y ** 2) + 0.14 * d - Math.exp(-d * 8) * Math.max(0, p.y) ** 2 * 0.58;
  });
  m.material.specular.set(0x6a4949);
  m.material.shininess = 28;
  return m;
}
export function glow(parent, color, x, y, z, width, height, opacity, cone = false) {
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide,
    uniforms: {
      tint: {value: new T.Color(color)}, alpha: {value: opacity},
      cone: {value: cone ? 1 : 0}
    },
    vertexShader: `
      varying vec2 q;
      void main() {
        q = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float alpha, cone;
      varying vec2 q;
      void main() {
        float x = abs(q.x) / mix(1., 0.50 - 0.42 * q.y, cone);
        float light = 1.0 - smoothstep(0.22, 1.0, length(vec2(x, q.y)));
        gl_FragColor = vec4(tint, light * alpha);
        #include <colorspace_fragment>
      }`
  });
  material.userData.level = opacity;
  const m = new T.Mesh(new T.PlaneGeometry(width, height), material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
