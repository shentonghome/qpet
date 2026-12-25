'use strict';
const assert = require('node:assert/strict');
const core = require('../shared/petCore');
const {LocalSession,decodeBackup} = require('../shared/localSession');

const realNow = Date.now;
const realRandom = Math.random;
let now = new Date(2026, 8, 10, 10, 15).getTime();
let seed = 77;
const rng = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296);
let saved;
const events = [];
const make = (data) => new LocalSession({
  data, now:()=>now, random:rng, write:v=>{saved=JSON.stringify(v);},
  publish:(name, value)=>{if (name==='action' || name==='ui') events.push({name, value});}
});
try {
  Math.random = rng;
  Date.now = () => now;
  let room=make({config:null,state:{pet:{breed:'unknown'}}});
  assert.equal(room.state,undefined);
  assert.equal(room.adopt({breed:'unknown'}),false);
  assert.ok(room.adopt({name:'  麦子  ', breed:'orange'}));
  assert.equal(room.adopt({breed:'golden'}),false);
  assert.equal(room.state.pet.name,'麦子');
  assert.equal(room.interact('__proto__').ok,false);
  assert.equal(room.chat('盖被子').notice,true);
  assert.equal(room.state.blanket,false);
  assert.equal(room.chat('猫面包').action,'loaf');
  assert.equal(room.chat('看着我').action,'gaze');
  room.chat('摸摸下巴');
  assert.equal(room.state.behavior.restingOn,'loaf');
  assert.equal(events.at(-1).value.touch.part,'chin');
  assert.equal(JSON.parse(saved).state.memory.items.at(-1).kind,'chat_pet');
  now=room.nextAction+1;
  room.tick();
  assert.equal(room.state.activity,'loaf');
  assert.equal(room.state.behavior.source,'resume');
  assert.equal(room.chat('打个呼噜').cue, 'purr');
  assert.equal(room.state.behavior.restingOn,'loaf');
  assert.equal(room.chat('哄睡').action,'sleep');
  assert.ok(room.state.sleeping);
  assert.equal(room.chat('盖毯子').action,'blanket');
  assert.ok(room.state.blanket);
  room.chat('盖被子');
  assert.ok(room.state.blanket, 'explicit cover is idempotent');
  const since=room.state.sleepSince;
  assert.equal(room.chat('我想听猫咪的呼噜声').cue,'purr');
  assert.equal(room.state.sleepSince,since);
  assert.equal(room.state.activity,'sleep');
  assert.ok(room.state.blanket);
  assert.equal(room.interact('pet','chin').touch.style,'asleep');
  assert.ok(room.state.sleeping);
  assert.equal(room.interact('feed').ok,false);
  room.saveConfig({tool:'wand',roomMode:'custom',roomTemp:16,bedding:'always',
    experience:{visitors:false,purr:false,volume:75,remindCare:false}, llm:{enabled:true}});
  room.saveConfig({experience:{remindStand:true,remindWater:true}});
  room=make(JSON.parse(saved));
  assert.ok(room.state.sleeping && room.state.blanket);
  assert.equal(room.config.llm,undefined);
  assert.equal(room.config.experience.purr,false);
  assert.equal(room.config.experience.volume,75);
  assert.equal(room.state.roomC,16);
  assert.equal(room.updatePet({breed:'husky'}),false);
  // Simulate a home that has already reached the final unlock.
  const ranks=require('../shared/keeper');
  room.keeper.xp10=10*ranks.thresholds.at(-1);
  room.keeper=ranks.open(room.keeper,room.state);
  const orangeAsleep=structuredClone(room.state);
  const names = new Map([['orange','麦子']]);
  for (const {id,species} of core.BREEDS.filter(b=>b.id!=='orange')) {
    const name='测试'+id;
    names.set(id,name);
    assert.ok(room.adoptSlot({slot:room.progress().used,breed:id,name,confirmed:true}));
    assert.equal(room.state.pet.breed,id);
    assert.equal(room.state.memory.items.length,0);
    if (species==='dog') {
      assert.ok(!room.chat('打个呼噜').cue);
      room.saveConfig({tool:'wand'});
      assert.equal(room.config.tool,'hand');
      assert.equal(room.chat('猫面包').action,'lie');
      assert.ok(!core.getBreedPlanActions(id).includes('loaf'));
    }
    room.interact('pet','head');
    room.chat('你好');
    now+=60000;
  }
  room=make(JSON.parse(saved));
  const companions=room.companions();
  const restored=make(decodeBackup(saved));
  assert.deepEqual(restored.companions(),companions);
  assert.deepEqual(restored.otherPets.orange.petState.memory.items,room.otherPets.orange.petState.memory.items);
  const broken=JSON.parse(saved);
  broken.companions.orange.petState.pet.breed='unknown';
  for (const invalid of [JSON.stringify(broken),'not a save','{}',saved.replace('{"version"','{"__proto__":{},"version"'),
      saved.replace('"stats":','"lost":'),saved.replace('"version":1','"version":17')])
    assert.throws(()=>decodeBackup(invalid));
  for (const [breed,name] of names) assert.equal(companions[breed].name,name);
  room.updatePet({breed:'orange'});
  assert.equal(room.state.pet.name,'麦子');
  assert.ok(room.state.sleeping && room.state.blanket);
  assert.equal(room.state.sleepSince-orangeAsleep.sleepSince,(names.size-1)*60000);
  assert.deepEqual(room.state.stats,orangeAsleep.stats);
  assert.ok(room.state.memory.items.some(m=>m.text==='摸摸下巴'));
  assert.equal(room.chat('叫醒').action,'wake');
  assert.ok(!room.state.blanket && !room.state.sleeping);
  assert.equal(room.chat('击掌').action,'flex_paw');
  assert.equal(room.interact('pat','offered').touch.style,'highfive');
  for(let i=0;i<190;i++) room.memAdd('chat_user','今天接住了第'+i+'个飞盘',2);
  assert.ok(room.state.memory.compactedCount>0);
  assert.equal(room.updatePet({breed:'husky',name:'果冻'},true),false);
  assert.ok(room.state.memory.items.length>0);
  assert.equal(room.state.pet.breed,'orange');
  assert.equal(room.companions().husky.name,names.get('husky'));
  assert.equal(room.companions().orange.name,'麦子');
  assert.equal(room.companions().golden.name,names.get('golden'));

  // A docked session preserves active-time breaks but cannot start an autonomous action.
  room=make(JSON.parse(saved));
  room.saveConfig({experience:{remindCare:true}});
  events.length=0;
  room.tick({docked:true});
  const minutes=(n, options={})=>{
    for(let i=0;i<n;i++) { now+=60000; room.tick({docked:true,...options}); }
  };
  minutes(60);
  assert.deepEqual(events.map(e=>[e.name,e.value.stand,e.value.water]),
    [['ui',true,false],['ui',true,true]]);
  room.saveConfig({experience:{remindStand:false,remindWater:false}});
  events.length=0;
  minutes(80);
  assert.deepEqual(events,[]);
  room.saveConfig({experience:{remindStand:true,remindWater:true}});
  minutes(80,{visible:false});
  assert.deepEqual(events,[]);
  for(const {id} of core.BREEDS) {
    room=make();
    assert.ok(room.adopt({breed:id}));
    events.length=0;
    room.tick();
    for (let i=0; i<480; i++) {
      now+=1000;
      room.tick();
    }
    const started=events.filter(e=>e.name==='action');
    assert.ok(started.length>=2,id+' had no autonomous actions');
    assert.ok(started.every(e=>Object.hasOwn(core.ACTIONS,e.value.actionId) && e.value.dur>0));
    assert.ok(Object.values(room.state.stats).every(Number.isFinite));
    for (let day=1;day<=8;day++) {
      now+=86400000;
      if(room.state.sleeping) room.interact('wake');
      room.interact('pet','head');
      room.chat('你好');
    }
    const info=room.companions()[id];
    assert.ok(info.ritual && info.familiarity>0 && info.journal.length>0);
  }
  // A suggestion must not force play or reroll a refusal on the next tap.
  for(const breed of ['siamese','golden']){
    room=make();
    room.adopt({breed});
    Math.random=()=>.99;
    const activity=room.state.activity;
    assert.equal(room.chat('阿贝贝').refused,true);
    assert.equal(room.state.activity,activity);
    Math.random=()=>.01;
    assert.equal(room.interact('lovie').refused,true);
    now+=91000;
    assert.equal(room.chat('阿贝贝').action,'lovie');
    assert.equal(core.planAllowed(room.state,'lovie',now),false);
    now+=600000;
    assert.equal(core.planAllowed(room.state,'lovie',now),true);
    const choices=new Set();
    Math.random=rng;
    for(let i=0;i<36;i++){
      const s=core.createState(breed);
      assert.ok(core.applyAction(s,'sleep',now).ok);
      const selected=s.sleepToy;
      choices.add(selected);
      const restored=core.sanitizeState(JSON.parse(JSON.stringify(s)));
      core.tuckIn(restored,now+3000,true);
      assert.equal(restored.sleepToy,selected);
      assert.ok(core.applyAction(restored,'wake',now+10000).ok);
      assert.equal(restored.sleepToy,'none');
    }
    assert.deepEqual(choices,new Set(['none','hug','beside']));
  }
  // Both ordinary and floating rooms use this path. A holiday greeting must
  // carry the same visual tag as a birthday, including after a saved restart.
  now=new Date(2026,11,25,12,0).getTime();
  for(const birthday of [false,true]){
    const home=make();
    home.adopt({breed:birthday?'siamese':'golden'});
    if(birthday)home.updatePet({birthday:'2022-12-25'});
    now+=120000;
    events.length=0;
    for(const mode of [{locked:true},{visible:false},{docked:true},{busy:true},{idleSec:100}]){
      home.tick(mode);
      now+=6000;
      assert.ok(core.pendingOccasion(home.state,now));
      assert.equal(home.presence.surprisesReady,false);
    }
    home.queue=[];
    home.start({action:'sit',seconds:155,mode:'hold'},'auto',now,true);
    home.tick({idleSec:0});
    assert.equal(home.presence.phase,'settling');
    now+=4100;
    home.tick({busy:true,typing:true,idleSec:0});
    now+=2900;
    home.tick({idleSec:3});
    assert.equal(home.presence.surprisesReady,false);
    assert.ok(core.pendingOccasion(home.state,now));
    now+=1100;
    home.tick({idleSec:4});
    assert.equal(home.presence.phase,'returned');
    assert.equal(home.presence.surprisesReady,true);
    const tag=events.find(e=>e.value.occasion).value;
    assert.equal(tag.source,birthday?'birthday':'festival');
    assert.equal(tag.occasion.id,birthday?'petBirthday':'christmas');
    assert.equal(tag.occasion.year,2026);
    if(birthday)assert.equal(tag.occasion.years,4);
    const reopened=make(JSON.parse(saved));
    now+=65000;
    reopened.tick({idleSec:65});
    assert.equal(reopened.presence.surprisesReady,true);
    assert.equal(events.filter(e=>e.value.occasion).length,1);
  }
  console.log('Offline session: independent companion saves, memory, commands, touch layers, blanket, sleep toys, growth, birthdays, festivals, autonomy and docked breaks passed.');
} finally {
  Date.now=realNow;
  Math.random=realRandom;
}
