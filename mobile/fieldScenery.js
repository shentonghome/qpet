import * as T from '../renderer/three.js';
import {daisy} from './craft.js';
import {finish} from './surfaces.js';

const {sin,cos,abs,PI,sqrt,max}=Math;
// A creased leaf, shared by the pink sprays, vines, rushes and scattered
// petals on the water's edge. Bake these into the existing border batch.
const leaf=new T.BufferGeometry();
leaf.setAttribute('position',new T.Float32BufferAttribute([
  0,0,0,-.36,.1,.25,-.47,.146,.61,0,-.04,1,.47,.16,.61,.36,.1,.25,0,.28,.53
],3));
leaf.setIndex([6,0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0]);leaf.computeVertexNormals();
// A 7 vertex stone for gravel and petals, and a 26 vertex sphere for
// clumps. Compact poles and seams keep each entire garden on 16-bit indices.
function round(segments,rows){
  const v=[0,-.5,0],indices=[];
  for(let j=1;j<rows;j++){
    const a=PI*(j/rows-.5),r=.5*cos(a);
    for(let i=0;i<segments;i++){
      const b=i*2*PI/segments;
      v.push(r*sin(b),.5*sin(a),r*cos(b));
    }
  }
  const end=v.length/3;v.push(0,.5,0);
  for(let i=0;i<segments;i++){
    const k=(i+1)%segments;
    indices.push(0,1+k,1+i,end,end-segments+i,end-segments+k);
    for(let j=1;j<rows-1;j++){
      const l=1+(j-1)*segments+i,r=l+k-i;
      indices.push(l,r,l+segments,r,r+segments,l+segments);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(v.map(n=>n*2),3));g.setIndex(indices);
  return g;
}
export const gravel=round(5,2),cluster=round(8,4);

// One additive pass for all the pumpkin lights at dusk. Each halo is
// depth tested against the garden and the pet. No extra lights or maps.
export function pumpkinGlow(root,lanterns,mats){
  const sun=mats.china?.uniforms?.sun;
  if(!lanterns.length||!sun)return;
  const pos=[],uv=[],tri=[];
  for(const lamp of lanterns){
    const at=lamp.position.clone().add(lamp.parent.position);
    const i=pos.length/3;
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      pos.push(at.x,at.y+.25,at.z+.09);uv.push(x,y);
    }
    tri.push(i,i+1,i+2,i,i+2,i+3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(tri);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{sun,time:mats.china.uniforms.time},
    vertexShader:`
      varying vec2 st;varying float pulse;uniform float time;
      void main(){
        st=uv;
        pulse=.91+.09*sin(time*2.27+position.x);
        vec4 center=modelViewMatrix*vec4(position,1.);
        center.xyz+=vec3(uv*.779,.242)*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*center;
      }
    `,
    fragmentShader:`
      varying vec2 st;varying float pulse;uniform float sun;
      void main(){
        float light=1.-smoothstep(.095,.44,sun);
        float r=dot(st,st);
        float glow=.34*exp(-4.68*r)+.33*exp(-15.*r);
        gl_FragColor=vec4(1.,.54,.075,pulse*light*glow);
      }
    `
  });
  geo.addEventListener('dispose',()=>material.dispose());
  const lights=new T.Mesh(geo,material);
  lights.renderOrder=2;
  root.add(lights);
  return lights;
}
const petals=['#ffadab','#ffe6c7','#ffd3b8','#fff2d8','#ffc0b1'];
const leaves=['#a9c658','#91bc46','#71ad53','#7fb544','#d3d657'];
const seaLeaves=['#72c191','#83b66d','#61aba2','#82b6aa','#b0d777'];
const riverStones=['#baae91','#92957b','#ceb89d','#a4a88b'];
const sandStones=['#f8d693','#f1c997','#ecb280','#ffdeb6'];

