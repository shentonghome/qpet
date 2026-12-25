import {icon} from '../renderer/icons.js';
import {welcomeTint} from '../renderer/atmosphere.js';
import {YarnGame} from './yarn.js';

export function attachRoom(api, state, ui) {
  const room = document.createElement('div');
  room.id = 'room';
  room.innerHTML = `
    <div class="room-top">
      <button type="button" id="roomProfile" aria-label="伙伴状态">
        <img alt=""><span><b translate="no"></b><small></small></span>
      </button>
      <button type="button" id="roomYarn" aria-label="玩毛线球">${icon('yarn')}<span>毛线球</span></button>
      <button type="button" id="roomWalk" aria-label="一起散步">${icon('stroll')}<span>散步</span></button>
      <button type="button" id="roomPreferences" aria-label="设置">${icon('settings')}</button>
    </div>
    <div id="yarnPad" tabindex="-1" aria-label="拨动毛线球"></div>
    <div id="yarnScore"><span id="yarnHits"></span><button id="yarnStop" type="button">收起 ${icon('close')}</button></div>
    <div id="yarnHint"></div>
    <nav class="room-actions" aria-label="互动">
      <button id="roomFeed" type="button">${icon('feed')}<span>喂饭</span></button>
      <button id="roomMenu" type="button">${icon('hand')}<span>互动</span></button>
      <button id="roomChat" type="button">${icon('chat')}<span>聊天</span></button>
    </nav>
    <div id="floatTouch"></div>
    <div class="float-controls" role="group" aria-label="悬浮小窗">
      <button type="button" id="floatResize">放大</button>
      <button type="button" id="floatBack">回小窝</button>
      <button type="button" id="floatClose">关闭悬浮</button>
    </div>`;
  document.body.append(room);
  const $ = s => room.querySelector(s);
  $('#roomMenu').onclick = ui.menu;
  $('#roomChat').onclick = ui.chat;
  $('#roomProfile').onclick = ui.hud;
  $('#roomPreferences').onclick = api.openSettings;
  const grip = $('#floatTouch'), controls = $('.float-controls');
  let drag, timeout;
  function dismiss() {
    clearTimeout(timeout);
    controls.classList.remove('open');
  }
  for (const [id,action] of [['Back',api.returnToApp],['Close',api.closeFloat],['Resize',api.resizeFloat]]) {
    $('#float'+id).onclick=()=>{ dismiss(); action(); };
  }
  api.onConfig(c=>{
    $('#floatResize').textContent=c.floatLarge?'缩小':'放大';
    if (!c.floating || c.paused || c.docked) {
      clearTimeout(drag?.press);
      drag=null;
      dismiss();
    }
  });
  // The menu appears under the finger. A synthetic tap after a long press
  // would activate whichever button just replaced that part of the grip.
  grip.addEventListener('touchend',e=>{
    if (controls.classList.contains('open')) e.preventDefault();
  },{passive:false});
  grip.onpointerdown = e => {
    if (drag || !e.isPrimary) return;
    if (controls.classList.contains('open')) return dismiss();
    drag = {id:e.pointerId,x:e.screenX,y:e.screenY,localX:e.clientX};
    grip.setPointerCapture(e.pointerId);
    drag.press = setTimeout(()=>{
      drag.held=true;
      controls.classList.add('open');
      timeout=setTimeout(dismiss,5200);
    },520);
  };
  grip.onpointermove = e => {
    if (drag?.id !== e.pointerId || drag.held) return;
    const dx=e.screenX-drag.x, dy=e.screenY-drag.y;
    if (!drag.moving) {
      if (Math.hypot(dx,dy)<6) return;
      clearTimeout(drag.press);
      drag.moving=true;
      api.dragStart(drag.localX);
    }
    api.dragMove(dx,dy);
  };
  grip.onlostpointercapture = grip.onpointercancel = grip.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    clearTimeout(drag.press);
    if (drag.moving) api.dragEnd(e.type!=='pointerup');
    else if (!drag.held && e.type==='pointerup') {
      // A tiny window is a single hit target. Never use a previously armed
      // care tool here, and do not wake a sleeping pet on accidental taps.
      if (!ui.snapshot().state.sleeping) api.interact('pet','head');
    }
    drag=null;
  };
  let lastBreed;
  function show(s) {
    const {breed,name}=s.pet;
    if (lastBreed!==breed) {
      $('#roomProfile img').src='./portraits/'+breed+'.webp';
      document.body.style.setProperty('--room-tint',welcomeTint(breed));
      lastBreed=breed;
    }
    $('#roomProfile b').textContent=name;
    const life=window.QPetCore.lifeSummary(s);
    $('#roomProfile small').textContent='相伴第 '+life.days+' 天 · 默契 Lv.'+life.level;
    $('#roomFeed span').textContent=s.sleeping?(s.blanket?'收毯':'盖毯'):'喂饭';
    $('#roomFeed svg').outerHTML=icon(s.sleeping?'blanket':'feed');
    $('#roomFeed').onclick=async ()=>{
      const cover = s.sleeping;
      const result = await api.interact(cover?'blanket':'feed');
      if (cover && result?.reply) ui.toast(result.reply);
    };
  }
  show(state);
  api.onState(show);
  return new YarnGame(api,ui,room);
}
