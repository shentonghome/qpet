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
const minute=60000,fastDay=35*minute,seasonMs=7*dayMs;
const welcomeLimit=30*minute,release=2*minute;
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>(t=cap(t),t*t*(3-2*t));
const turn=(a,b,t,period)=>mod(a+(mod(b-a+period*.5,period)-period*.5)*t,period);
// Spend more real minutes with the garden in sunlight. These maps must be
// inverse, including the midnight wrap, for sleep and its camera time-lapse.
const dial=[0,5,8,12,16,19,24],minutes=[0,3,7,14,23,28,35];
function toScale(value,source,target){
  let i=1;
  while(value>source[i])i++;
  return mix(target[i-1],target[i],(value-source[i-1])/(source[i]-source[i-1]));
}
const atHour=h=>Math.floor(h/24)*fastDay+minute*toScale(mod(h,24),dial,minutes);
const hourAt=phase=>Math.floor(phase/fastDay)*24+toScale(mod(phase,fastDay)/minute,minutes,dial);
const morning=atHour(9),welcomeRate=(atHour(9.5)-morning)/welcomeLimit;
// Convert a persisted 25-minute clock once, at the instant of loading.
// No client should see its own clock jump from afternoon to morning.
function checkpoint(saved,now=Date.now(),legacy=false){
  if(saved&&Number.isSafeInteger(saved.at)&&saved.at>=0&&
     Number.isFinite(saved.phase)&&saved.phase>=0&&saved.phase<1e15&&
     Number.isFinite(saved.season)&&saved.season>=0&&saved.season<1e15){
    const elapsed=Math.max(0,now-saved.at);
    const seed=Number.isInteger(saved.seed)?saved.seed>>>0:(saved.at-saved.season)>>>0;
    const state={v:2,at:now,seed,phase:saved.phase+elapsed,season:saved.season+elapsed};
    if(saved.v!==2)state.phase=atHour((saved.phase+elapsed)/(25*minute)*24);
    else if(saved.fresh===true)state.fresh=true;
    else if(Number.isSafeInteger(saved.welcomeAt)&&saved.welcomeAt>=0&&saved.welcomeAt<=saved.at){
      const limit=saved.welcomeAt+welcomeLimit;
      const until=Number.isSafeInteger(saved.until)?Math.min(limit,Math.max(saved.welcomeAt,saved.until)):limit;
      state.phase-=Math.max(0,Math.min(now,until)-saved.at)*(1-welcomeRate);
      if(now<until+release){
        // Rewinding the device clock must not grant another entire tutorial.
        const shift=Math.min(0,now-saved.at);
        state.welcomeAt=Math.max(0,saved.welcomeAt+shift);
        state.until=Math.max(0,until+shift);
      }
    }
    return state;
  }
  if(legacy){
    const elapsed=now-epoch;
    return {v:2,at:now,seed:now>>>0,phase:atHour(mod(elapsed/dayMs*365/28,365)*24),season:mod(elapsed,seasonMs*4)};
  }
  return {v:2,at:now,seed:now>>>0,phase:morning,season:seasonMs,fresh:true};
}
function skipHours(value,clock){
  return !clock.realTime&&value===6?6:0;
}
function warp(clock,hours){
  if(!hours)return clock;
  return {...clock,phase:atHour(hourAt(clock.phase)+hours)};
}
function changeTime(config,value,now=Date.now(),firstSummer){
  const current=checkpoint(config.worldClock,now);
  if(firstSummer==='begin'&&current.fresh){
    delete current.fresh;
    Object.assign(current,{phase:morning,season:seasonMs,welcomeAt:now,until:now+welcomeLimit});
  }
  const hours=skipHours(value,{realTime:config.experience?.realTime===true});
  if((firstSummer==='finish'||hours)&&now<current.until)current.until=now;
  return warp(current,hours);
}
function calendar(config,now=Date.now()){
  const real=config?.experience?.realTime===true;
  const time=checkpoint(config?.worldClock||{v:2,at:epoch,phase:morning,season:0,seed:0},now);
  const welcome=time.until==null?0:1-smooth((now-time.until)/release);
  const virtual=hourAt(time.phase);
  const local=new Date(now);
  const south=real&&config?.weather?.enabled&&config.weather.openMeteo?.lat<0;
  const monthOffset=mod(local.getMonth()-2+(south?6:0),12);
  let index=real?Math.floor(monthOffset/3):Math.floor(mod(time.season,seasonMs*4)/seasonMs);
  let stage=mod(time.season,seasonMs)/seasonMs;
  let localStart,localEnd;
  if(real){
    const start=Date.UTC(local.getFullYear(),local.getMonth()-monthOffset%3,1);
    const end=Date.UTC(local.getFullYear(),local.getMonth()-monthOffset%3+3,1);
    stage=(Date.UTC(local.getFullYear(),local.getMonth(),local.getDate())-start)/(end-start);
    localStart=new Date(local.getFullYear(),local.getMonth()-monthOffset%3,1).getTime();
    localEnd=new Date(local.getFullYear(),local.getMonth()-monthOffset%3+3,1).getTime();
  }
  // Blend foliage for two days on either side of high season. Use one
  // continuous angle to keep sunset, distant trees and nearby grass in sync.
  const fraction=stage*7;
  const foliage=index+(fraction<2?-.5*(1-smooth(fraction/2)):fraction>5?.5*smooth((fraction-5)/2):0);
  const palette=turn(foliage,1,welcome,4);
  const arbour=arr=>mix(arr[Math.floor(palette)],arr[(Math.floor(palette)+1)%4],mod(palette,1));
  const sunrise=arbour([6,5,6.3,7]),sunset=arbour([18.5,19.7,18,17.2]);
  // Keep the simulated date inside the named season, also across Dec–Feb.
  const simStart=Date.UTC(2025,2+3*index,1);
  const simEnd=Date.UTC(2025,5+3*index,1);
  const date=new Date(mix(simStart,simEnd,stage));
  const present=real&&welcome<.5;
  const month=present?local.getMonth()+1:real?6:date.getUTCMonth()+1;
  const dateDay=present?local.getDate():real?1:date.getUTCDate();
  let h=mod(virtual,24);
  if(real){
    if(welcome<1){
      const target=local.getHours()+local.getMinutes()/60+local.getSeconds()/3600;
      // Keep the departure hour fixed while the camera eases back to
      // local time. Passing the twelve-hour antipode must not flip the dial.
      if(welcome>0){
        const from=9+.5*(time.until-time.welcomeAt)/welcomeLimit;
        const zone=new Date(time.until);
        const at=zone.getHours()+zone.getMinutes()/60+zone.getSeconds()/3600;
        const distance=mod(at-from+12,24)-12;
        h=mod(from+(distance+mod(target-at+12,24)-12)*(1-welcome),24);
      }else h=target;
    }
  }
  const year=real?local.getFullYear():Math.floor(time.season/(seasonMs*4))+1;
  const slot=real?(now-epoch)/hour:virtual;
  const climateIndex=index;
  if(welcome>=.5)index=1;
  const seasonalDay=real&&!present?1:1+Math.floor(fraction);
  return {realTime:real,hour:h,month,day:dateDay,year,season:seasons[index],slot,index,
    climateIndex,seasonPhase:time.season,seasonDay:seasonalDay,seed:time.seed,
    ...(real?{seasonStart:time.season+localStart-now,seasonEnd:time.season+localEnd-now}:{}),
    seasonStage:seasonalDay<=2?'early':seasonalDay<=5?'peak':'late',foliage:palette,
    welcome,welcoming:welcome>0,sunrise,sunset,
    date:[year,month,dateDay].map(n=>String(n).padStart(2,'0')).join('-'),
    isDay:h>=sunrise&&h<sunset};
}
// Clear · scattered cloud · light precipitation · steady · heavy · windy.
// Choose by real elapsed time independent of sleep, FPS and reload count.
const chance=[
  [40,25,20,8,2,5],[55,20,10,6,5,4],[48,24,10,5,3,10],[38,25,22,8,4,3]
];
const mild=['sunshine','breeze','drizzle','rain','storm','wind'];
const cold=['sunshine','breeze','flurry','snowfall','snow','wind'];
function roll(n){
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
// Jitter either end by at most 3.75 minutes. Segments last 10–25 minutes,
// with direct lookup even when a pet returns after months of absence.
const span=17.5*minute;
const boundary=(id,seed)=>id*span+(roll(id*31+seed)-.5)*7.5*minute;
function forecastAt(id,index,salt){
  const seed=id*31+salt+1;
  let p=roll(seed)*100,k=0;
  while(k<5&&(p-=chance[index][k])>=0)k++;
  const name=(index===3?cold:mild)[k];
  const [condition,,windSpeed,windGust]=name==='snowfall'?['中雪',-2,9,16]:presets[name];
  const temp=[15,26,13,-1][index]+(roll(seed+1)-.5)*7;
  const speed=windSpeed*(.54+roll(seed+2)*.76);
  return profile({condition,tempC:/雪/.test(condition)?Math.min(temp,0):temp,
    windDirection:roll(seed+3)*360,windSpeed:speed,windGust:Math.max(speed,windGust),
    cloud:(name==='sunshine'?4:name==='wind'||name==='breeze'?42:78)+roll(seed+4)*19});
}
function blendSky(a,b,t){
  if(!t)return a;
  if(t>=1)return b;
  const result={...a,condition:t<.5?a.condition:b.condition,windDirection:turn(a.windDirection,b.windDirection,t,360)};
  for(const key of ['rainRate','snowRate','cloud','tempC','windSpeed','windGust'])result[key]=mix(a[key],b[key],t);
  return result;
}
function generated(c){
  const seed=c.seed,time=c.seasonPhase;
  let id=Math.floor(time/span);
  if(time<boundary(id,seed))id--;
  else if(time>=boundary(id+1,seed))id++;
  const start=boundary(id,seed),end=boundary(id+1,seed);
  const weather=k=>{
    const at=boundary(k,seed);
    const index=c.realTime?mod(c.climateIndex+(at<c.seasonStart?-1:at>=c.seasonEnd?1:0),4):
      Math.floor(mod(at,4*seasonMs)/seasonMs);
    return forecastAt(k,index,seed);
  };
  // Start bringing in the next bank of clouds in the closing minute.
  const f=smooth((time-end+minute)/minute);
  const current=weather(id);
  const sky=blendSky({...current},weather(id+1),f);
  sky.tempC+=3.8*Math.cos((c.hour-14)*Math.PI/12);
  if(sky.snowRate)sky.tempC*=1-smooth(sky.snowRate/.35)*Number(sky.tempC>0);
  const ground={snow:0,shade:0,roof:0,wet:0,drip:0};
  // Recent precipitation settles and fades with its own age, never the
  // solar clock. Integrating a finite kernel keeps segment boundaries
  // continuous even when we re-enter the room in another season.
  for(let k=id;k>=id-9;k--){
    const age=Math.max(0,(time-boundary(k+1,seed))/minute);
    if(age>=90)break;
    const w=k===id?current:weather(k);
    const elapsed=(time-boundary(k,seed))/minute;
    const load=length=>smooth(1-age/length)-smooth(1-elapsed/length);
    if(w.snowRate){
      ground.snow+=w.snowRate*load(65)*3;
      ground.shade+=w.snowRate*load(90)*4;
      ground.roof+=w.snowRate*load(46)*2.5;
      ground.wet+=.23*load(85);
      ground.drip+=.09*load(60);
    }
    if(w.rainRate){
      const water=Math.min(1,Math.sqrt(w.rainRate)*.65);
      ground.wet+=water*load(11);
      ground.drip+=water*load(3);
    }
  }
  ground.wet=cap(ground.wet);ground.drip=cap(ground.drip);
  return {sky,ground,duration:end-start};
}
function scene(config,home,preview,now=Date.now()){
  const clock=calendar(config,now);
  const place=zone(config?.weather);
  let s=advance(clean(place&&config?.yard?.zone===place?config.yard:null),now);
  const w=config?.weatherStatus;
  const fresh=!!(place&&w?.hasData&&w.fetchedAt<=now&&now-w.fetchedAt<Math.max(hour,(config.weather.refreshMinutes||30)*120000));
  const v=fresh?w.data:s.last&&now<=s.until?s.last:null;
  const local=v?null:generated(clock);
  let sky=v?profile(v):local.sky;
  if(!v&&!s.last)s=local.ground;
  if(clock.welcoming){
    sky=blendSky(sky,profile({condition:'晴',tempC:24,cloud:9,windDirection:283,windSpeed:5,windGust:9}),clock.welcome);
    for(const k of ['snow','shade','roof','wet','drip'])s[k]*=1-clock.welcome;
  }
  if(!clock.realTime||clock.welcoming||typeof sky.isDay!=='boolean')sky.isDay=clock.isDay;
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
  return {...sky,seasonDay:clock.seasonDay,hour:clockHour,month,day,year,season,date,realTime,
    seasonStage:clock.seasonStage,foliage:clock.foliage,sunrise:clock.sunrise,sunset:clock.sunset,
    welcoming:clock.welcoming,realWeather:!!v&&!sky.preview&&!clock.welcoming,
    weatherDuration:local&&!sky.preview?local.duration:null,
    ground:{snow,shade,roof,wet,drip},
    fireLit:home?.fireLit!==false,windowOpen:home?.windowOpen===true,
    ...(home?.windowStates?{windowStates:home.windowStates}:{})};
}
return {clean,profile,zone,observe,advance,scene,calendar,presets,checkpoint,skipHours,changeTime,warp,fastDay};
});
