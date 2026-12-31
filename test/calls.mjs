import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import H from '../shared/habitat.js';
import homes from '../shared/homes.js';
import locale from '../shared/locale.js';
Object.assign(globalThis,{window:globalThis,document:{hidden:false},QPetCore:core,QPetHabitat:H,QPetLocale:locale,QPetPlatform:{night:()=>false}});
const {Calls}=await import('../mobile/invitation.js');
const {Journey}=await import('../mobile/journey.js');
const {CompanyWalk}=await import('../mobile/companyWalk.js');
const {House}=await import('../mobile/house.js');
const {Supper}=await import('../mobile/supper.js');
const {HomeLife}=await import('../mobile/homeLife.js');
const {Ramble}=await import('../mobile/ramble.js');
{
  const pages=[];
  const house=Object.assign(Object.create(House.prototype),{
    enabled:true,layout:{},ui:{snapshot:()=>({config:{}}),ready:()=>true},game:{},tools:{},walk:{moving:true},
    gardenInfo:()=>({plots:[],pots:[]}),
    calls:{cancel(){}},book:{show:name=>pages.push(name)},
    api:{homeIntent:()=>assert.fail('a walk in progress should keep its intent')}
  });
  house.openPouch();
  house.openPouch('bag');
  house.tools.open=true;
  house.openPouch();
  house.tools.open=false;
  house.enabled=false;
  house.openPouch('bag');
  house.openPouch();
  assert.deepEqual(pages,['plots','bag']);
  // Releasing the top controls in landscape cannot move the overlay.
  globalThis.innerWidth=844;globalThis.innerHeight=390;
  const cam={setViewOffset(){},clearViewOffset(){}};
  Object.assign(house,{reducePeek:true,nookWalk:{},cardX:0,cardY:0,cardScale:1,actor:{lastPose:{loaf:1}}});
  house.frameBook(cam,{});
  assert.ok(house.cardY<=-16&&house.cardScale<1);
  house.frameBook(cam,{floating:true});
  assert.deepEqual([house.cardX,house.cardY,house.cardScale],[0,0,1]);
  delete globalThis.innerWidth;delete globalThis.innerHeight;
}
const at={x:0,z:.4},layout=H.fresh();
let now=new Date(2026,11,23,12).getTime();
const real=Date.now;
Date.now=()=>now;
let total=0,calls=0;
function room(breed='siamese',source){
  const state=core.createState(breed),config={experience:{}};
  const species=core.getBreed(breed).species,layout=H.clean(source||H.fresh(species));
  const walk=new Journey(layout,.29),motions=[],events=[],saves=[],records=[],notices=[];
  const actor={action:'sit',start:0,mods:{},rig:{S:{dog:species==='dog'}},
    moves:{gait:{walkHz:1,stride:1.6,runHz:1.62,sprint:3.28}},
    avatar:{dimensions:()=>({step:.174,radius:.29})}};
  const snap={state,config,llm:{busy:true}};
  const h=Object.assign(Object.create(House.prototype),{
    ui:{stage:()=>true,free:()=>true,ready:()=>true,snapshot:()=>snap,toast:s=>notices.push(s)},layout,enabled:true,
    calls:new Calls(),game:{},book:{},tools:{tell:s=>notices.push(s),closeTray(){}},
    age:0,walk,delay:999,feet:{emit(){}},world:{offset:{set(){}},group:{visible:true},position(){},traces:{shoo:()=>true}},
    api:{
      homeLayout:()=>layout,homeIntent:()=>{calls++;},homeMind:()=>true,
      considerCall:()=>{throw Error('No model request allowed');},
      homeMotion(action){motions.push(action);actor.start=now;actor.action=action;return true;},
      homeWake(){assert.ok(homes.wake(state,now));motions.push('wake');},
      saveHomePosition(record){assert.ok(homes.position(layout,record,breed));saves.push(record);},
      visitPlace(id,action){records.push([id,action]);return true;}
    },
    events:(name,data)=>events.push({name,...data})
  });
  h.life=new HomeLife(h);h.ramble=new Ramble(h,()=>.67);
  const frame=(dt=.04)=>{
    const before={...walk.at},mode=walk.sequence[0]?.mode;
    now+=Math.round(dt*1000);actor.mods.sleeping=state.sleeping;
    h.before(actor,dt);total++;
    if(!config.floating&&mode==='walk'&&walk.at.y===0){
      const dx=walk.at.x-before.x,dz=walk.at.z-before.z;
      assert.ok(dx*Math.sin(walk.heading)+dz*Math.cos(walk.heading)>=-.0001,'backwards at turn');
      assert.ok(walk.space.free(walk.at));
    }
    if(actor.stroll)assert.ok(Object.values(actor.stroll).every(Number.isFinite));
  };
  const until=(fn,max=2400)=>{
    for(let i=0;i<max&&!fn();i++)frame();
    assert.ok(fn(),JSON.stringify({breed,at:walk.at,go:walk.sequence[0],pending:h.calls.pending}));
  };
  const finish=()=>until(()=>!walk.moving&&!h.calls.pending);
  frame();
  return {h,walk,state,config,actor,frame,finish,until,layout,motions,events,saves,records,notices};
}
const end={x:.24,z:2.76};
assert.equal(core.BREEDS.length,15);
try{
  for(const breed of ['siamese','golden']){
    const house=H.fresh(core.getBreed(breed).species);
    if(house.kind==='dog'){
      const aquarium={id:101,type:'aquarium',x:-5,z:-2,q:0,color:3};
      assert(H.valid(house,aquarium));house.items.push(aquarium);
    }
    const {h,walk,finish,until,layout}=room(breed,house);
    const tank=layout.items.find(f=>f.type==='aquarium'),fish=[],watched=[];
    h.api.gardenInfo=()=>({river:{tank:fish}});
    h.api.homeChange=req=>{if(req.op==='watchFish')watched.push(req);};
    assert(h.invite(tank));finish();
    assert.equal(watched.length,0,'an empty tank is not a shared fish sighting');
    assert(h.invite(null,end));finish();
    fish.push({id:'moon'});
    assert(h.invite(tank));until(()=>walk.moving);
    assert(h.invite(null,end));finish();
    assert.equal(watched.length,0,'cancelled before either pet reached the tank');
    assert(h.invite(tank));finish();
    assert.deepEqual(watched,[{op:'watchFish',breed,kind:layout.kind,id:tank.id}]);
  }
  for(const {id} of core.BREEDS){
    for(const mode of ['quiet','sick','doze','sleeping','tired','active']){
      const {h,walk,frame,finish,state,motions,events}=room(id);
      state.stats.mood=state.stats.attachment=0;
      if(mode==='quiet')state.preferences={quiet:true};
      if(mode==='tired')state.stats.energy=7;
      if(mode==='sick')state.sick=true;
      if(mode==='sleeping')state.sleeping=true;
      if(mode==='doze')state.doze={start:now,end:now+30000};
      const before=calls;
      for(let i=0;i<12;i++)assert.ok(h.invite(null,end));
      assert.equal(calls,before+1,'same destination coalesces');
      frame();
      assert.ok(h.calls.pending);
      if(mode==='sleeping'||mode==='doze')assert.equal(motions.filter(a=>a==='wake').length,1);
      finish();
      assert.ok(H.gap(walk.at,end)<.01);
      assert.equal(events.filter(e=>e.name==='arrive').length,1);
      assert.ok(h.invite(null,end));finish();assert.ok(!walk.moving&&H.gap(walk.at,end)<.01);
      assert.equal(events.filter(e=>e.name==='depart').length,1);
    }
    const r=room(id),{walk,h,until,frame,finish,events}=r;
    const seat=r.layout.items.find(f=>f.type==='sofa');
    assert.ok(h.callTo(seat));finish();
    assert.ok(!walk.perch&&r.records.length===0&&H.gap(walk.at,seat)<1.89);
    assert.ok(h.invite(seat));until(()=>walk.airborne);
    const position={...walk.at};
    assert.ok(h.invite(null,{x:-.1,z:1.4}));
    assert.ok(h.invite(null,end));
    assert.deepEqual(walk.at,position);
    frame();assert.ok(walk.airborne);
    finish();assert.ok(!walk.perch&&H.gap(walk.at,end)<.01);
    assert.equal(r.records.length,0);
    assert.equal(events.filter(e=>e.name==='land').length,2,'land on sofa, then get down');
    assert.ok(h.invite(null,{x:0,z:-1.2}));until(()=>walk.moving);
    for(let i=0;i<12;i++)frame();
    const last={...walk.at},heading=walk.heading,trip=h.trip;
    r.config.floating=true;
    for(let i=0;i<33;i++)frame();
    assert.deepEqual(walk.at,last);assert.equal(walk.heading,heading);assert.equal(h.busy,false);
    r.config.floating=false;frame();
    assert.equal(h.trip,trip);assert.ok(H.gap(walk.at,last)<.13);
    finish();
    assert.ok(H.gap(walk.at,{x:0,z:-1.2})<.01);
    // Local and model-only action clips cannot keep walking in place.
    for(const action of ['wander','come','run','stalk','pounce','hop','pom','bat_ball']){
      const before={...walk.at};
      r.actor.action=action;r.actor.start=now++;
      frame();
      assert.equal(r.actor.homeRoute,action);
      finish();
      assert.ok(H.gap(walk.at,before)>.15||r.actor.action==='look',action+' has no physical path');
    }
    const toy={x:0,z:.55};
    let cancelled=0,delivered=0;
    assert.ok(h.goTo(toy,{swift:true,onCancel:()=>cancelled++,onArrive:()=>delivered++}));
    frame();assert.ok(h.invite(null,end));finish();
    assert.equal(cancelled,1);assert.equal(delivered,0);
    assert.ok(h.goTo(toy,{swift:true,carry:true,onCancel:()=>cancelled++,onArrive:()=>delivered++}));
    finish();assert.equal(cancelled,1);assert.equal(delivered,1);
    assert.ok(H.gap(walk.at,toy)<.01);
  }
  for(const mode of ['occupied','incoming','perched','resting','dining']){
    const {h,walk,finish,notices,layout}=room('british');
    const other=new Journey(layout,.30);
    const sofa=layout.items.find(f=>f.type==='sofa');
    const at=mode==='perched'?sofa:mode==='incoming'?{x:-1.1,z:1.92}:end;
    other.at={x:at.x,z:at.z,y:mode==='perched'?.52:0};
    if(mode==='incoming')assert.ok(other.follow(end));
    const company=h.company=new CompanyWalk(h);
    company.menu={};company.update=()=>{};company.event=()=>{};company.finish=()=>{};
    const partner={walk:other,at:other.at};
    if(mode==='resting'||mode==='dining'){
      partner.actor={action:mode==='resting'?'loaf':'stand',rig:{S:{dog:false}}};
      if(mode==='dining')h.supper={table:{m:partner,site:{x:end.x+.44,z:end.z}},stop(){},update(){},seek(){}};
    }
    company.others=[partner];
    company.supports=mode==='perched'?[sofa.id]:[];
    assert.ok(mode==='perched'?h.invite(sofa):h.invite(null,end));
    finish();
    assert.ok(!walk.perch);
    if(mode==='perched'){
      assert.ok(H.gap(walk.at,sofa)<2);
      assert.equal(notices.filter(v=>v==='有伙伴在这里休息').length,1);
    }
    else assert.ok(H.gap(walk.at,end)>.71&&H.gap(walk.at,end)<1.35,mode+' safe alternative');
    if(mode==='resting'||mode==='dining')assert(!other.moving&&H.gap(other.at,end)<.01);
    if(mode==='dining')assert(H.gap(walk.at,h.supper.table.site)>.42);
    assert.ok(notices.every(v=>!v?.includes('路被挡')));
  }
  {
    const {h,walk,frame,finish,notices}=room('british');
    const original=walk.space.route.bind(walk.space);
    walk.space.route=()=>null;
    assert.ok(h.invite(null,end));
    for(let i=0;i<90;i++)frame();
    assert.equal(notices.filter(v=>v?.includes('路被挡')).length,1);
    assert.ok(!walk.moving&&h.calls.pending.blocked);
    walk.space.route=original;finish();
    assert.ok(H.gap(walk.at,end)<.01);
    h.supper={swallowing:true,busy:true,stop(){this.busy=false;},update(){},seek(){}};
    assert.ok(h.invite(null,at));
    for(let i=0;i<18;i++)frame();
    assert.ok(!walk.moving&&h.calls.pending);
    h.supper.swallowing=false;finish();
    assert.ok(H.gap(walk.at,at)<.01);
  }
  {
    const r=room('siamese');
    const tray=r.layout.items.find(f=>f.type==='litter');
    assert.ok(r.h.invite(tray));r.until(()=>!!r.h.effect);
    assert.ok(r.walk.inTray);
    const since=r.h.age;
    assert.ok(r.h.invite(null,end));r.until(()=>!r.walk.inTray);
    assert.ok(r.h.age-since>4.7);
    r.finish();
    assert.ok(H.gap(r.walk.at,end)<.01);
    assert.equal(r.records.length,1);
    assert.ok(r.saves.every(row=>row.perch?.type!=='litter'));
  }
  // A physical journey has a serializable destination, not an animation
  // that replays a visit after a restart. Exercise the host schema too.
  const clone=data=>JSON.parse(JSON.stringify(data));
  for(const {id, species} of core.BREEDS){
    const r=room(id), chair=r.layout.items.find(f=>f.type==='sofa');
    assert.ok(r.h.invite(chair));
    r.until(()=>r.walk.airborne&&r.walk.at.y>.15);
    const mid=r.h.remember('pause',true);
    assert.equal(mid.y,0);assert.ok(!mid.perch);
    assert.equal(mid.goal?.id,chair.id);
    const saved=clone(r.layout);
    const cold=room(id,saved);
    assert.ok(H.gap(cold.walk.at,mid)<.02);
    cold.finish();
    assert.equal(cold.walk.perch.id,chair.id);
    const atRest=cold.h.remember('pause',true);
    assert.ok(atRest.y>.2&&!atRest.goal);
    const again=room(id,clone(cold.layout));
    assert.ok(H.gap(again.walk.at,cold.walk.at)<.01);
    assert.equal(again.walk.perch?.id,chair.id);
    assert.equal(again.records.length,0);
    // A draft may remove a support or add a vase to a previously clear table.
    const gone=clone(cold.layout);
    gone.items=gone.items.filter(f=>f.id!==chair.id);
    const rehomed=room(id,gone);
    assert.ok(rehomed.walk.space.free(rehomed.walk.at)&&!rehomed.walk.perch);
    assert.equal(rehomed.walk.at.y,0);
    assert.ok(H.gap(rehomed.walk.at,atRest.ground)<.01);
    for(const mask of [{x:NaN},{heading:Infinity},{breed:'__proto__'},{kind:species==='dog'?'cat':'dog'},
      {savedAt:-1},{v:0},{y:7}]){
      assert.ok(!homes.position(cold.layout,{...atRest,...mask},id));
    }
    // Disappearance while en route, then a long absence. Only physical
    // contact is reconstructed: no duplicate care credit or landing audio.
    now+=3600*1000;
    const late=room(id,saved);
    assert.equal(late.walk.perch?.id,chair.id);
    assert.equal(late.records.length,0);
    assert.equal(late.events.filter(e=>e.name==='land').length,0);
    assert.ok(!late.h.supper?.busy);
    // A tap between the platform's resume signal and the first complete
    // visual frame takes precedence over an interrupted older route.
    assert.ok(late.h.invite(null,at));late.until(()=>late.walk.moving);
    late.config.floating=true;late.frame();now+=46000;
    late.config.floating=false;
    assert.ok(late.h.invite(null,end));late.frame();late.finish();
    assert.ok(H.gap(late.walk.at,end)<.01);
    const point={x:-.15,z:2.14};
    Object.assign(late.walk.at,point);
    late.h.remember('save',true);
    const old=clone(late.layout);
    now-=24*3600*1000;
    const rollback=room(id,old);
    assert.ok(H.gap(rollback.walk.at,point)<.01&&!rollback.walk.moving,'clock rollback');
    now+=25*3600*1000;
    const quiet=room(id,old),same=room(id,old);
    assert.ok(H.gap(quiet.walk.at,same.walk.at)<.01,'same long absence has the same result');
    assert.equal(quiet.walk.perch?.id,same.walk.perch?.id);
  }
  // Surface transitions free the visible bowls. A live route still needs
  // its original serving revision to detect hand feeding in another mode.
  for(const mode of ['hand','refill','reload','call','near','full','soup']){
    const {h,walk,state,config,frame,finish,until,events,layout,records}=room('ragdoll');
    const item=layout.items.find(f=>f.type==='dish');
    const b={item:item.id,id:mode==='soup'?'brothMeal':'kibble',type:'dish',qty:3,revision:1,
      suitable:true,token:now-60000,drink:mode==='soup'};
    h.api.gardenInfo=()=>({kind:'cat',breed:'ragdoll',bowls:[{...b}],recipes:[],pots:[]});
    h.supper=new Supper(h);
    Object.assign(state.stats,{fullness:mode==='soup'||mode==='full'||mode==='near'?95:10,
      hydration:mode==='soup'?19:93});
    const manual=['call','near','full'].includes(mode);
    if(manual)assert(mode==='near'?h.callTo(item):h.invite(item));
    else assert(h.supper.seek());
    until(()=>walk.moving);
    config.floating=true;frame();h.supper.stop(true);
    now+=['near','full','soup'].includes(mode)?21900:1300;
    if(mode==='refill')b.revision++;
    else if(['hand','call','reload'].includes(mode)){b.token=now;state.stats.fullness=44;}
    if(mode==='reload'){
      // A restarted renderer has the saved goal but no live route object.
      h.stopRoute('restart');h.roomBreed=null;h.supper.nextCheck=0;
    }
    config.floating=false;frame();
    if(mode==='hand'||mode==='refill'||mode==='reload'){
      assert(!walk.moving&&!h.trip&&h.supper.nextCheck>h.age,'obsolete order '+mode);
    }else{
      finish();
      assert(H.gap(walk.at,item)<1.15,'lost destination '+mode);
      assert(events.some(e=>e.name==='arrive'&&e.item===item.id));
    }
    assert(!h.supper.busy&&!records.length,'unexpected meal '+mode);
    assert.equal(b.qty,3);
  }
}finally{Date.now=real;}
// Even if the owner continuously pans the camera, local autonomy still gets
// its turn. A connected planner retains control and observes the same room.
for(const mode of ['offline','recent','waiting','long-gap']){
  const connected=mode!=='offline';
  const llm={busy:mode==='waiting',lastAt:Date.now()-(mode==='recent'?1800:62000)};
  const state=core.createState('siamese'),travel=[],pans=[];
  const actor={action:'loaf',mods:{},avatar:{dimensions:()=>({radius:.29})}};
  const house=Object.assign(Object.create(House.prototype),{
    layout:{...layout,moveIn:false},enabled:true,age:0,observing:true,delay:.2,book:{},game:{},tools:{},
    walk:new Journey(layout,.29),
    ui:{stage:()=>true,free:()=>true,snapshot:()=>({state,config:{},llm})},
    api:{homeMind:()=>connected},calls:{animate(){}},
    world:{group:{visible:true},pan:(x,y)=>pans.push([x,y])},
    move:item=>travel.push(item.id)
  });
  house.life=new HomeLife(house);house.ramble=new Ramble(house,()=>.73);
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
console.log('Calls: '+calls+' local requests across '+total+' motion frames, sleep, sick, low energy, interruption, toy runs and observation passed.');
