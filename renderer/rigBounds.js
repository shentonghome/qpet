// Diagnostic only. Box3 transforms the corners of the unrotated bounding
// box. A rotated rounded skull, for example, extends nowhere near that low.
// Test the actual visible vertices, including the GPU-deformed curves.
import { Box3, Matrix4, Vector3 } from './three.js';

// Optional surface sampling lets the studio check every lens against the
// same deformed positions as the floor test, including bent ears and paws.
export function lowestVertex(rig, report, sample, stride = 1) {
  const box = new Box3(), instance = new Matrix4(),
    a = new Vector3(),
    b = new Vector3();
  rig.root.updateMatrixWorld(true);
  let lowest = Infinity;
  rig.kit.traverseVisible((mesh) => {
    if (!mesh.isMesh) return;
    const geo = mesh.geometry,
      matrix = mesh.matrixWorld;
    if (mesh.isInstancedMesh&&!mesh.boundingBox) mesh.computeBoundingBox();
    if (!geo.boundingBox && !mesh.boundingBox) geo.computeBoundingBox();
    const u = mesh.material.uniforms;
    const bent = u?.frame;
    // Animated lids and tongue have moving vertices, so their rest boxes are invalid.
    if (!sample && mesh.frustumCulled && box.copy(mesh.boundingBox || geo.boundingBox).applyMatrix4(matrix).min.y >= lowest)
      return;
    const attr = geo.attributes.position;
    const measure=(world,instanceIndex)=>{
      const m = world.elements;
      const inc=sample&&attr.count>640?stride:1;
      for (let j = 0; j < attr.count; j+=inc) {
        a.fromBufferAttribute(attr, j);
        const sections = u?.sections?.value;
        if (sections) {
          const f = Math.max(0, Math.min(2, a.y + 1)) * 16;
          const i = Math.min(31, Math.floor(f));
          const s = sections[i],
            e = sections[i + 1];
          a.x = (a.x * s.x + s.z) * (1 - f + i) + (a.x * e.x + e.z) * (f - i);
          a.z = (a.z * s.y + s.w) * (1 - f + i) + (a.z * e.y + e.w) * (f - i);
        }
        if (bent) {
          // Mirror the centreline interpolation in surface.js.
          const f = Math.max(0, Math.min(1, -a.y / u.length0.value)) * 20,
            i = Math.min(19, Math.floor(f));
          a.y += f * 0.05 * u.length0.value;
          b.copy(a).applyMatrix4(bent.value[i + 1]);
          a.applyMatrix4(bent.value[i]).lerp(b, f - i);
        }
        let y = a.x * m[1] + a.y * m[5] + a.z * m[9] + m[13];
        if ((sections || mesh.material.defines?.HAIR) && y < 0.085) y = 0.085 * Math.exp((y - 0.085) / 0.085);
        if(sample)sample(a.x*m[0]+a.y*m[4]+a.z*m[8]+m[12],y,a.x*m[2]+a.y*m[6]+a.z*m[10]+m[14],mesh);
        if (y<lowest) {
          lowest=y;
          if(report) {
            report.mesh=mesh;
            report.index=j;
            report.instance=instanceIndex;
            report.position=a.clone().applyMatrix4(world);
          }
        }
      }
    };
    if(!mesh.isInstancedMesh)return measure(matrix);
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,instance);
      measure(instance.premultiply(matrix),i);
    }
  });
  return lowest;
}
