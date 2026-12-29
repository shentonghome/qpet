import * as T from '../renderer/three.js';
import {FloorMirror} from './reflection.js';

// Bake one depth view in metre coordinates. The dollhouse slides beneath
// the rig every frame, but moving the camera never invalidates this map.
// The real wall apertures, table legs and ornament silhouettes stay in
// this scene even when they are faded in the observer's view.
export class Sunlight{
  constructor(mats){
    this.mats=mats;this.u=mats.china.uniforms;
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,80);
    this.camera.layers.enable(29);
    this.lamp=new T.PerspectiveCamera(153,1,.061,3.02);
    this.lamp.up.set(0,0,1);
    this.focus=new T.Vector3(0,2,8.4);
    this.depth=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});
    this.ceiling=new T.PlaneGeometry(16.78,11.19);
    this.mirror=new FloorMirror(this.u);
    this.scene=new T.Scene();
    this.generation=0;
  }
  invalidate(){this.generation++;}
  rebuild(view){
    this.scene.clear();
    this.stageGeneration=this.generation;
    this.banks=view.riverBanks;
    const upright=new T.Vector3(1,1,1),identity=new T.Matrix4();
    const gather=(obj,base=identity,wall=false,item=null)=>{
      if(!obj||obj.userData.noSun)return;
      const m=new T.Matrix4().compose(obj.position,obj.quaternion,wall?upright:obj.scale).premultiply(base);
      if(obj.isMesh&&obj.geometry.attributes.finish){
        const mesh=new T.Mesh(obj.geometry,this.depth);
        mesh.matrixAutoUpdate=false;mesh.matrix.copy(m);
        if(item)mesh.userData.item=item;
        this.scene.add(mesh);
      }
      for(const child of obj.children)if(!child.userData.effect)gather(child,m,false,item);
    };
    const {room}=view;
    const partitions=(storey,base)=>{
      for(const wall of storey.partitions)gather(wall,base,true);
      for(const {obj} of storey.frames||[])gather(obj,base,true);
    };
    partitions(room,identity);
    if(room.loft){
      room.loft.updateMatrix();
      const map=room.loft.matrix;
      partitions(room.loft,map);
      gather(room.loft.floor,map);gather(room.loft.rails,map);
      gather(room.stairs);
    }
    for(const {obj} of room.trees)gather(obj);
    gather(view.riverBanks);
    for(const f of view.layout.items){
      const obj=view.furniture.get(f.id),spec=globalThis.QPetHabitat.catalog[f.type];
      if(obj&&spec.category!==5&&spec.use!=='ball'&&!f.type.startsWith('fetch'))gather(obj,identity,false,f);
    }
    // Stop light at the underside of the roof. Without this, most of
    // the sky illuminates a roofless room and the window bars disappear.
    const cap=new T.Mesh(this.ceiling,this.depth);
    cap.position.set(0,room.loft?5.84:2.84,-2);cap.rotation.x=-Math.PI/2;
    this.scene.add(cap);
  }
  capture(renderer,view){
    const u=this.u,level=u.quality.value;
    if(!renderer.capabilities.isWebGL2||view.placing){
      u.sunTexel.value=0;
      u.lampInfo.value.w=0;
      u.echoInfo.value.w=0;
      return;
    }
    if(this.banks!==view.riverBanks)this.invalidate();
    if(this.stageGeneration!==this.generation)this.rebuild(view);
    const n=[640,1024,1536,2048][level];
    const dx=Math.round(u.climate.value.x*120)/120;
    const dy=Math.round(u.climate.value.y*120)/120;
    const key=[this.generation,n,dx,dy].join(':');
    if(this.key!==key)this.bake(renderer,n,dx,dy,key);
    u.sunTexel.value=1/n;
    if(renderer.isWebGLRenderer){
      if(level>1){
        if(this.lampGeneration!==this.generation)this.bakeLamps(renderer);
        if(this.local)u.lampInfo.value.w=1/this.local.width;
      }else if(this.local)this.releaseLamps();
      if(level)this.mirror.capture(renderer,view,this.scene.children,this.generation);
      else if(this.mirror.rt)this.mirror.free();
      view.cutaway?.capture(renderer,view);
    }
  }
  // Four independent downward depth views in one small cached texture.
  // A lamp does not occlude itself, and only geometry near the beam is
  // submitted. Firelight flickers without redrawing any of the furniture.
  bakeLamps(renderer){
    const u=this.u,spots=u.emitters.value,cam=this.lamp;
    if(!spots.some(e=>e.y>0)){
      this.releaseLamps();
      this.lampGeneration=this.generation;
      return;
    }
    this.lampGeneration=this.generation;
    const n=192;
    if(!this.local){
      const depthTexture=new T.DepthTexture(2*n,2*n,T.UnsignedIntType);
      this.local=new T.WebGLRenderTarget(2*n,2*n,{depthTexture,stencilBuffer:false});
      this.local.scissorTest=true;u.lampDepth.value=depthTexture;
    }
    const target=this.local,old=renderer.getRenderTarget(),sphere=new T.Sphere();
    const e=cam.projectionMatrix.elements;
    u.lampInfo.value.set(.5*e[0],.5-.5*e[10],.5*e[14],1/(2*n));
    try{
      for(let i=0;i<spots.length;i++){
        const spot=spots[i];
        if(spot.y<=0)continue;
        for(const mesh of this.scene.children){
          const g=mesh.geometry,item=mesh.userData.item;
          if(!g.boundingSphere)g.computeBoundingSphere();
          sphere.copy(g.boundingSphere).applyMatrix4(mesh.matrix);
          if(sphere.distanceToPoint(spot)>2.92||sphere.center.y-sphere.radius>spot.y)continue;
          if(item&&['lamp','hearth','blossom','bed'].includes(item.type)&&
            Math.hypot(item.x-spot.x,item.z-spot.z)<.74)continue;
          mesh.layers.enable(i+1);
        }
        cam.layers.set(i+1);cam.layers.enable(29);
        cam.position.copy(spot);cam.lookAt(spot.x,spot.y-1,spot.z);cam.updateMatrixWorld(true);
        target.viewport.set((i%2)*n,(i>>1)*n,n,n);target.scissor.copy(target.viewport);
        renderer.setRenderTarget(target);renderer.render(this.scene,cam);
      }
    }finally{renderer.setRenderTarget(old);}
  }
  bake(renderer,n,dx,dy,key){
    const u=this.u;
    if(this.target?.width!==n){
      this.target?.dispose();
      this.target=new T.WebGLRenderTarget(n,n,{depthTexture:new T.DepthTexture(n,n,T.UnsignedIntType),stencilBuffer:false});
      u.sunDepth.value=this.target.depthTexture;
    }
    const cam=this.camera;
    cam.position.set(dx,dy,-1.08).normalize().multiplyScalar(38).add(this.focus);
    cam.lookAt(this.focus);cam.updateMatrixWorld(true);
    const v=cam.matrixWorldInverse.elements;
    // Fit the long garden as well as both floors. The orthographic extent
    // depends on sunlight only; turning the main camera never shifts it.
    const radius=i=>Math.ceil(10.89*Math.abs(v[i])+4.65*Math.abs(v[4+i])+18.61*Math.abs(v[8+i])+.48);
    cam.right=radius(0);cam.left=-cam.right;cam.top=radius(1);cam.bottom=-cam.top;
    cam.updateProjectionMatrix();
    u.toSun.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    const old=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(this.target);
      renderer.render(this.scene,cam);
      this.key=key;
    }finally{renderer.setRenderTarget(old);}
  }
  releaseLamps(){
    this.local?.dispose();this.local=null;this.lampGeneration=null;
    this.u.lampDepth.value=null;this.u.lampInfo.value.w=0;
  }
  free(){
    this.releaseLamps();
    this.target?.dispose();this.target=null;this.key=null;
    this.u.sunDepth.value=null;this.u.sunTexel.value=0;
    this.scene.clear();this.banks=null;this.stageGeneration=null;this.mirror.free();
  }
  dispose(){this.free();this.depth.dispose();this.ceiling.dispose();this.mirror.dispose();}
}
