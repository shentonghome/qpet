import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import H from '../shared/habitat.js';
globalThis.QPetHabitat=H;
globalThis.document={hidden:false};
const {inclination,Calls}=await import('../mobile/invitation.js');
const layout=H.fresh(),at={x:0,z:.4},fish=layout.items.find(f=>f.type==='aquarium');
const free={activity:'free',kind:'spot'};
assert.equal(core.BREEDS.length,15);
for(const {id:breed} of core.BREEDS){
  const state=core.createState(breed),snap=JSON.stringify(state),dog=core.getBreed(breed).species==='dog';
  assert.equal(state.pet.breed,breed);
  for(const proposal of [free,
    ...layout.items.map(f=>({kind:'place',type:f.type,use:H.affordance(f,state.pet)}))]){
    const p={...free,...proposal,dog};
    assert.equal(inclination(state,p,()=>.9999).answer,'stay');
    assert.equal(inclination(state,p,()=>0).answer,'wait');
    assert.equal(inclination(state,p,()=>.39).answer,'come');
    assert.equal(inclination(state,{...p,recent:4}).firm,true);
    for (const field of ['doze','sleeping','sick'])
      assert.equal(inclination({...state,[field]:true},p).firm,true);
  }
  const odds=values=>inclination(state,{...free,...values}).chance;
  assert.ok(odds({activity:'moving'})<odds({}));
  assert.ok(odds({recent:2})<odds({}));
  assert.equal(snap,JSON.stringify(state));
  state.stats.energy=24;
  for(const item of layout.items.filter(f=>H.catalog[f.type].use==='ball')){
    const proposal={...free,kind:'place',id:item.id,use:H.affordance(item,state.pet)};
    assert.equal(inclination(state,proposal).answer,'stay');
    assert.equal(inclination(state,proposal).firm,true);
    assert.equal(inclination({...state,stats:{...state.stats,energy:85}},proposal,()=>.39).answer,'come');
  }
}
const odds=breed=>inclination(core.createState(breed),free).chance;
assert.ok(odds('siamese')>odds('british'));
assert.ok(odds('golden')>odds('shiba'));
const s=core.createState('siamese');
assert.ok(inclination(s,{...free,use:'fish'}).chance>inclination(s,free).chance);
const energy=core.createState('ragdoll');energy.stats.energy=38;
assert.ok(inclination(energy,{kind:'place',use:'rest'}).chance>inclination(energy,{kind:'place',use:'ball'}).chance);
const calls=new Calls();
let notices=[],accepted=0,queries=0,result='stay',cancelled=0;
const house={layout,visible:true,inRoom:true,age:0,walk:{at,moving:true},redirectable:true,
  ui:{snapshot:()=>({state:s,config:{}}),ready:()=>true,stage:()=>true},
  api:{homeMind:()=>true,homeIntent:()=>cancelled++,considerCall:async proposal=>{
    queries++;assert.equal(proposal.id,fish.id);assert.equal(proposal.room,'porch');
    assert.ok(!('x' in proposal));return result;
  }},tools:{tell:t=>notices.push(t)}};
const request=()=>calls.offer(house,'place',fish,null,()=>accepted++,()=>.2);
// Virtual time avoids flaky animation deadlines, including a response arriving
// after the user put the world away or entered the furniture editor.
const original=[globalThis.setTimeout,globalThis.clearTimeout,Date.now];
try{
  let now=30000,n=0;
  const timers=new Map();
  globalThis.setTimeout=(run,after)=>{timers.set(++n,{run,due:now+after});return n;};
  globalThis.clearTimeout=id=>timers.delete(id);
  Date.now=()=>now;
  const advance=async delta=>{
    await new Promise(r=>setImmediate(r));
    now+=delta;
    for(const [id,t] of timers)if(t.due<=now){timers.delete(id);t.run();}
  };
  assert.ok(request());assert.equal(request(),false);
  await advance(900);
  assert.equal(accepted,0);assert.equal(cancelled,0);assert.equal(queries,1);
  await advance(3500);result='come';request();await advance(1100);
  assert.equal(accepted,0);assert.equal(queries,1);
  await advance(30000);result='wait';request();await advance(700);
  assert.equal(accepted,0);await advance(2300);assert.equal(accepted,1);
  await advance(32000);result='come';request();await advance(1100);assert.equal(accepted,2);
  await advance(32000);request();house.inRoom=false;await advance(1000);
  assert.equal(accepted,2);house.inRoom=true;
  await advance(31000);request();calls.cancel();await advance(5000);assert.equal(accepted,2);
  assert.equal(timers.size,0);
  await advance(31000);house.api.considerCall=()=>new Promise(()=>{});
  request();await advance(4000);await advance(3200);assert.equal(accepted,3);
  assert.equal(timers.size,0);
}finally{[globalThis.setTimeout,globalThis.clearTimeout,Date.now]=original;}
// Even if the owner continuously pans the camera, local autonomy still gets
// its turn. A connected planner retains control and observes the same room.
globalThis.window=globalThis;
globalThis.QPetLocale=(await import('../shared/locale.js')).default;
globalThis.QPetCore=core;
globalThis.QPetPlatform={night:()=>false};
const {House}=await import('../mobile/house.js');
const {HomeLife}=await import('../mobile/homeLife.js');
for(const mode of ['offline','recent','waiting','long-gap']){
  const connected=mode!=='offline';
  const llm={busy:mode==='waiting',lastAt:Date.now()-(mode==='recent'?1800:62000)};
  const state=core.createState('siamese'),travel=[],pans=[];
  const actor={action:'loaf',mods:{},avatar:{dimensions:()=>({radius:.29})}};
  const house=Object.assign(Object.create(House.prototype),{
    layout,enabled:true,age:0,observing:true,delay:.2,book:{},game:{},tools:{},
    walk:{at:{...at},space:{radius:.29},heading:0},
    ui:{stage:()=>true,free:()=>true,snapshot:()=>({state,config:{},llm})},
    api:{homeMind:()=>connected},calls:{animate(){}},
    world:{group:{visible:true},pan:(x,y)=>pans.push([x,y])},
    move:item=>travel.push(item.id)
  });
  house.life=new HomeLife(house);
  const before=house.sense();
  for(let i=0;i<30;i++){
    house.pan(12,-3);
    house.floorTap(23,44);
    house.before(actor,.025);
  }
  assert.equal(pans.length,30);
  assert.deepEqual(house.sense(),before);
  assert.equal(travel.length,mode==='recent'||mode==='waiting'?0:1);
}
console.log('Calls: preferences, hesitation, acceptance, refusal, movement, cancellation, timeout, rest, ball invitations and undisturbed observation passed.');
