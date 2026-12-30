import * as T from './three.js';
import { pawOffset, runHindPhase } from './pawTiming.js';
import { V, PI, TAU, smooth, clamp, lerp } from './math.js';
const { min, max, sqrt, cos, sin, pow, abs } = Math;
const up = V(0, 1, 0);
const angles = (a, b = 0, c = 0) => new T.Quaternion().setFromEuler(new T.Euler(a, b, c, 'YXZ'));
function gait(phase, stance, span, height) {
  const u = phase - Math.floor(phase);
  if (u < stance) return [span * (stance * 0.5 - u), 0, 0, 0];
  const f = (u - stance) / (1 - stance),
    rise = sin(PI * f);
  return [
    span * (stance * 0.5 - u + smooth(0, 1, f)),
    height * pow(max(0, rise), stance < 0.4 ? 1.326 : 2),
    rise * rise * (0.42 + 0.72 * cos(f * PI)),
    rise * rise
  ];
}
// Solve shoulder–elbow–wrist or hip–knee–hock in a preferred bending plane.
// The wrist/hock is a separate joint: toes can curl without straightening the arm.
function middleJoint(a, b, pole, upper, lower) {
  const axis = b.clone().sub(a),
    distance = max(0.0001, axis.length());
  axis.divideScalar(distance);
  const along = clamp(
    (distance * distance + upper * upper - lower * lower) / (2 * distance),
    0.18 * distance,
    0.82 * distance
  );
  const offset = sqrt(max(0.0064, upper * upper - along * along));
  const side = pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  return a.clone().addScaledVector(axis, along).addScaledVector(side, offset);
}

// Swing the seated limb about its joints. Moving the paw and elbow to
// separate targets would shorten the forearm midway through a wave.
function wavePaw(base, elbow, wrist, paw, orientation, pose, side) {
  const { ripple, wrist: follow } = pose;
  const wave = abs(pose.wave), reach = abs(pose.waveReach);
  const upper = elbow.clone().sub(base);
  const lower = wrist.clone().sub(elbow);
  const heel = paw.clone().sub(wrist).applyQuaternion(orientation.clone().invert());
  function swing(segment, direction) {
    const turn = new T.Quaternion().setFromUnitVectors(segment.clone().normalize(), direction.normalize());
    return segment.applyQuaternion(new T.Quaternion().slerp(turn, wave));
  }
  const arc = 0.34 + 0.34 * ripple;
  base.addScaledVector(V(side*0.15, 0.14, 0.065), wave);
  elbow.copy(base).add(swing(upper, V(side*0.8, -0.56, 0.23 + 0.21 * reach)));
  wrist.copy(elbow).add(swing(lower, V(side*sin(arc), cos(arc), 0.78 + 0.61 * reach)));
  // Roll about the screen-facing axis so the toes follow the forearm
  // while the pads still face the viewer.
  const raised = new T.Euler(-1.3 + 0.28 * reach, -side*0.06, -side*(arc + 0.12 * follow), 'ZYX');
  orientation.slerp(new T.Quaternion().setFromEuler(raised), wave);
  paw.copy(wrist).add(heel.applyQuaternion(orientation));
}

// Solve in the sagittal plane of the limb. The old world-space sitting
// elbow stayed still even when the shoulder crossed it during a scratch.
// A feline/canine elbow points back and down as the wrist comes forward.
// Allow the scapula to glide along the rib cage, never drag a planted foot.
function foreleg(base, wrist, side, stand, gesture, fold, kick, airborne, length, grounded) {
  const extend = clamp(stand + (1 - stand) * gesture);
  const upper = lerp(0.37, 0.574 * length, extend);
  const lower = lerp(0.465, 0.62 * length, extend);
  const contact = (1 - gesture) * (1 - kick) * (1 - airborne) * (1 - fold) * grounded;
  const spanSq = upper * upper + lower * lower + 2 * upper * lower * cos(0.44);
  const dx = base.x - wrist.x, dz = base.z - wrist.z;
  const height = wrist.y + sqrt(max(0, spanSq - dx * dx - dz * dz));
  const glide = lerp(0.19, 0.091, stand);
  base.y += clamp(height - base.y, -glide, glide) * contact;

  const axis = wrist.clone().sub(base);
  const excess = axis.length() - (upper + lower) * 0.98;
  if (excess > 0) {
    const reach = min(excess, 0.17 + 0.16 * gesture);
    base.addScaledVector(axis, reach / axis.length());
  }
  axis.subVectors(wrist, base);
  const outward = 0.124 + gesture * 0.43 + fold * 0.246;
  const pole = V(side * outward, -axis.z, axis.y);
  const joint = middleJoint(base, wrist, pole, upper, lower);
  // Keep the full furry elbow above the floor, including the low play bow.
  joint.y = max(0.317, joint.y);
  return joint;
}

