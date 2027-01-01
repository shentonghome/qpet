import * as T from '../renderer/three.js';
import {smooth,TAU} from '../renderer/math.js';
import {villages} from './hamlets.js';

// Extend the two garden terraces into a foothill or coastal landscape.
// Stretch only the distribution, not the stones, cottages or trees.
const centre=8.4,stretch=.713,bank=20.6;
const rim=(x,z)=>Math.max(Math.abs(x)-33,Math.abs(z+.4)-21);
export const neighbourSite={x:-19,z:-19.5};
const clearance=(x,z)=>Math.hypot(x-neighbourSite.x,z+centre-neighbourSite.z);

// The meadow meets this lower landscape at y=-1.48. Nothing in this batch
// takes part in navigation, picking, the house's depth atlas or the save.
const vertex=`
attribute float kind;
attribute float crown;
varying vec2 leaf;
uniform float time;
uniform vec4 wind;
varying vec3 ink,point;
varying float surface;
uniform vec3 sky;
uniform vec4 climate,drift;
uniform float season,sun;
void main(){
  vec3 p=position;
  // A shared breeze reaches the windmill first and the outer trees
  // later. Keep each crown attached to its own trunk.
  float phase=dot(p.xz,wind.xy)*.51-time*2.1;
  if(kind==5.||(kind==3.&&crown>0.))p.y+=(.048+.033*wind.z)*sin(crown+time*1.78);
  else p.xz+=wind.xy*(.023+.054*wind.z)*crown*(sin(phase)+.38*sin(phase*.6+time));
  leaf=vec2(crown,normal.y);
  point=p;surface=kind;
  vec3 c=color;
  float l=dot(normal,normalize(vec3(climate.xy,-1.08)));
  float d=length(p.xz-vec2(0.,${centre}));
  float night=1.-smoothstep(.08,.29,sun);
  if(kind<1.5){
    c*=mix(vec3(1.),vec3(.81,.97,.93),1.-smoothstep(.0,1.,abs(season-1.)));
    c*=mix(vec3(1.),vec3(.93,.88,.81),1.-smoothstep(.0,1.,abs(season-3.)));
    float autumn=1.-smoothstep(.0,.81,abs(season-2.));
    if(kind<.5){
      c=mix(c,c*vec3(1.82,.89,.67),autumn);
    }else{
      float gold=smoothstep(.06,.29,c.r);
      c=mix(c,mix(vec3(.48,.105,.019),vec3(.88,.45,.041),gold),
        autumn*smoothstep(.16,.38,c.g));
      float light=smoothstep(-.68,.94,l);
      c*=mix(vec3(.47,.66,.72),vec3(1.21,1.06,.88),light);
      c+=vec3(.11,.078,.021)*light*sun*crown;
    }
    float snow=smoothstep(.04,1.1,drift.x);
    if(kind<.5)c=mix(c,vec3(.79,.87,.96),snow*smoothstep(.05,.63,normal.y));
  }
  c*=.6+.19*normal.y+sun*(.21+.37*l);
  c*=1.-night*vec3(.62,.46,.23);
  if(kind==3.)c+=vec3(1.12,.54,.093)*(.032+night);
  float haze=kind==6. ? .031 : smoothstep(28.,97.,d)*.65+.012;
  haze+=max(climate.z,climate.w)*.073;
  ink=mix(c*sky,sky*mix(vec3(.52,.75,.83),vec3(.093,.217,.299),night),haze);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const fragment=`
