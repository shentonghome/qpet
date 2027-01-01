'use strict';
const assert=require('node:assert/strict');
const G=require('../shared/garden');
const H=require('../shared/habitat');
const core=require('../shared/petCore');
const {LocalSession}=require('../shared/localSession');
const copy=value=>JSON.parse(JSON.stringify(value));
const clock=Date.now()-7*86400000;

function fixture(breed='siamese'){
  let time=clock,fail=false,saved,revision=0;
  const s=new LocalSession({now:()=>time,write:(data,commit)=>{
    if(fail)return false;
    if(commit)revision++;
    saved=copy(data);
  }});
  assert(s.adopt({breed}));
  s.state.lastMealAt=s.state.lastDrinkAt=time-5*60000;
  s.state.stats.fullness=19;s.state.stats.hydration=21;
  s.saveConfig({littleWorld:true});
  const info=()=>s.gardenInfo(),bowl=type=>info().bowls.find(b=>b.type===type);
  const request=(type,op,more={})=>{
    const {breed,kind}=info(),{id,item,token,revision}=bowl(type);
    return {breed,kind,id,item,token,revision,op,...more};
  };
  const ok=req=>{
    const result=s.gardenAct(req);
    assert(result.ok,JSON.stringify({req,result}));
    return result;
  };
  const no=req=>{
    const before=copy({config:s.config,state:s.state,keeper:s.keeper,saved:revision});
    assert.equal(s.gardenAct(req).ok,false,JSON.stringify(req));
    assert.deepEqual(copy({config:s.config,state:s.state,keeper:s.keeper,saved:revision}),before);
  };
  return {s,info,bowl,request,ok,no,when:()=>time,advance:t=>time+=t,
    reject:value=>{fail=value;},saved:()=>saved,revision:()=>revision};
}

// Four legacy mixed beds belong to the family member who was active on
// upgrade. No duplicate plot, inventory or water bonus after a second read.
{
  const legacy={version:1,stock:{daisy:5,cotton:9},plots:['daisy','cotton','carrot','pumpkin'].map(id=>({
    id,start:clock-350000,end:clock+5000,watered:true
  }))};
  const first=G.clean(legacy,clock,'dog');
  assert.equal(first.homes.dog.plots[0].id,'daisy');
  assert.equal(first.homes.cat.plots[0].id,'pumpkin');
  assert.equal(first.stock.daisy,5);
  assert.deepEqual(G.clean(copy(first),clock,'cat'),first);
  assert.equal(G.progress(first.homes.dog.plots[2],clock+5001).ready,true);
  assert.equal(first.homes.dog.plots.filter(p=>p.id).length,4);
  assert.equal(first.homes.dog.plots.length,H.plots.length);
}

// Shapes are keyed by stage. Time away can wilt a plant but never destroy
// it. A second observed shower cannot accelerate the same harvest twice.
{
  const f=fixture();
  const {s,ok,no,advance,info,when}=f;
  assert.equal(G.crops.filter(c=>c.group==='crop').length,8);
  assert.equal(G.crops.filter(c=>c.group==='flower').length,8);
  assert.equal(G.recipes.filter(c=>c.kind==='meal').length,20);
  for(const c of G.crops){
    const slot=c.group==='flower'?6:c.group==='fiber'?9:2;
    ok({op:'plant',slot,id:c.id});
    no({op:'plant',slot,id:c.id});
    const raw=s.config.garden.homes.cat.plots[slot];
    const stages=[.01,.1,.45,.9,1].map(k=>G.progress(raw,raw.start+(raw.end-raw.start)*k).phase);
    assert.deepEqual(stages,[0,1,2,3,4]);
    const initial=info().plots[slot].remaining;
    assert(!G.rain(s.config.garden,{rainRate:2,preview:true},when()));
    assert(!G.rain(s.config.garden,{rainRate:2,manual:true},when()));
    assert(!G.rain(s.config.garden,{rainRate:2,observedAt:when()-2*3600000},when()));
    assert(!G.rain(s.config.garden,{rainRate:0},when()));
    assert(G.rain(s.config.garden,{rainRate:2,observedAt:when()},when()));
    assert.equal(info().plots[slot].remaining,Math.ceil(initial*.7));
    const after=copy(s.config.garden);
    assert(!G.rain(s.config.garden,{rainRate:2,observedAt:when()},when()+5000));
    assert.deepEqual(s.config.garden,after);
    no({op:'water',slot});
    advance(25*3600000);
    assert(info().plots[slot].dry);
    ok({op:'water',slot});
    assert(!info().plots[slot].dry);
    ok({op:'harvest',id:c.id,slot});
    assert.equal(info().stock[c.id],c.yield);
  }
  for(const r of G.recipes){
    if(r.kind!=='meal')continue;
    for(const id of Object.keys(r.cost)){
      assert.equal(G.supplies.find(c=>c.id===id)?.group,id==='riverFish'?'fish':'crop');
      s.config.garden.stock[id]=8;
    }
    ok({op:'craft',id:r.id});
    s.state.stats.fullness=20;s.state.stats.hydration=20;
    if(r.species==='dog')no({op:'serve',id:r.id});
    else{
      ok({op:'serve',id:r.id});
      assert.equal(info().stock[r.id],0);
      const n=G.nutrition(r.id);
      assert.equal(s.state.stats.fullness,20+n.fullness*(r.group==='meal'?2:1));
      assert.equal(s.state.stats.hydration,20+n.hydration*(r.group==='soup'?2:1));
    }
  }
}

