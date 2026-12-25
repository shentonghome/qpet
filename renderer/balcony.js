import * as T from './three.js';

const {sin,cos,PI}=Math;
const planeZ=-2.6, midY=3.11;

// Bake the afternoon light into two small batches. The outdoor batch lives
// in real stage space, so nearby branches move against the distant shore.
function paint(stage,outside) {
  const xyz=[],rgb=[],faces=[];
  const box=new T.BoxGeometry(), ball=new T.SphereGeometry(1,10,7);
  const sun=new T.Vector3(-.56,.79,.26).normalize();
  const p=new T.Vector3(),n=new T.Vector3(),tint=new T.Color();
  const rotation=new T.Euler(),normal=new T.Matrix3(),transform=new T.Matrix4();
  function add(shape,color,x,y,z,w=1,h=1,d=1,roll=0) {
    transform.makeRotationFromEuler(rotation.set(0,0,roll)).scale(p.set(w,h,d)).setPosition(x,y,z);
    normal.getNormalMatrix(transform);
    const offset=xyz.length/3, {position,normal:normals}=shape.attributes;
    const gradient=typeof color==='function';
    if(!gradient)tint.set(color);
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(transform);
      xyz.push(p.x,p.y,p.z);
      if(gradient)color(tint,p);
      n.fromBufferAttribute(normals,i).applyNormalMatrix(normal);
      const light=gradient?1:.74+.12*n.y+.29*Math.max(0,n.dot(sun));
      rgb.push(tint.r*(light+.047),tint.g*light,tint.b*(light+.042-.102*n.y));
    }
    for(const i of shape.index.array)faces.push(offset+i);
  }
  function finish(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setIndex(faces);
    // Clip the view through the aperture, not the geometry at a fixed
    // distance. An off-centre camera still sees only sky inside the frame.
    const material=new T.ShaderMaterial({
      vertexColors:true,transparent:true,depthWrite:true,toneMapped:false,
      uniforms:{alpha:{value:1},eye:{value:new T.Vector3()}},
      vertexShader:`
        varying vec3 point, lightColor;
        void main(){
          point=position;
          lightColor=color;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 point, lightColor;
        uniform vec3 eye;
        uniform float alpha;
        void main(){
          ${outside?`
          if(eye.z<=${planeZ})discard;
          vec2 ray=mix(eye.xy,point.xy,(eye.z+${-planeZ})/(eye.z-point.z));
          vec2 edge=abs(ray-vec2(0.,${midY}))-vec2(2.13,2.43);
          if(max(edge.x,edge.y)>0.)discard;`:''}
          gl_FragColor=vec4(lightColor,alpha);
          #include <colorspace_fragment>
        }`
    });
    material.userData.level=1;
    const mesh=new T.Mesh(geo,material);
    mesh.name=outside?'Riverside':'Window';
    if(outside){
      const inverse=new T.Matrix4();
      mesh.onBeforeRender=(_r,_s,camera)=>{
        material.uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld)
          .applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
      };
    }
    stage.add(mesh);
  }
  return {rect:(...args)=>add(box,...args),oval:(...args)=>add(ball,...args),add,finish};
}

function riverside(stage,random){
  const {rect,oval,add,finish}=paint(stage,true);
  const blue=new T.Color(0x8acde7),haze=new T.Color(0xffefcc),light=new T.Color(0xfffbde);
  add(new T.PlaneGeometry(132,44,132,52),(c,p)=>{
    const glow=Math.exp(-.056*((p.x+3.65)**2+(p.y-6.6)**2));
    c.copy(haze).lerp(blue,T.MathUtils.smoothstep(p.y,1.2,10)).lerp(light,glow);
  },0,3,-18);
  const cloud=c=>c.set(0xfff8e9);
  oval(c=>c.set(0xfffef2),-3.55,6.42,-17,.61,.61,.11);
  for(const [x,y] of [[-5,5.2],[3.8,6.5],[.65,4.85]]){
    for(let j=0;j<6;j++){
      const r=.21+.36*random();
      oval(cloud,x+.48*j-1,y+.25*random(),-16.3,.82,r,.38);
    }
  }
  for(let j=0;j<14;j++){
    oval(j%2?0xc3e1d9:0xc0dfe6,(j-7)*1.32,.25,-14+random(),2.73,1.4+random()*1.5,.85);
  }

  // A quiet gap in the skyline silhouettes the dove.
  const facades=[0xe6dcbe,0xfbf0d9,0xc3dce0,0xf5d6b4,0xf6e7d7];
  for(let i=-10;i<=10;i++) {
    const x=i*.74,z=-12+random(),w=.47+.39*random();
    const h=1.01+(.5+random()*1.69)*Math.min(1,Math.abs(x)/3.1);
    rect(facades[(i+10)%5],x,.45+h/2,z,w,h,.51);
    rect(0xfff2d7,x,.48+h,z,w+.04,.074,.55);
    if(i%3===0)rect(0xe1ecea,x-.05,h+.584,z,w*.64,.17,.38);
    for(let row=.81;row<h+.36;row+=.33){
      rect(row>h && i%2?0xfff5cd:0xb2cbd1,x,row,z+.26,w*.72,.11,.018);
      rect(0xfff4dc,x,row,z+.28,.064,.12,.015);
    }
  }
  const river=new T.PlaneGeometry(19,7.5,18,12).rotateX(-PI/2);
  const near=new T.Color(0x7bc8c4),far=new T.Color(0xc7e6df);
  add(river,(c,p)=>c.copy(near).lerp(far,T.MathUtils.smoothstep(-p.z,4,11)),0,.49,-7.25);
  const ripple=new T.CircleGeometry(1,9).rotateX(-PI/2);
  const shimmer=c=>c.set(0xfff5cf),reflection=c=>c.set(0x9ad6d7);
  for(let i=0;i<108;i++){
    const x=(random()-.5)*11;
    add(ripple,i%4===0?reflection:shimmer,x,.5,-4.1-6*random(),.033+random()*.29,1,.024+random()*.05);
  }
  rect(0xe7d5ac,0,.552,-10.35,16,.153,.43);
  for(let j=-16;j<=16;j++){
    const h=.18+random()*.46;
    oval(j%3?0x94cba4:0xb5d895,j*.46,.71+h*.44,-10.37,.45,h,.48);
  }

  // Cloud-like crowns with small sunlit groups of leaves on the riverbank.
  for(const side of [-1,1]){
    for(let j=0;j<9;j++) {
      const z=-8.36+.48*j,x=side*(2.21+random()*1.36);
      const y=.57+random()*1.3+(side===1?.36:0),r=.52+random()*.69;
      oval(0x61977c,x,y,z,r,r*.81,r*.7);
      for(let k=0;k<10;k++){
        const angle=k*2.4,cy=sin(angle);
        const shade=cy<-.22?0x6ba479:cy<.45?0x92be74:k%2?0xc6d978:0xb4d681;
        oval(shade,x+cos(angle)*r*.72,y+cy*r*.67,z+.34,r*.47,r*(.31+.18*random()),r*.46);
      }
    }
  }
  finish();
}

