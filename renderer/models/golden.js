import { createCompanion } from './companion.js';
import { smooth, clamp, gauss } from '../math.js';

const { abs, cos, sin } = Math;

function pattern({ cream, ivory, sand, cocoa, pink, mix }) {
  return {
    face(x, y, z) {
      const a = abs(x);
      const front = smooth(.025, .7, z);
      let c = mix(cream, sand, .09 + .61 * smooth(.24, .97, a));
      c = mix(c, cocoa, .30 * front * gauss((a - .528) / .318, y / .31));
      // A soft butter-coloured bridge leading down to a broad muzzle.
      const bridge = gauss(x / (.192 + .172 * smooth(.36, -.24, y)), (y + .072) / .51);
      const muzzle = gauss(x / .72, (y + .463) / .34);
      c = mix(c, ivory, front * clamp(.42 * bridge + .96 * muzzle));
      c = mix(c, ivory, .59 * front * gauss((a - .506) / .203, (y - .355) / .115));
      return mix(c, pink, .42 * front * gauss((a - .801) / .262, (y + .277) / .13));
    },
    neck(p, base, ruff) {
      const light = smooth(-.25, .39, p.z) * smooth(.85, .24, abs(p.x));
      return mix(base, ivory, light * (ruff ? .89 : .6));
    },
    torso(p, bib) {
      const gold = mix(sand, cream, .19 + .52 * smooth(.54, -.4, p.y));
      return mix(gold, ivory, .88 * bib + .07 * smooth(-.24, .49, p.z));
    },
    leg(t, a) {
      const feather = smooth(-.18, -.92, cos(a));
      return mix(cream, ivory, .12 + .29 * feather + .35 * smooth(.36, .84, t));
    },
    paw(p) {
      return mix(cream, ivory, .49 + .26 * smooth(.21, -.1, p.y));
    },
    tail(t, a) {
      const plume = smooth(-.42, .91, cos(a));
      return mix(sand, ivory, .08 + .27 * t + .49 * plume + .12 * smooth(.69, .99, t));
    }
  };
}

export function build(density) {
  return createCompanion({
    density, breed: 'golden', pattern, dog: true, drop: true,
    head: [1.024, .988, 1.021, 2.418],
    shape: [2.32, .051, .053, 1.015, .186],
    ear: [1.012, 1.025, .894, .27, 1.034, .027],
    eye: [.526, .01, .289, .277, .008, .047],
    coat: ['ffce85', 'fff2d6', 'eaa049', 'b95f26', '69311e', 'ff997d'],
    fur: [1.98, 1.55, .92, .235, .089],
    iris: [0x371e1b, 0x894622, 0xe79b4b],
    nose: [0x231b20, 0x544041],
    band: [0x236764, 0x6bc6af],
    charm: 'bone',
    build: [1.046, 1.14, 1.138, 1.12, 1.24]
  });
}

// 等你握手。先看一眼要递出的爪子，等一会儿，再轻轻往上送一次。
export function signature(p, t, clock) {
  const hold = (a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));
  const pulse = (at, width) => gauss((t - at) / width, 0);
  const notice = hold(.14, .72, 1.22, 1.97);
  const glance = hold(.89, 1.39, 1.54, 2.37);
  const offer = hold(1.38, 2.42, 6.96, 7.91);
  const wait = hold(2.08, 3.16, 6.39, 7.25);
  const again = pulse(4.97, .28);
  const happy = hold(7.28, 8.39, 10.22, 11.78);
  const pant = sin(8.2 * clock);
  p.give = offer;
  p.wrist = offer * (.25 * pulse(2.3, .25) - .42 * pulse(4.55, .27) + .76 * again - .31 * pulse(6.79, .42));
  p.ripple = offer * (.27 * sin(3.26 * t) - .44 * again);
  p.look = -.157 * glance - .055 * wait + .06 * happy;
  p.nod += .22 * glance - .068 * notice - .059 * wait + .091 * pulse(7.77, .38) + .043 * happy;
  p.tilt = .114 * notice - .142 * wait + .20 * hold(4.66, 5.52, 6.51, 7.42) + .084 * happy;
  p.headZ += .055 * notice + .058 * wait + .159 * happy;
  p.headY -= .063 * glance + .067 * happy;
  p.gazeX = -.24 * glance;
  p.gazeY = -.32 * glance + .11 * wait;
  p.aperture += .065 * wait;
  p.eyes *= 1 - .93 * pulse(1.21, .091) - .78 * pulse(4.12, .13) - .96 * pulse(7.94, .20) - .95 * pulse(10.57, .14);
  p.ears += .105 * notice + .06 * wait;
  p.earL += .078 * pulse(.53, .16) + .066 * again;
  p.earR += .074 * pulse(.78, .19);
  p.earBack -= .086 * happy;
  p.jaw = .106 * notice + (.63 + .048 * pant) * happy;
  p.tongue = (.72 + .08 * pant) * happy;
  p.smile = .18 * wait + .49 * happy;
  p.tailLift += .12 * offer + .27 * happy;
  p.wag = (.18 * notice + .24 * offer + .56 * happy) * sin(7.46 * t + 2.14 * happy);
}
