import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import * as T from '../renderer/three.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import {mirrorCamera} from '../mobile/reflection.js';

globalThis.QPetHabitat=H;
const {HomeView}=await import('../mobile/homeView.js');
const {sunlightLevel}=await import('../mobile/sunshafts.js');
const P=(x,y,z)=>new T.Vector3(x,y,z);
const near=(a,b,error=1e-5)=>assert(Math.abs(a-b)<error,a+' != '+b);
const scene=new T.Scene(),view={zoom:1},camera=new T.PerspectiveCamera(26,1.55,.1,300);
const layout=H.fresh('cat');
const home=new HomeView(scene,layout,view);
const pet=buildPet('siamese',.076),actor=new PetAnimator(pet.rig,pet,()=>0);
actor.play('sit',20000,'',{mode:'hold'});actor.update(.032);
scene.add(pet.group);
const walk={at:{x:5,z:-3.1,y:0},sequence:[],heading:0};
const u=home.mats.china.uniforms;
const sun=home.sunlight,echo=sun.mirror,veil=home.cutaway;
const sky={season:'summer',hour:12,condition:'sunny',cloud:2,isDay:true};
const options={weather:sky,quality:'ultra'};
globalThis.innerWidth=930;globalThis.innerHeight=600;
function place(layout){
  delete globalThis.document;
  home.setLayout(layout);
  globalThis.document={body:{dataset:{}}};
}
function frame(x=5,ground=0,z=-3.1,yaw=0,pitch=.32,distance=4.4){
  home.eye=null;home.free=true;home.offset.set(0,0,0);
  const pivot=P(x,ground+.42,z);
  home.fixed={pivot,distance,pitch,yaw,deck:ground?1:0,wide:140,near:1.2,locked:true,zoom:1};
  home.update(camera,actor,walk,1/60,options);
  scene.updateMatrixWorld(true);
}
let target=null,alpha=.61,colour=new T.Color(0x345678);
const draws=[];
const renderer={
  isWebGLRenderer:true,capabilities:{isWebGL2:true},
  setRenderTarget:t=>target=t,getRenderTarget:()=>target,
  setClearColor:(c,a)=>{colour.set(c);alpha=a;},
  getClearColor:out=>out.copy(colour),getClearAlpha:()=>alpha,
  render:(scene,cam)=>{scene.updateMatrixWorld(true);draws.push({scene,cam,target});}
};
function render(){
  sun.capture(renderer,home);
  assert.equal(target,null);near(alpha,.61);assert.equal(colour.getHex(),0x345678);
}

