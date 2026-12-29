import assert from 'node:assert/strict';
import * as T from '../renderer/three.js';
import H from '../shared/habitat.js';
import river from '../shared/angling.js';
import garden from '../shared/garden.js';
import locale from '../shared/locale.js';
import local from '../shared/localSession.js';
import {RiverScene,specimen} from '../mobile/riversideScene.js';
import {finishMaterial} from '../mobile/surfaces.js';
import {release} from '../mobile/craft.js';

const now=Date.now()-3*86400000;
const cast={spot:'pool',bait:1,across:.27,reach:.92};
const copy=item=>JSON.parse(JSON.stringify(item));
function play(plan,hz=60,how='normal'){
  const round=new river.Round(plan);
  let frames=0;
  while(!round.done&&frames++<hz*35){
    if(round.phase==='nibble'&&how==='early')round.press(true);
    if(round.phase==='dip'&&how!=='late')round.press(true);
    if(round.phase==='reel'){
      if(how==='normal'){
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
    const held=play(plan,30,'hold');
    if(!f.level)assert.equal(held.phase,'caught');
    else assert.equal(held.reason,'line');
  }
}
// Conditions favour specific species. A first cast always has an easy
// bite, even with the silver lure on a stormy night.
{
  const sky={hour:21,season:'summer',rainRate:3};
  const first=river.pool(cast,sky);
  assert(Object.keys(first).every(id=>river.fish(id).level===0));
  const log={silver:{}},night=river.pool(cast,sky,log);
  assert(night.star&&night.moon&&night.raindrop&&night.lotus&&night.boot&&night.letter);
  const day=river.pool(cast,{hour:11,season:'winter'},log);
  assert(day.frost&&!day.moon&&!day.raindrop&&!day.star&&!day.lotus);
  assert(river.pool({...cast,spot:'rushes',reach:.16,bait:0},sky,log).reed>night.reed);
  assert(river.pool({...cast,spot:'bridge'},sky,log).letter>night.letter);
  assert(!river.pool({...cast,reach:.21},sky,log).star);
  const all=new Set();
  for(const season of ['winter','spring','summer','autumn']){
    for(const site of river.spots)for(const hour of [3,7,13,18]){
      const req={...cast,spot:site.id};
      for(let i=0;i<512;i++){
        const seen=river.select(req,{season,hour,rainRate:2},log,()=>i/512);
        const f=river.fish(seen.id);
        assert(f&&seen.cm>=f.min&&seen.cm<=f.max&&seen.seed>0);
        all.add(f.id);
      }
    }
  }
  assert.equal(all.size,river.species.length);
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
  return {s,info,ok,no,command,land,inc:t=>clock+=t,fail:b=>fail=b,time:()=>clock};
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
  assert.deepEqual(info().plots[0],target);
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
  const landing=ok('riverLand',proof);
  assert(landing.first&&landing.catch.id===plan.id);
  assert.equal(info().river.log[plan.id].at,time());
  assert.equal(info().stock.riverFish,0);
  no('riverLand',proof);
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
  assert.deepEqual(info().river.tank,[caught.catch.id]);
  no('riverFree',{id:'bogus',index:0});
  ok('riverFree',{id:caught.catch.id,index:0});
  no('riverFree',{id:caught.catch.id,index:0});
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
  prize('lotus');no('riverTank');ok('riverRelease');
  assert.deepEqual(info().river.tank,['moon','cherry']);
  assert.equal(info().river.log.moon.count,2);
  const expired=ok('riverCast',cast).plan;
  no('riverLand',{ticks:1,trace:[expired.seed]});
  ok('riverCancel');
  const bad=river.clean({tank:['unknown','boot'],log:{moon:{at:-80,count:4}},letters:[NaN,1,1,4]});
  assert.deepEqual(bad,{...river.fresh(),letters:[1]});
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
      for(let k=0;k<70&&!round.done;k++){
        round.advance(.1);t+=.1;
        if(round.phase==='dip')round.press(true);
        if(round.phase==='reel')round.press(round.tension<.69);
        scene.animate(t,view,game);
        assert(scene.rod.float.position.toArray().every(Number.isFinite));
        assert(scene.rod.thread.geometry.attributes.position.array.every(Number.isFinite));
        assert(Math.abs(scene.rod.float.position.x)>.75);
      }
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
globalThis.window={QPetLocale:locale};
await import('../mobile/gardenLabels.js');
for(const label of [...river.lures,...river.spots.map(s=>s.name),...river.notes,...river.species.map(f=>f.name)]){
  for(const code of Object.keys(locale.names).slice(1))assert.notEqual(locale.translate(label,code),label);
}
console.log('Angling:',played,'replayed 15–120 Hz catches, all sites and seasons, both homes, atomic pantry/tank/letter decisions, migration, 3D geometry and six languages passed.');
