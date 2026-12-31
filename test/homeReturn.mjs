import assert from 'node:assert/strict';
import {C,H,scene,ticks,dry,wet,rain,snow} from './manorSimulation.mjs';
const {noticeOwner,welcomeChoice}=await import('../mobile/gardenWelcome.js');
const {suspendRoom}=await import('../mobile/roomPosition.js');
const {Vector3}=await import('../renderer/three.js');
const keen=()=>.01;
function arrival(id='siamese',weather=dry){
  const q=scene(id,{...weather,isDay:true},false,false);
  const {state,w}=q;
  Object.assign(state.stats,{energy:88,mood:84,attachment:87});
  w.at={...w.space.anchor({x:0,z:.05}),y:0};
  return q;
}
let ran=0,looked=0;
for(const b of C.BREEDS){
  const q=arrival(b.id),{state,h,w,actor}=q;
  assert.equal(noticeOwner(h,4,keen),undefined);
  const step=noticeOwner(h,5400,keen);
  assert.equal(step,['lazy','tsundere'].includes(state.pet.personality)?'glance':'gate');
  assert.ok(actor.interestCue);
  q.step(.58);
  assert.equal(w.traveled,0);
  if(step==='gate'){
    let top=0;
    while(h.welcome&&h.age<19){
      q.frame();top=Math.max(top,actor.stroll?.run||0);
    }
    assert.ok(top>.76);
    assert.equal(h.welcome,null);
    assert.ok(H.gap(w.at,{x:0,z:5.94})<.08);
    assert.equal(actor.action,b.species==='dog'?'welcome_wag':'rub');
    assert.ok(!q.saved.goal);
    const normal=arrival(b.id);
    normal.h.move(null,{x:0,z:5.94});
    while(normal.w.moving&&normal.h.age<38)normal.frame();
    assert.ok(h.age<normal.h.age*.85,[b.id,h.age,normal.h.age]);
    ran++;
  }else{
    q.step(4);assert.equal(w.traveled,0);looked++;
  }
  assert.equal(noticeOwner(h,9600,keen),undefined);
}
for(const weather of [rain,snow,wet]){
  const q=arrival('golden',weather);
  assert.equal(noticeOwner(q.h,9400,keen),'porch');
  q.step(10);
  assert.ok(H.gap(q.w.at,{x:0,z:3.02})<.1);
  assert.ok(H.canRest(q.layout,q.w.at,q.state.pet,weather));
}
for(const start of [
  q=>q.state.sleeping=true,q=>q.state.sick=true,q=>q.state.doze={},q=>q.state.preferences={quiet:true},
  q=>q.h.supper={busy:true},q=>q.h.company.pair={},q=>q.actor.action='eat',
  q=>q.h.guests={current:true},q=>q.h.calls.pending={},q=>q.h.world.homecoming={},
  q=>q.h.effect={script:true},q=>q.h.layout.moveIn=true,q=>q.h.tools.open=true,
  q=>q.state.behavior={source:'llm',endsAt:Date.now()+1000}
]){
  const q=arrival();
  start(q);
  assert.equal(noticeOwner(q.h,15000,keen),undefined,String(start));
  assert.deepEqual(q.actions,[]);
}
{
  const q=arrival(),{w,h,state}=q;
  assert.equal(welcomeChoice(h,56,keen),'glance');
  state.stats.energy=34;
  assert.equal(welcomeChoice(h,9000,keen),'glance');
  state.stats.energy=89;state.stats.attachment=0;
  assert.equal(welcomeChoice(h,110,()=>.74),'glance');
  state.stats.attachment=100;
  assert.equal(welcomeChoice(h,110,()=>.74),'gate');
  w.space.route=()=>null;
  assert.equal(noticeOwner(h,9000,keen),'glance');
}
{
  const q=arrival();
  noticeOwner(q.h,18000,keen);
  q.step(1.5);
  q.weather=rain;
  q.step(.2);
  assert.ok(!q.h.welcome&&!q.w.moving);
  assert.ok(!H.outside(q.w.at));
}
{
  const q=arrival(),{h,w}=q;
  suspendRoom(h);
  h.pausedRecord.savedAt-=3600000;
  q.step(2);
  assert.ok(h.welcome&&w.traveled>0);
  suspendRoom(h);
  const last={...w.at};
  q.step(1.1);
  assert.ok(!h.welcome&&!w.moving);
  assert.ok(H.gap(last,w.at)<.01);
}
{
  const q=arrival(),{h,w}=q;
  noticeOwner(h,18800,keen);
  q.step(2.2);
  const target={x:.44,z:2.8};
  assert.ok(h.invite(null,target));
  q.step(8);
  assert.ok(!h.welcome&&H.gap(w.at,target)<.09);
}
{
  const q=arrival(),{h,w}=q;
  const inert=()=>{};
  const node={classList:{toggle:inert},setAttribute:inert};
  document.body=node;
  Object.assign(h,{root:{...node,querySelector:()=>node},pouch:node,worldBag:{...node},
    navigator:{mode:inert,follow:inert,turning:true},fixtures:{hide:inert},
    tools:{focus:inert},shedRoom:inert});
  h.game.finish=h.life.reset=inert;
  const view={zoom:1.06,orbitYaw:.83,orbitPitch:.05};
  Object.assign(h.world,{offset:new Vector3(.17,0,-.13),free:true,view:{...view},deck:0,
    fixed:{pivot:new Vector3(-.47,0,3.38)},hide:inert,setLayout:inert,
    reset(){this.free=false;this.fixed=null;this.offset.set(0,0,0);this.view={zoom:1};}});
  const last={...w.at};
  h.setMode(false);
  assert.equal(h.worldBag.hidden,true);
  h.setMode(true);
  assert.equal(h.worldBag.hidden,false);
  q.step(.8);
  assert.ok(!h.welcome&&H.gap(last,w.at)<.01);
  assert.deepEqual(h.world.view,view);
  assert.ok(h.world.free&&h.world.fixed.pivot.z===3.38);
}
console.log('Home return: '+ran+' approach, '+looked+' stay, weather, cancelled greetings, busy and frozen states, rapid camera re-entry. '+ticks+' route frames.');
