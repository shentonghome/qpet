// One observation applies to both gardens. Centimetres for settled and
// falling snow, millimetres per hour for rain, km/h for horizontal wind.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.QPetSeasons=factory();
})(globalThis,()=>{
'use strict';
const cap=(n,max=1)=>Number.isFinite(n)?Math.max(0,Math.min(max,n)):0;
const hour=3600000;
function profile(weather={}){
  const condition=weather.condition||'';
  const dry=/无雨|无雪|无降水|no rain|no snow/i.test(condition);
  const snow=!dry&&/雪|snow|sleet/i.test(condition);
  const rain=!dry&&/雨|rain|shower|drizzle|storm/i.test(condition);
  const strong=/大|暴|雷|heavy|storm/i.test(condition);
  const fine=/毛毛|细|drizzle/i.test(condition);
  const normal=/中|moderate/i.test(condition);
  const rainRate=weather.rainRate??(rain?(strong?13:normal?4.5:fine?.22:1.3):0);
  const snowRate=weather.snowRate??(snow?(strong?3.8:normal?1.6:.65):0);
  const windSpeed=weather.windSpeed??(strong?19:rain||snow?8:4.5);
  return {condition,isDay:weather.isDay,cloud:cap(weather.cloud??(rain||snow?94:33),100),
    windSpeed:cap(windSpeed,250),windDirection:cap(weather.windDirection??298,360),
    windGust:cap(Math.max(windSpeed,weather.windGust??windSpeed*1.52),350),
    tempC:Number.isFinite(weather.tempC)?Math.min(60,Math.max(-70,weather.tempC)):snow?-2:rain?13:19,
    rainRate:cap(rainRate,500),snowRate:cap(snowRate,130)};
}
function clean(source){
  const s=source||{};
  return {at:cap(s.at,9e15),stamp:cap(s.stamp,9e15),until:cap(s.until,9e15),
    zone:typeof s.zone==='string'?s.zone.slice(0,150):'',
    snow:cap(s.snow,1200),shade:cap(s.shade,1200),roof:cap(s.roof,1200),
    wet:cap(s.wet),drip:cap(s.drip),
    last:s.last&&typeof s.last.condition==='string'?profile({...s.last,condition:s.last.condition.slice(0,20)}):null};
}
function zone(cfg){
  if(!cfg?.enabled||cfg.mode==='manual')return '';
  if(cfg.mode!=='open-meteo')return cfg.mode||'';
  // This value remains strictly local, outside archives, the prompt and model.
  const w=cfg.openMeteo||{};
  return 'local/'+(Number.isFinite(w.lat)&&Number.isFinite(w.lon)?
    w.lat.toFixed(1)+'/'+w.lon.toFixed(1):String(w.city||'').trim().toLowerCase());
}
function advance(s,now){
  if(!s.last||now<=s.at)return s;
  // Freeze the last landscape if the weather expired while away. Never
  // manufacture a whole winter of snow after a single disconnected day.
  const dt=cap((Math.min(s.until,now)-s.at)/hour,8);
  if(!dt)return s;
  const {tempC:t,snowRate:snow,rainRate:rain,isDay,cloud,windSpeed}=s.last;
  const sun=isDay===false?0:1-cloud/100;
  const melt=(.068*Math.max(0,t)+.23*sun+.11*Math.min(10,rain))*dt;
  const fall=snow*dt*cap((3-t)/3.2);
  const prev=s.roof;
  s.snow=cap(s.snow+fall-melt,1200);
  s.shade=cap(s.shade+fall*.93-melt*.46,1200);
  s.roof=cap(s.roof+fall*.84-melt*1.34,1200);
  const water=Math.max(0,prev-s.roof)*1.5;
  s.wet=cap(s.wet+water+Math.min(35,rain)*dt*.66-(rain>0?0:.092+sun*.38+windSpeed*.004+Math.max(t,0)*.009)*dt);
  s.drip=cap(Math.max(water*.54,s.drip+water+Math.min(35,rain)*dt*1.33-dt*(rain>0?0:2.7)));
  s.at=Math.min(now,s.until);
  return s;
}
function observe(prev,cfg,data,now=Date.now()){
  const place=zone(cfg);
  const s=clean(prev?.zone===place?prev:null);
  if(!data||!place||data.preview||now<s.at)return s;
  const stamp=Math.min(now,Number.isFinite(data.observedAt)?data.observedAt:now);
  const life=Math.min(8*hour,Math.max(hour,(cfg.refreshMinutes||30)*120000));
  if(stamp<s.stamp||stamp+life<now)return s;
  advance(s,now);
  if(stamp===s.stamp)return s;
  const initial=!s.last;
  s.last=profile(data);s.zone=place;s.at=now;s.until=stamp+life;
  // Bridge a missed sample only for the observed interval. The measured
  // height already includes that snow, so never add it to the measurement.
  if(Number.isFinite(data.snowDepth)){
    const measured=cap(data.snowDepth,1200);
    const correct=(n,ratio)=>initial?measured*ratio:n+(measured*ratio-n)*.18;
    s.snow=correct(s.snow,1);s.shade=correct(s.shade,1.11);s.roof=correct(s.roof,.8);
  }
  if(initial&&s.last.rainRate>0){
    s.wet=cap(.13+s.last.rainRate*.1);
    s.drip=cap(.12+s.last.rainRate*.076);
  }
  if(initial&&!Number.isFinite(data.snowDepth)&&s.last.snowRate&&s.last.tempC<2){
    s.snow=s.shade=s.roof=cap(s.last.snowRate*(data.period||180)/3600,10);
  }
  s.stamp=stamp;
  return s;
}
const presets={
  sunshine:['晴',23,3,15],breeze:['多云',17,6,22],wind:['大风',16,28,48],
  drizzle:['毛毛雨',15,5,9],rain:['中雨',14,11,22],storm:['雷阵雨',12,26,43],
  flurry:['小雪',-1,6,12],snow:['大雪',-5,13,28],thaw:['雪后初晴',5,5,7]
};
const seasons=['spring','summer','autumn','winter'];
const mod=(n,d)=>((n%d)+d)%d;
const dayMs=24*hour;
// A synthetic year has four equal weeks. Its date and hour are for the
// scenery alone. Care, gardens, promises and birthdays use the device clock.
const epoch=Date.UTC(2026,0,5);
const fastDay=25*60000,seasonMs=7*dayMs;
// Clock checkpoints belong to the whole household. Keep the phase of the
// old sky when importing 0.13. The season is deliberately a separate cycle.
// Never feed a synthetic timestamp into inventory, memory or pet care.
function checkpoint(saved,now=Date.now(),legacy=false){
  if(saved&&Number.isSafeInteger(saved.at)&&saved.at>=0&&
     Number.isFinite(saved.phase)&&saved.phase>=0&&saved.phase<1e15&&
     Number.isFinite(saved.season)&&saved.season>=0&&saved.season<1e15){
    const elapsed=Math.max(0,now-saved.at);
    return {at:now,phase:saved.phase+elapsed,season:saved.season+elapsed};
  }
  if(legacy){
    const elapsed=now-epoch;
    return {at:now,phase:mod(elapsed/dayMs*365/28,365)*fastDay,season:mod(elapsed,seasonMs*4)};
  }
  return {at:now,phase:fastDay*9/24,season:0};
}
function skipHours(value,clock){
  if(clock.realTime)return 0;
  if([2,4,8,12].includes(value))return value;
  if(value!=='dawn'&&value!=='dusk')return 0;
  const to=(value==='dawn'?[6,5,6.3,7]:[18.5,19.7,18,17.2])[clock.index];
  const amount=mod(to-clock.hour,24);
  return amount<1/60?amount+24:amount;
}
function changeTime(config,value,now=Date.now()){
  const current=checkpoint(config.worldClock,now);
  const delta=skipHours(value,calendar({...config,worldClock:current},now))*fastDay/24;
  return {...current,phase:current.phase+delta,season:current.season+delta};
}
function calendar(config,now=Date.now()){
  const real=config?.experience?.realTime===true;
  const time=checkpoint(config?.worldClock||{at:epoch,phase:fastDay*9/24,season:0},now);
  const virtual=time.phase/fastDay;
  const day=mod(time.season/(seasonMs*4),1)*365;
  const date=real?new Date(now):new Date(Date.UTC(2025,2,1)+day*dayMs);
  const month=(real?date.getMonth():date.getUTCMonth())+1;
  const dateDay=real?date.getDate():date.getUTCDate();
  const h=real?date.getHours()+date.getMinutes()/60+date.getSeconds()/3600:mod(virtual,1)*24;
  const south=real&&config?.weather?.enabled&&config.weather.openMeteo?.lat<0;
  const index=real?Math.floor(mod(month-3+(south?6:0),12)/3):Math.floor(mod(time.season,seasonMs*4)/seasonMs);
  const year=real?date.getFullYear():Math.floor(time.season/(seasonMs*4))+1;
  const slot=real?(now-epoch)/hour:virtual*24;
  return {realTime:real,hour:h,month,day:dateDay,year,season:seasons[index],slot,index,
    seasonPhase:time.season,seasonDay:1+Math.floor(mod(time.season,seasonMs)/fastDay),
    date:[year,month,dateDay].map(n=>String(n).padStart(2,'0')).join('-'),
    isDay:h>=[6,5,6.3,7][index]&&h<[18.5,19.7,18,17.2][index]};
}
const patterns=[
  ['sunshine','sunshine','breeze','breeze','wind','drizzle','drizzle','rain'],
  ['sunshine','sunshine','sunshine','breeze','breeze','drizzle','rain','storm'],
  ['sunshine','sunshine','breeze','breeze','wind','wind','drizzle','rain'],
  ['sunshine','breeze','wind','flurry','flurry','flurry','snow','sunshine']
];
function roll(n){
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
function forecastAt(slot,index,h){
  const seed=slot*13+771;
  const name=patterns[index][Math.floor(roll(seed)*8)];
  const [condition,,windSpeed,windGust]=presets[name];
  const temp=[15,26,13,-1][index]+(roll(seed+1)-.5)*7+3.8*Math.cos((h-14)*Math.PI/12);
  const speed=windSpeed*(.54+roll(seed+2)*.76);
  return profile({condition,tempC:/雪/.test(condition)?Math.min(temp,0):temp,
    windDirection:roll(seed+3)*360,windSpeed:speed,windGust:Math.max(speed,windGust),
    cloud:(name==='sunshine'?4:name==='wind'||name==='breeze'?42:78)+roll(seed+4)*19});
}
// Integrate the most recent weather in fixed blocks. No timer, extra save
// or accumulation on re-entry. The oldest contributions fade continuously.
function generated(c){
  const block=4,id=Math.floor(c.slot/block),phase=c.slot-id*block;
  const sky=forecastAt(id,c.index,c.hour);
  const ground={snow:0,shade:0,roof:0,wet:0,drip:0};
  for(let i=12;i>=0;i--){
    const dt=i?block:phase;
    const elapsed=i*block+phase;
    const season=c.realTime?c.index:Math.floor(mod(c.seasonPhase-elapsed*fastDay/24,4*seasonMs)/seasonMs);
    const w=i?forecastAt(id-i,season,mod(c.hour-elapsed+2,24)):sky;
    const sun=w.cloud<35?1:.33;
    const melt=.04+.057*Math.max(0,w.tempC)+sun*.11+w.rainRate*.21;
    const fall=w.snowRate*(i===12?1-phase/block:1);
    const decay=(n,rate,flow)=>n*Math.exp(-rate*dt)+flow*(1-Math.exp(-rate*dt))/rate;
    const prev=ground.roof;
    ground.snow=decay(ground.snow,melt,fall);
    ground.roof=decay(ground.roof,melt*1.47,fall*.81);
    ground.shade=decay(ground.shade,melt*.61,fall*.93);
    const runOff=Math.max(0,prev-ground.roof)/Math.max(.001,dt);
    ground.wet=cap(decay(ground.wet,.23+Math.max(0,w.tempC)*.014+sun*.12,w.rainRate*.83+runOff));
    ground.drip=cap(decay(ground.drip,1.52,w.rainRate*1.8+runOff*.71));
  }
  return {sky,ground};
}
function scene(config,home,preview,now=Date.now()){
  const clock=calendar(config,now);
  const place=zone(config?.weather);
  let s=advance(clean(place&&config?.yard?.zone===place?config.yard:null),now);
  const w=config?.weatherStatus;
  const fresh=!!(place&&w?.hasData&&w.fetchedAt<=now&&now-w.fetchedAt<Math.max(hour,(config.weather.refreshMinutes||30)*120000));
  const v=fresh?w.data:s.last&&now<=s.until?s.last:null;
  const local=v?null:generated(clock);
  const sky=v?profile(v):local.sky;
  if(!v&&!s.last)s=local.ground;
  if(!clock.realTime||typeof sky.isDay!=='boolean')sky.isDay=clock.isDay;
  if(Object.hasOwn(presets,preview)){
    const [condition,tempC,windSpeed,windGust]=presets[preview];
    Object.assign(sky,profile({condition,tempC,windSpeed,windGust,isDay:true}),{preview:true});
    s.wet=s.drip=cap(sky.rainRate*.35);
    s.snow=s.shade=s.roof=preview==='snow'?9:preview==='flurry'?1.3:0;
    if(preview==='thaw'){
      sky.condition='晴';sky.snowRate=0;
      s.snow=1.2;s.shade=6;s.roof=.6;s.wet=.9;s.drip=.8;
    }
  }
  const {snow,shade,roof,wet,drip}=s;
  const {hour:clockHour,month,day,year,season,date,realTime}=clock;
  return {...sky,seasonDay:clock.seasonDay,hour:clockHour,month,day,year,season,date,realTime,realWeather:!!v&&!sky.preview,
    ground:{snow,shade,roof,wet,drip},
    fireLit:home?.fireLit!==false,windowOpen:home?.windowOpen===true};
}
return {clean,profile,zone,observe,advance,scene,calendar,presets,checkpoint,skipHours,changeTime,fastDay};
});
