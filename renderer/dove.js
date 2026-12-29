import * as T from './three.js';
import { group as joint } from './miniatures.js';
import { V, PI, TAU, clamp, lerp, smooth, spow } from './math.js';

const { abs, cos, sin, sqrt } = Math;

// Bake small parts (individual feathers, neck pearls and toes) into the mesh
// of the joint that carries them. Both visitors use the stage's own lights.
function model() {
  const group = new T.Group();
  const batches = new Map();
  const material = new T.MeshPhongMaterial({
    vertexColors: true, shininess: 19, specular: 0x26212a, toneMapped: false,
    transparent: true, depthWrite: true
  });
  const point = V(), color = new T.Color();
  function oval(parent, tint, x, y, z, rx, ry, rz, paint, rings = 10) {
    if (!batches.has(parent)) batches.set(parent, { position: [], colors: [], index: [] });
    const { position, colors, index } = batches.get(parent);
    // X is the long axis, so both the root and the tip can be sculpted.
    const sides = Math.max(8, rings + 2);
    for (let i = 0; i <= rings; i++) {
      const u = PI * i / rings, r = sin(u);
      const base = position.length / 3;
      for (let j = 0; j < sides; j++) {
        const a = TAU * j / sides;
        point.set(-cos(u), r * cos(a), r * sin(a));
        color.setHex(tint);
        if (paint) paint(point, color);
        position.push(x + rx * point.x, y + ry * point.y, z + rz * point.z);
        colors.push(color.r, color.g, color.b);
        if (i === rings) continue;
        const k = base + j, l = base + (j + 1) % sides;
        if (i) index.push(k, l, k + sides);
        if (i < rings - 1) index.push(l, l + sides, k + sides);
      }
    }
  }
  function finish(update) {
    const geometries = [];
    for (const [parent, { position, colors, index }] of batches) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
      geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      geometries.push(geometry);
      parent.add(new T.Mesh(geometry, material));
    }
    batches.clear();
    return { group, update, dispose() {
      group.removeFromParent();
      for (const geometry of geometries) geometry.dispose();
      material.dispose();
    } };
  }
  return { group, oval, finish };
}

const cream = new T.Color(0xfff0db), rose = new T.Color(0xdcae9f);
const buff = new T.Color(0xe9c5a1), slate = new T.Color(0x433f53);
const collar = new T.Color(0x383244), gold = new T.Color(0xffb435);

// A softly tapered neck that extends from the cheek into the breast.
// The pearl markings are placed using this same profile on both sides.
function profile(p) {
  const low = Math.max(0, -p.y);
  p.x = p.x * (1 + 0.11 * low) + 0.16 * low * low;
  p.z *= 1 + 0.13 * low;
  p.y -= 0.64 * low * low;
  return p;
}

function face(head, oval) {
  const eyes = [];
  oval(head, 0xbeb8bc, 0, 0, 0, .178, .169, .164, (p, c) => {
    c.lerp(rose, smooth(.47, -.48, p.y)).lerp(cream, .49 * smooth(-.4, -1, p.x))
      .lerp(cream, .36*smooth(-.26,-.88,p.y));
    // An open half-collar. The dark bib never crosses the throat.
    const edge = p.x + .083 - .32 * (p.y + .44) ** 2;
    c.lerp(collar, smooth(-.09, .04, edge) * smooth(-.055, -.15, p.y - .18*p.x)
      * smooth(-.81, -.71, p.y - .18*p.x));
    profile(p);
  }, 46);
  // A dark two-tone bill with a curved culmen and a pale cere at its base.
  oval(head, 0x413544, -.207, -.032, 0, .071, .032, .035, (p, c) => {
    const width = .84 + .58 * p.x;
    c.lerp(slate, smooth(-.2,.5,p.y));
    p.z *= width;
    p.y = p.y * width + .25*p.x + .17*(1 - p.x*p.x);
  }, 16);
  oval(head, 0x886c70, -.198, -.05, 0, .065, .013, .027,
    p => { p.z *= 1 + .55*p.x; p.y -= .37*p.x; });
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 5; i++) {
        const a = .178 + .301*i + (row % 2)*.113, y = -.225 - .19*row + .17*cos(a);
        const r = sqrt(1 - y*y);
        const p = profile(V(r*cos(a), y, side*r*sin(a)));
        const s = row === 1 ? .015 : .013;
        oval(head, 0xfff5dd, p.x*.176, p.y*.167, p.z*.162, s, s*1.06, s, null, 6);
      }
    }
    oval(head, 0xa88b89, -.183, -.008, .022*side, .022, .012, .014);
    oval(head, 0x4f3f47, -.19, -.008, .034*side, .008, .004, .003);
    const eye = joint(head, -.074, .015, side*.147);
    eyes.push(eye);
    eye.rotation.y = -.404*side;
    oval(eye, 0x7d5452, 0, 0, 0, .054, .056, .014);
    oval(eye, 0xbd653a, 0, 0, side*.005, .049, .051, .017,
      (p, c) => c.lerp(gold, .82*smooth(.45, -.92, p.y)), 16);
    oval(eye, 0x201825, -.003, .002, side*.011, .039, .042, .019,
      (p, c) => c.lerp(slate, smooth(-.48, -1, p.y)), 16);
    oval(eye, 0xffffff, -.016, .019, side*.028, .012, .013, .006);
    oval(eye, 0xffebcd, .011, -.013, side*.029, .005, .005, .003);
  }
  return eyes;
}

