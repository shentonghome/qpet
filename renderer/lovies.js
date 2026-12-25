import * as T from './three.js';
import { group } from './miniatures.js';
import { TAU, V, spow, smooth } from './math.js';

const { cos, sin, sqrt, max } = Math;
const sides = [-1, 1];
const milk = 0xffefd5, white = 0xfff9ee, ink = 0x382335, blush = 0xf48383;
const rose = 0xd83d66, honey = 0xffb532, navy = 0x344269;

// Pattern pieces are in centimetres. They share a single vertex-coloured
// mesh once sewn together, including the embroidery and button highlights.
function piece(parent, geometry, tint, x = 0, y = 0, z = 0, tilt = 0) {
  const part = group(parent, x, y, z);
  part.rotation.z = tilt;
  part.geometry = geometry;
  part.tint = new T.Color(tint);
  return part;
}

function puff(parent, tint, x, y, z, w, h = w, d = w, tilt = 0, profile) {
  const n = profile ? 32 : max(w, h, d) > 9 ? 22 : max(w, h, d) > 4 ? 14 : 10;
  const geo = new T.SphereGeometry(1, n, n * .625);
  if (profile) {
    const pos = geo.attributes.position, p = V();
    for (let i = 0; i < pos.count; i++) {
      profile(p.fromBufferAttribute(pos, i));
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    geo.computeVertexNormals();
  }
  const part = piece(parent, geo.scale(w, h, d), tint, x, y, z, tilt);
  part.front = (u, v) => d * sqrt(max(0, 1 - (u / w) ** 2 - (v / h) ** 2));
  return part;
}

function cord(parent, tint, points, radius = .82, closed = false) {
  const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => V(x, y, z ?? parent.front(x, y))), closed);
  piece(parent, new T.TubeGeometry(path, points.length * 3, radius, 6, closed), tint);
}

// Short, speckled felt with a little light caught in the pile at grazing
// angles. Fade out sub-pixel flecks before they can shimmer in mini mode.
function felt() {
  const material = new T.MeshPhongMaterial({
    vertexColors: true, transparent: true, depthWrite: true, toneMapped: false,
    shininess: 13, specular: 0x151117
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 fabric;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n fabric = position * 176.;');
    shader.fragmentShader = 'varying vec3 fabric;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
      vec3 cell = fract(floor(fabric) * vec3(.1031,.1030,.0973));
      cell += dot(cell, cell.yzx + 33.33);
      float pile = fract((cell.x + cell.y) * cell.z) - .5;
      float edge = pow(max(0.,1. - abs(dot(normalize(vViewPosition), normal))), 2.);
      outgoingLight *= 1. + pile * .28 * (1. - smoothstep(1.,3.,length(fwidth(fabric))));
      outgoingLight += .145 * edge * vec3(1.,.81,.76);
      #include <opaque_fragment>`);
  };
  return material;
}

function sew(pattern, height) {
  const xyz = [], normals = [], colors = [], indices = [];
  const v = V(), n = V(), matrix = new T.Matrix3();
  pattern.updateMatrixWorld(true);
  pattern.traverse(part => {
    if (!part.geometry) return;
    const { position, normal } = part.geometry.attributes;
    const offset = xyz.length / 3, c = part.tint;
    matrix.getNormalMatrix(part.matrixWorld);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(part.matrixWorld);
      n.fromBufferAttribute(normal, i).applyMatrix3(matrix).normalize();
      xyz.push(v.x, v.y, v.z);
      normals.push(n.x, n.y, n.z);
      // A warm shadow beneath each stuffed piece and a slight variation in the nap.
      const light = .94 + .1 * n.y + .035 * sin(19 * v.x + 33 * v.y + 13 * v.z);
      colors.push(c.r * light, c.g * light, c.b * light);
    }
    for (const index of part.geometry.index.array) indices.push(index + offset);
    part.geometry.dispose();
  });
  const geometry = new T.BufferGeometry();
  for (const [key, data] of [['position', xyz], ['normal', normals], ['color', colors]]) {
    geometry.setAttribute(key, new T.Float32BufferAttribute(data, 3));
  }
  geometry.setIndex(indices);
  geometry.center();
  const size = geometry.boundingBox.getSize(V());
  geometry.scale(.57 / size.x, height / size.y, .318 / size.z);
  const root = new T.Group();
  root.add(new T.Mesh(geometry, felt()));
  return root;
}

