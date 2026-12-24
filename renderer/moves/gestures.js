import { PI, TAU, smooth, clamp } from '../math.js';
const { sin, cos, pow } = Math;
export const gate = (u, a = 0, b = 1, f = 0.18) => smooth(a, a + f, u) * smooth(b, b - f, u);
export const pulse = (a, power = 2) => pow(0.5 + 0.5 * cos(a), power);
export const wave = (u, beats = 1) => sin(u * TAU * beats);
export const rest = (curl = 0) => ({ stand: 1, lie: 1, curl });

// Independent push-off, compression, flight and recovery. The supplied times are
// fractions of the clip, including the time spent on the ground between jumps.
export function leap(u, flights) {
  let jump = 0,
    tuck = 0,
    land = 0,
    pitch = 0;
  for (const [a, b, h] of flights) {
    const f = clamp((u - a) / (b - a)),
      air = sin(f * PI),
      margin = Math.min(0.091, (b - a) * 0.57);
    jump += 4 * h * f * (1 - f);
    tuck += air;
    pitch += sin((f - 0.52) * PI) * air * 0.28;
    land += 0.256 * gate(u, a - margin, a, margin * 0.47) + 0.218 * gate(u, b, b + margin, margin * 0.45);
  }
  return { stand: 1, jump, tuck, land, pitch };
}
export function scratch(u, beats, strength = 1) {
  // Tuck the shoulder first, then bring the hock up against the cheek.
  // The head follows the paw with a slight lag and relaxes after it drops.
  const lean = gate(u, 0.012, 0.993, 0.22);
  const scratch = gate(u, 0.112, 0.901, 0.154);
  const itch = wave(u, beats) * strength * scratch;
  const recoil = wave(u - 0.019, beats) * scratch;
  return {
    scratch,
    itch,
    tilt: lean * 0.334 - 0.061 * recoil,
    look: 0.219 * lean - 0.036 * recoil,
    nod: 0.161 * lean + 0.052 * recoil,
    earL: 0.241 * lean - 0.122 * recoil,
    headY: -0.252 * lean + 0.045 * recoil,
    headX: -0.085 * lean,
    headZ: -0.074 * lean,
    sway: -0.067 * lean + 0.034 * recoil,
    close: lean * 0.768 + 0.23 * itch
  };
}
export function lickPaw({ u, loop, elapsed }, period, delay = 0.615) {
  const wash = loop ? smooth(0.03, delay, elapsed) : gate(u, 0, 1, 0.17);
  const lick = wash * smooth(0.42, 0.92, wash) * pulse(((elapsed - delay) * TAU) / period, 1.36);
  return {
    wash,
    lick,
    tongue: lick,
    close: wash * (0.421 + 0.579 * smooth(0.15, 0.67, lick)),
    gazeY: -0.151 * wash,
    smile: 1.04 * lick
  };
}
export function salute(u, beats, amplitude, side, lean = 0.17) {
  // Load the planted forepaw before lifting the other one. On the way
  // back, the toes touch down first, then the shoulders and head settle.
  const shift = gate(u, 0, 0.982, 0.145);
  const head = gate(u, 0.031, 1, 0.156);
  const wave = gate(u, 0.088, 0.905, 0.168);
  const extend = gate(u, 0.15, 0.847, 0.154);
  const a = (u - 0.22) * TAU * beats;
  const swing = amplitude * extend;
  const reach = extend * (0.86 + 0.14 * amplitude * cos(a));
  return {
    wave,
    waveShift: shift + 0.08 * swing * sin(a - 0.28),
    waveReach: reach,
    ripple: sin(a) * swing,
    wrist: sin(a - 0.56) * swing,
    headX: 0.245 * head + 0.022 * swing * sin(a - 0.88),
    headY: -0.066 * head - 0.036 * reach,
    headZ: 0.057 * head + 0.136 * reach,
    look: side * wave,
    tilt: -lean * head + 0.048 * reach - 0.027 * swing * sin(a - 0.88),
    nod: 0.081 * (head - wave) + 0.042 * reach - 0.046 * wave
  };
}
export function tumble(u, side) {
  // Lower a shoulder, flop onto the flank, wriggle belly-up and use that
  // same flank to push back up. The jaw must not become the rotation axis.
  const flank = gate(u, 0.105, 0.934, 0.226);
  const back = gate(u, 0.288, 0.784, 0.182);
  const rock = wave(u-0.08, 4.2) * back;
  const f = 1.24 * flank + 1.39 * back + 0.214 * rock;
  return {
    ...rest(0.38 + 0.29 * flank),
    flip: side * f,
    bellyUp: 0.83 * back,
    yaw: -side * (0.168 + 0.627 * gate(u, 0, 1, 0.285)) + 0.124,
    x: -side * (0.29 * flank + 0.056 * rock),
    headX: -side * 0.127 * flank,
    headY: -0.067,
    tilt: side * (-0.19 * flank + 0.088 * rock),
    nod: 0.163 * flank - 0.182 * back,
    tailLift: -0.07, wag: wave(u,2.98)*0.33*flank,
    pawL: (0.131 + 0.098 * rock) * back, pawR: (0.131 - 0.098 * rock) * back
  };
}
export function knead(a, h) {
  return {
    pawL: pulse(a) * h,
    pawR: pulse(a + PI) * h,
    sway: 0.067 * cos(a),
    nod: 0.133 + 0.043 * cos(2 * a)
  };
}
export function swat(u, left, right) {
  return {
    swatL: gate(u, left, left + 0.234, 0.096),
    swatR: gate(u, right, right + 0.235, 0.091),
    ripple: wave(u, 4),
    wrist: wave(u, 3.5)
  };
}
export function shake(u, beats, amp) {
  const k = gate(u, 0.088, 0.932, 0.188) * amp;
  return {
    look: k * wave(u, beats) * 0.416,
    tilt: k * wave(u + 0.021, beats) * 0.193,
    sway: k * wave(u - 0.015, beats) * 0.119,
    earL: k * wave(u - 0.027, beats) * 0.246,
    earR: -k * wave(u - 0.027, beats) * 0.246,
    close: k * 0.91
  };
}

