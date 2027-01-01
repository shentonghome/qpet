'use strict';
const assert=require('node:assert/strict');
const sky=require('../shared/seasons');
const {LocalSession}=require('../shared/localSession');
const Archive=require('../shared/archive');
const day=86400000,minute=60000,base=Date.UTC(2026,11,25,9);
const clock=sky.checkpoint(null,base);
const c={worldClock:clock};
const at=ms=>sky.calendar(c,base+ms);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,[a,b]);
// 3 minutes of deep night, 4 of dawn, 7 of morning, 9 of afternoon,
// 5 of sunset and 7 of evening. Simulated day and season are independent.
for(const [min,h] of [[0,9],[5.25,12],[14.25,16],[19.25,19],[26.25,0],[29.25,5],[33.25,8],[35,9]]){
  near(at(min*minute).hour,h);
}
near(sky.calendar({},base+sky.fastDay).hour,sky.calendar({},base).hour);
assert.equal(at(sky.fastDay).seasonDay,1);
assert.equal(at(0).season,'summer');
for(const [n,season] of ['summer','autumn','winter','spring','summer'].entries()){
  const a=at(n*7*day);
  assert.equal(a.season,season);assert.equal(a.seasonDay,1);
  for(let i=0;i<7;i++){
    const view=at((n*7+i)*day);
    assert.equal(view.season,season);
    assert.equal(view.seasonDay,i+1);
    assert.equal(view.seasonStage,i<2?'early':i<5?'peak':'late');
    assert.equal(Math.floor(((view.month+9)%12)/3),view.index);
  }
}
for(const [value,hour] of [[6,15],[2,9],[4,9],[8,9],[12,9],['dawn',9],['dusk',9],[Infinity,9],[-1,9],[12345,9]]){
  near(sky.calendar({worldClock:sky.changeTime(c,value,base)},base).hour,hour);
}
for(let seconds=0;seconds<2100;seconds+=5){
  const now=base+seconds*1000;
  const a=sky.changeTime(c,6,now),b=sky.warp(sky.checkpoint(clock,now),6);
  assert.deepEqual(a,b);
  near(sky.calendar({worldClock:a},now).hour,(at(seconds*1000).hour+6)%24);
  assert.equal(a.season,clock.season+seconds*1000);
}
const aged=sky.checkpoint(clock,base+22.05*minute);
near(sky.calendar({worldClock:aged},base).hour,21);
const legacy=sky.checkpoint(null,base,true);
near(sky.calendar({worldClock:legacy},base).hour,((base-Date.UTC(2026,0,5))/day*365/28%1)*24);
for(const hour of [0,2,4.5,6,9,12,15,17,19.75,23.99]){
  const saved={at:base-62500,phase:hour/24*25*minute,season:16*day};
  const migrated=sky.changeTime({worldClock:saved},null,base,'begin');
  const panel=sky.calendar({worldClock:migrated},base);
  near(panel.hour,(hour+1)%24);
  assert.equal(panel.season,'autumn');
  assert.equal(panel.welcoming,false);
  assert.deepEqual(sky.checkpoint(migrated,base),migrated);
}
const real={...c,experience:{realTime:true}};
assert.deepEqual(sky.changeTime(real,6,base),clock);
assert.equal(sky.calendar(real,base).hour,new Date(base).getHours());
const springSnow=sky.scene({...c,weather:{enabled:true,mode:'open-meteo',openMeteo:{city:'Test'}},
 weatherStatus:{hasData:true,fetchedAt:base,data:{condition:'雪',isDay:false}}},{},null,base);
