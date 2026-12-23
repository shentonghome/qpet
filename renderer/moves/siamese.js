import { companionMoves } from './companions.js';
import { TAU, smooth } from '../math.js';
import {
  gate,
  pulse,
  wave,
  rest,
  leap,
  scratch,
  sharpen,
  lickPaw,
  salute,
  tumble,
  knead,
  swat,
  shake
} from './gestures.js';
import { offer, gaze, noseTouch, peekaboo } from './gestures.js';
import expression from '../expressions/siamese.js';

const { sin, cos } = Math;

// Windflower: delicate alternating steps, high wrist, quick answer, long slow blink.
const actions = {
  ...companionMoves('siamese'),
  gaze: (e) => gaze(e, 'siamese'),
  nose_touch: (e) => noseTouch(e, 'siamese'),
  peekaboo: (e) => peekaboo(e, 'siamese'),
  idle: ({ t }) => ({
    look: 0.147 + 0.037 * sin(t * 0.76),
    tilt: -0.054 - 0.022 * sin(t * 0.89) + 0.035 * sin(0.427 * t),
    nod: -0.102 - 0.016 * sin(1.345 * t)
  }),
  sit: ({ t }) => ({ look: 0.05 * sin(t * 0.68), tilt: -0.042 + 0.036 * cos(t * 0.71), nod: -0.048 }),
  stand: ({ t }) => ({ stand: 1, yaw: 0.357, nod: -0.083, look: -0.092, tailLift: 0.091 * sin(t * 1.47) }),
  look: ({ u }) => ({
    look: 0.52 * wave(u),
    tilt: -0.129 * wave(u),
    nod: -0.14 + 0.103 * wave(u, 2),
    gazeX: 0.143 * wave(u)
  }),
  lie: ({ t }) => ({
    ...rest(),
    headY: 0.009,
    nod: -0.087,
    look: 0.108,
    tilt: 0.091,
    tailFan: 0.097 * sin(t)
  }),
  daze: ({ t }) => ({ nod: 0.049, look: 0.136, tilt: 0.117, gazeX: 0.084 * sin(t * 0.47) }),
  curl: () => ({ ...rest(1), headY: -0.114, look: 0.844, tilt: -0.291, headX: 0.268, tailFan: 0.313 }),
  sunbathe: ({ t }) => ({
    ...rest(0.25),
    nod: -0.244,
    tilt: 0.165,
    reach: 0.135,
    look: 0.122 * sin(t * 0.54)
  }),
  sleep: () => ({
    ...rest(0.76),
    sleep: 1,
    look: 0.412,
    tilt: -0.246,
    headY: -0.126,
    headX: 0.169,
    tailFan: 0.222
  }),
  wake: ({ u }) => ({
    stand: 1 - u,
    lie: 1 - u,
    close: 1 - smooth(0.134, 0.561, u),
    nod: -0.174 * gate(u),
    jaw: 0.63 * gate(u, 0.23, 0.68),
    pawL: 0.189 * gate(u, 0.48, 0.94)
  }),
  groom: (e) => ({ ...lickPaw(e, 0.806, 0.73), earR: 0.069 * cos(4 * e.elapsed) }),
  stretch: ({ u }) => ({
    stand: 1,
    bow: gate(u),
    reach: 0.38 * gate(u),
    nod: 0.273 * gate(u),
    tailLift: 0.224,
    close: 0.816 * gate(u)
  }),
  yawn: ({ u }) => ({
    nod: -0.37 * gate(u),
    jaw: gate(u, 0.072, 0.896, 0.305),
    close: gate(u),
    ears: 0.179 * gate(u)
  }),
  hop: ({ u, dur }) => ({
    ...leap(
      u,
      dur > 2.5
        ? [
            [0.199, 0.351, 0.655],
            [0.431, 0.626, 1.025],
            [0.725, 0.882, 0.733]
          ]
        : [[0.259, 0.696, 0.817]]
    ),
    yaw: 0.67,
    nod: -0.11
  }),
  wander: ({ elapsed: t, dir }) => ({
    stand: 1,
    walk: 1,
    yaw: dir * 0.946,
    x: dir * 0.224 * sin(t * 1.286),
    look: -dir * 0.125,
    nod: -0.062
  }),
  run: ({ t, dir }) => ({
    stand: 1,
    run: 1,
    yaw: dir * 1.132,
    look: -dir * 0.138,
    tailFan: 0.162 * cos(t * 2.185)
  }),
  tailplay: ({ u }) => ({
    look: 0.549 * wave(u),
    swatR: gate(u, 0.23, 0.516, 0.12),
    tilt: -0.216 * wave(u),
    tailFan: 0.366 * wave(u),
    wag: -0.216 * wave(u)
  }),
  pounce: ({ u }) => ({
    ...leap(u, [[0.364, 0.711, 0.634]]),
    bow: 0.735 * gate(u, 0, 0.355),
    reach: 0.289 * gate(u),
    yaw: 0.421,
    z: 0.28 * gate(u, 0.434, 0.91)
  }),
  roll: ({ u }) => ({ ...tumble(u, 1), tilt: 0.162 * wave(u), pawR: 0.176 * gate(u) }),
  sniff: ({ u }) => ({
    stand: 1,
    bow: 0.794 * gate(u),
    look: 0.275 * wave(u),
    nod: 0.344 + 0.052 * wave(u, 4),
    headZ: 0.177 * gate(u)
  }),
  rub: ({ u }) => ({
    headX: 0.228 * wave(u),
    tilt: 0.298 * wave(u),
    look: -0.172 * wave(u),
    nod: -0.12,
    close: 0.954 * gate(u)
  }),
  knead: ({ elapsed: t }) => ({ ...knead(t * 6.47, 0.232), tailLift: 0.087 * sin(4 * t) }),
  slow_blink: ({ u }) => ({ close: gate(u, 0.097, 0.87, 0.301), nod: 0.105 * gate(u), tilt: -0.061 }),
  head_tilt: ({ u }) => ({
    tilt: 0.343 - 0.625 * smooth(0.39, 0.63, u),
    look: 0.165 * wave(u),
    headZ: 0.123 * gate(u),
    ask: 1
  }),
  giggle: ({ u }) => ({
    bounce: 0.114 * pulse(TAU * 3 * u),
    close: 0.864 * gate(u),
    jaw: 0.446 + 0.153 * wave(u, 3),
    tilt: -0.122
  }),
  flex_paw: ({ u }) => ({ give: gate(u), wrist: wave(u, 2), ripple: wave(u, 3), look: -0.151, tilt: 0.17 }),
  sneeze: ({ u }) => ({
    nod: -0.264 * gate(u, 0, 0.486) + 0.451 * gate(u, 0.42, 0.722, 0.105),
    close: gate(u, 0.281, 0.799),
    ears: 0.19 * gate(u)
  }),
  refuse: ({ u }) => ({ look: 0.451 * wave(u, 2) * gate(u), gazeX: -0.111, earR: 0.191, nod: -0.108 }),
  hiss: ({ u }) => ({
    stand: 1,
    headZ: 0.169 * gate(u),
    jaw: 0.734 * gate(u),
    earBack: -0.362,
    tailLift: 0.152,
    nod: 0.108
  }),
  growl: ({ u }) => ({ nod: 0.12 + 0.013 * wave(u, 10), jaw: 0.258, look: -0.223 }),
  meow: ({ u }) => ({
    nod: -0.16 * gate(u),
    jaw: 0.672 * gate(u, 0.13, 0.709) + 0.358 * gate(u, 0.699, 0.98, 0.088),
    tilt: 0.11
  }),
  bark: ({ u }) => ({ jaw: 0.462 * gate(u), headY: 0.084 * gate(u), earL: 0.146 }),
  howl: ({ u }) => ({ jaw: 0.826 * gate(u), nod: -0.475 * gate(u), close: 0.747 * gate(u) }),
  dig: ({ elapsed: t }) => ({ stand: 1, bow: 0.613, dig: 0.674, digPhase: t * 8.35, nod: 0.329 }),
  pant: () => ({ nod: -0.072, ears: 0.09 }),
  play_bow: ({ u }) => ({ stand: 1, bow: 0.782 * gate(u), tailLift: 0.233, look: 0.174 * wave(u) }),
  feed: ({ u }) => ({
    stand: 1,
    bow: 0.987,
    nod: 0.398 + 0.119 * wave(u, 5),
    headY: -0.114,
    jaw: pulse(TAU * u * 5) * 0.467,
    close: 0.435
  }),
  water: ({ u }) => ({
    stand: 1,
    bow: 1,
    nod: 0.468 + 0.052 * wave(u, 6),
    tongue: pulse(TAU * u * 6),
    headY: -0.153
  }),
  play: ({ u }) => ({
    ...swat(u, 0.176, 0.606),
    look: -0.549 * wave(u),
    nod: 0.157 * wave(u, 2),
    tilt: 0.166 * wave(u)
  }),
  tease: ({ u }) => ({
    ...swat(u, 0.121, 0.624),
    look: -0.667 * wave(u),
    headZ: 0.089,
    gazeX: -0.125 * wave(u),
    nod: -0.118 + 0.24 * wave(u, 2)
  }),
  bathe: ({ u }) => ({ stand: 1, ...shake(u, 5, 0.79), earBack: -0.202, tailLift: -0.354 }),
  heal: ({ u }) => ({
    headY: -0.17 * gate(u),
    close: gate(u, 0.19, 0.794),
    jaw: 0.364 * gate(u, 0.34, 0.728),
    tilt: 0.156
  }),
  pet: ({ u }) => ({
    nod: -0.132 + 0.062 * wave(u, 2),
    tilt: 0.19 + 0.122 * wave(u, 2),
    headY: 0.028,
    close: gate(u)
  }),
  pat: ({ u }) => ({
    headY: -0.126 * pulse(TAU * u * 2),
    nod: 0.133 * pulse(TAU * u * 2),
    close: gate(u),
    earL: 0.175
  }),
  come: ({ u }) => ({
    stand: 1,
    walk: gate(u),
    z: -0.432 + 0.92 * smooth(0, 1, u),
    nod: -0.132,
    tailLift: 0.2
  }),
  sharpen_claws: (e) => sharpen(e, 'siamese'),
  invite: (e) => offer(e, false),
  scratch: ({ u }) => ({ ...scratch(u, 6), earR: 0.098, tailFan: 0.125 * wave(u, 2) }),
  shake: ({ u }) => ({ ...shake(u, 4, 0.842), pawR: 0.112 * gate(u) }),
  wave: ({ u }) => ({
    ...salute(u, 3.88, 1, -0.091),
    wink: gate(u, 0.315, 0.62, 0.084)
  }),
  wink: ({ u }) => ({ wink: gate(u, 0.16, 0.86), tilt: 0.194 * gate(u), earL: 0.075 }),
  loaf: ({ t }) => ({
    ...rest(),
    loaf: 1,
    headY: 0.353,
    tilt: -0.084,
    look: 0.249 + 0.049 * sin(t * 0.52),
    nod: -0.067
  }),
  listen: ({ u }) => ({
    look: -0.312 * gate(u),
    earL: -0.145,
    earR: 0.192 * wave(u, 2),
    tilt: 0.198 * gate(u),
    ask: 1
  })
};
const ambient = {
  breathRate: 2.26,
  breathAmp: 0.017,
  tailRate: 1.37,
  tailAmp: 0.15,
  blinkMin: 2.4,
  blinkMax: 4.7,
  blinkDur: 0.213,
  earRate: 1.04
};
const gait = {
  walkHz: 0.972,
  runHz: 1.601,
  stride: 1.624,
  sprint: 3.446,
  step: 0.278,
  kick: 0.433,
  hindPhase: 0.17,
  lead: 0.084
};
const cycles = { groom: 3224, knead: 1500, tailplay: 2400, wander: 2600, pant: 1600, dig: 1700 };
const habits = {
  min: 6.2,
  max: 11.3,
  choices: ['listen', 'stretchPaw', 'blink', 'peek', 'wink', 'scratch']
};
function turn(k, dir, phase) {
  const step = 0.5 - 0.5 * cos(phase);
  return {
    pawL: dir < 0 ? 0.104 * k * step : 0,
    pawR: dir > 0 ? 0.104 * k * step : 0,
    tilt: -0.079 * k * dir,
    wag: -0.17 * k * dir
  };
}
export default { actions, expression, ambient, gait, cycles, habits, turn };
