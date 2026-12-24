import * as T from './three.js';
import {V,TAU,PI,smooth,clamp} from './math.js';

const {sin,cos,sqrt,abs}=Math;
function group(parent,x=0,y=0,z=0){
  const o=new T.Group();parent.add(o);o.position.set(x,y,z);return o;
}
function mesh(parent,geo,c,x=0,y=0,z=0){
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,roughness:.79}));
  m.position.set(x,y,z);parent.add(m);return m;
}
function egg(parent,c,x,y,z,a,b,d){
  const m=mesh(parent,new T.SphereGeometry(1,36,24),c,x,y,z);
  m.scale.set(a,b,d);return m;
}
function block(parent,c,x,y,z,a,b,d,r=.03){
  // Subdivide a small box and project the bevel onto the rounded core.
  const geo=new T.BoxGeometry(a,b,d,6,6,6);
  const pos=geo.attributes.position,norm=geo.attributes.normal;
  const v=V(),edge=V(),half=V(a,b,d).multiplyScalar(.5);
  r=Math.min(r,half.x*.95,half.y*.95,half.z*.95);
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i);
    for(const axis of ['x','y','z']) {
      const h=half[axis],q=v[axis]/h;
      v[axis]=Math.abs(q)<.1?0:Math.sign(q)*(h-(1-abs(q))*Math.min(2.2*r,h));
      edge[axis]=clamp(v[axis],-h+r,h-r);
    }
    v.sub(edge).normalize();
    norm.setXYZ(i,v.x,v.y,v.z);
    v.multiplyScalar(r).add(edge);pos.setXYZ(i,v.x,v.y,v.z);
  }
  return mesh(parent,geo,c,x,y,z);
}
function contact(parent,x,z,w,d,opacity){
  const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{opacity:{value:opacity}},
    vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;uniform float opacity;void main(){gl_FragColor=vec4(.183,.092,.04,opacity*pow(max(0.,1.-dot(v,v)),2.6));}'}));
  m.rotation.x=-PI/2;m.position.set(x,.059,z);parent.add(m);return m;
}
function pompom(parent){
  const root=group(parent),ball=group(root,0,.298);
  contact(root,0,0,1.03,.783,.442);
  egg(ball,0xd44844,0,0,0,.229,.229,.229);
  // Tiny strands follow a winding pattern in the rest frame of the ball.
  const points=[],colors=[];
  for(let i=0;i<6460;i++){
    const v=(i+.5)/6460,y=2*v-1,a=i*2.399963,d=sqrt(1-y*y);
    const n=V(d*sin(a),y,d*cos(a));
    const stripe=cos(16*(n.y+.53*n.x*n.z+.22*n.z));
    const tint=new T.Color(stripe>.32?0xffb184:stripe<-.51?0xd84848:0xfd7864);
    const r=.244+.007*sin(i*14.53)+.007*cos(i*7.427);
    const tangent=V(cos(a),.08,-sin(a));
    for(const [h,b,k] of [[.221,-.009,.67],[.221,.009,.93],[r,.014,1.22]]){
      const q=n.clone().multiplyScalar(h).addScaledVector(tangent,b);
      points.push(q.x,q.y,q.z);colors.push(tint.r*k,tint.g*k,tint.b*k);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const fuzz=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  ball.add(fuzz);
  return {root,roll(x,z,angle,distance){
    root.position.set(x,0,z);root.rotation.y=angle;
    ball.rotation.z=-distance/.244;
  }};
}
function duckling(parent){
  const root=group(parent),rock=group(root,0,.354);
  contact(root,0,0,1.337,.933,.433);
  const yellow=0xffba19,beak=0xfe691d,eye=0x392238;
  egg(rock,0x298c95,0,.003,0,.322,.303,.31);
  const collar=mesh(rock,new T.TorusGeometry(.307,.026,12,64),0xfff4cb,0,.084,0);
  collar.rotation.x=PI/2;
  egg(rock,yellow,0,.185,0,.326,.238,.298);
  egg(rock,0xffc322,0,.434,0,.284,.256,.276);
  egg(rock,beak,0,.39,.261,.132,.045,.103);
  egg(rock,0xe45c21,0,.363,.257,.111,.026,.075);
  egg(rock,yellow,.022,.677,-.009,.046,.105,.043).rotation.z=-.467;
  egg(rock,yellow,-.058,.673,0,.043,.073,.034).rotation.z=.59;
  for(const s of [-1,1]){
    egg(rock,eye,s*.13,.45,.243,.034,.044,.026);
    egg(rock,0xffffff,s*.13-.008,.466,.268,.011,.012,.006);
    egg(rock,0xff8546,s*.191,.388,.195,.048,.026,.027).rotation.y=.75*s;
    egg(rock,0xffa616,s*.299,.212,.02,.098,.106,.179).rotation.x=.44;
  }
  return {root,rock(x,z,angle,forward,side){
    root.position.set(x,0,z);root.rotation.y=angle;
    rock.rotation.set(forward,0,side,'ZXY');
  }};
}
// A low parcel sits in front of the pet. The cat or dog remains completely
// behind its back face, so the hiding place works from an orbiting camera too.
function parcel(parent){
  const root=group(parent,0,0,1.537);
  const kraft=0xc58551;
  contact(root,0,0,5.326,1.98,.372);
  block(root,kraft,0,1.199,0,3.32,2.286,.793,.048);
  block(root,0xe9b578,0,2.326,0,3.412,.105,.869,.024);
  block(root,0xbd754d,0,2.163,.396,3.275,.13,.017,.007);
  block(root,0xffdc98,0,1.217,.398,.397,2.238,.01,.005);
  block(root,0xffdc98,0,2.38,0,.398,.009,.819,.002);
  for(const x of [-1.48,1.48]){
    block(root,0x975332,x,1.173,.397,.017,1.96,.012,.005);
    for(let i=0;i<4;i++)block(root,0xffd094,x+(x<0?.086:-.086),.234+i*.075,.404,.062,.015,.01,.003);
  }
  const badge=group(root,0,1.3,.418);
  badge.rotation.z=.127;
  block(badge,0xfff4d6,0,0,0,1.5,.988,.038,.018);
  block(badge,0x34736d,0,0,.022,1.417,.902,.029,.01);
  const ink=0xffefc9;
  egg(badge,ink,0,-.105,.042,.217,.146,.015);
  for(const s of [-1,1]){
    egg(badge,ink,s*.12,.154,.042,.077,.098,.01).rotation.z=s*-.284;
    egg(badge,ink,s*.264,.022,.042,.064,.084,.01).rotation.z=s*-.4;
    for(let k=-1;k<=1;k++)block(badge,ink,s*.493,k*.078,.044,.133,.019,.008,.004).rotation.z=k*s*.223;
  }
  return root;
}
function shape(parent,geometry,color,roughness=.83){
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide}));
  parent.add(mesh);return mesh;
}
function bead(parent,c,x,y,z,w,h,d){
  const o=shape(parent,new T.SphereGeometry(1,24,16),c);
  o.position.set(x,y,z);o.scale.set(w,h,d);return o;
}
function cord(parent,c,points,r,closed=false){
  return shape(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points,closed),points.length*2,r,6,closed),c);
}
function shade(parent,sx,sz){
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{alpha:{value:.32}},
    vertexShader:'varying vec2 v; void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v; uniform float alpha;void main(){gl_FragColor=vec4(.2,.1,.067,alpha*(1.-smoothstep(.0,1.,length(v))));}'});
  const o=new T.Mesh(new T.PlaneGeometry(sx,sz),mat);
  parent.add(o);o.rotation.x=-PI/2;o.position.y=.057;return o;
}

