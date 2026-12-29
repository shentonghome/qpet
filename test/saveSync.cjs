'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const archive=require('../shared/archive');
const core=require('../shared/petCore');
const local=require('../shared/localSession');
const sync=require('../shared/saveSync');
const copy=structuredClone;

class MemoryStore {
  rows=new Map();
  calls=0;
  async pull(id){
    this.calls++;
    if(this.offline)throw Object.assign(Error('offline'),{code:'OFFLINE'});
    return copy(this.rows.get(id)??null);
  }
  async push(id,expected,row){
    this.calls++;
    if(this.offline)throw Object.assign(Error('offline'),{code:'OFFLINE'});
    if(this.beforeCommit)await this.beforeCommit();
    if((this.rows.get(id)?.revision??0)!==expected)return false;
    assert.equal(row.lineage,id);
    assert.equal(row.revision,expected+1);
    this.rows.set(id,copy(row));
    return true;
  }
}

function home(){
  let saved;
  const room=new local.LocalSession({write:data=>{saved=copy(data);}});
  assert(room.adopt({breed:'siamese',name:'图图'}));
  room.saveConfig({littleWorld:true});
  room.config.habitat.walls=3;
  room.config.habitat.items[0].color=4;
  room.config.habitat.likes.siamese={[room.config.habitat.items[0].type]:8};
  Object.assign(room.config.garden.stock,{cotton:7,daisy:8});
  const at=Date.now();
  Object.assign(room.config.garden.river,{serial:1,log:{moon:{count:1,best:22,at}},
    tank:[{id:'moon',cm:22,uid:1,at,seed:16}]});
  for(const id of ['wreath','hammock'])assert(room.gardenAct({op:'craft',id}).ok);
  assert(room.gardenAct({op:'wear',id:'wreath'}).ok);
  assert(room.gardenAct({op:'harvest',slot:0}).ok);
  assert(room.gardenAct({op:'plant',id:'carrot',slot:0}).ok);
  assert(room.gardenAct({op:'water',slot:0}).ok);
  assert(room.interact('feed').ok);
  assert(room.adoptSlot({slot:2,breed:'calico',confirmed:true}));
  room.state.life.bond=23;
  room.state.outfit.neck='pearls';
  room.persist();
  return saved;
}

const secret='留在本机的私密内容';
function withPrivateData(d){
  d.permissions={mic:true,accessibility:true};
  d.secret=secret;
  Object.assign(d.config,{model:{apiKey:secret},experience:{locale:'ko',volume:.11},
    debugUnlocked:true,weather:{enabled:true,openMeteo:{lat:12.3456,lon:77.7777,city:secret}}});
  d.state.ownerDay={date:'03-09',year:1998};
  for(const p of [d.state,...Object.values(d.companions).map(x=>x.petState)]){
    p.chatHistory=[{role:'user',content:secret+p.pet.breed}];
    p.memory={items:[{text:secret}]};
    p.newField={text:secret};
    p.preferences={private:secret};
    p.life.memories=[{at:Date.now(),text:secret}];
    p.life.exchanges=[{text:secret}];
    p.life.firsts.secret=123456789;
    p.life.daily.secret=123456789;
    p.life.birthZone=secret;
    p.pet.extra=secret;
  }
  return d;
}

