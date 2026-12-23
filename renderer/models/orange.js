import { createCompanion } from './companion.js';
import { smooth, clamp, gauss } from '../math.js';
const { abs, sin, cos, pow, max } = Math;

// An M-shaped tabby marking grows into parallel stripes over the crown.
function pattern({ cream, ivory, sand, cocoa, seal, pink, mix, mul, rgb }) {
  const gold = rgb(0xffb45d),
    marmalade = rgb(0xba4b19);
  return {
    face(x, y, z) {
      const a = abs(x),
        f = smooth(0.04, 0.74, z);
      let c = mix(cream, gold, smooth(-0.58, 0.05, y));
      const cap = smooth(0.29, 0.63, y + 0.095 * cos(a * 9));
      const m =
        gauss((a - 0.17 - 0.12 * (y - 0.5) - 0.054 * sin(7 * y)) / 0.078, 0) +
        0.81 * gauss((a - 0.45 - 0.125 * y) / 0.078, 0);
      const stripes =
        gauss((y + 0.217 - 0.303 * (a - 0.74)) / 0.053, 0) +
        0.88 * gauss((y + 0.417 - 0.28 * (a - 0.85)) / 0.053, 0);
      c = mix(c, marmalade, clamp(0.78 * cap * m + 0.69 * smooth(0.67, 1.23, a) * stripes));
      c = mix(
        c,
        ivory,
        f * clamp(gauss(x / 0.51, (y + 0.474) / 0.256) + 0.58 * gauss(x / 0.165, (y + 0.22) / 0.36))
      );
      c = mix(c, pink, 0.6 * f * gauss((a - 0.827) / 0.19, (y + 0.334) / 0.116));
      return mul(c, 1 - 0.22 * f * gauss((a - 0.5) / 0.34, y / 0.38));
    },
    torso(p, bib) {
      const stripes = pow(max(0, cos(15 * p.y + 3 * p.z + 0.7 * sin(p.x * 7))), 3);
      return mix(mix(gold, marmalade, 0.68 * stripes * smooth(0.39, -0.17, p.z)), ivory, bib);
    },
    leg(t) {
      return mix(mix(gold, cocoa, 0.55 * pow(max(0, sin(31 * t)), 4)), ivory, smooth(0.48, 0.71, t));
    },
    paw() {
      return ivory;
    },
    tail(t) {
      return mix(mix(gold, marmalade, 0.83 * smooth(-0.23, 0.34, cos(t * 29))), ivory, smooth(0.88, 0.92, t));
    }
  };
}

export function build() {
  return createCompanion({
    breed: 'orange',
    pattern,
    head: [1.062, 1.01, 1.023, 2.353],
    shape: [2.28, 0.089, 0.068, 1, 0.977],
    ear: [0.91, 0.935, 0.708, 0.344, 0.958, 0.059],
    eye: [0.488, -0.045, 0.298, 0.287, 0.029, 0.068],
    coat: ['ffc781', 'fff4da', 'ed8f37', 'c35d23', '993c22', 'ff8371'],
    fur: [1.03, 1.148, 1.117, 0.419, 0.093],
    iris: [0x264330, 0x5f9b4f, 0xd1ec70],
    nose: [0x8b3a36, 0xef8885],
    band: [0x106179, 0x55c6c3],
    charm: 'fish',
    build: [1.195, 1.046, 0.91, 1.071, 1.072]
  });
}
