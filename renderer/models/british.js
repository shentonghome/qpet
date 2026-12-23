import { createCompanion } from './companion.js';
import { smooth, gauss } from '../math.js';
const { abs } = Math;

// Short, round ears, broad blue cheeks and copper eyes. Cool undercoat, silver guard hairs.
function pattern({ cream, ivory, sand, cocoa, seal, pink, mix, mul, rgb }) {
  return {
    face(x, y, z) {
      const a = abs(x),
        f = smooth(0.12, 0.78, z);
      let c = mix(sand, cream, 0.25 + 0.7 * smooth(-0.05, 0.9, y));
      c = mix(c, ivory, 0.52 * f * gauss((a - 0.65) / 0.52, (y + 0.38) / 0.4));
      c = mix(c, cocoa, 0.68 * f * gauss((a - 0.53) / 0.36, (y - 0.02) / 0.33));
      c = mix(c, ivory, 0.87 * f * gauss(x / 0.416, (y + 0.486) / 0.226));
      c = mix(c, rgb(0xd69d99), 0.53 * f * gauss((a - 0.88) / 0.22, (y + 0.286) / 0.117));
      return mul(c, 0.94 + 0.06 * y);
    },
    torso(p, bib) {
      return mix(sand, ivory, 0.18 + 0.44 * bib + 0.11 * smooth(-0.6, 0.7, p.y));
    },
    leg(t) {
      return mix(cream, sand, 0.25 + 0.66 * smooth(0.41, 0.87, t));
    },
    paw(p) {
      return mix(sand, cream, smooth(-0.19, 0.3, p.y) * 0.58);
    },
    tail(t) {
      return mix(sand, cocoa, 0.18 + 0.56 * t);
    }
  };
}

export function build() {
  return createCompanion({
    breed: 'british',
    pattern,
    head: [1.072, 1, 0.998, 2.336],
    shape: [2.338, 0.069, 0.065, 0.991, 0.903],
    ear: [0.84, 0.756, 0.735, 0.245, 1, 0.064],
    eye: [0.529, -0.051, 0.295, 0.287, 0.01, 0.031],
    coat: ['a9bdd1', 'e6edf0', '8096b2', '50637d', '475371', 'ffb8bc'],
    fur: [1.18, 1.18, 1.05, 0.39, 0.082],
    iris: [0x5f270e, 0xda741e, 0xffdb66],
    nose: [0x412431, 0xae6572],
    band: [0x534579, 0xbaa1e6],
    charm: 'moon',
    build: [1.103, 1.061, 0.865, 1.074, 1.1]
  });
}
