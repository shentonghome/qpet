'use strict';
const assert=require('node:assert/strict');
const core=require('../shared/petCore');
const keeper=require('../shared/keeper');
const {LocalSession,decodeBackup}=require('../shared/localSession');
const {prepare}=require('../shared/testHome');
const ids=core.BREEDS.map(b=>b.id);
const start=new Date(2026,1,11,9).getTime();
const at=(day,minute=0)=>new Date(2026,1,11+day,9,minute).getTime();
const fresh=()=>keeper.open(undefined,core.createState('siamese'));
const attempt={slot:2,confirmed:true,breed:'british',name:'端端'};
const h=fresh();
assert.equal(keeper.initial,3);
assert.deepEqual(h.slots,['siamese',null,null]);
assert.equal(keeper.summary(h,start).level,1);
assert.equal(keeper.summary(h,start).nextSlot,3);
assert.equal(keeper.summary(h,start).goal,52);
assert.equal(keeper.maxLevel,25);
for(const change of [{confirmed:false},{confirmed:1},{slot:0},{slot:'2'},{slot:-1},{slot:1.5},{slot:3},{breed:'siamese'},
                     {breed:'__proto__'},{breed:'none'},{breed:null}])
  assert.equal(keeper.reserve(h,{...attempt,...change}),null);
const entered=keeper.reserve(h,attempt);
assert.deepEqual(entered.slots,['siamese',null,'british']);
assert.equal(keeper.reserve(entered,{...attempt,slot:1}),null);
assert.equal(keeper.reserve(entered,{...attempt,breed:'golden'}),null);
assert.equal(h.slots[2],null);
for(let l=1;l<=keeper.maxLevel;l++) {
  const threshold=keeper.thresholds[l-1]*10;
  assert.equal(keeper.levelAt(threshold),l);
  if(l>1)assert.equal(keeper.levelAt(threshold-1),l-1);
  assert.equal(keeper.capacity(l),Math.min(ids.length,3+Math.floor((l-1)/2)));
  if(l>2)assert.ok(keeper.thresholds[l-1]-keeper.thresholds[l-2]>keeper.thresholds[l-2]-keeper.thresholds[l-3]);
}
assert.equal(keeper.capacity(9999),ids.length);
const focused=keeper.reward(h,'pet',start);
assert.equal(focused.gain-focused.gift,1);
assert.equal(focused.gift,8);
assert.equal(keeper.reward(h,'feed',start+8000).gain,9);
assert.equal(keeper.reward(h,'pat',start+9000).gift,0);
const bonus=keeper.reward(h,'play',start+10000);
assert.equal(bonus.variety,4);
assert.equal(keeper.reward(h,'water',start+11000).variety,0);
for(let d=1;d<35;d++){
  const stamp=at(d);
  const receipt=keeper.reward(h,'chat',stamp);
  assert.equal(receipt.gift,d>=29?15:d>=13?12:d>=6?10:8);
  assert.equal(receipt.progress.days,d+1);
  const extra=keeper.reward(h,'chat',stamp+100);
  assert.ok(extra.gain>0 && extra.gain<1);
}
const afterBreak=keeper.reward(h,'touch',at(95));
assert.equal(afterBreak.progress.days,36,'no empty days or lost streak');
assert.equal(afterBreak.gift,15);
assert.equal(keeper.reward(h,'chat',at(94)).gift,0,'no repeated gift on clock rollback');
assert.equal(keeper.reward(h,'touch',at(95)).gift,0);
const example=['feed','pet','chat','water','pet','play','sit','pet','pat','chat','play','water','chat','feed','dance','shake_hands'];
function pace(n) {
  const h=fresh(),reached=[];
  for(let day=0;day<140;day++) {
    for(let i=0;i<n;i++) {
      const r=keeper.reward(h,example[i],at(day,i*6));
      if(r.unlocked)reached.push(day+1);
    }
    if(h.slots.length===ids.length)break;
  }
  assert.equal(reached.length,ids.length-3);
  assert.equal(keeper.summary(h).nextSlot,null);
  return [reached[0],reached.at(-1)];
}
const light=pace(3),steady=pace(7),active=pace(16);
assert.ok(light[0]<=3 && steady[0]===2 && active[0]===1);
assert.ok(light[1]>steady[1] && steady[1]>active[1] && active[1]>19 && light[1]<100);
const taps=fresh();
for(let i=0;i<120;i++)keeper.reward(taps,'pet',start+100*i);
assert.ok(taps.xp10<240,'a burst of taps should not buy a level');
assert.ok(keeper.interaction('pat',{ok:true,touch:{style:'highfive'}})==='handshake');
for(const result of [{ok:false},{ok:true,over:true},{ok:true,refused:true},{ok:true,touch:{style:'dodge'}}])
  assert.equal(keeper.interaction('pet',result),null);
