import * as T from '../renderer/three.js';
import {clamp} from '../renderer/math.js';
import {Craft,release} from './craft.js';
import {specimen} from './riversideScene.js';

const {sin,cos}=Math;
export const tankSize=4;
const sand=['#cfad79','#e4cda1','#c48161','#ad8e74','#fff0c9'];
const jade=['#05685c','#199b76','#559f60','#59bb95','#8fc668'];
const haze=['#356f76','#307f7e','#358989','#478e7f'];
const wobble=n=>.5+.5*sin(n*592.174+2.801);

// Light fans and the network of caustics follow the water, including
// in portrait. Only this backdrop uses a full-screen fragment pass.
function water(){
  const material=new T.ShaderMaterial({
    uniforms:{clock:{value:0},aspect:{value:1}},depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}
    `,
    fragmentShader:`
      varying vec2 v;
      uniform float clock,aspect;
      void main(){
        vec2 p=vec2((v.x-.5)*aspect,v.y);
        float t=clock*.43;
        vec3 color=mix(vec3(.006,.056,.078),vec3(.027,.44,.414),smoothstep(.0,.9,v.y));
        float light=1.-smoothstep(.0,.51,length((p-vec2(-.087,1.))*vec2(.9,.87)));
        color=mix(color,vec3(.37,.943,.797),light*.67);
        float ray=(p.x+.091)/(.218+1.-p.y);
        float bands=sin(ray*21.+.599*t)+.66*cos(ray*41.5-.85*t)+.39*sin(ray*79.5+t);
        color+=vec3(.17,.315,.249)*pow(max(.0,.5+.232*bands),3.)*(.79*v.y+.119);
        vec2 a=p*vec2(13.,31.);
        a+=vec2(sin(a.y*.74+t*.98)+cos(a.x*.93-t),sin(a.x*.78+t)+cos(a.y-t));
        float q=sin(a.x+.41*t)+cos(a.y-t)+.6*cos(a.x*.73+a.y*.5+1.21*t);
        color+=vec3(.174,.361,.319)*(1.-smoothstep(.0,.18,abs(q)))*smoothstep(.64,1.,v.y);
        color*=1.-.28*smoothstep(.21,.7,length(v-.5));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material);
  mesh.frustumCulled=false;mesh.renderOrder=-8;
  return mesh;
}

function fishMaterial(){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.075,side:T.DoubleSide});
  const clock=material.userData.clock={value:0};
  material.onBeforeCompile=shader=>{
    shader.uniforms.tankTime=clock;
    shader.vertexShader='uniform float tankTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float tail=1.-smoothstep(-.278,.077,position.x);
      transformed.z+=tail*tail*.073*sin(tankTime+position.x*6.);
      transformed.y+=tail*.008*cos(.57*tankTime+position.x*3.);
      transformed.x+=tail*.008*sin(tankTime*2.+position.x*5.);
    `);
  };
  return material;
}

function garden(mats,width){
  const p=new Craft(mats);
  const count=Math.max(19,Math.round(width*10));
  for(let j=0;j<3;j++)for(let i=-count;i<=count;i++){
    const a=i*39.719+j*2.32,x=(i+.34*sin(a))*width/count;
    const r=(.094+.183*wobble(a))*(1-j*.147);
    p.e(x,-1.79-.074*j+.051*sin(x*4.)+.057*cos(a),-.41+j*.263,
      r*1.43,r,r*1.1,sand[Math.abs(3*i+j)%sand.length],.18*cos(a),.234,.257*sin(a));
  }
  for(let j=0;j<2;j++)for(let i=-10;i<=10;i++){
    const a=i*7.641+j*1.56,x=width*(i+.38*cos(a))*.103;
    const edge=Math.abs(x/width),z=-2.2+j*.93+.054*sin(a);
    const h=(.197+.65*wobble(a)+1.16*edge**3)*(j?.83:1.36);
    for(let k=0;k<6;k++){
      const r=a+2.4*k,bx=x+.046*k,by=-1.81+.053*sin(a);
      const top=by+h*(.51+.48*wobble(k-a));
      const shade=j?jade[(k+Math.abs(i))%5]:haze[(k+Math.abs(i))%4];
      p.blade([bx,by,z],[bx+.277*sin(r),top,z+.18*cos(r)],[.3,0,1],.068+.11*wobble(r),shade,'rush');
    }
    if(j===1&&i%3===0){
      const height=.39+.68*wobble(i-1);
      const stem=k=>[x+.134*sin(.41*k+i),-1.81+k*height/8,-.88+.097*cos(i)];
      p.cord(Array.from({length:9},(_,k)=>stem(k)),.012,'#3a916a');
      for(let k=1;k<=8;k++){
        const b=stem(k),side=k%2?-1:1;
        p.blade(b,[b[0]+side*.197,b[1]+.12,b[2]+.075],[.23,.22,1],.107,
          k%2?'#a3cb79':'#79bb7e','fan');
      }
    }
  }
  return p.group();
}

function bubbleStream(){
  const geo=new T.BufferGeometry();
  const points=new Float32Array(54*3);
  for(let i=0;i<54;i++){
    points[3*i]=(i%2?-.69:.79)+.108*sin(i*3.02);
    points[3*i+1]=wobble(i*2.55);
    points[3*i+2]=wobble(i*4.1);
  }
  geo.setAttribute('position',new T.BufferAttribute(points,3));
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{clock:{value:0},aspect:{value:1},size:{value:1}},
    vertexShader:`
      uniform float clock,aspect,size;
      varying float fade;
      void main(){
        float a=position.z;
        float y=fract(position.y+clock*(.047+.078*a));
        float x=position.x+.062*sin(y*12.+a*37.)/aspect;
        gl_Position=vec4(x,-1.+y*2.,.1,1.);
        gl_PointSize=(2.+a*a*13.)*size;
        fade=.79*smoothstep(.0,.13,y)*(1.-smoothstep(.79,.98,y));
      }`,
    fragmentShader:`
      varying float fade;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float d=length(p);
        float edge=1.-smoothstep(.0,.063,abs(d-.399));
        float shine=1.-smoothstep(.019,.113,length(p+vec2(.176,.187)));
        gl_FragColor=vec4(.745,1.,.974,fade*(.55*edge+shine+.081*(1.-smoothstep(.0,.45,d))));
        #include <colorspace_fragment>
      }`
  });
  const pointsMesh=new T.Points(geo,mat);
  pointsMesh.frustumCulled=false;
  return pointsMesh;
}

// The aquarium borrows the app's existing renderer. Neither the home
// camera nor its follow target is moved, even on the second floor.
export class RiverTank{
  constructor(api){
    this.api=api;
    this.scene=new T.Scene();
    this.scene.background=new T.Color('#0b4a54');
    this.camera=new T.OrthographicCamera(-1,1,2,-2,.1,30);
    this.camera.position.set(0,0,7);
    this.china=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,side:T.DoubleSide});
    this.bg=water();this.bubbles=bubbleStream();
    const sun=new T.DirectionalLight('#fff3d9',1.97);
    sun.position.set(-2,4,3);
    this.scene.add(this.bg,this.bubbles,sun,new T.HemisphereLight('#eeffff','#b8e8dc',1.73));
    this.fish=[];this.t=0;
  }
  fill(records,selected){
    this.clearFish();
    for(const record of records){
      const f=this.api.fish(record.id);
      const material=fishMaterial(),model=specimen({china:material},f,record.seed);
      const factor=model.scale.clone();
      this.fish.push({model,record,material,f,factor});
      this.scene.add(model);
    }
    this.selected=selected;
  }
  clearFish(){
    for(const {model,material} of this.fish){release(model);material.dispose();}
    this.fish.length=0;
  }
  update(dt,w,h){
    const ratio=w/h;
    if(this.aspect!==ratio){
      this.aspect=ratio;
      this.camera.left=-2*ratio;this.camera.right=2*ratio;
      this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
      this.bg.material.uniforms.aspect.value=this.bubbles.material.uniforms.aspect.value=ratio;
      if(this.scenery)release(this.scenery);
      this.scenery=garden({china:this.china},2*ratio);this.scene.add(this.scenery);
    }
    const time=this.t+=dt;
    this.bg.material.uniforms.clock.value=this.bubbles.material.uniforms.clock.value=time;
    const count=this.fish.length;
    const band=Math.min(2.61,Math.max(1.28,4*(1-(h<440?153:218)/h)));
    for(const [i,fish] of this.fish.entries()){
      const {record,model,f,factor,material}=fish;
      const cm=record.cm||(f.min+f.max)/2;
      const speed=.296+.138*wobble(record.seed)+.088*(1-cm/51);
      const a=time*speed+wobble(record.seed)*.58+i*2.67;
      const focus=record.uid===this.selected;
      const size=clamp(.51+cm/52,.56,1.44)*Math.min(1,ratio*1.43,band/(count*.653));
      const inset=.06+size*(f.id==='star'?.484:['moon','cherry'].includes(f.id)?.612:.462);
      const extent=Math.max(.174,2*ratio-inset);
      const z=.097*cos(a);
      const base=band*((count-1)/2-i)/count;
      const y=(ratio>1.7?.026:.102)+base+.038*sin(1.74*a);
      model.position.set(extent*sin(a),y,z+(i%2?-.414:.344));
      // Bank through each turn with the ray's dorsal eyes toward the glass.
      const yaw=Math.atan2(.097*sin(a),Math.min(.82,extent)*cos(a));
      model.rotation.set(f.id==='star'?.824*cos(yaw):.035*sin(time*2.31+a),
        yaw,.074*cos(1.74*a),'YXZ');
      model.scale.copy(factor).multiplyScalar(size*(f.id==='star'?1.26:2.09));
      material.userData.clock.value=time*(5.03+speed*5)+record.seed;
      material.emissive.setHex(focus?0x14231d:0x000000);
    }
  }
  position(uid){
    const fish=this.fish.find(f=>f.record.uid===uid);
    if(fish)return fish.model.position.clone().project(this.camera);
  }
  pick(x,y,w,h){
    let closest,limit=Infinity;
    for(const {record,model} of this.fish){
      const p=this.position(record.uid);
      const dx=(1+p.x)*w*.5-x,dy=(1-p.y)*h*.5-y;
      const d=Math.hypot(dx,dy*1.71);
      if(d<Math.max(38,h*.059*model.scale.x)&&d<limit){limit=d;closest=record.uid;}
    }
    return closest;
  }
  draw(renderer){
    this.bubbles.material.uniforms.size.value=renderer.getPixelRatio();
    renderer.render(this.scene,this.camera);
  }
  dispose(){
    this.clearFish();release(this.scene);
    for(const mat of [this.bg.material,this.bubbles.material,this.china])mat.dispose();
  }
}
