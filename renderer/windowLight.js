import {Vector3,Vector4,Matrix4,Color} from './three.js';

// The portrait renderer can be used for several scenes, but only one
// house is drawn at a time. Bind its light field for that draw only.
const empty=()=>Array.from({length:6},()=>new Vector4(0,-200,0,.001));
const off={head:empty(),lamps:[0,1,2,3].map(()=>new Vector3(0,-200,0))};
const illumination={
  livingSpace:{value:new Vector4(0,0,0,0)},
  bodyLights:{value:off.head},
  hearths:{value:off.lamps},
  lamplight:{value:new Vector3()},
  daylightDepth:{value:null},
  daylightMatrix:{value:new Matrix4()}
};
export function bindDaylight(room){
  const u=room?.mats?.china?.uniforms,l=illumination;
  if(!u){
    l.livingSpace.value.w=0;
    l.daylightDepth.value=null;
    l.bodyLights.value=off.head;
    l.hearths.value=off.lamps;
    return;
  }
  const o=u.home.value;
  l.livingSpace.value.set(o.x,o.y,o.z,u.meter.value);
  l.bodyLights.value=u.bodies.value;
  l.hearths.value=u.emitters.value;
  l.daylightDepth.value=u.sunDepth.value;
  l.daylightMatrix.value.copy(u.toSun.value);
  l.lamplight.value.set(u.sunTexel.value,u.fire.value,u.sun.value);
}

// Two overlapping soft volumes follow each animated body and head. All
// fragments can read them without redrawing the fur into a second atlas.
export function lightVolumes(){
  return {bodies:{value:empty()},coats:{value:Array.from({length:6},()=>new Color())},visitors:{value:0}};
}
export const houseUniforms=illumination;
export const volumeShadow=`
  float penumbra(vec3 v,float radius,vec3 ray){
    float t=dot(v,ray);
    float cap=radius+.095*max(.0,t);
    float r2=max(0.,dot(v,v)-t*t);
    return (1.-smoothstep(.21*radius*radius,cap*cap,r2))*
      smoothstep(-.057,.118,t)*(1.-smoothstep(.78,1.68,t));
  }
`;
export const peltLight=`
uniform vec4 livingSpace,bodyLights[6];
uniform vec3 hearths[4],lamplight;
uniform sampler2D daylightDepth;
uniform mat4 daylightMatrix;
${volumeShadow}
vec3 houseLight(vec3 p,vec3 n,vec3 tint,vec3 ray){
  float sun=lamplight.z;
  float direct=1.;
  if(lamplight.x>0.){
    vec3 uv=(daylightMatrix*vec4(p,1.)).xyz*.5+.5;
    vec2 d=vec2(.82*lamplight.x,0.);
    float z=uv.z-.00064;
    vec4 depth=vec4(texture2D(daylightDepth,uv.xy-d.xy).r,texture2D(daylightDepth,uv.xy+d.xy).r,
      texture2D(daylightDepth,uv.xy-d.yx).r,texture2D(daylightDepth,uv.xy+d.yx).r);
    direct=dot(smoothstep(vec4(-.0013),vec4(.0013),depth-z),vec4(.25));
  }
  vec3 warm=vec3(0.);
  for(int i=0;i<4;i++){
    vec3 d=hearths[i]-p;
    float edge=max(0.,1.-dot(d,d)*(i==0?.127:.191));
    if(edge==0.)continue;
    float strength=i==0?lamplight.y:.92-.74*sun;
    warm+=vec3(.213,.095,.023)*edge*edge*strength*(.34+.86*max(0.,dot(n,normalize(d+vec3(.0001)))));
  }
  float block=.0;
  for(int i=0;i<6;i++){
    if(bodyLights[i].y<-100.)break;
    vec3 v=bodyLights[i].xyz-p;
    if(dot(v,v)<3.)block=max(block,penumbra(v,bodyLights[i].w,ray));
  }
  float key=direct*max(0.,dot(n,ray));
  tint*=mix(.904,1.034,direct)*(.95+.05*sun);
  tint+=sun*key*vec3(.122,.08,.039);
  return tint*(1.-block*(.08+.143*direct*sun))+warm;
}
`;
