'use strict';
// Real mobile clock and persistence bridge, in memory. No browser, device,
// disk writes or wall-clock delays are needed to simulate a long session.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const core=require('../shared/petCore');
const mem=require('../shared/memory');
const local=require('../shared/localSession');
const bridge=new vm.Script(fs.readFileSync(require.resolve('../mobile/bridge.js'),'utf8'));
const start=new Date(2026,8,10,11,10).getTime();
const realNow=Date.now,realRandom=Math.random;
let now=start,seed=77;

function family(){
  const all=core.BREEDS.map(({id})=>{
    const s=core.createState(id);
    s.memory=mem.createMemory();
    for(let i=0;i<48;i++)mem.addItem(s.memory,{
      kind:i%2?'chat_pet':'chat_user',importance:2,
      text:id+' '+i+' '+('A quiet afternoon at the window, a dove on the sill and a friendly paw. ').repeat(2)
    },now-60000+i*1000);
    return s;
  });
  const state=all.find(s=>s.pet.breed==='siamese');
  state.stats.fullness=27;state.stats.hydration=26;
  state.lastMealAt=state.lastDrinkAt=now-12*60000;
  const companions=Object.fromEntries(all.filter(s=>s!==state).map(p=>[p.pet.breed,{pausedAt:now,petState:p}]));
  const config={littleWorld:true,weather:{enabled:false},experience:{listenAlong:false}};
  return JSON.stringify({version:1,config,state,companions});
}

function launch(data,{eager=false,quiet=true}={}){
  now=start;seed=77;
  let live,saved=data,fail=null,clock,pace;
  const events={},docEvents={};
  const count={writes:0,attempts:0,encodes:0,bytes:0,changes:0,commits:0};
  const movements=[],gravity=[];
  const write=(text,commit)=>{
    count.attempts++;
    if(fail==='throw')throw Error('bridge unavailable');
    if(fail)return false;
    if(commit)count.commits++;
    count.writes++;count.bytes+=Buffer.byteLength(text);
    saved=text;
    return true;
  };
  class MobileSession extends local.LocalSession{
    constructor(opts){super(opts);live=this;}
    // Reference clock uses the original eager persistence policy.
    broadcast(passive){super.broadcast(!eager&&passive);}
  }
  const surface={platform:'android',version:'0.12.0',floating:true,locked:false,paused:false};
  const window={
    QPetCore:core,QPetLocal:{...local,LocalSession:MobileSession},
    QPetScroll:require('../shared/scroll'),QPetPlatform:require('../shared/platform'),
    QPetClimate:require('../shared/climate'),QPetHomes:require('../shared/homes'),
    QPetHost:{environment:()=>JSON.stringify(surface),load:()=>data,trackGravity:on=>gravity.push(on),
      store:s=>write(s,false),commitHome:s=>write(s,true)},
    dispatchEvent(){},
    addEventListener(key,listener){events[key]=listener;}
  };
  window.parent=window;
  const document={body:{dataset:{},classList:{toggle(){},contains(){return false;}},appendChild(){}},
    createElement:()=>({remove(){}}),
    hidden:false,querySelector:()=>null,addEventListener(key,listener){docEvents[key]=listener;}};
  bridge.runInNewContext({window,document,Date,performance,clearTimeout,Event,
    JSON:{parse:JSON.parse,stringify(value){
      if(value?.companions&&value?.state)count.encodes++;
      return JSON.stringify(value);
    }},
    requestAnimationFrame:()=>1,
    setInterval(fn,ms){assert(!clock);clock=fn;pace=ms;return 1;},
    clearInterval(){clock=null;}
  });
  const api=window.qpet;
  assert.equal(pace,800);
  if(quiet)api.companionMode('purr');
  api.onState(()=>count.changes++);
  api.onAction(p=>movements.push(p.actionId));
  return {api,live,count,movements,gravity,tilt:window.QPetSurface.tilt,room:()=>JSON.parse(saved),fail:value=>{fail=value;},
    run(n){for(let i=0;i<n;i++){assert(clock);now+=pace;clock();}},
    surface(change){window.QPetSurface.set({...Object.assign(surface,change)});},
    hidden(on){document.hidden=on;docEvents.visibilitychange();},
    close(){events.pagehide();},active:()=>!!clock};
}

