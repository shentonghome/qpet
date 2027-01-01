import * as T from './three.js';
import {daylight,portraitLight,windowKey} from './daylight.js';
import {bindDaylight} from './windowLight.js';

const v=value=>({value});
const plane=`
varying vec2 uv0;
void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`;
// Read the depth of the solar disc at the four vertices of the existing
// resolve quad. A twig obscures only part of it. No readback, extra target
// or additional full-scene render is needed.
const solarPlane=`
varying vec2 uv0;
varying float openSky;
uniform vec4 solar;
uniform vec2 pixel;
uniform sampler2D depthMap;
void main(){
  uv0=uv;
  gl_Position=vec4(position.xy,0.,1.);
  openSky=0.;
  if(solar.z>.001){
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 t=solar.xy+vec2(float(x),float(y))*solar.w*pixel*.61;
      openSky+=step(.999998,textureLod(depthMap,t,0.).x);
    }
    openSky*=solar.z/9.;
  }
}`;
function pass(shader,uniforms,vertexShader=plane){
  const m=new T.ShaderMaterial({vertexShader,fragmentShader:shader,uniforms,depthWrite:false,depthTest:false,toneMapped:false});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),m);
  quad.frustumCulled=false;return quad;
}
function buffer(w,h,type,depth=false){
  const rt=new T.WebGLRenderTarget(w,h,{depthBuffer:depth,stencilBuffer:false,type,generateMipmaps:false});
  if(depth)rt.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);
  return rt;
}
// Only matching counts for the colour and depth attachments are safe.
// A driver's global MAX_SAMPLES may not apply to floating-point colour.
function supportedSamples(gl,format){
  const counts=f=>gl.getInternalformatParameter(gl.RENDERBUFFER,f,gl.SAMPLES)||[];
  const colors=counts(format),depths=counts(gl.DEPTH_COMPONENT24);
  return [4,2].filter(n=>colors.includes(n)&&depths.includes(n));
}
export function portraitSamples(counts,w,h,mobile,room){
  // Use only sample counts shared by the color and depth attachments.
  // The tiny overlay bypasses this pass. Large buffers already supersample.
  const budget=mobile?(room?3350000:2600000):(room?7600000:6400000);
  return counts.find(n=>n*w*h<=budget)||0;
}
// Downsample highlights in linear light. Two low-resolution passes keep the
// radius in screen space, independently of the pet's size and device DPI.
const filter=`
varying vec2 uv0;
uniform sampler2D source;
uniform vec2 stepUV;
uniform float extract;
vec3 readLight(float x){
  vec3 c=texture2D(source,uv0+stepUV*x).rgb;
  if(extract>.5)c*=smoothstep(.41,.97,dot(c,vec3(.29,.57,.14)));
  return min(vec3(3.),c);
}
void main(){
  vec3 c=readLight(0.)*.21;
  c+=(readLight(-1.38)+readLight(1.38))*.247;
  c+=(readLight(-3.24)+readLight(3.24))*.117;
  c+=(readLight(-5.2)+readLight(5.2))*.031;
  gl_FragColor=vec4(c,1.);
}`;
const compose=`
varying vec2 uv0;
uniform sampler2D source,depthMap,light;
uniform vec2 pixel,planes,resolveOffset;
uniform vec4 style;
uniform float bloom;
uniform vec2 samples;
uniform vec4 solar;
varying float openSky;
float iris(vec2 offset,float radius){
  vec2 p=abs(offset);
  float aperture=max(p.y,dot(p,vec2(.866,.5)))/radius;
  return (1.-smoothstep(.81,1.07,aperture))*(.52+.48*smoothstep(.5,.91,aperture));
}
float depthAt(vec2 p){
  float z=textureLod(depthMap,p,0.).r;
  return planes.x*planes.y/max(.0001,planes.y*(1.-z)+z*planes.x);
}
void main(){
  vec2 tap=uv0+resolveOffset;
  vec4 raw=texture2D(source,tap);
  if(raw.a<.002){gl_FragColor=vec4(0.);return;}
  vec3 base=raw.rgb/raw.a;
  float focus=style.x;
  float z=depthAt(tap);
  vec3 rgb=base;
  // Aperture follows the animal in metres. Never defocus the HUD, editors,
  // close companions or a transparent desktop. Reject foreground samples.
  float dist=abs(z-focus)/max(.8,focus);
  float coc=smoothstep(.106,1.04,dist)*style.y;
  if(coc>.15&&raw.a>.98){
    float sum=1.;
    vec2 d=vec2(.99,.12);
    for(int i=0;i<10;i++){
      if(float(i)>=samples.x)break;
      vec2 p=tap+d*pixel*(coc*sqrt((float(i)+.5)/samples.x));
      float keep=smoothstep(-.24,-.055,(depthAt(p)-z)/max(z,.3));
      vec4 neighbor=textureLod(source,p,0.);
      float weight=keep*(1.+.66*max(max(neighbor.r,neighbor.g),neighbor.b));
      rgb+=neighbor.rgb*weight;sum+=neighbor.a*weight;
      d=mat2(-.7374,.6755,-.6755,-.7374)*d;
    }
    rgb/=sum;
  }
  if(style.z>.0&&z<planes.y*.96&&raw.a>.92){
    // Symmetric depth pairs cancel a planar slope. A near wall darkens the
    // adjacent floor, while a distant silhouette cannot leave a black halo.
    float radius=clamp(.067/(max(z,.22)*pixel.y),2.,17.);
    float ao=0.;
    vec2 d=vec2(.955,.296);
    for(int i=0;i<5;i++){
      if(float(i)>=samples.y)break;
      vec2 p=d*pixel*radius*(.34+.66*float(i)/(samples.y-1.));
      vec2 dz=(vec2(z)-vec2(depthAt(tap+p),depthAt(tap-p)))/max(.27,z*.11);
      float bend=smoothstep(.006,.21,dz.x+dz.y);
      vec2 occ=smoothstep(vec2(.012),vec2(.18),dz)*(1.-smoothstep(vec2(.32),vec2(1.63),dz));
      ao+=bend*(occ.x+occ.y);
      d=mat2(.362,.932,-.932,.362)*d;
    }
    rgb*=1.-min(.38,ao*.47/samples.y)*style.z;
  }
  vec3 halo=texture2D(light,tap).rgb;
  rgb+=halo*bloom*(1.-min(1.,dot(rgb,vec3(.135))));
  if(openSky>.001){
    vec2 d=(uv0-solar.xy)*vec2(pixel.y/pixel.x,1.);
    vec2 axis=(solar.xy-.5)*vec2(pixel.y/pixel.x,1.);
    float halo=1./(1.+dot(d,d)*61.);
    // Hexagonal reflections move along the optical axis, opposite the sun.
    vec3 flare=vec3(.29,.16,.052)*halo;
    flare+=vec3(.13,.092,.018)*iris(d+.58*axis,.019);
    flare+=vec3(.033,.104,.083)*iris(d+1.38*axis,.052);
    flare+=vec3(.15,.052,.018)*iris(d+1.79*axis,.029);
    flare+=vec3(.085,.031,.012)*iris(d+2.21*axis,.116);
    rgb+=openSky*flare;
  }
  // Soft shoulder and a small amount of warmth in bright light.
  vec3 excess=max(vec3(0.),rgb-.76);
  rgb=min(rgb,vec3(.76))+excess/(1.+3.48*excess);
  rgb=max(vec3(.0),rgb);
  vec3 c=sRGBTransferOETF(vec4(rgb,1.)).rgb;
  float y=dot(c,vec3(.28,.59,.13));
  c=mix(vec3(y),c,1.018);
  c+=vec3(.012,.007,.002)*smoothstep(.41,.98,y);
  c=(c-.42)*1.022+.422;
  vec2 edge=uv0-.5;
  c*=1.-style.w*smoothstep(.089,.59,dot(edge,edge));
  // Electron and the Android overlay both composite premultiplied alpha.
  gl_FragColor=vec4(clamp(c,0.,1.)*raw.a,raw.a);
}`;
export class PortraitLens{
  constructor(renderer){
    this.renderer=renderer;this.size=new T.Vector2();
    this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
    this.blur=pass(filter,{source:v(null),stepUV:v(new T.Vector2()),extract:v(0)});
    this.out=pass(compose,{source:v(null),depthMap:v(null),light:v(null),pixel:v(new T.Vector2()),
      planes:v(new T.Vector2()),resolveOffset:v(new T.Vector2()),style:v(new T.Vector4()),bloom:v(.11),samples:v(new T.Vector2(10,5)),solar:v(new T.Vector4())},solarPlane);
    this.sunPosition=new T.Vector3();
    this.supported=renderer.capabilities.isWebGL2;
    this.hdr=this.supported&&renderer.extensions.has('EXT_color_buffer_float');
    this.samples=new Map();
  }
  free(){
    for(const target of [this.frame,this.a,this.b])target?.dispose();
    this.frame=this.a=this.b=null;
    this.blur.material.uniforms.source.value=null;
    for(const key of ['source','depthMap','light'])this.out.material.uniforms[key].value=null;
  }
  resize(w,h,rich,mobile,room){
    const type=this.hdr&&rich?T.HalfFloatType:T.UnsignedByteType;
    if(!this.samples.has(type)){
      const gl=this.renderer.getContext();
      this.samples.set(type,supportedSamples(gl,type===T.HalfFloatType?gl.RGBA16F:gl.RGBA8));
    }
    const samples=portraitSamples(this.samples.get(type),w,h,mobile,room);
    if(this.frame&&this.frame.width===w&&this.frame.height===h&&this.rich===rich&&this.frame.samples===samples)return;
    this.free();this.rich=rich;
    this.frame=buffer(w,h,type,true);
    this.frame.samples=samples;
    // Large fine/ultra portraits can lose MSAA. Reuse the existing bilinear
    // lookup to blend adjacent premultiplied colour and coverage before the
    // divide. A fixed subpixel phase keeps fine hair stable in motion. The
    // centre still contributes at least .72² so iris glints survive.
    const offset=rich&&samples<4?(samples===2?.18:.28):0;
    this.out.material.uniforms.resolveOffset.value.set(offset/w,offset/h);
    const smallW=Math.max(2,Math.ceil(w/5)),smallH=Math.max(2,Math.ceil(h/5));
    this.a=buffer(smallW,smallH,type);this.b=buffer(smallW,smallH,type);
  }
  // Submit the first room programs together on parallel WebGL drivers.
  // A tiny off-screen target matches the linear colour space of the room.
  compileBatch(scene,camera,group,linear){
    const r=this.renderer;
    if(!r.compile||!r.extensions.has('KHR_parallel_shader_compile'))return false;
    const previous=r.getRenderTarget();
    const small=linear&&!this.frame?buffer(1,1,T.UnsignedByteType):null;
    try{
      if(linear)r.setRenderTarget(this.frame||small);
      r.compile(group,camera,scene);
      return true;
    }finally{
      if(linear)r.setRenderTarget(previous);
      small?.dispose();
    }
  }
  // During a first greeting the house is not built yet. Queue only shaders
  // for materials we already own, without generating the terrain or rendering it.
  prepareFinish(scene,camera,room,quality){
    if(this.warmed||this.prepared||!room?.mats)return;
    this.prepared=true;
    const {china,ink,glass}=room.mats;
    const group=new T.Group(),geometry=new T.BufferGeometry();
    for(const material of [china,ink,glass,room.dome?.material,room.motes?.material,room.petals?.material]){
      if(material)group.add(new T.Mesh(geometry,material));
    }
    this.compileBatch(scene,camera,group,this.supported&&quality!=='battery');
    geometry.dispose();
  }
  draw(scene,camera,{room,weather,hour,quality='auto',mobile=false,floating=false}={}){
    const r=this.renderer,day=room?.day||daylight(weather,hour);
    const rich=quality==='ultra'||quality==='fine',economy=quality==='battery';
    const enabled=this.supported&&!floating&&!economy&&(rich||!mobile||!!room)&&
      !(camera.userData.focus?.amount>.003&&!room);
    const u=portraitLight.value;
    if(room&&day.dark!=null){
      const edge=(.93-.02*day.dark+.21*day.tint)*(1-day.damp)+.61*day.damp;
      u.set(edge*(economy?.67:1),day.dark+day.damp*.31*(1-day.dark),0,0);
    }else u.set((day.wet?.61:day.night?.91:day.dusk?1.14:.93)*(economy?.67:1),day.night?1:day.wet?.31:0,0,0);
    if(room)windowKey.value.set(day.key,day.height??(day.dusk?.69:1),-1.08).normalize();
    else windowKey.value.set(day.key,day.dusk?.46:.67,-.4).normalize();
    if(room?.room&&!this.warmed){
      this.warmed=true;
      this.compileBatch(scene,camera,room.group,enabled);
    }
    room?.sunlight.capture(r,room);
    if(!enabled){
      if(this.frame)this.free();
      if(room?.glass.length)for(const glass of room.glass)glass.material.uniforms.blend.value=0;
      bindDaylight(room);
      try{r.render(scene,camera);}finally{if(room)bindDaylight();}
      return;
    }
    const {x:w,y:h}=r.getDrawingBufferSize(this.size);
    if(!w||!h)return;
    this.resize(w,h,rich,mobile,room);
    const prev=r.getRenderTarget();
    bindDaylight(room);
    try{
      u.w=1;
      if(room?.glass.length)room.silvering.draw(r,scene,camera,room);
      r.setRenderTarget(this.frame);r.render(scene,camera);
      const f=this.blur.material.uniforms;
      const effect=rich||!mobile;
      if(effect){
        f.source.value=this.frame.texture;f.stepUV.value.set(1.04/this.a.width,0);f.extract.value=1;
        r.setRenderTarget(this.a);r.render(this.blur,this.camera);
        f.source.value=this.a.texture;f.stepUV.value.set(0,1.04/this.a.height);f.extract.value=0;
        r.setRenderTarget(this.b);r.render(this.blur,this.camera);
      }
      const c=this.out.material.uniforms;
      // Small mobile displays need fewer depth pairs and bokeh taps.
      // Keep counts constant while zooming so sampling never pops.
      const fine=quality==='ultra';
      c.samples.value.set(mobile?(fine?7:5):10,mobile?(fine?3:2):5);
      c.source.value=this.frame.texture;c.depthMap.value=this.frame.depthTexture;
      c.light.value=this.b.texture;
      c.bloom.value=effect?(room?(day.night?.097:day.dusk?.112:.087):.058):0;
      c.pixel.value.set(1/w,1/h);c.planes.value.set(camera.near,camera.far);
      const solar=c.solar.value;
      solar.z=0;
      if(room?.dome?.visible&&day.clear>.18&&day.dark<.99&&day.damp<.99){
        const sun=this.sunPosition.copy(windowKey.value).transformDirection(camera.matrixWorldInverse);
        if(sun.z<-.01){
          sun.applyMatrix4(camera.projectionMatrix);
          const edge=Math.max(Math.abs(sun.x),Math.abs(sun.y));
          const visible=1-T.MathUtils.smoothstep(edge,.78,1.023);
          const strength=visible*(1-day.dark)*(1-day.damp)*T.MathUtils.smoothstep(day.clear,.18,.73);
          solar.set(.5+.5*sun.x,.5+.5*sun.y,strength,h*.012*camera.projectionMatrix.elements[5]);
        }
      }
      const distance=room?room.range/room.scale:camera.position.length();
      c.style.value.set(distance,room?.aperture&&effect?Math.min(mobile?10:14,h*(rich?.009:.005))*room.aperture:0,
        room?(rich?1:mobile?0:.75):rich?.39:0,room?.16:0);
      // Transparent clouds don't write depth. Reveal the estate's contact
      // shading as we clear them, otherwise tree outlines leak through.
      if(room?.homecoming?.flight)c.style.value.z*=T.MathUtils.smoothstep(room.homecoming.elapsed,1.52,2.58);
      r.setRenderTarget(prev);r.render(this.out,this.camera);
    }finally{if(room)bindDaylight();u.w=0;r.setRenderTarget(prev);}
  }
  dispose(){
    this.free();
    for(const obj of [this.blur,this.out]){obj.material.dispose();obj.geometry.dispose();}
  }
}
