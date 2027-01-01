import {furTouch,contactBeat} from '../mobile/gardenTouch.js';
import {maker,makerReady,makerComposed,makerFinished} from './maker.js';
import {setupNestGreeting} from './nestGreeting.js';
import {firstQuality} from './deviceQuality.js';
import { Nook } from './nook.js';
import {giftNotice} from './keepsakeAlbum.js';
import { bubblePages } from './petSpeech.js';
import { footContacts } from './pawTiming.js';
import { PetGallery } from './gallery.js';
import { Playdate } from './playdate.js';
import { WeatherRoom } from './weatherRoom.js';
import { PetSound } from './sound.js';
import { renderFlight } from './flight.js';
import { Atmosphere } from './atmosphere.js';
import { preparePlace } from './scenery.js';
import {tales} from './tales.js';
import { invitedVisitor } from './visitors.js';
import { EdgeTab } from './edgeTab.js';
import { Parcel } from './parcel.js';
import { Guide } from './guide.js';
import { lessonOpen } from './lesson.js';
import { Adventure } from './adventure.js';
import { Orbit } from './orbit.js';
import {Shortcuts} from './shortcuts.js';
import { Handoff, greetingKind } from './handoff.js';
import {stroke,contactPreview} from './strokes.js';
import { contactAt } from './contact.js';
import { Accessories, lightProps } from './accessories.js';
import { icon, handCursor } from './icons.js';
import { careSample,careGains } from './careGain.js';
import {careIcon,updateCareLevels} from './careLevels.js';
import {Invitation,offeredPaw} from './invitation.js';
import {Lab} from './lab.js';
const lab=new Lab();
const core = window.QPetCore;
let props = null,
  handoff = null,
  latestAction = null,
  propVisible = false;
import * as THREE from './three.js';
import { buildPet, disposePet } from './petModel.js';
import { PetAnimator } from './animator.js';
import {outsideLight} from './daylight.js';
import {PortraitLens} from './portraitLens.js';
import {FrameBudget,styleFor,SurfaceFrames,foregroundRate,overlayRatio,overlayCadence,reflexInMotion} from './frameBudget.js';
import { framePet, hitsPet, petSpan, stagePixelRatio } from './framing.js';
import {miniDetail} from './miniDetail.js';
import { ScreenShadow } from './screenShadow.js';

const $ = (s) => document.querySelector(s);
import { Listening } from './listening.js';
const listening=new Listening();
import { CursorVisit } from './cursorVisit.js';
const qpet = window.qpet;
const cursorVisit=new CursorVisit(on=>qpet.companionMode?.(on?'cursor':'cursor-end'));
const platform = window.QPetPlatform;
const sound = new PetSound();
let weather,playdate=null,visitingGallery=null,joining=null;
const nook=new Nook(qpet,{toast:showToast,refresh:refreshHover,act:radialAction,
  snapshot:()=>({state,weather,actor:animator,sound,prefs,night:platform.night(prefs),
    tiny:config?.floating&&!config.capabilities.tablet,
    busy:!!(handoff||previewTimer||config.docked||yarn?.active||config.paused)})});
nook.worldGuests=()=>{
  if(!yarn?.inRoom||!yarn.company)return false;
  nook.close();
  nook.end();
  void yarn.company.open();
  return true;
};
nook.visit=async(id)=>{
  if(nook.worldGuests())return;
  if(!animator||nook.friend||handoff||previewTimer||config.docked||yarn?.active||config.paused)return;
  const job=joining={};
  nook.end();
  nook.friend='loading';
  try{
    const record=await qpet.invite(id);
    if(job!==joining){
      if(record)qpet.visit(record.token,'end');
      return;
    }
    if(!record){
      finishVisit();
      return showToast('朋友这会儿想歇歇，稍后再试吧');
    }
    job.token=record.token;
    visitingGallery=new PetGallery(config.capabilities.touch?.087:.157,1);
    visitingGallery.select([{id,outfit:record.view.outfit}],guest=>{
      if(job!==joining)return;
      atmosphere.clear();
      orbit.reset();
      typingTarget.active=false;
      invitation.end();
      hideToolFx();
      cancelTap();
      playdate=new Playdate(scene,animator,guest,record,qpet.visit);
      nook.friend=id;
      document.body.dataset.guest=id;
      joining=null;
      if(nook.opened)nook.show();
      refreshHover();
    });
  }catch{
    if(job!==joining)return;
    finishVisit();
    showToast('没邀请成功，等一会儿再试吧');
  }
};
nook.leave=()=>{
  if(playdate)playdate.goodbye();
  else finishVisit();
};
function finishVisit(resume=true){
  if(!nook.friend)return;
  if(joining?.token)qpet.visit(joining.token,'end');
  joining=null;
  if(playdate){
    playdate.dispose();
    playdate=null;
    camCur.ready=false;
    if(resume)resumePet();
  }
  visitingGallery?.close();
  visitingGallery=nook.friend=null;
  delete document.body.dataset.guest;
  if(nook.opened)nook.show();
  refreshHover();
}
function visitTarget(x,y){
  return playdate?.pick(camera,x*2/innerWidth-1,1-y*2/innerHeight);
}
const invitation=new Invitation(kind=>{
  if(kind==='ball')return performToolAction('left',{part:'offer'});
  if(kind==='paw'||kind==='hold'){
    const parent=offeredPaw(animator);
    if(parent)performToolAction('left',{parent,part:'paw',local:new THREE.Vector3(0,0,.182)});
    return;
  }
  // Food and water still need explicit confirmation in the wheel.
  if(!rightPress&&!radialOpen){
    const press=rightPress={touch:true,persistent:true,id:-1,x:innerWidth/2,y:innerHeight/2,request:kind};
    openRadialMenu(press);
  }
});
const edge = new EdgeTab(() => qpet.undock());
const guide = new Guide(() => {
  delete document.body.dataset.arriving;
  config.hintGestureSeen = true;
  qpet.markHintSeen();
  refreshHover();
}, () => qpet.openSettings('brain'), {
  arrival(kind){
    if(arrival||parcel||!pet)return;
    arrival=kind;
    firstMeeting();
  },
  ready:()=>!!animator&&!dragState&&!rightPress&&!radialOpen&&!chatOpen&&!handoff&&!previewTimer&&
    !config.paused&&!config.floating&&!config.docked&&!config.settingsOpen&&!document.hidden&&
    !config.worldActive&&!yarn?.inRoom&&!shortcuts?.open&&!nook.opened&&!playdate&&!parcel&&!arrival&&
    !$('#maker')?.getClientRects().length,
  world:()=>config.capabilities.touch?$('#worldMode')?.click():qpet.world?.('open'),
  refresh:refreshHover
});
let parcel=null, arrival=null;
const unwrap=document.createElement('button');
unwrap.id='openParcel';unwrap.type='button';unwrap.hidden=true;
unwrap.innerHTML=`<svg aria-hidden="true" viewBox="0 0 86 94" fill="none" stroke-linejoin="round" stroke-linecap="round">
  <circle cx="22" cy="19" r="13" stroke="#fff9dc" stroke-width="3"/>
  <path d="M35 75C29 72 13 65 11 58C10 52 15 48 20 50L31 55L17 25C13 16 24 12 28 20L38 40C37 32 45 30 49 35C51 28 58 27 62 32C70 28 73 34 77 44C81 54 80 60 76 67L78 72L50 85C47 82 45 79 35 75Z" fill="#fffbee" stroke="#aa674c" stroke-width="3"/>
  <path d="M47 83L77 69L81 77L51 91Z" fill="#ffb99a" stroke="#aa674c" stroke-width="3"/>
</svg><span>点点盒子，和我见面吧</span>`;
document.body.append(unwrap);
function openParcel(){
  if(!parcel?.unwrap())return;
  unwrap.hidden=true;
  if(!state.preferences?.quiet&&!platform.night(prefs))sound.effect({clip:'tuck',rate:1.24,level:.2},sound.motion);
}
guide.shade.firstChild.append(unwrap.querySelector('svg').cloneNode(true));
unwrap.onclick=openParcel;
function clearParcel(keepScene=false){
  if(parcel){
    parcel.dispose();parcel=null;animator.parcel=null;
    $('#skipParcel').hidden=true;
    unwrap.hidden=true;
    delete document.body.dataset.parcel;
    camCur.ready=false;
  }
  if(!keepScene)delete document.body.dataset.arriving;
}
function meet(){
  const kind=arrival;
  if(!kind)return;
  arrival=null;
  clearParcel(true);
  const name=state.pet.name;
  const helloKey=pet.species==='dog'?'汪！我是{0}':'喵～我是{0}';
  const hello=window.qpetI18n.format(helloKey,name);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  guide.start(config,{hello,helloKey,name,breed:pet.breed,friend:kind==='friend',replay:kind==='replay',play(actionId){
    if(reduced||state.sleeping||!core.ACTIONS[actionId])return;
    animator.play(actionId,core.ACTIONS[actionId].dur,'');
  }});
  // Consume the per-pet invitation only when the player can actually see it.
  // A forced exit behind settings or during the lid animation can safely retry.
  if(kind==='first'||kind==='friend'){
    delete state.arrival;
    void qpet.introduced?.(pet.breed);
  }
  if(!reduced&&!state.sleeping){
    const actionId=pet.species==='dog'?'welcome_wag':'wave';
    const dur=core.ACTIONS[actionId].dur;
    animator.play(actionId,dur,hello);
    respondWithSound({actionId,dur,source:'welcome',say:hello});
  }else resumePet();
}
function firstMeeting(){
  if(!arrival||parcel||config.settingsOpen||config.floating||config.docked||config.paused||
      document.hidden||handoff||!animator||!pet)return;
  if(location.hash==='#hello')history.replaceState(null,'',location.pathname);
  document.body.dataset.arriving=arrival;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const brief=arrival==='friend';
  if((brief&&reduced)||arrival==='resume')return meet();
  animator.play('sit',4500,'',{mode:'hold'});
  parcel=new Parcel(scene,pet,true,{manual:!brief,brief,reduced});
  animator.parcel=parcel;
  $('#skipParcel').hidden=false;
  document.body.dataset.parcel='home';
  unwrap.hidden=brief;
  $('#skipParcel').onclick=()=>meet();
  refreshHover();
}
const frames=new SurfaceFrames(loop);
let fastUntil=0;
function stirSurface(ms=900){
  if(!config?.floating||!renderer||config.paused||config.docked||document.hidden)return;
  fastUntil=Math.max(fastUntil,performance.now()+ms);
  frames.soon();
}
let prefs = platform.preferences();
function configureExperience() {
  const view=config?.floating?overlayView:homeView;
  if(view!==camCur){
    orbit.interrupt();
    camCur=view;
    camCur.ready=false;
    camera?.clearViewOffset();
  }else if(config?.paused||config?.docked||document.hidden)orbit.interrupt();
  const previousQuality=styleFor(prefs,config,yarn?.inRoom);
  prefs = platform.preferences(config?.experience);
  if(renderer&&previousQuality!==styleFor(prefs,config,yarn?.inRoom))onResize();
  if(window.qpetI18n.lang!==prefs.language)window.qpetI18n.apply(prefs.language,true);
  document.body.classList.toggle('no-effects', !prefs.scenery);
  const meeting=state && core.mind.meeting(state,Date.now());
  sound.configure(prefs,!!(config?.paused||config?.audioInterrupted||document.hidden||state?.preferences?.quiet||meeting),!!config?.docked,!!config?.floating);
  listening.surface(!!(config?.floating&&prefs.systemEvents&&prefs.listenAlong&&!config.paused&&!config.docked&&!document.hidden));
  weather?.configure(config);
  const wasDocked = edge.side;
  edge.set(config?.docked, state?.pet.breed);
  if(nook.friend&&(config?.floating&&!config.capabilities.tablet||state.sleeping||state.sick||state.preferences?.quiet))
    finishVisit();
  if (config?.docked || config?.paused || document.hidden) {
    atmosphere?.suspend();
    weather?.clear();
    nook.close();nook.end();
    finishVisit();
    frames.cancel();
    fastUntil=0;
    typingTarget.active = false;
    invitation.end();
    if (!wasDocked && config?.docked) {
      endPreview(false);
      if (handoff) finishHandoff();
      for (const e of document.querySelectorAll('.show')) e.classList.remove('show');
    }
  } else if (renderer && !frames.pending) {
    if (wasDocked && animator) {
      camCur.ready = false;
      resumePet();
    }
    onResize();
    clock.getDelta();
    frames.soon();
  }
}
function respondWithSound(event) {
  if (document.hidden || config?.docked || config?.paused || event.source==='ambient') return;
  if (event.actionId === 'blanket') {
    sound.effect({clip:'tuck',rate:0.92,level:0.21},sound.motion);
    return;
  }
  const direct = ['command', 'ui', 'preview','chat'].includes(event.source) ||
    !!(sendBusy || event.directed && event.source !== 'local' && event.source !== 'system');
  if (direct) sound.unlock();
  sound.begin({...event,chat:sendBusy}, state, {
    direct, busy:chatOpen || radialOpen || typingTarget.active, night:platform.night(prefs)
  });
}

let firstPrint=$('#tinyFootsteps');
function clearPrint(){
  if(firstPrint){firstPrint.remove();firstPrint=null;}
}
function showErr(e) {
  clearPrint();
  const el = $('#err');
  if (!el) return;
  el.style.display = 'block';
  el.textContent += (e && (e.stack || e.message || e)) + '\n';
}
window.addEventListener('error', function (e) {
  showErr(
    (e.message || (e.error && e.error.stack) || 'error') + ' @' + (e.filename || '') + ':' + (e.lineno || '')
  );
});
window.addEventListener('unhandledrejection', function (e) {
  showErr('Promise: ' + (e.reason && (e.reason.stack || e.reason.message || e.reason)));
});

