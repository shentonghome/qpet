import * as T from '../renderer/three.js';
import {finish,finishMaterial,hearthMaterial} from './surfaces.js';

// Batched miniature scenery. Only the moveable pieces, cutaway walls and
// animated accents need separate draw calls. All dimensions are metres.
export const palette=[
  ['#d39055','#f4c785','#925337','#fff0ce'],
  ['#c77269','#f4b895','#964653','#ffe8c7'],
  ['#58849b','#9dc3cb','#365470','#e0f5ed'],
  ['#72ac91','#b5db99','#396f6a','#ffedc8'],
  ['#a08ccc','#e5c3e2','#655594','#fff3ef'],
  ['#b97250','#d89663','#713d35','#ffdb9e']
];
const forms=new Map();
function cached(key,create){
  if(!forms.has(key)){
    const g=create();forms.set(key,g);
  }
  return forms.get(key);
}
const vec=new T.Vector3(),norm=new T.Vector3(),color=new T.Color(),matrix=new T.Matrix4(),normal=new T.Matrix3(),
  euler=new T.Euler(),quaternion=new T.Quaternion(),scale=new T.Vector3(),pos=new T.Vector3();
const unit=new T.Vector3(0,1,0);
const TAU=Math.PI*2;
function geometry(P,C,I){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(C,3));
  geo.setIndex(I);
  geo.computeBoundingSphere();
  return geo;
}
export function materials(){
  const china=finishMaterial();
  const ink=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 color;varying vec3 v;void main(){v=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;void main(){
      gl_FragColor=vec4(.22,.09,.04,v.z*pow(max(0.,1.-dot(v.xy,v.xy)),2.3));
      #include <colorspace_fragment>
    }`});
  const glass=new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{time:china.uniforms.time,sky:china.uniforms.sky},
    vertexShader:`
      varying vec3 p,n,eye;
      void main(){
        p=position;
        vec4 v=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;eye=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec3 p,n,eye;
      uniform float time;
      uniform vec3 sky;
      void main(){
        float edge=pow(1.-max(.0,dot(normalize(eye),normalize(n))),3.);
        float y=p.y-.811;
        float side=p.x+.215*p.z-.38*y;
        float gleam=(1.-smoothstep(.021,.067,abs(side+.37)))+.56*(1.-smoothstep(.003,.016,abs(side+.275)));
        float wave=.0042*sin(p.x*27.+time*1.74)+.003*sin(p.x*12.-time*2.4);
        float line=1.-smoothstep(.002,.011,abs(y-.276-wave));
        vec3 tint=mix(vec3(.077,.493,.608),vec3(.42,.961,1.),smoothstep(-.306,.272,y));
        float light=.338*gleam+.68*line+.44*edge;
        gl_FragColor=vec4(mix(tint,vec3(.958,1.,.98),light)*(.41+.59*sky),.122+.34*light+.099*edge);
        #include <colorspace_fragment>
      }`});
  return {china,ink,glass,fire:hearthMaterial(china.uniforms.time)};
}

export class Craft{
  constructor(mats,surface='matte'){
    this.mats=mats;this.surface=surface;
    this.normals=[];this.finishes=[];
    this.p=[];this.tints=[];this.i=[];
    this.sp=[];this.sc=[];this.si=[];
  }
  cast(g,x,y,z,w,h,d,tint,rx=0,ry=0,rz=0,round=0,rot){
    matrix.compose(pos.set(x,y,z),rot||quaternion.setFromEuler(euler.set(rx,ry,rz)),scale.set(w,h,d));
    normal.getNormalMatrix(matrix);
    const p=g.attributes.position,n=g.attributes.normal;
    const offset=this.p.length/3;
    color.set(tint);
    for(let i=0;i<p.count;i++){
      vec.fromBufferAttribute(p,i);
      norm.fromBufferAttribute(n,i);
      const localY=vec.y;
      if(round){
        // Map cube faces to a softly bevelled shell using dimension-aware
        // inset corners. The face centre stays planar even on thin trim.
        const a=Math.max(-.5+round/w,Math.min(.5-round/w,vec.x));
        const b=Math.max(-.5+round/h,Math.min(.5-round/h,vec.y));
        const c=Math.max(-.5+round/d,Math.min(.5-round/d,vec.z));
        norm.set((vec.x-a)*w,(vec.y-b)*h,(vec.z-c)*d);
        if(norm.lengthSq()>.000000001){
          norm.normalize();
          vec.set(a+norm.x*round/w,b+norm.y*round/h,c+norm.z*round/d);
          norm.multiply(scale);
        }else norm.fromBufferAttribute(n,i);
      }
      vec.applyMatrix4(matrix);
      norm.applyMatrix3(normal).normalize();
      this.p.push(vec.x,vec.y,vec.z);
      const light=1+.079*localY-.128*Math.max(0,1-Math.abs(vec.y)*7);
      this.tints.push(color.r*light,color.g*light,color.b*light);
      this.normals.push(Math.round(norm.x*32767),Math.round(norm.y*32767),Math.round(norm.z*32767));
      this.finishes.push(finish[this.surface]||0);
    }
    if(g.index){for(const j of g.index.array)this.i.push(offset+j);}
    else for(let j=0;j<p.count;j++)this.i.push(offset+j);
  }
  // Upholstery is inflated around a sewn equator. The seam and both sides
  // share the same local coordinates and yield together under the pet.
  pillow(x,y,z,w,h,d,tint,trim,rx=0,ry=0,rz=0,square=false){
    const old=this.surface;
    this.surface='plush';
    const power=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);
    const form=cached(square?'seat':'plump',()=>{
      const g=new T.SphereGeometry(.5,44,24);
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const a=2*p.getX(i),b=2*p.getY(i),c=2*p.getZ(i);
        const u=power(a,square?.266:.495),v=power(b,square?.34:.64),q=power(c,square?.3:.469);
        const edge=Math.max(Math.abs(u),Math.abs(q));
        const gather=.017*Math.sin(u*29+q*6)*Math.cos(q*21+u*5)*edge**4;
        const seam=1-.024*Math.exp(-v*v*119);
        p.setXYZ(i,.5*u*seam,.5*v*(1+gather-.017*u*q),.5*q*seam);
      }
      g.computeVertexNormals();return g;
    });
    this.cast(form,x,y,z,w,h,d,tint,rx,ry,rz);
    if(trim){
      const path=[];
      for(let i=0;i<48;i++){
        const a=i*Math.PI/24;
        path.push(new T.Vector3(.497*w*power(Math.cos(a),square?.266:.495),0,.497*d*power(Math.sin(a),square?.30:.469)));
      }
      const piping=new T.TubeGeometry(new T.CatmullRomCurve3(path,true),68,Math.min(.009,h*.046),5,true);
      this.cast(piping,x,y,z,1,1,1,trim,rx,ry,rz);
      piping.dispose();
    }
    this.surface=old;
  }
  cord(points,r,col,closed=false,n=24){
    const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)),closed);
    curve.arcLengthDivisions=Math.max(20,n*3);
    const tube=new T.TubeGeometry(curve,n,r,6,closed);
    this.cast(tube,0,0,0,1,1,1,col);
    tube.dispose();
  }
  b(x,y,z,w,h,d,col,r=0,rx=0,ry=0,rz=0){
    const g=cached(r?'soft':'box',()=>{
      if(!r)return new T.BoxGeometry(1,1,1);
      const geo=new T.BoxGeometry(1,1,1,4,4,4),p=geo.attributes.position;
      for(let i=0;i<p.array.length;i++)if(Math.abs(p.array[i])===.25)p.array[i]*=1.72;
      return geo;
    });
    this.cast(g,x,y,z,w,h,d,col,rx,ry,rz,Math.min(r,w*.499,h*.499,d*.499));
  }
  e(x,y,z,w,h,d,col,rx=0,ry=0,rz=0,hi=false){
    // All silhouettes in a border batch share one distance to the house.
    // A five-centimetre petal beyond the fence was as costly as a cushion.
    const fine=hi||!this.distant,small=Math.max(w,h,d)<.289;
    const g=fine?cached(hi?'berry':'seed',()=>new T.SphereGeometry(.5,hi?22:10,hi?14:7)):
      cached(small?'bud':'bush',()=>new T.SphereGeometry(.5,small?5:8,small?3:5));
    this.cast(g,x,y,z,w,h,d,col,rx,ry,rz);
  }
  c(x,y,z,w,h,d,col,taper=1,n=14,rx=0,ry=0,rz=0){
    const g=cached('pot'+taper+':'+n,()=>new T.CylinderGeometry(.5*taper,.5,1,n));
    this.cast(g,x,y,z,w,h,d,col,rx,ry,rz);
  }
  // Closed, slightly cupped blades keep the edge visible from both above
  // and below. Only four unit meshes are cached, never a size or a seed.
  blade(from,to,up,width,tint,form='leaf'){
    const g=cached('blade-'+form,()=>{
      const positions=[],indices=[],n=6,sections=6;
      for(let k=0;k<=sections;k++){
        const t=k/sections,s=Math.sin(t*Math.PI);
        const radius=Math.max(.012,form==='petal'?Math.pow(s,.51)*(.48+.75*t):
          form==='rush'?Math.pow(s,.65)*(1.28-t):form==='fan'?Math.pow(s,.39):Math.pow(s,.72));
        for(let j=0;j<n;j++){
          const a=j*TAU/n,x=.5*radius*Math.cos(a);
          const bend=form==='petal'?-.081*s:form==='rush'?.17*s:.082*s;
          const y=bend+.037*Math.sin(a)*radius+Math.abs(x)*(form==='petal'?.17:.106);
          positions.push(x,y,t);
          if(!k)continue;
          const v=(k-1)*n+j,w=(k-1)*n+(j+1)%n;
          indices.push(v,w,v+n,w,w+n,v+n);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setIndex(indices);g.computeVertexNormals();
      return g;
    });
    const z=new T.Vector3(to[0]-from[0],to[1]-from[1],to[2]-from[2]),length=z.length();
    if(length<.0001)return;
    z.normalize();
    const x=new T.Vector3(...up).cross(z);
    if(x.lengthSq()<.0001)x.set(1,0,0).cross(z);
    x.normalize();
    const y=new T.Vector3().crossVectors(z,x);
    const rot=new T.Quaternion().setFromRotationMatrix(matrix.makeBasis(x,y,z));
    this.cast(g,...from,width,length,length,tint,0,0,0,0,rot);
  }
  stick(a,b,r,col){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz);
    if(len<.00001)return;
    const roll=quaternion.setFromUnitVectors(unit,vec.set(dx,dy,dz).normalize());
    this.cast(cached('rod',()=>new T.CylinderGeometry(.5,.5,1,8)),a[0]+dx/2,a[1]+dy/2,a[2]+dz/2,
      r*2,len,2*r,col,0,0,0,0,roll);
  }
  ring(x,y,z,w,d,r,col,vertical=false){
    const g=cached('loop',()=>new T.TorusGeometry(.5,.017,5,32));
    this.cast(g,x,y,z,w,d,r/.017,col,vertical?0:-Math.PI/2);
  }
  shadow(x,z,w,d,alpha=.29,y=.023){
    const first=this.sp.length/3;
    for(const [a,b] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
      this.sp.push(x+w*a*.5,y,z+d*b*.5); this.sc.push(a,b,alpha);
    }
    for(const j of [0,1,2,0,2,3])this.si.push(first+j);
  }
  group(){
    const root=new T.Group();
    if(this.p.length){
      const geo=geometry(this.p,this.tints,this.i);
      geo.setAttribute('normal',new T.Int16BufferAttribute(this.normals,3,true));
      geo.setAttribute('finish',new T.Uint8BufferAttribute(this.finishes,1));
      root.add(new T.Mesh(geo,this.mats.china));
    }
    if(this.sp.length){
      const shade=new T.Mesh(geometry(this.sp,this.sc,this.si),this.mats.ink);
      shade.renderOrder=-5;
      root.add(shade);
    }
    return root;
  }
}
export function release(root){
  root.traverse(o=>o.geometry?.dispose());
  root.removeFromParent();
}
export function daisy(p,x,y,z,r,petal='#fff3ce',center='#ed9e37',front=false){
  for(let i=0;i<6;i++){
    const a=TAU*i/6,c=Math.cos(a),s=Math.sin(a);
    if(front)p.e(x+s*r*.53,y+c*r*.53,z,r*.53,r*.92,r*.25,petal,0,0,-a);
    else p.e(x+s*r*.53,y,z+c*r*.53,r*.53,r*.29,r*.92,petal,0,a);
  }
  p.e(x,y+(front?0:r*.11),z+(front?r*.11:0),r*.72,r*(front?.72:.43),r*(front?.43:.72),center);
}
export function pot(p,x,y,z,size=1,tint='#d77c50'){
  const s=size;
  const prev=p.surface;p.surface='glaze';
  p.c(x,y+.185*s,z,.34*s,.37*s,.34*s,tint,1.36);
  p.c(x,y+.348*s,z,.49*s,.094*s,.49*s,'#ffe3a4');
  p.surface='matte';
  p.c(x,y+.397*s,z,.435*s,.015*s,.435*s,'#69402d');
  p.surface='leaf';
  for(let i=0;i<11;i++){
    const a=i*2.399,dx=.118*Math.sin(a)*s,dz=.136*Math.cos(a)*s;
    const h=y+(.54+i*.072)*s;
    if(i===10)p.stick([x,y+.36*s,z],[x,h,z],.019*s,'#81843c');
    p.e(x+dx,h,z+dz,.205*s,.112*s,.413*s,['#659c65','#84b876','#a7bf6c'][i%3],-.39-i*.041,a,.12);
  }
  p.surface=prev;
}
export function book(p,x,y,z,w,h,col,lean=0){
  const old=p.surface;p.surface='matte';
  p.b(x,y+h/2,z,w,h,.22,col,.019,0,0,lean);
  p.surface='metal';
  for(const f of [.14,.78,.83])p.b(x+(h*.5-h*f)*Math.sin(lean),y+h*f,z+.111,w*.86,.011,.006,'#ffe0a6',0,0,0,lean);
  p.surface=old;
}
