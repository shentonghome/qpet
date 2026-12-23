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

let cache = { data: null, fetchedAt: 0, source: '', error: null, lastAttempt: 0, geo: null };

function reset() {
  cache = { data: null, fetchedAt: 0, source: '', error: null, lastAttempt: 0, geo: null };
}

async function fetchJson(url, opts, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(function () {
    controller.abort();
  }, timeoutMs || 9000);
  try {
    const resp = await fetch(url, Object.assign({ signal: controller.signal }, opts || {}));
    const text = await resp.text();
    if (!resp.ok) throw new Error('HTTP ' + resp.status + ' ' + text.slice(0, 80));
    try {
      return JSON.parse(text);
    } catch (e) {
      throw new Error('返回不是 JSON');
    }
  } finally {
    clearTimeout(timer);
  }
}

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
  if (raw.isDay !== undefined) out.isDay = !!raw.isDay;
  if (raw.day !== undefined) out.isDay = !!raw.day;
  const hum = raw.humidity == null || raw.humidity === '' ? NaN : Number(raw.humidity);
  if (Number.isFinite(hum)) out.humidity = Math.round(hum);
  return out;
}

async function resolveCoords(cfg, force) {
  const om = cfg.openMeteo || {};
  let lat = Number(om.lat),
    lon = Number(om.lon);
  if (Number.isFinite(lat) && Number.isFinite(lon) && lat !== 0 && lon !== 0) return { lat: lat, lon: lon };
  lat = Number(om.lat);
  lon = Number(om.lon);
  if (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    om.lat !== null &&
    om.lat !== '' &&
    om.lon !== null &&
    om.lon !== ''
  )
    return { lat: lat, lon: lon };
  const city = String(om.city || '').trim();
  if (!city) throw new Error('请填写城市或经纬度');
  if (!force && cache.geo && cache.geo.city === city) return cache.geo;
  const url =
    'https://geocoding-api.open-meteo.com/v1/search?count=1&language=zh&format=json&name=' +
    encodeURIComponent(city);
  const data = await fetchJson(url, {}, 9000);
  const r = data && data.results && data.results[0];
  if (!r) throw new Error('找不到城市：' + city);
  cache.geo = { city: city, lat: r.latitude, lon: r.longitude };
  return cache.geo;
}

async function fetchWeather(cfg, force) {
  cfg = cfg || {};
  if (!cfg.enabled) {
    cache.error = null;
    return getStatus();
  }
  const ticket = cache;
  const now = Date.now();
  if (!force && cache.lastAttempt && now - cache.lastAttempt < 15000) return getStatus();
  cache.lastAttempt = now;
  try {
    const mode = cfg.mode || 'manual';
    let data = null;
    let source = mode;
    if (mode === 'manual') {
      const m = cfg.manual || {};
      data = normalizeData({ condition: m.condition, tempC: m.tempC });
      source = '手动';
    } else if (mode === 'open-meteo') {
      const co = await resolveCoords(cfg, force);
      const url =
        'https://api.open-meteo.com/v1/forecast?latitude=' +
        encodeURIComponent(co.lat) +
        '&longitude=' +
        encodeURIComponent(co.lon) +
        '&current=temperature_2m,relative_humidity_2m,weather_code,is_day&timezone=auto&past_days=1&forecast_days=1&daily=weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max,wind_speed_10m_max&hourly=precipitation_probability';
      const r = await fetchJson(url, {}, 9000);
      data = forecast(r);
      source = 'Open-Meteo';
    } else if (mode === 'custom') {
      const c = cfg.custom || {};
      if (!String(c.url || '').trim()) throw new Error('请填写自定义天气 API 地址');
      const headers = { Accept: 'application/json' };
      if (c.apiKey) headers.Authorization = 'Bearer ' + c.apiKey;
      const r = await fetchJson(c.url, { headers: headers }, 9000);
      data = normalizeData(r);
      source = '自定义 API';
    } else {
      throw new Error('未知天气模式');
    }
    if (ticket !== cache) return { status: getStatus(), changed: false };
    if (!data) throw new Error('天气数据无效');
    const changed = !cache.data || cache.data.condition !== data.condition;
    cache.data = data;
    cache.fetchedAt = Date.now();
    cache.source = source;
    cache.error = null;
    return { status: getStatus(), changed: changed };
  } catch (e) {
    if (ticket !== cache) return { status: getStatus(), changed: false };
    cache.error = String((e && e.message) || e);
    return { status: getStatus(), changed: false };
  }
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
  const data = normalizeData({
    condition: WMO[cur.weather_code] || '未知',
    tempC: cur.temperature_2m,
    isDay: cur.is_day == null ? undefined : cur.is_day === 1,
    humidity: cur.relative_humidity_2m
  });
  const date = cur.time?.slice(0, 10);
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
function current(cfg, now = Date.now()) {
  if (
    !cfg?.enabled ||
    !cache.data ||
    cache.error ||
    cache.fetchedAt > now ||
    now - cache.fetchedAt > Math.max(60, (cfg.refreshMinutes || 30) * 2) * 60000
  )
    return null;
  return cache.data;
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
  else if ((t !== null && t >= 29) || (morning && f.max >= 31)) advice = '多喝水，注意防晒';
  else if (morning && f.max - f.min >= 11) advice = '早晚温差大，带件外套';
  else if (data.isDay !== false && /晴/.test(actual) && hour < 17) advice = '一起晒晒太阳吧';
  else advice = hour < 17 ? '出门路上慢慢走' : '忙完记得休息';
  const style = {
    siamese: ['rub', '呀，我等你～'],
    british: ['look', '。我就提一句。'],
    orange: ['daze', '，我在窝里等你。'],
    american: ['head_tilt', '！回来陪我玩呀。'],
    husky: ['listen', '！嗷呜～'],
    golden: ['come', '！我等你回来。']
  }[breed] || ['look', '。'];
  return {
    type: 'weather',
    action: style[0],
    emote: snow ? '❄️' : wet || rain >= 55 ? '☔' : '☁️',
    say: `${report}。${advice}${style[1]}`
  };
}
function getWeatherLine(cfg) {
  if (cfg && !cfg.enabled) return null;
  if (!cache.data) return null;
  let line = conditionSentence(cache.data);
  const refreshMin = (cfg && cfg.refreshMinutes) || 30;
  if (cache.fetchedAt && Date.now() - cache.fetchedAt > Math.max(120, refreshMin * 2) * 60000) {
    const mins = Math.round((Date.now() - cache.fetchedAt) / 60000);
    line += '（约 ' + mins + ' 分钟前获取的天气）';
  }
  return line;
}

function getStatus() {
  return {
    hasData: !!cache.data,
    data: cache.data,
    line: cache.data ? conditionSentence(cache.data) : '',
    fetchedAt: cache.fetchedAt,
    source: cache.source,
    error: cache.error
  };
}

module.exports = {
  current,
  brief,
  forecast,
  fetchWeather,
  getWeatherLine,
  getStatus,
  reset,
  conditionSentence
};