let state = null;
let config = null;
let breeds = [];
let renderer = null,lens;
const budget=new FrameBudget();
let firstFrame = true;
let screenShadow = null;
let scene = null;
let adventure,yarn = null,roomUi,desktopRoom,worldGeneration=0,shortcuts;
let skySample;
function worldSky(){
  const h=yarn||desktopRoom?.house;
  const home=h?.api?.household?.(),view=undefined;
  const now=Date.now();
  const lapse=!!h?.navigator?.lapsing;
  if(skySample?.cfg===config&&skySample.lapse===lapse&&skySample.view===view&&skySample.fire===home?.fireLit&&
      skySample.open===home?.windowOpen&&skySample.panes===home?.windowStates&&
      now-skySample.time>=0&&now-skySample.time<(lapse?32:h?.enabled?300:1250))return skySample.data;
  const presented=lapse?h.navigator.timeFrame(config,now):null;
  const data=window.QPetSeasons.scene(presented||config,home,view,now);
  if(h?.layout&&!h.layout.items.some(item=>item.type==='hearth'))data.fireLit=false;
  skySample={cfg:config,view,lapse,fire:home?.fireLit,open:home?.windowOpen,panes:home?.windowStates,time:now,data};
  return data;
}
// The normal desktop pet never pays to build or render a house. The
// renderer, rig, audio clock and IPC listeners stay alive across visits.
async function toggleDesktopRoom(){
  if(!qpet.world||!roomUi)return;
  const generation=++worldGeneration;
  const active=config.worldActive;
  cursorVisit.leave();
  cancelRightPress();hideToolFx();
  orbit.reset();
  if(!active){
    desktopRoom?.leave();
    yarn=null;
    if(animator){
      animator.homeYaw=0;animator.treeScratch=false;
      animator.stroll=animator.habitatGesture=null;
    }
    camCur.ready=false;
    onResize();
    return;
  }
  try{
    const {DesktopRoom}=await import('./desktopRoom.js');
    if(generation!==worldGeneration)return;
    desktopRoom??=new DesktopRoom(qpet,roomUi);
    const house=await desktopRoom.enter();
    if(generation!==worldGeneration||!house)return;
    yarn=house;
    camCur.ready=false;
    onResize();
  }catch(err){
    console.error('Little World',err);
    if(generation===worldGeneration){
      await qpet.world('close');
      showToast('暂时打不开小小世界，请再试一次');
    }
  }
}
let atmosphere = null;
let camera = null;
let pet = null;
let animator = null;
let clock = null;
let bubbleTimer = null;
let toastTimer = null;
let keeper,slotNotice,souvenirNotice;
let hudTimer = null;
let hudExternalMode = false;
let sendBusy = false;
let hoverState = null;
let ignoreMouseAllowed = false;
let chatOpen = false;
let dragState = null;
let clickTimer = null;
let lastTapPoint=null,handExplained=false;
function cancelTap(){
  clearTimeout(clickTimer);
  clickTimer=null;
  lastTapPoint=null;
}
let emoteTimer = null;
let llmStatus = null;
let tools = [];
let currentTool = 'hand';
let pendingTool = null;
let radialOpen = false;
let toolAnimTimer = null;
let rightPress = null;
const typingTarget = { active: false, tx: 0, ty: 0 };
const presenceCtx = { rest: { yaw: 0, pitch: 0 }, cursor: { tx: 0, ty: 0 }, speed: 0,
  surprisesReady: !qpet.onPresence, away: false };
function updatePresence(p) {
  if (!p) return;
  // Wait for the first report on a live bridge. Older hosts report only
  // the cursor and resting orientation and have no explicit away signal.
  presenceCtx.surprisesReady = p.surprisesReady !== false;
  presenceCtx.away = p.away === true;
  if (p.rest) {
    presenceCtx.rest.yaw = Number(p.rest.yaw) || 0;
    presenceCtx.rest.pitch = Number(p.rest.pitch) || 0;
  }
  if (p.cursor) {
    presenceCtx.cursor.tx = Number(p.cursor.tx) || 0;
    presenceCtx.cursor.ty = Number(p.cursor.ty) || 0;
  }
  presenceCtx.speed = Number(p.speed) || 0;
}
const dragFacing = { active: false, tx: 0, ty: 0 };
function carryMotion(dx,dy){
  if(config?.floating){
    fastUntil=Math.max(fastUntil,performance.now()+(dx===null?750:240));
  }
  if(dx===null){
    dragFacing.active=false;
    dragFacing.tx=dragFacing.ty=0;
    return;
  }
  const len=Math.hypot(dx,dy);
  if(len>.5){
    const mag=Math.min(1,len/10);
    dragFacing.tx=dragFacing.tx*.65+dx/len*mag*.35;
    dragFacing.ty=dragFacing.ty*.65+dy/len*mag*.35;
  }
  dragFacing.active=true;
}
// Android moves one WebView between hosts. Only the app owns the orbit
// gestures. The overlay fits the current pose without borrowing its zoom,
// pan or the previous host's interpolated shooting distance.
const homeView = { theta: 0.62, phi: 1.24, dist: 12.3, tx: 0.35, ty: 1.88, tz: 0.05 };
const overlayView={...homeView,zoom:1,orbitYaw:0,orbitPitch:0,fullBody:true};
let camCur=homeView;
const orbit = new Orbit(homeView);
const pointer = { x: 0, y: 0 };
const lastMouse = { x: 0, y: 120 };

const STAT_DEFS = [
  { key: 'mood', label: '心情', icon: '😊', color: '#ff9fd0' },
  { key: 'fullness', label: '饱食', icon: '🍖', color: '#ffb35c' },
  { key: 'hydration', label: '水分', icon: '💧', color: '#5cc8ff' }
];

const TOOL_SVGS = {
  ...Object.fromEntries(['box','duck','pom'].map(id=>[id,icon(id).replaceAll('"22"','"44"').replace('currentColor','#79533f')])),
  hand: handCursor,
  wand: `<svg viewBox="0 0 64 64" aria-hidden="true"><line x1="10" y1="55" x2="40" y2="25" stroke="#9a5c2e" stroke-width="4.2" stroke-linecap="round"/><path d="M40 24 C48 8 60 10 56 22 C54 31 44 32 40 24Z" fill="#ff8fb3" stroke="#7a3d5a" stroke-width="2"/><path d="M42 23 C36 12 30 12 31 22 C32 28 38 29 42 23Z" fill="#ffd166" stroke="#7a5a2a" stroke-width="2"/><circle cx="54" cy="14" r="2.4" fill="#fff2a8"/><circle cx="35" cy="12" r="1.8" fill="#fff2a8"/></svg>`,
  frisbee: `<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="35" rx="26" ry="10" fill="#ff8b3d" stroke="#7a3d18" stroke-width="2.4"/><ellipse cx="32" cy="33" rx="15" ry="5" fill="#ffd166" stroke="#9a5a20" stroke-width="1.6"/><path d="M11 33 q21 -11 42 0" fill="none" stroke="#fff4d6" stroke-width="1.6" opacity="0.75"/></svg>`
};

function breedOf(id) {
  return breeds.find((b) => b.id === id) || { id: 'siamese', name: '暹罗猫', desc: '', species: 'cat' };
}

// ---------- Three.js stage ----------
const drawingSize=new THREE.Vector2();
let drawnDpr=0;
function onResize() {
  if (!renderer) return;
  const sized=radialOpen||!!document.querySelector('#settingsSheet.lab');
  const w = sized ? $('#stage').clientWidth : window.innerWidth,
    h = sized ? $('#stage').clientHeight : window.innerHeight;
  if (!w || !h) return;
  const world=!!(config?.worldActive||yarn?.inRoom),quality=styleFor(prefs,config,world);
  budget.begin(config?.floating?'float':world?'world':'pet',quality);
  drawnDpr=window.devicePixelRatio||1;
  const ratio=budget.scale*(config?.floating?
    overlayRatio(w,h,drawnDpr,quality,config.conserve):
    stagePixelRatio(w,h,drawnDpr,!!config?.capabilities.touch,quality,world));
  miniDetail(pet,!!config?.floating,quality,w,config?.conserve);
  const size=renderer.getSize(drawingSize);
  if(config?.capabilities?.touch&&(size.x!==w||size.y!==h))camCur.ready=false;
  if(size.x!==w||size.y!==h||renderer.getPixelRatio()!==ratio)
    renderer.setDrawingBufferSize(w,h,ratio);
  if(config?.floating)screenShadow?.park();
  else screenShadow?.resize();
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function initThree() {
  const canvas = $('#stage');
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: config?.capabilities?.touch?'default':'high-performance'
  });
  renderer.setClearColor(0x000000, 0);
  if(prefs.qualityPending){
    const choice=firstQuality(renderer,!!config?.capabilities?.touch);
    prefs=config.experience=platform.preferences(prefs,choice);
    // Only send the resolved tiers to the host. Save after initThree has
    // finished because the mobile host broadcasts config events inline.
    queueMicrotask(()=>qpet.saveConfig({experience:choice}).catch(()=>{}));
  }
  if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
  else renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  scene = new THREE.Scene();
  weather=new WeatherRoom(scene);
  weather.configure(config);
  atmosphere = new Atmosphere(scene,()=>lab.active?lab.now:performance.now()/1000,Math.random,
    (breed,id,outcome)=>qpet.rememberVisitor?.(breed,id,outcome));
  lightProps(scene);
  camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
  camera.lookAt(0.35, 2.0, 0.05);
  onResize();
  lens=new PortraitLens(renderer);
  screenShadow = new ScreenShadow(renderer);
  if(config?.floating)screenShadow.park();
  window.addEventListener('resize', onResize);
  // On a mixed-DPI desktop a monitor handoff need not change the CSS bounds.
  function followDpi(){
    window.matchMedia?.('(resolution: '+window.devicePixelRatio+'dppx)')?.addEventListener?.('change',()=>{
      onResize();followDpi();
    },{once:true});
  }
  followDpi();
  clock = new THREE.Clock();
  loop();
}

let fpsSmoothed = 60;
let debugAccum = 0;
function updateDebug(dt) {
  const dbg = config?.debug;
  if (!dbg?.enabled || document.hidden) return;
  debugAccum += dt;
  if (debugAccum < 0.12) return;
  debugAccum = 0;
  if (dt > 0) fpsSmoothed = fpsSmoothed * 0.85 + (1 / Math.max(0.001, dt)) * 0.15;
  const lines = [];
  {
    const sz = llmStatus || {};
    let lt;
    if (!sz.ready)
      lt =
        sz.reason && sz.reason !== '未启用'
          ? '未启用（' + sz.reason + '，本地规则驱动）'
          : '未启用（本地规则驱动）';
    else if (sz.busy) lt = '驱动中 · ' + (sz.phase || '请求中');
    else lt = '待命';
    if (sz.lastAt) {
      const d = new Date(sz.lastAt);
      const hh =
        String(d.getHours()).padStart(2, '0') +
        ':' +
        String(d.getMinutes()).padStart(2, '0') +
        ':' +
        String(d.getSeconds()).padStart(2, '0');
      lt += ' · 上次 ' + (sz.lastSource || '?') + ' ' + hh;
    }
    if (sz.lastError) lt += ' · 错误: ' + sz.lastError.slice(0, 22);
    lines.push('LLM: ' + lt);
    const d = sz.stats;
    if (d && sz.ready) {
      const total = d.local + d.model;
      const count = Object.values(d.fallbacks).reduce((n, k) => n + k, 0);
      const cached = d.cacheBase ? `${d.cached} (${Math.round((d.cached * 100) / d.cacheBase)}%)` : '未知';
      lines.push(`今日 ${d.requests} 次 · ${d.completed ? Math.round(d.ms / d.completed) : 0} ms/次`);
      lines.push(
        `Token 入 ${d.measured ? d.input : '?'} 出 ${d.outputMeasured ? d.output : '?'} · 缓存 ${cached}`
      );
      lines.push(`压缩 微 ${d.micro} 局部 ${d.partial} 全量 ${d.full}`);
      lines.push(
        `模型参与 ${total ? Math.round((d.model * 100) / total) + '%' : '—'} · 回退 ${count} ${d.lastFallback}`
      );
    }
    if (state?.intent?.until > Date.now())
      lines.push(`意图 ${state.intent.type} ${Math.ceil((state.intent.until - Date.now()) / 1000)}s`);
    if (animator?.vitals?.phase)
      lines.push(
        `${animator.vitals.phase} · 清醒度 ${Math.round(100 * animator.vitals.awake)}% · 模拟 ${animator.vitals.temp}℃`
      );
    const pl = sz.plan;
    if (pl) {
      lines.push(
        '计划: ' +
          pl.source +
          (pl.kind ? '/' + pl.kind : '') +
          ' 窗口余' +
          pl.windowLeftSec +
          's 队列' +
          pl.queued +
          '\n下次思考 ' +
          pl.nextThinkInSec +
          's' +
          (pl.pendingReady ? ' +待生效' : '') +
          (pl.arousal !== null && pl.arousal !== undefined ? ' 唤起' + pl.arousal : '')
      );
    }
  }
  if (animator) {
    const el = Math.max(0, performance.now() / 1000 - animator.start);
    const dur = animator.dur || 1;
    const prog = Math.min(1, el / dur);
    if (dbg.action !== false) {
      const modeTxt = animator.hold ? '保持' : animator.loop ? '循环' : '一次';
      const rem = animator.hold && dur > 3600 ? '持续' : Math.max(0, dur - el).toFixed(1) + 's';
      const nm = animator.actionLabel ? animator.actionLabel + ' (' + animator.action + ')' : animator.action;
      lines.push('动作: ' + nm + ' [' + modeTxt + '] ' + Math.round(prog * 100) + '% · 余 ' + rem);
    }
    if (dbg.expression !== false) lines.push('表情: ' + (animator.expression || '?'));
    {
      const srcNames = {
        rest: '屏位基线',
        chat: '面向主人',
        typing: '打字好奇',
        'typing(head)': '打字(仅头)',
        notice: '瞥一眼光标',
        drag: '拖动方向',
        'action-lock': '动作锁定'
      };
      const fy = animator.facingYaw || 0,
        fp = animator.facingPitch || 0,
        tk = animator.turnK || 0;
      const hDir = Math.abs(fy) > 0.03 ? (fy > 0 ? '右' : '左') : '正前';
      const vDir = Math.abs(fp) > 0.03 ? (fp > 0 ? '/下' : '/上') : '';
      lines.push(
        '朝向: ' +
          (srcNames[animator.orientationSource] || animator.orientationSource || 'rest') +
          ' → ' +
          hDir +
          vDir +
          ' ' +
          fy.toFixed(2) +
          'rad' +
          (tk > 0.02 ? ' · 转身 ' + tk.toFixed(2) : '')
      );
    }
    if (dbg.camera)
      lines.push(
        '镜头: θ' + camCur.theta.toFixed(2) + ' φ' + camCur.phi.toFixed(2) + ' d' + camCur.dist.toFixed(1)
      );
  }
  if (dbg.state && state) {
    const st = state.stats;
    lines.push(
      '饱' +
        Math.round(st.fullness) +
        ' 水' +
        Math.round(st.hydration) +
        ' 精' +
        Math.round(st.energy) +
        ' 洁' +
        Math.round(st.hygiene)
    );
    lines.push(
      '健' +
        Math.round(st.health) +
        ' 闷' +
        Math.round(st.boredom) +
        ' 乐' +
        Math.round(st.mood) +
        ' 黏' +
        Math.round(st.attachment)
    );
    lines.push(
      (state.sleeping ? '睡' : '醒') +
        ' ' +
        (state.sick ? '病' : '康') +
        ' ' +
        (state.pet.personality || '?') +
        ' 摸' +
        ((state.petStreak && state.petStreak.count) || 0)
    );
  }
  if (dbg.camera) {
    lines.push(
      'x' +
        (animator ? animator.petX.toFixed(2) : '0') +
        ' yaw' +
        (animator ? animator.petYaw.toFixed(2) : '0') +
        ' fps' +
        Math.round(fpsSmoothed)
    );
    const size = { small: '小', medium: '中', large: '大' }[config.petSize] || '中';
    lines.push(
      `窗口: ${size} · ${innerWidth}×${innerHeight} · 缩放 ${Math.round(devicePixelRatio * 100)}%${animator?.blendFrom ? ' · 过渡中' : ''}`
    );
  }
  qpet.sendDebug(lines.join('\n'));
}

