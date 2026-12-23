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
import expression from '../expressions/american.js';
const { sin, cos } = Math;

// Silver tabby: follow with the eyes, stalk, then spring. Short elastic steps.
const actions = {
  ...companionMoves('american'),
  gaze: (e) => gaze(e, 'american'),
  nose_touch: (e) => noseTouch(e, 'american'),
  peekaboo: (e) => peekaboo(e, 'american'),
  idle: ({ t }) => ({
    look: 0.087 * sin(0.87 * t),
    gazeX: 0.042 * sin(t * 1.13),
    earR: -0.062,
    tailFan: 0.084 * cos(1.43 * t)
  }),
  sit: ({ t }) => ({ look: -0.19, nod: -0.072, earR: 0.08 * sin(2.5 * t), pawR: 0.036 }),
  stand: () => ({ stand: 1, yaw: 0.52, look: -0.38, nod: 0.078, tailLift: 0.13 }),
  look: ({ u }) => ({
    gazeX: 0.16 * wave(u, 1.5),
    look: 0.48 * wave(u - 0.071, 1.5),
    earR: -0.083,
    headY: 0.04
  }),
  lie: () => ({ ...rest(0.46), headX: 0.074, nod: -0.062, look: 0.091, tilt: 0.087 }),
  daze: ({ t }) => ({ tilt: 0.096, look: 0.212, nod: 0.152 + 0.047 * cos(0.61 * t), gazeY: -0.09 }),
  curl: () => ({ ...rest(1), headX: 0.256, look: 1.07, headY: -0.128, tilt: -0.15, tailFan: 0.29 }),
  sunbathe: () => ({ ...rest(0.33), nod: -0.27, tilt: 0.19, pawL: 0.088 }),
  sleep: () => ({
    ...rest(0.74),
    sleep: 1,
    tilt: -0.123,
    look: 0.207,
    headY: -0.132,
    headX: 0.135,
    tailFan: 0.13
  }),
  wake: ({ u }) => ({
    ...rest(0.51),
    close: 1 - smooth(0.14, 0.68, u),
    reach: 0.25 * gate(u),
    earL: 0.14 * wave(u, 2),
    nod: -0.163 * gate(u),
    jaw: 0.49 * gate(u, 0.12, 0.65)
  }),
  groom: (e) => ({ ...lickPaw(e, 0.743, 0.52), tilt: 0.042, tailFan: 0.143 }),
  stretch: ({ u }) => ({
    stand: 1,
    bow: 0.88 * gate(u),
    reach: 0.245 * gate(u),
    nod: -0.218,
    close: 0.85 * gate(u),
    tailLift: 0.35 * gate(u)
  }),
  yawn: ({ u }) => ({
    jaw: 0.93 * gate(u, 0.18, 0.87, 0.29),
    nod: -0.32 * gate(u),
    close: gate(u),
    earL: 0.218 * gate(u)
  }),
  hop: ({ u }) => ({
    ...leap(u, [
      [0.15, 0.405, 0.534],
      [0.51, 0.848, 0.792]
    ]),
    yaw: 0.39,
    look: -0.18,
    tailLift: -0.18
  }),
  wander: ({ dir, t }) => ({
    stand: 1,
    walk: 1,
    yaw: dir * 0.95,
    look: -dir * (0.264 + 0.137 * cos(t * 3)),
    x: 0.24 * dir * sin(1.04 * t),
    tailLift: 0.103
  }),
  run: ({ dir, t }) => ({
    stand: 1,
    run: 1,
    yaw: dir * 1.104,
    look: -dir * 0.154,
    tailFan: 0.162 * cos(t * 4.71),
    ears: 0.103
  }),
  tailplay: ({ u }) => ({
    look: 0.99 * gate(u),
    nod: 0.29,
    swatR: gate(u, 0.41, 0.716, 0.125),
    wag: -0.32 * gate(u),
    tailFan: 0.47 * wave(u, 2)
  }),
  pounce: ({ u }) => ({
    ...leap(u, [[0.407, 0.765, 0.622]]),
    bow: 0.827 * gate(u, 0, 0.407),
    sway: 0.079 * wave(u, 5) * gate(u, 0, 0.391),
    yaw: -0.42,
    reach: 0.266 * gate(u),
    earBack: -0.18
  }),
  roll: ({ u }) => ({ ...tumble(u, 1), look: 0.138, pawR: 0.187 * gate(u), close: 0.735 * gate(u) }),
  sniff: ({ u }) => ({
    nod: 0.247 + 0.049 * wave(u, 4),
    headZ: 0.219 * gate(u),
    look: 0.301 * wave(u),
    earR: -0.11
  }),
  rub: ({ u }) => ({
    tilt: 0.304 * gate(u),
    headX: 0.29 * gate(u),
    close: 0.9 * gate(u),
    tailLift: 0.41 * gate(u)
  }),
  knead: ({ elapsed }) => ({ ...knead(7.1 * elapsed, 0.214), close: 0.59, headY: -0.06 }),
  slow_blink: ({ u }) => ({ close: gate(u, 0.09, 0.945, 0.265), tilt: 0.117, earL: 0.17 * gate(u) }),
  head_tilt: ({ u }) => ({
    tilt: 0.31 * gate(u) - 0.37 * gate(u, 0.57, 1),
    gazeX: -0.124,
    ask: 0.85,
    earL: 0.143
  }),
  giggle: ({ u }) => ({ bounce: 0.086 * pulse(u * TAU * 3), jaw: 0.359 * gate(u), close: 0.954 * gate(u) }),
  flex_paw: ({ u }) => ({ give: gate(u, 0.1, 0.95), wrist: 0.721 * wave(u, 2), look: -0.163, tilt: 0.088 }),
  sneeze: ({ u }) => ({
    nod: -0.137 + 0.641 * gate(u, 0.35, 0.71, 0.134),
    close: gate(u, 0.29, 0.865),
    earR: 0.182
  }),
  refuse: ({ u }) => ({ look: 0.661 * gate(u), gazeX: -0.171, nod: -0.119, earL: 0.241 }),
  hiss: ({ u }) => ({
    stand: 1,
    earBack: -0.336,
    ears: 0.31,
    jaw: 0.682 * gate(u),
    nod: 0.178,
    arch: gate(u)
  }),
  growl: ({ u }) => ({ jaw: 0.29 + 0.12 * wave(u, 5), nod: 0.116 }),
  meow: ({ u }) => ({
    jaw: 0.522 * gate(u, 0.067, 0.49) + 0.42 * gate(u, 0.531, 0.949),
    tilt: 0.11,
    nod: -0.166 * gate(u)
  }),
  bark: ({ u }) => ({ jaw: 0.456 * gate(u, 0.163, 0.638), nod: -0.08 }),
  howl: ({ u }) => ({ jaw: 0.49 * gate(u), nod: -0.39 * gate(u), close: 0.631 * gate(u) }),
  dig: ({ elapsed }) => ({ stand: 1, bow: 0.69, dig: 0.828, digPhase: elapsed * 9.6, nod: 0.24 }),
  pant: () => ({ nod: -0.072, ears: 0.09 }),
  play_bow: ({ u }) => ({ stand: 1, bow: 0.827 * gate(u), reach: 0.238, headY: -0.161 }),
  feed: ({ u }) => ({
    stand: 1,
    bow: 1,
    nod: 0.36 + 0.092 * wave(u, 5),
    jaw: 0.54 * pulse(5 * TAU * u),
    earR: -0.086
  }),
  water: ({ u }) => ({ stand: 1, bow: 1, nod: 0.37 + 0.062 * wave(u, 7), tongue: pulse(7 * TAU * u) }),
  play: ({ u }) => ({ ...swat(u, 0.208, 0.566), look: 0.384 * wave(u), tilt: 0.104 }),
  tease: ({ u }) => ({
    ...swat(u, 0.216, 0.542),
    look: 0.494 * wave(u),
    gazeX: 0.176 * wave(u),
    nod: -0.163 * gate(u)
  }),
  bathe: ({ u }) => ({ ...shake(u, 5, 0.915), ears: 0.246 }),
  heal: ({ u }) => ({ nod: 0.136 * wave(u, 2), close: 0.891 * gate(u), look: -0.148 }),
  pet: ({ u }) => ({
    close: 0.973 * gate(u),
    nod: -0.193 * gate(u),
    tilt: 0.173 * gate(u),
    tailLift: 0.25 * gate(u)
  }),
  pat: ({ u }) => ({ nod: 0.185 * gate(u), headY: -0.097 * gate(u), close: 0.771 * gate(u), earL: 0.087 }),
  come: ({ u }) => ({
    stand: 1,
    walk: gate(u),
    z: -0.37 + 0.783 * smooth(0.08, 0.94, u),
    tilt: 0.09,
    tailLift: 0.224
  }),
  sharpen_claws: (e) => sharpen(e, 'american'),
  invite: (e) => offer(e, false),
  scratch: ({ u }) => ({ ...scratch(u, 6, 0.962), close: 0.886 * gate(u), earL: 0.212 }),
  shake: ({ u }) => ({ ...shake(u, 5, 1), tailFan: -0.167 }),
  wave: ({ u }) => ({ ...salute(u, 3, 0.987, -0.053, 0.127), earR: -0.084 }),
  wink: ({ u }) => ({ wink: gate(u, 0.23, 0.84, 0.195), tilt: 0.159, earL: 0.188, tailLift: 0.27 * gate(u) }),
  loaf: ({ t }) => ({
    ...rest(),
    loaf: 1,
    headY: 0.327,
    tilt: -0.103,
    look: 0.228,
    earR: 0.059 * sin(t * 1.07),
    nod: -0.07
  }),
  listen: ({ u }) => ({
    earR: -0.18,
    earL: 0.232 * gate(u),
    look: -0.381 + 0.827 * smooth(0.32, 0.661, u),
    gazeX: -0.142 + 0.308 * smooth(0.213, 0.49, u)
  })
};
const ambient = {
  breathRate: 2.19,
  breathAmp: 0.027,
  tailRate: 1.69,
  tailAmp: 0.142,
  blinkMin: 2.48,
  blinkMax: 4.4,
  blinkDur: 0.187,
  earRate: 1.37
};
const gait = {
  walkHz: 1.188,
  runHz: 1.823,
  stride: 1.542,
  sprint: 3.33,
  step: 0.256,
  kick: 0.378,
  hindPhase: 0.206,
  lead: 0.117
};
const cycles = { groom: 2972, knead: 1770, tailplay: 2680, wander: 3140, pant: 2210, dig: 2100 };
const habits = {
  min: 5.2,
  max: 9.7,
  choices: ['peek', 'listen', 'sniff', 'stretchPaw', 'wink', 'scratch', 'blink']
};
function turn(k, dir, phase) {
  const step = k * (0.5 - 0.5 * cos(phase));
  return {
    sway: dir * k * 0.079,
    headY: -0.052 * step,
    earR: -0.108 * k,
    pawL: dir < 0 ? 0.116 * step : 0,
    pawR: dir > 0 ? 0.116 * step : 0
  };
}
export default { actions, expression, ambient, gait, cycles, habits, turn };
