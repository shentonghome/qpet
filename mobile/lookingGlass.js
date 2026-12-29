import * as T from '../renderer/three.js';

const half=.309,mid=.681,height=.949,front=.082;
const vert=`
varying vec2 glass;
void main(){
 glass=vec2(.5-position.x/.618,.5+(position.y-.681)/.949);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const frag=`
varying vec2 glass;
uniform sampler2D reflection;
uniform float blend;
uniform vec3 skyColor;
void main(){
  vec2 p=glass;
  vec3 tint=mix(vec3(.479,.342,.264),vec3(.392,.646,.756),smoothstep(.05,.77,p.y));
  float glow=smoothstep(.72,1.,cos(7.4*p.x+3.55*p.y+.77));
  tint=(tint+.192*glow)*skyColor;
  if(blend>.0){
    vec4 pet=texture2D(reflection,p);
    tint=tint*(1.-pet.a*.91)+pet.rgb*.91;
  }
  float streak=abs(p.x+.66*p.y-.648);
  tint+=vec3(.059,.073,.083)*(1.-smoothstep(.041,.067,streak));
  tint+=vec3(.071,.084,.087)*(1.-smoothstep(.002,.014,abs(streak-.081)));
  gl_FragColor=vec4(tint,1.);
  #include <colorspace_fragment>
}`;
export function lookingGlass(p,mats,wood,enamel,brass,cream){
  // A walnut cheval mirror with brass edging, two pivots and a shell inlay.
  p.surface='wood';
  for(const s of [-1,1]){
    p.b(s*.329,.056,0,.102,.109,.36,wood,.046);
    p.c(s*.354,.359,-.005,.067,.642,.067,wood,.73,14);
    p.e(s*.353,.688,.009,.082,.081,.083,brass);
    p.stick([s*.354,.64,0],[s*.34,.65,.056],.022,brass);
    p.b(s*.294,.172,.019,.053,.129,.069,wood,.017);
  }
  p.b(0,.155,-.031,.686,.079,.105,wood,.023);
  p.b(0,.502,.009,.688,.686,.109,wood,.042);
  p.c(0,.843,.009,.685,.106,.685,wood,1,56,Math.PI/2);
  const points=[[-half,.205,front],[half,.205,front]];
  for(let i=0;i<=28;i++){
    const a=Math.PI*i/28;
    points.push([half*Math.cos(a),.846+half*Math.sin(a),front]);
  }
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  const geo=new T.ShapeGeometry(shape);geo.translate(0,0,front);geo.computeBoundingSphere();
  p.surface='metal';
  for(let i=0;i<points.length;i++)p.stick(points[i],points[(i+1)%points.length],.013,brass);
  p.surface='glaze';
  for(const s of [-1,1])p.e(s*.061,1.194,.075,.13,.049,.042,cream,0,0,-s*.47);
  p.e(0,1.205,.076,.071,.107,.038,enamel,0,0,0,true);
  const mat=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,toneMapped:false,uniforms:{
    skyColor:mats.china.uniforms.sky,reflection:{value:null},blend:{value:0}
  }});
  const pane=new T.Mesh(geo,mat);
  geo.addEventListener('dispose',()=>mat.dispose());
  pane.userData.glass=true;
  return pane;
}

// Reflect the observer in the movable mirror's local XY-plane. Its four
// edges define an asymmetric frustum. Clip at the pane, so neither the
// frame nor an object behind it can obstruct the image. Only render the
// animal into the silvering, with an inexpensive frosted environment.
export class Silvering{
  cam=new T.PerspectiveCamera();
  point=new T.Vector3();
  turn=new T.Quaternion();
  projection=new T.Matrix4();
  frustum=new T.Frustum();
  draw(renderer,scene,eye,view){
    let pick=null,best=2.6;
    const u=view.mats.china.uniforms;
    this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
    for(const g of view.glass){
      const v=g.material.uniforms;
      v.blend.value=0;
      if(view.editing||!g.parent.visible||u.quality.value<1)continue;
      g.updateWorldMatrix(true,false);
      if(!this.frustum.intersectsObject(g))continue;
      const pos=g.worldToLocal(this.point.set(0,0,0));
      const d=Math.hypot(pos.x,pos.z);
      if(pos.z<.18||d>=best||g.worldToLocal(pos.copy(eye.position)).z<front+.08)continue;
      best=d;pick=g;
    }
    if(!pick)return;
    const size=u.quality.value===1?224:u.quality.value===2?384:512;
    if(!this.rt)this.rt=new T.WebGLRenderTarget(size,Math.round(size*1.536));
    if(this.rt.width!==size)this.rt.setSize(size,Math.round(size*1.536));
    const cam=this.cam,q=pick.getWorldQuaternion(this.turn);
    cam.layers.enable(29); // A pet looking at the mirror can see its own face.
    const c=pick.worldToLocal(this.point.copy(eye.position));
    const m=view.scale,z=c.z-front,near=z/m,far=near+6/m;
    cam.position.copy(c);cam.position.z=front-z;
    pick.localToWorld(cam.position);
    cam.quaternion.setFromAxisAngle(T.Object3D.DEFAULT_UP,Math.PI).premultiply(q);
    cam.near=near;cam.far=far;
    cam.projectionMatrix.makePerspective((c.x-half)/m,(c.x+half)/m,(mid-c.y+height/2)/m,(mid-c.y-height/2)/m,near,far);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld();
    const prev=renderer.getRenderTarget();
    try{
      view.group.visible=false;
      renderer.setRenderTarget(this.rt);renderer.render(scene,cam);
      pick.material.uniforms.reflection.value=this.rt.texture;
      pick.material.uniforms.blend.value=1;
    }finally{view.group.visible=true;renderer.setRenderTarget(prev);}
  }
  dispose(){this.rt?.dispose();this.rt=null;}
}
