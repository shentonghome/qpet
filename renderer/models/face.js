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
    ivory,cream,
    cocoa,
    sand,
    pink,
    moodCurve
  } = studio;
  const [eyeX, eyeY, eyeW, eyeH, tilt, almond] = S.eye;
  const [power, pear, cheek, depth, muzzle] = S.shape;
  const silk=S.mane==='silk';
  const [fw, fh, fd] = S.head;
  const [earBase=.48, tipPower=S.breed==='british'?3:7, earSpan=1]=S.earShape||[];
  const [noseWidth=.164,noseHeight=.097,noseDepth=.099]=S.dogFace||[];
  head.scale.set(fw, fh, fd);
  function radius(y) {
    const q = clamp(y / 1.04, -1, 1),
      f = pow(max(0, 1 - pow(abs(q), power)), 1 / power);
    const jowl = cheek * exp(-sq((q + 0.295) * 3.41)),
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
        muzzle * gauss(x / (S.dogFace ? .498 : S.drop ? 0.476 : 0.444), (y + (S.dogFace?.409:.462)) / 0.372) +
        (S.dogFace ? .074*gauss(x/.243,(y+.131)/.275)+.061*gauss((ax-.252)/.211,(y+.45)/.18) : 0) +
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
    // Keep a short eye-to-nose distance. Fold the bridge into the muzzle
    // and keep the sides of the orbital rim back from the whisker pads.
    const orbit = sq((ax-eyeX)/eyeW) + sq((y-eyeY)/eyeH);
    const pad = .059 * gauss((ax-.162)/.178,(y+.406)/.149);
    const bridge = .045 * gauss(x/.181,(y+.165)/.245)
      + .054 * gauss(x/.169,(y+.268)/.147);
    const jaw = .043 * gauss(x/.393,(y+.644)/.209);
    const snout = muzzle*(.146*gauss(x/.45,(y+.46)/.33) + pad + bridge + jaw);
    return snout*(.59+.41*smooth(.89,2.11,orbit))
      + .044 * gauss((ax-.754)/.367,(y+.307)/.256)
      + .027 * gauss((ax-.418)/.369,(y-.264)/.122)
      - .082 * exp(-.802*orbit);
  }
  function faceZ(x, y) {
    const [rx, rz] = radius(y),
      f = sqrt(max(0, 1 - sq(x / max(0.0001, rx))));
    return rz * f + relief(x, y) * smooth(0.02, 0.36, f);
  }
  const skull = grid(head, 220, 144, (u, v) => {
    const a = (u - 0.5) * TAU,
      y = 1.04 * sin((v - 0.5) * PI),
      [rx, rz] = radius(y),
      x = rx * sin(a),
      z = rz * cos(a) + relief(x, y) * smooth(0.02, 0.36, cos(a));
    return [x, y, z, paint.face(x, y, z)];
  });
  // Fade out periodic curls behind the ears. Individual fibres retain their random
  // length, tint and direction, even where no tuft pattern is applied.
  const headTufts = root => smooth(-.526, -.074, root.z);
  const facialCoat = fur(
    skull,
    147000,
    0.069,
    (p, n, d) => {
      const x=abs(p.x), f=smooth(.04,.833,p.z);
      const cheek=gauss((x-1.079)/.458,(p.y+.234)/.622);
      const wave=headTufts(p)*(.106*sin(12*p.y+15*p.x+p.z*3)+.069*cos(29*p.y+6*p.x));
      // The kitten has a smooth oval of soft down, brushed back into the neck.
      d.set(
        p.x*(.786+.964*f) + wave,
        -.589+f*(smooth(-.253,.417,p.y)*1.77-.204) + wave-.135*cheek,
        -.594-.298*cheek
      );
      const eyes=gauss((x-eyeX)/eyeW,(p.y-eyeY)/eyeH);
      const muzzle=gauss(x/.477,(p.y+.401)/.239);
      const softness=1-f*clamp(max(1.88*eyes,1.279*muzzle),0,.969);
      if(S.mane) {
        const side=smooth(.586,1.103,x)*smooth(.763,.269,p.y);
        const cape=smooth(-.145,-.827,p.y)*smooth(1.032,.642,p.z);
        const fall=silk?1.49:.846;
        d.set(p.x*(.56+side*.414),-.98*fall+.326*wave+.2*side, -.242-.351*p.z);
        const fringe=smooth(.281,.937,p.y);
        d.y+=fringe*1.762;
        if(silk){
          // The veil over the neck falls below the cheekbone. Keep long
          // fibres behind the whisker pads and away from the eyelids.
          const veil=smooth(.12,-.58,p.y)*smooth(.46,.97,x)*smooth(-.92,-.39,p.z);
          d.x+=.153*veil*p.x;
          d.y-=.394*veil;
          d.z+=.413*veil;
          return softness*(.713+fall*(.609*side+.578*cape)+1.469*veil+.155*fringe);
        }
        return softness*(.794+fall*(.862*side+.708*cape)+.138*fringe);
      }
      if(S.breed==='yorkie'){
        d.set(.529*p.x,-1,.062);
        return softness*(.729+.556*cheek);
      }
      return softness*(.95-f*.392+.294*cheek);
    },
    0.0086,
    headTufts
  );
  skull.material = facialCoat.material = surfaceMat('HAIR');
  skull.material.defines.MUZZLE = 1;
  if(S.dogFace)skull.material.defines.DOG_LIP=1;
  skull.material.extensions.derivatives = true;
  // A small lock of curved strands. The roots fill a volume, not a flat card.
  function lock(parent,curve,r0,base,light,count,spread=.45) {
    const geometry=new T.BufferGeometry();
    const vertices=[],colors=[],normals=[],indices=[];
    const path=new T.CubicBezierCurve3(...curve.map(p=>V(...p)));
    const tangent=path.getTangent(.47);
    const front=V(0,0,1),lateral=V().crossVectors(front,tangent).normalize();
    const pt=V(),t=V(),n=V(),width=V(),face=V(),jitter=V(),edge=V();
    for(let i=0;i<count;i++){
      const theta=TAU*rand(),r=sqrt(rand()),u=cos(theta)*r,v=sin(theta)*r;
      const length=clamp(.993-.277*r*r+.212*rnd(),.49,1.129);
      const shaft=.00082+.00161*rand(),tone=.936+rand()*.103;
      const offset=vertices.length/3;
      jitter.set(rnd(),rnd(),rnd()).normalize();
      for(let k=0;k<=6;k++){
        const a=k/6,b=a*length;
        path.getPoint(b,pt);path.getTangent(b,t);
        const radius=r0*(1.033-.839*pow(b,1.35));
        pt.addScaledVector(lateral,radius*u).addScaledVector(front,radius*v*spread)
          .addScaledVector(jitter,a*.058);
        face.copy(front).multiplyScalar(.849+v*.452).addScaledVector(lateral,u*.585).normalize();
        n.copy(face).addScaledVector(t,.312).addScaledVector(jitter,.082).normalize();
        width.crossVectors(face,t).normalize().multiplyScalar(shaft*(1-.983*a*a));
        const col=mul(mix(base,light,clamp(.093+.722*a+v*.148)),tone*(1-.063*r*r));
        for(const s of [-1,1]){
          edge.copy(pt).addScaledVector(width,s);
          vertices.push(edge.x,edge.y,edge.z);
          colors.push(...col);normals.push(n.x,n.y,n.z);
        }
        if(k){const j=offset+2*k;indices.push(j-2,j-1,j,j,j-1,j+1);}
      }
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geometry.setAttribute('tint',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);
    const tuft=new T.Mesh(geometry,velvet);
    tuft.userData.fur=true;
    parent.add(tuft);
  }
  const ears = [],
    contacts = [{ coat: facialCoat }],
    whiskerTips = [];
  const [earW, earH, earX, lean, earZ, earTilt] = S.ear;
  for (const sign of [-1, 1]) {
    const ear = group(head, sign * earX, earBase, -0.133);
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
        tip = sqrt(max(0, 1 - pow(v,tipPower)));
      const taper = S.mane ? .337 : S.breed==='devon' ? .389 : .447;
      const w = (0.581 - taper * pow(v, 1.21)) * earSpan * tip * smooth(0.01, 0.33, v);
      const dx = sin(a),
        front = cos(a),
        x = sign * (lean * v - 0.083 * (1 - v) + 0.025 * sin(PI * v)) + dx * w;
      let y = -0.376 + 1.492 * v - 0.142 * dx * sign * (1 - v);
      const hollow = smooth(0.52, 0.86, front) * smooth(0.27, 0.51, v) * smooth(0.937, 0.76, v);
      let z = (0.427 - 0.262 * v) * front * tip * smooth(0.01, 0.34, v) - 0.145 * hollow + 0.082 * (1 - v);
      if(S.breed==='collie'){
        const fold=smooth(.571,.966,v)*(sign<0?.787:.384);
        y-=.412*fold;z+=.31*fold;
      }
      let color = mix(cocoa, seal, smooth(0.0, 0.69, v) * 0.79 + 0.184);
      if(S.breed==='calico'){
        color=mix(sand,rgb(sign<0?0xe7ae61:0xa37753),.12+.4*v);
        if(sign>0)color=mix(color,cocoa,.45*smooth(.22,-.71,front));
      }
      if(silk)color=mix(sand,seal,.184+.816*smooth(.146,.814,v));
      if(S.breed==='samoyed')color=mix(ivory,sand,.45*v);
      if(S.breed==='devon')color=mix(cocoa,seal,.591+.357*v);
      if(S.breed==='yorkie')color=mix(sand,cocoa,.289*v);
      if(S.breed==='shiba')color=mix(sand,cocoa,.636*v);
      color = mul(color, 1 - 0.108 * smooth(0.31, 0.7, v));
      let lining = mix(mul(cocoa, 0.766), pink, 0.818 * smooth(0.34, 0.858, front) * smooth(0.347, 0.679, v));
      if(S.mane==='snow')lining=mix(lining,ivory,.607);
      if(silk)lining=mix(lining,ivory,.339);
      if(S.breed==='devon')lining=mix(lining,pink,.49);
      lining = mix(lining, ivory, 0.298 * gauss((dx + sign * 0.32) / 0.4, (v - 0.59) / 0.196));
      color = mix(
        color,
        lining,
        smooth(0.628, 0.85, front) * smooth(0.32, 0.485, v) * smooth(0.915, 0.748, v)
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
      16600,
      0.046,
      (p, n, d) => {
        d.set(0.42 * sign, 1, -0.03);
        if(S.mane)return n.z>.74?1.05:1.721;
        return n.z > 0.74 ? 0.49 : 1.06;
      },
      0.008
    );
    contacts.push({ coat, ear });
    const fan=rows=>rows.map(([x,y,z])=>[sign*x,y,z]);
    const tips=silk?[[.361,.56,.224],[.201,.67,.173],[.456,.388,.232]]:[[.303,.468,.214],[.152,.507,.221],[.33,.373,.217]];
    const light=silk?ivory:cream;
    lock(ear,fan([[-.012,.094,.142],[.061,.299,.267],[.177,.444,.276],tips[0]]),.069,mix(cocoa,sand,silk?.78:.49),light,77);
    lock(ear,fan([[-.041,.056,.208],[.004,.276,.282],[.054,.431,.264],tips[1]]),.057,mix(cocoa,sand,silk?.69:.4),light,61);
    lock(ear,fan([[.033,.059,.157],[.08,.229,.226],[.268,.348,.244],tips[2]]),.052,mix(cocoa,sand,silk?.69:.38),light,46);
  }
  for(const ear of ears){
    const material=surfaceMat('HAIR');
    material.defines.EAR_BEND=1;
    ear.userData.bend=material.uniforms.bendEar={value:new T.Vector3()};
    ear.traverse(node=>{if(node.material===velvet)node.material=material;});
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
 iris+=vec3(.159,.181,.161)*(flecks*.58+.179)*(.22+light)*smoothstep(.44,.67,r);
 iris+=vec3(.047,.065,.081)*exp(-110.*(r-.71)*(r-.71));
 iris=mix(iris,vec3(.052,.082,.159),smoothstep(.804,.966,r));
 vec3 pupil=mix(vec3(.058,.05,.096),vec3(.116,.139,.256),smoothstep(.1,.85,p.y));
 pupil+=vec3(.043,.076,.137)*smoothstep(.18,.69,-p.y);
 float size=1.+.123*curious-.039*smile;
 iris=mix(iris,mix(mid,tip,.61),.28*smoothstep(.52,.912,light));
 vec2 axis = p*vec2(${S.dog ? '1.021' : '1.126/(.21+.79*aperture)'},1.021)/size;
 float edge = length(axis) + .245*(1.-min(1.,aperture))*abs(axis.x*axis.y);
 float aa = clamp(fwidth(edge)*.53,.018,.26);
 vec3 c=mix(pupil,iris,smoothstep(.665-aa,.665+aa,edge));
 c=mix(c,vec3(.147,.088,.126),smoothstep(.884-.036*xy.y,.983-.051*xy.y,b));
 c*=1.-.37*smoothstep(.35,.9,xy.y);
 c+=vec3(.115,.169,.23)*spot(q,vec2(-.127,.491),vec2(.722,.34),.48);
 c+=vec3(.137,.147,.122)*spot(q,vec2(.009,-.738),vec2(.38,.056),.845);
 c+=vec3(.12,.132,.168)*spot(q,vec2(.329,-.36),vec2(.179,.162),.714);
 c+=vec3(.068,.095,.144)*spot(q,vec2(-.359,-.464),vec2(.142,.052),.541);
 c+=vec3(.224,.277,.31)*spot(q,vec2(-.317,.401),vec2(.287,.285),.68);
 c=mix(c,vec3(1.,.996,.977),spot(q,vec2(-.322,.401),vec2(.161,.167),.067));
 c=mix(c,vec3(1.),spot(q,vec2(-.052,.594),vec2(.059,.063),.149));
 c=mix(c,vec3(.941,1.,1.),spot(q,vec2(.362,-.341),vec2(.073,.076),.137));
 c=mix(c,vec3(.749,.933,1.),spot(q,vec2(.508,-.234),vec2(.029,.031),.284));
 // A dim window reflection slides across the cornea as the gaze moves.
 vec2 pane=q+vec2(-.42+.31*windowKey.x,-.222)-gaze*.32;
 float refl=(1.-smoothstep(.009,.066,max(abs(pane.x)-.103,abs(pane.y)-.154)));
 refl*=smoothstep(.008,.038,min(abs(pane.x),abs(pane.y)));
 c+=mix(vec3(.055,.092,.109),vec3(.039,.053,.082),portraitLight.y)*refl;
 c+=spot(q,vec2(.366,-.33),vec2(.202,.142),.78)*portraitLight.z*vec3(.33,.134,.029);
 c=mix(vec3(.197,.102,.128),c,smoothstep(.1,.38,opened));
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
    // Local +X is the pet's left. Keep gaze and pupil response linked.
    if(s>0 && S.leftIris){
      for (const [i,key] of ['deep','mid','tip'].entries())
        material.uniforms[key]={value:rgb(S.leftIris[i])};
    }
    const eye = grid(head, 57, 15, (u, v) => [cos(TAU * u) * v, sin(TAU * u) * v, 0, seal], material, true);
    eye.userData.cornea=true;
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
            (1 - o) * ((0.142 * smile - 0.066) * (1 - a * a) - 0.008);
        // A smooth corneal cap rounds off the profile. The lid returns
        // to the socket all around its rim, even during a half blink.
        const dome = S.dog
          ? (0.011 + 0.098 * o) * max(0, 1 - r2)
          : (0.013 + 0.106 * o) * pow(max(0, 1 - r2), 0.81);
        const z = faceZ(x, y) + 0.017 + dome;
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
    S.dog ? noseWidth : 0.101,
    S.dog ? noseHeight : 0.065,
    S.dog ? noseDepth : 0.052,
    (q) => mix(rgb(S.nose[0]), rgb(S.nose[1]), smooth(-0.006, 0.076, q.y)),
    smoothMat,
    64,
    36,
    (q) => {
      q.x *= 1 + q.y * (S.dogFace ? 1.847 : S.dog ? 3 : 6.4);
      q.z += faceZ(q.x, q.y - 0.285) + 0.001;
    }
  );
  oval(
    head,
    -0.024,
    -0.255,
    faceZ(-0.024, -0.255) + (S.dog ? noseDepth+.002 : 0.052),
    0.022,
    0.007,
    0.004,
    0xf7aba0,
    smoothMat,
    20,
    12
  ).rotation.x = 0.286;
  if (S.dog)
    for (const side of [-1, 1]) {
      const x = noseWidth*.506 * side;
      const nostril = oval(
        head,
        x,
        -0.293,
        faceZ(x, -0.293) + noseDepth*.849,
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
      if(S.breed==='devon'){
        // A pair of fine silver whiskers catch the light over the dark brow.
        for(const i of [0,1]){
          const y=.357+i*.054, x=.359+i*.026, z=faceZ(x,y);
          tube(head,[[s*x,y,z],[s*.469,y+.077,z+.027],
            [s*.651,y+.144+.023*i,z-.049],[s*(.819-.058*i),y+.122+.053*i,z-.137]],
            u=>.0038*(1-.94*u),0xb2a696,velvet,24,5);
        }
      }
      for (let i = 0; i < 3; i++) {
        const x = 0.788 + 0.054 * i;
        inkPath(
          [
            [x * s - 0.012, -0.364],
            [x * s, -0.342],
            [x * s + 0.015, -0.319]
          ],
          (u) => 0.0057 * sin(u * PI) + 0.0005,
          0xffd9ac,
          0.043
        );
        const y = -0.422 - 0.049 * i,
          a = i * 0.5,
          root = 0.35 + 0.017 * i,
          z = faceZ(root, y),
          b = 0.05 - 0.139 * a;
        const end = [s * ((silk?1.676:1.526) - a * 0.138), y + (silk?1.263:.84) * b - 0.084 * a, z - 0.321];
        const whisker = group(head);
        whiskerTips.push({ end, whisker, root: s * root });
        tube(
          whisker,
          [
            [s * root, y, z - 0.006],
            [0.674 * s, y + 0.718 * b, z - 0.031],
            [1.042 * s, y + b + .006, z - 0.137],
            end
          ],
          (u) => 0.0062 * (1 - 0.911 * u),
          (p, t) => mix(rgb(silk?0xaaa19f:0xbd8369), ivory, smooth(0.025, 0.416, t)),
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
    pupilSize.value = p.pupil + (S.breed==='devon' ? .51 : 0);
    const apertureTarget = p.aperture ?? 1;
    aperture.value = S.breed==='devon' ? .728 + .354*apertureTarget : apertureTarget;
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
  // Use the full skin for support even while the GPU has a shorter coat
  // view. A change of window size must never move a sleeping head.
  for(const part of contacts)part.skin=part.coat.geometry.attributes.position.array;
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
    for (const { coat, ear, skin } of contacts) {
      if (ear) {
        ear.updateMatrix();
        earMatrix.multiplyMatrices(skullMatrix, ear.matrix);
      }
      const m = ear ? earMatrix.elements : skullMatrix.elements;
      // Curved guard hairs have five vertices. The tip is always last.
      const pos = skin;
      const stride = (coat.geometry.userData.coat?.size||(coat.geometry.index?5:3))*3;
      // Long silk folds under the cheek. Let the ground shader press it
      // down, rather than balancing the sleeping cat on one guard hair.
      if(!ear && silk){
        for(let j=0;j<pos.length;j+=stride*8){
          const i=j+stride-3;
          const x=pos[i]-pos[j],y=pos[i+1]-pos[j+1],z=pos[i+2]-pos[j+2];
          const k=min(1,.133/sqrt(x*x+y*y+z*z));
          include(pos[j]+k*x,pos[j+1]+k*y,pos[j+2]+k*z,m);
        }
      }else{
        for (let i = stride - 3; i < pos.length; i += stride * 8) include(pos[i], pos[i + 1], pos[i + 2], m);
      }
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
    whiskerTips,
    skull,
    nose,
    oral,
    tongue: oral.tongue,
    faceZ,
    browL: brows[0],
    browR: brows[1],
    aperture,
    noseTip: V(0, -0.285, faceZ(0, -0.285) + (S.dog ? noseDepth : 0.052)),
    lip: oral.lip,
    contact: oral.contact
  };
}
