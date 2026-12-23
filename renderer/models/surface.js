import * as T from '../three.js';
import { V, TAU, PI, clamp, lerp } from '../math.js';
const { sin, cos, abs, sqrt, max, pow, min } = Math;

// Local, seeded coat generation. Colors in these shaders are authored in display space.
// The desktop window is 240 px wide, so use fewer, slightly wider fibers than the close-up study.
export function makeStudio(S) {
  const density = 0.34;
  const dark = { value: 0 },
    mouth = { value: 0 },
    opening = { value: new T.Vector4() },
    moodCurve = { value: 0 };
  let seed = 749;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const rnd = () => 2 * rand() - 1;
  const palettes = {};
  const rgb = (h) => palettes[h] || (palettes[h] = [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]);
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
    mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const group = (p, x = 0, y = 0, z = 0) => {
    let g = new T.Group();
    p.add(g);
    g.position.set(x, y, z);
    return g;
  };
  const mesh = (p, g, m, x = 0, y = 0, z = 0) => {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };
  function shader(v, f, uniforms = {}, more = {}) {
    return new T.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms, ...more });
  }
  const attr = (a, d = 3) => new T.Float32BufferAttribute(a, d);
  const gleam = { value: V() },
    throat = { value: V() };
  const lightV = `
attribute vec3 tint;
varying vec3 col,norm,eye,pos,world;
#ifdef TRUNK
 uniform vec4 sections[33];
#endif
#ifdef BENT
 uniform mat4 frame[21];
 uniform float length0;
#endif
void main(){
 vec3 local=position,normal0=normal;
 #ifdef BENT
 float s=clamp(-position.y/length0,0.,1.)*20.;
 int i=min(19,int(s));
 mat4 bone=frame[i]*(1.-(s-float(i)))+frame[i+1]*(s-float(i));
 local=(bone*vec4(position.x,position.y+s*.05*length0,position.z,1.)).xyz;
 normal0=mat3(bone)*normal;
 #endif
 #ifdef TRUNK
 // Pose each cross-section of the pelt and its fibres together. Transform
 // normals by the inverse transpose of this local stretch and shear.
 float u=clamp(position.y+1.,0.,2.)*16.;
 int j=min(31,int(u));
 float blend=u-float(j);
 vec4 a=sections[j],b=sections[j+1],q=mix(a,b,blend);
 vec4 slope=8.*mix(b-sections[max(0,j-1)],sections[min(32,j+2)]-a,blend);
 local.xz=position.xz*q.xy+q.zw;
 normal0.xz=normal.xz/q.xy;
 normal0.y-=dot(normal0.xz,position.xz*slope.xy+slope.zw);
 #endif
 world=(modelMatrix*vec4(local,1.)).xyz;
 col=tint;norm=normalMatrix*normal0;pos=position;
 #ifdef TRUNK
 // The underside of the soft coat flattens progressively against the floor.
 // View-space normals follow the derivative of that compression.
 if(world.y<.085){
   float compression=exp((world.y-.085)/.085);
   world.y=.085*compression;
   vec3 up=viewMatrix[1].xyz;
   norm+=up*dot(up,norm)*(1./max(.04,compression)-1.);
 }
 vec4 mv=viewMatrix*vec4(world,1.);
 #else
 vec4 mv=modelViewMatrix*vec4(local,1.);
 #endif
 eye=-mv.xyz;
 gl_Position=projectionMatrix*mv;
}`;
  function surfaceMat(style) {
    return shader(
      lightV,
      `
varying vec3 col,norm,eye,pos,world;
uniform float night;
uniform float mouth,moodCurve,lipSpan;
uniform vec4 opening;
uniform vec3 throat,gleam;
float blob(vec3 delta,vec3 radii){
 vec3 scaled=delta/radii;
 return exp(-dot(scaled,scaled));
}
float occlusion(vec3 p){
 float occ=.31*(1.-smoothstep(.0,.195,p.y));
 occ+=.33*blob(p-gleam+vec3(-.022,.021,.026),vec3(.169,.19,.235));
 occ+=.132*blob(p-gleam+vec3(-.07,.056,.04),vec3(.266,.261,.24));
 occ+=.222*blob(p-throat,vec3(.914,.327,.907));
 occ+=.154*blob(vec3(abs(p.x),p.yz)-vec3(.00,.51,.1),vec3(.21,.607,1.19));
 return min(.69,occ);
}
float hash(vec2 p){vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
void main(){
 vec3 n=normalize(norm),v=normalize(eye);
 vec3 key=normalize(vec3(-.53,.76,.62)),fill=normalize(vec3(.75,.2,.46)),back=normalize(vec3(.57,.76,-.36));
 float a=dot(n,key),b=dot(n,fill),f=clamp(dot(n,v),0.,1.);
 float rim=pow(1.-f,3.),glow=pow(max(dot(n,back),0.),2.);
 vec3 c=col*(vec3(.691,.636,.689)+vec3(.304,.342,.331)*smoothstep(-.66,.93,a)+vec3(.071,.08,.092)*max(0.,b)+vec3(.047,.038,.017)*n.y);
 c+=vec3(.069,.035,.021)*max(0.,-n.y)*(.75+.25*col);
 float shine=max(0.,dot(normalize(key+v),n));
 #ifdef HAIR
  c+=vec3(.027,.023,.02)*pow(shine,11.)+vec3(.135,.109,.097)*rim+vec3(.191,.16,.122)*glow;
  #ifdef GROVE
   float band=.72+.19*smoothstep(-.22,-.17,a)+.085*smoothstep(.38,.45,a);
   c=mix(c,col*band+vec3(.045,.025,.023)+vec3(.099,.069,.035)*smoothstep(.58,.64,glow),.32);
   c=mix(vec3(.241,.146,.139),c,.695+.305*smoothstep(.035,.199,f));
   c+=.025*(hash(gl_FragCoord.xy)-.5);
  #endif
 #elif defined(CLOTH)
  vec2 uv=vec2(pos.x+.63*pos.y,pos.z-.83*pos.y)*245.;
  float knit=.29*sin(uv.x+sin(uv.y))+.24*cos(uv.y)+.47*(hash(floor(uv*2.))-.5);
  c+=.046*knit+vec3(.114,.09,.093)*rim+vec3(.062,.048,.029)*pow(shine,12.);
 #else
  c+=vec3(.09,.082,.067)*rim+vec3(.155,.134,.112)*pow(shine,34.)+vec3(.045,.042,.039)*pow(shine,7.);
 #endif
 #ifdef MUZZLE
 // The solid palate and tongue sit behind this elliptical opening.
 if(mouth>.035 && pos.z>.64){
   float ux=pos.x/opening.x;
   float uy=(pos.y-opening.z-opening.w*ux*ux)/opening.y;
   if(ux*ux+uy*uy<1.) discard;
 }
 // Closed lip seam, philtrum and whisker dots.
 // Bounded circular arcs give the lip corners small rounded ends.
 vec2 p=vec2(abs(pos.x),pos.y);
 // The smile is on the skin, so an opening mouth remains attached even in profile.
 p.x/=lipSpan;
 p.y-=moodCurve*.070*smoothstep(.04,.2,p.x);
 vec2 q=p-vec2(.099,-.348);
 vec2 arm=normalize(vec2(q.x,min(q.y,-.004)));
 float sx=clamp(.111*arm.x,-.099,.087);
 float edge=length(q-vec2(sx,-sqrt(.012321-sx*sx)));
 float width=.012+.0045*smoothstep(-.1,-.01,sx)-.008*smoothstep(.025,.088,sx);
 float groove=length(p-vec2(0.,clamp(p.y,-.398,-.306)))-.011;
 float line=min(edge-width,groove);
 float pore=min(length(p-vec2(.241,-.339)),min(length(p-vec2(.294,-.386)),length(p-vec2(.332,-.326))))-.011;
 float aa=clamp(.52*fwidth(line),.001,.009);
 float ink=1.-smoothstep(-aa,aa,line);
 float dots=1.-smoothstep(-.004,.004,pore);
 float front=smoothstep(.642,.812,pos.z);
 c=mix(c,vec3(.314,.154,.131),.61*dots*front);
 c=mix(c,vec3(.155,.077,.089),ink*front*.975);
 #endif
 c*=1.-occlusion(world)*vec3(.77,.976,.912);
 c=mix(c,c*vec3(.885,.872,.99)+vec3(.02,.01,.036),night*.75);
 gl_FragColor=vec4(c,1.);
}`,
      { night: dark, throat, gleam, mouth, opening, moodCurve, lipSpan: { value: S.dog ? 1.19 : 1 } },
      { defines: { [style]: 1, GROVE: 1 }, side: T.DoubleSide }
    );
  }
  const velvet = surfaceMat('HAIR'),
    fabric = surfaceMat('CLOTH'),
    smoothMat = surfaceMat('SATIN');
  // Parametric surfaces have their own color and ambient occlusion fields.
  function grid(parent, m, n, fn, mat = velvet, reverse = false) {
    const p = [],
      c = [],
      uv = [],
      index = [];
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= m; i++) {
        let u = i / m,
          v = j / n,
          [x, y, z, color] = fn(u, v);
        p.push(x, y, z);
        c.push(...color);
        uv.push(u, v);
        if (i < m && j < n) {
          const a = j * (m + 1) + i,
            b = a + m + 1;
          if (reverse) index.push(a, b, a + 1, a + 1, b, b + 1);
          else index.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', attr(p));
    geo.setAttribute('tint', attr(c));
    geo.setAttribute('uv', attr(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    // Weld normals at the seam.
    const ns = geo.attributes.normal,
      ps = geo.attributes.position;
    for (let j = 0; j <= n; j++) {
      let a = j * (m + 1),
        b = a + m;
      if (V().fromBufferAttribute(ps, a).distanceToSquared(V().fromBufferAttribute(ps, b)) < 1e-9) {
        let q = V().fromBufferAttribute(ns, a).add(V().fromBufferAttribute(ns, b)).normalize();
        ns.setXYZ(a, q.x, q.y, q.z);
        ns.setXYZ(b, q.x, q.y, q.z);
      }
    }
    return mesh(parent, geo, mat);
  }
  function oval(parent, x, y, z, rx, ry, rz, color, mat = velvet, m = 64, n = 40, alter) {
    const o = grid(
      parent,
      m,
      n,
      (u, v) => {
        let a = (u - 0.5) * TAU,
          b = PI * (v - 0.5);
        let q = V(rx * sin(a) * cos(b), ry * sin(b), rz * cos(a) * cos(b));
        if (alter) alter(q, a, b);
        return [q.x, q.y, q.z, typeof color === 'function' ? color(q, a, b) : rgb(color)];
      },
      mat
    );
    o.position.set(x, y, z);
    return o;
  }

  // Sample each surface by area, then groom tapered fibers in the local tangent plane.
  function fur(o, count, len, flow, width = 0.007) {
    const [amount, length, girth, ruffle, variation] = S.fur;
    count = Math.round(count * density * amount);
    len *= length;
    width *= girth * 1.33;
    const geo = o.geometry,
      { position: p, normal: n, tint: c } = geo.attributes,
      i = geo.index.array;
    let sum = 0,
      sums = [],
      a = V(),
      b = V(),
      d = V(),
      rt = V(),
      nm = V(),
      tc = V(),
      dir = V(),
      side = V(),
      tip = V();
    for (let k = 0; k < i.length; k += 3) {
      a.fromBufferAttribute(p, i[k]);
      b.fromBufferAttribute(p, i[k + 1]).sub(a);
      d.fromBufferAttribute(p, i[k + 2]).sub(a);
      sum += b.cross(d).length();
      sums.push(sum);
    }
    const P = new Float32Array(count * 9),
      N = new Float32Array(count * 9),
      C = new Float32Array(count * 9);
    function bary(out, at, k, r, t) {
      return out
        .fromBufferAttribute(at, i[k])
        .multiplyScalar(1 - r - t)
        .addScaledVector(b.fromBufferAttribute(at, i[k + 1]), r)
        .addScaledVector(d.fromBufferAttribute(at, i[k + 2]), t);
    }
    let j = 0;
    for (let h = 0; h < count; h++) {
      let area = ((h + rand()) / count) * sum;
      while (j < sums.length - 1 && sums[j] < area) j++;
      let r = rand(),
        t = rand();
      if (r + t > 1) {
        r = 1 - r;
        t = 1 - t;
      }
      bary(rt, p, j * 3, r, t);
      bary(nm, n, j * 3, r, t).normalize();
      bary(tc, c, j * 3, r, t);
      dir.set(0, -1, 0);
      let scale = flow ? flow(rt, nm, dir) : 1;
      let l = len * (0.47 + rand() * 0.77) * (scale ?? 1);
      dir.addScaledVector(nm, -dir.dot(nm)).normalize();
      side.set(rnd(), rnd(), rnd()).normalize();
      dir
        .addScaledVector(side, ruffle)
        .addScaledVector(nm, 0.47 + rand() * 0.37)
        .normalize();
      side
        .crossVectors(dir, side)
        .normalize()
        .multiplyScalar(width * (0.31 + 0.43 * rand()) * (scale ?? 1));
      tip.copy(rt).addScaledVector(dir, l);
      rt.addScaledVector(nm, -0.0025);
      let val = 1.001 + rnd() * variation,
        k = 9 * h;
      a.copy(rt).sub(side).toArray(P, k);
      a.copy(rt)
        .add(side)
        .toArray(P, k + 3);
      tip.toArray(P, k + 6);
      nm.toArray(N, k);
      nm.toArray(N, k + 3);
      nm.addScaledVector(dir, 0.1)
        .normalize()
        .toArray(N, k + 6);
      tc.multiplyScalar(val * 0.974).toArray(C, k);
      tc.toArray(C, k + 3);
      tc.multiplyScalar(1.079).toArray(C, k + 6);
    }
    const fg = new T.BufferGeometry();
    fg.setAttribute('position', new T.BufferAttribute(P, 3));
    fg.setAttribute('normal', new T.BufferAttribute(N, 3));
    fg.setAttribute('tint', new T.BufferAttribute(C, 3));
    const hairs = mesh(o, fg, velvet);
    hairs.userData.fur = true;
    hairs.raycast = () => {};
    return hairs;
  }
  function tube(parent, pts, rad, color, mat = smoothMat, m = 36, n = 9, closed = false) {
    const path = new T.CatmullRomCurve3(
      pts.map((p) => (Array.isArray(p) ? V(...p) : p)),
      closed
    );
    const frames = path.computeFrenetFrames(m, closed);
    return grid(
      parent,
      n,
      m,
      (u, v) => {
        const j = Math.round(v * m),
          a = TAU * u,
          r = typeof rad === 'function' ? rad(v) : rad;
        let q = path
          .getPointAt(v)
          .addScaledVector(frames.normals[j], cos(a) * r)
          .addScaledVector(frames.binormals[j], sin(a) * r);
        return [q.x, q.y, q.z, typeof color === 'function' ? color(q, v) : rgb(color)];
      },
      mat
    );
  }

  const gold = shader(
    `
 varying vec3 normalV,dir;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);normalV=normalMatrix*normal;dir=-p.xyz;gl_Position=projectionMatrix*p;}
`,
    `
 varying vec3 normalV,dir;
 void main(){
 vec3 n=normalize(normalV),v=normalize(dir),r=reflect(-v,n);
 float h=r.y;float f=max(dot(v,n),0.);
 vec3 c=mix(vec3(.74,.292,.054),vec3(1.,.68,.193),smoothstep(-.96,-.42,h));
 c=mix(c,vec3(.655,.244,.035),smoothstep(-.38,-.09,h));
 c=mix(c,vec3(1.,.79,.226),smoothstep(-.12,.24,h));
 c=mix(c,vec3(1.,.946,.655),smoothstep(.27,1.,h));
 c+=vec3(.58,.59,.63)*pow(max(0.,dot(r,normalize(vec3(-.69,.58,.62)))),16.);
 c+=vec3(.41,.36,.27)*pow(max(0.,dot(r,normalize(vec3(.75,.3,.56)))),22.);
 c+=vec3(.62,.55,.36)*pow(1.-f,3.);
 c*=.9+.1*n.y;
 gl_FragColor=vec4(c,1.);
}`,
    {},
    { side: T.DoubleSide }
  );
  function ring(p, x, y, z, r, w, m) {
    const o = mesh(p, new T.TorusGeometry(r, w, 12, 56), m, x, y, z);
    return o;
  }
  const [cream, ivory, sand, cocoa, seal, pink] = S.coat.map((k) => rgb(parseInt(k, 16)));
  const studio = {
    S,
    rand,
    rnd,
    rgb,
    mix,
    mul,
    group,
    mesh,
    shader,
    grid,
    oval,
    fur,
    tube,
    ring,
    surfaceMat,
    velvet,
    fabric,
    smoothMat,
    gold,
    cream,
    ivory,
    sand,
    cocoa,
    seal,
    pink,
    dark,
    gleam,
    throat,
    mouth,
    opening,
    moodCurve
  };
  studio.paint = S.pattern(studio);
  return studio;
}
