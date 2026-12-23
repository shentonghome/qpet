import { createCompanion } from './companion.js';
import { smooth, clamp, gauss } from '../math.js';
const { abs, cos } = Math;

// Honey feathering along the ears and ruff, a lighter bridge and a broad retriever muzzle.
function pattern({ cream, ivory, sand, cocoa, seal, pink, mix, mul, rgb }) {
  return {
    face(x, y, z) {
      const a = abs(x),
        f = smooth(0.05, 0.7, z);
      let c = mix(cream, sand, 0.25 + 0.59 * smooth(0.26, 0.9, a));
      c = mix(c, cocoa, 0.32 * f * gauss((a - 0.53) / 0.306, y / 0.325));
      c = mix(
        c,
        ivory,
        0.9 * f * clamp(gauss(x / 0.655, (y + 0.486) / 0.336) + 0.38 * gauss(x / 0.246, (y + 0.072) / 0.45))
      );
      c = mix(c, ivory, 0.67 * f * gauss((a - 0.52) / 0.226, (y - 0.34) / 0.105));
      return mix(c, pink, 0.54 * f * gauss((a - 0.822) / 0.253, (y + 0.29) / 0.112));
    },
    torso(p, bib) {
      return mix(sand, ivory, 0.08 + 0.706 * bib + 0.1 * smooth(-0.316, 0.52, p.z));
    },
    leg(t) {
      return mix(cream, ivory, 0.34 * smooth(0.574, 0.833, t));
    },
    paw(p) {
      return mix(cream, ivory, 0.57 * smooth(-0.2, 0.12, p.y));
    },
    tail(t, a) {
      return mix(sand, ivory, 0.24 * t + 0.55 * smooth(-0.11, 0.919, cos(a)));
    }
  };
}

export function build() {
  return createCompanion({
    breed: 'golden',
    pattern,
    dog: true,
    drop: true,
    head: [1.018, 0.981, 1.01, 2.418],
    shape: [2.314, 0.045, 0.048, 1.013, 0.184],
    ear: [1, 1, 0.894, 0.27, 1, 0.027],
    eye: [0.536, 0.013, 0.283, 0.273, 0.009, 0.044],
    coat: ['ffc87c', 'fff2c7', 'e79942', 'b96429', '783217', 'ff9471'],
    fur: [1.13, 1.506, 1.163, 0.31, 0.092],
    iris: [0x41201c, 0x984f28, 0xffb658],
    nose: [0x20101a, 0x5c4140],
    band: [0x2e5298, 0x6ba9e7],
    charm: 'bone',
    build: [1.024, 1.14, 1.138, 1.108, 1.164]
  });
}
