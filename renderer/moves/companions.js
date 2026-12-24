import {dailyMoves} from '../daily.js';
import { gate, rest } from './gestures.js';
import { clamp, smooth, TAU } from '../math.js';

const { sin, cos, PI } = Math;

// An upstroke begins only after weight transfers to the other forepaw.
// Two short phrases, a low play bow, then a final pair of quieter taps.
function dance({ u, familiarity, mature }, dog, energy, side) {
  const beat = (u - 0.105) * 9;
  const phrase = gate(u, 0.06, 0.556, 0.08) + gate(u, 0.647, 0.988, 0.084);
  const bow = gate(u, 0.507, 0.713, 0.092);
  const strength = energy * (mature ? 0.78 : 1) * (0.89 + familiarity * 0.14);
  const lift = (sign) => {
    const phase = beat - (sign === side ? 0 : 1);
    const cycle = phase - Math.floor(phase / 2) * 2;
    return phrase * Math.pow(sin(PI * clamp(cycle / 0.82)), 2) * strength;
  };
  const a = (beat - 0.32) * PI;
  const shift = side * phrase * cos(a);
  return {
    stand: 1,
    pawL: 0.29 * lift(1),
    pawR: 0.29 * lift(-1),
    sway: 0.102 * shift,
    headX: 0.072 * shift,
    bow: (dog ? 0.68 : 0.43) * bow,
    land: 0.064 * phrase * (1 - 0.91 * cos(2 * a)),
    tilt: 0.131 * side * sin(a - 0.52) * phrase,
    nod: -0.12 + 0.078 * cos(a * 2 - 0.7) * phrase + 0.27 * bow,
    earL: -0.11 * shift, earR: 0.11 * shift,
    wag: (dog ? 0.81 : 0.46) * sin(a - 0.95) * strength,
    tailLift: 0.16 * phrase, smile: 0.93 * phrase,
    close: 0.68 * bow, wink: familiarity * gate(u, 0.83, 0.966, 0.049)
  };
}

function chinRest({ t, elapsed }, husky) {
  const listen = gate(elapsed % (husky ? 8.7 : 11.5), 3.8, 6.7, 0.92);
  return {
    ...rest(),
    headY: -0.23 + 0.157 * listen,
    headZ: 0.15,
    nod: 0.054 - 0.17 * listen,
    look: 0.06 * sin(t * 0.7) + (husky ? 0.215 : -0.17) * listen,
    earL: -0.165 * listen,
    tilt: 0.08 * sin(t * 0.76),
    reach: 0.233, close: 0.29 * (1 - listen),
    wag: (0.21 + listen * 0.32) * sin(t * (husky ? 4.3 : 3.9))
  };
}

function greet({ u, familiarity }, husky) {
  const ready = gate(u, 0, 1, 0.174);
  const dip = gate(u, 0.164, 0.591, 0.196);
  const phase = TAU * u * (husky ? 5 : 6);
  return {
    stand: 1,
    sway: -0.089 * sin(phase) * ready,
    bow: 0.51 * dip,
    headZ: 0.152 * ready, nod: -0.15 + 0.222 * dip,
    tilt: (husky ? 0.24 : -0.163) * gate(u, 0.5, 1),
    ears: 0.115 * cos(phase) * ready,
    wag: (0.78 + 0.16 * familiarity) * sin(phase - 0.44) * ready,
    tailLift: 0.214 * ready, smile: ready, jaw: 0.45 * ready, tongue: 0.32 * ready
  };
}

export function lightPoint(u) {
  // Same trajectory for the eyes and the tiny light in the scene.
  const sweep = smooth(0.08, 0.31, u) - smooth(0.43, 0.618, u);
  const dart = smooth(0.72, 0.94, u);
  return { x: -0.73 + 1.54 * sweep + 0.39 * smooth(0.4, 0.615, u) - 0.97 * dart,
    z: 1.93 - 0.82 * smooth(0.388, 0.637, u) + 0.24 * dart };
}

function stalk({ u }, energy) {
  const target = lightPoint(u - 0.023);
  const wait = gate(u, 0.022, 0.778, 0.231);
  const tap = gate(u, 0.444, 0.659, 0.108);
  const shift = gate(u, 0.382, 0.752, 0.13);
  return {
    stand: 1, bow: 0.73 * wait, sway: 0.109 * shift,
    pawL: 0.248 * tap * energy, headX: 0.086 * target.x,
    nod: 0.242 + 0.136 * wait, look: 0.45 * target.x,
    gazeX: target.x * 0.136, gazeY: -0.118, pupil: wait * 0.42,
    tilt: 0.151 * gate(u, 0.748, 1, 0.081),
    wag: 0.184 * sin(42 * u) * wait, tailFan: 0.18 * wait,
    earBack: -0.093 * tap
  };
}

function nuzzle({ u, familiarity }, side, energy) {
  const lean = gate(u, 0.014, 1, 0.292);
  const cheek = gate(u, 0.207, 0.881, 0.211);
  const rub = side * sin((u - 0.308) * TAU * 1.13) * cheek;
  return {
    closeUp: 0.94 * lean, headX: 0.26 * rub, headZ: 0.284 * lean,
    headY: 0.068 * cheek, look: 0.228 * rub, nod: -0.17 * lean + 0.085 * rub,
    tilt: -0.277 * rub, smile: lean, close: 0.982 * cheek,
    earBack: -0.204 * cheek, sway: 0.062 * rub,
    wag: energy * sin(19 * u) * lean * (0.29 + familiarity * 0.21)
  };
}

export function companionMoves(breed) {
  const dog = breed === 'husky' || breed === 'golden';
  const energy = { siamese: 1, british: 0.79, orange: 0.74, american: 1.15, golden: 1, husky: 1.17 }[breed];
  const side = ['american', 'british', 'husky'].includes(breed) ? -1 : 1;
  const moves = {
    ...dailyMoves(breed),
    nuzzle: (ctx) => nuzzle(ctx, side, energy),
    dance: (ctx) => dance(ctx, dog, energy, side)
  };
  if (dog) {
    moves.chin_rest = (ctx) => chinRest(ctx, breed === 'husky');
    moves.welcome_wag = (ctx) => greet(ctx, breed === 'husky');
  } else moves.stalk = (ctx) => stalk(ctx, energy);
  return moves;
}