function wing(body, side, oval) {
  const beat = joint(body, -.076, .053, .132*side);
  const arm = joint(beat);
  arm.rotation.order = 'YXZ';
  const hand = joint(arm, .162, -.038, 0);
  // Tucked primaries follow the tapered rump. The wrist unfolds on takeoff.
  for (let i = 0; i < 6; i++) {
    const u = i / 5;
    oval(hand, 0x695866, .163 - .09*u, -.078 + .081*u, -.006*side*i,
      .211 - .066*u, .04, .024, (p,c) => {
        c.lerp(slate, .76*smooth(-.3,.85,p.x)).lerp(buff, .53*smooth(.53,1,abs(p.y)));
        p.y += (.39 - .52*u) * p.x;
        p.z -= side*(2.4 + .32*u)*p.x;
      }, 14);
  }
  oval(arm, 0x977464, .122, -.052, .007*side, .226, .147, .088, (p,c) => {
    c.lerp(buff, .45*smooth(-.3,1,p.y)).lerp(slate, .21*smooth(0,1,p.x));
    p.y *= 1 - .22*p.x;
    p.z -= .37 * side * p.x*p.x;
  }, 20);
  // Rows of overlapping, buff-edged coverts, following the wing's camber.
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4; i++) {
      const x = -.001 + .086*i + .026*(row%2), y = .017 - .066*row - .006*i;
      const dx = (x - .122)/.226, dy = (y + .052)/.147;
      const z = .003 + .088*sqrt(Math.max(.05,1-dx*dx-dy*dy)) - .031*dx*dx;
      oval(arm, row === 2 ? 0x88685f : 0xa07e70, x, y, side*z, .073, .05, .021, (p,c) => {
        c.lerp(buff, .75 * smooth(.51,.91,p.x + .64*p.y*p.y));
        p.y = p.y*(1+.22*p.x) - .24*p.x;
        p.z = .67*p.z - side*(2.3*dx*p.x + 1.62*dy*p.y - .56*p.x + .36*(p.x*p.x+p.y*p.y));
      });
    }
  }
  return (flight, cycle) => {
    beat.rotation.x = -side*flight*(.26 + 1.04*sin(cycle));
    arm.rotation.y = -side*flight*1.47;
    arm.rotation.x = side*flight*1.5;
    arm.scale.x = 1 + .32*flight;
    hand.rotation.y = side*.41*flight*cos(cycle - .32);
    hand.rotation.z = flight*(.12 + .19*sin(cycle - .8));
  };
}

function foot(root, side, oval) {
  const leg = joint(root, -.016*side, .197, .064*side);
  oval(leg, 0xde7972, 0, -.09, 0, .014, .103, .013, p => {
    p.x += 1.8*sin(PI*(p.y + 1)/2) - .19*p.y;
  }, 14);
  for (const toe of [-1, 0, 1, 2]) {
    const back = toe === 2, length = back ? .032 : toe ? -.044 : -.061;
    const spread = back ? .006 : toe*.022;
    oval(leg, 0xe7887d, length, -.187, spread, abs(length)+.007, .009, .01, (p,c) => {
      const t = back ? p.x : -p.x;
      p.y += .51*(1-t*t);
      p.z += spread*t/.01;
      c.lerp(slate, smooth(.58,1,t));
    });
  }
  return leg;
}

