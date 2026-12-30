import {icon} from '../renderer/icons.js';
import {welcomeTint} from '../renderer/atmosphere.js';
import {House} from './house.js';
import {Wildlife} from './wildlife.js';
import {WorldGuests} from './worldGuests.js';
import {Retrieve} from './retrieve.js';
import {Lenses} from './lenses.js';
import {WorldNav} from './worldNav.js';
import {CameraMode} from './scrapbook.js';
import {NookWalk} from './nookWalk.js';
import {charm} from './charms.js';
import {glyph} from './roomIcons.js';
import {places,placeImage} from '../renderer/places.js';
import {daylight,outsideLight} from '../renderer/daylight.js';

// Keep the illustration behind the transparent pet canvas. This also lets
// the WebView discard its decoded image when it moves to the floating window.
function attachNest(api,ui,nook) {
  const backdrop=document.createElement('div');
  backdrop.id='nestBackdrop';
  if(nook.motion)nook.motion.pane=backdrop;
  backdrop.setAttribute('aria-hidden','true');
  document.body.prepend(backdrop);
  let shown=null,minute=-1;
  function update(config,breed,force=false){
    // Each new friend introduces itself in its own setting. Leave the player's
    // backdrop choice and the paused house untouched until the card closes.
    const meeting=!!document.body.dataset.arriving;
    const mode=meeting?'auto':config.nestBackdrop;
    const place=Object.hasOwn(places,mode)?mode:breed;
    const next=mode==='plain'||(!meeting&&config.littleWorld)||config.floating||config.docked||config.paused||
      !Object.hasOwn(places,place)?null:place;
    const plain=config.experience?.quality==='battery';
    nook.dress(next,plain);
    backdrop.dataset.frost=config.nestFrost||'soft';
    if(shown!==next){
      shown=next;
      backdrop.style.backgroundImage=placeImage(next);
      backdrop.dataset.place=next||'';
      backdrop.hidden=!next;
      minute=-1;
    }
    if(!next)return;
    const now=Math.floor(Date.now()/60000);
    if(force||minute!==now){
      minute=now;
      backdrop.dataset.light=daylight(outsideLight(config,ui.snapshot().weather)).backdrop;
    }
  }
  backdrop.hidden=true;
  const refresh=config=>update(config,ui.snapshot().state.pet.breed,true);
  api.onConfig(refresh);
  api.onState(s=>update(ui.snapshot().config,s.pet.breed));
  new MutationObserver(()=>refresh(ui.snapshot().config)).observe(document.body,{
    attributes:true,attributeFilter:['data-arriving']
  });
  refresh(ui.snapshot().config);
}

