// Exercise the saved trend clock independently of birthdays and lighting.
import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import {Scene,PerspectiveCamera,Vector3} from '../renderer/three.js';
import {framePet} from '../renderer/framing.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import {QuiltFit} from '../renderer/quiltFit.js';

const hour=3600000,day=hour*24,now=Date.now();
const old=core.createState('siamese');
delete old.life.body;
const neutral=core.physique(core.sanitizeState(old));
assert.deepEqual(neutral,{condition:'fit',conditionPct:50,coat:'classic',coatPct:50,season:'normal'});
old.life.body={condition:-Infinity,winter:'1',hours:Infinity,day:9};
assert.deepEqual(core.physique(core.sanitizeState(old)),neutral);
const recent=core.createState('siamese');
for(let i=1;i<=64;i++){
  recent.stats.fullness=100;
  recent.life.lastCare.feed=now+1000*i;
  recent.roomC=10;
  core.applyDecay(recent,now+1000*i);
}
assert.deepEqual(core.physique(recent),neutral);
core.applyDecay(recent,now+day*10);
assert.deepEqual(core.physique(recent),neutral);
function study({breed='siamese',room=23,temp=23,fullness=71,rest=false,blanket=false,active=false,
  garden=false,world=true,open=false,fire=false,preview=false,interval=1/6,days=9}={}){
  const s=core.createState(breed),clock=now-days*day;
  s.lastTick=clock;
  s.life.met=clock;
  delete s.life.body;
  const before=core.lifeSummary(s,now).size;
  for(let i=1;i<=Math.round(days*24/interval);i++){
    const t=clock+Math.round(i*interval*hour);
    Object.assign(s.stats,{fullness,hydration:80,health:94,hygiene:90,energy:84});
    s.sick=false;s.sleeping=rest;s.blanket=blanket;
    s.activity=active?'run':rest?'sleep':'idle';
    s.roomC=room;
    core.applyDecay(s,t,{world,tempC:temp,at:{x:0,z:garden?8:-4},open,fire,preview});
  }
  const result=core.physique(s);
  assert.equal(core.lifeSummary(s,now).size,before);
  assert.deepEqual(core.lifeSummary(s,now).physique,result);
  assert.deepEqual(core.physique(core.sanitizeState(JSON.parse(JSON.stringify(s)))),result);
  assert(!/location|roomC|tempC|weather|breed|name|goal|activity/.test(JSON.stringify(result)));
  return result;
}
const slim=study({active:true,fullness:53,room:31});
const plush=study({fullness:97,room:14});
assert.equal(slim.condition,'lean');assert.equal(slim.coat,'soft');
assert.equal(plush.condition,'round');assert.equal(plush.coat,'deep');
assert.deepEqual(study({}),neutral);
assert(study({room:18,rest:true,blanket:true}).coatPct<study({room:18,rest:true}).coatPct);
assert(study({room:19,fire:true}).coatPct<study({room:19}).coatPct);
assert(study({open:true,temp:-5}).coatPct>50);
assert(study({garden:true,temp:-10}).coatPct>75);
assert.deepEqual(study({garden:true,temp:-10,preview:true}),neutral);
assert.deepEqual(study({world:false,garden:true,temp:-10}),neutral);
assert(study({fullness:96,days:1}).conditionPct<=62);
assert(study({active:true}).conditionPct<study({rest:true}).conditionPct);
const a=study({fullness:93,room:29,interval:.2}),b=study({fullness:93,room:29,interval:.05});
assert(Math.abs(a.conditionPct-b.conditionPct)<=1&&Math.abs(a.coatPct-b.coatPct)<=1);

let states=0,lenses=0,seed=1706;
Math.random=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
const views=[[0,0],[1.57,.08],[-1.57,.15],[Math.PI,.14],[-.64,1.03]];
for(const {id} of core.BREEDS){
  const pet=buildPet(id,.014),{rig}=pet;
  const scene=new Scene();scene.add(pet.group);
  const clock={t:0},actor=new PetAnimator(rig,pet,()=>clock.t);
  const s=core.createState(id);
  const age=core.lifeSummary(s,now).size;
  for(const pole of [-1,1]){
    s.life.body={...s.life.body,condition:pole,winter:pole};
    actor.setModifiers(s,core.lifeSummary(s,now),{awake:1});
    assert.equal(rig.root.scale.x,age);
    assert.equal(rig.brush.season.value.y,id==='siamese'?pole:0);
    assert.equal(rig.brush.season.value.x,pole);
    for(const action of ['stand','sit','lie','sleep','run','paws_sleep','belly_sun','loaf']){
      if(!actor.moves.actions[action])continue;
      actor.play(action,4500,'',{mode:'hold'});
      for(let i=0;i<24;i++){clock.t+=.07;actor.update(.07);}
      const {head,torso,ribbon}=rig;
      assert(Math.abs(head.scale.x/rig.S.head[0]-1)<.033);
      const sections=torso.material.uniforms.sections.value;
      for(const q of sections)assert(q.x>.69&&q.x<1.96&&q.y>.67&&q.y<1.95);
      assert(ribbon.scale.x>.68&&ribbon.scale.x<1.37,id+' '+action+' collar');
      if(action==='sleep'){
        const fit=new QuiltFit();fit.update(rig);
        assert(fit.heights.every(Number.isFinite));
        assert(Math.max(...fit.heights)>1);
      }
      for(const [orbitYaw,orbitPitch] of views){
        const cam=new PerspectiveCamera(26,390/844,.1,80);
        framePet(cam,actor,.05,{orbitYaw,orbitPitch});
        cam.updateMatrixWorld(true);
        const p=head.getWorldPosition(new Vector3()).project(cam);
        assert(Math.abs(p.x)<.91&&Math.abs(p.y)<.94&&p.z>0&&p.z<1,id+' '+action+' clipping '+JSON.stringify(p));
        lenses++;
      }
      states++;
    }
  }
  disposePet(pet);
}
console.log('Physique: '+states+' extreme body poses and '+lenses+' views across all breeds, long-term feeding, climate, preview isolation and legacy saves');
