import { PI, TAU, smooth, lerp, clamp } from './math.js';
import { gate, pulse } from './moves/gestures.js';

// Local solar cycle with a long dawn and dusk. Excitement dilates the
// pupil even in bright light; dogs retain a circular aperture.
export function pupilWidth(hour, mood, response, dog) {
  if (dog) return 1;
  const light = smooth(5.1, 9.8, hour) * smooth(20.3, 15.25, hour);
  const emotion = 0.19 * response + 0.0019 * (mood - 70);
  return clamp(1.04 - 0.882 * light + emotion, 0.103, 1.08);
}

export function sleepingPose(p, seconds, breed, dog, env = {}) {
  // A seeded sleep has its own turning times. A warm, secure pet may stay
  // on its back for minutes. A cold pet keeps its nose tucked under its tail.
  const seed = env.seed ?? 0;
  const roll = (i) => 0.5 + 0.5 * Math.sin(seed * 125.6 + i * 11.391);
  const chill = env.cold || 0,
    warm = env.hot || 0;
  const secure = env.safety ?? 0.94;
  const start = 68 + seed * 109;
  const span = 268 + seed * 411;
  const block = Math.max(0, Math.floor((seconds - start) / span));
  const age = seconds - start - block * span;
  const turning = gate(age, 0, span, 9);
  const side =
    turning * (1 - (env.covered || 0)) *
    (1 - smooth(0.07, 0.58, chill)) *
    (block === 0 ? 1 : smooth(0.26, 0.37, roll(block) + warm * 0.23));
  const choose = (i) => (i <= 0 || roll(i + 4) > 0.32 ? 1 : smooth(0.03, 0.21, chill));
  const curl =
    smooth(14, 25, seconds) *
    (1 - side) *
    (1 - smooth(0.08, 0.75, warm)) *
    lerp(choose(block - 1), choose(block), smooth(0, 10, age));
  const back =
    side *
    gate(age, 24 + seed * 73, span * 0.72, 6) *
    smooth(0.55, 0.64, secure) *
    (roll(block + 1) < (breed === 'husky' || breed === 'orange' ? 0.83 : 0.58) ? 1 : 0);
  const dream = gate(age, span * 0.43, span * 0.43 + 11, 2.5) * pulse(seconds * 5.6);
  p.nest = curl;
  p.bellyUp = back;
  p.curl = lerp(p.curl * 0.24, 1, curl + 0.53 * side);
  p.yaw = -0.29 - 0.89 * curl + 1.32 * side - 0.19 * back;
  p.x -= 0.238 * side;
  p.z -= 0.17 * side;
  p.look = lerp(p.look * 0.68, dog ? 0.92 : 1.22, curl) * (1 - 0.87 * side);
  p.tilt = lerp(p.tilt, -0.25, curl) + side * 0.13;
  p.nod += curl * 0.13 - side * 0.107;
  p.headX = lerp(p.headX, 0.38, curl) * (1 - side);
  p.headZ -= (0.37 + 0.064 * chill) * curl;
  p.nod += 0.093 * chill * curl;
  p.flip = -1.25 * side - (PI - 1.25) * back;
  p.tailFan += 0.54 * curl;
  p.pawL += 0.105 * side + 0.174 * back + 0.087 * dream;
  p.pawR += 0.056 * side + 0.127 * back + 0.041 * dream;
  p.earR += dream * 0.104;
  p.wag += dream * 0.12;
  p.jaw = p.tongue = p.eyes = 0;
}

