'use strict';

const {
  app,
  BrowserWindow,
  dialog,
  Tray,
  Menu,
  ipcMain,
  nativeImage,
  nativeTheme,
  protocol,
  safeStorage,
  screen,
  shell,
  powerMonitor,
  globalShortcut
} = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const core = require('../shared/petCore.js');
require('../shared/commonLabels');
const {translate}=require('../shared/locale');
const { capabilities, preferences, night } = require('../shared/platform.js');
const { DeskMoments, observeDesktop } = require('./ambient.js');
const desk = new DeskMoments();
const { BreakClock } = require('../shared/reminders.js');
const { sides, nearestEdge, edgeBounds, alongEdge, cornerLook } = require('./edge.js');
const platform = capabilities(process.platform);
const breakClock = new BreakClock();
let edgeTimer = null;
const context = require('./context.js');
const dialogue = require('./dialogue.js');
const memory = require('../shared/memory.js');
const weather = require('./weather.js');

const APP_ROOT = path.join(__dirname, '..');
const APP_VERSION = app.isPackaged ? app.getVersion() : require('../package.json').version;
const { SIZES, petBounds, debugBounds, wheelBounds } = require('./windowLayout.js');
const MAX_PLAN_SEC = 300;
const PREFETCH_MS = 2500;
const FILLER_SEC = 12;
const DEFAULT_WINDOW_SEC = 45;

let win = null;
let settingsWin = null;
let settingsShown = null;
let routerSession = null;
let updater;
let debugWin = null;
let tray = null;
let state = null;
let handoffUntil = 0;
let meetingUntil = 0;
const meetingNow=now=>!!state?.arrival||now<meetingUntil;
let otherPets = Object.create(null);
const keeper=require('../shared/keeper');
let home=null;
let config = null;
let secret = null;
let scheduler = null;
let fastTimer = null;
let saveTimer = null;
let movingTimer = null;
let compactTimer = null;
let llmCalls = [];
let llmBusy = false;
const llmStatus = { phase: '', lastSource: '', lastAt: 0, lastError: '' };
let llmLogSeq = 1,usageLedger;
const {UsageLedger}=require('./usage');
const agency = require('./agency');
const R=require('../shared/resonance');
const modelRequest=require('./modelRequest');
const modelProtocol=require('./modelProtocol');
const attentionClock=new WeakMap();
let serviceLatency=0;
function tempoFor(s){
  if(!attentionClock.has(s))attentionClock.set(s,{last:'',count:0,due:0,until:0,signal:''});
  return attentionClock.get(s);
}
function thoughtWindow(s,now,requested){
  const clock=tempoFor(s);
  return R.interval(config,{requested,latencyMs:serviceLatency,
    quiet:s.preferences?.quiet||typingInfo.active||night(config.experience,now)||core.mind.meeting(s,now),
    engaged:now-s.lastOwnerAt<32000||!!s.pendingOffer||!!clock.signal,
    unchanged:clock.last===s.lastOwnerAt&&now-s.lastOwnerAt>90000});
}
function noteContact(s,now,id){
  if(!llmReady()||s.sleeping||s.sick||s.preferences?.quiet)return;
  const clock=tempoFor(s);
  clock.count=clock.until>now?Math.min(20,clock.count+1):1;
  const profile=R.profile(config.llm);
  const important=['play','tease','hide_box','pom','duck','highfive'].includes(id);
  if(profile.id==='light'&&!important)return;
  clock.signal=important?'主人刚和你玩过':id==='pat'?'主人轻拍了你':'主人摸了摸你';
  clock.due=now+Math.max(3000,serviceLatency,profile.id==='deep'?3800:6700);
  clock.until=now+28000;
}
let autoCompactDisabled = false;
let carePaused = false;
let envLocked = false;
const availability = require('../shared/availability');
const presenceGate = new (require('./presenceGate').PresenceGate)();
const gifts = new availability.Timing();
function awayFromPet() {
  return !SMOKE && (presenceGate.snapshot.away || !petWindowVisible() || settingsWin?.isVisible());
}
let timeline = null;
let pendingPlan = null;
const desktopWorld = new (require('./world').DesktopWorld)({
  current:()=>({state,keeper:home,companions:otherPets,config}),
  weather:()=>weather.current(config.weather),
  connected:()=>!!(llmReady()&&!llmStatus.lastError),
  present:()=>!envLocked&&!awayFromPet(),
  send:event=>sendToRenderer('pet:world',event),
  changed:()=>scheduleSave(),
  intent:()=>{
    interruptBackground(true);
    core.noteInteraction(state,Date.now());
    scheduleSave();
  },
  social:player=>{if(player)credit('together');broadcastState();},
  retrieved:()=>{credit('play');broadcastState();scheduleSave();},
  awake:()=>{
    interruptBackground(true);
    playImmediate({actionId:'wake',dur:920,source:'system'},{preApplied:true});
    broadcastState();scheduleSave();
  },
  pose:worldPose,
  toy:worldToy,
  commit:doc=>petStore().write('state.json',{...doc.state,keeper:doc.keeper,companions:doc.companions,
    dwelling:require('../shared/homes').fields(doc.config)}),
  accept:(doc,events,queue)=>{
    if(events.some(e=>e.type==='state'||e.type==='reset')){
      Object.assign(state,doc.state);
      home=doc.keeper;
    }
    for(const {type,data} of events){
      if(type==='action'){
        playImmediate(data,{preApplied:true});
        if(timeline&&queue?.length&&!state.sleeping){
          const tail=queue.slice(-1)[0];
          timeline.steps.push(tail);
          timeline.windowEnd+=tail.seconds*1000;
          timeline.nextThinkAt=timeline.windowEnd;
        }
      }
      if(type==='progress'||type==='reset'){
        sendToRenderer('pet:'+type,data);
        if(type==='progress'&&settingsWin&&!settingsWin.isDestroyed())settingsWin.webContents.send('pet:progress',data);
      }
    }
    if(events.length)broadcastState();
  }
});
function worldPose(action,seconds,source='habitat'){
  if(!core.ACTIONS[action]||!state||state.sleeping||state.sick)return false;
  const mode=core.ACTIONS[action].kind==='hold'?'hold':'once';
  beginTimeline({steps:[{action,mode,seconds}],source,planKind:source,windowSec:seconds},
    Date.now(),{skipApply:true,quietLog:true});
  broadcastState();
  return true;
}
function worldToy(start,mode,hits){
  const now=Date.now();
  if(start){
    core.mind.resolveOffer(state,now,'play');
    agency.observe(state,'play',now);
    worldPose('sit',100,'toy');
    return;
  }
  const played=hits>=1&&!state.sleeping&&!state.sick;
  if(played){
    credit('play',now);
    if(now-(state.life.lastCare.play||0)>90000){
      core.recordCare(state,'play',now);
      state.stats.boredom=Math.max(0,state.stats.boredom-9);
      state.stats.mood=Math.min(100,state.stats.mood+4);
      state.stats.energy=Math.max(0,state.stats.energy-2);
      core.pushEvent(state,'和你把球拨来拨去，接了 '+Math.min(99,Math.floor(hits))+' 次',now);
    }
  }
  if(timeline?.source==='toy'){
    const dog=core.getBreed(state.pet.breed).species==='dog';
    worldPose(played?(dog?'head_tilt':'slow_blink'):'sit',3.1);
  }
  scheduleSave();
}
const { createCaretProbe, typingAimAt } = require('./caret.js');
const scroll=require('./scroll').scrollInterest();
const caretProbe = createCaretProbe(app, screen,scroll.add);
let typingTimer = null;
let typingState = null;
let chatOpen = false;
let companionMode='';
const visits=require('../shared/visits');
let guestVisit=null, visitSequence=0, lastJointPlan=0;
let typingInfo = { active: false, tx: 0, ty: 0, at: 0 };
let typingAim = null;
let presenceState = { hasCursor: false, lastX: 0, lastY: 0, lastAt: 0, lastNoticeAt: 0 };
let presenceInfo = { surprisesReady:false, away:true, rest: { yaw: 0, pitch: 0 }, cursor: { tx: 0, ty: 0 }, speed: 0, notice: false, at: 0 };
let trayHoverInterval = null;
let trayHoverState = { inside: false, peekShown: false };
let ownerActivity = { activeSince: 0 };
const REST_MAX_YAW = 0.42; // subtle resting bias towards the screen interior (~24 deg)
const REST_MAX_PITCH = 0.14; // slight up/down lean based on screen position
const NOTICE_COOLDOWN_MS = 8000;
let lastStatsSave = 0;
let weatherLastTry = 0;
let dragMoved = false;
let dragPos = null;
let quitting = false;
const SMOKE = process.argv.indexOf('--smoke') !== -1;
// Smoke tests reset the pet and overwrite credentials. Keep those writes isolated.
const smokeHome = SMOKE ? fs.mkdtempSync(path.join(os.tmpdir(), 'qpet-smoke-')) : null;
if (smokeHome) {
  app.setPath('userData', smokeHome);
  app.setPath('sessionData', smokeHome);
  app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');
  app.commandLine.appendSwitch('disable-http-cache');
}
const smokeLogs = [];
const mockRequests = [];
let mockPlanStyle = '';
let summaryReceived;

const DEFAULT_CONFIG = {
  experience: preferences(),
  window: { x: null, y: null },
  petSize: 'medium',
  llm: { protocol:'openai', resonance:'natural', effort:'auto', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', enabled: false },
  roomMode: 'auto',
  roomTemp: 23,
  bedding: 'auto',
  autonomySeconds: 45,
  sleepAutonomyMinutes: 45,
  alwaysOnTop: true,
  clickThrough: platform.passthrough,
  tool: 'hand',
  hintGestureSeen: false,
  shortcuts: true,
  debug: { unlocked:false,enabled: false, action: true, expression: true, state: false, camera: false },
  weather: {
    enabled: false,
    briefing: true,
    mode: 'open-meteo',
    refreshMinutes: 30,
    manual: { condition: '晴', tempC: 22 },
    openMeteo: { city: '', lat: null, lon: null },
    custom: { url: '' }
  }
};

const { actionName, localReplyFor, emoteFor, interact, command, localAnswer, reactionSteps } = require('../shared/interaction.js');
function emitAction(payload) {
  if (payload && payload.actionId && payload.label === undefined)
    payload.label = actionName(payload.actionId);
  if (state && payload) {
    payload.vitals = { ...core.mind.senses(state), seed: state.sleepSeed };
    if (payload.actionId === 'sleep') payload.sleepStyle = state.sleepStyle;
    payload.enterSleep = payload.actionId === 'sleep' && Date.now() - state.sleepSince < 2000;
  }
  sendToRenderer('pet:action', payload);
}
function defaultWindowSec() {
  return Math.max(
    8,
    Math.min(MAX_PLAN_SEC, Math.round(Number(config && config.autonomySeconds) || DEFAULT_WINDOW_SEC))
  );
}
function planStepSummary(steps) {
  return (steps || [])
    .map(function (s) {
      const mode = s.mode === 'hold' ? '保持' : s.mode === 'loop' ? '循环' : '一次';
      return actionName(s.action) + s.seconds + '秒' + mode;
    })
    .join(' → ')
    .slice(0, 220);
}
function currentPlanSnapshot() {
  if (!timeline) return null;
  const now = Date.now();
  const active = timeline.active
    ? {
        action: timeline.active.action,
        mode: timeline.active.mode,
        seconds: timeline.active.seconds,
        elapsed: Math.max(0, Math.round((now - timeline.active.startedAt) / 100) / 10),
        remaining: Math.max(0, Math.round((timeline.active.endsAt - now) / 100) / 10)
      }
    : null;
  return {
    source: timeline.source,
    windowSec: Math.round((timeline.windowEnd - timeline.windowStart) / 1000),
    windowLeftSec: Math.max(0, Math.round((timeline.windowEnd - now) / 100) / 10),
    active: active,
    queued: Math.max(0, timeline.steps.length - timeline.i),
    queuedActions: timeline.steps
      .slice(timeline.i)
      .map(function (s) {
        return s.action + ':' + s.seconds + 's:' + s.mode;
      })
      .slice(0, 8),
    nextThinkInSec: Math.max(0, Math.round((timeline.nextThinkAt - now) / 100) / 10),
    pendingReady: !!pendingPlan,
    arousal: timeline.arousal === undefined ? null : Math.round(timeline.arousal * 100) / 100,
    kind: timeline.planKind || ''
  };
}

// ---------- store / secrets ----------
function dataDir() {
  return path.join(smokeHome || os.homedir(), '.qpet');
}
function filePath(name) {
  return path.join(dataDir(), name);
}
function migrateLegacyData() {
  if (SMOKE) return;
  try {
    const legacy = app.getPath('userData');
    if (!legacy || path.resolve(legacy) === path.resolve(dataDir())) return;
    const names = ['config.json', 'state.json', 'secret.json'];
    for (const n of names) {
      const oldP = path.join(legacy, n);
      const newP = filePath(n);
      if (fs.existsSync(oldP) && !fs.existsSync(newP) && !fs.existsSync(newP+'.bak')) {
        fs.mkdirSync(dataDir(), { recursive: true });
        fs.copyFileSync(oldP, newP);
      }
    }
  } catch (e) {}
}
let disk,adminDisk,parkedHome;
const verifyAdmin=require('./admin').createGate();
const {createHold,planErase}=require('./adminData');
const adminHold=createHold();
let resetting=false;
const petStore=()=>adminDisk||disk;
const sessionKeys = new Map();
const readJson = (name, fallback) => disk.read(name, fallback);
const writeJson = (name, value) => !resetting&&disk.write(name, value);

function deepWeather(dst, src) {
  const out = Object.assign({}, DEFAULT_CONFIG.weather, src || {});
  out.manual = Object.assign({}, DEFAULT_CONFIG.weather.manual, (src && src.manual) || {});
  out.openMeteo = Object.assign({}, DEFAULT_CONFIG.weather.openMeteo, (src && src.openMeteo) || {});
  out.custom = Object.assign({}, DEFAULT_CONFIG.weather.custom, (src && src.custom) || {});
  if (!out.custom.apiKey) delete out.custom.apiKey;
  return out;
}

function loadStore() {
  migrateLegacyData();
  disk = require('./disk').openStore(dataDir(),safeStorage,id=>core.BREEDS.some(b=>b.id===id),
    message=>{ if(!SMOKE) dialog.showMessageBox({type:'warning', title:'QPet · 存档', message}); });
  const rawState = readJson('state.json', null);
  const rawCfg = readJson('config.json', {});
  config = Object.assign({}, DEFAULT_CONFIG, rawCfg);
  config.worldClock=require('../shared/seasons').checkpoint(rawCfg.worldClock,Date.now(),!!rawState);
  desktopWorld.load(rawState?.dwelling||rawCfg,rawState?.pet?.breed);
  if(rawState)delete rawState.dwelling;
  delete config.habitat;delete config.otherHabitat;delete config.household;delete config.garden;
  config.experience = preferences(rawCfg.experience);
  if(config.experience.followSystem&&app.isReady())config.experience.language=
    require('../shared/locale').deviceLanguage(app.getPreferredSystemLanguages());
  config.dockSide = config.experience.snap && sides.includes(rawCfg.dockSide) ? rawCfg.dockSide : null;
  if (!platform.passthrough) config.clickThrough = false;
  config.window = Object.assign({}, DEFAULT_CONFIG.window, rawCfg.window || {});
  if (typeof config.petSize !== 'string' || !Object.hasOwn(SIZES, config.petSize))
    config.petSize = DEFAULT_CONFIG.petSize;
  config.llm = Object.assign({}, DEFAULT_CONFIG.llm, rawCfg.llm || {});
  config.weather = deepWeather(DEFAULT_CONFIG.weather, rawCfg.weather);
  if(config.weather.mode==='manual'||(!config.weather.openMeteo.city&&!Number.isFinite(config.weather.openMeteo.lat)&&config.weather.mode==='open-meteo')){
    config.weather.mode='open-meteo';
    config.weather.enabled=false;
  }
  config.debug = Object.assign({}, DEFAULT_CONFIG.debug, rawCfg.debug || {});
  config.debug.unlocked=rawCfg.debug?.unlocked===true;
  if(!config.debug.unlocked)config.debug.enabled=false;
  if (rawCfg.autonomySeconds === undefined) {
    if (rawCfg.autonomyMinutes)
      config.autonomySeconds = Math.max(15, Math.min(600, Math.round(Number(rawCfg.autonomyMinutes) * 60)));
    else config.autonomySeconds = 45;
  }
  config.autonomySeconds = Math.max(15, Math.min(600, Math.round(Number(config.autonomySeconds) || 45)));
  if (rawCfg.sleepAutonomyMinutes === undefined) config.sleepAutonomyMinutes = 45;
  config.sleepAutonomyMinutes = Math.max(
    0,
    Math.min(
      480,
      Math.round(Number(config.sleepAutonomyMinutes) || 0) ||
        (rawCfg.sleepAutonomyMinutes === undefined ? 45 : 0)
    )
  );
  delete config.autonomyMinutes;

  const saved = rawState && rawState.companions;
  const ledger = rawState?.keeper;
  if(rawState) delete rawState.keeper;
  if (rawState) delete rawState.companions;
  if (saved)
    for (const { id } of core.BREEDS) {
      const entry = saved[id];
      if (entry?.petState?.pet?.breed !== id || rawState.pet?.breed === id) continue;
      delete entry.petState.companions;
      otherPets[id] = {
        pausedAt: Number(entry.pausedAt) || Date.now(),
        petState: core.sanitizeState(entry.petState)
      };
    }
  state = rawState ? core.sanitizeState(rawState) : core.createState('siamese');
  home=keeper.open(ledger,state,otherPets);
  if (!core.toolAllowedForBreed(config.tool, state.pet.breed)) config.tool = 'hand';
  ensureMemory();
  if (!state.counters) state.counters = { date: todayStr(), drags: 0, pats: 0 };
  secret = readJson('secret.json', null);
  usageLedger=new UsageLedger(filePath('usage.jsonl'));
  if (secret && secret.mode && secret.data && !secret.llm) {
    secret = { llm: { mode: secret.mode, data: secret.data } };
  }
  if (!secret || typeof secret !== 'object') secret = {};
  for (const name of ['llm','weather']) {
    if (secret[name]?.mode==='plain' && disk.secure) writeSecretField(name, readSecretField(name));
  }
  return !SMOKE && !rawState;
}

function saveConfig() {
  writeJson('config.json', config);
}
function saveStateNow() {
  if (!state||resetting) return;
  memory.pruneItems(ensureMemory(), Date.now());
  return petStore().write('state.json', { ...state, companions:otherPets,keeper:home,dwelling:desktopWorld.data });
}
// Keep inactive saves out of renderer IPC and model prompts. Pause their care
// clocks while away; age and calendar milestones still follow the real date.
function credit(id,now=Date.now()) {
  const receipt=keeper.reward(home,id,now);
  if(!receipt)return;
  keeper.offer(home,state,receipt.key,now,require('../shared/seasons').calendar(config,now).season,
    config.experience.souvenirs);
  sendToRenderer('pet:progress',receipt);
  if(settingsWin&&!settingsWin.isDestroyed())settingsWin.webContents.send('pet:progress',receipt);
  if(receipt.up)saveStateNow();
  scheduleSave();
}
function selectCompanion(id) {
  if(!home.slots.includes(id)||!Object.hasOwn(otherPets,id))throw Error('请先在空卡槽里领养这只伙伴。');
  interruptBackground(true);
  const now = Date.now();
  clearTimeline();
  memory.pruneItems(ensureMemory(), now);
  const ownerDay=state.ownerDay;
  delete state.ownerDay;
  otherPets[state.pet.breed] = { pausedAt: now, petState: state };
  const slot = otherPets[id];
  delete otherPets[id];
  state = core.sanitizeState(slot.petState);
  state.ownerDay=ownerDay;
  core.resumeCare(state, slot.pausedAt, now);
  state.activity = state.sleeping ? 'sleep' : 'idle';
  state.behavior = null;
  state.activityUntil = 0;
  state.lastTick = now;
  state.lastAutoThink = now;
  state.justWoke = state.waking?.end > Date.now();
  state.reminders.ownerActiveSince = 0;
  ownerActivity.activeSince = 0;
  if (!state.counters || state.counters.date !== todayStr())
    state.counters = { date: todayStr(), drags: 0, pats: 0 };
  ensureMemory();
  core.visit(state, now);
}
// Authentication and the selected store are kept in the main process only.
// Restart always opens the regular home, regardless of the last active pet.
function switchTestHome(enter) {
  const now=Date.now();
  if(enter===!!adminDisk||!saveStateNow())return false;
  let dest,profile;
  if(enter) {
    dest=require('./disk').openStore(path.join(dataDir(),'admin'),safeStorage,
      id=>core.BREEDS.some(b=>b.id===id),message=>dialog.showMessageBox({type:'warning',title:'QPet · 测试档',message}));
    const saved=dest.read('state.json',null);
    let snapshot;
    if(saved) {
      const {keeper:ledger,companions,dwelling,...pet}=saved;
      snapshot={version:1,state:pet,companions,keeper:ledger};
    }
    profile=require('../shared/testHome').prepare(snapshot,state.pet.breed,now);
    profile.dwelling=require('./world').loadHouse(saved?.dwelling,profile.state.pet.breed);
    if(!dest.write('state.json',{...profile.state,companions:profile.companions,keeper:profile.keeper,dwelling:profile.dwelling}))return false;
  } else {
    profile=parkedHome;
    if(!profile)return false;
    core.resumeCare(profile.state,profile.at,now);
  }
  interruptBackground(true);
  clearTimeline();
  clearTimeout(saveTimer);
  saveTimer=null;
  parkedHome=enter?{state,keeper:home,companions:otherPets,dwelling:desktopWorld.data,at:now}:null;
  desktopWorld.load(profile.dwelling);
  adminDisk=dest;
  state=profile.state;
  otherPets=profile.companions;
  home=profile.keeper;
  state.activity=state.sleeping?'sleep':'idle';
  state.behavior=null;
  state.activityUntil=0;
  state.lastTick=state.lastAutoThink=now;
  ownerActivity.activeSince=0;
  ensureMemory();
  core.visit(state,now);
  updateRoom();
  publishCompanion(false,true);
  return true;
}

function publishCompanion(changed, reset, previous) {
  if(changed||reset){
    require('../shared/homes').select(desktopWorld.data,state.pet.breed,previous?.state.pet.breed);
    if(previous&&!saveStateNow()){
      state=previous.state;otherPets=previous.otherPets;desktopWorld.data=previous.dwelling;
      return false;
    }
  }
  if(changed||reset){companionMode='';guestVisit=null;}
  if(changed||reset){
    desk.reset();desktopWorld.reset();
  }
  if (!core.toolAllowedForBreed(config.tool, state.pet.breed)) {
    config.tool = 'hand';
    saveConfig();
  }
  if (changed || reset) {
    if(changed)meetingUntil=0;
    handoffUntil = changed ? Date.now() + core.GREETING_MS : 0;
    if (compactTimer) {
      clearTimeout(compactTimer);
      compactTimer = null;
    }
  }
  if(!previous)saveStateNow();
  refreshTrayMenu();
  sendToRenderer('pet:config', publicConfig());
  sendToRenderer('pet:reset', { state, keeper:keeper.summary(home), tools: core.toolsForBreed(state.pet.breed), changed, reset });
  broadcastState();
  return true;
}
function companions() {
  const list = {};
  for (const { id } of core.BREEDS) {
    const record = state.pet.breed === id ? state : otherPets[id]?.petState;
    list[id] = record ? { ...require('../shared/homes').companyStatus(desktopWorld.data,id),name: record.pet.name, outfit:record.outfit, stats:{energy:record.stats.energy,health:record.stats.health,mood:record.stats.mood}, ...core.lifeSummary(record) } : { name: core.NAMES[id] };
  }
  return list;
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(function () {
    saveTimer = null;
    saveStateNow();
    if (config.llmDay?.requests && Date.now() - lastStatsSave >= 60000) {
      lastStatsSave = Date.now();
      saveConfig();
    }
  }, 1500);
}

function readSecretField(name) {
  if (sessionKeys.has(name)) return sessionKeys.get(name);
  const o = secret && secret[name];
  if (!o || !o.data) return '';
  try {
    if (o.mode === 'safe') {
      return disk.secure ? safeStorage.decryptString(Buffer.from(o.data, 'base64')) : '';
    }
    return o.mode==='plain' ? Buffer.from(o.data, 'base64').toString('utf8') : '';
  } catch (e) {
    return '';
  }
}
function writeSecretField(name, value) {
  value = String(value || '').trim();
  if (!secret || typeof secret !== 'object') secret = {};
  sessionKeys.delete(name);
  if (!value) {
    delete secret[name];
  } else if (disk.secure) {
    secret[name] = { mode: 'safe', data: safeStorage.encryptString(value).toString('base64') };
  } else {
    sessionKeys.set(name,value);
    delete secret[name];
  }
  writeJson('secret.json', secret);
}

function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
function bumpCounter(kind) {
  if (!state) return 0;
  if (!state.counters || state.counters.date !== todayStr())
    state.counters = { date: todayStr(), drags: 0, pats: 0 };
  state.counters[kind] = (state.counters[kind] || 0) + 1;
  return state.counters[kind];
}

// ---------- protocol ----------
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true }
  }
]);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};
function registerAppProtocol() {
  protocol.handle('app', async function (request) {
    try {
      const url = new URL(request.url);
      let rel = decodeURIComponent(url.pathname || '/');
      if (rel === '/' || rel === '') rel = '/renderer/index.html';
      const full = path.normalize(path.join(APP_ROOT, rel));
      if (url.host !== 'qpet' || !full.startsWith(APP_ROOT + path.sep))
        return new Response('forbidden', { status: 403 });
      const data = await fs.promises.readFile(full);
      const ext = path.extname(full).toLowerCase();
      return new Response(data, {
        status: 200,
        headers: { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' }
      });
    } catch (e) {
      return new Response('not found', { status: 404 });
    }
  });
}

// ---------- window & tray ----------
function initialBounds() {
  const saved = config.window;
  const known = Number.isFinite(saved.x) && Number.isFinite(saved.y);
  const previous = known ? { x: Math.round(saved.x), y: Math.round(saved.y) } : null;
  if (
    known &&
    Number.isFinite(saved.width) &&
    Number.isFinite(saved.height) &&
    saved.width > 0 &&
    saved.height > 0
  ) {
    previous.width = Math.round(saved.width);
    previous.height = Math.round(saved.height);
  }
  const display = known
    ? screen.getDisplayMatching({ width: 240, height: 350, ...previous })
    : screen.getPrimaryDisplay();
  return petBounds(config.petSize, display.workArea, previous,.4);
}

function applyBounds(window, next) {
  const b = window.getBounds();
  // A fractional display scale can round-trip a logical size to one DIP more.
  if (Math.abs(b.width - next.width) > 1 || Math.abs(b.height - next.height) > 1) window.setBounds(next);
  else if (b.x !== next.x || b.y !== next.y) window.setPosition(next.x, next.y);
}

// The window changes roles, never homes. Keep the small transparent
// companion's saved bounds independent from the user's last room size.
let roomBounds=null, priorMaximum=null;
function applyTopLevel(panel,enabled){
  if(!panel||panel.isDestroyed())return;
  panel.setAlwaysOnTop(!!enabled,enabled?'floating':'normal');
  // Some Windows configurations report a normal window at 'floating'
  // even after activation. Only elevate when Windows rejected the level.
  if(enabled&&process.platform==='win32'&&!panel.isAlwaysOnTop())panel.setAlwaysOnTop(true,'pop-up-menu');
}
// A small companion window. Leave a little room around it even on
// 1280 x 720 displays, but never trade away the editor's working space.
function worldLimit({width:w,height:h}){
  return [Math.min(w,940,Math.max(640,w-32)),Math.min(h,660,Math.max(460,h-32))];
}
function fitWorld(area,prior){
  const {x,y,width:w,height:h}=area;
  const [maxW,maxH]=worldLimit(area);
  const width=Math.min(maxW,Math.max(640,prior?.width||maxW));
  const height=Math.min(maxH,Math.max(460,prior?.height||maxH));
  return {x:Math.min(x+w-width,Math.max(x,prior?.x??x+Math.round((w-width)/2))),
    y:Math.min(y+h-height,Math.max(y,prior?.y??y+Math.round((h-height)/2))),width,height};
}
function constrainWorld(area){
  win.setMinimumSize(Math.min(640,area.width),Math.min(460,area.height));
  win.setMaximumSize(...worldLimit(area));
}
// Screen coordinates and BrowserWindow bounds are DIP.
function moveWorld({x,y,at,offset}){
  if(win.isMinimized()||![x,y,at,offset].every(Number.isFinite)||at<0||at>1||
    Math.abs(x)>1e6||Math.abs(y)>1e6||offset<0||offset>48)return false;
  const display=screen.getDisplayNearestPoint({x:Math.round(x),y:Math.round(y)});
  const prev=win.getBounds();
  if(display.id!==screen.getDisplayMatching(prev).id)constrainWorld(display.workArea);
  applyBounds(win,fitWorld(display.workArea,{...prev,x:Math.round(x-at*prev.width),y:Math.round(y-offset)}));
  return true;
}
function setWorld(active){
  if(!state||!win||win.isDestroyed()||quitting||envLocked)return false;
  if(win.isMinimized())win.restore();
  if(desktopWorld.active===active)return true;
  if(config.dockSide)setDock(null);
  restoreWheel();clearTimeout(movingTimer);
  dragPos=null;dragMoved=false;
  sendToRenderer('pet:ui','dismiss');
  interruptBackground();
  clearTrayHoverOnHide();
  if(active){
    config.window=win.getBounds();
    saveConfig();
    desktopWorld.set(true);
    caretProbe.stop();typingState=null;typingAim=null;
    typingInfo={active:false,tx:0,ty:0,at:0};
    sendToRenderer('pet:typing',typingInfo);
    win.setIgnoreMouseEvents(false);
    for(const panel of [win,debugWin,settingsWin])applyTopLevel(panel,false);
    win.setSkipTaskbar(false);
    if(process.platform==='darwin')win.setVisibleOnAllWorkspaces(false);
    const area=screen.getDisplayMatching(config.window).workArea;
    win.setResizable(true);
    priorMaximum=win.getMaximumSize();
    constrainWorld(area);
    applyBounds(win,fitWorld(area,roomBounds));
  }else{
    roomBounds=win.getBounds();
    if(desktopWorld.toy)worldToy(false,desktopWorld.toy,0);
    win.setMinimumSize(1,1);
    if(priorMaximum)win.setMaximumSize(...priorMaximum);
    priorMaximum=null;
    applyBounds(win,initialBounds());
    win.setResizable(false);
    win.setSkipTaskbar(true);
    if(process.platform==='darwin')win.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true});
    win.setIgnoreMouseEvents(!!config.clickThrough,{forward:true});
    desktopWorld.set(false);
    reflowPet();
  }
  sendToRenderer('pet:config',publicConfig());
  if(active){win.show();win.focus();}
  else{
    if(!win.isVisible())win.showInactive();
    for(const panel of [win,debugWin,settingsWin])applyTopLevel(panel,config.alwaysOnTop);
  }
  presenceWatcherTick(true);
  syncDebugWindow();
  refreshTrayMenu();
  return true;
}
let wheelBase = null;
function restoreWheel() {
  if (!wheelBase) return;
  const bounds = wheelBase;
  wheelBase = null;
  if (win && !win.isDestroyed()) win.setBounds(bounds);
}
function expandWheel(point) {
  if(desktopWorld.active)return null;
  if (config.dockSide || !win || !win.isVisible() || dragPos || !Number.isFinite(point?.x) || !Number.isFinite(point.y))
    return null;
  const base = (wheelBase ||= win.getBounds());
  const area = screen.getDisplayMatching(base).workArea;
  win.setBounds(wheelBounds(base, area, point));
  const b = win.getBounds();
  return {
    left: base.x - b.x,
    top: base.y - b.y,
    width: base.width,
    height: base.height,
    scale: Math.min(1, (Math.min(b.width, b.height) - 12) / 296)
  };
}
function reflowPet() {
  if(desktopWorld.active){
    if(win&&!win.isDestroyed()&&!win.isMinimized()){
      const bounds=win.getBounds(),area=screen.getDisplayMatching(bounds).workArea;
      constrainWorld(area);
      applyBounds(win,fitWorld(area,bounds));
    }
    return;
  }
  if (wheelBase) {
    restoreWheel();
    sendToRenderer('pet:ui', 'dismiss');
  }
  if (!win || win.isDestroyed() || dragPos) return;
  if (config.dockSide) return placeDock();
  const b = win.getBounds();
  applyBounds(win, petBounds(config.petSize, screen.getDisplayMatching(b).workArea, b,.4));
  config.window = win.getBounds();
  syncDebugWindow();
}

function placeDock(notice = false) {
  if (!config.dockSide || !win || win.isDestroyed()) return;
  const full = initialBounds();
  const area = screen.getDisplayMatching(full).workArea;
  config.window = alongEdge(full, area, config.dockSide);
  win.setIgnoreMouseEvents(false);
  applyBounds(win, edgeBounds(config.window, area, config.dockSide, notice));
}
function setDock(side) {
  if(desktopWorld.active)return;
  if (!win || win.isDestroyed() || side === config.dockSide) return;
  clearTimeout(edgeTimer);
  restoreWheel();
  if (side) {
    const b = win.getBounds();
    config.window = petBounds(config.petSize, screen.getDisplayMatching(b).workArea, b);
    interruptBackground(true);
    agency.observe(state, 'quiet', Date.now());
    clearTimeline();
    clearTrayHoverOnHide();
    caretProbe.stop();
    typingState = null;
    typingInfo = { active: false, tx: 0, ty: 0, at: 0 };
    typingAim = null;
    chatOpen = false;
    sendToRenderer('pet:ui', 'dismiss');
    config.dockSide = side;
    placeDock();
  } else {
    config.dockSide = null;
    applyBounds(win, initialBounds());
    win.setIgnoreMouseEvents(config.clickThrough, { forward: true });
    if (!win.isVisible()) win.showInactive();
  }
  saveConfig();
  syncDebugWindow();
  refreshTrayMenu();
  sendToRenderer('pet:config', publicConfig());
}
function minimizePet() {
  if(desktopWorld.active)return setWorld(false);
  if (!win || config.dockSide) return;
  if (!config.experience.snap) return win.hide();
  restoreWheel();
  const b = win.getBounds();
  setDock(nearestEdge(b, screen.getDisplayMatching(b).workArea, true));
}
function deliverBreak(message) {
  if (config.dockSide) {
    clearTimeout(edgeTimer);
    placeDock(true);
    edgeTimer = setTimeout(() => placeDock(), 5600);
  }
  sendToRenderer('pet:ui', message);
}