function eye(g, x, y, r = 2.1, closed = false) {
  const z = g.front(x, y);
  if (closed) {
    cord(g, ink, [[x-r*1.33,y+.2], [x,y-r*.54], [x+r*1.33,y+.2]], .36 * r);
    return;
  }
  const button = group(g, x, y, z);
  button.rotation.y = x * .034;
  puff(button, ink, 0, 0, 0, r, r*1.14, .61*r);
  puff(button, white, -.28*r, .35*r, .53*r, r*.29);
}

function face(g, gap, y, mood = 'smile', r = 2.1) {
  for (const s of sides) {
    const x = s * (gap + r), h = y - 1.57*r;
    eye(g, s * gap, y, r, mood === 'nap' || (s === 1 && mood === 'wink'));
    puff(g, blush, x, h, g.front(x, h), 1.27*r, .6*r, .86).rotation.y = s*.42;
  }
  if (mood === 'smile' || mood === 'nap' || mood === 'wink') {
    cord(g, ink, [[-r,y-r], [0,y-1.65*r], [r,y-r]], r*.31);
  }
}

function bow(g, x, y, z, scale = 1, tilt = 0) {
  const b = group(g, x, y, z);
  b.scale.setScalar(scale);
  b.rotation.z = tilt;
  for (const s of sides) {
    puff(b, rose, 3*s, -3.3, -.87, 1.9, 3.8, 1.3, s*.55);
    puff(b, 0xf15a79, 4*s, .3, 0, 4.9, 4, 2.27, s*.13, p => {
      p.y *= 1 + s*.39*p.x;
    });
    cord(b, 0xc52751, [[s*1.8,0,2], [s*4,.27,2.2], [s*5.9,.53,2]], .42);
  }
  puff(b, 0xff8390, 0, 0, 1.65, 2.36, 2.93, 1.83);
}

function blossom(g, x, y, z, size, color = 0xff8299) {
  for (let i = 0; i < 5; i++) {
    const a = TAU*i/5;
    puff(g, color, x+size*.57*sin(a), y+size*.57*cos(a), z,
      size*.39, size*.5, size*.28, -a);
  }
  puff(g, honey, x, y, z + size*.23, size*.34);
}

function dove(g) {
  const belly = puff(g, 0xd19284, 0, -6, 0, 20, 16, 13);
  const bib = puff(belly, 0xffdfc4, 0, -4, 7.6, 14, 11.8, 7.5);
  for (const x of [-3,0,3]) {
    cord(bib, 0xd99478, [[x-.7,-.7], [x+.7,.66]], .54);
  }
  const head = puff(g, 0xc6aeb4, 0, 9, .5, 19, 15.3, 13.5, -.07);
  for (const s of sides) {
    puff(g, 0xe98167, s*9, -20.4, 4, 6, 3.6, 5.8, s*.13);
    const wing = puff(g, 0x976960, s*18.85, -7.6, .72, 6.2, 11.2, 8, s*.49);
    for (let i = -1; i <= 1; i++) {
      cord(wing, 0xe7b68f, [[2.9*i,0], [2.9*i,-3], [2.2*i,-6.4]], .62);
    }
    // Spotted half-collars tucked between the cheeks and the wings.
    const patch = puff(g, 0x44364b, 14.3*s, -.51, 4, 6.53, 5.7, 6, .36*s);
    for (const [x, y] of [[-3,0],[.21,1.16],[3.33,1.82],[-.8,-2.45],[2.52,-1.69]]) {
      puff(patch, milk, x*s, y, patch.front(x, y), 1.09);
    }
    puff(head, 0xc2844a, 8.8*s, 1, head.front(8.8, 1)-.36, 3.58, 3.92, 1.35).rotation.y=s*.31;
  }
  face(head, 8.8, 1, 'bill', 2.95);
  puff(head, 0x624050, 0, -2.72, 14.7, 3.4, 2.3, 4.11, 0, p => {
    p.x *= 1 - .64*p.z;
    p.y -= 1.05*p.z;
  });
}

