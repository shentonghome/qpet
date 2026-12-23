import * as T from './three.js';
const { min, max, exp, pow, abs } = Math;
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  TAU = Math.PI * 2,
  PI = Math.PI,
  clamp = (t, a = 0, b = 1) => min(b, max(a, t)),
  lerp = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  },
  sq = (x) => x * x,
  gauss = (x, y) => exp(-x * x - y * y),
  spow = (x, n) => Math.sign(x) * pow(abs(x), n);
