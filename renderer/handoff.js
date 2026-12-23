import { V, PI, TAU, smooth, lerp } from './math.js';
import { gate } from './moves/gestures.js';
import { disposePet } from './petModel.js';
const { sin, cos } = Math;

export function greetingKind(oldPet, newPet, roll = Math.random()) {
  if (roll < 0.23) return 'nose';
  if (roll < 0.56) return 'circle';
  if (newPet.species === 'dog' || oldPet.species === 'dog') return 'sniff';
  return 'arch';
}

function approach(rig) {
  const q = rig.face.noseTip.clone().multiply(rig.head.scale);
  return (1.079 + q.z * cos(0.085) + q.y * sin(0.085)) * rig.root.scale.x;
}

// Two independent poses in world coordinates. Both are full-size, so the
// same feet, shadows and gaze controls work during a greeting and afterwards.
export function meetingPose(t, incoming, kind, rig) {
  const enter = smooth(0.25, 1.74, t),
    exit = smooth(4.39, 5.98, t);
  const turn = smooth(0.15, 1.36, t),
    leave = smooth(3.91, 4.72, t);
  const snuffle = gate(t, 1.41, 2.51, 0.28);
  const sniff = snuffle * (0.5 + 0.5 * sin(16.4 * t + (incoming ? 1.1 : 0)));
  const side = incoming ? 1 : -1;
  const x = approach(rig) + 0.064 - 0.082 * sniff;
  const arch = kind === 'arch' ? gate(t, 2.32, 4.05, 0.43) : 0;
  const moving = gate(t, 0.22, 1.86, 0.34) + gate(t, 4.28, 6.06, 0.31);
  const p = {
    stand: 1,
    walk: moving,
    x: incoming ? lerp(8.25, x, enter) : -x * enter,
    z: 0,
    yaw: incoming ? -PI / 2 : (turn * PI) / 2,
    look: 0,
    nod: 0.085 + 0.042 * sniff,
    headZ: 0.038 * sniff,
    headY: 0.025 * sin(14.3 * t) * snuffle,
    tailLift: -0.36 + 0.21 * sniff,
    earR: 0.087 * sin(9 * t),
    pawL: 0,
    pawR: 0,
    arch,
    ears: 0.38 * arch,
    earBack: -0.39 * arch,
    brow: -0.63 * arch,
    jaw: 0.28 * arch,
    pupil: 0.36 + 0.42 * arch,
    wag: 0.123 * sin(6.7 * t),
    smile: 0.41 * (1 - arch)
  };
  if (kind === 'circle') {
    const arc = TAU * smooth(2.11, 4.32, t);
    const tangent = gate(t, 1.96, 4.46, 0.37);
    const radius = lerp(x, 2.78, tangent);
    const k = gate(t, 1.74, 4.6, 0.23);
    p.x = lerp(p.x, side * radius * cos(arc), k);
    p.z = -side * radius * sin(arc);
    p.yaw += arc - (PI / 2) * tangent;
    p.look = -0.21 * tangent;
    p.walk += 0.2 * tangent;
    p.run = 0.79 * tangent;
    p.tailLift -= 0.26 * tangent;
  }
  if (kind === 'sniff') {
    const check = gate(t, 2.23, 4.5, 0.58);
    const spin = smooth(2.16, 3.03, t);
    p.walk += 0.76 * gate(t, 2.23, 3.35, 0.3);
    if (!incoming) {
      p.yaw -= PI * spin;
      p.tailLift += 0.71 * check;
      p.wag += 0.81 * check;
      p.look = -0.43 * check;
    } else {
      p.x -= 0.63 * check;
      p.bow = 0.57 * check;
      p.nod += check * (0.319 + 0.067 * cos(16 * t));
      p.earL = 0.13 * check;
    }
  }
  if (kind === 'arch') {
    p.x += side * 0.303 * arch;
    p.yaw += side * 0.42 * arch;
    p.look = -side * 0.396 * arch;
    p.headY -= 0.434 * arch;
    p.tailLift += 0.54 * arch;
  }
  if (!incoming) {
    if (kind !== 'sniff') p.yaw -= PI * leave;
    p.x -= exit * 8.31;
    p.walk = Math.max(p.walk, 0.67 * gate(t, 3.98, 5.07, 0.28));
  } else {
    p.x *= 1 - exit;
    p.yaw += (PI / 2) * smooth(4.82, 5.83, t);
    p.look += 0.27 * gate(t, 4.81, 5.94, 0.32);
    p.tilt = -0.136 * gate(t, 5.09, 5.95, 0.31);
  }
  return p;
}

export class Handoff {
  constructor(
    previous,
    next,
    previousPet,
    camera,
    kind = greetingKind(previousPet, next.def),
    duration = 6.4
  ) {
    this.previous = previous;
    this.next = next;
    this.previousPet = previousPet;
    this.kind = kind;
    this.duration = duration;
    this.from = camera.position.clone();
    this.focus = this.from.clone().addScaledVector(camera.getWorldDirection(V()), 13);
    this.start = next.clock();
    this.elapsed = 0;
    for (const actor of [previous, next]) {
      actor.setModifiers({ sleeping: false });
      actor.setDragTarget({ active: false });
      actor.setCuriousTarget({ active: false });
      actor.play('stand', 9000, '见面');
    }
    this.next.blendFrom = null;
  }
  update(dt) {
    const t = (this.elapsed = Math.max(0, this.next.clock() - this.start));
    if (t >= this.duration) return false;
    this.previous.encounter = meetingPose(t, false, this.kind, this.previous.rig);
    this.previous.update(dt);
    this.next.encounter = meetingPose(t, true, this.kind, this.next.rig);
    this.next.update(dt);
    return true;
  }
  frame(camera) {
    const w = gate(this.elapsed, 0, this.duration, 1.01);
    const turn = this.kind === 'circle' ? gate(this.elapsed, 1.87, 4.75, 0.68) : 0;
    const sniff = this.kind === 'sniff' ? gate(this.elapsed, 2.12, 4.53, 0.43) : 0;
    const sendoff = gate(this.elapsed, 4.03, 6.21, 0.75);
    const target = V(0.809 * sendoff - 0.31 * sniff, 2.11 - 0.298 * sniff, 0);
    const eye = V(0.27 + sendoff, 4.51 + 4.06 * turn, 15.08 + 3.59 * turn + 1.8 * sniff);
    const dir = camera.getWorldDirection(V());
    const normal = camera.position.clone().addScaledVector(dir, 13);
    if (this.elapsed < 1.2) {
      camera.position.copy(this.from);
      normal.copy(this.focus);
    }
    camera.position.lerp(eye, w);
    camera.lookAt(normal.lerp(target, w));
  }
  dispose() {
    this.next.encounter = null;
    // An early command may start a long crossfade (falling asleep takes
    // several seconds). Keep the joint pose, discard the entrance path.
    if (this.elapsed < this.duration && this.next.lastPose) {
      this.next.lastPose = { ...this.next.lastPose, x: 0, z: 0, yaw: 0 };
      this.next.petX = this.next.petYaw = 0;
      this.next.blendFrom = null;
    }
    disposePet(this.previousPet);
  }
}
