import { makeMouth } from './mouth.js';
import * as T from '../three.js';
import { V, PI, TAU, sq, clamp, gauss, smooth } from '../math.js';
const { sin, cos, abs, exp, max, min, pow, sqrt } = Math;

export function makeFace(head, studio) {
  const {
    S,
    group,
    grid,
    fur,
    oval,
    tube,
    shader,
    surfaceMat,
    velvet,
    smoothMat,
    rand,
    rnd,
    paint,
    rgb,
    mix,
    mul,
    seal,
    ivory,
    cocoa,
    sand,
    pink,
    moodCurve
  } = studio;
  const [eyeX, eyeY, eyeW, eyeH, tilt, almond] = S.eye;
  const [power, pear, cheek, depth, muzzle] = S.shape;
  const [fw, fh, fd] = S.head;
  head.scale.set(fw, fh, fd);
  function radius(y) {
    const q = clamp(y / 1.04, -1, 1),
      f = pow(max(0, 1 - pow(abs(q), power)), 1 / power);
    const jowl = cheek * exp(-sq((q + 0.33) * 3.91)),
      chin = 0.028 * smooth(-0.198, -0.872, q);
    return [1.224 * f * (1 - pear * q + jowl - chin), depth * f];
  }
  function relief(x, y) {
    const ax = abs(x);
    if (S.dog) {
      // Two soft cheek pads lead into a short bridge. Fade the bridge
      // outside the orbit: the lower lid must not ride over the muzzle.
      const orbit = sq((ax - eyeX) / eyeW) + sq((y - eyeY) / eyeH);
      const snout =
        muzzle * gauss(x / (S.drop ? 0.476 : 0.444), (y + 0.462) / 0.372) +
        0.048 * gauss((ax - 0.182) / 0.175, (y + 0.424) / 0.167) +
        0.058 * gauss(x / 0.369, (y + 0.651) / 0.208) +
        0.028 * gauss(x / 0.232, (y + 0.185) / 0.216);
      return (
        snout * smooth(0.95, 2.51, orbit) +
        0.044 * gauss((ax - 0.81) / 0.38, (y + 0.317) / 0.304) +
        0.025 * gauss((ax - 0.53) / 0.34, (y - 0.284) / 0.158) -
        0.038 * exp(-0.84 * orbit)
      );
    }
    const pad = 0.052 * gauss((ax - 0.166) / 0.173, (y + 0.406) / 0.149);
    return (
      muzzle *
        (0.135 * gauss(x / 0.452, (y + 0.493) / 0.326) +
          pad +
          0.056 * gauss(x / 0.177, (y + 0.265) / 0.157)) +
      0.043 * gauss((ax - 0.75) / 0.36, (y + 0.32) / 0.26) +
      0.026 * gauss(x / 0.17, (y + 0.112) / 0.284) +
      0.026 * gauss((ax - 0.406) / 0.35, (y - 0.228) / 0.105) -
      0.083 * gauss((ax - eyeX) / (eyeW * 1.14), (y - eyeY) / eyeH)
    );
  }
  function faceZ(x, y) {
    const [rx, rz] = radius(y),
      f = sqrt(max(0, 1 - sq(x / max(0.0001, rx))));
    return rz * f + relief(x, y) * smooth(0.02, 0.36, f);
  }
  const skull = grid(head, 164, 108, (u, v) => {
    const a = (u - 0.5) * TAU,
      y = 1.04 * sin((v - 0.5) * PI),
      [rx, rz] = radius(y),
      x = rx * sin(a),
      z = rz * cos(a) + relief(x, y) * smooth(0.02, 0.36, cos(a));
    return [x, y, z, paint.face(x, y, z)];
  });
  const facialCoat = fur(
    skull,
    110000,
    0.047,
    (p, n, d) => {
      const x = abs(p.x),
        f = smooth(0.0, 0.87, p.z),
        jowl = gauss((x - 1.136) / 0.315, (p.y + 0.281) / 0.37);
      const swept = sin(p.x * 15 + p.y * 12 + p.z * 3) * 0.158 + cos(p.y * 29 + p.x * 6) * 0.104;
      d.set(
        p.x * (0.88 + f) + swept,
        -0.61 + f * (smooth(-0.26, 0.42, p.y) * 1.85 - 0.21) + swept,
        -0.51 - 0.22 * jowl
      );
      const softness = max(
        0.08,
        1 -
          0.91 * f * gauss(x / 0.38, (p.y + 0.403) / 0.177) -
          0.84 * f * gauss((x - eyeX) / eyeW, (p.y - eyeY) / eyeH)
      );
      return softness * (1.27 - f * 0.657 + 0.446 * jowl);
    },
    0.0088
  );
  skull.material = facialCoat.material = surfaceMat('HAIR');
  skull.material.defines.MUZZLE = 1;
  skull.material.extensions.derivatives = true;
  const ears = [],
    contacts = [{ coat: facialCoat }],
    whiskerTips = [];
  const [earW, earH, earX, lean, earZ, earTilt] = S.ear;
  for (const sign of [-1, 1]) {
    const ear = group(head, sign * earX, 0.48, -0.133);
    ears.push(ear);
    ear.rotation.y = 0.233 * sign;
    ear.scale.set(earW, earH, earZ);
    if (S.drop) {
      // A hanging lobe with a wide pendant tip; the ear pivots at its top edge.
      ear.position.set(sign * 0.97, 0.68, 0.048);
      const lobe = grid(
        ear,
        54,
        52,
        (u, v) => {
          const a = TAU * u,
            w = pow(max(0, sin(PI * v)), 0.48);
          const x = sign * (0.374 * sin(2.427 * v) + 0.016 * cos(5 * v)) + 0.295 * w * sin(a);
          const y = 0.061 - 1.484 * v + 0.061 * w * sin(3 * a) * v * v;
          const z = 0.162 * sin(PI * v) + 0.497 * w * cos(a);
          const c = mix(cocoa, sand, 0.83 - 0.59 * v + 0.113 * cos(9 * a + 4 * v));
          return [x, y, z, c];
        },
        velvet,
        true
      );
      const coat = fur(
        lobe,
        16800,
        0.076,
        (p, n, d) => {
          d.set(sign * 0.132, -1, 0.193 * sin(p.z * 18));
          return 1.09;
        },
        0.009
      );
      contacts.push({ coat, ear });
      continue;
    }
    const shell = grid(ear, 68, 53, (u, v) => {
      const a = (u - 0.5) * TAU,
        tip = sqrt(max(0, 1 - pow(v, S.breed === 'british' ? 3 : 7)));
      const w = (0.582 - 0.411 * pow(v, 1.32)) * tip * smooth(0.01, 0.33, v);
      const dx = sin(a),
        front = cos(a),
        x = sign * (lean * v - 0.083 * (1 - v) + 0.025 * sin(PI * v)) + dx * w;
      let y = -0.376 + 1.492 * v - 0.142 * dx * sign * (1 - v);
      const hollow = smooth(0.52, 0.86, front) * smooth(0.27, 0.51, v) * smooth(0.937, 0.76, v);
      let z = (0.427 - 0.262 * v) * front * tip * smooth(0.01, 0.34, v) - 0.151 * hollow + 0.082 * (1 - v);
      let color = mix(cocoa, seal, smooth(0.0, 0.69, v) * 0.79 + 0.184);
      color = mul(color, 1 - 0.18 * smooth(0.31, 0.7, v));
      let lining = mix(mul(cocoa, 0.79), pink, 0.95 * smooth(0.33, 0.78, front) * smooth(0.296, 0.658, v));
      lining = mix(lining, ivory, 0.34 * gauss((dx + sign * 0.32) / 0.4, (v - 0.59) / 0.196));
      color = mix(
        color,
        lining,
        smooth(0.628, 0.85, front) * smooth(0.32, 0.485, v) * smooth(0.884, 0.739, v)
      );
      return [
        x,
        y,
        z,
        mul(color, 1 - 0.26 * gauss((dx + 0.21 * sign) / 0.68, (v - 0.4) / 0.18) * smooth(-0.01, 0.61, front))
      ];
    });
    const coat = fur(
      shell,
      13100,
      0.041,
      (p, n, d) => {
        d.set(0.42 * sign, 1, -0.03);
        return n.z > 0.74 ? 0.52 : 1.21;
      },
      0.008
    );
    contacts.push({ coat, ear });
    for (let i = 0; i < 10; i++) {
      const u = rand(),
        h = 0.093 + u * 0.288,
        x = sign * (lean * 0.46 - 0.12 * u + rnd() * 0.087),
        z = 0.176 + 0.092 * u;
      tube(
        ear,
        [
          [x, h - 0.075, z],
          [x + 0.067 * sign, h + 0.056, z - 0.037],
          [x + sign * (0.116 + 0.166 * rand()), h + 0.116 + 0.164 * rand(), z - 0.12]
        ],
        (t) => 0.0058 * (1 - t * t) + 0.00016,
        (p, t) => mix(sand, ivory, t * 0.88),
        velvet,
        8,
        4
      );
    }
  }
  // Curved eye discs follow the face while the lid contours move. Iris fibers and
  // reflections are procedural, so the iris stays crisp even at close range.
  const look = { value: new T.Vector2(0, 0) },
    openness = { value: 1 },
    pupilSize = { value: 0 },
    aperture = { value: 1 },
    joy = { value: 0 };
  const eyeMat = shader(
    `
varying vec2 xy;void main(){xy=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`,
    `
varying vec2 xy;uniform vec2 gaze;uniform vec3 deep,mid,tip;uniform float opened,curious,smile,aperture;
float spot(vec2 xy,vec2 c,vec2 r,float soft){return 1.-smoothstep(1.-soft,1.+soft,length((xy-c)/r));}
void main(){
 vec2 q=xy;float b=length(xy);
 q.y*=opened;
 vec2 p=q-gaze;
 p.x*=1.017;p.y*=.977;
 float r=length(p),phi=atan(p.y,p.x);
 float flecks=sin(phi*71.+r*4.)*.28+sin(phi*131.-r*7.)*.2+cos(phi*171.)*.2+cos(phi*39.+cos(phi*31.)*2.+r*11.)*.32;
 float light=clamp(.45-.67*p.y+.07*p.x,0.,1.);
 vec3 iris=mix(deep,mid,smoothstep(.06,.88,light));
 iris=mix(iris,tip,smoothstep(.75,1.,light)*.95);
 iris+=vec3(.152,.172,.141)*(flecks*.79+.21)*(.22+light)*smoothstep(.44,.67,r);
 iris+=vec3(.045,.075,.096)*exp(-110.*(r-.71)*(r-.71));
 iris=mix(iris,vec3(.052,.082,.159),smoothstep(.804,.966,r));
 vec3 pupil=mix(vec3(.026,.026,.058),vec3(.065,.099,.194),smoothstep(.1,.85,p.y));
 pupil+=vec3(.027,.051,.09)*smoothstep(.21,.63,-p.y);
 float size=1.+.123*curious-.039*smile;
 iris=mix(iris,mix(mid,tip,.61),.28*smoothstep(.52,.912,light));
 vec2 axis = p*vec2(1.07/aperture,.975)/size;
 float edge = length(axis) + .245*(1.-min(1.,aperture))*abs(axis.x*axis.y);
 float aa = clamp(fwidth(edge)*.53,.018,.26);
 vec3 c=mix(pupil,iris,smoothstep(.665-aa,.665+aa,edge));
 c=mix(c,vec3(.066,.033,.049),smoothstep(.871-.045*xy.y,.951-.037*xy.y,b));
 c*=1.-.49*smoothstep(.35,.9,xy.y);
 c+=vec3(.115,.169,.23)*spot(q,vec2(-.127,.491),vec2(.722,.34),.48);
 c+=vec3(.163,.19,.175)*spot(q,vec2(.09,-.721),vec2(.361,.063),.867);
 c+=vec3(.224,.277,.31)*spot(q,vec2(-.317,.401),vec2(.287,.285),.68);
 c=mix(c,vec3(1.,.996,.977),spot(q,vec2(-.322,.401),vec2(.168,.18),.067));
 c=mix(c,vec3(1.),spot(q,vec2(-.052,.594),vec2(.059,.063),.149));
 c=mix(c,vec3(.941,1.,1.),spot(q,vec2(.396,-.364),vec2(.08,.087),.137));
 c=mix(vec3(.074,.037,.054),c,smoothstep(.1,.38,opened));
 gl_FragColor=vec4(c,1.);
}`,
    {
      deep: { value: rgb(S.iris[0]) },
      mid: { value: rgb(S.iris[1]) },
      tip: { value: rgb(S.iris[2]) },
      gaze: look,
      opened: openness,
      aperture,
      curious: pupilSize,
      smile: joy
    },
    { side: T.DoubleSide }
  );
  const eyeUpdates = [];
  for (const s of [-1, 1]) {
    const material = s < 0 ? eyeMat : eyeMat.clone();
    material.uniforms = { ...eyeMat.uniforms, opened: { value: 1 } };
    const eye = grid(head, 57, 15, (u, v) => [cos(TAU * u) * v, sin(TAU * u) * v, 0, seal], material, true);
    eye.frustumCulled = false;
    const { position: pos, uv } = eye.geometry.attributes;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), pos.getY(i));
    eyeUpdates.push((o, smile) => {
      material.uniforms.opened.value = o;
      for (let i = 0; i < pos.count; i++) {
        const a = uv.getX(i),
          b = uv.getY(i),
          r2 = a * a + b * b;
        const x = s * eyeX + a * eyeW,
          y =
            eyeY +
            (tilt * o - 0.024 * (1 - o)) * a * s +
            b * (0.016 + (eyeH - 0.016) * o) * (1 - almond * a * a) +
            (1 - o) * ((0.12 * smile - 0.071) * (1 - a * a) - 0.008);
        // A smooth corneal cap rounds off the profile. The lid returns
        // to the socket all around its rim, even during a half blink.
        const dome = S.dog
          ? (0.011 + 0.098 * o) * max(0, 1 - r2)
          : (0.015 + 0.122 * o) * pow(max(0, 1 - r2), 0.75);
        const z = faceZ(x, y) + 0.016 + dome;
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
      eye.geometry.computeBoundingSphere();
    });
  }
  let lastOpen = -1,
    lastSmile = -1,
    lastWink = 0;
  function setEyes(o, h, wink = 0) {
    if (abs(lastOpen - o) < 0.0006 && abs(lastSmile - h) < 0.002 && abs(lastWink - wink) < 0.001) return;
    lastOpen = o;
    lastSmile = h;
    lastWink = wink;
    eyeUpdates[0](o * (1 - wink), h);
    eyeUpdates[1](o * (1 - 0.042 * wink), h);
  }
  setEyes(1, 0);

  // The nose sits just inside the muzzle. Its rim follows the same face
  // as the mouth, including at the sides of the nose.
  const nose = oval(
    head,
    0,
    -0.285,
    0,
    S.dog ? 0.164 : 0.103,
    S.dog ? 0.097 : 0.066,
    S.dog ? 0.099 : 0.052,
    (q) => mix(rgb(S.nose[0]), rgb(S.nose[1]), smooth(-0.006, 0.076, q.y)),
    smoothMat,
    64,
    36,
    (q) => {
      q.x *= 1 + q.y * (S.dog ? 3 : 6.4);
      q.z += faceZ(q.x, q.y - 0.285) + 0.001;
    }
  );
  oval(
    head,
    -0.024,
    -0.255,
    faceZ(-0.024, -0.255) + (S.dog ? 0.101 : 0.052),
    0.027,
    0.007,
    0.004,
    0xf7aba0,
    smoothMat,
    20,
    12
  ).rotation.x = 0.286;
  if (S.dog)
    for (const side of [-1, 1]) {
      const x = 0.083 * side;
      const nostril = oval(
        head,
        x,
        -0.293,
        faceZ(x, -0.293) + 0.084,
        0.031,
        0.017,
        0.012,
        0x1a101d,
        velvet,
        20,
        14
      );
      nostril.rotation.z = side * 0.26;
      nostril.rotation.y = side * 0.55;
    }
  const oral = makeMouth(head, studio, faceZ);
  function inkPath(points, r, col, off = 0.012) {
    return tube(
      head,
      points.map(([x, y]) => [x, y, faceZ(x, y) + off]),
      r,
      col,
      velvet,
      26,
      8
    );
  }
  if (!S.dog)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const x = 0.773 + 0.055 * i;
        inkPath(
          [
            [x * s - 0.012, -0.363],
            [x * s, -0.341],
            [x * s + 0.015, -0.32]
          ],
          (u) => 0.0057 * sin(u * PI) + 0.0005,
          0xffc09c,
          0.023
        );
        const y = -0.409 - 0.055 * i,
          a = i * 0.5,
          root = 0.35 + 0.017 * i,
          z = faceZ(root, y),
          b = 0.032 - 0.15 * a;
        const end = [s * (1.524 - a * 0.144), y + 1.24 * b - 0.109 * a, z - 0.287];
        const whisker = group(head);
        whiskerTips.push({ end, whisker, root: s * root });
        tube(
          whisker,
          [
            [s * root, y, z - 0.006],
            [0.674 * s, y + 0.44 * b, z - 0.053],
            [1.042 * s, y + b, z - 0.158],
            end
          ],
          (u) => 0.0066 * (1 - 0.84 * u),
          (p, t) => mix(rgb(0xbb8765), ivory, smooth(0.025, 0.416, t)),
          velvet,
          36,
          6
        );
      }
    }

  // Brow arcs move with the skull; their inner ends lift separately for a pleading look.
  const brows = [-1, 1].map((s) => {
    const pivot = group(head, s * eyeX, eyeY + eyeH + 0.112, faceZ(eyeX, eyeY + eyeH + 0.112) + 0.023);
    tube(
      pivot,
      [
        [-s * 0.152, -0.012, 0.049],
        [0, 0.028, 0.013],
        [s * 0.14, -0.018, -0.081]
      ],
      (u) => 0.022 * sin(PI * u) + 0.001,
      S.dog ? 0x563125 : 0x492d39,
      velvet,
      16,
      6
    );
    return pivot;
  });
  function express(p) {
    look.value.set(p.gazeX, p.gazeY);
    pupilSize.value = p.pupil;
    aperture.value = p.aperture ?? 1;
    joy.value = p.smile;
    setEyes(clamp(p.eyes), p.smile, clamp(p.wink));
    moodCurve.value = p.corners;
    oral.update(p);
    const noseTick = p.snuffle || 0;
    nose.scale.x = 1 + noseTick * 0.048;
    nose.position.y = -0.285 + noseTick * 0.009;
    for (const { whisker, root } of whiskerTips) {
      // Fold the whiskers against the down-facing cheek, not under its weight.
      const press = smooth(0, 0.71, -Math.sin(p.flip) * Math.sign(root)) * Math.max(p.sleep,p.lie);
      whisker.scale.x = 1 - 0.51 * press;
      whisker.position.x = root * (1 - whisker.scale.x);
      whisker.rotation.z = 0.024 * noseTick * Math.sign(root);
    }
    for (let i = 0; i < 2; i++) {
      const b = brows[i],
        s = i === 0 ? -1 : 1;
      b.visible = abs(p.brow) > 0.025;
      b.scale.setScalar(min(1, abs(p.brow) * 1.85));
      b.rotation.z = -s * p.brow * 0.55;
      b.position.y = eyeY + eyeH + 0.108 + 0.033 * p.brow + (i === 0 ? p.ask : 0) * 0.061;
    }
  }
  // Only used during a roll. Sample coat tips on the actual curved surfaces:
  // a box around a pointed ear would lift the animal before the tip touches.
  const skullMatrix = new T.Matrix4(),
    earMatrix = new T.Matrix4();
  function supportHeight(pivot) {
    head.updateMatrix();
    skullMatrix.makeRotationFromQuaternion(pivot).multiply(head.matrix);
    let bottom = Infinity;
    function include(x, y, z, m) {
      bottom = min(bottom, x * m[1] + y * m[5] + z * m[9] + m[13]);
    }
    for (const { coat, ear } of contacts) {
      if (ear) {
        ear.updateMatrix();
        earMatrix.multiplyMatrices(skullMatrix, ear.matrix);
      }
      const m = ear ? earMatrix.elements : skullMatrix.elements;
      // Each strand is a triangle, with the tip stored last.
      const pos = coat.geometry.attributes.position.array;
      for (let i = 6; i < pos.length; i += 9 * 5) include(pos[i], pos[i + 1], pos[i + 2], m);
    }
    for (const { end, whisker } of whiskerTips) {
      whisker.updateMatrix();
      earMatrix.multiplyMatrices(skullMatrix, whisker.matrix);
      include(...end, earMatrix.elements);
    }
    return -bottom;
  }
  // The raised paw follows the same surface used by the tongue.
  return {
    ears,
    earTilt,
    express,
    supportHeight,
    skull,
    nose,
    oral,
    tongue: oral.tongue,
    faceZ,
    browL: brows[0],
    browR: brows[1],
    aperture,
    noseTip: V(0, -0.285, faceZ(0, -0.285) + (S.dog ? 0.099 : 0.052)),
    lip: oral.lip,
    contact: oral.contact
  };
}
