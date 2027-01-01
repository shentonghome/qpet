import assert from 'node:assert/strict';
import local from '../shared/localSession.js';
import Garden from '../shared/garden.js';
import Habitat from '../shared/habitat.js';
import catalog from '../shared/catalog.js';
import sync from '../shared/saveSync.js';
import locale from '../shared/locale.js';
import * as T from '../renderer/three.js';

Object.assign(globalThis,{window:globalThis,QPetHabitat:Habitat,QPetCatalog:catalog,QPetLocale:locale});
await import('../mobile/gardenLabels.js');
await import('../mobile/scrapbookLabels.js');
await import('../renderer/locales/meeting.js');
const {storyHint,storyChapter,seedClue,renderGardenStories}=await import('../mobile/gardenStories.js');
const {FarmCompanion}=await import('../mobile/farmCompanion.js');
const {Journey}=await import('../mobile/journey.js');
const {Wildlife,chooseNeighbor}=await import('../mobile/wildlife.js');
const copy=structuredClone;
const routes=['bird','taste','picnic','flowers'];
const localeFor=lang=>({lang,t:key=>locale.translate(key,lang),format:(key,...values)=>locale.format(key,lang,...values)});
let time=Date.now()-30*86400000,save,fault=false;
const boot=data=>new local.LocalSession({data,now:()=>time,write:(doc,commit)=>{
  if(fault)return false;
  if(commit)save=copy(doc);
}});
let s=boot();
assert(s.adopt({breed:'siamese'}));
s.saveConfig({littleWorld:true});
s.persist(true);
const info=()=>s.gardenInfo();
const doAct=(op,args={})=>{
  const {breed,kind,farmRevision,plotRevision}=info();
  return s.gardenAct({op,breed,kind,farmRevision,plotRevision,seedBook:true,...args});
};
function ok(op,args){
  const result=doAct(op,args);
  assert(result.ok,JSON.stringify({op,args,result}));
  return result;
}
function denied(op,args){
  const before=copy(s.config.garden);
  assert.equal(doAct(op,args).ok,false);assert.deepEqual(s.config.garden,before);
}
function reload(){
  const before=copy(s.config.garden);
  s=boot(copy(save));
  assert.deepEqual(s.config.garden,before);
  assert.deepEqual(sync.portable(save).config.garden,before);
}
function chapters(input){
  for(const lang of Object.keys(locale.names)){
    globalThis.qpetI18n=localeFor(lang);
    const labels=[storyHint(input).label];
    for(const route of routes){
      const {title,text,next,notes,more}=storyChapter(input,route);
      labels.push(title,text,next.label,...notes.map(n=>n.text));
      if(more)labels.push(more.label);
      if(next.tab==='plots')assert(input.stories.seeds.includes(next.id));
      if(next.tab==='kitchen')assert(input.recipes.some(r=>r.id===next.id));
    }
    for(const id of Object.keys(input.stories.locked))labels.push(seedClue(input,id));
    for(const line of labels){
      assert(line);
      assert.doesNotMatch(line,/undefined|null|\{\d\}/);
      if(!/^(zh|ja)-/.test(lang))assert.doesNotMatch(line,/[\u3400-\u9fff]/,lang+' '+line);
    }
  }
}

const legacy=copy(s.config.garden);
delete legacy.stories;
assert.deepEqual(Garden.clean(copy(legacy),time),legacy);
const snapshot=copy(save);snapshot.config.garden=copy(legacy);
assert.deepEqual(sync.portable(snapshot).config.garden,legacy);
const returning=boot(snapshot);
assert.equal(returning.gardenInfo().stories.seeds.length,18);
assert(returning.gardenAct({op:'plant',slot:6,id:'bluebell',seedBook:true}).ok);
assert.equal(boot(save).gardenInfo().stories.seeds.length,18);
assert.equal(info().stories.seeds.length,6);
chapters(info());
denied('plant',{slot:6,id:'bluebell'});
assert.deepEqual(ok('harvest',{slot:0}).unlockedSeeds,['potato']);
ok('craft',{id:'pumpkinMeal'});
s.state.stats.fullness=26;
fault=true;denied('serve',{id:'pumpkinMeal'});fault=false;
assert(!info().stories.seeds.includes('berry'));
assert(ok('serve',{id:'pumpkinMeal'}).unlockedSeeds.includes('berry'));
assert.equal(info().stories.memories.at(-1).op,'taste');
reload();chapters(info());

