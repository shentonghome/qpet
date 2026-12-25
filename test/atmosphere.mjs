import assert from 'node:assert/strict';
import { Atmosphere } from '../renderer/atmosphere.js';
import { visitors, invitedVisitor } from '../renderer/visitors.js';
import { watchWindow } from '../renderer/windowWatch.js';
import { renderFlight, flightAt, touchdown } from '../renderer/flight.js';
import { Scene, PerspectiveCamera, Group } from '../renderer/three.js';
import platform from '../shared/platform.js';
import core from '../shared/petCore.js';

assert.deepEqual(new Set(visitors),new Set(Object.keys(platform.guests)));
const scene = new Scene();
const cam = new PerspectiveCamera(26,0.7,0.1,80);
cam.position.set(3,3,12);
cam.lookAt(0,2,0);
let now = 0;
const env = {visitors:true, scenery:true};
const effects = new Atmosphere(scene, () => now, () => 0.11);
let calls = 0;
const actor = {
  rig:{root:new Group()}, action:'idle',
  triggerNotice(x,y) {
    assert.ok(Math.abs(x)<=1 && Math.abs(y)<=1);
    calls++;
  }
};
for (const {id} of core.BREEDS) {
  effects.welcome(id);
  assert.equal(scene.children.length,1);
  effects.update(cam,actor);
  const e = effects.layer;
  e.updateMatrixWorld(true);
  e.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
  assert.ok(e.children.length >= 12);
}
effects.clear();
for (const id of ['idle','daze','loaf','lie','chin_rest','sit','sleep']) {
  assert.ok(!effects.play({actionId:id},'orange',env));
  assert.equal(scene.children.length,0);
}
assert.ok(effects.play({actionId:'sleep',enterSleep:true},'orange',env));
now+=6;
effects.update(cam,{...actor,action:'sleep'});
assert.equal(scene.children.length,0);
now+=60;
const cue = {actionId:'dance',directed:true,dur:6100};
assert.ok(effects.play(cue,'husky',env));
now+=9;
effects.update(cam,actor,env);
assert.equal(scene.children.length,0);
assert.ok(!effects.play(cue,'husky',env));
now+=32;
assert.ok(!effects.play(cue,'husky',env));
assert.ok(effects.play({actionId:'nuzzle',directed:true},'siamese',env));
effects.update(cam,actor,{scenery:false});
assert.equal(scene.children.length,0);
now+=400;
effects.update(cam,actor,{visitors:false});
effects.update(cam,actor,{...env,busy:true});
effects.update(cam,{...actor,action:'sleep'},env);
assert.equal(scene.children.length,0);
const seen = new Set();
for (let i=0;i<visitors.length;i++) {
  effects.update(cam,actor,env);
  const {kind,duration} = effects.feature;
  seen.add(kind);
  const before=calls;
  for(let j=0;j<70;j++) {
    now+=duration/70;
    effects.update(cam,actor,env);
  }
  assert.ok(calls>before);
  now+=1;
  effects.update(cam,actor,env);
  assert.equal(scene.children.length,0);
  now+=800;
}
assert.deepEqual(seen,new Set(visitors));
assert.equal(invitedVisitor('来只蝴蝶'),'butterfly');
assert.equal(invitedVisitor('来一片羽毛'),'feather');
assert.equal(invitedVisitor('来架纸飞机'),'plane');
assert.equal(invitedVisitor('小鸟'),'bird');
assert.equal(invitedVisitor('来一架飞碟'),'ufo');
assert.equal(invitedVisitor('我看到的这只小鸟是什么品种？'),undefined);
for(const text of ['斑鸠','来只朱颈斑鸠','图图，看看窗边的珠颈斑鸠'])assert.equal(invitedVisitor(text),'dove');
assert.equal(invitedVisitor('猫电视'),'goldfish');
assert.equal(invitedVisitor('我想看看斑鸠是什么品种'),undefined);
{
  const room=new Scene(), visitor=new Atmosphere(room,()=>now,()=>.1);
  const tutu={...actor,breed:'siamese'};
  const visit=conditions=>{
    now=visitor.nextVisit+.5;
    visitor.update(cam,tutu,{...env,...conditions});
    const kind=visitor.feature?.kind;
    visitor.clear();
    assert.equal(room.children.length,0);
    return kind;
  };
  assert.equal(visit({busy:true}),undefined);
  assert.equal(visit({visitors:false}),undefined);
  for(const c of [{energy:18},{mood:16},{sick:true}])assert.notEqual(visit(c),'dove');
  assert.deepEqual(Array.from({length:7},()=>visit()==='dove'),[true,false,false,true,false,false,true]);
  tutu.breed='british';
  for(let i=0;i<9;i++)assert.notEqual(visit(),'dove');
  tutu.breed='siamese';
  const pose=()=>{
    const p=new Proxy({},{get:(o,k)=>o[k]??0});
    watchWindow(tutu,p,tutu.moment);
    assert.ok(Object.values(p).every(Number.isFinite));
    return p;
  };
  for(const [width,height] of [[390,825],[570,400]]){
    const canvas={getBoundingClientRect:()=>({width,height,left:6,top:12})};
    visitor.invite('dove');
    const start=now;
    now=start+4;
    visitor.update(cam,tutu,env);
    assert.ok(pose().lie>.9);
    const [{x,y}]=visitor.feature.obj.targets;
    const unit=Math.min(width,height)*.5;
    const tap=()=>visitor.at(6+width*.5+x*unit,12+height*.5-y*unit,canvas,true);
    assert.equal(visitor.at(6,12,canvas,true),false);
    assert.equal(tap(),true);
    assert.equal(tap(),false);
    now+=1.84;
    visitor.update(cam,tutu,env);
    assert.equal(tutu.moment.startled,true);
    assert.equal(tutu.moment.pounce,false);
    const look=pose();
    assert.ok(Math.abs(look.yaw+look.look)<.14&&look.eyes<.9&&!look.jump);
    now=start+visitor.feature.duration+.01;
    visitor.update(cam,tutu,env);
    assert.equal(tutu.moment,null);
    assert.equal(room.children.length,0);
  }
  for(const pounce of [true,false]){
    visitor.invite('dove',false,pounce);
    now+=visitor.feature.obj.takeoff+.31;
    visitor.update(cam,tutu,env);
    assert.equal(pose().jump>0,pounce);
    assert.equal(visitor.feature.obj.targets.length,0);
    visitor.clear();
  }
}
effects.update(cam,{...actor,action:'stalk',motionU:0.41},{scenery:false});
assert.equal(actor.rig.root.children.length,1);
effects.update(cam,actor);
assert.equal(actor.rig.root.children.length,0);
effects.clear();
// Check both a normal finish and an interrupt (e.g. dragging during the beam).
const root=new Group(), kit=new Group();
const shade={material:{uniforms:{alpha:{value:.52}}}};
const rig={root,kit,legs:[],bodyShade:shade};
kit.position.set(.12,0,-.2);
root.position.set(-1,0,.55);
root.rotation.y=.8;
root.scale.setScalar(.92);
root.add(kit);
const saved=[kit.position.clone(),kit.scale.clone(),kit.quaternion.clone()];
function restored(){
  assert.ok([kit.position,kit.scale,kit.quaternion].every((v,i)=>v.equals(saved[i])));
  assert.ok(kit.visible);
  assert.equal(shade.material.uniforms.alpha.value,.52);
}
for(const aspect of [.48,.72,1,1.73]){
  cam.aspect=aspect;cam.updateProjectionMatrix();
  effects.invite('ufo',true);
  const start=now;
  for(const time of [1.2,2.56,3.37,3.8,4.66,5.31,5.68,touchdown,touchdown+.25,8.3]){
    now=start+time;
    effects.update(cam,actor,env);
    const f=effects.feature?.flight;
    renderFlight(rig,cam,f,()=>{
      kit.updateWorldMatrix(true,false);
      assert.ok(kit.matrixWorld.elements.every(Number.isFinite));
      if(time===2.56)assert.ok(kit.scale.x<1&&shade.material.uniforms.alpha.value<.52);
      if(time===3.8||time===4.66)assert.ok(!kit.visible);
      if(time===touchdown||time>=8.2)restored();
    });
    restored();
  }
  assert.ok(!effects.feature);
}
effects.invite('ufo');
now+=2.89;
effects.update(cam,actor,env);
assert.throws(()=>renderFlight(rig,cam,effects.feature.flight,()=>{throw new Error('interrupted')}),/interrupted/);
restored();
effects.update(cam,actor,{...env,busy:true});
assert.equal(effects.flight(actor),null);
assert.equal(flightAt(30),null);
assert.equal(scene.children.length,0);
console.log(`Scenery: ${core.BREEDS.length} adoption sets, bounded bursts, quiet poses, visitor rotation and gaze, cleanup and light target passed.`);