assert(springSnow.isDay&&springSnow.snowRate>0&&springSnow.realWeather);
let save,now=base;
const room=new LocalSession({now:()=>now,write:d=>{save=structuredClone(d);return true;}});
room.adopt({breed:'siamese',confirmed:true});
room.saveConfig({littleWorld:true});
const pet=structuredClone(room.state),garden=structuredClone(room.config.garden),keeper=structuredClone(room.keeper);
for(let i=0;i<4;i++)room.saveConfig({restUntil:6});
assert.deepEqual(room.state,pet);
assert.deepEqual(room.keeper,keeper);
assert.deepEqual(room.config.garden,garden);
assert.equal(sky.calendar(save.config,now).seasonDay,1);
assert.deepEqual(Archive.snapshot(save,true).config.worldClock,save.config.worldClock);
now+=12*minute;
const reloaded=new LocalSession({data:save,now:()=>now});
near(sky.calendar(reloaded.config,now).hour,15);
reloaded.saveConfig({experience:{realTime:true}});
const before=structuredClone(reloaded.config.worldClock);
reloaded.saveConfig({restUntil:6});
assert.deepEqual(reloaded.config.worldClock,before);
reloaded.saveConfig({experience:{realTime:false}});
near(sky.calendar(reloaded.config,now).hour,15);
assert(reloaded.adoptSlot({slot:1,breed:'collie',confirmed:true}));
near(sky.calendar(reloaded.config,now).hour,15);
// A delayed first visit still starts in a sunny summer garden. Protect the
// tour across saves, then return to the actual weather without resetting it.
for(const realTime of [false,true])for(const realWeather of [false,true]){
  let timestamp=base+17*day,doc;
  const options={now:()=>timestamp,write:d=>{doc=structuredClone(d);return true;}};
  const s=new LocalSession(options);
  assert(s.adopt({breed:'siamese',confirmed:true}));
  s.saveConfig({experience:{realTime},weather:{enabled:realWeather,mode:'open-meteo',openMeteo:{city:'Alpine'}}});
  timestamp+=11*day;
  if(realWeather)s.updateWeather({condition:'大雪',snowDepth:12,tempC:-3,observedAt:timestamp});
  s.saveConfig({littleWorld:true,firstSummer:'begin'});
  const view=()=>sky.scene(doc.config,null,null,timestamp);
  const opening=view();
  near(opening.hour,9);
  assert.equal(opening.season,'summer');
  assert.equal(opening.condition,'晴');
  assert(!opening.ground.snow&&!opening.ground.wet&&opening.isDay&&opening.welcoming);
  timestamp+=11*minute;
  const back=new LocalSession({...options,data:doc});
  const started=doc.config.worldClock.welcomeAt;
  back.saveConfig({firstSummer:'begin'});
  assert.equal(doc.config.worldClock.welcomeAt,started);
  assert(view().welcoming&&view().hour>9&&view().hour<9.5);
  assert(!sky.scene(doc.config,null,null,started+32*minute).welcoming);
  back.saveConfig({firstSummer:'finish'});
  timestamp+=minute;
  assert(view().welcoming);
  if(realWeather)assert(view().ground.snow>0&&view().ground.snow<12);
  timestamp+=minute;
  assert.equal(view().welcoming,false);
  if(realTime)assert.equal(Math.floor(view().hour),new Date(timestamp).getHours());
  if(realWeather)assert(view().realWeather&&view().ground.snow>=12);
  const released=view();
  back.saveConfig({firstSummer:'begin'});
  assert.deepEqual(view(),released);
}
// A clockwise wrap, and the half-day point opposite 09:00, used to make
// shortest-path interpolation change direction halfway through release.
for(const [h,m] of [[0,0],[4,30],[9,0],[17,5],[21,0],[21,29],[23,59]]){
  const start=new Date(2026,10,17,h,m).getTime();
  const cfg={experience:{realTime:true}};
  cfg.worldClock=sky.changeTime(cfg,null,start,'begin');
  cfg.worldClock=sky.changeTime(cfg,null,start,'finish');
  let prev=9;
  for(let i=0;i<=120;i++){
    const t=start+i*1000;
    cfg.worldClock=sky.checkpoint(cfg.worldClock,t);
    const sample=sky.calendar(cfg,t);
    assert(Math.abs((sample.hour-prev+36)%24-12)<.16,'no visible jump returning to local time');
    prev=sample.hour;
  }
  near(prev,(h+(m+2)/60)%24);
}
console.log('World time: 35-minute asymmetric days, summer arrival, four preference pairs, offline, six-hour skip, old saves and care isolation passed.');
