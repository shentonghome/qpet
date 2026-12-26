import {icon} from '../renderer/icons.js';
import {welcomeTint} from '../renderer/atmosphere.js';
import {House} from './house.js';
import {charm} from './charms.js';

export function attachRoom(api, state, ui) {
  const room = document.createElement('div');
  room.id = 'room';
  room.innerHTML = `
    <div class="room-top">
      <button type="button" id="roomProfile" aria-label="伙伴状态">
        <img alt=""><span><b translate="no"></b><small></small></span>
      </button>
      <button type="button" id="roomHeart" aria-label="心有灵犀">${charm('heart')}<span>心有灵犀</span><i></i></button>
      <button type="button" id="roomPreferences" aria-label="设置">${icon('settings')}</button>
    </div>
    <div class="room-rail">
      <button type="button" id="worldMode">${charm('home')}<span>小小世界</span></button>
      <button type="button" id="places" aria-label="房间与花园">${charm('home')}<span>暖炉客厅</span><i></i></button>
      <button type="button" id="overview" aria-label="俯瞰房间">${charm('view')}</button>
      <button type="button" id="watchWorld" title="安静观察" aria-label="安静观察" aria-pressed="false">${charm('watch')}<span>观察</span></button>
    </div>
    <div class="room-games">
      <button type="button" id="roomYarn" aria-label="玩毛线球">${icon('yarn')}<span>毛线球</span></button>
      <button type="button" id="roomWalk" aria-label="一起散步">${icon('stroll')}<span>散步</span></button>
      <button type="button" id="furnish" aria-label="布置">${charm('brush')}<span>布置</span></button>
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
      <button type="button" id="floatChat">聊天</button>
      <button type="button" id="floatBack">回小窝</button>
      <button type="button" id="floatClose">关闭悬浮</button>
    </div>`;
  document.body.append(room);
  const $ = s => room.querySelector(s);
  // Visiting a room with the camera must never teleport the animal. For
  // close contact, glide back to wherever it actually chose to settle.
  for(const key of ['roomMenu','roomChat','roomFeed','roomProfile']){
    $('#'+key).addEventListener('click',()=>{
      const h=ui.home;
      if(!h)return;
      h.calls.cancel();
      if(h.focus||h.world.offset.lengthSq()>.1)h.recenter();
    },true);
  }
  $('#roomMenu').onclick = ui.menu;
  $('#roomChat').onclick = ui.chat;
  $('#roomProfile').onclick = ui.hud;
  $('#roomPreferences').onclick=()=>api.openSettings();
  const grip = $('#floatTouch'), controls = $('.float-controls');
  let drag, timeout;
  function dismiss() {
    clearTimeout(timeout);
    controls.classList.remove('open');
  }
  for (const [id,action] of [['Chat',api.compose],['Back',api.returnToApp],['Close',api.closeFloat],['Resize',api.resizeFloat]]) {
    $('#float'+id).onclick=()=>{ dismiss(); action(); };
  }
  api.onConfig(c=>{
    $('#floatResize').textContent=c.floatLarge?'缩小':'放大';
    if (!c.floating || c.paused || c.docked) {
      clearTimeout(drag?.press);
      if(drag?.moving)ui.carryMotion(null);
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
    drag = {id:e.pointerId,x:e.screenX,y:e.screenY,localX:e.clientX,localY:e.clientY};
    grip.setPointerCapture(e.pointerId);
    drag.press = setTimeout(()=>{
      drag.held=true;
      controls.classList.add('open');
      timeout=setTimeout(dismiss,5200);
    },520);
  };
  grip.onpointermove = e => {
    if (drag?.id !== e.pointerId || drag.held) return;
    let dx=e.screenX-drag.x,dy=e.screenY-drag.y;
    // Some embedded WebViews zero both screen coordinates. Until the
    // window starts moving, client coordinates are also absolute.
    if(!dx&&!dy&&!drag.moving){
      dx=e.clientX-drag.localX;dy=e.clientY-drag.localY;
    }
    if (!drag.moving) {
      if (Math.hypot(dx,dy)<6) return;
      clearTimeout(drag.press);
      drag.moving=true;
      drag.dx=drag.dy=0;
      api.dragStart(drag.localX);
    }
    ui.carryMotion(dx-drag.dx,dy-drag.dy);
    drag.dx=dx;drag.dy=dy;
    api.dragMove(dx,dy);
  };
  grip.onlostpointercapture = grip.onpointercancel = grip.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    if(e.type==='pointerup'&&!drag.held&&!drag.moving&&
        Math.hypot(e.clientX-drag.localX,e.clientY-drag.localY)>=6){
      // A quick flick can be coalesced down to just down/up.
      const dx=e.clientX-drag.localX,dy=e.clientY-drag.localY;
      api.dragStart(drag.localX);
      ui.carryMotion(dx,dy);api.dragMove(dx,dy);
      drag.moving=true;
    }
    clearTimeout(drag.press);
    if (drag.moving) {
      ui.carryMotion(null);
      api.dragEnd(e.type!=='pointerup');
    }
    else if (!drag.held && e.type==='pointerup') {
      // A tiny window is a single hit target. Never use a previously armed
      // care tool here, and do not wake a sleeping pet on accidental taps.
      const {sleeping,pendingOffer}=ui.snapshot().state;
      if(!sleeping){
        const highFive=pendingOffer?.kind==='offer_paw'&&pendingOffer.until>Date.now();
        api.interact('pet',highFive?'offered':'head');
      }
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
    $('#roomProfile small').textContent='第 '+life.days+' 天 · Lv.'+life.level;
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
  return new House(api,ui,room);
}
