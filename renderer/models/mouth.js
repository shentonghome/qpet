import { V, TAU, clamp, smooth, lerp } from '../math.js';
const { cos, sin, sqrt, abs, max, min } = Math;

// A cut through both the skin and coat reveals a recessed palate. The rim,
// moving chin and tongue share one aperture in head space, even in profile.
export function makeMouth(head, studio, faceZ) {
  const { S, oval, grid, velvet, smoothMat, paint, rgb, mix, mouth, opening } = studio;
  const dog = !!S.dog,
    lip = V(0, -0.453, faceZ(0, -0.453) + 0.03);
  const tip = V(),
    contact = V(-0.018, -0.677, lip.z + 0.115);
  const cavity = grid(
    head,
    40,
    11,
    (u, v) => {
      const h = sin(u * TAU);
      const shade = mix(rgb(0x240f21), rgb(0xb24251), smooth(0.2, -1, h) * v * 0.79);
      return [u, v, 0, mix(shade, rgb(0x43202b), smooth(0.72, 0.97, v))];
    },
    velvet,
    true
  );
  const chin = grid(
    head,
    32,
    10,
    (u, v) => {
      const x = 2 * u - 1;
      return [x, v, 0, mix(rgb(0x43202b), paint.face(x * 0.25, -0.69, 1), smooth(0.12, 0.43, v))];
    },
    velvet,
    true
  );
  chin.frustumCulled = false;
  const teeth = [-1, 1].map((side) => {
    const tooth = oval(head, 0, 0, 0, 0.034, 0.058, 0.038, 0xfff4d9, smoothMat, 18, 14, (q) => {
      q.x *= 1 + q.y * 8;
      q.z *= 1 + q.y * 7;
    });
    tooth.rotation.z = -side * 0.16;
    return tooth;
  });
  const tongue = grid(
    head,
    24,
    16,
    (u, v) => {
      const groove = 1 - smooth(0, 0.19, abs(sin(u * TAU)));
      const pink = mix(rgb(0xbb4d61), rgb(0xff9ca8), smooth(0.08, 0.86, v));
      return [0, u, v, mix(pink, rgb(0xd86074), 0.34 * groove * smooth(0.26, 0.77, v))];
    },
    smoothMat,
    true
  );
  cavity.frustumCulled = tongue.frustumCulled = false;
  let previous = -1,
    prevCurve = -1;
  function update(p) {
    const amount = clamp(p.tongue);
    const jaw = (mouth.value = clamp(max(p.jaw, amount * 0.54)));
    const sammy=S.breed==='samoyed';
    const curve=p.corners*(sammy?.077:.042)+(sammy?.029:0);
    const w = (sammy?.346:dog ? 0.267 : 0.202) * (0.39 + 0.61 * sqrt(jaw));
    const h = (dog ? 0.169 : 0.174) * jaw + 0.008;
    const y0 = -0.425 - h * 0.687;
    const exposed = jaw > 0.035;
    const pos = opening.value;
    pos.set(w, h, y0, curve);
    chin.visible = cavity.visible = exposed;
    if (exposed && (previous !== jaw || prevCurve !== curve)) {
      const a = cavity.geometry.attributes.position;
      for (let j = 0; j <= 11; j++) {
        const r = j / 10;
        for (let i = 0; i <= 40; i++) {
          const theta = (i / 40) * TAU;
          const x = r * cos(theta),
            y = r * sin(theta);
          const px = x * w,
            py = y0 + y * h + x * x * curve;
          const depth = (dog ? 0.264 : 0.21) * sqrt(jaw) * sqrt(max(0, 1 - r * r));
          const edge = 0.012 + 0.032 * jaw * (1 - y) * 0.5;
          const z = faceZ(px, py) + edge - depth - (j === 11 ? 0.068 : 0);
          a.setXYZ(j * 41 + i, px, py, z);
        }
      }
      a.needsUpdate = true;
      cavity.geometry.computeVertexNormals();
      // Lower lip rolls out along the entire jawline and blends into the
      // underside of the snout. Use the same curvature as the cutout.
      const b = chin.geometry.attributes.position;
      for (let j = 0; j <= 10; j++)
        for (let i = 0; i <= 32; i++) {
          const t = j / 10,
            x = i / 16 - 1;
          const f = sqrt(max(0, 1 - x * x));
          const px = x * w,
            py = y0 - h * f + curve * x * x;
          const y = py + (0.024 - 0.148 * t) * f;
          const z =
            faceZ(px, y) +
            f * (0.009 + 0.042 * jaw + 0.085 * jaw * sin(t * 3.4) - 0.135 * t * t) -
            0.024 * (1 - f);
          b.setXYZ(j * 33 + i, px, y, z);
        }
      b.needsUpdate = true;
      chin.geometry.computeVertexNormals();
    }
    previous = jaw;
    prevCurve = curve;
    for (let i = 0; i < teeth.length; i++) {
      const tooth = teeth[i];
      tooth.visible = jaw > 0.54;
      if (!tooth.visible) continue;
      const x = w * 0.64 * (i ? 1 : -1),
        y = y0 + 0.786 * h + 0.41 * curve;
      tooth.position.set(x, y, faceZ(x, y) - 0.025);
      tooth.scale.setScalar(smooth(0.54, 0.82, jaw) * (dog ? 1 : 0.77));
    }
    tongue.visible = amount > 0.035;
    if (!tongue.visible) {
      tip.copy(lip);
      return;
    }
    // Sweep a rounded, grooved cross section along an arcing centreline.
    // Its distal end curls towards the bowl or grooming paw.
    const lick = clamp(p.lick),
      sip = clamp(p.sip),
      wash = clamp(p.wash);
    const reach = max(wash, sip) * lick;
    const yBase = y0 - 0.21 * h;
    const smile = dog ? 1 - max(wash, sip) : 0;
    const hang = (dog ? 0.22 - 0.048 * smile : 0.178) * amount;
    const endY = lerp(yBase - hang, -0.658 - 0.033 * sip, reach);
    const endZ = lip.z + 0.012 + amount * (dog ? 0.117 - 0.062 * smile : 0.088) + 0.061 * reach;
    const radius = (sammy?.145:dog ? 0.119 : 0.094) * sqrt(amount);
    const a = tongue.geometry.attributes.position;
    for (let j = 0; j <= 16; j++) {
      const t = j / 16;
      const round = sqrt(max(0, 1 - Math.pow(max(0, t - 0.57) / 0.43, 2)));
      const y = lerp(yBase, endY, t * t) + (0.019 - 0.013 * smile) * sin(t * TAU) * amount;
      const z = lerp(lip.z - 0.146, endZ, 1 - (1 - t) ** 2) + 0.026 * reach * sin(t * TAU);
      const angle = t * 1.42;
      for (let i = 0; i <= 24; i++) {
        const theta = (i / 24) * TAU,
          x = sin(theta);
        const thick = radius * 0.399 * round * (cos(theta) - 0.176 * Math.exp(-x * x * 38));
        a.setXYZ(
          j * 25 + i,
          x * radius * round * (1 + smile * (0.094 * sin(t * Math.PI) - 0.074)),
          y + thick * cos(angle),
          z + thick * sin(angle)
        );
      }
      if (j === 16) tip.set(0, y, z);
    }
    a.needsUpdate = true;
    tongue.geometry.computeVertexNormals();
  }
  return { update, lip, contact, tip, tongue, cavity, chin, teeth };
}
