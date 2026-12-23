import { createCompanion } from './companion.js';
import { smooth, clamp, gauss } from '../math.js';
const { abs, cos, sin, hypot } = Math;

// Classic silver tabby: a butterfly over the shoulders, dark dorsal lines
// and an oval, broken "bull's-eye" on either flank.
function pattern({ cream, ivory, cocoa, seal, pink, mix, mul, rgb }) {
  const silver = rgb(0xb1bdca),
    mist = rgb(0xe0e6eb),
    ink = rgb(0x343443);
  const stroke = (d, w) => smooth(w * 1.25, w * 0.62, abs(d));
  return {
    face(x, y, z) {
      const a = abs(x),
        front = smooth(0.08, 0.69, z);
      let c = mix(mist, silver, smooth(-0.49, 0.31, y));
      const m = stroke(a - 0.19 - 0.13 * cos((y - 0.82) * 6), 0.065) + stroke(a - 0.47 - 0.11 * y, 0.078);
      const cap = smooth(0.26, 0.58, y - 0.08 * cos(a * 10));
      const cheeks = stroke(y + 0.17 - 0.35 * (a - 0.77), 0.052) + stroke(y + 0.35 - 0.36 * (a - 0.79), 0.05);
      const temples = stroke(y - 0.06 - 0.56 * (a - 0.86), 0.074);
      c = mix(c, ink, clamp(cap * m * 0.94 + smooth(0.64, 1.03, a) * (0.88 * cheeks + 0.94 * temples)));
      c = mix(
        c,
        ivory,
        front * clamp(1.3 * gauss(x / 0.56, (y + 0.54) / 0.31) + 0.66 * gauss(x / 0.115, (y + 0.22) / 0.36))
      );
      c = mix(c, pink, 0.45 * front * gauss((a - 0.81) / 0.17, (y + 0.32) / 0.108));
      return mul(c, 1 - 0.18 * front * gauss((a - 0.49) / 0.36, y / 0.39));
    },
    torso(p, bib) {
      const a = abs(p.x),
        u = p.y + 0.19,
        v = p.z + 0.04 + 0.08 * sin(u * 6);
      const oval = hypot(1.56 * u, v);
      const mark = stroke(oval, 0.215) + stroke(oval - 0.49, 0.111) + stroke(oval - 0.83, 0.078);
      const spine = stroke(a, 0.12) + stroke(a - 0.34 - 0.04 * sin(8 * u), 0.068);
      const butterfly = stroke(p.y - 0.65 + 0.22 * cos(5 * v), 0.092);
      const pattern = clamp(spine * smooth(-0.25, -0.58, p.z) + (0.89 * mark + butterfly) * smooth(0.24, 0.69, a));
      return mix(mix(silver, ink, pattern), ivory, bib);
    },
    leg(t) {
      return mix(mix(silver, cocoa, 0.92 * stroke(cos(24 * t + 0.24), 0.55)), ivory, smooth(0.58, 0.69, t));
    },
    paw() {
      return ivory;
    },
    tail(t) {
      return mix(silver, seal, clamp(smooth(-0.21, 0.37, cos(34 * t)) + smooth(0.9, 0.95, t)));
    }
  };
}

export function build() {
  return createCompanion({
    breed: 'american',
    pattern,
    head: [1.012, 0.969, 0.983, 2.39],
    shape: [2.31, 0.054, 0.049, 0.988, 0.984],
    ear: [0.904, 0.959, 0.73, 0.348, 1.008, 0.064],
    eye: [0.493, -0.036, 0.288, 0.282, 0.024, 0.066],
    coat: ['ccd4de', 'fffaf3', 'acb9c9', '4b4e60', '292b38', 'ff9790'],
    fur: [0.97, 0.975, 1.04, 0.376, 0.074],
    iris: [0x293f27, 0x82a748, 0xffe793],
    nose: [0x893e40, 0xff9993],
    band: [0x94283c, 0xf45e52],
    charm: 'clover',
    build: [1.023, 1.016, 1.019, 0.999, 0.983]
  });
}
