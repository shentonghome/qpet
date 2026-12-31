import assert from 'node:assert/strict';
import {C,H,scene,ticks,dry,wet,rain,snow} from './manorSimulation.mjs';
const {suspendRoom}=await import('../mobile/roomPosition.js');
const {refugeFor}=await import('../mobile/refuge.js');

for(const {id} of C.BREEDS){
  for(const climate of [rain,wet,snow]){
    for(const empty of [false,true]){
      const sim=scene(id,climate,empty);
      const {w,h,state,layout}=sim;
      const stamp=JSON.stringify(state);
      assert.ok(!H.canRest(layout,w.at,state.pet,climate));
      if(!empty)assert(H.bedtime(layout,state,w,()=>.62,climate),'a distant indoor bed remains eligible');
      sim.settle();
      assert.ok(!H.outside(w.at));
      assert.equal(state.sleeping,true);
      assert.equal(state.blanket,true);
      assert.equal(sim.actor.action,'sleep');
      assert.equal(stamp,JSON.stringify(state));
      assert.equal(sim.saved.resting,true);
      const traveled=w.traveled;
      sim.weather=dry;sim.step(2.5);sim.weather=rain;sim.step(3.6);
      assert.equal(w.traveled,traveled);
      assert.equal(h.refuge.task,null);
    }
  }
}
{
  const sim=scene('siamese',dry),{w,state,layout}=sim;
  const tent=layout.items.find(f=>f.type==='tent');
  assert.equal(H.comfort(layout,tent,state.pet,rain).shelter,true);
  assert.equal(H.comfort(layout,{x:tent.x,z:tent.z+.95},state.pet,rain).shelter,false);
  assert.equal(H.canRest(layout,{x:0,z:4.06},state.pet,rain),true);
  assert.equal(H.canRest(layout,{x:1.91,z:4.43},state.pet,rain),false);
  assert.equal(H.canRest(layout,{x:0,z:4.7},state.pet,rain),false);
  sim.step(3);
  assert.equal(w.traveled,0);
  sim.weather=rain;
  sim.step(1.6);
  assert.equal(sim.actor.seekingShelter,true);
  sim.settle();
}
{
  const sim=scene('golden',rain,false,false);
  sim.state.doze={start:Date.now()-4600,end:Date.now()+6200};
  sim.step(2);
  sim.state.sleeping=sim.actor.mods.sleeping=true;
  sim.state.doze=null;
  sim.settle();
  assert.equal(sim.actor.action,'sleep');
  assert.ok(!H.outside(sim.w.at));
}
{
  const sim=scene('devon',wet);
  sim.state.sick=true;
  sim.step(2.6);
  suspendRoom(sim.h);
  assert.equal(sim.actor.seekingShelter,false);
  sim.settle();
  assert.ok(!H.outside(sim.w.at));
}
{
  const sim=scene('siamese',rain);
  sim.state.stats.energy=43;
  const p=refugeFor(sim.h,null,sim.state,rain);
  assert.ok(p.item);
  const m=sim.join('golden',{x:1.05,z:6.5});
  assert.ok(sim.c.to(m,null,{item:p.item,use:p.use}));
  const other=refugeFor(sim.h,null,sim.state,rain);
  if(other.item?.id===p.item.id)assert.ok(other.seat&&H.gap(p.seat,other.seat)>.77);
  sim.settle();
  sim.step(16);
  assert.ok(H.canRest(sim.layout,m.at,m.record.pet,rain));
  assert.ok(H.gap(sim.w.at,m.at)>.54);
}
{
  const sim=scene('british',rain);
  const guest=sim.join('husky',{x:2.25,z:8.9});
  sim.step(46);
  assert.ok(!H.outside(sim.w.at));
  assert.ok(!H.outside(guest.at));
  assert.ok(H.gap(guest.at,sim.w.at)>.61);
}
{
  const q=scene('siamese',rain),{h,w,state,actor}=q;
  q.step(2.64);
  assert.ok(w.moving&&actor.seekingShelter);
  Object.assign(state,{sleeping:false,waking:true,blanket:false});
  actor.mods.sleeping=false;
  actor.play('wake');
  q.step(.3);
  assert.ok(!actor.seekingShelter&&!h.refuge.task&&!w.moving&&!h.trip);
  assert.equal(actor.action,'wake');
}
{
  const q=scene('husky',rain),{h,w,state,actor}=q;
  q.step(2.64);
  assert.ok(w.moving&&actor.seekingShelter);
  suspendRoom(h);
  assert.ok(!actor.seekingShelter&&!h.refuge.task&&!h.trip);
  q.weather=dry;
  const p={...w.at};
  q.step(2.3);
  assert.ok(H.gap(w.at,p)<.01);
  assert.ok(state.sleeping&&state.blanket);
}
{
  const q=scene('siamese',rain),{h,w}=q;
  q.state.stats.energy=53;
  h.api.homeMind=()=>true;
  q.state.behavior={source:'llm',action:'sleep',endsAt:Date.now()+60000};
  q.step(1.73);
  assert.ok(w.moving);
  const before=h.refuge.task.plan.item;
  const saved=q.layout.items;
  q.layout.items=saved.filter(x=>x!==before);
  q.settle();
  assert.notEqual(w.perch?.id,before.id);
  assert.ok(!H.outside(w.at));
}
console.log('Refuge: 90 breed/weather/home cases, actual cover, doze, rain mid-nap, sickness, resume and occupied beds, '+ticks+' route frames.');
