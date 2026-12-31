import * as T from '../three.js';

// Bring the backrest into the same frame as the tail spline. Do this
// before the curve is sampled, including custom grooming and sleep poses.
// The socket stays welded to the hips. The brush bends along the cushion
// as it meets it, with a soft onset instead of snapping to a flat plane.
export function fitTailToSeat(rig,points){
  const {seatBack:b,root,kit,avatar,S}=rig;
  const yaw=root.rotation.y-b.yaw,s=Math.sin(yaw),c=Math.cos(yaw);
  const normal=new T.Vector3(-s,0,c),across=new T.Vector3(c,0,s);
  const offset=(b.gap/avatar.meter+b.s*root.position.x+b.c*root.position.z)/root.scale.x+
    kit.position.dot(normal);
  const roll=kit.quaternion.clone().invert();
  normal.applyQuaternion(roll);
  across.applyQuaternion(roll);
  const clearance=.265*S.build[4]+.042+.09*rig.brush.hackles.value.y;
  const ease=.13;
  for(let i=1;i<points.length;i++){
    const p=points[i],d=clearance-offset-p.dot(normal);
    if(d<=-ease)continue;
    const push=d>=ease?d:(d+ease)**2/(4*ease);
    p.addScaledVector(normal,push);
    p.addScaledVector(across,b.side*push/(1+.29*push));
  }
}

// y along the bind mesh runs from the pelvis (-1) towards the neck (+1).
// In a quadruped stance positive z faces down. The advancing shoulder and
// opposite hip roll around the rib cage; the soft waist flexes between them.
export function makeBack(torso, coat, material, S) {
  const profile = Array.from({ length: 33 }, (_, i) => {
    const y = i / 16 - 1;
    const bump = (at, spread) => Math.exp(-(((y - at) / spread) ** 2));
    const pelvis = bump(-0.606, 0.339);
    const ribs = bump(0.342, 0.378);
    const shoulder = bump(0.544, 0.262);
    const waist = bump(-0.107, 0.243);
    const round = bump(0, 0.721);
    const lean = S.dog || S.breed === 'siamese' || S.breed === 'american' ? 1 : 0.62;
    return {
      y,
      pelvis,
      ribs,
      shoulder,
      waist,
      round,
      width: 0.161 * pelvis + 0.166 * ribs + 0.148 * shoulder - 0.101 * waist * lean,
      depth: 0.239 * pelvis + 0.183 * ribs + 0.092 * shoulder - 0.108 * waist * lean,
      center: -0.103 * pelvis - 0.129 * waist * lean + 0.037 * ribs - 0.056 * shoulder
    };
  });
  const sections = profile.map(() => new T.Vector4(1, 1, 0, 0));
  material.defines.TRUNK = 1;
  material.uniforms.sections = { value: sections };
  torso.material = coat.material = material;
  torso.frustumCulled = coat.frustumCulled = false;

  function pose(p, beat, walkRoll) {
    const long = p.stand - p.lie;
    const sit = 1 - p.stand;
    const plush = S.breed === 'orange' ? 1 : 0;
    const body = p.condition || 0;
    const stretch = p.run * Math.sin(beat);
    const arch = 0.122 * stretch - 0.137 * p.tuck - 0.143 * p.arch - 0.094 * p.land;
    const twist = 0.089 * walkRoll + 0.067 * p.run * Math.sin(beat + 0.816) + 0.18 * p.sway;
    for (let i = 0; i < sections.length; i++) {
      const { y, pelvis, ribs, shoulder, waist, round, width, depth, center } = profile[i];
      const inflate = p.breath * (ribs + shoulder) - 0.052 * stretch * round;
      const tucked = p.loaf * y * y;
      sections[i].set(
        1 +
          plush * (0.044 * waist + 0.034 * pelvis * sit + 0.041 * p.lie * round) +
          long * width +
          body * (.09 * waist + .033 * pelvis + .043 * ribs + .021 * round) +
          sit * (0.049 * pelvis - 0.048 * waist) +
          p.lie * (0.133 * pelvis + 0.133 * ribs + 0.031) +
          0.247 * tucked +
          inflate,
        1 +
          plush * 0.055 * round * (1 - p.lie) +
          long * depth +
          body * (.046 * waist + .024 * round) *
            (1 - .71 * Math.max(p.lie,p.sideRest,p.bellyUp)) +
          sit * (0.063 * ribs - 0.031 * waist) +
          p.lie * (0.084 * pelvis + 0.052 * ribs) +
          0.394 * tucked +
          inflate,
        plush * 0.043 * round * (p.walk * Math.sin(beat - 0.72) + p.run * Math.sin(beat - 0.51)) +
          twist * (shoulder - pelvis) +
          0.192 * p.scratch * round +
          0.058 * p.wash * round,
        long * center +
          arch * round -
          0.086 * p.bow * waist -
          0.054 * p.scratch * round +
          p.lie * (0.045 * round - 0.062 * pelvis) -
          0.024 * p.loaf
      );
    }
  }
  // Project the 33 posed elliptical sections along the floor normal. A
  // fixed shoulder radius leaves a gap when a narrow back rolls upwards.
  // Match the tapered oval and the same x/z shear as the TRUNK shader.
  function supportRadius(angle) {
    torso.updateMatrix();
    const m=torso.matrix.elements,s=Math.sin(angle),c=Math.cos(angle);
    const x=s*m[0]+c*m[1],y=s*m[4]+c*m[5],z=s*m[8]+c*m[9];
    let depth=0;
    for(let i=0;i<sections.length;i++){
      const a=sections[i],v=profile[i].y;
      const dx=.849*(1-.176*v)*a.x*x,dz=.792*(1-.116*v)*a.y*z;
      const extent=Math.sqrt((1-v*v)*(dx*dx+dz*dz));
      depth=Math.max(depth,extent-a.z*x-y*v-a.w*z);
    }
    return depth;
  }
  // Attach inside the upper haunch, using the same deformation as the coat.
  function tailSocket(out) {
    const s = sections[5];
    torso.updateMatrix();
    return out.set(s.z, -0.6875, -0.195 * s.y + s.w).applyMatrix4(torso.matrix);
  }
  return { pose, tailSocket, supportRadius };
}
