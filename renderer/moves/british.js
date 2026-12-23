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
import expression from '../expressions/british.js';

const { sin, cos } = Math;

// British Shorthair: deliberate transfers of weight, tucked paws, a reluctant second glance.
const actions = {
  ...companionMoves('british'),
  gaze: (e) => gaze(e, 'british'),
  nose_touch: (e) => noseTouch(e, 'british'),
  peekaboo: (e) => peekaboo(e, 'british'),
  idle: ({ t }) => ({
    look: -0.117 + 0.039 * sin(0.614 * t),
    nod: -0.026,
    tilt: 0.028 * cos(t),
    tailFan: 0.048 * sin(t)
  }),
  sit: ({ t }) => ({ nod: -0.113, look: 0.138, tilt: 0.038, earR: 0.043 * cos(t * 1.324) }),
  stand: () => ({ stand: 1, yaw: -0.486, look: 0.285, tailLift: -0.221 }),
  look: ({ u }) => ({ gazeX: 0.128 * wave(u), look: 0.332 * wave(u - 0.106), tilt: -0.064, nod: -0.092 }),
  lie: () => ({ ...rest(0.53), tilt: -0.054, nod: -0.093, headY: 0.026, look: 0.157 }),
  daze: ({ t }) => ({ ...rest(0.885), headY: -0.051, gazeX: 0.096, look: 0.184 + 0.042 * sin(0.421 * t) }),
  curl: () => ({ ...rest(1), look: 0.921, headX: 0.24, headY: -0.122, tilt: -0.216, tailFan: 0.25 }),
  sunbathe: () => ({ ...rest(0.59), tilt: -0.12, nod: -0.324, headY: -0.086, earL: 0.112 }),
  sleep: () => ({
    ...rest(0.984),
    sleep: 1,
    tilt: 0.148,
    look: -0.293,
    headY: -0.155,
    headX: -0.14,
    tailFan: 0.16
  }),
  wake: ({ u }) => ({
    ...rest(0.729),
    close: 1 - smooth(0.211, 0.806, u),
    nod: -0.228 * gate(u),
    earL: 0.16 * wave(u, 2),
    jaw: 0.418 * gate(u, 0.31, 0.756)
  }),
  groom: (e) => ({ ...lickPaw(e, 1.083, 0.562), look: 0.073, tilt: -0.061, headY: -0.037 }),
  stretch: ({ u }) => ({
    ...rest(0.531 * (1 - gate(u))),
    reach: 0.318 * gate(u),
    nod: -0.189 * gate(u),
    close: 0.864 * gate(u),
    tailFan: 0.209
  }),
  yawn: ({ u }) => ({
    nod: -0.293 * gate(u),
    jaw: 0.829 * gate(u, 0.144, 0.945, 0.246),
    close: gate(u),
    earL: 0.251 * gate(u)
  }),
  hop: ({ u }) => ({ ...leap(u, [[0.372, 0.713, 0.586]]), yaw: -0.543, look: 0.098, tailLift: -0.218 }),
  wander: ({ dir, t }) => ({
    stand: 1,
    walk: 1,
    yaw: dir * 0.871,
    x: dir * 0.169 * sin(0.816 * t),
    look: -dir * 0.236,
    tailLift: -0.254
  }),
  run: ({ dir }) => ({ stand: 1, run: 1, yaw: dir * 1.107, look: -dir * 0.19, nod: -0.022, ears: 0.095 }),
  tailplay: ({ u }) => ({
    pawR: 0.281 * gate(u),
    look: 0.729 * gate(u),
    nod: 0.203,
    tailFan: 0.418 * wave(u, 2),
    wag: -0.236
  }),
  pounce: ({ u }) => ({
    ...leap(u, [[0.452, 0.732, 0.435]]),
    yaw: -0.414,
    bow: gate(u, 0.02, 0.449),
    reach: 0.222 * gate(u)
  }),
  roll: ({ u }) => ({ ...tumble(u, -1), look: -0.215, close: 0.714 * gate(u), pawL: 0.143 * gate(u) }),
  sniff: ({ u }) => ({ nod: 0.285 + 0.05 * wave(u, 3), headZ: 0.208 * gate(u), look: -0.223, earL: -0.096 }),
  rub: ({ u }) => ({
    tilt: -0.281 * gate(u),
    headX: -0.266 * gate(u),
    look: 0.246 * gate(u),
    close: 0.843 * gate(u)
  }),
  knead: ({ elapsed: t }) => ({ ...knead(4.61 * t, 0.17), headY: -0.115, close: 0.446 }),
  slow_blink: ({ u }) => ({ close: gate(u, 0.054, 0.9, 0.246), nod: -0.039 + 0.105 * gate(u), earR: 0.067 }),
  head_tilt: ({ u }) => ({ tilt: -0.218 * gate(u, 0.161, 1), look: 0.184, earR: 0.163, ask: 0.871 }),
  giggle: ({ u }) => ({
    bounce: 0.07 * pulse(TAU * 2 * u),
    jaw: 0.292 * gate(u),
    close: 0.934 * gate(u),
    earL: 0.184
  }),
  flex_paw: ({ u }) => ({
    give: 0.876 * gate(u, 0.18, 0.961, 0.238),
    wrist: -0.608,
    look: 0.234,
    nod: -0.084
  }),
  sneeze: ({ u }) => ({
    nod: -0.136 + 0.583 * gate(u, 0.45, 0.756, 0.131),
    close: gate(u, 0.259, 0.89),
    headY: -0.095 * gate(u)
  }),
  refuse: ({ u }) => ({ look: -0.632 * gate(u), gazeX: 0.148, tilt: 0.066, nod: -0.156, earL: 0.205 }),
  hiss: ({ u }) => ({ earBack: -0.282, ears: 0.326, jaw: 0.605 * gate(u), look: 0.111, nod: 0.152 }),
  growl: ({ u }) => ({ jaw: 0.256 + 0.047 * wave(u, 6), headY: -0.124, nod: 0.064 }),
  meow: ({ u }) => ({ jaw: 0.48 * gate(u, 0.167, 0.774, 0.283), nod: -0.136 * gate(u), earR: 0.106 }),
  bark: ({ u }) => ({ jaw: 0.392 * gate(u, 0.217, 0.594), tilt: -0.074 }),
  howl: ({ u }) => ({ nod: -0.304 * gate(u), jaw: 0.531 * gate(u), close: 0.46 * gate(u) }),
  dig: ({ elapsed: t }) => ({
    stand: 1,
    bow: 0.664,
    dig: 0.635,
    digPhase: t * 6.78,
    look: -0.076,
    nod: 0.204
  }),
  pant: () => ({ nod: -0.072, ears: 0.09 }),
  play_bow: ({ u }) => ({ stand: 1, bow: 0.681 * gate(u), reach: 0.139, headY: -0.213 }),
  feed: ({ u }) => ({
    stand: 1,
    bow: 1,
    nod: 0.309 + 0.115 * wave(u, 4),
    jaw: 0.471 * pulse(u * TAU * 4),
    headY: -0.148,
    earL: 0.087
  }),
  water: ({ u }) => ({
    stand: 1,
    bow: 1,
    nod: 0.373 + 0.044 * wave(u, 5),
    tongue: 0.95 * pulse(u * TAU * 5),
    headY: -0.168
  }),
  play: ({ u }) => ({ ...swat(u, 0.254, 0.563), look: -0.339 * wave(u), earR: 0.214 * gate(u) }),
  tease: ({ u }) => ({
    swatR: gate(u, 0.374, 0.764, 0.148),
    look: 0.518 * wave(u),
    gazeX: 0.146 * wave(u),
    nod: -0.156 * gate(u)
  }),
  bathe: ({ u }) => ({ ...shake(u, 4, 0.718), ears: 0.22, headY: -0.134 }),
  heal: ({ u }) => ({ headY: -0.106, look: -0.237, close: 0.885 * gate(u), nod: 0.106 * wave(u, 2) }),
  pet: ({ u }) => ({
    close: 0.932 * gate(u),
    look: 0.175,
    tilt: -0.181 * gate(u),
    nod: -0.163 * gate(u),
    earR: 0.101 * wave(u, 2)
  }),
  pat: ({ u }) => ({ nod: 0.156 * gate(u), headY: -0.094 * gate(u), close: 0.864 * gate(u), earR: 0.152 }),
  come: ({ u }) => ({
    stand: 1,
    walk: 0.917 * gate(u),
    z: -0.315 + 0.684 * smooth(0.06, 0.94, u),
    look: 0.161,
    nod: -0.059
  }),
  sharpen_claws: (e) => sharpen(e, 'british'),
  invite: (e) => offer(e, false),
  scratch: ({ u }) => ({ ...scratch(u, 4, 0.821), look: 0.109, close: 0.906 * gate(u) }),
  shake: ({ u }) => ({ ...shake(u, 3, 0.724), ears: 0.136, tailFan: -0.168 }),
  wave: ({ u }) => ({ ...salute(u, 2, 0.626, 0.136), look: 0.256, earL: 0.181 }),
  wink: ({ u }) => ({ wink: gate(u, 0.24, 0.851, 0.211), look: -0.211, earR: 0.139, nod: -0.102 }),
  loaf: () => ({ ...rest(), loaf: 1, headY: 0.294, tilt: 0.037, look: 0.303, close: 0.165, nod: -0.048 }),
  listen: ({ u }) => ({
    earR: -0.105,
    earL: 0.227 * gate(u),
    look: 0.341 * smooth(0.368, 0.81, u),
    gazeX: 0.138
  })
};
const ambient = {
  breathRate: 1.72,
  breathAmp: 0.024,
  tailRate: 1.02,
  tailAmp: 0.089,
  blinkMin: 3.4,
  blinkMax: 6.1,
  blinkDur: 0.288,
  earRate: 0.799
};
const gait = {
  walkHz: 0.831,
  runHz: 1.424,
  stride: 1.372,
  sprint: 3.02,
  step: 0.212,
  kick: 0.344,
  hindPhase: 0.19,
  lead: 0.098
};
const cycles = { groom: 3249, knead: 1850, tailplay: 3310, wander: 3170, pant: 2300, dig: 2210 };
const habits = { min: 7.4, max: 12.8, choices: ['blink', 'peek', 'stretchPaw', 'listen', 'scratch'] };
function turn(k, dir, phase) {
  const step = 0.5 - 0.5 * cos(phase);
  return {
    sway: dir * k * 0.064,
    headY: -0.044 * k * step,
    pawL: dir < 0 ? 0.069 * k * step : 0,
    pawR: dir > 0 ? 0.069 * k * step : 0
  };
}
export default { actions, expression, ambient, gait, cycles, habits, turn };