function bear(g) {
  puff(g, 0xbd7141, 0, -10, 0, 15, 13, 10.5);
  const head = puff(g, 0xd5884a, 0, 6.6, 0, 19, 14.4, 12);
  for (const s of sides) {
    puff(g, 0xb4653d, s*14, 17, -1.6, 7.4, 7.6, 5.65);
    puff(g, 0xf7b682, s*14, 17, 1.52, 4.55, 4.8, 3.4);
    puff(g, 0xbf7138, s*16, -9.8, .22, 5.6, 8.4, 5.45, s*.45);
    puff(g, 0xd88853, s*10, -18.5, 6.26, 7.4, 6.9, 6.13);
    puff(g, 0xffd1a1, s*10, -19, 10.85, 4.3, 4.2, 2.2);
  }
  face(head, 8.2, .4, 'muzzle', 2.14);
  puff(head, 0xffddb1, 0, -4.4, 10.46, 6.9, 5.3, 3.8);
  puff(head, 0x55303b, 0, -2.7, 13.98, 2.59, 1.76, 1.14);
  cord(head, 0x713933, [[0,-3.1,14],[0,-5.8,14.2]], .51);
  bow(g, 0, -9.2, 11.3, 1.07);
}

function toast(g) {
  const shape = p => {
    p.x = spow(p.x, .54);
    p.y = spow(p.y, .56);
    p.z = spow(p.z, .7);
  };
  const loaf = p => {
    shape(p);
    p.x *= 1 + .21*smooth(.19,.62,p.y);
    p.y += (.057*cos(p.x*7.4) + .143)*smooth(.43,1,p.y);
  };
  puff(g,0xc16b34,0,-2,0,23,22,9,0,loaf);
  const slice = puff(g,0xffda91,0,-2,4.85,19.7,18.7,9,0,loaf);
  slice.front = (x, y) => 9 * max(0, 1 - Math.abs(x/19.7)**3.7 - Math.abs(y/18.7)**3.57)**.35;
  face(slice, 9.3, 2.66, 'smile', 2.44);
  puff(g, 0xffb42d, -6.7, 12.3, 13.42, 6.1, 4.74, 1.94, -.27, shape);
  puff(g, 0xffec8c, -6.7, 12.64, 14.15, 5.75, 4.6, 1.4, -.27, shape);
  for (const [x,y] of [[-9,-11],[-13,-9],[10,9],[13,7]]) {
    puff(g, 0xe6a557, x,y,13.07, 1.13, .65, .53, .27);
  }
}

function yarn(g) {
  const ball = group(g, -4, 0, 0);
  puff(ball, 0xcb3e60, 0, 0, 0, 21);
  const wraps = [[.6,.07,0xec6577],[-.69,.31,0xff937e],[.9,-.69,0xffb796]];
  for (const [row,[phi, axis, shade]] of wraps.entries()) {
    const layer = group(ball);
    layer.rotation.set(axis, 0, phi, 'ZXY');
    for (let j = -2; j <= 2; j++) {
      const r = 20.86 + row*.97 - .24*j*j;
      const strand = Array.from({length: 16}, (_, i) => [r*sin(i*TAU/16), 3.04*j, r*cos(i*TAU/16)]);
      cord(layer, j === 0 ? 0xffd6b8 : shade, strand, 1.71, true);
    }
  }
  cord(g, 0xee6671, [[2,-17,5],[9,-22,5],[25,-21,5],[27,-13,4],[20,-13,4],[19,-18,4],[26,-22,5],[31,-20,6]], 1.57);
  puff(g, 0xee6671, 31,-20,6,1.58);
}

