import * as T from '../three.js';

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
          sit * (0.049 * pelvis - 0.048 * waist) +
          p.lie * (0.133 * pelvis + 0.133 * ribs + 0.031) +
          0.247 * tucked +
          inflate,
        1 +
          plush * 0.055 * round * (1 - p.lie) +
          long * depth +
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
  // Attach inside the upper haunch, using the same deformation as the coat.
  function tailSocket(out) {
    const s = sections[5];
    torso.updateMatrix();
    return out.set(s.z, -0.6875, -0.195 * s.y + s.w).applyMatrix4(torso.matrix);
  }
  return { pose, tailSocket };
}
