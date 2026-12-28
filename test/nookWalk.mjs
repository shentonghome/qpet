import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Vector3} from '../renderer/three.js';
import {places} from '../renderer/places.js';
import {NookWalk} from '../mobile/nookWalk.js';
import {handModel} from '../renderer/handModel.js';
import core from '../shared/petCore.js';

const scene=new Scene();
const camera=new PerspectiveCamera(26,390/844,.1,80);
const state={pet:{breed:'siamese',personality:'clingy'},stats:{energy:79}};
const config={experience:{quality:'auto'}};
const ui={scene,snapshot:()=>({state,config}),stage:()=>true,free:()=>true,view:{orbitYaw:0,orbitPitch:0}};
const actor={start:0,action:'idle',mods:{},rig:{root:{scale:{x:1}},S:{dog:false}}};
const played=[];
const h={dt:.05,book:{},api:{homeMotion(id,seconds){
  played.push(id);
  actor.start++;actor.action=id;actor.dur=seconds;
  return true;
}}};
const nook=new NookWalk(h,ui,()=>.1);
globalThis.document={hidden:false};
globalThis.window={QPetPlatform:{night:()=>false}};
camera.position.set(0,1,13);camera.lookAt(0,1,0);camera.updateMatrixWorld();
let samples=0,walked=0,disposals=0;
function tick(){
  actor.stroll=null;
  const before=actor.nookAt&&{...actor.nookAt};
  nook.before(actor,.05);
  if(actor.stroll){
    const nav=actor.stroll;
    assert(Object.values(nav).every(Number.isFinite));
    if(before){
      const x=actor.nookAt.x-before.x,z=actor.nookAt.z-before.z;
      if(Math.hypot(x,z)>.001){
        assert((x*Math.sin(nav.yaw)+z*Math.cos(nav.yaw))>.98*Math.hypot(x,z));
        walked++;
      }
    }
  }
  samples++;
}
function start(){
  actor.action='idle';
  actor.start++;
  played.length=0;
  nook.delay=0;
  tick();
}
for(const id of Object.keys(places)){
  state.pet.breed=id;
  actor.rig.S.dog=core.catalog.byId[id].species==='dog';
  for(const simple of [false,true]){
    nook.dress(id,simple);
    assert.equal(scene.children.length,1);
    const mini=nook.layer.getObjectByName('Miniature · '+id);
    const pendant=nook.layer.getObjectByName('Hanging · '+id);
    assert(mini&&pendant);
    let count=0;
    mini.traverse(o=>{
      if(!o.isMesh)return;
      o.geometry.addEventListener('dispose',()=>disposals++);
      assert(o.geometry.attributes.position.array.every(Number.isFinite));
      count++;
    });
    assert.equal(count,1,id);
    for(const aspect of [390/844,1,844/390]){
      camera.aspect=aspect;
      camera.updateProjectionMatrix();
      nook.frame(camera);
      const p=mini.getWorldPosition(new Vector3()).project(camera);
      assert(p.x>.5&&p.x<.9&&p.y<-.44&&p.y>-.86,[id,aspect,p.x,p.y].join(' '));
      assert(nook.layer.visible);
    }
  }
  for(const yaw of [0,1.06,-2.7]){
    ui.view.orbitYaw=yaw;
    start();
    assert.equal(nook.outing.current.target.kind,'keepsake');
    for(let k=0;k<610;k++)tick();
    assert.deepEqual(played,['wander','sniff','run','nose_touch',actor.rig.S.dog?'lie':'loaf']);
    assert.equal(nook.outing,null);
    const {x,z}=actor.nookAt;
    assert(Math.abs(Math.sin(yaw)*x+Math.cos(yaw)*z-1.12)<.0001);
  }
}
start();
for(let i=0;i<40;i++)tick();
const old={...actor.nookAt};
nook.dress(null,false);
for(let i=0;i<60;i++)tick();
assert.equal(disposals,30);
assert.equal(scene.children.length,0);
assert.equal(nook.outing,null);
assert.deepEqual(played,['wander']);
assert.deepEqual(actor.nookAt,old);
start();
assert.equal(nook.outing.current.target.kind,'corner');
actor.touch={part:'ear'};
tick();
assert.equal(nook.outing,null);
actor.touch=null;
for(const key of ['sleeping','sick','pendingOffer']){
  state[key]=true;
  start();
  assert.deepEqual(played,[]);
  state[key]=false;
}
for(const key of ['floating','paused','docked']){
  config[key]=true;
  start();
  assert.equal(actor.nookAt,null);
  assert.deepEqual(played,[]);
  config[key]=false;
}
const {palm,cuff}=handModel(scene);
palm.traverse(o=>{
  if(!o.isMesh||!o.material.colorWrite)return;
  assert(o.material.transparent&&o.material.opacity<=.6&&o.material.opacity>.25);
  assert(o.geometry.attributes.position.array.every(Number.isFinite));
});
const fade=cuff.geometry.attributes.edgeAlpha;
assert.equal(fade.getW(0),0);
assert(fade.getW(Math.floor(.78*fade.count))>.72);
assert(walked>1800);
console.log('Nook movement, cancellation, backdrop disposal, prop and hand transparency passed.',{samples,walked,disposals});
