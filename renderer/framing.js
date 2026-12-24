import { V, clamp, lerp, smooth } from './math.js';

// The welcome carousel and room share the same GPU budget on large tablets.
export function stagePixelRatio(width, height, dpr, touch) {
  if (!touch) return Math.min((dpr || 1) * 1.45, 2);
  return Math.min(dpr || 1, 1.75, Math.sqrt(880000 / (width * height)));
}

// Give a wide action room BEFORE the animal turns or launches. Hold this
// distance through the stride: the tips of the tail and ears move every frame.
function shotDistance(animator) {
  const {
    action,
    rig: { S }
  } = animator;
  switch (animator.layer && !animator.layer.wand ? animator.layer.base : action) {
    case 'sharpen_claws':
    case 'invite':
      return 14.1;
    case 'feed':
    case 'water':
      return S.dog ? 14.7 : 13.85;
    case 'run':
      return S.dog ? 19.75 : 19.2;
    case 'wander':
      return S.dog ? 16.3 : 15.64;
    case 'tailplay':
      return S.dog ? 15.54 : 13.1;
    case 'roll':
      return S.drop ? 14.95 : 14.48;
    case 'pounce':
    case 'hop':
      return 15.61;
    case 'play':
    case 'tease':
      return S.dog ? 17.16 : 13.65;
    case 'sleep':
      return S.drop ? 14.21 : 13.21;
    case 'loaf_paws':
    case 'loaf':
      return 11.98;
    case 'chin_rest':
    case 'lie':
    case 'curl':
    case 'sunbathe':
      return 12.17;
    default:
      return 12.85;
  }
}