// Real showers reach potted flowers in both yards, but stop at the eave.
// Pots still in the studio's storage keep their last position when shelved.
{
  const g=G.fresh(clock);
  const beds=kind=>({kind,items:[3.1,4,6.1].map((z,i)=>({type:'flowerpot',id:i+1,z})),
    stored:[{type:'flowerpot',id:4,z:7.3}]});
  const houses={habitat:beds('dog'),otherHabitat:beds('cat')};
  for(const home of Object.values(g.homes)){
    for(const id of [1,2,3,4])home.pots[id]=copy(home.plots[5]);
    home.nursery.push(copy(home.plots[5]));
  }
  assert(G.rain(g,{rainRate:.23,observedAt:clock},clock,houses));
  for(const home of Object.values(g.homes)){
    assert.deepEqual(Object.values(home.pots).map(p=>p.watered),[false,false,true,false]);
    assert.equal(home.nursery[0].watered,false);
  }
  houses.habitat.items[0].z=6.4;
  assert(!G.rain(g,{rainRate:32,observedAt:clock},clock+24000,houses));
  assert.equal(g.homes.dog.pots[1].watered,false);
}

// Transfer between an outdoor bed, nursery tray and a pot retains time,
// including a stored pot. A deleted pot returns the living plant once.
{
  const f=fixture(),{s,ok,no,advance,info}=f;
  const layout=copy(s.config.habitat),id=H.nextId(layout);
  const pot={id,type:'flowerpot',q:0,color:0,x:4.13,z:10.44};
  layout.items.push(pot);assert(s.furnish(layout));
  const previous=info().plots[4];
  ok({op:'lift',id:'daisy',slot:4,start:previous.start});
  const transplant={op:'transplant',id:'daisy',item:id,index:0,start:previous.start};
  no({...transplant,item:99999});no({...transplant,start:previous.start+1});
  ok(transplant);no(transplant);
  const flower=()=>info().pots.find(p=>p.item===id);
  assert.equal(flower().start,previous.start);
  assert.equal(info().nursery.length,0);
  advance(9*3600000);
  assert(!flower().faded);
  advance(39*3600000);
  assert(flower().faded);
  ok({op:'prune',id:'daisy',item:id});
  no({op:'prune',id:'daisy',item:id});
  assert.equal(info().stock.daisy,1);
  assert.equal(flower().phase,2);
  const bed=copy(s.config.habitat),found=bed.items.findIndex(f=>f.id===id);
  bed.stored.push(...bed.items.splice(found,1));
  assert(s.furnish(bed));
  assert(!flower());assert.equal(info().nursery.length,0);
  assert(s.furnish(layout));
  assert.equal(flower().phase,2);
  bed.stored=[];
  f.reject(true);
  assert(!s.furnish(bed));assert(flower());
  f.reject(false);
  assert(s.furnish(bed));
  assert.equal(info().nursery.length,1);
  assert(s.furnish(bed));assert.equal(info().nursery.length,1);
  ok({op:'transplant',id:'daisy',index:0,slot:4,start:info().nursery[0].start});
  assert.equal(info().plots[4].phase,2);
  no({op:'transplant',id:'daisy',index:0,slot:6,start:previous.start});
}

// Overfilled shelves, duplicate ids and an editor for the other house
// cannot drop stored dishes or refund their contents behind the player's back.
{
  const {s,info,request,ok,revision}=fixture('golden');
  s.config.garden.stock.jerkyMeal=3;
  ok(request('dish','fill',{id:'jerkyMeal',quantity:'all'}));
  const draft=copy(s.config.habitat),dish=draft.items.find(f=>f.type==='dish');
  draft.items=draft.items.filter(f=>f!==dish);
  draft.stored=Array.from({length:H.capacity-1},(_,i)=>({...dish,id:400+i}));
  draft.stored.push(dish);
  assert(s.furnish(draft));
  const serial=revision();
  assert(!s.furnish({...draft,kind:'cat'}));
  assert(!s.furnish({...draft,stored:[...draft.stored,{...dish,id:2000}]}));
  assert(!s.furnish({...draft,stored:[...draft.stored.slice(0,-1),draft.items[0]]}));
  assert.equal(revision(),serial);
  assert.equal(info().stock.jerkyMeal,0);
  assert(s.furnish({...draft,stored:undefined}));
  assert.equal(s.config.habitat.stored.length,H.capacity);
  assert.equal(info().stock.jerkyMeal,0);
  draft.items.push(draft.stored.pop());
  assert(s.furnish(draft));
  assert.equal(info().bowls.find(b=>b.item===dish.id).qty,3);
}

