import assert from 'node:assert/strict';
import * as T from '../renderer/three.js';
import H from '../shared/habitat.js';
import river from '../shared/angling.js';
import garden from '../shared/garden.js';
import locale from '../shared/locale.js';
import local from '../shared/localSession.js';
import sync from '../shared/saveSync.js';
import {RiverScene,specimen} from '../mobile/riversideScene.js';
import {RiverTank,petEyeHeight} from '../mobile/riverTank.js';
import {finishMaterial} from '../mobile/surfaces.js';
import {release} from '../mobile/craft.js';

const now=Date.now()-3*86400000;
const cast={spot:'bridge',bait:1,across:.27,reach:.92};
const exhibits=['angel','clown','tang','butterfly','tetra','sardine','orca','dolphin','sail','sword','jelly'];
const samples=new Map();
const copy=item=>JSON.parse(JSON.stringify(item));
function play(plan,hz=60,how='normal'){
  const round=new river.Round(plan);
  let frames=0;
  while(!round.done&&frames++<hz*68){
    if(round.phase==='nibble'&&how==='retry'&&!round.retry){round.press(true);round.press(false);}
    if(round.phase==='nibble'&&how==='early')round.press(true);
    if(round.phase==='dip'&&how!=='late'&&(how!=='second'||round.retry))round.press(true);
    if(round.phase==='reel'){
      if(['normal','retry','second'].includes(how)){
        if(round.tension>.75)round.press(false);
        else if(round.tension<.27)round.press(true);
      }else if(how==='slack')round.press(false);
    }
    round.advance(1/hz);
  }
  assert(round.done);
  return round;
}
const ticksBack=round=>({trace:[...round.trace],ticks:round.ticks});
const elapsed=r=>Math.ceil(r.ticks*1000/60);
let played=0;
for(const f of river.species){
  for(const seed of [1,2,475,1821,999998,1000000]){
    const plan={...cast,id:f.id,start:now,seed,cm:f.min};
    for(const hz of [15,24,30,60,90,120]){
      const round=play(plan,hz);
      assert.equal(round.phase,'caught',JSON.stringify({seed,id:f.id,hz}));
      const req=ticksBack(round);
      assert(river.validCatch(plan,req,now+elapsed(round)));
      assert(!river.validCatch(plan,req,now));
      assert(!river.validCatch(plan,req,now+181000));
      assert(!river.validCatch(plan,{...req,trace:[0]},now+elapsed(round)));
      assert(!river.validCatch(plan,{...req,ticks:req.ticks-1},now+elapsed(round)));
      played++;
    }
    assert.equal(play(plan,30,'early').reason,'early');
    assert.equal(play(plan,30,'late').reason,'late');
    assert.equal(play(plan,30,'slack').reason,'slack');
    for(const how of ['retry','second']){
      const retry=play(plan,9,how);
      assert.equal(retry.phase,'caught',f.id+' '+seed+' '+how);
      assert(river.validCatch(plan,ticksBack(retry),now+elapsed(retry)));
    }
    const held=play(plan,30,'hold');
    if(!f.level)assert.equal(held.phase,'caught');
    else assert.equal(held.reason,'line');
  }
}
// Sample ten seconds of line resistance, keeping tension and progress away
// from the win/loss thresholds so all four rare catches get the same window.
{
  const resistance=id=>{
    const round=new river.Round({id,seed:1}),load=[];
    while(round.phase!=='dip'&&!round.done)round.step();
    round.press(true);
    for(let i=0;i<600;i++){
      round.tension=.4;round.progress=0;round.step();
      assert.equal(round.phase,'reel');
      assert(round.pull>=0&&round.pull<=1);
      load.push(round.pull);
    }
    const peaks=load.filter((v,i,a)=>v>.55&&v>a[i-1]&&v>=a[i+1]);
    return {mean:load.reduce((a,b)=>a+b,0)/load.length,peaks};
  };
  const whale=resistance('orca'),dolphin=resistance('dolphin');
  const sail=resistance('sail'),sword=resistance('sword');
  assert(whale.mean>Math.max(sail.mean,sword.mean)+.08);
  assert(whale.peaks.length<sword.peaks.length&&sword.peaks.length<sail.peaks.length);
  assert(dolphin.peaks.length>=7&&dolphin.peaks.every((v,i,a)=>!i||Math.abs(v-a[i-1])>.1));
}
// Conditions favour specific species. A first cast always has an easy
// bite, even with the silver lure on a stormy night.
{
  const sky={hour:21,season:'summer',rainRate:3};
  const first=river.pool(cast,sky);
  assert(Object.keys(first).every(id=>river.fish(id).level===0));
  assert(exhibits.every(id=>!first[id]));
  const log={silver:{}},night=river.pool(cast,sky,log);
  assert(night.star&&night.moon&&night.raindrop&&night.lotus&&night.boot&&night.letter);
  const day=river.pool(cast,{hour:11,season:'winter'},log);
  assert(day.frost&&!day.moon&&!day.raindrop&&!day.star&&!day.lotus);
  const rice={...cast,bait:3};
  assert(!river.pool(rice,sky).maple);
  const offSeason=river.pool(rice,sky,{...log,cherry:{}});
  assert(offSeason.frost&&offSeason.maple&&!offSeason.cherry&&offSeason.lotus>10*offSeason.maple);
  const equinox=river.pool(cast,{hour:18,season:'winter',sunrise:7,sunset:17.2,isDay:false},log);
  assert(equinox.moon&&equinox.star);
  assert.equal(river.spots.length,1);
  assert(river.pool({...cast,across:-.5,reach:.16,bait:0},sky,log).reed>night.reed);
  assert(river.pool({...cast,across:.67},sky,log).letter>night.letter);
  assert(!river.pool({...cast,reach:.21},sky,log).star);
  const near=river.pool({...cast,reach:.21},sky,log);
  for(const id of ['orca','sail','sword','dolphin']){
    assert(!near[id]&&night[id]>0,id);
  }
  const stale={last:'silver',repeats:6};
  const boosted=river.pool(cast,sky,log,stale);
  assert.deepEqual(Object.keys(boosted).sort(),Object.keys(night).sort());
  assert.equal(boosted.silver,night.silver*.42);
  const common=boosted.reed/night.reed,rare=boosted.orca/night.orca;
  assert(Number.isFinite(common)&&common>rare&&rare>1);
  assert.equal(boosted.letter,night.letter);
  assert.equal(boosted.boot,night.boot);
  assert.deepEqual(river.pool(cast,sky,log,{...stale,repeats:999}),boosted);
  assert(!river.pool({...cast,reach:.21},sky,log,stale).orca);
  assert(!river.pool(cast,{hour:11,season:'winter'},log,stale).star);
  const frequency=variety=>Array.from({length:1024},(_,i)=>
    river.select(cast,sky,log,()=>i/1024,variety).id).filter(id=>id==='silver').length;
  assert(frequency(stale)<frequency(undefined)/2);
  for(const season of ['winter','spring','summer','autumn']){
    for(const site of river.spots)for(const hour of [3,7,13,18]){
      const req={...cast,spot:site.id};
      for(let i=0;i<512;i++){
        const seen=river.select(req,{season,hour,rainRate:2},log,()=>i/512);
        const f=river.fish(seen.id);
        assert(f&&seen.cm>=f.min&&seen.cm<=f.max&&seen.seed>0);
        if(!samples.has(f.id))samples.set(f.id,seen);
      }
    }
  }
  assert.equal(samples.size,river.species.length);
  assert.equal(river.species.filter(f=>f.tank).length,22);
  for(const id of exhibits)assert(river.fish(id)?.aquariumOnly&&samples.has(id),id);
}
function fixture(breed='siamese'){
  let clock=now,fail=false;
  const s=new local.LocalSession({now:()=>clock,write:()=>!fail});
  assert(s.adopt({breed}));
  s.saveConfig({littleWorld:true});
  const info=()=>s.gardenInfo();
  const command=(op,more={})=>{
    const {breed,kind,river}=info();
    return {op,serial:river.serial,breed,kind,...more};
  };
  const ok=(op,more)=>{
    const r=s.gardenAct(command(op,more));
    assert(r.ok,op+' · '+JSON.stringify(r));
    return r;
  };
  const no=(op,more)=>{
    const before=copy(s.config.garden);
    assert.equal(s.gardenAct(command(op,more)).ok,false,op);
    assert.deepEqual(copy(s.config.garden),before);
  };
  const land=(plan=ok('riverCast',cast).plan)=>{
    const r=play(plan,30);
    clock+=elapsed(r);
    return ok('riverLand',ticksBack(r));
  };
  const catchOne=id=>{
    const plan=ok('riverCast',cast).plan;
    Object.assign(s.config.garden.river.pending,samples.get(id));
    const result=land({...plan,...samples.get(id)});
    assert.equal(info().river.landed.id,id);
    return result;
  };
  return {s,info,ok,no,command,land,catchOne,inc:t=>clock+=t,fail:b=>fail=b,time:()=>clock};
}
for(const breed of ['siamese','samoyed']){
  const {s,info,ok,no,inc,fail,time}=fixture(breed);
  // Existing bed coordinates and contents remain stable through an upgrade.
  const ten=copy(s.config.garden),kind=info().kind;
  ten.homes[kind].plots.length=10;delete ten.homes[kind].groups;
  delete ten.river;delete ten.stock.riverFish;
  const migrated=garden.clean(ten,now,kind);
  assert.deepEqual(migrated.homes[kind].plots.slice(0,10),ten.homes[kind].plots);
  assert.equal(migrated.homes[kind].plots.length,26);
  assert.equal(migrated.stock.riverFish,0);
  assert.equal(H.plots.length,26);
  const floor=new H.Floor(s.config.habitat,.33);
  for(const spot of river.spots){
    assert(floor.route({x:0,z:.4},{x:spot.x+.45,z:21.02},.32));
    assert(!floor.free({x:spot.x,z:22}));
  }
  const before=info().plots[0],target=info().plots[17];
  const move={slot:0,destination:17,plotRevision:info().plotRevision};
  ok('swapBeds',move);
  no('swapBeds',move);
  s.config.garden=garden.clean(s.config.garden,now,kind);
  assert.deepEqual(info().plots[17],before);
  assert.deepEqual(info().plots[0],{...target,group:'crop'});
  assert.equal(info().plots[17].group,'crop');
  ok('harvest',{slot:17,id:before.id,start:before.start});
  assert.equal(info().plots[17].group,'flower','after a legacy swap, bare soil follows its physical field');
  no('plant',{slot:17,id:'carrot',seedBook:true});
  ok('plant',{slot:17,id:'daisy',seedBook:true});
  no('riverCast',{...cast,bait:'2'});
  no('riverCast',{...cast,spot:'yard'});
  no('riverCast',{...cast,across:Infinity});
  const p=ok('riverCast',cast).plan;
  no('riverCast',{...cast,serial:0});
  no('riverKeep');
  no('riverLand',{trace:[p.dipAt],ticks:400});
  ok('riverCancel');no('riverCancel');
  const plan=ok('riverCast',cast).plan;
  const r=play(plan),proof=ticksBack(r);
  no('riverLand',proof);
  inc(elapsed(r));
  no('riverLand',{...proof,breed:breed==='siamese'?'samoyed':'siamese'});
  no('riverLand',{...proof,serial:p.serial});
  fail(true);no('riverLand',proof);fail(false);
  assert.equal(info().stock.rice,0);
  const landing=ok('riverLand',proof);
  assert(landing.first&&landing.catch.id===plan.id);
  assert.deepEqual(landing.bonus,{count:1,rice:1});
  assert.equal(info().river.log[plan.id].at,time());
  assert.equal(info().stock.riverFish,0);
  no('riverLand',proof);
  assert.equal(info().stock.rice,1);
  no('riverCancel');
  no('riverCast',cast);
  // Re-open a landed but undecided creel after a simulated interruption.
  inc(86400000);s.config.garden=garden.clean(copy(s.config.garden),time(),kind);
  assert.equal(info().river.landed.id,plan.id);
  fail(true);no('riverKeep');fail(false);
  ok('riverKeep');no('riverKeep');no('riverRelease');
  assert.equal(info().stock.riverFish,1);
  ok('craft',{id:'riverMeal'});no('craft',{id:'riverMeal'});
  assert.equal(info().stock.riverFish,0);assert.equal(info().stock.riverMeal,1);
  s.state.lastMealAt=0;s.state.stats.fullness=13;
  ok('serve',{id:'riverMeal'});no('serve',{id:'riverMeal'});
  assert.equal(info().stock.riverMeal,0);
  assert(s.state.stats.fullness>13);
}
{
  const {s,info,ok,no,land}=fixture();
  const caught=land();
  ok('riverTank');
  const fish=info().river.tank[0];
  assert.equal(fish.uid,caught.catch.serial);
  assert.equal(fish.id,caught.catch.id);
  assert.equal(fish.cm,caught.catch.cm);
  no('riverFree',{id:'bogus',uid:fish.uid});
  ok('riverFree',{id:caught.catch.id,uid:fish.uid});
  no('riverFree',{id:caught.catch.id,uid:fish.uid});
  assert.equal(info().river.tank.length,0);
  const prize=id=>{
    const p=ok('riverCast',cast).plan;
    Object.assign(s.config.garden.river.pending,{id,cm:river.fish(id).max,seed:331});
    return land({...p,id,cm:river.fish(id).max,seed:331});
  };
  prize('letter');no('riverTank');ok('riverKeep');no('riverKeep');
  assert.deepEqual(info().river.letters,[3]);
  prize('boot');ok('riverKeep');assert.equal(info().stock.flax,1);
  prize('moon');ok('riverRelease');
  assert.equal(info().stock.riverFish,0);
  prize('moon');ok('riverTank');prize('cherry');ok('riverTank');
  prize('lotus');ok('riverTank');no('riverRelease');
  assert.deepEqual(info().river.tank.map(v=>v.id),['moon','cherry','lotus']);
  assert.equal(info().river.log.moon.count,2);
  const expired=ok('riverCast',cast).plan;
  no('riverLand',{ticks:1,trace:[expired.seed]});
  ok('riverCancel');
  const bad=river.clean({tank:['unknown','boot'],log:{moon:{at:-80,count:4}},letters:[NaN,1,1,4]});
  assert.deepEqual(bad,{...river.fresh(),letters:[1]});
}
{
  const {s,ok,no,info,land,fail,time,inc}=fixture();
  const legacy=river.clean({serial:2,log:{moon:{count:2,best:28,at:time()}},tank:['moon','moon']});
  s.config.garden.river=legacy;
  const [a,b]=info().river.tank;
  assert.notEqual(a.uid,b.uid);
  assert.equal(a.cm,null);assert.equal(b.at,null);
  const store=()=>{
    let data;
    s.write=doc=>{data=copy(doc);return true;};
    assert(s.persist(true));
    const normalized=local.decodeBackup(JSON.stringify(data));
    assert.deepEqual(normalized.config.garden,data.config.garden);
    assert.deepEqual(normalized.config.habitat,data.config.habitat);
    assert.deepEqual(normalized.config.otherHabitat,data.config.otherHabitat);
    assert.deepEqual(sync.portable(data).config.garden.river,data.config.garden.river);
    const other=new local.LocalSession({data,now:time});
    assert.deepEqual(other.gardenInfo().river,info().river);
  };
  fail(true);no('riverFree',{uid:a.uid,id:a.id});fail(false);
  store();
  ok('riverFree',{uid:a.uid,id:a.id});
  no('riverFree',{uid:a.uid,id:a.id});
  assert.deepEqual(info().river.tank,[b]);
  store();
  const original=copy(s.config.habitat),empty=copy(original);
  empty.stored.push(...empty.items.splice(0));
  assert(s.furnish(empty));assert(!info().river.hasTank);
  const award=(id,cm,seed)=>{
    const plan=ok('riverCast',cast).plan;
    Object.assign(s.config.garden.river.pending,{id,cm,seed});
    return land({...plan,id,cm,seed});
  };
  award('silver',10,23);ok('riverTank');
  const record=award('silver',19,7331);
  assert(record.catch.record);
  store();
  ok('riverTank');no('riverCook');no('riverRelease');no('riverKeep');
  assert.deepEqual(info().river.tank.slice(1).map(f=>[f.id,f.cm,f.seed]),[['silver',10,23],['silver',19,7331]]);
  const large=info().river.tank.at(-1);
  const oldMeal=info().stock.riverMeal;
  award('star',51,232);ok('riverCook');no('riverCook');no('riverKeep');
  assert.equal(info().stock.riverMeal,oldMeal+1);
  assert.equal(info().stock.riverFish,0);
  assert(s.adoptSlot({breed:'samoyed',confirmed:true,slot:1}));
  assert.equal(info().kind,'dog');assert.deepEqual(info().river.tank.at(-1),large);
  ok('riverFree',{id:large.id,uid:large.uid});
  assert.equal(info().river.log.silver.best,19);
  assert(s.updatePet({breed:'siamese'}));assert(s.furnish(original));
  assert.equal(info().river.tank.at(-1).cm,10);store();
  // A long round can finish on the second bite, including an interruption.
  const plan=ok('riverCast',cast).plan;
  Object.assign(plan,{id:'star',seed:9372,cm:51});
  Object.assign(s.config.garden.river.pending,plan);
  const round=play(plan,12,'second');
  assert(round.ticks>2048);
  inc(elapsed(round)+55000);
  ok('riverLand',ticksBack(round));ok('riverRelease');
  assert.equal(info().river.log.star.count,2);
}
// Replay legal rolls through the normal landing and inventory decisions.
// A field-guide entry alone must never become a resident, even after reload.
{
  const {s,info,ok,no,catchOne,time}=fixture();
  assert.deepEqual(info().river.tank,[]);
  no('riverTank');
  const rewards={1:1,5:2,10:3,16:4,22:5};
  const collected=[];
  for(const {id,tank,aquariumOnly} of river.species){
    if(!tank)continue;
    const count=collected.length+1,rice=rewards[count];
    assert.deepEqual(catchOne(id).bonus,rice?{count,rice}:undefined,id);
    if(aquariumOnly){
      no('riverCook');no('riverKeep');
      ok('riverRelease');no('riverTank');
      assert.equal(catchOne(id).bonus,undefined);
    }
    assert.deepEqual(info().river.tank.map(v=>v.id),collected);
    ok('riverTank');no('riverTank');
    collected.push(id);
  }
  assert.equal(info().stock.riverMeal,0);
  assert.equal(info().stock.riverFish,0);
  assert.equal(catchOne('orca').bonus,undefined);ok('riverTank');
  assert.equal(info().stock.rice,15);
  const residents=info().river.tank;
  assert.deepEqual(residents.map(v=>v.id),[...collected,'orca']);
  assert.equal(new Set(residents.map(v=>v.uid)).size,residents.length);
  let saved;
  s.write=doc=>{saved=copy(doc);return true;};
  assert(s.persist(true));
  const restored=new local.LocalSession({data:local.decodeBackup(JSON.stringify(saved)),now:time});
  assert.deepEqual(restored.gardenInfo().river.tank,residents);
  assert.equal(restored.gardenInfo().stock.rice,15);
  for(const {id,uid} of residents)ok('riverFree',{id,uid});
  assert.equal(info().river.log.orca.count,3);
  assert.equal(catchOne('orca').bonus,undefined);ok('riverRelease');
  assert.equal(info().stock.rice,15);
  assert.deepEqual(river.clean(copy(s.config.garden.river)).tank,[]);
  assert.deepEqual(river.clean({serial:residents.length,tank:residents,log:{}}).tank,[]);
}
// Only verified fish change the streak. Alternating two familiar species
// still counts, while a new species immediately resets the bonus.
{
  const {s,ok,no,catchOne,info}=fixture();
  const streak=()=>s.config.garden.river.variety;
  for(const id of ['silver','reed']){
    catchOne(id);ok('riverRelease');
    assert.deepEqual(streak(),{last:id,repeats:0});
  }
  for(let n=1;n<=8;n++){
    const id=n%2?'silver':'reed';
    assert.equal(catchOne(id).bonus,undefined);ok('riverRelease');
    assert.deepEqual(streak(),{last:id,repeats:Math.min(n,6)});
  }
  const before=copy(streak());
  ok('riverCast',cast);no('riverLand',{trace:[],ticks:1});ok('riverCancel');
  assert.deepEqual(streak(),before);
  for(const id of ['letter','boot']){
    assert.equal(catchOne(id).bonus,undefined);ok('riverKeep');
    assert.deepEqual(streak(),before);
  }
  const saved=copy(s.config.garden.river);
  assert.deepEqual(river.clean(saved),saved);
  assert(!river.clean({...saved,variety:{last:'boot',repeats:3}}).variety);
  assert(!river.clean({...saved,variety:{last:'orca',repeats:3}}).variety);
  assert.equal(catchOne('jelly').bonus,undefined);ok('riverRelease');
  assert.deepEqual(streak(),{last:'jelly',repeats:0});
  assert.equal(info().stock.rice,1);
}
// Old records count toward the next milestone without paying for the past.
// A full bag must never lose a catch or defer a reward to the next cast.
for(const rice of [998,999]){
  const {s,info,ok,no,catchOne}=fixture();
  const log={};
  for(const id of ['silver','lantern','reed','bass','boot','letter']){
    log[id]={count:1,at:now,best:river.fish(id).min};
  }
  s.config.garden.river=river.clean({serial:6,log});
  assert.equal(catchOne('reed').bonus,undefined);ok('riverRelease');
  assert.equal(info().stock.rice,0);
  s.config.garden.stock.rice=rice;
  const fish=catchOne('orca');
  assert.deepEqual(fish.bonus,rice===998?{count:5,rice:1}:undefined);
  assert.equal(info().stock.rice,999);
  ok('riverTank');no('riverTank');
  assert.equal(info().river.tank[0].uid,fish.catch.serial);
  ok('riverCast',{...cast,bait:3});ok('riverCancel');
  assert.equal(catchOne('orca').bonus,undefined);ok('riverRelease');
  assert.equal(info().stock.rice,998);
}
// All geometry is finite, the line bends in world metres, and a room
// teardown releases the shader and the single instanced shoal.
{
  const view={room:{base:new T.Group()},mats:{china:finishMaterial(),ink:new T.MeshBasicMaterial()}};
  const scene=new RiverScene(view,river);
  let disposed=0;
  for(const m of [scene.stream.material,scene.school.material])m.addEventListener('dispose',()=>disposed++);
  function valid(node){
    node.traverse(obj=>{
      for(const attr of Object.values(obj.geometry?.attributes||{}))assert(attr.array.every(Number.isFinite));
      if(obj.geometry?.index)assert(obj.geometry.index.array.every(i=>i>=0&&i<obj.geometry.attributes.position.count));
    });
  }
  valid(scene.rocks);
  assert.equal(scene.school.count,12);
  let t=0;
  for(const f of river.species){
    const model=specimen(view.mats,f);valid(model);release(model);
    for(const spot of river.spots){
      const round=new river.Round({id:f.id,seed:783,cm:f.min});
      const game={active:true,spot,along:0,round,aim:{x:1,reach:.92},catchAt:t};
      for(let k=0;k<350&&!round.done;k++){
        round.advance(.1);t+=.1;
        if(round.phase==='dip')round.press(true);
        if(round.phase==='reel')round.press(round.tension<.69);
        scene.animate(t,view,game);
        assert(scene.rod.float.position.toArray().every(Number.isFinite));
        assert(scene.rod.thread.geometry.attributes.position.array.every(Number.isFinite));
        assert(Math.abs(scene.rod.float.position.x)>.75);
      }
      assert.equal(round.phase,'caught');
      scene.animate(t+1,view,{...game,round:null,landed:round.plan});
      assert(scene.catch.visible);
      valid(scene.catch);
    }
  }
  scene.animate(34,view,{active:false});
  assert(!scene.rod.root.visible&&!scene.catch.visible);
  view.mats.china.uniforms.season.value=1;
  view.day={night:true};scene.animate(35,view,{active:false});
  assert(scene.flies?.visible);valid(scene.flies);
  scene.flies.material.addEventListener('dispose',()=>disposed++);
  view.day.wet=true;scene.animate(36,view,{active:false});assert(!scene.flies.visible);
  view.day.wet=false;view.mats.china.uniforms.season.value=3;
  scene.animate(37,view,{active:false});assert(!scene.flies.visible);
  release(view.room.base);assert.equal(disposed,3);view.mats.china.dispose();view.mats.ink.dispose();
}
{
  const eye=petEyeHeight({breed:'siamese',species:'cat'});
  assert(eye<petEyeHeight({breed:'husky',species:'dog'}));
  const tank=new RiverTank(river,eye), records=river.species.filter(f=>f.tank)
    .map(({id,min,max},i)=>({id,cm:Math.round((min+max)/2),uid:i+1,seed:29+i,at:now}));
  function checkResidents(expected){
    // Ambient shoals used to bypass the selectable fish map. Count every
    // rendered instance, including fish without a matching collection UID.
    let rendered=0,reef=false;
    tank.scene.traverse(o=>{
      if(o.isInstancedMesh)rendered+=o.count;
      else if(o.geometry?.attributes.color){
        o.geometry.computeBoundingBox();
        if(o.geometry.boundingBox.max.z<0&&o.visible)reef=true;
      }
    });
    assert(reef,'empty or populated tanks retain underwater scenery');
    assert.equal(rendered,expected.length);
    assert.equal(tank.fish.size,expected.length);
    for(const record of expected)assert.equal(tank.fish.get(record.uid)?.id,record.id);
  }
  tank.fill([]);tank.update(1,390,844);checkResidents([]);
  assert.equal(tank.pick(195,422,390,844),undefined);
  // The first catch should be easy to find on a narrow phone screen.
  for(const record of records){
    tank.fill([record]);tank.update(.1,390,844);checkResidents([record]);
    const p=tank.position(record.uid);
    assert(Math.abs(p.x)<1&&Math.abs(p.y)<1,record.id);
    assert.equal(tank.pick(195*(1+p.x),422*(1-p.y),390,844),record.uid);
  }
  const another={...records[0],cm:river.fish(records[0].id).max,seed:39,uid:111};
  const all=[...records,another], before=copy(all);
  tank.fill(all,another.uid);
  tank.update(0,844,390);
  checkResidents(all);
  assert.equal(tank.fish.get(111).rhythm.getZ(1),1);
  assert.notEqual(tank.fish.get(111).size,tank.fish.get(1).size);
  const orca=tank.batches.find(b=>b.id==='orca').list[0];
  for(const b of tank.batches){
    assert(b.mesh.isInstancedMesh);
    for(const attr of Object.values(b.mesh.geometry.attributes))assert(attr.array.every(Number.isFinite));
    if(['bass','reed'].includes(b.id)){
      const ratio=orca.size/b.list[0].size;assert(ratio>=2&&ratio<=3);
    }
  }
  for(const {uid} of all){
    const p=tank.position(uid);
    assert(Math.abs(p.x)<1&&Math.abs(p.y)<1);
    assert.equal(tank.pick(422*(p.x+1),195*(1-p.y),844,390),uid);
  }
  const initial=tank.camera.position.clone(),rot=tank.camera.rotation.clone();
  tank.selected=1;
  assert.equal(tank.fish.get(111).rhythm.getZ(1),0);
  for(let i=0;i<310;i++){
    tank.update(.1,844,390);
    assert(tank.camera.rotation.equals(rot));
    for(const f of tank.fish.values())assert(f.at.z< -3.43&&f.at.y>.39);
  }
  // Picking a distant lane from the register reveals it once on portrait
  // screens. Looking elsewhere after that should not be overridden.
  const sword=records.find(f=>f.id==='sword').uid;
  tank.update(0,390,844);
  assert(Math.abs(tank.position(sword).x)>1);
  tank.selected=sword;
  tank.update(0,390,844);
  const revealed=tank.position(sword);
  assert(Math.abs(revealed.x)<1&&Math.abs(revealed.y)<1);
  assert.equal(tank.pick(195*(1+revealed.x),422*(1-revealed.y),390,844),sword);
  tank.rotate(-.76,.17);
  assert(!tank.camera.rotation.equals(rot));
  const manual=tank.camera.rotation.clone();
  assert(Math.abs(tank.position(sword).x)>1);
  tank.update(1,390,844);
  assert(tank.camera.rotation.equals(manual));
  assert(tank.camera.position.equals(initial));
  assert.deepEqual(all,before);
  let freed=0;
  const count=tank.batches.length;
  for(const {mesh} of tank.batches)mesh.addEventListener('dispose',()=>freed++);
  tank.fill([]);
  assert.equal(freed,count);
  tank.update(1,390,844);checkResidents([]);
  assert.equal(tank.batches.length,0);
  tank.dispose();
  assert.equal(tank.scene.children.length,0);
}
globalThis.window={QPetLocale:locale};
await import('../mobile/gardenLabels.js');
for(const label of [...river.lures,...river.spots.map(s=>s.name),...river.notes,...river.species.map(f=>f.name)]){
  for(const code of Object.keys(locale.names).slice(1))assert.notEqual(locale.translate(label,code),label);
}
console.log('Angling:',played,'replayed 15–120 Hz catches, all sites and seasons, both homes, atomic pantry/tank/letter decisions, migration, 3D geometry and six languages passed.');
