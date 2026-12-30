import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import H from '../shared/habitat.js';
Object.assign(globalThis,{QPetCore:core,QPetHabitat:H,window:globalThis,QPetPlatform:{night:()=>false}});
const {Ramble,burstChance}=await import('../mobile/ramble.js');
const {Journey}=await import('../mobile/journey.js');
const snowy={hour:12,tempC:-4,isDay:true,snowRate:.68,ground:{snow:.44},windSpeed:27,fireLit:true};
const rainy={hour:10,tempC:18,isDay:true,rainRate:.76,ground:{wet:.4}};
const spring={hour:12,tempC:19,isDay:true};
const night={hour:23,tempC:10,isDay:false};
const coldBench={x:4,z:9,type:'bench'};
const porch={x:0,z:4};
const half=()=>.5;
function scene(breed='siamese',weather=spring,roll=()=>0){
  const state=core.createState(breed);state.stats.energy=90;state.preferences={quiet:false};state.sleeping=false;
  state.pet.personality='mischievous';state.arrival=null;state.pendingOffer=null;
  const data={state,weather,llm:{busy:false},config:{experience:{}}};
  const layout=H.fresh(core.getBreed(breed).species);layout.moveIn=false;
  const actions=[],trips=[],actor={action:'stand'};
  const h={layout,walk:new Journey(layout,.3),age:12,delay:0,
    api:{homeMind:()=>true,homeMotion:a=>actions.push(a)},
    ui:{snapshot:()=>data,free:()=>true},available:()=>true,calls:{},life:{continueTrip(){},visitWindow(){}},
    reactToOwner(){},move(item,target,done,manual,options){trips.push({item,target,done,manual,options});return true;}};
  const instinct=new Ramble(h,roll);
  return {instinct,h,state,actor,trips,actions,data};
}

for(const {id,species} of core.BREEDS){
  const {instinct,h,state,trips,actions,data,actor}=scene(id);
  const feel=p=>H.comfort(h.layout,p,state.pet,snowy);
  const hearth=h.layout.items.find(f=>f.type==='hearth');
  assert.ok(hearth&&feel(hearth).fire);
  assert.ok(!H.comfort(h.layout,hearth,state.pet,{...snowy,fireLit:false}).fire);
  assert.ok(!feel({...hearth,deck:1}).fire);
  assert.ok(feel(coldBench).frost&&!feel(porch).frost);
  assert.ok(feel(coldBench).damp&&!feel(porch).damp);
  assert.equal(feel(coldBench).hardy,['husky','samoyed'].includes(id));
  assert.ok(H.pause(state,half,night)>H.pause(state,half,spring));
  assert.equal(burstChance(state,night,true)>0,species!=='dog');
  assert.equal(burstChance({...state,sleeping:true},night,true),0);
  assert.equal(burstChance({...state,preferences:{quiet:true}},spring,true),0);
  instinct.throughTray(state,spring);
  instinct.update(actor,.1);
  assert.ok(trips.length===1,id+' should not get stuck waiting for an online provider');
  const choice=trips[0];
  if(species==='cat'){
    assert.equal(instinct.choice,'burst');
    assert.ok(choice.options.swift&&h.walk.space.clear(h.walk.at,choice.target));
    choice.done();
    assert.equal(actions.at(-1),'groom');
    instinct.throughTray(state,spring);assert.ok(!instinct.after);
  }
  instinct.reset();trips.length=0;data.llm.busy=true;
  instinct.update(actor,.3);
  assert.equal(trips.length,0);assert.ok(actor.interestCue);
  data.llm.busy=false;
  data.llm.lastAt=Date.now();h.delay=-.5;instinct.update(actor,.3);
  assert.equal(trips.length,0);
  data.llm.lastAt-=9500;
  state.behavior={source:'llm',endsAt:Date.now()+30000};
  instinct.update(actor,.3);
  assert.equal(trips.length,0);
  state.behavior=null;
  const indoor=h.walk.at;
  h.walk.at=h.layout.items.find(f=>f.type==='bench');
  h.walk.ground=h.walk.space.anchor(h.walk.at);h.walk.perch=h.walk.at;
  h.effect={start:h.age,duration:45,use:'rest'};h.delay=30;h.age++;
  instinct.survey(state,snowy);
  assert.ok(h.effect.start+h.effect.duration-h.age<2&&h.delay<=8);
  instinct.visitWarm(state,snowy);
  assert.equal(trips.length,1);
  if(!feel(coldBench).hardy)assert.equal(trips[0].item?.type,'hearth',id);
  h.walk.perch=h.walk.ground=null;h.age++;instinct.survey(state,rainy);
  h.walk.at=indoor;h.age++;instinct.survey(state,rainy);
  assert.equal(actions.includes('shake'),species==='dog');
  h.age++;instinct.survey(state,rainy);
  assert.ok(actions.filter(v=>v==='shake').length<=1);
}
{
  const {instinct,h,data,actor,trips}=scene();
  data.llm.busy=true;
  instinct.update(actor,.1);
  assert.equal(trips.length,0);
  h.age+=5;
  instinct.update(actor,.1);
  assert.equal(trips.length,1,'active pets explore even while the provider is slow');
  let meals=0;
  h.supper={seek(){meals++;return true;}};
  h.delay=12;
  instinct.update(actor,.1);
  assert.equal(meals,1,'a ready meal takes precedence over waiting');
}
const {state}=scene('tuxedo');
const dusk={hour:19,isDay:false};
assert.ok(burstChance(state,dusk)>burstChance(state,night));
const quick=burstChance(state,dusk);
state.pet.personality='lazy';
assert.ok(burstChance(state,dusk)<quick);
console.log('Ramble: 15 breeds, time of day, cold, snow, fire and shelter, drying, post-tray sprint, model latency and cooldown passed.');