function loop(timestamp = 0) {
  if (config?.docked || config?.paused || document.hidden) return;
  // Full-screen Android settings cover the main GL surface. Keep simulation,
  // music and native frame acknowledgements alive, but let the fitting
  // preview use the GPU alone. The split debug view still needs both.
  const book=config?.capabilities.touch&&!config.floating&&document.getElementById('settingsSheet');
  const covered=book&&!book.hidden&&!book.classList.contains('lab')&&!firstFrame;
  const mobile=!!config?.capabilities.touch,world=!!(config?.worldActive||yarn?.inRoom);
  const quality=styleFor(prefs,config,world);
  if(budget.begin(config?.floating?'float':world?'world':'pet',quality)||drawnDpr!==(window.devicePixelRatio||1))onResize();
  const floating=!!config?.floating;
  const desired=foregroundRate(quality,config.refreshRate,config.thermal);
  const hz=floating?overlayCadence(quality,animator?.action,
    firstFrame||timestamp<fastUntil||!!(dragState||rightPress||radialOpen),
    !!(handoff||atmosphere.feature||playdate||animator?.blendFrom||animator?.stroll||animator?.layer||
      animator?.carried>.01||animator?.now-animator?.start<.82||reflexInMotion(animator)),
    config.conserve):covered?9:mobile?desired:0;
  frames.next(hz,timestamp);
  const dt = clock.getDelta();
  if(arrival&&!parcel&&!covered)firstMeeting();
  // Judge missed deadlines relative to the intended cadence. A sleeping
  // companion at 6 fps should not progressively turn into a blurry one.
  if(!floating&&(mobile||quality==='auto')&&budget.sample(dt,covered||!!handoff||firstFrame||!!lab.active,
    desired,config.thermal))onResize();
  if (handoff && !handoff.update(dt)) finishHandoff();
  if (animator && !handoff) {
    const heart = animator.rig.heart;
    if(!$('#hud').classList.contains('hidden'))modelLamp();
    const connected = llmStatus?.ready && llmStatus.connectedUntil>Date.now() && !llmStatus.lastError;
    heart.visible = !!(connected && config?.llm?.enabled && !(lab.active && lab.offline));
    if (heart.visible) {
      const pulse = Math.pow(.5 + .5 * Math.sin(timestamp * .0048), 8);
      heart.scale.setScalar(heart.userData.size * (1 + .055 * pulse));
      heart.material.color.setRGB(.81+.15*pulse,.043+.015*pulse,.083+.024*pulse);
    }
    animator.corner = (lab.active&&lab.side)||config?.corner||0;
    // The main process ticks every ten seconds. Re-evaluate continuous
    // physiology locally so breathing, drowsiness and alertness blend smoothly.
    if (
      state &&
      !previewTimer &&
      state.pet.breed === animator.breed &&
      (state.waking || state.doze || state.sleeping || state.heat || state.intent)
    ) {
      const now = Date.now();
      if (now >= (animator.nextSenses || 0)) {
        animator.nextClimate = core.mind.senses(state, now);
        animator.vitals = { ...animator.nextClimate, seed: state.sleepSeed };
        animator.nextSenses = now + 96;
      }
    }
    // Blend the parts of a new forecast or setting that move the body.
    const climate = (animator.climate ||= {});
    for (const key of ['hot', 'cold', 'pant', 'safety']) {
      const target = animator.nextClimate?.[key] ?? animator.vitals[key] ?? 0;
      const last = climate[key] ?? target;
      const speed = key === 'pant' ? 3.6 : 0.63;
      animator.vitals[key] = climate[key] =
        last + (target - last) * (1 - Math.exp(-speed * Math.min(0.1, dt)));
    }
    if(config.capabilities.desktop){
      const avoid=config.worldActive||!!parcel||!prefs.systemEvents||currentTool!=='hand'||!!(chatOpen||radialOpen||guide.open||rightPress||
        orbit.active||dragState||previewTimer||config.docked||config.settingsOpen||config.paused||nook.opened||
        nook.purr||nook.friend||playdate||typingTarget.active||yarn?.active||atmosphere.feature||state.sleeping||
        state.sick||state.preferences?.quiet||llmStatus?.busy||platform.night(prefs)||core.mind.meeting(state,Date.now())||
        document.hidden||Math.abs(camCur.orbitYaw||0)>.53||Math.abs(camCur.orbitPitch||0)>.41);
      cursorVisit.tick(animator,state,performance.now()/1000,dt,avoid,
        ()=>overPetModel(lastMouse.x,lastMouse.y));
    }
    animator.setPointer(pointer.x, pointer.y);
    animator.purr = sound.purrLevel;
    if(rightPress?.stroking&&!state.sleeping)contactBeat(rightPress,animator);
    animator.setPresence(presenceCtx);
    animator.setDragTarget(dragFacing);
    animator.setCuriousTarget(typingTarget);
    yarn?.before(animator,dt);
    yarn?.nookWalk?.before(animator,dt);
    yarn?.retrieve?.before(animator,dt);
    const prevStride=animator.phase;
    const delta=lab.advance(animator,dt);
    animator.flight=yarn?.guests?.flight||atmosphere.flight(animator);
    if(delta<0)endPreview();
    if(playdate){
      if(!playdate.update(dt))finishVisit();
    }else if(delta>0){
      const event=yarn?.guests?.moment;
      if(event)animator.moment=event;
      animator.update(delta);
      if(event)animator.moment=null;
    }
    lab.draw(animator.rig);
    const night=platform.night(prefs);
    const busy=!!(chatOpen||radialOpen||typingTarget.active||nook.opened);
    if(!busy&&!night&&!yarn?.enabled&&!previewTimer&&!handoff&&!playdate&&!config.settingsOpen&&
      !config.floating&&!config.docked&&!dragState&&!state.sleeping&&delta>0){
      for(const foot of footContacts(animator,prevStride,camera))roomUi?.foley(foot.kind,{...foot,breed:state.pet.breed,dog:animator.rig.S.dog,
        surface:config.capabilities.touch?'fabric':'wood'});
    }
    const place=weather.advance(animator,dt,busy||!!(previewTimer||yarn?.active||dragState||config.settingsOpen||
        guide.open||atmosphere.feature||nook.friend),night||!prefs.scenery||state.preferences?.quiet);
    const feature=atmosphere.feature;
    const along=listening.tick(animator,prefs.systemEvents&&prefs.listenAlong&&!config.paused&&!config.docked,
      busy||night||parcel||state.sleeping||state.sick||state.preferences?.quiet||animator.vitals?.quiet||
      previewTimer||dragState||cursorVisit.current||feature||config.settingsOpen||guide.open||playdate||nook.friend);
    const sky=world?worldSky():null;
    const house=world?(yarn?.layout?.kind||desktopRoom?.house?.layout?.kind||config?.habitat?.kind||state.pet.species):undefined;
    sound.sample(animator,state,{...place,busy,night,purr:nook.check(),feature,listening:along,playbackPending:listening.pending,
      house,floating:config.floating,hour:sky?.hour,scoreWeather:sky?(sky.rainRate>0?'rain':sky.snowRate>0?'snow':''):undefined,
      elapsed:feature?atmosphere.now()-feature.start:0});
  }
  if (props && animator?.lastPose)
    props.bed.update(animator, dt, parcel || handoff || playdate || yarn?.visible || animator.carried>.01 || animator.moment?.window || animator.moment?.story ? 'off' :
      config?.floating?(config.floatBedding||'off'):config?.bedding||'auto');
  if(guide.practicing||guide.turn)guide.frame(framePet,camera,animator,dt,camCur);
  else framePet(camera, animator, dt, camCur);
  if(parcel&&!config.settingsOpen&&!config.floating&&!parcel.frame(dt,camera))meet();
  yarn?.frame(camera);
  yarn?.photo?.frame(camera);
  yarn?.nookWalk?.frame(camera);
  yarn?.retrieve?.frame(camera);
  yarn?.wildlife?.tick(dt);
  yarn?.guests?.tick(dt);
  sound.surroundings?.(yarn?.inRoom&&yarn.visible?yarn:null,worldSky(),dt);
  if (handoff) handoff.frame(camera);
  playdate?.frame(camera,camCur);
  if (props && animator) {
    props.update(animator, camera);
    if(config.capabilities.touch && prefs.fingerOnly){
      if(props.items.hand)props.items.hand.g.visible=false;
      if(props.items.carry)props.items.carry.g.visible=false;
    }
    const onStage = !handoff && !!props.current?.g.visible && !dragState;
    if (onStage !== propVisible) {
      document.body.classList.toggle('has-prop', onStage);
      propVisible = onStage;
    }
  }
  updateDebug(dt);
  if(slotNotice)revealSlot();
  if(souvenirNotice)revealSouvenir();
  adventure?.tick(timestamp);
  weather?.draw(camera);
  const busyScene = !!(nook.opened || nook.friend || nook.purr || weather?.current?.brief || yarn?.active || chatOpen || radialOpen || orbit.active || dragState || handoff ||
    rightPress || previewTimer || config?.settingsOpen || state.sleeping || state.preferences?.quiet);
  const occupied = busyScene || typingTarget.active;
  atmosphere.update(camera, animator, {
    mood:state.stats.mood,energy:state.stats.energy,sick:state.sick,bond:state.life?.bond,hour:new Date().getHours(),
    weather:weather?.outside,personality:state.pet.personality,
    // The room has its own location-aware visitors. Don't interrupt a
    // trip with a full-screen desktop scene and hide the furniture.
    visitors: !yarn?.inRoom && !parcel && !cursorVisit.current && prefs.visitors && !guide.open && !animator?.vitals?.quiet && !platform.night(prefs),
    surprisesReady: presenceCtx.surprisesReady && !typingTarget.active, away: presenceCtx.away,
    scenery: prefs.scenery, busy: busyScene, previewing:lab.active, hidden: !!(yarn?.active || radialOpen || handoff || dragState || playdate)
  });
  if(covered){
    qpet.surfaceFrame?.(false,renderer.domElement,renderer.getPixelRatio());
    return;
  }
  const flight=atmosphere.feature?.flight;
  const draw=()=>lens.draw(scene,camera,{quality,mobile,floating,room:yarn?.visible?yarn.world:null,
    weather:mobile&&!floating?worldSky():outsideLight(config,weather?.outside)});
  if(yarn?.riverside?.tankView&&yarn.visible)yarn.riverside.tankView.draw(renderer);
  else if(flight)renderFlight(animator.rig,camera,flight,draw);
  else if(yarn?.guests?.flight)yarn.guests.draw(draw);
  else draw();
  if(yarn?.photo?.job)yarn.photo.afterDraw(renderer.domElement);
  if (pet && firstFrame) {
    firstFrame = false;
    makerReady();
    qpet.firstFrame?.();
    if(mobile&&!world&&!floating&&typeof requestIdleCallback==='function'){
      requestIdleCallback(()=>{
        if(!yarn?.inRoom&&yarn?.world&&!config.floating&&!config.paused&&!config.docked&&
          !config.conserve&&!(config.thermal>=2)&&!document.hidden)
          lens.prepareFinish(scene,camera,yarn.world,styleFor(prefs,config,true));
      },{timeout:1800});
    }
  }
  if (pet&&!floating&&!yarn?.visible) screenShadow.draw(animator.lastPose,camera);
  if(pet&&firstPrint)clearPrint();
  if (pet) qpet.surfaceFrame?.(!!config?.floating,renderer.domElement,renderer.getPixelRatio());
  updateCuriosity();
  if(gainTag)positionGain();
  invitation.frame(animator,camera,props,occupied||config?.docked||platform.night(prefs)&&
    !['command','ui'].includes(animator?.lastSource)||!$('#hud').classList.contains('hidden'));
}

function resumePet() {
  animator.setModifiers(state, core.lifeSummary(state), core.mind.senses(state));
  if (state.sleeping) animator.play('sleep', 3600000, '睡觉', { mode: 'hold' });
  else animator.play('idle', 1200, '待机');
}

function finishHandoff() {
  if (!handoff) return;
  if (handoff.elapsed < handoff.duration) camCur.ready = false;
  handoff.dispose();
  handoff = null;
  document.body.classList.remove('handoff');
  resumePet();
  refreshHover();
  if (latestAction) {
    const action = latestAction;
    latestAction = null;
    receiveAction(action);
  }
}

function loadPet(breedId, changed = false) {
  if(parcel)clearParcel();
  cursorVisit.leave(true);
  if (!renderer) return;
  try {
    sound.stop();
    weather.clear();nook.close();nook.end();
    finishVisit(false);
    atmosphere.clear();
    // One deterministic grooming pass. Changing quality only selects more
    // interleaved locks, including while a paw or ear is being touched.
    const density=config?.capabilities?.touch ? .213 : .342;
    const next=shortcuts?.take(breedId,state?.outfit)||buildPet(breedId,density,state?.outfit);
    if (prefs.scenery) preparePlace(breedId);
    orbit.reset();
    const actor = new PetAnimator(next.rig, next);
    actor.setModifiers(state, core.lifeSummary(state), core.mind.senses(state));
    if (handoff) {
      handoff.dispose();
      handoff = null;
    }
    if (dragState) {
      dragState = null;
      dragFacing.active = false;
      qpet.dragEnd(true);
    }
    latestAction = null;
    cancelTap();
    cancelRightPress();
    hideToolFx();
    props?.dispose();
    props = new Accessories(scene, next.species === 'dog');
    if (changed && pet && pet.breed !== breedId && !yarn?.inRoom) {
      const quiet=state.sleeping||state.sick||state.stats.energy<24||animator.mods.sleeping||
        animator.mods.energy<24||state.preferences?.quiet;
      const greeting=greetingKind(pet,next,Math.random(),state.friends?.[pet.breed],quiet);
      handoff = new Handoff(animator, actor, pet, camera, greeting, core.GREETING_MS / 1000);
    } else {
      disposePet(pet);
      camCur.ready = false;
    }
    pet = next;
    miniDetail(pet,!!config?.floating,styleFor(prefs,config,yarn?.inRoom),innerWidth,config?.conserve);
    animator = actor;
    scene.add(pet.group);
    if (!handoff) resumePet();
    document.body.classList.toggle('handoff', !!handoff);
  } catch (e) {
    showErr(e);
  }
}