function windowFrame(stage,random){
  const {rect,oval,add,finish}=paint(stage,false);
  for(const side of [-1,1]){
    rect(0xf0c491,side*2.114,midY,planeZ,.196,4.87,.26);
    rect(0xffe5b7,side*2.065,midY,-2.446,.158,4.75,.073);
    rect(0xfff6da,side*1.976,midY,-2.51,.036,4.7,.14);
    rect(0xb98360,side*2.019,midY,-2.42,.012,4.74,.036);
    rect(0xffe7bd,0,midY+side*2.365,planeZ,4.355,.19,.256);
  }
  rect(0xf2c692,0,.72,-2.345,4.52,.162,.99);
  rect(0xffedc9,0,.81,-2.345,4.49,.04,.992);
  rect(0xc58b5f,0,.682,-1.84,4.48,.025,.044);
  rect(0xffdaa5,0,.74,-1.835,4.52,.072,.056);
  rect(0xfff1ce,0,.848,-2.58,4.13,.037,.09);

  // A gathered linen curtain. The folds widen below the tie and at the rod.
  const cloth=new T.PlaneGeometry(1,1,64,36);
  const pos=cloth.attributes.position;
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i)+.5,v=pos.getY(i)+.5;
    const spread=1-Math.exp(-((v-.341)**2)*19),phase=u*PI*8;
    pos.setXYZ(i,-2.235+u*(.379+spread*.414),.923+4.585*v+.044*cos(phase)*(1-v),
      -2.286+.067*cos(phase)*(.44+.56*spread)+.154*(1-v)**3);
  }
  cloth.computeVertexNormals();
  add(cloth,0xffeacf,0,0,0);
  oval(0xb57b43,-2.045,2.49,-2.256,.233,.061,.101);
  oval(0xf5c960,-2.045,2.504,-2.248,.238,.051,.108);
  oval(0xffdf86,-1.83,2.45,-2.191,.073,.073,.073);

  // A little daisy pot at the opposite end of the sill.
  const x=1.68,z=-2.175;
  oval(0xc69166,x+.048,.835,z,.285,.009,.22);
  add(new T.CylinderGeometry(.207,.15,.325,24),0xe69a66,x,1,z);
  add(new T.CylinderGeometry(.226,.224,.08,24),0xffc18b,x,1.15,z);
  oval(0x835e44,x,1.19,z,.191,.012,.191);
  for(let i=0;i<11;i++){
    const a=i*2.4;
    oval(i%2?0x68974e:0x99ba58,x+.163*sin(a),1.29+.12*random(),z+.12*cos(a),
      .072,.217,.052,-.99*sin(a));
  }
  for(const [dx,dy] of [[-.135,.37],[.043,.485],[.152,.306]]){
    const px=x+dx;
    rect(0x81934a,px,1.181+dy/2,z,.019,dy,.018);
    for(let j=0;j<8;j++){
      const a=j*PI/4;
      oval(0xfffae4,px+.055*cos(a),1.174+dy+.055*sin(a),z+.076,.057,.032,.022,a);
    }
    oval(0xffba39,px,1.174+dy,z+.095,.044,.044,.031);
  }
  finish();
}

export function buildBalcony(stage){
  let seed=485;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  riverside(stage,random);
  windowFrame(stage,random);
}
