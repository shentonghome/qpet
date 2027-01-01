import * as T from '../renderer/three.js';
import {lightVolumes,volumeShadow} from '../renderer/windowLight.js';
import {floorMirror,mirrorInputs} from './reflection.js';
import {veilShader,cutawayInputs} from './cutaway.js';

// Tileable relief maps. Furniture can mix a varnished foot, a fabric
// seat and a brass button in the same geometry, using a byte per vertex.
export const finish=Object.freeze({matte:0,wood:1,cloth:2,fabric:2,glaze:3,ceramic:3,grass:4,metal:5,water:6,lit:7,leaf:8,wall:9,sling:10,stone:11,plush:12,pile:13,bark:14,mirror:15,blade:16,quilt:17,bulb:18,plank:19,tile:20,slate:21,curtain:22,pane:23,powder:24,crossPlank:25,soil:26});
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
uniform vec4 yardRect;
uniform float time;
uniform vec4 dent;
uniform vec4 seatMarks[2];
uniform vec4 climate;
uniform vec4 wind;
uniform vec4 drift;
uniform float houseShell;
uniform float slides[28];
void main(){
  albedo=color.rgb;
  vec3 displaced=position;
  bool sling=finish>9.5&&finish<10.5;
  bool drape=finish>=32.;
  fabric=sling||finish==22.||drape?2.:finish;
  if(sling)displaced.y-=sag*max(0.,1.-position.x*position.x*1.75);
  vec4 wm=modelMatrix*vec4(displaced,1.);
  world=wm.xyz*meter+home;
  if(finish==24.){
    // Thin pads in the bench and fence batches acquire real height as
    // snow collects. Sink into the seat under a resting companion.
    float depth=mix(drift.x,drift.y,smoothstep(.0,6.1,abs(world.x)));
    if(max(drift.x,drift.y)<.25){gl_Position=vec4(2.,2.,2.,1.);return;}
    float height=clamp((depth-.25)*.0083,.0,.143);
    float press=(1.-smoothstep(.17,.56,length(world.xz-home.xz)))*
      (1.-smoothstep(.06,.25,abs(world.y-home.y)));
    float rise=(.37+.63*smoothstep(-.985,.91,normal.y))*height*(1.-press);
    rise-=.027+.013*press-.027*smoothstep(.29,2.62,depth);
    world.y+=rise;wm.y+=rise/meter;
  }
  if(finish==8.||finish==22.||finish==16.||drape){
    // Bend in world coordinates so a rotated plant, curtain and grass
    // patch share the same gust. Wavelength increases on taller foliage.
    float crosswind=dot(world.xz,wind.xy);
    float gust=.66+.28*sin(time*2.37-crosswind*1.63)+.12*sin(time*4.5-crosswind*3.7);
    float outdoors=max(step(3.6,world.z),max(step(8.42,abs(world.x)),step(world.z,-7.61)));
    float flex=smoothstep(.04,1.62,position.y)*.107*mix(.11*wind.w,1.,outdoors);
    if(finish==22.||drape){
      float open=drape?slides[int(clamp(finish-32.,0.,27.))]:wind.w;
      flex=(1.-smoothstep(1.03,2.49,position.y))*.21*open;
    }
    if(finish==16.)flex=smoothstep(-.012,.125,position.y)*.075;
    vec2 offset=flex*wind.z*(wind.xy*gust+vec2(-wind.y,wind.x)*.147*cos(world.z*3.-time*4.9));
    world.xz+=offset;wm.xz+=offset/meter;
  }
  if(houseShell>.5){
    // A soft lip of fresh snow sits proud of the slates along the eaves.
    if(finish==21.){
      float lift=clamp(drift.z*.008,.0,.098);
      world.y+=lift;wm.y+=lift/meter;
    }
  }
  if(finish==16.){
    vec2 tex=(world.xz-yardRect.xy)/yardRect.zw;
    float mask=texture2D(shade,clamp(tex,0.,1.)).g;
    float lengthen=smoothstep(-.012,.125,position.y);
    vec2 delta=world.xz-home.xz;
    float underfoot=exp(-9.5*dot(delta,delta))*step(home.y,.19);
    vec3 bend=vec3(0.,-mask*.25-lengthen*min(.113,drift.x*.009),0.);
    bend.xz+=delta*underfoot*lengthen*.38;
    bend.y-=lengthen*underfoot*.062;
    world+=bend;wm.xyz+=bend/meter;
  }
  if(finish==12.||finish==17.){
    float press=0.;
    for(int i=0;i<3;i++){
      vec4 mark=i==0?dent:seatMarks[max(0,i-1)];
      if(mark.w<.0001)continue;
      vec3 gap=world-mark.xyz;
      float scale=exp(-10.5*dot(gap.xz,gap.xz))*(1.-smoothstep(.08,.21,abs(gap.y)));
      press=max(press,scale*mark.w);
    }
    wm.y-=press/meter;
    world.y-=press;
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
uniform vec4 yardRect;
uniform sampler2D sunDepth;
uniform sampler2D lampDepth;
uniform vec4 lampInfo,wind;
uniform mat4 toSun;
uniform float sunTexel;
uniform vec4 climate;
uniform vec4 drift;
uniform vec4 fall;
uniform float fire;
uniform float unfold,houseShell;
uniform int lampCount;
uniform float uncovered;
uniform vec3 feet[4];
uniform vec3 contact;
uniform vec3 trunk;
uniform vec3 cheek;
uniform vec4 dent;
uniform vec4 seatMarks[2];
uniform vec3 sky;
uniform vec3 home;
uniform vec3 emitters[4];
uniform float meter;
uniform float sun;
uniform float quality;
uniform float time;
uniform float placed;
uniform float season,scaleDetail,gridPitch,coast;
uniform float visitors;
uniform vec4 bodies[6];
uniform vec3 coats[6];
${volumeShadow}
${floorMirror}
${veilShader}

vec3 pattern(sampler2D tex,vec2 uv){
  vec3 m=texture2D(tex,uv).rgb;
  return vec3(m.xy*2.-1.,m.z-.5255);
}
float sunlight(vec3 point,vec3 n){
  vec3 proj=(toSun*vec4(point+n*.012,1.)).xyz*.5+.5;
  if(max(abs(proj.x-.5),abs(proj.y-.5))>.49)return 1.;
  float canopy=smoothstep(5.78,8.39,abs(point.x))*smoothstep(3.,4.,point.z);
  if(canopy>.001){
    float wave=sin(1.45*time+.84*point.x+.61*point.z)+.47*cos(.983*time-.49*point.z);
    proj.xy+=canopy*wind.xy*wave*.00238*wind.z;
  }
  float shadeSum=0.;
  bool broad=quality>2.5;
  for(int i=0;i<9;i++){
    if(!broad&&i>=4)break;
    vec2 jitter=broad?vec2(mod(float(i),3.)-1.,floor(float(i)/3.)-1.):
      (vec2(mod(float(i),2.),floor(float(i)/2.))-.5)*1.3;
    #if __VERSION__ >= 300
      float z=textureLod(sunDepth,proj.xy+jitter*sunTexel*1.21,0.).r;
    #else
      float z=texture2D(sunDepth,proj.xy+jitter*sunTexel*1.21).r;
    #endif
    float bias=.00015+sunTexel*mix(.41,1.,1.-abs(n.y));
    shadeSum+=smoothstep(-.00028,.00028,proj.z-z-bias);
  }
  return 1.-shadeSum/(broad?9.:4.);
}
float lamplight(vec3 delta,int lamp){
  if(lampInfo.w<=.0||delta.y<=.079)return 1.;
  vec2 local=vec2(delta.x,-delta.z)*(lampInfo.x/delta.y);
  float edge=max(abs(local.x),abs(local.y));
  if(edge>=.49)return 1.;
  vec2 uv=(local+.5+vec2(mod(float(lamp),2.),floor(float(lamp)*.5)))*.5;
  vec2 s=vec2(.91,-.91)*lampInfo.w;
  vec4 depth=vec4(texture2D(lampDepth,uv-s.xx).r,texture2D(lampDepth,uv+s.xx).r,
    texture2D(lampDepth,uv-s).r,texture2D(lampDepth,uv+s).r);
  float base=lampInfo.y+lampInfo.z/delta.y;
  float block=dot(smoothstep(vec4(.00054),vec4(.00262),base-depth),vec4(.25));
  return 1.-.803*block*(1.-smoothstep(.391,.49,edge));
}
float softrect(float x,float edge,float blur){
  return 1.-smoothstep(edge-blur,edge+blur,abs(x));
}
// A reflected ray meets the real perimeter of the house. Window bays
// match the sill positions in habitat.js. This also works when a window
// reflected behind the camera is outside the visible frame.
vec3 polish(vec3 p,vec3 ray,float blur,float inside){
  vec3 art=sky*mix(vec3(.27,.169,.079),vec3(.53,.753,.899),smoothstep(-.29,.42,ray.y));
  if(inside>.5){
    vec2 t=(vec2(8.4,5.6)-sign(ray.xz)*(p.xz+vec2(0.,2.)))/max(abs(ray.xz),vec2(.00001));
    vec3 hit=p+ray*min(t.x,t.y);
    hit.y-=3.*step(2.98,p.y);
    float a=abs(hit.x);
    float pane=t.x<t.y?min(abs(hit.z-1.456),min(abs(hit.z+1.91),abs(hit.z+5.18))):
      hit.z>0.?min(abs(a-3.26),abs(a-6.53)):min(abs(a-3.79),abs(a-6.69));
    float upright=hit.y-1.705;
    float opening=softrect(pane,1.047,blur)*softrect(upright,.63,blur);
    opening*=1.-.72*softrect(upright,.048,blur);
    opening*=1.-.73*softrect(min(pane,abs(pane-.5)),.051,blur);
    art=mix(vec3(.322,.181,.097),sky*vec3(.75,.88,1.03),smoothstep(.37,1.36,hit.y)*.29);
    art*=.56+.44*sun;
    art+=sky*vec3(.66,.81,.89)*opening*(.15+.85*sun);
  }else{
    float treeline=.054+.07*sin(12.*ray.x+4.*ray.z)+.055*cos(31.*ray.z);
    art=mix(vec3(.086,.216,.153),art,smoothstep(treeline-blur,treeline+blur,ray.y));
    if(ray.z<-.005&&p.z>3.59){
      vec3 facade=p+ray*((3.6-p.z)/ray.z);
      float h=facade.y;
      float wall=softrect(facade.x,8.51,blur)*(1.-smoothstep(3.28-blur,3.28+blur,h));
      float slot=min(abs(abs(facade.x)-3.26),abs(abs(facade.x)-6.53));
      vec3 plane=mix(vec3(.497,.289,.152),vec3(.09,.24,.242),smoothstep(2.5,2.7,h));
      plane+=vec3(.887,.757,.473)*softrect(slot,1.04,blur)*softrect(h-1.7,.64,blur);
      art=mix(art,plane,wall);
    }
  }
  if(quality>.5){
    for(int i=0;i<int(visitors);i++){
      vec3 v=bodies[i].xyz-p;
      float t=dot(v,ray);
      if(t<.01||t>4.5)continue;
      float d2=max(0.,dot(v,v)-t*t);
      float r=bodies[i].w+.064*blur;
      float mask=1.-smoothstep(r*r*.56,(r+blur*.57)*(r+blur*.57),d2);
      art=mix(art,coats[i]*(.24+.52*sun),mask*.91*(1.-smoothstep(1.92,4.5,t)));
    }
  }
  return art;
}
void main(){
  if(houseShell>.5){
    float cut=(world.z+8.9)*.068+.0016*abs(world.x);
    if(cut>unfold)discard;
  }
  float cover=veilAt(world,cameraPosition*meter+home);
  if(veilMode>.5){
    if(veilMode<1.5&&cover>.14)discard;
    if(veilMode>1.5&&cover<.001)discard;
  }
  vec3 n=normalize(norm);
  vec3 a=abs(localNorm);
  bool top=a.y>=a.x&&a.y>=a.z;
  bool end=a.x>a.z&&!top;
  vec2 uv=top?local.xz:(end?vec2(local.z,-local.y):vec2(local.x,-local.y));
  vec3 u=end?tangentZ:tangentX;
  vec3 v=top?tangentZ:vec3(0.,-1.,0.);
  float spec=.015,shine=19.,fiber=0.;
  float strength=.26,contrast=.43;
  #ifdef MEADOW
    // This batch contains only grass. Let the driver omit ceramics, cloth,
    // floor reflections and other branches when compiling the back faces.
    float id=16.;
  #else
  float id=floor(fabric+.5);
  #endif
  bool across=id==25.;
  if(across){
    id=19.;
    if(top){uv=uv.yx;u=tangentZ;v=tangentX;}
  }
  vec2 boards=local.xz+vec2(8.4,7.6);
  if(across)boards=boards.yx;
  float plankHeight=gridPitch>0.?gridPitch:.32;
  if(id==19.)boards.x+=(gridPitch>0.?gridPitch:-.53)*mod(floor(boards.y/plankHeight),3.);
  if(id==24.&&world.z<3.884)discard;
  vec3 data=vec3(0.);
  if(id==1.||id==14.||id==19.){
    vec2 grainUV=uv*vec2(.673,.98);
    // Offset each cut board independently, with the stagger from floors().
    if(id==19.){
      float row=floor(boards.y/plankHeight);
      float col=floor(boards.x/1.6);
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
      for(int i=0;i<3;i++){
        vec4 mark=i==0?dent:seatMarks[max(0,i-1)];
        if(mark.w<.0001)continue;
        vec3 gap=world-mark.xyz;float g=exp(-9.*dot(gap.xz,gap.xz))*(1.-smoothstep(.083,.21,abs(gap.y)));
        n.xz-=gap.xz*(21.*mark.w*g);
      }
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
  }else if(id==24.){
    data=pattern(grass,uv*.819);strength=.092;contrast=.2;fiber=.136;spec=.087;
  }else if(id==16.){
    strength=0.;contrast=0.;fiber=.154;spec=0.;
  }else if(id==26.){
    // Fine broken loam with a sheen on the dampest pockets. The existing
    // limestone + grass maps provide grain without shipping new textures.
    data=.67*pattern(limestone,uv*2.6)+.33*pattern(grass,uv*3.8);
    strength=.44;contrast=.76;spec=.012+.094*(1.-smoothstep(.08,.23,albedo.r));shine=32.;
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
  }else if(id==21.){
    // Half-lapped, staggered slate courses with worn, rounded edges.
    bool across=abs(n.x)>abs(n.z);
    // Project along the roof plane. Using absolute Z here folds the UVs
    // at the living room and stretches half of the courses into stripes.
    vec2 q=vec2(across?local.z:local.x,local.y/max(.23,length(n.xz)));
    data=pattern(limestone,q*2.63);
    vec2 cell=q*vec2(2.47,3.06);
    cell.x+=.5*mod(floor(cell.y),2.);
    vec2 a=fract(cell);
    float px=max(fwidth(q.x),fwidth(q.y));
    float fade=1.-smoothstep(.04,.185,px);
    float lip=1.-smoothstep(.003,.073+px,abs(a.y-.068-.13*pow(abs(2.*a.x-1.),5.)));
    float seam=1.-smoothstep(.0,.047+px,abs(a.x-.034));
    float jitter=fract(sin(dot(floor(cell),vec2(7.147,14.32)))*913.17);
    data.z+=fade*(.152*jitter-.26*lip-.12*seam+.095*a.y-.039);
    data.xy+=fade*vec2(seam*.197,lip*.321);
    contrast=1.4;strength=.41;shine=29.;spec=.111+.279*fall.z;
  }else if(id!=7.&&id!=18.){
    data=pattern(glaze,uv*1.85);
    spec=id==5.?.73:id==3.?.24:.016;
    shine=id==5.?71.:42.;
    if(id==9.){contrast=.73;strength=.48;}
    if(id==20.){
      if(quality>.5)data+=.48*pattern(limestone,uv*.85);
      contrast=.82;strength=.24;spec=.25;shine=58.;
    }
    if(id==11.){data=pattern(limestone,uv*1.547);contrast=1.46;strength=.51;spec=.047+.39*fall.z*step(3.6,world.z);}
  }
  if(quality>.5){
    n=normalize(n+strength*(u*data.x+v*data.y));
  }
  vec3 tint=albedo*(1.+contrast*data.z);
  if(top&&(id==19.||id==20.)){
    // Round over only the last few millimetres. Fade out subpixel relief
    // in the overview so a camera move cannot make grout or joints flicker.
    bool tile=id==20.;
    vec2 pitch=tile?(gridPitch>0.?vec2(gridPitch):vec2(6.1/13.,.45)):vec2(1.6,plankHeight);
    vec2 grid=tile&&gridPitch<=0.?local.xz+vec2(-2.3,7.6):boards;
    vec2 cell=fract(grid/pitch)-.5;
    if(across){cell=cell.yx;pitch=pitch.yx;}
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
  vec2 outside=abs(world.xz-vec2(0.,-2.))-vec2(8.4,5.6);
  float indoors=1.-smoothstep(-.09,.13,max(outside.x,outside.y));
  float direct=1.,shadow=0.,sunbeam=0.,puddle=0.,rippleEdge=0.;
  vec3 tintSky=sky;
  vec2 edgeDelta=abs(world.xz-yardRect.xy-.5*yardRect.zw)-.5*yardRect.zw;
  float estateEdge=max(edgeDelta.x,edgeDelta.y);
  if(placed>.5){
    vec2 s=(world.xz-yardRect.xy)/yardRect.zw;
    vec3 stamps=texture2D(shade,clamp(s,0.,1.)).rgb;
    float inYard=1.-smoothstep(.02,.45,estateEdge);
    bool upper=world.y>=2.965&&indoors>.52;
    shadow=(upper?stamps.g:stamps.r)*inYard;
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
    tintSky=mix(indoorSky,sky,air)*(vec3(.484,.45,.438)+bounce+.076*air+.13*sun*indoors);
    tintSky+=indoors*night*vec3(.079,.061,.04);
    tintSky+=sunbeam*mix(vec3(.698,.47,.236),vec3(.679,.534,.334),air);
    tintSky+=.109*max(0.,n.z)+.042*side;
    tintSky*=1.-air*night*vec3(.56,.39,.18);
    tintSky*=1.-shadow*(1.-smoothstep(.035,.56,upper?world.y-3.:world.y))*.7;
    if(houseShell>.5)air=1.;
    if(air>.01){
      float porch=smoothstep(3.39,3.6,world.z)*(1.-smoothstep(3.91,4.26,world.z))*softrect(world.x,8.42,.376);
      if(world.y<.84){
        float h=smoothstep(.21,.83,unfold)*(1.-smoothstep(.15,.83,world.y));
        float throwShade=softrect(world.x+climate.x*1.04,8.718,.422)*softrect(world.z-1.42,3.444,.516);
        tintSky*=1.-h*(.162*porch+.342*sun*throwShade);
        // A pool of warm reflected light lies below the sill at night.
        float pane=softrect(abs(world.x)-3.26,1.044,.37)+softrect(abs(world.x)-6.53,1.044,.37);
        tintSky+=h*night*vec3(.691,.37,.151)*(pane+.846*softrect(world.x,.986,.374))*
          exp(-pow(max(0.,world.z-3.697),2.)*.94);
      }
      if(id==4.||id==16.){
        vec2 patchUV=world.xz*.137+vec2(.006*time,0.);
        float leafShade=smoothstep(-.168,.149,pattern(grass,patchUV).z);
        tint*=mix(vec3(.68,.78,.82),vec3(1.12,1.04,.93),leafShade);
      }
      if(id==4.||id==8.||id==16.){
        float leaf=step(.86*tint.r,tint.g);
        vec3 warmth=leaf*(1.-smoothstep(vec3(0.),vec3(1.),abs(vec3(1.,2.,3.)-season)));
        tint*=mix(vec3(1.),vec3(.83,.968,.91),warmth.x);
        tint*=mix(vec3(1.),id==8.?vec3(2.04,.73,.51):vec3(1.46,.86,.71),warmth.y);
        tint=mix(tint,vec3(.27,.32,.173),.27*warmth.z);
      }
      // Snow belongs to the ground, not to the falling-particle switch.
      // Depth, exposure and local relief determine which tips remain visible.
      float depth=mix(drift.x,drift.y,clamp(shadow+.34*(1.-direct),0.,1.));
      if(id==21.){
        depth=drift.z;
        vec2 chimney=world.xz-vec2(1.134,-5.983);
        depth=max(.0,depth-3.18*fire*exp(-dot(chimney,chimney)*.827));
      }else{
        float old=1.-smoothstep(.49,.68,stamps.b);
        float cover=stamps.b*mix(1.12,2.26*uncovered,old);
        float beneath=clamp(cover,0.,1.)*inYard*(1.-smoothstep(.026,.089,world.y));
        depth*=1.-max(.884*porch,.92*beneath);
      }
      float fleck=data.z*.28;
      if(depth>.01)fleck+=.281*pattern(grass,world.xz*.51+world.y*.317).z;
      float cover=smoothstep(.0,1.21,max(0.,depth)*(.82+fleck));
      float snow=cover*smoothstep(.11,.76,n.y+fleck);
      if(id==24.)snow=1.;
      if(id==16.)snow*=smoothstep(.0,3.,depth)*.76;
      // Ridges retain a dusting between the leaves. Their sprouts and fruit
      // need distinct silhouettes even when the lawn is buried in snow.
      if((id==4.||id==8.||id==26.)&&inYard>.5)snow*=1.-.77*smoothstep(.25,.8,stamps.g);
      if(id==6.||id==7.||id==18.||id==23.||world.y<-.079)snow=0.;
      if(id==21.)snow*=.49+.51*smoothstep(.17,1.36,depth);
      float rain=fall.z*(1.-snow);
      if(world.y<.18)rain*=1.-max(porch,smoothstep(.6,1.,stamps.b)*inYard);
      if(id==4.||id==16.){
        float raised=smoothstep(.055,.54,world.y);
        rain*=1.-.67*raised*(1.-fall.x)*(1.-smoothstep(.16,.78,rain));
        float beach=coast*smoothstep(17.8,22.6,world.z+.62*sin(world.x))*smoothstep(8.,14.,abs(world.x));
        tint*=mix(vec3(1.),vec3(.71,.77,.85),rain*beach);
        gleam+=rain*(.041*beach+.029*scaleDetail*max(0.,data.z));
      }
      if(id==26.){
        tint*=mix(vec3(1.),vec3(.62,.72,.86),rain);
        gleam+=.092*max(rain,1.-smoothstep(.084,.19,albedo.r))*smoothstep(.09,.195,data.z);
      }
      if(id==8.)gleam+=.051*rain*smoothstep(.052,.29,data.z)*scaleDetail;
      tint*=1.-air*(rain*((id==4.||id==16.)?.226:.127)+.13*sun);
      if((id==11.||id==4.)&&rain>.005&&world.y<.026){
        // Retain water at the foot of the slopes and along the worn paths.
        // Wet blades darken uniformly and never turn into little mirrors.
        vec2 site=world.xz;
        vec2 swale=(site-vec2(-7.3,14.8))*vec2(.55,1.31);
        vec2 bend=(site-vec2(13.82,6.37))*vec2(.97,.58);
        float low=1.-min(dot(swale,swale),dot(bend,bend));
        float lane=9.2+2.25*sin(.25*site.x)+.8*sin(.58*site.x);
        float path=max(1.-smoothstep(.18,.9,abs(site.y-lane)),
          (1.-smoothstep(.39,.92,abs(site.x)))*smoothstep(4.42,5.,site.y));
        float dripEdge=softrect(site.y-4.28,.086,.218)*softrect(site.x,8.1,.4);
        path=max(path,dripEdge*.84);
        float basin=pattern(limestone,site*.109).z;
        float waterline=clamp(.45*low,-1.,1.);
        float wetPath=smoothstep(.16-.135*rain,.25-.13*rain,basin-.32*data.z)*path;
        float wetBasin=smoothstep(.34-.23*rain,.47-.27*rain,waterline+basin-.21*data.z);
        float exposure=smoothstep(.968,.997,normalize(norm).y)*inYard*(1.-smoothstep(.2,.5,stamps.g));
        puddle=air*exposure*max(.51*wetBasin*sqrt(rain),(id==4.?.39:.72)*wetPath*rain);
        if(id==11.)gleam+=.04*rain*exposure;
        float ring=0.;
        if(quality>.5&&scaleDetail>.07&&puddle>.03){
          vec2 cell=world.xz*1.57;
          vec2 seed=fract(sin(vec2(dot(floor(cell),vec2(7.,16.)),dot(floor(cell),vec2(59.,13.))))*1317.723);
          vec2 ripple=fract(cell)-.5-(seed-.5)*.42;
          float age=fract(time*(.76+.37*seed.y)+seed.x*2.98);
          float rate=max(fall.x,dripEdge*fall.w);
          ring=rate*scaleDetail*(1.-smoothstep(.0,.028,abs(length(ripple)-.278*age)))*(1.-age);
        }
        rippleEdge=ring;
        tint=mix(tint,sky*(.32+.31*ring),.45*puddle);
        gleam+=puddle*(.061+.19*ring);
      }
      tint=mix(tint,vec3(.847,.893,.959)*(1.+fleck*.19),snow*air);
      if(id==8.)tint*=vec3(.917,.952,.942);
    }
  }else tintSky*=.68+.48*side;
  vec3 diffuse=tint*max(vec3(.025),tintSky);
  float rim=pow(1.-facing,3.);
  diffuse+=rim*fiber*(.25+.75*sunbeam)*(.42+tint);
  if(id==8.)diffuse+=vec3(.198,.163,.051)*sunbeam*pow(max(.0,-dot(l,eye)),2.);
  if(placed>.5){
    for(int i=0;i<lampCount;i++){
      vec3 delta=emitters[i]-world;
      float d=dot(delta,delta);
      float fall=max(0.,1.-d*(i==0?.125:.178));
      if(fall<=0.)continue;
      float flame=i==0?fire*(1.+.073*sin(time*6.5)+.048*sin(time*9.8)):.86-.42*sun;
      vec3 dir=normalize(delta+vec3(.0001));
      float mask=lamplight(delta,i);
      if(quality>1.){
        float occlusion=0.;
        for(int j=0;j<int(visitors);j++){
          vec3 v=bodies[j].xyz-world;
          if(dot(v,v)<min(2.83,d))occlusion=max(occlusion,penumbra(v,bodies[j].w,dir));
        }
        mask*=1.-.78*occlusion;
      }
      flame*=mask;
      float k=fall*fall*flame*(.134+.88*max(0.,dot(n,dir)));
      vec3 bulb=i==0?vec3(.698,.235,.045):vec3(.666,.384,.141);
      diffuse+=k*bulb*(.178+tint);
      gleam+=spec*flame*fall*pow(max(0.,dot(n,normalize(dir+eye))),shine*.68);
    }
  }
  if(id==3.||id==5.||id==15.){
    vec3 r=reflect(-eye,n);
    float horizon=smoothstep(-.21,.08,r.y);
    float stripe=softrect(r.x+.53*r.y-.38,.147,.071);
    vec3 reflected=mix(vec3(.29,.165,.104),vec3(.432,.638,.882),horizon)*sky;
    reflected+=vec3(.77,.71,.56)*stripe*(.2+.8*max(0.,r.y))*(.19+.81*sun);
    if(id==5.){
      if(placed>.5&&quality>1.)reflected=mix(reflected,polish(world,r,.064,indoors),.38+.17*scaleDetail);
      diffuse=diffuse*.55+reflected*tint*(.643+.54*rim);
    }else diffuse=mix(diffuse,reflected,id==15.?.59:.032+.19*rim);
  }
  diffuse+=(.23+.89*sun*direct)*vec3(1.,.936,.853)*gleam;
  if(placed>.5&&top&&n.y>.23&&(id==6.||id==19.||id==20.||puddle>.001)){
    // Distant varnish keeps its environment and Fresnel response even
    // after the projected reflection has faded below a few pixels.
    float wax=id==19.?.189+.175*rim:id==20.?.304+.26*rim:id==6.?.31+.5*rim:puddle*(.64+.25*rim);
    float rough=id==19.?.69:id==20.?.361:.255;
    vec3 rn=normalize(mix(vec3(0.,1.,0.),n,id==6.?.72:puddle>.001?.09+.33*rippleEdge:.28));
    vec3 r=reflect(-eye,rn);
    vec3 reflected=polish(world,r,rough*.218,indoors);
    vec4 captured=floorEcho(world,rn.xz*(id==6.?.061:.035),rough);
    // Preserve the warm wood grain. A clear ceramic glaze has a sharper
    // and less tinted reflection. Both retain a legible contact at 45°.
    if(id==19.)reflected*=vec3(1.,.93,.84);
    reflected=mix(reflected,captured.rgb,captured.a*.977);
    if(id==19.||id==20.)wax*=clamp(1.+.62*data.z,.83,1.14);
    diffuse=mix(diffuse,reflected,wax*(.74+.26*scaleDetail));
    if(id==6.)diffuse+=sky*vec3(.019,.066,.082);
  }
  if(id==7.)diffuse=mix(tint*.081,tint*(1.29+.115*sin(6.*time))+vec3(.19,.069,.015),fire);
  if(id==23.)diffuse=mix(vec3(.98,.548,.146)*(.92+.25*albedo),sky*vec3(.541,.732,.787),smoothstep(.09,.89,sun));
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
    // Every pet, including one resting on a bed, can cast onto the
    // furniture, another pet, a wall or a patch of lawn below it.
    if(world.y<4.93){
      float block=0.;
      for(int i=0;i<int(visitors);i++){
        vec3 delta=bodies[i].xyz-world;
        if(dot(delta,delta)<3.2)block=max(block,penumbra(delta,bodies[i].w,l));
      }
      diffuse*=1.-block*(.139+.34*direct*sun*side);
    }
    float haze=smoothstep(.21,9.21,estateEdge)*(.275+.21*max(climate.z,climate.w));
    vec3 horizon=mix(vec3(.075,.19,.235),vec3(.685,.751,.8),smoothstep(.1,.31,sun));
    diffuse=mix(diffuse,horizon*sky,haze);
  }
  float opacity=smoothstep(.001,.138,cover)*(1.-smoothstep(.14,.936,cover)*.956);
  gl_FragColor=vec4(diffuse,veilMode>1.5?opacity:1.);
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
      ...lightVolumes(),...mirrorInputs(),...cutawayInputs(),
      yardRect:value(new T.Vector4(0,0,1,1)),
      slides:value(new Float32Array(28)),
      limestone:value(maps[4]),boucle:value(maps[5]),oak:value(maps[0]),linen:value(maps[1]),glaze:value(maps[2]),grass:value(maps[3]),shade:value(base),
      quality:value(1),sun:value(1),sag:value(0),time:value(0),meter:value(1),placed:value(0),season:value(0),coast:value(0),
      scaleDetail:value(1),gridPitch:value(0),seatMarks:value([new T.Vector4(0,0,0,0),new T.Vector4(0,0,0,0)]),
      lampCount:value(0),houseShell:value(0),
      feet:value(Array.from({length:4},()=>vector(0,-200,0))),contact:value(vector(1,0,0)),trunk:value(vector()),cheek:value(vector()),
      climate:value(new T.Vector4(-.31,1,0,0)),dent:value(new T.Vector4(0,0,0,0)),
      wind:value(new T.Vector4(1,0,.16,1)),drift:value(new T.Vector4(0,0,0,0)),fall:value(new T.Vector4(0,0,0,0)),
      unfold:value(0),uncovered:value(0),fire:value(1),
      toSun:value(new T.Matrix4()),sunDepth:value(null),sunTexel:value(0),
      lampDepth:value(null),lampInfo:value(new T.Vector4(0,0,0,0)),
      sky:value(new T.Color(0xffffff)),home:value(vector()),
      emitters:value(Array.from({length:4},()=>vector(0,-200,0)))
    }});
  m.addEventListener('dispose',()=>{maps.forEach(tex=>tex.dispose());base.dispose();
    if(m.uniforms.shade.value!==base)m.uniforms.shade.value.dispose();
  });
  return m;
}

