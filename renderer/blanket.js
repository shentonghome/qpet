import * as T from './three.js';
import { QuiltFit } from './quiltFit.js';
import { clamp, lerp, smooth, TAU } from './math.js';

// Fabric, binding, stitches and motif. Draw once per pet. No images, remote
// fonts, extra textures per frame or platform-specific emoji are needed.
const fabric = {
  siamese: ['#72a3cd', '#cee8f3', '#fff5cc', '#fff0a2'],
  british: ['#a399c5', '#e4d9f0', '#fff5ec', '#725a9a'],
  orange: ['#ffdb99', '#ef9461', '#fff2dc', '#e67631'],
  american: ['#80cbbb', '#d2ebe1', '#fef2c3', '#fff4bf'],
  husky: ['#5287b2', '#bbdfef', '#effcff', '#d5f5ff'],
  golden: ['#eba653', '#ffe4ae', '#9d5525', '#fffbe6'],
  calico: ['#f6a39b','#ffdfd2','#fff5e9','#d44755'],
  tuxedo: ['#52536e','#cebdad','#ffe6b0','#eeecde'],
  ragdoll: ['#ad9cd9','#ebe6fc','#fff9d9','#fff8ee'],
  devon: ['#9f94c6','#f6dcef','#fff7ff','#f4ebff'],
  bichon: ['#efa8be','#ffe3d7','#fff3f1','#fff4d5'],
  collie: ['#6d8ac6','#d4e7fa','#fff4e0','#ffefd4'],
  samoyed: ['#799fc8','#bacff7','#ffefd8','#f3f5ff'],
  shiba: ['#f6b57b','#b75041','#fff6e4','#bb4731'],
  yorkie: ['#c26993','#ffcdd7','#ffefc2','#fff0eb']
};
const { cos, sin, abs, PI } = Math;
function pattern(breed) {
  const [base, trim, thread, accent] = fabric[breed];
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 640;
  const pen = c.getContext('2d');
  pen.fillStyle = base;
  pen.fillRect(0, 0, c.width, c.height);
  function oval(x, y, w, h, color, tilt = 0) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.ellipse(x, y, w, h, tilt, 0, TAU);
    pen.fill();
  }
  function motif() {
    if (breed === 'siamese') {
      pen.fillStyle = accent;
      pen.beginPath();
      pen.arc(0, 0, 25, 0.32, PI * 1.51);
      pen.bezierCurveTo(-9, 3, 8, 13, 24, 8);
      pen.fill();
      oval(16, -14, 4, 4, '#fff8ed');
    } else if (breed === 'orange') {
      oval(0, 1, 21, 20, accent);
      oval(8, -18, 12, 5, '#779360', -0.46);
      oval(-10, -6, 3, 5, trim, 0.47);
    } else if (breed === 'american') {
      pen.fillStyle = accent;
      pen.beginPath();
      for (let k = 0; k < 10; k++) {
        const t = TAU * k / 10, r = k % 2 === 0 ? 25 : 12;
        pen.lineTo(sin(t) * r, -cos(t) * r);
      }
      pen.fill();
    } else if (breed === 'husky') {
      pen.strokeStyle = accent;
      pen.lineWidth = 4;
      pen.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        pen.rotate(TAU / 6);
        pen.beginPath();
        pen.moveTo(0, 0);
        pen.lineTo(0, 27);
        pen.moveTo(-7, 20);
        pen.lineTo(0, 14);
        pen.lineTo(7, 20);
        pen.stroke();
      }
    } else if (breed==='calico') {
      pen.lineWidth=4;pen.strokeStyle='#905149';
      pen.beginPath();pen.moveTo(-12,12);pen.lineTo(5,-17);pen.lineTo(13,8);pen.stroke();
      oval(-12,11,11,11,accent);oval(12,10,10,10,accent);oval(12,-14,12,5,thread,.42);
    } else if(breed==='tuxedo') {
      pen.fillStyle=accent;pen.fillRect(-20,-20,20,20);pen.fillRect(0,0,20,20);
    } else if(breed==='ragdoll') {
      oval(-12,4,13,10,accent);oval(13,2,15,12,accent);oval(0,-4,17,18,accent);
      oval(13,19,4,4,trim);oval(-8,21,3,3,thread);
    } else if(breed==='devon') {
      pen.lineWidth=5;pen.strokeStyle=accent;pen.beginPath();
      for(let i=0;i<80;i++)pen.lineTo(.302*i*cos(i*.18),.32*i*sin(i*.18));pen.stroke();
    } else if(breed==='bichon') {
      oval(0,0,21,21,accent);oval(-8,-6,6,5,'#ffffff');
    } else if(breed==='collie') {
      for(let i=0;i<6;i++)oval(12*sin(i*TAU/6),9*cos(i*TAU/6),12,12,accent);
      oval(15,1,10,10,'#544357');oval(16,-2,2,2,thread);
    } else if(breed==='samoyed') {
      for(let i=0;i<8;i++){pen.rotate(TAU/8);oval(0,15,4,12,accent);}
    } else if(breed==='shiba') {
      for(let i=-2;i<=2;i++){pen.save();pen.rotate(i*.684);oval(0,-9,6,17,accent);pen.restore();}
      pen.fillStyle=accent;pen.fillRect(-2,-1,4,22);
    } else if(breed==='yorkie') {
      for(const side of [-1,1]){
        oval(side*13,0,13,14,accent,side*.26);oval(side*6,12,5,11,accent,-side*.52);
      }
      oval(0,0,8,8,trim);
    } else if (breed === 'golden') {
      for (let k = 0; k < 6; k++) {
        pen.rotate(TAU / 6);
        oval(0, 14, 7.3, 12.5, accent);
      }
      oval(0, 0, 7, 7, '#c97440');
    }
  }
  if (breed === 'british') {
    for (let i = 0; i < c.width; i += 80) {
      for (const [offset, w, tint] of [[0, 32, '#fffbef62'], [41, 6, '#7565a683']]) {
        pen.fillStyle = tint;
        pen.fillRect(i + offset, 0, w, c.height);
        pen.fillRect(0, i + offset, c.width, w);
      }
    }
  } else {
    for (let j = 0; j < 5; j++) {
      for (let i = 0; i < 7; i++) {
        pen.save();
        pen.translate(57 + i * 113 + (j % 2) * 49, 100 + j * 106);
        pen.rotate(0.25 * sin(5 * j + 2 * i));
        motif();
        oval(48, 45, 4, 4, thread);
        pen.restore();
      }
    }
  }
  pen.strokeStyle = trim;
  pen.lineWidth = 54;
  pen.strokeRect(0, 0, c.width, c.height);
  pen.fillStyle = trim;
  pen.fillRect(0, 0, c.width, 54);
  pen.strokeStyle = thread;
  pen.lineWidth = 4;
  pen.setLineDash([10, 7]);
  pen.strokeRect(16, 39, c.width - 32, c.height - 55);
  // Thin alternating diagonal threads pick up the light across each fold.
  for (let i = -640; i < c.width; i += 6) {
    pen.strokeStyle = i % 12 ? '#fff9e91e' : '#65456013';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(i, 0); pen.lineTo(i + 640, 640); pen.stroke();
  }
  // Short curls of yarn embedded in the weave. Reuse the finished canvas
  // for both the cloth and its fine surface hairs.
  let seed = 91;
  const next = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  pen.setLineDash([]);
  pen.lineWidth = 1.6;
  for (let i=0; i<24000; i++) {
    const x = next()*c.width, y = next()*c.height;
    pen.strokeStyle = next() < 0.48 ? '#fffdef3a' : '#5f425d1e';
    pen.beginPath();
    pen.moveTo(x,y);
    pen.quadraticCurveTo(x+4*next(),y-4,x+(next()-0.5)*7,y-3);
    pen.stroke();
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

const across = 56, along = 48, stride = across+1;
const perimeter = [];
for (let i=0; i<across; i++) perimeter.push(i);
for (let j=0; j<along; j++) perimeter.push(j*stride+across);
for (let i=across; i>0; i--) perimeter.push(along*stride+i);
for (let j=along; j>0; j--) perimeter.push(j*stride);
const sides = 12;

function makeBinding(trim) {
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(perimeter.length*sides*3),3);
  geo.setAttribute('position', pos.setUsage(T.DynamicDrawUsage));
  const indices = [], colors = [];
  const cream = new T.Color('#fff6e9'), base = new T.Color(trim);
  for (let i=0; i<perimeter.length; i++) {
    for (let j=0; j<sides; j++) {
      const a = i*sides, b = (i+1)%perimeter.length*sides, k = (j+1)%sides;
      indices.push(a+j,b+j,a+k, a+k,b+j,b+k);
      const tint = base.clone().lerp(cream, (i<=across ? 0.62 : 0.34) + (j===2 ? 0.25 : 0));
      colors.push(tint.r,tint.g,tint.b);
    }
  }
  geo.setIndex(indices);
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return new T.Mesh(geo, new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:3,transparent:true}));
}