// The original plots have a fixed strip of level ground for a runnel.
// Hand-dug plots keep their own irregular edge, even on the terraces.
export function fieldScenery(p,b,style,random,reserved,foliage=p){
  const sea=style==='dog';
  const green=sea?seaLeaves:leaves;
  const pick=a=>a[Math.floor(random()*a.length)];
  const hue=sea?['#fff5ce','#ff8875','#b1dbfc','#ffe389']:['#ffd158','#fff9d6','#ff9c49','#ffabab'];
  const H=globalThis.QPetHabitat;
  const busy=(x,z,r)=>reserved.some(o=>abs(o.x-b.x-x)<r+o.w/2&&abs(o.z-b.z-z)<r+o.d/2);
  function flick(x,y,z,s,a,tilt,col,batch=p){
    batch.cast(leaf,x,y,z,s*.69,s*.52,s,col,-tilt,a,.15*sin(a*5));
  }
  function tuft(x,z,size,n){
    for(let i=0;i<n;i++){
      const a=2.4*i+z,d=size*(.68+.54*random());
      flick(x,.02,z,d,a,.22+.94*random(),pick(green));
    }
  }
  function shrub(x,z,r,blossom=false,p=foliage){
    if(busy(x,z,r*.43))return;
    p.surface='leaf';
    const colors=blossom?(sea?['#78ac61','#458f59','#639b45']:['#ffa69d','#f8928e','#fdc7b2']):
      sea?['#34907c','#5d9f78','#659d50']:['#5b9245','#669f49','#82ac44','#488752'];
    p.shadow(x,z,r*1.93,r*1.62,.58,.033);
    p.e(x,r*.16,z,r,.52*r,.94*r,blossom&&!sea?'#d97671':'#397044');
    for(let i=0;i<7;i++){
      const a=i*2.399+x*1.4,d=i?r*(.24+random()*.18):0;
      const u=x+d*sin(a),v=z+d*cos(a),y=r*(i?.234:.433)+random()*.069;
      const w=r*(.45+random()*.24);
      const start=p.p.length;
      p.e(u,y,v,w,w*.798,w*1.045,pick(colors),0,a,.026);
      for(let k=start;k<p.p.length;k+=3){
        const h=(p.p[k+1]-y)/w;
        const edge=sin(13*(p.p[k]-u)/w+a)*cos(11*(p.p[k+2]-v)/w);
        p.p[k+1]+=edge*.055*w;
        const shade=.81+.61*h+.062*edge;
        p.tints[k]*=shade;p.tints[k+1]*=shade;p.tints[k+2]*=shade;
      }
      for(let j=0;j<12;j++){
        const ang=a+j*2.399,h=.08+.90*((j*7.712+.61)%1);
        const radial=.453*sqrt(1-h*h),s=w*(.213+.072*cos(ang*5))+.026;
        const dx=u+w*radial*sin(ang),dz=v+w*radial*cos(ang),dy=y+w*.407*h;
        flick(dx,dy,dz,s,ang,.27+.28*h,pick(blossom&&!sea?petals:green),p);
        if(j===0&&blossom&&sea){
          p.e(dx,dy+.031,dz,.123,.144,.113,'#ffb51e',0,ang,-.56);
          p.e(dx-.013,dy+.078,dz+.017,.075,.059,.058,'#ffdf55');
        }
      }
      if(i%3===0)daisy(p,u,y+w*.425,v,.067+random()*.025,blossom?'#fff9de':pick(hue));
    }
  }
  function sprig(x,z,n){
    if(busy(x,z,.12))return;
    p.surface='leaf';
    const col=pick(hue);
    p.shadow(x,z,.64,.55,.29,.031);
    for(let i=0;i<n;i++){
      const a=i*2.4+x,r=random()*.264;
      const u=x+r*sin(a),v=z+r*cos(a),h=.092+.11*random();
      tuft(u,v,h,4);
      daisy(p,u,h*.91,v,h*.59,i%3?col:'#fff7df','#ffb222');
    }
  }
  function rock(x,z,w,path=false){
    p.surface='stone';
    const h=w*(path?.136:.49),a=random()*PI;
    p.shadow(x,z,w*1.62,w*1.26,.44,.035);
    p.e(x,.029+h*.086,z,w,h,w*.81,pick(sea?sandStones:path?['#cfad7b','#d9b986','#d8b398']:riverStones),.021,a);
    if(w>.31){
      p.e(x+.16*w,.034+.51*h,z-.115*w,.099*w,h*.131,.122*w,'#ac936c',0,a);
      p.e(x+.09*w,.035+.537*h,z-.056*w,.058*w,h*.146,.082*w,'#fde3b5');
    }
  }
  const preset=H.gardenBeds.some(a=>a.x===b.x&&a.z===b.z&&a.w===b.w&&a.d===b.d);
  if(!preset||b.edges)return;
  for(const side of [-1,1]){
    const x=side*(b.w/2+.536);
    for(const j of [-1,1]){
      const v=j*(b.d/2+.28);
      shrub(x,v,side===j?.96:.79,side===j);
      sprig(x*.788,v,5);
    }
  }
  if(b.rows===1)return;
  // The path continues under the bridge. Keep the porch, approach to the
  // bench and the walk between the two planted ridges completely clear.
  for(const [x,z,r,pink] of [[-2.91,-1.64,.91,true],[-2.61,-.71,.71],[-2.81,.37,.82],
    [-2.73,1.32,.9],[-1.72,2.91,.72],[1.72,2.77,.62],[1.69,4.34,1.23,true],
    [-1.92,4.71,1],[-1.16,4.57,.67],[.33,4.85,1.24],[.84,4.45,.87],
    [1.01,-2.63,.49],[-.79,-2.56,.43],[-2.21,-2.63,.68,true]]){
    shrub(x,z,r,pink);
  }
  if(b.group==='flower'){
    for(const [x,z,r,pink] of [[1.82,-3.54,1.62,true],[1.21,-3.12,.74],[2.58,-3.2,.91],
      [-1.92,-4.59,1.32,true],[-.89,-4.29,.79],[-2.25,-3.01,.86]])shrub(x,z,r,pink);
  }
  for(const [x,z,w] of [[.09,2.46,.56],[-.21,2.89,.51],[-.39,4.32,.6],[-.64,4.78,.45],
    [.1,-2.48,.481],[-.09,-2.91,.51],[.38,-3.31,.42],[.62,-3.77,.38]]){
    if(z< -2.61&&b.group==='crop'||busy(x,z,.2))continue;
    rock(x,z,w,true);rock(x+.318,z-.119,.135,true);
  }
  for(const [x,z] of [[-1.12,2.68],[.81,2.47],[1.37,2.73],[-.76,-2.47],[1.68,-2.39],
    [-2.45,1.87],[-2.41,-1.42],[2.32,.7],[2.36,-.46],[-1.33,4.27],[.48,4.41]])sprig(x,z,6);
  for(let i=0;i<178;i++){
    const a=random()*4.71-2.35,s=random()<.5?1:-1,v=s*(2.22+random()*.75);
    const x=i%2?a:v,z=i%2?v:a;
    p.surface='leaf';
    flick(x,.026,z,.04+random()*.09,random()*PI,.08,pick(i%5?green:petals));
  }
  // A shallow, walkable channel. Gradient cross sections include dark reed
  // shadows, aqua shallows and a narrow wet lip where the banks meet grass.
  const path=new T.CatmullRomCurve3([[-2.94,3.67],[-1.63,3.76],[.05,3.55],[1.65,3.62],
    [2.74,3.04],[3.09,1.73],[2.96,.4],[3.16,-.83],[3.09,-1.86]].map(([x,z])=>new T.Vector3(x,0,z)));
  const colors=(sea?['#e7b873','#ffdd9e','#fcf4d7','#a4efe9','#55c9d2','#239fba']:
    ['#80a053','#b5a774','#e4d693','#94dcd0','#60c9be','#329891']).map(c=>new T.Color(c));
  const n=73,bridge=3.599;
  if(busy(-.32,bridge,.71))return;
  for(let i=0;i<=23;i++){
    const v=path.getPoint(i/23);
    if(busy(v.x,v.z,.55))return;
  }
  let previous;
  for(let i=0;i<=n;i++){
    const t=i/n,center=path.getPoint(t),dir=path.getTangent(t);
    const r=.59*(.981+.09*sin(t*16)+.045*cos(t*34))*Math.min(1,sqrt(Math.min(t,1-t)*18));
    const start=p.p.length/3;
    for(let j=-5;j<=5;j++){
      const k=abs(j),dx=[0,.48,.715,.811,.914,1][k]*r*Math.sign(j);
      const x=center.x-dir.z*dx,z=center.z+dir.x*dx;
      const y=[.025,.025,.026,.033,.049,-.013][k];
      const light=.95+.107*sin(i*.44+j*.87)+.071*random();
      const c=colors[5-k];
      p.p.push(x,y,z);p.normals.push(0,32767,0);p.finishes.push(finish.water);
      p.tints.push(c.r*light,c.g*light,c.b*light);
      if(i&&j>-5){
        const a=start+j+5,l=previous+j+5;
        p.i.push(l-1,l,a,l-1,a,a-1);
      }
    }
    previous=start;
    if(i<2||i>n-2||abs(center.x+.32)<.68)continue;
    for(const s of [-1,1]){
      const x=center.x-s*dir.z*r*.91,z=center.z+s*dir.x*r*.91;
      if(random()<.48)rock(x,z,.109+random()*.202);
      else if(random()<.64){
        p.surface='leaf';tuft(x,z,.25,5);
        if(!sea&&i%3===1){
          p.stick([x,.019,z],[x+.051,.32,z],.011,'#8eae52');
          p.e(x+.048,.29,z,.046,.156,.046,'#b8682c',0,0,-.16);
        }
      }
      if(i%5===3){
        p.surface='leaf';
        if(sea){
          for(let j=0;j<5;j++)flick(x,.064,z,.103,j*1.257,.067,'#fa7349');
        }else{
          const u=x+s*dir.z*r*.38,v=z-s*dir.x*r*.38;
          p.e(u,.043,v,.236,.018,.227,'#86b744');
          if(i%2===0)daisy(p,u,.063,v,.081,'#fff8d2');
        }
      }
    }
    if(i%2===0){
      p.surface='glaze';
      p.e(center.x+(random()-.5)*.35,.033,center.z+(random()-.5)*.41,
        .063+random()*.114,.009,.018,'#c8fff2');
    }
  }
  for(const [x,z] of [[-2.76,3.67],[3.05,-1.81]]){
    for(let i=0;i<6;i++){
      const u=x+.21*cos(i*2.4),v=z+.31*sin(i*2.4);
      rock(u,v,.24+.16*random());
      p.surface='leaf';tuft(u,v,.39,5);
    }
  }
  p.surface='wood';
  for(let i=-4;i<=4;i++){
    const color=sea?['#fff3d4','#ebcfa6','#edddbf']:['#cf8342','#e1a05c','#d79149'];
    const y=.027+.059*(1-i*i/16);
    p.b(-.32,y,bridge+.144*i,.925+.052*random(),.054,.14,color[(i+4)%3],.012,.051*i);
    for(const s of [-1,1])p.e(-.32+.38*s,y+.028,bridge+.144*i,.038,.015,.038,'#885637');
  }
  for(const s of [-1,1]){
    const x=-.32+.465*s;
    for(let j=-1;j<=1;j++){
      const z=bridge+.62*j;
      p.b(x,.185,z,.086,.391,.095,sea?'#4a8291':'#954a2c',.011);
      p.b(x,.395,z,.095,.043,.098,sea?'#f9f1d1':'#f7be67',.012);
      if(j!==1){
        if(sea)p.cord([[x,.31,z],[x,.242,z+.31],[x,.31,z+.62]],.021,'#fff1b8',false,6);
        else p.b(x,.303,z+.31,.054,.064,.638,'#b76631',.01,(j?-.057:.057));
      }
    }
  }
  return {x:b.x-.32,z:b.z+bridge};
}
