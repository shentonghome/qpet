import assert from 'node:assert/strict';
import local from '../shared/localSession.js';
import H from '../shared/habitat.js';
import G from '../shared/garden.js';
import sky from '../shared/seasons.js';
import catalog from '../shared/catalog.js';

const day=86400000,base=Date.UTC(2026,2,1,0,2),copy=structuredClone;
function fixture(breed='siamese'){
  let now=base,saved,fail=false;
  const boot=data=>new local.LocalSession({data,now:()=>now,write:doc=>{
    if(fail)return false;
    saved=copy(doc);
  }});
  let s=boot();
  assert(s.adopt({breed}));
  s.saveConfig({littleWorld:true});
  const info=()=>s.gardenInfo();
  const request=(op,extra={})=>{
    const {kind,breed,plotRevision,farmRevision}=info();
    return {op,kind,breed,plotRevision,farmRevision,seedBook:true,...extra};
  };
  function ok(op,extra){
    const req=request(op,extra),result=s.gardenAct(req);
    assert(result.ok,JSON.stringify({req,result}));
    return req;
  }
  function deny(op,extra){
    const before=copy(s.config.garden),stats=copy(s.state.stats),outfit=copy(s.state.outfit);
    const req=request(op,extra);
    assert(!s.gardenAct(req).ok,JSON.stringify(req));
    assert.deepEqual(s.config.garden,before);
    assert.deepEqual(s.state.stats,stats);
    assert.deepEqual(s.state.outfit,outfit);
  }
  return {get s(){return s;},info,request,ok,deny,advance:ms=>now+=ms,time:()=>now,
    stock:id=>info().stock[id]||0,fail:value=>fail=value,reload:()=>s=boot(copy(saved))};
}

// Compare the same scene at two rates. Only the light's phase is rescaled,
// so the weather generator, season and crop timestamps remain independent.
function weatherRun(minutes,seconds){
  const arrival=sky.changeTime({},null,base,'begin');
  const c={...arrival,until:base+90000};
  let prev,days=0,weather=0;
  for(let i=0;i<=seconds;i++){
    const now=base+i*1000;
    const worldClock={...c,at:now,phase:c.phase+sky.fastDay*i/(minutes*60),season:c.season+i*1000};
    const next=sky.scene({worldClock},null,null,now);
    if(prev){
      if(next.isDay!==prev.isDay)days++;
      if(next.condition!==prev.condition)weather++;
    }
    prev=next;
  }
  return {days,weather};
}
{
  const rates=[];
  for(const seconds of [89,374,914]){
    for(const minutes of [25,35,40]){
      const result=weatherRun(minutes,seconds);
      if(seconds===89)assert.deepEqual(result,{days:0,weather:0});
      rates.push({minutes,seconds,...result});
    }
    assert.equal(new Set(rates.filter(r=>r.seconds===seconds).map(r=>r.weather)).size,1);
  }
  console.log('Garden clock comparison',rates);
  assert.equal(sky.fastDay,35*60000);
  for(const [i,season] of ['summer','autumn','winter','spring','summer'].entries()){
    const worldClock=sky.checkpoint(null,base);
    assert.equal(sky.calendar({worldClock},base+i*7*day).season,season);
  }
  const old=process.env.TZ;
  try{
    for(const [tz,date,season] of [['Asia/Shanghai','2026-03-01','spring'],['America/Los_Angeles','2026-02-28','winter']]){
      process.env.TZ=tz;
      const cfg={experience:{realTime:true},weather:{enabled:true,mode:'open-meteo',openMeteo:{city:'Unavailable'}}};
      const view=sky.scene(cfg,null,null,base);
      assert.equal(view.date,date);
      assert.equal(view.season,season);
      assert(!view.realWeather&&view.condition);
      assert.equal(Math.floor(view.hour),new Date(base).getHours());
    }
  }finally{
    if(old===undefined)delete process.env.TZ;
    else process.env.TZ=old;
  }
}

