import { smooth, clamp, lerp, TAU } from './math.js';
import { gate } from './moves/gestures.js';
const { sin, cos } = Math;
const expressive = new Set([
  'rub',
  'come',
  'look',
  'tease',
  'play',
  'pet',
  'pat',
  'wave',
  'flex_paw',
  'pounce',
  'head_tilt',
  'hop',
  'roll',
  'sit',
  'daze',
  'idle',
  'listen',
  'stretch',
  'wake',
  'play_bow'
]);
export function progress(a, u) {
  if (!expressive.has(a.action) || a.loop || a.touch?.style === 'highfive') return u;
  const inertia = a.vitals.inertia || 0;
  const hesitation =
    { siamese: 0.025, british: 0.114, orange: 0.092, american: 0.035, husky: 0.078, golden: 0.003 }[
      a.breed
    ] || 0;
  const lead = hesitation + 0.13 * inertia + (a.vitals.style === 'slow' ? 0.09 : 0);
  const v = clamp((u - lead) / (1 - lead));
  if (a.action === 'pounce' || (a.breed === 'american' && a.action === 'tease'))
    return v < 0.44 ? v * 0.64 : v < 0.64 ? 0.2816 + (v - 0.44) * 1.99 : 0.6796 + (v - 0.64) * 0.89;
  return v + (a.breed === 'golden' ? 0.087 : 0.025) * sin(Math.PI * v);
}
export function character(a, p, ctx, settled, age) {
  const m = a.vitals,
    { action, u, t } = ctx;
  const inertia = m.inertia || 0;
  const doze = m.doze || 0;
  const sleepy = clamp(inertia * 0.92 + doze * 0.81);
  const gentle = m.style === 'gentle' || m.style === 'slow' || m.quiet;
  const look = gate(u, 0.02, 0.98, 0.23);
  const toy = action === 'tease' || action === 'play';
  const contact = a.touch || action === 'pet' || action === 'pat';
  const expressivePose = expressive.has(action);
  const idle = settled && !p.loaf;
  if (expressivePose && age < 0.46) {
    const hear = gate(age, 0, 0.45, 0.11);
    p.earL += 0.188 * hear;
    p.gazeY += 0.058 * hear;
  }
  if (idle || expressivePose) {
    const habit=a.learned?.chin;
    if(habit&&!gentle&&!contact&&!a.alarm&&!a.stroll&&!a.shot&&!a.yarn&&!a.mods?.sick&&sleepy<.12){
      const ask=m.intent?.type==='seek_touch'||m.offer==='seek_touch';
      const lift=ask&&['sit','idle','look','rub','slow_blink','head_tilt'].includes(action)?
        gate(age,0,2.35+habit.strength*1.5,.62):habit.familiar&&action==='rub'?.64*look:0;
      const k=lift*(.42+.58*habit.strength);
      p.nod-=.235*k;
      p.headZ+=.085*k;
      p.headY+=.052*k;
      p.eyes*=1-.25*k;
    }
    if (m.style === 'eager') {
      p.ears += 0.08;
      p.wag *= 1.25;
    }
    if (m.focus === 'toy' && !contact) {
      p.gazeY -= 0.083;
      p.brow += 0.061;
    }
    if (a.breed === 'british') {
      p.nod -= 0.1;
      p.eyes *= 0.932;
      p.gazeX += 0.069 * sin(t * 0.79 + 0.32);
      p.look *= 0.71;
      p.tailFan += 0.1;
      if (toy) {
        p.swatR *= 0.25;
        p.swatL *= 0.66;
        p.jump *= 0.24;
      }
      if (a.touch?.part === 'chin' && a.learned?.chin) p.nod -= 0.22 * look;
    } else if (a.breed === 'siamese') {
      if (contact) {
        p.headZ += 0.066 * look;
        p.pawL += 0.091 * gate(u, 0.46, 0.937, 0.17);
      }
      if (m.focus === 'owner' || m.intent?.type === 'seek_touch') {
        p.earR += 0.16;
        p.tilt += 0.073;
        p.headZ += 0.09;
      }
    } else if (a.breed === 'orange') {
      p.headY -= 0.048;
      p.eyes *= 0.91;
      if (toy) {
        p.lie = lerp(p.lie, 0.88, look);
        p.stand = lerp(p.stand, 1, look);
        p.jump *= 0.28;
        p.tuck *= 0.28;
      }
    } else if (a.breed === 'american') {
      const aim = action === 'pounce' || toy ? gate(u, 0.02, 0.39, 0.12) : 0;
      p.sway += 0.088 * aim * sin(56 * u);
      p.pupil += 0.31 * aim;
      p.nod += 0.12 * aim;
    } else if (a.breed === 'husky') {
      const puzzled = action === 'head_tilt' || action === 'daze' || m.intent?.emotion === 'puzzled';
      if (puzzled) {
        p.tilt += 0.19 * sin(t * 2.28);
        p.earL += 0.208;
        p.earR -= 0.172;
        p.brow += 0.23;
      }
    } else if (a.breed === 'golden') {
      const eager = contact || toy || action === 'flex_paw' || action === 'come';
      if (eager) {
        p.wag += 0.51 * sin(11.2 * t);
        p.ears += 0.11 * look;
        p.gazeY += 0.074;
      }
    }
    if (m.intent?.emotion === 'happy' || m.intent?.type === 'celebrate') {
      p.smile += 0.23;
      p.tailLift += 0.26;
    }
    if (m.intent?.emotion === 'proud') {
      p.nod -= 0.11;
      p.eyes *= 0.89;
    }
    if (m.intent?.emotion === 'hopeful' || m.intent?.type === 'invite_play') {
      p.brow += 0.11;
      p.gazeY += 0.097;
    }
    if (gentle) {
      p.tilt += 0.047;
      p.smile += 0.12;
      p.wag *= 0.4;
      p.eyes *= 0.93;
    }
    if (a.stage === '幼年') {
      p.tilt += 0.041 * sin(t * 2.45);
      p.sway += 0.017 * sin(t * 3.14);
    }
    if (a.stage === '成熟') {
      p.wag *= 0.72;
      p.bounce *= 0.72;
    }
    if (idle) {
      const shift = gate((t + 0.55) % 19.37, 5.7, 11.81, 1.36);
      p.sway += 0.038 * shift;
      p.pawR += 0.052 * gate(t % 19.37, 5.1, 5.9, 0.29);
      p.headX += 0.046 * shift;
      p.tilt -= 0.051 * shift;
      if (a.breed === 'british') {
        p.look -= 0.13 * shift;
        p.gazeX += 0.12 * shift;
      }
      if (m.doze) {
        const tick = age % 6.86;
        const nod = smooth(0, 4.82, tick) * smooth(5.49, 5.03, tick);
        p.nod += 0.27 * nod - 0.078 * gate(tick, 5.26, 6.41, 0.27);
        p.eyes *= 1 - 0.96 * nod;
        p.headY -= 0.067 * nod;
      }
    }
  }
  if (action === 'feed' && a.breed === 'orange') p.earL += 0.236 * gate(u, 0, 0.27, 0.079);
  if (action === 'stretch') {
    p.arch += 0.178 * gate(u, 0.58, 0.944, 0.134);
    p.pawR += 0.065 * gate(u, 0.062, 0.304, 0.107);
  }
  if (action === 'wake') {
    p.wink += 0.73 * gate(u, 0.178, 0.633, 0.209);
    p.earR += 0.214 * gate(age, 0.04, 0.89, 0.26);
  }
  if (sleepy > 0) {
    p.eyes *= 1 - sleepy * (0.52 + 0.14 * sin(2.13 * t));
    p.earBack -= 0.134 * sleepy;
    p.pupil -= 0.15 * sleepy;
    if (idle || expressivePose) {
      p.nod += 0.134 * sleepy;
      p.tilt += 0.044 * sleepy;
      p.headY -= 0.036 * sleepy;
      if (toy) {
        p.gazeX += 0.161 * sin(11.56 * u);
        p.tilt += 0.061 * cos(u * 15);
      }
      for (const k of [
        'sway',
        'wag',
        'tailLift',
        'walk',
        'run',
        'bow',
        'wave',
        'waveShift',
        'waveReach',
        'pawL',
        'pawR',
        'swatL',
        'swatR',
        'bounce',
        'jump',
        'tuck',
        'give',
        'x',
        'z',
        'look',
        'yaw',
        'land',
        'pitch'
      ]) {
        if (p[k]) p[k] *= 1 - sleepy * (k === 'give' ? 0.62 : 0.89);
      }
      if (toy && sleepy > 0.38) {
        p.stand = lerp(p.stand, 1, sleepy);
        p.lie = lerp(p.lie, 0.93, sleepy);
        p.pawL += 0.13 * gate(u, 0.41, 0.8, 0.17);
      }
    }
  }
}
// One owner for the jaw and tongue, after the expression layer. Pure lapping,
// calls and prop contact have priority over exercise/temperature.
export function dogMouth(a, p, age, u) {
  const id = a.action;
  if (['feed', 'water', 'yawn', 'blep', 'groom', 'sleep', 'sneeze', 'growl', 'hiss'].includes(id)) {
    if (id === 'yawn' || id === 'growl' || id === 'hiss' || id === 'sneeze') p.tongue = 0;
    if (id === 'groom') p.tongue = p.lick;
    return;
  }
  if (['bark', 'meow', 'howl'].includes(id)) {
    p.tongue = 0;
    return;
  }
  if (id === 'invite') {
    p.tongue = 0;
    return;
  }
  if (id === 'play') {
    p.tongue = 0;
    p.jaw = 0.54 * smooth(0.16, 0.31, u) * smooth(1, 0.9, u);
    return;
  }
  if (id === 'wake') {
    p.tongue = 0;
    return;
  }
  if (id === 'nose_touch') {
    p.jaw = p.tongue = 0;
    return;
  }
  const w = a.vitals.pant || 0;
  const breath = sin(8.53 * a.ambientTime);
  const grin = id === 'gaze' && a.breed === 'husky' ? smooth(0.21, 0.38, u) * smooth(0.97, 0.8, u) : 0;
  p.jaw = Math.max(grin * (0.5 + 0.036 * breath), 0.016 + w * (0.54 + 0.081 * breath));
  p.tongue = w * (0.716 + 0.074 * breath);
  // Eating, speech and prop contact take priority over a Samoyed's happy
  // pant. Give the smile a closed-mouth pause between breaths.
  if(a.breed==='samoyed' && ['sit','stand','idle','wave','sunny_smile','gaze','giggle','head_tilt'].includes(id)
    && !a.mods?.sick && !a.mods?.sleeping && a.mods?.mood>=35) {
    const smile=smooth(-.873,-.138,cos(a.ambientTime*.793))*(id==='gaze'?.7:1);
    p.jaw=Math.max(p.jaw,smile*(.482+.032*breath));
    p.tongue=Math.max(p.tongue,smile*(.685+.053*breath));
  }
}
