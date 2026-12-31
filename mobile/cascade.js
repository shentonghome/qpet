// Two landmarks on the western bank. The stepped spring belongs to the
// woodland house. The sea house has a wave-cut arch and a shallow tide pool.
// The gap between them is a path, kept completely clear even for leaves.
import * as T from '../renderer/three.js';
import {Craft} from './craft.js';

const {sin,cos,PI}=Math,TAU=PI*2;
// The pool, the falling sheets, little arcs of spray and their foam are a
// single opaque draw. No transparent sorting, texture or per-frame JS loop.
const vertex=`
  attribute float flow;
  varying float kind;
  varying vec2 st;
  varying vec3 point;
  uniform float time;
  void main(){
    vec3 p=position;
    kind=flow;st=uv;
    if(flow<.5){
      p.y+=(.007*sin(p.z*5.4+time*2.7)+.006*cos(p.x*4.9-time*2.1))*(1.-min(length(uv),1.));
    }else if(flow<1.5){
      p.z+=.023*sin(uv.x*29.+time*1.66-uv.y*3.)*sin(3.14159*uv.y);
    }else{
      float t=fract(time*(1.02+uv.y*.71)+uv.x);
      float arc=t*(1.-t);
      p.y+=arc*(.58+1.18*uv.y);
      p.x+=sin(uv.x*41.)*.52*t;
      p.z+=cos(uv.x*41.)*.31*t;
    }
    point=p;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const fragment=`
  varying float kind;
  varying vec2 st;
  varying vec3 point;
  uniform float time,sun,coast;
  uniform vec3 sky;
  void main(){
    vec3 foam=vec3(.80,1.,.94);
    vec3 c=foam;
    if(kind<.5){
      vec2 p=point.xz;
      float a=sin(p.x*2.17+time*.72+p.y*.65)+cos(p.y*4.33-time*1.17);
      float b=sin(p.y*13.4+time*1.63+a)*cos(p.x*3.93-time*.64);
      float bank=length(st)+a*.027+.026*b;
      vec3 sea=mix(vec3(.026,.246,.28),vec3(.023,.271,.468),coast);
      c=mix(sea,vec3(.127,.723,.64),smoothstep(.23,.94,bank));
      c=mix(c,vec3(.613,.89,.717),smoothstep(.79,1.16,bank));
      c+=vec3(.019,.041,.044)*a;
      float crest=cos(bank*29.-2.57*time+.85*b);
      float edge=smoothstep(.81,.96,bank)*(.24+.64*smoothstep(.21,.86,crest));
      float glint=smoothstep(.82,.98,b)*(.36+.27*sun);
      c=mix(c,foam,clamp(edge+glint,0.,1.));
      if(coast>.5){
        float swell=cos(p.x*2.83+p.y*3.68-time*2.65-.37*a);
        c=mix(c,foam,smoothstep(.918,.999,swell)*smoothstep(-.36,1.65,a+b)*.69);
      }else{
        vec2 fall=vec2(-21.94,-6.97);
        float d=length((p-fall)*vec2(.73,1.))+.039*b;
        float ripple=smoothstep(.56,.98,cos(d*22.-time*4.6));
        c=mix(c,foam,(1.-smoothstep(.31,1.28,d))*(.16+.53*ripple));
      }
    }else if(kind<1.5){
      float x=st.x,y=st.y;
      float line=sin(x*38.+2.94*sin(x*17.+y*2.1))+cos(x*14.-y);
      float run=sin(y*16.-time*14.+x*27.)+sin(x*62.+y*6.-time*6.5);
      c=mix(vec3(.039,.372,.486),vec3(.234,.861,.862),.56+.22*line);
      float lace=smoothstep(.41,1.69,run*.47+line*.6);
      float edge=1.-smoothstep(.0,.12,min(x,1.-x));
      float spray=smoothstep(.83,1.04,y+run*.041);
      c=mix(c,foam,clamp(.68*lace+.69*edge+.84*spray+.18*cos(y*6.28),0.,1.));
    }
    c*=mix(vec3(.35,.53,.71),vec3(1.),sun)*mix(sky,vec3(1.),.16);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;

function water(mats,coast,rnd){
  const P=[],uv=[],flow=[],indices=[];
  function vertexAt(x,y,z,u,v,f){
    P.push(x,y,z);uv.push(u,v);flow.push(f);
  }
  function basin(x,y,z,w,d){
    const start=flow.length,n=64;
    vertexAt(x,y,z,0,0,0);
    for(let i=0;i<n;i++){
      const t=TAU*i/n,r=1+.051*sin(5*t)+.052*cos(3*t+.24);
      vertexAt(x+w*sin(t)*r,y,z+d*cos(t)*r,sin(t),cos(t),0);
      indices.push(start,start+i+1,start+(i+1)%n+1);
    }
  }
  function falls(x,y,z,x2,y2,z2,w){
    for(let j=0;j<=15;j++)for(let i=0;i<=14;i++){
      const u=i/14,v=j/15,side=(u-.5)*w*(1-.19*sin(v*PI)+v*.13);
      const n=flow.length;
      const glide=v*(1.68-.68*v);
      // Keep the sheet level over the lip of the middle basin. The two
      // side streams drop only once they clear the curved rim of the rock.
      const drop=y<3?Math.max(0,(v-.236)/.764):v;
      vertexAt(x+(x2-x)*glide+side,y+(y2-y)*drop*drop+.033*sin(27*u)*v,
        z+(z2-z)*glide-.14*side+.036*sin(u*16),u,v,1);
      if(i&&j)indices.push(n-16,n-15,n,n-16,n,n-1);
    }
    spray(x2,y2+.06,z2,w);
  }
  function spray(x,y,z,w){
    for(let i=0;i<36;i++){
      const a=rnd(),b=rnd(),n=flow.length;
      const cx=x+w*(rnd()-.5),cz=z+.24*(rnd()-.5);
      const r=.012+.031*rnd();
      for(const [dx,dy,dz] of [[0,1.63,0],[-1,0,0],[0,0,1],[1,0,0],[0,0,-1],[0,-1,0]]){
        vertexAt(cx+r*dx,y+r*dy,cz+r*dz,a,b,2);
      }
      for(let k=0;k<4;k++)indices.push(n,n+1+k,n+1+(k+1)%4,n+5,n+1+(k+1)%4,n+1+k);
    }
  }
  function mesh(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('flow',new T.Float32BufferAttribute(flow,1));
    geo.setIndex(indices);geo.computeBoundingSphere();geo.boundingSphere.radius+=.65;
    const u=mats.china?.uniforms;
    const mat=new T.ShaderMaterial({uniforms:{
      time:u?.time||{value:0},sky:u?.sky||{value:new T.Color(0xffffff)},
      sun:u?.sun||{value:1},coast:{value:Number(coast)}
    },vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,toneMapped:false});
    geo.addEventListener('dispose',()=>mat.dispose());
    const result=new T.Mesh(geo,mat);
    result.name=coast?'Tidal glints':'Two falls';
    return result;
  }
  return {basin,falls,spray,mesh};
}

// Rounded strata made from uneven nine-sided rings. A weathered ledge
// catches a narrow band of light above a darker recessed foot.
function strata(p,coast,rnd){
  const rocks=coast?['#dd9766','#f4bc7e','#ce8062','#f7cd98','#e19b72']:
    ['#648582','#788c85','#7e9593','#9bad95','#687479'];
  return (x,bottom,z,w,h,d,i=0,tilt=0)=>{
    const n=9,P=[],idx=[];
    const start=rnd()*.61,radius=Array.from({length:n},()=>.86+.14*rnd());
    const shift=.11*(rnd()-.5);
    for(const [v,k] of [[0,.82],[.22,1],[.78,.945],[.95,.804],[1,.57]]){
      for(let j=0;j<n;j++){
        const a=start+TAU*j/n+shift*v;
        const r=k*radius[j];
        P.push(.5*sin(a)*r+shift*v,v+.035*sin(a*3)*v,.5*cos(a)*r);
        if(!v)continue;
        const a0=P.length/3-1,a1=j<n-1?a0+1:a0+1-n;
        idx.push(a0-n,a1-n,a0,a0,a1-n,a1);
      }
    }
    for(let j=1;j<n-1;j++)idx.push(n*4,n*4+j,n*4+j+1,0,j+1,j);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(P,3));geo.setIndex(idx);
    geo.computeVertexNormals();
    const base=p.p.length;
    p.surface='stone';p.cast(geo,x,bottom,z,w,h,d,rocks[i%rocks.length],0,0,tilt);
    geo.dispose();
    for(let k=base;k<p.p.length;k+=3){
      const level=Math.floor((k-base)/(n*3));
      const shade=[.59,.83,.97,1.16,1.22][level];
      for(let j=0;j<3;j++)p.tints[k+j]*=shade;
    }
  };
}
function leafFan(p,x,y,z,size,rnd){
  p.surface='leaf';
  for(let i=0;i<7;i++){
    const a=i*2.4,r=size*(.34+rnd()*.37);
    p.blade([x,y,z],[x+r*sin(a),y+size*(.13+.72*rnd()),z+r*cos(a)],
      [0,1,0],size*.29,['#549d67','#96c74f','#337960','#c0d96b'][i%4]);
  }
}
function trail(p,x,y,z,s,rnd){
  p.surface='leaf';
  const hue=['#598f45','#9ab844','#70a750','#a5cb5f'];
  const length=4+Math.floor(rnd()*4);
  let stem=[x-.37*s,y+.15*s,z-.49*s];
  for(let j=0;j<length;j++){
    const u=j/(length-1),r=s*(1-.62*u);
    const X=x+.13*s*sin(j*1.62),Y=y-.36*j*s,Z=z+.74*u*s;
    const here=[X,Y,Z];
    p.stick(stem,here,.049*s,'#577b41');
    for(const side of [-1,1]){
      p.blade(here,[X+side*.59*r,Y-r*(.54+.2*side),Z+r*(.32+.12*side)],[.38,.43,1],
        .53*r,hue[(j*2+side+length+1)%4]);
    }
    if(j===length-2)p.e(X+.09*r,Y-.2*r,Z+.28*r,.35*r,.41*r,.36*r,'#fff2ad');
    stem=here;
  }
}
function lily(p,x,z,r,flower){
  p.surface='matte';
  p.c(x,.08,z,r,.026,r*.87,'#50a470',.94,14);
  p.c(x,.096,z,r*.78,.008,r*.67,'#85c954',.93,12);
  if(!flower)return;
  for(let i=0;i<12;i++){
    const a=i*2.4,k=i<7?.42:.27;
    p.blade([x,.1,z],[x+sin(a)*r*k,.1+r*(i<7?.23:.43),z+cos(a)*r*k],
      [0,1,0],.24*r,i<7?'#ee84a4':'#ffd1cd','petal');
  }
  p.e(x,.1+r*.21,z,.25*r,.31*r,.25*r,'#ffb92f');
}
function foamy(p,x,y,z,r,rnd){
  p.surface='water';
  for(let i=0;i<27;i++){
    const s=.11+.26*rnd();
    p.e(x+(rnd()-.5)*r,y+(rnd()-.5)*.08,z+(rnd()-.5)*.44,
      1.5*s,s,.99*s,i%3?'#d9fff2':'#86e4e4');
  }
}
function spring(p,rock,water,rnd){
  // Step the outcrops towards the path, leaving a clear view of both
  // landings from the central garden and the low pet camera.
  for(const [i,[x,z,w,h,d]] of [
    [-26.32,-9.8,3.7,3.7,3.52],[-24.97,-10.38,2.5,5.16,2.73],
    [-23.77,-10.25,3.12,4.14,2.42],[-21.96,-10.31,2.21,3.58,2.7],
    [-20.37,-9.93,1.87,2.57,2.78],[-18.91,-9.12,2.38,1.99,3.45],
    [-26.7,-7.87,2.51,1.9,2.32],[-24.85,-8.69,2.49,2.47,2.23],
    [-22.74,-8.72,4.1,1.91,2.12],[-21.11,-8.76,1.74,1.43,2.04],
    [-25.09,-7.56,2.34,1.11,1.83],[-19.14,-7.85,2.17,.91,2.31],
    [-23.23,-9.97,2.95,3.42,2.31]
  ].entries()){
    rock(x,-1.62,z,w,h+1.62,d,i);
    if(i===8||i===12)continue;
    p.surface='grass';
    p.e(x,h-.15,z,w*.86,.59,d*.81,i%2?'#7ba64f':'#94b85c');
    leafFan(p,x+.19,h+.02,z,.9,rnd);
    for(let j=0;j<2;j++){
      const t=.42+1.19*j+.66*rnd();
      trail(p,x+.34*w*sin(t),h-.08,z+.36*d*cos(t),.32+rnd()*.16,rnd);
    }
  }
  // A stone lip under the middle pool keeps both waterfalls attached
  // to the bluff, even viewed from the back of the walking trail.
  p.surface='stone';
  p.c(-22.76,1.68,-8.59,3.29,.532,1.79,'#8eaa98',1.02,20);
  for(let j=0;j<15;j++){
    const t=j*TAU/15;
    p.e(-22.76+1.56*sin(t),1.71,-8.59+.727*cos(t),.74,.48,.48,
      j%2?'#809f95':'#9ea98a',.14,t*.12);
  }
  water.basin(-22.76,1.957,-8.59,1.56,.791);
  water.falls(-23.38,3.65,-9.66,-22.89,1.92,-8.56,1.17);
  water.falls(-22.4,1.993,-7.95,-21.94,.039,-6.97,1.61);
  water.falls(-23.67,1.977,-7.99,-23.63,.039,-7.09,.38);
  foamy(p,-22.85,1.998,-8.53,1.53,rnd);
  foamy(p,-21.94,.107,-6.97,1.97,rnd);
  foamy(p,-23.57,.08,-7.03,.63,rnd);
  lily(p,-24.63,-6.48,.69,true);lily(p,-25.25,-6.3,.47);
  lily(p,-19.99,-6.65,.56,true);lily(p,-20.45,-6.31,.43);
}
function arch(p,rock,water,rnd){
  // Local U spans the opening. Local V points down the sea channel,
  // towards a visitor approaching from the bridge.
  const at=(u,v)=>[-23.89+cos(.77)*u+sin(.77)*v,-8.44-sin(.77)*u+cos(.77)*v];
  // Sweep one continuous eroded vault. Bedding bands cross the opening
  // horizontally instead of following the curve like laid masonry.
  const P=[],I=[],sides=18,rows=40;
  for(let j=0;j<=rows;j++)for(let k=0;k<sides;k++){
    const a=PI*j/rows,t=TAU*k/sides;
    const edge=.95+.083*sin(4*t+2*a)+.074*cos(7*a-t)+.11*sin(9*a+.54*t);
    const x=cos(a)*(2.13+.41*sin(a)+cos(t)*edge)+.11*sin(7*a);
    const z=sin(t)*edge*1.26+.18*sin(a*3);
    const y=.21+sin(a)*(3.46+cos(t)*edge)+.095*cos(9*a)+.061*sin(t*3+a*7);
    const [X,Z]=at(x,z);
    P.push(X,y,Z);
    if(j){
      const u=j*sides+k,v=j*sides+(k+1)%sides;
      I.push(u-sides,u,v-sides,v-sides,u,v);
    }
  }
  const arch=new T.BufferGeometry();
  arch.setAttribute('position',new T.Float32BufferAttribute(P,3));arch.setIndex(I);
  arch.computeVertexNormals();
  const start=p.p.length;
  p.surface='stone';p.cast(arch,0,0,0,1,1,1,0xffffff);
  const c=new T.Color(),n=arch.attributes.normal;
  for(let i=0;i<P.length;i+=3){
    const x=P[i],y=P[i+1],z=P[i+2];
    const band=y+.19*sin(z*1.6+x*.65)+.064*cos(x*4.2);
    const low=band<.62,layer=sin(band*7.24)+sin(band*3.61);
    c.set(low?'#99634d':band<1.57?'#cf805f':band<2.27?'#edac7c':band<3.18?'#da885e':'#ffcf8d');
    c.multiplyScalar((.89+layer*.116+.041*sin(23*band))*(.83+.34*n.getY(i/3)));
    p.tints[i+start]=c.r;p.tints[i+1+start]=c.g;p.tints[i+2+start]=c.b;
  }
  arch.dispose();
  for(const side of [-1,1]){
    const [x,z]=at(side*2.18,0);
    rock(x,-1.65,z,2.58,2.38,2.71,2);
    const [u,v]=at(side*1.61,.67);
    trail(p,u,3.25,v,.29,rnd);
    leafFan(p,u,3.51,v,.69,rnd);
  }
  for(const [x,z,w,h] of [[-27.14,-8.65,2.1,1.64],[-20.89,-10.38,2.6,1.35],
    [-25.7,-6.29,2.05,1.04],[-18.94,-8.44,2.37,.96],[-20.06,-7.09,1.28,.62]]){
    rock(x,-1.63,z,w,1.63+h,w*.94,1);
    leafFan(p,x,h-.15,z,.65,rnd);
  }
  for(let i=0;i<7;i++){
    const t=i*2.4;
    leafFan(p,-23.84+.61*sin(t),4.12,-8.45+.56*cos(t),.94,rnd);
  }
  for(const [x,z] of [[-24.59,-6.81],[-21.66,-9.2]]){
    water.spray(x,.056,z,.95);foamy(p,x,.061,z,1.43,rnd);
  }
}
function satellite(p,rock,water,coast,rnd){
  water.basin(-24,.055,1,1.59,1.51);
  for(let i=0;i<19;i++){
    const a=i*TAU/19;
    const x=-24+1.55*sin(a),z=1+1.46*cos(a);
    rock(x,-.09,z,.62,.21+rnd()*.22,.65,i);
    if(i%5===2)leafFan(p,x,.14,z,.43,rnd);
  }
  if(coast){
    // A striped marker anchored on the shoal, small enough not to be
    // mistaken for the lighthouse on the horizon.
    p.surface='metal';
    p.e(-24.45,.21,.57,.79,.51,.79,'#ce503a');
    for(let i=0;i<4;i++)p.c(-24.45,.43+.164*i,.57,.43,.177,.43,i%2?'#fdefcf':'#df5039',1,16);
    p.ring(-24.45,1.21,.57,.31,.31,.034,'#d88447',true);
    p.c(-24.45,1.075,.57,.49,.086,.49,'#b0352d');
    for(const [x,z] of [[-23.6,2.44],[-22.53,1.26]]){
      for(let i=0;i<5;i++){
        const a=i*TAU/5;
        p.e(x+sin(a)*.105,.36,z+cos(a)*.105,.112,.081,.267,'#ff8353',.06,a);
      }
    }
  }else{
    lily(p,-23.74,1.54,.81,true);lily(p,-24.54,1.84,.59);
    lily(p,-23.27,1.05,.49);lily(p,-23.65,.41,.49,true);
    const x=-24.78,z=.51;
    rock(x,-.08,z,1.15,.43,.96,2);
    p.surface='stone';
    p.c(x,.63,z,.34,.65,.34,'#857e66',.72,8);
    p.c(x,.99,z,.41,.18,.41,'#bbb492',1.76,8);
    p.surface='bulb';p.c(x,1.24,z,.48,.35,.48,'#ffd371',1,8);
    p.surface='stone';
    for(let i=0;i<4;i++)p.c(x+.26*sin(PI*.5*i),1.24,z+.26*cos(PI*.5*i),.082,.42,.082,'#716556',1,6);
    p.c(x,1.52,z,.91,.29,.91,'#648678',.2,8);
    p.e(x,1.72,z,.19,.21,.19,'#777b67');
  }
}

export function cascade(mats,kind){
  const coast=kind==='dog',p=new Craft(mats,'stone');
  p.distant=true;
  let seed=209;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const rock=strata(p,coast,rnd),waterline=water(mats,coast,rnd);
  waterline.basin(-22.46,.053,-7.9,4.88,2.47);
  for(let i=0;i<45;i++){
    const t=i*TAU/45,r=1+.051*sin(5*t)+.052*cos(3*t+.24);
    const x=-22.46+4.89*r*sin(t),z=-7.9+2.46*r*cos(t);
    const w=.65+.41*rnd(),h=.23+.36*rnd();
    rock(x,-1.58,z,w,h+1.58,w*.77,i);
    if(i%4===1)leafFan(p,x,h-.07,z,.54,rnd);
  }
  if(coast)arch(p,rock,waterline,rnd);
  else spring(p,rock,waterline,rnd);
  satellite(p,rock,waterline,coast,rnd);
  const group=p.group();
  group.name=coast?'Apricot arch':'Kingfisher spring';
  group.add(waterline.mesh());
  return group;
}
