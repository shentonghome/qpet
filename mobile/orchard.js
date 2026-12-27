import * as T from '../renderer/three.js';
import {Craft,daisy} from './craft.js';
const H=globalThis.QPetHabitat,TAU=Math.PI*2;

// A single batch of curved, two-sided blades. Random order lets low-power
// devices draw a smaller prefix without creating a bald half of the lawn.
export function meadow(mats,rng){
  const p=new Craft(mats,'blade');
  const shades=[0x83ab4f,0x618e46,0x99bd5b,0xb2ce61,0x72a452,0x558949].map(c=>new T.Color(c));
  for(let tuft=0;tuft<4272;tuft++){
    const x=rng()*12.28-6.14,z=3.63+4.87*rng();
    const inPath=H.stones.some(s=>{
      const a=x-s.x,b=z-s.z;
      return ((a*s.cos-b*s.sin)/.474)**2+((b*s.cos+a*s.sin)/.261)**2<1;
    });
    if(inPath||H.plots.some(b=>Math.abs(x-b.x)<.68&&Math.abs(z-b.z)<.49))continue;
    const height=(.038+.063*rng()**2)*(.87+.21*Math.sin(2.7*x+z*5))*(z>8.16||Math.abs(x)>5.85?1.55:1);
    for(let j=0;j<3;j++){
      const a=rng()*TAU,dx=Math.cos(a),dz=Math.sin(a);
      const w=.006+rng()*.013,h=height*(.8+.46*rng());
      const c=shades[(rng()*shades.length)|0],bend=.37+rng()*.54;
      const i=p.p.length/3;
      for(const [t,sign] of [[0,-1],[0,1],[.51,-1],[.51,1],[1,0]]){
        const r=h*(.17+bend*t*t),s=sign*w*(1-.54*t);
        p.p.push(x+dx*r+dz*s,h*t-.012,z+dz*r-dx*s);
        const light=.54+t*.89;
        p.tints.push(c.r*light,c.g*light,c.b*light);
        p.normals.push(Math.round(dx*15111),25000,Math.round(dz*15111));
        p.finishes.push(16);
      }
      for(const k of [0,2,1,2,3,1,2,4,3,1,2,0,1,3,2,3,4,2])p.i.push(i+k);
    }
  }
  const mesh=p.group().children[0];mesh.userData.noSun=true;
  return mesh;
}

// Mixed borders sit beyond the buildable strip. Their layered silhouettes
// stay below the pet's eyes from a low tracking shot.
export function borders(mats,rng){
  const p=new Craft(mats,'leaf');
  const colors=['#ffe3a1','#f2a25c','#fffbcd','#ffafa0','#e7c6f0'];
  const bloom=(x,z,n)=>{
    const y=.108+rng()*.24,h=.052+rng()*.056;
    const v=x+.034*Math.cos(n*3);
    p.stick([v,-.024,z],[x,y,z],.0085,'#67913b');
    p.e(x-.043,y*.54,z,.119,.035,.061,'#a2c459',-.24,.13,-.53);
    p.e(x+.038,y*.364,z,.109,.039,.059,'#689445',.24,-.24,.71);
    if(n%4===0){
      for(let i=0;i<4;i++)p.e(x+.018*Math.sin(i*2.4),y+.024*i,z+.019*Math.cos(2.4*i),
        .047,.059,.046,i%2?'#a591ce':'#d0afe8');
    }else{
      const shade=colors[n%colors.length];
      for(let j=0;j<7;j++){
        const t=j*TAU/7;
        p.e(x+Math.sin(t)*h*.54,y+Math.cos(t)*h*.39,z-Math.cos(t)*h*.34,
          h*.536,h*.849,h*.383,shade,-.65,0,-t);
      }
      p.e(x,y+.011,z-.008,h*.804,h*.569,h*.801,'#ffc053');
    }
  };
  for(let i=0;i<74;i++){
    const a=rng();
    const x=i%3===0?(i%2?-1:1)*(6.16+.18*rng()):-6+12*a;
    const z=i%3===0?3.82+4.61*a:8.55+.42*rng();
    const r=.187+.308*rng();
    p.e(x,.038,z,r*1.6,r,r*1.41,i%3?'#6a9f4c':'#93b94d');
    if(i%2)for(let j=0;j<3;j++)bloom(x+.183*j-.16,z-.292+.082*Math.sin(i),i+5*j);
  }
  for(let i=0;i<28;i++){
    const x=Math.sin(i*2.399)*5.9,z=9.32+Math.cos(i*2.399)*.523;
    p.e(x,.36,z,.83,.91,.74,i%3?'#4e8f57':'#7caa55');
  }
  return p.group();
}

// Window rain, slowly falling flakes or, on a dry night, a small cluster
// of glow-worms. Drops exist outside the house and are depth-tested.
export function air(mats){
  const u=mats.china.uniforms;
  const count=1120,geo=new T.BufferGeometry(),seed=[],indices=[];
  let state=73;
  const r=()=>((state=state*16807%2147483647)/2147483647);
  for(let i=0;i<count;i++){
    let x=r()*17-8.5,z=r()*16-6.9;
    if(i%3===0){x=r()*12-6;z=3.89+4.47*r();}
    else if(Math.abs(x)<6.25&&z>-4.58&&z<3.78)z=-4.68-r()*1.48;
    seed.push(x,r()*5,z);indices.push(i);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(seed,3));geo.setIndex(indices);geo.computeBoundingSphere();
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{time:u.time,climate:u.climate,sun:u.sun},
    vertexShader:`
      uniform float time,sun;
      uniform vec4 climate;
      varying vec2 kind;
      void main(){
        vec3 q=position;
        float r=fract(dot(position,vec3(14.113,2.874,6.095)));
        float rain=climate.z,snow=climate.w;
        float speed=mix(.179+r*.27,3.17+r*.92,rain);
        q.y=mod(q.y-time*speed,5.);
        q.x+=rain*q.y*.186+snow*.16*sin(q.y*1.4+time*.89+r*6.);
        if(rain+snow<.5){
          q.y=.11+.754*r+.144*sin(time*.84+position.z*4.23);
          q.x+=.146*cos(time*.67+r*6.281);
        }
        vec4 mv=modelViewMatrix*vec4(q,1.);
        gl_Position=projectionMatrix*mv;
        float distance=max(.03,-mv.z/length(modelMatrix[0].xyz));
        float px=(rain>.5?54.:snow>.5?26.:29.)*(.72+.56*r);
        gl_PointSize=clamp(px/distance,1.4,34.);
        kind=vec2(r,smoothstep(.39,1.1,distance)*smoothstep(.0,.13,q.y));
      }`,
    fragmentShader:`
      uniform float time,sun;
      uniform vec4 climate;
      varying vec2 kind;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float r=kind.x;
        float d=dot(q,q),opacity;
        vec3 c=vec3(.73,.875,1.);
        if(climate.z>.5){
          q.x+=.17*q.y;
          opacity=(1.-smoothstep(.019,.086,abs(q.x)))*(1.-smoothstep(.0,.5,abs(q.y)))*.86;
        }else if(climate.w>.5){
          opacity=(1.-smoothstep(.018,.212,d))*.885;
        }else{
          c=vec3(1.6,1.149,.36);
          opacity=(.68+.289*cos(2.41*time+r*18.))*(exp(-d*21.)*.48+exp(-d*182.));
        }
        gl_FragColor=vec4(c,opacity*kind.y);
        #include <colorspace_fragment>
      }`});
  const points=new T.Points(geo,mat);points.userData.motes=true;
  geo.addEventListener('dispose',()=>mat.dispose());
  return points;
}