// A lab preview never calls the care or memory code. Preserve real sleeping
// and scheduled poses; an actual interaction always ends the preview.
let previewTimer = null;
function endPreview(resume = true) {
  if (!previewTimer) return;
  atmosphere.clear();
  if(animator){animator.alarm=null;animator.moment=null;}
  lab.end(animator);
  previewTimer = null;
  delete $('#stage').dataset.preview;
  if (!animator || handoff) return;
  animator.setModifiers(state, core.lifeSummary(state), core.mind.senses(state));
  animator.nextClimate = animator.vitals;
  if (!resume) return;
  const b = state.behavior;
  if (!state.sleeping && b?.endsAt > Date.now() && (b.mode === 'hold' || b.mode === 'loop')) {
    animator.play(b.actionId, b.endsAt - Date.now(), core.ACTIONS[b.actionId]?.name || '', { mode: b.mode });
  } else resumePet();
}
function previewAction(input) {
  const cmd=typeof input==='string'?{op:'play',id:input}:input;
  if(cmd?.op==='home')orbit.reset();
  if(cmd&&!['play','close','stop'].includes(cmd.op)){
    lab.command(cmd);
    return;
  }
  const id=cmd?.op==='play'?cmd.id:null;
  if (!id) return endPreview();
  const guest=Object.hasOwn(platform.guests,id);
  const action=guest?'sit':id;
  const def = core.ACTIONS[action];
  if (!def || !animator || !Object.hasOwn(animator.moves.actions,action)) return;
  finishVisit(false);
  endPreview(false);
  if (handoff) {
    latestAction = null;
    finishHandoff();
  }
  cancelRightPress();
  hideHud();
  for (const name of ['bubble', 'toast', 'emote']) $('#' + name).classList.remove('show');
  const demo = core.createState(state.pet.breed);
  const senses = core.mind.senses(demo);
  if (id === 'pant') senses.pant = 1;
  animator.setModifiers(demo, core.lifeSummary(state), senses);
  animator.nextClimate = animator.vitals;
  let duration = cmd.fragment==='startled' && def.kind==='hold'?6400:def.kind === 'hold' ? Math.max(4600, def.dur) : def.dur;
  const startScene=()=>{
    if(guest){
      atmosphere.invite(id,true);
      duration=atmosphere.feature.duration*1000;
    }else{
      respondWithSound({ actionId:id, source:'preview',dur:duration });
      atmosphere.play({actionId:id,dur:duration},demo.pet.breed,prefs,true);
    }
  };
  lab.start(animator,cmd,startScene);
  startScene();
  animator.play(action,duration,'预览 · '+(guest?platform.guests[id]:def.name),
    {mode:guest?'hold':def.kind});
  $('#stage').dataset.preview = id;
  previewTimer = true;
  updateDebug(1);
}
function receiveAction(payload) {
  if (!payload || config?.docked) return;
  // A queued reminder can be marked directed even though the player did
  // not ask to skip the box. Only an explicit action may end a greeting.
  if((parcel||arrival||guide?.meeting)&&!['ui','command','chat'].includes(payload.source))return;
  if(payload.actionId)stirSurface(payload.directed?800:320);
  // Imitating keystrokes is optional. Let a visiting animal finish first.
  if (payload.source==='system' && payload.actionId==='keyboard' && atmosphere?.feature?.visitor) return;
  // A silent, autonomous idle change can wait for this short scene. User
  // interactions, care reminders and sleep still take priority.
  if ((atmosphere?.feature?.obj?.window || atmosphere?.feature?.obj?.story) && payload.actionId && !payload.directed &&
      !payload.say && !payload.touch && !payload.enterSleep && !state.sleeping &&
      !['wake','sleep'].includes(payload.actionId) &&
      ['local','llm','ambient','auto','resume'].includes(payload.source)) return;
  if(nook.friend&&payload.actionId){
    if (!payload.directed && !['ui','command','chat','birthday','festival'].includes(payload.source)) return;
    finishVisit(false);
  }
  if (previewTimer) {
    if (!payload.directed && !['ui', 'command'].includes(payload.source)) return;
    endPreview(false);
  }
  if (handoff) {
    if (!payload.directed && !['ui', 'command'].includes(payload.source)) {
      latestAction = payload;
      return;
    }
    latestAction = null;
    finishHandoff();
  }
  if (animator && payload.actionId) {
    if(nook.purr && !['pat','pet','loaf','loaf_paws','lie','sleep','company','gaze','slow_blink','blanket'].includes(payload.actionId))
      nook.end();
    if(parcel)meet();
    if (core.isAffection(payload.actionId) && !payload.say) {
      if ($('#bubble').translate) $('#bubble').classList.remove('show');
      $('#emote').classList.remove('show');
    }
    if (
      chatOpen &&
      payload.directed &&
      (payload.actionId === 'flex_paw' || core.isAffection(payload.actionId))
    )
      closeChat();
    if (props) {
      const pending = props.pending;
      props.contact = payload.touch && pending?.part === payload.touch.part ? pending : null;
      props.pending = null;
    }
    if (payload.score) sound.music.suggest(payload.score, state.pet.breed);
    respondWithSound(payload);
    if(animator.alarm&&animator.moment?.game==='box'&&['pat','pet'].includes(payload.actionId)&&
        !['dodge','dislike','annoyed'].includes(payload.touch?.style))atmosphere.report(animator,'settle');
    const direct = payload.directed || ['command','ui'].includes(payload.source);
    if (direct || (!state.preferences?.quiet && !chatOpen && !typingTarget.active && !platform.night(prefs)))
      atmosphere.play(payload, state.pet.breed, prefs, false, !!yarn?.inRoom);
    const ball=payload.actionId==='pom';
    const toss=ball&&nextThrow?.until>performance.now()?nextThrow:null;
    if(ball)nextThrow=null;
    animator.play(payload.actionId, payload.dur || 2400, payload.label || '', {
      mode: payload.mode,
      hold: !!payload.hold,
      loop: !!payload.loop,
      touch: payload.touch,
      say: payload.say,
      shot: payload.shot,
      vitals: payload.vitals,
      enterSleep: payload.enterSleep, sleepStyle:payload.sleepStyle, tone:payload.tone,
      side:toss?.side, pace:toss?.pace,
      gentle:ball && (state.stats.energy<31 || animator.vitals?.inertia>.35 ||
        (core.resting(animator.layer?.base||animator.action)&&state.pet.breed==='british'&&(!toss||toss.pace<1))),
      sleepy:ball && animator.vitals?.inertia>.61
    });
    animator.lastSource=payload.source;
    invitation.observe(payload,animator);
    considerHeartbeat(payload);
  }
  if (payload.say) showBubble(payload.say, Math.max(2800, Math.min(10000, (payload.dur || 2400) + 800)),payload.source==='llm');
  if (payload.emote) showEmote(payload.emote);
}

// ---------- HUD / bubble / toast ----------
function buildHud() {
  const hud = $('#hud');
  hud.innerHTML = '<header><img alt=""><div><strong></strong><small></small></div><span class="brain"></span></header><div class="keeper-line" hidden><b></b><span></span></div>';
  for (const d of STAT_DEFS) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `<span class="lb"><span class="ico">${d.icon}</span>${d.label}</span><span class="bar"><i style="background:${d.color};width:50%"></i></span><span class="val">0</span>`;
    row.title = d.label;
    hud.appendChild(row);
  }
  const extra = document.createElement('div');
  extra.className = 'badge-sick';
  hud.appendChild(extra);
}

function modelLamp(){
  const lamp=$('#hud .brain');
  if(!lamp)return;
  const enabled=!!config?.llm?.enabled;
  const mode=!enabled?'local':llmStatus?.lastError||lab.active&&lab.offline?'error':
    llmStatus?.ready&&llmStatus.connectedUntil>Date.now()?'online':'standby';
  if(lamp.dataset.state===mode)return;
  lamp.dataset.state=mode;
  const [label,hint]={
    online:['在线','最近一次模型响应正常'],local:['本地','当前使用本地陪伴'],
    standby:['待机','已启用模型，等待成功响应'],error:['接管','模型暂不可用，正在本地陪伴']
  }[mode];
  lamp.textContent=label;lamp.title=hint;lamp.setAttribute('aria-label',hint);
}
function revealSouvenir(){
  const now=Date.now(),n=souvenirNotice;
  if(now>n.until||config?.debug?.admin||!prefs.souvenirs||state.pet.breed!==n.breed){
    souvenirNotice=null;
    return;
  }
  if(document.hidden||config.settingsOpen||config.floating||config.paused||config.docked||chatOpen||
      state.sleeping||state.sick||state.preferences?.quiet||radialOpen||dragState||guide.open||
      handoff||previewTimer||nook.opened||yarn?.active||core.mind.meeting(state,now)||platform.night(prefs)||
      $('#hud:not(.hidden),#toast.show,#bubble.show,#slotUnlock:not([hidden]),dialog[open]'))return;
  const notice=giftNotice(n.item,n.season);
  if(notice){
    adventure?.notify(notice.text,notice.icon);
  }
  souvenirNotice=null;
}

function revealSlot() {
  const now=Date.now();
  if(now>slotNotice.until||config?.debug?.admin){slotNotice=null;return;}
  if(now<slotNotice.after||config?.settingsOpen||chatOpen||radialOpen||dragState||guide.open||
     handoff||previewTimer||nook.opened||yarn?.active||state.preferences?.quiet||
     core.mind.meeting(state,now)||platform.night(prefs)||$('#hud:not(.hidden),#toast.show,#bubble.show'))return;
  const badge=$('#slotUnlock');
  badge.querySelector('span').textContent='第 '+slotNotice.count+' 个卡槽已解锁';
  // Pseudo-element glints also report the badge as their animation target.
  // Only the badge's own fade should dismiss it.
  badge.onanimationend=e=>{
    if(e.target===badge && !e.pseudoElement)badge.hidden=true;
  };
  badge.hidden=false;
  slotNotice=null;
}

function updateRank() {
  const line=$('#hud .keeper-line');
  if(!keeper||!line)return;
  line.hidden=false;
  line.querySelector('b').textContent=config?.debug?.admin?'管理员测试档':'陪伴者 Lv.'+keeper.level;
  line.querySelector('span').textContent=keeper.next ? Math.round((keeper.xp-keeper.base)*10)/10+' / '+(keeper.next-keeper.base)+' 经验':'已满级';
}
function updateHud() {
  modelLamp();
  updateRank();
  if (!state) return;
  if(radialOpen)updateCareLevels($('#radialMenu'),state.stats,window.qpetI18n.t);
  const life = core.lifeSummary(state);
  const nickname=document.createElement('span');
  nickname.translate=false;
  nickname.textContent=state.pet.name;
  $('#hud strong').replaceChildren(nickname,' · ',life.stage);
  $('#hud small').textContent = state.sleeping ?
    (state.blanket ? '已盖毯' : '睡梦中') + ' · 舒适度 ' + Math.round(core.mind.senses(state).comfort*100) :
    '相识第 ' + life.days + ' 天 · ' + life.trust;
  const src = './portraits/' + state.pet.breed + '.webp';
  if ($('#hud img').getAttribute('src') !== src) $('#hud img').setAttribute('src', src);
  const rows = $('#hud').querySelectorAll('.row');
  STAT_DEFS.forEach((d, i) => {
    const v = Math.round(state.stats[d.key] || 0);
    const row = rows[i];
    if (!row) return;
    row.querySelector('.bar i').style.width = Math.max(0, Math.min(100, v)) + '%';
    row.querySelector('.val').textContent = v;
    row.title = d.label + ' ' + v;
  });
  const st = state.stats || {};
  const badge = $('#hud').querySelector('.badge-sick');
  let warn = '';
  if (state.sick) warn = '生病了，需要看病 💊';
  else if (st.health < 35) warn = '身体很虚弱，快生病了…';
  else if (st.energy < 20) warn = '好困…精力不足';
  else if (poopOverdue()) warn = '便便太久没铲了，快铲掉吧 💩';
  if (warn) {
    $('#hud').classList.add('sick');
    badge.textContent = warn;
  } else $('#hud').classList.remove('sick');
  document.body.classList.toggle('is-sleeping', !!state.sleeping);
  updatePoopUi();
}

let heartbeatDelay;
function considerHeartbeat(payload){
  if(!['pet','pat','feed','water','nuzzle','nose_touch','shake_hands','rub'].includes(payload.actionId)||
    !['ui','command','chat'].includes(payload.source)||!platform.inviteMind(config,state)||Math.random()>.17)return;
  const owner=state.pet.breed;
  clearTimeout(heartbeatDelay);
  heartbeatDelay=setTimeout(()=>{
    const now=Date.now();
    if(!platform.inviteMind(config,state,now)||owner!==state.pet.breed||document.hidden||
      handoff||chatOpen||radialOpen||guide.open||dragState||nook.opened||previewTimer||rightPress||
      core.mind.meeting(state,now)||atmosphere.feature||state.intent?.type==='comfort_owner'||
      $('#bubble.show,#toast.show,#hud:not(.hidden)'))return;
    const star=pet.rig.S.dog?'汪星':'喵星';
    const lines=['咚、咚……是'+star+'传来的心跳吗？','想再聪明一点，多听懂你一点。','听，'+star+'的智慧在敲门。'];
    showBubble(lines[Math.floor(Math.random()*lines.length)],8000,false,true);
    const bubble=$('#bubble');
    bubble.classList.add('heartbeat');
    const open=document.createElement('button'),stop=document.createElement('button');
    open.innerHTML='<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24"><path fill="#ce6b69" d="M12 21C9 18 2 14 2 8a5.35 5.35 0 0 1 10-2 5.35 5.35 0 0 1 10 2c0 6-7 10-10 13Z"/></svg> 心有灵犀';
    stop.textContent='不再提醒';
    open.onclick=()=>{bubble.classList.remove('show');qpet.openSettings('brain');};
    stop.onclick=()=>{bubble.classList.remove('show');qpet.saveConfig({experience:{modelInvitation:false}});};
    bubble.append(document.createElement('br'),open,stop);
    animator.heartbeatAt=animator.now;
    qpet.saveConfig({experience:{lastInvitationAt:now}});
    refreshHover();
  },Math.min(12000,Math.max(payload.dur||4000,4500)+1100));
}

function showBubble(text, ms,verbatim=false,hasButtons=false) {
  if (!text) return;
  const el = $('#bubble');
  if (bubbleTimer) clearTimeout(bubbleTimer);
  el.classList.remove('heartbeat');
  el.translate=!verbatim;
  // Measure the displayed language. A short Chinese phrase can be three
  // lines in French. Keep model replies literal, including names and emoji.
  const line = verbatim?String(text):window.qpetI18n.t(String(text));
  const style = getComputedStyle(el);
  const max = style.maxWidth.endsWith('%') ? innerWidth * parseFloat(style.maxWidth)/100 :
    parseFloat(style.maxWidth) || innerWidth;
  const columns = (max-6-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight))/parseFloat(style.fontSize);
  const pages = !hasButtons&&(verbatim||line!==String(text))?bubblePages(line,columns):[line];
  if (!pages.length) return el.classList.remove('show');
  const display = () => {
    const page = pages.shift();
    // A translated page can start or end with a literal nickname. Keep it
    // opaque even if that fragment happens to be a registered menu label.
    if(!verbatim&&line!==String(text)){
      const spoken=document.createElement('span');
      spoken.translate=false;
      spoken.textContent=page;
      el.replaceChildren(spoken);
    }else el.textContent = page;
    el.classList.add('show');
    const read = Math.max(2600, 1200 + Array.from(page).length * 105);
    const dur = verbatim||pages.length ? Math.max(read,Math.min(ms||0,4000)) : ms || Math.max(2800,1700+line.length*95);
    bubbleTimer = setTimeout(() => {
      if (pages.length && el.classList.contains('show')) return display();
      el.classList.remove('show');
      if(el.classList.contains('heartbeat')){el.replaceChildren();el.classList.remove('heartbeat');refreshHover();}
    }, Math.min(8000,dur));
  };
  display();
}