async function checkTilt(data){
  const f=launch(data),{api,gravity}=f;
  const nook=[],toy=[];
  api.onParallax(({x,y,reset})=>nook.push([x,y,reset]));
  api.onTilt(({x,y})=>toy.push([x,y]));
  assert.equal(api.homeMode(),false,'cold start always shows the nook');
  const furniture=api.homeLayout().items;
  assert(!api.trackParallax(true));
  f.surface({floating:false});
  assert.deepEqual(gravity,[],'no sensor');
  f.surface({tilt:true});
  assert(api.trackParallax(true));
  assert.deepEqual(gravity,[true],'one registration');
  f.tilt(.8,-2);f.tilt(Infinity,.1);f.tilt(.2,.3,true);
  assert.deepEqual(nook,[[.8,-1,false],[0,0,true]]);
  assert(!toy.length);
  for(const [key,value,normal] of [
    ['paused',true,false],['floating',true,false],['locked',true,false],
    ['focused',false,true],['conserve',true,false],['thermal',3,0],['tilt',false,true]
  ]){
    f.surface({[key]:value});
    assert.equal(gravity.at(-1),false,key);
    const n=nook.length;
    f.tilt(.6,.6);
    assert.equal(nook.length,n,'ignore stale event during '+key);
    f.surface({[key]:normal});
    assert.equal(gravity.at(-1),true,key);
  }
  f.hidden(true);f.hidden(false);
  api.openSettings();api.closeSettings();
  assert.deepEqual(gravity.slice(-4),[false,true,false,true]);
  await api.saveConfig({experience:{quality:'battery'}});
  assert(!api.trackParallax(true));
  await api.saveConfig({experience:{quality:'fine',tilt:false}});
  assert(api.trackParallax(true),'toy and nook preferences are independent');
  await api.saveConfig({experience:{nestParallax:false,tilt:true}});
  assert(!api.trackParallax(true));
  await api.saveConfig({littleWorld:true,experience:{nestParallax:true}});
  f.surface({floating:true});f.surface({floating:false});
  assert.equal(api.homeMode(),true,'returning from overlay preserves mode');
  assert.deepEqual(api.homeLayout().items,furniture);
  assert(!api.trackParallax(true));
  api.connectHome({inRoom:true});
  assert(api.playYarn(true,0,'yarn',furniture.find(v=>v.type==='basket').id));
  const n=nook.length;
  f.tilt(.44,-.9);
  assert.deepEqual(toy,[[.44,-.9]]);
  assert.equal(nook.length,n);
  api.playYarn(false);
  assert.equal(gravity.at(-1),false);
  await api.saveConfig({littleWorld:false});
  assert(api.trackParallax(true));
  f.close();
  assert.equal(gravity.at(-1),false);
  console.log('Nook: cold vs warm entry, tilt filters, energy, lifecycle and exclusive toy handoff passed.');
}

