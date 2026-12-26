import { Raycaster, Matrix4, Sphere } from './three.js';
import { V } from './math.js';

// The coat and limbs deform in the vertex shader. Hit-test against the live
// skeleton in local space, keeping the nearest visible contact and its parent.
const raycaster = new Raycaster();
const unit = new Sphere(V(), 1);
export function contactAt(camera, rig, x, y, matricesReady = false) {
  if(rig.avatar?.pick)return rig.avatar.pick(camera,x,y,matricesReady);
  if (!matricesReady) {
    camera.updateMatrixWorld();
    rig.root.updateWorldMatrix(true, true);
  }
  raycaster.setFromCamera({ x, y }, camera);
  const { kit, head, face, torso, S, legs, tail, chest } = rig;
  let best = null;
  function sample(part, parent, center, rx, ry, rz, node = null) {
    const link = new Matrix4().makeScale(rx, ry, rz).setPosition(center).premultiply(parent.matrixWorld);
    const ray = raycaster.ray.clone().applyMatrix4(link.clone().invert());
    const hit = ray.intersectSphere(unit, V());
    if (!hit) return;
    const world = hit.applyMatrix4(link);
    const dist = world.distanceTo(camera.position);
    if (best && dist >= best.dist) return;
    const local = parent.worldToLocal(world);
    if (part === 'head' && local.y < -0.42 && Math.abs(local.x) < 0.87 && local.z > 0.35) part = 'chin';
    if (part === 'body' && parent === torso && local.z > 0.34) part = 'belly';
    if (node) local.sub(node);
    best = { part, parent, local, node, dist };
  }
  sample('head', head, V(), 1.315, 1.12, 1.107);
  sample('head', head, V(0, -0.28, 0.88), 0.596, 0.414, S.dog ? 0.411 : 0.37);
  for (const ear of face.ears) {
    const sign = Math.sign(ear.position.x);
    sample('ear', ear, V(sign * 0.18, S.drop ? -0.65 : 0.38, 0), 0.47, S.drop ? 0.872 : 0.691, 0.345);
    if (!S.drop) sample('ear', ear, V(sign * S.ear[3], 0.935, 0), 0.275, 0.329, 0.266);
  }
  sample('body', torso, V(), 0.929, 1.03, 0.855);
  sample('body', chest, V(), 0.688, 0.72, 0.666);
  for (const leg of legs) {
    if (!leg.tucked) sample('paw', leg.foot, V(), 0.36, 0.262, 0.429);
    sample('body', kit, leg.joint, 0.328, 0.38, 0.318, leg.joint);
    if (!leg.tucked) sample('paw', kit, leg.wrist, 0.289, 0.291, 0.3, leg.wrist);
    if (leg.thigh) sample('body', leg.thigh, V(), 0.5, 0.527, 0.488);
  }
  const r = 0.31 * S.build[4];
  // Root and the first short section belong to the haunches. A stroke
  // here has a different meaning from grabbing the loose end of the tail.
  sample('rump',kit,tail[0],r*1.42,r*1.37,r*1.31,tail[0]);
  for (let i=1;i<tail.length;i++)sample('tail',kit,tail[i],r,r,r,tail[i]);
  return best;
}
export function contactWorld(contact, rig, part) {
  if (contact?.part === part) return contact.parent.localToWorld(contact.local.clone().add(contact.node || V()));
  if(rig.avatar)return rig.avatar.anchor(part||'coat');
  if (part === 'rump') return rig.kit.localToWorld(rig.tail[0].clone().add(V(0,.165,-.24)));
  if (part === 'tail') return rig.kit.localToWorld(rig.tail[6].clone().add(V(0, 0, 0.241)));
  if (part === 'paw') return rig.legs.find((l) => l.front).foot.localToWorld(V(0, 0.14, 0.25));
  if (part === 'body' || part === 'belly') return rig.torso.localToWorld(V(0.16, 0, 0.86));
  if (part === 'ear') return rig.face.ears[0].localToWorld(V(-0.16, rig.S.drop ? -0.65 : 0.52, 0.27));
  return rig.head.localToWorld(part === 'chin' ? V(0, -0.66, 0.99) : V(0.12, 0.78, 0.82));
}
