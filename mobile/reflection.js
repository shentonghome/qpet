import * as T from '../renderer/three.js';
import {smooth} from '../renderer/math.js';
import {portraitLight} from '../renderer/daylight.js';

// The same floor in house metres feeds the two ground materials and the
// river. A reflected image has its own *last* camera, so on frames where
// it is reused the reflection still stays attached to the room.
export const mirrorInputs=u=>({
  echoMap:u?.echoMap||{value:null},echoView:u?.echoView||{value:new T.Matrix4()},
  echoInfo:u?.echoInfo||{value:new T.Vector4()}
});
export const floorMirror=`
uniform sampler2D echoMap;
uniform mat4 echoView;
uniform vec4 echoInfo;
vec4 floorEcho(vec3 p,vec2 distortion,float rough){
  float weight=echoInfo.w*(1.-smoothstep(.04,.16,abs(p.y-echoInfo.z)));
  if(weight<.001)return vec4(0.);
  vec4 projected=echoView*vec4(p.x,echoInfo.z,p.z,1.);
  if(projected.w<.01)return vec4(0.);
  vec2 uv=projected.xy*(.5/projected.w)+.5+distortion;
  vec2 edge=min(uv,1.-uv);
  weight*=smoothstep(.003,.071,min(edge.x,edge.y));
  if(weight<.001)return vec4(0.);
  float level=max(0.,echoInfo.x+(rough-.5)*3.2);
  #if __VERSION__ >= 300
    vec4 color=textureLod(echoMap,uv,level);
  #else
    vec4 color=texture2D(echoMap,uv,level);
  #endif
  // The empty part of a filtered sample belongs to the sky. It must
  // never show up as a dark outline at the feet of a reflected chair.
  return vec4(color.rgb/max(.008,color.a),color.a*weight);
}`;

// Mirrored colour is captured in linear light, without sampling any of
// the main scene's textures (in particular, without recursion).
const mirrorVS=`
varying float height;
varying vec3 paint;
uniform vec4 climate;
uniform vec3 sky;
uniform float sun,plane;
#ifdef PET
 attribute vec3 tint;
#else
 attribute float finish;
#endif
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  height=p.y-plane;
  vec3 n=normalize(mat3(modelMatrix)*normal);
  vec3 l=normalize(vec3(climate.xy,-1.08));
  float key=.34+.1*n.y+sun*(.24+.33*max(0.,dot(n,l)));
  #ifdef PET
    vec3 pigment=clamp(tint,0.,1.);
    paint=pigment*pigment*(.39+.63*key);
  #else
    paint=color*key;
    if(finish==18.||finish==7.)paint+=vec3(.76,.36,.11);
  #endif
  paint*=mix(vec3(.71,.75,.82),sky,.63);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const mirrorFS=`