// A separate, unfocusable surface keeps diagnostics out of the pet's canvas,
// hit testing and camera framing. It has no access to the settings bridge.
function syncDebugWindow() {
  if (config.dockSide || !config.debug.enabled || !win || win.isDestroyed()) {
    if (debugWin && !debugWin.isDestroyed()) debugWin.destroy();
    debugWin = null;
    return;
  }
  const b = win.getBounds();
  const bounds = debugBounds(b, screen.getDisplayMatching(b).workArea);
  if (!win.isVisible() || !bounds) {
    debugWin?.hide();
    return;
  }
  if (debugWin) {
    applyBounds(debugWin, bounds);
    if (!debugWin.isVisible() && !debugWin.webContents.isLoading()) debugWin.showInactive();
    return;
  }
  const panel = new BrowserWindow({
    ...bounds,
    parent: win,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    focusable: false,
    skipTaskbar: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: !!config.alwaysOnTop,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'debug.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  debugWin = panel;
  if(config.alwaysOnTop&&!desktopWorld.active)applyTopLevel(panel,true);
  panel.setIgnoreMouseEvents(true);
  panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  panel.once('closed', () => {
    if (debugWin === panel) debugWin = null;
  });
  panel.once('ready-to-show', () => {
    if (debugWin === panel && win?.isVisible()) panel.showInactive();
  });
  panel.loadURL('app://qpet/renderer/debug.html');
}

function createWindow() {
  win = new BrowserWindow({
    ...initialBounds(),
    acceptFirstMouse: true,
    transparent: true,
    frame: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: !!config.alwaysOnTop,
    backgroundColor: '#00000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false
    }
  });
  if (config.alwaysOnTop) applyTopLevel(win,true);
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  if (config.dockSide) placeDock();
  else if (config.clickThrough && platform.passthrough) win.setIgnoreMouseEvents(true, { forward: true });
  win.webContents.on('console-message', function (event, level, message, line, sourceId) {
    if (SMOKE)
      smokeLogs.push({
        level: level,
        message: String(message).slice(0, 300),
        line: line,
        src: String(sourceId || '').slice(-60)
      });
  });
  win.webContents.on('did-fail-load', function (e, code, desc, url) {
    if (SMOKE) smokeLogs.push({ level: 9, message: 'did-fail-load ' + code + ' ' + desc + ' ' + url });
  });
  win.webContents.on('did-start-loading', () => {
    restoreWheel();
    chatOpen = false;
    if(requestJob?.phase==='visit')interruptBackground();
    guestVisit=null;
    companionMode='';
  });
  win.loadURL('app://qpet/renderer/index.html'+(justAdopted?'#hello':''));
  justAdopted=false;
  win.once('ready-to-show', function () {
    win?.showInactive();
  });
  win.on('blur', function () {
    if (SMOKE && settingsWin) return;
    sendToRenderer('pet:ui', 'dismiss');
  });
  win.on('show', syncDebugWindow);
  win.on('minimize',()=>debugWin?.hide());
  win.on('restore',()=>{
    if(desktopWorld.active)reflowPet();
    syncDebugWindow();
  });
  win.on('will-resize',(e,bounds)=>{
    if(!desktopWorld.active)return;
    const next=fitWorld(screen.getDisplayMatching(win.getBounds()).workArea,bounds);
    if(Object.keys(next).some(key=>Math.abs(next[key]-bounds[key])>1)){
      e.preventDefault();applyBounds(win,next);
    }
  });
  win.on('move', function () {
    if (debugWin) syncDebugWindow();
    if(desktopWorld.active)return;
    clearTimeout(movingTimer);
    movingTimer = setTimeout(function () {
      movingTimer = null;
      if (!win || desktopWorld.active || config.dockSide || dragPos || wheelBase) return;
      const b = win.getBounds();
      if (b.x !== config.window.x || b.y !== config.window.y) {
        reflowPet();
        saveConfig();
      }
    }, 400);
  });
  win.on('resize', () => {
    if (debugWin) syncDebugWindow();
  });
  win.on('close', (event) => {
    if (quitting || !tray) return;
    event.preventDefault();
    minimizePet();
  });
  win.on('closed', function () {
    clearTimeout(movingTimer);
    win = null;
    syncDebugWindow();
  });
  win.on('hide', function () {
    debugWin?.hide();
    restoreWheel();
    sendToRenderer('pet:ui', 'dismiss');
    clearTrayHoverOnHide();
  });
  if (SMOKE) setTimeout(runSmoke, 8000);
}

function openSettingsWindow(tab) {
  const lab=tab==='debug'&&config.debug.unlocked;
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.show();
    settingsWin.focus();
    if(lab)settingsWin.webContents.send('qpet:openLab');
    if(tab==='brain')settingsWin.webContents.send('qpet:openBrain');
    if(tab==='update')settingsWin.webContents.send('qpet:openUpdate');
    if(tab==='newmail'||tab==='inbox'||tab==='profile')settingsWin.webContents.send('qpet:openPage',tab);
    return;
  }
  const area = (win ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay()).workArea;
  const width = Math.min(572, area.width);
  const height = Math.min(772, area.height);
  settingsWin = new BrowserWindow({
    width,
    height,
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    minWidth: Math.min(420, width),
    minHeight: Math.min(540, height),
    // Keep the form reachable where small displays put it over the pet.
    alwaysOnTop: !!config.alwaysOnTop&&!desktopWorld.active,
    title: 'QPet · 陪伴手册',
    backgroundColor: '#faf7f0',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  if(config.alwaysOnTop&&!desktopWorld.active)applyTopLevel(settingsWin,true);
  settingsWin.setMenuBarVisibility(false);
  // First-paint deep links can query the notebook or the inbox before
  // ready-to-show. Defer those reads, then apply the normal visibility checks.
  let settleFirstPaint;
  settingsShown = new Promise(resolve=>{settleFirstPaint=resolve;});
  settingsWin.loadURL('app://qpet/renderer/settings.html'+(lab?'#debug':['brain','update','profile','inbox','newmail'].includes(tab)?'#'+tab:''));
  settingsWin.on('blur',()=>adminHold('cancel'));
  settingsWin.once('ready-to-show', function () {
    const page=settingsWin;
    page?.show();
    // A Windows launcher can supply SW_HIDE for the first activated window.
    // Only retry the explicit open, never a minimised or dismissed panel.
    if(process.platform==='win32'&&page&&!page.isVisible()&&!page.isMinimized())page.show();
    settleFirstPaint();
    sendToRenderer('pet:config', publicConfig());
  });
  settingsWin.on('closed', function () {
    sendToRenderer('pet:ui',{type:'audition',on:false});
    routerSession?.abort();
    settleFirstPaint();
    settingsShown = null;
    settingsWin = null;
    if(config.debug.unlocked)sendToRenderer('pet:preview',{op:'close'});
    sendToRenderer('pet:config', publicConfig());
  });
}

const { createShortcuts } = require('./shortcuts.js');
const shortcuts = createShortcuts(globalShortcut, runShortcut);
const labTools=require('../shared/platform');
const versionTap=labTools.unlockClicks();

function changeDebug(key) {
  config.debug[key] = !config.debug[key];
  if (key === 'enabled' && config.debug.enabled && !win.isVisible()) win.showInactive();
  syncDebugWindow();
  saveConfig();
  refreshTrayMenu();
  sendToRenderer('pet:config', publicConfig());
  settingsWin?.webContents.send('pet:config', publicConfig());
}
function runShortcut(id) {
  if (!win || win.isDestroyed() || envLocked) return;
  if (id==='debug'||id==='panel'){
    if(!config.debug.unlocked)return;
    if(id==='debug')return openSettingsWindow('debug');
    return changeDebug('enabled');
  }
  if (wheelBase || dragPos || chatOpen || settingsWin?.isFocused()) return;
  if (['feed', 'water', 'play', 'gaze'].includes(id)) {
    if (config.dockSide) setDock(null);
    if (!win.isVisible()) win.showInactive();
    handleInteract(id);
  }
}
function debugMenu() {
  return {
    label: '调试',
    submenu: [
      {
        label: '显示调试面板',
        type: 'checkbox',
        checked: config.debug.enabled,
        click: () => runShortcut('panel')
      },
      {
        label: '显示帧率与缩放',
        type: 'checkbox',
        checked: config.debug.camera,
        click: () => changeDebug('camera')
      },
      { type: 'separator' },
      { label:'动作调试…',click:()=>openSettingsWindow('debug') },
      { label:'结束动作预览',click:()=>sendToRenderer('pet:preview',null) }
    ]
  };
}
function buildTrayMenu() {
  const toolItems = (state ? core.toolsForBreed(state.pet.breed) : core.toolsForBreed('siamese')).map(
    function (t) {
      return {
        label: t.name,
        type: 'radio',
        checked: (config.tool || 'hand') === t.id,
        click: function () {
          setCurrentTool(t.id);
        }
      };
    }
  );
  const items = [
    { label:desktopWorld.active?'回到桌面':'小小世界',click:()=>setWorld(!desktopWorld.active) },
    ...desktopWorld.active?[]:[{ label: config.dockSide ? '请伙伴回来' : config.experience.snap ? '收在屏幕边缘 · 勿扰' : '显示 / 隐藏', click: toggleWindow }],
    { label: '道具', submenu: toolItems },
    {
      label: '聊天…',
      click: function () {
        if (win) {
          if (config.dockSide) setDock(null);
          win.show();
          win.focus();
          sendToRenderer('pet:ui', 'chat');
        }
      }
    },
    {
      label: '状态面板',
      click: function () {
        if (win) {
          if (config.dockSide) setDock(null);
          win.show();
          win.focus();
          sendToRenderer('pet:ui', 'hud');
        }
      }
    },
    { label: '设置…', click: openSettingsWindow },
    { type: 'separator' },
    {
      label: '置顶显示',
      type: 'checkbox',
      checked: !!config.alwaysOnTop,
      click: function (item) {
        setAlwaysOnTop(item.checked);
      }
    }
  ];
  if (platform.passthrough) {
    items.push({
      label: '鼠标穿透（悬停宠物/按钮时可点）',
      type: 'checkbox',
      checked: !!config.clickThrough,
      click: function (item) {
        setClickThrough(item.checked);
      }
    });
  }
  const download=updater?.task;
  if(download){
    const waiting=['paused','error'].includes(download.phase);
    const ready=download.phase==='ready';
    const label=ready?'更新已下载，随时可以继续。':waiting?'继续下载':
      '正在下载更新 · '+download.percent+'%';
    const submenu=[{label:'关于 QPet',click:()=>openSettingsWindow('update')}];
    if(!ready){
      submenu.push({label:waiting?'继续下载':'暂停下载',click:()=>void updater.command(waiting?'resume':'pause')},
        {label:'取消下载',click:()=>void updater.command('cancel')});
    }
    items.push({label,submenu});
  }
  if (config.debug.unlocked) items.push(debugMenu());
  items.push({ type: 'separator' });
  items.push({
    label: '打开数据目录',
    click: function () {
      shell.openPath(dataDir());
    }
  });
  items.push({
    label: '退出 QPet',
    click: function () {
      app.quit();
    }
  });
  for(const item of items){
    if(item.label)item.label=translate(item.label,config.experience.language);
    if(Array.isArray(item.submenu))for(const entry of item.submenu)
      if(entry.label)entry.label=translate(entry.label,config.experience.language);
  }
  return Menu.buildFromTemplate(items);
}
let trayBreed = '';
function currentTrayImage() {
  const id=state?.pet?.breed;
  trayBreed=core.BREEDS.some(b=>b.id===id)?id:'siamese';
  let icon=nativeImage.createFromPath(path.join(APP_ROOT,'assets','tray',trayBreed+'.png'));
  if(icon.isEmpty())icon=nativeImage.createFromPath(path.join(APP_ROOT,'assets','tray.png'));
  if(icon.isEmpty())icon=nativeImage.createFromPath(path.join(APP_ROOT,'assets','icon.png'));
  if(process.platform!=='darwin'||icon.isEmpty())return icon;
  // Explicit Retina and standard representations. Leave a translucent
  // cream badge and dark keyline behind the pet even on a dark menu bar.
  const badge=nativeImage.createEmpty();
  for(const scaleFactor of [1,2]){
    const size=18*scaleFactor;
    const pixels=icon.resize({width:size,height:size,quality:'best'}).toBitmap();
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const r=Math.hypot(x+.5-size/2,y+.5-size/2)/scaleFactor;
      if(r>=8.65)continue;
      const offset=(y*size+x)*4,a=1-pixels[offset+3]/255;
      const backing=r>7.96?[65,86,108]:[211,241,255];
      for(let c=0;c<3;c++)pixels[offset+c]=Math.min(255,pixels[offset+c]+Math.round(backing[c]*a));
      pixels[offset+3]=255;
    }
    const png=nativeImage.createFromBitmap(pixels,{width:size,height:size}).toPNG();
    badge.addRepresentation({scaleFactor,buffer:png});
  }
  return badge.isEmpty()?icon.resize({width:18,height:18}):badge;
}
function refreshTrayMenu() {
  if (!tray) return;
  if (state?.pet?.breed!==trayBreed) tray.setImage(currentTrayImage());
  tray.setToolTip('QPet · '+(state?.pet?.name||core.NAMES[trayBreed]));
  tray.setContextMenu(buildTrayMenu());
}
function setCurrentTool(id) {
  if (typeof id !== 'string' || !core.toolAllowedForBreed(id, state.pet.breed)) return publicConfig();
  config.tool = id;
  saveConfig();
  refreshTrayMenu();
  const pc = publicConfig();
  sendToRenderer('pet:config', pc);
  return pc;
}
function createTray(retry=0) {
  if(quitting||tray&&!tray.isDestroyed())return;
  try {
    tray = new Tray(currentTrayImage());
    refreshTrayMenu();
    // The macOS menu bar opens its context menu on a primary click.
    if (process.platform !== 'darwin') tray.on('click', toggleWindow);
    // macOS reports hover directly; Windows is polled against tray.getBounds() below
    if (process.platform === 'darwin') {
      try {
        tray.on('mouse-enter', function () {
          setTrayHover(true);
        });
        tray.on('mouse-leave', function () {
          setTrayHover(false);
        });
      } catch (e) {}
    }
  } catch (e) {
    console.warn('QPet tray unavailable',e.message);
    tray?.destroy();tray=null;
    if(retry<2)setTimeout(()=>createTray(retry+1),1500*(retry+1)).unref();
  }
}
// Windows: hit-test the exact QPet tray icon rectangle from tray.getBounds() (no whole-tray zone).
function trayRectContains(cursor, rect, pad) {
  if (!cursor || !rect) return false;
  const p = pad === undefined ? 2 : pad;
  if (!(rect.width > 0) || !(rect.height > 0)) return false;
  return (
    cursor.x >= rect.x - p &&
    cursor.x <= rect.x + rect.width + p &&
    cursor.y >= rect.y - p &&
    cursor.y <= rect.y + rect.height + p
  );
}
function petWindowVisible() {
  return !!(!config.dockSide && win && !win.isDestroyed() && win.isVisible() && !win.isMinimized());
}
function showTrayPeek() {
  // when the whole pet is hidden there must be no hover effect at all
  if (!petWindowVisible()) {
    trayHoverState.peekShown = false;
    return;
  }
  if (trayHoverState.peekShown) return;
  trayHoverState.peekShown = true;
  sendToRenderer('pet:ui', 'hud-hover');
}
function hideTrayPeek() {
  if (!trayHoverState.peekShown) return;
  trayHoverState.peekShown = false;
  sendToRenderer('pet:ui', 'hud-hover-end');
}
function clearTrayHoverOnHide() {
  trayHoverState.inside = false;
  trayHoverState.peekShown = false;
  sendToRenderer('pet:ui', 'hud-hover-end');
  sendToRenderer('pet:ui', 'dismiss');
}
function setTrayHover(inside) {
  // hidden pet: hover does nothing (no HUD, no auto-show)
  if (!petWindowVisible()) {
    trayHoverState.inside = false;
    if (trayHoverState.peekShown) hideTrayPeek();
    return;
  }
  // no leave debounce: enter shows at once, leave hides the panel immediately
  if (inside) {
    if (trayHoverState.inside && trayHoverState.peekShown) return;
    trayHoverState.inside = true;
    showTrayPeek();
  } else {
    if (!trayHoverState.inside && !trayHoverState.peekShown) return;
    trayHoverState.inside = false;
    hideTrayPeek();
  }
}
function trayHoverTick() {
  if (SMOKE || config.dockSide || process.platform !== 'win32') return;
  if (!tray) {
    setTrayHover(false);
    return;
  }
  try {
    if (tray.isDestroyed && tray.isDestroyed()) {
      setTrayHover(false);
      return;
    }
  } catch (e) {}
  let cursor = null,
    rect = null;
  try {
    if (screen.getCursorScreenPoint) cursor = screen.getCursorScreenPoint();
  } catch (e) {}
  try {
    if (tray.getBounds) rect = tray.getBounds();
  } catch (e) {}
  setTrayHover(trayRectContains(cursor, rect, 2));
}
function setClickThrough(v) {
  config.clickThrough = !!v && platform.passthrough;
  if (win && !config.dockSide && !desktopWorld.active) win.setIgnoreMouseEvents(config.clickThrough, { forward: true });
  saveConfig();
  refreshTrayMenu();
  sendToRenderer('pet:config', publicConfig());
}
function toggleWindow() {
  if (!win) return showExistingPet();
  if (desktopWorld.active && win.isMinimized()) return win.restore();
  if (config.dockSide) return setDock(null);
  if (win.isVisible()) minimizePet();
  else win.showInactive();
}
function setAlwaysOnTop(v) {
  config.alwaysOnTop = !!v;
  for(const panel of [win,debugWin,settingsWin])applyTopLevel(panel,config.alwaysOnTop&&!desktopWorld.active);
  saveConfig();
  refreshTrayMenu();
  sendToRenderer('pet:config', publicConfig());
}
function sendToRenderer(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function publicConfig() {
  return {
    capabilities: platform,
    settingsOpen: !!settingsWin?.isVisible(),
    docked: config.dockSide || null,
    corner: !desktopWorld.active && !config.dockSide && ['x','y','width','height'].every(k=>Number.isInteger(config.window?.[k]))
      ? cornerLook(config.window, screen.getDisplayMatching(config.window).workArea) : 0,
    experience: preferences(config.experience),
    llm: {
      configured: !!(config.llm.configured || config.llm.enabled || readSecretField('llm') || config.llm.model!==DEFAULT_CONFIG.llm.model || config.llm.baseUrl!==DEFAULT_CONFIG.llm.baseUrl),
      resonance:R.profile(config.llm).id, effort:R.effort(config.llm),
      contextSize: config.llm.contextSize || 8192,
      baseUrl: config.llm.baseUrl,protocol:modelProtocol.protocol(config.llm),freeOnly:!!config.llm.freeOnly,
      model: config.llm.model,
      enabled: !!config.llm.enabled
    },
    hasKey: !!readSecretField('llm'),
    roomMode: config.roomMode,
    roomTemp: config.roomTemp,
    bedding: config.bedding,
    // A flower crown earned on mobile stays available after a transfer.
    worldActive:desktopWorld.active,
    garden:desktopWorld.data.garden.stock.wreath===1||desktopWorld.data.garden.sharing?
      {stock:{wreath:desktopWorld.data.garden.stock.wreath},sharing:desktopWorld.data.garden.sharing}:undefined,
    petSize: config.petSize,
    autonomySeconds: config.autonomySeconds,
    sleepAutonomyMinutes: config.sleepAutonomyMinutes,
    alwaysOnTop: !!config.alwaysOnTop,
    clickThrough: !!config.clickThrough,
    tool: config.tool || 'hand',
    hintGestureSeen: !!config.hintGestureSeen,
    shortcuts: config.shortcuts !== false,
    keys: shortcuts.info(),
    version:APP_VERSION,
    platform: process.platform,
    debug: {
      admin:!!adminDisk,
      unlocked:!!config.debug.unlocked,
      enabled: !!config.debug.enabled,
      action: !!config.debug.action,
      expression: !!config.debug.expression,
      state: !!config.debug.state,
      camera: !!config.debug.camera
    },
    weather: {
      briefing: config.weather.briefing !== false,
      enabled: !!config.weather.enabled,
      mode: config.weather.mode,
      refreshMinutes: config.weather.refreshMinutes,
      manual: { condition: config.weather.manual.condition, tempC: config.weather.manual.tempC },
      openMeteo: {
        city: config.weather.openMeteo.city,
        lat: config.weather.openMeteo.lat,
        lon: config.weather.openMeteo.lon
      },
      custom: { url: config.weather.custom.url }
    },
    weatherHasKey: !!readSecretField('weather'),
    yard:config.yard,worldClock:config.worldClock,
    weatherStatus: weather.getStatus()
  };
}
function broadcastState() {
  updateRoom();
  sendToRenderer('pet:state', state);
  if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send('pet:state', state);
  scheduleSave();
}

// ---------- memory / env / weather ----------
function ensureMemory() {
  if (!state) return memory.createMemory();
  if (!state.memory) state.memory = memory.migrateFromState(state);
  else if (!Array.isArray(state.memory.items) || !state.memory.nextId)
    state.memory = memory.sanitizeMemory(state.memory);
  return state.memory;
}
function maybeAutoCompact() {
  if (autoCompactDisabled || llmBusy) return;
  const mem = ensureMemory();
  if (!memory.pressure(mem)) return;
  if (compactTimer) return;
  const owner = state;
  compactTimer = setTimeout(async function () {
    compactTimer = null;
    if (owner !== state || mem !== state.memory || llmBusy) return;
    if (memory.condense(mem, Date.now())) {
      stats().partial++;
      scheduleSave();
      if (memory.pressure(mem)) maybeAutoCompact();
      return;
    }
    if (memory.pressure(mem) !== 'full') return;
    // Pressure relief is local. Only stable sleep can request a review.
    const r = await ensureMemoryBudget(Date.now(), false);
    if (r.compacted) broadcastState();
  }, 1800);
}
function memAdd(kind, text, importance, extra) {
  const mem = ensureMemory();
  const previous = mem.items.at(-1);
  const it = memory.addItem(
    mem,
    Object.assign({ kind: kind, text: text, importance: importance }, extra || {}),
    Date.now()
  );
  if (previous === it) stats().micro++;
  maybeAutoCompact();
  scheduleSave();
  return it;
}

function isOnline() {
  try {
    const net = require('net');
    if (typeof net.isOnline === 'function') return net.isOnline();
  } catch (e) {}
  return true;
}
function windowPosText() {
  if (!win) return null;
  try {
    const b = win.getBounds();
    const wa = screen.getDisplayMatching(b).workArea;
    const cx = b.x + b.width / 2,
      cy = b.y + b.height / 2;
    const px = cx < wa.x + wa.width * 0.36 ? '左' : cx > wa.x + wa.width * 0.64 ? '右' : '中';
    const py = cy < wa.y + wa.height * 0.36 ? '上' : cy > wa.y + wa.height * 0.64 ? '下' : '中';
    if (px === '中' && py === '中') return '屏幕中央';
    if (px === '中') return '屏幕' + py + '方';
    if (py === '中') return '屏幕' + px + '侧';
    return '屏幕' + px + py + '角';
  } catch (e) {
    return null;
  }
}
function desktopIdleSeconds(fallback = 0) {
  // The isolated smoke profile always has an owner at the keyboard.
  if (SMOKE) return 0;
  try {
    return powerMonitor.getSystemIdleTime?.() ?? fallback;
  } catch { return fallback; }
}
function getEnv() {
  const counters =
    state && state.counters && state.counters.date === todayStr() ? state.counters : { drags: 0, pats: 0 };
  const idleSec = desktopIdleSeconds();
  let onBattery;
  try {
    if (powerMonitor.isOnBatteryPower) onBattery = powerMonitor.isOnBatteryPower();
  } catch (e) {}
  const activeSince = state && state.reminders ? Number(state.reminders.ownerActiveSince) || 0 : 0;
  const ownerActiveMin =
    activeSince && Date.now() > activeSince ? Math.floor((Date.now() - activeSince) / 60000) : 0;
  return {
    idleSec: idleSec,
    locked: envLocked,
    onBattery: onBattery,
    online: isOnline(),
    weatherText: weather.current(config.weather) ? weather.getWeatherLine(config.weather) : null,
    windowPosText: windowPosText(),
    dragCountToday: counters.drags || 0,
    patsToday: counters.pats || 0,
    ownerTyping: !!typingInfo.active,
    night: night(config.experience),
    moment: config.experience.systemEvents ? desk.context(Date.now()) : '',
    availability: config.experience.systemEvents ? availability.cues[presenceGate.snapshot.phase] : '',
    ownerActiveMin: ownerActiveMin,
    experience: config.experience
  };
}

// ---------- typing activity and caret coordinates ----------
const { typingDetectStep,createImitation } = require('./typing.js');
const imitateInput=createImitation();
function pointerGlance(cursor, bounds) {
  if (!cursor || !bounds) return { tx: 0, ty: 0 };
  const cx = bounds.x + bounds.width / 2,
    cy = bounds.y + bounds.height / 2;
  const dx = cursor.x - cx,
    dy = cursor.y - cy;
  if (Math.hypot(dx, dy) < 45) return { tx: 0, ty: 0 };
  let tx = Math.max(-1, Math.min(1, dx / 420));
  let ty = Math.max(-1, Math.min(1, dy / 300));
  // deadband avoids micro-jitter when the cursor shifts slightly around the pet
  if (Math.abs(tx) < 0.12) tx = 0;
  if (Math.abs(ty) < 0.12) ty = 0;
  tx = Math.round(tx * 20) / 20;
  ty = Math.round(ty * 20) / 20;
  return { tx: tx, ty: ty };
}
function typingWatcherTick(force) {
  if (config.dockSide||desktopWorld.active) return;
  // The chat bar also reports its lifetime: focusing the web input and
  // focusing the transparent native window need not happen in the same tick.
  const ownInput = chatOpen || !!BrowserWindow.getFocusedWindow();
  let idleSec = 99,
    cursor = null;
  if (!ownInput) {
    idleSec = desktopIdleSeconds(99);
    try {
      if (screen.getCursorScreenPoint) cursor = screen.getCursorScreenPoint();
    } catch (e) {}
  }
  const now = Date.now();
  const available = !SMOKE && !!win?.isVisible() && !envLocked && !state?.sleeping && !ownInput;
  const caret = caretProbe.sample(now, available && (idleSec === 0 || typingState?.active));
  const next = typingDetectStep(typingState, {
    caret,
    ownInput: ownInput || !win?.isVisible(),
    idleSec: idleSec,
    cursor: cursor,
    locked: envLocked,
    sleeping: !!(state && state.sleeping),
    now: now
  });
  typingState = next;
  const enabled = next.active && available;
  const aim = enabled ? typingAimAt(win.getBounds(), caret, cursor, typingAim) : null;
  if (force || typingInfo.active !== enabled || aim !== typingAim) {
    typingInfo = { active: enabled, tx: aim?.tx ?? 0, ty: aim?.ty ?? 0, at: now };
    sendToRenderer('pet:typing', typingInfo);
  }
  typingAim = aim;
  const active=timeline?.active;
  const busy=!state||!available||!config.experience.systemEvents||carePaused||envLocked||
    state.sleeping||state.sick||state.preferences?.quiet||state.stats.energy<33||
    night(config.experience,now)||settingsWin?.isVisible()||!attentionFree(now,true)||
    dragPos||wheelBase||llmBusy||pendingPlan||active?.say||active?.directed||active?.touch||
    timeline?.source==='llm'||(active&&!['sit','stand','idle','daze'].includes(active.action));
  if(imitateInput(next,now,busy,state?.pet.personality)){
    playImmediate({actionId:'keyboard',source:'system',dur:5400});
  }
  if(state)respondToScroll(now,available,cursor);
  return typingInfo;
}

function respondToScroll(now,available,cursor){
  if(desktopWorld.active)return;
  const bounds=win?.isVisible()?win.getBounds():null;
  const over=bounds&&cursor&&cursor.x>=bounds.x&&cursor.x<bounds.x+bounds.width&&
    cursor.y>=bounds.y&&cursor.y<bounds.y+bounds.height;
  const active=timeline?.active;
  const blocked=!available||over||!config.experience.systemEvents||!bounds||carePaused||
    !attentionFree(now)||night(config.experience,now)||settingsWin?.isVisible()||
    dragPos||wheelBase||llmBusy||pendingPlan||active?.say||active?.directed||active?.touch||
    (active&&!['idle','sit','lie','loaf','loaf_paws','stand','chin_rest','daze','company','sunbathe'].includes(active.action))||
    timeline?.planKind==='chat'||timeline?.planKind==='reaction';
  const result=scroll.take(now,state,blocked);
  if(!result)return;
  const {mode,direction}=result;
  const action='glass_'+mode;
  // A planned gesture stays in charge of the body. Let the eyes and ears
  // react now, and leave the next choice to the regular model turn.
  const planning=timeline?.source==='llm';
  if(planning)desk.sawScroll(now);
  if(planning||mode==='ear'||mode==='look'||!core.planAllowed(state,action,now)){
    sendToRenderer('pet:scroll',{mode:mode==='ear'?'ear':'look',direction});
    return;
  }
  const seconds=core.ACTIONS[action].dur/1000;
  const steps=[{action,seconds,mode:'once',say:''}];
  if(active&&active.endsAt-now>seconds*1000+2900)
    steps.push({action:active.action,seconds:Math.min(85,(active.endsAt-now)/1000-seconds),mode:'hold',say:''});
  beginTimeline({steps,source:'ambient',planKind:'intent',
    windowSec:steps.reduce((n,s)=>n+s.seconds,0)},now,{quietLog:true});
}

// ---------- general orientation presence (screen position + global cursor) ----------
function computeRestOrientation(bounds, workArea) {
  if (!bounds || !workArea) return { yaw: 0, pitch: 0 };
  const cx = bounds.x + bounds.width / 2,
    cy = bounds.y + bounds.height / 2;
  const wx = workArea.x + workArea.width / 2,
    wy = workArea.y + workArea.height / 2;
  let ox = (cx - wx) / Math.max(1, workArea.width / 2);
  let oy = (cy - wy) / Math.max(1, workArea.height / 2);
  const dead = 0.08;
  const shape = (v) => {
    const a = Math.min(1, Math.abs(v));
    if (a <= dead) return 0;
    const r = (a - dead) / (1 - dead);
    return Math.sign(v) * r * r * (3 - 2 * r);
  };
  ox = shape(ox);
  oy = shape(oy);
  // face inward: left side of screen -> turn right (+yaw), right side -> turn left
  // above center -> look down/inward (+pitch), below -> look up/inward
  return {
    yaw: Math.round(-ox * REST_MAX_YAW * 1000) / 1000,
    pitch: Math.round(-oy * REST_MAX_PITCH * 1000) / 1000
  };
}
function pausePresence(source) {
  envLocked=true;
  presenceGate.pause(Date.now(),source);
  interruptBackground();
  pendingPlan=null;
  presenceInfo={...presenceInfo,away:true,surprisesReady:false};
  sendToRenderer('pet:presence',presenceInfo);
}
function presenceWatcherTick(force) {
  const now = Date.now();
  let cursor = null;
  try {
    if (screen.getCursorScreenPoint) cursor = screen.getCursorScreenPoint();
  } catch (e) {}
  let bounds = null;
  try {
    if (win && !win.isDestroyed()) bounds = win.getBounds();
  } catch (e) {}
  let rest = { yaw: 0, pitch: 0 };
  if (bounds&&!desktopWorld.active) {
    try {
      rest = computeRestOrientation(bounds, screen.getDisplayMatching(bounds).workArea);
    } catch (e) {}
  }
  let cursorTarget = { tx: 0, ty: 0 };
  let speed = 0,
    notice = false;
  if (cursor&&!desktopWorld.active) {
    if (presenceState.hasCursor) {
      const dt = Math.max(1, now - presenceState.lastAt);
      const dist = Math.hypot(cursor.x - presenceState.lastX, cursor.y - presenceState.lastY);
      speed = Math.round(dist / (dt / 1000));
      // brief head-only "noticed the cursor" pulse, rate limited; typing has its own stronger state
      if (
        dist >= 48 &&
        now - presenceState.lastNoticeAt >= NOTICE_COOLDOWN_MS &&
        !typingInfo.active &&
        !chatOpen &&
        !envLocked &&
        !(state && state.sleeping)
      ) {
        presenceState.lastNoticeAt = now;
        notice = true;
      }
    }
    cursorTarget = pointerGlance(cursor, bounds);
    presenceState.hasCursor = true;
    presenceState.lastX = cursor.x;
    presenceState.lastY = cursor.y;
    presenceState.lastAt = now;
  }
  const idleSec=desktopIdleSeconds(NaN);
  let systemState;
  if(!SMOKE)try{systemState=powerMonitor.getSystemIdleState?.(90);}catch{}
  const hidden=!petWindowVisible() || !!settingsWin?.isVisible() || win?.webContents.isLoadingMainFrame();
  const gate=presenceGate.sample(now,{
    systemState,idleSec,hidden,
    typing:typingInfo.active||now-typingState?.lastKeyboardAt<1000,
    // The idle counter catches keyboard activity on platforms without a caret
    // probe. It resets on scrolling too. Wait briefly after the last input.
    moving:speed>12||(!SMOKE&&idleSec===0),
    busy:!!(dragPos||wheelBase||chatOpen||carePaused||companionMode||meetingNow(now)||now<handoffUntil)
  });
  envLocked=gate.locked;
  if(state&&gate.surprisesReady&&!presenceInfo.surprisesReady)
    agency.sensed(state,gate.phase,now);
  if(gate.away&&!presenceInfo.away&&!SMOKE){
    if(requestJob?.phase==='awake'||requestJob?.phase==='sleep')interruptBackground();
    pendingPlan=null;
    if(timeline?.source==='llm' && timeline.planKind!=='chat' && !state?.sleeping){
      if(timeline.observation)agency.observe(state,'blocked',now);
      clearTimeline();
    }
  }
  if(gate.welcome&&!SMOKE&&!night(config.experience,now))handleOwnerReturn(gate.welcome);
  const next = { rest, cursor: cursorTarget, speed, notice, at: now,
    away:gate.away, surprisesReady:gate.surprisesReady };
  const changed =
    force ||
    notice ||
    next.away!==presenceInfo.away || next.surprisesReady!==presenceInfo.surprisesReady ||
    Math.abs(next.rest.yaw - presenceInfo.rest.yaw) >= 0.012 ||
    Math.abs(next.rest.pitch - presenceInfo.rest.pitch) >= 0.008 ||
    Math.abs(next.cursor.tx - presenceInfo.cursor.tx) >= 0.05 ||
    Math.abs(next.cursor.ty - presenceInfo.cursor.ty) >= 0.05;
  presenceInfo = next;
  if (changed) sendToRenderer('pet:presence', presenceInfo);
  return presenceInfo;
}
function weatherFetchCfg() {
  const w = config.weather || {};
  return Object.assign({}, w, {
    custom: Object.assign({}, w.custom || {}, { apiKey: readSecretField('weather') })
  });
}
let currentWeatherRequest;
async function refreshWeather(force) {
  if (currentWeatherRequest) return currentWeatherRequest;
  const next = loadWeather(force);
  currentWeatherRequest = next;
  try { return await next; }
  finally { if (currentWeatherRequest === next) currentWeatherRequest = null; }
}
async function loadWeather(force) {
  const res = await weather.fetchWeather(weatherFetchCfg(), force);
  if (res?.status?.hasData&&!res.status.error){
    const now=Date.now(),data=res.status.data;
    config.yard=require('../shared/seasons').observe(config.yard,config.weather,data,now);
    if(!require('../shared/seasons').calendar(config,now).welcoming&&
       require('../shared/garden').rain(desktopWorld.data.garden,data,now,desktopWorld.data)){
      scheduleSave();
      if(desktopWorld.active)sendToRenderer('pet:world',{type:'rain',serial:desktopWorld.serial,garden:desktopWorld.data.garden});
    }
    updateRoom();
    saveConfig();
  }
  if(res)sendToRenderer('pet:config',publicConfig());
  if (res && res.changed && res.status && res.status.hasData && config.weather.enabled) {
    memAdd('event', '外面天气变成了' + (res.status.data.condition || ''), 2);
    broadcastState();
  }
  return res ? res.status : weather.getStatus();
}
function maybeWeatherTick(now) {
  const w = config.weather;
  if (!w || !w.enabled) return;
  const st = weather.getStatus();
  const interval = Math.max(5, Number(w.refreshMinutes) || 30) * 60000;
  if (!st.fetchedAt || now - st.fetchedAt >= interval) {
    if (now - weatherLastTry > 60000) {
      weatherLastTry = now;
      refreshWeather(false);
    }
  }
}

// ---------- LLM / tools ----------
function llmBlockReason() {
  const l = config.llm || {};
  if (!l.enabled) return '未启用';
  if (!l.baseUrl) return '未填 BaseURL';
  if (!l.model) return '未填模型名';
  return '';
}
function llmReady() {
  return llmBlockReason() === '';
}
function llmBudgetOk() {
  const now = Date.now();
  llmCalls = llmCalls.filter(function (t) {
    return now - t < 3600000;
  });
  if (llmCalls.length >= 120) return false;
  if (llmCalls.length && now - llmCalls[llmCalls.length - 1] < 1200) return false;
  return true;
}

function stats() {
  const today = todayStr();
  if (config.llmDay?.day !== today)
    config.llmDay = {
      day: today,
      requests: 0,
      completed: 0,
      ms: 0,
      measured: 0,
      outputMeasured: 0,
      input: 0,
      output: 0,
      cached: 0,
      cacheBase: 0,
      micro: 0,
      partial: 0,
      full: 0,
      local: 0,
      model: 0,
      fallbacks: {},
      lastFallback: ''
    };
  return config.llmDay;
}
function clearConnection(){
  serviceLatency=0;
  modelRequest.reset();
  if(timeline?.source==='llm'){
    timeline.steps.length=timeline.i;
    delete timeline.attempt;
    timeline.nextThinkAt=timeline.windowEnd=timeline.active?.endsAt||Date.now();
  }
  if(state){
    attentionClock.delete(state);agency.observe(state,'quiet',Date.now());
    if(timeline?.source==='llm')state.pendingOffer=null;
  }
  if(pendingPlan?.source==='llm')pendingPlan=null;
  Object.assign(llmStatus,{connectedUntil:0,lastSource:'',lastError:'',lastAt:0});
}
function fallback(reason) {
  if (!llmReady()) return;
  if(!['模型忙','请求间隔/额度'].includes(reason))llmStatus.connectedUntil=0;
  const d = stats();
  d.fallbacks[reason] = (d.fallbacks[reason] || 0) + 1;
  d.lastFallback = reason;
}
let requestJob = null;
function interruptBackground(includeChat = false) {
  if (!requestJob || (!includeChat && requestJob.phase === 'chat')) return false;
  requestJob.canceled = true;
  requestJob.controller?.abort();
  requestJob = null;
  llmBusy = false;
  llmStatus.phase = '';
  notifyLlm();
  return true;
}
function currentLlmStatus() {
  return {
    stats: { ...stats() },
    ready: llmReady(),
    reason: llmBlockReason(),
    busy: !!llmBusy,
    connectedUntil:llmReady()?llmStatus.connectedUntil||0:0,
    phase: llmStatus.phase || '',
    lastSource: llmStatus.lastSource || '',
    lastAt: llmStatus.lastAt || 0,
    lastError: llmStatus.lastError || '',
    plan: currentPlanSnapshot()
  };
}
async function sharedPlan(v) {
  const now=Date.now();
  if(!v || v!==guestVisit || !llmReady() || llmBusy || !llmBudgetOk() ||
      night(config.experience,now)||now-lastJointPlan<480000||v.plan.game==='nap'&&
      [v.host,v.guest].some(p=>visits.willing(p)!=='ready'))return;
  lastJointPlan=now;
  const job=beginLlm('visit');
  try{
    const reply=await llmChatRaw(visits.messages(v.host,v.guest),{
      // Some providers count internal reasoning towards the output limit.
      // Give them room to complete the small, validated JSON response.
      kind:'visit',maxTokens:Math.min(640,Math.max(384,Math.floor((config.llm.contextSize||8192)/8))),
      temperature:.61,timeoutMs:9200
    });
    if(job.canceled||v!==guestVisit||state!==v.host)return;
    const suggested=visits.suggestion(reply.content);
    if(!suggested)return;
    const plan=visits.plan(v.host,v.guest,suggested);
    if(plan)sendToRenderer('pet:ui',{type:'together',plan,token:v.token});
  }catch{/* Both actors are already following a local plan. */}
  finally{endLlm(job);}
}
function notifyLlm() {
  const status=currentLlmStatus();
  sendToRenderer('pet:llm',status);
  settingsWin?.webContents.send('pet:llm',status);
}
function beginLlm(phase) {
  const job = (requestJob = { phase, canceled: false });
  llmBusy = true;
  llmStatus.phase = phase || '';
  llmStatus.lastError = '';
  notifyLlm();
  return job;
}
function endLlm(job) {
  if (job && requestJob !== job) return;
  requestJob = null;
  llmBusy = false;
  llmStatus.phase = '';
  notifyLlm();
}
function llmLog(entry) {
  try {
    fs.mkdirSync(dataDir(), { recursive: true });
    const p = filePath('llm.log');
    try {
      if (fs.existsSync(p) && fs.statSync(p).size > 4 * 1024 * 1024) fs.renameSync(p, filePath('llm.log.1'));
    } catch (e) {}
    // Don't log URLs, prompts, replies or tool arguments in the diagnostics.
    const {type,id,ts,kind,model,durationMs}=entry;
    fs.appendFileSync(p, JSON.stringify({type,id,ts,kind,model,durationMs,
      messages:entry.messages?.length,tools:entry.tool_calls?.length,hasText:!!entry.content})+'\n','utf8');
  } catch (e) {}
}
async function llmChatRaw(messages, opts) {
  opts = opts || {};
  const key = readSecretField('llm');
  const url=modelProtocol.endpoint(config.llm);
  const nativeClaude=modelProtocol.protocol(config.llm)==='anthropic';
  if(config.llm.freeOnly&&(!key||config.llm.baseUrl!==modelProtocol.free.baseUrl||
      config.llm.model!==modelProtocol.free.model||nativeClaude))throw Error('invalid free route');
  const job = requestJob;
  const controller = new AbortController();
  if (job) job.controller = controller;
  const timeout = setTimeout(function () {
    controller.abort();
  }, opts.timeoutMs || R.staleAfter(opts.kind));
  const kind = opts.kind || 'llm';
  const reqId = llmLogSeq++;
  const startedAt = Date.now();
  // An invitation is a one-word reaction, even on a deliberative profile.
  // Still use the usual provider compatibility cache, metering and cancellation.
  const profile=opts.invitation?{...config.llm,resonance:'light',effort:'auto'}:config.llm;
  const body=modelRequest.prepare(profile,messages,opts,serviceLatency);
  if(opts.invitation&&!R.tuning(profile))body[R.modern(config.llm)?'max_completion_tokens':'max_tokens']=opts.maxTokens;
  const toolNames=(opts.tools||[]).map(t=>t.function?.name||t.name||'');
  llmLog({
    type: 'request',
    id: reqId,
    ts: new Date(startedAt).toISOString(),
    kind: kind,
    model: body.model,
    url: url,
    temperature: body.temperature,
    max_tokens: body.max_tokens??body.max_completion_tokens,
    tool_choice: body.tool_choice || null,
    tools: toolNames,
    messages: messages
  });
  const request=usageLedger.start({at:startedAt,kind,model:body.model,limit:config.llm.contextSize||8192});
  let measured;
  try {
    const headers=modelProtocol.headers(profile,key);
    const outbound=nativeClaude?modelProtocol.messages(body):body;
    const raw=await modelRequest.send(url,outbound,headers,controller.signal,()=>{
      if(llmCalls.length>=120)throw Error('rate limit');
      llmCalls.push(Date.now());stats().requests++;
    });
    const data=nativeClaude?modelProtocol.completion(raw):raw;
    measured=data?.usage;
    if (job?.canceled) throw new Error('superseded');
    context.usage(stats(), data?.usage);
    const took=Date.now()-startedAt;
    if(kind!=='compact'&&kind!=='test'&&kind!=='sleep')
      serviceLatency=serviceLatency?serviceLatency*.62+took*.38:took;
    if(controller.signal.aborted||took>R.staleAfter(kind))throw Error('stale response');
    const msg = data && data.choices && data.choices[0] && data.choices[0].message;
    if (!msg || (!String(msg.content||'').trim()&&!msg.tool_calls?.length)) throw new Error('empty response');
    const {content,toolCalls}=modelRequest.unpack(msg,toolNames);
    llmLog({
      type: 'response',
      usage: data?.usage || null,
      id: reqId,
      ts: new Date().toISOString(),
      kind: kind,
      durationMs: Date.now() - startedAt,
      content: content,
      tool_calls: toolCalls
    });
    llmStatus.connectedUntil=Date.now()+Math.max(90000,(config.autonomySeconds||45)*2400);
    llmStatus.lastSource = 'llm';
    llmStatus.lastAt = Date.now();
    llmStatus.lastError = '';
    return { content: content, toolCalls: toolCalls };
  } catch (e) {
    if (job?.canceled) throw e;
    if(controller.signal.aborted)serviceLatency=Math.max(serviceLatency,7500);
    const msg = String((e && e.message) || e);
    fallback(controller.signal.aborted ? '超时' : '请求错误');
    llmLog({
      type: 'error',
      id: reqId,
      ts: new Date().toISOString(),
      kind: kind,
      durationMs: Date.now() - startedAt,
      error: msg
    });
    llmStatus.lastError = /^HTTP \d{3}$/.test(msg)?msg:controller.signal.aborted?'连接超时':'无法连接或回复格式不符';
    llmStatus.lastSource = 'error';
    llmStatus.lastAt = Date.now();
    throw e;
  } finally {
    usageLedger.finish(request,measured);
    stats().ms += Date.now() - startedAt;
    stats().completed++;
    clearTimeout(timeout);
  }
}

function parseToolCall(tc) {
  try {
    const name = (tc && tc.function && tc.function.name) || (tc && tc.name) || '';
    let args = tc && tc.function ? tc.function.arguments : tc && tc.arguments;
    if (typeof args === 'string') args = args.trim() ? JSON.parse(args) : {};
    if (!args || typeof args !== 'object') args = {};
    return {
      id: (tc && tc.id) || '',
      name: String(name),
      args: args,
      action: String(args.action || '').trim(),
      say: core.petText(args.say)
    };
  } catch (e) {
    return { id: (tc && tc.id) || '', name: '', args: null, action: '', say: '', badArgs: true };
  }
}

function parseCommand(text) {
  return core.parseCommand(text);
}

const toolsFor=require('./modelTools');
const awakeActionIds=()=>toolsFor.awakeActionIds(state);
const chatActionIds=()=>toolsFor.chatActionIds(state);
const modelTools=kind=>toolsFor.modelTools(kind,state,config);
function interpretIntent(calls, now) {
  const choice = calls.find(
    (c) =>
      !c.badArgs &&
      ['do_action', 'plan_actions'].includes(c.name) &&
      core.mind.intentTypes.includes(c.args?.intent)
  );
  if (!choice || (choice.name === 'do_action' && !chatActionIds().includes(choice.action))) return;
  const opt = choice.args;
  const duration = Math.min(300, Math.max(8, Number(opt.duration) || 90));
  core.mind.intent(state, now, opt.intent, {
    attention: opt.attention,
    emotion: opt.emotion,
    initiative: opt.initiative,
    style: opt.style,
    duration
  });
}
function toolRecordText(rawName, action, say, res) {
  const args = 'action="' + (action || '') + '"' + (say ? ', say="' + say + '"' : '');
  const head = '调用 ' + (rawName || 'do_action') + '(' + args + ') → ';
  if (res.ok) return head + '成功：' + actionName(action);
  return head + '失败：' + (res.say || '条件不满足');
}

async function compactMemoryWithLLM(oldItems, prevSummary) {
  const msgs = memory.promptForCompaction(prevSummary, oldItems);
  const budget = Math.min(4800, (Number(config.llm.contextSize) || 8192) - 560);
  if (context.estimate(msgs) > budget) {
    const digest = memory.fallbackSummary(oldItems, '');
    msgs[1].content = context.clip(prevSummary + '\n' + digest, budget - context.estimate(msgs[0]) - 40);
  }
  const r = await llmChatRaw(msgs, { kind: 'compact', maxTokens: 320, temperature: 0.3, timeoutMs: 20000 });
  let s = (r.content || '').trim();
  s = s
    .replace(/^```[a-zA-Z]*\s*/, '')
    .replace(/```$/, '')
    .trim();
  return s ? s.slice(0, memory.DEFAULTS.summaryMaxChars) : '';
}

async function ensureMemoryBudget(now, allowLLM) {
  now = now || Date.now();
  const mem = ensureMemory();
  memory.pruneItems(mem, now);
  if (memory.pressure(mem) !== 'full') return { compacted: false };
  const task = requestJob;
  const split = memory.splitForCompaction(mem, now, { compactKeepRecent: 6, compactKeepHigh: 6 });
  let summary = '';
  let usedLLM = false;
  const history = memory.history(mem);
  if (allowLLM && (split.oldItems.length || history.length) && llmReady() && llmBudgetOk()) {
    try {
      const s = await compactMemoryWithLLM(split.oldItems, history);
      if (s) {
        summary = s;
        usedLLM = true;
      }
    } catch (e) {}
  }
  if (state.memory !== mem || task?.canceled) return { compacted: false };
  stats().full++;
  if (!summary) summary = memory.fallbackSummary(split.oldItems, history);
  memory.applyCompaction(mem, split.oldItems, summary, now);
  if (state.memory === mem) state.lastCompactionAt = now;
  memory.pruneItems(mem, now);
  return { compacted: true, usedLLM: usedLLM, removed: split.oldItems.length, summary: summary };
}

const worldMind = require('./worldMind');
const { roomBlock } = require('../shared/modelLink');
function desktopRoomBlock(id, owner = false) {
  return roomBlock(desktopWorld.active && desktopWorld, id, owner);
}
function roomPhase(kind, now = Date.now()) {
  if (kind === 'awake' && (typingInfo.active || chatOpen || night(config.experience, now) ||
      core.mind.meeting(state, now))) return 'focused';
  return config.experience.systemEvents ? presenceGate.snapshot.phase : undefined;
}
async function buildLLMMessages(kind, trigger, now = Date.now(), opts = {}) {
  if (opts.room) return opts.room.messages;
  const tools = modelTools(kind);
  const size = Math.min(128000, Math.max(2048, Number(config.llm.contextSize) || 8192));
  const win = opts.windowSec || defaultWindowSec();
  // No network call or summary on the chat path. An oversized history is
  // sliced for this request and consolidated by the idle task afterwards.
  return context.makeMessages(state, kind, trigger, now, getEnv(), win, defaultWindowSec(), tools, size,{...config.llm,language:config.experience.language});
}
// ---------- behavior timeline (model-directed, variable cadence) ----------
function finalizePlan(rawSteps, opts) {
  opts = opts || {};
  const windowSec = Math.max(1, Math.min(MAX_PLAN_SEC, Number(opts.windowSec) || defaultWindowSec()));
  let steps = (rawSteps || [])
    .map(function (s) {
      return {
        action: s.action,
        seconds: Math.round(Number(s.seconds) * 10) / 10,
        mode: s.mode || 'once',
        say: s.say || ''
      };
    })
    .filter(function (s) {
      const a = core.ACTIONS[s.action];
      return a && s.seconds > 0;
    });
  const kept = [];
  let total = 0;
  for (const s of steps) {
    if (total + s.seconds > windowSec + 0.05) {
      const left = Math.round((windowSec - total) * 10) / 10;
      const a = core.ACTIONS[s.action];
      if (left >= Math.max(0.5, (a.range ? a.range[0] : 0.8) * 0.6)) {
        s.seconds = left;
        kept.push(s);
        total = Math.round((total + left) * 10) / 10;
      }
      break;
    }
    kept.push(s);
    total = Math.round((total + s.seconds) * 10) / 10;
  }
  steps = kept;
  const left = Math.round((windowSec - total) * 10) / 10;
  const held=state.behavior?.actionId;
  if (left >= 0.5) {
    steps.push({
      action: opts.holdCurrent&&state.behavior?.mode==='hold'&&
        (core.resting(held)||['sit','stand','daze'].includes(held))?held:core.pickQuietAction(state, Math.random, true),
      seconds: left,
      mode: 'hold',
      say: '',
      autoQuiet: true
    });
  }
  if (!steps.length)
    steps.push({
      action: core.pickQuietAction(state, Math.random, true),
      seconds: windowSec,
      mode: 'hold',
      say: '',
      autoQuiet: true
    });
  if (opts.say) {
    const txt = core.petText(String(opts.say));
    if (txt && !steps[0].say) steps[0].say = txt;
  }
  return {
    ...core.settlePlan(state, steps, windowSec),
    source: opts.source || 'local',
    planKind: opts.planKind || '',
    arousal: opts.arousal
  };
}

function makeLocalPlan(now, windowSec) {
  const win = Math.max(8, Math.min(MAX_PLAN_SEC, Number(windowSec) || defaultWindowSec()));
  if (!llmReady() && !carePaused && !state.intent && attentionFree(now) &&
      now-Math.max(state.lastOwnerAt,state.life.met)>150000 && Math.random()<0.14) {
    const info=core.lifeSummary(state,now);
    const kind=core.mind.wish(state,now,info,getEnv());
    if(kind) {
      const steps=core.mind.offerSteps(state,kind,info);
      if(steps.every(s=>core.planAllowed(state,s.action,now))) {
        const seconds=steps.reduce((n,s)=>n+s.seconds,0);
        return {steps,source:'habit',planKind:'intent',windowSec:seconds,nextThinkSeconds:seconds};
      }
    }
  }
  const r = core.localPlanSteps(state, now || Date.now(), win, Math.random);
  const plan = finalizePlan(r.steps, {
    windowSec: win,
    source: 'local',
    planKind: r.kind,
    arousal: r.arousal
  });
  plan.nextThinkSeconds = plan.windowSec;
  return plan;
}

function buildLLMPlanFromResponse(kind, r, now, baseWindow) {
  const content = dialogue.petLine(r.content, state.pet.breed);
  const calls = (r.toolCalls || []).map(parseToolCall);
  const rawSteps = [];
  const failed = [];
  let nextThink = null;
  for (const c of calls) {
    if (c.badArgs) {
      failed.push({ action: c.action || '(参数错误)', res: { ok: false, say: '参数不是合法 JSON' } });
      continue;
    }
    const args = c.args && typeof c.args === 'object' ? c.args : {};
    if (c.name === 'plan_actions') {
      if (Array.isArray(args.steps)) {
        for (const s of args.steps) {
          if (!s || typeof s !== 'object') continue;
          rawSteps.push({
            action: s.action,
            seconds: s.seconds !== undefined ? s.seconds : s.duration,
            mode: s.mode,
            say: args.silent === true ? '' : dialogue.petLine(s.say, state.pet.breed),
            repeat: s.repeat
          });
        }
      } else if (args.action) {
        rawSteps.push({ action: args.action, seconds: args.seconds, mode: args.mode, say: args.say });
      }
      const nt = Number(args.next_think_seconds);
      if (Number.isFinite(nt) && nt > 0) nextThink = nt;
    } else if (!c.name || c.name === 'do_action') {
      rawSteps.push({
        action: c.action,
        seconds: args.seconds,
        mode: args.mode,
        say: c.say,
        repeat: args.repeat
      });
    } else {
      failed.push({ raw: '调用 ' + c.name + ' → 失败：未知工具' });
    }
  }
  for (const fn of failed) {
    if (fn.raw) memAdd('tool', fn.raw, 2, { ok: false });
    else
      memAdd('tool', toolRecordText('do_action', fn.action, '', fn.res), 2, {
        actionId: fn.action || null,
        ok: false
      });
  }
  const win = nextThink
    ? Math.max(8,thoughtWindow(state,now,nextThink))
    : Math.max(8, Math.min(MAX_PLAN_SEC, baseWindow));
  // Give the animal enough time to finish a short gesture even when it
  // requested an early check-in. A long rest can still postpone planning.
  const horizon=Math.max(15,win);
  const passive=core.mind.senses(state,now).quiet||state.preferences?.quiet||core.mind.meeting(state,now);
  const n = core.normalizePlanSteps(passive?rawSteps.filter(s=>
    ['loaf_paws','loaf','lie','sit','slow_blink','stand','sleep','curl','look','daze'].includes(s.action)):rawSteps, {
    state,
    now,
    autonomous: true,
    breed: state.pet.breed,
    windowSec: horizon,
    adaptive:true, maxSteps: R.profile(config.llm).maxSteps
  });
  if (n.errors && n.errors.length)
    memAdd('tool', 'plan_actions 忽略不合法步骤：' + n.errors.join('、'), 2, { ok: false });
  if (n.dropped > 0)
    memAdd(
      'tool',
      'plan_actions 本地限额裁剪了 ' +
        n.dropped +
        ' 个多余/重复步骤（保留 ' +
        n.steps.length +
        ' 步，其中活跃 ' +
        n.activeSteps +
        ' 个）',
      2
    );
  const idleRequest=!rawSteps.length&&calls.some(c=>c.name==='plan_actions'&&c.args?.steps?.length===0);
  const silence =
    idleRequest||passive||calls.some((c) => c.args?.silent === true) ||
    core.mind.senses(state, now).quiet ||
    state.preferences?.quiet ||
    typingInfo.active ||
    chatOpen ||
    envLocked;
  for (const s of n.steps) s.say = silence ? '' : dialogue.petLine(s.say, state.pet.breed);
  const plan = finalizePlan(n.steps, {
    windowSec: horizon,
    source: 'llm',
    planKind: kind,
    say: silence ? '' : content,
    holdCurrent:idleRequest||passive
  });
  plan.nextThinkSeconds = Math.min(win,plan.windowSec);
  plan.total = n.total;
  plan.errors = n.errors || [];
  plan.dropped = n.dropped || 0;
  plan.merged = n.merged || 0;
  plan.activeSteps = n.activeSteps || 0;
  plan.activeSec = n.activeSec || 0;
  plan.limits = { activeCap: n.activeCap, activeSecCap: n.activeSecCap };
  plan.say = silence ? '' : content;
  if(!passive)agency.arrange(plan, calls);
  // Applying a prefetched intent now would alter the current interaction.
  const request = calls.find(c => c.name === 'plan_actions' && Array.isArray(c.args?.steps) &&
    (!c.args.steps.length || c.args.steps.some(raw => plan.steps.some(s => !s.autoQuiet && s.action === raw?.action))));
  if (request&&!idleRequest&&!passive) {
    const { intent, emotion, attention, initiative, style, duration } = request.args;
    plan.request = { name:'plan_actions', args:{ intent, emotion, attention, initiative, style, duration } };
  }
  return plan;
}

function summarizePlanMemory(plan) {
  if (!plan || !plan.steps || !plan.steps.length) return;
  if (plan.source === 'local') stats().local++;
  if (plan.source === 'llm') stats().model++;
  if (plan.source === 'llm') {
    const lines = plan.steps
      .map(function (s) {
        const mode = s.mode === 'hold' ? '保持' : s.mode === 'loop' ? '循环' : '一次';
        return actionName(s.action) + '(' + s.action + ')' + s.seconds + 's' + mode;
      })
      .join('→');
    memAdd(
      'tool',
      '调用 plan_actions → 成功：窗口 ' +
        Math.round(plan.windowSec) +
        ' 秒，' +
        plan.steps.length +
        ' 步：' +
        lines.slice(0, 180),
      2,
      { ok: true }
    );
  } else if (plan.source === 'local' && plan.steps.length > 1) {
    memAdd('action', '本地计划：' + planStepSummary(plan.steps), 1, { ok: true });
  }
}

function startCurrentStep(now) {
  now = now || Date.now();
  const tl = timeline;
  if (!tl || tl.active) return;
  while (tl.i < tl.steps.length) {
    let step = tl.steps[tl.i++];
    if (!step || !step.action) continue;
    // A queued gesture might have been chosen before climbing onto a shelf.
    // Check pre-applied reactions too. Only the owner may provide care.
    const ownerAction = tl.skipApply && ['ui', 'command', 'chat'].includes(tl.source);
    if (desktopRoomBlock(step.action, ownerAction)) {
      if (tl.observation) agency.observe(state, 'blocked', now);
      if (tl.skipApply || step.say || step.occasion || step.need) {
        // Keep the message or surprise but never its unsafe choreography.
        step = { action: 'slow_blink', seconds: 3.4, mode: 'once', say: step.say,
          need: step.need, occasion: step.occasion, emote: step.emote };
      } else {
        // Avoid a tight replanning loop while waiting for a safe way down.
        if (tl.i < tl.steps.length || !desktopWorld.perch || state.sleeping) continue;
        step = { action: 'sit', seconds: 8, mode: 'hold', autoQuiet: true };
      }
    }
    if(tl.source==='llm'&&tl.planKind!=='chat'&&!step.autoQuiet&&!core.planAllowed(state,step.action,now)){
      if(tl.observation)agency.observe(state,'blocked',now);
      continue;
    }
    if (
      step.action === 'sleep' &&
      !tl.skipApply &&
      tl.planKind !== 'chat' &&
      !core.protectedAwake(state, now)
    ) {
      state.napUntil = now + 135000;
      continue;
    }
    const isIdle = step.action === 'idle';
    if (!isIdle && !core.ACTIONS[step.action]) continue;
    if (step.offer && tl.planKind !== 'chat' &&
        (envLocked || typingInfo.active || chatOpen || config.dockSide || settingsWin?.isVisible() ||
         !win?.isVisible() || wheelBase || dragPos || night(config.experience,now) ||
         !core.planAllowed(state,step.action,now) || ownerPresenceEnv(now).idleSec>120)) continue;
    if (
      !tl.skipApply &&
      tl.planKind !== 'chat' &&
      tl.planKind !== 'reaction' &&
      (envLocked || typingInfo.active || chatOpen || state.preferences?.quiet)
    ) {
      step.say = '';
      if (step.action === 'invite' || core.isAffection(step.action)) continue;
    }
    if (
      core.isAffection(step.action) &&
      !tl.skipApply &&
      tl.planKind !== 'chat' &&
      tl.planKind !== 'reaction'
    ) {
      if (
        wheelBase ||
        dragPos ||
        !win?.isVisible() ||
        settingsWin?.isVisible() ||
        !attentionFree(now) ||
        ownerPresenceEnv(now).idleSec > 120
      )
        continue;
      step.say = '';
    }
    if (!isIdle && !tl.skipApply && !step.resumePose) {
      const res = core.applyAction(
        state,
        step.action,
        now,
        tl.planEffects && !step.autoQuiet
          ? { autonomy: true, planSec: step.seconds }
          : { autonomy: true, plan: true, planSec: step.seconds }
      );
      if (res.ok && tl.planKind === 'chat' && !step.autoQuiet) {
        core.recordCare(state, step.action, now);
        memAdd('tool', toolRecordText('do_action', step.action, '', res), res.importance || 1, {
          actionId: step.action,
          ok: true
        });
      }
      if (!res.ok) {
        if (tl.source === 'llm' || tl.source === 'local' || tl.source === 'chat')
          memAdd(
            'tool',
            '计划动作失败：' + actionName(step.action) + '（' + (res.say || '条件不满足') + '）',
            2,
            {
              actionId: step.action,
              ok: false
            }
          );
        if (tl.observation) agency.observe(state, 'blocked', now);
        tl.skipped = (tl.skipped || 0) + 1;
        continue;
      }
    } else if (tl.skipApply) {
      tl.skipApply = false;
    }
    const durMs = Math.max(300, Math.round(step.seconds * 1000));
    const active = {
      action: step.action,
      label: actionName(step.action),
      touch:step.touch, directed:!step.autoQuiet&&(tl.planKind==='chat'||tl.planKind==='reaction'),
      seconds: step.seconds,
      mode: step.mode || 'once',
      say: step.say || '',
      startedAt: now,
      endsAt: now + durMs,
      source: tl.source,
      emote: step.emote || emoteFor(step.action),
      payloadDur: step.payloadDur || durMs
    };
    tl.active = active;
    agency.performed(state, tl, step, now);
    if (step.offer) core.mind.startOffer(state,now,step.offer,step.wait);
    state.activity = step.action;
    state.activityUntil = active.endsAt;
    state.behavior = {
      actionId: step.action,
      restingOn: step.restingOn,
      mode: active.mode,
      startedAt: now,
      endsAt: active.endsAt,
      source: tl.source
    };
    if (step.action === 'rub' && state.intent?.type === 'comfort_owner') state.intent.presented = true;
    if (step.action === 'sleep') {
      if (!state.sleepSince) state.sleepSince = now;
      state.sleeping = true;
      state.sleepPats = { count: 0, firstAt: 0, lastAt: 0 };
      active.endsAt = now + 8 * 3600 * 1000;
      state.activityUntil = active.endsAt;
    }
    emitAction({
      shot: step.shot,
      occasion:step.occasion,
      touch: step.touch,
      tone: step.tone,
      need: step.need,
      score: step.score && {id:step.score, until:Math.min(now+120000,tl.windowEnd)},
      directed: active.directed,
      actionId: step.action,
      dur: active.payloadDur,
      mode: active.mode,
      hold: active.mode === 'hold',
      loop: active.mode === 'loop',
      say: active.say || null,
      source: active.source,
      emote: tl.source === 'ambient' ? '' : active.emote,
      planLeft: tl.steps.length - tl.i,
      windowLeftMs: Math.max(0, tl.windowEnd - now)
    });
    notifyLlm();
    return;
  }
  tl.active = null;
}

function finishActiveStep(now) {
  if (!timeline || !timeline.active) return;
  const a = timeline.active;
  if ((timeline.source === 'llm' || timeline.source === 'local') && a.action !== 'idle')
    core.applySustainEffects(state, a.action, a.seconds);
  timeline.active = null;
  if (state.behavior && state.behavior.actionId === a.action) state.behavior.lastEndedAt = now;
  if (!state.sleeping) state.activity = 'idle';
  notifyLlm();
}

function beginTimeline(plan, now, opts) {
  opts = opts || {};
  now = now || Date.now();
  if (!plan || !plan.steps || !plan.steps.length) return;
  if (plan.request && !plan.reminder) {
    interpretIntent([plan.request], now);
    completeIntent(plan, now);
  }
  const windowSec = Math.max(1, Number(plan.windowSec) || defaultWindowSec());
  const prefetchLead = Math.min(PREFETCH_MS, windowSec * 1000 * 0.25);
  // A foreground intervention must invalidate every precomputed continuation.
  const predicted=plan.source==='llm'&&plan.planKind!=='chat'&&plan.nextThinkSeconds<windowSec&&
    !plan.steps.some(s=>core.resting(s.action))?Math.max(plan.nextThinkSeconds,plan.total||0):windowSec;
  timeline = {
    steps: plan.steps,
    attempt: plan.attempt,
    i: 0,
    active: null,
    windowStart: now,
    windowEnd: now + windowSec * 1000,
    nextThinkAt:
      opts.nextThinkAt !== undefined
        ? opts.nextThinkAt
        : opts.nextThinkMs !== undefined
          ? now + opts.nextThinkMs
          : now + predicted * 1000 - prefetchLead,
    source: plan.source || 'local',
    planKind: plan.planKind || '',
    arousal: plan.arousal,
    skipApply: !!opts.skipApply,
    planEffects: !!opts.planEffects,
    quietLog: !!opts.quietLog
  };
  pendingPlan = null;
  if (!opts.quietLog) summarizePlanMemory(plan);
  if (state.intent?.until > now && ['llm', 'intent'].includes(plan.source)) state.intent.presented = true;
  startCurrentStep(now);
}

function startFiller(now, sec, actionId) {
  if (state.sleeping) return;
  sec = sec || FILLER_SEC;
  const q =
    actionId ||
    (state.behavior?.mode === 'hold' && state.behavior.actionId !== 'sleep'
      ? state.behavior.actionId
      : 'sit');
  timeline = {
    steps: [{ action: q, seconds: sec, mode: 'hold', say: '' }],
    i: 0,
    active: null,
    windowStart: now,
    windowEnd: now + sec * 1000,
    nextThinkAt: now + 1e12,
    source: 'filler',
    planKind: 'gap',
    quietLog: true
  };
  startCurrentStep(now);
}

function learnedRoutine(now) {
  if (!attentionFree(now) || now - state.lastOwnerAt < 10000 || state.sick || state.stats.energy < 22)
    return false;
  const h = core.mind.habits(state, now);
  const today = core.mind.day(now);
  const done = (state.routines ||= {});
  const morning = new Date(now).getHours() < 11;
  const choice =
    morning && h.highfive?.familiar && done.highfive !== today
      ? 'highfive'
      : h.bedtime?.familiar && done.bedtime !== today
        ? 'bedtime'
        : h.chin?.familiar && done.chin !== today
          ? 'chin'
          : '';
  if (!choice || !core.mind.wish(state,now,core.lifeSummary(state,now),getEnv())) return false;
  const action = choice === 'highfive' ? 'flex_paw' : 'rub';
  if (!core.planAllowed(state, action, now)) return false;
  done[choice] = today;
  markNudge(now);
  const seq = [
    { action: 'look', seconds: 2.1, mode: 'once' },
    { action, seconds: action === 'flex_paw' ? 6.4 : 3, mode: 'once',
      offer:action === 'flex_paw' ? 'offer_paw' : 'seek_touch', wait: action === 'flex_paw' ? 6.4 : 11 },
    { action: 'sit', seconds: 13, mode: 'hold' }
  ];
  if (action === 'rub') core.mind.intent(state, now, 'seek_touch', { duration: 17, style: 'gentle' });
  beginTimeline(
    { steps: seq, source: 'habit', planKind: 'intent', windowSec: seq.reduce((n, x) => n + x.seconds, 0) },
    now,
    { quietLog: true }
  );
  return true;
}
// Keep the model's first expression and join it to a local, interruptible
// response. An unanswered invitation leaves the toy down and settles.
function completeIntent(plan, now) {
  const { intent, quiet } = core.mind.senses(state, now);
  if (!intent) return plan;
  if (plan.attempt && !quiet && (!plan.attempt.bid || plan.planKind==='chat' ||
      core.mind.wish(state,now,core.lifeSummary(state,now),getEnv()))) return plan;
  const gesture = plan.steps.find((x) => !x.autoQuiet);
  const say = plan.steps[0]?.say || plan.say || '';
  const secondsLeft = Math.max(1, (intent.until - now) / 1000);
  const hold = (action, seconds) => ({ action, seconds, mode: 'hold' });
  const once = (action, seconds) => ({ action, seconds, mode: 'once' });
  let seq;
  if (quiet) {
    seq = [];
    if (
      gesture &&
      ['look', 'slow_blink', 'rub', 'head_tilt', 'listen', 'wink', 'yawn'].includes(gesture.action)
    )
      seq.push({ ...gesture, seconds: Math.min(4, gesture.seconds) });
    const pose = { british: 'sit', orange: 'loaf', american: 'sit' }[state.pet.breed] || 'lie';
    seq.push(hold(pose, Math.max(2, Math.min(180, secondsLeft - (seq[0]?.seconds || 0)))));
  } else if (['invite_play','seek_touch','offer_paw'].includes(intent.type)) {
    const info=core.lifeSummary(state,now);
    seq=core.mind.offerSteps(state,intent.type,info,gesture?.action);
    if ((plan.planKind!=='chat' && !core.mind.wish(state,now,info,getEnv())) ||
        !core.planAllowed(state,seq[1].action,now)) {
      seq=[hold('sit',Math.min(40,secondsLeft))];
      plan.say='';
      state.intent=null;
    }
  } else if (['greet', 'celebrate'].includes(intent.type)) {
    seq = [
      gesture || once({ seek_touch: 'rub', greet: 'come', celebrate: 'wave' }[intent.type], 3),
      hold('sit', Math.min(20, secondsLeft))
    ];
  }
  if (!seq) return plan;
  seq[0].say = state.intent ? say : '';
  delete plan.attempt;
  plan.steps = seq;
  plan.windowSec = seq.reduce((sum, step) => sum + step.seconds, 0);
  plan.nextThinkSeconds = plan.windowSec;
  return plan;
}
function followIntent(now) {
  const { intent, quiet } = core.mind.senses(state, now);
  if (!intent) return false;
  if (
    !quiet &&
    (envLocked || typingInfo.active || chatOpen || state.preferences?.quiet || intent.presented)
  ) {
    if (intent.presented && intent.type === 'invite_play') {
      startFiller(now, Math.min(23, (intent.until - now) / 1000), 'sit');
      return true;
    }
    return false;
  }
  const steps = [];
  if (
    !intent.presented &&
    intent.type === 'comfort_owner' &&
    ['siamese', 'golden'].includes(state.pet.breed)
  ) {
    steps.push({ action: 'rub', seconds: 3.2, mode: 'once' });
  }
  const plan = completeIntent({ steps, source: 'intent', planKind: 'intent' }, now);
  if (!plan.steps.length) return false;
  intent.presented = true;
  beginTimeline(plan, now, { quietLog: true });
  return true;
}
function beginGap(now) {
  if (!state || state.sleeping) return;
  if (awayFromPet() || requestJob?.phase === 'chat') {
    startFiller(now, 5, 'sit');
    return;
  }
  if (followIntent(now)) {
    pendingPlan = null;
    return;
  }
  if (!carePaused && !(state.intent?.until > now) && learnedRoutine(now)) return;
  if (envLocked || (typingInfo.active && core.mind.habits(state, now).company?.familiar)) {
    startFiller(now, 26, 'sit');
    return;
  }
  if (pendingPlan) {
    const p = pendingPlan;
    pendingPlan = null;
    beginTimeline(p, now);
    return;
  }
  if (requestJob?.phase === 'compact' && llmReady()) interruptBackground();
  if (llmBusy) {
    startFiller(now, FILLER_SEC);
    return;
  }
  if (llmReady() && llmBudgetOk() && !chatOpen && !typingInfo.active) {
    startFiller(now, FILLER_SEC + 3);
    runAutonomy('awake');
    return;
  }
  beginTimeline(makeLocalPlan(now), now);
}

function requestNextWindow(now) {
  if (
    !state || awayFromPet() ||
    state.sleeping ||
    pendingPlan ||
    llmBusy ||
    envLocked ||
    typingInfo.active ||
    chatOpen ||
    timeline?.planKind === 'intent' ||
    state.intent?.until > now
  )
    return;
  if (llmReady() && llmBudgetOk()) {
    runAutonomy('awake');
    return;
  }
  pendingPlan = makeLocalPlan(now);
  if (!timeline || now >= timeline.windowEnd) {
    const p = pendingPlan;
    pendingPlan = null;
    beginTimeline(p, now);
  }
}

function deliverPlan(plan, now) {
  now = now || Date.now();
  if (!state || !plan || !plan.steps || !plan.steps.length) return;
  if (state.sleeping) return;
  if (timeline && timeline.source === 'filler') {
    pendingPlan = null;
    beginTimeline(plan, now);
    return;
  }
  if (timeline && timeline.active && now < timeline.windowEnd - 250) {
    plan.queuedAt=now;
    pendingPlan = plan;
    return;
  }
  beginTimeline(plan, now);
}

function attendToFeedback(now){
  if(!llmReady()||state.sleeping||state.sick||state.doze||envLocked||carePaused||awayFromPet()||
    typingInfo.active||chatOpen||config.dockSide||state.preferences?.quiet||
    !win?.isVisible()||settingsWin?.isVisible()||wheelBase||dragPos||
    night(config.experience,now)||core.mind.meeting(state,now))return false;
  const active=timeline?.active;
  if(active&&active.endsAt>now&&
    (active.mode!=='hold'||active.directed||active.say||timeline.i<timeline.steps.length))return false;
  const next=agency.followUp(state,now);
  if(next){
    if(requestJob?.phase==='awake')interruptBackground();
    beginTimeline({source:'llm',planKind:'feedback',steps:[next],windowSec:next.seconds},now,{quietLog:true});
    return true;
  }
  const c=tempoFor(state);
  if(c.signal&&c.until<=now)c.signal='';
  if(!c.signal||now<c.due||pendingPlan||llmBusy||state.pendingOffer||
     now-state.lastAutoThink<Math.max(5500,serviceLatency*3)||!llmBudgetOk())return false;
  runAutonomy('awake',{feedback:true});
  return false;
}
function tickTimeline(now) {
  if (!state || state.sleeping) return;
  if(attendToFeedback(now))return;
  if(pendingPlan?.source==='llm'&&pendingPlan.queuedAt&&now-pendingPlan.queuedAt>R.staleAfter('awake'))
    pendingPlan=null;
  if (!timeline) {
    beginGap(now);
    return;
  }
  if (timeline.active && now >= timeline.active.endsAt) finishActiveStep(now);
  if (!timeline.active) {
    if (timeline.i < timeline.steps.length) {
      startCurrentStep(now);
    } else {
      timeline = null;
      if (pendingPlan) {
        const p = pendingPlan;
        pendingPlan = null;
        beginTimeline(p, now);
      } else beginGap(now);
      return;
    }
  }
  if (timeline && !pendingPlan && !llmBusy && now >= timeline.nextThinkAt &&
      !state.pendingOffer&&timeline.planKind!=='feedback')requestNextWindow(now);
}

function beginSleepTimeline(now, say, source) {
  clearTimeline();
  const durMs = 8 * 3600 * 1000;
  timeline = {
    steps: [],
    i: 0,
    active: {
      action: 'sleep',
      label: actionName('sleep'),
      seconds: 8 * 3600,
      mode: 'hold',
      say: say || '',
      startedAt: now,
      endsAt: now + durMs,
      source: source || 'system',
      emote: null,
      payloadDur: durMs
    },
    windowStart: now,
    windowEnd: now + durMs,
    nextThinkAt: now + durMs,
    source: source || 'system',
    planKind: 'sleep'
  };
  state.activity = 'sleep';
  state.activityUntil = now + durMs;
  state.behavior = {
    actionId: 'sleep',
    mode: 'hold',
    startedAt: now,
    endsAt: now + durMs,
    source: source || 'system'
  };
  emitAction({
    actionId: 'sleep',
    dur: durMs,
    mode: 'hold',
    hold: true,
    label: '睡觉',
    say: say || null,
    source: source || 'system',
    emote: null
  });
}

function clearTimeline() {
  timeline = null;
  pendingPlan = null;
}

function playImmediate(payload, opts) {
  opts = opts || {};
  if (!state || !payload || !payload.actionId) return;
  if (state.sleeping && payload.actionId !== 'wake') {
    emitAction(payload);
    return;
  }
  const now = Date.now();
  const steps = reactionSteps(state, payload, opts, now);
  const resting = core.resting(payload.actionId);
  const windowMs = steps.reduce((sum, s) => sum + s.seconds * 1000, 0);
  timeline = {
    steps,
    i: 0,
    active: null,
    windowStart: now,
    windowEnd: now + windowMs,
    nextThinkAt: now + Math.max(150, windowMs - 900),
    source: payload.source || opts.source || 'ui',
    planKind: resting ? 'quiet' : 'reaction',
    skipApply: opts.preApplied !== false,
    quietLog: true
  };
  pendingPlan = null;
  startCurrentStep(now);
}

function handleAutonomyResponse(kind, r, now, opts) {
  const plan = buildLLMPlanFromResponse(kind, r, now, opts?.windowSec||defaultWindowSec());
  if (
    opts?.reminder &&
    plan.steps.length &&
    !r.toolCalls.some((t) => parseToolCall(t).args?.silent === true)
  ) {
    const first = plan.steps[0];
    const shot = reminderShot(first.action);
    if (!shot || first.seconds > 6) {
      // A long hold keeps its own framing after the spoken reminder.
      const lead = {
        action: 'look',
        mode: 'once',
        shot: reminderShot('look'),
        seconds: 3.42,
        say: first.say || opts.reminder.say
      };
      first.say = '';
      plan.steps.unshift(lead);
      plan.windowSec += lead.seconds;
    } else {
      first.shot = shot;
      first.say ||= opts.reminder.say;
      if (first.seconds < 3.2) {
        plan.windowSec += 3.2 - first.seconds;
        first.seconds = 3.2;
      }
    }
  }
  if (opts?.reminder) { plan.reminder = true; delete plan.attempt; }
  if (opts && opts.immediate) beginTimeline(plan, Date.now());
  else deliverPlan(plan, Date.now());
  return {
    queued: plan.steps.length,
    steps: plan.steps.length,
    windowSec: plan.windowSec,
    nextThinkSeconds: plan.nextThinkSeconds,
    content: plan.say || '',
    errors: plan.errors || [],
    dropped: plan.dropped || 0,
    merged: plan.merged || 0,
    activeSteps: plan.activeSteps || 0,
    activeSec: plan.activeSec || 0,
    limits: plan.limits || null,
    planKind: kind
  };
}

function enactRoomPlan(room, plan, job, win, immediate = false) {
  const chat = room.kind === 'chat';
  const seconds = !chat && plan.requested > 0 ? thoughtWindow(state, Date.now(), plan.requested) : win;
  const result = worldMind.dispatch(desktopWorld, room, plan, {
    now: Date.now, state: () => state, seconds,
    available: () => !job.canceled && llmReady() && !envLocked && !awayFromPet() &&
      !state.sick && !state.doze && !state.preferences?.quiet && !night(config.experience) &&
      !(state.waking?.end > Date.now()) && (chat || (!typingInfo.active && !chatOpen)),
    start(next, arrived) {
      const now = Date.now();
      if (arrived || chat || immediate) {
        beginTimeline(next, now, { quietLog: chat || arrived, planEffects: chat });
        if (arrived) broadcastState();
        return !!timeline?.active && (!next.steps[0].say || !!timeline.active.say);
      }
      deliverPlan(next, now);
      return true;
    }
  });
  if (result.traveling) {
    // No poses during locomotion. An arrival or new interaction replaces
    // this stand-by. A blocked path can settle without another API call.
    clearTimeline();
    pendingPlan = { source: 'filler', planKind: 'gap', windowSec: 8,
      steps: [{ action: 'sit', seconds: 8, mode: 'hold', autoQuiet: true }] };
    if (!chat) stats().model++;
  }
  return result;
}

async function reviewWhileSleeping(now) {
  const owner=state,model=config.llm,minutes=config.sleepAutonomyMinutes;
  if(envLocked||carePaused||chatOpen||typingInfo.active||night(config.experience,now))return null;
  const ticket=memory.beginReview(owner,now,minutes,model.contextSize);
  if(!ticket)return null;
  const job=beginLlm('sleep');
  try{
    const r=await llmChatRaw(memory.reviewMessages(ticket),{kind:'sleep',maxTokens:320,temperature:.15});
    if(job.canceled||owner!==state||model!==config.llm||!llmReady()||minutes!==config.sleepAutonomyMinutes||
       envLocked||carePaused||chatOpen||typingInfo.active||awayFromPet()||night(config.experience,Date.now()))return null;
    const reviewed=memory.applyReview(owner,ticket,memory.parseReview(r.content),Date.now(),saveStateNow);
    return {kind:'sleep',reviewed};
  }catch{return null;}
  finally{endLlm(job);}
}
async function runAutonomy(kind, opts) {
  if(companionMode||awayFromPet())return null;
  kind = kind || 'awake';
  opts = opts || {};
  if (!state) return null;
  const now = Date.now();
  if (kind === 'awake' && desktopWorld?.busy && !opts.reminder) return null;
  if (kind !== 'sleep' && state.sleeping) return null;
  if (kind === 'sleep' && !state.sleeping) return null;
  if (llmBusy) return null;
  if (!llmReady() || !llmBudgetOk()) return null;
  if (kind==='sleep') return reviewWhileSleeping(now);
  const win = thoughtWindow(state,now);
  const owner = state;
  const lastOwnerAt = state.lastOwnerAt;
  const job = beginLlm(kind);
  state.lastAutoThink = now;
  try {
    const note=kind==='awake'&&!opts.feedback&&!opts.trigger&&!opts.reminder&&presenceInfo.surprisesReady&&
      !envLocked&&!typingInfo.active&&!chatOpen&&!settingsWin?.isVisible()&&!night(config.experience,now)&&
      !core.pendingOccasion(state,now)&&keeper.letterTurn(home,state,now,config.experience);
    if(note){
      const service=config.llm;
      const response=await llmChatRaw(note.messages,{kind,maxTokens:180,temperature:.84});
      if(owner!==state||job.canceled||service!==config.llm||!llmReady()||envLocked||carePaused||
          state.lastOwnerAt!==lastOwnerAt||awayFromPet()||
          typingInfo.active||chatOpen||night(config.experience))return {superseded:true};
      if(keeper.finishLetter(home,state,Date.now(),config.experience,note,response.content))scheduleSave();
      return {kind:'awake',steps:[]};
    }
    let trigger =
      kind === 'wake'
        ? '你刚刚睡醒。现在是你的思考时间，请为接下来约 ' +
          win +
          ' 秒安排动作时间线（plan_actions），也可以顺便说一句话。'
        : '到了思考时间：接下来约 ' +
            win +
            ' 秒由你安排。';
    if (kind === 'wake' && state.greetOnWake && !state.preferences?.quiet) {
      trigger += ' 主人刚刚解锁电脑回到你身边了，请顺便向主人打个招呼。';
      state.greetOnWake = false;
    }
    if (typeof opts.trigger === 'string' && opts.trigger.trim()) trigger = opts.trigger.trim();
    const clock=tempoFor(state);
    if(kind==='awake'&&clock.signal&&clock.until>now)
      trigger+=' '+clock.signal+'，最近共互动'+clock.count+'次。';
    clock.signal='';clock.last=state.lastOwnerAt;
    const gift=kind==='awake'&&!opts.reminder&&!night(config.experience,now)&&core.pendingOccasion(state,now);
    if(gift && config.llm.contextSize>=4096)
      trigger+=' 有一份未送出的节日或生日惊喜。看主人是否有空，可建议 occasionTiming 为 now 或 later（稍等一会儿），不要提前说破。';
    const room = desktopWorld.active && kind === 'awake' && !opts.reminder && !opts.trigger &&
      worldMind.request(desktopWorld, state, kind, config, now, {
        event: trigger, phase: roomPhase(kind, now), latency: serviceLatency, occasion: !!gift
      });
    const messages = await buildLLMMessages(kind, trigger, now, { windowSec: win, room });
    if (owner !== state || job.canceled) return { superseded: true };
    const r = await llmChatRaw(messages, {
      kind: kind,
      tools: room ? undefined : modelTools(kind),
      maxTokens: room ? room.maxTokens : context.responseLimit(kind,config.llm.contextSize),
      temperature: 0.85
    });
    if (owner !== state || state.sleeping || config.dockSide || awayFromPet() ||
        (opts.reminder && night(config.experience))) return { superseded: true };
    if (
      envLocked ||
      ((opts.trigger||opts.feedback) && (typingInfo.active || chatOpen)) ||
      (opts.feedback&&(settingsWin?.isVisible()||state.preferences?.quiet||timeline?.active?.mode==='once')) ||
      state.lastOwnerAt !== lastOwnerAt ||
      state.doze ||
      state.waking?.end > Date.now()
    )
      return { superseded: true };
    if (job.canceled || (room && (!worldMind.current(desktopWorld, room, state) || desktopWorld.busy)))
      return { superseded: true };
    const housePlan = room && worldMind.resolve(room, r.content, Date.now(), win, roomPhase(kind));
    if(gift){
      const proposed=(r.toolCalls||[]).map(parseToolCall).find(c=>c.name==='plan_actions'&&!c.badArgs);
      if(core.pendingOccasion(state,Date.now())?.id===gift.id)
        gifts.suggest(state,Date.now(),gift,housePlan?.occasionTiming || proposed?.args?.occasionTiming);
    }
    const out = room ? enactRoomPlan(room, housePlan, job, win, !!opts.feedback) : handleAutonomyResponse(kind, r, Date.now(), {
      windowSec:win,immediate: !!opts.trigger||!!opts.feedback,
      reminder: opts.reminder
    });
    state.justWoke = state.waking?.end > Date.now();
    state.lastAutoThink = Date.now();
    broadcastState();
    return out;
  } catch (e) {
    if (owner !== state || job.canceled) return { superseded: true };
    if (String(e).includes('预算') || String(e).includes('超限')) fallback('上下文预算');
    state.lastAutoThink = Date.now();
    if (state.lastOwnerAt !== lastOwnerAt || envLocked || state.doze || state.waking?.end > Date.now())
      return { superseded: true };
    if (!state.sleeping) {
      const lp = makeLocalPlan(Date.now());
      deliverPlan(lp, Date.now());
    }
    broadcastState();
    return { error: String((e && e.message) || e), fallback: true };
  } finally {
    endLlm(job);
    maybeAutoCompact();
  }
}

function reminderShot(id) {
  if (['look', 'sit', 'daze', 'meow', 'bark', 'head_tilt', 'listen', 'come'].includes(id))
    return core.personalityOf(state).id === 'tsundere' ? 'face' : 'tap';
  return ['rub', 'sniff', 'yawn', 'stretch', 'howl', 'slow_blink'].includes(id) ? 'face' : null;
}
function runNeedReflex(now) {
  if (!state || state.sleeping || night(config.experience)) return false;
  const need = core.needSpeech(state, now);
  if (!need) return false;
  const P = core.personalityOf(state);
  const B = core.getBreedBehavior(state.pet.breed);
  const pickMap = {
    clingy: ['rub', 'come', B.voice],
    tsundere: [B.voice, 'look', 'daze'],
    lively: ['come', 'look', B.voice],
    lazy: [B.voice, 'look', 'daze'],
    mischievous: [B.voice, 'look', 'come'],
    glutton: [B.voice, 'rub', 'sniff'],
    goofy: [B.voice, 'look', 'come']
  };
  const list = (pickMap[P.id] || [B.voice, 'rub', 'come']).filter(function (id) {
    return !desktopRoomBlock(id) && core.ACTIONS[id] && (!core.ACTIONS[id].cond || core.ACTIONS[id].cond(state));
  });
  const actionId = list[Math.floor(Math.random() * list.length)] || 'daze';
  const res = core.applyAction(state, actionId, now, { autonomy: true });
  if (!res.ok) return false;
  const txt =
    '主动表达' +
    (need.type === 'hungry' ? '饥饿' : '口渴') +
    (need.urgent ? '（很急）' : '') +
    '：' +
    actionName(actionId) +
    '（' +
    actionId +
    '），说：“' +
    need.say +
    '”';
  memAdd('action', txt, 1, { actionId: actionId, ok: true });
  markNudge(now);
  const emote = need.type === 'hungry' ? '🍖' : '💧';
  playImmediate(
    {
      actionId: actionId,
      shot: reminderShot(actionId),
      dur: Math.max(3390, res.dur),
      say: need.say,
      need: need.type,
      source: 'local',
      emote: emote
    },
    { preApplied: true }
  );
  broadcastState();
  return true;
}

// ---------- daily care reminders & owner-return greeting (local reflex + LLM trigger) ----------
function ownerPresenceEnv(now) {
  now = now || Date.now();
  const idleSec = desktopIdleSeconds();
  const locked = !!envLocked;
  const ownerActive = !locked && idleSec <= core.CARE.OWNER_IDLE_RESET_SEC;
  let activeSince = 0;
  if (ownerActive) {
    if (idleSec <= core.CARE.OWNER_IDLE_ACTIVE_SEC) {
      if (!ownerActivity.activeSince) ownerActivity.activeSince = now;
      activeSince = ownerActivity.activeSince;
    } else {
      ownerActivity.activeSince = 0;
    }
  } else {
    ownerActivity.activeSince = 0;
  }
  if (state && state.reminders) state.reminders.ownerActiveSince = activeSince;
  return { idleSec: idleSec, locked: locked, ownerActive: ownerActive, ownerActiveSince: activeSince };
}
function reminderActionFor(rem) {
  if (rem.type === 'tired' || rem.type === 'night') return 'yawn';
  if (rem.type === 'sedentary') return 'stretch';
  if (rem.type === 'drink') return 'come';
  if (rem.type === 'mealSlot' || rem.type === 'mealGap') {
    const P = core.personalityOf(state);
    return P.id === 'glutton' ? 'rub' : P.id === 'tsundere' ? 'look' : 'come';
  }
  return 'look';
}
function deliverLocalReminder(rem, now) {
  if (!state || state.sleeping || config.dockSide || night(config.experience)) return;
  now = now || Date.now();
  let actionId = rem.action || reminderActionFor(rem);
  const a = core.ACTIONS[actionId];
  if (!a || (a.cond && !a.cond(state)) || desktopRoomBlock(actionId)) actionId = 'look';
  const res = core.applyAction(state, actionId, now, { autonomy: true });
  memAdd('action', '主动关心提醒（' + rem.type + '）：' + rem.say, 1, { actionId: actionId, ok: !!res.ok });
  if (!res.ok) {
    emitAction({
      actionId: 'look',
      shot: 'tap',
      dur: 3410,
      say: rem.say,
      source: 'local',
      emote: rem.emote || null
    });
  } else {
    playImmediate(
      {
        actionId: actionId,
        shot: rem.action ? null : reminderShot(actionId),
        dur: Math.max(3470, res.dur),
        say: rem.say,
        source: 'local',
        emote: rem.emote || emoteFor(actionId)
      },
      { preApplied: true }
    );
  }
  broadcastState();
}
function deliverCareReminder(rem, now) {
  if (!state || state.sleeping) return;
  core.pushEvent(state, '主动关心：' + rem.say, now);
  memAdd('event', '主动关心（' + rem.type + '）：' + rem.say, 1);
  if (llmReady() && llmBudgetOk() && !llmBusy) {
    const owner = state;
    runAutonomy('awake', { trigger: rem.llm, reminder: rem })
      .catch(() => null)
      .then(function (r) {
        if (owner === state && (!r || r.error || r.fallback) && !envLocked && !typingInfo.active && !chatOpen)
          deliverLocalReminder(rem, now);
      });
    return;
  }
  deliverLocalReminder(rem, now);
}
function attentionFree(now, matchingTyping=false) {
  if (config.dockSide || companionMode) return false;
  const r = state.reminders;
  const muted = night(config.experience,now) ||
    state.sleeping ||
    state.doze ||
    state.waking?.end > now ||
    state.preferences?.quiet ||
    core.mind.senses(state, now).quiet ||
    (typingInfo.active&&!matchingTyping) ||
    chatOpen ||
    envLocked;
  return (
    !muted &&
    now - (r.lastNudge || 0) > 90000 + (r.skipped || 0) * 120000 &&
    now - (r.lastUnlockGreetAt || 0) > 15000
  );
}
function markNudge(now) {
  const r = state.reminders;
  const ignored = r.lastNudge && state.lastOwnerAt < r.lastNudge;
  r.skipped = ignored ? Math.min(3, (r.skipped || 0) + 1) : 0;
  r.lastNudge = now;
}
function dailyBrief(now, env = ownerPresenceEnv(now), data = weather.current(config.weather, now)) {
  if (night(config.experience,now)) return false;
  const hour = new Date(now).getHours(),
    day = core.mind.day(now);
  if (env.locked || !env.ownerActive || env.idleSec > 120 || hour < 6 || hour >= 23 || !attentionFree(now))
    return false;
  let rem=core.mind.appointmentStep(state,now);
  const appointment=rem;
  if (!rem && config.weather.briefing !== false && config.briefDay !== day) {
    rem = weather.brief(data, state.pet.breed, now);
    if (rem) {
      config.briefDay = day;
      saveConfig();
    }
  }
  if (!rem) return false;
  markNudge(now);
  deliverLocalReminder(rem, now);
  if(appointment)core.mind.markAppointment(state,appointment,now);
  return true;
}
function runCareReminders(now) {
  if (carePaused || !state || state.sleeping || night(config.experience)) return 0;
  const env = ownerPresenceEnv(now);
  if (env.locked || !env.ownerActive || !attentionFree(now)) return 0;
  const r = state.reminders;
  if (now - (r.lastNudge || 0) < (3 + 4 * (r.skipped || 0)) * 60000) return 0;
  const due = core.careReminders(state, now, { ...env, ownerBreaks: false });
  if (!due.length) return 0;
  const rem = due[0];
  if (due.length > 1) {
    const extra = '也休息一下吧。';
    rem.say += extra;
    rem.llm += ' 合并提醒：' + extra;
  }
  markNudge(now);
  deliverCareReminder(rem, now);
  return due.length;
}
function localGreeting(now) {
  if (night(config.experience)) return { say: '你回来啦～', actionId: 'look' };
  const hh = new Date(now).getHours();
  const P = core.personalityOf(state);
  if (hh >= 6 && hh < 11 && core.mind.habits(state, now).highfive?.familiar)
    return { say: '早安！碰个爪吧。', actionId: 'flex_paw' };
  if (hh >= 5 && hh < 11)
    return {
      say: P.id === 'tsundere' ? '…早啊，今天也来了。' : '早安主人～新的一天一起加油！',
      actionId: 'stretch'
    };
  if (hh >= 11 && hh < 14) return { say: '主人回来啦～吃午饭了吗？', actionId: 'come' };
  if (hh >= 14 && hh < 18) return { say: '主人回来啦～想你了！', actionId: 'rub' };
  if (hh >= 18 && hh < 23) return { say: '主人回来啦～辛苦啦！', actionId: 'come' };
  return { say: '这么晚还在呀…早点休息哦～', actionId: 'look' };
}
function deliverLocalGreeting(now) {
  if (!state || state.sleeping || config.dockSide) return;
  const g = localGreeting(now);
  let actionId = g.actionId;
  const a = core.ACTIONS[actionId];
  if (!a || (a.cond && !a.cond(state))) actionId = 'come';
  if (desktopRoomBlock(actionId)) actionId = 'look';
  const res = core.applyAction(state, actionId, now, { autonomy: true });
  memAdd('action', '主人回来时主动问候：“' + g.say + '”', 1, { actionId: actionId, ok: !!res.ok });
  playImmediate(
    {
      actionId: res.ok ? actionId : 'idle',
      dur: res.ok ? (actionId === 'flex_paw' ? 6400 : res.dur) : 1800,
      say: g.say,
      source: 'local',
      emote: '👋'
    },
    { preApplied: true }
  );
  broadcastState();
}
function ownerGreetLLMTrigger(now) {
  const d = new Date(now);
  const hh = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  return (
    '主人刚刚解锁电脑回来了（现在 ' +
    hh +
    '）。你很高兴，请用 plan_actions 安排一个欢迎/亲近的动作（如过来、蹭蹭、伸懒腰、叫一声，保持简短自然），并用 say 说一句符合时间和性格的简短问候。'
  );
}
function handleOwnerReturn(source) {
  const now = Date.now();
  envLocked = false;
  desk.reset();
  if (!state || config.dockSide || !config.experience.systemEvents) return;
  core.pushEvent(state, source === 'resume' ? '主人回到了电脑前' : '主人解锁了电脑，回到电脑前了', now);
  memAdd('event', source === 'resume' ? '主人回到了电脑前' : '主人解锁了电脑，回到电脑前了', 2);
  if (state.sleeping) {
    state.greetOnWake = !state.preferences?.quiet;
    broadcastState();
    return;
  }
  if (state.waking?.end > now || state.preferences?.quiet || core.mind.senses(state, now).quiet) return;
  const R = state.reminders || (state.reminders = {});
  // One welcome is enough. A birthday or holiday can be the greeting.
  if(!SMOKE && core.pendingOccasion(state,now))return;
  if (now - (R.lastUnlockGreetAt || 0) < core.CARE.UNLOCK_GREET_COOLDOWN_MS) {
    broadcastState();
    return;
  }
  R.lastUnlockGreetAt = now;
  ownerActivity.activeSince = now;
  R.ownerActiveSince = now;
  if (llmReady() && llmBudgetOk() && !llmBusy) {
    const owner = state;
    runAutonomy('awake', { trigger: ownerGreetLLMTrigger(now) })
      .catch(() => null)
      .then(function (r) {
        if (owner === state && !envLocked && !awayFromPet() && (!r || r.error || r.fallback)) deliverLocalGreeting(now);
      });
  } else {
    deliverLocalGreeting(now);
  }
  broadcastState();
}

async function handleChat(text) {
  const now = Date.now();
  text = String(text || '')
    .trim()
    .slice(0, 300);
  if (!text) return { reply: '', action: null, state: state };
  const owner = state;
  const host = interactionHost();
  let priority = false;
  const takeTurn = (signal = 'chat') => {
    desktopWorld.cancel();
    agency.observe(state, signal, now);
    priority = interruptBackground(true);
  };
  if (!host.inWorld) takeTurn();
  let attempted = false;
  const localText=require('../shared/platform').commandText(text);
  const understood = require('../shared/interaction').readCommand(state, localText, now, host, dialogue.read);
  host.beginCommand = signal => {
    if (host.inWorld) takeTurn(signal);
    memAdd('chat_user', text, 3);
    core.noteInteraction(state, now);
    core.recordCare(state, 'chat', now);
  };
  const request = understood.cmd || (understood.response || understood.converse ? null : parseCommand(localText));
  const directReply = command(state, localText, understood, request, host, now);
  if (directReply?.refused && directReply.changed === false) return directReply;
  credit(keeper.chat(request,directReply),now);
  if (directReply) return directReply;

  if (
    !understood.strict &&
    !state.sleeping &&
    llmReady() &&
    (llmBudgetOk() || (priority && llmCalls.length < 120)) &&
    !llmBusy
  ) {
    // A reply may arrive after a different command for this same companion.
    const roomSerial = desktopWorld.serial;
    const superseded = () => job.canceled || owner !== state || state.lastOwnerAt !== now ||
      desktopWorld.serial !== roomSerial;
    attempted = true;
    const job = beginLlm('chat');
    // Do not wait motionless, or allow an old autonomous step to start while
    // the model is listening. A touch can still end this response instantly.
    const listen = core.mind.senses(state, now).quiet ? 'slow_blink' : 'listen';
    if (!desktopWorld.busy) playImmediate({ actionId: listen, dur: 2100, source: 'chat' }, { preApplied: true });
    broadcastState();
    let handled = false;
    try {
      const win = defaultWindowSec();
      const room = desktopWorld.active && worldMind.request(desktopWorld, state, 'chat', config, now, {
        text, phase: roomPhase('chat', now), latency: serviceLatency
      });
      const messages = await buildLLMMessages('chat', '主人在聊天框对你说：“' + text + '”。', now, {
        windowSec: win, room
      });
      if (superseded()) return { reply: '', action: null, state };
      const r = await llmChatRaw(messages, {
        kind: 'chat',
        tools: room ? undefined : modelTools('chat'),
        maxTokens: room ? room.maxTokens : context.responseLimit('chat',config.llm.contextSize),
        temperature: 0.85
      });
      if (superseded()) return { reply: '', action: null, state };
      if (room) {
        if (!worldMind.current(desktopWorld, room, state)) return { reply: '', action: null, state };
        const plan = worldMind.resolve(room, r.content, Date.now(), win, roomPhase('chat'));
        const result = enactRoomPlan(room, plan, job, win);
        if (result.superseded) return { reply: '', action: null, state };
        if (plan.reply) memAdd('chat_pet', plan.reply, 3);
        stats().model++;
        broadcastState();
        return { reply: plan.reply, action: result.action, notice: result.notice, state };
      }
      const ids = chatActionIds();
      const calls = (r.toolCalls || []).map(parseToolCall);
      interpretIntent(calls, Date.now());
      const silent = calls.some((c) => c.name === 'do_action' && c.args?.silent === true);
      const content = silent ? '' : dialogue.petLine(r.content, state.pet.breed);
      const rawSteps = [];
      let lastAction = null;
      let sayFromCall = '';
      for (const c of calls) {
        if (c.badArgs) {
          memAdd(
            'tool',
            toolRecordText('do_action', c.action || '(参数错误)', '', {
              ok: false,
              say: '参数不是合法 JSON'
            }),
            2,
            { ok: false }
          );
          continue;
        }
        if (c.name && c.name !== 'do_action') {
          memAdd('tool', '调用 ' + c.name + ' → 失败：未知工具', 2, { ok: false });
          continue;
        }
        const act = c.action;
        if (silent) c.say = '';
        else c.say = dialogue.petLine(c.say, state.pet.breed);
        if (['feed', 'water', 'bathe', 'heal', 'play', 'tease', 'pat', 'pet'].includes(act) && !request)
          continue;
        if (!act || ids.indexOf(act) === -1 || !core.ACTIONS[act]) {
          memAdd(
            'tool',
            toolRecordText('do_action', act || '(空)', c.say || '', { ok: false, say: '动作不在允许列表' }),
            2,
            { ok: false }
          );
          continue;
        }
        const args = c.args && typeof c.args === 'object' ? c.args : {};
        rawSteps.push({
          action: act,
          seconds: args.seconds,
          mode: args.mode,
          say: c.say || '',
          repeat: args.repeat
        });
        if (c.say) sayFromCall = c.say;
      }
      let reply;
      if (rawSteps.length) {
        const n = core.normalizePlanSteps(rawSteps, {
          state,
          now: Date.now(),
          breed: state.pet.breed,
          windowSec: win,
          adaptive:true,maxSteps: R.profile(config.llm).maxSteps,
          filterBreed: false
        });
        const steps = n.steps || [];
        if (steps.length) {
          const plan = finalizePlan(steps, { windowSec: win, source: 'llm', planKind: 'chat' });
          agency.arrange(plan, calls);
          const kept = plan.steps.filter((s) => !s.autoQuiet);
          lastAction = kept.at(-1)?.action || null;
          if (silent) for (const step of plan.steps) step.say = '';
          reply = silent
            ? ''
            : content || kept.find((s) => s.say)?.say || (lastAction && localReplyFor(lastAction)) || '唔…';
          plan.steps[0].say = reply;
          completeIntent(plan, Date.now());
          if (reply) memAdd('chat_pet', reply, 3);
          beginTimeline(plan, Date.now(), { planEffects: true, quietLog: true });
          handled = true;
        }
      }
      if (!handled && silent && state.intent?.until > Date.now()) {
        reply = '';
        lastAction = 'slow_blink';
        playImmediate({ actionId: lastAction, dur: 2000, source: 'llm' }, { preApplied: true });
        handled = true;
      }
      if (!handled && (content || sayFromCall)) {
        // A rejected tool call cannot be replayed as an immediate action.
        reply = content || sayFromCall;
        lastAction = null;
        memAdd('chat_pet', reply, 3);
        const actionId=understood.response?.[0] || 'idle';
        const dur=core.ACTIONS[actionId]?.daily ? core.ACTIONS[actionId].dur : 3000;
        playImmediate(
          { actionId, dur, say: reply, source: 'llm', emote: '💬' },
          { preApplied: true }
        );
        handled = true;
      }
      if (!handled) fallback('无有效回应');
      if (handled) {
        stats().model++;
        broadcastState();
        return { reply, action: lastAction, state };
      }
    } catch (e) {
      if (superseded()) return { reply: '', action: null, state };
      if (String(e).includes('预算') || String(e).includes('超限')) fallback('上下文预算');
      // fall through to local
    } finally {
      endLlm(job);
      maybeAutoCompact();
    }
  }

  stats().local++;
  if (!attempted && !understood.strict && !state.sleeping && llmReady() && (llmBusy || !llmBudgetOk()))
    fallback(llmBusy ? '模型忙' : '请求间隔/额度');
  llmStatus.lastSource = llmReady() && !understood.strict ? 'local(回退)' : 'local';
  llmStatus.lastAt = Date.now();
  notifyLlm();
  return localAnswer(state, localText, understood, interactionHost(), now, () => {
    const current = weather.current(config.weather, now);
    return current && weather.brief(current, state.pet.breed, now);
  });
}

function interactionHost() {
  return {
    active: timeline?.active, bumpCounter, memAdd, playImmediate, emitAction, beginSleepTimeline,
    inWorld: desktopWorld.active, worldBusy: desktopWorld.busy,
    broadcastState, interruptBackground, roomBlock: desktopRoomBlock
  };
}
function handleInteract(id, part) {
  const host = interactionHost();
  host.beginInteraction = () => desktopWorld.cancel();
  const res = interact(state, id, part, host);
  if (res.refused && res.changed === false) return res;
  agency.interacted(state, id, part, res, Date.now());
  if(res?.ok&&['pet','pat','play','tease','hide_box','pom','duck'].includes(id))
    noteContact(state,Date.now(),res.touch?.style==='highfive'?'highfive':id);
  credit(keeper.interaction(id,res));
  return res;
}

// ---------- scheduler ----------
function updateRoom() {
  const data = weather.current(config.weather);
  state.roomC = core.mind.room(config.roomMode, config.roomTemp, data?.tempC);
}
// Only the life clock owns drowsiness. Active user interactions always finish
// before a ritual takes over, and a changed owner event invalidates prefetch.
function lifeTick(now) {
  // Navigation and the owner's play session must finish before dozing off.
  if (carePaused || state.sleeping || desktopWorld.busy) return false;
  const wasWaking = !!state.waking,
    wasDozing = !!state.doze;
  const direct =
    timeline?.planKind === 'reaction' ||
    (timeline?.planKind === 'chat' && !timeline.steps[timeline.i - 1]?.autoQuiet);
  const engaged =
    !!(direct && timeline.active?.endsAt > now && timeline.source !== 'ritual') ||
    requestJob?.phase === 'chat';
  const need =
    core.shouldSleep(state, now) ||
    (!core.protectedAwake(state, now) &&
      (state.napUntil > now ||
        (new Date(now).getHours() >= 23 && now - state.awakeSince > 3600000 && state.stats.energy < 90)));
  if (!need && !wasWaking && !wasDozing) return false;
  let say = '';
  const reminders = state.reminders;
  if (
    need &&
    !night(config.experience,now) &&
    !engaged &&
    !wasWaking &&
    !wasDozing &&
    attentionFree(now) &&
    now - state.awakeSince >= core.CARE.TIRED_AWAKE_HOURS * 3600000 &&
    now - reminders.lastTiredAskAt > core.CARE.TIRED_REMIND_COOLDOWN_MIN * 60000 &&
    ownerPresenceEnv(now).ownerActive
  ) {
    say = '哈啊……陪我一起歇一会儿吧。';
    reminders.lastTiredAskAt = now;
    markNudge(now);
  }
  const motion = core.mind.ritual(state, now, need, Math.random, engaged);
  const action = desktopRoomBlock(motion) ? 'slow_blink' : motion;
  if (action === 'sleep') {
    const res = core.applyAction(state, 'sleep', now, { silent: true, autonomy: true });
    if (res.ok) {
      state.napUntil = 0;
      state.lastAutoThink = now;
      memAdd('event', state.pet.name + '太困了，自己睡着了', 3, { actionId: 'sleep', ok: true });
      beginSleepTimeline(now, null, 'system');
      broadcastState();
      return true;
    }
    state.doze = null;
  } else if (action && !engaged) {
    const res = core.applyAction(state, action, now, { autonomy: true, plan: true });
    if (res.ok)
      playImmediate(
        {
          actionId: action,
          say,
          dur: action === 'daze' ? 6000 : res.dur,
          source: 'ritual',
          mode: action === 'daze' ? 'hold' : 'once'
        },
        { pace: true }
      );
    broadcastState();
  }
  if (!state.waking && !state.doze) {
    if (!engaged && (timeline?.source === 'ritual' || timeline?.source === 'filler')) clearTimeline();
    if (
      wasWaking &&
      state.afterNap > now &&
      !engaged &&
      !typingInfo.active &&
      !envLocked &&
      !desktopRoomBlock('invite') &&
      core.planAllowed(state, 'invite', now)
    ) {
      state.afterNap = 0;
      core.mind.intent(state, now, 'invite_play', { duration: 35 });
      core.applyAction(state, 'invite', now, { autonomy: true, plan: true });
      playImmediate({ actionId: 'invite', dur: 6400, source: 'ritual' });
    } else if (
      wasWaking &&
      !engaged &&
      !envLocked &&
      !chatOpen &&
      !typingInfo.active &&
      !core.mind.senses(state, now).quiet &&
      llmReady() &&
      llmBudgetOk() &&
      !llmBusy
    ) {
      startFiller(now, 8, 'sit');
      runAutonomy('wake');
    }
    broadcastState();
    return false;
  }
  if (
    !action &&
    !engaged &&
    (!timeline?.active || timeline.active.endsAt <= now) &&
    !core.resting(timeline?.active?.action)
  ) {
    startFiller(now, 10, 'daze');
  }
  return true;
}
let nextShower=0;
function schedulerTick() {
  if (state) core.visit(state);
  if (!state) return;
  const now = Date.now();
  if(desktopWorld.active&&!envLocked&&!quitting&&(now>=nextShower||nextShower>now+30000)){
    nextShower=now+30000;
    if(require('../shared/garden').shower(config,now,desktopWorld.data.garden,desktopWorld.data)){
      scheduleSave();
      sendToRenderer('pet:world',{type:'rain',serial:desktopWorld.serial,garden:desktopWorld.data.garden});
    }
  }
  if(!SMOKE&&app.isPackaged&&!envLocked&&!quitting)updater?.tick();
  if(!SMOKE&&meetingNow(now)&&!envLocked&&petWindowVisible())return;
  const absent = envLocked || presenceInfo.away || !petWindowVisible();
  const info = core.careTick(state, now, require('../shared/homes').climate(
    desktopWorld.data, state.pet.breed, desktopWorld.active, weather.current(config.weather,now)?.tempC),absent);
  const env = ownerPresenceEnv(now);
  const message = breakClock.tick(now, !!(env.ownerActiveSince && win?.isVisible() && !carePaused), config.experience);
  if (message) deliverBreak(message);
  if (state.heat && now - state.heat.at > 240000) state.heat = null;
  if (state.intent && state.intent.until <= now) state.intent = null;
  if (!absent && !carePaused && core.maybePoop(state, now)) {
    core.pushEvent(state, (state.pet.name || core.NAMES[state.pet.breed]) + '在角落里拉便便了', now);
    memAdd(
      'event',
      (state.pet.name || core.NAMES[state.pet.breed]) + '上午拉便便了，留下一坨便便等主人铲（超过一天不铲会影响健康）',
      2,
      { actionId: 'scoop', ok: true }
    );
  }
  if (info.becameSick) {
    core.pushEvent(state, state.pet.name + '生病了', now);
    memAdd('event', (state.pet.name || core.NAMES[state.pet.breed]) + '生病了，身体不舒服', 3);
    if (!config.dockSide && !night(config.experience,now)) playImmediate(
      { actionId: 'daze', dur: 3200, say: '呜…身体有点不舒服…', source: 'system' },
      { preApplied: false }
    );
  } else if (info.recovered) {
    core.pushEvent(state, state.pet.name + '康复了', now);
    memAdd('event', (state.pet.name || core.NAMES[state.pet.breed]) + '康复了', 3);
    if (!config.dockSide && !night(config.experience,now)) playImmediate(
      { actionId: 'hop', dur: 1600, say: '我好像好起来啦！', source: 'system' },
      { preApplied: false }
    );
  }
  if (state.sleeping && state.stats.energy >= 97 && now - state.sleepSince > 60000 && !state.waitToWake) {
    const res = core.applyAction(state, 'wake', now, { silent: true, natural: true });
    memAdd('event', (state.pet.name || core.NAMES[state.pet.breed]) + '睡饱醒来了', 3, { actionId: 'wake', ok: true });
    const wokeGreet = !!state.greetOnWake && !state.preferences?.quiet;
    state.greetOnWake = false;
    if (!config.dockSide) playImmediate(
      {
        actionId: 'wake',
        dur: res.dur || 2600,
        say:
          envLocked || typingInfo.active || state.preferences?.quiet
            ? ''
            : wokeGreet
              ? '唔……你回来啦。'
              : '哈啊……睡得好香。',
        source: 'system',
        emote: '☀️'
      },
      { preApplied: true }
    );
  }
  if (!state.sleeping && state.activityUntil && now > state.activityUntil + 500) {
    state.activity = 'idle';
    state.activityUntil = 0;
  }
  maybeWeatherTick(now);
  broadcastState();
}

function fastTick() {
  if (!state) return;
  const now = Date.now();
  try {
    fastTickInner(now);
  } catch (e) {
    if (SMOKE) smokeLogs.push({ level: 9, message: 'fastTick error: ' + ((e && e.stack) || e) });
  }
}
// Desktop signals can only replace a quiet gap. They never start a model
// request, post a notification or preempt an interaction.
function respondToDesk(now) {
  if(desktopWorld.active)return false;
  const blocked = !config.experience.systemEvents || SMOKE || carePaused || envLocked ||
    !petWindowVisible() || state.sleeping || state.preferences?.quiet || night(config.experience,now);
  if (blocked) {
    desk.reset();
    return false;
  }
  if (now < desk.sampleAt) return false;
  desk.sampleAt=now+1000;
  const {idleSec}=ownerPresenceEnv(now);
  desk.observe(now,idleSec,typingInfo.active);
  if (!desk.pending) return false;
  const busy = llmBusy || pendingPlan || !attentionFree(now) || idleSec>90 ||
    settingsWin?.isVisible() || wheelBase || dragPos || timeline?.active?.say ||
    ['reaction','chat','intent'].includes(timeline?.planKind) ||
    (timeline?.active && timeline.i<timeline.steps.length);
  const steps=desk.take(now,state,{busy});
  if (!steps) return false;
  const allowed=steps.filter(s=>core.planAllowed(state,s.action,now));
  if (!allowed.length) return false;
  beginTimeline({steps:allowed,source:'ambient',planKind:'intent',
    windowSec:allowed.reduce((n,s)=>n+s.seconds,0)},now,{quietLog:true});
  return true;
}

function presentGift(now) {
  if(!presenceInfo.surprisesReady || envLocked || carePaused || !petWindowVisible() ||
    settingsWin?.isVisible() || dragPos || wheelBase || chatOpen || typingInfo.active ||
    state.pendingOffer || state.intent || llmBusy || state.preferences?.quiet ||
    now-state.lastOwnerAt<5500 || night(config.experience,now) || core.mind.senses(state,now).quiet)return false;
  const active=timeline?.active;
  if(active?.endsAt>now && (active.directed||active.touch||active.say||active.mode==='once'||
      ['reaction','intent','feedback'].includes(timeline.planKind)))return false;
  const due=core.pendingOccasion(state,now);
  if(!due&&!parkedHome&&!guestVisit){
    const souvenir=keeper.deliver(home,state,now,config.experience.souvenirs,saveStateNow);
    if(souvenir){
      sendToRenderer('pet:progress',{progress:keeper.summary(home,now),souvenir,
        breed:state.pet.breed,season:home.album.gifts.at(-1).season});
      return true;
    }
  }
  if(!gifts.ready(state,now,due))return false;
  const greeting=core.celebrate(state,now);
  if(!greeting)return false;
  playImmediate(greeting);
  saveStateNow();
  broadcastState();
  return true;
}
function fastTickInner(now) {
  // An overnight welcome must not be replaced by the first bedtime yawn.
  // Do not consume reminders or start another plan until the greeting ends.
  if(meetingNow(now))return;
  if(state?.pendingOffer){
    const unavailable=!!(config.dockSide||envLocked||typingInfo.active||!petWindowVisible()||settingsWin?.isVisible()||awayFromPet());
    if(unavailable)agency.observe(state,'quiet',now);
    core.mind.resolveOffer(state,now,null,unavailable);
  }
  if (!state || config.dockSide || now < handoffUntil) return;
  if(!envLocked&&!carePaused&&!parkedHome&&!guestVisit&&petWindowVisible()&&!awayFromPet()&&
      keeper.meet(home,state,now))scheduleSave();
  core.mind.pruneAppointments(state,now);
  if (state.sleeping) {
    if (!timeline || !timeline.active || timeline.active.action !== 'sleep')
      beginSleepTimeline(now, '', 'system');
    if (
      !envLocked &&
      !state.preferences?.quiet &&
      !chatOpen &&
      !typingInfo.active &&
      !llmBusy &&
      llmReady() &&
      llmBudgetOk() &&
      config.sleepAutonomyMinutes>0
    ) {
      runAutonomy('sleep');
    }
    return;
  }
  if (timeline?.active?.action === 'sleep') clearTimeline();
  if (lifeTick(now)) return;
  if(companionMode||desktopWorld.busy){
    // Keep hunger, sleep, reminders and manual care running during a visit.
    // Only unsolicited planning gives way to the shared activity.
    if(timeline?.active&&timeline.active.endsAt<=now)clearTimeline();
    return;
  }
  if(awayFromPet()){
    // Finish an ongoing interaction, including settling back onto a cushion.
    // A background window is not a reason to freeze the animal mid-motion.
    tickTimeline(now);
    return;
  }
  if(presentGift(now))return;
  if (respondToDesk(now)) return;
  tickTimeline(now);
  // Let a direct interaction finish before replacing it with another request.
  if (
    (timeline?.planKind === 'reaction' || timeline?.planKind === 'intent' || requestJob?.phase === 'chat') &&
    timeline?.active?.endsAt > now
  )
    return;
  if (now - state.lastOwnerAt < 5500 || envLocked || carePaused) return;
  if (!attentionFree(now)) return;
  if (dailyBrief(now)) return;
  // Ordinary requests can wait for a nap-like rest to finish. Severe
  // hunger or thirst can still interrupt; don't consume other reminders.
  const current = timeline?.active;
  if (current && core.resting(current.action) && current.endsAt - now > 550) {
    if (Math.min(state.stats.fullness, state.stats.hydration) < 20) runNeedReflex(now);
    return;
  }
  if (!runNeedReflex(now)) runCareReminders(now);
}

// ---------- IPC ----------
function setupIpc() {
  ipcMain.handle('qpet:world',(e,op,args)=>{
    if(!win||win.isDestroyed()||e.sender!==win.webContents||e.senderFrame!==e.sender.mainFrame||quitting)return false;
    if(args?.serial!==undefined&&args.serial!==desktopWorld.serial)return false;
    if(op==='open'||op==='close')return setWorld(op==='open');
    if(op==='snapshot')return desktopWorld.snapshot();
    if(envLocked&&op!=='report')return false;
    if(op==='minimize'||op==='move'){
      if(!desktopWorld.active||args?.serial!==desktopWorld.serial)return false;
      if(op==='move')return moveWorld(args);
      win.minimize();
      return true;
    }
    const hadWreath=desktopWorld.data.garden.stock.wreath;
    const result=desktopWorld.command(op,args);
    if(desktopWorld.data.garden.stock.wreath!==hadWreath)sendToRenderer('pet:config',publicConfig());
    return result;
  });
  updater=require('./updates').installUpdater({app,shell,ipcMain,dialog,version:APP_VERSION,
    refresh:()=>{if(!quitting)refreshTrayMenu();},
    panel:()=>settingsWin,locked:()=>envLocked||quitting,
    record:config.releaseNotice,save:entry=>{config.releaseNotice=entry;saveConfig();},
    translate:text=>translate(text,config.experience.language),
    backup:()=>saveStateNow()&&petStore().write('state.json.pre-update',{...state,companions:otherPets,keeper:home,dwelling:desktopWorld.data})});
  ipcMain.handle('qpet:photo',async(e,jpeg)=>{
    if(!win||win.isDestroyed()||e.sender!==win.webContents||e.senderFrame!==e.sender.mainFrame||
      !desktopWorld.active||envLocked||quitting||typeof jpeg!=='string'||jpeg.length>12*1024*1024)return false;
    const bytes=Buffer.from(jpeg,'base64');
    if(bytes.length<16||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||
       bytes.at(-2)!==255||bytes.at(-1)!==217)return false;
    const folder=path.join(app.getPath('pictures'),'QPet');
    const name=path.join(folder,'QPet-'+Date.now()+'-'+require('crypto').randomUUID().slice(0,8)+'.jpg');
    let file;
    try{
      await fs.promises.mkdir(folder,{recursive:true});
      file=await fs.promises.open(name,'wx');
      await file.writeFile(bytes);
      await file.close();
      return true;
    }catch{
      if(file){
        await file.close().catch(()=>{});
        await fs.promises.unlink(name).catch(()=>{});
      }
      return false;
    }
  });
  ipcMain.handle('qpet:backup',async(e,password)=>{
    if(adminDisk || e.sender!==settingsWin?.webContents || typeof password!=='string') return false;
    const choice=await dialog.showSaveDialog(settingsWin,{
      title:'导出小窝备份', defaultPath:'QPet-'+todayStr()+'.json',
      filters:[{name:'QPet',extensions:['json']}]
    });
    if(adminDisk || choice.canceled || !choice.filePath) return false;
    const location=path.relative(dataDir(),path.resolve(choice.filePath));
    if(!location.startsWith('..'+path.sep)&&!path.isAbsolute(location))
      throw Error('请选择存档目录以外的位置');
    const text=await require('../shared/archive').pack({state,companions:otherPets,config:{...config,...desktopWorld.data},keeper:home},password);
    require('./disk').atomic(choice.filePath,text);
    return true;
  });
  ipcMain.handle('qpet:expandWheel', (e, point) =>
    e.sender === win?.webContents ? expandWheel(point) : null
  );
  ipcMain.on('qpet:restoreWheel', (e) => {
    if (e.sender === win?.webContents) restoreWheel();
  });
  ipcMain.handle('qpet:bootstrap', function () {
    updateRoom();
    return {
      state: state,
      config: publicConfig(),
      breeds: core.BREEDS,
      companions: companions(),
      keeper:keeper.summary(home),
      tools: core.toolsForBreed(state.pet.breed),
      interactive: core.INTERACTIVE_LIST,
      personalities: Object.keys(core.PERSONALITIES).map(function (id) {
        return { id: id, name: core.PERSONALITIES[id].name, desc: core.PERSONALITIES[id].desc };
      }),
      safeStorage: disk.secure,
      llmStatus: currentLlmStatus(),
      plan: currentPlanSnapshot(),
      typing: typingInfo,
      presence: presenceInfo
    };
  });

  ipcMain.handle('qpet:inbox',async (event,edit)=>{
    if(!edit&&settingsShown&&event.sender===settingsWin?.webContents)await settingsShown;
    if(envLocked||!state||event.senderFrame!==event.sender.mainFrame)return null;
    const prefs=event.sender===settingsWin?.webContents&&settingsWin.isVisible();
    if(!prefs&&(event.sender!==win?.webContents||edit?.op!=='count'))return null;
    const reply=keeper.inbox(home,require('../shared/garden'),desktopWorld.data.garden,edit,saveStateNow);
    if(edit&&reply.result==='ok'){
      if(desktopWorld.active)sendToRenderer('pet:world',{type:'rain',serial:desktopWorld.serial,garden:desktopWorld.data.garden});
      broadcastState();
    }
    return reply;
  });
  ipcMain.handle('qpet:album',(event,edit)=>{
    if(event.sender!==settingsWin?.webContents||event.senderFrame!==event.sender.mainFrame||
        !settingsWin.isVisible()||envLocked||!state)return null;
    if(edit&&!keeper.keep(home,edit,saveStateNow))return null;
    return keeper.journal(home);
  });
  ipcMain.handle('qpet:notebook',async (event,edit)=>{
    if(!edit&&settingsShown&&event.sender===settingsWin?.webContents)await settingsShown;
    if(event.sender!==settingsWin?.webContents||event.senderFrame!==event.sender.mainFrame||
        !settingsWin.isVisible()||envLocked||!state)return null;
    const now=Date.now(),day=core.mind.day(now);
    ensureMemory();
    if(edit){
      if(!memory.revise(state,edit,now,day,()=>saveStateNow()))return null;
      interruptBackground(true);
      broadcastState();
    }
    return memory.notebook(state,day);
  });
  ipcMain.handle('qpet:authorizeRouter', async (event,mode)=>{
    const owner=settingsWin;
    if(!owner||event.sender!==owner.webContents||event.senderFrame!==event.sender.mainFrame)return null;
    if(mode==='cancel'){routerSession?.abort();return null;}
    if(routerSession||!owner.isVisible()||envLocked||
        (readSecretField('llm')&&mode!=='replace'))return null;
    const ticket=routerSession=new AbortController();
    try{
      const key=await require('./routerAuth').authorize({
        open:target=>shell.openExternal(target),language:config.experience.language,signal:ticket.signal
      });
      if(!key||ticket.signal.aborted||owner!==settingsWin||!owner.isVisible()||envLocked)return null;
      interruptBackground(true);
      clearConnection();
      writeSecretField('llm',key);
      config.llm={...config.llm,...modelProtocol.free,enabled:true,configured:true,freeOnly:true,effort:'auto'};
      saveConfig();
      sendToRenderer('pet:config',publicConfig());
      notifyLlm();
      return publicConfig();
    }catch{return null;}
    finally{if(routerSession===ticket)routerSession=null;}
  });
  ipcMain.handle('qpet:saveConfig', function (e, patch) {
    patch = patch || {};
    if (patch.llm) {
      routerSession?.abort();
      const llm={...config.llm,...patch.llm};
      const url=String(llm.baseUrl||'').trim();
      if(llm.enabled||url&&url!==config.llm.baseUrl){
        let dest;
        try{dest=new URL(url);}catch{}
        if(!dest||!['https:','http:'].includes(dest.protocol)||dest.username||dest.password||dest.hash||dest.search||url.length>300)
          throw Error('请检查服务地址');
      }
      if(llm.enabled&&!String(llm.model||'').trim())throw Error('请填写模型名');
      const moved=url.replace(/\/+$/,'')!==String(config.llm.baseUrl||'').replace(/\/+$/,'');
      if(config.llm.freeOnly&&typeof patch.modelKey!=='string'&&
         (moved||llm.model!==modelProtocol.free.model||modelProtocol.protocol(llm)!=='openai'))
        throw Error('授权的免费连接只能使用免费路由，更换服务请另填密钥');
      if(moved&&readSecretField('llm')&&typeof patch.modelKey!=='string')
        throw Error('更改服务地址时，请重新输入密钥或勾选清除密钥');
      if(typeof patch.modelKey==='string'){
        interruptBackground(true);
        clearConnection();
        writeSecretField('llm',patch.modelKey);
        config.llm.freeOnly=false;
      }
      if(llm.enabled||moved||llm.model!==config.llm.model||config.llm.enabled||patch.modelKey)
        config.llm.configured=true;
    }
    config.worldClock=require('../shared/seasons').changeTime(config,
      desktopWorld.active&&e.sender===win?.webContents?patch.restUntil:null,Date.now(),e.sender===win?.webContents?patch.firstSummer:undefined);
    config.experience = preferences(config.experience, patch.experience);
    if (!config.experience.systemEvents) desk.reset();
    if (config.dockSide && !config.experience.snap) setDock(null);
    if (patch.experience) refreshTrayMenu();
    if (patch.llm) {
      if (
        ['enabled', 'baseUrl', 'model','protocol','resonance','effort'].some(
          (k) => patch.llm[k] !== undefined && patch.llm[k] !== config.llm[k]
        )
      ) {
        interruptBackground(true);
        clearConnection();
      }
      if (patch.llm.protocol!==undefined) config.llm.protocol=modelProtocol.protocol(patch.llm);
      if (typeof patch.llm.baseUrl === 'string') config.llm.baseUrl = patch.llm.baseUrl.trim().slice(0, 300);
      if (Number.isFinite(patch.llm.contextSize))
        config.llm.contextSize = Math.max(2048, Math.min(128000, Math.round(patch.llm.contextSize)));
      if (typeof patch.llm.model === 'string') config.llm.model = patch.llm.model.trim().slice(0, 120);
      if (typeof patch.llm.enabled === 'boolean') config.llm.enabled = patch.llm.enabled;
      if (patch.llm.resonance!==undefined) config.llm.resonance=R.profile(patch.llm).id;
      if (patch.llm.effort!==undefined) config.llm.effort=R.effort(patch.llm);
    }
    if (patch.autonomySeconds !== undefined) {
      const s = Number(patch.autonomySeconds);
      if (Number.isFinite(s)) config.autonomySeconds = Math.max(15, Math.min(600, Math.round(s)));
    }
    if (patch.autonomyMinutes !== undefined) {
      const m = Number(patch.autonomyMinutes);
      if (Number.isFinite(m)) config.autonomySeconds = Math.max(15, Math.min(600, Math.round(m * 60)));
    }
    if (patch.sleepAutonomyMinutes !== undefined) {
      const m = Number(patch.sleepAutonomyMinutes);
      if (Number.isFinite(m)) config.sleepAutonomyMinutes = Math.max(0, Math.min(480, Math.round(m)));
    }
    if (['auto', 'cool', 'warm', 'normal', 'custom'].includes(patch.roomMode))
      config.roomMode = patch.roomMode;
    if (Number.isFinite(patch.roomTemp)) config.roomTemp = Math.min(36, Math.max(10, patch.roomTemp));
    if (['auto', 'always', 'off'].includes(patch.bedding)) config.bedding = patch.bedding;
    if (patch.weather && typeof patch.weather === 'object') {
      const w = patch.weather;
      const cw = config.weather;
      if (typeof w.briefing === 'boolean') cw.briefing = w.briefing;
      if (typeof w.enabled === 'boolean') cw.enabled = w.enabled;
      if (w.mode === 'open-meteo' || w.mode === 'custom') cw.mode = w.mode;
      if (w.refreshMinutes !== undefined && Number.isFinite(Number(w.refreshMinutes)))
        cw.refreshMinutes = Math.max(5, Math.min(240, Math.round(Number(w.refreshMinutes))));
      if (w.manual && typeof w.manual === 'object') {
        if (typeof w.manual.condition === 'string')
          cw.manual.condition = w.manual.condition.trim().slice(0, 20) || '晴';
        if (w.manual.tempC !== undefined) {
          const t = w.manual.tempC == null || w.manual.tempC === '' ? NaN : Number(w.manual.tempC);
          cw.manual.tempC = Number.isFinite(t) ? Math.round(t * 10) / 10 : null;
        }
      }
      if (w.openMeteo && typeof w.openMeteo === 'object') {
        if (typeof w.openMeteo.city === 'string') cw.openMeteo.city = w.openMeteo.city.trim().slice(0, 60);
        if (w.openMeteo.lat !== undefined) {
          const v = Number(w.openMeteo.lat);
          cw.openMeteo.lat =
            w.openMeteo.lat === null || w.openMeteo.lat === '' || !Number.isFinite(v) ? null : v;
        }
        if (w.openMeteo.lon !== undefined) {
          const v = Number(w.openMeteo.lon);
          cw.openMeteo.lon =
            w.openMeteo.lon === null || w.openMeteo.lon === '' || !Number.isFinite(v) ? null : v;
        }
      }
      if (w.custom && typeof w.custom === 'object') {
        if (typeof w.custom.url === 'string') cw.custom.url = w.custom.url.trim().slice(0, 400);
      }
      delete cw.custom.apiKey;
    }
    if (
      typeof patch.petSize === 'string' &&
      Object.hasOwn(SIZES, patch.petSize) &&
      config.petSize !== patch.petSize
    ) {
      config.petSize = patch.petSize;
      reflowPet();
    }
    if (typeof patch.shortcuts === 'boolean' && patch.shortcuts !== config.shortcuts) {
      config.shortcuts = patch.shortcuts;
      shortcuts.enable(!SMOKE && config.shortcuts,config.debug.unlocked);
      refreshTrayMenu();
    }
    if ((config.debug.unlocked||SMOKE) && patch.debug && typeof patch.debug === 'object') {
      const d = patch.debug;
      for (const k of ['enabled', 'action', 'expression', 'state', 'camera']) {
        if (typeof d[k] === 'boolean') config.debug[k] = d[k];
      }
      syncDebugWindow();
      if (config.debug.unlocked) refreshTrayMenu();
    }
    if (patch.alwaysOnTop !== undefined) setAlwaysOnTop(!!patch.alwaysOnTop);
    if (patch.clickThrough !== undefined) setClickThrough(!!patch.clickThrough);
    saveConfig();
    if (patch.weather) {
      if(require('../shared/seasons').zone(config.weather)!==config.yard?.zone)delete config.yard;
      currentWeatherRequest = null; weather.reset();
    }
    updateRoom();
    broadcastState();
    if (patch.weather && config.weather.enabled) {
      weatherLastTry = Date.now();
      if (!patch.refreshSeparately) refreshWeather(true);
    }
    sendToRenderer('pet:config', publicConfig());
    notifyLlm();
    return publicConfig();
  });

  ipcMain.handle('qpet:setTool', function (e, id) {
    return setCurrentTool(id);
  });
  ipcMain.handle('qpet:introduced', (e,breed)=>{
    if(e.sender!==win?.webContents||breed!==state?.pet.breed||!state.arrival)return false;
    const pending=state.arrival;
    meetingUntil=Date.now()+90000;
    delete state.arrival;
    if(saveStateNow())return true;
    state.arrival=pending;
    return false;
  });
  ipcMain.handle('qpet:markHintSeen', function () {
    meetingUntil=0;
    config.hintGestureSeen = true;
    saveConfig();
    return publicConfig();
  });
  ipcMain.handle('qpet:learn',(e,step)=>e.sender===win?.webContents&&!envLocked&&
    keeper.learn(home,step,saveStateNow,state?.pet?.breed));
  ipcMain.handle('qpet:guide', (e,chapter) => {
    if (!win || envLocked) return;
    showExistingPet();
    if(settingsWin?.isVisible())settingsWin.close();
    sendToRenderer('pet:ui',typeof chapter==='string'?{type:'replay',chapter}:'guide');
  });

  ipcMain.handle('qpet:setApiKey', function (e, key) {
    routerSession?.abort();
    interruptBackground(true);
    clearConnection();
    writeSecretField('llm', key);
    const pc = publicConfig();
    sendToRenderer('pet:config', pc);
    notifyLlm();
    return pc;
  });
  ipcMain.handle('qpet:setWeatherApiKey', function (e, key) {
    writeSecretField('weather', key);
    const pc = publicConfig();
    sendToRenderer('pet:config', pc);
    return pc;
  });
  ipcMain.handle('qpet:weatherCredit', (event, target) => {
    if (event.sender!==settingsWin?.webContents || !settingsWin.isVisible()) return;
    return shell.openExternal(target==='license' ? 'https://creativecommons.org/licenses/by/4.0/'
      : 'https://open-meteo.com/');
  });
  ipcMain.handle('qpet:providerPage',async (event,id,page)=>{
    if(event.sender!==settingsWin?.webContents||event.senderFrame!==event.sender.mainFrame||
      !settingsWin.isVisible()||envLocked||typeof id!=='string'||!['keys','guide','quota','login'].includes(page))return false;
    const pages=require('../shared/providerPages');
    const url=Object.hasOwn(pages,id)&&pages[id][page];
    if(!url)return false;
    await shell.openExternal(url);
    return true;
  });
  let locating;
  ipcMain.handle('qpet:locate', async (event) => {
    if (event.sender !== settingsWin?.webContents || event.senderFrame !== event.sender.mainFrame ||
        !settingsWin?.isVisible() || envLocked || locating) return null;
    try {
      locating = require('./locate').locate(app);
      return await locating;
    } catch { return null; } finally { locating = null; }
  });
  ipcMain.handle('qpet:weatherRefresh', async function () {
    const status = await refreshWeather(true);
    const pc = publicConfig();
    sendToRenderer('pet:config', pc);
    return { config: pc, status: status };
  });

  ipcMain.handle('qpet:adoptSlot', (e,info)=>{
    if(![win?.webContents,settingsWin?.webContents].includes(e.sender)||e.senderFrame!==e.sender.mainFrame)return false;
    const next=keeper.reserve(home,info);
    if(!next)return false;
    const id=info.breed;
    const name=typeof info.name==='string'?info.name.trim().slice(0,16):'';
    const petState=core.createState(id,name||core.NAMES[id]),now=Date.now();
    petState.arrival='friend';
    core.pushEvent(petState,petState.pet.name+'和你见面啦',now);
    const entry={pausedAt:now,petState};
    // Persist the slot and its new companion atomically before switching.
    // Failed writes, duplicate clicks and changed slot indices leave no binding.
    if(!petStore().write('state.json',{...state,keeper:next,companions:{...otherPets,[id]:entry},dwelling:desktopWorld.data}))return false;
    home=next;
    otherPets[id]=entry;
    const oldName=state.pet.name;
    selectCompanion(id);
    memAdd('event',state.pet.name+'来到了桌面，和'+oldName+'打了个招呼',3);
    publishCompanion(true,false);
    if(win&&!win.isDestroyed()){
      if(config.dockSide)setDock(null);
      if(win.isMinimized())win.restore();
      if(!win.isVisible())win.showInactive();
    }
    return state;
  });
  ipcMain.handle('qpet:updatePet', function (e, info) {
    info = info || {};
    if(info.breed!==undefined&&(typeof info.breed!=='string'||!home.slots.includes(info.breed)))return false;
    const oldName = state.pet.name;
    const changed = info.breed !== state.pet.breed && core.BREEDS.some((b) => b.id === info.breed);
    if(changed&&!Object.hasOwn(otherPets,info.breed))return false;
    const previous=changed?{state,otherPets,dwelling:desktopWorld.data}:null;
    if(changed){
      state=structuredClone(state);
      otherPets={...otherPets,[info.breed]:structuredClone(otherPets[info.breed])};
      desktopWorld.data={...desktopWorld.data,household:structuredClone(desktopWorld.data.household)};
      selectCompanion(info.breed);
    }
    core.personalize(state,info);
    if (typeof info.name === 'string' && info.name.trim()) state.pet.name = info.name.trim().slice(0, 16);
    if (changed) memAdd('event', state.pet.name + '来到了桌面，和' + oldName + '打了个招呼', 3);
    else if (oldName !== state.pet.name) memAdd('event', '主人给我取名「' + state.pet.name + '」', 3);
    // In the test home a new rig is ready for scrubbing immediately.
    if(!publishCompanion(changed&&!adminDisk,changed&&!!adminDisk,previous))return false;
    return state;
  });

  ipcMain.handle('qpet:interact', function (e, id, part) {
    return handleInteract(id, part);
  });
  ipcMain.handle('qpet:invite',(e,id)=>{
    if(e.sender!==win?.webContents||config.dockSide||!state||guestVisit)return null;
    const visit=visits.invite(state,otherPets,id);
    if(!visit)return null;
    interruptBackground();
    clearTimeline();
    companionMode='visit';
    guestVisit=visit;
    visit.token=++visitSequence;
    return {view:visit.view,plan:visit.plan,token:visit.token};
  });
  ipcMain.on('qpet:visit',(e,token,op,game)=>{
    const v=guestVisit;
    if(e.sender!==win?.webContents||!v||token!==v.token||state!==v.host)return;
    if(op==='ready'&&!v.ready){
      v.ready=Date.now();
      sharedPlan(v);
    }
    if(op==='memory'&&v.ready&&Date.now()-v.ready>3500&&visits.finish(v,game)){
      credit('together');
      broadcastState();scheduleSave();
    }
    if(op==='end'){
      if(requestJob?.phase==='visit')interruptBackground();
      guestVisit=null;companionMode='';
    }
  });
  ipcMain.on('qpet:visitor',(e,breed,id,outcome)=>{
    if(e.sender!==win?.webContents||guestVisit)return;
    agency.rememberVisitor(state,breed,id,outcome,Date.now());
  });
  ipcMain.on('qpet:audition',(e,on)=>{
    if(e.sender===settingsWin?.webContents)sendToRenderer('pet:ui',{type:'audition',on:!!on});
  });
  ipcMain.on('qpet:companionMode',(e,mode)=>{
    if(e.sender!==win?.webContents)return;
    if(guestVisit)return;
    if(mode==='cursor-end'){
      if(companionMode==='cursor')companionMode='';
      return;
    }
    if(mode==='cursor'){
      if(!companionMode&&!llmBusy&&!state.sleeping&&!timeline?.active?.directed)companionMode=mode;
      return;
    }
    companionMode=mode==='purr'?mode:'';
    if(companionMode){
      interruptBackground(true);
      if(!state.sleeping)clearTimeline();
    }
  });
  ipcMain.handle('qpet:considerCall',e=>e.sender===win?.webContents&&desktopWorld.active?'come':null);
  ipcMain.on('qpet:chatOpen', function (e, open) {
    if (e.sender !== win?.webContents) return;
    chatOpen = !!open;
    if (chatOpen) typingWatcherTick(false);
  });
  ipcMain.handle('qpet:chat', async function (e, text) {
    return await handleChat(text);
  });

  ipcMain.on('qpet:debug', function (e, text) {
    if (e.sender !== win?.webContents || !debugWin?.isVisible() || typeof text !== 'string') return;
    debugWin.webContents.send('debug:text', text.slice(0, 2048));
  });
  ipcMain.on('qpet:first-frame', event => {
    if(event.sender===win?.webContents&&!SMOKE&&app.isPackaged)setTimeout(()=>updater?.tick(),3500).unref();
    if (process.platform !== 'win32' || event.sender !== win?.webContents || config.dockSide || quitting) return;
    // ready-to-show may present a transparent frame before WebGL is ready.
    // Repaint the first actual pet frame without taking keyboard focus.
    win.showInactive();
    if (config.alwaysOnTop&&!desktopWorld.active) win.moveTop();
    win.webContents.invalidate();
  });
  ipcMain.on('qpet:hover', function (e, interactive) {
    if (!win || desktopWorld.active || !config.clickThrough || config.dockSide) return;
    if (!platform.passthrough) return;
    win.setIgnoreMouseEvents(!interactive, { forward: true });
  });
  ipcMain.handle('qpet:setClickThrough', function (e, enabled) {
    setClickThrough(!!enabled);
    return config.clickThrough;
  });
  ipcMain.handle('qpet:testLlm',async (event,probe)=>{
    if(event.sender!==settingsWin?.webContents||!llmReady())return {ok:false,error:'请先启用并填写模型'};
    if(llmBusy||!llmBudgetOk())return {ok:false,error:'当前正在请求或已达次数限制，请稍后再试'};
    const job=beginLlm('test');
    try{
      const start=Date.now();
      const result=await llmChatRaw(probe===true?R.probeMessages():[{role:'user',content:'只回答 OK'}],{kind:'test',maxTokens:64,timeoutMs:15000});
      return !job.canceled&&probe===true?R.probeResult(result.content,Date.now()-start):{ok:!job.canceled};
    }catch{return {ok:false,error:llmStatus.lastError||'连接已取消'};}
    finally{endLlm(job);}
  });
  ipcMain.handle('qpet:usage',()=>usageLedger.report(config.llm.model));
  ipcMain.handle('qpet:tapVersion',(event)=>{
    if(event.sender!==settingsWin?.webContents || !versionTap())return false;
    config.debug.unlocked=true;
    saveConfig();
    shortcuts.enable(!SMOKE&&config.shortcuts!==false,true);
    refreshTrayMenu();
    const cfg=publicConfig();
    sendToRenderer('pet:config',cfg);
    event.sender.send('pet:config',cfg);
    return true;
  });
  ipcMain.handle('qpet:testHome',async(event,op,password)=>{
    const allowed=()=>!resetting&&!quitting&&!envLocked&&!!win&&!!settingsWin&&!settingsWin.isDestroyed()&&
      event.sender===settingsWin.webContents && event.senderFrame===event.sender.mainFrame &&
      config.debug.unlocked && (op==='enter'?!adminDisk:!!adminDisk);
    if(!allowed())return {ok:false,reason:'denied'};
    try {
      if(op!=='enter'&&op!=='leave'){
        if(!adminHold(op,event.sender)||!settingsWin.isVisible())return {ok:false,reason:'denied'};
        if(op==='arm-clear'||op==='arm-reset')return {ok:true};
        if(op==='cancel')return {ok:true};
        if(op==='reset'){
          if(!switchTestHome(false))return {ok:false,reason:'storage'};
          planErase(dataDir(),app.getPath('userData'),false)();
          return {ok:true};
        }
        if(op!=='clear')return {ok:false,reason:'denied'};
        const owner=adminDisk;
        await updater?.cancel();
        const browser=event.sender.session;
        await Promise.all([browser.clearCache(),browser.clearStorageData()]);
        if(!allowed()||adminDisk!==owner)return {ok:false,reason:'denied'};
        const erase=planErase(dataDir(),app.getPath('userData'),true);
        interruptBackground(true);
        // No await between the last saved record and process exit. The old
        // process must never flush a still-live pet back into the new home.
        resetting=true;
        clearTimeout(saveTimer);
        clearTimeout(compactTimer);
        try{erase();}catch(error){resetting=false;throw error;}
        sessionKeys.clear();
        quitting=true;
        app.relaunch();
        app.exit(0);
        return {ok:true};
      }
      adminHold('cancel');
      if(op==='enter') {
        const result=await verifyAdmin(password);
        if(!result.ok)return result;
        if(!allowed())return {ok:false,reason:'denied'};
      }
      if(switchTestHome(op==='enter'))return {ok:true};
    } catch { /* The password must never enter logs or a renderer error. */ }
    return {ok:false,reason:'storage'};
  });
  ipcMain.handle('qpet:preview',(event,input)=>{
    if(event.sender!==settingsWin?.webContents || !config.debug.unlocked||envLocked||!win)return;
    const items=labTools.clips(core,state.pet.breed);
    if(input?.op==='list')return items;
    const cmd=labTools.previewControl(input,items);
    if(!cmd)return;
    if(cmd.op==='play'){
      if(config.dockSide)setDock(null);
      if(!win.isVisible())win.showInactive();
    }
    sendToRenderer('pet:preview',cmd);
    return true;
  });
  ipcMain.handle('qpet:openSettings', function (event,tab) {
    openSettingsWindow(['brain','profile','inbox','newmail'].includes(tab)?tab:undefined);
  });
  ipcMain.handle('qpet:closeSettings', function () {
    if (settingsWin && !settingsWin.isDestroyed()) settingsWin.close();
  });

  ipcMain.on('qpet:dragStart', function (e, silhouette) {
    dragMoved = false;
    if (!win || desktopWorld.active || wheelBase || config.dockSide) {
      dragPos = null;
      return;
    }
    const b = win.getBounds();
    dragPos = { ...b, side: null, silhouette };
  });
  ipcMain.on('qpet:dragMove', function (e, d) {
    if (!win || !dragPos || !d) return;
    if (!dragMoved) {
      dragMoved = true;
      bumpCounter('drags');
    }
    if (![d.dx, d.dy].every(Number.isFinite)) return;
    const { width, height } = dragPos;
    const raw = { x: Math.round(dragPos.x+d.dx), y: Math.round(dragPos.y+d.dy), width, height };
    const display = screen.getDisplayMatching(raw);
    const area = display.workArea;
    const side = config.experience.snap && nearestEdge(raw, display.bounds, false, d.dx, d.dy,{
      from:dragPos.silhouette?.from, to:dragPos.silhouette?.to,
      cursor:dragPos.silhouette ? screen.getCursorScreenPoint() : null,
      neighbours:screen.getAllDisplays().filter(other=>other.id!==display.id).map(other=>other.bounds)
    });
    if (side !== dragPos.side) {
      dragPos.side = side;
      sendToRenderer('pet:ui', {type:'edge-ready', side});
    }
    const pos = petBounds(config.petSize, {...area,x:display.bounds.x,width:display.bounds.width},raw,.67);
    win.setPosition(pos.x, pos.y);
  });
  ipcMain.on('qpet:dragEnd', function (e, cancelled) {
    const moved = dragPos && dragMoved;
    const side = !cancelled && dragPos?.side;
    if (dragPos?.side) sendToRenderer('pet:ui',{type:'edge-ready',side:null});
    dragPos = null;
    dragMoved = false;
    if (moved && win) {
      if (side && config.experience.snap) return setDock(side);
      reflowPet();
      saveConfig();
      sendToRenderer('pet:config',publicConfig());
    }
  });

  ipcMain.handle('qpet:state', function () {
    return state;
  });
  ipcMain.handle('qpet:hide', function () {
    minimizePet();
  });
  ipcMain.handle('qpet:undock', () => setDock(null));
  ipcMain.handle('qpet:quit', function () {
    app.quit();
  });
  ipcMain.handle('qpet:log', function (e, msg) {
    console.log('[renderer]', msg);
  });
}

// ---------- boot ----------
function applyDecayOnBoot() {
  if (!state) return;
  core.visit(state);
  const now = Date.now();
  ensureMemory();
  if (!state.counters || state.counters.date !== todayStr())
    state.counters = { date: todayStr(), drags: 0, pats: 0 };
  core.careTick(state, now, null, true);
  if (state.sleeping && state.stats.energy >= 97 && now - state.sleepSince > 60000 && !state.waitToWake) {
    core.applyAction(state, 'wake', now, { silent: true, natural: true });
    state.activity = 'idle';
    memory.addItem(
      state.memory,
      { kind: 'event', text: (state.pet.name || core.NAMES[state.pet.breed]) + '睡饱醒来了', importance: 3 },
      now
    );
  }
  state.activity = state.sleeping ? 'sleep' : 'idle';
  state.justWoke = state.waking?.end > Date.now();
  state.behavior = null;
  if (state.reminders) state.reminders.ownerActiveSince = 0;
  ownerActivity.activeSince = 0;
  clearTimeline();
  saveStateNow();
}

let welcomeWin = null;
let justAdopted=false;
function chooseFirstCompanion() {
  const area = screen.getPrimaryDisplay().workArea;
  const width = Math.min(area.width, 884),
    height = Math.min(area.height, width<650 ? 674 : 570);
  const panel = new BrowserWindow({
    title: 'QPet · 初次见面',
    width,
    height,
    show: false,
    frame: true,
    useContentSize: true,
    autoHideMenuBar: true,
    resizable: true,
    minimizable: true,
    maximizable: true,
    fullscreenable: false,
    backgroundColor: '#faf8f2',
    webPreferences: {
      preload: path.join(APP_ROOT, 'preload', 'welcome.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  panel.setMenuBarVisibility(false);
  // Ask for the full album as content, then account for the current OS
  // frame (including DPI) on displays shorter than the ideal window.
  const outer=panel.getBounds(),page=panel.getContentBounds();
  const fitW=Math.min(outer.width,area.width),fitH=Math.min(outer.height,area.height);
  panel.setMinimumSize(Math.min(fitW,640+outer.width-page.width),Math.min(fitH,460+outer.height-page.height));
  if(fitW<outer.width||fitH<outer.height){
    panel.setBounds({width:fitW,height:fitH,x:area.x+Math.floor((area.width-fitW)/2),y:area.y+Math.floor((area.height-fitH)/2)});
  }
  welcomeWin = panel;
  let backupText,imported;
  const archive=require('../shared/archive');
  const info=()=>({name:imported.state.pet.name,count:1+Object.keys(imported.companions).length});
  ipcMain.handle('qpet:import',async(e,action,password)=>{
    if (welcomeWin!==panel || e.sender!==panel.webContents) return false;
    if(action==='cancel') { imported=backupText=null; return; }
    if(action==='choose') {
      imported=backupText=null;
      const result=await dialog.showOpenDialog(panel,{title:'选择小窝备份',properties:['openFile'],
        filters:[{name:'QPet',extensions:['json']}]});
      if(result.canceled || welcomeWin!==panel) return false;
      try {
        const file=result.filePaths[0];
        if(fs.statSync(file).size>4*1024*1024)return null;
        backupText=fs.readFileSync(file,'utf8');
        if(archive.locked(backupText))return {locked:true};
        imported=await archive.unpack(backupText);
        return info();
      } catch { return null; }
    }
    if(action==='unlock' && backupText) {
      try {
        const text=backupText;
        const verified=await archive.unpack(text,password);
        if(text!==backupText) return false;
        imported=verified;
        return info();
      } catch { return false; }
    }
    if(action==='restore' && imported && !fs.existsSync(filePath('state.json')) && !fs.existsSync(filePath('state.json.bak'))) {
      const previous=state,oldHome=home,oldWorld=desktopWorld.data;
      desktopWorld.load(imported.config,imported.state.pet.breed);
      state=imported.state;
      home=imported.keeper;
      Object.assign(otherPets,imported.companions);
      ensureMemory();
      if(!saveStateNow()) {
        state=previous;home=oldHome;
        desktopWorld.load(oldWorld);
        for(const id of Object.keys(otherPets)) delete otherPets[id];
        return false;
      }
      Object.assign(config,imported.config,{experience:preferences(imported.config.experience),
        worldClock:require('../shared/seasons').checkpoint(imported.config.worldClock,Date.now(),true)});
      delete config.habitat;delete config.otherHabitat;delete config.household;delete config.garden;
      config.weather=deepWeather(DEFAULT_CONFIG.weather,{enabled:false});
      saveConfig();
      welcomeWin=null;
      startCompanion();
      panel.close();
      return true;
    }
    return false;
  });
  panel.once('ready-to-show', () => {
    if (welcomeWin === panel) panel.show();
  });
  panel.once('closed', () => {
    ipcMain.removeHandler('qpet:adopt');
    ipcMain.removeHandler('qpet:import');
    if (welcomeWin === panel) {
      welcomeWin = null;
      app.quit();
    }
  });
  ipcMain.handle('qpet:adopt', (e, info) => {
    if (
      welcomeWin !== panel ||
      e.sender !== panel.webContents || info?.confirmed!==true ||
      fs.existsSync(filePath('state.json')) || fs.existsSync(filePath('state.json.bak')) ||
      !core.BREEDS.some((b) => b.id === info?.breed)
    )
      return false;
    const name = typeof info.name === 'string' ? info.name.trim().slice(0, 16) : '';
    config.experience=preferences(config.experience,{language:info.language,followSystem:info.followSystem===true});
    state = core.createState(info.breed, name);
    state.arrival='first';
    require('../shared/homes').select(desktopWorld.data,info.breed);
    home=keeper.open(undefined,state);
    ensureMemory();
    if (!core.toolAllowedForBreed(config.tool, state.pet.breed)) config.tool = 'hand';
    core.pushEvent(state, state.pet.name + '来到了桌面', Date.now());
    if(!saveStateNow())return false;
    saveConfig();
    justAdopted=true;
    welcomeWin = null;
    startCompanion();
    panel.close();
    return true;
  });
  panel.loadURL('app://qpet/renderer/welcome.html');
}
app.setName('QPet');
function showExistingPet() {
  if (quitting || !state) return;
  if (!welcomeWin && !win) createWindow();
  if (win && config.dockSide) setDock(null);
  const main = welcomeWin || win;
  if (main.isMinimized()) main.restore();
  main.show();
  main.focus();
}
// The test harness redirects userData to its own temporary profile, so the
// same per-profile lock is safe during smoke tests.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', showExistingPet);
  app.on('before-quit', event => {
    // A normal audible exit leaves time for the Web Audio ramp.
    if(!quitting && win && !win.isDestroyed() && !win.webContents.isDestroyed() &&
       !win.webContents.isCrashed() && win.webContents.isCurrentlyAudible() && !envLocked && !SMOKE){
      event.preventDefault();
      sendToRenderer('pet:ui','fade-out');
      setTimeout(()=>app.quit(),845);
    }
    quitting=true;
  });
  app.whenReady().then(function () {
    if (process.platform === 'win32') app.setAppUserModelId('com.qpet.desktop');
    // Both windows import Three.js before they can bind any controls.
    const three = path.join(APP_ROOT, 'node_modules', 'three', 'build', 'three.module.min.js');
    if (!fs.existsSync(three)) {
      const fix = app.isPackaged
        ? '请重新安装或完整解压 QPet。'
        : '请在项目根目录运行 npm install 后重新启动。';
      dialog.showErrorBox('QPet 无法启动', `缺少 Three.js 渲染组件。\n${fix}`);
      app.quit();
      return;
    }
    let first;
    try { first = loadStore(); }
    catch (err) {
      const reason = ['LOCKED','NEWER'].includes(err.code) ? err.message :
        '存档或配置读取失败，请检查文件和备份。为避免丢失进度，已停止启动。';
      dialog.showErrorBox('QPet · 已保留原存档',reason+'\n'+dataDir());
      app.quit();
      return;
    }
    registerAppProtocol();
    if (first) chooseFirstCompanion();
    else startCompanion();
  });
  app.on('window-all-closed', function () {
    if (!tray && !quitting) app.quit();
  });
  app.on('activate',()=>{
    if(state&&process.platform==='darwin'){
      if(!tray||tray.isDestroyed())createTray();
      else tray.setImage(currentTrayImage());
    }
    showExistingPet();
  });
}
function startCompanion() {
  app.on('browser-window-focus', () => typingWatcherTick(false));
  createWindow();
  for (const event of ['display-metrics-changed', 'display-added', 'display-removed']) {
    screen.on(event, reflowPet);
  }
  createTray();
  shortcuts.enable(!SMOKE && config.shortcuts !== false,config.debug.unlocked);
  setupIpc();
  applyDecayOnBoot();
  try {
    powerMonitor.on('lock-screen', () => pausePresence('lock'));
    powerMonitor.on('unlock-screen', () => presenceGate.resume('unlock'));
    powerMonitor.on('suspend', () => pausePresence('suspend'));
    powerMonitor.on('resume', () => presenceGate.resume('resume'));
  } catch (e) {}
  if (config.weather.enabled) refreshWeather(true);
  const stopObserving=observeDesktop({powerMonitor,screen,nativeTheme},id=>{
    if (config.experience.systemEvents && !envLocked && !config.dockSide && petWindowVisible())
      desk.signal(id,Date.now());
  });
  app.once('before-quit',stopObserving);
  if(!SMOKE)app.once('before-quit',require('./playback').observePlayback(app,
    ()=>!quitting && config.experience.systemEvents && config.experience.listenAlong && !envLocked && !config.dockSide && petWindowVisible(),
    active=>sendToRenderer('pet:ui',{type:'playback',active})));
  scheduler = setInterval(schedulerTick, 10000);
  fastTimer = setInterval(fastTick, 500);
  typingTimer = setInterval(function () {
    try {
      typingWatcherTick(false);
    } catch (e) {}
    try {
      presenceWatcherTick(false);
    } catch (e) {}
  }, 200);
  // fast dedicated poll for Windows tray hover so enter/leave feels instant
  if (process.platform === 'win32') trayHoverInterval = setInterval(function () {
    try {
      trayHoverTick();
    } catch (e) {}
  }, 60);
  app.on('before-quit', function () {
    shortcuts.stop();
    clearTimeout(edgeTimer);
    if (scheduler) clearInterval(scheduler);
    if (fastTimer) clearInterval(fastTimer);
    if (typingTimer) clearInterval(typingTimer);
    caretProbe.stop();
    if (trayHoverInterval) {
      clearInterval(trayHoverInterval);
      trayHoverInterval = null;
    }
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (compactTimer) {
      clearTimeout(compactTimer);
      compactTimer = null;
    }
    saveConfig();
    saveStateNow();
  });
}

// ---------- smoke / tests ----------
function startMockLLM() {
  return new Promise(function (resolve) {
    const http = require('http');
    const server = http.createServer(function (req, res) {
      let body = '';
      req.on('data', function (c) {
        body += c;
      });
      req.on('end', function () {
        let payload = {};
        try {
          payload = JSON.parse(body || '{}');
        } catch (e) {}
        mockRequests.push({
          url: req.url,
          auth: req.headers.authorization || '',
          tools: payload.tools,
          hasTools: !!(payload.tools && payload.tools.length),
          messages: payload.messages || []
        });
        res.setHeader('Content-Type', 'application/json');
        if (req.url === '/v1/weather') {
          res.end(JSON.stringify({ condition: '小雨', tempC: 18, isDay: true, humidity: 85 }));
          return;
        }
        if (req.url === '/v1/chat/completions') {
          const msgs = payload.messages || [];
          const sys0 = (msgs[0] && msgs[0].content) || '';
          const last = (msgs[msgs.length - 1] && msgs[msgs.length - 1].content) || '';
          let message;
          if (mockPlanStyle === 'holdSummary' && sys0.includes('压缩一只桌面宠物')) {
            summaryReceived?.();
            return; // A chat must abort this connection without waiting for a reply.
          }
          if (last.includes('模拟服务故障')) {
            res.statusCode = 503;
            res.end('{}');
            return;
          }
          if (last.includes('小山坡') || last.includes('松果')) {
            const args = last.includes('小山坡')
              ? {
                  action: 'look',
                  intent: 'invite_play',
                  attention: 'toy',
                  emotion: 'hopeful',
                  style: 'eager',
                  duration: 42,
                  silent: true
                }
              : {
                  action: 'rub',
                  intent: 'comfort_owner',
                  attention: 'owner',
                  emotion: 'gentle',
                  duration: 110,
                  silent: true
                };
            message = {
              role: 'assistant',
              content: '这段话不应该显示',
              tool_calls: [
                {
                  id: 'mood',
                  type: 'function',
                  function: { name: 'do_action', arguments: JSON.stringify(args) }
                }
              ]
            };
          } else if (sys0.indexOf('压缩一只桌面宠物的长期记忆') !== -1) {
            message = {
              role: 'assistant',
              content: '我记得主人经常喂我吃东西、喂过药，我很健康，喜欢下午晒太阳。'
            };
          } else if (sys0.includes('归纳真实经历')) {
            message = { role: 'assistant', content: '{"groups":[]}' };
          } else if (payload.tools?.[0]?.function?.name === 'do_action') {
            if (last.indexOf('动作测试') !== -1) {
              message = {
                role: 'assistant',
                content: '',
                tool_calls: [
                  {
                    id: 'c1',
                    type: 'function',
                    function: {
                      name: 'do_action',
                      arguments: JSON.stringify({ action: 'wink', say: '嘿嘿～' })
                    }
                  }
                ]
              };
            } else {
              message = { role: 'assistant', content: '喵～主人好呀！' };
            }
          } else if (payload.tools && payload.tools.length) {
            if (mockPlanStyle === 'paw') {
              message = {
                role: 'assistant', content: '',
                tool_calls: [{ id: 'paw', type: 'function', function: { name: 'plan_actions',
                  arguments: JSON.stringify({ intent: 'offer_paw', silent: true,
                    steps: [{ action: 'listen', seconds: 2 }] }) } }]
              };
            } else if (mockPlanStyle === 'long') {
              const seq = ['hop', 'groom', 'look', 'yawn', 'giggle'];
              const secs = [1.2, 2.0, 1.5, 2.0, 1.8];
              const steps = [];
              for (let i = 0; i < 20; i++) {
                const a = seq[i % seq.length];
                steps.push({
                  action: a,
                  seconds: secs[i % secs.length],
                  mode: a === 'groom' ? 'loop' : 'once',
                  say: i === 2 ? '嘿嘿～' : undefined
                });
              }
              message = {
                role: 'assistant',
                content: '',
                tool_calls: [
                  {
                    id: 'pl',
                    type: 'function',
                    function: {
                      name: 'plan_actions',
                      arguments: JSON.stringify({ next_think_seconds: 60, steps: steps })
                    }
                  }
                ]
              };
            } else if (mockPlanStyle === 'sustain') {
              message = {
                role: 'assistant',
                content: '',
                tool_calls: [
                  {
                    id: 'ps',
                    type: 'function',
                    function: {
                      name: 'plan_actions',
                      arguments: JSON.stringify({
                        next_think_seconds: 45,
                        steps: [
                          { action: 'lie', seconds: 28, mode: 'hold' },
                          { action: 'groom', seconds: 6, mode: 'loop' },
                          { action: 'look', seconds: 3, mode: 'once', say: '嗯？' },
                          { action: 'not_a_real_action', seconds: 3 }
                        ]
                      })
                    }
                  }
                ]
              };
            } else if (mockPlanStyle === 'legacy') {
              message = {
                role: 'assistant',
                content: '好舒服呀～',
                tool_calls: [
                  {
                    id: 't1',
                    type: 'function',
                    function: {
                      name: 'do_action',
                      arguments: JSON.stringify({ action: 'yawn', say: '哈啊…', seconds: 2.4 })
                    }
                  },
                  {
                    id: 't2',
                    type: 'function',
                    name: 'do_action',
                    arguments: JSON.stringify({ action: 'stretch' })
                  },
                  {
                    id: 't3',
                    type: 'function',
                    function: {
                      name: 'do_action',
                      arguments: JSON.stringify({ action: 'not_a_real_action' })
                    }
                  }
                ]
              };
            } else {
              message = {
                role: 'assistant',
                content: '',
                tool_calls: [
                  {
                    id: 'p1',
                    type: 'function',
                    function: {
                      name: 'plan_actions',
                      arguments: JSON.stringify({
                        next_think_seconds: 45,
                        steps: [
                          { action: 'lie', seconds: 12, mode: 'hold' },
                          { action: 'groom', seconds: 5, mode: 'loop' },
                          { action: 'look', seconds: 3, mode: 'once', say: '嗯？' },
                          { action: 'not_a_real_action', seconds: 3 },
                          { action: 'daze', seconds: 20, mode: 'hold' }
                        ]
                      })
                    }
                  }
                ]
              };
            }
          } else {
            message = { role: 'assistant', content: '（ok）' };
          }
          res.end(
            JSON.stringify({
              choices: [{ message: message }],
              usage: {
                prompt_tokens: 580,
                completion_tokens: 66,
                prompt_tokens_details: { cached_tokens: 240 }
              }
            })
          );
          return;
        }
        res.statusCode = 404;
        res.end('{}');
      });
    });
    server.listen(0, '127.0.0.1', function () {
      resolve({ server: server, port: server.address().port });
    });
  });
}

async function checkCompanionship(out) {
  // Test the full coordinator rather than just the schema helpers.
  state = core.createState('siamese');
  clearTimeline();
  state.memory = memory.createMemory();
  const fresh = async (text) => {
    llmCalls = [];
    return handleChat(text);
  };
  const checks = (out.companionship = {});
  // Send a real planning request to the loopback fixture. A decision alone
  // must never count as an owner responding to an extended paw.
  const quietNight = config.experience.quietNight;
  config.experience.quietNight = false;
  settingsWin?.hide();
  mockPlanStyle = 'paw';
  for (const accept of [true, false]) {
    state = core.createState('siamese');
    clearTimeline();
    llmCalls = [];
    const before = mockRequests.length;
    await runAutonomy('awake');
    const watching = timeline?.active?.action === 'listen' && !state.pendingOffer;
    const now = Date.now();
    finishActiveStep(now);
    startCurrentStep(now);
    const ready = watching && timeline?.active?.action === 'flex_paw' &&
      state.pendingOffer?.kind === 'offer_paw' && !state.life.exchanges.length;
    if (accept) {
      const highFive = handleInteract('pat', 'offered');
      checks.acceptOffer = !!(ready && highFive.touch?.style === 'highfive' &&
        state.life.exchanges[0]?.answered && !state.pendingOffer && !state.intent &&
        timeline.steps.some(step => step.action === 'slow_blink') && mockRequests.length === before + 1);
    } else {
      const later = now + 7500;
      fastTickInner(later);
      checks.unansweredOffer = !!(ready && !state.pendingOffer && !state.intent &&
        state.life.exchanges[0]?.answered === false && timeline?.active?.action === 'lie' &&
        !core.mind.wish(state,later,core.lifeSummary(state,later)) && mockRequests.length === before + 1);
    }
  }
  config.experience.quietNight = quietNight;
  mockPlanStyle = '';
  state = core.createState('siamese');
  clearTimeline();
  const nBefore = mockRequests.length;
  await fresh('帮我做一个复杂的数学证明');
  await fresh('今天先别陪我玩');
  checks.localBoundaries =
    mockRequests.length === nBefore && state.intent.type === 'quiet' && state.activity === 'slow_blink';
  await fresh('等我写完再玩');
  const wait = state.waitingPlay > Date.now();
  const offer = await fresh('写完了');
  const accept = await fresh('好呀');
  checks.deferredPlay = wait && offer.action === 'invite' && accept.action === 'tease' && !state.intent;
  await fresh('以后说收工就击掌');
  const pact = await fresh('收工');
  checks.pact = pact.action === 'flex_paw' && timeline.active.seconds === 6.4;
  await fresh('取消收工的约定');
  checks.revoked = state.promises.length === 0;
  await fresh('先睡，等我叫你');
  const waiting = state.waitToWake && state.sleeping;
  state.sleepSince = Date.now() - 165000;
  state.stats.energy = 100;
  schedulerTick();
  checks.waitsForOwner = waiting && state.sleeping;
  await fresh('醒醒');
  // A just-woken pet may decline a verbal invitation. An actual wand
  // gesture still uses the slower waking motion and leaves time to rest.
  const invitation=await fresh('逗猫棒');
  checks.sleepyChoice=invitation.action==='lie'&&state.activity==='lie';
  const offered=handleInteract('tease');
  const sleepy = timeline.active.seconds;
  checks.sleepy =
    offered.ok && state.waking.end > Date.now() && state.afterNap > Date.now() && sleepy > core.ACTIONS.tease.dur / 1000;
  state.waking = null;
  state.justWoke = false;
  state.afterNap = 0;
  state.lastInvite = 0;
  clearTimeline();
  const inputBefore = stats().input,
    cacheBefore = stats().cached;
  const first = await fresh('云朵像一座小山坡');
  const payload = mockRequests.at(-1);
  checks.silent =
    first.reply === '' &&
    timeline.steps.every((s) => !s.say) &&
    state.intent.type === 'invite_play' &&
    timeline.steps.some((s) => s.action === 'invite');
  checks.turnOnce =
    payload.messages
      .map((m) => m.content)
      .join('')
      .split('云朵像一座小山坡').length === 2;
  checks.usage = stats().input === inputBefore + 580 && stats().cached === cacheBefore + 240;
  const stop = await fresh('我现在不想玩了');
  checks.stops =
    state.intent.type === 'quiet' && !timeline.steps.some((s) => s.action === 'invite') && !!stop.reply;
  state.intent = null;
  const next = await fresh('窗外又掉了一颗松果');
  checks.comfort =
    next.reply === '' &&
    timeline.steps[0].action === 'rub' &&
    timeline.steps.at(-1).action === 'lie' &&
    timeline.windowEnd - timeline.windowStart >= 100000;
  const same = mockRequests.at(-1);
  checks.prefix =
    same.messages[0].content === payload.messages[0].content &&
    JSON.stringify(same.tools) === JSON.stringify(payload.tools);
  checks.budget = context.estimate({ messages: same.messages, tools: same.tools }) < 5000;
  state.intent = null;
  const beforeErr = stats().fallbacks['请求错误'] || 0;
  const recovered = await fresh('模拟服务故障');
  checks.recovered = !!recovered.reply && stats().fallbacks['请求错误'] === beforeErr + 1;
  for (let i = 0; i < 55; i++) memAdd('chat_user', '第' + i + '轮，和你看了一场雨。', 3);
  const stored = state.memory.items.length;
  llmCalls = [];
  mockPlanStyle = 'holdSummary';
  const arrived = new Promise((resolve) => {
    summaryReceived = resolve;
  });
  const compact = beginLlm('compact');
  const compression = ensureMemoryBudget(Date.now(), true).finally(() => endLlm(compact));
  await Promise.race([
    arrived,
    compression.then(() => {
      throw Error('Summary did not reach loopback service');
    })
  ]);
  const chat = await handleChat('松果旁边又多了片树叶');
  const abandoned = await compression;
  summaryReceived = null;
  mockPlanStyle = '';
  checks.preempted =
    compact.canceled &&
    !abandoned.compacted &&
    state.memory.items.length >= stored &&
    !llmBusy &&
    chat.action === 'rub';
  clearTimeline();
  state = core.createState('orange');
  const clock = new Date();
  clock.setHours(9, 0, 0, 0);
  const stamp = clock.getTime();
  const active = { ownerActive: true, idleSec: 1 };
  const data = weather.current(config.weather);
  config.briefDay = null;
  const wasTyping = typingInfo;
  typingInfo = { active: true };
  const silentWhileBusy = !dailyBrief(stamp, active, data);
  typingInfo = { active: false };
  const once = dailyBrief(stamp, active, data);
  const saved = readJson('config.json', {}).briefDay;
  state = core.createState('golden');
  checks.brief =
    silentWhileBusy && once && saved === core.mind.day(stamp) && !dailyBrief(stamp + 360000, active, data);
  state.appointment = { day: core.mind.day(stamp), event: '考试', at: stamp - 86400000 };
  checks.event =
    dailyBrief(stamp, active, data) &&
    !dailyBrief(stamp + 360000, active, data) &&
    dailyBrief(stamp + 36000000, active, data) &&
    !dailyBrief(stamp + 37000000, active, data);
  typingInfo = wasTyping;
  config.llm.enabled = false;
  clearTimeline();
  carePaused = false;
  state = core.createState('siamese');
  state.stats.energy = 10;
  const start = Date.now();
  lifeTick(start);
  const yawns = state.activity === 'yawn';
  const end = state.doze?.end;
  lifeTick(end - 13000);
  const tucked = state.activity === 'loaf';
  lifeTick(end + 1);
  checks.bedtime = yawns && tucked && state.sleeping;
}
async function runBrainTests(port) {
  const out = {};
  const t0 = Date.now();
  state = core.createState('siamese', '小暹');
  config.experience = preferences(config.experience, {quietNight:false});
  handoffUntil = 0;
  state.memory = memory.createMemory();
  state.counters = { date: todayStr(), drags: 0, pats: 0 };
  clearTimeline();
  autoCompactDisabled = true;
  carePaused = true;
  llmCalls = [];
  llmBusy = false;
  config.llm = { enabled: true, baseUrl: 'http://127.0.0.1:' + port + '/v1', model: 'mock' };
  secret = { llm: { mode: 'plain', data: Buffer.from('test-key').toString('base64') } };
  config.weather = deepWeather(DEFAULT_CONFIG.weather, {
    enabled: true,
    mode: 'custom',
    custom: { url: 'http://127.0.0.1:' + port + '/v1/weather' }
  });

  const wst = await refreshWeather(true);
  out.weather = {
    line: weather.getWeatherLine(config.weather),
    ok: !!(wst && wst.hasData && wst.data.condition === '小雨')
  };

  mockPlanStyle = 'sustain';
  llmCalls = [];
  const r1 = await runAutonomy('awake');
  out.autonomy = {
    queued: r1 && r1.queued,
    steps: r1 && r1.steps,
    windowSec: r1 && r1.windowSec,
    nextThinkSeconds: r1 && r1.nextThinkSeconds,
    errors: r1 && r1.errors,
    planSource: timeline && timeline.source,
    planKind: timeline && timeline.planKind,
    planSteps: timeline
      ? timeline.steps.map(function (s) {
          return s.action + ':' + s.seconds + ':' + s.mode;
        })
      : [],
    active: timeline && timeline.active && timeline.active.action,
    activeMode: timeline && timeline.active && timeline.active.mode,
    activeDurMs: timeline && timeline.active ? timeline.active.endsAt - timeline.active.startedAt : 0
  };
  const mem = ensureMemory();
  out.autonomy.hasToolRecord = mem.items.some(function (x) {
    return x.kind === 'tool' && x.text.indexOf('plan_actions') !== -1 && x.text.indexOf('成功') !== -1;
  });
  out.autonomy.hasFailedRecord = mem.items.some(function (x) {
    return x.text.indexOf('忽略不合法步骤') !== -1 && x.text.indexOf('not_a_real_action') !== -1;
  });
  out.autonomy.tail = mem.items.slice(-4).map(function (x) {
    return x.kind + ':' + x.text;
  });

  llmCalls = [];
  const msgs = await buildLLMMessages('awake', '（测试）', Date.now(), { windowSec: 45 });
  out.context = {
    hasTools: mockRequests.length > 0,
    sensory: msgs[2].content.indexOf('时间：') !== -1,
    weather: msgs[2].content.indexOf('小雨') !== -1,
    ownerLine: msgs[2].content.indexOf('主人：') !== -1,
    records: msgs[1].content.indexOf('plan_actions') !== -1,
    summarySection: msgs[1].content.indexOf('长期记忆摘要') !== -1,
    sysHasToolRules: msgs[0].content.indexOf('plan_actions') !== -1,
    rhythmWindow: msgs[2].content.indexOf('本次窗口：约 45 秒') !== -1,
    rhythmDefault: msgs[2].content.indexOf('默认思考窗口：约') !== -1,
    nextThinkInCtx: msgs[2].content.indexOf('next_think_seconds') !== -1,
    breedTimingCatalog: msgs[0].content.indexOf('lie=趴下[hold/once 8~180秒，默认35秒]') !== -1,
    currentBehaviorLine: msgs[2].content.indexOf('当前动作：') !== -1,
    typingSensed: (function () {
      return msgs[2].content.indexOf('正在敲键盘打字') !== -1;
    })()
  };
  typingInfo = { active: true, tx: 0.5, ty: -0.3, at: Date.now() };
  const typingMsgs = await buildLLMMessages('awake', '（打字测试）', Date.now(), { windowSec: 45 });
  out.context.typingSensed = typingMsgs[2].content.indexOf('正在敲键盘打字') !== -1;
  typingInfo = { active: false, tx: 0, ty: 0, at: 0 };

  llmCalls = [];
  const c1 = await handleChat('你好');
  out.chatText = {
    reply: c1.reply,
    hasUser: ensureMemory().items.some(function (x) {
      return x.kind === 'chat_user';
    }),
    hasPet: ensureMemory().items.some(function (x) {
      return x.kind === 'chat_pet' && x.text === '喵～主人好呀！';
    })
  };

  llmCalls = [];
  const c2 = await handleChat('动作测试');
  out.chatTool = {
    reply: c2.reply,
    action: c2.action,
    hasTool: ensureMemory().items.some(function (x) {
      return x.kind === 'tool' && x.actionId === 'wink' && x.ok;
    })
  };

  llmCalls = [];
  clearTimeline();
  state.sleeping = true;
  state.sleepSince = Date.now() - 105000;
  for(const text of ['窗边晒太阳','喝了水','看了鱼','下午玩过球'])memAdd('event',text,3);
  state.stats.energy = 40;
  state.lastAutoThink = 0;
  const pausedReview=await runAutonomy('sleep');
  carePaused=false;
  const s1 = await runAutonomy('sleep');
  carePaused=true;
  out.sleepTick = {
    reviewed: !pausedReview&&!!s1?.reviewed,
    queue: timeline ? timeline.steps.length : 0,
    dream: ensureMemory().items.some(function (x) {
      return x.kind === 'dream';
    })
  };
  state.sleeping = false;
  clearTimeline();

  state.sleeping = true;
  state.stats.energy = 39;
  state.lastAutoThink = Date.now();
  const p1 = handleInteract('pat');
  const p2 = handleInteract('pat');
  const p3 = handleInteract('pat');
  out.pat = {
    first: p1 && p1.woke,
    second: p2 && p2.woke,
    third: p3 && p3.woke,
    sleepingAfter: state.sleeping,
    wakeEvent: ensureMemory().items.some(function (x) {
      return x.text.indexOf('拍醒') !== -1;
    })
  };

  // The remaining fixtures exercise fully awake autonomy.
  state.waking = null;
  state.justWoke = false;
  const mem2 = ensureMemory();
  memory.addItem(mem2, { t: t0 - 25 * 60000, kind: 'action', text: '很久以前的小动作', importance: 1 }, t0);
  memory.addItem(mem2, { t: t0 - 25 * 60000, kind: 'event', text: '很久以前主人喂了药', importance: 3 }, t0);
  memory.pruneItems(mem2, t0);
  out.prune = {
    lowDropped: !mem2.items.some(function (x) {
      return x.text === '很久以前的小动作';
    }),
    highKept: mem2.items.some(function (x) {
      return x.text === '很久以前主人喂了药';
    })
  };

  const cm = memory.createMemory();
  for (let i = 0; i < 30; i++)
    memory.addItem(
      cm,
      { t: t0 - 40 * 60000 + i * 1000, kind: 'event', text: '主人喂了小暹吃东西 #' + i, importance: 3 },
      t0
    );
  for (let i = 0; i < 26; i++)
    memory.addItem(
      cm,
      { t: t0 - 8 * 60000 + i * 1000, kind: 'action', text: '本地动作：打哈欠（yawn）', importance: 1 },
      t0
    );
  state.memory = cm;
  const beforeChars = memory.contextChars(cm);
  state.lastCompactionAt = 0;
  llmCalls = [];
  llmBusy = false;
  const neededBefore = memory.needsCompaction(cm, t0);
  const mockBefore = mockRequests.length;
  const comp = await ensureMemoryBudget(t0, true);
  const cmRef = state.memory;
  out.compaction = {
    neededBefore: neededBefore,
    beforeChars: beforeChars,
    compacted: comp.compacted,
    usedLLM: comp.usedLLM,
    summary: (cmRef.summary || '').slice(0, 80),
    itemsAfter: cmRef.items.length,
    charsAfter: memory.contextChars(cmRef),
    compactionRequestSent: mockRequests.length > mockBefore
  };
  // 8 petting tolerance & personality (british = 傲娇 tsundere)
  state.sleeping = false;
  clearTimeline();
  state.pet.breed = 'british';
  state.pet.personality = core.personalityIdForBreed('british');
  state.petStreak = { count: 0, lastAt: 0 };
  state.stats.mood = 70;
  state.stats.fullness = 80;
  state.stats.hydration = 80;
  state.stats.energy = 70;
  llmBusy = false;
  config.llm.enabled = false;
  const petResults = [];
  for (let i = 1; i <= 6; i++) {
    const r = handleInteract('pet');
    petResults.push({ i: i, ok: !!r.ok, over: !!r.over, action: r.action || null, say: r.reply });
  }
  out.petting = {
    results: petResults,
    overEvent: ensureMemory().items.some(function (x) {
      return x.text.indexOf('不耐烦') !== -1;
    }),
    mood: Math.round(state.stats.mood)
  };

  // 9 need expression (local reflex, LLM disabled, orange = 贪吃慵懒)
  state.sleeping = false;
  clearTimeline();
  state.lastAutoThink = Date.now();
  state.stats.fullness = 22;
  state.stats.hydration = 80;
  state.stats.energy = 70;
  state.stats.mood = 70;
  state.pet.breed = 'orange';
  state.pet.personality = core.personalityIdForBreed('orange');
  state.needSpeakAt = 0;
  const memN = ensureMemory().items.length;
  const reflexOk = runNeedReflex(Date.now());
  const newItems = ensureMemory().items.slice(memN);
  out.needExpr = {
    items: newItems.map(function (x) {
      return x.text;
    }),
    spoke: state.needSpeakAt > 0 && !!reflexOk,
    hungry: newItems.some(function (x) {
      return x.text.indexOf('主动表达饥饿') !== -1;
    }),
    reactionAction: timeline && timeline.active && timeline.active.action
  };

  // 10 new actions / personalities
  state.stats.fullness = 75;
  state.stats.hydration = 75;
  state.stats.energy = 80;
  state.stats.mood = 75;
  state.sick = false;
  state.sleeping = false;
  state.pet.breed = 'golden';
  state.pet.personality = core.personalityIdForBreed('golden');
  const ta = handleInteract('tease');
  const ra = handleInteract('roll');
  out.newActions = {
    teaseOk: !!ta.ok,
    teaseAction: ta.action,
    rollOk: !!ra.ok,
    rollAction: ra.action,
    hasHiss: !!core.ACTIONS.hiss,
    hasKnead: !!core.ACTIONS.knead,
    personalities: Object.keys(core.PERSONALITIES).length,
    sayTease: ta.reply,
    breedPers: core.BREEDS.map(function (b) {
      return b.id + ':' + core.personalityIdForBreed(b.id);
    }).join(','),
    breedDesc: core.getBreed('british').desc
  };

  // 11 long plan: LLM returns 20 steps with per-step seconds/mode, next_think_seconds 60
  state.sleeping = false;
  state.sick = false;
  clearTimeline();
  state.pet.breed = 'siamese';
  state.pet.personality = core.personalityIdForBreed('siamese');
  state.stats.fullness = 78;
  state.stats.hydration = 78;
  state.stats.energy = 75;
  state.stats.mood = 75;
  mockPlanStyle = 'long';
  llmCalls = [];
  llmBusy = false;
  config.llm.enabled = true;
  secret = { llm: { mode: 'plain', data: Buffer.from('test-key').toString('base64') } };
  const rLong = await runAutonomy('awake');
  const tlLong = timeline;
  const adv = [];
  let simT = Date.now();
  for (let i = 0; i < 4 && tlLong; i++) {
    const a = tlLong.active;
    if (!a) break;
    adv.push({ action: a.action, mode: a.mode, ms: a.endsAt - a.startedAt });
    simT = a.endsAt + 1;
    llmBusy = false;
    llmCalls = []; // prevent prefetch during simulation
    tickTimeline(simT);
  }
  out.longPlan = {
    queued: rLong && rLong.queued,
    steps: rLong && rLong.steps,
    windowSec: rLong && rLong.windowSec,
    nextThinkSeconds: rLong && rLong.nextThinkSeconds,
    storedSteps: tlLong ? tlLong.steps.length : 0,
    firstIsHop:
      tlLong &&
      tlLong.steps[0] &&
      tlLong.steps[0].action === 'hop' &&
      tlLong.steps[0].seconds === core.pacedSeconds(state, 'hop', 1.2) &&
      tlLong.steps[0].mode === 'once',
    hasQuietFill:
      tlLong &&
      tlLong.steps.some(function (s) {
        return s.autoQuiet;
      }),
    adv: adv
  };

  // 12 A rest ends the sequence, even if the model appended another gesture.
  clearTimeline();
  llmCalls = [];
  llmBusy = false;
  mockPlanStyle = 'sustain';
  const rSus = await runAutonomy('awake');
  const tlSus = timeline;
  const first = tlSus && tlSus.active;
  const holdStart = first ? first.startedAt : 0;
  llmCalls = [];
  llmBusy = false;
  tickTimeline(holdStart + 15000);
  const stillHold = !!(
    timeline &&
    timeline.active &&
    timeline.active.action === 'lie' &&
    timeline.active.mode === 'hold'
  );
  const holdBehavior = state.behavior && state.behavior.actionId;
  const [minRest, maxRest] = core.rhythmOf(state).rest;
  const ms = first ? first.endsAt - first.startedAt : 0;
  if (first) tickTimeline(first.endsAt - 1);
  out.sustain = {
    queued: rSus && rSus.queued,
    firstAction: first && first.action,
    firstMode: first && first.mode,
    firstMs: ms,
    stillHoldAfter15s: stillHold,
    holdBehavior,
    withinRhythm: ms >= minRest * 1000 && ms <= maxRest * 1000,
    heldToEnd: !!first && timeline?.active === first && timeline.windowEnd === first.endsAt,
    noQueuedTricks: tlSus?.steps.length === 1
  };

  // 13 local planner: mostly quiet at low arousal, clusters when bored/hyper
  const calm = core.createState('siamese', '测试');
  const qr = { runs: 0, quietSec: 0, totalSec: 0, quietRuns: 0, maxStepsLow: 0 };
  for (let i = 0; i < 60; i++) {
    const r = core.localPlanSteps(calm, Date.now(), 45);
    qr.runs++;
    if (r.kind === 'quiet') qr.quietRuns++;
    qr.maxStepsLow = Math.max(qr.maxStepsLow, r.steps.length);
    for (const s of r.steps) {
      qr.totalSec += s.seconds;
      if (s.mode === 'hold') qr.quietSec += s.seconds;
    }
  }
  const hotState = core.createState('husky', '二哈');
  hotState.stats.boredom = 95;
  hotState.stats.energy = 92;
  hotState.stats.mood = 92;
  hotState.justWoke = true;
  let hotClusters = 0,
    hotMaxSteps = 0;
  for (let i = 0; i < 30; i++) {
    const r = core.localPlanSteps(hotState, Date.now(), 45);
    if (r.kind === 'cluster') hotClusters++;
    hotMaxSteps = Math.max(hotMaxSteps, r.steps.length);
  }
  out.localPlanner = {
    quietRatio: Math.round((qr.quietSec / qr.totalSec) * 100) / 100,
    quietRunsOf60: qr.quietRuns,
    maxStepsLow: qr.maxStepsLow,
    hotClustersOf30: hotClusters,
    hotMaxSteps: hotMaxSteps,
    arousalLow: Math.round(core.arousalScore(calm) * 100) / 100,
    arousalHot: Math.round(core.arousalScore(hotState) * 100) / 100
  };

  // 14 per-breed action modules & timing metadata
  const bp = {};
  for (const b of core.BREEDS) {
    const ids = core.getBreedPlanActions(b.id);
    bp[b.id] = {
      count: ids.length,
      hasMeow: ids.indexOf('meow') !== -1,
      hasBark: ids.indexOf('bark') !== -1,
      hasKnead: ids.indexOf('knead') !== -1,
      hasHowl: ids.indexOf('howl') !== -1,
      hasPlayBow: ids.indexOf('play_bow') !== -1,
      quiet: core
        .getBreedBehavior(b.id)
        .quiet.map(function (x) {
          return x[0];
        })
        .join(',')
    };
  }
  out.breeds = {
    actions: bp,
    timingDesc: core.describeActionPlan('lie'),
    allActionSetsDistinct:
      new Set(
        core.BREEDS.map(function (b) {
          return core.getBreedPlanActions(b.id).sort().join(',');
        })
      ).size === core.BREEDS.length,
    newActionsInCore: [
      'slow_blink',
      'howl',
      'dig',
      'pant',
      'play_bow',
      'head_tilt',
      'curl',
      'sunbathe',
      'bark'
    ].every(function (id) {
      return !!core.ACTIONS[id] && !!core.ACTIONS[id].range;
    })
  };

  // 14b typing detector: cooldown / min-hold / lazy target updates
  (function () {
    const bounds = { x: 0, y: 0, width: 240, height: 350 };
    const st0 = typingAimAt(bounds, { x: 300, y: 50 }, null);
    const stC = typingAimAt(bounds, null, { x: 120, y: 175 });
    let now = 50000;
    let st = null;
    const feed = (idle, cx, cy, extra) => {
      now += 200;
      st = typingDetectStep(
        st,
        Object.assign(
          {
            idleSec: idle,
            cursor: { x: cx, y: cy },
            caret: { x: now / 25, y: 245 },
            locked: false,
            sleeping: false,
            now: now
          },
          extra || {}
        )
      );
      return st;
    };
    const samples = [];
    for (let i = 0; i < 10; i++) {
      feed(0, 200, 200);
      samples.push(st.active);
    }
    const activeAfterTyping = st.active;
    const activatedAt = st.activatedAt;
    for (let i = 0; i < 10; i++) feed(0, 200, 200);
    // moving the cursor to another place must NOT drop the curiosity episode
    let cx = 200;
    for (let i = 0; i < 4; i++) {
      cx += 20;
      feed(0, cx, 200);
    }
    const activeAfterRelocateMove = st.active;
    for (let i = 0; i < 9; i++) feed(0, 280, 200);
    const activeAfterRetypeElsewhere = st.active;
    // stopping typing: stays through the grace window, ends after stop grace + min hold
    for (let i = 0; i < 10; i++) feed(2, 280, 200);
    const activeDuringGrace = st.active;
    for (let i = 0; i < 22; i++) feed(2, 280, 200);
    const activeAfterStop = st.active;
    const cooldownLeft = Math.max(0, st.cooldownUntil - now);
    // retyping right away is blocked by cooldown
    for (let i = 0; i < 5; i++) feed(0, 280, 200);
    const blockedByCooldown = !st.active;
    // after cooldown expires, typing triggers a new episode
    now = st.cooldownUntil + 200;
    for (let i = 0; i < 9; i++) feed(0, 280, 200);
    const reactivatedAfterCooldown = st.active;
    // Opening our own input interrupts an active episode immediately. Held
    // keys and a few trailing samples after Escape must not start another one.
    feed(0, 280, 200, { ownInput: true });
    const chatInterrupt = !st.active && !st.streak && !st.lastKeyboardAt && !st.hasCursor;
    let chatIgnored = true;
    for (let i = 0; i < 40; i++) {
      feed(0, 280, 200, { ownInput: true });
      if (st.active || st.streak) chatIgnored = false;
    }
    for (let i = 0; i < 5; i++) feed(0, 280, 200);
    const noChatEcho = !st.active;
    for (let i = 0; i < 5; i++) feed(0, 280, 200);
    const externalResumed = st.active;
    // pure mouse movement never triggers
    let st2 = null,
      n2 = 100000;
    const feed2 = (cx2) => {
      n2 += 200;
      st2 = typingDetectStep(st2, {
        idleSec: 0,
        cursor: { x: cx2, y: 200 },
        locked: false,
        sleeping: false,
        now: n2
      });
    };
    let x2 = 100;
    feed2(x2);
    for (let i = 0; i < 8; i++) {
      x2 += 25;
      feed2(x2);
    }
    const mouseMoveNoTrigger = !st2.active;
    // lock forces off + cooldown
    let st3 = null,
      n3 = 200000;
    for (let i = 0; i < 10; i++) {
      n3 += 200;
      st3 = typingDetectStep(st3, {
        caret: { x: i * 8, y: 155 },
        idleSec: 0,
        cursor: { x: 150, y: 150 },
        locked: false,
        sleeping: false,
        now: n3
      });
    }
    const activeBeforeLock = st3.active;
    n3 += 200;
    st3 = typingDetectStep(st3, {
      idleSec: 0,
      cursor: { x: 150, y: 150 },
      locked: true,
      sleeping: false,
      now: n3
    });
    const lockedOff = !st3.active;
    let st4 = null,
      n4 = 300000,
      sleepOn = false;
    for (let i = 0; i < 5; i++) {
      n4 += 200;
      st4 = typingDetectStep(st4, {
        idleSec: 0,
        cursor: { x: 150, y: 150 },
        locked: false,
        sleeping: true,
        now: n4
      });
      sleepOn = sleepOn || st4.active;
    }
    out.typingSense = {
      chatInterrupt,
      chatIgnored,
      noChatEcho,
      externalResumed,
      targetRightUp: st0,
      targetCenter: stC,
      samples: samples,
      activeAfterTyping: activeAfterTyping,
      activeAfterRelocateMove: activeAfterRelocateMove,
      activeAfterRetypeElsewhere: activeAfterRetypeElsewhere,
      activeDuringGrace: activeDuringGrace,
      activeBeforeStop: activeAfterTyping,
      activeAfterStop: activeAfterStop,
      cooldownLeftMs: cooldownLeft,
      blockedByCooldown: blockedByCooldown,
      reactivatedAfterCooldown: reactivatedAfterCooldown,
      mouseMoveNoTrigger: mouseMoveNoTrigger,
      activeBeforeLock: activeBeforeLock,
      lockedOff: lockedOff,
      sleepingNever: !sleepOn,
      activeMsBeforeStop: now - activatedAt
    };
  })();

  // 14c resting orientation derived from screen position (left -> inward right, right -> inward left, etc.)
  (function () {
    const wa = { x: 0, y: 0, width: 1920, height: 1040 };
    const b = (x, y) => ({ x: x, y: y, width: 240, height: 350 });
    out.orientationSense = {
      left: computeRestOrientation(b(20, 345), wa),
      right: computeRestOrientation(b(1660, 345), wa),
      top: computeRestOrientation(b(840, 0), wa),
      bottom: computeRestOrientation(b(840, 690), wa),
      center: computeRestOrientation(b(840, 345), wa)
    };
  })();

  // 14d plan_actions rate limits: no rub loops/repeats, quiet holds merged, active beats capped
  (function () {
    const raw = [
      { action: 'rub', seconds: 4, mode: 'loop' },
      { action: 'rub', seconds: 3, mode: 'once' },
      { action: 'lie', seconds: 10, mode: 'once' },
      { action: 'lie', seconds: 15, mode: 'hold' },
      { action: 'look', seconds: 3, mode: 'loop' },
      { action: 'groom', seconds: 4, mode: 'hold' },
      { action: 'hop', seconds: 1.2, mode: 'loop' }
    ];
    const nr = core.normalizePlanSteps(raw, { breed: 'siamese', windowSec: 45 });
    const many = [];
    for (let i = 0; i < 20; i++) {
      const acts = ['hop', 'look', 'yawn', 'giggle', 'flex_paw'];
      many.push({ action: acts[i % 5], seconds: 2, mode: 'once', repeat: 5 });
    }
    const nm = core.normalizePlanSteps(many, { breed: 'siamese', windowSec: 60 });
    const lie = nr.steps.find(function (x) {
      return x.action === 'lie';
    });
    out.planRules = {
      rubModes: core.ACTIONS.rub.modes,
      rubCount: nr.steps.filter(function (x) {
        return x.action === 'rub';
      }).length,
      rubMode: (
        nr.steps.find(function (x) {
          return x.action === 'rub';
        }) || {}
      ).mode,
      quietLoopModes: {
        lie: core.ACTIONS.lie.modes,
        daze: core.ACTIONS.daze.modes,
        sunbathe: core.ACTIONS.sunbathe.modes
      },
      lieMode: lie && lie.mode,
      lieSec: lie && lie.seconds,
      merged: nr.merged,
      lookMode: (
        nr.steps.find(function (x) {
          return x.action === 'look';
        }) || {}
      ).mode,
      groomMode: (
        nr.steps.find(function (x) {
          return x.action === 'groom';
        }) || {}
      ).mode,
      hopMode: (
        nr.steps.find(function (x) {
          return x.action === 'hop';
        }) || {}
      ).mode,
      manyQueued: nm.steps.length,
      manyActive: nm.activeSteps,
      activeCap: nm.activeCap,
      activeSec: nm.activeSec,
      dropped: nm.dropped,
      repeatsExpanded: nm.steps.length > nm.activeSteps
    };
  })();

  // 14e Windows QPet tray icon exact-rect hit test (tray.getBounds(), not the whole notification area)
  (function () {
    const iconRect = { x: 1780, y: 1004, width: 24, height: 24 };
    out.trayHoverSense = {
      iconCenter: trayRectContains({ x: 1792, y: 1016 }, iconRect, 2),
      iconEdge: trayRectContains({ x: 1780, y: 1004 }, iconRect, 2),
      otherTrayIconMiss: trayRectContains({ x: 1700, y: 1016 }, iconRect, 2),
      clockAreaMiss: trayRectContains({ x: 1870, y: 1016 }, iconRect, 2),
      aboveMiss: trayRectContains({ x: 1792, y: 980 }, iconRect, 2),
      zeroRectFalse: trayRectContains({ x: 0, y: 0 }, { x: 0, y: 0, width: 0, height: 0 }, 2),
      nullSafe: trayRectContains(null, iconRect, 2)
    };
  })();

  // 14f tools / command & autonomous action rules (daze & giggle autonomous only)
  (function () {
    const siameseAuto = core.getBreedPlanActions('siamese');
    const huskyAuto = core.getBreedPlanActions('husky');
    out.autonomyRules = {
      cmds: {
        come: core.parseCommand('过来'),
        sit: core.parseCommand('坐下'),
        lie: core.parseCommand('趴下'),
        roll: core.parseCommand('打滚'),
        voice: core.parseCommand('叫一声'),
        flex: core.parseCommand('伸爪子'),
        stretch: core.parseCommand('伸懒腰'),
        daze: core.parseCommand('发呆'),
        giggle: core.parseCommand('傻笑')
      },
      autonomousCat: ['come', 'sit', 'lie', 'roll', 'flex_paw', 'daze', 'giggle', 'meow'].every(
        function (id) {
          return siameseAuto.indexOf(id) !== -1;
        }
      ),
      autonomousDog: ['come', 'sit', 'lie', 'roll', 'flex_paw', 'daze', 'giggle', 'bark'].every(
        function (id) {
          return huskyAuto.indexOf(id) !== -1;
        }
      ),
      interactiveNoDazeGiggle:
        core.INTERACTIVE_LIST.indexOf('daze') === -1 && core.INTERACTIVE_LIST.indexOf('giggle') === -1,
      chatNoDazeGiggle: chatActionIds().indexOf('daze') === -1 && chatActionIds().indexOf('giggle') === -1,
      toolsCat: core.toolsForBreed('siamese').map(function (t) {
        return t.id;
      }),
      toolsDog: core.toolsForBreed('husky').map(function (t) {
        return t.id;
      }),
      toolValidity: {
        handCat: core.toolAllowedForBreed('hand', 'siamese'),
        wandCat: core.toolAllowedForBreed('wand', 'siamese'),
        wandDog: core.toolAllowedForBreed('wand', 'husky'),
        frisbeeDog: core.toolAllowedForBreed('frisbee', 'husky'),
        frisbeeCat: core.toolAllowedForBreed('frisbee', 'siamese')
      },
      handTool: core.getTool('hand')
    };
  })();

  // 14g daily care: poop, weekly bath, 3-day starvation, meal/water/tired/night/sedentary reminders, unlock greeting
  {
    const tMorn = new Date(2026, 11, 21, 8, 0, 0).getTime();
    const ps = core.createState('siamese', '小暹');
    ps.lastPoopAt = tMorn - 21 * 3600000;
    const spawned = core.maybePoop(ps, tMorn);
    const againSameDay = core.maybePoop(ps, tMorn + 3600000);
    const psEvening = core.createState('siamese', '小暹');
    psEvening.lastPoopAt = tMorn - 21 * 3600000;
    const eveningPoop = core.maybePoop(psEvening, new Date(2026, 11, 21, 20, 0, 0).getTime());
    const cleaned = core.cleanPoop(ps, tMorn + 2 * 3600000);
    const cleanedAgain = core.cleanPoop(ps, tMorn + 2 * 3600000);
    const nowH = Date.now();
    const mkCare = function () {
      const q = core.createState('siamese', '小暹');
      q.lastTick = nowH - 3600000;
      q.lastMealAt = nowH;
      q.lastDrinkAt = nowH;
      q.lastBatheAt = nowH;
      q.stats.health = 80;
      q.stats.fullness = 80;
      q.stats.hydration = 80;
      q.stats.hygiene = 80;
      return q;
    };
    const decBase = mkCare();
    const rBase = core.applyDecay(decBase, nowH);
    const decPoop = mkCare();
    decPoop.poop = { has: true, at: nowH - 25 * 3600000 };
    const rPoop = core.applyDecay(decPoop, nowH);
    const decStarve = mkCare();
    decStarve.lastMealAt = nowH - 73 * 3600000;
    const rStarve = core.applyDecay(decStarve, nowH);
    const decStarve48 = mkCare();
    decStarve48.lastMealAt = nowH - 48 * 3600000;
    const rStarve48 = core.applyDecay(decStarve48, nowH);
    const decBath = mkCare();
    decBath.lastBatheAt = nowH - 8 * 24 * 3600000;
    const rBath = core.applyDecay(decBath, nowH);
    const decBath5 = mkCare();
    decBath5.lastBatheAt = nowH - 5 * 24 * 3600000;
    const rBath5 = core.applyDecay(decBath5, nowH);
    const ti = core.createState('siamese', '小暹');
    ti.stats.fullness = 60;
    ti.stats.hydration = 60;
    ti.stats.hygiene = 60;
    const tf = nowH + 1000,
      tw = nowH + 2000,
      tb = nowH + 3000;
    core.applyAction(ti, 'feed', tf, {});
    core.applyAction(ti, 'water', tw, {});
    core.applyAction(ti, 'bathe', tb, {});
    const nlCare = core.needLevels(
      (function () {
        const q = core.createState('siamese', '小暹');
        q.lastMealAt = nowH - 6.5 * 3600000;
        q.lastDrinkAt = nowH - 2.2 * 3600000;
        return q;
      })(),
      nowH
    );
    const round1 = function (v) {
      return Math.round(v * 10) / 10;
    };
    out.careCore = {
      poop: {
        spawned: spawned,
        hasNow: ps.poop.has,
        againSameDay: againSameDay,
        eveningPoop: eveningPoop,
        cleanedOk: cleaned.ok,
        cleanedHas: ps.poop.has,
        cleanedAgainOk: cleanedAgain.ok
      },
      decay: {
        baseHealth: round1(decBase.stats.health),
        baseReasons: rBase.badReasons,
        poopHealth: round1(decPoop.stats.health),
        poopReasons: rPoop.badReasons,
        starveHealth: round1(decStarve.stats.health),
        starveReasons: rStarve.badReasons,
        starve48Reasons: rStarve48.badReasons,
        bathHealth: round1(decBath.stats.health),
        bathReasons: rBath.badReasons,
        bath5Reasons: rBath5.badReasons,
        fullnessDecay: round1(80 - decBase.stats.fullness),
        hydrationDecay: round1(80 - decBase.stats.hydration),
        hygieneDecay: Math.round((80 - decBase.stats.hygiene) * 100) / 100
      },
      timestamps: { meal: ti.lastMealAt === tf, drink: ti.lastDrinkAt === tw, bath: ti.lastBatheAt === tb },
      timeNeeds: nlCare
    };

    const rnow = new Date(2026, 11, 21, 11, 55, 0).getTime();
    const rs = core.createState('siamese', '小暹');
    rs.lastMealAt = rnow - 5 * 3600000;
    rs.lastDrinkAt = rnow - 2.5 * 3600000;
    rs.awakeSince = rnow - 4 * 3600000;
    rs.reminders.lastSedentaryAt = rnow - 70 * 60000;
    const remEnv = { ownerActive: true, ownerActiveSince: rnow - 35 * 60000, locked: false };
    const rr1 = core.careReminders(rs, rnow, remEnv);
    const rr2 = core.careReminders(rs, rnow + 5 * 60000, {
      ownerActive: true,
      ownerActiveSince: rnow - 40 * 60000,
      locked: false
    });
    const fedLunch = core.createState('siamese', '小暹');
    fedLunch.lastMealAt = rnow - 30 * 60000;
    fedLunch.lastDrinkAt = rnow;
    fedLunch.awakeSince = rnow;
    const rFedLunch = core.careReminders(fedLunch, rnow, { ownerActive: false });
    const rnowD = new Date(2026, 11, 21, 17, 55, 0).getTime();
    const dsCare = core.createState('siamese', '小暹');
    dsCare.lastMealAt = rnowD - 3 * 3600000;
    dsCare.lastDrinkAt = rnowD;
    dsCare.awakeSince = rnowD;
    const rDinner = core.careReminders(dsCare, rnowD, { ownerActive: false });
    const rnowG = new Date(2026, 11, 21, 14, 0, 0).getTime();
    const gsCare = core.createState('siamese', '小暹');
    gsCare.lastMealAt = rnowG - 8 * 3600000;
    gsCare.lastDrinkAt = rnowG;
    gsCare.awakeSince = rnowG;
    const rGap = core.careReminders(gsCare, rnowG, { ownerActive: false });
    const rnowN = new Date(2026, 11, 21, 23, 40, 0).getTime();
    const nsCare = core.createState('siamese', '小暹');
    nsCare.lastMealAt = rnowN;
    nsCare.lastDrinkAt = rnowN;
    nsCare.awakeSince = rnowN;
    const rNight = core.careReminders(nsCare, rnowN, { ownerActive: true });
    const rNight2 = core.careReminders(nsCare, rnowN + 5 * 60000, { ownerActive: true });
    const nsIdle = core.createState('siamese', '小暹');
    nsIdle.lastMealAt = rnowN;
    nsIdle.lastDrinkAt = rnowN;
    nsIdle.awakeSince = rnowN;
    const rNightIdle = core.careReminders(nsIdle, rnowN, { ownerActive: false });
    const ssCare = core.createState('siamese', '小暹');
    ssCare.lastMealAt = rnow - 8 * 3600000;
    ssCare.lastDrinkAt = rnow - 3 * 3600000;
    ssCare.awakeSince = rnow - 5 * 3600000;
    ssCare.sleeping = true;
    const rSleepCare = core.careReminders(ssCare, rnow, remEnv);
    const rLockCare = core.careReminders(rs, rnow, {
      ownerActive: true,
      ownerActiveSince: rnow - 40 * 60000,
      locked: true
    });
    const typesOf = function (arr) {
      return arr
        .map(function (x) {
          return x.type;
        })
        .sort()
        .join(',');
    };
    out.careReminders = {
      due: typesOf(rr1),
      repeatSoon: typesOf(rr2),
      lunchWhenFed: typesOf(rFedLunch),
      dinner: typesOf(rDinner),
      mealGap: typesOf(rGap),
      night: typesOf(rNight),
      nightRepeat: typesOf(rNight2),
      nightOwnerAway: typesOf(rNightIdle),
      sleeping: typesOf(rSleepCare),
      locked: typesOf(rLockCare),
      drinkSay:
        (
          rr1.find(function (x) {
            return x.type === 'drink';
          }) || {}
        ).say || '',
      lunchSay:
        (
          rr1.find(function (x) {
            return x.type === 'mealSlot';
          }) || {}
        ).say || '',
      nightSay: (rNight[0] || {}).say || '',
      nightCooldownMin: core.CARE.NIGHT_REMIND_COOLDOWN_MIN,
      sedentaryActiveMin: core.CARE.SEDENTARY_ACTIVE_MIN,
      sedentaryCooldownMin: core.CARE.SEDENTARY_REMIND_COOLDOWN_MIN
    };

    // local delivery + scoop interaction + chat command
    const cs2 = core.createState('siamese', '小暹');
    cs2.memory = memory.createMemory();
    cs2.counters = { date: todayStr(), drags: 0, pats: 0 };
    state = cs2;
    config.llm.enabled = false;
    clearTimeline();
    cs2.lastMealAt = Date.now();
    cs2.lastDrinkAt = Date.now() - 2.5 * 3600000;
    cs2.awakeSince = Date.now();
    const dueLocal = core.careReminders(cs2, Date.now(), { ownerActive: false, locked: false });
    const drinkRem = dueLocal.find(function (x) {
      return x.type === 'drink';
    });
    deliverCareReminder(drinkRem, Date.now());
    out.careLocal = {
      action: timeline && timeline.active && timeline.active.action,
      say: timeline && timeline.active ? timeline.active.say : '',
      memory: ensureMemory().items.some(function (x) {
        return x.text.indexOf('主动关心') !== -1;
      }),
      askedAt: state.reminders.lastDrinkAskAt > 0,
      due: dueLocal
        .map(function (x) {
          return x.type;
        })
        .join(',')
    };
    state.poop = { has: true, at: Date.now() - 26 * 3600000 };
    clearTimeline();
    const sr = handleInteract('scoop');
    out.careScoop = {
      ok: sr.ok,
      hasAfter: state.poop.has,
      reply: sr.reply,
      action: timeline && timeline.active && timeline.active.action,
      event: ensureMemory().items.some(function (x) {
        return x.text.indexOf('便便铲干净') !== -1;
      }),
      emptyOk: handleInteract('scoop').ok,
      hasAfterSecond: state.poop.has
    };
    state.poop = { has: true, at: Date.now() - 25 * 3600000 };
    clearTimeline();
    const chatScoop = await handleChat('铲屎');
    out.careScoop.chatReply = chatScoop.reply;
    out.careScoop.chatCleared = !state.poop.has;
    out.careScoop.command = core.parseCommand('铲屎');

    // local unlock greeting (cooldown + sleeping flag)
    state.reminders.lastUnlockGreetAt = 0;
    state.sleeping = false;
    clearTimeline();
    handleOwnerReturn('unlock');
    const localGreetSay = timeline && timeline.active ? timeline.active.say : '';
    const localGreetAction = timeline && timeline.active ? timeline.active.action : '';
    const localGreetAt = state.reminders.lastUnlockGreetAt;
    const localGreetStarted = timeline && timeline.active ? timeline.active.startedAt : 0;
    handleOwnerReturn('unlock');
    out.careGreeting = {
      localSay: localGreetSay,
      action: localGreetAction,
      cooldownOk:
        localGreetAt > 0 && timeline && timeline.active && timeline.active.startedAt === localGreetStarted,
      memory: ensureMemory().items.some(function (x) {
        return x.text.indexOf('解锁了电脑') !== -1 || x.text.indexOf('主动问候') !== -1;
      })
    };
    state.sleeping = true;
    state.greetOnWake = false;
    state.reminders.lastUnlockGreetAt = 0;
    clearTimeline();
    handleOwnerReturn('unlock');
    out.careGreeting.sleepingFlag = state.greetOnWake === true;
    state.sleeping = false;
    state.greetOnWake = false;

    // LLM mode: unlock greeting goes through the model, prompts & context carry care rules
    config.llm = { enabled: true, baseUrl: 'http://127.0.0.1:' + port + '/v1', model: 'mock' };
    secret = { llm: { mode: 'plain', data: Buffer.from('test-key').toString('base64') } };
    state.reminders.lastUnlockGreetAt = 0;
    clearTimeline();
    llmCalls = [];
    llmBusy = false;
    mockPlanStyle = '';
    mockRequests.length = 0;
    handleOwnerReturn('unlock');
    const waitFor = async function (pred, ms) {
      const start = Date.now();
      while (Date.now() - start < ms) {
        if (pred()) return true;
        await new Promise(function (r) {
          setTimeout(r, 20);
        });
      }
      return false;
    };
    const gotGreetReq = await waitFor(function () {
      return mockRequests.some(function (r) {
        const m = r.messages || [];
        const u = (m[m.length - 1] && m[m.length - 1].content) || '';
        return u.indexOf('解锁') !== -1 || u.indexOf('回来') !== -1;
      });
    }, 1200);
    await waitFor(function () {
      return !llmBusy;
    }, 1200);
    const greetReq = mockRequests.find(function (r) {
      const m = r.messages || [];
      const u = (m[m.length - 1] && m[m.length - 1].content) || '';
      return u.indexOf('解锁') !== -1 || u.indexOf('回来') !== -1;
    });
    const greetMsgs = greetReq && greetReq.messages ? greetReq.messages : [];
    out.careGreeting.llmRequest = gotGreetReq;
    out.careGreeting.llmPromptHasRules = !!(
      greetMsgs[0]?.content.includes('久坐') &&
      greetMsgs.at(-1)?.content.match(/解锁|回来/) &&
      !greetMsgs[0].content.includes('11:50')
    );
    out.careGreeting.llmContextHasCare = mockRequests.some(function (r) {
      const m = r.messages || [];
      return m.some(function (x) {
        const c = x.content || '';
        return c.indexOf('照顾：') !== -1 && c.indexOf('距上次吃饭') !== -1;
      });
    });
    config.llm.enabled = false;

    // care context & prompt rules (awake + chat)
    state.lastMealAt = Date.now() - 7 * 3600000;
    state.lastDrinkAt = Date.now() - 2.5 * 3600000;
    state.lastBatheAt = Date.now() - 8 * 24 * 3600000;
    state.poop = { has: true, at: Date.now() - 25 * 3600000 };
    state.awakeSince = Date.now() - 4 * 3600000;
    const careMsgs = await buildLLMMessages('awake', '（照顾测试）', Date.now(), { windowSec: 45 });
    const careChatMsgs = await buildLLMMessages('chat', '（照顾测试聊天）', Date.now(), { windowSec: 45 });
    out.carePrompts = {
      sysHasCare:
        careMsgs[0].content.includes('久坐、喝水') &&
        careMsgs[0].content.includes('由本地管理') &&
        !/11:50|17:50/.test(careMsgs[0].content),
      noModelCare: !awakeActionIds().some(id=>['feed','water','heal','bathe'].includes(id)),
      chatRulesCare:
        careChatMsgs[0].content.indexOf('关心主人') !== -1 && careChatMsgs[0].content.indexOf('喝水') !== -1,
      contextHasCareLine:
        careMsgs[2].content.indexOf('照顾：便便还没铲') !== -1 &&
        careMsgs[2].content.indexOf('超过 24 小时') !== -1 &&
        careMsgs[2].content.indexOf('距上次吃饭 7 小时') !== -1 &&
        careMsgs[2].content.indexOf('距上次喝水 2.5 小时') !== -1,
      contextHasNeeds: (function () {
        const m = careMsgs[2].content;
        return m.indexOf('需求：') !== -1 && (m.indexOf('非常饿') !== -1 || m.indexOf('有点饿') !== -1);
      })(),
      feelingsHasPoop: careMsgs[2].content.indexOf('便便超过一天没铲') !== -1,
      feelingsHasThirst: careMsgs[2].content.indexOf('口渴') !== -1
    };
  }

  // 15 keyless (API Key optional)
  secret = {};
  config.llm = { enabled: true, baseUrl: 'http://127.0.0.1:' + port + '/v1', model: 'mock' };
  clearTimeline();
  llmCalls = [];
  llmBusy = false;
  mockPlanStyle = 'sustain';
  state.sleeping = false;
  state.lastAutoThink = Date.now();
  mockRequests.length = 0;
  const kReady = llmReady();
  const kReason = llmBlockReason();
  const kRun = await runAutonomy('awake');
  out.keyless = {
    ready: kReady,
    reason: kReason,
    queued: !!(kRun && kRun.queued),
    requestSent: mockRequests.length > 0,
    authHeader: mockRequests.length ? mockRequests[0].auth : null,
    hasKeyFlag: !!publicConfig().hasKey,
    toolNames: mockRequests.length && mockRequests[0].messages.length ? 'ok' : ''
  };
  secret = { llm: { mode: 'plain', data: Buffer.from('test-key').toString('base64') } };

  await checkCompanionship(out);
  autoCompactDisabled = false;
  carePaused = false;
  state.lastAutoThink = Date.now();
  config.llm.enabled = false;
  state.sleeping = false;
  clearTimeline();
  mockPlanStyle = '';
  return out;
}

async function runSmoke() {
  let res = null;
  try {
    res = await win.webContents.executeJavaScript(`(async function(){
      const out = { ready: !!window.__qpetReady, hasQpet: !!window.qpet, err: (document.getElementById('err')||{}).textContent || '', title: document.title };
      out.petName = (document.getElementById('petName')||{}).textContent || null;
      out.winSize = { w: window.innerWidth, h: window.innerHeight };
      out.uiEls = ['stage','bubble','hud','radialMenu','chatbar','toast','emote','curiosity'].map(function(id){ return id + ':' + !!document.getElementById(id); }).join(',');
      out.hudRows = document.querySelectorAll('#hud .row').length;
      try {
        const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
        const stageEl = document.getElementById('stage');
        out.noToolbar = !document.getElementById('petbar') && !document.getElementById('toolPicker') && !!document.getElementById('radialMenu');
        out.toolVisualHand = !!(document.getElementById('toolVisual') && document.getElementById('toolVisual').querySelector('svg'));
        const hitX=Math.round(innerWidth/2),hitY=Math.round(innerHeight*0.54);
        // hovering the pet hides the system cursor and shows the tool cursor
        stageEl.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: hitX, clientY: hitY, pointerId: 9 }));
        await sleep(50);
        out.toolCursorHidden = document.body.classList.contains('tool-cursor') && document.getElementById('toolVisual').classList.contains('show');
        // Short right click starts a stroke without opening the menu.
        stageEl.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 2, pointerId: 11, clientX: hitX, clientY: hitY, screenX: 120, screenY: 190 }));
        await sleep(60);
        out.cursorHiddenRightHold = document.body.classList.contains('tool-cursor');
        stageEl.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 2, pointerId: 11, clientX: hitX, clientY: hitY, screenX: 120, screenY: 190 }));
        await sleep(120);
        out.rightClickNoMenu = document.getElementById('radialMenu').classList.contains('hidden');
        out.rightShortPetAnim = /anim-pet/.test(document.getElementById('toolVisual').className);
        // long right press (560ms) opens the radial menu; tool cursor hides and the system cursor returns
        stageEl.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 2, pointerId: 12, clientX: hitX, clientY: hitY, screenX: 120, screenY: 190 }));
        await sleep(820);
        const rm = document.getElementById('radialMenu');
        out.radialOpen = !rm.classList.contains('hidden');
        out.radialToolHidden = !document.body.classList.contains('tool-cursor') && !document.getElementById('toolVisual').classList.contains('show');
        rm.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 120, clientY: 100, pointerId: 15 }));
        await sleep(30);
        out.radialStayHiddenOnMove = !document.body.classList.contains('tool-cursor') && !document.getElementById('toolVisual').classList.contains('show');
        out.radialItems = Array.from(rm.querySelectorAll('.radial-item')).map(function (b) { return b.dataset.tool ? ('tool:' + b.dataset.tool) : ('func:' + b.dataset.func); });
        const wandBtn=rm.querySelector('.radial-item[data-tool="wand"]');
        const r=wandBtn.getBoundingClientRect();
        wandBtn.click();
        out.noClickChoice=!rm.classList.contains('hidden');
        const pick={bubbles:true,button:2,pointerId:12,clientX:r.x+r.width/2,clientY:r.y+r.height/2};
        stageEl.dispatchEvent(new PointerEvent('pointermove',pick));
        stageEl.dispatchEvent(new PointerEvent('pointerup',pick));
        await sleep(320);
        out.toolAfterWand = /tool-wand/.test(document.getElementById('toolVisual').className);
        out.radialClosedAfterPick = rm.classList.contains('hidden');
        // With four toys a reverse detent goes from wand back to hand.
        stageEl.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -120, clientX: hitX, clientY: hitY }));
        await sleep(340);
        out.toolAfterWheel = /tool-hand/.test(document.getElementById('toolVisual').className);
        // left click with hand plays the 2D pat animation
        stageEl.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 13, clientX: hitX, clientY: hitY, screenX: 120, screenY: 190 }));
        out.cursorHiddenLeftClick = document.body.classList.contains('tool-cursor');
        stageEl.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, pointerId: 13, clientX: hitX, clientY: hitY, screenX: 120, screenY: 190 }));
        await sleep(450);
        out.leftClickPatAnim = /anim-pat/.test(document.getElementById('toolVisual').className);
      } catch (e) { out.menuErr = String(e && e.message || e); }
      const c = document.getElementById('stage');
      out.canvas = c ? { w: c.width, h: c.height } : null;
      try {
        const mod = await import('./petModel.js');
        const anm = await import('./animator.js');
        const { lowestVertex } = await import('./rigBounds.js');
        const durations = ${JSON.stringify(Object.fromEntries(Object.entries(core.ACTIONS).map(([key, a]) => [key, a.dur])))};
        const allActs = ['idle', ...Object.keys(durations)];
        out.models = {};
        out.animTest = {};
        out.poseTest = {};
        out.ground = {};
        out.curiousTest = {};
        out.orientationTest = {};
        out.rigOk = true;
        for (const id of ${JSON.stringify(core.BREEDS.map((b) => b.id))}) {
          try {
            const p = mod.buildPet(id);
            let n = 0; p.group.traverse(function(o){ if (o.isMesh) n++; });
            out.models[id] = n;
            out.rigOk = out.rigOk && p.rig.legs.length === 4 && p.rig.legs.every(leg =>
              leg.base && leg.joint && leg.wrist && leg.foot && leg.bend) &&
              !!(p.rig.tail.length >= 3 && p.rig.face.browL && p.rig.torso && p.rig.ribbon);
            let sampleTime = 1;
            const a = new anm.PetAnimator(p.rig, p, () => sampleTime);
            a.setModifiers({ stats: { fullness: 80, hydration: 80, energy: 70, mood: 76, boredom: 20 }, sleeping: false, sick: false, pet: { personality: 'clingy' } });
            const errs = [];
            let floor;
            const lows = {};
            for (const act of allActs) {
              if (window.QPetCore.speciesCommand(id,act)!==act) continue;
              try {
                if (typeof a.moves.actions[act] !== 'function') throw new Error('missing ' + act);
                // Exercise the entry blend, main gesture and recovery on the same rig.
                const ms = durations[act] || 1800;
                a.play(act, ms, act, { mode: 'once' });
                const t0 = a.start;
                let low = Infinity;
                for (const u of [.04, .49, .87]) {
                  sampleTime = t0 + u * ms / 1000;
                  a.update(.04);
                  floor = lowestVertex(p.rig);
                  if (!Number.isFinite(floor) || !Object.values(a.lastPose).every(Number.isFinite)) {
                    throw new Error('non-finite pose at ' + u);
                  }
                  low = Math.min(low, floor);
                }
                lows[act] = Math.round(low * 100) / 100;
              } catch (e) { errs.push(act + ':' + (e && (e.message || e))); }
            }
            try {
              const settle = function(act, mode) {
                a.play(act, 30000, act, { mode: mode || 'once', hold: mode === 'hold', loop: mode === 'loop' });
                a.blendFrom = null;
                a.start -= 4;
                a.update(0.016);
                p.group.updateMatrixWorld(true);
                floor = lowestVertex(p.rig);
                return Math.round(floor * 100) / 100;
              };
              const snap = function() {
                const r=p.rig, hind=r.legs[2], front=r.legs[0];
                const n = value => Math.round(value * 100) / 100;
                const pitch = (a,b) => Math.atan2(b.z-a.z,a.y-b.y);
                const bend = leg => n(pitch(leg.joint,leg.wrist)-pitch(leg.base,leg.joint));
                return {
                  y:n(r.torso.position.y), sq:n(r.torso.scale.z),
                  hip:n(pitch(hind.base,hind.joint)), knee:bend(hind),
                  hock:n(pitch(hind.wrist,hind.foot.position)-pitch(hind.joint,hind.wrist)),
                  elbow:bend(front), minY:n(floor)
                };
              };
              settle('idle'); const idleS = snap();
              if (!isFinite(idleS.minY)) {
                const bad = [];
                p.group.updateMatrixWorld(true);
                p.group.traverse(function(ob){
                  if (!ob.isMesh) return;
                  const e = ob.matrixWorld.elements;
                  let badM = false; for (let q = 0; q < 16; q++) if (!isFinite(e[q])) badM = true;
                  const pos = ob.geometry && ob.geometry.attributes && ob.geometry.attributes.position;
                  let badG = false;
                  if (pos) for (let q = 0; q < Math.min(pos.count, 80); q++) if (!isFinite(pos.getX(q)) || !isFinite(pos.getY(q)) || !isFinite(pos.getZ(q))) { badG = true; break; }
                  if ((badM || badG) && bad.length < 6) bad.push((badM ? 'M:' : '') + (badG ? 'G:' : '') + (ob.geometry.type || '?') + '@' + ob.position.toArray().map(function(v){return Math.round(v*100)/100;}).join('/'));
                });
                out.nanDebug = bad.join(' ; ');
              }
              settle('stand', 'hold'); const standS = snap();
              settle('sit', 'hold'); const sitS = snap();
              settle('lie', 'hold'); const lieS = snap();
              settle('sleep', 'hold'); const sleepS = snap();
              out.poseTest[id] = { idle: idleS, stand: standS, sit: sitS, lie: lieS, sleep: sleepS };
              out.ground[id] = { idle: idleS.minY, sit: sitS.minY, lie: lieS.minY, sleep: sleepS.minY, lowestAction: Object.keys(lows).sort(function(x, y){ return lows[x] - lows[y]; }).slice(0, 3).map(function(k){ return k + '=' + lows[k]; }).join(',') };
              a.play('groom', 3000, 'groom', { mode: 'loop', loop: true });
              for (let k = 0; k < 3; k++) a.update(0.016);
              a.setModifiers({ stats: { fullness: 80, hydration: 80, energy: 70, mood: 76, boredom: 20 }, sleeping: true, sick: false, pet: { personality: 'clingy' } });
              a.update(0.016);
              floor = lowestVertex(p.rig);
            } catch (e) { errs.push('pose:' + (e && (e.stack || e.message || e))); }
            try {
              a.setModifiers({ stats: { fullness: 80, hydration: 80, energy: 70, mood: 76, boredom: 20 }, sleeping: false, sick: false, pet: { personality: 'clingy' } });
              a.play('daze', 30000, 'daze', { mode: 'hold', hold: true });
              a.blendFrom = null;
              a.start -= 4;
              a.setCuriousTarget({ active: true, tx: 0.9, ty: -0.5 });
              for (let k = 0; k < 30; k++) a.update(0.05);
              const yawOn = Math.round(p.rig.root.rotation.y * 100) / 100;
              const headYOn = Math.round(p.rig.head.rotation.y * 100) / 100;
              const headXOn = Math.round(p.rig.head.rotation.x * 100) / 100;
              const wOn = Math.round(a.curiousW * 100) / 100;
              a.setCuriousTarget({ active: false, tx: 0, ty: 0 });
              for (let k = 0; k < 70; k++) a.update(0.05);
              out.curiousTest[id] = { yawOn: yawOn, headYOn: headYOn, headXOn: headXOn, wOn: wOn, wOff: Math.round(a.curiousW * 100) / 100 };
              a.setCuriousTarget({ active: false, tx: 0, ty: 0 });
              // ---- orientation controller: rest bias, notice pulse, action lock, graded turning ----
              const round2 = (v) => Math.round(v * 100) / 100;
              const holdPlay = (act) => { a.play(act, 30000, act, { mode: 'hold', hold: true }); a.blendFrom = null; a.start -= 4; };
              a.setModifiers({ stats: { fullness: 80, hydration: 80, energy: 70, mood: 76, boredom: 20 }, sleeping: false, sick: false, pet: { personality: 'clingy' } });
              a.setDragTarget({ active: false, tx: 0, ty: 0 });
              a.setPresence({ rest: { yaw: 0.42, pitch: 0.14 }, cursor: { tx: 0, ty: 0 } });
              holdPlay('idle');
              for (let k = 0; k < 70; k++) a.update(0.05);
              const restFacingYaw = round2(a.facingYaw), restFacingPitch = round2(a.facingPitch);
              // notice pulse: head moves, body stays
              a.setPresence({ rest: { yaw: 0, pitch: 0 }, cursor: { tx: 0, ty: 0 } });
              for (let k = 0; k < 90; k++) a.update(0.05);
              holdPlay('idle');
              a.triggerNotice(0.8, -0.5);
              for (let k = 0; k < 10; k++) a.update(0.05);
              const noticeHeadYaw = round2(a.headYaw), noticeBodyYaw = round2(a.bodyYaw), noticeWOn = round2(a.noticeW), noticeSource = a.orientationSource;
              a.notice.until = 0;
              for (let k = 0; k < 30; k++) a.update(0.05);
              // locked action ignores rest/typing/notice
              a.setPresence({ rest: { yaw: 0.42, pitch: 0.14 }, cursor: { tx: 0, ty: 0 } });
              holdPlay('groom');
              a.triggerNotice(0.8, -0.5);
              for (let k = 0; k < 30; k++) a.update(0.05);
              const lockedFacing = round2(a.facingYaw), lockedSource = a.orientationSource;
              a.notice.until = 0;
              // graded turn when resting bias flips: speed caps + turn hook intensity
              a.setPresence({ rest: { yaw: 0.42, pitch: 0 }, cursor: { tx: 0, ty: 0 } });
              holdPlay('idle');
              for (let k = 0; k < 80; k++) a.update(0.05);
              a.setPresence({ rest: { yaw: -0.42, pitch: 0 }, cursor: { tx: 0, ty: 0 } });
              let turnPeak = 0, maxHeadStep = 0, maxBodyStep = 0, prevHY = a.headYaw, prevBY = a.bodyYaw;
              for (let k = 0; k < 80; k++) {
                a.update(0.05);
                turnPeak = Math.max(turnPeak, a.turnK);
                maxHeadStep = Math.max(maxHeadStep, Math.abs(a.headYaw - prevHY));
                maxBodyStep = Math.max(maxBodyStep, Math.abs(a.bodyYaw - prevBY));
                prevHY = a.headYaw; prevBY = a.bodyYaw;
              }
              out.orientationTest[id] = {
                restFacingYaw: restFacingYaw, restFacingPitch: restFacingPitch,
                noticeWOn: noticeWOn, noticeHeadYaw: noticeHeadYaw, noticeBodyYaw: noticeBodyYaw, noticeSource: noticeSource,
                lockedFacing: lockedFacing, lockedSource: lockedSource,
                turnPeak: round2(turnPeak), maxHeadStep: round2(maxHeadStep), maxBodyStep: round2(maxBodyStep), endFacing: round2(a.facingYaw)
              };
            } catch (e) { errs.push('orient:' + (e && (e.stack || e.message || e))); }
            out.animTest[id] = errs.length ? errs.slice(0, 5).join(' | ') : 'ok';
            mod.disposePet(p);
          } catch (e) { out.models[id] = 'ERR ' + (e && (e.message || e)); out.animTest[id] = 'buildERR'; }
        }
      } catch (e) { out.petModelErr = String(e && (e.stack || e.message || e)); }
      try {
        const r1 = await window.qpet.interact('pet');
        out.interactOk = !!(r1 && r1.state);
        out.gestures = {};
        for (const phrase of ['站起来','跑起来','挠挠痒','抖抖毛','挥挥手','眨一只眼','母鸡蹲','吐舌头','动动耳朵']) {
          const response = await window.qpet.chat(phrase);
          out.gestures[phrase] = response && response.action;
        }
        const r2 = await window.qpet.chat('过来');
        out.chatReply = r2 && r2.reply;
        const st = await window.qpet.getState();
        out.stateActivity = st.activity;
        out.stats = st.stats;
        const oldPet = await window.qpet.getState();
        const us = await window.qpet.adoptSlot({slot:1,breed:'american',name:'银豆',confirmed:true});
        const firstMeal = await window.qpet.interact('feed');
        const invite = await window.qpet.chat('击掌');
        const highFive = await window.qpet.interact('pat','offered');
        const comfort = await window.qpet.chat('今天好累，抱抱我');
        const memory = await window.qpet.chat('还记得我们的回忆吗');
        const british = await window.qpet.adoptSlot({slot:2,breed:'british',confirmed:true});
        const shy = await window.qpet.interact('pet','head');
        const decline = await window.qpet.interact('pet','tail');
        const recovered = await window.qpet.updatePet({breed:'american'});
        const original = await window.qpet.updatePet({breed:oldPet.pet.breed});
        out.life = {
          american:us.pet.personality, highFive:invite.action==='flex_paw' && highFive.touch?.style==='highfive',
          comfort:comfort.action==='head_tilt' && memory.reply.includes('第一次'),
          privateRecords:!british.memory.items.some(e=>e.text.includes('抱抱我')) && recovered.memory.items.some(e=>e.text.includes('抱抱我')) && !recovered.companions,
          regions:shy.touch?.style==='shy' && decline.touch?.style==='dislike' && decline.state.stats.mood < shy.state.stats.mood,
          mealSaved:firstMeal.ok && recovered.lastMealAt===firstMeal.state.lastMealAt && recovered.life.firsts.highfive>0,
          restored:original.pet.name===oldPet.pet.name && original.life.met===oldPet.life.met &&
            original.life.bond===oldPet.life.bond && !original.life.firsts.highfive,
          independent:us.pet.name!==british.pet.name && recovered.pet.name===us.pet.name
        };

        out.lockedPet=!(await window.qpet.updatePet({breed:'husky'}));
        const r3 = await window.qpet.updatePet({ breed: 'british' });
        out.breedAfter = r3 && r3.pet && r3.pet.breed;
        await new Promise(function(res){ setTimeout(res, 600); });
        const r4 = await window.qpet.updatePet({ breed: 'siamese' });
        out.breedBack = r4 && r4.pet && r4.pet.breed;
        const c1 = await window.qpet.saveConfig({ llm: { enabled: false, baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' }, autonomySeconds: 45, sleepAutonomyMinutes: 45, alwaysOnTop: true, clickThrough: true, debug: { enabled: true, action: true, expression: true, state: true, camera: true } });
        out.cfgOk = !!(c1 && c1.llm && c1.llm.model && c1.autonomySeconds === 45 && c1.sleepAutonomyMinutes === 45 && c1.debug && c1.debug.enabled === true);
        await new Promise(function(res){ setTimeout(res, 400); });
        out.noInlineDebug = !document.getElementById('debugBox');
        const c2 = await window.qpet.setApiKey('');
        out.keyOk = !!(c2 && c2.hasKey === false);
        out.rosterOk=!window.qpet.resetState && (await window.qpet.bootstrap()).keeper.used===3;
        try { window.qpet.setHover(true); window.qpet.setHover(false); await window.qpet.openSettings(); out.settingsCallOk = true; } catch (e) { out.settingsCallOk = 'ERR ' + e.message; }
      } catch (e) { out.ipcErr = String(e && (e.stack || e.message || e)); }
      await new Promise(function(res){ setTimeout(res, 500); });
      out.errAfter = (document.getElementById('err')||{}).textContent || '';
      return out;
    })()`);
  } catch (e) {
    res = { evalError: String(e && (e.stack || e.message || e)) };
  }

  // A right hold is the only way to open the wheel.
  res.menuBtns = res.radialItems?.length;
  res.menuClosed = res.radialClosedAfterPick;
  res.menuHoverNoHud = res.radialStayHiddenOnMove;
  // external tray-hover peek IPC (Windows notification area hover)
  try {
    const sleep = function (ms) {
      return new Promise(function (r) {
        setTimeout(r, ms);
      });
    };
    sendToRenderer('pet:ui', 'hud-hover');
    await sleep(90);
    const shown = await win.webContents.executeJavaScript(
      "!document.getElementById('hud').classList.contains('hidden')"
    );
    sendToRenderer('pet:ui', 'hud-hover-end');
    await sleep(90);
    const hidden = await win.webContents.executeJavaScript(
      "document.getElementById('hud').classList.contains('hidden')"
    );
    res.trayHud = { shown: shown, hidden: hidden };
    // hidden whole pet: tray peek must not show the window or HUD
    win.hide();
    await sleep(80);
    const visibleAfterHide = win.isVisible();
    res.debugHiddenWithPet = !!debugWin && !debugWin.isVisible();
    showTrayPeek();
    await sleep(80);
    res.trayHiddenNoPeek = { hiddenBefore: !visibleAfterHide, stillHidden: !win.isVisible() };
    win.show();
    await sleep(120);
    if (debugWin) {
      const info = await debugWin.webContents.executeJavaScript(`(async()=>{
        const el=document.getElementById('debugBox'), until=performance.now()+6000;
        // A restored renderer sends metrics on its next active sample, not
        // necessarily before the separate debug surface paints its first frame.
        while(!el.textContent&&performance.now()<until)await new Promise(r=>setTimeout(r,50));
        const r=el.getBoundingClientRect();
        return {text:el.textContent,inside:r.top>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1};
      })()`);
      res.debugText = info.text.split('\n').join(' | ');
      res.debugShown =
        debugWin.isVisible() &&
        info.inside &&
        ['动作:', '表情:', 'LLM:', '朝向:'].every((k) => info.text.includes(k));
      res.debugSeparate = !debugWin.isFocused() && res.noInlineDebug && res.debugHiddenWithPet;
      res.sizes = {};
      for (const size of ['small', 'large', 'medium']) {
        const saved = await win.webContents.executeJavaScript(`window.qpet.saveConfig({petSize:'${size}'})`);
        const dims = await win.webContents.executeJavaScript(
          `new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done([innerWidth,innerHeight]))))`
        );
        const b = win.getBounds(),
          d = debugWin.getBounds(),
          area = screen.getDisplayMatching(b).workArea;
        const expected = petBounds(size, area);
        const aside =
          d.x + d.width <= b.x || b.x + b.width <= d.x || d.y + d.height <= b.y || b.y + b.height <= d.y;
        res.sizes[size] = {
          dims,
          ok:
            saved.petSize === size &&
            aside &&
            Math.abs(expected.width - dims[0]) <= 1 &&
            Math.abs(expected.height - dims[1]) <= 1
        };
      }
    }
  } catch (e) {
    res.trayHud = { error: String(e && (e.message || e)) };
  }

  let settingsRes = null;
  try {
    if (settingsWin && !settingsWin.isDestroyed()) {
      await new Promise(function (r) {
        setTimeout(r, 700);
      });
      settingsRes = await settingsWin.webContents.executeJavaScript(`({
        versions: ['version','aboutVersion'].map(id=>document.getElementById(id).textContent),
        hasWeather: !!document.getElementById('inWeatherEnabled'),
        sizeChoices: [...document.querySelectorAll('#inPetSize input')].map(el=>el.value),
        hasNewControls: ['inPetSize','inBedding','inRoomMode','inRoomTemp','inBriefing','inContext'].every(k=>document.getElementById(k)),
        hasSleep: !!document.getElementById('inSleepAuto'),
        hasAutoSec: !!document.getElementById('inAutoSec'),
        hasDebug: !!document.getElementById('inDebugEnabled'),
        hasNoPersonalitySelect: !document.getElementById('inPersonality'),
        breedIntroHasPersonality: (document.querySelector('#breedGrid .breed-btn small') || {}).textContent || '',
        debugChecks: ['inDebugAction','inDebugExpr','inDebugState','inDebugCamera'].map(function(id){ return !!document.getElementById(id); }).join(','),
        breedBtns: document.querySelectorAll('#breedGrid .breed-btn').length,
        homeSlots:document.querySelectorAll('#breedGrid [data-slot]').length,
        err: (document.getElementById('err')||{}).textContent || ''
      })`);
    }
  } catch (e) {
    settingsRes = { error: String((e && e.message) || e) };
  }

  clearInterval(typingTimer);
  if (scheduler) {
    clearInterval(scheduler);
    scheduler = null;
  }
  if (fastTimer) {
    clearInterval(fastTimer);
    fastTimer = null;
  }
  if (compactTimer) {
    clearTimeout(compactTimer);
    compactTimer = null;
  }
  let brain = null;
  try {
    mockRequests.length = 0;
    const mock = await startMockLLM();
    try {
      brain = await runBrainTests(mock.port);
    } finally {
      mock.server.closeAllConnections();
      await new Promise((r) => mock.server.close(r));
    }
  } catch (e) {
    brain = { error: String(e && (e.stack || e.message || e)) };
  }
  // poop icon button at the pet's lower-right: shown when soiled, overdue style, click to scoop
  try {
    const sleepP = function (ms) {
      return new Promise(function (r) {
        setTimeout(r, ms);
      });
    };
    state = core.createState('siamese', '小暹');
    state.memory = memory.createMemory();
    state.counters = { date: todayStr(), drags: 0, pats: 0 };
    state.poop = { has: true, at: Date.now() - 26 * 3600000 };
    clearTimeline();
    broadcastState();
    await sleepP(220);
    const before = await win.webContents.executeJavaScript(
      "(function(){var b=document.getElementById('poopBtn'); return {exists:!!b, visible:!!b&&!b.classList.contains('hidden'), overdue:!!b&&b.classList.contains('overdue'), title:(b&&b.title)||''};})()"
    );
    await win.webContents.executeJavaScript("document.getElementById('poopBtn').click()");
    await sleepP(260);
    const after = await win.webContents.executeJavaScript(
      "(function(){var b=document.getElementById('poopBtn'); return {hidden:!!b&&b.classList.contains('hidden'), label:(b&&b.getAttribute('aria-label'))||''};})()"
    );
    res.poopUi = {
      before: before,
      after: after,
      cleared: !(state.poop && state.poop.has),
      action: timeline && timeline.active && timeline.active.action
    };
  } catch (e) {
    res.poopUi = { error: String(e && (e.message || e)) };
  }

  let dataCheck = null;
  try {
    const cfgPath = filePath('config.json');
    dataCheck = {
      dir: dataDir(),
      cfgExists: fs.existsSync(cfgPath),
      cfgIsInQpet: cfgPath.indexOf(path.join(smokeHome, '.qpet')) === 0
    };
    if (dataCheck.cfgExists) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      dataCheck.hasDebug = !!parsed.debug;
    }
    const logPath = filePath('llm.log');
    dataCheck.llmLogExists = fs.existsSync(logPath);
    if (dataCheck.llmLogExists) {
      const lines = fs
        .readFileSync(logPath, 'utf8')
        .trim()
        .split('\n')
        .map(function (l) {
          try {
            return JSON.parse(l);
          } catch (e) {
            return null;
          }
        })
        .filter(Boolean);
      dataCheck.llmLogCount = lines.length;
      dataCheck.hasRequest = lines.some(function (x) {
        return x.type === 'request' && x.messages>0 && !x.url && !x.content;
      });
      dataCheck.hasResponse = lines.some(function (x) {
        return x.type === 'response' && !x.content && !x.tool_calls && (x.hasText || x.tools>0);
      });
      dataCheck.llmLogInQpet = logPath.indexOf(path.join(smokeHome, '.qpet')) === 0;
    }
  } catch (e) {
    dataCheck = { error: String((e && e.message) || e) };
  }
  // A packaged app's ASAR is read-only. Tests run in a private working directory.
  const reportDir = app.isPackaged ? process.cwd() : APP_ROOT;
  fs.writeFileSync(
    path.join(reportDir, 'smoke-result.json'),
    JSON.stringify(
      { res: res, settings: settingsRes, brain: brain, data: dataCheck, logs: smokeLogs },
      null,
      2
    )
  );
  // On Windows Chromium can keep GPU cache files open until app.exit().
  // Remove the fixture data first; the smoke runner owns the outer sandbox.
  if (smokeHome) {
    fs.rmSync(dataDir(), { recursive: true, force: true, maxRetries: 2 });
    try {
      fs.rmSync(smokeHome, { recursive: true, force: true });
    } catch (e) {
      if (!['EBUSY', 'EPERM', 'ENOTEMPTY'].includes(e.code)) throw e;
    }
  }
  app.exit(brain?.error || res?.errAfter || settingsRes?.err || smokeLogs.some((x) => x.level >= 3) ? 1 : 0);
}