function penguin(g) {
  puff(g, navy, 0,-4,0,20,19.4,13);
  puff(g, milk, 0,-10,5,15,12.45,9);
  puff(g, navy, 0,8,0,19,16.7,13);
  for (const s of sides) {
    puff(g, navy, s*19,-8,0,5.1,10.5,6,s*.57);
    puff(g, honey, s*9,-22,3,7.46,3.16,5.2);
    puff(g, white, s*6.41,6.58,6.5,10,10.83,7.64);
    puff(g, blush, s*12.5,4,12.23,2.6,1.3,.95);
    const button = group(g,s*7.8,8,14);
    button.front = () => 0;
    eye(button,0,0,2.31);
  }
  puff(g, 0xff8e32, 0,4,13.6,4.54,2.06,2.3);
  puff(g, 0xcb314a, 0,-3.71,0,21.1,4.47,14.35);
  puff(g, 0xe64757, 0,-2.47,0,20.68,3.5,14.53);
  const scarf = puff(g, 0xe23d52, 10,-10.19,11,4.33,9.6,3.2,.39);
  for (const y of [-6,-3.9]) cord(scarf, milk, [[-3,y], [0,y-.41], [3,y]], .79);
}

function bone(g) {
  g.rotation.z = .36;
  puff(g, 0xffe5b6, 0,0,0,24,9.8,9.1);
  for (const s of sides) {
    for (const t of sides) puff(g, 0xffebc9, 19*s,6.6*t,0,9.8,10,9.72);
    puff(g, 0x5082a3, s*8.3,0,0,2.67,10.34,9.55);
  }
  puff(g, 0x71bace,0,0,0,10.2,10.9,10);
  puff(g, milk, 0,-1.9,9.74,3.92,2.94,1.23);
  for (const s of sides) {
    puff(g, milk, 1.71*s,2.95,9.36,1.28,1.76,1);
    puff(g, milk, 4.44*s,1.04,8.98,1.13,1.54,1,-s*.46);
  }
}

function flower(g) {
  for (let i = 0; i < 5; i++) {
    const a = TAU*i/5;
    const petal = puff(g, i%2 ? 0xf76b83 : 0xff899f, 16*sin(a),16*cos(a),0,11.65,14,7.1,-a);
    for (const x of [-2,2]) cord(petal, 0xffbdba, [[x,-2],[x*1.44,2],[x*1.74,5]], .76);
  }
  const center = puff(g, honey,0,0,2,15.5,15,11.25);
  face(center,6.48,1.7,'smile',1.9);
  bow(g,15,17,7.93,.83,-.46);
}

function octopus(g) {
  const head = puff(g, 0xa684de,0,3,0,21.63,19.46,14.3);
  for (let i = 0; i < 8; i++) {
    const a = TAU*(i+.5)/8;
    puff(g, i%2 ? 0xa27cd4 : 0xb499ee,20.46*sin(a),-12+3*sin(3*a),9*cos(a),
      7.63,8.1,7.2,sin(a)*.88);
  }
  face(head,9.1,.75,'wink',2.5);
  const hat = group(g,-10,18,3);
  hat.rotation.z = .38;
  puff(hat,0xffac30,0,0,0,10.36,2.56,7.32);
  puff(hat,0xffce54,0,2,0,7.54,5.43,6.6);
  puff(hat,rose,0,7.29,0,2.51);
}

function cloud(g) {
  for (const s of sides) {
    puff(g,0xbca4ef,17*s,-3,0,12,13,9.4);
    puff(g,0xdcc9ff,16*s,-3,2,12.3,12.63,8.97);
  }
  puff(g,0xe2d2ff,-4,6,0,15.5,14.1,11.5);
  const cushion = puff(g,0xeadfff,0,-4,2,20.2,14.5,12.1);
  face(cushion,7.8,2,'nap',2.17);
  puff(g,honey,14,12,7,10.4,10.5,4.2,-.22,p => {
    const weight = 1 + .217*cos(5*Math.atan2(p.x,p.y)) * Math.hypot(p.x,p.y);
    p.x *= weight;
    p.y *= weight;
  });
  for (const x of [-3,0,3]) puff(g,white,14+x,11,11, .6,1.12,.64,.34);
}