export function framePet(camera, animator, dt, view) {
  if (!animator?.lastPose) return;
  const { rig, lastPose: p } = animator;
  const { kit, head, tail, legs, S } = rig;
  const rest = p.lie * (1 - p.nest) * (1 - p.bellyUp) * (1 - smooth(0.05, 0.77, Math.abs(p.flip)));
  let theta =
    0.174 * (1 - p.stand) -
    0.034 * p.stand +
    0.443 * p.dine +
    0.382 * rest +
    0.16 * p.loaf +
    0.379 * p.scratch + 0.24 * (animator.quiltWeight || 0) * (1 - p.nest);
  const watch = animator.curiousW * (1 - animator.dragW);
  theta *= 1 - watch;
  // Keep the raised tail beside the ears, especially in the first greeting.
  if (animator.action === 'stretch') theta += 0.53 * p.bow;
  if (['gaze', 'nose_touch', 'nuzzle', 'peekaboo'].includes(animator.action)) theta = 0;
  if (animator.orientationSource === 'chat') theta *= 0.38;
  const shot=animator.sceneShot;
  if(shot)theta=shot[3];
  const yaw = view.orbitYaw || 0;
  theta += yaw;
  animator.viewerYaw = yaw;
  animator.viewerPitch = view.orbitPitch || 0;
  const elevation = clamp((view.orbitPitch || 0) + (shot?shot[4]:
    0.126 +
    0.085 * p.lie +
    0.084 * rest +
    0.056 * p.scratch +
    0.173 * p.dine +
    0.26 * p.nest +
    0.181 * p.bellyUp +
    0.18 * p.claw +
    0.085 * (animator.quiltWeight || 0) +
    0.048 * (animator.bedWeight || 0) +
    0.152 * p.sleep * smooth(0.14, 1.15, Math.abs(p.flip))), -0.028, 1.38);
  const right = V(Math.cos(theta), 0, -Math.sin(theta));
  const back = V(
    Math.sin(theta) * Math.cos(elevation),
    Math.sin(elevation),
    Math.cos(theta) * Math.cos(elevation)
  );
  const up = back.clone().cross(right);
  const tan = Math.tan((camera.fov * Math.PI) / 360),
    ratio = tan * camera.aspect;
  const k = view.ready ? 1 - Math.exp(-clamp(dt, 0, 0.12) * 8.35) : 1;
  const dir = Math.sign(p.yaw);
  const x =
    animator.petX * (animator.touch?.style === 'dodge' ? 0.21 : 0.71) +
    (animator.action === 'play' && S.dog ? (S.drop ? -0.24 : 0.37) : 0) +
    (S.drop ? 0.165 : 0.245) * (1 - p.stand) +
    dir * (0.164 * p.walk - 0.324 * p.run);
  const flight=animator.flight;
  const room=flight?smooth(.11,1.38,flight.t)*smooth(7.82,6.11,flight.t):0;
  const wide = shot ? Math.max(shot[5]/(2*tan),shot[6]/(2*ratio)) : Math.max(shotDistance(animator), S.drop ? 13.48 : 0);
  if (view.action !== animator.action || !view.ready) {
    view.action = animator.action;
    view.from = view.ready ? view.dist : wide;
    view.age = 0;
  }
  view.age += dt;
  const opening = wide > view.from;
  const duration = opening ? 0.42 : 0.64;
  const guide = lerp(view.from, wide, smooth(0, duration, view.age));
  const target = V(x, 1.98 - 0.206 * p.lie + 0.145 * (guide - 12.85) - 0.369 * p.dine, 0.116 * p.stand);
  // Keep the paws on the same desktop baseline as the animal grows.
  if(shot) target.set(shot[0],shot[1],shot[2]);
  target.y=lerp(target.y,2.459,room);
  target.y -= (1 - rig.root.scale.x) * 0.51;
  const point = V();
  let left = -Infinity,
    rightmost = -Infinity,
    vertical = 0;
  kit.updateWorldMatrix(true, false);
  // Keep the projected silhouette inside the portrait window. Pan into free
  // space on the opposite side before zooming out for an exceptionally wide pose.
  function fit(pos, radius, height = radius) {
    radius *= rig.root.scale.x;
    height *= rig.root.scale.x;
    point.copy(pos).applyMatrix4(kit.matrixWorld).sub(target);
    const z = point.dot(back),
      u = point.dot(right),
      v = point.dot(up);
    const half = radius + z * ratio;
    left = Math.max(left, half - u);
    rightmost = Math.max(rightmost, half + u);
    vertical = Math.max(vertical, z + (v + height) / (tan * 0.88), z + (-v + radius * 0.58) / (tan * 0.881));
  }
  fit(head.position, 1.293 * S.head[0], 1.125);
  head.updateMatrix();
  for (const ear of rig.face.ears) {
    ear.updateMatrix();
    const side = Math.sign(ear.position.x);
    const earPoint = (x, y, z) =>
      V(side * x, y, z)
        .applyMatrix4(ear.matrix)
        .applyMatrix4(head.matrix);
    if (S.drop) {
      // The widest part of the lobe swings forward of the head on tight turns.
      fit(earPoint(0.35, -0.666, 0.17), 0.554);
      fit(earPoint(0.3, -1.085, 0.134), 0.451);
    } else {
      fit(earPoint(S.ear[3], 1.107, 0), 0.177);
    }
  }
  for (const node of tail) fit(node, 0.275 * S.build[4]);
  for (const leg of legs) fit(leg.foot.position, 0.376);
  const bed = animator.bedWeight || 0;
  if (bed > 0) {
    const margin = rig.root.scale.x * bed * 2.25;
    left = Math.max(left, margin + x);
    rightmost = Math.max(rightmost, margin - x);
    target.y -= 0.286 * bed;
    vertical = Math.max(
      vertical,
      (target.y + bed * (0.76 + Math.sin(elevation) * 1.52)) / (tan * 0.95) + bed
    );
  }
  const half = (rightmost + left) * 0.5;
  const bias = (rightmost - left) * 0.5;
  const overflow = Math.max(0, Math.max(left, rightmost) - guide * ratio * 0.926);
  const correction = clamp(bias, -overflow, overflow);
  target.addScaledVector(right, correction);
  if (!view.ready) Object.assign(view, { tx: target.x, ty: target.y, tz: target.z, theta, phi: Math.PI / 2 - elevation, dist: guide });
  view.tx = lerp(view.tx, target.x, k);
  view.ty = lerp(view.ty, target.y, k);
  view.tz = lerp(view.tz, target.z, k);
  view.theta = lerp(view.theta, theta, k);
  view.phi = lerp(view.phi, Math.PI / 2 - elevation, k);
  animator.viewAzimuth = Math.atan2(Math.sin(view.theta), Math.cos(view.theta));
  animator.viewElevation = Math.PI / 2 - view.phi;
  const projected = half + Math.abs(bias - correction -
    ((view.tx - target.x) * right.x + (view.tz - target.z) * right.z));
  const dist = Math.max(guide*(1+.182*room), projected / (ratio * 0.93), vertical);
  const zoom = view.ready ? 1 - Math.exp(-clamp(dt, 0, 0.12) * (dist > view.dist ? 12 : 3.4)) : 1;
  view.dist = Math.max(guide, projected / (ratio * 0.973), vertical * 0.921, lerp(view.dist, dist, zoom));
  view.ready = true;
  const d = view.dist * Math.sin(view.phi);
  camera.position.set(
    view.tx + d * Math.sin(view.theta),
    view.ty + view.dist * Math.cos(view.phi),
    view.tz + d * Math.cos(view.theta)
  );
  camera.lookAt(view.tx, view.ty, view.tz);
  // Leave the full-body fit running in the background. A close-up is
  // attached to the moving cheek, so interruptions can ease back out.
  const close = p.closeUp * (1 - smooth(0.04, 0.96, Math.hypot(Math.sin(yaw * 0.5) * 2, view.orbitPitch || 0)));
  if (close > 0) {
    const center = head.getWorldPosition(V());
    const scale = rig.root.scale.x;
    center.addScaledVector(V(-0.116, -0.311, 0.044), scale);
    const eye = center.clone().addScaledVector(V(0.38, 0.36, S.drop ? 8.93 : 8.17), scale);
    camera.position.lerp(eye, close);
    camera.lookAt(target.set(view.tx, view.ty, view.tz).lerp(center, close));
  }
}