export function respondToTouch(p, touch, u) {
  const w = gate(u, 0, 1, 0.22);
  const { part, style } = touch;
  const tick = Math.sin(TAU * u * 2.2);
  if (style === 'highfive') {
    p.smile = 1.44;
    p.tailLift += 0.66 * w;
    p.bounce += 0.088 * w;
    return;
  }
  if (style === 'dodge') {
    const step = gate(u, 0.018, 0.939, 0.273);
    const peek = gate(u, 0.456, 1, 0.205);
    p.x += 0.591 * step;
    p.headX += 0.213 * step;
    p.tilt -= 0.239 * step;
    p.z -= 0.269 * step;
    p.yaw += 0.491 * step;
    p.headZ -= 0.147 * step;
    p.look = lerp(p.look, 0.49 - 0.99 * peek, step);
    p.gazeX -= 0.16 * peek;
    p.earL += 0.236 * peek;
    p.pawL += 0.211 * step;
    p.pawR += 0.087 * gate(u, 0.12, 0.46, 0.126);
    p.tailFan -= 0.238 * step;
    p.close = 0.41 * step * (1 - peek);
    return;
  }
  if (style === 'delighted') {
    const husky = touch.personality === 'goofy';
    const joy = clamp(touch.delight || 0);
    const wiggle = Math.sin(u * TAU * (husky ? 4.1 : 3.25));
    p.wag += w * wiggle * (0.48 + 0.54 * joy);
    p.tailLift += w * (0.41 + 0.49 * joy);
    p.headZ += w * (0.075 + 0.152 * joy);
    p.sway += w * wiggle * (0.033 + 0.069 * joy);
    p.ears += w * (husky ? -0.074 : 0.142) * wiggle;
    p.tilt += w * (husky ? 0.219 : -0.113) * Math.sin(TAU * u);
    p.tongue = Math.max(p.tongue, w * (0.31 + 0.57 * joy));
    p.jaw = Math.max(p.jaw, w * (0.34 + 0.393 * joy));
    p.pupil += 0.29 * joy * w;
    p.bounce += w * (0.039 + 0.057 * joy) * (1 + wiggle);
  }
  if (touch.personality === 'mischievous') {
    p.pawL += 0.231 * w;
    p.wink += 0.86 * gate(u, 0.23, 0.62, 0.14);
    p.look += 0.133 * tick * w;
  } else if (touch.personality === 'glutton') {
    p.nod -= 0.121 * w;
    p.pawR += 0.11 * w;
    p.earR += 0.11 * w * tick;
  } else if (style === 'cuddle') {
    const rub = Math.sin(TAU * u * 1.26) * w;
    p.headX += 0.158 * rub;
    p.headZ += (0.143 + 0.075 * (touch.delight || 0)) * w;
    p.tilt += 0.112 * rub;
    p.nod -= 0.093 * w;
    p.earBack -= 0.087 * w;
    p.close = Math.max(p.close || 0, w * 0.89);
  }
  if (style === 'dislike') {
    p.earBack -= 0.36 * w;
    p.ears += 0.185 * w;
    p.tailFan -= 0.446 * w;
    p.wag += 0.51 * w * tick;
    if (part === 'paw') {
      p.pawL += 0.28 * w;
      p.pawR += 0.12 * w;
      p.reach -= 0.21 * w;
    }
    if (part === 'tail') {
      p.look = 0.91 * w;
      p.nod += 0.19 * w;
    }
    p.headZ -= 0.128 * w;
    return;
  }
  if(style==='comfort'){
    const soften=smooth(.08,.72,u);
    p.look+=.56*(1-soften);
    p.earBack-=.197*(1-soften);
    p.headZ+=.177*soften;
    p.headY-=.083*soften;
    p.gazeX-=.129*(1-soften);
    p.tilt-=.119*soften;
  }
  const shy = style === 'shy';
  if (part === 'chin') {
    p.nod -= 0.29 * w;
    p.headY += 0.086 * w;
  }
  if (part === 'head') {
    p.headY -= 0.044 * w;
    p.tilt += 0.111 * w * tick;
  }
  if (part === 'ear') {
    p.earL += 0.29 * w * tick;
    p.tilt += 0.177 * w;
  }
  if (part === 'paw') {
    p.pawL += 0.145 * w;
    p.nod += 0.133 * w;
  }
  if (part === 'belly') {
    p.pawR += 0.136 * w;
    p.sway += 0.074 * w * tick;
  }
  if (part === 'body') p.bounce += 0.064 * w;
  if (part === 'tail') p.wag += 0.33 * w * tick;
  if (shy) {
    p.look += 0.286 * w;
    p.gazeX -= 0.142 * w;
    p.earR += 0.077 * w;
  }
  p.smile = lerp(p.smile, shy ? 0.74 : style === 'delighted' ? 1.23 + 0.349 * (touch.delight || 0) : 1.44, w);
  p.tailLift += (shy ? 0.25 : style === 'cuddle' ? 0.93 : 0.47) * w;
  p.wag += w * (shy ? 0.06 : 0.19) * tick;
}

// Independent bite and lap tempos; actual contact is solved against the
// bowl plane after the pose blend, with a pause to swallow at the end.
export function dine(p, action, breed, u) {
  const drinking = action === 'water';
  const beats =
    { siamese: 5, british: 4, orange: 6, american: 5, husky: 6, golden: 5 }[breed] + (drinking ? 2 : 0);
  const k = gate(u, 0.028, 0.996, 0.19);
  const bite = pulse(((u - 0.205) * TAU * beats) / 0.59, 1.5);
  p.dine = k;
  p.sip = drinking ? k : 0;
  p.bite = bite * k;
  p.bow *= k;
  p.nod = lerp(0.143, 0.482 + 0.066 * bite + 0.17 * p.nod, k);
  p.headY *= k;
  p.look = 0.033 * Math.sin(13 * u);
  p.gazeY = -0.135 * k;
  p.jaw = k * (drinking ? 0.28 : 0.14 + 0.49 * bite);
  const dog = breed === 'husky' || breed === 'golden';
  p.tongue = drinking ? k * bite : dog ? 0.77 * gate(u, 0.819, 0.986, 0.063) : 0;
  p.lick = drinking ? k * bite : 0;
  p.close = Math.max(p.close || 0, k * (0.17 + 0.23 * bite));
}
// One animal call can convey a whole phrase. Keep the gap between calls audible
// in the animation too: the face's happy mouth must not hold the jaw open.
export function replyBeats(text, dog, alert = 1, style = 'normal') {
  const beats = [];
  const pace = (1 + 0.88 * (1 - alert)) * (style === 'eager' ? 0.86 : style === 'gentle' ? 1.29 : 1);
  let t = 0.16;
  for (const phrase of String(text || '')
    .split(/[\s，。！？～、…,.!?；：;:]+/u)
    .filter(Boolean)) {
    const n = Math.min(5, Math.ceil(Array.from(phrase).length / 3.6));
    for (let j = 0; j < n && t < 4.35; j++) {
      const i = beats.length;
      const d = pace * ((dog ? 0.39 : 0.366) + 0.041 * Math.sin(i * 1.74) + (j === n - 1 ? 0.043 : 0));
      beats.push({ t, d, amp: (dog ? 0.61 : 0.57) * (0.74 + 0.26 * alert) + 0.082 * Math.cos(i * 2.35) });
      t += d + 0.086 * pace;
    }
    t += 0.16 * pace;
  }
  return beats;
}
export function speak(p, beats, age) {
  p.jaw = 0;
  p.tongue = 0;
  for (const { t, d, amp } of beats) {
    if (age < t || age >= t + d) continue;
    const u = (age - t) / d;
    const sound = smooth(0, 0.36, u) * smooth(1, 0.43, u);
    p.jaw = amp * sound;
    p.nod += 0.039 * sound;
    p.earR += 0.049 * sound;
    break;
  }
}
