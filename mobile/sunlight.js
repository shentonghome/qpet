import * as T from '../renderer/three.js';

// Bake one depth view in metre coordinates. The dollhouse slides beneath
// the rig every frame, but moving the camera never invalidates this map.
// Only opaque furniture and the actual windows/trees cast into it.
export class Sunlight{
  constructor(mats){
    this.mats=mats;this.u=mats.china.uniforms;
    this.camera=new T.OrthographicCamera(-13.3,13.3,13.3,-13.3,.1,48);
    this.focus=new T.Vector3(0,.3,1.6);
    this.depth=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});
    this.scene=new T.Scene();
    this.generation=0;
  }
  invalidate(){this.generation++;}
  capture(renderer,view){
    const u=this.u,day=view.day,level=u.quality.value;
    if(level<1||!renderer.capabilities.isWebGL2||view.placing){
      u.sunTexel.value=0;
      if(level<1)this.free();
      return;
    }
    const n=level===1?1024:level===2?1536:2048;
    const dx=Math.round(day.key*72)/72;
    const key=[this.generation,n,dx,day.dusk,day.night].join('.');
    if(this.key===key){u.sunTexel.value=1/n;return;}
    if(this.target?.width!==n){
      this.free();
      this.target=new T.WebGLRenderTarget(n,n,{depthTexture:new T.DepthTexture(n,n,T.UnsignedIntType),stencilBuffer:false});
      u.sunDepth.value=this.target.depthTexture;
    }
    u.sunTexel.value=1/n;
    this.key=key;
    const cam=this.camera;
    cam.position.set(dx,day.dusk?.61:1,-1.08).normalize().multiplyScalar(20).add(this.focus);
    cam.lookAt(this.focus);cam.updateMatrixWorld(true);
    u.toSun.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    // Bypass cutaways and exclude the floor, stickers, grass and moving props.
    const upright=new T.Vector3(1,1,1);
    const gather=(obj,base,wall=false)=>{
      const m=new T.Matrix4().compose(obj.position,obj.quaternion,wall?upright:obj.scale).premultiply(base);
      if(obj.isMesh&&obj.material===this.mats.china&&!obj.userData.noSun){
        const mesh=new T.Mesh(obj.geometry,this.depth);
        mesh.matrixAutoUpdate=false;mesh.matrix.copy(m);
        this.scene.add(mesh);
      }
      for(const child of obj.children)if(!child.userData.effect)gather(child,m);
    };
    const identity=new T.Matrix4();
    for(const wall of view.room.partitions)gather(wall,identity,true);
    for(const {obj} of view.room.frames)gather(obj,identity,true);
    for(const {obj} of view.room.trees)gather(obj,identity);
    for(const f of view.layout.items){
      const obj=view.furniture.get(f.id);
      if(obj&&f.type!=='rug'&&f.type!=='round'&&f.type!=='mat'&&f.type!=='ball'&&f.type!=='wool')gather(obj,identity);
    }
    const old=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(this.target);
      renderer.render(this.scene,cam);
    }finally{renderer.setRenderTarget(old);this.scene.clear();}
  }
  free(){this.target?.dispose();this.target=null;this.key=null;this.u.sunDepth.value=null;this.u.sunTexel.value=0;}
  dispose(){this.free();this.depth.dispose();}
}
