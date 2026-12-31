import * as T from '../three.js';
import { V, PI, TAU, sq, gauss, smooth, spow } from '../math.js';
import { makeStudio, devonCurl } from './surface.js';
import { makeFace } from './face.js';
import { makeBack, fitTailToSeat } from './back.js';
import { catalog } from '../catalog.js';
import { trimHair } from './trimmings.js';
import { pearlNecklace } from './pearls.js';
import { newPendant, adornPendant } from './jewels.js';

const { sqrt, cos, sin, min, max, abs } = Math;

// Head scales and elevation, facial section, ear and eye shapes come from each sculpt.
// Build dimensions: barrel width, spine length, leg length, paw width, tail thickness.
export function createCompanion({geometry, ...S}) {
  S.outfit=catalog.outfit(S.breed,S.outfit);
  S.charm=S.outfit.neck;
  S.hasBell=S.charm==='bell';
  const dye=parseInt(S.outfit.color.slice(1),16);
  const tint=channel=>Math.round(255*.38+.62*(channel&255));
  S.band=[dye,(tint(dye>>16)<<16)|(tint(dye>>8)<<8)|tint(dye)];
  const studio = makeStudio(S,geometry);
  const {
    group,
    mesh,
    oval,
    tube,
    ring,
    grid,
    fur,
    shader,
    paint,
    surfaceMat,
    rgb,
    mul,
    mix,
    velvet,
    smoothMat,
    fabric,
    gold,
    ivory,
    sand,
    cream,
    seal
  } = studio;
  const root = new T.Group(),
    kit = group(root),
    body = group(kit),
    head = group(kit);
  const face = makeFace(head, studio);
  const ornament=trimHair(studio,head,face);
  const [, , , pawWidth, tailWidth] = S.build;
  const ribbon = group(body),
    wear = group(ribbon),
    charm = group(wear, 0.012, -0.031, 0.857),
    bell = group(charm, 0, -0.19, 0.028);
  function band(a, b, r, h, d) {
    const f = r + d * spow(cos(b), 0.667);
    return [f * sin(a), h * spow(sin(b), 0.685) - 0.052 * cos(a), (f + 0.015) * cos(a)];
  }
  const [neckColor, trimColor] = S.band;
  if (['bichon','ragdoll','samoyed','yorkie','collie'].includes(S.breed))wear.scale.set(1.034,1.054,1.06);
  wear.visible=S.charm!=='off';
  charm.visible=S.charm!=='plain' && wear.visible;
  const r = 0.796,
    thick = 0.052,
    ht = 0.099;
  if (S.charm!=='pearls') grid(
    wear,
    116,
    38,
    (u, v) => {
      const [x, y, z] = band(TAU * u, TAU * v, r, ht, thick);
      return [x, y, z, mix(rgb(neckColor), rgb(trimColor), 0.081 + 0.806 * smooth(-ht, ht, y))];
    },
    fabric
  );
  if(S.charm!=='pearls')for (const edge of [-1, 1]) {
    const border = Array.from({ length: 100 }, (_, i) => band((TAU * i) / 100, edge * 0.778, r, ht, thick));
    tube(wear, border, 0.012, 0xffdc90, fabric, 144, 8, true);
  }
  ring(charm, 0, -0.066, 0, 0.062, 0.012, gold);
  if (S.charm==='pearls') {
    pearlNecklace(studio,wear,bell);
  } else if (['sapphire','honey','camellia'].includes(S.charm)) {
    newPendant(studio,bell,S.charm);
  } else if (S.charm === 'bone') {
    oval(bell, 0, 0, 0, 0.188, 0.067, 0.052, 0xffe5a2, smoothMat, 32, 20);
    for (const x of [-0.144, 0.144])
      for (const y of [-0.049, 0.049]) oval(bell, x, y, 0, 0.069, 0.071, 0.059, 0xffedbd, smoothMat, 22, 12);
    bell.rotation.z = 0.128;
  } else if (S.charm === 'fish') {
    oval(bell, 0.027, 0, 0, 0.159, 0.091, 0.059, 0xffc13c, gold, 32, 18);
    oval(bell, 0.097, 0.016, 0.056, 0.019, 0.02, 0.014, 0x693622, velvet, 14, 8);
    for (const i of [-1, 1])
      oval(bell, -0.152, i * 0.035, 0, 0.047, 0.082, 0.028, 0xffbd23, gold, 22, 16).rotation.z = i * 0.664;
  } else if (S.charm === 'clover') {
    for (const x of [-0.065, 0.065])
      for (const y of [-0.065, 0.065]) oval(bell, x, y, 0.018, 0.08, 0.08, 0.048, 0xffcb55, gold, 22, 14);
    oval(bell, 0, 0, 0.065, 0.047, 0.047, 0.028, dye, smoothMat, 18, 12);
  } else if (S.charm === 'moon') {
    const curve = [];
    for (let i = 0; i < 29; i++) {
      const a = 1.19 + (4.45 * i) / 28;
      curve.push([0.136 * cos(a), 0.132 * sin(a), 0.04]);
    }
    tube(bell, curve, (t) => 0.012 + 0.068 * sin(t * PI), 0xffc42e, gold);
    oval(bell, 0.094, 0.051, 0.029, 0.051, 0.051, 0.05, 0xffe8aa, smoothMat, 20, 13);
  } else if (S.charm === 'star') {
    oval(bell, 0, 0, 0.02, 0.121, 0.121, 0.068, 0xffb53b, gold);
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5;
      oval(
        bell,
        0.105 * sin(a),
        0.105 * cos(a),
        0.02,
        0.058,
        0.088,
        0.042,
        0xffb53b,
        gold,
        22,
        16
      ).rotation.z = -a;
    }
  } else if(S.charm==='bell') {
    oval(bell, 0, 0, 0, 0.147, 0.148, 0.146, 0xffbc33, gold);
    ring(bell, 0, 0, 0, 0.146, 0.012, gold).rotation.x = PI / 2;
    oval(bell, 0, -0.056, 0.139, 0.028, 0.027, 0.013, 0x491f19, velvet, 24, 16);
    tube(
      bell,
      [
        [0, -0.066, 0.137],
        [0, -0.112, 0.107],
        [0, -0.142, 0.05],
        [0, -0.145, 0]
      ],
      0.009,
      0x5e2f1b,
      velvet,
      23,
      7
    );
    const sprig = group(wear, -0.466, -0.041, 0.645);
    sprig.visible=S.hasBell;
    sprig.rotation.y = -0.637;
    oval(sprig, 0, -0.019, 0.032, 0.109, 0.079, 0.083, dye, fabric);
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      oval(
        sprig,
        s * 0.082,
        0.029,
        0.06,
        0.117,
        0.066,
        0.032,
        i ? 0xe09659 : 0xffc475,
        velvet,
        32,
        18
      ).rotation.z = 0.59 * s;
    }
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6;
      oval(
        sprig,
        0.079 * sin(a),
        -0.056 + 0.079 * cos(a),
        0.108,
        0.044,
        0.086,
        0.041,
        0xfff5d7,
        velvet,
        30,
        17
      ).rotation.z = -a;
    }
    oval(sprig, 0, -0.056, 0.149, 0.062, 0.062, 0.037, 0xffb844, smoothMat, 32, 17);
  }
  adornPendant(studio,bell,S.charm);
  // A small enamel inlay in the moving pendant, depth-tested with the fur.
  const heartShape = new T.Shape();
  heartShape.moveTo(0,-.86);
  heartShape.bezierCurveTo(-.24,-.59,-1,-.23,-1,.32);
  heartShape.bezierCurveTo(-1,.97,-.3,1.07,0,.55);
  heartShape.bezierCurveTo(.3,1.07,1,.97,1,.32);
  heartShape.bezierCurveTo(1,-.23,.24,-.59,0,-.86);
  const heart = mesh(bell, new T.ShapeGeometry(heartShape,12),
    new T.MeshBasicMaterial({color:0xe94053,toneMapped:false}),
    S.charm==='moon' ? .085 : 0, S.charm==='bell' ? .042 : S.charm==='moon' ? .05 : .002,
    {bell:.156,pearls:.112,clover:.098,star:.124,moon:.087,fish:.063,bone:.086,
      sapphire:.112,honey:.111,camellia:.129}[S.charm]??.12);
  if(!charm.visible && ornament) {
    ornament.add(heart);
    heart.position.set(0,0,.131);
  }
  heart.visible=false;
  heart.userData.size = S.charm === 'bell' ? .068 : .057;
  heart.scale.setScalar(heart.userData.size);
  function shadow(x, y, z, rx, rz, opacity, fall) {
    const sh = mesh(
      root,
      new T.PlaneGeometry(2 * rx, 2 * rz),
      shader(
        `varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        `
 varying vec2 q;uniform float fall,alpha;
 void main(){float r=length(q);float a=1.-smoothstep(fall,1.,r);gl_FragColor=vec4(.204,.142,.145,a*alpha);}`,
        { alpha: { value: opacity }, fall: { value: fall } },
        { transparent: true, depthWrite: false, side: T.DoubleSide }
      ),
      x,
      y,
      z
    );
    sh.rotation.x = -PI / 2;
    sh.renderOrder = -1;
    return sh;
  }

  // The same moving frames drive the skin and the roots and tips of the coat.
  // Transport a normal along the centreline to prevent twists at the elbow.
  const X = V(1, 0, 0),
    up = V(0, 1, 0);
  function bendable(length0, radius, tint, count, furLength, tail = false) {
    const material = surfaceMat('HAIR'),
      frame = Array.from({ length: 21 }, () => new T.Matrix4());
    material.defines.BENT = 1;
    if (tail) material.defines.BRUSH_TAIL = 1;
    material.uniforms.frame = { value: frame };
    material.uniforms.length0 = { value: length0 };
    material.uniforms.haunch = { value: 0 };
    const surface = grid(
      kit,
      34,
      56,
      (u, t) => {
        const a = TAU * u,
          r = radius(t);
        return [r * sin(a), -t * length0, r * cos(a), tint(t, a)];
      },
      material,
      true
    );
    const hairs = fur(
      surface,
      count,
      furLength,
      (p, n, d) => {
        d.set(p.x * 0.23, -1, p.z * 0.24);
        if(S.mane && length0>3)d.set(.473*p.x,-1,.486*p.z);
        return 1;
      },
      0.0077
    );
    hairs.material = material;
    for (const part of [surface, hairs]) {
      part.frustumCulled = false;
      part.raycast = () => {};
    }
    const spline = new T.CatmullRomCurve3([]),
      path = Array.from({ length: 21 }, () => V());
    const x = V(),
      y = V(),
      z = V(),
      prev = V(),
      turn = new T.Quaternion();
    // The bind mesh is vertical in GPU memory. Use the posed spline for CPU bounds.
    const box = (surface.boundingBox = hairs.boundingBox = new T.Box3());
    const B = V(),
      C = V(),
      radii = path.map((_, i) => radius(i / 20));
    return function update(points, width = 1, depth = 1, haunch = 0) {
      if(tail&&rig.seatBack)fitTailToSeat(rig,points);
      material.uniforms.haunch.value = haunch;
      spline.points = points;
      box.makeEmpty();
      for (let i = 0; i <= 20; i++) spline.getPoint(i / 20, path[i]);
      for (let i = 0; i <= 20; i++) {
        y.subVectors(path[max(i - 1, 0)], path[min(i + 1, 20)]).normalize();
        if (i === 0) x.copy(abs(y.x) < 0.95 ? X : up);
        else x.applyQuaternion(turn.setFromUnitVectors(prev, y));
        z.crossVectors(x, y).normalize();
        x.crossVectors(y, z).normalize();
        prev.copy(y);
        // Keep the folded hindquarter and shin under one continuous coat.
        const taper = 1 + haunch * (.135 + .255 * smooth(.218,.48,i/20)) * (1 - smooth(.466,.72,i/20));
        frame[i]
          .makeBasis(x, y, z)
          .scale(B.set(width*taper, 1, depth*taper))
          .setPosition(path[i]);
        const r = radii[i] * max(width, depth) * taper + (tail?.15*studio.brush.hackles.value.y:0);
        box.expandByPoint(B.copy(path[i]).addScalar(-r));
        box.expandByPoint(C.copy(path[i]).addScalar(r));
      }
    };
  }
  const torso = oval(
    body,
    0,
    0,
    0,
    0.849,
    1,
    0.792,
    (p) => {
      const x = abs(p.x),
        bib = smooth(0.02, 0.622, p.z) * smooth(0.719, 0.07, x);
      const tint = paint.torso(p, bib);
      return mul(
        tint,
        1 - 0.134 * gauss((x - 0.48) / 0.384, (p.y + 0.391) / 0.544) - 0.123 * smooth(0.352, 0.99, p.y)
      );
    },
    velvet,
    98,
    68,
    (p) => {
      p.x *= 1 - 0.176 * p.y;
      p.z *= 1 - 0.116 * p.y;
    }
  );
  const coat = fur(torso, 63200, 0.082, (p, n, d) => {
    d.set(.45*p.x+.069*cos(p.y*21+p.z*16), -1, .28+.075*sin(p.x*7+p.y*15));
    return p.z > 0.426 ? 1.183 : 0.987;
  });
  const back = makeBack(torso, coat, surfaceMat('HAIR'), S);
  // Volume and guard hairs are distinct. The British shorthair has a
  // broad bib with dense short tips, the tabby has a much closer coat.
  const [bib,drop,depth,tuft] = {
    siamese:[.799,.593,.79,.083], british:[.808,.57,.756,.049],
    american:[.721,.556,.699,.038], orange:[.755,.523,.699,.043],
    husky:[.777,.613,.739,.066], golden:[.754,.622,.727,.091],
    calico:[.768,.53,.736,.044],tuxedo:[.717,.572,.694,.036],devon:[.683,.642,.674,.074],
    ragdoll:[.875,.706,.79,.173],bichon:[.769,.63,.756,.077],yorkie:[.699,.605,.69,.115],
    shiba:[.764,.59,.745,.059],samoyed:[.875,.693,.784,.142],collie:[.741,.67,.731,.088]
  }[S.breed];
  const devon = S.breed==='devon';
  const ripple=devon ? V() : null;
  // Shape the undercoat as well as the guard hairs. A low, irregular relief
  // keeps the white curls readable even at the lower touch-screen density.
  function wool(p){
    devonCurl(p,ripple);
    p.multiplyScalar(1+smooth(-.2,.48,p.z)*(.058*ripple.z+.019*ripple.y));
  }
  // Clearance for the folded wrist at the front of this pet's bib.
  const cuffReach = depth + .255 + tuft * 1.23;
  const bibTone=p=>mix(mix(sand,cream,.668),ivory,smooth(-.193,.459,p.z)*smooth(.987,.36,abs(p.x)));
  const chest = oval(
    body,
    0,
    0,
    0,
    bib,drop,depth,
    (p) => mul(paint.neck(p,bibTone(p)),1-.111*smooth(.07,.49,p.y)),
    velvet,
    70,
    42,
    (p) => {
      p.x *= 1 + 0.069 * p.y;
      p.z += 0.078 * gauss(p.x / 0.486, (p.y + 0.14) / 0.398);
      if(devon)wool(p);
    }
  );
  if(devon)chest.userData.fleece=true;
  fur(chest, 47800, tuft, (p, n, d) => {
    d.set(-.121*p.x+.305*sin(p.x*17+p.z*12+p.y*4),-1, .03+.164*cos(p.x*12+p.y*9));
    if(devon)return (.501+.631*smooth(.069,.565,p.z))*(1-.44*smooth(.06,-.218,p.y)*smooth(.24,.61,abs(p.x)));
    if(S.mane){
      const side=smooth(.186,.673,abs(p.x));
      d.x=1.176*p.x+.139*sin(p.y*17.2-p.x*8);
      d.y=-1.23+.096*cos(p.x*18);
      if(S.mane==='silk'){
        d.y-=.855*side+.257*p.z;
        const feather=side*smooth(.432,-.028,p.y);
        d.x-=p.x*(.244+.53*side);
        return .86+.702*side+.365*feather+.313*smooth(-.085,-.52,p.y);
      }
      return .72+.562*side+.424*smooth(-.085,-.52,p.y);
    }
    return 1 + 0.25 * smooth(0.04, 0.56, p.z);
  });
  const bodyShade = shadow(0, -0.024, 0, 1.81, 1.471, 0.31, 0.237),
    softShade = shadow(0, -0.036, 0, 2.41, 1.966, 0.196, 0.18);
  const tailShade = shadow(0, -0.015, 0, 0.954, 0.571, 0.387, 0.256);
  const tailBend = bendable(
    3.4,
    (t) =>
      tailWidth *
      (0.182 + 0.018 * t + 0.052 * sin(PI * t) + 0.064 * (1 - smooth(0.038, 0.352, t))) *
      sqrt(max(0, 1 - sq(max(0, (t - 0.919) / 0.081)))),
    paint.tail,
    S.mane?38200:21800,
    S.mane==='silk'?.174:S.mane?.136:.075, true
  );
  // The throat sits inside the bib. Without a band it follows the same
  // colouring and outward comb as the chest, including when looking up.
  const bare=!wear.visible;
  const throatFur=devon?.064:bare?Math.min(tuft*1.09,.121):.033;
  const ruff = oval(
    ribbon,
    0,
    0.035,
    0,
    bare ? Math.min(.72,bib*.86) : .818,
    devon ? .663 : .611,
    bare ? depth*.866 : .789,
    (p) => mul(paint.neck(p,bibTone(p),!bare),1-.1*smooth(-.09,.41,p.y)),
    velvet,
    66,
    38,
    p=>{
      p.x*=1+(S.mane?.298:.164)*smooth(.087,.342,p.y);
      if(devon)wool(p);
    }
  );
  if(devon)ruff.userData.fleece=true;
  fur(ruff, devon ? 26800 : bare ? 19200 : 11200, throatFur, (p,n,d) => {
    const back = smooth(-.065,-.6,p.z);
    d.x = p.x * .32 * back;
    d.z = -.36 * back;
    if(devon)return .73+.416*smooth(.02,.534,p.z);
    const side=smooth(.17,.626,abs(p.x));
    d.set((S.mane?1.24:.34)*p.x+.17*sin(17*p.x+12*p.z+4*p.y),-1,.075+.155*cos(p.x*12+p.y*9)-.42*back);
    if(bare)return (.79+.439*smooth(-.09,.489,p.z)+(S.mane?.48:.052)*side)*(1-.25*smooth(.28,.614,p.y));
    return 1+1.66*back+1.56*smooth(.099,.407,p.y);
  });
  // Only surfaces that touch the collar share its transform. Its local
  // matrix remains correct during a camera move, a handoff or a visit.
  {
    const pile=surfaceMat('HAIR');
    const chinSpace={value:new T.Matrix4()},chinWorld={value:head.matrixWorld};
    pile.defines.BIB=1;
    Object.assign(pile.uniforms,{chinSpace,chinWorld});
    for(const source of [chest,ruff]){
      source.material=pile;
      for(const layer of source.children)if(layer.userData.fur)layer.material=pile;
    }
    const bandSpace={value:new T.Matrix4()},bandWorld={value:wear.matrixWorld};
    if(wear.visible)for(const mat of [pile,torso.material]){
      mat.defines.COLLAR=1;
      Object.assign(mat.uniforms,{bandSpace,bandWorld});
    }
    // The coat and its hair layers draw in several passes. Recompute an
    // inverse only when that transform changed, including mirrored views.
    const previousHead=new T.Matrix4(),previousBand=new T.Matrix4();
    const project=()=>{
      if(!previousHead.equals(head.matrixWorld)){
        chinSpace.value.copy(previousHead.copy(head.matrixWorld)).invert();
      }
      if(wear.visible&&!previousBand.equals(wear.matrixWorld)){
        bandSpace.value.copy(previousBand.copy(wear.matrixWorld)).invert();
      }
    };
    for(const source of wear.visible?[chest,ruff,torso]:[chest,ruff]) {
      source.onBeforeRender=project;
      for(const layer of source.children)layer.onBeforeRender=project;
    }
  }
  const [palm,toePad] = {
    siamese:[0x5b383c,0x795058],british:[0xd87b79,0xf79b94],orange:[0xda7875,0xf69b94],
    american:[0x954f58,0xd17a80],calico:[0xf4879b,0xffadb9],tuxedo:[0x322328,0x533940],
    devon:[0x964f5c,0xe78e93],ragdoll:[0xe18890,0xf8a7ae],bichon:[0x51393a,0x704b47],
    yorkie:[0x6f4f50,0x845658],golden:[0x5b3930,0x7b5147],shiba:[0x443239,0x574046]
  }[S.breed] || [0x392e36,0x53404a];
  const legs = [];
  for (const front of [true, false])
    for (const s of [-1, 1]) {
      const bend = bendable(
        front ? 1.54 : 1.87,
        (t) => {
          const cap = sqrt(max(0, 1 - sq(max(0, 1 - t / 0.234)) - sq(max(0, (t - 0.873) / 0.127))));
          return (
            pawWidth *
            cap *
            (front
              ? 0.305 - 0.109 * t + 0.016 * gauss((t - 0.47) / 0.117, 0)
              : 0.189 + 0.107 * (1 - smooth(0.24, 0.645, t)) + 0.056 * gauss((t - 0.262) / 0.185, 0))
          );
        },
        (t, a) => {
          return mul(
            paint.leg(t, a, front, s),
            1 - 0.045 * gauss((t - 0.488) / 0.113, 0) - 0.084 * smooth(0.788, 1, t)
          );
        },
        front ? 14300 : 15700,
        S.mane?.063:S.breed==='yorkie'?.066:.041
      );
      const foot = group(kit),
        pads = group(foot);
      const toes = oval(
        foot,
        0,
        0,
        0,
        front ? 0.311 : 0.289,
        0.207,
        front ? 0.36 : 0.379,
        (p, a, b) => {
          const grooves = gauss((abs(a) - 0.36) / 0.061, (b - 0.066) / 0.842);
          const c = paint.paw(p, front, s);
          return mul(mix(c, mul(seal, 0.65), 0.613 * grooves), 0.681 + 0.319 * smooth(-0.19, -0.014, p.y));
        },
        velvet,
        88,
        42,
        (p, a, b) => {
          const g = gauss((abs(a) - 0.356) / 0.071, (b - 0.08) / 0.995);
          p.z -= 0.037 * g;
          p.y -= 0.024 * g * smooth(-0.084, 0.184, p.y);
          if (p.y < 0) p.y *= 0.841;
        }
      );
      foot.scale.set(pawWidth, 1, pawWidth);
      fur(
        toes,
        6040,
        S.mane?.047:S.breed==='yorkie'?.059:.028,
        (p, n, d) => {
          d.set(0.4 * p.x, -0.59, 0.9);
          return 0.88;
        },
        0.0068
      );
      oval(pads, 0, -0.158, -0.046, 0.139, 0.037, 0.118, palm, velvet, 32, 16, (p) => {
        p.z -= 0.022 * cos(p.x * 31) * smooth(0.0, 0.091, -p.z);
      });
      for (let i = -1.5; i <= 1.5; i++)
        oval(
          pads,
          i * 0.111,
          -0.147 + 0.024 * abs(i),
          0.208 - 0.073 * abs(i),
          0.053,
          0.039,
          0.066,
          S.breed==='tuxedo' && s>0 && i===.5 ? 0xf29ba1 : toePad,
          velvet,
          20,
          12
        );
      // The tips are tucked beneath the fur except on the pulling half of
      // a scratch stroke. All three follow the same wrist transform.
      const tips = front && !S.dog ? group(foot) : null;
      if (tips) {
        tips.visible = false;
        for (let toe = -1; toe <= 1; toe++) {
          const tip = oval(
            tips,
            0.146 * toe,
            -0.086,
            0.318 - 0.043 * Math.abs(toe),
            0.029,
            0.034,
            0.108,
            0xffebce,
            velvet,
            16,
            10,
            (q) => {
              const u = smooth(-0.078, 0.105, q.z);
              q.x *= 1 - 0.73 * u;
              q.y = q.y * (1 - 0.58 * u) - 0.052 * u * u;
            }
          );
          tip.rotation.y = 0.165 * toe;
        }
      }
      const thigh = front
        ? null
        : oval(
            kit,
            0,
            0,
            0,
            0.43,
            0.543,
            0.578,
            (p) => {
              // Continue the coat from the flank down into the bent leg.
              const flank = paint.torso(V(p.x + 0.429 * s, -0.56 + p.z * 0.53, 0.178 - p.y), 0);
              const lower = paint.leg(0.535 - 0.164 * p.y, 0, false, s);
              const base=mix(sand,lower,.47);
              return mul(
                mix(base, flank, smooth(-0.343, 0.214, p.y)),
                0.84 + 0.16 * smooth(-0.5, -0.156, p.y)
              );
            },
            velvet,
            64,
            44,
            (p) => {
              p.x *= 1 + 0.271 * p.y;
              p.x -= 0.106 * s * smooth(0.018, 0.484, p.y);
              p.z *= 1 + 0.433 * p.y;
              p.z -= p.y * 0.212;
            }
          );
      if (thigh)
        fur(thigh, 11500, 0.049, (p, n, d) => {
          d.set(-0.136 * s, -1, -0.416);
          return 1 + 0.368 * smooth(-0.15, 0.288, p.y);
        });
      legs.push({
        s,
        front,
        base: V(),
        joint: V(),
        wrist: V(),
        bend,
        foot,
        pads,
        tips,
        thigh,
        shade: shadow(0, -0.008, 0, 0.487, 0.561, 0.61, 0.217),
        hipShade: front ? null : shadow(0, -0.014, 0, 0.699, 0.862, 0.493, 0.27)
      });
    }
  const rig = {
    root,
    kit,
    body,
    head,
    torso,
    back,
    chest,
    cuffReach,
    ribbon,
    wear,ornament,
    charm,
    bell,
    heart,
    legs,
    tailBend,
    tail: Array.from({ length: 8 }, () => V()),
    bodyShade,
    tailShade,
    softShade,
    face,
    S,
    gleam: studio.gleam,
    throat: studio.throat,
    brush:studio.brush,
    dark: studio.dark
  };
  return { group: root, rig, breed: S.breed, species: S.dog ? 'dog' : 'cat' };
}