async function check(){
  Date.now=()=>now;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const data=family();
  await checkTilt(data);
  assert(Buffer.byteLength(data)>125000);
  const trial=eager=>{
    const f=launch(data,{eager,quiet:false});
    f.run(750); // ten minutes, plus the same final checkpoint on exit
    f.close();
    assert.equal(Object.keys(f.room().companions).length,14);
    return f;
  };
  const before=trial(true),after=trial(false);
  assert.deepEqual(after.movements,before.movements);
  assert.deepEqual(after.room(),before.room());
  assert.equal(after.count.changes,before.count.changes);
  assert(after.count.writes*3<before.count.writes);
  assert(after.count.encodes*3<before.count.encodes);
  assert(after.count.bytes*3<before.count.bytes);
  console.log('10 min / 15 pets:',Buffer.byteLength(data),'B, writes',before.count.writes,'->',after.count.writes,
    'full JSON',before.count.encodes,'->',after.count.encodes,'bridge bytes',before.count.bytes,'->',after.count.bytes,
    'unchanged',after.count.changes,'state updates and',after.movements.length,'actions');

  for(const reason of ['back','hidden','locked','paused','pagehide']){
    const f=launch(data);
    f.run(13);
    assert(f.count.changes>0);
    assert.equal(f.count.encodes,0,reason);
    if(reason==='back')f.surface({floating:false});
    else if(reason==='pagehide')f.close();
    else if(reason==='hidden')f.hidden(true);
    else f.surface({[reason]:true});
    assert.equal(f.count.writes,1,reason);
    assert.equal(f.room().state.lastTick,f.live.state.lastTick);
    assert.equal(f.active(),reason==='back');
    if(reason==='pagehide')assert.equal(f.count.commits,1);
    if(reason==='back'){
      f.run(21);assert(f.count.writes>=2,'the active app still saves at normal cadence');
    }else if(reason!=='pagehide'){
      if(reason==='hidden')f.hidden(false);else f.surface({[reason]:false});
      assert(f.active());
    }
  }
  for(const action of ['feed','water','pet','chat','settings','switch']){
    const f=launch(data);
    f.run(13);
    if(action==='chat')await f.api.chat('你好');
    else if(action==='settings')await f.api.saveConfig({experience:{volume:26}});
    else if(action==='switch')assert(await f.api.updatePet({breed:'husky'}));
    else assert((await f.api.interact(action,'head')).ok,action);
    assert.equal(f.count.writes,1,action);
    assert.equal(f.room().config.experience.volume,f.live.config.experience.volume);
    assert.equal(f.room().state.pet.breed,action==='switch'?'husky':'siamese');
    assert.deepEqual(f.room().state.stats,f.live.state.stats);
    assert.deepEqual(f.room().keeper,f.live.keeper);
    assert(!f.live.pendingSave);
    if(action==='switch')assert.equal(f.room().companions.siamese.petState.lastTick,now);
  }
  for(const fail of [true,'throw']){
    const f=launch(data);
    f.run(13);
    f.fail(fail);
    f.run(75);
    assert.equal(f.count.writes,0);
    assert.equal(f.count.attempts,1);
    f.fail(false);f.run(9);
    assert.equal(f.count.attempts,1);
    f.run(1);
    assert.equal(f.count.writes,1);
    assert.equal(f.room().state.lastTick,f.live.state.lastTick);
    assert(!f.live.pendingSave);
  }
  {
    // A direct interaction takes precedence even when an idle checkpoint
    // is pending. A failed store retries the state, never the interaction.
    const f=launch(data);
    f.run(13);f.fail(true);
    assert((await f.api.interact('feed')).ok);
    const meal=f.live.state.lastMealAt,points=f.live.keeper.xp10;
    assert.equal(f.count.attempts,1);
    f.fail(false);f.run(10);
    assert.equal(f.count.writes,1);
    assert.equal(f.room().state.lastMealAt,meal);
    assert.equal(f.room().keeper.xp10,points);
    assert(!f.live.pendingSave);
  }
  {
    const f=launch(data);
    f.run(13);now-=120000;f.run(1);
    assert.equal(f.count.writes,1,'a clock rollback cannot strand a pending save');
  }
  {
    const f=launch(data);
    f.surface({floating:false});
    await f.api.saveConfig({littleWorld:true});
    f.surface({floating:true});
    f.run(13);
    const garden={op:'plant',slot:2,id:'pumpkin'};
    assert.equal(f.api.gardenAct(garden).ok,false,'no remote planting in the overlay');
    f.fail(true);
    assert.equal(f.live.gardenAct(garden).ok,false);
    assert.equal(f.live.gardenInfo().plots[2].id,null);
    f.fail(false);f.surface({floating:false});
    assert.equal(f.room().config.garden.homes.cat.plots[2].id,null);
    assert(f.api.gardenAct(garden).ok);
    assert.equal(f.count.commits,1);
    assert.equal(f.room().config.garden.homes.cat.plots[2].id,'pumpkin');
  }
  {
    const f=launch(data);
    f.surface({floating:false});
    await f.api.saveConfig({littleWorld:true});
    f.surface({floating:true});
    f.live.config.garden.stock.pumpkinMeal=2;
    f.run(13);
    const meal={op:'serve',id:'pumpkinMeal'};
    f.fail(true);
    assert(!f.live.gardenAct(meal).ok);
    assert.equal(f.live.config.garden.stock.pumpkinMeal,2);
    f.fail(false);
    assert(f.live.gardenAct(meal).ok);
    assert.equal(f.count.commits,1);
    assert.equal(f.room().config.garden.stock.pumpkinMeal,1);
    assert.equal(f.room().state.lastMealAt,now);
    assert(!f.live.pendingSave);
  }
  {
    const f=launch(data);
    f.surface({docked:'left'});
    f.run(3);
    assert.equal(f.count.writes,0);
    f.surface({locked:true,paused:true});
    assert.equal(f.count.writes,1);
    assert(!f.active());
  }
  console.log('Overlay saves: immediate care, settings, switches, transactional rollback, lifecycle flush and retry passed.');
}
check().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{Date.now=realNow;Math.random=realRandom;});