function mouse(g) {
  const grey = 0x889cc6;
  cord(g,0xeb8995, [[4,-18,-3],[20,-21,2],[26,-11,3],[20,-8,4],[16,-14,4],[21,-19,6],[29,-15,7]],1.47);
  puff(g,0xeb8995,29,-15,7,1.48);
  puff(g,grey,-3,-9,0,15.4,14.58,10.28);
  puff(g,milk,-3,-11,5,10,11,6.83);
  const head = puff(g,0xa5b4db,-3,3,1,17.5,14.4,13);
  for (const s of sides) {
    puff(g,grey,-3+15*s,14,-.7,11,11.4,5.21);
    puff(g,0xff9aa3,-3+15*s,14,2.11,8.02,8.46,4.32);
    puff(g,grey,-3+s*10,-10,8.1,4,6.02,3.6,-s*.57);
    puff(g,0xf7a7af,-3+s*7,-21,5,4.84,3.29,4.74);
    for (const i of [-1,1]) cord(head,0x544567, [[s*8,-5,10],[s*14,-4.7+i,8.3],[s*21,-4+i*2.3,6]],.55);
  }
  face(head,7.3,1.1,'muzzle',2.25);
  puff(head,milk,0,-4.68,9.83,6.66,5.16,5.97);
  puff(head,0xce527a,0,-3.28,15.14,2.68,2.06,1.81);
}

function doughnut(g) {
  piece(g, new T.TorusGeometry(16,9.6,16,48),0xd98243);
  // The icing dips down over the outer edge but leaves the hole open.
  const icing = new T.TorusGeometry(16,10.12,22,64);
  const pos = icing.attributes.position;
  const glaze = (a,z) => 2.75 + .84*z + .45*sin(6*a) + .23*cos(4*a)
    - 2.93*max(0,cos(7*a))**4*smooth(8,0,z);
  for (let i=0; i<pos.count; i++) {
    const a = Math.atan2(pos.getY(i),pos.getX(i));
    const z = pos.getZ(i), r = Math.hypot(pos.getX(i),pos.getY(i));
    const rim = 16 + (r-16) * (1 + .039*Math.min(z,0));
    pos.setXYZ(i,rim*cos(a),rim*sin(a),glaze(a,z));
  }
  icing.computeVertexNormals();
  piece(g,icing,0xf9869f);
  const sprinkles = [0xfff3cc,0x904e53,0xffcf57,0xfff3cc,0x698fca];
  for (let i=0; i<24; i++) {
    const a = TAU*i/24, r = 16 + 3.94*sin(i*4.57);
    const z = sqrt(10.12**2-(r-16)**2);
    puff(g,sprinkles[i%5],r*cos(a),r*sin(a),glaze(a,z),2.06,.91,.98,i*2.41);
  }
}

function sheep(g) {
  const wool = 0xffefd4, smokey = 0x594964;
  for (const s of sides) puff(g,smokey,s*10,-16,2,5.86,7.33,5.84);
  puff(g,wool,0,0,0,21.44,18.5,13.6);
  for (let i=0; i<11; i++) {
    const a = TAU*i/11;
    puff(g, i%2 ? milk : white,18.2*sin(a),15*cos(a),1.83,8.65,8.27,9.76);
  }
  const head = puff(g,smokey,0,0,8.14,14.7,13.93,9.26);
  for (const s of sides) puff(g,smokey,s*16.7,5,10.56,7.83,4.66,3.8,s*.33);
  face(head,6.45,.32,'muzzle',2.06);
  puff(head,0xffc6ad,0,-4.5,8.3,2.22,1.57,1.07);
  for (let i=-1; i<=1; i++) puff(g,white,i*7.6,13.8-(i ? 1.77 : 0),12.41,5.66,5.64,5.18);
  puff(g,0x637fc2,0,-13.55,8.5,12.15,3.07,5.6);
  puff(g,honey,0,-15.7,14.54,3.42,3.44,2.62);
}

