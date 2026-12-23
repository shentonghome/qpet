import { createCompanion } from './companion.js';
import { smooth, clamp, gauss } from '../math.js';
const { abs, cos, max } = Math;

// White blaze separates the slate cap. A pale crescent sits over each ice-blue eye.
function pattern({ cream, ivory, sand, cocoa, seal, pink, mix, mul, rgb }) {
  return {
    face(x, y, z) {
      const a = abs(x),
        f = smooth(-0.17, 0.59, z);
      const line = 0.25 + 0.162 * cos((a - 0.48) * 6.023) - 0.425 * smooth(0.884, 1.074, a);
      const stripe = 0.096 + 0.086 * smooth(0.62, -0.09, y);
      const blaze = smooth(stripe + 0.036, stripe - 0.026, a) * smooth(0.913, 0.603, y);
      let mask = clamp(
        max(blaze, smooth(line + 0.05, line - 0.057, y)) - 0.843 * gauss((a - 0.507) / 0.414, y / 0.258)
      );
      let c = mix(seal, cocoa, 0.36 + 0.53 * smooth(0.26, 0.86, y));
      c = mix(c, ivory, max(smooth(-0.384, -0.712, y), mask * f));
      c = mix(c, ivory, 0.991 * f * gauss((a - 0.527) / 0.18, (y - 0.383 - 0.15 * (a - 0.527)) / 0.093));
      c = mix(c, pink, 0.44 * f * gauss((a - 0.822) / 0.23, (y + 0.314) / 0.109));
      return c;
    },
    torso(p, bib) {
      return mix(cocoa, ivory, max(bib, smooth(-0.04, 0.238, p.z - 0.128 * p.y)));
    },
    leg(t) {
      return mix(sand, ivory, smooth(0.02, 0.38, t));
    },
    paw() {
      return ivory;
    },
    tail(t, a) {
      return mix(cocoa, ivory, max(smooth(0.722, 0.91, t), smooth(0.18, 0.82, cos(a))));
    }
  };
}

export function build() {
  return createCompanion({
    breed: 'husky',
    pattern,
    dog: true,
    head: [1.013, 1, 0.996, 2.433],
    shape: [2.225, 0.026, 0.068, 1.018, 0.158],
    ear: [0.919, 1.04, 0.714, 0.19, 1.056, 0.013],
    eye: [0.534, 0.004, 0.285, 0.274, 0.027, 0.088],
    coat: ['c9d3db', 'fff9ed', '798799', '414d66', '23283c', 'fbab99'],
    fur: [1.147, 1.408, 1.19, 0.42, 0.087],
    iris: [0x163256, 0x3b99db, 0xa8fbff],
    nose: [0x160e17, 0x514350],
    band: [0xb93629, 0xff764a],
    charm: 'star',
    build: [1.009, 1.11, 1.208, 1.067, 1.279]
  });
}
