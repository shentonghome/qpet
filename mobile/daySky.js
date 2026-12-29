import * as T from '../renderer/three.js';
import {lerp} from '../renderer/math.js';
import {daylight} from '../renderer/daylight.js';

// Ease only the visible light. The calendar, plant clocks, care and
// decisions always read their own unfiltered time and weather samples.
export function lighting(previous,weather,hour,dt,fast=false){
  const day=daylight(weather,hour);
  const k=previous?1-Math.exp(-Math.min(.15,dt)*(fast?11:2.42)):1;
  const ease=(key,target)=>previous&&Math.abs(previous[key]-target)>.001?lerp(previous[key],target,k):target;
  day.sun=ease('sun',day.sun);
  day.key=ease('key',day.key);
  day.dark=ease('dark',day.night?1:0);
  day.damp=ease('damp',day.wet?1:0);
  day.tint=ease('tint',day.dusk?1:0);
  day.height=1-.31*day.tint;
  day.rainMix=ease('rainMix',day.rain?1:0);
  day.snowMix=ease('snowMix',day.snow?1:0);
  day.clear=ease('clear',day.wet?0:1-Math.min(1,(weather?.cloud||0)/100)*.88);
  day.blend=k;
  return day;
}

// A single far triangle fills the uncovered sky in the scene itself so
// stars and moon survive the camera shutter. No texture, full-screen pass
// or independent animation loop. Geometry in front wins the depth test.
export function firmament(uniforms){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const air=new T.Vector4(0,0,0,1);
  const mat=new T.ShaderMaterial({
    uniforms:{air:{value:air},time:uniforms.time,tier:uniforms.quality},depthWrite:false,
    toneMapped:false,vertexShader:`
      varying vec3 direction;
      void main(){
        gl_Position=vec4(position.xy,1.,1.);
        vec2 xy=(position.xy+projectionMatrix[2].xy)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        direction=vec3(xy,-1.)*mat3(viewMatrix);
      }`,
    fragmentShader:`
      varying vec3 direction;
      uniform vec4 air;
      uniform float time,tier;
      float seed(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      void main(){
        vec3 d=normalize(direction);
        float elevation=smoothstep(-.052,.43,d.y);
        vec3 day=mix(vec3(1.,.829,.564),vec3(.224,.593,.861),elevation);
        vec3 evening=mix(vec3(1.,.505,.206),vec3(.216,.354,.544),elevation);
        vec3 overcast=mix(vec3(.787,.818,.747),vec3(.252,.444,.582),elevation);
        vec3 night=mix(vec3(.069,.145,.192),vec3(.007,.018,.068),smoothstep(-.04,.34,d.y));
        vec3 ink=mix(mix(mix(day,evening,air.y),overcast,air.z),night,air.x);
        float dusk=air.w*air.x*smoothstep(-.05,.08,d.y);
        if(dusk>.001){
          vec3 m=normalize(vec3(.098,.162,-1.));
          vec2 delta=d.xy-m.xy;
          if(d.z<0.){
            float q=length(delta);
            float cut=smoothstep(.0175,.019,length(delta-vec2(.0075,.0045)));
            float moon=1.-smoothstep(.0176,.019,q);
            ink+=dusk*vec3(1.,.845,.498)*((cut*.91+.05)*moon+.117*exp(-q*29.));
          }
          if(tier>.5&&(d.z>=0.||length(delta)>.0192)){
            // Longitude wraps exactly once. The brightest flecks have a
            // short cross flare, and twinkle at a different phase per star.
            vec2 uv=vec2(atan(d.x,d.z)*.15915494+.5,d.y*.138);
            vec2 pixel=uv*256.;
            vec2 cell=floor(pixel);
            float r=seed(cell);
            vec2 e=fract(pixel)-.21-.58*vec2(fract(r*371.),fract(r*31.));
            float halo=dot(e,e);
            float size=.00105+.00146*r;
            float point=1.-smoothstep(.00007,size,halo);
            if(r>.887)point+=.49*exp(-min(abs(e.x),abs(e.y))*142.-length(e)*18.);
            float pulse=.74+.22*sin(time*(.81+r)+r*96.);
            ink+=mix(vec3(.67,.784,.99),vec3(1.,.847,.479),r)*dusk*point*pulse*smoothstep(.37,.82,r);
          }
        }
        gl_FragColor=vec4(ink,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Seasons above the roof';
  mesh.renderOrder=99;mesh.frustumCulled=false;
  mesh.userData.noSun=true;
  geo.addEventListener('dispose',()=>mat.dispose());
  return mesh;
}