// Anchor the thought to the projected head so it follows a low or turned pose.
// The element stays in screen space, clear of the ears and the window edge.
const thoughtPoint = new THREE.Vector3();
let lastCare=null,gainTag=null,gainTimer;
function clearGain(){
  clearTimeout(gainTimer);
  gainTag?.remove();
  gainTag=null;
}
function hideGain(){
  return !pet||!!(document.hidden||config?.floating||config?.docked||config?.settingsOpen||
    yarn?.photo?.active||yarn?.observing||handoff||previewTimer||parcel||chatOpen);
}
function positionGain(){
  if(hideGain())return clearGain();
  const {head,root}=pet.rig;
  head.getWorldPosition(thoughtPoint).applyMatrix4(camera.matrixWorldInverse);
  if(thoughtPoint.z>=0)return clearGain();
  const scale=root.getWorldScale(gainScale).x;
  thoughtPoint.x+=1.33*scale;
  thoughtPoint.y+=(pet.rig.S.drop?.98:1.26)*scale;
  thoughtPoint.applyMatrix4(camera.projectionMatrix);
  if(Math.abs(thoughtPoint.x)>1.2||Math.abs(thoughtPoint.y)>1.24)return clearGain();
  const x=Math.max(42,Math.min(innerWidth-42,(1+thoughtPoint.x)*innerWidth/2));
  const y=Math.max(Math.min(124,innerHeight*.32),Math.min(innerHeight-52,(1-thoughtPoint.y)*innerHeight/2));
  gainTag.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)';
}
const gainScale=new THREE.Vector3();
function showGain(s){
  const next=careSample(s),prev=lastCare;
  lastCare=next;
  if(hideGain()||!prev||next?.breed!==pet.breed||
    (next.meal===prev.meal&&next.drink===prev.drink))return;
  const results=careGains(prev,next);
  if(!results.length)return;
  clearGain();
  gainTag=document.createElement('div');
  gainTag.className='care-gain';
  gainTag.setAttribute('aria-hidden','true');
  for(const gain of results){
    const tag=document.createElement('span');
    tag.className=gain.icon;
    tag.innerHTML=icon(gain.icon);
    tag.append('+'+gain.amount);
    gainTag.append(tag);
  }
  document.body.append(gainTag);
  gainTimer=setTimeout(clearGain,1690);
  positionGain();
}
const curiosity = $('#curiosity');
function updateCuriosity() {
  const el = curiosity;
  const watching =
    typingTarget.active &&
    !handoff &&
    !dragState &&
    !radialOpen &&
    !chatOpen &&
    animator?.orientationSource.startsWith('typing') &&
    animator.curiousW > 0.32;
  if (!watching) {
    if (el.classList.contains('show')) el.classList.remove('show');
    return;
  }
  const { head, root } = pet.rig;
  head.getWorldPosition(thoughtPoint).applyMatrix4(camera.matrixWorldInverse);
  thoughtPoint.x += 1.51 * root.scale.x;
  thoughtPoint.y += (pet.rig.S.drop ? 1.12 : 1.57) * root.scale.x;
  thoughtPoint.applyMatrix4(camera.projectionMatrix);
  const x = Math.max(innerWidth * 0.76, Math.min(innerWidth - 23, ((1 + thoughtPoint.x) * innerWidth) / 2));
  const bubble = $('#bubble.show');
  const top = bubble ? bubble.getBoundingClientRect().bottom + 26 : 24;
  const y = Math.max(top, Math.min(innerHeight - 24, ((1 - thoughtPoint.y) * innerHeight) / 2));
  el.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
  el.classList.toggle('eager', ['goofy', 'mischievous', 'lively'].includes(animator.personality));
  el.classList.add('show');
}

function showEmote(text) {
  if (!text) return;
  const el = $('#emote');
  if (!el) return;
  el.textContent = text;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  if (emoteTimer) clearTimeout(emoteTimer);
  emoteTimer = setTimeout(() => el.classList.remove('show'), 1700);
}