function updateBinding(binding, {position,normal}) {
  const geo = binding.geometry, out = geo.attributes.position;
  const tangent = new T.Vector3(), up = new T.Vector3(), outwards = new T.Vector3();
  const center = new T.Vector3(), p = new T.Vector3(), count = perimeter.length;
  for (let i=0; i<count; i++) {
    const idx = perimeter[i];
    const cuff = 1-smooth(0,6,Math.max(0, Math.min(i-across,count-i)));
    const radius = (0.079+0.033*cuff)*(1+0.039*sin(i*2.7)+0.022*cos(i*1.34));
    tangent.fromBufferAttribute(position,perimeter[(i+1)%count])
      .sub(p.fromBufferAttribute(position,perimeter[(i+count-1)%count])).normalize();
    up.fromBufferAttribute(normal,idx);
    outwards.crossVectors(tangent,up).normalize();
    up.crossVectors(outwards,tangent).normalize();
    center.fromBufferAttribute(position,idx).addScaledVector(up,0.013);
    for (let j=0; j<sides; j++) {
      const a = j*TAU/sides;
      p.copy(center).addScaledVector(up,radius*cos(a)).addScaledVector(outwards,radius*sin(a));
      out.setXYZ(i*sides+j,p.x,Math.max(0,p.y),p.z);
    }
  }
  out.needsUpdate=true;
  geo.computeVertexNormals();
}