export function sharpen({ u }, breed) {
  const lazy = breed === 'orange',
    busy = breed === 'american',
    dainty = breed === 'british';
  const stretch = gate(u, 0.061, 0.989, 0.161);
  const first = gate(u, 0.19, 0.608, 0.055);
  const second = gate(u, 0.643, 0.902, 0.052);
  const grip = first + second;
  const phase = (busy ? 11 : lazy ? 5 : dainty ? 6 : 8) * TAU * (u - 0.211);
  const recoil = grip * sin(phase * 2 - 0.6);
  const strength = busy ? 1 : dainty ? 0.66 : lazy ? 0.55 : 0.86;
  return {
    stand: stretch,
    lie: lazy ? 0.84 * stretch : 0,
    bow: stretch * (lazy ? 0.061 : 0.74) + 0.052 * recoil,
    reach: 0.141 * stretch,
    claw: stretch,
    digReach: grip * cos(phase) * strength,
    // cos retreats during the positive half of sin. Keep that paw
    // loaded against the sisal and lift only on the way out.
    digLift: -grip * sin(phase) * 0.51 * strength,
    headY: -0.09 * gate(u, 0.01, 0.42, 0.102),
    headZ: 0.096 * stretch + 0.041 * recoil,
    nod: 0.19 * stretch + 0.052 * recoil,
    look: breed === 'siamese' ? 0.53 * gate(u, 0.524, 0.762, 0.094) : 0.06 * sin(phase) * grip,
    tilt: dainty ? -0.065 : 0.041 * grip,
    sway: strength * 0.073 * grip * sin(phase - 0.56),
    earL: 0.099 * second,
    tailLift: 0.45 * stretch,
    tailFan: 0.214 * stretch,
    pawL: dainty ? 0.196 * gate(u, 0.884, 1, 0.051) : 0,
    close: 0.3 * gate(u, 0.718, 0.99, 0.089)
  };
}
export function offer({ u }, dog) {
  const lower = gate(u, 0, 0.542, 0.172);
  const wait = gate(u, 0.415, 0.982, 0.096);
  return {
    nod: lower * 0.278 - wait * 0.154,
    headY: -lower * 0.185,
    headZ: 0.211 * lower,
    jaw: dog ? 0.47 * gate(u, 0, 0.352, 0.067) : 0,
    pawL: dog ? 0 : 0.217 * lower,
    tilt: wait * (0.169 + 0.053 * wave(u, 2)),
    earR: 0.159 * wait,
    gazeY: wait * 0.081,
    wag: wait * (dog ? 0.522 : 0.168) * wave(u, dog ? 9 : 4),
    tailLift: 0.26 * wait,
    brow: 0.18 * wait
  };
}

