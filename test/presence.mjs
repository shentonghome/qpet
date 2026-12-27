import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import playback from '../main/playback.js';
import {HappyTail} from '../renderer/happyTail.js';
import {Listening,listeningPose} from '../renderer/listening.js';
import {CursorVisit,decideVisit} from '../renderer/cursorVisit.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import {PerspectiveCamera, Vector3} from '../renderer/three.js';
import {framePet} from '../renderer/framing.js';

const player={getAppMetrics:()=>[{pid:9},{pid:44},{pid:9}]};
assert.deepEqual(playback.exclusions(player).split(',').map(Number),[...new Set([process.pid,9,44])]);
assert.equal(playback.exclusions({getAppMetrics:()=>[{pid:0}]}),'');
const listen=new Listening(()=>.28);
const dummy={rig:{S:{dog:false}},action:'sit',now:4,mods:{}};
for(const t of [0,4000,8000])listen.receive({players:1},true,t);
assert.equal(listen.tick(dummy,true,false,8200),false);
listen.receive({active:true},false,12000);
listen.receive({active:false},false,16000);
assert.equal(listen.tick(dummy,true,false,16200),false);
for(const t of [20000,24000,28000])listen.receive({players:2},true,t);
assert.ok(listen.tick(dummy,true,true,28001));
assert.equal(dummy.heardMusic,undefined);
assert.ok(listen.tick(dummy,true,false,28500));
assert.equal(dummy.heardMusic,4);
dummy.now=5;
const head={earL:0,earR:0,gazeX:0,tilt:0};
listeningPose(dummy,head);
assert.ok(Math.abs(head.tilt)>.01 && Math.abs(head.earL-head.earR)>.12);
listeningPose(dummy,{...head,sleep:1});
listen.receive({active:false},false,32000);
assert.ok(listen.tick(dummy,true,false,39000));
assert.ok(!listen.tick(dummy,true,false,41000));
assert.equal(dummy.heardMusic,4);
for(const t of [44000,48000,52000])listen.receive({active:true},false,t);
assert.ok(!listen.tick(dummy,false,false,52010));
assert.ok(!listen.tick(dummy,true,false,52012));

// Floating windows poll every ten seconds. Waiting for the next anonymous
// report must never be reported as an actual listening session.
const overlay=new Listening(()=>.28);
overlay.surface(true,0);
assert.equal(overlay.tick(dummy,true,false,80),false);
assert.equal(overlay.pending,true);
overlay.receive({players:-1},false,120);
assert.equal(overlay.pending,true);
for(const t of [400,11000,21500]){
  overlay.receive({players:1},false,t);
  assert.equal(overlay.tick(dummy,true,true,t+30),t===21500);
  assert.equal(overlay.pending,t!==21500);
}
overlay.receive({players:0},false,22100);
assert.ok(!overlay.tick(dummy,true,true,22101)&&!overlay.pending);
overlay.surface(false,22200);
overlay.surface(true,26000);
overlay.surface(true,37900);
assert.equal(overlay.pending,true);
assert.equal(overlay.tick(dummy,true,true,38510),false);
assert.equal(overlay.pending,false);
overlay.receive({players:1},true,39100);
assert.equal(overlay.pending,false);
for(const t of [40000,50500,60900])overlay.receive({players:2},true,t);
assert.equal(overlay.tick(dummy,true,true,61000),true);
assert.equal(overlay.tick(dummy,true,true,73500),false);
assert.equal(overlay.pending,false);

const state=core.createState('siamese');
const point={x:.15,y:-.28};
state.stats.energy=82;state.stats.mood=90;
assert.equal(decideVisit({...state,sleeping:true},point),null);
assert.equal(decideVisit({...state,sick:true},point),null);
assert.equal(decideVisit(state,point,()=>.95),null);
for(const [kind,roll] of [['chin',.29],['rub',.65],['sniff',.93]]){
  const rolls=[.1,.26,roll];
  assert.equal(decideVisit(state,point,()=>rolls.shift()),kind);
}
assert.equal(decideVisit(state,{x:0,y:.85},()=>.2),'glance');
const changes=[],visit=new CursorVisit(on=>changes.push(on),()=>.23);
const actor={action:'loaf'};
visit.move(.1,-.2,true,0);
visit.tick(actor,state,3,1/30,false,()=>true);
assert.equal(visit.current,null);
visit.tick(actor,state,4,1/30,false,()=>true);
assert.equal(visit.current.kind,'chin');
visit.move(.17,-.2,true,4.1);
visit.tick(actor,state,4.11,1/30,false,()=>true);
assert.ok(visit.current.eyeX>visit.current.hx);
visit.move(-.8,-.2,false,4.2);
for(let i=0;i<36;i++)visit.tick(actor,state,4.2+i/30,1/30,false,()=>true);
assert.deepEqual(changes,[true,false]);
visit.move(.1,-.2,true,6);
visit.tick(actor,state,12,1/30,false,()=>true);
assert.equal(visit.current,null);

for(const dog of [false,true]){
  const tail=new HappyTail();
  function sample(n,blocked=false){
    let p;
    for(let i=0;i<n;i++){
      p={wag:0,tailLift:0};
      tail.update(p,1/60,dog,92,blocked);
      assert.ok(Math.abs(p.wag)<=1.26 && p.tailLift<=.49);
    }
    return p;
  }
  sample(100);
  tail.stroke({style:'pleased'});
  sample(40);
  const start=tail.joy;
  for(let n=0;n<4;n++){tail.stroke({style:'pleased',hipPat:!dog});sample(16);}
  const p=sample(2);
  assert.ok(tail.joy>start+.29);
  if(!dog)assert.ok(p.tipCurl>.9 && p.happyLift>.62 && p.rumpLift>.35);
  sample(2400);
  assert.ok(tail.joy<start);
  tail.stroke({style:'dislike'});
  assert.equal(tail.heat,0);
  tail.stroke({style:'delighted'});
  sample(20,true);
  assert.equal(tail.heat,0);
}

// Project the actual muzzle point, not the visual centre of the pet window.
let maxDelta=0;
for(const {id} of core.BREEDS){
  const pet=buildPet(id);
  try{
    const {rig}=pet;
    const camera=new PerspectiveCamera(26,240/350,.1,80);
    const lens={tx:0,ty:0,tz:0,phi:0,theta:0,dist:0};
    let time=1;
    const a=new PetAnimator(rig,pet,()=>time);
    a.play('sit',10000,'sit',{mode:'hold'});
    a.cursorVisit={...point,kind:'chin',hx:point.x,hy:point.y,eyeX:point.x,eyeY:point.y,side:1,weight:1};
    for(let i=0;i<=37;i++){
      a.cursorVisit.time=i*.1;
      time+=.1;
      a.update(.1);
      rig.root.updateMatrixWorld(true);
      framePet(camera,a,.1,lens);
      camera.updateMatrixWorld(true);
      assert.ok(Number.isFinite(a.lastPose.gazeX)&&Math.abs(a.lastPose.tilt)<.4,id);
    }
    const at=rig.head.localToWorld(rig.face.noseTip.clone().add(new Vector3(0,-.38,-.177))).project(camera);
    const error=Math.hypot(at.x-point.x,at.y-(point.y+.013));
    assert.ok(error<.085,id+' chin error '+error);
    maxDelta=Math.max(maxDelta,error);
  }finally{disposePet(pet);}
}
console.log('Presence: media debounce, tails, cursor cooldown and all 15 real rigs. Maximum chin error (NDC)',maxDelta.toFixed(5));
