'use strict';
const assert=require('node:assert/strict');
const climate=require('../shared/climate'),sky=require('../shared/seasons');
const {LocalSession}=require('../shared/localSession');
const {DesktopWorld}=require('../main/world');
const homes=require('../shared/homes'),archive=require('../shared/archive');
const cfg={enabled:true,mode:'open-meteo',openMeteo:{city:'Alpine'},refreshMinutes:30};
const now=Date.UTC(2026,11,25,4,15);
const minute=60000,day=1440*minute;
const sim={worldClock:sky.checkpoint(null,now)};
const inspect=at=>sky.scene(sim,null,null,at);
let rainTime,flakeTime;
for(const [i,ratio] of [55,48,38,40].entries()){
  const counts={};
  for(let j=0;j<7*288;j++){
    const at=now+day*i*7+j*5*minute,w=inspect(at);
    assert(w.weatherDuration>=10*minute&&w.weatherDuration<=25*minute);
    assert(!w.realWeather&&!w.welcoming);
    assert(Object.values(w.ground).every(n=>Number.isFinite(n)&&n>=0));
    // The front in progress at a season boundary finishes normally.
    if(j>=6&&j<7*288-6)counts[w.condition]=(counts[w.condition]||0)+1;
    if(w.rainRate>=.1)rainTime??=at;
    if(w.snowRate>=.1)flakeTime??=at;
    if(i===0)assert(!w.snowRate&&!w.ground.snow);
    if(j===30)assert.deepEqual(sky.scene({worldClock:sky.checkpoint(sim.worldClock,at)},null,null,at),w);
  }
  assert.equal(Object.keys(counts).length,6);
  assert(Math.abs(counts['晴']*100/(7*288-12)-ratio)<6);
  if(i===2)assert(counts['大雪']&&counts['中雪']&&counts['小雪']);
}
assert(rainTime&&flakeTime);
// A cloud bank, snowfall and the first thaw all cross block boundaries.
// Accumulation must be a continuous function of the visit time.
for(const at of [rainTime,flakeTime,now+21*day]){
  let before=inspect(at);
  for(let i=1;i<3600;i++){
    const next=inspect(at+i*1000);
    for(const id of Object.keys(next.ground))assert(Math.abs(next.ground[id]-before.ground[id])<.02,id);
    assert(Math.abs(next.cloud-before.cloud)<3);
    assert(Math.abs(next.windSpeed-before.windSpeed)<1);
    before=next;
  }
}
{
  const G=require('../shared/garden');
  const g=G.fresh(rainTime);
  const outside={kind:'cat',items:[{type:'flowerpot',id:1,z:6},{type:'flowerpot',id:2,z:2}]};
  const pots=g.homes.cat.pots;
  pots[1]=structuredClone(g.homes.cat.plots[5]);pots[2]=structuredClone(pots[1]);
  const initial=structuredClone(g);
  assert(!G.shower(sim,flakeTime,g));
  const arrival={worldClock:sky.changeTime(sim,null,rainTime,'begin')};
  assert(!G.shower(arrival,rainTime,g));
  const real={...sim,weather:cfg,weatherStatus:{hasData:true,fetchedAt:rainTime,data:{condition:'大雨'}}};
  assert(!G.shower(real,rainTime,g));
  assert.deepEqual(g,initial);
  assert(G.shower(sim,rainTime,g,{habitat:outside}));
  assert(pots[1].watered&&!pots[2].watered);
  assert(g.homes.cat.plots[1].watered&&g.homes.dog.plots[1].watered);
  const wet=structuredClone(g);
  assert(!G.shower(sim,rainTime,g,{habitat:outside}));
  assert.deepEqual(g,wet);
  const late={id:'pea',start:rainTime,end:rainTime+240000,wet:rainTime,watered:false};
  g.homes.cat.plots[2]=late;
  assert(G.shower(sim,rainTime,g,{habitat:outside}));
  assert.equal(late.end,rainTime+168000);
  assert.deepEqual(g.homes.cat.plots[1],wet.homes.cat.plots[1]);
}
const current={time:'2026-12-25T12:15',interval:900,temperature_2m:-1,is_day:1,cloud_cover:80,
  weather_code:75,rain:0,showers:0,snowfall:.65,wind_direction_10m:70,wind_speed_10m:20,wind_gusts_10m:52};