// Let two flowers open together, sow, then water. Harvesting one of the
// flowers leaves the bonus on existing seedlings without granting it twice.
time+=360000;
assert.equal(info().stories.blooms.length,2);
assert(ok('plant',{slot:2,id:'corn'}).companions);
assert.equal(info().plots[2].remaining,612);
ok('water',{slot:2});denied('water',{slot:2});
assert.equal(info().plots[2].remaining,429);
ok('harvest',{slot:4});
assert(info().stories.seeds.includes('rice'));
ok('plant',{slot:3,id:'corn'});
assert.equal(info().plots[3].remaining,720);
reload();
time+=800000;
assert.equal(ok('harvest',{slot:2}).crop,'corn');
assert.equal(info().stories.picked.length,3);
ok('harvest',{slot:3});
assert.equal(info().stories.picked.length,3);
const item=info().feeders[0].item;
ok('offerCorn',{item});chapters(info());
fault=true;denied('peckCorn',{item,visitor:'pigeon'});fault=false;
assert.equal(info().stories.birds.n,0);
ok('takeCorn',{item});assert.equal(info().stories.birds.n,0);
ok('offerCorn',{item});

// Simulate the actual scene, including the visitor's beak contact. A
// player leaving before the first peck keeps the whole portion.
globalThis.document={hidden:false};
globalThis.QPetPlatform={night:()=>false};
const sky={isDay:true,tempC:22,ground:{},rainRate:0,snowRate:0,windSpeed:8};
const choice={day:true,sky,food:true,offering:{n:0},now:time,breed:'siamese',history:{}};
assert.equal(chooseNeighbor(choice),'dove');
assert.equal(chooseNeighbor({...choice,sky:{...sky,rainRate:8}}),null);
const bowl=s.config.habitat.items.find(i=>i.id===item);
const yard={enabled:true,inRoom:true,age:42,layout:s.config.habitat,gardenInfo:info,walk:{at:{x:0,z:0}},
  world:{group:new T.Group(),mats:{china:new T.MeshBasicMaterial(),ink:new T.MeshBasicMaterial()}},
  api:{household:()=>s.config.household.cat,gardenAct:q=>s.gardenAct(q)},emit:()=>{},
  game:{},life:{},tools:{},book:{},available:()=>false};
const ui={free:()=>true,snapshot:()=>({state:s.state,weather:sky,config:s.config})};
const wild=new Wildlife(yard,ui,()=>.2);
wild.offer(item);wild.wait=0;
wild.tick(.1);
assert.equal(wild.current.id,'dove');
assert.equal(wild.current.bowl,bowl);
wild.clear();
assert.equal(info().feeders[0].full,true);
assert.equal(info().stories.birds.n,0);
wild.offer(item);wild.wait=0;
for(let i=0;i<49;i++)wild.tick(.1);
await Promise.resolve();
assert.equal(info().feeders[0].full,false);
assert.equal(info().stories.birds.visitor,'dove');
assert.equal(info().stories.birds.n,1);
denied('peckCorn',{item,visitor:'pigeon'});
assert.equal(storyHint(info()).route,'bird');
wild.clear();reload();chapters(info());
time+=86400000;
ok('offerCorn',{item});
assert(ok('peckCorn',{item,visitor:'parrot'}).unlockedSeeds.includes('bluebell'));
assert.equal(info().stories.birds.n,2);
ok('craft',{id:'goldenMeal'});
assert(ok('shareMeal',{to:'samoyed',id:'goldenMeal',quantity:1,gift:'rice'}).unlockedSeeds.includes('twinDaisy'));
ok('plant',{slot:4,id:'twinDaisy'});
reload();chapters(info());
ok('craft',{id:'goldenMeal'});
ok('packPicnic',{id:'goldenMeal',quantity:1});
time+=10*86400000;
assert.equal(storyHint(info()).route,'picnic');
assert.equal(info().picnic.qty,1);
ok('guestBite',{id:'goldenMeal',to:'samoyed'});
assert(info().recipes.some(r=>r.id==='starVase'));reload();chapters(info());
const hand=s.config.garden;
assert(Garden.reaction(hand,'siamese','pumpkinMeal',time).seconds>4);
assert.equal(hand.stories.events.at(-1).again,true);
const count=hand.stories.events.length;
Garden.reaction(hand,'siamese','pumpkinMeal',time+30);
assert.equal(hand.stories.events.length,count);
for(let i=0;i<128;i++)Garden.reaction(hand,'siamese','pumpkinMeal',time+i*180000);
assert(hand.stories.events.length<=24);
assert(hand.stories.events.some(e=>e.op==='peck'));
assert.deepEqual(Garden.clean(copy(hand),time),hand);
const bad=copy(hand);
bad.stories.events=[{op:'taste',breed:'__proto__',at:time,id:'pumpkinMeal'},
  {op:'peck',breed:'siamese',at:time,id:'corn',visitor:'fake',text:'unsafe'}];
