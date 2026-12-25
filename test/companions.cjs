'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../shared/petCore');
const catalog = require('../shared/catalog');
const {LocalSession} = require('../shared/localSession');
const {read} = require('../shared/dialogue');
const {mind} = core;
const stamp = new Date(2024,1,29,14,20).getTime();
const later = new Date(2025,1,28,15).getTime();
const original = Date.now;
Date.now = () => stamp;
let seed = 43;
const rng = () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
const files = (folder,ext) => fs.readdirSync(path.join(__dirname,'..',folder)).filter(f=>f.endsWith(ext));
assert.equal(files('assets/music','.mp3').length>=20,true);
assert.equal(core.NAMES.calico,'花花');
for(const name of ['花卷','胭脂']){
  const existing=core.createState('calico');
  existing.pet.name=name;
  assert.equal(new LocalSession({data:{state:existing}}).state.pet.name,name);
}
const acts={
  calico:['pretty_pose','cheek_fluff'], tuxedo:['air_catch','paw_mystery']
};
for(const [id,phrases] of Object.entries({
  calico:['花花大美女','臭美一下','拍个照','理理脸颊','别臭美了'],
  tuxedo:['墨点搞个怪','整点活','扑空气','谁动了你的爪子','不要搞怪']
})){
  const home=new LocalSession({data:{state:core.createState(id)}});
  const expected=acts[id];
  assert.deepEqual(phrases.map(t=>home.chat(t).action),[...expected,...expected,'slow_blink']);
  assert.equal(home.chat(phrases[0]+'，先喝水').action,'water');
  const s=home.state;
  assert.equal(core.sanitizeState(s).lastPersonalMove,stamp);
  for(const action of expected){
    assert.ok(!core.planAllowed(s,action,stamp+119999));
    assert.ok(core.planAllowed(s,action,stamp+120001));
    for(const key of ['energy','mood','fullness','hydration']){
      assert.ok(!core.planAllowed({...s, stats:{...s.stats,[key]:8}},action,stamp+121000));
    }
    assert.ok(!core.planAllowed({...s,sleeping:true},action,stamp+130000));
  }
}
assert.equal(core.NAMES.british,'端端');
assert.equal(core.NAMES.siamese,'图图');
assert.equal(new Set(catalog.breeds.map(b=>b.signature)).size,catalog.breeds.length);
const userOnly=['shake_hands','fortune','carried','keyboard'];
assert.equal(core.validDay('02-30'),false);
assert.equal(core.validDay('02-29'),true);
assert.equal(core.validDay('01-31'),true);
assert.equal(core.validDay('12-32'),false);
const zone=process.env.TZ;
try {
  const t = Date.parse('2025-01-01T00:05Z');
  Date.now=()=>t;
  for (const [tz,key,y] of [['Asia/Shanghai','01-01',2025],['America/Los_Angeles','12-31',2024]]) {
    process.env.TZ=tz;
    const state=core.createState('british');
    assert.equal(state.life.birthday,key);
    assert.equal(state.life.birthYear,y);
    assert.equal(core.specialDay(state,t).pet,false);
    process.env.TZ='Asia/Tokyo';
    assert.equal(core.sanitizeState(state).life.birthday,key);
  }
} finally {
  if(zone===undefined)delete process.env.TZ; else process.env.TZ=zone;
  Date.now=()=>stamp;
}
for(const breed of catalog.breeds){
  const {id,signature,species}=breed;
  const cat=species==='cat';
  const state=core.createState(id);
  const possible=core.getBreedToolActions(id);
  const pool=core.getBreedPlanActions(id);
  assert.ok(pool.includes(signature),id+' missing signature');
  // Tutu popularised the high reach, which is shared by all cats.
  for(const other of catalog.breeds)if(id!==other.id && other.signature!=='glass_high')
    assert.ok(!pool.includes(other.signature),id+' borrowed '+other.signature);
  for(const key of possible)assert.equal(core.speciesCommand(id,key),key,id+' '+key);
  assert.equal(core.speciesCommand(id,cat?'bark':'meow'),cat?'meow':'bark');
  assert.equal(core.speciesCommand(id,cat?'growl':'hiss'),cat?'hiss':'growl');
  assert.ok(!core.applyAction(state,cat?'bark':'meow',stamp).ok);
  const llm = raw=>core.normalizePlanSteps(raw.map(action=>({action})),{
    breed:id,state,now:stamp,autonomous:true,windowSec:60
  }).steps.map(s=>s.action);
  const clips=require('../shared/platform').clips(core,id).map(x=>x.id);
  for(const [owner,pair] of Object.entries(acts)){
    for(const action of pair){
      assert.equal(pool.includes(action),id===owner);
      assert.equal(clips.includes(action),id===owner);
      assert.equal(llm([action]).includes(action),id===owner);
      if(id!==owner)assert.equal(core.applyAction(state,action,stamp).ok,false);
    }
    assert.equal(llm(pair).length,id===owner?1:0);
  }
  assert.equal(llm([...userOnly,'water','heal','feed',cat?'bark':'meow']).length,0);
  for(const action of userOnly){
    assert.equal(pool.includes(action),false,id+' '+action);
    assert.equal(core.planAllowed(state,action,stamp),false);
  }
  assert.ok(llm(['wave']).includes('wave'),id);
  state.recentActions=['wave'];
  assert.ok(!llm(['wave']).includes('wave'),id+' repeated a gesture');
  const observed = new Set();
  for(let i=0;i<180;i++){
    const when=stamp+i*60000;
    const plan=core.localPlanSteps(state,when,90,rng);
    assert.ok(plan.steps.length);
    if(acts[id])assert.ok(plan.steps.filter(x=>acts[id].includes(x.action)).length<=1);
    for(const {action} of plan.steps){
      assert.ok(!userOnly.includes(action),id+' '+action);
      assert.equal(core.speciesCommand(id,action),action,id+' '+action);
      observed.add(action);
    }
    state.recentActions.push(...plan.steps.map(x=>x.action));
    state.recentActions=state.recentActions.slice(-10);
  }
  for(const action of acts[id]||[])assert.ok(observed.has(action),id+' never chose '+action);
  assert.ok(observed.size>=9,id+' only '+observed.size+' distinct actions');
  const pose=cat?'loaf':'lie';
  read(state,'假如我在开会时请安静',stamp);
  assert.ok(!state.corrections?.meet);
  read(state,'我开会时别叫，猫面包陪我',stamp);
  assert.equal(read(state,'我在开会',stamp).response[0],pose);
  assert.equal(mind.meeting(state,stamp),true);
  assert.equal(llm(['dance']).length,0);
  assert.equal(mind.meeting(state,stamp+3600001),false);
  read(state,'我开完会了',stamp);
  assert.equal(mind.meeting(state,stamp),false);
  read(state,'撤销开会时的约定',stamp);
  assert.equal(mind.lessons(state,stamp).meet,'');
  const t=stamp+920000;
  for(const d of [0,30000,150000]){
    assert.ok(mind.startOffer(state,t+d,'offer_paw',6));
    assert.ok(mind.resolveOffer(state,t+d+100,'highfive'));
    if(d<150000)assert.equal(mind.preference(state,'flex_paw',t+d+100),1);
  }
  assert.ok(mind.preference(state,'flex_paw',t+151000)>1);
  assert.equal(mind.preference(state,'flex_paw',t+86400000*42),1);
  read(state,'请你少主动击掌',t+151000);
  assert.ok(mind.preference(state,'flex_paw',t+151000)<1);
  core.personalize(state,{coaching:{reset:true,less:''}});
  assert.ok(!mind.lessons(state,t+151001).notes.length);
  const outfit={neck:'star',head:'flower',color:'#f2a0ac'};
  core.personalize(state,{ownerBirthday:'02-29',outfit});
  assert.deepEqual(core.sanitizeState(state).outfit,outfit);
  assert.deepEqual(catalog.outfit(id,{head:'bell',neck:'bow',color:'red'}),catalog.outfit(id));
  assert.equal(catalog.fits({slot:'neck',rig:1,species:cat?'dog':'cat'},breed),false);
  assert.equal(catalog.fits({slot:'neck',rig:2},breed),false);
  assert.equal(catalog.fits({slot:'neck',rig:1,coats:['other']},breed),false);
  state.sleeping=true;
  assert.equal(core.celebrate(state,later),null);
  state.sleeping=false;
  assert.deepEqual(core.specialDay(state,later),{year:2025,owner:true,pet:true,festive:true});
  assert.equal(core.specialDay(state,new Date(2028,1,28)).festive,false);
  assert.match(core.celebrate(state,later).say,/一起过生日/);
  assert.equal(core.celebrate(core.sanitizeState(state),later),null);
  for(const [dir,ext] of [['assets/tray','.png'],['renderer/places','.webp'],['renderer/portraits','.webp'],['renderer/portraits','.arrival.webp']])
    assert.ok(files(dir,ext).includes(id+ext),dir+'/'+id+ext);
}
const old=core.createState('british','旧名字');
old.life.bond=124;
old.life.daysTogether=300;
for(const key of ['birthday','birthYear','birthZone','greeted','estimated'])delete old.life[key];
delete old.outfit;
const room=new LocalSession({data:{state:old}});
assert.equal(room.state.life.estimated,true);
assert.equal(room.state.life.birthday,'02-29');
room.updatePet({ownerBirthday:'12-03',birthday:'06-09',outfit:{head:'flower'}});
for(const {id} of catalog.breeds){
  if(room.keeper.slots.includes(id))assert.ok(room.updatePet({breed:id}));
  else assert.ok(room.adoptSlot({slot:room.progress().used,breed:id,confirmed:true}));
  assert.equal(room.state.pet.breed,id);
  assert.equal(room.state.ownerDay.date,'12-03');
  for(const {petState} of Object.values(room.otherPets))assert.equal(petState.ownerDay,undefined);
}
room.updatePet({breed:'british'});
assert.equal(room.state.pet.name,'旧名字');
assert.equal(room.state.life.birthday,'06-09');
assert.equal(room.state.life.estimated,false);
assert.equal(room.state.life.bond,124);
assert.equal(room.state.outfit.head,'flower');
Date.now=original;
console.log('Companions: full registry, voice and action permissions, two planners, learning and reset, wardrobe, leap days, local dates and adoption history passed.');