// Surface nap and the longer fluffy loops along the sherpa trim follow
// their respective vertices. No new geometries or materials per frame.
function nap(geo, mat, trim) {
  const {position,uv} = geo.attributes;
  const n = position.count * (trim ? 2 : 3);
  const g = new T.BufferGeometry();
  const out = new T.BufferAttribute(new Float32Array(n*6),3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',out);
  const tex = new Float32Array(n*4), delta = new Float32Array(n*4);
  for(let i=0;i<n;i++) {
    const at = i%position.count, d = i*4;
    if (uv) {
      tex[d]=tex[d+2]=uv.getX(at);
      tex[d+1]=tex[d+3]=uv.getY(at);
    }
    delta[d]=0.026*sin(i*9.732);
    delta[d+1]=0.023*cos(i*5.291);
    delta[d+2]=0.021*cos(i*1.728);
    delta[d+3]=(trim ? 0.034 : 0.024)*(1+0.5*sin(i*6.077));
  }
  if (uv) g.setAttribute('uv',new T.BufferAttribute(tex,2));
  const lines = new T.LineSegments(g,new T.LineBasicMaterial({
    color:trim || 0xffffff, map:mat.map||null, transparent:true, depthWrite:false
  }));
  lines.frustumCulled=false;
  lines.renderOrder=1;
  lines.userData.update = (opacity) => {
    const a = position.array, b = geo.attributes.normal.array, v = out.array;
    for (let i=0;i<n;i++) {
      const j = (i%position.count)*3, o = i*6, d = i*4;
      for (let k=0;k<3;k++) {
        v[o+k]=a[j+k]+delta[d+k]-0.009*b[j+k];
        v[o+3+k]=v[o+k]+delta[d+3]*b[j+k]+0.45*delta[d+(k+1)%3];
      }
    }
    lines.material.opacity=opacity*(trim?0.61:0.34);
    out.needsUpdate=true;
  };
  return lines;
}

export class Blanket {
  constructor(root) {
    this.root = root;
    this.amount = 0;
    this.elapsed = 0;
  }

  build(breed) {
    this.fit = new QuiltFit();
    const geometry = new T.PlaneGeometry(1, 1, across, along);
    geometry.attributes.position.setUsage(T.DynamicDrawUsage);
    const props = typeof document === 'undefined' ? { color: fabric[breed][0] } : { map: pattern(breed) };
    const material = new T.MeshPhongMaterial({ ...props, shininess: 4, specular: 0x151721,
      side: T.DoubleSide, transparent: true });
    this.sheet = new T.Mesh(geometry, material);
    this.sheet.frustumCulled = false;
    this.sheet.name = 'sleep-blanket';
    this.binding = makeBinding(fabric[breed][1]);
    this.binding.frustumCulled = false;
    this.hairs = [nap(geometry,material), nap(this.binding.geometry,this.binding.material,'#fff5e2')];
    this.sheet.add(this.binding,...this.hairs);
    this.root.add(this.sheet);
  }

  update(a, dt) {
    const p = a.lastPose;
    const show = a.covered && !a.seekingShelter && cos(p.flip) > 0.965 && !a.encounter && p.sleep > 0.76 && (a.action === 'sleep' || a.mods.sleeping);
    const before = this.amount;
    this.amount = clamp(before + clamp(dt, 0, 0.1) * (show ? 1.4 : -4.6));
    const k = a.quiltWeight = smooth(0, 1, this.amount);
    if (!k) {
      if (this.sheet) this.sheet.visible = false;
      return;
    }
    if (!this.sheet) this.build(a.breed);
    const { kit, root, torso, chest, head, S } = a.rig;
    const mesh = this.sheet;
    mesh.visible = true;
    mesh.position.copy(root.position);
    mesh.scale.copy(root.scale);
    mesh.quaternion.copy(root.quaternion);
    this.elapsed += dt;
    if (before === 1 && k === 1 && this.elapsed < 1/15) return;
    this.elapsed = 0;
    const opacity = mesh.material.opacity = this.binding.material.opacity = smooth(0,0.73,k);
    this.fit.update(a.rig);
    const center = torso.position.clone().applyMatrix4(kit.matrix);
    const shoulders = chest.position.clone().applyMatrix4(kit.matrix);
    const cheek = head.position.clone().applyMatrix4(kit.matrix);
    const left = 1.445*S.build[0]*(1+.049*(a.condition||0))+0.056;
    const right = Math.max(left, 1.81+0.158*p.nest+0.17*(S.build[4]-1));
    const back = center.z-torso.scale.y-0.525;
    const position = mesh.geometry.attributes.position;
    for (let j = 0; j <= along; j++) {
      const v = j / along, hem = Math.exp(-(((v-0.05)*23)**2));
      const axis = lerp(shoulders.x,center.x,smooth(0,0.62,v));
      for (let i = 0; i <= across; i++) {
        const u = 2*i/across-1, side = abs(u);
        const fold = sin(17.3*u + 1.4*v) + 0.52*sin(28*u-3*v);
        const width = (u<0 ? left : right) * (1-0.2*smooth(0.63,1,v));
        const x = axis + width*(0.92*sin(u*1.252)/sin(1.252)+0.08*u) + 0.025*fold*side;
        const neck = smooth(1.46,0,abs(x-cheek.x));
        const front = shoulders.z+0.036 - (0.88+0.26*p.nest)*neck + 0.025*fold - 0.28*side**6;
        const z = lerp(lerp(back+0.37,front,k),back+0.47*u*u,v);
        // The folded tail only lifts the near corner. Beyond its radius
        // let the free edge settle instead of projecting a floating shelf.
        const free = smooth(0.87,1,u)*smooth(0.026,0.26,v);
        const contact = this.fit.at(x,z)*(1-0.93*free);
        const seam = (sin(4*PI*(u+v*0.81))**2 * sin(4*PI*(u-v*0.81))**2)**0.45;
        const puff = 0.057*seam + 0.034*fold + 0.046*hem;
        const y = 0.085 + contact + 0.021*sin(7*u + 3*v) +
          (puff + 0.25*(1-k)) * smooth(0,0.33,contact);
        position.setXYZ(j*stride+i,x,y,z);
      }
    }
    position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    updateBinding(this.binding,mesh.geometry.attributes);
    for (const hairs of this.hairs) hairs.userData.update(opacity);
  }
}
