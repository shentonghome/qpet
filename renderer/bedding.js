import { Blanket } from './blanket.js';
import {paintedRGB,portraitLight} from './daylight.js';
import * as T from './three.js';
import { V, TAU, smooth, clamp } from './math.js';

// Radius, depth, half-height, squareness, dyed fabric, piping, running thread.
const fabrics = {
  siamese: [2.065, 1.73, 0.348, 1, 0xf3878c, 0xffc9ae, 0xffead6],
  british: [2.03, 1.75, 0.294, 1, 0x89a3c2, 0xedd2a1, 0xffedca],
  orange: [2.085, 1.76, 0.39, 0.74, 0xffce79, 0xcf8546, 0xfff1d3],
  american: [1.89, 1.64, 0.105, 0.42, 0x92b299, 0xe1ebca, 0xfff9e4],
  husky: [2.09, 1.8, 0.177, 0.72, 0x96cfe5, 0xf6fcff, 0xe5f6ff],
  golden: [1.91, 1.67, 0.137, 0.46, 0xeeb966, 0xffe5ad, 0xfff4d1],
  calico: [2.04,1.73,.265,.93,0xe68a76,0xffdfba,0xffefda],
  tuxedo: [1.96,1.76,.216,.61,0x705e92,0xe1b981,0xffead8],
  ragdoll: [2.13,1.82,.312,.99,0xbba0d9,0xe9e2fa,0xfff1ec],
  devon: [1.94,1.65,.149,.72,0x809ddd,0xffcc8e,0xfff3cd],
  bichon: [1.97,1.66,.309,.93,0xee94ac,0xffdecf,0xfff4e7],
  collie: [2.13,1.88,.158,.47,0x657caa,0xe7c18e,0xf6ecdf],
  samoyed: [2.22,1.89,.245,.82,0x7d9fcc,0xcce4ff,0xfff6e4],
  shiba: [1.965,1.69,.232,.77,0xd87a4f,0xffbd79,0xffe7b8],
  yorkie: [1.88,1.654,.292,.98,0xbc6288,0xffc8c3,0xffe0ef]
};
const vertex = `
uniform vec3 weight;
uniform vec2 cheek;
uniform vec4 paws;
uniform float height;
varying vec3 fabric;
varying float shadow;
varying vec2 pattern;
void main(){
  vec3 v=position;
  pattern=uv;fabric=v;
  vec2 d=v.xz-weight.xy;
  float body=exp(-dot(d,d)*0.89); 
  vec2 l=v.xz-paws.xy,r=v.xz-paws.zw;
  float paw=exp(-dot(l,l)*6.2)+exp(-dot(r,r)*6.2);
  float top=smoothstep(-0.06,height*0.8,v.y);
  shadow=min(0.64,weight.z*(body*0.63+0.43*paw+0.813*exp(-dot(v.xz-cheek,v.xz-cheek)*1.76)))*top;
  v.y-=height*shadow*0.56;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
}`;
const fragment = `
uniform vec3 dye,cord,thread;
uniform vec4 portraitLight;
uniform float height;
varying vec3 fabric;
varying float shadow;
varying vec2 pattern;
void main(){
  vec2 st=fabric.xz;
  float a=pattern.x*6.283185;
  float y=clamp(fabric.y/height,-1.,1.);
  float seam=abs(y);
  float fold=pow(max(0.,-cos(a*10.)),5.)*smoothstep(0.1,0.66,seam);
  vec3 c=dye;
  #ifdef CHECK
    vec2 check=smoothstep(vec2(-0.14),vec2(0.14),sin(st*11.42));
    c=mix(c,thread,0.42*(check.x+check.y));
    vec2 fine=smoothstep(vec2(0.91),vec2(0.986),cos(st*22.84));
    c*=1.-0.074*(fine.x+fine.y);
  #endif
  #ifdef KNIT
    float row=sin(31.*st.y);
    float loop=sin(40.*st.x+2.15*abs(row));
    c=mix(c,thread,0.28+0.15*loop+0.08*row);
  #endif
  #ifdef ICE
    c=mix(c,thread,0.21*pow(abs(cos(a*8.)),10.)*smoothstep(0.62,0.91,y));
  #endif
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(0.06711,0.00584))));
  c*=0.939+0.146*y-0.097*fold-0.19*exp(-seam*9.)+0.043*sin(a-2.2)+0.063*(grain-0.5);
  c=mix(c,cord*(0.977+0.054*cos(33.*y)),1.-smoothstep(0.052,0.134,seam));
  float stitch=(1.-smoothstep(0.026,0.093,abs(y-0.356)))*smoothstep(-0.4,0.12,cos(a*67.));
  c=mix(c,thread,stitch);
  c*=1.-shadow*0.72;
  gl_FragColor=vec4(c*(1.-.087*portraitLight.y),1.);
  ${paintedRGB}
}`;
const pow = (a, p) => Math.sign(a) * Math.pow(Math.abs(a), p);
const color = (n) => new T.Color(n).convertLinearToSRGB();
function build(breed) {
  const [rx, rz, h, sq, base, rim, sew] = fabrics[breed];
  const mat = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    defines:
      breed === 'american'
        ? { CHECK: 1 }
        : breed === 'golden'
          ? { KNIT: 1 }
          : breed === 'husky'
            ? { ICE: 1 }
            : {},
    uniforms: {
      portraitLight,
      height: { value: h },
      dye: { value: color(base) },
      cord: { value: color(rim) },
      thread: { value: color(sew) },
      weight: { value: V() },
      cheek: { value: new T.Vector2(8, 8) },
      paws: { value: new T.Vector4() }
    },
    side: T.DoubleSide
  });
  const g = new T.Group();
  const grid = new T.PlaneGeometry(1, 1, 144, 38);
  const { position, uv } = grid.attributes;
  function point(a, b) {
    const flap = breed === 'siamese' ? 0.021 : breed === 'orange' ? 0.009 : 0.003;
    const radius = Math.pow(Math.max(0, Math.cos(b)), 0.615) * (1 + flap * Math.cos(10 * a));
    const sy = pow(Math.sin(b), 0.79);
    const pleat = Math.pow(Math.max(0, -Math.cos(10 * a)), 6) * Math.exp(-(((radius - 0.894) / 0.122) ** 2));
    const x = rx * radius * pow(Math.sin(a), sq);
    const z = rz * radius * pow(Math.cos(a), sq);
    const fold = breed === 'american' ? 0.175 * smooth(2.28, 3.37, z - x) : 0;
    const y = h * sy * (1 - 0.052 * pleat) + fold + 0.015 * Math.sin(4 * x + z * 1.8) * radius;
    return V(x, y, z);
  }
  for (let i = 0; i < position.count; i++) {
    const q = point(uv.getX(i) * TAU, (uv.getY(i) - 0.5) * Math.PI);
    position.setXYZ(i, q.x, q.y, q.z);
  }
  g.add(new T.Mesh(grid, mat));
  const seam = Array.from({ length: 148 }, (_, i) => point((i / 148) * TAU, 0));
  const trim = new T.MeshPhongMaterial({ color: rim, shininess: 12, toneMapped: false });
  g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(seam, true), 192, 0.032, 7, true), trim));
  if (breed === 'golden') {
    const tassels = new T.InstancedMesh(new T.CylinderGeometry(0.029, 0.038, 0.219, 7), trim, 36);
    const tassel = new T.Object3D();
    for (let i = 0; i < 36; i++) {
      const a = (i - 17.5) * 0.026;
      tassel.position.copy(point(a, 0)).add(V(0, -0.03, 0.068));
      tassel.rotation.set(1.05 + 0.16 * Math.sin(5 * i), a, 0);
      tassel.updateMatrix();
      tassels.setMatrixAt(i, tassel.matrix);
    }
    g.add(tassels);
  }
  // The top is at the animal's ground plane. The raised edge cups its paws.
  const outline=Array.from({length:20},(_,i)=>point(i*TAU/20,0));
  return { g, mat, h, rx, outline };
}
const restful = new Set(['idle', 'sit', 'daze', 'lie', 'curl', 'loaf','loaf_paws', 'chin_rest', 'sleep', 'sunbathe',
  'company','lovie','belly_sun','paws_sleep','nod_off','pillow_chin','soft_knead']);