place(layout);frame();render();
assert(!home.room.neighbour);
assert(home.beams.visible&&home.beams.children.length===2);
assert(home.beams.children.some(c=>c.isPoints&&c.visible));
assert(sunlightLevel(.95,.71,5)<sunlightLevel(.95,.71,32));
assert(sun.camera.layers.isEnabled(29)&&echo.camera.layers.isEnabled(29)&&home.silvering.cam.layers.isEnabled(29));
assert.equal(draws.filter(q=>q.cam===sun.camera).length,1);
const lamps=draws.filter(q=>q.cam===sun.lamp).length;
assert(lamps===u.emitters.value.filter(e=>e.y>0).length&&lamps>0&&u.lampDepth.value);
assert.equal(draws.filter(q=>q.scene===veil.scene).length,1);
assert.equal(draws.filter(q=>q.scene===echo.scene).length,1);
assert(veil.rows.size&&veil.screen.visible);
assert(veil.veil.depthTest&&veil.veil.depthWrite&&!veil.veil.transparent);
assert([...veil.rows].every(([obj,row])=>row.copy.geometry===obj.geometry&&obj.visible));
assert([...home.furniture.values()].every(o=>o.visible));
assert([...home.room.partitions,...home.room.frames.map(r=>r.obj)].every(o=>o.visible&&o.scale.y===1));
assert(u.echoMap.value&&u.echoInfo.value.w>.99&&u.echoInfo.value.z===0);
assert([...echo.pets.values()].some(rows=>rows.some(row=>row.sampled&&row.mesh.visible)));
const depth=u.sunDepth.value,oldMap=u.echoMap.value,stage=echo.stage;
for(const x of [-10.85,10.85])for(const z of [-10.12,26.91])for(const y of [-1.52,5.84]){
  const p=P(x,y,z).applyMatrix4(u.toSun.value);
  assert(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1);
}
for(let i=0;i<24;i++){
  frame(5,0,-3.1,i*Math.PI/12,.16+i*.044);render();
  assert.equal(u.sunDepth.value,depth);
  assert.equal(u.echoMap.value,oldMap);
  assert.equal(u.echoInfo.value.w,1);
}
assert.equal(draws.filter(q=>q.cam===sun.camera).length,1,'an orbit does not move a shadow');
assert.equal(draws.filter(q=>q.cam===sun.lamp).length,lamps);
options.otherHome={kind:'dog'};
frame();render();
assert.equal(home.room.neighbour.name,'Distant paw lodge');
assert.equal(home.room.neighbour.children.length,1);
const neighbour=home.room.neighbour;
let freed=0;
neighbour.children[0].geometry.addEventListener('dispose',()=>freed++);
frame();assert.equal(home.room.neighbour,neighbour);
options.otherHome={kind:'dog',plan:{style:'cat',stairs:{}}};
frame();assert.equal(freed,1);assert.equal(home.room.neighbour.name,'Distant moon house');
options.otherHome={kind:'cat'};frame();assert(!home.room.neighbour);
// A running camera eases into bad weather. Later independent snapshots
// reset eye and test a cold start at a given clock time.
sky.condition='rain';
const beforeRain=home.day.sun;
home.update(camera,actor,walk,1/60,options);
assert.ok(home.day.sun<beforeRain&&home.day.sun>beforeRain-.04);
for(let i=0;i<210;i++)home.update(camera,actor,walk,1/60,options);
assert.ok(!home.beams.visible&&Math.abs(home.day.sun-.34)<.001);
frame();render();assert(!home.beams.visible);
sky.condition='';sky.isDay=false;frame();render();assert(!home.beams.visible);
sky.isDay=true;sky.hour=16.45;frame();render();assert(home.beams.visible);
options.quality='battery';frame();render();
assert.equal(u.echoInfo.value.w,0);assert(!home.beams.visible);assert.equal(echo.rt,null);
assert.equal(sun.local,null);assert.equal(u.lampDepth.value,null);
options.quality='fine';frame();render();
assert(u.echoInfo.value.w>0&&u.echoMap.value);
assert(u.lampDepth.value&&u.lampInfo.value.w>0);
options.solidView=true;frame();render();
assert(!veil.screen.visible&&!veil.rows.size);
assert(home.room.shell.group.visible&&u.unfold.value===1);
assert(home.room.shell.group.children.every(part=>!part.userData.closedFacade||!part.visible));
assert([...home.furniture.values()].every(o=>o.visible));
options.solidView=false;frame();render();assert(!home.room.shell.group.visible);
const plan=H.blueprint.preset('cat');
plan.stairs={x:0,z:-3,q:0};plan.decks[1].tiles=plan.decks[0].tiles;
const upstairs={...layout,plan,items:[...layout.items,{...layout.items.find(o=>o.type==='sofa'),deck:1,id:9876}]};
place(upstairs);
walk.at.deck=1;walk.at.y=3;
frame(5,3,-3.1);render();
assert.equal(u.gridPitch.value,.4);
assert.notEqual(echo.stage,stage);
assert(home.room.loft.visible&&home.furniture.get(9876).visible);
assert(home.beams.children.length===4&&home.beams.children.every(o=>o.visible));
assert.equal(u.echoInfo.value.z,3);
home.floorChoice=0;frame();render();
assert(!home.room.loft.visible&&!home.furniture.get(9876).visible);
assert(!home.beams.children.filter(o=>o.userData.upper).some(o=>o.visible));
assert.equal(u.echoInfo.value.z,0);
options.solidView=true;frame(5,3,-3.1);render();
assert(home.room.loft.visible&&home.furniture.get(9876).visible);
assert.equal(u.echoInfo.value.z,3);
assert(!veil.screen.visible&&!veil.rows.size);
home.hide();home.unload();
assert.equal(sun.target,null);assert.equal(echo.rt,null);assert.equal(veil.rt,null);
assert.equal(sun.local,null);assert.equal(u.lampDepth.value,null);
assert(!echo.pets.size&&!echo.scene.children.length&&!veil.scene.children.length);
assert.equal(u.echoMap.value,null);assert.equal(u.sunDepth.value,null);
home.dispose();pet.group.removeFromParent();disposePet(pet);
assert.equal(scene.children.length,0);

// Test reflected rays in metre coordinates independently of rendering.
// A point, its floor intersection and the mirrored eye must be collinear.
const mirror=new T.PerspectiveCamera();
for(const base of [0,3])for(const angle of [.062,.52,1.31]){
  const eye=P(2.4,base+5*Math.sin(angle),5*Math.cos(angle));
  const pet=P(.2,base+.57,-.4);
  camera.position.copy(eye);camera.lookAt(P(0,base,0));camera.updateMatrixWorld(true);
  mirrorCamera(mirror,camera,eye,base);
  near(mirror.position.y,2*base-eye.y);
  const fraction=(base-mirror.position.y)/(pet.y-mirror.position.y);
  const floor=mirror.position.clone().lerp(pet,fraction),a=pet.clone().project(mirror),b=floor.project(mirror);
  near(a.x,b.x);near(a.y,b.y);
}
console.log('Window light, contact layers, courtyard coverage, reflected pet, dual floors and neighbouring homes passed.');
