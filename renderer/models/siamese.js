import { createCompanion } from './companion.js';
import { smooth, clamp, gauss } from '../math.js';
const { abs, sin, cos } = Math;

// Windflower: the original seal-point field and nose bridge from the approved study.
function pattern({ cream, ivory, sand, cocoa, seal, pink, mix, mul, rgb, S }) {
  const [eyeX, eyeY] = S.eye;
  function faceTint(x, y, z) {
    const a = abs(x),
      front = smooth(-0.014, 0.68, z);
    let c = mix(
      cream,
      sand,
      clamp(
        0.129 * (y + 0.191) + 0.33 * gauss((a - 0.819) / 0.34, (y - 0.727) / 0.263) + 0.16 * smooth(0.35, -0.97, z)
      )
    );
    const r = Math.hypot(x / 1.001, (y + 0.174) / 0.938);
    const d =
      r +
      0.104 * gauss(x / 0.335, (y - 0.541) / 0.356) -
      0.076 * gauss((a - 0.578) / 0.357, (y - 0.268) / 0.37) +
      0.008 * sin(17 * x + 4 * y) +
      0.011 * cos(x * 9 - y * 11);
    c = mix(c, rgb(0xc29672), front * smooth(1.236, 0.753, d));
    c = mix(c, cocoa, front * smooth(1.043, 0.627, d));
    c = mix(c, seal, 0.898 * front * smooth(0.907, 0.451, d));
    c = mix(c, rgb(0x32212a), 0.847 * front * gauss((a - eyeX) / 0.392, (y - eyeY) / 0.345));
    c = mix(c, rgb(0xc18a65), 0.27 * front * gauss((a - 0.448) / 0.212, (y - 0.338 - 0.061 * (a - 0.46)) / 0.091));
    c = mix(c, rgb(0xf88974), 0.73 * front * gauss((a - 0.817) / 0.18, (y + 0.351) / 0.104));
    c = mix(c, rgb(0xd7a484), 0.861 * front * gauss((a - 0.143) / 0.239, (y + 0.421) / 0.151));
    c = mix(c, rgb(0xeab88f), 0.613 * front * gauss(x / 0.222, (y + 0.591) / 0.157));
    c = mix(c, rgb(0x39232b), 0.861 * front * gauss(x / 0.131, (y + 0.29) / 0.078));
    return mul(c, 1 - 0.139 * smooth(-0.588, -1.04, y) - 0.127 * gauss((a - 0.774) / 0.361, (y - 0.714) / 0.181));
  }

  return {
    face: faceTint,
    torso(p, bib) {
      return mix(sand, ivory, clamp(0.612 + 0.35 * bib + 0.07 * p.z - 0.143 * p.y));
    },
    leg(t, a, front) {
      return mix(
        mix(cream, ivory, 0.375),
        mix(cocoa, seal, 0.477),
        smooth(front ? 0.433 : 0.517, 0.861, t + 0.017 * sin(4 * a))
      );
    },
    paw(p) {
      return mix(seal, cocoa, smooth(-0.104, 0.213, p.y) * 0.79);
    },
    tail(t) {
      return mix(cocoa, seal, smooth(0.012, 0.957, t));
    }
  };
}

export function build() {
  return createCompanion({
    breed: 'siamese',
    pattern,
    head: [0.977, 0.997, 0.987, 2.37],
    shape: [2.19, 0.051, 0.025, 1.029, 1.042],
    ear: [0.967, 1.024, 0.731, 0.361, 1.043, 0.024],
    eye: [0.499, -0.041, 0.31, 0.299, 0.033, 0.055],
    coat: ['ffe8c9', 'fff6de', 'dcb287', '754536', '3c272c', 'ff9c8f'],
    fur: [1.13, 1.135, 1.062, 0.368, 0.091],
    iris: [0x0e224c, 0x1f7ec8, 0x5ad4fa],
    nose: [0x331c27, 0x965150],
    band: [0x197967, 0x66bea1],
    charm: 'flower',
    build: [1, 1, 1, 1, 1]
  });
}