// Metadata presented to each breed must match what its session accepts.
for(const {id,species} of core.BREEDS){
  const f=fixture(id),{s,info,ok,no,request,bowl,advance}=f;
  assert.equal(info().species,species);
  assert.equal(info().kind,species);
  assert.equal(info().recipes.filter(r=>r.favorite&&r.suitable).length,1);
  const ids=species==='dog'?['jerkyMeal','tunaMeal']:['starMeal','chewMeal'];
  const [food,other]=ids;
  s.config.garden.stock[food]=3;s.config.garden.stock[other]=1;
  no({op:'serve',id:other});
  no(request('dish','fill',{id:other,quantity:1}));
  no(request('water','fill',{id:food,quantity:1}));
  no(request('dish','fill',{id:'kibble',quantity:-1}));
  no(request('dish','fill',{id:'spring',quantity:1}));
  no(request('dish','fill',{id:'wreath',quantity:1}));
  no(request('dish','fill',{id:'__proto__',quantity:1}));
  const add=request('dish','fill',{id:food,quantity:'all'});
  const stats={...s.state.stats},xp=s.keeper.xp10;
  f.reject(true);no(add);f.reject(false);
  ok(add);no(add);
  assert.equal(info().stock[food],0);
  assert.deepEqual(s.state.stats,stats);
  const bite=request('dish','bite');
  no({...bite,breed:'not-a-pet'});no({...bite,kind:species==='cat'?'dog':'cat'});
  no({...bite,token:0});
  f.reject(true);no(bite);f.reject(false);
  const serial=f.revision();
  ok(bite);no(bite);
  assert.equal(f.revision(),serial+1);
  assert.equal(bowl('dish').qty,2);
  assert.equal(s.state.stats.fullness,stats.fullness+9);
  assert.equal(s.state.life.lastCare.ownFeed,f.when());
  assert.equal(s.state.totalInteractions||0,0);
  assert.equal(s.keeper.xp10,xp);
  assert.equal(f.saved().config.garden.homes[species].bowls[bite.item].qty,2);
  const refill=request('dish','fill',{id:'kibble',quantity:'all'});
  ok(refill);no(refill);
  assert.equal(info().stock[food],2);
  assert.equal(bowl('dish').qty,3);
  advance(800);
  const interrupted=request('dish','bite');
  assert(s.interact('feed').ok);
  no(interrupted);
  assert.equal(bowl('dish').qty,3);
  const afterHand=s.keeper.xp10;
  advance(1000);
  const lap=request('water','bite');
  ok(lap);no(lap);
  assert.equal(s.state.life.lastCare.ownWater,f.when());
  assert.equal(s.state.stats.hydration,stats.hydration+21);
  assert.equal(s.keeper.xp10,afterHand);
  ok(request('water','empty'));
  no(request('water','bite'));
  ok(request('water','fill',{id:'spring',quantity:'all'}));
  assert.equal(bowl('water').qty,5);
  if(species==='dog'){
    advance(710);
    ok(request('waterBowl','bite'));
    assert.equal(bowl('waterBowl').qty,1);
    assert.equal(bowl('water').qty,5);
  }
  for(const target of s.config.habitat.items.filter(item=>['dish','water','waterBowl'].includes(item.type))){
    const route=new H.Floor(s.config.habitat,.31).approach({x:0,z:.4},target);
    assert(route?.at(-1)?.face,'No accessible bowl '+id+' '+target.type);
    const {face,x,z}=route.at(-1);
    assert(Math.hypot(x-face.x,z-face.z)<.68);
  }
}
{
  const f=fixture();
  const {s,ok,request,info}=f;
  s.config.garden.stock.chickenMeal=3;
  ok(request('dish','fill',{id:'chickenMeal',quantity:2}));
  const site=info().bowls.find(b=>b.type==='dish');
  assert(s.adoptSlot({breed:'samoyed',confirmed:true,slot:1}));
  assert.equal(info().kind,'dog');
  assert.equal(info().stock.chickenMeal,1);
  assert.equal(info().bowls.find(b=>b.type==='dish').id,'kibble');
  assert(s.updatePet({breed:'siamese'}));
  assert.equal(info().bowls.find(b=>b.type==='dish').id,'chickenMeal');
  const layout=copy(s.config.habitat);
  layout.items=layout.items.filter(f=>f.id!==site.item);
  f.reject(true);assert(!s.furnish(layout));f.reject(false);
  assert.equal(info().stock.chickenMeal,1);
  assert(s.furnish(layout));assert.equal(info().stock.chickenMeal,3);
  assert(s.furnish(layout));assert.equal(info().stock.chickenMeal,3);
}

const locale=require('../shared/locale');
global.window={QPetLocale:locale};
for(const file of ['labels','gardenLabels'])require('../mobile/'+file);
for(const item of [...G.supplies,...G.recipes]){
  for(const code of Object.keys(locale.names).slice(1)){
    const label=locale.translate(item.name,code);
    assert(label&&label!==item.name,item.name+' '+code);
    if(code!=='ja-JP')assert(!/[\u3400-\u9fff]/.test(label),label+' '+code);
  }
}
console.log('Provisions: mixed legacy plots, 18 crops and flowers, 20 recipes, both homes, 15 breed diets, atomic bowls, interrupted meals, plant recovery and six languages passed.');
