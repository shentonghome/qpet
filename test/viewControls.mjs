import assert from 'node:assert/strict';
import * as T from '../renderer/three.js';
import {Orbit} from '../renderer/orbit.js';
import H from '../shared/habitat.js';
import core from '../shared/petCore.js';

const hooks=()=>({
  addEventListener(type,fn){this[type]=e=>fn({...e,type});}
});
Object.assign(globalThis,{window:hooks(),document:hooks(),QPetCore:core,QPetHabitat:H,innerHeight:844});
const {HomeView}=await import('../mobile/homeView.js');
const V=(...args)=>new T.Vector3(...args);
let cases=0;
for(const deck of [0,1])for(const yaw of [-Math.PI,-1.4,0,1.2])for(const ratio of [.424,1.8]){
  const camera=new T.PerspectiveCamera(26,ratio,.05,400);
  const world=Object.assign(Object.create(HomeView.prototype),{
    free:false,view:{orbitYaw:.08,orbitPitch:.08},aim:V(0,deck*3+.45,0),eye:V(),range:6.4,pitch:.58,yaw,deck,
    scale:.174,offset:V(),group:new T.Group(),camera,furniture:new Map(),ray:new T.Raycaster(),
    mats:{china:{uniforms:{unfold:{value:0}}},ink:new T.MeshBasicMaterial()}
  });
  world.group.scale.setScalar(1/world.scale);
  world.group.position.set(1.5,-deck*3/world.scale,-7.2);
  const direction=()=>V(Math.cos(world.pitch)*Math.sin(yaw),Math.sin(world.pitch),Math.cos(world.pitch)*Math.cos(yaw));
  assert.ok(world.pan(74,30));
  const point=world.fixed.pivot.clone().add(world.offset);
  const eye=point.clone().addScaledVector(direction(),world.range);
  const box=new T.Mesh(new T.BoxGeometry(1.2,1.2,1.2),new T.MeshBasicMaterial());
  box.position.copy(point);
  world.group.add(box);world.furniture.set(1,box);
  for(const visibility of ['solid','cutaway','hidden','transparent']){
    box.visible=visibility!=='hidden';
    box.material.opacity=visibility==='transparent'?.13:1;
    world.cutaway={through:()=>visibility==='cutaway'};
    assert.ok(world.lockPivot());
    const f=world.fixed;
    assert.ok(f.pivot.clone().addScaledVector(direction(),f.distance).distanceTo(eye)<1e-6,'no cut on release');
    assert.equal(f.subject,visibility==='solid'?box:null);
    if(visibility!=='solid')assert.ok(Math.abs(f.pivot.y-deck*3)<1e-6,'correct visible floor');
    const centre=f.pivot.clone();
    for(const turn of [-Math.PI,-.25,0,.2,Math.PI]){
      const facing=direction().applyAxisAngle(V(0,1,0),turn);
      camera.position.copy(centre).addScaledVector(facing,f.distance);
      camera.lookAt(centre);camera.updateMatrixWorld();
      const ndc=f.pivot.clone().project(camera);
      assert.ok(Math.abs(ndc.x)+Math.abs(ndc.y)<1e-6);
    }
    cases++;
  }
  world.reset();
  assert.ok(!world.free&&!world.fixed&&!world.offset.lengthSq());
  box.material.dispose();box.geometry.dispose();world.mats.ink.dispose();
}

const canvas={...hooks(),clientWidth:390,clientHeight:844,classList:{add(){},remove(){}},
  setPointerCapture(){},hasPointerCapture(){return false;}};
const orbit=new Orbit({});
let anchors=0,pans=0,taps=0,panMode=true,over=false,desk=true;
orbit.bind(canvas,{allowed:()=>true,empty:()=>!over,cancel(){},release(){},
  desktopWorld:()=>desk,touchPan:()=>panMode,anchor:s=>anchors+=Number(s),tap:()=>taps++,pan:()=>!!++pans});
const event=(button,x,id=1)=>({button,pointerId:id,pointerType:desk?'mouse':'touch',clientX:x,clientY:80,
  preventDefault(){},stopImmediatePropagation(){}});
const drag=(button,dx,cancel=false)=>{
  canvas.pointerdown(event(button,100));document.pointermove(event(button,100+dx));
  document[cancel?'pointercancel':'pointerup'](event(button,100+dx));
};
drag(2,44);assert.equal(anchors,1);assert.equal(orbit.view.orbitYaw,0);
drag(0,40);assert.ok(orbit.view.orbitYaw<0);assert.equal(anchors,1);
drag(0,2);assert.equal(taps,1);
over=true;drag(2,40);assert.equal(pans,1,'pat still owns the body');over=false;
desk=false;drag(0,32);assert.equal(anchors,2);
drag(0,24,true);assert.equal(anchors,2);assert.equal(orbit.points.size,0);
panMode=false;const last=orbit.view.orbitYaw;
drag(0,40);assert.ok(orbit.view.orbitYaw<last);assert.equal(anchors,2);
canvas.pointerdown(event(0,130,1));canvas.pointerdown(event(0,180,2));
document.pointermove(event(0,244,2));document.pointerup(event(0,244,2));document.pointerup(event(0,130,1));
assert.ok(orbit.view.zoom<1);assert.equal(taps,1);assert.equal(anchors,2);
console.log('View controls:',cases,'centres, two floors, cutaways, no eye jumps, pan then orbit, tap, pinch, cancel and pat precedence passed.');