function showToast(text,verbatim=false,duration=1800) {
  const el = $('#toast');
  el.translate=verbatim!==true;
  el.textContent = text;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

function showHud() {
  hideToolFx();
  hudExternalMode = false;
  updateHud();
  $('#hud').classList.remove('hidden');
  if (hudTimer) clearTimeout(hudTimer);
  if(config.capabilities.touch){
    $('#roomProfile')?.setAttribute('aria-expanded','true');
    hudTimer=null;
  } else hudTimer = setTimeout(hideHud, 6500);
  refreshHover();
}
function hideHud() {
  $('#hud').classList.add('hidden');
  if(config?.capabilities?.touch) $('#roomProfile')?.setAttribute('aria-expanded','false');
  hudExternalMode = false;
  if (hudTimer) {
    clearTimeout(hudTimer);
    hudTimer = null;
  }
  refreshHover();
}
// Tray hover peek (Windows notification area): show while hovered, disappear immediately on leave
function showHudExternal() {
  if (hudTimer) {
    clearTimeout(hudTimer);
    hudTimer = null;
  }
  hudExternalMode = true;
  updateHud();
  $('#hud').classList.remove('hidden');
  refreshHover();
}
function hideHudExternal() {
  if (!hudExternalMode) return;
  hudExternalMode = false;
  if (hudTimer) {
    clearTimeout(hudTimer);
    hudTimer = null;
  }
  $('#hud').classList.add('hidden');
  refreshHover();
}

// ---------- tools (hand / cat wand / dog frisbee) + 2D overlays + radial menu ----------

function hasPoop() {
  return !!(state && state.poop && state.poop.has);
}
function poopOverdue() {
  return hasPoop() && Date.now() - (state.poop.at || 0) > 24 * 3600000;
}
function updatePoopUi() {
  const btn = $('#poopBtn');
  if (!btn) return;
  const has = hasPoop();
  btn.classList.toggle('hidden', !has);
  btn.classList.toggle('overdue', poopOverdue());
  if (has) {
    const h = Math.max(0, Math.round((Date.now() - (state.poop.at || Date.now())) / 3600000));
    btn.title = h >= 1 ? '便便还没铲（已 ' + h + ' 小时），点击铲屎' : '便便还没铲，点击铲屎';
  }
}
function activeTool() {
  if (state?.sleeping) return core.getTool('hand');
  if (tools.length) {
    for (const t of tools) if (t.id === currentTool) return t;
    return tools[0];
  }
  return {
    id: 'hand',
    name: '手',
    icon: '✋',
    desc: '左键拍拍 · 右键摸摸',
    anim: 'hand',
    actionLeft: 'pat',
    actionRight: 'pet'
  };
}
function updateToolUi() {
  const t = activeTool();
  const vis = $('#toolVisual');
  if (vis) {
    vis.innerHTML =
      TOOL_SVGS[t.anim] ||
      `<div style="font-size:40px;text-align:center;line-height:58px">${t.icon || '✋'}</div>`;
    vis.className = 'tool-visual tool-' + (t.anim || t.id) + (vis.classList.contains('show') ? ' show' : '');
  }
}
function showToolAt(x, y) {
  if(dragFacing.active||animator?.carried>.04||yarn?.navigator?.asleep)return hideToolFx();
  const wrap = $('#toolWrap'),
    vis = $('#toolVisual');
  if (!wrap || !vis) return;
  wrap.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  vis.classList.add('show');
  document.body.classList.add('tool-cursor');
}
function hideToolFx() {
  const vis = $('#toolVisual');
  if (vis) vis.classList.remove('show');
  document.body.classList.remove('tool-cursor');
}
function playToolAnim(kind) {
  const vis = $('#toolVisual');
  if (!vis) return;
  if (!vis.classList.contains('show')) {
    const x = lastMouse.x > 5 ? lastMouse.x : window.innerWidth / 2;
    const y = lastMouse.y > 5 ? lastMouse.y : window.innerHeight * 0.55;
    showToolAt(x, y);
  }
  vis.classList.remove('anim-pat', 'anim-pet', 'anim-tease', 'anim-play', 'anim-use', 'anim-switch');
  void vis.offsetWidth;
  const cls =
    kind === 'wand'
      ? 'anim-tease'
      : kind === 'frisbee'
        ? 'anim-play'
        : kind === 'pat'
          ? 'anim-pat'
          : kind === 'pet'
            ? 'anim-pet'
            : kind === 'switch'
              ? 'anim-switch'
              : 'anim-use';
  vis.classList.add(cls);
  if (toolAnimTimer) clearTimeout(toolAnimTimer);
  const dur =
    kind === 'pat'
      ? 480
      : kind === 'pet'
        ? 1480
        : kind === 'wand'
          ? 1820
          : kind === 'frisbee'
            ? 1680
            : kind === 'switch'
              ? 880
              : 520;
  toolAnimTimer = setTimeout(function () {
    toolAnimTimer = null;
    vis.classList.remove(cls);
  }, dur);
}
let nextThrow=null;
const toyRay = new THREE.Raycaster();
function hitToy(x,y){
  const rack=pet?.rig.toys;
  if(!rack?.root.visible||!rack.current?.visible||!['pom','duck','bat_ball','hide_box'].includes(animator?.action))return null;
  toyRay.setFromCamera({x:x*2/innerWidth-1,y:1-y*2/innerHeight},camera);
  const hit=toyRay.intersectObject(rack.current,true).find(h=>!h.object.material?.transparent);
  return hit?{part:'toy',side:hit.point.x>0?1:-1}:null;
}
function answerGame(hit){
  if(!animator?.round)return false;
  const {action,round,motionU}=animator;
  if(action==='hide_box'&&motionU<.78&&['head','ear','chin','paw','toy'].includes(hit?.part)) {
    if(hit.part==='toy'||motionU<.14||round.found!==Infinity)return true;
    round.found=9.7*motionU;
    if(!previewTimer) requestInteraction('hide_box','found');
    if(prefs.effects!==false)showEmote('❤️');
    return true;
  }
  if(hit?.part!=='toy')return false;
  if(action==='duck'){
    round.tipped=animator.ambientTime;
    round.push=-hit.side;
    return true;
  }
  if(action==='pom'||action==='bat_ball'){
    if(previewTimer)return true;
    if(motionU>.5)throwBall(hit.side*19,0);
    return true;
  }
  return false;
}
async function requestInteraction(id,part){
  const res=await qpet.interact(id,part);
  if(res?.ok&&!res.refused&&!config.floating){
    if(['pat','pet'].includes(id))guide.mark(id);
    if(['feed','water'].includes(id))guide.mark('care');
  }
  if(res?.notice&&res.reply){
    if(id==='pom')nextThrow=null;
    if(props)props.pending=null;
    if(id!=='blanket')showToast(res.reply);
  }
  return res;
}
function throwBall(x,y){
  nextThrow={side:x>0?-1:1,pace:.79+Math.min(.44,Math.hypot(x,y)/140),until:performance.now()+1800};
  return requestInteraction('pom');
}
function hitsOffer(x, y) {
  if (
    !['invite','bring_gift'].includes(animator?.action) ||
    !props?.items.offer?.g.visible ||
    animator.motionU < 0.24 ||
    animator.motionU > 0.94
  )
    return false;
  toyRay.setFromCamera({ x: (x * 2) / window.innerWidth - 1, y: 1 - (y * 2) / window.innerHeight }, camera);
  return toyRay.intersectObject(props.items.offer.g, true).length > 0;
}
function pickAt(x, y) {
  if (!pet || !animator?.lastPose || handoff) return null;
  if (hitsOffer(x, y)) return { part: 'offer' };
  const toy=hitToy(x,y);
  if(toy)return toy;
  return contactAt(camera, pet.rig, (x * 2) / window.innerWidth - 1, 1 - (y * 2) / window.innerHeight);
}
// WebView can combine several touch samples into one move. A finger has a
// small footprint, so include a little of the fur at the projected silhouette.
function fingerContact(x,y){
  const hit=pickAt(x,y);
  if(hit||!pet||!animator?.lastPose||handoff||playdate)return hit;
  const r=Math.min(12,innerWidth*.032);
  for(const [dx,dy] of [[0,r],[0,-r],[r,0],[-r,0]]){
    const near=contactAt(camera,pet.rig,(x+dx)*2/innerWidth-1,1-(y+dy)*2/innerHeight,true);
    if(near)return near;
  }
  return null;
}
function floatContact(x,y){
  if(!animator||!state||state.sleeping||!config.floating||handoff||chatOpen)return;
  const hit=fingerContact(x,y);
  if(!hit?.parent)return;
  contactPreview(animator,hit);
  return {hit,actor:animator,x,y};
}
function floatTap(contact){
  if(!contact||!state||state.sleeping||!config.floating||handoff||chatOpen||contact.actor!==animator)return;
  const {hit,x,y}=contact;
  if(hit.part==='paw'&&hit.parent===offeredPaw(animator))return requestInteraction('pet','offered');
  const pat=['body','back','rump','belly'].includes(hit.part);
  stroke(animator,hit,x,y,pat);
  if(props)props.pending=hit;
  return requestInteraction(pat?'pat':'pet',hit.part);
}
function performToolAction(side, hit) {
  if(side==='left' && answerGame(hit))return;
  if(hit?.part==='toy')return;
  endPreview();
  const t = activeTool();
  if (
    side === 'left' &&
    t.id === 'hand' &&
    !state.sleeping &&
    ['gaze', 'peekaboo'].includes(animator?.action) &&
    ['head', 'ear', 'chin'].includes(hit?.part)
  )
    return requestInteraction('nose_touch');
  if (side === 'left' && hit?.part === 'offer' && ['invite','bring_gift'].includes(animator?.action))
    return requestInteraction(pet.rig.S.dog ? 'play' : 'tease');
  const offered=hit?.part==='paw'&&!!hit.parent&&hit.parent===offeredPaw(animator);
  if (side === 'right' || t.id === 'hand' || !t.actionLeft || offered) {
    const kind = side === 'right' ? 'pet' : 'pat';
    if (props) props.pending = hit || null;
    if(!offered)stroke(animator,hit,lastMouse.x,lastMouse.y,kind==='pat');
    if(config.capabilities.touch&&!state.sleeping&&activeTool().id==='hand'&&(offered||kind==='pat'||!rightPress?.stroking)){
      furTouch(hit,animator,kind==='pet'?{touch:true}:null,offered);
    }
    playToolAnim(kind);
    return requestInteraction(kind, offered ? 'offered' : hit?.part);
  }
  if(t.id==='pom')return throwBall(innerWidth/2-lastMouse.x,0);
  return requestInteraction(t.actionLeft);
}

async function selectTool(id) {
  if(!tools.some(t=>t.id===id))return;
  // Show the choice on release. A previous IPC acknowledgement can arrive
  // after another wheel detent or even a switch to a different companion.
  const request = pendingTool = {id};
  currentTool = id;
  updateToolUi();
  const t = activeTool();
  if(id==='hand'&&config.capabilities.touch){
    try{handExplained ||= localStorage.getItem('qpet.hand.learned')==='yes';}catch{}
    if(!handExplained){
      showToast('轻点拍拍，滑动顺毛。');
      handExplained=true;
      try{localStorage.setItem('qpet.hand.learned','yes');}catch{}
    }else showToast('手');
  }else showToast('道具：' + t.name + (t.desc ? ' · ' + t.desc : ''));
  if (lastMouse.x > 5) showToolAt(lastMouse.x, lastMouse.y);
  playToolAnim('switch');
  let saved;
  try {
    saved = (await qpet.setTool(id))?.tool;
  } catch {}
  if (pendingTool !== request) return;
  pendingTool = null;
  const selected = saved || config.tool;
  if (selected !== currentTool) {
    currentTool = tools.some(t=>t.id===selected) ? selected : 'hand';
    updateToolUi();
  }
}
function cycleTool(dir) {
  if (state.sleeping || tools.length < 2) return;
  let idx = tools.findIndex(function (t) {
    return t.id === currentTool;
  });
  if (idx < 0) idx = 0;
  const next = tools[(idx + dir + tools.length) % tools.length];
  selectTool(next.id);
}
// Pointer capture stays on the canvas. Highlight the whole slice around
// each icon; the middle and the outside are safe places to let go.
function aimRadial(press, e) {
  if (!radialOpen || press !== rightPress || !press.fired || press.id !== e.pointerId) return null;
  const rm = $('#radialMenu');
  const { x, y, width, height } = rm.getBoundingClientRect();
  const dx = e.clientX - x - width / 2,
    dy = e.clientY - y - height / 2;
  const radius = Math.hypot(dx, dy) / width;
  const buttons = rm.querySelectorAll('.radial-item');
  if (Math.hypot(e.clientX - press.openX, e.clientY - press.openY) > 6) press.sliding = true;
  const angle = Math.atan2(dx, -dy);
  const index = (Math.round((angle * buttons.length) / (2 * Math.PI)) + buttons.length) % buttons.length;
  const button = press.sliding && radius >= 0.255 && radius <= 0.5 ? buttons[index] : null;
  if (press.target !== button) {
    press.target?.classList.remove('aimed');
    button?.classList.add('aimed');
    press.target = button;
    rm.querySelector('strong').textContent = button?.textContent || state.pet.name;
    rm.querySelector('small').textContent = button ? '松开执行' :
      press.touch && !press.sliding ? '轻点选择 · 点中间收起' : '滑到外圈 · 松开选择';
    rm.classList.toggle('aiming', !!button);
    if (button) rm.style.setProperty('--angle', (index * 360) / buttons.length + 'deg');
  }
  return button;
}

function cancelRightPress() {
  const press = rightPress;
  if (!press) return;
  rightPress = null;
  clearTimeout(press.timer);
  $('#holdRing').classList.add('hidden');
  const canvas = $('#stage');
  if (canvas.hasPointerCapture(press.id)) canvas.releasePointerCapture(press.id);
  if (press.fired) closeRadialMenu();
  hideToolFx();
  refreshHover();
}
async function openRadialMenu(press) {
  if (!state || press !== rightPress || press.cancelled || !press) return;
  press.fired = true;
  $('#holdRing').classList.add('hidden');
  hideHud();
  hideToolFx();
  const layout = config.worldActive?{left:0,top:0,width:innerWidth,height:innerHeight,
    scale:Math.min(1.24,(Math.min(innerWidth,innerHeight)-12)/296)}:await qpet.expandWheel({ x: press.x, y: press.y });
  if (press !== rightPress) return;
  if (!layout) return cancelRightPress();
  const { left, top, width, height, scale } = layout;
  press.openX = press.x + left;
  press.openY = press.y + top;
  Object.assign($('#stage').style, {
    left: left + 'px',
    top: top + 'px',
    width: width + 'px',
    height: height + 'px'
  });
  radialOpen = true;
  guide.mark('menu');
  onResize();
  const rm = $('#radialMenu');
  rm.style.setProperty('--menu-scale', scale);
  rm.style.top=press.nearThumb?Math.max((innerHeight-296)/2,innerHeight-148*(1+scale)-Math.max(35,innerHeight*.09))+'px':'';
  rm.innerHTML = `<header><img alt=""><strong translate="no"></strong><small>滑到外圈 · 松开选择</small></header>`;
  rm.querySelector('strong').textContent = state.pet.name;
  rm.querySelector('img').src = './portraits/' + state.pet.breed + '.webp';
  const entries = [
    ['feed', '喂饭'],
    ['water', '喝水'],
    state.sleeping ? ['wake', '叫醒'] : ['sleep', '哄睡'],
    ['bathe', '洗澡'],
    ['heal', '看病'],
    hasPoop() ? ['scoop', '打扫'] : ['play', '陪玩'],
    ...tools.filter((t,i)=>!state.sleeping||i<2).map((t) => state.sleeping && t.id !== 'hand'
      ? ['blanket', state.blanket ? '收毯' : '盖毯']
      : [t.id, t.id === 'hand' ? '手' : t.name, 'tool']),
    ['nook', '小窝', 'link'],
    ...config.capabilities.touch ? [] : [
      ...(config.worldActive?[]:[['world','小小世界','link']]),
      ['chat', '聊天', 'link'],
      ['hud', '状态', 'link'],
      ['settings', '设置', 'link']
    ]
  ];
  rm.classList.toggle('dense',entries.length>13);
  entries.forEach(([id, label, kind], i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1;
    b.className = 'radial-item ' + (kind || '');
    if (kind === 'tool') {
      b.dataset.tool = id;
      b.classList.toggle('selected', id === currentTool);
    } else b.dataset.func = id;
    if (press.request===id)b.classList.add('requested');
    b.innerHTML = (careIcon(id)||icon(id==='world'?'nook':id)) + `<span>${label}</span>`;
    const angle = (2 * Math.PI * i) / entries.length;
    b.style.setProperty('--x', 111 * Math.sin(angle) + 'px');
    b.style.setProperty('--y', -111 * Math.cos(angle) + 'px');
    rm.append(b);
  });
  rm.style.setProperty('--slice', 360 / entries.length + 'deg');
  updateCareLevels(rm,state.stats,window.qpetI18n.t);
  rm.classList.remove('hidden', 'aiming');
  if (press.touch) {
    rm.querySelector('small').textContent = '轻点选择 · 点中间收起';
    // WebView can retarget the long press's synthetic click to the menu
    // that just opened under the finger. Require a new tap on the wheel.
    rm.onpointerdown = () => { press.tapped = true; };
    rm.onclick = (e) => {
      if (!press.persistent || press !== rightPress || (!press.tapped && (e.detail || e.pointerId > 0))) return;
      const button = e.target.closest('button');
      cancelRightPress();
      if (button?.dataset.tool) selectTool(button.dataset.tool);
      if (button?.dataset.func) radialAction(button.dataset.func);
    };
  }
  refreshHover();
}

function openCare(){
  if(!qpet.takeCare||!state||config.paused||config.floating||rightPress||radialOpen||!animator)return;
  const kind=qpet.takeCare();
  if(!kind||!['water','feed','scoop','heal'].includes(kind))return;
  if(kind==='scoop'&&!hasPoop()||kind==='heal'&&!state.sick)return;
  closeChat();
  if(guide.open)guide.finish();
  if(state.sleeping&&kind!=='scoop')showToast('等伙伴醒来再照顾它吧');
  const press=rightPress={touch:true,persistent:true,id:-1,x:innerWidth/2,y:innerHeight/2,request:kind};
  openRadialMenu(press);
}
function mobileMenu(nearThumb=false) {
  if (rightPress || radialOpen) return cancelRightPress();
  closeChat();
  const press = rightPress = {touch:true, persistent:true, id:-1, x:innerWidth/2,y:innerHeight/2};
  if(nearThumb===true&&config.capabilities.touch)press.nearThumb=true;
  openRadialMenu(press);
}

function radialAction(id) {
  if(nook.friend&&!['nook','hud','settings','chat'].includes(id))finishVisit();
  if (id === 'blanket') {
    requestInteraction('blanket').then((r) => showToast(r.reply));
  }
  else if (['feed', 'water', 'bathe', 'heal', 'scoop', 'play', 'sleep', 'wake','shake_hands','fortune'].includes(id)) requestInteraction(id);
  else if (id === 'nook') nook.show();
  else if (id === 'world') qpet.world?.('open');
  else if (id === 'chat') openChat();
  else if (id === 'hud') showHud();
  else if (id === 'settings') qpet.openSettings();
}
function closeRadialMenu() {
  radialOpen = false;
  const rm = $('#radialMenu');
  rm.classList.add('hidden');
  rm.onclick = rm.onpointerdown = null;
  rm.replaceChildren();
  $('#stage').removeAttribute('style');
  qpet.restoreWheel();
  hideToolFx();
  refreshHover();
}

// ---------- context menu / chat ----------

function openChat() {
  if (config.floating) return qpet.compose();
  cancelRightPress();
  hideToolFx();
  try {
    window.focus();
  } catch (e) {}
  if (!chatOpen) sound.reply(animator,state);
  chatOpen = true;
  typingTarget.active = false;
  typingTarget.tx = typingTarget.ty = 0;
  animator?.setChatOpen(true);
  qpet.setChatOpen(true);
  $('#chatbar').classList.remove('hidden');
  const input = $('#chatInput');
  input.focus();
  refreshHover();
}

function closeChat() {
  if (!chatOpen) return;
  chatOpen = false;
  animator?.setChatOpen(false);
  qpet.setChatOpen(false);
  $('#chatbar').classList.add('hidden');
  $('#chatInput').blur();
  refreshHover();
}

async function sendChat() {
  if (sendBusy) return;
  const input = $('#chatInput');
  const text = input.value.trim();
  const sent = () => { input.value=''; };
  if (!text) return;
  const commandText=platform.commandText(text);
  if(nook.command(commandText)){sent();closeChat();return;}
  const visitor = invitedVisitor(commandText,state.pet.breed);
  if (visitor) {
    sent();
    closeChat();
    if (state.sleeping) showToast('让它先睡一会儿，醒了再一起看吧');
    else if(yarn?.inRoom&&yarn.guests){
      if(yarn.guests.invite(visitor))sound.music.activity('visitor',true);
      else showToast('等它歇下来，再叫小伙伴来玩吧');
    }
    else if(tales[visitor] && (state.sick||!atmosphere.canFly(animator)))
      showToast('等它歇下来，再叫小伙伴来玩吧');
    else if(visitor==='ufo' && !atmosphere.canFly(animator)) showToast('等它歇下来再叫飞碟吧');
    else if (['dove','goldfish'].includes(visitor) && !atmosphere.canFly(animator))
      showToast('等它忙完，再一起看窗外吧');
    else if (!handoff && !config.docked) {
      finishVisit();
      atmosphere.invite(visitor,true,true,true);
      sound.music.activity('visitor',true);
    }
    return;
  }
  sendBusy = true;
  $('#chatSend').disabled = true;
  sent();
  const ph = input.placeholder;
  input.placeholder = '它正在回应…';
  try {
    const result = await qpet.chat(text);
    if(result&&!result.error)guide.mark('chat');
    if (result?.notice && result.reply) {
      if (result.action==='walk' || result.reply.length>20) showBubble(result.reply,0,result.source==='llm');
      else showToast(result.reply,result.source==='llm');
    }
    if (result?.action==='lovie') closeChat();
    if (result?.cue === 'purr') {
      closeChat();
      if (!prefs.sound || !prefs.purr || !prefs.volume)
        showToast('可以在「陪伴偏好」中打开声音和呼噜声');
      else if (config.docked || config.paused || state.preferences?.quiet || core.mind.senses(state).quiet)
        showToast('现在正安静地陪着你');
      else if (!await sound.play({ actionId:'purr', source:'command' }, state))
        showToast('暂时无法播放呼噜声，请检查声音输出');
    }
  } catch (e) {
    showToast('消息发送失败：' + (e.message || e));
  } finally {
    sendBusy = false;
    $('#chatSend').disabled = false;
    input.placeholder = ph;
    if (chatOpen) input.focus();
  }
}

// ---------- hover / click-through / drag ----------
function overPetModel(x, y) {
  if (!pet || !animator?.lastPose || !camCur.ready) return false;
  if (handoff) return false;
  if(playdate)return !!visitTarget(x,y);
  return (
    atmosphere?.at(x,y,$('#stage')) || hitsOffer(x, y) || !!hitToy(x,y) ||
    hitsPet(camera, pet.rig, (x * 2) / window.innerWidth - 1, 1 - (y * 2) / window.innerHeight)
  );
}

function computeInteractive(target, x, y) {
  if(parcel||guide.open||lessonOpen()||target?.closest?.('#letterAlert,#promiseMark,#adventureBook'))return true;
  if(shortcuts&&(shortcuts.open||!shortcuts.tray.hidden))return true;
  if (nook.opened || orbit.active || chatOpen || radialOpen || rightPress || dragState) return true;
  if (target?.closest?.('.hud,.chatbar,.radial-item,.poop-btn,#firstSteps,#firstCare,#skipParcel,#invitation,#bubble.heartbeat')) return true;
  if (target && target.id === 'stage') return overPetModel(x, y);
  return false;
}

function setHover(v) {
  if (!ignoreMouseAllowed) return;
  if (hoverState === v) return;
  hoverState = v;
  qpet.setHover(v);
}

function refreshHover() {
  if (!ignoreMouseAllowed) return;
  const target = document.elementFromPoint(lastMouse.x, lastMouse.y);
  setHover(computeInteractive(target, lastMouse.x, lastMouse.y));
}

function updateHover(e) {
  if (e) {
    lastMouse.x = e.clientX;
    lastMouse.y = e.clientY;
  }
  if (!ignoreMouseAllowed) return;
  setHover(computeInteractive(e.target, lastMouse.x, lastMouse.y));
}

function bindUi() {
  window.addEventListener('qpet-language',()=>{
    if(radialOpen)updateCareLevels($('#radialMenu'),state.stats,window.qpetI18n.t);
  });
  const canvas = $('#stage');
  document.addEventListener('pointerdown', () => {stirSurface();sound.unlock();}, true);
  document.addEventListener('pointerdown',e=>{
    if(!parcel||e.target.closest?.('#skipParcel'))return;
    // Opening the box uses up this gesture. A held finger must not also
    // start a stroke or open the tool wheel over the new friend's greeting.
    e.preventDefault();
    e.stopImmediatePropagation();
    if(e.button===0&&(e.target.closest?.('#openParcel')||parcel.hit(e.clientX,e.clientY,innerWidth,innerHeight)))openParcel();
  },true);
  document.addEventListener('keydown', () => sound.unlock(), true);
  document.addEventListener('visibilitychange', configureExperience);
  window.addEventListener('pagehide', () => sound.configure(prefs,true,false,!!config?.floating));
  window.addEventListener('pageshow', configureExperience);
  orbit.bind(canvas, {
    desktopWorld:()=>!!config.worldActive,
    allowed: (e) => !config.floating && !chatOpen && !radialOpen && !handoff && !yarn?.tools?.open && !yarn?.navigator?.openPanel && !yarn?.navigator?.lapsing && !yarn?.lenses?.immersive && !yarn?.riverside?.active &&
      (config.worldActive || e.pointerType === 'touch' || overPetModel(e.clientX, e.clientY)),
    empty:e=>!!yarn?.retrieve?.post||yarn?.photo?.active||yarn?.observing||yarn?.inRoom&&!!yarn.navigator?.pick(e.clientX,e.clientY)||(config.capabilities.touch||config.worldActive)&&!config.floating&&!fingerContact(e.clientX,e.clientY)&&
      !overPetModel(e.clientX,e.clientY)&&!atmosphere?.at(e.clientX,e.clientY,canvas,false),
    tap:e=>yarn?.floorTap?.(e.clientX,e.clientY),
    pan:(dx,dy)=>yarn?.retrieve?.post?false:yarn?.photo?.active?yarn.photo.pan(dx,dy):yarn?.pan?.(dx,dy),
    slide:()=>yarn?.photo?.panning,
    touchPan:()=>yarn?.inRoom&&!yarn.retrieve?.post&&!yarn.photo?.active&&!yarn.navigator?.turning,
    anchor:single=>{
      if(!yarn?.inRoom||yarn?.photo?.active)return;
      if(single&&!yarn.navigator?.focusing&&!yarn.retrieve?.post)yarn.world.lockPivot();
      yarn.navigator?.endPan();
    },
    center:()=>yarn?.photo?.active?yarn.photo.center():yarn?.recenter?.(),
    takeOver:()=>{if(yarn?.cinema)yarn.setCinema(false,true);},
    cancel() {
      cancelRightPress();
      if (dragState) qpet.dragEnd(true);
      dragState = null;
      dragFacing.active = false;
      cancelTap();
      hideToolFx();
      pointer.x = pointer.y = 0;
      setHover(true);
    },
    release: refreshHover
  });
  document.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX - window.innerWidth / 2) / (window.innerWidth / 2);
    pointer.y = -((e.clientY - window.innerHeight * 0.5) / (window.innerHeight * 0.5));
    updateHover(e);
    if (rightPress?.fired) {
      aimRadial(rightPress, e);
      hideToolFx();
      return;
    }
    const overCanvas = e.target && e.target.id === 'stage';
    const overPet = overCanvas && overPetModel(e.clientX, e.clientY);
    if(e.pointerType!=='touch'&&config.capabilities.desktop&&!config.worldActive)cursorVisit.move(pointer.x,pointer.y,overPet&&!e.buttons,performance.now()/1000);
    if(config.capabilities.desktop&&!config.worldActive&&!e.target.closest?.('#petShortcuts')){
      shortcuts?.hover(overPet&&!e.buttons);
    }
    const holding = !!(rightPress && !rightPress.fired);
    // keep the system cursor hidden through click, drag and before the long-press opens the radial menu
    if (!chatOpen && !radialOpen && (overPet || dragState || holding)) showToolAt(e.clientX, e.clientY);
    else hideToolFx();
  });
  document.addEventListener('pointerdown',()=>cursorVisit.leave(),true);
  document.addEventListener('mouseleave', () => {
    cursorVisit.leave();
    pointer.x = pointer.y = 0;
    shortcuts?.linger();
    if (!chatOpen && !radialOpen && !rightPress && !dragState && !shortcuts?.open) setHover(false);
    hideToolFx();
  });

  canvas.addEventListener('pointerdown', (e) => {
    shortcuts?.hide();
    if(yarn?.observing||yarn?.photo?.active||yarn?.lenses?.immersive||yarn?.riverside?.active)return;
    if (rightPress?.persistent) return cancelRightPress();
    if (radialOpen || rightPress) return;
    if(e.button===0&&!handoff&&atmosphere?.at(e.clientX,e.clientY,canvas,true)){
      e.preventDefault();
      const f=atmosphere.feature;
      if(!platform.night(prefs)){
        if(f.kind==='bubble'&&sound.played!=='bubble'){
          sound.played='bubble';
          sound.effect({clip:'bubble',rate:1.12,level:.368},sound.motion);
        }else if(f.kind==='petal')sound.play({actionId:'reply',source:'ui'},state);
      }
      return;
    }
    const touch = (config.capabilities.touch||config.worldActive) && e.button === 0;
    if (e.button === 2 || touch) {
      if (chatOpen || dragState || rightPress || handoff) return;
      const hit=touch?fingerContact(e.clientX,e.clientY):pickAt(e.clientX,e.clientY);
      const outside=!hit&&!overPetModel(e.clientX,e.clientY);
      // A stroke can begin just off the coat. Wait for actual contact before
      // accepting it. Empty space never opens a menu or becomes a tap.
      if(outside&&(!touch||playdate||activeTool().id!=='hand'))return;
      if(playdate&&!visitTarget(e.clientX,e.clientY))return;
      if (touch) e.preventDefault();
      lastMouse.x = e.clientX;
      lastMouse.y = e.clientY;
      const press = (rightPress = {
        partner:visitTarget(e.clientX,e.clientY),
        hit, outside,
        x: e.clientX,
        y: e.clientY,
        id: e.pointerId,
        touch, threshold: touch ? 11 : Math.max(5, Math.min(9, innerWidth * 0.04)),
        fired: false,
        cancelled: false,
        travel: 0,
        prevX: e.clientX,
        prevY: e.clientY
      });
      // Count the gap to the second touchdown. Its release can fall past
      // the single-tap timer, and a drag or a long press must still win.
      if(touch&&!outside&&!press.partner&&clickTimer&&lastTapPoint?.actor===animator&&
         activeTool().id==='hand'&&Math.hypot(lastTapPoint.x-press.x,lastTapPoint.y-press.y)<36){
        press.secondTap=lastTapPoint;
        cancelTap();
      }
      if(touch&&!press.partner&&activeTool().id==='hand'&&!state.sleeping)contactPreview(animator,hit);
      showToolAt(e.clientX, e.clientY);
      setHover(true);
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
      if(outside)return;
      const ring = $('#holdRing');
      ring.style.left = e.clientX + 'px';
      ring.style.top = e.clientY + 'px';
      ring.classList.remove('hidden');
      press.timer = setTimeout(() => openRadialMenu(press), 560);
      return;
    }
    if (e.button === 1) {
      e.preventDefault();
      return;
    }
    if (e.button !== 0) return;
    if (handoff || !overPetModel(e.clientX, e.clientY)) return;
    dragState = {
      partner:visitTarget(e.clientX,e.clientY),
      hit: pickAt(e.clientX, e.clientY),
      sx: e.screenX,
      sy: e.screenY,
      moved: false,
      id: e.pointerId,
      lastDx: 0,
      lastDy: 0
    };
    dragFacing.active = false;
    dragFacing.tx = 0;
    dragFacing.ty = 0;
    if(!dragState.partner&&activeTool().id==='hand'&&!state.sleeping)contactPreview(animator,dragState.hit);
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (err) {}
    showToolAt(e.clientX, e.clientY);
    if(!playdate&&activeTool().id==='pom')dragState.toss=true;
    else qpet.dragStart(petSpan(camera,animator.rig));
  });
  canvas.addEventListener('pointermove', (e) => {
    if (rightPress && !rightPress.fired && rightPress.id === e.pointerId) {
      const p = rightPress;
      // Chromium may deliver a quick back-and-forth stroke as a single
      // pointermove. Latch the stroke on the earliest deliberate movement.
      const packets = e.getCoalescedEvents?.();
      for (const point of packets?.length ? packets : [e]) {
        const delta = Math.hypot(point.clientX - p.prevX, point.clientY - p.prevY);
        if (delta >= (p.touch?2.5:1)) {
          p.travel += delta;
          p.prevX = point.clientX;
          p.prevY = point.clientY;
        }
        if (
          Math.hypot(point.clientX - p.x, point.clientY - p.y) >= p.threshold ||
          p.travel >= p.threshold * 2.5
        )
          p.cancelled = true;
      }
      if (!p.cancelled) return;
      if(clickTimer)cancelTap();
      if(p.partner){
        clearTimeout(p.timer);
        $('#holdRing').classList.add('hidden');
        return;
      }
      if(p.touch&&activeTool().id==='pom'){p.toss=true;clearTimeout(p.timer);$('#holdRing').classList.add('hidden');return;}
      clearTimeout(p.timer);
      $('#holdRing').classList.add('hidden');
      let hit=p.touch?fingerContact(e.clientX,e.clientY):pickAt(e.clientX,e.clientY);
      if(!hit&&p.touch&&!p.stroking&&p.travel<innerWidth*.6)
        hit=fingerContact((p.x+e.clientX)/2,(p.y+e.clientY)/2)||p.hit;
      p.onFur=!!hit?.parent&&activeTool().id==='hand';
      if (hit && hit.parent) {
        if(!p.stroking&&p.hit?.parent)stroke(animator,p.hit,p.x,p.y);
        stroke(animator,hit,e.clientX,e.clientY);
        if(p.onFur&&p.touch&&!state.sleeping&&hit.parent!==offeredPaw(animator))furTouch(hit,animator,p);
        if (
          !rightPress.stroking ||
          (hit.part !== rightPress.region && performance.now() - rightPress.lastStroke > 700) ||
          performance.now() - rightPress.lastStroke > 2210
        ) {
          rightPress.stroking = true;
          rightPress.region = hit.part;
          rightPress.lastStroke = performance.now();
          performToolAction('right', hit);
        }
        if (props) props.contact = hit;
      }
    }
    if (!dragState) return;
    const dx = e.screenX - dragState.sx,
      dy = e.screenY - dragState.sy;
    if (!dragState.moved && Math.hypot(dx, dy) > 4) dragState.moved = true;
    if(dragState.toss)return;
    if (dragState.moved) {
      if(!dragFacing.active)hideToolFx();
      const ddx = dx - dragState.lastDx,
        ddy = dy - dragState.lastDy;
      dragState.lastDx = dx;
      dragState.lastDy = dy;
      carryMotion(ddx,ddy);
      qpet.dragMove(dx, dy);
    }
  });
  const endDrag = (e) => {
    if (rightPress) {
      const rp = rightPress;
      if (rp.id !== e.pointerId) return;
      if (e.type !== 'pointerup' || e.button !== (rp.touch ? 0 : 2)) {
        cancelTap();
        return cancelRightPress();
      }
      const selected = aimRadial(rp, e);
      if (rp.touch && rp.fired && !rp.sliding) {
        rp.persistent = true;
        rp.id = -1;
        return;
      }
      cancelRightPress();
      if(rp.toss)return throwBall(e.clientX-rp.x,e.clientY-rp.y);
      // A short swipe can arrive as down/up with no intermediate move,
      // especially just after the WebView restores a high-detail scene.
      const travel=Math.hypot(e.clientX-rp.x,e.clientY-rp.y);
      if(rp.touch&&!rp.partner&&!rp.stroking&&!rp.fired&&travel>=rp.threshold&&activeTool().id==='hand'){
        cancelTap();
        const hit=fingerContact(e.clientX,e.clientY)||
          (travel<innerWidth*.6&&(fingerContact((rp.x+e.clientX)/2,(rp.y+e.clientY)/2)||rp.hit));
        if(!hit?.parent)return;
        if(rp.hit?.parent)stroke(animator,rp.hit,rp.x,rp.y);
        lastMouse.x=e.clientX;lastMouse.y=e.clientY;
        if(props)props.contact=hit;
        return performToolAction('right',hit);
      }
      if (selected?.dataset.tool) selectTool(selected.dataset.tool);
      else if (selected?.dataset.func) radialAction(selected.dataset.func);
      else if (!rp.outside && !rp.fired && !rp.cancelled && travel < rp.threshold) {
        if(rp.partner)playdate?.touch(rp.partner);
        else if (rp.touch) handleTap(rp.hit,rp.x,rp.y,rp.secondTap);
        else performToolAction('right', rp.hit);
      }
      return;
    }
    if (!dragState || dragState.id !== e.pointerId) return;
    const { moved, hit, toss, sx, sy, partner } = dragState;
    dragState = null;
    dragFacing.active = false;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch (err) {}
    if(!toss)qpet.dragEnd(e.type !== 'pointerup');
    else if(moved&&e.type==='pointerup')return throwBall(e.screenX-sx,e.screenY-sy);
    if (!moved && e.type === 'pointerup') {
      if(partner)playdate?.touch(partner);
      else if (hit?.part === 'offer' || (['flex_paw','shake_hands'].includes(animator?.action) && hit?.part === 'paw'))
        performToolAction('left', hit);
      else handleTap(hit);
    }
    refreshHover();
  };
  // In a mouse chord Chromium sends pointerup only for the final button.
  // Releasing right while left is still held must cancel any pending wheel.
  document.addEventListener('mouseup', (e) => {
    if (e.button === 2 && rightPress) cancelRightPress();
  });
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', (e) => {
    if (rightPress?.id === e.pointerId) cancelRightPress();
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (radialOpen || chatOpen) return;
      if (!overPetModel(e.clientX, e.clientY)) return;
      e.preventDefault();
      cycleTool(e.deltaY > 0 ? 1 : -1);
    },
    { passive: false }
  );

  // all right-click behaviour is handled by pointerdown/pointerup above; suppress native menu
  window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  if(!config.capabilities.touch) $('#hud').addEventListener('click',hideHud);
  $('#chatSend').onclick = sendChat;
  $('#chatInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      sendChat();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeChat();
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (!chatOpen) return;
    if (e.target && e.target.closest && e.target.closest('#chatbar')) return;
    closeChat();
  });
  const poopBtn = $('#poopBtn');
  if (poopBtn)
    poopBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      requestInteraction('scoop');
    });
  window.addEventListener('blur', () => {
    dismissFromBlur();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if(e.defaultPrevented||document.querySelector('dialog[open]'))return;
      if(config.worldActive&&!guide.open&&!chatOpen&&!radialOpen&&!nook.opened&&$('#hud').classList.contains('hidden')){
        e.preventDefault();
        if(!yarn?.back?.())qpet.world('close');
        return;
      }
      if (guide.open && !chatOpen && !radialOpen) guide.finish();
      orbit.reset();
      nook.close();
      cancelRightPress();
      closeChat();
      hideHud();
      if (radialOpen) closeRadialMenu();
    } else if (e.key === 'Enter' && !chatOpen && document.activeElement === document.body) {
      e.preventDefault();
      openChat();
    }
  });
}