// Face the screen, hold eye contact, then soften the eyes. The camera eases
// toward this pose too. Each companion has its own little tell.
export function gaze({ u, elapsed: t }, breed) {
  const meet = gate(u, 0, 1, 0.16);
  const drift = sin(1.67 * t);
  const blink = gate(u, 0.46, 0.63, 0.08);
  const pose = {
    nod: -0.105 + 0.02 * drift,
    headZ: 0.115 * meet,
    look: 0.012 * drift,
    gazeY: 0.033 * meet,
    pupil: 0.23 * meet,
    smile: 0.73 * meet,
    earL: -0.08 * gate(u, 0.18, 0.4, 0.08),
    close: 0.84 * blink,
    tilt: 0.05 * drift,
    tailLift: 0.12 * meet
  };
  switch (breed) {
    case 'calico':
      return {...pose,headZ:.203*meet,tilt:.097*drift,nod:-.141+.045*sin(4.7*t),close:.97*blink};
    case 'tuxedo':
      return {...pose,tilt:-.105*wave(u),headZ:.146*meet,earL:.12*wave(u,3),
        close:.974*gate(u,.51,.77,.121)};
    case 'ragdoll':
      return {...pose,headY:-.082*meet,headZ:.182*meet,tilt:.076*meet,
        close:gate(u,.34,.73,.171),earR:-.065*meet};
    case 'devon':
      return {...pose,tilt:-.183*meet*drift,earR:.152*wave(u,3),headZ:.228*meet,close:.93*blink};
    case 'bichon':
      return {...pose,tilt:.127*meet,bounce:.018*pulse(6*t)*meet,close:.43*blink,wag:.45*meet*sin(8*t)};
    case 'collie':
      return {...pose,headZ:.173*meet,earR:.169*meet,close:.46*blink,tilt:-.141*drift*meet};
    case 'samoyed':
      return {...pose,tilt:.104*drift,smile:1.343*meet,close:.36*blink,wag:.421*meet*sin(5*t)};
    case 'shiba': {
      const away=gate(u,.16,.44,.123);
      return {...pose,look:.23*away,gazeX:-.137*away,tilt:-.099*meet,close:.51*blink,earL:.117*away};
    }
    case 'yorkie':
      return {...pose,tilt:.166*meet*drift,earL:.142*wave(u,2),headZ:.16*meet,close:.61*blink};
    case 'siamese':
      return {
        ...pose,
        tilt: -0.125 * meet + 0.036 * drift,
        headZ: 0.21 * meet,
        close: 0.97 * gate(u, 0.43, 0.68, 0.11),
        nod: -0.12 + 0.066 * blink
      };
    case 'british': {
      const shy = gate(u, 0.58, 0.94, 0.13);
      return {
        ...pose,
        nod: -0.177 + shy * 0.06,
        look: -0.3 * shy,
        gazeX: 0.119 * shy,
        earR: 0.184 * shy,
        close: 0.53 * blink
      };
    }
    case 'orange':
      return {
        ...pose,
        headY: -0.119 * meet,
        tilt: 0.136 * meet,
        nod: -0.07 + 0.092 * blink,
        close: 0.89 * gate(u, 0.36, 0.72, 0.15),
        tailFan: 0.19 * drift
      };
    case 'american':
      return {
        ...pose,
        tilt: 0.177 * wave(u) * meet,
        close: .968 * gate(u, 0.42, 0.67, 0.115),
        earR: 0.13 * wave(u, 4),
        tailFan: 0.22 * sin(3.8 * t)
      };
    case 'husky': {
      const grin = gate(u, 0.21, 0.97, 0.17);
      return {
        ...pose,
        tilt: meet * (0.236 - 0.404 * smooth(0.39, 0.55, u)),
        smile: 1.42 * grin,
        close: 0.24 * blink,
        earR: 0.155 * wave(u, 3),
        bounce: 0.033 * pulse(9 * t) * grin,
        wag: 0.51 * grin * sin(8 * t)
      };
    }
    case 'golden':
      return {
        ...pose,
        headZ: 0.234 * meet,
        tilt: -0.127 * meet + 0.071 * drift,
        earL: 0.18 * wave(u, 3),
        wag: 0.68 * sin(9.2 * t) * meet,
        close: 0.55 * blink
      };
  }
}

