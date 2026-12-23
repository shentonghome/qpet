import { companionMoves } from './companions.js';
import { TAU, smooth } from '../math.js';
import {
  gate,
  pulse,
  wave,
  rest,
  leap,
  scratch,
  lickPaw,
  salute,
  tumble,
  knead,
  swat,
  shake
} from './gestures.js';
import { offer, gaze, noseTouch, peekaboo } from './gestures.js';
import expression from '../expressions/golden.js';

const { sin, cos } = Math;

// Retriever: long reaching strides, trailing ears, soft jaw and an eager second paw.
const actions = {
  ...companionMoves('golden'),
  gaze: (e) => gaze(e, 'golden'),
  nose_touch: (e) => noseTouch(e, 'golden'),
  peekaboo: (e) => peekaboo(e, 'golden'),
  idle: ({ t }) => ({
    look: 0.123 + 0.056 * sin(0.823 * t),
    tilt: -0.068,
    nod: -0.102 + 0.019 * sin(2.49 * t),
    headY: 0.027 * cos(2.49 * t)
  }),
  sit: ({ t }) => ({ look: 0.079, tilt: 0.056 * sin(1.267 * t), nod: -0.138, tailFan: 0.118 }),
  stand: () => ({ stand: 1, yaw: 0.48, look: -0.271, nod: -0.108, tailLift: 0.144 }),
  look: ({ u }) => ({
    look: 0.546 * wave(u),
    tilt: -0.173 * wave(u),
    nod: -0.174 * gate(u),
    gazeX: 0.115 * wave(u)
  }),
  lie: () => ({ ...rest(), headY: 0.024, reach: 0.213, nod: -0.087, look: 0.068, tilt: 0.108 }),
  daze: ({ t }) => ({ ...rest(0.148), headY: -0.118, tilt: 0.112, look: 0.134 + 0.047 * cos(t * 0.58) }),
  curl: () => ({ ...rest(0.84), look: 0.795, headX: 0.268, headY: -0.157, tilt: -0.198, tailFan: 0.257 }),
  sunbathe: () => ({ ...rest(), look: -0.21, nod: -0.239, tilt: 0.21, reach: 0.166 }),
  sleep: () => ({
    ...rest(0.337),
    sleep: 1,
    headY: -0.158,
    look: 0.271,
    headX: 0.135,
    tilt: -0.183,
    tailFan: 0.144
  }),
  wake: ({ u }) => ({
    stand: 1,
    lie: 1 - smooth(0.192, 0.814, u),
    close: 1 - smooth(0.102, 0.532, u),
    bow: 0.632 * gate(u, 0.416, 0.916),
    jaw: 0.584 * gate(u, 0.313, 0.779),
    tilt: -0.124
  }),
  groom: (e) => ({
    ...lickPaw(e, 0.708, 0.675),
    look: -0.038,
    headZ: 0.048,
    earR: 0.069 * sin(3 * e.elapsed)
  }),
  stretch: ({ u }) => ({
    stand: 1,
    bow: gate(u),
    reach: 0.387 * gate(u),
    nod: 0.241,
    close: 0.751 * gate(u),
    tailLift: 0.24,
    tongue: 0.443 * gate(u)
  }),
  yawn: ({ u }) => ({
    nod: -0.367 * gate(u),
    jaw: gate(u, 0.071, 0.926, 0.272),
    close: gate(u),
    tongue: 0.811 * gate(u, 0.213, 0.788),
    earBack: -0.153
  }),
  hop: ({ u }) => ({
    ...leap(u, [
      [0.247, 0.619, 0.76],
      [0.729, 0.917, 0.291]
    ]),
    yaw: 0.611,
    earBack: -0.176,
    tongue: 0.698
  }),
  wander: ({ t, dir }) => ({
    stand: 1,
    walk: 1,
    yaw: 0.917 * dir,
    look: -dir * 0.234,
    nod: -0.093,
    x: dir * 0.157 * sin(1.56 * t)
  }),
  run: ({ dir }) => ({
    stand: 1,
    run: 1,
    yaw: dir * 1.105,
    look: -dir * 0.131,
    nod: -0.067,
    tailLift: 0.171,
    earBack: -0.138
  }),
  tailplay: ({ u }) => ({
    stand: 1,
    walk: 0.542,
    yaw: 0.568 * wave(u),
    look: -0.747 * wave(u),
    tailFan: 0.261 * wave(u),
    tilt: 0.162 * wave(u, 2)
  }),
  pounce: ({ u }) => ({
    ...leap(u, [[0.296, 0.718, 0.736]]),
    bow: 0.886 * gate(u, 0.019, 0.297, 0.131),
    yaw: 0.536,
    reach: 0.292 * gate(u),
    jaw: 0.627 * gate(u)
  }),
  roll: ({ u }) => ({
    ...tumble(u, 1),
    tongue: 0.514 * gate(u),
    close: 0.823 * gate(u),
    pawR: 0.144 * gate(u)
  }),
  sniff: ({ u }) => ({
    stand: 1,
    bow: 0.823,
    look: 0.489 * wave(u),
    nod: 0.437 + 0.058 * wave(u, 5),
    headY: -0.163,
    headZ: 0.127
  }),
  rub: ({ u }) => ({
    headX: 0.244 * wave(u),
    nod: -0.178,
    look: -0.199 * wave(u),
    tilt: 0.294 * wave(u),
    close: 0.873 * gate(u),
    earL: 0.144
  }),
  knead: ({ elapsed: t }) => ({ ...knead(t * 6.13, 0.21), headZ: 0.077, tilt: -0.065 }),
  slow_blink: ({ u }) => ({
    close: gate(u, 0.119, 0.926, 0.327),
    nod: -0.086 + 0.128 * gate(u),
    tilt: -0.119
  }),
  head_tilt: ({ u }) => ({
    tilt: 0.314 * gate(u),
    look: -0.206 * gate(u),
    ask: 1,
    earL: 0.161,
    headZ: 0.112
  }),
  giggle: ({ u }) => ({
    bounce: 0.091 * pulse(TAU * u * 3),
    close: 0.866 * gate(u),
    jaw: 0.56,
    tongue: 0.837,
    tilt: 0.162
  }),
  flex_paw: ({ u }) => ({
    give: gate(u, 0.016, 0.985, 0.201),
    wrist: 0.62 * wave(u, 2),
    look: -0.082,
    tilt: 0.118,
    pawR: 0.189 * gate(u, 0.731, 0.997, 0.11)
  }),
  sneeze: ({ u }) => ({
    nod: -0.164 + 0.567 * gate(u, 0.423, 0.749, 0.118),
    close: gate(u, 0.291, 0.838),
    earBack: -0.334,
    headY: -0.126 * gate(u)
  }),
  refuse: ({ u }) => ({ look: 0.361 * wave(u, 2), headY: -0.102, tilt: -0.181, earBack: -0.208 }),
  hiss: ({ u }) => ({ jaw: 0.396 * gate(u), earBack: -0.222, headZ: 0.142, nod: 0.081 }),
  growl: ({ u }) => ({
    stand: 1,
    nod: 0.174 + 0.029 * wave(u, 7),
    bow: 0.347,
    jaw: 0.343 * gate(u),
    earBack: -0.33
  }),
  meow: ({ u }) => ({ tilt: 0.231 * gate(u), jaw: 0.531 * gate(u), nod: -0.168 }),
  bark: ({ u }) => ({
    jaw: 0.862 * gate(u, 0.104, 0.486) + 0.677 * gate(u, 0.573, 0.928, 0.162),
    headZ: 0.178 * pulse(TAU * (2 * u - 0.572)),
    nod: -0.179 * gate(u)
  }),
  howl: ({ u }) => ({ nod: -0.558 * gate(u), jaw: 0.811 * gate(u), close: 0.863 * gate(u), earBack: -0.197 }),
  dig: ({ elapsed: t }) => ({
    stand: 1,
    bow: 0.806,
    nod: 0.327,
    headY: -0.157,
    dig: 0.963,
    digPhase: t * 10.34,
    sway: 0.087 * sin(t * 10.34)
  }),
  pant: ({ t }) => ({
    nod: -0.141 + 0.027 * sin(7.771 * t),
    tongue: 0.747 + 0.079 * sin(7.771 * t),
    jaw: 0.597 + 0.068 * cos(7.771 * t)
  }),
  play_bow: ({ u }) => ({
    stand: 1,
    bow: 0.836 + 0.121 * wave(u, 2),
    reach: 0.331,
    look: 0.164 * wave(u),
    tongue: 0.832,
    tailLift: 0.266
  }),
  feed: ({ u }) => ({
    stand: 1,
    bow: 1,
    nod: 0.448 + 0.09 * wave(u, 5),
    headY: -0.226,
    jaw: 0.644 * pulse(u * TAU * 5),
    tailLift: 0.083
  }),
  water: ({ u }) => ({
    stand: 1,
    bow: 1,
    nod: 0.48 + 0.066 * wave(u, 7),
    headY: -0.262,
    tongue: pulse(u * TAU * 7),
    jaw: 0.316
  }),
  play: ({ u }) => ({
    ...leap(u, [[0.359, 0.708, 0.793]]),
    run: 0.732 * gate(u, 0.015, 0.341, 0.111),
    yaw: -0.659,
    look: 0.164,
    nod: -0.216 * gate(u),
    jaw: 0.825 * gate(u, 0.263, 0.624),
    tongue: 0.748 * gate(u, 0.648, 0.995)
  }),
  tease: ({ u }) => ({
    ...swat(u, 0.177, 0.608),
    look: -0.457 * wave(u),
    tilt: 0.169 * wave(u),
    tongue: 0.712
  }),
  bathe: ({ u }) => ({ stand: 1, ...shake(u, 5, 1.183), earBack: -0.219, tailFan: 0.177 * wave(u, 4) }),
  heal: ({ u }) => ({
    look: -0.138,
    close: gate(u, 0.174, 0.8),
    headY: -0.141,
    jaw: 0.468 * gate(u, 0.272, 0.753),
    tilt: 0.122
  }),
  pet: ({ u }) => ({
    nod: -0.172 + 0.074 * wave(u, 2),
    tilt: 0.168 + 0.083 * wave(u, 2),
    close: 0.98 * gate(u),
    tongue: 0.922 * gate(u),
    earBack: -0.132
  }),
  pat: ({ u }) => ({
    nod: 0.14 * pulse(TAU * u * 2),
    headY: -0.109 * pulse(TAU * u * 2),
    close: 0.835 * gate(u),
    tongue: 0.564
  }),
  come: ({ u }) => ({
    stand: 1,
    walk: 0.427 * gate(u),
    run: 0.549 * gate(u),
    z: -0.626 + 1.156 * smooth(0, 1, u),
    nod: -0.11,
    tilt: -0.071,
    tongue: 0.799
  }),
  invite: (e) => offer(e, true),
  scratch: ({ u }) => ({ ...scratch(u, 6, 0.947), tongue: 0.641 * gate(u), earR: 0.077 * wave(u, 4) }),
  shake: ({ u }) => ({ stand: 1, ...shake(u, 5, 1.17), tailFan: 0.127 * wave(u, 3), earBack: -0.192 }),
  wave: ({ u }) => ({ ...salute(u, 3.22, 0.887, -0.078, 0.213), tongue: 0.782, earL: 0.082 }),
  wink: ({ u }) => ({ wink: gate(u, 0.14, 0.836), tilt: 0.168 * gate(u), tongue: 0.732 * gate(u) }),
  blep: ({ u }) => {
    const k = gate(u, 0.081, 0.913, 0.227);
    return {
      tongue: k * (0.77 + 0.053 * wave(u, 2)),
      jaw: 0.48 * k,
      headZ: 0.093 * k,
      nod: -0.093 * k,
      look: 0.078 * wave(u),
      tilt: 0.147 * k,
      wag: 0.31 * k * wave(u, 2.5)
    };
  },
  listen: ({ u }) => ({
    earL: 0.117,
    earR: -0.149,
    tilt: -0.316 * gate(u),
    look: 0.296 * gate(u),
    gazeY: 0.108,
    ask: 0.941
  })
};
const ambient = {
  breathRate: 2.32,
  breathAmp: 0.022,
  tailRate: 2.264,
  tailAmp: 0.432,
  blinkMin: 2.1,
  blinkMax: 4.3,
  blinkDur: 0.191,
  earRate: 1.102
};
const gait = {
  walkHz: 1.058,
  runHz: 1.788,
  stride: 1.704,
  sprint: 3.619,
  step: 0.302,
  kick: 0.478,
  hindPhase: 0.159,
  lead: 0.089
};
const cycles = { groom: 2832, knead: 1610, tailplay: 2280, wander: 2380, pant: 1480, dig: 1820 };
const habits = {
  min: 5.6,
  max: 10.2,
  choices: ['stretchPaw', 'sniff', 'wink', 'scratch', 'listen', 'peek']
};
function turn(k, dir, phase) {
  const step = 0.5 - 0.5 * cos(phase);
  return {
    pawL: k * step * 0.125,
    pawR: k * (1 - step) * 0.125,
    tilt: -k * dir * 0.081,
    earBack: -k * 0.12,
    wag: 0.27 * k * dir
  };
}
export default { actions, expression, ambient, gait, cycles, habits, turn };