function dismissFromBlur() {
  cancelTap();
  nook.close();
  cancelRightPress();
  if (radialOpen) closeRadialMenu();
  hideToolFx();
  closeChat();
  hideHud();
  hoverState = null;
  if (ignoreMouseAllowed) {
    hoverState = false;
    qpet.setHover(false);
  }
}

function handleTap(hit,x=lastMouse.x,y=lastMouse.y,secondTap) {
  if (!animator||chatOpen||answerGame(hit)) return;
  if(secondTap&&(secondTap.actor!==animator||secondTap.sleeping!==state.sleeping||handoff||
      config.floating||config.paused||config.settingsOpen||document.hidden))return;
  // On desktop a second pat must never open an input field and steal focus.
  const offered=hit?.parent&&hit.parent===offeredPaw(animator);
  if(config.capabilities.desktop||offered||hit?.part==='offer'||activeTool().id!=='hand'){
    cancelTap();
    return performToolAction('left',hit);
  }
  if (secondTap) {
    cancelTap();
    openChat();
  } else {
    if(clickTimer){
      const previous=lastTapPoint;
      cancelTap();
      if(previous?.actor===animator)performToolAction('left',previous.hit);
    }
    const tap=lastTapPoint={x,y,hit,actor:animator,sleeping:state.sleeping};
    clickTimer = setTimeout(() => {
      clickTimer = null;
      lastTapPoint=null;
      if(animator!==tap.actor||handoff||chatOpen||radialOpen||rightPress||config.floating||config.paused||
         state.sleeping!==tap.sleeping||activeTool().id!=='hand'||document.hidden)return;
      performToolAction('left', hit);
    }, 250);
  }
}