export function attachRoom(api, state, ui) {
  const room = document.createElement('div');
  room.id = 'room';
  room.innerHTML = `
    <div class="room-top">
      <button type="button" id="cameraMode" aria-label="摄影" title="摄影">${glyph('camera')}</button>
      <button type="button" id="roomProfile" aria-label="伙伴状态">
        <img alt=""><span><b translate="no"></b><small></small></span>
      </button>
      <button type="button" id="roomHeart" aria-label="心有灵犀">${charm('heart')}<span>心有灵犀</span><i></i></button>
      <button type="button" id="roomMute" title="静音" aria-label="静音">${glyph('volume-2')}</button>
      <button type="button" id="roomPreferences" aria-label="设置" title="设置">${icon('settings')}</button>
    </div>
    <div class="room-rail">
      <button type="button" id="worldMode">${charm('home')}<span>小小世界</span></button>
      <button type="button" id="places" aria-label="布置">${charm('brush')}<span>布置</span><i></i></button>
      <button type="button" id="roomFriends" aria-label="约朋友来玩" title="约朋友来玩">${icon('friends')}</button>
    </div>
    <div class="room-lenses">
      <button type="button" id="findPet" aria-label="找回伙伴" title="找回伙伴">${glyph('crosshair')}</button>
      <button type="button" id="overview" aria-label="看整座家" title="看整座家">${charm('view')}</button>
    </div>
    <div class="room-games">
      <button type="button" id="furnish" aria-label="布置">${charm('brush')}<span>布置</span></button>
    </div>
    <div id="yarnPad" tabindex="-1" aria-label="拨动球"></div>
    <div id="yarnScore"><span id="yarnHits"></span><button id="yarnStop" type="button">收起 ${icon('close')}</button></div>
    <div id="yarnHint"></div>
    <nav class="room-actions" aria-label="互动">
      <button id="roomFeed" type="button">${icon('feed')}<span>喂饭</span></button>
      ${api.desktop?'<button id="roomMenu" type="button">'+icon('hand')+'<span>互动</span></button>':''}
      <button id="roomChat" type="button">${icon('chat')}<span>聊天</span></button>
    </nav>
    <div id="floatTouch"></div>
    <div class="float-controls" role="group" aria-label="悬浮小窗">
      <button type="button" id="floatResize">${glyph('zoom-in')}${glyph('zoom-out')}<span>放大</span></button>
      <button type="button" id="floatChat">${charm('chat')}<span>聊天</span></button>
      <button type="button" id="floatBack">${charm('home')}<span>回小窝</span></button>
      <button type="button" id="floatClose">${icon('close')}<span>关闭悬浮</span></button>
    </div>`;
  document.body.append(room);
  const $ = s => room.querySelector(s);
  const profile = $('#roomProfile');
  const handheld = !api.desktop;
  const feed = $('#roomFeed');
  const water = document.createElement('button');
  if (handheld) {
    room.classList.add('handheld');
    water.id = 'roomWater';
    water.type = 'button';
    water.innerHTML = charm('water')+'<span>喝水</span>';
    feed.after(water,profile);
    profile.after($('#worldMode'));
    $('#roomChat svg').outerHTML = charm('chat');
    $('.room-rail').append($('#furnish'));
    $('.room-games').remove();
    const hud = document.getElementById('hud');
    profile.setAttribute('aria-controls','hud');
    profile.setAttribute('aria-expanded','false');
    // A separate hit surface consumes the entire tap, including the WebView's
    // delayed click. Touching the pet or another action just closes the card.
    const shade = document.createElement('button');
    shade.id = 'roomShade';
    shade.type = 'button';
    shade.setAttribute('aria-label','收起');
    shade.onclick = ui.hideHud;
    hud.after(shade);
    hud.setAttribute('aria-label','伙伴状态');
    hud.setAttribute('role','region');
    ['heart','feed','water'].forEach((art,i)=>{
      hud.querySelectorAll('.ico')[i].innerHTML=charm(art);
    });
  }
  // Visiting a room with the camera must never teleport the animal. For
  // close contact, glide back to wherever it actually chose to settle.
  for(const key of ['roomChat','roomFeed',...(handheld?['roomWater']:['roomProfile','roomMenu'])]){
    $('#'+key).addEventListener('click',()=>{
      const h=ui.home;
      if(!h)return;
      h.calls.cancel();
      if(h.focus||h.world.free||h.world.offset.lengthSq()>.1||h.navigator?.guest)h.recenter();
    },true);
  }
  if(!handheld)$('#roomMenu').onclick = ui.menu;
  const mute=$('#roomMute');
  function soundIcon(c){
    const {muted,sound,music}=c.experience;
    const off=!!muted||!sound&&!music;
    if(mute.dataset.off===String(off))return;
    mute.dataset.off=String(off);
    mute.innerHTML=glyph(off?'volume-x':'volume-2');
    mute.title=off?'打开声音':'静音';
    mute.setAttribute('aria-label',mute.title);
    mute.setAttribute('aria-pressed',String(off));
  }
  soundIcon(ui.snapshot().config);
  api.onConfig(soundIcon);
  mute.onclick=async()=>{
    const {sound,music}=ui.snapshot().config.experience;
    const off=mute.dataset.off==='true';
    mute.disabled=true;
    try{
      await api.saveConfig({experience:{muted:!off,...(off&&!sound&&!music?{sound:true,music:true}:{})}});
    }finally{mute.disabled=false;}
  };
  $('#roomChat').onclick = ui.chat;
  profile.onclick = () => profile.getAttribute('aria-expanded')==='true' ? ui.hideHud() : ui.hud();
  $('#roomPreferences').onclick=()=>api.openSettings();
  const grip = $('#floatTouch'), controls = $('.float-controls');
  let drag, timeout;
  function dismiss() {
    clearTimeout(timeout);
    if(!controls.classList.contains('open'))return;
    controls.classList.remove('open');
    api.floatMenu?.(false);
  }
  api.onDismissFloatMenu?.(dismiss);
  controls.addEventListener('pointerdown',e=>{
    if(!e.target.closest('button')){e.preventDefault();dismiss();}
  });
  function cancelGrip(){
    clearTimeout(drag?.press);
    if(drag?.moving){ui.carryMotion(null);api.dragEnd(true);}
    drag=null;
    dismiss();
  }
  window.addEventListener('resize',cancelGrip);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelGrip();});
  for (const [id,action] of [['Chat',api.compose],['Back',api.returnToApp],['Close',api.closeFloat],['Resize',api.resizeFloat]]) {
    $('#float'+id).onclick=()=>{ dismiss(); action(); };
  }
  api.onConfig(c=>{
    if(handheld && (c.floating || c.paused || c.docked || c.settingsOpen) && profile.getAttribute('aria-expanded')==='true') ui.hideHud();
    const sizeLabel=c.floatLarge?'缩小':'放大';
    if($('#floatResize').dataset.label!==sizeLabel){
      $('#floatResize').dataset.label=sizeLabel;
      $('#floatResize span').textContent=sizeLabel;
      $('#floatResize').classList.toggle('large',!!c.floatLarge);
    }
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
    if (controls.classList.contains('open')) {e.preventDefault();return dismiss();}
    drag = {id:e.pointerId,x:e.screenX,y:e.screenY,localX:e.clientX,localY:e.clientY};
    drag.contact=ui.floatContact(e.clientX,e.clientY);
    grip.setPointerCapture(e.pointerId);
    drag.press = setTimeout(()=>{
      drag.held=true;
      controls.classList.add('open');
      api.floatMenu?.(true);
      timeout=setTimeout(dismiss,5200);
    },520);
  };
  grip.onpointermove = e => {
    if (drag?.id !== e.pointerId || drag.held) return;
    let dx=e.screenX-drag.x,dy=e.screenY-drag.y;
    // Some embedded WebViews zero both screen coordinates. Until the
    // window starts moving, client coordinates are also absolute.
    if(dx||dy)drag.screenMoved=true;
    if(!drag.screenMoved&&drag.moving)return;
    if(!dx&&!dy&&!drag.moving){
      dx=e.clientX-drag.localX;dy=e.clientY-drag.localY;
    }
    if (!drag.moving) {
      if (Math.hypot(dx,dy)<8) return;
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
    // A WebView can combine the final movement into pointerup. Pass the
    // actual release position through before deciding whether to dock.
    // With no screen coordinates the client frame may already have moved.
    if(e.type==='pointerup'&&drag.moving){
      const dx=e.screenX-drag.x,dy=e.screenY-drag.y;
      if((drag.screenMoved||dx||dy)&&Math.hypot(dx-drag.dx,dy-drag.dy)>.25)api.dragMove(dx,dy);
    }
    if(e.type==='pointerup'&&!drag.held&&!drag.moving&&
        Math.hypot(e.clientX-drag.localX,e.clientY-drag.localY)>=8){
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
      ui.floatTap(drag.contact);
    }
    drag=null;
  };
  let lastBreed, lastName, lastProgress, lastMode;
  feed.onclick=async ()=>{
    const cover=ui.snapshot().state.sleeping;
    const result=await ui.interact(cover?'blanket':'feed');
    if(cover && result?.reply)ui.toast(result.reply);
  };
  if(handheld)water.onclick=()=>ui.snapshot().state.sleeping ? ui.interact('pet','head') : ui.interact('water');
  function show(s) {
    const {breed,name}=s.pet;
    if (lastBreed!==breed) {
      $('#roomProfile img').src='./portraits/'+breed+'.webp';
      document.body.style.setProperty('--room-tint',welcomeTint(breed));
      lastBreed=breed;
    }
    if(lastName!==name) {
      $('#roomProfile b').textContent=name;
      lastName=name;
    }
    if(!handheld){
      const life=window.QPetCore.lifeSummary(s);
      const progress='第 '+life.days+' 天 · Lv.'+life.level;
      if(lastProgress!==progress)$('#roomProfile small').textContent=lastProgress=progress;
    }
    const mode=s.sleeping?(s.blanket?'收毯':'盖毯'):'喂饭';
    if(mode===lastMode)return;
    lastMode=mode;
    $('#roomFeed span').textContent=mode;
    $('#roomFeed svg').outerHTML=(handheld?charm:icon)(s.sleeping?'blanket':'feed');
    if(handheld)water.innerHTML=charm(s.sleeping?'pet':'water')+(s.sleeping?'<span>摸摸</span>':'<span>喝水</span>');
  }
  show(state);
  api.onState(show);
  const house=new House(api,ui,room);
  $('#findPet').onclick=()=>house.recenter();
  $('#roomFriends').onclick=()=>house.company.open();
  house.photo=new CameraMode(house,ui);
  house.retrieve=new Retrieve(house,ui);
  house.wildlife=new Wildlife(house,ui);
  house.guests=new WorldGuests(house);
  let lastEvent=null;
  // Both the native and the touch planner read this same momentary view.
  // Return catalogue IDs and relative proximity, never guest saves/positions.
  house.liveScene=()=>{
    const v=house.wildlife.context(),game=house.retrieve.context(),walk=house.walk;
    const guests=(house.company?.others||[]).map(m=>({
      breed:m.breed,room:window.QPetHabitat.roomAt(m.at.x,m.at.z).id,leaving:!!m.leaving,
      moving:!!m.walk.moving,deck:m.at.deck===1?1:0,pose:m.actor.action,near:(m.at.deck||0)===(walk.at.deck||0)&&Math.hypot(m.at.x-walk.at.x,m.at.z-walk.at.z)<2.25
    }));
    const activity=house.riverside?.active?'fishing':house.lenses?.mode==='plane'?'paper':
      house.lenses?.driving?'pilot':house.tools.open?'studio':house.navigator?.lapsing?'waiting':null;
    const focus=house.world?.aim;
    const focused=focus&&house.layout.items.filter(f=>Math.hypot(f.x-focus.x,f.z-focus.z)<1.74&&
      (f.deck||0)===(house.world.floorChoice??walk.at.deck??0))
      .sort((a,b)=>Math.hypot(a.x-focus.x,a.z-focus.z)-Math.hypot(b.x-focus.x,b.z-focus.z))
      .slice(0,2).map(f=>f.id);
    return {guests,occupied:house.company?.blocked||house.company?.supports||[],activity,focused,
      destination:house.trip?.item,goal:house.calls?.pending?.id,
      visitor:v&&!ui.snapshot().weather?.preview?{id:v.id,state:v.state,near:v.nearby,familiar:v.familiar}:null,
      game:game?{id:game.id,phase:game.phase,round:game.round}:null,
      action:lastEvent&&Date.now()<lastEvent.until?lastEvent.value:null};
  };
  house.events=(kind,detail)=>{
    if(kind==='suspend'||kind==='call')house.guests.clear();
    if(kind==='suspend'||kind==='resume')lastEvent=null;
    else if(['call','depart','arrive','cancel','story','storyEnd','visitor','fetch'].includes(kind))
      lastEvent={value:{kind,item:detail?.item,subject:detail?.id},until:Date.now()+48000};
    // Only an owner-directed arrival counts. A cancelled approach or a
    // guest returning a toy must never become the active pet's memory.
    const note=kind==='arrive'&&detail.source==='call'?'called':
      kind==='call'&&house.retrieve?.active&&!house.retrieve.guest&&house.retrieve.phase==='chase'?'interrupted':
      kind==='storyEnd'&&detail.story==='sill'&&Number.isFinite(house.wildlife?.sillStart)&&
        (detail.shoo||(detail.seen??house.age-house.wildlife.sillStart>=2.14))?'sill':null;
    if(note&&house.inRoom&&detail.breed===ui.snapshot().state.pet.breed&&!ui.snapshot().weather?.preview)
      void api.homeChange({op:'daybook',kind:detail.kind,breed:detail.breed,id:note});
    house.retrieve?.event(kind,detail);
    house.wildlife?.event(kind,detail);
  };
  if(handheld) {
    house.nookWalk=new NookWalk(house,ui);
    attachNest(api,ui,house.nookWalk);
    $('#cameraMode').after(house.pouch);
    // Only measure when the card opens or its contents change. Reading
    // layout in the 3D render loop would wake a hidden WebView on every tick.
    const hud=document.getElementById('hud');
    const reduce=matchMedia('(prefers-reduced-motion:reduce)');
    const reserve=()=>{
      house.reducePeek=reduce.matches;
      if(hud.classList.contains('hidden')){house.statusSpace=null;return;}
      const {width,height,left,top}=hud.getBoundingClientRect();
      if(!width||!height){house.statusSpace=null;return;}
      const w=innerWidth,h=innerHeight,side=w>h&&h<=520;
      house.statusSpace={
        x:side ? Math.min(.23*w,(w-left)/2) : 0,
        y:side ? 0 : Math.max(0,Math.min(.14*h,.675*h-top))
      };
    };
    const observer=new ResizeObserver(reserve);
    observer.observe(hud);
    window.addEventListener('resize',reserve);
  }
  house.navigator=new WorldNav(house);
  house.lenses=new Lenses(house);
  return house;
}