const hourly={time:['2026-12-25T11:00','2026-12-25T12:00'],snow_depth:[.04,.12]};
const forecast=climate.forecast({current,hourly,utc_offset_seconds:28800});
assert.equal(forecast.observedAt,now);
assert.equal(forecast.snowDepth,12);
assert.equal(forecast.snowRate,2.6);
const shower=climate.forecast({current:{...current,weather_code:82,rain:.4,showers:1.2,snowfall:null}});
assert.equal(shower.rainRate,6.4);
assert.equal(shower.snowRate,undefined);
assert.equal(shower.snowDepth,undefined);
let s=sky.observe(null,cfg,forecast,now);
assert.equal(s.snow,12);
const view=(time,mode)=>sky.scene({weather:cfg,yard:s},null,mode,time);
assert.equal(view(now).windDirection,70);
assert.equal(view(now).windGust,52);
assert.equal(view(now,'storm').preview,true);
assert.equal(view(now).ground.snow,12);
s=sky.observe(s,cfg,forecast,now+900000);
const before=s.snow;
assert(before>12);
assert.deepEqual(sky.observe(s,cfg,forecast,now+880000),s);
assert.deepEqual(sky.observe(s,cfg,forecast,now+900000),s);
s=sky.observe(s,cfg,{condition:'晴',tempC:9,observedAt:now+900000,isDay:true,cloud:0},now+900000);
const end=view(now+4500000).ground;
assert(end.snow<before&&end.snow>0&&end.shade>end.snow&&end.wet>0&&end.drip>0);
assert.deepEqual(view(now+4*86400000).ground,end,'expired sample must stop accumulating');
assert.equal(sky.scene({weather:{...cfg,openMeteo:{city:'Another'}} ,yard:s},null,null,now).ground.snow,0);
const wet=sky.observe(null,cfg,shower,now);
const dry=sky.observe(wet,cfg,{condition:'晴',tempC:23},now+60000);
const after=sky.advance(sky.clean(dry),now+900000);
assert(after.wet<dry.wet&&after.drip<dry.drip);
let data;
const room=new LocalSession({now:()=>now,write:d=>{data=structuredClone(d);}});
room.adopt({breed:'siamese',confirmed:true});
room.saveConfig({weather:cfg});
room.updateWeather(forecast);
assert.equal(data.config.yard.snow,12);
assert(!JSON.stringify(archive.snapshot(data,true)).includes('Alpine'));
assert.equal(new LocalSession({data,now:()=>now}).config.yard.snow,12);
// A successful companion switch atomically replaces the session config.
const change=(op,extra)=>homes.change(room.config,{kind:'cat',op,...extra},room.keeper,now);
assert(change('windowOpen',{value:true}));
assert(!change('resident',{id:'collie',value:true}));
assert(!change('toy',{toy:{id:'bird',x:300,z:1}}));
assert(change('visitor',{id:'dove',result:'fed'}));
assert(change('visitor',{id:'dove',result:'flew'}));
assert.equal(room.config.household.cat.wildlife.dove.count,1);
assert(room.adoptSlot({slot:1,breed:'collie',confirmed:true}));
assert.equal(room.config.habitat.kind,'dog');
assert.equal(room.config.household.dog.windowOpen,false);
assert(room.updatePet({breed:'siamese'}));
assert.equal(room.config.household.cat.windowOpen,true);
assert(change('resident',{id:'collie',value:true}));
const desktop=new DesktopWorld({current:()=>({state:room.state,keeper:room.keeper}),changed(){},connected:()=>false});
desktop.load(room.config,'siamese');
assert.deepEqual(desktop.data.household.cat.residents,['collie']);
assert.equal(desktop.data.household.cat.wildlife.dove.count,1);
assert.deepEqual(desktop.data.household,room.config.household);
desktop.set(true);
assert(!desktop.command('household',{serial:desktop.serial-1,value:{kind:'cat',op:'fireLit',value:false}}));
assert(desktop.command('household',{serial:desktop.serial,value:{kind:'cat',op:'fireLit',value:false}}).ok);
assert.equal(desktop.data.household.cat.fireLit,false);
console.log('Weather: local interval, wind, rain, snow, melting, time, staleness, preview, two independent homes and offline archive passed.');
