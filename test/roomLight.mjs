import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import * as T from '../renderer/three.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import {miniDetail} from '../renderer/miniDetail.js';
import {bindDaylight,houseUniforms} from '../renderer/windowLight.js';
globalThis.QPetHabitat=H;
const {HomeView}=await import('../mobile/homeView.js');
const scene=new T.Scene(),layout=H.fresh('cat'),view={zoom:1};
const camera=new T.PerspectiveCamera(26,390/844,.1,80);
const room=new HomeView(scene,layout,view);
room.setLayout(layout);
const u=room.mats.china.uniforms;
const seat=type=>layout.items.find(f=>f.type===type);
function animal(breed,support,host=false){
  const pet=buildPet(breed,.075),actor=new PetAnimator(pet.rig,pet,()=>0);
  const mark={x:support.x,y:H.catalog[support.type].h,z:support.z};
  const walk={at:mark,sequence:[],perch:support,heading:0};
  actor.play('sit',20000,'',{mode:'hold'});
  actor.update(.032);
  const node=new T.Group();
  node.add(pet.group);
  if(host)scene.add(node);
  else{
    node.scale.setScalar(actor.avatar.dimensions().meter);
    node.position.copy(mark);room.group.add(node);
  }
  return {pet,node,actor,walk,shadow:new T.Group()};
}
const host=animal('siamese',seat('sofa'),true);
const a=animal('british',seat('cushion')),b=animal('samoyed',seat('bed'));
room.company={others:[a,b]};
globalThis.innerWidth=390;globalThis.innerHeight=844;
globalThis.document={body:{dataset:{}}};
const options={quality:'ultra',weather:{season:'winter',hour:13,condition:'snow',ground:{snow:1.45}},perch:host.walk.perch.id};
function frame(n=1){
  for(let i=0;i<n;i++)room.update(camera,host.actor,host.walk,1/60,options);
}
const grids=new Map(),coat=[];
host.pet.group.traverse(n=>{
  const g=n.geometry;
  if(g?.userData.lattice)grids.set(g,g.index.array.slice());
  if(g?.userData.coat)coat.push(g);
});
assert(grids.size>0&&coat.length>0);
function full(){
  for(const [g,original] of grids)assert.deepEqual(g.index.array,original);
  assert(coat.every(g=>g.drawRange.count===Infinity));
}
assert.equal(u.dent.value.w,0);
assert(u.seatMarks.value.every(d=>d.w===0));
frame(84);
assert.equal(room.day.hour,13);
assert.equal(u.season.value,3);
assert.equal(u.visitors.value,6);
for(const [i,peer] of [a,b].entries()){
  const d=u.seatMarks.value[i],at=peer.walk.at;
  assert.equal(d.x,at.x);
  assert(d.w>.011&&d.w<.049);
  assert(peer.node.position.y<at.y&&peer.node.position.y>at.y-.05);
  assert(Math.abs(peer.shadow.position.y-peer.node.position.y-.002)<1e-8);
}
const stable=b.node.position.y;
frame(90);
assert(Math.abs(stable-b.node.position.y)<1e-5);
assert.equal(host.walk.at.y,H.catalog.sofa.h);
bindDaylight(room);
assert.equal(houseUniforms.bodyLights.value,u.bodies.value);
assert.equal(houseUniforms.livingSpace.value.w,room.scale);
bindDaylight();
assert.equal(houseUniforms.livingSpace.value.w,0);
assert.equal(houseUniforms.daylightDepth.value,null);
room.company.others=[b];
frame(200);
assert.equal(u.visitors.value,4);
assert.equal(u.seatMarks.value[1].w,0);
assert.equal(u.seatMarks.value[0].x,b.walk.at.x);
room.company.others=[];
frame(200);
assert.equal(u.visitors.value,2);
assert(u.seatMarks.value.every(mark=>mark.w===0));
let draws=0,target=null;
const renderer={capabilities:{isWebGL2:true},getRenderTarget:()=>target,setRenderTarget:t=>target=t,
  render:scene=>{draws++;assert(scene.children.length>4);}};
