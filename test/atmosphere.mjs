import assert from 'node:assert/strict';
import { Atmosphere } from '../renderer/atmosphere.js';
import { visitors, invitedVisitor } from '../renderer/visitors.js';
import { Scene, PerspectiveCamera, Group } from '../renderer/three.js';
import core from '../shared/petCore.js';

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
for (let i=0;i<4;i++) {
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
assert.equal(invitedVisitor('小鸟'),'bird');
assert.equal(invitedVisitor('来一架飞碟'),'ufo');
assert.equal(invitedVisitor('我看到的这只小鸟是什么品种？'),undefined);
effects.update(cam,{...actor,action:'stalk',motionU:0.41},{scenery:false});
assert.equal(actor.rig.root.children.length,1);
effects.update(cam,actor);
assert.equal(actor.rig.root.children.length,0);
effects.clear();
console.log('Scenery: six adoption sets, bounded bursts, quiet poses, visitor rotation and gaze, cleanup and light target passed.');
