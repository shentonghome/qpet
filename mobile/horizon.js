import * as T from '../renderer/three.js';
import {smooth,TAU} from '../renderer/math.js';

// Match the long plinth and river. Stretch only the *distribution* of
// landmarks, not the stones, cottages or trees themselves.
const bank=18.53,centre=8.4,stretch=bank/11.54;
export const neighbourSite={x:-15,z:-16};
const clearance=(x,z)=>Math.hypot(x-neighbourSite.x,z+centre-neighbourSite.z);

// The edge of the toy is deliberately still visible. Beyond the wooden
// rim there is a second, lower landscape. Nothing in this batch takes
// part in navigation, picking, the house's depth atlas or the save.
const vertex=`
attribute float kind;
varying vec3 ink,point;
varying float surface;
uniform vec3 sky;
uniform vec4 climate,drift;
uniform float season,sun;
void main(){
  vec3 p=position;
  point=p;surface=kind;
  vec3 c=color;
  float l=dot(normal,normalize(vec3(climate.xy,-1.08)));
  float d=length(p.xz-vec2(0.,${centre}));
  float night=1.-smoothstep(.08,.29,sun);
  if(kind<1.5){
    float autumn=1.-smoothstep(.0,.81,abs(season-2.));
    if(kind<.5){
      c=mix(c,c*vec3(1.82,.89,.67),autumn);
    }else{
      c=mix(c,c*vec3(2.42,.68,.47),autumn*smoothstep(.11,.39,c.g));
    }
    float snow=smoothstep(.12,2.42,drift.x);
    c=mix(c,vec3(.86,.91,1.),snow*smoothstep(.22,.74,normal.y));
  }
  c*=.61+.14*normal.y+sun*(.21+.37*l);
  c*=1.-night*vec3(.62,.46,.23);
  if(kind==3.)c+=vec3(1.12,.54,.093)*(.35+night);
  float haze=smoothstep(12.,74.,d)*.64+.034;
  haze+=max(climate.z,climate.w)*.137;
  ink=mix(c*sky,sky*mix(vec3(.66,.797,.831),vec3(.093,.217,.299),night),haze);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const fragment=`
