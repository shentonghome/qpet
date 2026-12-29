import * as T from '../three.js';
import {coatPlan} from '../miniDetail.js';
import {paintedRGB,portraitLight,windowKey} from '../daylight.js';
import {houseUniforms,peltLight} from '../windowLight.js';
import { V, TAU, PI, clamp, lerp } from '../math.js';
const { sin, cos, abs, sqrt, max, pow, min } = Math;

// The Devon's skin and curled fibres share a field in bind space. The
// direction of each small ripple is (x,y) and z is its height.
export function devonCurl({x,y,z}, out) {
  const u=x*23-z*9+1.58*sin(y*12+x*6);
  const v=y*24+z*12+1.11*cos(x*18-z*5);
  const s=u+.72*sin(v), t=v-.67*sin(u);
  return out.set(sin(s)*cos(t),sin(t)*cos(s),cos(s)*cos(t));
}

// Local, seeded coat generation. Colors in these shaders are authored in display space.
// The desktop window is 240 px wide, so use fewer, slightly wider fibers than the close-up study.
export function makeStudio(S, transfer) {
  const density = S.density ?? .34;
  const brush={hackles:{value:new T.Vector2()},strokeDir:{value:new T.Vector3()},press:{value:new T.Vector4(0,0,0,0)},
    pat:{value:new T.Vector4(0,0,0,0)},
    ruffle:{value:new T.Vector4(0,0,0,0)},season:{value:new T.Vector2()},
    contactFrame:{value:new T.Vector4(0,0,0,1)}};
  const dark = { value: 0 },
    mouth = { value: 0 },
    opening = { value: new T.Vector4() },
    moodCurve = { value: 0 };
  let seed = 749;
  function receive(kind,m,n) {
    const data=transfer.read(kind,m,n);
    seed=data.seed;
    return data.geo;
  }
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
    // The palette is authored in display RGB. Convert once, only for the
    // scene-linear lens. Tiny windows without an offscreen pass stay direct.
    const i=f.lastIndexOf('}');
    const fragmentShader='uniform vec4 portraitLight; uniform vec3 windowKey;\n'+f.slice(0,i)+`
      ${paintedRGB}
    }`;
    return new T.ShaderMaterial({vertexShader:v,fragmentShader,uniforms:{...uniforms,portraitLight,windowKey},...more});
  }
  const attr = (a, d = 3) => new T.Float32BufferAttribute(a, d);
  const gleam = { value: V() },
    throat = { value: V() };
  const lightV = `
attribute vec3 tint;
#ifdef EAR_BEND
 uniform vec3 bendEar;
#endif
#ifdef HAIR
 attribute float fibre;
 uniform vec2 season;
 uniform vec4 press,ruffle;
 #if defined(TRUNK) || defined(BIB)
 uniform vec4 pat;
 #endif
 #ifdef BIB
 uniform mat4 chinSpace,chinWorld;
 #endif
 uniform vec3 strokeDir;
 #if defined(TRUNK) || defined(BRUSH_TAIL)
 uniform vec2 hackles;
 #endif
#endif
varying vec3 col,norm,eye,pos,world;
uniform vec4 contactFrame;
#ifdef COLLAR
 uniform mat4 bandSpace,bandWorld;
#endif
#ifdef TRUNK
 uniform vec4 sections[33];
#endif
#ifdef BENT
 uniform mat4 frame[21];
 uniform float length0, haunch;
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
 #ifdef EAR_BEND
 // A tapered displacement deforms the fabric of the ear around its
 // fixed root. Move the shell, edge hairs and inner velvet together.
 float f=smoothstep(.06,1.15,abs(local.y));
 local+=bendEar*f;
 normal0.y-=dot(normal0,bendEar)*sign(position.y)*1.36*sqrt(max(0.,4.*f*(1.-f)));
 #endif
 world=(modelMatrix*vec4(local,1.)).xyz;
 col=tint;norm=normalMatrix*normal0;pos=position;
 #ifdef HAIR
 // Only existing dark cocoa points change with long-term warmth. Eyes,
 // whiskers, fabric and the pale bib are outside this mask. Keep roots
 // anchored while the tips of the winter undercoat lift slightly.
 if(abs(season.y)>.001){
   float points=(1.-smoothstep(.36,.922,tint.r))*smoothstep(.012,.083,tint.r-tint.b);
   col*=1.-.261*season.y*points;
 }
 if(fibre>0.&&abs(season.x)>.001){
   // The finest fibres around the ankles and ears are very short. Even
   // a light summer coat must retain its silhouette above the base mesh.
   float loft=season.x>0.?.014:.002;
   world+=mat3(modelMatrix)*normal0*(loft*season.x*fibre);
 }
 // Lift only the tips. Cluster the guard hairs in bind space so that
 // adjacent strands stay together when the spine flexes and the tail turns.
 #ifdef TRUNK
 if(fibre>0. && hackles.x>.001){
   float nape=smoothstep(-.06,.76,-position.z)*(1.-smoothstep(.76,.99,abs(position.y)));
   float guard=sin(48.*position.x+7.*sin(14.*position.y+position.z*6.));
   float lift=hackles.x*nape*fibre;
   world+=mat3(modelMatrix)*(normalize(normal0)*(.156+.052*guard)+vec3(.013*guard,-.046,0.))*lift;
   norm+=normalMatrix*vec3(.118*guard,-.24,0.)*lift;
   col*=1.+.086*lift;
 }
 #endif
 #ifdef BRUSH_TAIL
 if(fibre>0. && hackles.y>.001){
   float brush=hackles.y*smoothstep(.02,.24,.05*s)*(1.-.47*smoothstep(.88,1.,.05*s));
   float tuft=sin(dot(position,vec3(29.,19.,31.))+sin(position.y*13.)*2.);
   world+=mat3(modelMatrix)*normalize(normal0)*fibre*brush*(.118+.031*tuft);
   col*=1.+.12*brush*fibre;
 }
 #endif
 #if defined(TRUNK) || defined(BIB)
 // Bend the undercoat and its fibres as a single pressure patch. The
 // outer shoulder of the patch moves out a little as the centre sinks.
 if(abs(pat.w)>.0003){
   vec3 d=(world-press.xyz)/max(.01,pat.x);
   float r2=dot(d,d);
   if(r2<1.){
     vec3 n=normalize(norm);
     vec3 viewDelta=mat3(viewMatrix)*d;
     float edge=1.-r2;
     float weight=edge*edge*(1.-4.15*r2);
     float derivative=edge*(-6.15+12.45*r2);
     world-=normalize(mat3(modelMatrix)*normal0)*weight*pat.w;
     norm=n+(viewDelta-n*dot(viewDelta,n))*(2.*pat.w*derivative/pat.x);
     col*=1.-.06*weight*pat.w/pat.x;
   }
 }
 #endif
 // The loose tips follow the hand. Head, ears, paws and tail keep their
 // original skeleton, independently of the torso pressure patch.
 if(fibre>0. && abs(press.w)>.001){
   vec3 d=(world-press.xyz)/max(.01,contactFrame.w);
   float pulse=smoothstep(.6,1.15,abs(press.w));
   float area=press.w*(1.-smoothstep(.002,.194+.119*pulse,dot(d,d)))*fibre;
   #if defined(TRUNK) || defined(BIB)
   area*=1.-.79*smoothstep(.001,.032,abs(pat.w)/max(.01,pat.x));
   #endif
   vec3 outward=normalize(mat3(modelMatrix)*normal0);
   vec3 tangent=strokeDir-outward*dot(outward,strokeDir);
   world+=(tangent*.058-outward*(.055+.041*pulse))*area*contactFrame.w;
   col*=1.-.069*area;
 }
 #ifdef TRUNK
 if(fibre>0. && ruffle.w>.001){
   vec3 d=(position-ruffle.xyz)*vec3(1.,.82,1.);
   float tuft=ruffle.w*(1.-smoothstep(.009,.448,dot(d,d)))*fibre;
   float v=sin(dot(position,vec3(43.6,61.7,58.1)));
   world+=mat3(modelMatrix)*(normal0*(.039+.034*v)+vec3(v*.022,.058,.0))*tuft;
   norm+=normalMatrix*vec3(.138*v,.166,.0)*tuft;
 }
 #endif
 #endif
 #ifdef BIB
 // The head can roll or turn independently of both shoulders. Fit the
 // leading edge of the bib to a soft, head-local wedge below the jaw.
 vec3 jaw=(chinSpace*vec4(world,1.)).xyz;
 float under=(1.-smoothstep(.53,1.03,abs(jaw.x)))*smoothstep(-1.24,-.81,jaw.y)
   *(1.-smoothstep(-.39,.08,jaw.y))*smoothstep(-.24,.39,jaw.z);
 if(under>.001){
   jaw.z-=under*(.176+.094*fibre);
   jaw.y-=under*(.058+.056*fibre);
   world=(chinWorld*vec4(jaw,1.)).xyz;
   col*=1.-.054*under;
 }
 #endif
 #ifdef COLLAR
 // Compress the pile inside the collar in its own moving frame, then
 // release gradually above and below each stitched edge.
 vec3 knit=(bandSpace*vec4(world,1.)).xyz;
 float r=length(knit.xz);
 float dy=abs(knit.y+.052*knit.z/.815);
 float pressure=(1.-smoothstep(.102,.24,dy))*(1.-smoothstep(1.034,1.192,r));
 if(pressure>.0 && r>.796) {
   knit.xz*=mix(1.,.796/r,pressure);
   world=(bandWorld*vec4(knit,1.)).xyz;
   col*=1.-.058*pressure;
 }
 #endif
 #ifdef BENT
 // Continue the warm saddle across the outside of the folded thigh.
 float sock=haunch*smoothstep(.115,.437,s*.05)*(1.-smoothstep(.49,.745,s*.05));
 col*=1.-vec3(.057,.123,.145)*sock;
 col+=haunch*vec3(.083,.047,.034)*smoothstep(.49,.72,s*.05);
 #endif
 #if defined(TRUNK) || defined(HAIR)
 // The underside of the soft coat flattens progressively against the floor.
 // View-space normals follow the derivative of that compression.
 // The dollhouse is translated under the host. A visitor's feet may
 // therefore be well below world zero when the host is on a sofa.
 float pileHeight=.085*contactFrame.w;
 float above=world.y-contactFrame.y;
 if(above<pileHeight){
   float compression=exp(above/pileHeight-1.);
   world.y=contactFrame.y+pileHeight*compression;
   vec3 up=viewMatrix[1].xyz;
   norm+=up*dot(up,norm)*(1./max(.04,compression)-1.);
 }
 #endif
 vec4 mv=viewMatrix*vec4(world,1.);
 eye=-mv.xyz;
 gl_Position=projectionMatrix*mv;
}`;
  function surfaceMat(style) {
    return shader(
      lightV,
      `
varying vec3 col,norm,eye,pos,world;
uniform vec4 contactFrame;
uniform float night;
${peltLight}
uniform float mouth,moodCurve,lipSpan;
uniform vec4 opening;
uniform vec3 throat,gleam;
float blob(vec3 delta,vec3 radii){
 vec3 scaled=delta/radii;
 return exp(-dot(scaled,scaled));
}
float occlusion(vec3 p){
 vec3 local=(p-contactFrame.xyz)/contactFrame.w;
 float occ=.241*(1.-smoothstep(.0,.191,local.y));
 occ+=.0*blob(p-gleam+vec3(-.022,.021,.026),vec3(.169,.19,.235));
 occ+=.0*blob(p-gleam+vec3(-.07,.056,.04),vec3(.266,.261,.24));
 #ifndef MUZZLE
 vec3 h=p-throat;
 // Falloff beneath the chin, centred on the current collar pivot.
 occ+=.11*blob(h-vec3(0.,.121,.39),vec3(.638,.259,.657));
 float dist=length(h/vec3(1.224,1.053,1.059));
 occ+=.267*(1.-smoothstep(.995,1.294,dist))*smoothstep(.272,.847,-h.y);
 #endif
 occ+=.154*blob(vec3(abs(local.x),local.yz)-vec3(.00,.51,.1),vec3(.21,.607,1.19));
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
  #ifdef DEVON_COAT
   // A broad soft sheen on the dark curls, with headroom for the white bib.
   float darkFur=1.-smoothstep(.18,.82,col.g);
   c*=.947+.031*darkFur;
   float sheen=pow(shine,6.);
   c+=vec3(.077,.066,.054)*sheen*(.21+.94*darkFur);
   c+=(vec3(.173,.144,.106)*rim+vec3(.145,.127,.097)*glow)*(.34+.88*darkFur);
  #else
   c+=vec3(.027,.023,.02)*pow(shine,11.)+vec3(.162,.11,.081)*rim+vec3(.142,.115,.079)*glow;
  #endif
  #ifdef GROVE
   float band=.72+.19*smoothstep(-.22,-.17,a)+.085*smoothstep(.38,.45,a);
   c=mix(c,col*band+vec3(.044,.032,.029)+vec3(.099,.069,.035)*smoothstep(.58,.64,glow),.32);
   c=mix(vec3(.457,.278,.195),c,.861+.139*smoothstep(.035,.199,f));
   c+=.005*(hash(gl_FragCoord.xy)-.5);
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
 float width=.0115+.0045*smoothstep(-.1,-.01,sx)-.008*smoothstep(.025,.088,sx);
 float groove=length(p-vec2(0.,clamp(p.y,-.398,-.306)))-.011;
 float line=min(edge-width,groove);
 float pore=min(length(p-vec2(.241,-.339)),min(length(p-vec2(.294,-.386)),length(p-vec2(.332,-.326))))-.011;
 #ifdef DOG_LIP
 // A single curved sweep beneath a broad muzzle. The centre remains
 // connected to the nose even when the lips turn up in a smile.
 float d=clamp(p.x/.202,0.,1.);
 float smileLine=-.463-.013*sin(3.141593*d)+.064*pow(d,2.49);
 float widthDog=.017-.009*d*d;
 float arch=length(vec2(max(0.,p.x-.202),p.y-smileLine))-widthDog;
 float vertical=length(vec2(p.x,p.y-clamp(p.y,-.461,-.337)))-.008;
 line=min(arch,vertical);
 pore=1.;
 #endif
 float aa=clamp(.52*fwidth(line),.001,.009);
 float ink=1.-smoothstep(-aa,aa,line);
 float dots=1.-smoothstep(-.004,.004,pore);
 float front=smoothstep(.642,.812,pos.z);
 c=mix(c,vec3(.457,.233,.173),.559*dots*front);
 c=mix(c,vec3(.256,.113,.137),ink*front*.975);
 #endif
 c*=1.-occlusion(world)*vec3(.77,.976,.912);
 float moon=max(night*.65,portraitLight.y);
 float edgeLight=pow(clamp(1.-f,0.,1.),1.9);
 vec3 windowDir=mat3(viewMatrix)*windowKey;
 float golden=pow(clamp(dot(n,windowDir)*.7+.32,0.,1.),2.45);
 float blue=pow(max(0.,dot(n,normalize(vec3(-windowDir.x,.4,-.53)))),2.);
 float shade=1.-smoothstep(-.48,.81,dot(n,normalize(vec3(windowDir.x,.73,.43))));
 // Indoor fill stays neutral at night. Confine cool skylight to the rim
 // so that a white coat stays white even on the shaded side.
 c*=mix(vec3(1.022,1.,.978),vec3(.866,.887,.904),shade*(.58+moon*.11));
 c*=1.-.124*moon;
 c+=portraitLight.x*(vec3(1.,.68,.335)*(.051+edgeLight*.59)*golden+
      vec3(.627,.859,1.)*blue*(.035+edgeLight*(.105+.06*moon)));
 c+=vec3(.177,.062,.013)*portraitLight.z*(.35+.65*golden)+vec3(.024,.018,.012)*moon*(1.-shade);
 if(livingSpace.w>0.){
   vec3 fixedNormal=(vec4(n,0.)*viewMatrix).xyz;
   c=houseLight(world*livingSpace.w+livingSpace.xyz,fixedNormal,c,windowKey);
 }
 #ifdef HAIR
  // White undercoats pick up the window, sky and backlight at once.
  // Roll off bright neutral fibres before conversion, including direct
  // (non-HDR) overlays. Leave saturated ginger and dark points alone.
  float high=max(c.r,max(c.g,c.b)),white=smoothstep(.53,.82,min(c.r,min(c.g,c.b)));
  float shoulder=max(0.,high-.712);
  c*=1.-white*(shoulder-shoulder/(1.+2.79*shoulder))/max(high,.712);
 #endif
 #ifdef SATIN
  // A tight wet highlight on noses, a broader reflection on the pads.
  c+=vec3(.22,.147,.117)*pow(shine,68.)+.036*(1.-shade)*rim;
 #endif
 gl_FragColor=vec4(c,1.);
}`,
      { ...brush,...houseUniforms, night: dark, throat, gleam, mouth, opening, moodCurve, lipSpan: { value: S.dogFace?.[3] || (S.dog ? 1.19 : S.breed==='devon' ? .795 : 1) } },
      { defines: { [style]: 1, GROVE: 1, DEVON_COAT: S.breed==='devon' }, side: T.DoubleSide }
    );
  }
  const velvet = surfaceMat('HAIR'),
    fabric = surfaceMat('CLOTH'),
    smoothMat = surfaceMat('SATIN');
  // Parametric surfaces have their own color and ambient occlusion fields.
  function grid(parent, m, n, fn, mat = velvet, reverse = false) {
    const ready=geo=>{
      if(m>=20&&n>=16&&m*n>=1250)geo.userData.lattice={m,n,reverse};
      return mesh(parent,geo,mat);
    };
    if(transfer?.read)return ready(receive('grid',m,n));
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
    if(mat?.defines?.HAIR)geo.setAttribute('fibre',new T.BufferAttribute(new Uint8Array(p.length/3),1,true));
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
    transfer?.record?.('grid',m,n,geo,seed);
    return ready(geo);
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
  function fur(o, count, len, flow, width = 0.007, tuftStrength = null) {
    const [amount, length, girth, ruffle, variation] = S.fur;
    const devon=S.breed==='devon';
    const fleece=devon&&o.userData.fleece;
    const soft=count>40000||fleece;
    // The bib uses five triangles per lock instead of three. Redistribute
    // its existing triangle budget rather than increasing mobile overdraw.
    count = Math.round(count * density * amount * (soft?1.17:1)*(fleece?.6:1));
    // Worker and direct builds must write the same interleaved lock order.
    // Recreate the tiny draw plan on read; only the vertex buffers travel.
    const size=fleece?7:soft?5:3;
    const plan=count>=256?coatPlan(count,size):null;
    if(transfer?.read)return attachCoat(o,receive('fur',count,len),plan);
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
    const P = new Float32Array(count * size*3),
      N = new Float32Array(P.length),
      C = new Float32Array(P.length);
    const ids=soft?new Uint32Array(count*(size-2)*3):null;
    const mid=V(), comb=V(), bow=V(), curlAxis=V();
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
      if(soft&&!devon){
        // Adjacent roots follow the same wave, with loose guard hairs above the undercoat.
        const weight = tuftStrength ? tuftStrength(rt) : 1;
        const phase=rt.z*16+rt.y*25+rt.x*11;
        const flock=weight*sin(phase+sin(rt.x*16-rt.y*9)+1.1*cos(rt.z*11));
        const second=weight*sin(rt.x*33-rt.z*11+rt.y*4+cos(rt.y*18));
        comb.set(.188*second,.192*flock,.146*second);
        dir.add(comb);
        scale*=1+.095*flock+.081*second;
        tc.multiplyScalar(.993+.035*flock+.012*second);
      }
      const guard=soft&&rand()<.177;
      let l = len * (guard?.94+rand()*.416:.42+rand()*.589) * (scale ?? 1);
      if(devon){
        // Two warped fields in bind space. Adjacent fibres turn together
        // into a lock, even when the animal rolls or the neck is stroked.
        const {x:dx,y:dy,z:ridge}=devonCurl(rt,curlAxis);
        const strength=fleece?1:soft?.84:.6;
        curlAxis.set(-dy-.643*dx,.87*dx-.63*dy,.43*dx-.57*dy);
        curlAxis.addScaledVector(nm,-curlAxis.dot(nm)).multiplyScalar(strength);
        dir.addScaledVector(curlAxis,fleece?1.62:1.13);
        l*=(fleece?.94:1.21)*(1+strength*(.386*ridge+.083*dy));
        tc.multiplyScalar(1+strength*((fleece?.135:.095)*ridge+.041*dy));
        if(soft)comb.copy(curlAxis).multiplyScalar(1.04);
      }else if(S.breed==='bichon'){
        const wave=rt.y*38+sin(rt.x*15)*1.64+rt.z*11;
        const curl=cos(33*rt.x+23*rt.z+1.4*sin(wave*.64));
        dir.x+=.613*sin(wave);dir.z+=.62*curl;
        l*=1+.31*cos(wave)+.21*curl;
        tc.multiplyScalar(1+.052*sin(wave));
      }
      dir.addScaledVector(nm, -dir.dot(nm)).normalize();
      side.set(rnd(), rnd(), rnd()).normalize();
      dir
        .addScaledVector(side, devon ? .53*ruffle : ruffle)
        .addScaledVector(nm, (soft?.516:.432) + rand() * 0.391)
        .normalize();
      side
        .crossVectors(dir, side)
        .normalize()
        .multiplyScalar(width * (0.322 + 0.458 * rand()) * (soft?Math.pow(scale,.65)*(guard?.674:1.286):scale));
      tip.copy(rt).addScaledVector(dir, l);
      rt.addScaledVector(nm, -0.0025);
      const val=1+rnd()*variation*(devon?.56:1);
      const slot=plan?plan.slots[h&15]+Math.floor(h/16):h;
      let k=3*size*slot;
      a.copy(rt).sub(side).toArray(P,k);
      a.copy(rt).add(side).toArray(P,k+3);
      nm.toArray(N,k); nm.toArray(N,k+3);
      a.copy(tc).multiplyScalar(val*(soft?.939:.975)).toArray(C,k);
      a.toArray(C,k+3);
      if(fleece){
        // Three short spans taper into a soft hook. The root stays on the
        // skin while the upper section rolls back over its neighbour.
        bow.copy(nm).multiplyScalar(.214).addScaledVector(curlAxis,.348);
        for(let span=1;span<=2;span++){
          const t=span/3, w=span===1?1.01:.576;
          mid.lerpVectors(rt,tip,t).addScaledVector(bow,l*.889);
          a.copy(mid).addScaledVector(side,-w).toArray(P,k+6*span);
          a.copy(mid).addScaledVector(side,w).toArray(P,k+6*span+3);
          a.copy(nm).addScaledVector(curlAxis,span===1?.35:.405).normalize().toArray(N,k+6*span);
          a.toArray(N,k+6*span+3);
          a.copy(tc).multiplyScalar(val*(span===1?.965:1.027)).toArray(C,k+6*span);
          a.toArray(C,k+6*span+3);
        }
        const j=7*h;
        ids.set([j,j+1,j+2,j+2,j+1,j+3,j+2,j+3,j+4,j+4,j+3,j+5,j+4,j+5,j+6],h*15);
        k+=12;
      }else if(soft){
        // Raised middle, tapered tip that falls back along the natural direction of the fur.
        bow.copy(nm).multiplyScalar(.115).addScaledVector(comb,.098);
        if(devon)bow.addScaledVector(nm,.073).addScaledVector(curlAxis,.151);
        if(S.breed==='bichon')bow.addScaledVector(nm,.29);
        mid.lerpVectors(rt,tip,.47).addScaledVector(bow,l);
        a.copy(mid).addScaledVector(side,-.649).toArray(P,k+6);
        a.copy(mid).addScaledVector(side,.649).toArray(P,k+9);
        a.copy(nm).addScaledVector(comb,.331).normalize().toArray(N,k+6);
        a.toArray(N,k+9);
        a.copy(tc).multiplyScalar(val*1.017).toArray(C,k+6);
        a.toArray(C,k+9);
        const j=5*h;
        ids.set([j,j+1,j+2,j+2,j+1,j+3,j+2,j+3,j+4],h*9);
        k+=6;
      }
      tip.toArray(P,k+6);
      nm.addScaledVector(dir, .176).normalize().toArray(N,k+6);
      tc.multiplyScalar(val*(guard?1.109:1.063)).toArray(C,k+6);
    }
    const fg = new T.BufferGeometry();
    if(soft) fg.setIndex(new T.BufferAttribute(ids,1));
    const weights=new Uint8Array(count*size);
    for(let i=0;i<weights.length;i+=size){
      if(fleece){
        weights[i+2]=weights[i+3]=85;
        weights[i+4]=weights[i+5]=170;
      }else if(soft)weights[i+2]=weights[i+3]=119;
      weights[i+size-1]=255;
    }
    fg.setAttribute('fibre',new T.BufferAttribute(weights,1,true));
    fg.setAttribute('position', new T.BufferAttribute(P, 3));
    fg.setAttribute('normal', new T.BufferAttribute(N, 3));
    fg.setAttribute('tint', new T.BufferAttribute(C, 3));
    transfer?.record?.('fur',count,len/length,fg,seed);
    return attachCoat(o,fg,plan);
  }
  function attachCoat(o,fg,plan) {
    if(plan)fg.userData.coat=plan;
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
 c*=1.-.094*portraitLight.y;
 c+=vec3(.54,.277,.064)*portraitLight.z*pow(max(0.,r.z),4.);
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
    dark,brush,
    gleam,
    throat,
    mouth,
    opening,
    moodCurve
  };
  studio.paint = S.pattern(studio);
  return studio;
}