export class Bed {
  constructor(root) {
    this.root = root;
    this.blanket = new Blanket(root);
    this.level = 0;
    this.quiet = 0;
  }
  update(a, dt, mode) {
    this.blanket.update(a, dt);
    const pose = a.lastPose;
    const prev = this.level;
    dt = clamp(dt, 0, 0.1);
    const relax =
      restful.has(a.layer?.base || a.action) ||
      (prev > 0.4 &&
        ['pat', 'pet', 'wink', 'slow_blink', 'listen', 'look', 'yawn', 'groom', 'wake'].includes(a.action));
    this.quiet = relax ? this.quiet + dt : 0;
    const want =
      !a.encounter &&
      mode !== 'off' &&
      (mode === 'always' ||
        (relax && (a.action === 'sleep' || pose.lie > 0.38 || this.quiet > 4.5 || prev > 0.25)));
    this.level = clamp(prev + dt * (want ? 0.85 : -1.52));
    const k = smooth(0, 1, this.level);
    a.bedWeight = k;
    a.bedBounds = null;
    if (!this.level) {
      if (this.seat) this.seat.g.visible = false;
      return;
    }
    if (!this.seat) {
      this.seat = build(a.breed);
      this.root.add(this.seat.g);
    }
    const { g, mat, h } = this.seat;
    g.visible = true;
    const size = a.rig.root.scale.x;
    const stretched=clamp(Math.max(pose.sideRest||0,pose.bellyUp||0));
    // Fit the cushion to the reclining cat. The head can rest further left
    // than the pelvis, so stretching it symmetrically misses the near cheek.
    const side=clamp(pose.sideRest||0);
    const supine=side*(pose.sun||0);
    const swell=size*(.55+.45*k)*(1+.023*(a.condition||0));
    g.scale.set(swell*(1+.357*stretched+.178*supine), k*size, swell*(1+.115*stretched+.078*supine));
    g.position.set(-size*(.267*side+.311*supine),-h*.76*k*size,size*(-.045+.297*side-.153*supine));
    if(a.nookAt){g.position.x+=a.nookAt.x;g.position.z+=a.nookAt.z;}
    g.updateMatrix();
    a.bedBounds=this.seat;
    const { uniforms } = mat;
    // The shader samples unscaled fabric coordinates. Convert contact
    // shadows into the same space even while the cushion is unfolding.
    const fabricAt=node=>{
      const q=node.getWorldPosition(V());
      return q.set((q.x-g.position.x)/g.scale.x,q.y/size,(q.z-g.position.z)/g.scale.z);
    };
    const cheek=fabricAt(a.rig.head);
    uniforms.cheek.value.set(cheek.x, cheek.y < 1.53 ? cheek.z : 8);
    const force = clamp(1 - pose.stand + pose.lie + 0.25 * pose.bow);
    const center=fabricAt(a.rig.torso);
    uniforms.weight.value.lerp(V(center.x, center.z, force), 1 - Math.exp(-dt * 5.8));
    const feet = a.rig.legs.filter((l) => l.front);
    const xy = feet.map(l=>fabricAt(l.foot));
    uniforms.paws.value.set(xy[0].x, xy[0].z, xy[1].x, xy[1].z);
  }
}
