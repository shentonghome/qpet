import {icon} from '../renderer/icons.js';
import {welcomeTint} from '../renderer/atmosphere.js';
import {YarnGame} from './yarn.js';

export function attachRoom(api, state, ui) {
  const room = document.createElement('div');
  room.id = 'room';
  room.innerHTML = `
    <div class="room-top">
      <button type="button" id="roomProfile" aria-label="伙伴状态">
        <img alt=""><span><b></b><small></small></span>
      </button>
      <button type="button" id="roomYarn" aria-label="玩毛线球">${icon('yarn')}<span>毛线球</span></button>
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
    <div class="float-controls">
      <button type="button" aria-label="拖动悬浮窗" id="floatMove">
        <svg width="22" height="14" fill="currentColor" aria-hidden="true" viewBox="0 0 22 14">
          <circle cx="4" cy="4" r="1.6"/><circle cx="11" cy="4" r="1.6"/><circle cx="18" cy="4" r="1.6"/>
          <circle cx="4" cy="10" r="1.6"/><circle cx="11" cy="10" r="1.6"/><circle cx="18" cy="10" r="1.6"/>
        </svg>
      </button>
      <button type="button" aria-label="回到应用" id="floatBack">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
          <path d="M9 4H4v16h16V15M13 3h8v8M21 3 11 13"/>
        </svg>
      </button>
    </div>`;
  document.body.append(room);
  const $ = s => room.querySelector(s);
  $('#roomMenu').onclick = ui.menu;
  $('#roomChat').onclick = ui.chat;
  $('#roomProfile').onclick = ui.hud;
  $('#roomPreferences').onclick = api.openSettings;
  $('#floatBack').onclick = api.returnToApp;
  const grip = $('#floatMove');
  let drag;
  grip.onpointerdown = e => {
    if (drag) return;
    drag = {id:e.pointerId,x:e.screenX,y:e.screenY};
    grip.setPointerCapture(e.pointerId);
    api.dragStart();
  };
  grip.onpointermove = e => {
    if (drag?.id === e.pointerId) api.dragMove(e.screenX-drag.x,e.screenY-drag.y);
  };
  grip.onlostpointercapture = grip.onpointercancel = grip.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    api.dragEnd();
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