room.sunlight.capture(renderer,room);
assert.equal(draws,1);
assert.equal(u.sunTexel.value,1/2048,'the first frame already has a valid atlas');
assert.equal(target,null);
const originalDepth=u.sunDepth.value;
for(const [w,h] of [[390,844],[1080,680]]){
  globalThis.innerWidth=w;globalThis.innerHeight=h;
  camera.aspect=w/h;camera.updateProjectionMatrix();
  room.reset();frame(90);
  for(let i=0;i<=312;i++){
    view.zoom=1+.73*i/312;
    frame();
    assert(camera.near>0&&camera.far>camera.near);
    assert(camera.projectionMatrix.elements.every(Number.isFinite));
    assert(room.range/room.scale>camera.near);
    assert(u.scaleDetail.value>=0&&u.scaleDetail.value<=1);
    room.sunlight.capture(renderer,room);
    assert.equal(u.sunDepth.value,originalDepth);
    assert(u.sunTexel.value>0);
  }
  assert.equal(draws,1,'orbiting should not redraw the sun atlas');
  assert(!room.free&&!room.exterior,'a normal zoom must not lose the followed pet');
  assert(Math.abs(room.aim.x-host.walk.at.x)<.02);
  view.zoom=2.13;frame(90);
  assert(!room.free&&room.exterior&&u.unfold.value>.99,'pull further for the full facade');
  view.zoom=1.62;frame(90);
  assert(!room.free&&!room.exterior&&Math.abs(room.aim.x-host.walk.at.x)<.02,'pinch back to the same pet');
  options.focus=true;view.zoom=1;frame(120);
  assert(room.exterior&&u.scaleDetail.value===0,'a deliberate overview reveals the roof');
  options.focus=false;
  assert(coat.some(g=>g.drawRange.count<g.attributes.position.count));
  assert([...grids.keys()].some(g=>g.drawRange.count<g.index.count));
  const p=room.aim.clone();
  assert(room.pan(26,-38));
  assert(room.free);
  frame(120);
  assert(room.aim.distanceTo(p)>.3);
  const pinned=room.aim.clone();
  host.walk.at.x+=.73;
  frame(90);
  assert(room.aim.distanceTo(pinned)<.001);
  host.walk.at.x-=.73;
  view.zoom=.69;
  frame(160);
  assert(!room.exterior&&u.scaleDetail.value>.9);
  assert(room.aim.y<.4);
  room.reset();frame(80);
  assert(!room.free);
  assert(Math.abs(room.aim.x-host.walk.at.x)<.02);
}
view.zoom=2.3;frame(90);
miniDetail(host.pet,true,'auto',104);
room.hide();
assert.equal(camera.near,.1);assert.equal(camera.far,80);
assert([...grids.keys()].some(g=>g.drawRange.count<g.index.count));
miniDetail(host.pet,false,'ultra',390);
full();
room.reset();
view.zoom=2.3;frame(90);room.hide();
full();
delete globalThis.document;
const horizon=room.room.base.getObjectByName('Woodland and stepping stones');
assert(horizon);
// The hill, hamlets, trees and boats share a single indexed draw, and
// no prop may stick into the editable terraces or the reveal of the gate.
function checkBackdrop(mesh,coast){
  assert(mesh.isMesh&&mesh.geometry.index.array instanceof Uint16Array);
  const g=mesh.geometry,{position,kind,crown}=g.attributes;
  assert(g.index.array.every(i=>i<position.count));
  const waters=new Set(),hulls=new Set();
  let mountain=false;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i),y=position.getY(i),k=kind.getX(i);
    assert(Number.isFinite(x+y+z));
    if(Math.abs(x)<=33&&z>=-13&&z<=29)assert(k===0&&y<-1.41);
    if(k===6)waters.add(Math.sign(x)+','+Math.sign(z));
    if(k===5)hulls.add(crown.getX(i));
    if(y>13&&k===0)mountain=true;
  }
  assert.equal(mountain,!coast);
  if(coast){
    assert.equal(waters.size,4,'water must cover all four corners');
    assert(hulls.size>=10,'sails and liners keep a shared phase per hull');
  }else{
    assert.equal(waters.size,0);
    const field=mesh.material.uniforms.grove.value.image.data;
    assert(field.some((v,i)=>i%4===2&&v>132),'a winding trail connects the hamlets');
  }
}
checkBackdrop(horizon,false);
let freed=0;
horizon.material.uniforms.grove.value.addEventListener('dispose',()=>freed++);
room.setLayout(H.fresh('dog'));
assert.equal(freed,1);
checkBackdrop(room.room.base.getObjectByName('Cliffside and beacons'),true);
// A short pinch from either landing must already show a complete roof.
// Check projection on both finished buildings, including portrait phones.
const vertex=new T.Vector3(),projection=new T.Matrix4();
let views=0;
for(const kind of ['cat','dog']){
  const furnished=H.fresh(kind);
  furnished.plan=H.blueprint.preset(kind);
  room.setLayout(furnished);
  globalThis.document={body:{dataset:{}}};
  const exterior=()=>{
    assert(room.exterior&&u.unfold.value>.99&&room.room.loft.visible);
    scene.updateMatrixWorld(true);
    let left=1,right=-1,top=-1,bottom=1;
    for(const mesh of room.room.shell.group.children){
      const attr=mesh.geometry.attributes.position;
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
      for(let i=0;i<attr.count;i++){
        vertex.fromBufferAttribute(attr,i).applyMatrix4(projection);
        left=Math.min(left,vertex.x);right=Math.max(right,vertex.x);
        bottom=Math.min(bottom,vertex.y);top=Math.max(top,vertex.y);
      }
    }
    assert(Math.max(-left,right,-bottom,top)<.96,'chimney, ridge, ears and porch in frame');
    assert(right-left>(camera.aspect<.7?1.48:.66),'the house should not become a speck');
    views++;
  };
  for(const [w,h] of [[844,390],[390,844],[1080,720]]){
    globalThis.innerWidth=w;globalThis.innerHeight=h;
    camera.aspect=w/h;camera.updateProjectionMatrix();
    room.reset();frame(65);
    assert(room.browseFloor(1));
    frame(80);assert(!room.exterior);
    view.zoom*=1.26;frame(80);exterior();
    assert(room.browseFloor(0));
    frame(80);assert(!room.exterior);
    view.zoom*=1.26;frame(80);exterior();
    room.reset();options.focus=true;frame(80);exterior();
    options.focus=false;
  }
  delete globalThis.document;
}
console.log('Full exterior at a short pull-back and map entry:',views,'two-storey facade projections passed.');
for(const pet of [host,a,b]){pet.node.removeFromParent();disposePet(pet.pet);}
room.dispose();
assert.equal(scene.children.length,0);
console.log('Forest, coast, multi-pet contact, stable sun, zoom, free camera and overlay restoration passed.');
