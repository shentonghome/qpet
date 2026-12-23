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
import expression from '../expressions/orange.js';

const { sin, cos } = Math;

// Orange tabby: tracks a snack, shifts its belly, then commits to the leap.
const actions = {
  ...companionMoves('orange'),
  gaze: (e) => gaze(e, 'orange'),
  nose_touch: (e) => noseTouch(e, 'orange'),
  peekaboo: (e) => peekaboo(e, 'orange'),
  idle: ({ t }) => ({
    tilt: 0.046 * sin(0.953 * t),
    nod: -0.061 + 0.027 * cos(1.486 * t),
    look: 0.107,
    tailLift: 0.086 * sin(t)
  }),
  sit: ({ t }) => ({ look: -0.074, tilt: 0.057, headY: 0.036 * sin(t), sway: 0.032 * cos(t) }),
  stand: () => ({ stand: 1, yaw: 0.437, look: -0.236, tailLift: 0.118 }),
  look: ({ u }) => ({
    look: 0.517 * wave(u),
    gazeY: 0.128 * wave(u, 2),
    nod: -0.199 * wave(u, 2),
    earL: 0.137
  }),
  lie: () => ({ ...rest(0.358), tilt: 0.109, nod: -0.073, look: 0.055, tailFan: 0.265 }),
  daze: ({ t }) => ({ nod: 0.152, tilt: -0.137, look: 0.08 * sin(t * 0.75), headY: -0.072 }),
  curl: () => ({ ...rest(1), headX: 0.218, look: 0.752, headY: -0.156, tilt: 0.246, tailFan: 0.417 }),
  sunbathe: ({ t }) => ({
    ...rest(0.226),
    tilt: 0.252,
    nod: -0.203,
    reach: 0.169,
    tailFan: 0.32 + 0.102 * sin(t)
  }),
  sleep: () => ({
    ...rest(0.478),
    sleep: 1,
    tilt: 0.292,
    headY: -0.144,
    headX: 0.166,
    look: 0.461,
    tailFan: 0.266
  }),
  wake: ({ u }) => ({
    stand: 1 - u,
    lie: 1 - u,
    close: 1 - smooth(0.184, 0.627, u),
    jaw: 0.731 * gate(u, 0.11, 0.649),
    nod: -0.282 * gate(u),
    tilt: 0.143 * wave(u)
  }),
  groom: (e) => ({ ...lickPaw(e, 0.758, 0.562), look: 0.053, tailFan: 0.122 * sin(e.elapsed * 4) }),
  stretch: ({ u }) => ({
    stand: 1,
    bow: 0.934 * gate(u),
    reach: 0.316 * gate(u),
    tailLift: 0.194,
    nod: 0.164,
    close: 0.862 * gate(u),
    wag: 0.164 * wave(u, 2)
  }),
  yawn: ({ u }) => ({
    nod: -0.416 * gate(u),
    jaw: gate(u, 0.12, 0.941, 0.233),
    close: gate(u),
    tilt: 0.111
  }),
  hop: ({ u }) => ({
    ...leap(u, [
      [0.224, 0.482, 0.612],
      [0.643, 0.872, 0.413]
    ]),
    yaw: 0.519,
    tilt: 0.093 * wave(u, 2)
  }),
  wander: ({ t, dir }) => ({
    stand: 1,
    walk: 1,
    yaw: dir * 0.911,
    x: 0.19 * sin(t * 1.55),
    nod: 0.131 + 0.067 * cos(t * 3.4),
    look: -dir * 0.149
  }),
  run: ({ dir, t }) => ({
    stand: 1,
    run: 1,
    yaw: dir * 1.116,
    look: -dir * 0.113,
    tilt: 0.077 * sin(t * 6.481)
  }),
  tailplay: ({ u }) => ({
    swatR: gate(u, 0.191, 0.47, 0.132),
    look: 0.846 * gate(u),
    tailFan: 0.376 * wave(u, 2),
    wag: 0.199 * wave(u, 2),
    tilt: -0.216
  }),
  pounce: ({ u }) => ({
    ...leap(u, [[0.361, 0.744, 0.785]]),
    bow: 0.965 * gate(u, 0.03, 0.36, 0.16),
    sway: 0.165 * wave(u, 4) * gate(u, 0, 0.398),
    reach: 0.275 * gate(u),
    yaw: -0.481
  }),
  roll: ({ u }) => ({
    ...tumble(u, 1),
    pawL: 0.167 * gate(u),
    pawR: 0.117 * gate(u)
  }),
  sniff: ({ u }) => ({
    stand: 1,
    bow: 0.578 + 0.223 * wave(u),
    nod: 0.276 + 0.087 * wave(u, 5),
    look: 0.424 * wave(u),
    headZ: 0.163,
    gazeY: -0.116
  }),
  rub: ({ u }) => ({
    headX: -0.221 * wave(u),
    look: 0.243 * wave(u),
    tilt: -0.243 * wave(u),
    close: gate(u),
    pawR: 0.132 * gate(u)
  }),
  knead: ({ elapsed: t }) => ({ ...knead(7.72 * t, 0.267), bounce: 0.047 * sin(15.44 * t), tilt: 0.087 }),
  slow_blink: ({ u }) => ({ close: gate(u, 0.147, 0.89, 0.266), tilt: 0.112 * gate(u), earL: 0.097 }),
  head_tilt: ({ u }) => ({
    tilt: 0.32 * gate(u),
    look: -0.125,
    headZ: 0.147 * gate(u),
    gazeY: 0.105,
    ask: 1
  }),
  giggle: ({ u }) => ({
    bounce: 0.14 * pulse(TAU * u * 3),
    jaw: 0.363 + 0.166 * wave(u, 3),
    close: gate(u)
  }),
  flex_paw: ({ u }) => ({ give: gate(u), wrist: wave(u, 3), ripple: wave(u, 2), nod: -0.128, headZ: 0.136 }),
  sneeze: ({ u }) => ({
    headY: -0.173 * gate(u, 0.441, 0.733, 0.1),
    nod: -0.176 + 0.671 * gate(u, 0.391, 0.73, 0.119),
    close: gate(u, 0.331, 0.846),
    jaw: 0.324 * gate(u)
  }),
  refuse: ({ u }) => ({ look: -0.437 * wave(u, 2), earL: 0.32, tilt: 0.152 * gate(u), headZ: -0.084 }),
  hiss: ({ u }) => ({
    stand: 1,
    nod: 0.153,
    headY: 0.073,
    earBack: -0.318,
    jaw: 0.638 * gate(u),
    tailLift: 0.183
  }),
  growl: ({ u }) => ({ earBack: -0.17, nod: 0.156 + 0.025 * wave(u, 8), jaw: 0.184 }),
  meow: ({ u }) => ({
    nod: -0.239 * gate(u),
    jaw: 0.754 * gate(u, 0.074, 0.457) + 0.564 * gate(u, 0.511, 0.91),
    pawL: 0.173 * gate(u)
  }),
  bark: ({ u }) => ({ tilt: 0.182, jaw: 0.483 * gate(u), headZ: 0.092 * gate(u) }),
  howl: ({ u }) => ({ nod: -0.404 * gate(u), jaw: 0.836 * gate(u), ears: 0.187 }),
  dig: ({ elapsed: t }) => ({
    stand: 1,
    bow: 0.824,
    dig: 0.87,
    digPhase: t * 9.8,
    nod: 0.312,
    sway: 0.082 * cos(t * 9.8)
  }),
  pant: () => ({ nod: -0.072, ears: 0.09 }),
  play_bow: ({ u }) => ({ stand: 1, bow: gate(u), wag: 0.141 * wave(u, 3), reach: 0.123 }),
  feed: ({ u }) => ({
    stand: 1,
    bow: 1,
    headY: -0.136,
    nod: 0.372 + 0.117 * wave(u, 7),
    jaw: 0.588 * pulse(u * TAU * 7),
    ears: 0.074
  }),
  water: ({ u }) => ({
    stand: 1,
    bow: 0.917,
    headY: -0.17,
    nod: 0.513 + 0.069 * wave(u, 8),
    tongue: 0.965 * pulse(u * TAU * 8)
  }),
  play: ({ u }) => ({
    ...swat(u, 0.186, 0.541),
    tilt: 0.141 * wave(u, 2),
    look: -0.523 * wave(u),
    pawL: 0.145 * gate(u, 0.77, 1, 0.103)
  }),
  tease: ({ u }) => ({
    ...swat(u, 0.133, 0.677),
    look: -0.661 * wave(u),
    headZ: 0.125,
    nod: -0.147 * wave(u, 3),
    bounce: 0.073 * pulse(TAU * u * 4)
  }),
  bathe: ({ u }) => ({ stand: 1, ...shake(u, 5, 0.867), tailLift: -0.517, ears: 0.22 }),
  heal: ({ u }) => ({
    headY: -0.128 * gate(u),
    close: gate(u, 0.22, 0.723),
    jaw: 0.427 * gate(u, 0.328, 0.741),
    earL: 0.156
  }),
  pet: ({ u }) => ({
    tilt: -0.204 * gate(u),
    nod: -0.166 + 0.061 * wave(u, 2),
    close: gate(u),
    pawR: 0.102 * gate(u)
  }),
  pat: ({ u }) => ({
    headY: -0.131 * pulse(TAU * u * 2),
    nod: 0.173 * pulse(TAU * u * 2),
    close: 0.953 * gate(u),
    ears: 0.137
  }),
  come: ({ u }) => ({
    stand: 1,
    walk: gate(u),
    z: -0.529 + 1.044 * smooth(0, 1, u),
    nod: -0.146,
    look: 0.127 * wave(u, 2)
  }),
  sharpen_claws: (e) => sharpen(e, 'orange'),
  invite: (e) => offer(e, false),
  scratch: ({ u }) => ({ ...scratch(u, 7), earR: -0.101 * gate(u), tailFan: 0.171 * wave(u, 3) }),
  shake: ({ u }) => ({ ...shake(u, 4, 0.953), pawL: 0.128 * gate(u) }),
  wave: ({ u }) => ({ ...salute(u, 3, 0.924, 0.068), earR: 0.109 }),
  wink: ({ u }) => ({
    wink: gate(u, 0.121, 0.817),
    tilt: -0.172 * gate(u)
  }),
  loaf: ({ t }) => ({
    ...rest(),
    loaf: 1,
    headY: 0.267,
    tilt: 0.065,
    look: 0.195,
    close: 0.075,
    nod: 0.024 * sin(t * 0.65)
  }),
  listen: ({ u }) => ({
    earL: 0.203 * wave(u, 2),
    earR: -0.156,
    tilt: -0.227 * gate(u),
    gazeX: -0.13,
    look: -0.398 * gate(u)
  })
};
const ambient = {
  breathRate: 2.01,
  breathAmp: 0.022,
  tailRate: 1.561,
  tailAmp: 0.174,
  blinkMin: 2.2,
  blinkMax: 4.6,
  blinkDur: 0.196,
  earRate: 1.17
};
const gait = {
  walkHz: 1.053,
  runHz: 1.68,
  stride: 1.534,
  sprint: 3.227,
  step: 0.298,
  kick: 0.457,
  hindPhase: 0.186,
  lead: 0.106
};
const cycles = { groom: 3032, knead: 1520, tailplay: 2630, wander: 2430, pant: 1630, dig: 1710 };
const habits = {
  min: 5.9,
  max: 9.8,
  choices: ['sniff', 'stretchPaw', 'scratch', 'blink', 'wink', 'peek']
};
function turn(k, dir, phase) {
  const step = 0.5 - 0.5 * cos(phase);
  return {
    pawL: k * step * 0.117,
    pawR: k * (1 - step) * 0.117,
    bounce: k * 0.043 * step,
    tilt: 0.075 * k * dir
  };
}
export default { actions, expression, ambient, gait, cycles, habits, turn };
