import * as T from './three.js';

// One window, one light rig. All pets in a visit share its direction and warmth.
// x: edge intensity, y: twilight, z: local fire/lamp bounce, w: linear render target.
export const portraitLight={value:new T.Vector4(.77,0,0,0)};
export const windowKey={value:new T.Vector3(-.68,.68,-.36).normalize()};
// The pet and its cushion are painted in display sRGB. Decode both before
// mixing samples in the linear portrait buffer, never on a direct surface.
export const paintedRGB=`
  if(portraitLight.w>.5){
    vec3 paint=max(gl_FragColor.rgb,vec3(0.));
    gl_FragColor.rgb=mix(pow((paint+.055)/1.055,vec3(2.4)),paint/12.92,
      vec3(lessThanEqual(paint,vec3(.04045))));
  }
`;
export function outsideLight(config,kind,now=Date.now()){
  if(kind&&typeof kind==='object')return kind;
  const w=config?.weatherStatus;
  if(!config?.weather?.enabled||!w?.hasData||w.error||!w.fetchedAt||
    now-w.fetchedAt>Math.max(10800000,120000*(config.weather.refreshMinutes||0)))return {condition:kind||''};
  return {condition:kind||'',isDay:w.data?.isDay};
}
export function daylight(weather,hour){
  hour??=weather?.hour;
  if(!Number.isFinite(hour)){const now=new Date();hour=now.getHours()+now.getMinutes()/60;}
  const condition=typeof weather==='string'?weather:weather?.condition||'';
  const night=weather?.isDay===false||(weather?.isDay!==true&&(hour>=19.5||hour<5.7));
  // Match the particle system even when the forecast text is stale.
  const dry=/无雨|无雪|无降水|no rain|no snow/i.test(condition);
  const snow=Number.isFinite(weather?.snowRate)?weather.snowRate>0:!dry&&/雪|snow|sleet/i.test(condition);
  const rain=Number.isFinite(weather?.rainRate)?weather.rainRate>0:!dry&&/雨|rain|shower|drizzle|storm/i.test(condition);
  const solar=Number.isFinite(weather?.sunrise)&&Number.isFinite(weather?.sunset)&&!weather.preview;
  const edge=solar?Math.min(hour-weather.sunrise,weather.sunset-hour):0;
  const wet=snow||rain,dusk=!night&&!wet&&(solar?edge<2.5:hour>=16||hour<7.5);
  const key=Math.max(-.84,Math.min(.84,(hour-12)*.17-.21));
  const shade=Number.isFinite(weather?.cloud)?weather.cloud*.0025:0;
  // Sensor and preview data can specify night independently. Only ease a
  // sunrise when the calendar actually describes the scene being painted.
  const dark=solar&&night===(edge<0||hour===weather.sunset)?1-T.MathUtils.smoothstep(edge,-.65,.7):+night;
  const damp=solar&&wet?T.MathUtils.smoothstep(Math.max(weather.rainRate||0,weather.snowRate||0),0,.18):+wet;
  const tint=solar?(1-T.MathUtils.smoothstep(edge,.1,2.7))*(1-damp):+dusk;
  const intensity=T.MathUtils.lerp(T.MathUtils.lerp(1-shade,.73,tint),.34,damp);
  return {hour,night,dusk,rain,snow,wet,dark,damp,tint,
    key:T.MathUtils.lerp(key,-.76,dark),sun:T.MathUtils.lerp(intensity,.085,dark),
    sky:night?'#a8bbc4':wet?'#c6d1d8':dusk?'#ffce9b':'#fff8ef',
    backdrop:night?'night':wet?'wet':dusk?'dusk':'day'};
}
