'use strict';
const {normalizeData,conditionSentence,forecast,brief} = require('../shared/climate');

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

async function resolveCoords(cfg, force, ticket) {
  const om = cfg.openMeteo || {};
  const present = n=>n !== '' && n != null;
  if (present(om.lat) || present(om.lon)) {
    const lat = Number(om.lat), lon = Number(om.lon);
    if (!present(om.lat) || !present(om.lon) || !Number.isFinite(lat) ||
        !Number.isFinite(lon) || Math.abs(lat)>90 || Math.abs(lon)>180) throw Error('请检查经纬度');
    return {lat,lon};
  }
  const city = String(om.city || '').trim();
  if (!city) throw new Error('请填写城市或经纬度');
  if (!force && ticket.geo && ticket.geo.city === city) return ticket.geo;
  const url =
    'https://geocoding-api.open-meteo.com/v1/search?count=1&language=zh&format=json&name=' +
    encodeURIComponent(city);
  const data = await fetchJson(url, {}, 9000);
  const r = data && data.results && data.results[0];
  if (!r) throw new Error('找不到城市：' + city);
  ticket.geo = { city,lat:r.latitude,lon:r.longitude };
  return ticket.geo;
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
      data = normalizeData({...m,manual:true});
      source = '手动';
    } else if (mode === 'open-meteo') {
      const co = await resolveCoords(cfg, force, ticket);
      if(ticket!==cache)return {status:getStatus(),changed:false};
      const url =
        'https://api.open-meteo.com/v1/forecast?latitude=' +
        encodeURIComponent(co.lat) +
        '&longitude=' +
        encodeURIComponent(co.lon) +
        '&current=temperature_2m,relative_humidity_2m,weather_code,is_day,cloud_cover,rain,showers,snowfall,wind_speed_10m,wind_direction_10m,wind_gusts_10m&timezone=auto&past_days=1&forecast_days=1&daily=weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max,wind_speed_10m_max&hourly=precipitation_probability,snow_depth';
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