varying float height;
varying vec3 paint;
void main(){
  if(height<.009)discard;
  gl_FragColor=vec4(paint,1.);
}`;

export function mirrorCamera(cam,source,eye,plane,forward=new T.Vector3()){
  forward.set(0,0,-1).applyQuaternion(source.quaternion);
  forward.y*=-1;
  cam.up.set(0,1,0).applyQuaternion(source.quaternion);cam.up.y*=-1;
  cam.position.set(eye.x,2*plane-eye.y,eye.z);
  cam.lookAt(forward.add(cam.position));
  cam.aspect=source.aspect;
  cam.fov=source.fov;
  cam.zoom=(source.zoom||1)*.87;
  cam.near=.029;cam.far=110;
  cam.view=source.view?.enabled?{...source.view}:null;
  cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
}

// A small independent index reads only every fourth or sixth vertex of
// the moving body, never fur ribbons. Keep the pet's own position and
// colour data, so ear turns, paw contact, colours and gait remain its own.
function skin(g){
  const {m,n,reverse}=g.userData.lattice;
  const samples=new T.BufferGeometry(),out=[],w=m+1;
  const step=Math.max(2,Math.floor(Math.min(m/15,n/10)));
  for(let y=0;y<n;y+=step){
    for(let x=0;x<m;x+=step){
      const a=y*w+x,b=Math.min(y+step,n)*w+x,d=Math.min(step,m-x);
      if(reverse)out.push(a,b,a+d,a+d,b,b+d);
      else out.push(a,a+d,b,a+d,b+d,b);
    }
  }
  for(const key of ['position','normal','tint'])samples.setAttribute(key,g.attributes[key]);
  samples.setIndex(out);
  return samples;
}
function petSurface(root,material){
  const rows=[];
  root.traverse(o=>{
    const g=o.geometry;
    if(!o.isMesh||g.userData.coat||!g.attributes.tint||!g.attributes.normal)return;
    const lattice=g.userData.lattice;
    // The live corneas have no painted iris in their vertex tint. Their
    // tiny procedural material already tracks gaze, pupils and blinking.
    const eye=o.userData.cornea;
    if(!lattice&&!eye){
      if(!g.boundingSphere)g.computeBoundingSphere();
      if(g.boundingSphere.radius<.27)return;
    }
    const mesh=new T.Mesh(lattice?skin(g):g,eye?o.material:material);
    mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;
    rows.push({source:o,mesh,sampled:!!lattice});
  });
  return rows;
}

export class FloorMirror{
  constructor(u){
    this.u=u;
    this.camera=new T.PerspectiveCamera();
    this.camera.layers.enable(29); // first-person head still appears in a reflection
    this.clear=new T.Color();
    this.scene=new T.Scene();
    this.pets=new Map();
    this.toMetres=new T.Matrix4();
    this.ground={value:0};
    const mat=pet=>new T.ShaderMaterial({
      uniforms:{climate:u.climate,sky:u.sky,sun:u.sun,plane:this.ground},
      vertexShader:mirrorVS,fragmentShader:mirrorFS,defines:pet?{PET:1}:{},
      vertexColors:!pet,side:T.DoubleSide,toneMapped:false
    });
    this.scenery=mat(false);
    this.animal=mat(true);
    this.oldDirection=new T.Quaternion();
    this.oldEye=new T.Vector3();
    this.forward=new T.Vector3();
    this.last=-Infinity;
    this.bounds=new T.Box3();
    this.frustum=new T.Frustum();
    this.viewProjection=new T.Matrix4();
  }
  forget(root,rows){
    for(const row of rows){
      row.mesh.removeFromParent();
      if(!row.sampled)continue;
      // Shared attributes belong to the real animal, never free its GPU
      // buffers just because the reflected view went out of range.
      const g=row.mesh.geometry;
      for(const key of Object.keys(g.attributes))g.deleteAttribute(key);
      g.dispose();
    }
    this.pets.delete(root);
  }
  actors(view){
    const subjects=view.detail.roots,m=this.u.meter.value;
    this.toMetres.makeScale(m,m,m).setPosition(this.u.home.value);
    for(const [root,rows] of this.pets)if(!subjects.has(root))this.forget(root,rows);
    for(const root of subjects.keys()){
      let rows=this.pets.get(root);
      if(!rows){
        rows=petSurface(root,this.animal);this.pets.set(root,rows);
        for(const row of rows)this.scene.add(row.mesh);
      }
      root.updateWorldMatrix(true,true);
      const near=!view.placing&&root.visible&&
        Math.abs(root.matrixWorld.elements[13]*m+this.u.home.value.y-this.ground.value)<2.9;
      for(const {source,mesh} of rows){
        mesh.visible=near&&source.visible;
        if(mesh.visible)mesh.matrix.multiplyMatrices(this.toMetres,source.matrixWorld);
      }
    }
  }
  build(casters,generation){
    this.stage?.removeFromParent();
    this.stage=new T.Group();
    for(const obj of casters){
      if(!obj.geometry.attributes.finish||!obj.geometry.attributes.color)continue;
      const proxy=new T.Mesh(obj.geometry,this.scenery);
      proxy.matrixAutoUpdate=false;
      proxy.matrix.copy(obj.matrix);
      this.stage.add(proxy);
    }
    this.scene.add(this.stage);
    this.generation=generation;
  }
  // The clipped room yields only three possible reflective rectangles.
  // Frustum checks stay in house metres, independent of pet pose or size.
  visible(view,plane){
    const {camera,eye}=view;
    const proj=this.viewProjection.copy(camera.matrixWorldInverse);
    const e=proj.elements;
    e[12]=-(e[0]*eye.x+e[4]*eye.y+e[8]*eye.z);
    e[13]=-(e[1]*eye.x+e[5]*eye.y+e[9]*eye.z);
    e[14]=-(e[2]*eye.x+e[6]*eye.y+e[10]*eye.z);
    this.frustum.setFromProjectionMatrix(proj.premultiply(camera.projectionMatrix));
    const overlaps=(w,z1,z2)=>{
      this.bounds.min.set(-w,plane-.1,z1);
      this.bounds.max.set(w,plane+.1,z2);
      return this.frustum.intersectsBox(this.bounds);
    };
    return overlaps(8.42,-7.62,3.65)||!plane&&(
      this.u.fall.value.z>.005&&globalThis.QPetHabitat.terraces.some(([l,r,back])=>{
        this.bounds.min.set(l,-.1,back);
        this.bounds.max.set(r,.1,globalThis.QPetHabitat.bounds.f);
        return this.frustum.intersectsBox(this.bounds);
      })||
      !!view.riverBanks&&overlaps(10.3,21.35,25.91));
  }
  capture(renderer,view,casters,generation){
    const u=this.u,level=u.quality.value,source=view.camera,info=u.echoInfo.value;
    const {x,y,z}=view.eye;
    const inside=Math.abs(x)<8.4&&z>-7.6&&z<3.6;
    const upper=view.wasSolid?inside:view.deck===1&&!globalThis.QPetHabitat.outside(view.aim);
    const plane=upper&&view.room.loft&&y>3.04?3:0;
    const range=view.wasSolid?Math.max(y,0):view.range;
    const economical=view.conserve;
    const tier=view.requestedQuality??level;
    const wanted=tier||economical;
    const eligible=wanted&&!view.placing&&range<46&&this.visible(view,plane);
    const delta=view.t-this.previousTime;
    this.previousTime=view.t;
    const goal=!eligible?0:1;
    if(!Number.isFinite(delta)||delta<0||delta>1)this.weight=goal;
    else this.weight+=Math.max(-delta*3.2,Math.min(delta*3.2,goal-this.weight));
    const factor=(1-smooth(19,46,range))*smooth(.018,.12,y-plane)*this.weight;
    info.w=factor;
    if(!eligible){
      if(this.weight<=0){this.last=-Infinity;if(!wanted&&this.rt)this.free();}
      return;
    }
    if(info.w<.001){this.last=-Infinity;return;}
    // Keep a single target as the camera moves. Lower pixel count under
    // pressure before sacrificing temporal alignment of feet and reflections.
    const size=view.hot?256:economical?[224,256,384,512][tier]:[0,352,544,832][tier];
    const width=Math.round(Math.min(1,source.aspect)*size);
    const height=Math.round(Math.min(1,1/source.aspect)*size);
    if(!width||!height){info.w=0;return;}
    const refit=!this.rt||this.rt.width!==width||this.rt.height!==height;
    const rebuilt=generation!==this.generation;
    // Near moving subjects, use the exact same pose as the colour pass.
    // Only distant views and lighter tiers reuse a capture across frames.
    const near=range<=16;
    const synchronous=near&&!view.hot&&(tier===3||tier===2&&!economical);
    const hz=(view.hot?24:economical?30:tier===3?60:tier===2?45:30)*(range>24?.6:1);
    const age=view.t-this.last;
    if(!refit&&!rebuilt&&!synchronous&&this.ground.value===plane&&age>=0&&age+.0005<1/hz&&
       this.oldEye.distanceToSquared(view.eye)<.0009&&
       Math.abs(source.quaternion.dot(this.oldDirection))>.999985)return;
    if(rebuilt)this.build(casters,generation);
    if(!this.rt){
      this.rt=new T.WebGLRenderTarget(width,height,{
        minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,stencilBuffer:false
      });
    }else if(refit)this.rt.setSize(width,height);
    const cam=this.camera;
    this.ground.value=plane;
    mirrorCamera(cam,source,view.eye,plane,this.forward);
    this.actors(view);
    const old=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),linear=portraitLight.value.w;
    renderer.getClearColor(this.clear);
    try{
      portraitLight.value.w=1;
      renderer.setClearColor(0,0);
      renderer.setRenderTarget(this.rt);renderer.render(this.scene,cam);
      u.echoMap.value=this.rt.texture;
      u.echoView.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
      // A fixed 159-pixel mip previously blurred even the highest setting.
      // Let glaze resolve close to its native size and keep wood softer.
      info.set(tier===3?.56:tier===2?.74:.94,1/size,plane,factor);
      this.oldDirection.copy(source.quaternion);
      this.oldEye.copy(view.eye);
      this.last=view.t;
    }finally{
      portraitLight.value.w=linear;
      renderer.setRenderTarget(old);
      renderer.setClearColor(this.clear,alpha);
    }
  }
  free(){
    this.u.echoMap.value=null;this.u.echoInfo.value.w=0;
    this.rt?.dispose();this.rt=null;
    this.stage?.removeFromParent();this.stage=null;
    this.generation=null;this.last=-Infinity;
    this.previousTime=null;this.weight=0;
    for(const [root,rows] of this.pets)this.forget(root,rows);
  }
  dispose(){this.free();this.scenery.dispose();this.animal.dispose();}
}