// The top of the small cushion follows both front paw contacts independently.
function cushion(parent){
  const root=group(parent);
  const spots=[shade(root,.98,1.127),shade(root,.98,1.127)];
  const knit=shape(root,new T.SphereGeometry(1,80,44),0xf2b767);
  const pos=knit.geometry.attributes.position;
  const signPow=(x,k)=>Math.sign(x)*Math.pow(abs(x),k);
  for(let i=0;i<pos.count;i++){
    pos.setXYZ(i,signPow(pos.getX(i),.67)*1.08,.189+signPow(pos.getY(i),.56)*.145,
      1.17+signPow(pos.getZ(i),.71)*.705);
  }
  const original=pos.array.slice();
  const trim=[];
  for(let i=0;i<120;i++){
    const a=i*TAU/120;trim.push(V(signPow(cos(a),.67)*1.081,.171,1.17+signPow(sin(a),.71)*.706));
  }
  cord(root,0xffedc3,trim,.019,true);
  const under=shade(root,3.22,2.17);under.position.z=1.17;
  for(let k=-7;k<=7;k++){
    const z=1.17+.699*Math.pow(1-Math.pow(abs(k*.124/1.08),2/.67),.71/2);
    bead(root,0xfff5ce,k*.124,.223,z+.009,.021,.011,.009);
  }
  return {root,draw(rig){
    root.rotation.y=rig.root.rotation.y;
    for(const l of rig.legs)if(l.front){
      const patch=spots[l.s===1?1:0],f=l.foot.position;
      patch.position.set(f.x,.339,f.z);
      patch.material.uniforms.alpha.value=.216*clamp((f.y-.323)*7)*clamp((.706-f.y)*4);
    }
    for(let i=0;i<pos.count;i++){
      const x=original[3*i],y=original[3*i+1],z=original[3*i+2];
      let dent=0;
      for(const l of rig.legs)if(l.front){
        const f=l.foot.position;
        const d2=(x-f.x)**2+(z-f.z)**2;
        dent+=clamp(.481-f.y,0,.124)*Math.exp(-d2/.118);
      }
      pos.setY(i,y-dent*smooth(.13,.299,y));
    }
    pos.needsUpdate=true;knit.geometry.computeVertexNormals();
  }};
}


// Create only the selected toy and reuse it for the lifetime of one pet.
// Its parent participates in model disposal, but not in the body raycast.
export function toyFor(rig,id,p) {
  const key={pom:'pom',bat_ball:'pom',duck:'duck',soft_knead:'pad',hide_box:'box'}[id];
  if(!key)return;
  const rack=rig.toys ||= {root:group(rig.root)};
  const {root}=rack;
  if(!rack[key]) rack[key]=({pom:pompom,duck:duckling,pad:cushion,box:g=>({root:parcel(g)})}[key])(root);
  root.visible=true;
  for(const n of root.children)n.visible=n===rack[key].root;
  rack.current=rack[key].root;
  return rack;
}

export function positionToy(rig,p,id,weight) {
  const rack=rig.toys;
  if(!rack?.root.visible)return;
  const {root,current}=rack;
  // Stay on the ground as the animal steps towards the toy.
  root.rotation.y=-p.yaw;
  root.position.set(-p.x/rig.root.scale.x,0,-p.z/rig.root.scale.z).applyAxisAngle(V(0,1,0),-p.yaw);
  if(id==='soft_knead')rack.pad.draw(rig);
  const scale=smooth(0,.95,weight);
  current.scale.setScalar(Math.max(.001,scale));
  current.visible=scale>.01;
}
