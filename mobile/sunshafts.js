import * as T from '../renderer/three.js';
import {smooth} from '../renderer/math.js';

const H=globalThis.QPetHabitat;
// A small cloud passing over the sun softly modulates the window, floor
// and shafts together. Most days contain long stretches of clear light.
export function sunlightLevel(sun,cloud,t){
  const veil=smooth(.14,.94,cloud);
  const passing=smooth(.33,.93,Math.sin(.142*t)+.38*Math.sin(.31*t+.46));
  return sun*(1-cloud*.26-passing*veil*.27);
}

// The volume has the actual size and position of the glass. Local z is
// the vertical drop of a ray from the window; it points down and inward.
// This keeps the far end attached to the same patch of sun as time moves.
const vertex=`
attribute vec3 centre;
attribute vec3 pane;
uniform vec4 climate,wind;
uniform float time,power,meter;
varying vec3 p;
varying vec3 gate,axis;
varying float light,width;
#ifdef MOTES
  varying float spark;
#endif
void main(){
  vec3 inward=vec3(pane.x,0.,pane.y);
  vec3 lateral=vec3(pane.y,0.,-pane.x);
  vec3 beamDir=vec3(-climate.x,-climate.y,1.08)/max(.42,climate.y);
  float side=dot(beamDir,inward);
  light=power*smoothstep(.106,.707,side);
  if(light<=.001){gl_Position=vec4(2.,2.,2.,1.);return;}
  gate=centre;
  axis=inward;
  width=pane.z;
  vec3 st=position;
  #ifdef MOTES
    float seed=st.x*84.4+st.y*318.+st.z*3.;
    float wave=(.36+.12*sin(seed))*time;
    float flutter=sin(wave+seed+cos(seed*.57+time*.26)*.73);
    st.x+=flutter*.094*(1.+wind.z*wind.w);
    st.y+=.081*cos(wave*.73+seed);
    st.z+=.119*sin(wave*.52+seed*.331);
    spark=.45+.55*pow(.5+.5*sin(2.18*wave+seed),3.);
  #endif
  p=centre+lateral*st.x+vec3(0.,st.y,0.)+beamDir*st.z;
  vec4 eye=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*eye;
  #ifdef MOTES
    gl_PointSize=clamp((6.3+6.7*spark)/max(.84,-eye.z*meter),1.68,5.75);
  #endif
}`;

const fragment=`
uniform sampler2D sunDepth;
uniform vec3 home;
uniform float meter,sunTexel,quality;
uniform vec4 climate;
uniform mat4 toSun;
varying vec3 p,gate,axis;
varying float light,width;
#ifdef MOTES
  varying float spark;
#endif

float beam(vec3 spot,vec3 st){
  float f=1.-smoothstep(width-.163,width,abs(st.x));
  f*=1.-smoothstep(.51,.604,abs(st.y));
  f*=smoothstep(.01,.31,spot.y-gate.y+1.705);
  f*=smoothstep(.026,.18,st.z)*(1.-smoothstep(.91,2.28,st.z));
  vec3 atlas=(toSun*vec4(spot,1.)).xyz*.5+.5;
  float opaque=texture2D(sunDepth,atlas.xy).r;
  return f*(1.-smoothstep(.00019,.00054+sunTexel*.58,atlas.z-opaque));
}
vec3 localRay(vec3 delta,vec3 beamDir){
  float t=dot(delta,axis)/max(.07,dot(beamDir,axis));
  vec3 plane=delta-beamDir*t;
  return vec3(dot(plane,vec3(axis.z,0.,-axis.x)),plane.y,t);
}
void main(){
  if(sunTexel<=0.)discard;
  vec3 beamDir=vec3(-climate.x,-climate.y,1.08)/max(.42,climate.y);
  vec3 st=localRay(p-gate,beamDir);
  float strength=0.;
  #ifdef MOTES
    vec2 q=gl_PointCoord*2.-1.;
    strength=beam(p,st)*spark*(1.-smoothstep(.035,1.,dot(q,q)))*1.46;
  #else
    vec3 ray=p-(cameraPosition*meter+home);
    vec3 dir=normalize(ray);
    vec3 delta=localRay(dir,beamDir);
    vec3 farPlane=mix(vec3(-width,-.60,0.),vec3(width,.60,2.31),step(vec3(0.),delta));
    vec3 extent=abs(farPlane-st)/max(abs(delta),vec3(.0001));
    float thick=min(3.5,min(extent.x,min(extent.y,extent.z)));
    float amount=0.;
    // Integrate the ray inside the prism. The sun's depth texture masks
    // each sample at a curtain, cross bar, wall or piece of furniture.
    float count=quality>2.5?5.:3.;
    for(int i=0;i<5;i++){
      if(float(i)>=count)break;
      float d=(float(i)+.5)*thick/count;
      amount+=beam(p+dir*d,st+delta*d);
    }
    // A little stronger from the side; looking straight at the bay
    // should still show the garden through the window, not white fog.
    float sideView=1.-abs(dot(dir,normalize(beamDir)));
    strength=(.143+.23*sideView)*amount*thick/count*smoothstep(.03,.47,length(ray));
  #endif
  vec3 gold=mix(vec3(1.,.595,.231),vec3(1.,.798,.518),smoothstep(.66,1.,climate.y));
  #ifdef MOTES
    gold+=vec3(.84,.81,.59);
  #endif
  gl_FragColor=vec4(gold,min(.57,strength*light));
  #include <colorspace_fragment>
}`;