// Short cycles are available from the first packet tray, long ones can be
// left overnight, and an old carrot's saved deadline survives migration.
{
  const quick=Object.fromEntries(G.crops.filter(c=>c.minutes<=4).map(c=>[c.id,c.minutes]));
  assert.deepEqual(quick,{carrot:3,pea:4,turnip:2});
  const before=G.fresh(base);
  before.homes.cat.plots[1]={id:'carrot',start:base,end:base+360000,wet:base,watered:false};
  assert.equal(G.clean(before,base+60000,'cat').homes.cat.plots[1].end,base+360000);
  for(const [id,hours] of [['daisy',48],['sunflower',60],['rose',72]]){
    const plant={id,start:base-360000,end:base,wet:base};
    assert.equal(G.progress(plant,base+hours*3600000-1).faded,false);
    assert.equal(G.progress(plant,base+hours*3600000).faded,true);
    assert.equal(G.progress(plant,base+90*day).ready,true);
  }
}

// First harvest, cross-midnight jump and a long absence never credit twice.
for(const breed of ['siamese','yorkie']){
  const f=fixture(breed),{info,ok,deny,stock}=f;
  assert.equal(info().stories.seeds.length,6);
  for(const slot of [2,3,10])ok('plant',{slot,id:'pumpkin',starter:true});
  const prior=copy(f.s.config.garden),keeper=copy(f.s.keeper),pet=copy(f.s.state);
  for(let i=0;i<4;i++)f.s.saveConfig({restUntil:6});
  assert.deepEqual(f.s.config.garden,prior);
  assert.deepEqual(f.s.keeper,keeper);
  assert.deepEqual(f.s.state,pet);
  f.s.saveConfig({experience:{realTime:true}});
  const clock=f.s.config.worldClock;
  f.s.saveConfig({restUntil:6});
  assert.deepEqual(f.s.config.worldClock,clock);
  f.advance(-day);
  f.reload();
  assert.equal(info().plots[2].remaining,75);
  assert(f.s.persist(true));
  f.advance(74999);deny('harvest',{slot:2});
  f.advance(1);f.reload();
  for(const slot of [2,3,10]){
    const old=ok('harvest',{slot,id:'pumpkin'});
    deny('harvest',old);
  }
  assert.equal(stock('pumpkin'),9);
  assert.equal(info().stories.memories.filter(m=>m.op==='harvest').length,1);
  f.advance(day*42);f.reload();
  assert.equal(stock('pumpkin'),9);
  assert(info().plots[4].faded);
  ok('prune',{slot:4,id:'daisy'});
  assert(!info().plots[4].faded&&info().plots[4].remaining>0);
  assert.equal(stock('daisy'),1);
  // All basic seed packets remain reachable with a single pet, even if
  // there is no model, no bird feeding and no picnic or exchange.
  while(info().stories.seeds.length<18){
    const state=info();
    const next=state.crops.find(c=>state.stories.seeds.includes(c.id)&&!state.stories.picked.includes(c.id));
    assert(next,'solo progression blocked');
    const slot=state.plots.findIndex(p=>p.group===next.group&&!p.id);
    ok('plant',{slot,id:next.id});
    f.advance(next.minutes*60000);
    ok('harvest',{slot,id:next.id});
  }
  assert(!info().sharing.unlocked);
  assert(!info().stories.seeds.includes('twinDaisy'));
  assert(!info().recipes.some(r=>r.id==='starVase'));
  f.reload();
  assert.equal(info().stories.seeds.length,18);
}