function placeLeg(
  leg,
  base,
  target,
  orientation,
  stand,
  gesture,
  kick,
  air,
  wash,
  fold,
  scratch,
  legLength,
  tuckPaw,
  greeting,
  floor,
  riseOnHinds=0,
  cuffs=0,
  gather=0,
  held=0
) {
  const { s, front, foot, pads, bend, thigh, shade, hipShade } = leg;
  const upright = 1 - stand;
  leg.tucked = tuckPaw > 0.8 && !(front && cuffs>.6);
  // The support point follows the rotated ellipsoid, including toe roll.
  const vertical = up.clone().applyQuaternion(orientation.clone().invert());
  const clearance = Math.hypot(
    vertical.x * 0.305 * foot.scale.x,
    vertical.y * 0.174,
    vertical.z * 0.372 * foot.scale.z
  );
  target.y = max(target.y, clearance - 0.002 - held*.178);
  const wrist = target.clone();
  if (front) {
    wrist.add(V(0, 0.088, -0.131).applyQuaternion(orientation));
    wrist.z -= 0.062 * kick;
    wrist.lerp(target.clone().add(V(-0.061, -0.172, -0.163)), wash);
  } else {
    wrist.add(V(0.024 * s, 0.207, -0.154).applyQuaternion(orientation));
    wrist.z -= 0.043 * stand + 0.027 * kick;
    wrist.y += 0.018 * stand;
  }
  const joint = front
    ? foreleg(base, wrist, s, stand, gesture, fold, kick, air, legLength, 1 - smooth(0.176, 0.29, target.y))
    : middleJoint(base, wrist, V(0.231 * s, 0.31, 0.984), 0.531 * legLength, 0.514 * legLength);
  if (!front) {
    const relaxed = joint.clone().lerp(V(s * (.713+.024*riseOnHinds), .51+.316*riseOnHinds, .117+.154*riseOnHinds), upright);
    joint.copy(relaxed).lerp(V(s * 0.516, 0.375, base.z + 0.435), fold);
    if(gather)joint.lerp(V(s*.495,.628,.221),gather);
    if(held)joint.lerp(V(s*.443,base.y-.354,base.z+.357),held);
    // The stifle draws out and up as the hind paw reaches the ear.
    joint.lerp(V(s * 1.038, 0.794 + 0.178 * (target.y - 1), 0.443 + 0.182 * target.z), scratch);
    wrist.lerp(target.clone().add(V(-0.061, -0.289, -0.343)), scratch);
    if (tuckPaw) joint.lerp(V(0.372 * s, 0.409, -0.243), tuckPaw);
    thigh.position.copy(base).lerp(joint, 0.424 - 0.083 * stand);
    thigh.position.x -= s * 0.052 * stand * (1 - fold);
    thigh.position.y = max(0.566, thigh.position.y + 0.046 * stand);
    thigh.scale.set(1 - 0.098 * stand, 1 + 0.149 * stand - 0.285 * fold, 1 - 0.168 * stand);
    thigh.rotation.x = stand * (0.096 + 0.991 * (base.z - joint.z)) - .432*riseOnHinds;
    thigh.scale.y += .112*riseOnHinds;
    if (tuckPaw) {
      thigh.position.lerp(V(s * 0.405, 0.599, -0.506), tuckPaw);
      thigh.rotation.x *= 1 - tuckPaw;
    }
    hipShade.position.set(thigh.position.x, -0.014, thigh.position.z);
    hipShade.material.uniforms.alpha.value = 0.487 * max(upright, fold) * (1 - scratch);
  }
  if (front && tuckPaw) {
    const reach = target.z - .901;
    joint.lerp(V(s*lerp(.409,.566,cuffs), lerp(.432,.296,cuffs), lerp(.285,.478+.61*reach,cuffs)), tuckPaw);
    wrist.lerp(V(s*lerp(.32,.46,cuffs), lerp(.372,.244,cuffs), lerp(.462,target.z+.115,cuffs)), tuckPaw);
  }
  if (greeting && s * greeting.wave < 0) {
    wavePaw(base, joint, wrist, target, orientation, greeting, s);
  }
  // A rolling animal is solving in its own frame. Its elbow still needs
  // clearance along the *world* up axis, particularly in long-legged dogs.
  if (floor && front) {
    const clearance = 0.312 - floor.distanceToPoint(joint);
    if (clearance > 0) joint.addScaledVector(floor.normal, clearance);
  }
  foot.quaternion.copy(orientation);
  foot.position.copy(target);
  pads.visible = target.y > 0.2;
  pads.position.y = 0.039 * (1 - smooth(0.2, 0.374, target.y));
  leg.base.copy(base);
  leg.joint.copy(joint);
  leg.wrist.copy(wrist);
  const upperTip = base.clone().addScaledVector(up, 0.177);
  const intermediate = base.clone().lerp(joint, 0.596);
  const forearm = joint.clone().lerp(wrist, 0.497);
  const end = target.clone().lerp(wrist, 0.143);
  bend(
    [upperTip, base, intermediate, joint, forearm, wrist, end],
    front ? 1 - 0.068 * stand : 0.945 - 0.032 * stand,
    front ? 1 - 0.04 * stand : 0.959
  );
  shade.position.set(target.x, -0.009, target.z);
  shade.material.uniforms.alpha.value = 0.648 * (1 - smooth(0.169, 0.71, target.y));
  shade.scale.setScalar(1 + 0.441 * air + 0.381 * max(0, target.y - 0.18));
}