export function noseTouch({ u }, breed) {
  const shy = breed === 'british',
    eager = breed === 'golden' || breed === 'siamese';
  const lean = gate(u, shy ? 0.16 : 0, 1, 0.29);
  const tap = gate(u, 0.32, 0.68, 0.145);
  const rub = gate(u, 0.48, 0.91, 0.155);
  const side = breed === 'american' || shy ? -1 : 1;
  return {
    z: lean * (shy ? 0.15 : 0.31),
    headZ: 0.19 * lean + 0.145 * tap,
    headY: 0.086 * tap,
    tilt: side * (0.072 * lean + 0.187 * rub),
    look: side * 0.063 * rub,
    headX: side * (eager ? 0.197 : 0.112) * rub,
    close: 0.965 * gate(u, 0.28, 0.82, 0.135),
    nod: -0.118 * lean + 0.11 * rub,
    earBack: -0.18 * lean,
    smile: 0.98 * lean,
    tailLift: 0.13 * lean,
    wag: lean * (eager ? 0.48 : 0.195) * wave(u, breed === 'orange' ? 2 : 4),
    closeUp: (shy ? 0.78 : 0.89) * lean + 0.075 * tap
  };
}

export function peekaboo({ u }, breed) {
  const lively = ['husky', 'american', 'golden'].includes(breed);
  const hide = gate(u, 0.04, 0.57, 0.16),
    peek = gate(u, 0.406, 0.98, 0.16);
  const side = ['siamese', 'husky', 'british'].includes(breed) ? 1 : -1;
  return {
    knock: hide,
    press: 0.26 * hide,
    headY: -0.426 * hide + 0.062 * peek,
    headX: -0.091 * hide + side * 0.162 * peek,
    look: -0.054 * hide,
    tilt: side * (lively ? 0.27 : 0.16) * peek - 0.115 * hide,
    nod: 0.133 * hide - 0.12 * peek,
    close: 0.952 * gate(u, 0.17, 0.483, 0.11),
    wink: 0.79 * gate(u, 0.396, 0.637, 0.078),
    brow: 0.216 * peek,
    tailLift: 0.21 * peek,
    wag: (lively ? 0.51 : 0.17) * wave(u, 4) * peek,
    ears: -0.16 * hide,
    bounce: (lively ? 0.093 : 0.025) * gate(u, 0.5, 0.72, 0.1)
  };
}
