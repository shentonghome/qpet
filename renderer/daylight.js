import * as T from './three.js';

// One window, one light rig. All pets in a visit share its direction and warmth.
// x: edge intensity, y: twilight, z: local fire/lamp bounce, w: linear render target.
export const portraitLight={value:new T.Vector4(.77,0,0,0)};
export const windowKey={value:new T.Vector3(-.68,.68,-.36).normalize()};
export function outsideLight(config,kind,now=Date.now()){
  const w=config?.weatherStatus;
  if(!config?.weather?.enabled||!w?.hasData||w.error||!w.fetchedAt||
    now-w.fetchedAt>Math.max(10800000,120000*(config.weather.refreshMinutes||0)))return {condition:kind||''};
  return {condition:kind||'',isDay:w.data?.isDay};
}
export function daylight(weather,hour){
  if(!Number.isFinite(hour)){const now=new Date();hour=now.getHours()+now.getMinutes()/60;}
  const condition=typeof weather==='string'?weather:weather?.condition||'';
  const night=weather?.isDay===false||(weather?.isDay!==true&&(hour>=19.5||hour<5.7));
  const snow=/雪|snow/i.test(condition),rain=/雨|rain|drizzle|storm/i.test(condition);
  const wet=snow||rain,dusk=!night&&!wet&&(hour>=16||hour<7.5);
  const key=night?-.76:Math.max(-.84,Math.min(.84,(hour-12)*.17-.21));
  return {hour,night,dusk,rain,snow,wet,key,sun:night?.085:wet?.34:dusk?.73:1,
    sky:night?'#989bc9':wet?'#c5cee4':dusk?'#ffce9b':'#fff8ef',
    backdrop:night?'night':wet?'wet':dusk?'dusk':'day'};
}