varying vec3 ink,point;
varying float surface;
uniform vec4 wind;
uniform float time,sun;
uniform sampler2D grove;
void main(){
  vec3 c=ink;
  vec2 p=point.xz-vec2(0.,${centre});
  if(surface<.5){
    vec2 cover=texture2D(grove,p/96.+.5).rg;
    c*=1.-cover.x*vec3(.66,.57,.42);
    c+=vec3(.048,.051,.026)*(cover.y-.5)*(.32+sun);
  }
  if(surface>3.5){
    // Broad ribbons of swell, with short, broken glints towards the sun.
    vec2 v=p+wind.xy*wind.z*time*.31;
    float phase=2.65*v.y+.54*sin(v.x*.82-v.y*.73)+time*.93;
    float wave=sin(phase)+.46*sin(phase*2.09+.77*v.x);
    float distanceFromShore=length(p*vec2(1.,${.916/stretch}));
    float foam=1.-smoothstep(.0,.28,abs(distanceFromShore-16.62+.23*wave));
    float flash=smoothstep(1.19,1.39,wave);
    float shoals=texture2D(grove,p/96.+.5).r;
    shoals*=1.-smoothstep(44.,47.9,max(abs(p.x),abs(p.y)));
    float wake=1.-smoothstep(.03,.21,abs(shoals-.27+.06*wave));
    c*=mix(vec3(.81,.94,.97),vec3(.28,.57,.79),smoothstep(18.,51.,length(p)));
    c*=1.-.45*shoals;
    c+=vec3(.61,.84,.87)*(.16+sun)*(.146*flash+.24*foam+.321*wake+.022*wave);
  }
  vec2 edge=abs(p)-vec2(10.62,${bank})+2.32;
  float border=length(max(edge,vec2(0.)))+min(0.,max(edge.x,edge.y))-2.32;
  c*=.65+.35*smoothstep(-.34,2.5,border);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;

export function horizon(mats,kind){
  const coast=kind==='dog',u=mats.china.uniforms;
  const geo=new T.BufferGeometry(),P=[],C=[],I=[],K=[];
  let seed=coast?977:313;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const color=new T.Color();
  // A single, filtered ground mask keeps the roots attached even across
  // the slopes and rounded cliffs. No polygons flush with the landscape.
  const resolution=512,scale=resolution/96;
  const field=new Uint8Array(resolution*resolution*2);
  for(let i=0;i<field.length;i+=2){
    const x=(i/2)%resolution,z=Math.floor(i/2/resolution);
    field[i+1]=128+28*Math.sin(x*.21+2.1*Math.sin(z*.32+x*.17))+
      35*Math.cos(z*.11-x*.15+2.37*Math.cos(x*.29+z*.091))+16*Math.sin(x*1.79+z*.99);
  }
  function shade(x,z,r,d,intensity){
    x=(x+48)*scale-.5;z=(z+48)*scale-.5;r*=scale;d*=scale;
    for(let j=Math.max(0,Math.floor(z-d));j<=Math.min(resolution-1,z+d);j++){
      for(let i=Math.max(0,Math.floor(x-r));i<=Math.min(resolution-1,x+r);i++){
        const f=Math.max(0,1-((i-x)/r)**2-((j-z)/d)**2);
        const id=2*(j*resolution+i);
        field[id]=Math.max(field[id],255*intensity*f*f);
      }
    }
  }
  function point(x,y,z,tint,k,light=1){
    color.set(tint);
    C.push(color.r*light,color.g*light,color.b*light);
    P.push(x,y,z+centre);K.push(k);return K.length-1;
  }
  // Radial bands avoid long triangles across a near silhouette. The outer
  // one reaches past the farthest corner of a portrait or landscape shot.
  const n=128;
  const height=(r,a)=>{
    const swell=.77*Math.sin(3*a-.8)+.46*Math.cos(8*a+.5)+.26*Math.sin(11*a);
    const hill=Math.sin(.21*r+3.9*Math.cos(a*3))+.53*Math.sin(a*12+.38*r);
    let y=-1.48;
    if(coast){
      y+=.42*hill*smooth(14,21,r)-4.93*smooth(14.7+swell,16.72+swell,r);
      return y-1.22*smooth(19,28,r);
    }else{
      y+=(.67*swell+.69*hill)*smooth(13,19,r)+smooth(22,41,r)*(1.12+swell+.75*hill);
    }
    const d=clearance(Math.sin(a)*r,Math.cos(a)*r*stretch);
    return -1.53+(1.53+y)*smooth(5.8,9,d)+smooth(38,66,r)*(6.+3.62*swell+2.76*hill);
  };
  const radii=[.01,10,12,13,14,14.6,15.35,16.2,17,18,19.5,21,23,26,30,35,41,48,53,58,63,68,74,90,126];
  for(let j=0;j<radii.length;j++){
    const r=radii[j];
    for(let i=0;i<n;i++){
      const a=TAU*i/n,x=Math.sin(a)*r,z=Math.cos(a)*r*stretch,y=height(r,a);
      const cliff=coast&&y<-2.;
      const tint=cliff?(y<-4.5?0xb39c84:0xe9cfaa):r<17?0x9bbb68:r<23?0x86a95f:r<45?0x6d986a:0x50817a;
      const ix=point(x,y,z,tint,cliff?2:0,.94+.11*random());
      if(j){
        const next=ix+(i===n-1?1-n:1);
        I.push(ix-n,ix,next,ix-n,next,next-n);
      }
    }
  }
  if(coast){
    const a=point(-130,-5.34,-130,0x56b9bb,4);
    point(-130,-5.34,130,0x409eaf,4);
    point(130,-5.34,130,0x58bebb,4);
    point(130,-5.34,-130,0x518db2,4);
    I.push(a,a+1,a+2,a,a+2,a+3);
  }
  // Tiny, rounded whorls, including a conical cap and a closed underside.
  // Five to seven sides are enough at this distance. All trees, rocks and
  // coastal landmarks share one vertex buffer with the ground.
  function lathe(x,y,z,width,h,col,k,profile,sides=7,depth=width){
    const phase=random()*TAU;
    for(let j=0;j<profile.length;j++){
      const [r,at,light=1]=profile[j];
      for(let i=0;i<sides;i++){
        const a=phase+TAU*i/sides;
        const ix=point(x+r*width*Math.sin(a),y+h*at,z+r*depth*Math.cos(a),col,k,light);
        if(j){
          const next=ix+(i===sides-1?1-sides:1);
          I.push(ix-sides,next-sides,ix,ix,next-sides,next);
        }
      }
    }
  }
  const trunk=[[1,0,.68],[.74,1]],cone=[[.01,0,.47],[.86,.06,.71],[1,.21,.88],[.66,.58],[.29,.87,1.17],[.016,1,1.24]];
  const ball=[[.01,0,.51],[.79,.17,.88],[1,.47],[.81,.8,1.06],[.01,1,1.16]];
  const stems=[];
  const pathX=z=>.025*((z-bank)/.63)**2+.19*Math.sin((z-bank)*.35/.63);
  for(let i=0;i<(coast?92:368);i++){
    const a=i*2.39996+random()*.185,r=coast?13.7+random()*1.16:14.1+random()**1.3*34;
    const x=r*Math.sin(a),z=r*Math.cos(a)*stretch,d=Math.max(Math.abs(x)-10.57,Math.abs(z)-bank);
    if(d<1.29||Math.abs(x)<1.82&&z>0||clearance(x,z)<7.4)continue;
    const y=height(r,a)-.21,near=d<4.2;
    const h=near?1.13+random()*.89:1.96+random()*3.82;
    const width=h*(.215+random()*.103);
    if(!coast&&z>bank-.3&&z<bank+16&&Math.abs(x-pathX(z))<1.24+width)continue;
    if(stems.some(s=>(x-s.x)**2+(z-s.z)**2<(.86*(s.width+width))**2))continue;
    stems.push({x,z,width});
    shade(x,z,width*1.51+.41,width*1.51+.41,.96);
    shade(x+.22*width,z+.67*width,width*2.04+.47,width*2.63+.47,.66);
    const fir=i%3===1,tint=[0x629e68,0x3e8264,0x5e9b72,0x679b54,0x819e51,0x469677][i%6];
    lathe(x,y-.26,z,width*.18,h*.53+.26,0x8a6548,2,trunk,5);
    lathe(x,y+h*.21,z,width,h*.79,tint,1,fir?cone:ball,7);
    if(fir)lathe(x,y+h*.52,z,width*.86,h*.59,0x398361,1,cone,7);
    else if(i%3===2)lathe(x+width*.61,y+h*.27,z-width*.18,width*.69,h*.49,0x81b26c,1,ball,7);
    if(i%4===2){
      lathe(x-.23,y,z+.35,width*.92,width*1.04,0x8fba63,1,ball,6);
    }
  }
  for(let i=0;i<76;i++){
    const a=i*2.3987,r=coast?17.5+random()*13:14.27+random()*8.1;
    const x=Math.sin(a)*r,z=Math.cos(a)*r*stretch;
    if(clearance(x,z)<6.1)continue;
    if(coast&&x>0&&z<0&&i%3)continue;
    const y=coast?-5.67:height(r,a)-.18,w=.39+random()*.89;
    if(coast){
      if(Math.hypot(x+3.6,z+33)<4.5||Math.hypot(x-13,z-33)<4.5)continue;
      shade(x,z,w*2.1+.27,w*1.49+.27,1);
    }else{
      if(z>bank-.3&&Math.abs(x-pathX(z))<1.1+w)continue;
      shade(x,z,w*1.59,w*1.28,.86);
    }
    lathe(x,y,z,w,w*(coast?1.32:.68),i%2?0xbab99e:0xcac3aa,2,ball,6,w*.68);
  }
  // A pair of quiet landmarks on the distant coastline.
  if(coast){
    for(const [x,z,scale] of [[-3.6,-33,1],[13,33,.81]]){
      const at=-4.6;
      shade(x,z,5.83,4.2,1);
      lathe(x,-6,z,3.47,1.68,0xb7a37b,2,ball,12,2.28);
      lathe(x,-4.96,z,2.63,.56,0x91b158,1,ball,12,1.74);
      for(const side of [-1,1]){
        lathe(x+side*2,-4.85,z-.08,.67,1.03,0x53875b,1,ball,7);
        lathe(x+side*1.56,-4.76,z-.46,.62,1.95,0x468264,1,cone,7);
      }
      for(let i=0;i<5;i++)lathe(x,at+.93*scale*i,z,(.93-i*.064)*scale,.98*scale,
        i%2?0xc26644:0xffefcf,2,[[1,0],[.939,1]],9);
      lathe(x,at+4.65*scale,z,.79*scale,.21*scale,0x624340,2,[[1,0],[1,1]],9);
      lathe(x,at+4.86*scale,z,.517*scale,.77*scale,0xffc65a,3,[[1,0],[1,1]],9);
      lathe(x,at+5.63*scale,z,.79*scale,.78*scale,0xb24437,2,[[1,0],[.01,1]],9);
    }
    for(const [x,z,w] of [[-23,-36,5.2],[21,-41,4],[-13,39,6.4],[34,7,5.6]]){
      shade(x,z,w*1.72,w*1.43,1);
      lathe(x,-6.84,z,w,w*.81,0xbbac90,2,ball,12,w*.67);
      lathe(x,-6.36,z,w*.81,w*.81,0x55966e,1,ball,12,w*.59);
      for(let i=0;i<5;i++)lathe(x+(i-2)*w*.21,-5+w*.32,z+.64*Math.sin(i),w*.204,
        w*(.29+random()*.49),i%2?0x478564:0x396f56,1,cone,7);
    }
  }else{
    // A forked path picks up the stepping stones outside the garden gate.
    for(let i=0;i<24;i++){
      const z=bank+i*.63,x=pathX(z);
      const y=height(Math.hypot(x,z/stretch),Math.atan2(x,z/stretch));
      shade(x,z,1.23,.79,.66);
      lathe(x,y-.214,z,.793,.34,i%2?0xdabc8e:0xf2d59e,2,ball,8,.53);
    }
  }
  geo.setIndex(I);
  geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(C,3));
  geo.setAttribute('kind',new T.Uint8BufferAttribute(K,1));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  const grove=new T.DataTexture(field,resolution,resolution,T.RGFormat);
  grove.magFilter=T.LinearFilter;grove.minFilter=T.LinearMipmapLinearFilter;
  grove.generateMipmaps=true;grove.needsUpdate=true;
  const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
    uniforms:{sun:u.sun,sky:u.sky,drift:u.drift,climate:u.climate,wind:u.wind,time:u.time,season:u.season,grove:{value:grove}},
    vertexColors:true,toneMapped:false});
  geo.addEventListener('dispose',()=>{grove.dispose();mat.dispose();});
  const mesh=new T.Mesh(geo,mat);
  mesh.name=coast?'Cliffside and beacons':'Woodland and stepping stones';
  mesh.renderOrder=4;mesh.userData.noSun=true;
  return mesh;
}
