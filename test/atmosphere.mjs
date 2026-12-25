import assert from 'node:assert/strict';
import { Atmosphere } from '../renderer/atmosphere.js';
import { visitors, invitedVisitor } from '../renderer/visitors.js';
import { watchWindow } from '../renderer/windowWatch.js';
import { renderFlight, flightAt, touchdown } from '../renderer/flight.js';
import { Scene, PerspectiveCamera, Group, Vector3 } from '../renderer/three.js';
import platform from '../shared/platform.js';
import core from '../shared/petCore.js';
import calendar from '../shared/calendar.js';
import celebrations from './celebrations.cjs';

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
{
  const events=['petBirthday','ownerBirthday','togetherBirthday',...Object.keys(calendar.festivals)];
  const screen=new Vector3(), room=new Scene();
  const display=new Atmosphere(room,()=>now,()=>.99);
  const camera=cam.clone();
  camera.updateMatrixWorld();
  let count=0;
  // Exercise every breed and theme while alternating between phone, desktop
  // and tablet layouts. Contextual keepsakes may bypass random scene cooldowns.
  for(const {id:breed} of core.BREEDS){
    const cues=celebrations(breed);
    for(const id of events){
      const payload=cues[id],info=breed+' '+id;
      assert.equal(payload?.occasion.id,id,info);
      assert.ok(core.ACTIONS[payload.actionId],info);
      assert.equal(display.play(payload,breed,{scenery:false}),false,info);
      assert.ok(display.play(payload,breed,env),info);
      const {kind,start,duration}=display.feature;
      assert.equal(kind,'occasion',info);
      assert.ok(duration<=6.4,info);
      camera.aspect=[.48,.7,1,1.73][count++%4];
      camera.updateProjectionMatrix();
      for(const u of [.1,.36,.81]){
        now=start+u*duration;
        display.update(camera,actor,env);
        const layer=display.layer;
        assert.ok(layer.visible && layer.children.length>=3,info);
        layer.updateMatrixWorld(true);
        layer.traverse(o=>{
          if(!o.isMesh)return;
          assert.ok(o.matrixWorld.elements.every(Number.isFinite),info);
          screen.setFromMatrixPosition(o.matrixWorld).project(camera);
          assert.ok(Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))<=1,info+' outside frame');
        });
      }
      now=start+duration+.01;
      display.update(camera,actor,env);
      assert.equal(room.children.length,0,info);
    }
  }
  for(const extra of [{mods:{sleeping:true}},{vitals:{quiet:true}}]){
    display.play(celebrations('siamese').petBirthday,'siamese',env);
    display.update(camera,{...actor,...extra},env);
    assert.equal(room.children.length,0);
  }
  console.log('Celebration staging and cleanup:',count,'breed/occasion pairs.');
}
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
  const advance=(seconds,ready,away=false)=>{
    now+=seconds;
    visitor.update(cam,tutu,{...env,surprisesReady:ready,away});
    return visitor.feature?.kind;
  };
  const first=visitor.nextVisit;
  assert.equal(advance(.5,false,true),undefined);
  assert.equal(advance(.5,true),undefined);
  assert.equal(visitor.nextVisit,first,'a short absence did not reset the cooldown');
  now=first;
  assert.equal(advance(2,false),undefined);
  assert.equal(advance(600,true,true),undefined);
  assert.equal(visitor.nextVisit,first);
  assert.equal(visitor.beforeDove,0,'did not spend a visit while away');
  assert.equal(advance(.1,true),undefined);
  assert.equal(advance(3.9,true),undefined);
  visitor.play(celebrations('siamese').petBirthday,'siamese',env);
  assert.equal(advance(.2,true),'occasion');
  assert.equal(advance(8,true),undefined);
  assert.equal(advance(12,true),undefined);
  assert.equal(advance(26,true),'dove','pending guest came after greeting cooldown');
  const original=visitor.feature;
  assert.equal(advance(1,false),'dove','typing does not remove a guest');
  assert.equal(advance(.1,true),'dove');
  assert.equal(visitor.feature,original,'activity did not replay the scene');
  assert.equal(advance(.1,false,true),undefined);
  assert.equal(room.children.length,0);
  assert.equal(tutu.moment,null);
  assert.ok(visitor.invite('dove',true));
  assert.equal(advance(1,false,true),'dove','explicit invitation bypasses passive presence');
  visitor.clear();
  assert.ok(visitor.play(celebrations('siamese').spring,'siamese',env,true));
  assert.equal(advance(1,false,true),'occasion','debug preview bypasses passive presence');
  visitor.clear();
  assert.ok(visitor.play(celebrations('siamese').moon,'siamese',env));
  assert.equal(advance(.5,false),'occasion');
  assert.equal(advance(.1,false,true),undefined);
  assert.equal(room.children.length,0);
  advance(.1,true);
  visitor.suspend();
  assert.equal(advance(900,true),undefined);
  assert.equal(visitor.nextVisit,now+4,'returning from a hidden tab leaves time for a greeting');
}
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