bad.stories.harvested.fake=time;bad.stories.birds.cat.n=-1;
const safe=Garden.clean(bad,time).stories;
assert.deepEqual(safe.events,[{op:'peck',breed:'siamese',at:time,id:'corn'}]);
assert.equal(safe.birds.cat,undefined);assert.equal(safe.harvested.fake,undefined);
for(const breed of catalog.breeds){
  const h=boot();
  assert(h.adopt({breed:breed.id}));
  const home=h.gardenInfo();
  chapters(home);
  if(home.kind==='dog'){
    const visit=storyChapter(home,'flowers').next;
    assert.equal(visit.tab,'plots');
    assert.notEqual(visit.id,'daisy');
    assert(home.stories.seeds.includes(visit.id));
  }
}

// A single stroke gets at most one reaction and cannot interrupt an
// ongoing plan, a sick animal, or a quiet afternoon.
const state={pet:{breed:'siamese',personality:'curious'},stats:{energy:72,mood:70}};
const p=Habitat.plots[0],motions=[],signs=[];
const h={age:10,inRoom:true,actor:{rig:{S:{}},action:'sit'},walk:{at:{x:p.x,z:p.z-1},heading:0},
  book:{open:true,field:{active:true,onCompanion:row=>signs.push(row)}},api:{homeMotion:id=>motions.push(id)},
  ui:{snapshot:()=>({state,config:{experience:{}}}),free:()=>true,stage:()=>true}};
const friend=new FarmCompanion(h,()=>.01);
const changed={crop:'corn',ok:true};
for(let i=0;i<10;i++)friend.moment('harvest',0,changed);
assert.deepEqual(motions,['meow']);
assert.equal(signs.length,1);assert(h.actor.interestCue);
h.age+=10;
state.sleeping=true;
assert(!friend.moment('water',0,changed));
state.sleeping=false;
state.preferences={quiet:true};
assert(!friend.moment('plant',0,changed));
state.preferences={};
assert(friend.moment('harvest',0,changed));
assert.equal(motions.at(-1),'sniff');
const before=info(),after=info();
before.plots[0]={id:'corn',start:100,ready:false};after.plots[0]={...before.plots[0],ready:true};
h.age+=10;
friend.observe(before);friend.observe(after);friend.observe(after);
assert.equal(signs.filter(e=>e.kind==='ready').length,1);
assert.deepEqual(h.walk.at,{x:p.x,z:p.z-1});