varying vec3 ink,point;
varying float surface;
uniform vec4 wind;
uniform float time,sun;
uniform sampler2D grove;
uniform vec4 drift;
uniform vec3 sky;
uniform float season;
varying vec2 leaf;
void main(){
  vec3 c=ink;
  vec2 p=point.xz-vec2(0.,${centre});
  if(surface<.5){
    vec3 cover=texture2D(grove,p/136.+.5).rgb;
    float local=1.-smoothstep(64.,67.9,max(abs(p.x),abs(p.y)));
    float lane=smoothstep(.045,.537,cover.b+.238*(cover.y-.5))*local;
    vec3 dust=mix(vec3(.86,.511,.229),vec3(.92,.82,.681),smoothstep(.04,.7,drift.x));
    c=mix(c,dust*sky*(.175+.691*sun)*(.692+.308*leaf.y)*(.78+.32*cover.y),lane);
    c*=1.-cover.x*local*vec3(.66,.57,.42);
    c+=vec3(.048,.051,.026)*(cover.y-.5)*(.32+sun);
  }
  if(surface>.5&&surface<1.5){
    // Two scales of filtered pulp. Snow settles on the upper lobes
    // and breaks up towards their rims, leaving dark needles underneath.
    vec2 uv=(p+point.y*vec2(.43,.75));
    float moss=texture2D(grove,uv/19.6+.5).g;
    float speck=texture2D(grove,uv/4.8+.5).g;
    float tip=smoothstep(.49,.72,.64*moss+.36*speck);
    c*=.75+.35*speck+.23*tip;
    c+=vec3(.065,.058,.019)*leaf.x*tip*sun;
    float edge=leaf.y+.55*(moss-.5)+.17*(speck-.5);
    float snow=smoothstep(.02,.98,drift.x)*smoothstep(.15,.48,edge);
    vec3 powder=sky*vec3(.77,.865,.97)*(.52+.29*leaf.y+.22*sun+.08*speck);
    c=mix(c,powder,snow);
  }
  if(surface>1.5&&surface<4.5&&point.y<-1.79){
    // Sunlit bands of ochre limestone, worn to pale sand at the waterline.
    float seam=texture2D(grove,p/23.+.5).g;
    float shelf=sin(point.y*4.4+seam*3.+p.x*.4);
    c*=.886+.184*seam+.098*shelf;
    c+=sky*vec3(.41,.33,.19)*(.27+sun)*(1.-smoothstep(.0,.416,abs(point.y+5.34)));
  }
  if(surface>5.5){
    // Broad ribbons of swell, with short, broken glints towards the sun.
    vec2 v=p+wind.xy*wind.z*time*.31;
    float broad=texture2D(grove,v/28.+.5).g;
    float phase=2.85*v.y+3.81*broad+1.13*sin(v.x*.82-v.y*.73)+time*.93;
    float wave=sin(phase)+.46*sin(phase*2.09+.77*v.x);
    float crossLight=sin(11.5*v.x+9.03*v.y+1.7*wave-time*1.85);
    float sparkle=1.-smoothstep(.38,1.99,fwidth(phase));
    float glitter=smoothstep(1.78,2.42,wave+crossLight)*sparkle;
    c*=.86+broad*.28;
    c+=vec3(.99,.84,.57)*glitter*sun*.43;
    float flash=smoothstep(1.19,1.39,wave)*sparkle;
    vec4 mask=texture2D(grove,p/136.+.5);
    float local=1.-smoothstep(64.,67.9,max(abs(p.x),abs(p.y)));
    float shoals=mask.r*local;
    float beach=mask.a*local;
    float wake=1.-smoothstep(.03,.21,abs(shoals-.27+.06*wave));
    c*=mix(vec3(.76,.93,.99),vec3(.251,.548,.89),smoothstep(25.,64.,length(p)));
    c=mix(c,sky*vec3(.47,.706,.853),smoothstep(54.,138.,length(p))*.656);
    c=mix(c,sky*vec3(.16,.72,.627)*(.18+.75*sun),.66*beach);
    c*=1.-.454*shoals;
    float whitecap=1.-smoothstep(.008,.131,abs(beach-.76+.066*wave));
    c+=vec3(.61,.84,.87)*(.16+sun)*(.131*flash+.307*wake+.032*wave+.37*whitecap);
  }
  vec2 edge=abs(p+vec2(0.,.4))-vec2(32.45,20.5)+2.32;
  float border=length(max(edge,vec2(0.)))+min(0.,max(edge.x,edge.y))-2.32;
  c*=.65+.35*smoothstep(-.34,2.5,border);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;

export function horizon(mats,kind){
  const coast=kind==='dog',u=mats.china.uniforms;
  const geo=new T.BufferGeometry(),P=[],C=[],I=[],K=[],L=[];
  let seed=coast?977:313;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const color=new T.Color();
  // A single, filtered ground mask keeps the roots attached even across
  // the slopes and rounded cliffs. No polygons flush with the landscape.
  const resolution=512,scale=resolution/136;
  // RGBA = root shadows, grain, mountain paths, beach shallows. These
  // share one filtered lookup so roads never float above steep hills.
  const field=new Uint8Array(resolution*resolution*4);
  for(let i=0;i<field.length;i+=4){
    const x=(i/4)%resolution,z=Math.floor(i/4/resolution);
    field[i+1]=128+28*Math.sin(x*.21+2.1*Math.sin(z*.32+x*.17))+
      35*Math.cos(z*.11-x*.15+2.37*Math.cos(x*.29+z*.091))+16*Math.sin(x*1.79+z*.99);
  }
  function shade(x,z,r,d,intensity,channel=0){
    x=(x+68)*scale-.5;z=(z+68)*scale-.5;r*=scale;d*=scale;
    for(let j=Math.max(0,Math.floor(z-d));j<=Math.min(resolution-1,z+d);j++){
      for(let i=Math.max(0,Math.floor(x-r));i<=Math.min(resolution-1,x+r);i++){
        const f=Math.max(0,1-((i-x)/r)**2-((j-z)/d)**2);
        const id=4*(j*resolution+i)+channel;
        field[id]=Math.max(field[id],255*intensity*f*f);
      }
    }
  }
  function point(x,y,z,tint,k,light=1){
    color.set(tint);
    C.push(color.r*light,color.g*light,color.b*light);
    P.push(x,y,z+centre);K.push(k);L.push(0);return K.length-1;
  }
  // Radial bands avoid long triangles across a near silhouette. The outer
  // one reaches past the farthest corner of a portrait or landscape shot.
  const n=192;
  const shore=(x,z)=>rim(x,z)-1.66-.66*Math.sin(x*.39+z*.51)-.37*Math.cos(z*.76-x*.43);
  const height=(r,a,x,z)=>{
    const edge=rim(x,z);
    if(edge<.62)return -1.48;
    const swell=.77*Math.sin(3*a-.8)+.46*Math.cos(8*a+.5)+.26*Math.sin(11*a);
    const hill=Math.sin(.241*r+3.9*Math.cos(a*3))+.53*Math.sin(a*12+.38*r);
    if(coast)return -1.48+.259*hill*smooth(.89,2,edge)-5.37*smooth(.19,2.31,shore(x,z));
    const pasture=(.78*swell+.85*hill)*smooth(.62,6,edge);
    const woods=smooth(4,19,edge)*(1.65+1.13*swell+.9*hill);
    const peak=Math.abs(Math.sin(a*8+Math.sin(17*a)*.51+r*.023));
    // Keep the nearest band low behind the cottage. Leave two receding
    // silhouettes with a sunlit saddle between the stands of fir.
    const saddle=1-.51*smooth(.22,.99,-Math.cos(a))*(1-smooth(48,76,edge));
    const ridge=saddle*smooth(15,35,edge)*(6.75+2.21*swell+2.55*hill+3.8*peak)
      +smooth(34,59,edge)*(6.6+3.15*peak+2.5*swell);
    return -1.48+(pasture+woods+ridge)*smooth(5.8,9,clearance(x,z));
  };
  const radii=[.01,21,26,28,...Array.from({length:24},(_,i)=>29+i),54,56,59,62,65,69,73,77,82,89,95,103,119,146,190];
  for(let j=0;j<radii.length;j++){
    const r=radii[j];
    for(let i=0;i<n;i++){
      const a=TAU*i/n,x=Math.sin(a)*r,z=Math.cos(a)*r*stretch,y=height(r,a,x,z),edge=rim(x,z);
      const cliff=coast&&y<-1.87;
      const tint=cliff?(y<-4.52?0xcd9d62:0xf2cf8a):edge<4?0x9cbd62:edge<8?0x8aba66:edge<17?0x639c62:
        edge<24?0x669c72:y>18?0xe6e4db:edge<38?0x55877a:0x638ca1;
      const ix=point(x,y,z,tint,cliff?4:0,.94+.11*random());
      if(j){
        const next=ix+(i===n-1?1-n:1);
        I.push(ix-n,ix,next,ix-n,next,next-n);
      }
    }
  }
  // Interpolate the actual triangle used for drawing rather than sampling
  // the continuous hill at its centre. Feet and sills sit on the slope.
  function ground(x,z){
    const angle=(Math.atan2(x,z/stretch)+TAU)%TAU;
    const i=Math.floor(angle*n/TAU),next=(i+1)%n;
    const t=angle-TAU*i/n;
    const sideA=Math.sin(TAU/n-t),sideB=Math.sin(t);
    const radial=Math.hypot(x,z/stretch)*(sideA+sideB)/Math.sin(TAU/n);
    const j=radii.findIndex(v=>v>=radial);
    if(j<=0)return -1.48;
    const step=(radial-radii[j-1])/(radii[j]-radii[j-1]);
    const a=(j-1)*n,b=j*n;
    const t0=sideB/(sideA+sideB);
    const y=k=>P[3*k+1];
    return step>=t0?y(a+i)*(1-step)+y(b+i)*(step-t0)+y(b+next)*t0:
      y(a+i)*(1-t0)+y(b+next)*step+y(a+next)*(t0-step);
  }
  if(coast){
    for(let i=0;i<field.length;i+=4){
      const x=((i/4)%resolution+.5)/scale-68,z=(Math.floor(i/4/resolution)+.5)/scale-68;
      field[i+3]=Math.round(255*(1-smooth(1.19,4.08,shore(x,z))));
    }
    // Overscan the far plane even at the upper corners of a wide lens.
    const a=point(-380,-5.34,-380,0x47c6ca,6);
    point(-380,-5.34,380,0x479bb9,6);
    point(380,-5.34,380,0x4cc6bb,6);
    point(380,-5.34,-380,0x378bbe,6);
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
        const jitter=k===1?1+.082*Math.sin(a*3+x+z)+.041*Math.sin(a*5+y):1;
        const ix=point(x+r*width*jitter*Math.sin(a),y+h*at,z+r*depth*Math.cos(a),col,k,light);
        if(k===1)L[ix]=.16+at*.84;
        if(j){
          const next=ix+(i===sides-1?1-sides:1);
          I.push(ix-sides,next-sides,ix,ix,next-sides,next);
        }
      }
    }
  }
  const trunk=[[1,0,.68],[.74,1]],cone=[[.01,0,.47],[.86,.06,.71],[1,.21,.88],[.66,.58],[.29,.87,1.17],[.016,1,1.24]];
  const ball=[[.01,0,.51],[.79,.17,.88],[1,.47],[.81,.8,1.06],[.01,1,1.16]];
  const settled=villages({point,I,L,lathe,shade,random,ground,coast});
  // Paint the trails into the same mask as the tree shadows. The road
  // follows every crest of the mesh and has no extra depth-tested layer.
  if(!coast){
    const lane=(width,...sites)=>{
      const curve=new T.CatmullRomCurve3(sites.map(([x,z])=>new T.Vector3(x,0,z)));
      const intervals=Math.ceil(curve.getLength()*4);
      for(let i=0;i<=intervals;i++){
        const {x,z}=curve.getPoint(i/intervals);
        const r=width*(.95+.087*Math.sin(x*1.18+z*.367));
        const end=smooth(.74,1,i/intervals);
        shade(x,z,r*(1-end*.621),r*(1-end*.621),.97*(1-end),2);
      }
    };
    lane(1.01,[0,bank-.2],[.35,23],[4.79,25.42],[8.19,28.96],[17,28.45],[33,25],[37,17],[36,5],[39,-4],[39,-11],[42,-20],[56,-25]);
    lane(1.13,[.35,23],[-5.61,24.99],[-10,28.58],[-20.61,28.28],[-32,23.39],[-38,20],[-39,6],[-38,-3],[-44,-6],[-49,-22]);
    lane(.921,[39,-11],[34.15,-23],[18,-26.42],[11,-26.6],[6.11,-31.36],[-2.19,-32.31],[-5.61,-34.56],[-3.48,-36.52],[-12.84,-38.36]);
    lane(.839,[-39,6],[-41,12],[-47,11.8],[-51.17,15.6],[-61.72,14.1]);
    lane(.812,[36,5],[42,6],[44,10],[51,11],[60,7]);
  }
  const nearPath=(x,z)=>{
    const i=Math.floor((x+68)*scale),j=Math.floor((z+68)*scale);
    return i>=0&&j>=0&&i<resolution&&j<resolution&&field[4*(j*resolution+i)+2]>12;
  };
  const stems=[];
  const spring=[0x70a442,0x337653,0xf29a7e,0x8dbd45,0x236e65,0x458249,0xb4be3e,0x639955,0x5c9e59,0xf0ba4c];
  for(let i=0;i<(coast?112:452);i++){
    const a=i*2.39996+random()*.185;
    const radial=Math.min(33/Math.abs(Math.sin(a)),21/Math.abs(Math.cos(a)*stretch));
    const r=radial+1.1+(coast?random()*1.32:random()**1.275*35);
    const x=r*Math.sin(a),z=r*Math.cos(a)*stretch,d=rim(x,z);
    if(d<.98||clearance(x,z)<7.4||coast&&shore(x,z)>.43)continue;
    const y=ground(x,z)-.122,near=d<4.2;
    const h=near?1.67+random()*1.32:2.16+random()*4.08;
    const width=h*(.215+random()*.103);
    if(settled(x,z,width)||d<width+.235||nearPath(x,z))continue;
    if(stems.some(s=>(x-s.x)**2+(z-s.z)**2<(.86*(s.width+width))**2))continue;
    stems.push({x,z,width});
    shade(x,z,width*1.51+.41,width*1.51+.41,.96);
    shade(x+.22*width,z+.67*width,width*2.04+.47,width*2.63+.47,.66);
    const patch=Math.sin(x*.38+z*.33)+.36*Math.sin(z*.67);
    const fir=coast?i%3!==0:patch<-.16||i%5===0;
    const tint=fir?(i%2?0x2f795f:0x347a54):spring[patch>.97?i%3+1:i%spring.length];
    const detail=d<10;
    lathe(x,y-.26,z,width*.18,h*.53+.26,0x8a6548,2,trunk,5);
    const toss=random()*TAU;
    const dx=Math.sin(toss)*width,dz=Math.cos(toss)*width;
    if(fir){
      // A skirt, a smaller sunlit middle and a crooked tip.
      lathe(x,y+h*.18,z,width*1.11,h*.56,tint,1,cone,detail?8:6);
      if(detail)lathe(x+.08*dx,y+h*.38,z+.08*dz,width*.97,h*.49,0x477c50,1,cone,8);
      lathe(x+.14*dx,y+h*(detail?.56:.42),z+.14*dz,width*.76,h*(detail?.48:.59),0x52865a,1,cone,7);
    }else{
      lathe(x-.13*dx,y+h*.25,z-.13*dz,width*.99,h*.61,tint,1,ball,detail?9:7);
      if(detail){
        lathe(x+.62*dx,y+.24*h,z+.62*dz,width*.69,h*.42,tint,1,ball,7);
        lathe(x-.61*dz,y+.32*h,z+.61*dx,width*.72,h*.45,tint,1,ball,7);
        lathe(x+.13*dz,y+.46*h,z-.13*dx,width*.83,h*.52,tint===0xf29a7e?0xffc0aa:tint===0xf0ba4c?0xffd65c:i%5===0?0x99ad5d:tint,1,ball,8);
      }else if(i%3===2)lathe(x+.6*dx,y+h*.24,z+.6*dz,width*.69,h*.49,0x81b26c,1,ball,6);
    }
    if(i%4===2){
      lathe(x-.23,y,z+.35,width*.92,width*1.04,0x8fba63,1,ball,6);
    }
  }
  for(let i=0;i<116;i++){
    const a=i*2.3987;
    const radial=Math.min(33/Math.abs(Math.sin(a)),21/Math.abs(Math.cos(a)*stretch));
    const r=radial+(coast?5.96+random()*15:2.26+random()*9.35);
    const x=Math.sin(a)*r,z=Math.cos(a)*r*stretch,w=.39+random()*.89;
    if(clearance(x,z)<6.1||settled(x,z,w)||nearPath(x,z)||rim(x,z)<w+.21)continue;
    const y=coast?-5.67:ground(x,z)-.19;
    if(coast&&ground(x,z)>-5.41)continue;
    shade(x,z,w*1.69,w*1.36,.87);
    lathe(x,y,z,w,w*(coast?1.32:.68),i%2?0xbab99e:0xcac3aa,2,ball,6,w*.68);
  }
  if(!coast){
    // Individual groves with varied crowns soften the bare steep slope
    // seen during the opening descent. The sky, woods and path still
    // share a single 16-bit mesh. Use a separate final band so the
    // existing seeded landmarks never change position.
    for(let i=0;i<154;i++){
      const group=Math.floor(i/11),x=-40+group*6.2+random()*9;
      const z=-29-group%4*4.8-random()*7;
      const w=.62+random()*.94;
      if(settled(x,z,w)||nearPath(x,z)||clearance(x,z)<8)continue;
      const y=ground(x,z)-.38;
      shade(x,z,w*1.8,w*1.5,.79);
      const fir=group%3!==1||i%3===0;
      lathe(x,y,z,w,w*(fir?2.94:1.86),fir?(i%2?0x366955:0x52855e):
        i%3===2?0x8caf5d:0xb6bf64,1,fir?cone:ball,5);
    }
    for(let i=0;i<7;i++){
      const z=bank+.257+i*.472,x=.028*i*i+.119*Math.sin(i*1.316);
      shade(x,z,.617,.315,.47);
      lathe(x,ground(x,z)-.147,z,.493,.211,i%2?0xdabc8e:0xf2d59e,2,ball,9,.232);
    }
  }
  geo.setIndex(I);
  geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(C,3));
  geo.setAttribute('crown',new T.Float32BufferAttribute(L,1));
  geo.setAttribute('kind',new T.Uint8BufferAttribute(K,1));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  const grove=new T.DataTexture(field,resolution,resolution,T.RGBAFormat);
  grove.wrapS=grove.wrapT=T.RepeatWrapping;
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