// Interpolate action channels first. Only then solve the paws against the ground,
// so a change of action never blends two incompatible sets of joint angles.
export function poseRig(rig, p, t, phase, motion) {
  const {
    root,
    kit,
    head,
    torso,
    chest,
    ribbon,
    charm,
    bell,
    legs,
    face,
    S,
    tail,
    tailBend,
    bodyShade,
    softShade,
    tailShade,
    gleam,
    throat
  } = rig;
  const [width, length, legLength] = S.build;
  const condition=p.condition||0;
  // The skeleton, paw heights and spine length stay breed-specific. Soft
  // contours and the fitted collar can change at the same growth stage.
  head.scale.x=S.head[0]*(1+.032*condition);
  const { ears, earTilt } = face;
  const st = p.stand,
    fold = p.lie,
    walking = p.walk,
    fast = p.run,
    air = p.tuck,
    liftOff = p.jump;
  const beat = TAU * phase,
    walkRoll = sin(beat + 0.14) * walking;
  const roll = (0.069 * walkRoll + 0.027 * fast * sin(beat))*(1+.085*condition) + p.sway;
  const leap = 0.078 * fast * (1 - cos((beat - 0.546) * 2));
  const lift = leap + liftOff + p.bounce;
  const liftFront =
    lift +
    0.044 * walking * cos(2 * beat + 0.74) -
    0.115 * fast * cos(beat - 1.45) -
    p.land -
    0.177 * p.pitch;
  const liftRear =
    lift -
    0.047 * walking * cos(2 * beat + 0.56) +
    0.101 * fast * cos(beat - 1.51) -
    0.821 * p.land +
    0.206 * p.pitch;
  const { breath, sleep, wash, lick, wave, waveShift, waveReach, scratch } = p;
  const rise = (legLength - 1) * 0.677 * (st - fold);
  // Unweight a reaching paw. Keep the hindquarters comparatively still.
  const transfer = clamp((p.offerSide ? -p.offerSide : p.give) + p.knock + p.swatL - p.swatR + 0.48 * wash, -1, 1);
  const pressure = 0.74 * wash + 0.792 * scratch + transfer;
  const front = V(
    roll + 0.051 * pressure,
    1.156 + 0.227 * st + liftFront + breath + rise - 0.729 * fold - 0.548 * p.bow,
    0.296 + 0.389 * st + 0.088 * fast * sin(beat) + 0.127 * p.bow
  );
  const rear = V(
    -0.72 * roll,
    0.551 + 0.831 * st + liftRear + rise - 0.741 * fold + 0.056 * p.bow,
    -0.312 - (0.495 + 1.2 * (length - 1)) * st - 0.084 * fast * sin(beat)
  );
  // Round the shoulders, leaving the paws planted during a wary greeting.
  front.y += 0.135 * p.arch + 0.45 * p.bellyUp;
  rear.y += 0.151 * p.arch + 0.55 * p.bellyUp + (p.rumpLift||0)*.219;
  // Weight shift during a stalk stays behind the planted forepaws.
  rear.x += p.nest * 0.323 + (p.hipShift || 0);
  front.x -= p.nest * 0.12;
  // Shift weight onto the planted haunch; the shoulder on the
  // scratching side drops and the ribs turn towards the reaching leg.
  rear.x += 0.154 * scratch + 0.046 * wash;
  front.x -= 0.176 * scratch + 0.089 * wash;
  front.y -= 0.104 * scratch + 0.044 * wash;
  front.z -= 0.087 * scratch;
  // Signed channels carry the ribs over the support paw. Opposite waves
  // blend through zero so the first paw lands before its partner lifts.
  rear.x += 0.035 * waveShift;
  front.x += 0.181 * waveShift + 0.073 * transfer;
  rear.x += 0.027 * transfer;
  front.y -= 0.028 * Math.abs(transfer);
  front.y -= 0.038 * abs(waveShift) + 0.017 * abs(waveReach);
  front.z += 0.087 * abs(waveReach);
  const lean = -0.147 * waveShift - 0.079 * transfer;
  const turn = 0.112 * waveReach;
  front.z -= 0.169 * p.loaf;
  rear.z += 0.158 * p.loaf;
  front.y += 0.104 * p.loaf;
  rear.y += 0.082 * p.loaf;
  // Brace on the opposite shoulder first. The hips lift over the planted back paws.
  const riseOnHinds=p.riseOnHinds||0, weightShift=p.shift||0, leanIn=p.forward||0;
  rear.x+=weightShift*.241;
  rear.y+=.721*riseOnHinds;
  rear.z+=.344*riseOnHinds;
  front.x+=weightShift;
  front.y+=.897*riseOnHinds+.041*leanIn;
  front.z+=.082*leanIn-.064*riseOnHinds;
  const spine = front.clone().sub(rear);
  torso.position.copy(rear).lerp(front, 0.502);
  torso.position.y += 0.157 - 0.15 * st + 0.223 * p.arch + 0.126 * p.bellyUp + 0.074 * scratch + 0.022 * wash;
  torso.position.z -= 0.105;
  torso.rotation.set(
    Math.atan2(spine.z, spine.y),
    0.088 * walkRoll + 0.328 * scratch - 0.142 * wash + turn,
    0.046 * walkRoll + 0.21 * scratch + 0.08 * wash + lean,
    'YXZ'
  );
  torso.scale.set(
    width * (0.965 - 0.146 * st - 0.142 * breath + 0.043 * fold + 0.116 * p.loaf),
    1.04 + (0.422 + 0.793 * (length - 1)) * st + 0.105 * fast * sin(beat) + breath - 0.18 * p.loaf,
    (0.989 - 0.189 * st - 0.049 * fold + 0.133 * p.loaf + breath + 0.233 * p.arch) * (1 + 0.46 * (width - 1))
  );
  torso.scale.y+=.112*riseOnHinds;
  torso.scale.x*=1-.049*riseOnHinds;
  rig.back.pose(p, beat, walkRoll);
  chest.position.copy(front).add(V(0, 0.054 + 0.045 * st - 0.056 * p.loaf, -0.152 + 0.225 * st));
  chest.scale.set(
    width * (1 - 0.042 * st + 0.151 * p.loaf) * (1+.028*condition),
    0.927 + 0.117 * st - 0.14 * fold + 0.172 * p.loaf,
    1
  );
  // Tilt about the base of the neck. In a roll the body itself already
  // supplies the pivot, so do not add a second arc on top of it.
  const neck = p.tilt * (1-clamp(max(p.sideRest,p.sleep,p.bellyUp,p.dine,p.nest,abs(p.flip))));
  const follow = -sin(neck) * (.39 - .18*fold);
  chest.position.x+=follow*.26;
  chest.rotation.set(0.09 * wash, 0.268 * scratch - 0.147 * wash + turn, 0.187 * scratch + 0.109 * wash + lean + .23*neck);
  head.position.set(
    roll * 0.807 + 0.026 * pressure - 0.158 * wash - 0.166 * scratch + p.headX + follow*cos(p.look),
    S.head[3] - .388*(1-cos(neck)) +
      0.082 * st +
      breath +
      liftFront * 0.913 +
      0.077 * liftOff +
      rise +
      0.028 * abs(wave) -
      0.066 * wash -
      0.064 * lick -
      0.063 * fast -
      1.198 * fold -
      0.628 * p.bow +
      p.headY,
    0.122 +
      0.957 * st +
      0.077 * fast * sin(beat - 0.58) +
      0.23 * wash +
      0.154 * p.bow +
      p.headZ - follow*sin(p.look) -
      0.268 * p.loaf
  );
  head.position.y = max((S.breed === 'orange' ? 1.147 : 1.083) + 0.11 * p.nest, head.position.y);
  head.rotation.set(
    p.nod +
      (0.373 + 0.068 * lick) * wash +
      0.047 * walking * cos(2 * beat - 0.39) +
      0.094 * fast * sin(beat - 0.59) +
      0.875 * p.pitch,
    p.look - 0.24 * wash - 0.058 * walkRoll,
    p.tilt + 0.109 * wash + 0.684 * roll,
    'YXZ'
  );
  head.position.y+=.897*riseOnHinds+.042*leanIn;
  head.position.x+=weightShift*.807;
  head.position.z+=.047*leanIn-.028*riseOnHinds;
  if(!p.deferFace) face.express(p);
  const placed = Number.isFinite(p.bowlReach) && Number.isFinite(p.bowlSurface);
  const bowlZ = placed ? p.bowlReach : S.dog ? 2.249 : 2.12;
  const facing = placed ? 1 : 1 - smooth(0.005, 0.137, 1 - cos(p.yaw));
  if (p.dine > 0) {
    const sip = clamp(p.sip / p.dine),
      bite = clamp(p.bite / p.dine);
    const lip = face.lip.clone().multiply(head.scale).applyQuaternion(head.quaternion);
    const tip = face.oral.tip.clone().multiply(head.scale).applyQuaternion(head.quaternion);
    const target = placed
      ? p.bowlSurface + lerp(.122-.11*bite,max(.122-.054*bite,lip.y-tip.y),sip)
      : lerp(0.605 - 0.116 * bite, max(0.62 - 0.041 * bite, 0.381 + lip.y - tip.y), sip);
    // Clear the near rim on the way over it, especially on rising from
    // a low resting pose. At full extension the lips still reach the meal.
    const dip = p.dine * facing;
    head.position.y = lerp(head.position.y, target - lip.y, dip) + 0.54 * dip * (1 - dip);
    head.position.z = lerp(head.position.z, bowlZ - lip.z, dip);
  }
  // A roll pivots around the folded body, with the head clearing the floor.
  const angle = p.flip,
    weight = 1 - cos(angle),
    reclining = max(sleep, p.lie);
  kit.rotation.z = angle;
  kit.position.set(0.911 * sin(angle), 1.03 * weight, 0);
  root.position.set(p.x, 0, p.z);
  kit.position.y+=.51*(p.lifted||0);
  root.rotation.y = p.yaw;
  ribbon.position
    .copy(front)
    .add(V(0, 0.212 - 0.091 * st - 0.074 * fold + 0.151 * p.loaf, -0.321 + 0.555 * st - 0.169 * fold));
  ribbon.scale.setScalar((1.015 - 0.092 * st - 0.082 * fold) * (1 + 0.56 * (width - 1)));
  ribbon.scale.x*=1+.028*condition;
  ribbon.position.x+=follow*.536;
  ribbon.position.z+=.16-.063*st-.093*fold;
  // As the chin meets the forepaws the ring folds in against the bib.
  // Keep the pendant on the chest instead of dangling under the floor.
  const tuckCharm = clamp(fold + .68*p.bow + .54*weight);
  charm.position.set(.012, -.031 + .032*tuckCharm, .857-.064*tuckCharm);
  charm.scale.setScalar(1-.24*tuckCharm);
  ribbon.rotation.set(
    0.127 * st + 0.025 * fast * sin(beat) + 0.205 * p.bow + 0.283 * fold,
    0.062 * walkRoll + 0.256 * scratch - 0.138 * wash + turn,
    0.024 * walkRoll + 0.242 * scratch + 0.109 * wash + lean + .316*neck
  );

  const earMove = p.ears + 0.192 * fast + 0.112 * air - 0.047 * walking * sin(2 * beat);
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? -1 : 1,
      twitch = i === 0 ? p.earL : p.earR;
    const swing = S.drop
      ? -0.46 * earMove + 0.104 * sin(beat + 0.33 * s) * (walking + fast) - 0.351 * p.tilt
      : earMove;
    const sideFold = reclining * smooth(0.1, 0.72, -s * sin(angle));
    const backFold = reclining * smooth(0.98, 1.78, weight);
    ears[i].rotation.z = -s * (earTilt + swing + twitch + (S.drop ? 0 : 0.643 * clamp(weight)));
    ears[i].rotation.x =
      p.earBack -
      0.246 * fast -
      0.066 * walking * cos(2 * beat - 0.34) -
      0.168 * air +
      twitch +
      (S.drop ? 0.118 * sin(beat - 0.93) * (walking + fast) + 0.17 * p.wag : 0);
    if (S.drop) {
      ears[i].rotation.z -= s * 0.48 * sideFold;
      ears[i].rotation.y = s * (0.233 + sideFold * 0.81);
      ears[i].position.x = s * (0.97 - 0.22 * sideFold);
      ears[i].scale.x = S.ear[0] * (1 - 0.33 * sideFold);
    } else {
      ears[i].rotation.z = lerp(ears[i].rotation.z, 0.62 * s, sideFold);
      ears[i].rotation.x -= 0.81 * sideFold + 0.48 * backFold;
      ears[i].scale.y = S.ear[1] * (1 - 0.27 * sideFold - 0.13 * backFold);
    }
  }
  // Transfer weight from the outer paws to the shoulder before inverting.
  const tumble=S.dog&&p.tumbling?p.tumbling*smooth(.052,.229,weight)*clamp(fold):0;
  if (weight > 0.00001) {
    kit.position.y = max(
      kit.position.y,
      face.supportHeight(kit.quaternion)-.048*tumble,
      0.613 * abs(sin(angle)) + 0.172 * weight
    );
  }
  if (weight <= .00001 && head.position.y < 1.37) {
    // A broad cheek reaches the floor before a narrow chin does. Preserve
    // the planted shoulders and lift only the part below the contact plane.
    head.position.y += max(0,face.supportHeight(kit.quaternion) + .005);
  }
  // The head is wider than the rib cage. While lying on a side or back,
  // settle the spine into the floor independently of the head's pivot.
  const settle = smooth(0.28, 0.676, weight) * reclining;
  const above = kit.position.y + torso.position.x * sin(angle) + torso.position.y * cos(angle);
  let drop = settle * max(0, above - (0.897 + 0.71 * (width - 1) - 0.109 * p.bellyUp));
  if(tumble){
    // Carve out just enough space to compress the coat. The head and back
    // share weight independently without stretching the neck or lifting paws.
    const coat=S.breed==='samoyed'||S.breed==='bichon'?.048:.023;
    drop=lerp(drop,max(0,above-rig.back.supportRadius(angle)-coat),tumble);
  }
  const lower = V(-sin(angle) * drop, -cos(angle) * drop, 0);
  if (drop > 0) {
    for (const pos of [front, rear, chest.position, torso.position, ribbon.position]) pos.add(lower);
  }
  ribbon.getWorldPosition(throat.value);
  charm.rotation.z =
    (p.pendantLean||0) +
    0.053 * sin(t * 2.16) +
    0.335 * p.tilt +
    0.087 * wave * sin(t * 6.51) +
    0.293 * walkRoll +
    0.152 * fast * sin(beat - 0.46);
  charm.rotation.x = -0.045 - 0.181 * st - 0.207 * fast * cos(beat) + 0.346 * air;
  bell.getWorldPosition(gleam.value);
  // A guest has a local floor at its room node, not at the host's feet.
  const contact=rig.brush?.contactFrame?.value;
  const unit=root.scale.y*(contact?.w||1);
  const clearance = (contact?.y||0)+.19*ribbon.scale.x*charm.scale.x*unit;
  if (gleam.value.y < clearance) {
    const push = (clearance-gleam.value.y)/Math.max(.01,unit);
    ribbon.position.x += push*sin(angle);
    ribbon.position.y += push*cos(angle);
    bell.getWorldPosition(gleam.value);
    ribbon.getWorldPosition(throat.value);
  }
  const contactPoint = face.contact
    .clone()
    .multiply(head.scale)
    .applyQuaternion(head.quaternion)
    .add(head.position);
  const rest = clamp(fold + p.bow);
  const floor = weight > 0.00001 ? new T.Plane(V(sin(angle), cos(angle), 0), kit.position.y) : null;
  for (const leg of legs) {
    const { s, front: isFront } = leg;
    const anchor = (isFront ? front : rear).clone();
    anchor.x += s * (isFront ? 0.337 + 0.066 * st : 0.624 - 0.202 * st) * width;
    anchor.z += isFront ? 0.226 - 0.125 * st + 0.087 * walkRoll * s : 0.052 - 0.085 * walkRoll * s;
    anchor.y += isFront ? -0.089 + 0.116 * st : -0.016;
    if (isFront && (waveShift || transfer)) {
      // Both shoulders glide relative to the ribs as the chest shifts.
      anchor.x -= 0.062 * waveShift + 0.031 * transfer;
      anchor.y += s * 0.17 * lean;
      anchor.z -= s * 0.337 * turn;
    }
    if(isFront)leg.socket=anchor.clone();
    const pawIndex = (s < 0 ? 0 : 1) + (isFront ? 0 : 2);
    const offset = pawOffset(pawIndex, motion.hindPhase);
    const [wz, wy, wr, wk] = gait(phase + offset, 0.609, motion.stride, motion.step);
    const runOffset = pawOffset(pawIndex, runHindPhase, motion.lead);
    const [rz, ry, rr, rk] = gait(phase + runOffset, 0.236, motion.sprint, motion.kick);
    const kick = wk * walking + rk * fast;
    const dx = walking * wz + fast * (rz + (isFront ? 0.126 : -0.136));
    // A short delay in the hind pair lets the front paws accept the
    // landing before the pelvis settles. Other leaps retain their curve.
    const lifted=isFront?air:(p.homeHindTuck??air);
    const tuck = lifted * (isFront ? 0.284 : 0.228);
    const foot = V(
      s * (isFront ? 0.337 + 0.065 * st : 0.813 - 0.399 * st) * width + s * 0.043 * kick,
      0.173 + walking * wy + fast * ry + liftOff + tuck,
      (isFront ? 0.863 + 0.058 * st : 0.304 - (1.102 + 1.2 * (length - 1)) * st) +
        dx +
        (isFront ? -0.278 : 0.236) * lifted
    );
    const orient = angles(
      walking * wr + fast * rr + (isFront ? 0.922 : -0.351) * lifted,
      s * (isFront ? 0.076 : 0.347 - 0.252 * st),
      0.047 * s * kick
    );
    let raise = 0,
      groom = 0,
      itch = 0;
    if (isFront) {
      if (S.breed === 'british') foot.x -= s * 0.065 * (1 - st);
      const paw = s < 0 ? p.pawL : p.pawR;
      const swat = s < 0 ? p.swatL : p.swatR;
      const give = (p.offerSide>0?s>0:s<0) ? p.give : 0;
      groom = s === -1 ? wash : 0;
      const knock = s < 0 ? p.knock : 0;
      raise = clamp(give + groom + swat + knock);
      foot.z += 0.423 * rest + p.reach - 0.336 * p.curl;
      foot.y += paw;
      foot.z += paw * 0.452;
      foot.x += s * 0.124 * scratch + 0.058 * wash;
      foot.z += s * 0.109 * scratch;
      if (p.dine > 0) foot.x += s * 0.085 * p.dine;
      const grip = p.claw * smooth(.003, .108, -s * p.digLift);
      if (p.claw>.001) anchor.z+=.092*s*p.digReach-.037*grip;
      if (leg.tips) {
        leg.tips.visible = grip > 0.025;
        leg.tips.position.z = -0.245 * (1 - grip);
        leg.tips.scale.x = 0.82 + 0.18 * grip;
      }
      leg.foot.scale.x = S.build[3] * (1 + 0.112 * grip);
      leg.foot.scale.z = S.build[3] * (1 + 0.071 * grip);
      foot.y += 0.136 * p.claw;
      foot.z += s * p.digReach * 0.26;
      foot.y += 0.31 * max(0, s * p.digLift);
      const hand=!!p.offerSide&&p.handshake>.01;
      foot.lerp(V(s*(hand?.529:.604), (hand&&!S.dog?.697:.805)+.095*p.wrist,hand?1.354:1.461),give);
      if(give)foot.y+=p.offerHeight||0;
      orient.slerp(angles((hand?-.31:-.794)+.14*p.ripple,-s*.1,-s*.135),give);
      if(p.tapKeys){
        foot.x+=s*p.tapKeys*(S.dog?.109:.032);
        foot.z+=.202*p.tapKeys;
        orient.slerp(angles(.091+.573*paw,s*.012,-s*.06),p.tapKeys);
      }
      if(p.joinPaws){
        const join=p.joinPaws;
        const dip=p.prayerDip;
        // Toe backs face out, pads nearly touch along the midline.
        const span=.18+.018*S.build[3];
        foot.lerp(V(s*span,1.514-.251*dip,1.129+.09*dip),join);
        orient.slerp(angles(-.71+.27*dip,s*.094,-s*1.465),join);
        raise=max(raise,join);
      }
      if (p.ballAim && swat) {
        foot.lerp(V(s*p.ballAim,0.364+0.162*(1-swat),1.356),swat);
        orient.slerp(angles(-0.45,s*0.128,s*0.082),swat);
      } else {
        foot.lerp(V(s * 0.923, 1.232 + 0.096 * p.wrist + (p.airTap||0), 1.462), swat);
        orient.slerp(angles(-1.23 + 0.302 * p.ripple, s * 0.288, 0.114 * s), swat);
      }
      if(groom) {
        const brush=p.cheekBrush||0;
        const path=V(-.048,-.338+.031*lick,.094-.059*lick);
        if(brush) {
          // Travel outside the muzzle, then back down as the head leans in.
          path.add(V(-.66*brush,.50*brush,.105*sin(PI*brush)-.06*brush)
            .applyQuaternion(head.quaternion));
        }
        foot.lerp(path.add(contactPoint),groom);
        orient.slerp(angles(-1.475+.416*lick+.21*brush,2.623-.26*brush,.215+.305*brush),groom);
      }
      foot.lerp(V(-0.601, 1.974 + 0.116 * p.press, 1.376 + 0.163 * p.press + 0.48 * st), knock);
      orient.slerp(angles(-1.53 - 0.065 * p.press, -0.057, 0.15), knock);
    } else {
      foot.z += 0.284 * fold;
      foot.x += s * 0.152 * fold;
      foot.x *= 1 - 0.31 * smooth(0, 0.11, weight);
      if(p.joinPaws){
        foot.x=lerp(foot.x,s*.387*width,p.joinPaws);
        foot.z=lerp(foot.z,.163,p.joinPaws);
        anchor.x=lerp(anchor.x,s*.423*width,p.joinPaws);
      }
      if (s < 0) {
        itch = scratch;
        const cheek = V(-1.336 - 0.026 * p.itch, -0.392 + 0.144 * p.itch, 0.171 + 0.076 * p.itch)
          .multiply(head.scale)
          .applyQuaternion(head.quaternion)
          .add(head.position);
        foot.lerp(cheek, itch);
        orient.slerp(angles(-0.754 + 0.293 * p.itch, -0.747, -0.411), itch);
      }
    }
    // The forepaws fold back under the sternum one at a time, followed
    // by the hocks. The toes and their pads stay inside the folded coat.
    const tuckPaw = smooth(
      isFront ? (s < 0 ? 0.08 : 0.22) : 0.31,
      isFront ? (s < 0 ? 0.81 : 0.93) : 1,
      p.loaf
    );
    if (tuckPaw > 0) {
      const cuff=isFront?p.cuffs||0:0;
      foot.lerp(V(s * (isFront ? lerp(.217,.281,cuff) : .29),
        lerp(.426,.193,cuff), isFront ? lerp(.196,rig.cuffReach,cuff) : -.526), tuckPaw);
      foot.y += 0.136 * sin(PI * tuckPaw);
      orient.slerp(angles(isFront ? lerp(.642,.047,cuff) : -.21, -s*lerp(.453,2.32,cuff), s*lerp(.11,.035,cuff)), tuckPaw);
      anchor.x = lerp(anchor.x, s * lerp(.325,.514,cuff), tuckPaw);
      anchor.z = lerp(anchor.z, isFront ? lerp(.493,.681+.34*(rig.cuffReach-.901),cuff) : -.593, tuckPaw);
    }
    if (settle > 0) {
      foot.addScaledVector(lower, 0.64);
      foot.x *= 1 - 0.138 * settle;
      foot.z += (isFront ? -0.14 : 0.127) * settle;
    }
    // One quick paw at the actual aquarium plane. Leave the pad radius
    // outside the glass and let the ordinary elbow solver own the bend.
    if(isFront&&s===p.tankSide&&p.tankTap){
      foot.lerp(V(s*.75,p.tankHeight,p.tankReach),p.tankTap);
      orient.slerp(angles(-1.37,s*.14,s*.13),p.tankTap);
      raise=max(raise,p.tankTap);
    }
    if(isFront && p.cradle) {
      // Bring the wrists around the sides of the stuffed toy, preserving
      // contact at the elbow. Keep this upstream of the normal IK solve.
      foot.lerp(V(s*.477,.205,1.609+s*.036),p.cradle);
      if(p.lovieTap){
        const push=Math.max(0,-s*p.lovieTap);
        foot.x+=.088*p.lovieTap;
        foot.z+=.125*push;
        foot.y+=.076*push;
      }
      orient.slerp(angles(-.013,-s*.36,-s*.287),p.cradle);
    }
    if (isFront && p.dine > 0) {
      // Bring the stationary bowl into the pet's frame before projecting
      // the paw outside its rim. This also covers a turn away from typing.
      const x = -p.x / root.scale.x,
        z = bowlZ - p.z / root.scale.x;
      // In a room the actor is already facing the meal in its own frame.
      const dx = foot.x - (placed ? 0 : cos(p.yaw) * x - sin(p.yaw) * z);
      const dz = foot.z - (placed ? bowlZ : sin(p.yaw) * x + cos(p.yaw) * z);
      const d = Math.hypot(dx, dz);
      if (d < 1.11 && d > 1e-5) {
        const push = (1.11 / d - 1) * smooth(0, 0.095, p.dine) * (1 - smooth(0.37, 0.81, foot.y));
        foot.x += dx * push;
        foot.z += dz * push;
      }
    }
    if(p.lifted) {
      // The body is supported at two points, never by the neck.
      const dangle=S.dog?.229:.372;
      const sway=.063*p.suspendedSwing;
      const flex=S.dog?.77:.913;
      const tucked=S.dog?-.521:-.068;
      foot.lerp(V(s*(isFront?.345:.452)*width-sway,
        isFront?dangle+s*.049*p.suspendedSwing:(S.dog?.242:.35),
        isFront?(S.dog?.818:.85)+sway:tucked-sway),p.lifted);
      orient.slerp(angles(isFront?flex:.327,s*.087,-.096*p.suspendedSwing),p.lifted);
      if(isFront)raise=max(raise,.473*p.lifted);
    }
    placeLeg(
      leg,
      anchor,
      foot,
      orient,
      st,
      raise,
      kick,
      air,
      groom,
      isFront ? rest : fold,
      itch,
      legLength,
      tuckPaw,
      isFront && wave ? p : null,
      floor,
      riseOnHinds, p.cuffs||0, p.joinPaws||0, p.lifted||0
    );
    const contact = 1 - smooth(0, 0.189, weight);
    leg.shade.material.uniforms.alpha.value *= contact * (1 - tuckPaw);
    if (leg.hipShade) leg.hipShade.material.uniforms.alpha.value *= contact;
  }
  const tailSpeed = t * motion.tailRate;
  const swish = p.wag * (S.dog ? 0.55 : 1) + 0.071 * sin(tailSpeed) + 0.024 * sin(t * 2.03);
  const cradle = [
    V(0.082, 0.471, -0.554),
    V(0.51, 0.245, -0.91),
    V(0.997, 0.225, -0.769),
    V(1.339, 0.249, -0.397),
    V(1.627, 0.415, -0.058),
    V(1.687 + swish * 0.234, 0.791, 0.113),
    V(1.563 + swish * 0.601, 1.033 - 0.047 * cos(tailSpeed), 0.095),
    V(1.331 + swish * 0.767, 1.173 - 0.153 * sleep, -0.023 + 0.163 * sin(1.532 * t) + swish * 0.44)
  ];
  // An attentive Shiba curls loosely above the hip. A Samoyed carries
  // a broad plume along the flank. Retract to the normal floor path to rest.
  const curly=S.breed==='shiba', plume=S.breed==='samoyed';
  if(S.breed==='devon'){
    // An upright, slightly hooked tip when perched. The existing blends
    // replace this curve during sleep, a loaf, a roll or a walk.
    const alert=1-clamp(max(sleep,p.sideRest,p.nest,p.bellyUp,abs(p.flip)));
    const tips=[[1.311,.279,-.594],[1.597,.541,-.381],[1.687,.934,-.317],
      [1.623,1.344,-.29],[1.49,1.546,-.254]];
    tips.forEach(([x,y,z],j)=>cradle[j+3].lerp(
      V(x+swish*.126*j,y-.046*cos(tailSpeed),z+.034*j*sin(t*1.51)),alert
    ));
  }
  if(curly||plume){
    const tips=curly
      ? [[1.315,.423,-.655],[1.673,.834,-.639],[1.54,1.242,-.682],[1.153,1.228,-.663],[1.121,.839,-.504]]
      : [[1.233,.487,-.651],[1.631,.674,-.466],[1.769,1.056,-.361],[1.569,1.393,-.464],[1.239,1.405,-.678]];
    tips.forEach(([x,y,z],j)=>cradle[j+3].set(x+swish*.187,y+.08*swish*j,z+.052*swish));
  }
  const socket = rig.back.tailSocket(V());
  const wrapped = [
    [0, 0.64, -1.04],
    [0.42, 0.446, -1.485],
    [0.882, 0.246, -1.204],
    [1.046, 0.224, -0.673],
    [1.045, 0.21, -0.088],
    [0.947, 0.21, 0.39],
    [0.853, 0.205, 0.682],
    [0.49, 0.223, 0.803]
  ];
  const moving = st - fold;
  for (let i = 0; i < 8; i++) {
    const u = i / 7;
    const wag =
      sin(1.705 * t - u * 2.51) * 0.29 +
      0.187 * walking * sin(beat - u * 2.44) +
      0.148 * fast * cos(beat - 2.764 * u);
    const point = V(
      rear.x * (1 - u) + u * (0.261 + wag + p.wag) + 0.079 * sin(PI * u * 1.87) * moving,
      rear.y +
        0.038 +
        2.042 * u -
        0.185 * sin(2 * PI * u) * (1 - 0.961 * fast) -
        1.456 * u * fast -
        0.379 * u * air +
        0.114 * sin(beat - 3 * u) * u * fast +
        0.201 * fast * pow(u, 5) +
        0.172 * fast * sin(TAU * u - 0.35 * beat) * sin(PI * u),
      rear.z - 0.287 - lerp(1.056 * sin(PI * 0.788 * u) + 0.248 * u, 2.113 * u - 0.072 * sin(PI * u), fast)
    );
    if (S.drop) {
      point.y -= u * (1.246 - fast);
      point.z -= 0.552 * u * (1 - fast);
    }
    if (S.breed === 'husky') point.z += u * u * 0.81 * (1 - fast);
    if (S.breed === 'collie') {
      // A low brush while tracking, with just the white tip turning up.
      // Lay it to one side so it can't peek between the ears from the front.
      const curl = smooth(.62, 1, u);
      point.lerp(V(
        rear.x + u * (.38 + .72*u + .61*wag + .53*p.wag),
        rear.y + .055 - 1.028*sin(1.911*u) + .221*curl,
        rear.z - .308 - 1.992*u + .287*u*u
      ), (1 - fast) * (1 - .67*air));
    }
    if(curly||plume){
      const turn=u*(curly?4.84:3.87), arc=curly?.479:.661;
      point.lerp(V(
        rear.x+u*(.223+wag*.421+.213*p.wag),
        rear.y+.819*u+arc*(1-cos(turn)),
        rear.z-.432-arc*sin(turn)+.1*u
      ),(1-.941*fast)*(1-.551*air));
    }
    if(S.breed==='yorkie')point.lerp(rear,u*.196);
    const resting = V(
      0.041 + 1.313 * sin(u * 2.127) + 0.147 * swish * u,
      0.271 + 0.38 * (1 - u) ** 2 + 0.037 * sin(PI * u),
      rear.z - 0.391 + 2.143 * u * u
    );
    tail[i].copy(cradle[i]).lerp(resting, fold).lerp(point, clamp(moving));
    if (p.nest > 0) {
      const arc = PI * 1.06 * u;
      tail[i].lerp(
        V(0.26 + 1.23 * sin(arc), 0.36 + 0.113 * cos(arc) + 0.25 * u, -0.22 - 1.15 * cos(arc) + 0.23 * u),
        p.nest
      );
    }
    if (p.loaf > 0) {
      const [x, y, z] = wrapped[i];
      tail[i].lerp(V(x * width + 0.035 * swish * u, y, z + 0.049 * swish * u), p.loaf);
    }
    tail[i].y = max((S.dog?.277:.244) * S.build[4], tail[i].y + p.tailLift * u * u);
    tail[i].z += p.tailFan * u * u;
    // A cat carries a bottle-brush tail away from the spine. A dog
    // lowers it close to the hocks, even when its resting tail curls up.
    if (p.brace > .001) {
      const side = p.braceSide || 1;
      const angle = 1.46*u;
      const startle = S.dog
        ? V(socket.x + side*.35*u, max(.29*S.build[4], socket.y - 1.3*sin(angle)),
            socket.z - 1.25*sin(2.16*u) - .24*u)
        : V(socket.x + side*(1.19*sin(angle)+.058*sin(7*t-3*u)*u),
            socket.y + 1.77*u - .38*sin(PI*u), socket.z - 1.42*sin(2.18*u)-.25*u);
      tail[i].lerp(startle,p.brace);
    }
    if(!S.dog&&p.tipCurl>.001){
      // Grow the curve from the socket. The tip curls first, and straightens
      // slightly when the whole tail is carried higher. Keep its length.
      const hook=smooth(.64,1,u)*p.tipCurl;
      const lag=p.tailCurve?.[i]??1;
      const raised=(p.happyLift||0)*(.32+.68*smooth(.07,.72,lag));
      const curl=sin(2.26*t-4.15*u)*p.tipCurl*u*u;
      const angle=1.85*u;
      const proud=V(socket.x+(1.43-.81*st)*sin(angle)+.091*swish*u,
        socket.y+(2.18-.24*st)*u-.29*sin(PI*u),socket.z-.92*sin(PI*u*.91)-.17*u);
      tail[i].lerp(proud,.84*raised);
      tail[i].x-=.19*hook+.113*curl;
      tail[i].y+=.081*curl;
      tail[i].z+=.073*curl;
      tail[i].z+=.172*hook;
      tail[i].y+=hook*(.157-.22*raised);
    }
    if(S.dog&&p.tailWave&&!p.lifted){
      tail[i].x+=.54*u*(p.tailWave[i]||0);
      tail[i].y+=.092*u*u*Math.abs(p.tailWave[i]||0);
    }
    if(p.lifted){
      // Weight pulls down at the base. Only the free end curves back up,
      // trailing the drag with the tip still moving after the body stops.
      const hook=smooth(.478,1,u);
      const sweep=(S.dog?.493:.764)*hook+.149*wag-p.suspendedSwing*.254;
      const sag=(S.dog?1.473:1.216)*smooth(0,.857,u);
      tail[i].lerp(V(rear.x+sweep*u,rear.y+.073-sag+.345*hook*hook,
        rear.z-.296-1.477*u+.761*hook),p.lifted);
    }
    tail[i].x +=
      pow(u, 6) *
      (0.069 + 0.052 * p.sleep) *
      sin(t * 3.74) *
      smooth(0.54, 0.94, sin(t * 0.89)) *
      (1 - p.loaf);
    if (weight > 0.00001) {
      // Fold the tail close, then bend any low points up in world space.
      const rollIn = smooth(0, 0.42, weight);
      tail[i].x *= 1 - 0.52 * rollIn;
      tail[i].y += 0.15 * rollIn * u;
      tail[i].addScaledVector(lower, 1 - u * 0.6);
      const clearance = 0.267 * S.build[4] - kit.position.y - tail[i].x * sin(angle) - tail[i].y * cos(angle);
      if (clearance > 0) tail[i].addScaledVector(V(sin(angle), cos(angle), 0), clearance);
    }
  }
  // The first section stays buried even in mid-gallop, twists and rolls.
  // Pull the next two control points along to avoid a sharp bend at the root.
  // In a pair each pet tucks its tail along the free flank. The change
  // of sides happens while standing with the tail behind the hips.
  if(p.tailSide===-1)for(const point of tail)point.x=-point.x;
  const delta = socket.clone().sub(tail[0]);
  tail[0].copy(socket);
  tail[1].addScaledVector(delta, 0.53);
  tail[2].addScaledVector(delta, 0.146);
  // As the pelvis lifts, distribute the stretch instead of detaching the base.
  if(tail[1].distanceTo(socket)>.785){
    const beyond=tail[1].clone();
    tail[1].sub(socket).setLength(.785).add(socket);
    tail[2].addScaledVector(beyond.sub(tail[1]),-.37);
  }
  const brush = rig.brush.hackles.value;
  brush.set(p.hackles||0, p.tailPuff||0);
  const thickness = (1 - .073*st)*(1+.21*brush.y);
  tailBend(tail, thickness, thickness);
  bodyShade.position.x =
    (kit.position.x + torso.position.x * cos(angle) - torso.position.y * sin(angle)) * settle;
  bodyShade.position.z=.069*p.loaf;
  bodyShade.material.uniforms.alpha.value = .253*p.loaf + 0.402 - 0.155 * st - 0.143 * air + 0.139 * settle;
  bodyShade.scale.set(width - 0.22 * st + .107*p.loaf, 1 + 0.331 * st, 1);
  softShade.scale.set(1 - 0.147 * st + 0.18 * air, 1 + 0.16 * st, 1);
  tailShade.material.uniforms.alpha.value = 0.42 * (1 - st) + 0.403 * settle + 0.231 * fold * (1 - settle);
  const hx = kit.position.x + head.position.x * cos(angle) - head.position.y * sin(angle);
  tailShade.position.set(
    lerp(lerp(p.tailSide===-1?-1.148:1.148, tail[4].x, fold), hx, settle),
    -0.013,
    lerp(lerp(-0.551, tail[4].z, fold), head.position.z, settle)
  );
  if(p.lifted){
    for(const shade of [bodyShade,softShade,tailShade,...legs.flatMap(l=>[l.shade,l.hipShade])]){
      if(shade?.material?.uniforms?.alpha && shade!==softShade)shade.material.uniforms.alpha.value*=1-.85*p.lifted;
    }
  }
  rig.dark.value = sleep * 0.43;
}
