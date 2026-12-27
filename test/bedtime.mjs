import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import H from '../shared/habitat.js';
globalThis.QPetHabitat=H;
const {Journey}=await import('../mobile/journey.js');
const {materialAt,Footfalls}=await import('../mobile/footfalls.js');
const {contacts,footContacts}=await import('../renderer/pawTiming.js');
const layout=H.fresh();
const place=(name,items=layout.items)=>items.find(f=>f.type===name);
assert.equal(materialAt(layout,place('round')),'fabric');
assert.equal(materialAt(layout,place('rug')),'fabric');
assert.equal(materialAt(layout,{x:0,z:-2.7}),'wood');
assert.equal(materialAt(layout,{x:3.04,z:-2.7}),'tile');
assert.equal(materialAt(layout,{x:3.04,z:.54}),'wood');
assert.equal(materialAt(layout,{},place('fridge').id),'tile');
assert.equal(materialAt(layout,{},place('table').id),'wood');
assert.equal(materialAt(layout,{x:1.8,z:6}),'grass');
for(const stone of H.stones)assert.equal(materialAt(layout,stone),'stone');
for(const name of ['bed','nest','sofa','cushion','tent','tree'])assert.equal(materialAt(layout,{},place(name).id),'fabric');
assert.equal(materialAt(layout,{},place('litter').id),'sand');
assert.equal(materialAt(layout,{},place('desk').id),'wood');
// Four different paws touch down in every full gait cycle. Use the same
// lead as the mesh's rear legs, and test non-integral steps and wrapping.
for(const hind of [.153,.19,.206,.25])for(const fps of [15,24,30,60,120]){
  const events=[];
  const length=fps*3;
  let prev=0;
  for(let frame=1;frame<=length;frame++){
    const phase=(frame*7%length)/length;
    for(const paw of contacts(prev,phase,hind))events.push(paw);
    prev=phase;
  }
  for(const paw of [0,1,2,3])assert.equal(events.filter(i=>i===paw).length,7);
}
const sample={phase:.004,lastPose:{walk:.66},moves:{gait:{hindPhase:.199,lead:.125}}};
assert.equal(footContacts(sample,.989)[0].paw,0);
assert.deepEqual(footContacts({...sample,carried:1},.989),[]);
assert.equal(footContacts({...sample,lastPose:{run:.8},phase:.89},.865)[0].paw,1);
assert.deepEqual(footContacts({...sample,stroll:{air:.48,walk:.51}},.989),[]);
// A slow frame covers two different paws. A near-boundary roundoff must
// not give the same paw an extra contact in either adjacent frame.
assert.deepEqual(footContacts({...sample,phase:.52},.3).map(h=>h.paw),[3,1]);
assert.deepEqual([...contacts(.32,.329999999,.17),...contacts(.329999999,.34,.17)],[3]);
assert.deepEqual(contacts(.85,.01,.17),[0]);
assert.deepEqual(footContacts({...sample,stroll:{walk:0}},.989),[]);
for(const fps of [12,15,24,30,60,120]){
  const paws=[0,0,0,0];
  let progress=0;
  for(let i=1;i<=fps*8;i++){
    const previous=progress%1;
    progress+=(1.65+1.05*Math.sin(2*Math.PI*i/(fps*2)))/fps;
    for(const hit of footContacts({...sample,phase:progress%1},previous))paws[hit.paw]++;
  }
  assert.deepEqual(paws,[0,.5,.199,.699].map(phase=>Math.floor(progress+phase)));
}
assert.deepEqual(contacts(.5,.5,.18),[]);
assert.deepEqual(contacts(0,.8,.2),[]);
const jump={...sample,action:'hop',lastPose:{walk:.92,jump:.58}};
assert.equal(footContacts(jump,.91).length,0);
jump.lastPose.jump=.009;
assert.deepEqual(footContacts(jump,.99).map(x=>x.kind),['land']);
assert.equal(footContacts(jump,jump.phase).length,0);
jump.lastPose.jump=.58;footContacts(jump,.94);
jump.lastPose.jump=0;jump.action='sit';jump.lastPose.walk=0;
assert.deepEqual(footContacts(jump,.96),[]);
const all=new Set();
for(const breed of core.BREEDS){
  const s=core.createState(breed.id);
  s.stats.energy=11;
  const walk=new Journey(layout,.305),beds=new Set();
  for(let i=0;i<61;i++){
    const f=H.bedtime(layout,s,walk,()=>i/61);
    assert.ok(f);
    beds.add(f.type);all.add(f.type);
    assert.equal(H.roomAt(f.x,f.z).id!=='garden',true);
  }
  for(const type of ['sofa','nest','bed'])assert.ok(beds.has(type));
  const f=place('bed');
  const actor={rig:{S:{dog:breed.species==='dog'}},moves:{gait:{walkHz:.95,stride:1.65,hindPhase:.19}},
    avatar:{dimensions:()=>({step:.171})},phase:0};
  const events=[],living={state:s,config:{}};
  const feet=new Footfalls({snapshot:()=>living,foley:(name,o)=>events.push({name,...o})});
  assert.ok(walk.follow(null,f,H.affordance(f,s.pet),breed.species));
  let n=0;
  while(walk.moving&&n++<1200){
    actor.stroll=null;
    walk.advance(actor,1/40,(kind,id,speed)=>{
      if(kind==='land'){
        assert.ok(Math.abs(walk.at.y-H.catalog.bed.h)<1e-6);
        feet.emit(kind,layout,walk,actor,0,speed,id);
      }
    });
    actor.phase=(actor.phase+(actor.stroll?.cadence||0)/40)%1;
    feet.sample(layout,walk,actor);
  }
  assert.equal(walk.perch.id,f.id);
  assert.equal(H.bedtime(layout,s,walk),null);
  assert.ok(events.filter(e=>e.name==='step').length>8);
  assert.deepEqual(events.filter(e=>e.name==='land').map(e=>e.surface),['fabric']);
  assert.ok(events.every(e=>e.breed===breed.id&&e.dog===(breed.species==='dog')));
  const count=events.length;
  for(const mode of ['floating','paused','docked','settingsOpen']){
    living.config={[mode]:true};feet.emit('land',layout,walk,actor,0,1);
  }
  assert.equal(events.length,count);
}
assert.ok(H.pause(core.createState('ragdoll'),()=>.5)>H.pause(core.createState('devon'),()=>.5));
console.log('Bedtime and steps: 15 breeds, 20 cadence tests, real foot contacts, soft landings, six surfaces and eligible indoor beds',Array.from(all));