function layer(mats,second,motes,power){
  const u=mats.china.uniforms;
  const g=new T.BufferGeometry();
  const pos=[],centres=[],panes=[],indices=[];
  let seed=second?479:711;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(const {x,z,nx,nz,w} of H.windows){
    if(nz<0)continue; // south windows never face the directional sun
    const offset=pos.length/3;
    const span=w*.5-.084;
    const vertex=(a,b,c)=>{
      pos.push(a,b,c);
      centres.push(x-.15*nx,1.705+(second?H.blueprint.height:0),z-.15*nz);
      panes.push(nx,nz,span);
    };
    if(motes){
      for(let i=0;i<51;i++)vertex((random()*2-1)*span,(random()-.5)*1.13,.087+1.87*random());
    }else{
      for(const c of [0,2.31])for(const b of [-.60,.60])for(const a of [-span,span])vertex(a,b,c);
      for(const [a,b,c,d] of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]]){
        indices.push(offset+a,offset+b,offset+c,offset+a,offset+c,offset+d);
      }
    }
  }
  for(const [name,values] of [['position',pos],['centre',centres],['pane',panes]]){
    g.setAttribute(name,new T.Float32BufferAttribute(values,3));
  }
  if(!motes)g.setIndex(indices);
  g.boundingSphere=new T.Sphere(new T.Vector3(0,1.5+(second?H.blueprint.height:0),-2),11.7);
  const mat=new T.ShaderMaterial({
    uniforms:{power,meter:u.meter,home:u.home,quality:u.quality,wind:u.wind,time:u.time,
      sunDepth:u.sunDepth,toSun:u.toSun,sunTexel:u.sunTexel,climate:u.climate},
    defines:motes?{MOTES:1}:{},vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending
  });
  const obj=motes?new T.Points(g,mat):new T.Mesh(g,mat);
  g.addEventListener('dispose',()=>mat.dispose());
  obj.name=motes?'Dust in window light':'Slanted light through panes';
  obj.renderOrder=motes?11:10;
  return obj;
}

export function daylightAir(mats,loft){
  const beams=new T.Group();
  beams.name='Sunlit air';beams.userData.noSun=true;
  beams.power={value:0};
  beams.frustum=new T.Frustum();
  beams.vp=new T.Matrix4();
  beams.box=new T.Box3();
  for(let i=0;i<=(loft?1:0);i++)for(const motes of [false,true]){
    const obj=layer(mats,i,motes,beams.power);
    obj.userData.upper=!!i;
    beams.add(obj);
  }
  return beams;
}

export function updateDaylightAir(view,settings){
  const u=view.mats.china.uniforms,air=view.beams,day=view.day;
  const fade=settings.solidView?1:1-smooth(9,24,view.range);
  const strength=smooth(.21,.71,u.sun.value)*(1-smooth(.34,.89,u.drift.value.w))*fade;
  air.power.value=view.placing||!u.quality.value?0:strength*(1-(day.dark??Number(day.night)))*(1-(day.damp??Number(day.wet)));
  air.visible=air.power.value>.001;
  if(!air.visible)return;
  const camera=view.camera;
  const vp=air.vp.copy(camera.matrixWorldInverse);
  const e=vp.elements,eye=view.eye;
  e[12]=-(e[0]*eye.x+e[4]*eye.y+e[8]*eye.z);
  e[13]=-(e[1]*eye.x+e[5]*eye.y+e[9]*eye.z);
  e[14]=-(e[2]*eye.x+e[6]*eye.y+e[10]*eye.z);
  air.frustum.setFromProjectionMatrix(vp.premultiply(camera.projectionMatrix));
  const dir=u.climate.value,rx=-dir.x/dir.y,rz=1.08/dir.y;
  const seen=level=>{
    for(const {x,z,nx,nz,w} of H.windows){
      if(nx*rx+nz*rz<=.116)continue;
      const dx=w*.5*Math.abs(nz)+.15,dz=w*.5*Math.abs(nx)+.15;
      air.box.min.set(x-dx+Math.min(0,rx*2.31),level,z-dz);
      air.box.max.set(x+dx+Math.max(0,rx*2.31),level+2.32,z+dz+rz*2.31);
      if(air.frustum.intersectsBox(air.box))return true;
    }
    return false;
  };
  const lower=seen(0),upper=!!view.room.loft?.visible&&seen(H.blueprint.height);
  air.visible=lower||upper;
  for(const obj of air.children){
    obj.visible=(!obj.isPoints||u.quality.value>1&&fade>.34)&&(obj.userData.upper?upper:lower);
  }
}
