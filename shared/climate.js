(function(root,factory) {
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.QPetClimate=factory();
})(typeof self!=='undefined'?self:this,function(){
'use strict';

const WMO = {
  0: '晴',
  1: '晴间多云',
  2: '多云',
  3: '阴',
  45: '雾',
  48: '雾凇',
  51: '毛毛雨',
  53: '小雨',
  55: '中雨',
  56: '冻雨',
  57: '冻雨',
  61: '小雨',
  63: '中雨',
  65: '大雨',
  66: '冻雨',
  67: '冻雨',
  71: '小雪',
  73: '中雪',
  75: '大雪',
  77: '雪粒',
  80: '阵雨',
  81: '中雨',
  82: '暴雨',
  85: '阵雪',
  86: '大雪',
  95: '雷阵雨',
  96: '雷阵雨伴冰雹',
  99: '强雷雨'
};

function normalizeData(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const condition = String(raw.condition || raw.weather || raw.text || raw.desc || '')
    .trim()
    .slice(0, 20);
  let temp = raw.tempC !== undefined ? raw.tempC : raw.temp !== undefined ? raw.temp : raw.temperature;
  temp = temp == null || temp === '' ? NaN : Number(temp);
  if (!condition && !Number.isFinite(temp)) return null;
  const out = {
    condition: condition || '未知',
    tempC: Number.isFinite(temp) ? Math.round(temp * 10) / 10 : null
  };
  if(raw.manual)out.manual=true;
  for(const [name,max] of Object.entries({windSpeed:250,windGust:350,windDirection:360,cloud:100,
    rainRate:500,snowRate:130,snowDepth:1200,observedAt:9e15,period:3600})){
    if(Number.isFinite(raw[name]))out[name]=Math.max(0,Math.min(max,raw[name]));
  }
  if (raw.isDay !== undefined) out.isDay = !!raw.isDay;
  if (raw.day !== undefined) out.isDay = !!raw.day;
  const hum = raw.humidity == null || raw.humidity === '' ? NaN : Number(raw.humidity);
  if (Number.isFinite(hum)) out.humidity = Math.round(hum);
  return out;
}

function tempWord(t) {
  if (t === null || t === undefined || !Number.isFinite(Number(t))) return '';
  const v = Number(t);
  if (v <= 0) return '很冷';
  if (v <= 10) return '冷';
  if (v <= 18) return '微凉';
  if (v <= 26) return '舒适';
  if (v <= 32) return '有点热';
  return '很热';
}

function conditionSentence(d) {
  if (!d) return '';
  let s = '天气：' + d.condition;
  if (d.tempC !== null && d.tempC !== undefined) s += '，' + d.tempC + '℃';
  const w = tempWord(d.tempC);
  if (w) s += '，' + w;
  if (d.isDay === false) s += '，天黑了';
  if (d.humidity !== undefined) {
    if (d.humidity >= 80) s += '，很潮湿';
    else if (d.humidity <= 25) s += '，空气干燥';
  }
  return s;
}

// Do not turn a missing field into a zero-degree day. Remaining-hour forecasts
// are used after noon, so a rainy morning cannot trigger an evening umbrella.
function forecast(r) {
  const cur = r?.current;
  if (!cur) throw new Error('天气接口返回为空');
  // Open-Meteo current precipitation is the sum for the preceding interval,
  // not an hourly rate. Depth is an instantaneous hourly value in metres.
  const period=Number.isFinite(cur.interval)&&cur.interval>0?Math.min(3600,cur.interval):900;
  const rate=3600/period;
  const rainy=[cur.rain,cur.showers].filter(Number.isFinite);
  const t=typeof cur.time==='string'?cur.time:'';
  const observedAt=Number.isFinite(r.utc_offset_seconds)&&t?Date.parse(t+'Z')-1000*r.utc_offset_seconds:NaN;
  const j=r.hourly?.time?.findIndex(stamp=>typeof stamp==='string'&&stamp.slice(0,13)===t.slice(0,13));
  const depth=r.hourly?.snow_depth?.[j];
  const data = normalizeData({
    observedAt,period,cloud:cur.cloud_cover,windDirection:cur.wind_direction_10m,
    windSpeed:cur.wind_speed_10m,windGust:cur.wind_gusts_10m,
    rainRate:rainy.length?rainy.reduce((a,b)=>a+b,0)*rate:undefined,
    snowRate:Number.isFinite(cur.snowfall)?cur.snowfall*rate:undefined,
    snowDepth:Number.isFinite(depth)?depth*100:undefined,
    condition: WMO[cur.weather_code] || '未知',
    tempC: cur.temperature_2m,
    isDay: cur.is_day == null ? undefined : cur.is_day === 1,
    humidity: cur.relative_humidity_2m
  });
  const date = t.slice(0, 10);
  const d = r.daily,
    i = d?.time?.indexOf(date) ?? -1;
  if (i >= 0) {
    const f = { date, condition: WMO[d.weather_code?.[i]] };
    for (const [key, col] of Object.entries({
      min: 'temperature_2m_min',
      max: 'temperature_2m_max',
      rain: 'precipitation_probability_max',
      wind: 'wind_speed_10m_max'
    })) {
      const n = d[col]?.[i];
      if (Number.isFinite(n)) f[key] = Math.round(n);
    }
    const prev = d.temperature_2m_max?.[i - 1];
    if (Number.isFinite(prev) && Number.isFinite(f.max)) f.change = Math.round(f.max - prev);
    const h = r.hourly;
    const chance = h?.precipitation_probability?.filter(
      (n, j) => Number.isFinite(n) && h.time?.[j]?.startsWith(date) && h.time[j] >= cur.time
    );
    if (chance?.length) f.remainingRain = Math.max(...chance);
    data.forecast = f;
  }
  return data;
}

function brief(data, breed, now = Date.now()) {
  if (!data) return null;
  const date = new Date(now),
    hour = date.getHours();
  const actual = data.condition || '未知';
  const t = Number.isFinite(data.tempC) ? Math.round(data.tempC) : null;
  if (t === null && actual === '未知') return null;
  const stamp = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
  const f = data.forecast?.date === stamp ? data.forecast : {};
  const morning = hour < 12;
  const rain = morning ? f.rain : f.remainingRain;
  let report = (actual !== '未知' ? actual : '') + (t !== null ? `${t}℃` : '');
  if (morning && Number.isFinite(f.min) && Number.isFinite(f.max)) report += `，今天${f.min}～${f.max}℃`;
  const snow = /雪|冻雨/.test(actual) || (morning && /雪|冻雨/.test(f.condition));
  const wet = /雨/.test(actual);
  let advice;
  if (snow) {
    if (!/雪|冻雨/.test(actual)) report += '，今天预报' + f.condition;
    advice = '出门小心脚滑';
  } else if (wet || rain >= 55) {
    if (!wet) report += `，${morning ? '今天' : '稍后'}降雨概率${rain}%`;
    advice = '出门记得带伞';
  } else if (morning && f.change <= -5) {
    report += `，最高温比昨天低${-f.change}℃`;
    advice = '穿件厚外套';
  } else if (morning && f.wind >= 36) advice = '今天风大，注意防风';
  else if (t !== null && t <= 14) advice = '记得穿暖一点';
  else if ((t !== null && t >= 29) || (morning && f.max >= 31)) advice = '出门注意防晒';
  else if (morning && f.max - f.min >= 11) advice = '早晚温差大，带件外套';
  else if (data.isDay !== false && /晴/.test(actual) && hour < 17) advice = '一起晒晒太阳吧';
  else advice = hour < 17 ? '出门路上慢慢走' : '忙完记得休息';
  const style = {
    siamese: ['rub', '呀，我等你～'],
    british: ['look', '。我就提一句。'],
    orange: ['daze', '，我在窝里等你。'],
    american: ['head_tilt', '！回来陪我玩呀。'],
    husky: ['listen', '！嗷呜～'],
    golden: ['come', '！我等你回来。'],
    calico:['rub','呀，我帮你把座位捂热。'],
    tuxedo:['look','。窗边就交给我了。'],
    ragdoll:['slow_blink','。要不要一起看一会儿窗外？'],
    devon:['listen','！听，窗外有动静。'],
    bichon:['wave','呀，回来再一起跳两步！'],
    collie:['listen','。我帮你守着家。'],
    samoyed:['rub','。我这里一直暖暖的。'],
    shiba:['head_tilt','。我顺便看看窗外。'],
    yorkie:['wave','。路上小心哦。']
  }[breed] || ['look', '。'];
  return {
    type: 'weather',
    action: style[0],
    emote: snow ? '❄️' : wet || rain >= 55 ? '☔' : '☁️',
    say: `${report}。${advice}${style[1]}`
  };
}

function preferences(w = {}) {
  w ||= {};
  const om=w.openMeteo;
  const number=v=>Number.isFinite(v)?v:null;
  return {
    enabled:w.enabled!==false, mode:w.mode==='manual'||(!w.mode&&w.manual)?'manual':'open-meteo',
    briefing:w.briefing!==false,
    manual:{condition:String(w.manual?.condition||'晴').slice(0,20), tempC:number(w.manual?.tempC)},
    openMeteo:{city:String(om?.city||'').trim().slice(0,60),lat:number(om?.lat),lon:number(om?.lon)},
    refreshMinutes:Math.max(5,Math.min(240,Math.round(number(w.refreshMinutes)||30)))
  };
}

return {normalizeData,conditionSentence,forecast,brief,preferences};
});