// ---------- IPC / boot ----------
function bindIpc() {
  qpet.onState((s) => {
    showGain(s);
    const refreshMenu = radialOpen && (state?.sleeping !== s.sleeping || hasPoop() !== !!s.poop?.has);
    const changedSleep = state?.sleeping !== s.sleeping;
    const covering = s.blanket && !state?.blanket && s.sleeping;
    state = s;
    configureExperience();
    if (covering) respondWithSound({ actionId: 'blanket', source: 'ui' });
    if (changedSleep) updateToolUi();
    if (refreshMenu) cancelRightPress();
    updateHud();
    if (animator && !handoff && !previewTimer) {
      animator.nextClimate = core.mind.senses(s);
      animator.setModifiers(s, core.lifeSummary(s), animator.nextClimate);
    }
  });
  qpet.onPreview(previewAction);
  // Routine XP and levels stay silent. Briefly acknowledge a new slot or
  // a delivered keepsake once other messages have cleared.
  qpet.onProgress?.(({progress,unlocked,souvenir,season,breed})=>{
    keeper=progress;
    if(souvenir)souvenirNotice={item:souvenir,season,breed,until:Date.now()+90000};
    if(unlocked&&!config.debug.admin) {
      const now=Date.now();
      slotNotice={count:keeper.slots.length,after:now+600,until:now+90000};
    }
  });
  qpet.onAction(receiveAction);
  qpet.onConfig((c) => {
    const worldChanged=!!config.worldActive!==!!c.worldActive;
    const surfaceChanged=!!config.floating!==!!c.floating||!!config.conserve!==!!c.conserve;
    if(c.paused||worldChanged||config.floating!==c.floating||c.settingsOpen)cancelTap();
    config = c;
    configureExperience();
    if(surfaceChanged&&renderer){
      onResize();
      if(!c.paused&&!c.docked&&!document.hidden)frames.soon();
    }
    if(c.floating&&parcel)clearParcel();
    if(worldChanged)toggleDesktopRoom();
    if (!pendingTool && c.tool && c.tool !== currentTool) {
      currentTool = c.tool;
      updateToolUi();
    }
    ignoreMouseAllowed = !!(c.capabilities?.passthrough && c.clickThrough && !c.docked && !c.worldActive);
    hoverState = null;
    if (ignoreMouseAllowed) refreshHover();
    updateDebug(1);
  });
  qpet.onReset((p) => {
    if (!p || !p.state) return;
    endPreview(false);
    state = p.state;
    clearGain();
    lastCare=careSample(state);
    if(p.keeper)keeper=p.keeper;
    if(p.keeper&&p.reset){guide.restore(p.keeper,config);adventure?.reset(p.keeper);}
    if(p.reset){slotNotice=null;$('#slotUnlock').hidden=true;}
    configureExperience();
    if (Array.isArray(p.tools)) tools = p.tools;
    pendingTool = null;
    if (
      !tools.some(function (t) {
        return t.id === currentTool;
      })
    )
      currentTool = 'hand';
    cancelRightPress();
    updateToolUi();
    updateHud();
    if (p.reset || p.changed || !pet || pet.breed !== state.pet.breed ||
        JSON.stringify(pet.rig.S.outfit)!==JSON.stringify(core.catalog.outfit(state.pet.breed,state.outfit))) {
      closeChat();
      $('#chatInput').value = '';
      $('#bubble').classList.remove('show');
      $('#emote').classList.remove('show');
      $('#toast').classList.remove('show');
      hideHud();
      if(guide.meeting)guide.finish();
      arrival=['first','friend'].includes(state.arrival)?state.arrival:null;
      loadPet(state.pet.breed, !!p.changed&&!arrival);
      if(arrival)firstMeeting();
    }
    if (!p.changed && !handoff) showToast(state.pet.name + ' · ' + window.qpetI18n.t(breedOf(state.pet.breed).name),true);
  });
  qpet.onUi((what) => {
    if(what?.type==='playback'){
      if(typeof what.active==='boolean'||(!config?.settingsOpen && !sound.music.audition))listening.receive(what,sound.ctx?.state==='running');
      return;
    }
    if(what?.type==='dream'&&animator&&state.sleeping){
      animator.nextDream=animator.now;
      return;
    }
    if(what?.type==='audition'){
      sound.music.audition=what.on;
      if(what.on)sound.music.stop(.14,true);
      sound.music.nextCheck=0;
      return;
    }
    if(what==='fade-out'){
      sound.music.stop(.76);
      sound.quiet=sound.music.quiet=true;
      sound.stop();
      if(sound.master)sound.master.gain.setTargetAtTime(0,sound.ctx.currentTime,.161);
      return;
    }
    if(what?.type==='together')return playdate?.suggest(what.token,what.plan);
    if (what?.type === 'edge-ready') return document.body.classList.toggle('edge-ready',!!what.side);
    if (what?.type === 'notice') return showToast(what.text);
    if(what?.type==='replay'){
      dismissFromBlur();
      void adventure?.replay(what.chapter);
      return;
    }
    if (what === 'guide') {
      dismissFromBlur();
      guide.start(config,null,true);
      return;
    }
    if (what?.type === 'break') {
      if (config.docked) edge.notice(what.text);
      else if (config.floating && innerWidth <= 120) showToast(what.water ? '喝口水吧' : '起来走走吧');
      else showBubble(what.text, 5300);
      return;
    }
    if (what === 'debug-on' || what === 'debug-off') {
      if (!handoff && !chatOpen) showToast(what === 'debug-on' ? '托盘调试菜单已开启' : '托盘调试菜单已隐藏');
    } else if (what === 'chat') openChat();
    else if (what === 'hud') showHud();
    else if (what === 'hud-hover') showHudExternal();
    else if (what === 'hud-hover-end') hideHudExternal();
    else if (what === 'dismiss') dismissFromBlur();
  });
  qpet.onLlm((st) => {
    llmStatus = st;
    modelLamp();
    updateDebug(1);
  });
  qpet.onScroll?.(({mode,direction})=>{
    if(chatOpen||handoff||!animator||previewTimer||rightPress||radialOpen||state.sleeping||dragState)return;
    animator.scroll={at:animator.ambientTime,direction:Math.sign(direction)||-1};
    if(mode==='look')animator.triggerNotice(presenceCtx.cursor.tx,.37*animator.scroll.direction);
  });
  if (qpet.onTyping) {
    qpet.onTyping((t) => {
      if (!t || chatOpen) return;
      typingTarget.active = !!t.active;
      typingTarget.tx = Number(t.tx) || 0;
      typingTarget.ty = Number(t.ty) || 0;
    });
  }
  if (qpet.onPresence) {
    qpet.onPresence((p) => {
      if (!p) return;
      updatePresence(p);
      if (!chatOpen && p.notice && !atmosphere?.feature?.visitor && animator && animator.triggerNotice) {
        animator.triggerNotice(p.cursor ? p.cursor.tx : 0, p.cursor ? p.cursor.ty : 0);
      }
    });
  }
}

async function boot() {
  const b = await qpet.bootstrap();
  state = b.state;
  lastCare=careSample(state);
  keeper=b.keeper;
  config = b.config;
  guide.restore(keeper,config);
  adventure=new Adventure(qpet,guide,()=>({config,keeper,home:yarn,chat:openChat,busy:!!(parcel||arrival||
    handoff||chatOpen||radialOpen||dragState||previewTimer||nook.opened||shortcuts?.open||playdate)}));
  maker({config,state});
  if(config.capabilities.touch)await makerComposed();
  configureExperience();
  breeds = b.breeds;
  tools = Array.isArray(b.tools) ? b.tools : [];
  currentTool = (config && config.tool) || 'hand';
  if (
    tools.length &&
    !tools.some(function (t) {
      return t.id === currentTool;
    })
  )
    currentTool = tools[0].id;
  llmStatus = b.llmStatus || null;
  if (b.typing && typeof b.typing.active === 'boolean') {
    typingTarget.active = !!b.typing.active;
    typingTarget.tx = Number(b.typing.tx) || 0;
    typingTarget.ty = Number(b.typing.ty) || 0;
  }
  updatePresence(b.presence);
  ignoreMouseAllowed = !!(config.capabilities?.passthrough && config.clickThrough && !config.docked && !config.worldActive);
  buildHud();
  bindUi();
  bindIpc();
  updateToolUi();
  updateHud();
  initThree();
  shortcuts=new Shortcuts(qpet,{
    chat:openChat,toast:showToast,refresh:refreshHover,
    snapshot:()=>({state,keeper,home:yarn}),
    allowed:(choose=false)=>!!animator&&!chatOpen&&!radialOpen&&!rightPress&&!dragState&&!guide.open&&!config.paused&&
      !config.docked&&!config.floating&&!config.settingsOpen&&!parcel&&!handoff&&!playdate&&!nook.opened&&
      (choose?!yarn?.tools?.open&&!yarn?.book?.open&&!yarn?.game?.active&&!yarn?.retrieve?.active:
        !config.worldActive&&config.capabilities.desktop&&!lab.active&&!previewTimer)
  });
  roomUi={
      choose:()=>shortcuts.choose(),
      switchCompanion:(breed,outfit)=>shortcuts.switchTo(breed,outfit),
      enterRoom(){
        if(guide.open&&!guide.meeting)guide.finish();
        nook.end();
        if(joining||playdate)finishVisit();
        // A desktop / nook visitor belongs to the camera it was made for.
        // It cannot own the camera after the user enters the house.
        if(atmosphere?.feature?.visitor){
          atmosphere.clear();
          if(animator)animator.moment=null;
        }
        cursorVisit.leave();
      },
      releaseRest:()=>nook.end(),
      releaseRoom(){
        renderer.renderLists.dispose();
        if(config?.floating||config?.docked||config?.paused)lens.free();
      },
      menu:mobileMenu,chat:openChat,hud:showHud,hideHud,hideToolFx,interact:requestInteraction,toast:showToast,scene,
      view:homeView,carryMotion,guide,floatContact,floatTap,
      manualView:()=>!!(orbit.active||dragState||rightPress||chatOpen||radialOpen||guide.open||
        shortcuts?.open||nook.opened||document.getElementById('maker')),
      present:()=>presenceCtx.surprisesReady!==false&&!presenceCtx.away&&!document.hidden&&!config.paused&&!config.docked,
      snapshot:()=>({state,config,weather:worldSky(),llm:llmStatus,keeper,simple:budget.simple,actor:animator,camera}),
      stage:(renderOnly=false)=>!!animator&&!parcel&&!guide.meeting&&!handoff&&!playdate&&!previewTimer&&!lab.active&&!nook.friend&&
        (renderOnly||!nook.opened&&!nook.purr)&&!animator.moment?.window&&!animator.moment?.story&&
        (!atmosphere.feature?.visitor||['butterfly','feather','bird','plane','ladybug'].includes(atmosphere.feature.kind)),
      free:()=>!shortcuts?.open&&!guide.open&&!chatOpen&&!radialOpen&&!orbit.active&&!dragState&&!rightPress&&!config.settingsOpen&&
        !config.paused&&!config.docked&&!document.hidden&&$('#hud').classList.contains('hidden'),
      ready:()=>!!animator && !handoff && !nook.friend && !previewTimer && !chatOpen && !radialOpen && !config.floating,
      playMusic:(id='play')=>{
        hideHud();
        atmosphere.clear();
        sound.music.activity(id,true);
      },
      foley:(kind,opts)=>{
        const played=!config.paused&&!config.floating&&!config.docked&&!document.hidden&&
          !state.preferences?.quiet&&!core.mind.meeting(state,Date.now())&&!platform.night(prefs)&&sound.foley(kind,opts);
        if(played)yarn?.hear?.(kind);
        return played;
      },
      hit:()=>roomUi.foley('step',{paw:0,speed:.57,dog:animator?.rig.S.dog,breed:state.pet.breed,surface:'fabric'})
  };
  if(config.capabilities.touch){
    const {attachRoom}=await import('../mobile/room.js');
    yarn=attachRoom(qpet,state,roomUi);
  }else if(config.worldActive)await toggleDesktopRoom();
  arrival=['first','friend'].includes(state.arrival)?state.arrival:location.hash==='#hello'?'first':null;
  const newlyAdopted=!!arrival;
  loadPet(state.pet.breed);
  if(newlyAdopted)firstMeeting();
  else if (!config.hintGestureSeen)guide.start(config);
  else guide.hint();
  if(config.capabilities.touch){
    await makerFinished();
    setupNestGreeting({api:qpet,ui:roomUi,core,newlyAdopted,play:receiveAction,bubble:showBubble,
      quiet:()=>platform.night(prefs),busy:()=>!!(yarn?.visible||yarn?.active||atmosphere?.feature||
        $('#bubble').classList.contains('show'))});
  }else if (!newlyAdopted&&!state.sleeping) {
    setTimeout(() => {
      const br = breedOf(state.pet.breed);
      const greet = br.species === 'dog' ? '汪！主人好呀～' : '喵～主人好呀！';
      if (
        guide.open ||
        config.docked ||
        handoff ||
        nook.friend ||
        nook.opened ||
        previewTimer ||
        core.isAffection(animator?.action) ||
        state.sleeping ||
        state.preferences?.quiet ||
        core.mind.senses(state).quiet ||
        chatOpen ||
        radialOpen ||
        $('#bubble').classList.contains('show')
      )
        return;
      const life = core.lifeSummary(state);
      const hello = [7, 30, 100, 365].includes(life.days)
        ? '今天是我们认识的第 ' + life.days + ' 天啦！'
        : life.bond >= 12
          ? '你回来啦，给你留了个位置。'
          : greet;
      const separator=prefs.language==='zh-CN'||prefs.language==='ja-JP'?'：': ' · ';
      showBubble(state.pet.name + separator + window.QPetLocale.translate(hello,prefs.language),3400,true);
    }, 700);
  }
  if(qpet.takeCare){
    setTimeout(openCare,320);
    qpet.onConfig(c=>{if(!c.paused&&!c.floating&&!c.settingsOpen)setTimeout(openCare,280);});
  }
  window.__qpetReady = true;
}

boot().catch(showErr);