// Run every dish for both species. Start with exactly two sets of materials
// to catch duplicate spends, then test direct consumption and a real basket.
assert.equal(G.recipes.filter(r=>r.kind==='meal').length,20);
assert.equal(G.recipes.filter(r=>r.group==='craft').length,10);
for(const breed of ['siamese','yorkie']){
  const f=fixture(breed),{info,ok,deny,stock}=f;
  const species=info().species;
  const full=()=>{f.s.state.stats.fullness=18;f.s.state.stats.hydration=18;};
  full();
  for(const type of ['feed','water'])assert(f.s.interact(type).ok);
  assert(Object.values(info().stock).every(n=>n===0));
  for(const r of G.recipes.filter(r=>r.kind==='meal')){
    const {id,group,cost}=r;
    const suitable=r.species==='both'||r.species===species;
    assert.equal(info().recipes.find(c=>c.id===id).suitable,suitable);
    assert(['meal','snack','soup'].includes(group));
    for(const [k,n] of Object.entries(cost)){
      assert(G.supplies.some(c=>c.id===k));
      f.s.config.garden.stock[k]=n*2;
    }
    f.fail(true);deny('craft',{id});f.fail(false);
    const cook=ok('craft',{id});
    deny('craft',cook);
    assert.equal(stock(id),1);
    for(const [k,n] of Object.entries(cost))assert.equal(stock(k),n);
    ok('craft',{id});deny('craft',{id});
    f.advance(300000);full();
    if(suitable){
      f.fail(true);deny('serve',{id});f.fail(false);
      const old=ok('serve',{id});
      deny('serve',old);
      assert.equal(stock(id),1);
      assert.equal(info().stories.memories.at(-1).op,'taste');
      const n=G.nutrition(id);
      assert.equal(f.s.state.stats.fullness,18+n.fullness*(group==='meal'?2:1));
      assert.equal(f.s.state.stats.hydration,18+n.hydration*(group==='soup'?2:1));
    }else deny('serve',{id});
    ok('packPicnic',{id,quantity:1});
    const to=info().sharing.neighbors.find(n=>r.species==='both'||r.species===n.species).id;
    const letter=ok('guestBite',{id,to});
    deny('guestBite',letter);
    assert.equal(info().sharing.letters.at(-1).to,to);
    assert.equal(stock(id),suitable?0:1);
    assert(!info().picnic);
  }
  f.reload();
  assert(info().sharing.stars);
  assert.equal(info().sharing.letters.length,20);
  assert(info().stories.seeds.includes('twinDaisy'));
  for(const {id,kind,cost,name} of G.recipes.filter(r=>r.group==='craft')){
    for(const [k,n] of Object.entries(cost))f.s.config.garden.stock[k]=n*2;
    ok('craft',{id});deny('craft',{id});
    for(const [k,n] of Object.entries(cost))assert.equal(stock(k),n);
    assert.equal(stock(id),1);
    if(kind==='wear'){
      for(const {id:head,slot} of catalog.items){
        if(slot!=='head'||head==='wreath')continue;
        f.s.state.outfit.head=head;
        f.fail(true);deny('wear',{id});f.fail(false);
        const old=ok('wear',{id});deny('wear',old);
        f.reload();
        assert(info().wearing);
        ok('wear',{id});assert.equal(f.s.state.outfit.head,head);
      }
    }else{
      assert.equal(H.catalog[id].name,name);
      const layout=copy(f.s.config.habitat);
      const piece=H.project(layout,{type:id,id:H.nextId(layout),x:4.15,z:10.45,q:0,color:1});
      assert(H.valid(layout,piece),id+' '+H.reason(layout,piece));
      layout.items.push(piece);
      f.fail(true);assert(!f.s.furnish(layout));f.fail(false);
      assert(f.s.furnish(layout),id);
      f.reload();
      assert(info().recipes.find(c=>c.id===id).claimed);
      const back=copy(f.s.config.habitat);
      const placed=back.items.findIndex(i=>i.type===id);
      assert(placed>=0);
      back.stored.push(...back.items.splice(placed,1));
      assert(f.s.furnish(back));
      f.reload();
      assert(info().recipes.find(c=>c.id===id).claimed);
      assert(f.s.config.habitat.stored.some(c=>c.type===id));
    }
    assert.equal(stock(id),1);
    deny('craft',{id});
  }
}
console.log('Garden loop: 2 time zones, daylight, weather, sleep, solo seeds, 20 meals, 10 keepsakes, both species, inventory, duplicate requests and restart passed.');