// A contact mask in metres. Only ambient contact belongs here. Real
// directional shadows come from the depth view, including the spaces
// between the legs of a table and the seat of a raised sofa.
export function castShadows(mats,layout){
  const H=globalThis.QPetHabitat,u=mats.china.uniforms;
  const {l,r,b,f}=H.bounds;
  u.yardRect.value.set(l,b,r-l,f-b);
  u.placed.value=1;
  u.gridPitch.value=layout.plan?H.blueprint.pitch:0;
  const emitter=u.emitters.value;
  emitter.forEach(e=>e.set(0,-200,0));
  let lamp=1;
  for(const f of layout.items){
    if(f.type==='hearth'){
      const p=H.local(f,0,.39);emitter[0].set(p.x,(H.baseY?.(f)||0)+.47,p.z);
    }else if((f.type==='lamp'||f.type==='blossom')&&lamp<4)
      emitter[lamp++].set(f.x,(H.baseY?.(f)||0)+(f.y||0)+(f.type==='lamp'?1.26:.336),f.z);
  }
  // A warm night-light is sewn into the headboard. Explicit lamps win.
  for(const f of layout.items)if(f.type==='bed'&&lamp<4){
    const p=H.local(f,0,-.575);
    emitter[lamp++].set(p.x,(H.baseY?.(f)||0)+1.10,p.z);
  }
  u.lampCount.value=lamp===1&&emitter[0].y<0?0:lamp;
  if(typeof document==='undefined')return;
  if(!u.shade.value.isCanvasTexture){
    const img=document.createElement('canvas');
    img.width=1024;img.height=512;
    const map=new T.CanvasTexture(img);
    map.flipY=false;
    u.shade.value=map;
  }
  const ctx=u.shade.value.image.getContext('2d');
  ctx.resetTransform();ctx.fillStyle='#000';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
  ctx.scale(ctx.canvas.width/(r-l),ctx.canvas.height/(f-b));ctx.translate(-l,-b);
  function paint(r,width=.13,q=0,strength=.083,upper=false){
    if(!r.w||!r.d)return;
    ctx.save();ctx.translate(r.x,r.z);ctx.rotate(-q*Math.PI/2);
    for(let i=0;i<4;i++){
      const t=(i+.5)/4,b=t*width;
      const ink=upper?'rgba(0,255,0,':H.outside(r)?'rgba(255,255,0,':'rgba(255,0,0,';
      ctx.fillStyle=ink+strength*(1.-t*.65)+')';
      ctx.beginPath();
      ctx.roundRect(-r.w*.5-b,-r.d*.5-b,r.w+2*b,r.d+2*b,.026+t*width);
      ctx.fill();
    }
    ctx.restore();
  }
  // Furniture already carries its own contact decals at the feet. Do
  // not stamp an additional dark rectangle the size of its tabletop.
  for(const w of H.wallsFor?.(layout)||H.walls)paint(w,.18);
  // Solid plinths need contact along the entire edge. Legs retain their
  // own circular occlusion instead of a stamp the size of the table.
  for(const item of layout.items){
    if(item.deck||item.on||!['fridge','pantry','hearth','windowseat'].includes(item.type))continue;
    const {w,d}=H.catalog[item.type];
    paint({x:item.x,z:item.z,w:w-.023,d:d-.039},.153,item.q,.206);
  }
  for(const bed of H.fields(layout).plots)paint(bed,.07);
  for(const m of H.landmarks)if(m.type||H.outcrops.includes(m))paint(m,.22);
  // Green is a separate grass exclusion mask. Use additive blending so
  // placing a rug never erases the contact shadows in the red channel.
  ctx.globalCompositeOperation='lighter';ctx.fillStyle='#0f0';
  if(layout.plan?.stairs){
    for(const w of H.wallsFor(layout,1))paint(w,.146,0,.071,true);
    for(const item of layout.items){
      if(!item.deck||item.on||!['fridge','pantry','hearth','windowseat'].includes(item.type))continue;
      const {w,d}=H.catalog[item.type];
      paint({x:item.x,z:item.z,w:w-.023,d:d-.039},.153,item.q,.136,true);
    }
  }
  const covered=new Map();
  // Green belongs to the upper room indoors, and to grass outdoors.
  // A ground-floor rug or bookcase near the door must not leave its
  // footprint in the bedroom directly overhead.
  const B=H.blueprint;
  ctx.save();ctx.beginPath();
  ctx.rect(l,B.front,r-l,f-B.front);
  ctx.rect(l,b,B.left-l,B.front-b);
  ctx.rect(B.right,b,r-B.right,B.front-b);
  ctx.clip();
  for(const p of H.fields(layout).plots)ctx.fillRect(p.x-p.w/2,p.z-p.d/2,p.w,p.d);
  for(const item of layout.items){
    if(!H.outside(item,2.56)||item.deck)continue;
    const b=H.catalog[item.type];
    if(H.outside(item,3.66)&&H.solid(item)&&b.w>.56)covered.set(item.id,{...item});
    ctx.beginPath();
    ctx.save();ctx.translate(item.x,item.z);ctx.rotate(-item.q*Math.PI/2);
    ctx.roundRect(-b.w*.5-.02,-b.d*.5-.02,b.w+.04,b.d+.04,.064);ctx.fill();ctx.restore();
  }
  ctx.restore();
  // Blue stores soft shelter footprints. A bench moved after snowfall
  // leaves a fading impression on this lawn, never in another dwelling.
  const now=u.time.value;
  const packed=Math.max(u.drift.value.x,u.drift.value.y)>.05&&mats.yardKind===layout.kind;
  if(!packed||now-(mats.movedAt??-120)>84)mats.vacated=[];
  if(packed)for(const item of mats.covered?.values()||[]){
    const live=covered.get(item.id);
    if(!live||item.x!==live.x||item.z!==live.z||item.q!==live.q){
      mats.vacated??=[];
      mats.vacated.push(item);
      if(mats.vacated.length>8)mats.vacated.shift();
      mats.movedAt=now;
    }
  }
  mats.yardKind=layout.kind;mats.covered=covered;
  function shelter(item,old){
    const b=H.catalog[item.type];
    const rounded=['bath','table','nest','plant'].includes(item.type);
    ctx.save();ctx.translate(item.x,item.z);ctx.rotate(-item.q*Math.PI/2);
    ctx.fillStyle=old?'rgba(0,0,255,.078)':'rgba(0,0,255,.174)';
    for(let i=0;i<5;i++){
      const w=b.w-.242+.069*i,d=b.d-.242+.069*i;
      ctx.beginPath();
      if(rounded)ctx.ellipse(0,0,w*.5,d*.5,0,0,Math.PI*2);
      else ctx.roundRect(-w*.5,-d*.5,w,d,.141);
      ctx.fill();
    }
    ctx.restore();
  }
  for(const item of mats.vacated||[])shelter(item,true);
  for(const item of covered.values())shelter(item,false);
  ctx.globalCompositeOperation='source-over';
  u.shade.value.needsUpdate=true;
}
