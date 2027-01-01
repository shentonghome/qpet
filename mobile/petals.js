import * as T from '../renderer/three.js';
import {smooth} from '../renderer/math.js';

// One two-sided mesh for the whole estate. The central rib curls up and
// catches the sun while the tip of a spinning leaf dips into shade.
const seeds=[
  [-15.46,12.31],[18.12,11.92],[3.52,4.84],[7.33,9.18],
  [-3.18,4.59],[-5.23,23.82],[12.47,5.29],[-23.41,4.53],
  [-1.87,22.94],[.66,5.28],[-6.32,8.25],[24.14,13.14],
  [6.4,16.13],[-18.87,17.89],[-4.23,12.21],[8.28,20.19],
  [2.2,24.21],[-10.03,4.68],[4.16,8.75],[-25.45,9.82],
  [-6.02,16.3],[27.05,14.16],[-15.82,19.22],[18.05,2.68]
];

export function petals(mats){
  const u=mats.china.uniforms,geo=new T.BufferGeometry(),xyz=[],sources=[],indices=[];
  for(const [index,[x,z]] of seeds.entries()){
    const first=xyz.length/3;
    for(const [a,b,t] of [[0,.14,-1],[-.48,.12,-.37],[0,.29,-.29],[.48,.1,-.37],
      [-.57,.26,.26],[0,.06,.28],[.57,.107,.26],[0,.23,1.05]]){
      xyz.push(a,b,t);
      sources.push(x,z,(index*.61803399+.317)%1);
    }
    for(const k of [0,1,2,0,2,3,1,4,5,1,5,2,2,5,6,2,6,3,4,7,5,5,7,6])indices.push(first+k);
  }
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('seed',new T.Float32BufferAttribute(sources,3));
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,1.44,12),Math.hypot(globalThis.QPetHabitat.bounds.r+4,15));
  const mat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,toneMapped:false,
    uniforms:{wind:u.wind,sun:u.sun,sky:u.sky,season:u.season,time:u.time,
      wet:u.fall,meter:u.meter,home:u.home,amount:{value:0},rim:{value:globalThis.QPetHabitat.bounds.r}},
    vertexShader:`
      attribute vec3 seed;
      uniform vec4 wind,wet;
      uniform float time,season,meter,sun,amount,rim;
      uniform vec3 home,sky;
      varying vec4 ink;
      void main(){
        float r=seed.z;
        float river=step(21.65,seed.y);
        float spring=1.-step(.5,min(season,4.-season));
        float damp=smoothstep(.06,.82,wet.x+.42*wet.z);
        float age=fract(time*(.073+.053*r)+r);
        float spin=age*6.283*(2.+r*2.4)+r*72.;
        float flight=smoothstep(.012,.64-.21*damp,age);
        float lifted=1.-smoothstep(.15,.94,flight);
        float gust=.66+.28*sin(time*2.37-dot(seed.xy,wind.xy)*1.63)
                       +.12*sin(time*4.5-dot(seed.xy,wind.xy)*3.7);
        float travel=(.8+2.9*wind.z)*(.22+.78*flight)*(.66+.34*lifted);
        vec2 pos=seed.xy+wind.xy*travel*(.91+.18*gust);
        pos+=vec2(wind.y,-wind.x)*(.073+.381*lifted)*sin(spin);
        if(river>.5)pos.y=clamp(pos.y,21.72,25.55);
        float size=mix(.104,.061,spring)*(.75+.52*r);
        float base=river>.5?.021:.032;
        float y=base+(1.-flight)*(1.51+1.9*r)*(1.-.69*damp);
        float swirl=(1.-damp)*smoothstep(.68,.91,age)*(1.-smoothstep(.91,1.,age))*wind.z;
        y+=.091*lifted*sin(spin*.64)+swirl*.184+river*.006*sin(time*2.1+pos.y);
        float tilt=lifted*sin(spin*1.46)+swirl*.43;
        float angle=spin*.713*lifted+r*64.+time*.23*river;
        vec3 leaf=position;
        leaf.x*=1.+.48*spring;
        leaf.y+=leaf.x*tilt+leaf.z*(.41*tilt);
        vec2 rolled=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*leaf.xz;
        vec3 p=vec3(pos.x,y,pos.y)+vec3(rolled.x,leaf.y,rolled.y)*size;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float visibility=smoothstep(.0,.081,age)*(1.-smoothstep(.8,1.,age));
        // Wind can carry leaves along a wall but never into the room,
        // through the bridge or over the miniature's rim.
        visibility*=smoothstep(0.,.35,max(pos.y-4.06,abs(pos.x)-8.65))*(1.-smoothstep(rim-.11,rim+.65,abs(pos.x)));
        visibility*=1.-river*(1.-smoothstep(.77,1.09,abs(pos.x)));
        visibility*=1.-smoothstep(9.,21.,-mv.z*meter);
        float inside=1.-smoothstep(0.,.36,max(home.z-3.31,abs(home.x)-8.23));
        visibility*=1.-inside*(1.-smoothstep(-.43,.1,-mv.z*meter-length((modelViewMatrix*vec4(home,1.)).xyz)*meter));
        vec3 autumn=mix(vec3(.793,.114,.018),vec3(1.,.62,.035),r);
        vec3 bloom=mix(vec3(1.,.47,.57),vec3(1.,.918,.779),r);
        vec3 pigment=mix(autumn,bloom,spring);
        pigment*=sky*(.41+.65*sun)*(.87+.29*sign(leaf.x)*cos(spin)+.29*leaf.y);
        ink=vec4(pigment,visibility*amount);
      }`,
    fragmentShader:`
      varying vec4 ink;
      void main(){
        gl_FragColor=ink;
        #include <colorspace_fragment>
      }`
  });
  geo.addEventListener('dispose',()=>mat.dispose());
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Drifting petals and leaves';mesh.userData.noSun=true;
  mesh.visible=false;
  return mesh;
}

export function updatePetals(view){
  const u=view.mats.china.uniforms,mesh=view.petals;
  const season=u.season.value,range=view.wasSolid?0:view.range;
  const count=[4,9,16,24][u.quality.value];
  const spring=Math.min(season,4-season),autumn=Math.abs(season-2);
  const colour=1-smooth(.02,.5,Math.min(spring,autumn));
  mesh.visible=!view.placing&&colour>.01&&u.drift.value.x<.25&&range<22;
  if(!mesh.visible)return;
  mesh.geometry.setDrawRange(0,count*24);
  mesh.material.uniforms.amount.value=(1-smooth(12,22,range))*(spring<.5?.82:.974)*colour;
}