// Use the shipping planner and gait controller. The pet reaches a real
// space beside the soil. No teleporting or overriding an existing plan.
for(const kind of ['cat','dog'])for(const bed of Habitat.gardenBeds)for(const wide of [false,true]){
  const dog=kind==='dog',field={active:true,bed,width:wide?854:393,height:wide?393:854};
  const layout=Habitat.fresh(kind),walk=new Journey(layout,dog?.36:.28);
  const visitor={...h,walk,layout,book:{open:true,field},actor:{action:'idle',rig:{S:{dog}},
    moves:{gait:{walkHz:1.9,stride:.64,runHz:2.4,sprint:1}},avatar:{dimensions:()=>({step:.62})}},
    move:(item,to,done,manual,opts)=>{
      assert.equal(manual,false);
      assert.equal(opts.swift,true);
      return walk.follow(to,null,null,kind,done,opts);
    }};
  const watcher=new FarmCompanion(visitor,()=>.07);
  const slot=bed.slots[0];
  const calls=[];
  field.onCompanion=event=>calls.push(event.kind);
  const wrong=Habitat.gardenBeds.find(b=>b!==bed).slots[0];
  const previous=info(),current=info();
  previous.plots[wrong]={id:'corn',start:100,ready:false};
  current.plots[wrong]={...previous.plots[wrong],ready:true};
  watcher.observe(previous);watcher.observe(current);
  assert.equal(watcher.remindAt,0);
  const s={stats:{energy:77,fullness:64,hydration:72,mood:78},
    pet:{breed:dog?'samoyed':'siamese',personality:'curious'}};
  const weather={rainRate:0};
  field.info=current;
  visitor.ui={...h.ui,snapshot:()=>({config:{experience:{}},state:s,weather})};
  s.behavior={source:'llm',endsAt:Date.now()+20000};
  watcher.enter(field);assert(!watcher.pending);
  watcher.moment('plant',slot,changed);
  assert(!watcher.pending);
  delete s.behavior;
  for(const state of ['sick','sleeping','doze']){
    s[state]=true;watcher.enter(field);assert(!watcher.pending);delete s[state];
  }
  weather.rainRate=1;watcher.enter(field);assert(!watcher.pending);
  weather.rainRate=0;
  visitor.age+=18;
  for(const i of bed.slots)watcher.moment('plant',i,changed);
  assert.equal(watcher.pending.slot,bed.slots.at(-1));
  visitor.age+=2;
  field.active=false;watcher.update();
  assert(!watcher.pending&&!walk.moving);
  field.active=true;visitor.age+=18;
  // Simply looking at the field can now attract a curious, available pet.
  watcher.enter(field);watcher.update();assert(watcher.pending&&!walk.moving);
  visitor.age+=1;watcher.update();
  assert(walk.moving);
  let frames=0;
  while(walk.moving){
    const old={...walk.at};
    walk.advance(visitor.actor,.045);
    assert(walk.space.clear(old,walk.at));
    assert(Habitat.gap(old,walk.at)<.16);
    assert(++frames<1800);
  }
  assert.equal(watcher.watching,bed);
  assert.equal(calls.at(-1),'watch');
  watcher.enter(field);assert(!watcher.pending);
  assert.equal(motions.at(-1),'look_up');
  assert(wide?Math.abs(walk.at.x-bed.x)>bed.w/2+.5:bed.z-walk.at.z>bed.d/2+.5);
  watcher.moment('water',slot,changed);
  assert(!watcher.pending);
}

// Exercise navigation without requiring an Electron or native activity.
class Element{
  constructor(){this.children=[];this.dataset={};}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(key,value){this[key]=value;}
  addEventListener(key,fn){this[key]=()=>fn({stopPropagation(){}});}
}
document.createElement=()=>new Element();
const host=new Element(),links=[];
renderGardenStories(host,info(),(...args)=>links.push(args));
const [nav,body]=host.children[0].children;
for(const [i,tab] of nav.children.entries()){
  tab.click();
  assert.equal(host.dataset.storyRoute,routes[i]);
  const {next}=storyChapter(info(),routes[i]);
  body.children[1].click();
  assert.deepEqual(links.at(-1),[next.tab,next.id]);
}
console.log('Farm journal: legacy access, 6 languages, 15 pets, blooms, new seeds, real dove contacts, taste, picnic, 4 story paths and 12 field approaches passed.');

// A long-running farm must not strand ripe rice when the by-product is full.
// Only the six selected materials leave the bag, and failed saves use no charge.
{
  const session=boot();
  assert(session.adopt({breed:'samoyed'}));
  session.saveConfig({littleWorld:true});
  const data=session.config.garden;
  Object.assign(data.stock,{cotton:12,straw:999});
  data.homes.dog.plots[2]={id:'rice',start:time-17*60000,end:time-60000,wet:time-17*60000,watered:false};
  const use=(op,fields,scope=session.gardenInfo())=>session.gardenAct({
    op,breed:scope.breed,kind:scope.kind,farmRevision:scope.farmRevision,plotRevision:scope.plotRevision,...fields
  });
  assert.equal(use('harvest',{slot:2,id:'rice'}).straw,0);
  assert.equal(session.gardenInfo().stock.rice,5);
  assert.equal(session.gardenInfo().stock.straw,999);
  const prior=session.gardenInfo();
  assert(use('compost',{id:'cotton'}).ok);
  assert.equal(session.gardenInfo().stock.cotton,6);
  assert.equal(use('compost',{id:'cotton'},prior).ok,false);
  assert.equal(use('compost',{id:'pumpkinMeal'}).ok,false);
  assert.equal(session.gardenInfo().compost,3);
  fault=true;
  assert.equal(use('plant',{slot:2,id:'carrot'}).ok,false);
  fault=false;
  assert.equal(session.gardenInfo().compost,3);
  assert(use('plant',{slot:2,id:'carrot'}).enriched);
  assert.equal(session.gardenInfo().plots[2].remaining,144);
  assert.equal(boot(copy(save)).gardenInfo().compost,2);
  assert.deepEqual(sync.portable(save).config.garden,session.config.garden);
}