// Pick a few posed volumes instead of raycasting thousands of hairs or the
// undeformed leg meshes. x and y are normalized device coordinates.
export function hitsPet(camera, rig, x, y) {
  const { kit, head, face, torso, legs, tail, S } = rig;
  const sample = V();
  function near(parent, center, rx, ry = rx) {
    sample.copy(center).applyMatrix4(parent.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    const scale = camera.projectionMatrix.elements[5] / -sample.z;
    rx *= rig.root.scale.x;
    ry *= rig.root.scale.x;
    const dx = (x * camera.aspect - sample.x * scale) / (rx * scale);
    const dy = (y - sample.y * scale) / (ry * scale);
    return dx * dx + dy * dy <= 1;
  }
  if (near(kit, head.position, 1.35 * S.head[0], 1.17 * S.head[1]) || near(kit, torso.position, 1.02, 1.04))
    return true;
  for (const ear of face.ears) {
    const sign = Math.sign(ear.position.x);
    if (
      near(ear, V(sign * 0.21, S.drop ? -0.63 : 0.36, 0), 0.49, 0.64) ||
      near(ear, V(sign * (S.drop ? 0.25 : S.ear[3]), S.drop ? -1.11 : 0.91, 0), S.drop ? 0.43 : 0.29)
    )
      return true;
  }
  for (const leg of legs) {
    if (
      near(kit, leg.foot.position, 0.405, 0.329) ||
      near(kit, leg.joint, 0.382) ||
      near(kit, leg.wrist, 0.298)
    )
      return true;
  }
  return tail.some((node) => near(kit, node, 0.347 * S.build[4]));
}