const old=Object.fromEntries(ids.slice(1).map((id,i)=>{
  const petState=core.createState(id);
  petState.life.met=start+i;
  return [id,{petState,pausedAt:start}];
}));
const current=core.createState(ids[0]);
current.life.met=at(-1);
const migrated=keeper.open(undefined,current,old);
assert.deepEqual(migrated.slots,ids);
const prepared=prepare(null,'husky',start);
assert.deepEqual(prepare(prepared,'american',at(1)).keeper.slots,prepared.keeper.slots);
const small=fresh();
for(const changes of [{version:2},{xp10:-1},{slots:['siamese','siamese']},{slots:['siamese',null,null,null]},
                      {slots:['golden',null,null]},{today:null},{days:2.2},{today:{...small.today,counts:{'what':4}}}])
  assert.throws(()=>keeper.check({...small,...changes},['siamese']));
let now=Date.now(),saved,writes=0,ok=true;
const receipts=[];
const options={now:()=>now,write:(data,commit)=>{
  if(!ok&&commit)return false;
  writes++;saved=JSON.stringify(data);return true;
},publish:(key,value)=>{if(key==='progress')receipts.push(value);}};
const session=new LocalSession(options);
ok=false;
assert.equal(session.adopt({breed:'siamese'}),false);
ok=true;
assert.ok(session.adopt({breed:'siamese'}));
assert.ok(!session.updatePet({breed:'american'}));
assert.ok(!session.adoptSlot({...attempt,slot:3}));
assert.ok(!session.adoptSlot({...attempt,confirmed:false}));
ok=false;
assert.ok(!session.adoptSlot(attempt));
assert.equal(session.progress().used,1);
assert.equal(session.state.pet.breed,'siamese');
ok=true;
session.state.stats.fullness=83;
writes=0;
assert.ok(session.interact('feed').ok);
assert.equal(writes,1);
assert.equal(receipts.length,1);
assert.equal(session.progress().xp,17);
assert.equal(JSON.parse(saved).keeper.xp10,170);
assert.ok(!session.interact('feed').ok);
assert.equal(session.interact('toString').ok,false);
assert.equal(receipts.length,1);
assert.ok(session.adoptSlot(attempt));
assert.equal(session.progress().xp,17);
assert.ok(!session.adoptSlot(attempt));
const copied=new LocalSession({...options,data:decodeBackup(saved)});
assert.deepEqual(copied.progress(),session.progress());
assert.equal(copied.state.pet.name,'端端');
assert.equal(copied.progress().collected,true);
copied.state.stats.fullness=46;
assert.ok(copied.chat('喂食').action);
assert.ok(receipts.at(-1).gain<1,'no refresh for switching pets, chat or reload');
assert.equal(receipts.length,2);
assert.equal(receipts.at(-1).key,'feed');
assert.ok(copied.chat('睡觉').action);
copied.chat('盖被子');
const blanket=copied.progress().xp;
copied.chat('盖被子');
assert.equal(copied.progress().xp,blanket);
assert.ok(copied.updatePet({breed:'siamese'}));
assert.deepEqual(copied.progress().slots,['siamese',null,'british']);
assert.ok(!copied.updatePet({breed:'siamese'},true));
const corrupt=JSON.parse(saved);
corrupt.keeper.slots[2]='devon';
assert.throws(()=>decodeBackup(JSON.stringify(corrupt)));
console.log('Keeper: immutable slots, migration, atomic commits, local days, XP and simulated days to 4th/last slot', {light,steady,active});