async function run(){
  for(const {id} of core.BREEDS){
    let data;
    const h=new local.LocalSession({write:x=>{data=copy(x);}});
    assert(h.adopt({breed:id}));
    Object.assign(h.state,{sleeping:true,blanket:true,sleepSince:Date.now()-18000});
    h.persist();
    const portable=sync.portable(data);
    assert.deepEqual(sync.portable(portable),portable,id);
    assert.equal(portable.state.pet.breed,id);
    assert.equal(portable.state.sleeping,true);
    assert.equal(portable.state.blanket,true);
  }
  const store=new MemoryStore();
  const desktop=sync.create({enabled:true,store});
  const browser={crypto:require('node:crypto').webcrypto,TextEncoder,QPetArchive:archive,QPetLocal:local};
  vm.runInNewContext(fs.readFileSync(require.resolve('../shared/saveSync'),'utf8'),browser);
  const mobile=browser.QPetSaveSync.create({enabled:true,store});
  const a=withPrivateData(home()),initial=copy(a),start=sync.begin(),id=start.lineage;
  assert.notEqual(sync.begin().lineage,id);
  await assert.rejects(sync.create({store}).push(a,start),{code:'DISABLED'});
  await assert.rejects(sync.create({store,enabled:1}).pull(null,start),{code:'DISABLED'});
  await assert.rejects(sync.create({enabled:true}).push(a,start),{code:'UNAVAILABLE'});
  await assert.rejects(desktop.push(a,{...start,lineage:'user@email.test'}),{code:'CURSOR'});
  assert.equal(store.calls,0);
  await assert.rejects(mobile.pull(null,start),{code:'MISSING'});
  const first=await desktop.push(a,start);
  assert.deepEqual(a,initial);
  assert.equal(first.revision,1);
  assert.deepEqual(await desktop.push(a,first),first);
  const sent=JSON.stringify(store.rows.get(id));
  assert(!sent.includes(secret));
  assert.doesNotMatch(sent,/12\.3456|77\.7777|123456789|apiKey|weather|experience|ownerDay|birthZone|chatHistory|memories|permissions|exchanges|newField|preferences|littleWorld|debugUnlocked/);
  const mobileCopy=await mobile.pull(null,browser.QPetSaveSync.begin(id));
  const b=copy(mobileCopy.document);
  assert.deepEqual(b.keeper,a.keeper);
  assert.deepEqual(b.keeper.slots,['siamese',null,'calico']);
  assert.deepEqual(b.config.habitat,a.config.habitat);
  assert.deepEqual(b.config.garden,a.config.garden);
  assert.equal(b.config.garden.stock.wreath,1);
  assert.equal(b.config.garden.stock.hammock,1);
  assert.equal(b.companions.siamese.petState.outfit.head,'wreath');
  assert.equal(b.state.outfit.neck,'pearls');
  assert.equal(b.state.life.bond,23);
  assert.equal(b.state.chatHistory.length,0);
  assert.equal(b.config.weather.enabled,false);
  assert.deepEqual(copy(mobileCopy.cursor),first);
  await assert.rejects(desktop.pull(a,start),{code:'UNBOUND'});
  await assert.rejects(desktop.pull(null,first),{code:'UNBOUND'});
  await assert.rejects(desktop.push(a,start),{code:'CONFLICT'});

  let latest;
  const room=new local.LocalSession({data:copy(b),write:value=>{latest=copy(value);}});
  assert(room.adoptSlot({slot:1,breed:'samoyed',confirmed:true}));
  room.saveConfig({littleWorld:true});
  room.config.habitat.floor=4;
  assert(room.gardenAct({op:'riverFree',id:'moon',uid:1,kind:'dog',breed:'samoyed',serial:1}).ok);
  assert(room.gardenAct({op:'craft',id:'pumpkinMeal'}).ok);
  assert(room.updatePet({breed:'siamese'}));
  room.state.life.bond+=5;
  room.persist();
  const second=copy(await mobile.push(latest,mobileCopy.cursor));
  assert.equal(second.revision,2);
  await assert.rejects(desktop.push(a,first),{code:'CONFLICT'});
  const result=await desktop.pull(a,first);
  const d=result.document;
  assert.deepEqual(a,initial);
  assert.deepEqual(result.cursor,second);
  assert.equal(d.state.pet.breed,'siamese');
  assert.deepEqual(d.keeper.slots,['siamese','samoyed','calico']);
  assert.deepEqual(d.config.garden,latest.config.garden);
  assert.equal(d.config.garden.river.tank.length,0);
  assert.equal(d.config.garden.river.log.moon.best,22);
  assert.equal(d.config.habitat.kind,'cat');
  assert.equal(d.config.habitat.floor,b.config.habitat.floor);
  assert.equal(d.config.otherHabitat.kind,'dog');
  assert.equal(d.config.otherHabitat.floor,4);
  assert.equal(d.config.model.apiKey,secret);
  assert.deepEqual(d.config.experience,a.config.experience);
  assert.deepEqual(d.config.weather,a.config.weather);
  assert.deepEqual(d.state.ownerDay,a.state.ownerDay);
  assert.equal(d.companions.calico.petState.ownerDay,undefined);
  assert.equal(d.state.chatHistory[0].content,secret+'siamese');
  assert.equal(d.companions.calico.petState.chatHistory[0].content,secret+'calico');
  assert.equal(d.companions.samoyed.petState.chatHistory.length,0);
  assert.deepEqual(await desktop.push(d,second),second);
  await assert.rejects(desktop.push(a,second),{code:'MISSING_PET'});
  async function deny(edit,code){
    const draft=copy(d),previous=copy(store.rows.get(id));
    edit(draft);
    await assert.rejects(desktop.push(draft,second),{code});
    assert.deepEqual(store.rows.get(id),previous);
  }
  await deny(x=>x.keeper.slots.reverse(),'BINDING');
  await deny(x=>x.state.life.met--,'BINDING');
  await deny(x=>x.state.life.bond--,'ROLLBACK');
  await deny(x=>x.config.garden.stock.wreath=0,'ROLLBACK');
  await deny(x=>x.config.garden.river.log.moon.best--,'ROLLBACK');
  await deny(x=>delete x.config.garden.river.log.moon,'ROLLBACK');
  await deny(x=>x.keeper.days--,'ROLLBACK');
  await deny(x=>delete x.config.garden,'INCOMPATIBLE');
  await deny(x=>x.config.habitat.version++,'INCOMPATIBLE');
  await deny(x=>delete x.keeper,'INCOMPATIBLE');
  await deny(x=>x.companions.calico.petState.version++,'INCOMPATIBLE');
  await deny(x=>delete x.companions.calico,'CORRUPT');
  await deny(x=>x.companions.calico.petState.stats.mood=Infinity,'CORRUPT');
  await deny(x=>x.config.garden.stock.daisy=-1,'CORRUPT');
  await deny(x=>x.config.habitat.items[0].type='from-the-future','CORRUPT');
  await deny(x=>x.state.outfit.head='unknown','CORRUPT');

  const dirty=copy(d);
  dirty.config.habitat.floor=3;
  await assert.rejects(desktop.pull(dirty,second),{code:'LOCAL_CHANGES'});
  const changing=desktop.pull(d,second);
  d.config.habitat.walls++;
  await assert.rejects(changing,{code:'LOCAL_CHANGES'});
  d.config.habitat.walls--;
  const beforeOffline=copy(d);
  store.offline=true;
  await assert.rejects(desktop.pull(d,second),{code:'OFFLINE'});
  await assert.rejects(desktop.push(d,second),{code:'OFFLINE'});
  assert.deepEqual(d,beforeOffline);
  store.offline=false;

  const good=copy(store.rows.get(id));
  store.beforeCommit=async()=>{throw Object.assign(Error('disconnected on write'),{code:'OFFLINE'});};
  await assert.rejects(desktop.push(dirty,second),{code:'OFFLINE'});
  assert.deepEqual(store.rows.get(id),good);
  assert.deepEqual(d,beforeOffline);
  store.beforeCommit=null;
  assert.deepEqual(await desktop.pull(d,second),result);
  for(const [edit,code] of [
    [r=>r.format='qpet.sync.2','INCOMPATIBLE'],
    [r=>r.lineage=sync.begin().lineage,'LINEAGE'],
    [r=>r.document.config.garden.version++,'INCOMPATIBLE'],
    [r=>r.document.config.habitat.floor=1,'CORRUPT'],
    [r=>r.document.state.chatHistory=[{content:secret}],'CORRUPT'],
    [r=>r.document.config.garden.stock.daisy++,'CORRUPT'],
    [r=>r.revision++,'CORRUPT'],
    [r=>r.digest='0'.repeat(64),'CORRUPT']
  ]){
    const bad=copy(good);
    edit(bad);store.rows.set(id,bad);
    await assert.rejects(desktop.pull(d,second),{code});
    await assert.rejects(desktop.push(d,second),{code});
    assert.deepEqual(d,beforeOffline);
    assert.deepEqual(store.rows.get(id),bad);
  }
  store.rows.delete(id);
  await assert.rejects(desktop.push(d,second),{code:'MISSING'});
  store.rows.set(id,JSON.parse(sent));
  await assert.rejects(desktop.pull(d,second),{code:'CONFLICT'});
  store.rows.set(id,good);

  // Both clients pass the initial read and reach the store before either
  // commits. Only the store's conditional write can settle this race.
  let release;
  const barrier=new Promise(resolve=>{release=resolve;});
  let waiting=0;
  store.beforeCommit=async()=>{if(++waiting===2)release();await barrier;};
  const one=copy(d),two=copy(latest);
  one.config.habitat.walls=1;two.config.habitat.walls=2;
  const timeout=setTimeout(release,3000);
  const outcomes=await Promise.allSettled([desktop.push(one,second),mobile.push(two,second)])
    .finally(()=>clearTimeout(timeout));
  assert.equal(waiting,2);
  assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
  assert.equal(outcomes.find(x=>x.status==='rejected').reason.code,'CONFLICT');
  assert.equal(store.rows.get(id).revision,3);
  assert.equal(store.rows.get(id).document.config.habitat.walls,outcomes[0].status==='fulfilled'?1:2);
  assert.deepEqual(d,beforeOffline);
  console.log('Save sync: disabled by default, two hosts, all breeds, privacy, garden and gear, revisions, races, corruption, offline recovery passed.');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
