import { companionMoves } from './companions.js';
import { TAU, smooth } from '../math.js';
import { gate, pulse, wave, rest, leap, scratch, lickPaw, salute, tumble, knead, shake } from './gestures.js';
import { offer, gaze, noseTouch, peekaboo } from './gestures.js';
import expression from '../expressions/husky.js';

const { sin, cos } = Math;

// Husky: leads with the ears, coils before a bound, throws its head back to sing.
const actions = {
  ...companionMoves('husky'),
  gaze: (e) => gaze(e, 'husky'),
  nose_touch: (e) => noseTouch(e, 'husky'),
  peekaboo: (e) => peekaboo(e, 'husky'),
  idle: ({ t }) => ({
    look: 0.161 * sin(t * 0.917),
    nod: -0.098,
    tilt: 0.086 * sin(t * 1.393),
    tailLift: 0.113 * cos(2.38 * t)
  }),
  sit: ({ t }) => ({ look: 0.123, headY: 0.017 * sin(3.76 * t), earL: 0.061, earR: -0.073, tilt: -0.06 }),
  stand: ({ t }) => ({
    stand: 1,
    yaw: -0.493,
    look: 0.301,
    tailLift: 0.247,
    nod: -0.073,
    tilt: 0.05 * sin(t)
  }),
  look: ({ u }) => ({
    look: 0.628 * wave(u),
    tilt: -0.194 * wave(u * 2),
    nod: -0.163,
    earL: 0.177 * wave(u, 2),
    gazeX: 0.138 * wave(u)
  }),
  lie: () => ({ ...rest(), reach: 0.149, nod: -0.068, look: 0.184, tilt: -0.158, tailFan: 0.186 }),
  daze: ({ t }) => ({ tilt: 0.175, look: -0.115, gazeX: 0.113 * sin(0.76 * t), tongue: 0.495 }),
  curl: () => ({ ...rest(0.751), tilt: -0.241, look: 0.787, headX: 0.211, tailFan: 0.419, headY: -0.13 }),
  sunbathe: () => ({ ...rest(), headY: -0.071, tilt: 0.221, nod: -0.292, reach: 0.131, tongue: 0.383 }),
  sleep: () => ({
    ...rest(0.53),
    sleep: 1,
    look: -0.456,
    tilt: 0.257,
    earL: 0.171,
    headY: -0.13,
    tailFan: 0.317
  }),
  wake: ({ u }) => ({
    stand: 1,
    lie: 1 - smooth(0.132, 0.582, u),
    close: 1 - smooth(0.063, 0.354, u),
    bow: 0.644 * gate(u, 0.367, 0.813),
    jaw: 0.688 * gate(u),
    earL: -0.132,
    tailLift: 0.286
  }),
  groom: (e) => ({
    ...lickPaw(e, 0.609, 0.675),
    look: -0.056,
    earR: -0.123,
    tailFan: 0.176 * cos(3 * e.elapsed)
  }),
  stretch: ({ u }) => ({
    stand: 1,
    bow: gate(u),
    reach: 0.376 * gate(u),
    nod: 0.17,
    close: 0.681 * gate(u),
    tongue: 0.593 * gate(u),
    tailLift: 0.324
  }),
  yawn: ({ u }) => ({
    jaw: gate(u, 0.104, 0.926, 0.283),
    tongue: 0.894 * gate(u, 0.245, 0.814),
    nod: -0.422 * gate(u),
    close: gate(u),
    earBack: -0.244
  }),
  hop: ({ u }) => ({
    ...leap(u, [
      [0.191, 0.456, 0.781],
      [0.577, 0.898, 0.948]
    ]),
    yaw: -0.631,
    look: 0.102,
    earBack: -0.161
  }),
  wander: ({ dir, t }) => ({
    stand: 1,
    walk: 1,
    yaw: dir * 1.046,
    x: 0.222 * sin(t * 1.751),
    look: -dir * 0.171,
    tailLift: 0.191,
    nod: -0.04
  }),
  run: ({ dir, t }) => ({
    stand: 1,
    run: 1,
    yaw: dir * 1.16,
    look: -dir * 0.091,
    nod: 0.045,
    earBack: -0.14,
    tailLift: 0.143 * sin(t * 4.52)
  }),
  tailplay: ({ u }) => ({
    stand: 1,
    walk: 0.691,
    yaw: 0.618 * wave(u),
    look: 0.848 * wave(u),
    tailFan: 0.411 * wave(u),
    wag: -0.469 * wave(u),
    tilt: -0.129
  }),
  pounce: ({ u }) => ({
    ...leap(u, [[0.354, 0.772, 0.972]]),
    yaw: -0.481,
    reach: 0.342 * gate(u),
    bow: 0.912 * gate(u, 0.02, 0.341, 0.132),
    z: 0.35 * gate(u, 0.416, 0.966)
  }),
  roll: ({ u }) => ({
    ...tumble(u, -1),
    tongue: 0.769 * gate(u),
    pawL: 0.123 * gate(u),
    pawR: 0.168 * gate(u)
  }),
  sniff: ({ u }) => ({
    stand: 1,
    bow: 0.757,
    nod: 0.413 + 0.074 * wave(u, 6),
    look: 0.442 * wave(u, 2),
    tailLift: 0.213,
    headY: -0.159
  }),
  rub: ({ u }) => ({
    headX: -0.223 * wave(u),
    look: 0.264 * wave(u),
    tilt: -0.287 * wave(u),
    close: 0.807 * gate(u),
    tongue: 0.497 * gate(u)
  }),
  knead: ({ elapsed: t }) => ({ ...knead(8.233 * t, 0.248), tilt: 0.124, nod: 0.094 }),
  slow_blink: ({ u }) => ({ close: gate(u, 0.212, 0.796, 0.246), earL: 0.187, tilt: 0.141 }),
  head_tilt: ({ u }) => ({
    tilt: 0.408 - 0.86 * smooth(0.32, 0.626, u),
    look: 0.162 * wave(u),
    ask: 1,
    earL: 0.216 * wave(u),
    headZ: 0.145
  }),
  giggle: ({ u }) => ({
    bounce: 0.117 * pulse(TAU * u * 4),
    tilt: 0.17 * wave(u),
    jaw: 0.694,
    tongue: 0.94,
    close: 0.833 * gate(u)
  }),
  flex_paw: ({ u }) => ({ give: gate(u), wrist: wave(u, 3), ripple: wave(u, 2), look: -0.176, tilt: -0.121 }),
  sneeze: ({ u }) => ({
    nod: -0.226 + 0.691 * gate(u, 0.366, 0.719, 0.103),
    jaw: 0.59 * gate(u, 0.392, 0.754),
    earBack: -0.254,
    close: gate(u, 0.316, 0.837)
  }),
  refuse: ({ u }) => ({ look: 0.531 * wave(u, 2), tilt: -0.226, earL: 0.319, earR: -0.076, headZ: -0.118 }),
  hiss: ({ u }) => ({ earBack: -0.333, headZ: 0.137, jaw: 0.561 * gate(u), nod: 0.166 }),
  growl: ({ u }) => ({
    stand: 1,
    bow: 0.406,
    earBack: -0.418,
    nod: 0.127 + 0.03 * wave(u, 9),
    headZ: 0.233,
    jaw: 0.438 + 0.079 * wave(u, 8)
  }),
  meow: ({ u }) => ({ jaw: 0.616 * gate(u), tilt: 0.344 * gate(u), earR: 0.123 }),
  bark: ({ u }) => ({
    jaw: 0.91 * pulse(TAU * (2 * u - 0.471), 1.4),
    headZ: 0.25 * pulse(TAU * (2 * u - 0.47)),
    nod: -0.219 * pulse(TAU * (2 * u - 0.46)),
    earBack: -0.133
  }),
  howl: ({ u }) => ({
    nod: -0.698 * gate(u, 0.013, 0.96, 0.266),
    jaw: gate(u, 0.118, 0.933, 0.219) * (0.856 + 0.144 * wave(u, 4)),
    close: 0.948 * gate(u),
    headY: 0.103,
    earBack: -0.292
  }),
  dig: ({ elapsed: t }) => ({
    stand: 1,
    bow: 0.885,
    dig: 1,
    digPhase: t * 12.28,
    nod: 0.303,
    headY: -0.141,
    sway: 0.113 * cos(t * 12.28),
    tailLift: 0.25
  }),
  pant: ({ t }) => ({
    jaw: 0.676 + 0.092 * sin(9.7 * t),
    tongue: 0.78 + 0.081 * sin(9.7 * t),
    nod: -0.132 + 0.034 * cos(9.7 * t),
    ears: 0.125
  }),
  play_bow: ({ u }) => ({
    stand: 1,
    bow: 0.821 + 0.132 * wave(u, 2),
    reach: 0.277,
    tilt: 0.217 * wave(u),
    tailLift: 0.273,
    tongue: 0.634
  }),
  feed: ({ u }) => ({
    stand: 1,
    bow: 1,
    nod: 0.457 + 0.114 * wave(u, 6),
    headY: -0.25,
    jaw: 0.517 * pulse(TAU * u * 6),
    tailLift: 0.061
  }),
  water: ({ u }) => ({
    stand: 1,
    bow: 1,
    nod: 0.469 + 0.061 * wave(u, 8),
    headY: -0.286,
    tongue: 0.932 * pulse(TAU * u * 8),
    jaw: 0.261
  }),
  play: ({ u }) => ({
    ...leap(u, [
      [0.259, 0.477, 0.609],
      [0.608, 0.872, 0.819]
    ]),
    yaw: 0.624,
    look: -0.223 * wave(u),
    jaw: 0.783 * gate(u),
    nod: -0.229 * wave(u, 2),
    reach: 0.139
  }),
  tease: ({ u }) => ({
    ...leap(u, [[0.391, 0.763, 0.818]]),
    yaw: -0.593,
    look: 0.554 * wave(u),
    swatR: gate(u, 0.093, 0.343, 0.106),
    tongue: 0.573
  }),
  bathe: ({ u }) => ({
    stand: 1,
    ...shake(u, 7, 1.122),
    earBack: -0.388,
    tailLift: -0.471,
    tailFan: 0.229 * wave(u, 5)
  }),
  heal: ({ u }) => ({
    look: 0.225,
    tilt: -0.223,
    earL: 0.292,
    close: gate(u, 0.31, 0.794),
    jaw: 0.392 * gate(u)
  }),
  pet: ({ u }) => ({
    nod: -0.211 + 0.086 * wave(u, 3),
    tilt: -0.182 * wave(u),
    earBack: -0.331,
    tongue: 0.999 * gate(u),
    close: 0.886 * gate(u)
  }),
  pat: ({ u }) => ({
    nod: 0.191 * pulse(TAU * u * 2),
    earL: 0.221,
    earR: 0.189,
    headY: -0.152 * pulse(TAU * u * 2),
    wink: gate(u)
  }),
  come: ({ u }) => ({
    stand: 1,
    run: 0.683 * gate(u),
    walk: 0.27 * gate(u),
    z: -0.71 + 1.193 * smooth(0, 1, u),
    tongue: 0.774
  }),
  invite: (e) => offer(e, true),
  scratch: ({ u }) => ({ ...scratch(u, 8, 1.09), earR: -0.112, tongue: 0.73 * gate(u) }),
  shake: ({ u }) => ({ stand: 1, ...shake(u, 6, 1.163), tailLift: 0.137 * wave(u, 4) }),
  wave: ({ u }) => ({ ...salute(u, 4, 1.059, -0.083), wink: gate(u, 0.183, 0.551, 0.129), tongue: 0.883 }),
  wink: ({ u }) => ({
    wink: gate(u, 0.089, 0.852),
    earR: -0.19,
    earL: 0.261,
    tilt: 0.286 * gate(u),
    tongue: 0.712 * gate(u)
  }),
  blep: ({ u }) => {
    const k = gate(u, 0.066, 0.93, 0.21);
    return {
      tongue: k * (0.81 + 0.047 * wave(u, 2)),
      jaw: 0.53 * k,
      tilt: -0.19 * k,
      nod: -0.084 * k,
      look: 0.127 * k,
      earR: 0.146 * gate(u, 0.2, 0.76),
      wag: 0.25 * k * wave(u, 2)
    };
  },
  listen: ({ u }) => ({
    earL: -0.197,
    earR: 0.278 * wave(u, 2),
    tilt: 0.301 * gate(u),
    look: -0.466 * gate(u),
    gazeX: -0.103,
    ask: 1
  })
};
const ambient = {
  breathRate: 2.71,
  breathAmp: 0.024,
  tailRate: 2.61,
  tailAmp: 0.386,
  blinkMin: 1.9,
  blinkMax: 3.9,
  blinkDur: 0.168,
  earRate: 1.37
};
const gait = {
  walkHz: 1.126,
  runHz: 1.932,
  stride: 1.748,
  sprint: 3.576,
  step: 0.338,
  kick: 0.529,
  hindPhase: 0.152,
  lead: 0.073
};
const cycles = { groom: 2436, knead: 1310, tailplay: 1940, wander: 2100, pant: 1270, dig: 1530 };
const habits = { min: 5.1, max: 8.8, choices: ['listen', 'peek', 'scratch', 'wink', 'shake', 'blep'] };
function turn(k, dir, phase) {
  const step = 0.5 - 0.5 * cos(phase);
  return {
    pawL: k * step * 0.161,
    pawR: k * (1 - step) * 0.161,
    earL: k * dir * 0.18,
    earR: -k * dir * 0.18,
    wag: -0.324 * k * dir
  };
}
export default { actions, expression, ambient, gait, cycles, habits, turn };
