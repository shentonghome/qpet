'use strict';
const assert=require('node:assert/strict');
const sky=require('../shared/seasons');
const {LocalSession}=require('../shared/localSession');
const Archive=require('../shared/archive');
const day=86400000, base=Date.UTC(2026,11,25,9);
const clock=sky.checkpoint(null,base);
const c={worldClock:clock};
const at=ms=>sky.calendar(c,base+ms);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,[a,b]);
for(const [ms,h] of [[0,9],[62500,10],[375000,15],[750000,21],[1500000,9]]){
  near(at(ms).hour,h);
}
near(sky.calendar({},base+62500).hour,(sky.calendar({},base).hour+1)%24);
assert.equal(at(1500000).seasonDay,2);
assert.equal(at(0).season,'spring');
for(const [n,season] of ['spring','summer','autumn','winter','spring'].entries()){
  const a=at(n*7*day);
  assert.equal(a.season,season);assert.equal(a.seasonDay,1);
}
for(const [value,hour] of [[2,11],[4,13],[8,17],[12,21],['dawn',6],['dusk',18.5],[Infinity,9],[-1,9],[12345,9]]){
  near(sky.calendar({worldClock:sky.changeTime(c,value,base)},base).hour,hour);
}
const aged=sky.checkpoint(clock,base+750000);
near(sky.calendar({worldClock:aged},base).hour,21);
const legacy=sky.checkpoint(null,base,true);
near(sky.calendar({worldClock:legacy},base).hour,((base-Date.UTC(2026,0,5))/day*365/28%1)*24);
const real={...c,experience:{realTime:true}};
assert.deepEqual(sky.changeTime(real,12,base),clock);
assert.equal(sky.calendar(real,base).hour,new Date(base).getHours());
const springSnow=sky.scene({...c,weather:{enabled:true,mode:'open-meteo',openMeteo:{city:'Test'}},
 weatherStatus:{hasData:true,fetchedAt:base,data:{condition:'雪',isDay:false}}},{},null,base);
assert(springSnow.isDay&&springSnow.snowRate>0&&springSnow.realWeather);
let save,now=base;
const room=new LocalSession({now:()=>now,write:d=>{save=structuredClone(d);return true;}});
room.adopt({breed:'siamese',confirmed:true});
room.saveConfig({littleWorld:true});
const pet=structuredClone(room.state),garden=structuredClone(room.config.garden),keeper=structuredClone(room.keeper);
for(let i=0;i<2;i++)room.saveConfig({restUntil:12});
assert.deepEqual(room.state,pet);
assert.deepEqual(room.keeper,keeper);
assert.deepEqual(room.config.garden,garden);
assert.equal(sky.calendar(save.config,now).seasonDay,2);
assert.deepEqual(Archive.snapshot(save,true).config.worldClock,save.config.worldClock);
now+=375000;
const reloaded=new LocalSession({data:save,now:()=>now});
near(sky.calendar(reloaded.config,now).hour,15);
reloaded.saveConfig({experience:{realTime:true}});
const before=structuredClone(reloaded.config.worldClock);
reloaded.saveConfig({restUntil:8});
assert.deepEqual(reloaded.config.worldClock,before);
reloaded.saveConfig({experience:{realTime:false}});
near(sky.calendar(reloaded.config,now).hour,15);
assert(reloaded.adoptSlot({slot:1,breed:'collie',confirmed:true}));
near(sky.calendar(reloaded.config,now).hour,15);
console.log('World time: real, 25-minute days, offline, seasons, skip, weather, migration, cross-house and care isolation passed.');
