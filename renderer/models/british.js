import { createCompanion } from './companion.js';
import { smooth, clamp, gauss } from '../math.js';

const { abs, sin, cos, hypot } = Math;

// Orange and white British Shorthair. Positive local X is the cat's
// left cheek, on the viewer's right in the portrait.
function pattern({ cream, ivory, sand, cocoa, mix, mul, rgb, S }) {
  const [eyeX, eyeY] = S.eye;
  const amber = rgb(0xe79539), toffee = rgb(0xb35a25), marigold = rgb(0xf8b353);
  const honey = rgb(0xffd28e), rose = rgb(0xff9080), pearl = rgb(0xfffbf0);
  const ruff = mix(ivory, pearl, .63);
  const ring = (u) => smooth(.32, .956, cos(u));

  function face(x, y, z) {
    const a = abs(x);
    const faceLight = smooth(.18, .7, z);
    const edge = .009 * sin(19*y + 16*x) + .006 * sin(35*x - 29*y);
    const tab = a + edge;
    const crown = smooth(.187, .456, y) * smooth(-.627, .338, z);
    const inner = .154 + .052 * sin(7.1*y + .6) + .051*y;
    const outer = .394 + .182*y + .026*cos(11*y);
    const lines = gauss((tab - inner) / .061, (y - .628) / .427)
      + .78*gauss((tab - outer) / .069, (y - .639) / .329)
      + .41*gauss((tab - .762 - .106*y) / .067, (y - .545) / .273);
    let c = mix(amber, marigold, .29 + .58*smooth(-.24, .714, y));
    c = mix(c, toffee, .843 * crown * clamp(lines));
    const outerEye = smooth(.69, 1.16, tab) * smooth(-.52, .512, z);
    const cheek = y - .23 * (tab - .78) + edge;
    c = mix(c, toffee, outerEye * (.36*gauss((cheek + .143)/.064,0)
      + .39*gauss((cheek + .338)/.065,0)));
    c = mix(c, honey, .57*faceLight*gauss((a - eyeX)/.358, (y - .289)/.134));
    c = mix(c, toffee, .67*faceLight*gauss((a - eyeX)/.352, (y - eyeY)/.305));
    // A skinny white flame opens into the white nose bridge. Let the
    // ivory cheeks run into the bib below the jaw.
    const center = .021*sin(6*y) - .014 + edge;
    const width = .039 + .135*smooth(.649, .14, y) + .122*smooth(.041, -.31, y);
    const blaze = smooth(width+.035, width-.025, abs(x - center)) * smooth(.816, .645, y);
    const muzzle = smooth(1.08, .905, hypot((x-.02)/.701, (y+.528)/.324));
    const bib = smooth(-.467, -.68, y + .192*(1-faceLight) + .086*tab + edge);
    c = mix(c, ruff, Math.max(bib, faceLight*Math.max(blaze, muzzle)));
    // The one-sided whisker spot and the little ginger chin are independent
    // of the head markings, separated by a thin strip of white fur.
    const spot = hypot((x-.319+.15*(y+.424)+edge)/.254, (y+.425+.125*(x-.32)+edge)/.19);
    const whiskers = smooth(1.107, .804, spot-.08*gauss((x-.11)/.065,(y+.327)/.066));
    c = mix(c, mix(amber, toffee, .21+.157*sin(27*y+4*x)), faceLight*whiskers);
    const chin = hypot((x+.024+.76*edge)/(.214+.257*(y+.678)),(y+.677-.082*x+edge)/.133);
    c = mix(c, marigold, .749*faceLight*smooth(1.274,.594,chin)*(1-smooth(.078,.158,x)));
    c = mix(c, rose, .566 * faceLight * gauss((a-.821)/.188, (y+.356)/.111));
    return mul(c, 1-.072*smooth(-.647,-1.04,y));
  }

  return {
    face,
    neck(p) {
      return mix(ruff, amber, smooth(-.393, -.762, p.z-.032*sin(p.x*13)));
    },
    torso(p) {
      // A warm cape with low-contrast broken bars on the flanks.
      const bars = ring(18.9*p.y + 2.72*p.z + .61*sin(6*p.x + p.y*4));
      const back = mix(marigold, toffee, .19 + .26*bars + .055*cos(13*p.x));
      const border = .152 - .298*p.y + .073*sin(7.4*p.y + p.x*2) + .042*sin(9*p.x);
      return mix(ruff, back, smooth(border+.069,border-.037,p.z));
    },
    leg(t, a, front) {
      if (front) return ruff;
      const thigh = mix(sand, amber, .69 + .17*cos(2*a));
      return mix(thigh, ruff, smooth(.177,.37,t+.021*sin(3*a)));
    },
    paw(p) {
      return mix(cream, pearl, smooth(-.182,.144,p.y));
    },
    tail(t) {
      return mix(mix(amber, cocoa, .74*ring(34*t+.246*sin(13*t))), honey, smooth(.86,.978,t));
    }
  };
}

export function build(density){
  return createCompanion({density,
    breed: 'british', pattern,
    head: [1.095, 1.035, 1.051, 2.349],
    shape: [2.391, .061, .054, 1.019, .957],
    ear: [.901, .796, .822, .451, .977, .054],
    eye: [.515, -.042, .297, .279, .015, .055],
    coat: ['ffecd5', 'fff7e9', 'efac5a', 'cf702a', 'f3a340', 'ffada1'],
    fur: [2.091, 1.227, .874, .213, .086],
    iris: [0x77370f, 0xe58a1b, 0xffdc64],
    nose: [0xda6d70, 0xffaba2],
    band: [0x28736d, 0x84c9b4], charm: 'moon',
    build: [1.345, 1.115, .902, 1.108, 1.098]
  });
}