function whale(g) {
  const body = puff(g,0x549bd9,-6,-3,0,21,16.75,13);
  puff(g,0xffefd6,-5,-10.46,1.25,19.55,10.34,12.25);
  for (const s of sides) puff(g,0x4d8ad6,18+s*5.18,6,-1,4.69,10.28,5.3,-s*.64);
  puff(g,0x549bd9,11,-5.5,-1,11.84,8.23,8.47,.66);
  puff(g,0x5081c9,6.2,-9.58,9.35,8.24,4.33,3.41,-.52);
  eye(body,-10.55,2.34,2.48);
  puff(body,blush,-6.98,-.14,12.92,2.95,1.33,1.14);
  cord(body,navy,[[-19.34,-2.5],[-16,-2.7],[-13,-.93]],.79);
  for (const s of sides) {
    cord(g,0x87d9f1,[[-6,13,0],[-6+s*3.7,17.6,0],[-6+s*8,19,0],[-6+s*11.55,16.7,0]],1.94);
    puff(g,0x86c7ef,-6+s*11.5,16.5,0,2.38,3.24,2.28,s*.63);
  }
}

function rice(g) {
  const base = puff(g,white,0,0,0,22.89,22,13,0,p=>{
    const t = 1 - .58*p.y;
    p.x *= t;
    p.y = p.y < 0 ? p.y*(1+.41*(1-p.y*p.y)) : p.y;
  });
  face(base,8.64,1.55,'smile',2.38);
  puff(g,0x3e3b54,0,-14,0,9.4,8.9,13.15,0,p=>{
    p.x = spow(p.x,.36);
    p.y = spow(p.y,.56);
    p.z = spow(p.z,.51);
  });
  blossom(g,12.8,13.5,6.7,6.28,0xf47989);
  for (const [x,y] of [[-7,13.7],[-11,9.7],[-4,9.9]]) puff(base,0xe6b97f,x,y,base.front(x,y)-.7,.56,1.32,.82,.38);
}

function rabbit(g) {
  const velvet = 0xffdec6;
  for (const s of sides) {
    const ear = puff(g,velvet,s*10,16,-.84,5.95,11.13,5,-s*(s===1 ? .81 : .22));
    puff(ear,0xfa929d,0,1,2.26,3.67,7,3.56);
  }
  puff(g,0xc090d5,0,-13.52,0,14.89,12.67,10.65);
  for (const s of sides) {
    puff(g,velvet,s*14.5,-12,3.58,4.53,7.49,4.6,-s*.49);
    puff(g,velvet,s*9.8,-22.4,5.67,6.26,5.24,5.43);
    puff(g,0xffaeb0,s*9.8,-22.4,10.34,3.14,2.56,1.51);
  }
  const head = puff(g,0xffeddf,0,2,0,17.06,15.46,12.82);
  face(head,7.55,.9,'muzzle',2.2);
  puff(head,0xa7475a,0,-1,12.77,1.91,1.24,1.22);
  for (const s of sides) cord(head,0x814047,[[0,-2],[1.25*s,-4],[3*s,-3.68]],.51);
  bow(g,-11.38,13,7.46,.94,.42);
}

const patterns = {
  siamese: ['珠颈斑鸠布偶',dove],
  british: ['领结小熊',bear],
  orange: ['黄油小吐司',toast],
  american: ['蜜桃毛线球',yarn,.46],
  husky: ['围巾小企鹅',penguin],
  golden: ['爪印布骨头',bone,.415],
  calico: ['樱花笑脸枕',flower],
  tuxedo: ['眨眼小章鱼',octopus],
  ragdoll: ['晚安星云枕',cloud,.439],
  devon: ['卷尾小鼠',mouse],
  bichon: ['糖霜甜甜圈',doughnut,.518],
  collie: ['铃铛小绵羊',sheep],
  samoyed: ['喷水小鲸鱼',whale,.422],
  shiba: ['梅花小饭团',rice],
  yorkie: ['蝴蝶结小兔',rabbit,.53]
};

export const lovieNames = Object.freeze(Object.fromEntries(
  Object.entries(patterns).map(([id,[name]]) => [id,name])
));

export function makeLovie(breed) {
  const [name, build, height = .493] = Object.hasOwn(patterns,breed) ? patterns[breed] : patterns.siamese;
  const pattern = new T.Group();
  build(pattern);
  const toy = sew(pattern, height);
  toy.name = name;
  return toy;
}
