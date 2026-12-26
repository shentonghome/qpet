import * as T from '../renderer/three.js';

// Four tileable relief maps. Furniture can mix a varnished foot, a fabric
// seat and a brass button in the same geometry, using a byte per vertex.
export const finish=Object.freeze({matte:0,wood:1,cloth:2,glaze:3,grass:4,metal:5,water:6,lit:7,leaf:8,wall:9,sling:10});
const vector=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const value=value=>({value});
function relief(name){
  if(typeof document==='undefined')return new T.Texture();
  const map=new T.TextureLoader().load(new URL('./textures/'+name+'.png',import.meta.url).href);
  map.wrapT=map.wrapS=T.RepeatWrapping;
  map.anisotropy=2;
  return map;
}
const vertexShader=`
attribute float finish;
varying vec3 albedo;
varying vec3 local;
varying vec3 world;
varying vec3 norm;
varying vec3 localNorm;
varying vec3 tangentX;
varying vec3 tangentZ;
varying float fabric;
uniform vec3 home;
uniform float meter;
uniform float sag;
void main(){
  albedo=color.rgb;
  vec3 displaced=position;
  bool sling=finish>9.5;
  fabric=sling?2.:finish;
  if(sling)displaced.y-=sag*max(0.,1.-position.x*position.x*1.75);
  vec4 wm=modelMatrix*vec4(displaced,1.);
  world=wm.xyz*meter+home;
  local=position;
  localNorm=normal;
  norm=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
  tangentX=normalize(modelMatrix[0].xyz);
  tangentZ=normalize(modelMatrix[2].xyz);
  gl_Position=projectionMatrix*viewMatrix*wm;
}`;
const fragmentShader=`
varying vec3 albedo;
varying vec3 local;
varying vec3 world;
varying vec3 norm;
varying vec3 localNorm;
varying vec3 tangentX;
varying vec3 tangentZ;
varying float fabric;
uniform sampler2D oak;
uniform sampler2D linen;
uniform sampler2D glaze;
uniform sampler2D grass;
uniform sampler2D shade;
uniform vec3 sky;
uniform vec3 home;
uniform vec3 emitters[4];
uniform float meter;
uniform float sun;
uniform float quality;
uniform float time;
uniform float placed;

vec3 pattern(sampler2D tex,vec2 uv){
  vec3 m=texture2D(tex,uv).rgb;
  return vec3(m.xy*2.-1.,m.z-.5255);
}
float softrect(float x,float edge,float blur){
  return 1.-smoothstep(edge-blur,edge+blur,abs(x));
}
void main(){
  vec3 n=normalize(norm);
  vec3 a=abs(localNorm);
  bool top=a.y>=a.x&&a.y>=a.z;
  bool end=a.x>a.z&&!top;
  vec2 uv=top?local.xz:(end?vec2(local.z,-local.y):vec2(local.x,-local.y));
  vec3 u=end?tangentZ:tangentX;
  vec3 v=top?tangentZ:vec3(0.,-1.,0.);
  float spec=.015,shine=19.,fiber=0.;
  float strength=.26,contrast=.43;
  float id=floor(fabric+.5);
  vec3 data=vec3(0.);
  if(id==1.){
    data=pattern(oak,uv*vec2(.78,1.44));
    strength=.28;contrast=.76;spec=.075;shine=38.;
  }else if(id==2.){
    data=pattern(linen,uv*3.9);
    strength=.45;contrast=.87;fiber=.22;
  }else if(id==4.||id==8.){
    data=pattern(grass,uv*(id==4.?1.05:2.53));
    strength=.37;contrast=.68;fiber=.092;
  }else if(id==6.){
    vec2 w=vec2(.042,-.033)*time;
    data=pattern(grass,uv*.6+w);
    strength=.18;contrast=.31;spec=.54;shine=85.;
  }else if(id!=7.){
    data=pattern(glaze,uv*1.85);
    spec=id==5.?.73:id==3.?.24:.016;
    shine=id==5.?71.:42.;
    if(id==9.){contrast=.73;strength=.48;}
  }
  if(quality>.5){
    n=normalize(n+strength*(u*data.x+v*data.y));
  }
  vec3 tint=albedo*(1.+contrast*data.z);
  vec3 eye=normalize(cameraPosition*meter+home-world);
  vec3 l=normalize(vec3(-.47,.84,.38));
  float side=clamp(dot(n,l)*.54+.45,0.,1.);
  float facing=max(dot(eye,n),0.);
  float gleam=pow(max(0.,dot(normalize(l+eye),n)),shine)*spec;
  vec3 light=mix(vec3(.57,.492,.50),vec3(1.119,1.058,1.),side);
  light+=vec3(.031,.057,.084)*max(0.,n.y);
  // Woven edges scatter light toward the eye.
  float rim=pow(1.-facing,3.)*fiber;
  float indoors=1.-smoothstep(3.53,3.72,world.z);
  if(placed>.5){
    vec2 q=world.xz+vec2(.36,1.)*(world.y-.05);
    float windows=mod(q.x+.42*q.y+2.,4.)-2.;
    float sill=softrect(q.y+2.04,1.46,.34);
    float glass=softrect(windows,.97,.085)*(1.-.87*softrect(windows,.055,.041));
    float pane=sill*glass*(1.-.83*softrect(q.y+1.98,.059,.044));
    light+=sun*indoors*pane*max(n.y,0.)*vec3(.427,.321,.167);
    light+=vec3(.088,.069,.047)*(1.-indoors);
    vec2 s=(world.xz+vec2(6.,4.4))/12.8;
    float shadow=texture2D(shade,clamp(s,0.,1.)).r;
    light*=1.-shadow*(1.-smoothstep(.03,.44,world.y))*.68;
  }
  vec3 diffuse=tint*max(vec3(.19),light)*sky;
  if(placed>.5){
    for(int i=0;i<4;i++){
      vec3 delta=emitters[i]-world;
      float d=dot(delta,delta);
      float fall=max(0.,1.-d*.327);
      float flame=i==0?1.+.062*sin(time*6.5)+.041*sin(time*9.8):.54;
      float k=fall*fall*flame*(.19+.8*max(0.,dot(n,normalize(delta+vec3(.0001)))));
      diffuse+=k*vec3(.72,.265,.064)*(.22+tint);
    }
  }
  diffuse+=(.28+.72*sun)*vec3(gleam)+rim*tint;
  if(id==7.)diffuse=tint*(1.15+.09*sin(6.*time))+vec3(.154,.058,.015);
  gl_FragColor=vec4(diffuse,1.);
  #include <colorspace_fragment>
}`;
// A shallow curved sheet inside a brick firebox. The bright cores share
// the same clock as the bounce light on the floor and nearby chairs.
export function hearthMaterial(time){
  return new T.ShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        vec3 p=position;
        p.z+=.048*(1.-4.*(uv.x-.5)*(uv.x-.5));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform float time;
      float sq(float v){return v*v;}
      float flame(vec2 p,float seed,float height,float radius){
        float t=time*3.6+seed;
        float h=height*(.91+.1*sin(t)+.057*cos(1.71*t+.7));
        float v=p.y/h;
        float line=p.x+v*(.033*sin(4.25*v-t)+.025*sin(7.3*v-1.178*t+seed));
        float width=radius*(.29+.87*smoothstep(-.17,.17,v))*pow(max(0.,1.-v),.78);
        width*=.97+.095*sin(12.*v-t*1.8);
        float k=1.-abs(line)/(.001+width);
        return max(0.,min(k,min((1.-v)*4.5,(v+.06)*4.5)));
      }
      void main(){
        vec2 p=st-vec2(.5,.147);
        float a=flame(p-vec2(-.24,.003),2.2,.395,.132);
        a=max(a,flame(p-vec2(-.126,-.015),4.,.578,.146));
        a=max(a,flame(p-vec2(.018,.015),1.6,.742,.192));
        a=max(a,flame(p-vec2(.189,-.022),.15,.502,.135));
        a=max(a,flame(p-vec2(.279,.015),3.8,.313,.11));
        float core=flame(p-vec2(-.205,-.01),1.7,.245,.125);
        core=max(core,flame(p-vec2(.015,-.03),.3,.421,.176));
        core=max(core,flame(p-vec2(.195,-.03),5.2,.237,.115));
        float base=1.-smoothstep(.39,1.,sq(p.x*2.95)+sq((p.y-.026)*8.5));
        a=max(a,base);
        float heat=smoothstep(.0,.6,a);
        float veil=exp(-4.2*sq(p.x*2.)-3.4*sq((p.y-.18)*1.7));
        float glow=veil*(.43+.05*sin(time*5.));
        vec3 fire=mix(vec3(1.,.09,.013),vec3(1.25,.55,.034),heat*(.99-.62*p.y));
        fire=mix(fire,vec3(1.16,.93,.41),max(.65*base,smoothstep(.004,.55,core)));
        float sparks=0.;
        for(int i=0;i<6;i++){
          float k=float(i);
          float phase=fract(.295*time+.384*k+.063*sin(time+k));
          vec2 s=p-vec2(.31*sin(56.3*k)+.035*sin(phase*8.+k),.16+.667*phase);
          sparks+=max(0.,1.-length(s*vec2(93.,51.)))*sin(phase*3.142);
        }
        float opacity=(smoothstep(.0,.19,a)*.92+glow+sparks)*smoothstep(.01,.14,st.y);
        opacity*=(1.-smoothstep(.42,.5,abs(p.x)))*(1.-smoothstep(.92,1.,st.y));
        gl_FragColor=vec4(fire+sparks*vec3(.3,.7,.28),min(opacity,1.));
        #include <colorspace_fragment>
      }`
  });
}
export function finishMaterial(){
  const maps=['oak','linen','glaze','grass'].map(relief);
  const base=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);
  base.needsUpdate=true;
  const m=new T.ShaderMaterial({vertexShader,fragmentShader,toneMapped:false,vertexColors:true,
    uniforms:{
      oak:value(maps[0]),linen:value(maps[1]),glaze:value(maps[2]),grass:value(maps[3]),shade:value(base),
      quality:value(1),sun:value(1),sag:value(0),time:value(0),meter:value(1),placed:value(0),
      sky:value(new T.Color(0xffffff)),home:value(vector()),
      emitters:value(Array.from({length:4},()=>vector(0,-200,0)))
    }});
  m.addEventListener('dispose',()=>{maps.forEach(tex=>tex.dispose());base.dispose();
    if(m.uniforms.shade.value!==base)m.uniforms.shade.value.dispose();
  });
  return m;
}

// Paint a metre-aligned mask only when the layout changes. This gives the
// same contact and cast shadows in an overview without a second scene pass.
export function castShadows(mats,layout){
  const H=globalThis.QPetHabitat,u=mats.china.uniforms;
  u.placed.value=1;
  const emitter=u.emitters.value;
  emitter.forEach(e=>e.set(0,-200,0));
  let lamp=1;
  for(const f of layout.items){
    if(f.type==='hearth'){
      const p=H.local(f,0,.39);emitter[0].set(p.x,.47,p.z);
    }else if(f.type==='lamp'&&lamp<4)emitter[lamp++].set(f.x,1.26,f.z);
  }
  if(typeof document==='undefined')return;
  if(!u.shade.value.isCanvasTexture){
    const img=document.createElement('canvas');
    img.width=img.height=512;
    const map=new T.CanvasTexture(img);
    map.flipY=false;
    u.shade.value=map;
  }
  const ctx=u.shade.value.image.getContext('2d');
  ctx.resetTransform();ctx.fillStyle='#000';ctx.fillRect(0,0,512,512);
  ctx.scale(40,40);ctx.translate(6,4.4);
  function paint(r,h){
    const d=Math.hypot(r.w,r.d);
    if(!d)return;
    const startX=r.x-r.w*.5,startZ=r.z-r.d*.5;
    // Several soft offsets give a penumbra that widens with height.
    for(let i=0;i<6;i++){
      const t=(i+.5)/6,b=.04+t*.063;
      ctx.fillStyle='rgba(255,255,255,'+(.124-.067*t)+')';
      ctx.beginPath();
      ctx.roundRect(startX+t*h*.32-b,startZ-t*h*.23-b,r.w+2*b,r.d+2*b,.099+t*.072);
      ctx.fill();
    }
  }
  for(const f of layout.items)if(H.solid(f))paint(H.box(f),H.catalog[f.type].h);
  for(const w of H.walls)paint(w,.94);
  if(H.plots)for(const r of H.plots)paint(r,.25);
  u.shade.value.needsUpdate=true;
}
