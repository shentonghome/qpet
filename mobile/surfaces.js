import * as T from '../renderer/three.js';

// Tileable relief maps. Furniture can mix a varnished foot, a fabric
// seat and a brass button in the same geometry, using a byte per vertex.
export const finish=Object.freeze({matte:0,wood:1,cloth:2,glaze:3,grass:4,metal:5,water:6,lit:7,leaf:8,wall:9,sling:10,stone:11,plush:12,pile:13,bark:14,mirror:15,blade:16,quilt:17,bulb:18,plank:19,tile:20});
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
uniform sampler2D shade;
uniform float time;
uniform vec4 dent;
uniform vec4 climate;
void main(){
  albedo=color.rgb;
  vec3 displaced=position;
  bool sling=finish>9.5&&finish<10.5;
  fabric=sling?2.:finish;
  if(finish==8.){
    vec3 anchor=(modelMatrix*vec4(position,1.)).xyz*meter+home;
    float wind=sin(time*1.46+anchor.z*1.34+anchor.x*1.069)+.36*sin(time*2.77+anchor.z*2.89);
    float breeze=smoothstep(.04,1.62,position.y)*(.013+.016*climate.z);
    displaced.x+=wind*breeze;displaced.z+=breeze*.37*cos(time+anchor.x);
  }
  if(sling)displaced.y-=sag*max(0.,1.-position.x*position.x*1.75);
  vec4 wm=modelMatrix*vec4(displaced,1.);
  world=wm.xyz*meter+home;
  if(finish==16.){
    vec2 tex=(world.xz+vec2(6.,4.4))/12.8;
    float mask=texture2D(shade,clamp(tex,0.,1.)).g;
    float lengthen=smoothstep(-.012,.125,position.y);
    vec2 delta=world.xz-home.xz;
    float underfoot=exp(-9.5*dot(delta,delta))*step(home.y,.19);
    float wind=sin(time*2.04+world.z*2.+world.x*.836)+.38*sin(time*3.65+world.x*3.);
    vec3 bend=vec3(lengthen*wind*(.024+.018*climate.z),-mask*.25,0.);
    bend.xz+=delta*underfoot*lengthen*.38;
    bend.y-=lengthen*underfoot*.062;
    world+=bend;wm.xyz+=bend/meter;
  }
  if((finish==12.||finish==17.)&&dent.w>.0001){
    vec3 gap=world-dent.xyz;
    float scale=exp(-10.5*dot(gap.xz,gap.xz))*(1.-smoothstep(.08,.21,abs(gap.y)));
    wm.y-=scale*dent.w/meter;
    world.y-=scale*dent.w;
  }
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
uniform sampler2D limestone;
uniform sampler2D boucle;
uniform sampler2D linen;
uniform sampler2D glaze;
uniform sampler2D grass;
uniform sampler2D shade;
uniform sampler2D sunDepth;
uniform mat4 toSun;
uniform float sunTexel;
uniform vec4 climate;
uniform vec3 feet[4];
uniform vec3 contact;
uniform vec3 trunk;
uniform vec3 cheek;
uniform vec4 dent;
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
float sunlight(vec3 point,vec3 n){
  vec3 proj=(toSun*vec4(point+n*.012,1.)).xyz*.5+.5;
  if(max(abs(proj.x-.5),abs(proj.y-.5))>.49)return 1.;
  float shadeSum=0.;
  for(int i=0;i<9;i++){
    vec2 jitter=vec2(mod(float(i),3.)-1.,floor(float(i)/3.)-1.);
    #if __VERSION__ >= 300
      float z=textureLod(sunDepth,proj.xy+jitter*sunTexel*1.21,0.).r;
    #else
      float z=texture2D(sunDepth,proj.xy+jitter*sunTexel*1.21).r;
    #endif
    shadeSum+=smoothstep(-.00072,.00072,proj.z-z-.00047);
  }
  return 1.-shadeSum/9.;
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
  if(id==1.||id==14.||id==19.){
    vec2 grainUV=uv*vec2(.673,.98);
    // Offset each cut board independently, with the stagger from floors().
    if(id==19.){
      float row=floor((local.z+4.4)/.32);
      float col=floor((local.x+6.-.53*mod(row,3.))/1.6);
      grainUV+=row*vec2(.247,.123)+col*vec2(.189,.367);
    }
    if(id==14.)grainUV=grainUV.yx;
    data=pattern(oak,grainUV);
    strength=.29;contrast=1.13;spec=.089;shine=34.;
    if(id==19.){strength=.22;contrast=1.4;spec=.07+.088*data.z;shine=47.;}
    if(id==14.){strength=.62;contrast=1.1;spec=.015;}
  }else if(id==2.||id==12.||id==13.||id==17.){
    data=pattern(linen,uv*(id==13.?2.17:2.83));
    if(id==12.)data=.36*data+.74*pattern(boucle,uv*4.24);
    else if(id==13.)data+=.34*pattern(boucle,uv*3.15);
    strength=.48;contrast=id==12.?.77:1.09;fiber=id==12.?.45:.26;
    spec=.0;
    if(id==12.||id==17.){
      vec3 gap=world-dent.xyz;float g=exp(-9.*dot(gap.xz,gap.xz))*(1.-smoothstep(.083,.21,abs(gap.y)));
      n.xz-=gap.xz*(21.*dent.w*g);
      if(id==17.){
        // Diamond quilting, tiny perforations and a two-tone woven thread.
        vec2 cell=vec2(local.x+local.z,local.x-local.z)*3.58;
        vec2 line=abs(fract(cell)-.5);
        float fold=min(line.x,line.y);
        float seam=1.-smoothstep(.0,.089,fold);
        n.xz+=.054*vec2(sin(6.283*cell.x)+sin(6.283*cell.y),sin(6.283*cell.x)-sin(6.283*cell.y));
        float thread=step(.29,fract((line.x<line.y?cell.y:cell.x)*6.));
        data.z-=.114*seam;
        data.z+=thread*.167*(1.-smoothstep(.0,.021,fold))*smoothstep(.53,.81,abs(n.y));
      }
    }
  }else if(id==16.){
    strength=0.;contrast=0.;fiber=.154;spec=0.;
  }else if(id==4.||id==8.){
    data=pattern(grass,uv*(id==4.?1.05:2.53));
    strength=.59;contrast=.94;fiber=.14;
  }else if(id==6.){
    vec2 w=vec2(.042,-.033)*time;
    data=pattern(grass,uv*.6+w);
    vec2 pool=local.xz;
    float wave=length(pool-vec2(.16,-.13))*45.-time*3.68;
    vec2 ripple=sin(uv*vec2(31.,21.)+time*vec2(-.84,1.4));
    data.xy+=.264*ripple+.093*cos(wave);
    data.z+=.17*pow(max(.0,.5+.5*sin(uv.x*26.+ripple.y+time)*cos(uv.y*36.+ripple.x*.85)),4.);
    strength=.21;contrast=.66;spec=.551;shine=87.;
  }else if(id!=7.&&id!=18.){
    data=pattern(glaze,uv*1.85);
    spec=id==5.?.73:id==3.?.24:.016;
    shine=id==5.?71.:42.;
    if(id==9.){contrast=.73;strength=.48;}
    if(id==20.){
      if(quality>.5)data+=.48*pattern(limestone,uv*.85);
      contrast=.82;strength=.24;spec=.25;shine=58.;
    }
    if(id==11.){data=pattern(limestone,uv*1.547);contrast=1.46;strength=.51;spec=.047+.39*climate.z*step(3.6,world.z);}
  }
  if(quality>.5){
    n=normalize(n+strength*(u*data.x+v*data.y));
  }
  vec3 tint=albedo*(1.+contrast*data.z);
  if(top&&(id==19.||id==20.)){
    // Round over only the last few millimetres. Fade out subpixel relief
    // in the overview so a camera move cannot make grout or joints flicker.
    bool tile=id==20.;
    vec2 pitch=tile?vec2(3.7/8.,4./9.):vec2(1.6,.32);
    vec2 grid=local.xz+vec2(tile?-2.3:6.,4.4);
    if(!tile)grid.x-=.53*mod(floor(grid.y/.32),3.);
    vec2 cell=fract(grid/pitch)-.5;
    vec2 edge=(.5-abs(cell))*pitch;
    vec2 pixel=fwidth(local.xz);
    vec2 slope=(1.-smoothstep(vec2(.002),vec2(tile?.015:.009),edge))*
      (1.-smoothstep(vec2(.003),vec2(.037),pixel));
    float bevel=max(slope.x,slope.y);
    n.xz+=sign(cell)*slope*(tile?.29:.19);
    n=normalize(n);
    tint*=1.-bevel*(tile?.14:.27);
    spec*=1.+bevel*.84;
  }
  vec3 eye=normalize(cameraPosition*meter+home-world);
  vec3 l=normalize(vec3(climate.xy,-1.08));
  float side=clamp(dot(n,l)*.59+.42,0.,1.);
  float facing=clamp(dot(eye,n),0.,1.);
  float gleam=pow(max(0.,dot(normalize(l+eye),n)),shine)*spec;
  // Bounds in metres. Orbiting or lifting the camera must not turn the
  // house into distant scenery, even in the portrait editor.
  vec2 outside=abs(world.xz-vec2(0.,-.4))-vec2(6.,4.);
  float indoors=1.-smoothstep(-.09,.13,max(outside.x,outside.y));
  float direct=1.,shadow=0.,sunbeam=0.;
  vec3 tintSky=sky;
  if(placed>.5){
    vec2 s=(world.xz+vec2(6.,4.4))/12.8;
    shadow=texture2D(shade,clamp(s,0.,1.)).r;
    if(sunTexel>0.)direct=sunlight(world,n);
    else{
      vec2 q=world.xz+vec2(.36,1.)*(world.y-.05);
      float windows=mod(q.x+.42*q.y+2.,4.)-2.;
      float sill=softrect(q.y+2.04,1.46,.34);
      float glass=softrect(windows,.97,.085)*(1.-.87*softrect(windows,.055,.041));
      float pane=sill*glass*(1.-.83*softrect(q.y+1.98,.059,.044));
      direct=mix(1.,.19+.81*pane,indoors);
    }
    sunbeam=sun*direct*side;
    // Open-sky fill stays cool. Daylight filtering through the windows is
    // slightly amber, with a warmer, shallower beam towards dusk.
    float air=1.-indoors;
    float night=1.-smoothstep(.1,.31,sun);
    vec3 bounce=mix(vec3(.086,.047,.026),vec3(.144,.174,.192),.5+.5*n.y);
    vec3 indoorSky=mix(sky,vec3(dot(sky,vec3(.21,.72,.07))),.82*night);
    tintSky=mix(indoorSky,sky,air)*(vec3(.484,.45,.438)+bounce+.076*air);
    tintSky+=indoors*night*vec3(.079,.061,.04);
    tintSky+=sunbeam*mix(vec3(.698,.47,.236),vec3(.679,.534,.334),air);
    tintSky+=.109*max(0.,n.z)+.042*side;
    tintSky*=1.-air*night*vec3(.56,.39,.18);
    tintSky*=1.-shadow*(1.-smoothstep(.035,.56,world.y))*.7;
    if(air>.01){
      if(id==4.||id==16.){
        vec2 patchUV=world.xz*.137+vec2(.006*time,0.);
        float leafShade=smoothstep(-.168,.149,pattern(grass,patchUV).z);
        tint*=mix(vec3(.68,.78,.82),vec3(1.12,1.04,.93),leafShade);
      }
      float snow=climate.w*smoothstep(.04,.73,n.y+data.z*.35)*(id==16.?.49:1.);
      tint=mix(tint,vec3(.806,.871,.952),snow*air*(id==6.?.18:.88));
      tint*=1.-air*(climate.z*.097+.13*sun);
      if(id==8.)tint*=vec3(.917,.952,.942);
    }
  }else tintSky*=.68+.48*side;
  vec3 diffuse=tint*max(vec3(.025),tintSky);
  float rim=pow(1.-facing,3.);
  diffuse+=rim*fiber*(.25+.75*sunbeam)*(.42+tint);
  if(id==8.)diffuse+=vec3(.198,.163,.051)*sunbeam*pow(max(.0,-dot(l,eye)),2.);
  if(placed>.5){
    for(int i=0;i<4;i++){
      vec3 delta=emitters[i]-world;
      float d=dot(delta,delta);
      float fall=max(0.,1.-d*(i==0?.125:.178));
      if(fall<=0.)continue;
      float flame=i==0?1.+.073*sin(time*6.5)+.048*sin(time*9.8):.86-.42*sun;
      vec3 dir=normalize(delta+vec3(.0001));
      float k=fall*fall*flame*(.134+.88*max(0.,dot(n,dir)));
      vec3 bulb=i==0?vec3(.698,.235,.045):vec3(.666,.384,.141);
      diffuse+=k*bulb*(.178+tint);
      gleam+=spec*flame*fall*pow(max(0.,dot(n,normalize(dir+eye))),shine*.68);
    }
  }
  // Window, ground and horizon reflected in ceramic glaze, glass and brass.
  if(id==3.||id==5.||id==6.||id==15.||id==20.){
    vec3 r=reflect(-eye,n);
    float horizon=smoothstep(-.21,.08,r.y);
    float stripe=softrect(r.x+.53*r.y-.38,.147,.071);
    vec3 reflected=mix(vec3(.29,.165,.104),vec3(.432,.638,.882),horizon)*sky;
    reflected+=vec3(.77,.71,.56)*stripe*(.2+.8*max(0.,r.y))*(.19+.81*sun);
    if(id==5.)diffuse=diffuse*.62+reflected*tint*(.54+.54*rim);
    else diffuse=mix(diffuse,reflected,id==15.?.59:id==6.?.18+.61*rim:.032+.19*rim);
  }
  diffuse+=(.23+.89*sun*direct)*vec3(1.,.936,.853)*gleam;
  if(id==19.&&top){
    vec3 r=reflect(-eye,n);
    float bounce=softrect(r.x+.47*r.y-.166,.29,.197)*(.25+.75*direct);
    diffuse+=vec3(.13,.104,.072)*sun*bounce*pow(1.-facing,1.7);
  }
  if(id==7.)diffuse=tint*(1.29+.115*sin(6.*time))+vec3(.19,.069,.015);
  if(id==18.){
    float glow=.78+.126*cos(time*1.73+world.x*5.31);
    diffuse=tint*(.78+glow*(1.72-1.15*sun))+.64*pow(facing,2.3)*vec3(1.,.74,.45);
  }
  if(placed>.5&&n.y>.12&&abs(world.y-home.y)<.107&&contact.z<.43){
    vec2 delta=(world.xz-home.xz)/max(.44,contact.x);
    if(dot(delta,delta)<1.4){
      float c=cos(contact.y),s=sin(contact.y);
      vec2 torso=delta-trunk.xz/max(.44,contact.x);
      vec2 chin=delta-cheek.xz/max(.44,contact.x);
      vec2 localP=mat2(c,s,-s,c)*torso;
      float feetAO=.0;
      for(int i=0;i<4;i++){
        vec3 v=world-feet[i];
        feetAO+=exp(-dot(v.xz,v.xz)*184.)*(1.-smoothstep(.041,.123,abs(v.y)));
      }
      vec2 offset=torso+vec2(l.x,l.z)*.224;
      float body=exp(-19.*localP.x*localP.x-8.*localP.y*localP.y);
      float grounded=1.-smoothstep(.14,.32,trunk.y);
      float rest=1.-smoothstep(.18,.37,cheek.y);
      float projected=exp(-6.8*dot(offset,offset))*direct*sun;
      float ao=min(.91,.79*feetAO+(.42+.38*grounded)*body+.31*projected+
        (.106+.68*rest)*exp(-34.*dot(chin,chin)));
      diffuse*=1.-ao*vec3(.96,1.,.93)*smoothstep(.17,.88,n.y)*(1.-smoothstep(.0,.34,contact.z));
    }
  }
  if(placed>.5){
    float border=max(abs(world.x)-6.2,abs(world.z-2.05)-6.61);
    float haze=smoothstep(.0,9.,border)*(.275+.21*max(climate.z,climate.w));
    vec3 horizon=mix(vec3(.075,.19,.235),vec3(.685,.751,.8),smoothstep(.1,.31,sun));
    diffuse=mix(diffuse,horizon*sky,haze);
  }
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
  const maps=['oak','linen','glaze','grass','limestone','boucle'].map(relief);
  const base=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);
  base.needsUpdate=true;
  const m=new T.ShaderMaterial({vertexShader,fragmentShader,toneMapped:false,vertexColors:true,
    uniforms:{
      limestone:value(maps[4]),boucle:value(maps[5]),oak:value(maps[0]),linen:value(maps[1]),glaze:value(maps[2]),grass:value(maps[3]),shade:value(base),
      quality:value(1),sun:value(1),sag:value(0),time:value(0),meter:value(1),placed:value(0),
      feet:value(Array.from({length:4},()=>vector(0,-200,0))),contact:value(vector(1,0,0)),trunk:value(vector()),cheek:value(vector()),
      climate:value(new T.Vector4(-.31,1,0,0)),dent:value(new T.Vector4()),
      toSun:value(new T.Matrix4()),sunDepth:value(null),sunTexel:value(0),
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
  // A warm night-light is sewn into the headboard. Explicit lamps win.
  for(const f of layout.items)if(f.type==='bed'&&lamp<4){
    const p=H.local(f,0,-.575);
    emitter[lamp++].set(p.x,1.10,p.z);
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
  // Green is a separate grass exclusion mask. Use additive blending so
  // placing a rug never erases the contact shadows in the red channel.
  ctx.globalCompositeOperation='lighter';ctx.fillStyle='#0f0';
  for(const item of layout.items){
    if(item.z<2.56)continue;
    const b=H.box(item);
    ctx.beginPath();
    ctx.roundRect(b.x-b.w*.5-.02,b.z-b.d*.5-.02,b.w+.04,b.d+.04,.064);ctx.fill();
  }
  ctx.globalCompositeOperation='source-over';
  u.shade.value.needsUpdate=true;
}