export function createDove() {
  const { group, oval, finish } = model();
  const body = joint(group), head = joint(body), tail = joint(body, .245, -.013);
  const eyes = face(head, oval);
  const wings = [-1,1].map(side => wing(body, side, oval));
  const legs = [-1,1].map(side => foot(group, side, oval));
  oval(body, 0xa68273, 0, 0, 0, .368, .226, .215, (p,c) => {
    c.lerp(rose, smooth(.54,-.36,p.x-.49*p.y))
      .lerp(cream, smooth(-.32,-.98,p.y));
    p.x += .18*smooth(.2,.93,p.y)*smooth(.38,-.84,p.x);
    p.y = p.y*(1 - .19*p.x) - smooth(-.05,.91,p.y)*(.09+.34*smooth(.33,-.67,p.x));
    p.z *= 1 - .17*p.x;
  }, 28);
  for (let i = -3; i <= 3; i++) {
    const k = abs(i), r = .226 - k*.012;
    oval(tail, 0x806669, r - .028, -.012*k, .034*i, r, .021, .043, (p,c) => {
      c.lerp(slate, smooth(-.4,.63,p.x)).lerp(cream, smooth(.63,.76,p.x)*smooth(.5,2,k));
      p.z += .49*i*p.x;
      p.y -= .75*p.x;
    }, 14);
  }
  function update(t, phase = 'watch', flap = 0, peck = 0, preen = 0) {
    const flying = clamp(flap), dip = clamp(peck)*(1-flying), rest = (1-dip)*(1-flying);
    const cycle = TAU*5.75*t, breath = rest*sin(t*4.1);
    const pitch = lerp(-.142 - .009*breath, .62, dip) + flying*(.13 + .046*sin(cycle-.4));
    const height = lerp(.343 + .004*breath, .32, dip) + .02*flying*sin(cycle-.84);
    body.position.y = height;
    body.rotation.z = pitch;
    tail.rotation.z = -.07 + .046*breath - .22*dip + flying*(.114*sin(cycle-.95) - .05);
    tail.scale.z = 1 + .48*flying;
    // Solve the head position in the bird's local frame. At full extension
    // the bill (-.278, -.040) reaches the kernel at (-.520, .026, 0).
    const alert = phase === 'watch' ? rest : 0;
    const glance = alert*(.5 + .5*sin(t*2.4))**4;
    const x = lerp(-.235 - .021*glance, -.52 + .278*cos(1) - .04*sin(1), dip)
      - .044*flying - .049*sin(PI*dip);
    const y = lerp(.582 + .009*breath + .01*glance, .026 + .278*sin(1) + .04*cos(1), dip)
      - height - .102*flying;
    head.position.set(x*cos(pitch) + y*sin(pitch), y*cos(pitch) - x*sin(pitch), 0);
    head.rotation.set(.105*glance, .29*glance, dip - pitch - .043*breath + .047*rest, 'ZYX');
    if(preen){
      const clean=rest*preen,wave=sin(t*15);
      head.position.x+=.136*clean;
      head.position.y-=.079*clean;
      head.position.z-=.072*clean;
      head.rotation.y-=clean*(2.08+.105*wave);
      head.rotation.x-=clean*(.67+.064*wave);
      tail.rotation.z+=.12*clean*wave;
    }
    const blink = smooth(.989,1,cos(2.42*t + .37))*(1-flying);
    for (const eye of eyes) eye.scale.y = 1 - .94*blink;
    for (const flapWing of wings) flapWing(flying, cycle);
    for (const leg of legs) leg.rotation.z = 1.23*flying;
  }
  update(0);
  return finish(update);
}

export function createCorn() {
  const { group, oval, finish } = model();
  const spots = [[0,0],[-.085,.043],[.069,-.062],[-.174,-.028],[.158,.05]];
  const kernels = spots.map(([x,z], i) => {
    const kernel = joint(group, x, .024, z);
    kernel.scale.setScalar(1 - .06*(i%3));
    kernel.rotation.y = i*2.37 + .4;
    oval(kernel, 0xf49a16, 0, 0, 0, .039, .024, .033, (p,c) => {
      c.lerp(gold, smooth(-1,.4,p.y)).lerp(cream, .8*smooth(.54,1,-p.x));
      p.x = spow(p.x,.69);
      p.y = spow(p.y,.76) * (.91 + .12*p.x);
      p.z = spow(p.z,.72) * (1 + .29*p.x);
    }, 14);
    oval(kernel, 0xffdf80, -.009, .018, .004, .019, .006, .01);
    return kernel;
  });
  // Only the neighbours disturbed by a peck roll into the gap.
  let last = 0, contact = 0;
  const distance = (i, n) => i <= n ? 0 : i >= 3 && i-n <= 2 ? .55 : 1;
  function update(t, peckCount = 0) {
    const count = clamp(Math.floor(peckCount), 0, kernels.length);
    if (last !== count) {
      contact = count === last+1 ? t : t-.2;
      last = count;
    }
    const roll = smooth(0,.17,t-contact);
    for (const [i,kernel] of kernels.entries()) {
      kernel.visible = i >= count;
      if (!kernel.visible) continue;
      const [x,z] = spots[i];
      const before = distance(i,count-1), after = distance(i,count);
      const r = lerp(before,after,roll);
      kernel.position.set(x*r,.024*kernel.scale.y + .009*(before-after)*sin(PI*roll),z*r);
      kernel.rotation.y = i*2.37 + .4 + (1-r)*.71;
    }
  }
  return finish(update);
}
