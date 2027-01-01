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
  day.dark=ease('dark',day.dark);
  day.damp=ease('damp',day.damp);
  day.tint=ease('tint',day.tint);
  // Sunrise, midday and sunset use the same bearing as the shadow map,
  // the moving light on the floor and the optical centre of the lens.
  const sunrise=weather?.sunrise??5.7,sunset=weather?.sunset??19.5;
  const arc=Math.sin(Math.PI*Math.min(1,Math.max(0,(day.hour-sunrise)/(sunset-sunrise))));
  day.height=ease('height',lerp(.24+.76*arc,.69,day.dark));
  day.rainMix=ease('rainMix',day.rain?day.damp:0);
  day.snowMix=ease('snowMix',day.snow?day.damp:0);
  day.clear=ease('clear',(1-day.damp)*(1-Math.min(1,(weather?.cloud||0)/100)*.88));
  day.blend=k;
  return day;
}
const duskLight=new T.Color('#ffce9b'),wetLight=new T.Color('#c6d1d8'),nightLight=new T.Color('#a8bbc4');
export function skyLight(target,day){
  return target.setHex(0xfff8ef).lerp(duskLight,day.tint).lerp(wetLight,day.damp).lerp(nightLight,day.dark);
}

// A wrap-around watercolour wash. Store the silhouette and the sunlit
// shoulder separately so a low sun can turn just the tops apricot. The
// small field is shared by every view of the house, including photos.
function cloudBank(){
  const w=512,h=128,field=new Uint8Array(w*h*2);
  let seed=941;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function puff(x,y,rx,ry,light){
    for(let j=Math.max(0,Math.floor(y-ry));j<=y+ry&&j<h;j++){
      const v=(j-y)/ry;
      for(let i=Math.floor(x-rx);i<=x+rx;i++){
        const u=(i-x)/rx,d=1-u*u-v*v;
        if(d<=0)continue;
        const index=2*(j*w+((i+w)%w)),coverage=Math.min(1,2.55*d);
        field[index]=Math.max(field[index],Math.round(255*coverage));
        field[index+1]=Math.max(field[index+1],Math.round(coverage*(131+102*v-17*u)*light));
      }
    }
  }
  for(let i=0;i<15;i++){
    const x=(i+.14+.72*rnd())*w/15;
    const y=13+35*rnd(),s=.54+.55*rnd(),k=(3.1+rnd()*6)*s;
    puff(x,y,s*22,2.3*s,.64);
    for(let j=-2;j<=2;j++){
      const r=k*(1-.28*Math.abs(j))*(.69+.5*rnd());
      puff(x+(j*5.2+rnd()*2)*s,y+r*.44,(4.7+3*rnd())*s,r,.86+.14*rnd());
    }
    puff(x-17*s,y+4.1*s,5*s,1.4*s,.85);
    puff(x+19*s,y-4*s,7*s,1.2*s,.79);
  }
  const texture=new T.DataTexture(field,w,h,T.RGFormat);
  texture.wrapS=T.RepeatWrapping;
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

// The existing far triangle only shades uncovered sky. No additional
// pass or animation loop. Geometry in front wins the depth test.
export function firmament(uniforms){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const air=new T.Vector4(0,0,0,1),clouds=cloudBank();
  const mat=new T.ShaderMaterial({
    uniforms:{air:{value:air},time:uniforms.time,tier:uniforms.quality,climate:uniforms.climate,
      clouds:{value:clouds},breeze:{value:0}},depthWrite:false,
    toneMapped:false,vertexShader:`
      varying vec3 direction;
      void main(){
        gl_Position=vec4(position.xy,1.,1.);
        vec2 xy=(position.xy+projectionMatrix[2].xy)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        direction=vec3(xy,-1.)*mat3(viewMatrix);
      }`,
    fragmentShader:`
      varying vec3 direction;
      uniform vec4 air,climate;
      uniform float time,tier,breeze;
      uniform sampler2D clouds;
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
        float clearSun=(1.-air.x)*(1.-air.z)*smoothstep(.18,.73,air.w);
        vec3 sunDir=normalize(vec3(climate.xy,-1.08));
        float r=length(d-sunDir);
        if(tier>.5&&d.y>.024&&d.y<.62&&air.x<.996){
          float skyU=atan(d.x,-d.z)*.15915494+.5;
          vec2 bank=texture2D(clouds,vec2(skyU+breeze,d.y*.87)).rg;
          float haze=smoothstep(.034,.18,d.y)*(1.-air.x);
          float cover=haze*(.48+.36*(1.-air.w))*mix(1.,smoothstep(.07,.29,r),clearSun);
          vec3 shade=mix(vec3(.63,.789,.87),vec3(.712,.388,.289),air.y);
          vec3 lit=mix(vec3(1.07,1.02,.929),vec3(1.34,.764,.356),air.y);
          vec3 billow=mix(shade,lit,smoothstep(.06,.81,bank.y));
          billow=mix(billow,vec3(.31,.42,.56)+bank.y*.22,air.z);
          ink=mix(ink,billow,cover*bank.x);
        }
        if(clearSun>.001){
          vec3 gold=mix(vec3(1.,.81,.48),vec3(1.,.44,.121),air.y);
          float core=1.-smoothstep(.023,.026,r);
          float corona=.51*exp(-r*22.)+.17*exp(-r*5.3);
          ink+=clearSun*(core*(gold+vec3(1.74,1.68,1.37))+corona*gold);
        }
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
  geo.addEventListener('dispose',()=>{clouds.dispose();mat.dispose();});
  return mesh;
}
