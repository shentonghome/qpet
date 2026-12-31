'use strict';
// Leaving a healthy companion for a few days must not create a care emergency.
// Keep the real garden, calendar, room and care clocks deliberately separate.
const assert=require('node:assert/strict');
const C=require('../shared/petCore');
const {LocalSession}=require('../shared/localSession');
const hour=3600000,day=24*hour,realNow=Date.now;
const start=new Date(2026,5,1,14).getTime();
let now=start;
Date.now=()=>now;
try{
  for(const {id} of C.BREEDS){
    for(const lapse of [4000,12*hour,4*day,42*day]){
      now=start;
      const s=C.createState(id);
      s.arrival=null;
      s.stats.energy=78;
      s.lastMealAt=now-2*hour;
      s.lastDrinkAt=now-25000;
      s.lastBatheAt=now-day;
      s.poop={has:true,at:now-hour};
      const before=C.careStatus(s,now);
      const base=structuredClone(s.stats);
      const archive=JSON.stringify({version:1,state:s});
      now+=lapse;
      let saved;
      const open=data=>new LocalSession({data,write:d=>{saved=structuredClone(d);return true;}});
      const room=open(JSON.parse(archive));
      const t=room.state;
      assert.equal(t.sick,false,id);
      assert.deepEqual(t.stats,base);
      assert.equal(t.lastTick,now);
      assert.equal(t.lastMealAt,s.lastMealAt);
      assert.equal(t.lastDrinkAt,s.lastDrinkAt);
      assert.equal(t.lastBatheAt,s.lastBatheAt);
      assert.deepEqual(C.careStatus(t,now),before);
      assert.equal(C.lifeSummary(t,now).days,C.lifeSummary(s,now).days);
      assert.ok(room.persist(true));
      const again=open(saved);
      assert.deepEqual(C.careStatus(again.state,now),before);
      assert.deepEqual(again.state.stats,base);
      now+=10000;
      again.tick({busy:true,idleSec:0});
      assert.ok(again.state.stats.fullness<base.fullness);
      assert.equal(again.state.sick,false);
      assert.equal(C.careStatus(again.state,now).starveOverdue,false);
    }
  }
  now=start;
  const pet=C.createState('siamese');
  pet.sleeping=true;pet.sleepSince=now-hour;pet.stats.energy=35;
  C.careTick(pet,now+=hour,null,true);
  assert.equal(pet.stats.energy,51);
  assert.equal(pet.sleepSince,start-hour);
  C.careTick(pet,now+=4*day);
  assert.equal(pet.stats.energy,100);
  assert.equal(pet.sick,false);
  const oldIllness=C.createState('golden');
  oldIllness.sick=true;oldIllness.stats.fullness=8;oldIllness.stats.health=26;
  const old=structuredClone(oldIllness.stats);
  C.careTick(oldIllness,now+=4*day);
  assert.deepEqual(oldIllness.stats,old);
  assert.equal(oldIllness.sick,true);
  now=start;
  for(const mode of [{locked:true},{visible:false},{docked:true},{idleSec:600},{ownerActive:false}]){
    const room=new LocalSession();
    room.adopt({breed:'golden'});
    const stats=structuredClone(room.state.stats);
    for(let i=0;i<15;i++){now+=10000;room.tick({...mode,busy:true});}
    assert.deepEqual(room.state.stats,stats);
    now+=4*day;
    room.tick({busy:true,visible:true,idleSec:0});
    assert.deepEqual(room.state.stats,stats);
    assert.equal(room.state.sick,false);
    now+=10000;
    room.tick({busy:true,idleSec:0});
    assert.ok(room.state.stats.hydration<stats.hydration);
  }
  now=start;
  const p=C.createState('calico');
  const stat=structuredClone(p.stats);
  for(const tick of [NaN,null,now+4*day,'invalid',0]){
    p.lastTick=tick;C.careTick(p,now);
    assert.deepEqual(p.stats,stat);
    assert.equal(p.lastTick,now);
  }
  now+=3*day;
  p.lastMealAt=now-3000;
  C.careTick(p,now);
  assert.equal(p.restMs.lastMealAt,3000);
  const t=C.createState('siamese');
  t.stats.health=32;t.stats.fullness=1;
  assert.equal(C.careTick(t,now+=10000).becameSick,true,'active care still runs');
  console.log('Away care: 15 breeds × 4 gaps, reload, injuries, sleep, 5 presence paths, clock recovery and live decay passed.');
}finally{Date.now=realNow;}
