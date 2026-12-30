import {basketMenu} from './toyBasket.js';
import {glyph} from './roomIcons.js';
import {icon} from '../renderer/icons.js';
import {contactAt} from '../renderer/contact.js';
import './worldLabels.js';
import {Atlas,snapshot,restore} from './atlas.js';

const label=(b,text)=>{
  b.title=text;b.setAttribute('aria-label',text);
};
const make=(id,text,art)=>{
  const b=document.createElement('button');
  b.type='button';b.id=id;label(b,text);b.innerHTML=art;
  return b;
};
const fmt=h=>[Math.floor(h),Math.floor((h*60)%60)].map(n=>String(n).padStart(2,'0')).join(':');
const help={
  roomProfile:'长按头像也能选择道具',quickSwitch:'我的伙伴',
  findPet:'回到伙伴身边并恢复跟随',overview:'看整座家',viewModes:'视角'
};
const symbols={
  view:'<circle cx="12" cy="12" r="9.5" fill="#d4efea"/><path d="m14.4 2.8-5.2 9m11.9-3.2H10.8M19 19l-5.3-9.1M9.6 21.2l5.2-9M2.9 15.4h10.3M5 5l5.3 9.1" stroke-width="1.4"/><circle cx="12" cy="12" r="2.8" fill="#ffcb7e"/>',
  plane:'<path d="M2 9 22 2l-6 19-6-7zm8 5L22 2M10 14l-1 6 4-3" fill="#abd9e9"/>',
  paw:'<path d="M5 18q0-3 4-6c2-2 4-2 6 0 7 6 4 10-3 8-4 1-7 0-7-2Z" fill="#ffa6a2"/><ellipse cx="5" cy="9" rx="2" ry="2.8"/><ellipse cx="12" cy="5" rx="2" ry="3"/><ellipse cx="19" cy="9" rx="2" ry="2.8"/>',
  eyes:'<path d="M1 12Q12-3 23 12Q12 27 1 12Z" fill="#fff"/><circle cx="12" cy="12" r="5" fill="#86cbdf"/><path d="M12 9v6"/>',
  swap:'<path d="M3 9a9 9 0 0 1 16-2l2 3m0-6v6h-6M21 15a9 9 0 0 1-16 2l-2-3m0 6v-6h6"/>'
};
const art=k=>'<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+symbols[k]+'</svg>';

export class WorldNav{
  constructor(h){
    const root=this.root=h.root,$=s=>root.querySelector(s);
    this.h=h;
    const profile=$('#roomProfile'),mobile=this.mobile=!h.api.desktop;
    const swap=this.swap=make('quickSwitch','伙伴','<img alt=""><img alt=""><i aria-hidden="true">+</i>');
    swap.onclick=()=>{h.ui.hideHud();if(h.inRoom)h.company.open('mine');else h.ui.choose();};
    if(mobile){
      $('.room-actions').after(swap);
      profile.addEventListener('contextmenu',e=>e.preventDefault());
      this.holdProfile(profile);
      // Place actions travel with the room list. Moving their nodes keeps
      // controller state and keyboard shortcuts across changes of host.
      const tools=this.houseTools=document.createElement('div');
      tools.id='houseTools';
      $('#roomCalendar').after(tools);
      tools.addEventListener('click',e=>{if(e.target.closest('button'))h.tools.closeTray();},true);
      for(const name of ['#roomFriends','#furnish']){
        const b=$(name);
        if(!b.querySelector('span')){
          const s=document.createElement('span');s.textContent=b.getAttribute('aria-label');b.append(s);
        }
        tools.append(b);
      }
    }else{
      profile.after(swap);
      // Desktop has room for direct tools. Keep room navigation and
      // editing together, with a single, unambiguous label for each.
      const places=$('#places');
      places.before($('#furnish'));
      $('.room-games')?.remove();
      places.setAttribute('aria-label','地点');places.querySelector('span').textContent='地点';
      $('#placeSheet header strong').textContent='地点';
    }
    this.atlas=new Atlas(h);
    const menu=this.views=make('viewModes','视角',art('eyes'));
    menu.onclick=()=>this.open('views');
    const touch=this.touch=make('worldMove','平移镜头',glyph('move'));
    touch.onclick=()=>this.toggleTurn(!this.turning,true);
    $('#findPet').before(menu);
    if(mobile)menu.after(touch);
    $('#findPet').onclick=()=>this.focus(this.guest);
    const hint=this.hint=document.createElement('aside');
    hint.id='worldTip';hint.hidden=true;hint.setAttribute('role','status');
    const pivot=this.pivot=document.createElement('i');
    pivot.id='orbitTarget';pivot.setAttribute('aria-hidden','true');
    const sheet=this.sheet=document.createElement('aside');
    sheet.id='viewSheet';sheet.hidden=true;
    sheet.innerHTML='<div role="dialog" aria-modal="true"><header><strong></strong><button aria-label="关闭" type="button">'+glyph('x')+'</button></header><div id="viewOptions"></div><div id="focusRow"></div><small></small></div>';
    sheet.onclick=e=>{if(e.target===sheet)this.close();};
    sheet.querySelector('header button').onclick=()=>this.close();
    const lapse=this.lapse=make('skipHours','跳过过渡','<span></span><time translate="no"></time><small>跳过过渡</small>');
    lapse.hidden=true;lapse.onclick=()=>this.endSkip();
    root.append(sheet,pivot,hint,lapse);
    this.bindTips();
    this.bindIdle();
    this.mode(h.enabled);
    h.api.onConfig(c=>{
      if(c.paused||c.floating||c.settingsOpen||c.docked){this.cancelRest();this.atlas.close(true);this.close();this.endSkip();this.clearHold?.();}
    });
    const count=()=>{
      const {state,keeper}=h.ui.snapshot(),breed=state?.pet?.breed;
      const others=(keeper?.slots||[]).filter(id=>id&&id!==breed);
      const photos=others.slice(0,2);
      for(const fallback of ['golden','siamese','ragdoll'])
        if(photos.length<2&&fallback!==breed&&!photos.includes(fallback))photos.push(fallback);
      const key=photos.join();
      if(key!==this.roster){
        this.roster=key;
        swap.querySelectorAll('img').forEach((img,i)=>{img.src='./portraits/'+photos[i]+'.webp';});
      }
      swap.hidden=!h.enabled&&!others.length;
    };
    this.refreshRoster=count;
    h.api.onReset(()=>{count();this.follow();this.endSkip();this.close();});
    h.api.onState(count);count();
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){this.cancelRest();this.endSkip();this.close();this.clearHold?.();}
    });
  }
  mode(on){
    this.refreshRoster?.();
    this.cancelRest();this.atlas.close();this.close();this.wake();
    if(this.mobile){
      if(on){
        this.houseTools.prepend(this.h.pouch);
        this.root.querySelector('#cameraMode').after(this.root.querySelector('#places'));
      }else{
        this.root.querySelector('#cameraMode').after(this.h.pouch);
        this.root.querySelector('.room-rail').prepend(this.root.querySelector('#places'));
      }
    }
    if(!on){this.follow();this.endSkip();}
  }
  holdProfile(b){
    let touch,delay,suppress=0;
    this.clearHold=()=>{clearTimeout(delay);touch=null;b.classList.remove('holding');};
    b.onpointerdown=e=>{
      if(e.button||touch)return;
      b.classList.add('holding');suppress=0;touch={x:e.clientX,y:e.clientY,id:e.pointerId};
      b.setPointerCapture?.(e.pointerId);
      delay=setTimeout(()=>{
        if(!touch)return;
        suppress=performance.now()+800;
        b.classList.remove('holding');
        navigator.vibrate?.(16);
        this.h.ui.hideHud();this.h.ui.menu(true);
      },365);
    };
    b.onpointermove=e=>{
      if(e.pointerId===touch?.id&&Math.hypot(touch.x-e.clientX,touch.y-e.clientY)>25){
        suppress=performance.now()+800;this.clearHold();
      }
    };
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=this.clearHold;
    b.addEventListener('click',e=>{
      if(performance.now()<suppress){e.stopImmediatePropagation();e.preventDefault();suppress=0;}
    },true);
  }
  bindTips(){
    const root=this.root;
    let timer,press,block;
    const clear=()=>{clearTimeout(timer);press=null;};
    root.addEventListener('pointerdown',e=>{
      clear();block=null;
      const b=e.target.closest('button');
      if(!b||!b.closest('.room-top,.room-rail,.room-lenses,.room-actions,#houseTools,#viewOptions,#quickSwitch')||b.id==='roomProfile'||e.button!==0)return;
      const text=help[b.id]||b.title||b.getAttribute('aria-label')||b.innerText;
      if(!text)return;
      press={x:e.clientX,y:e.clientY};
      timer=setTimeout(()=>{
        if(b.id==='worldMove')this.panHint();
        else this.tip(text);
        block={b,until:performance.now()+2200};
      },520);
    },true);
    root.addEventListener('pointermove',e=>{if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)clear();},true);
    for(const event of ['pointerup','pointercancel','lostpointercapture','pointerleave'])root.addEventListener(event,clear,event!=='pointerleave');
    root.addEventListener('click',e=>{
      if(block&&performance.now()<block.until&&block.b===e.target.closest('button')){
        block=null;e.stopImmediatePropagation();e.preventDefault();
      }
    },true);
    for(const [id,text] of Object.entries(help)){
      const el=root.querySelector('#'+id);
      if(el&&(!this.h.api.desktop||id!=='roomProfile'))el.title=text;
    }
  }
  tip(text,ms=2550){
    clearTimeout(this.erase);
    this.hint.hidden=false;this.hint.textContent=text;
    this.erase=setTimeout(()=>this.hint.hidden=true,ms);
  }
  panHint(){this.tip(this.turning?'拖动空白处旋转 · 点这里切换平移':'拖动空白处平移 · 点这里切换旋转');}
  toggleTurn(value,explain=false){
    this.turning=value;
    this.touch.setAttribute('aria-pressed',String(value));
    this.touch.innerHTML=glyph(value?'rotate-3d':'move');
    label(this.touch,value?'旋转镜头':'平移镜头');
    if(explain)this.panHint();
  }
  follow(){
    this.focusing=false;
    this.toggleTurn(false);
    this.guest=null;
    this.endPan();
  }
  showPivot(){
    clearTimeout(this.fadePivot);
    this.pivot.classList.add('active');
    this.endPan();
  }
  endPan(){
    clearTimeout(this.fadePivot);
    this.fadePivot=setTimeout(()=>this.pivot.classList.remove('active'),500);
  }
  // Keep an uninterrupted view after the user settles in. Never hide an
  // active mode, a modal, or a tool the user is currently manipulating.
  bindIdle(){
    const passive={capture:true,passive:true};
    this.hands=new Set();
    this.wake();
    window.addEventListener('pointerdown',e=>{
      this.hands.add(e.pointerId);this.justWoke=false;
      if(this.asleep&&e.target.id==='stage')this.firstContact=e.pointerId;
      this.wake();
    },passive);
    for(const type of ['pointerup','pointercancel']){
      window.addEventListener(type,e=>{
        this.hands.delete(e.pointerId);this.idleFrom=this.h.age;
        if(e.pointerId===this.firstContact){
          this.firstContact=null;
          // floorTap runs synchronously later in this same pointerup.
          this.justWoke=e.type==='pointerup';
        }
      },passive);
    }
    window.addEventListener('blur',()=>{this.hands.clear();this.firstContact=null;this.wake();});
    for(const type of ['wheel','keydown','resize','focus'])window.addEventListener(type,()=>this.wake(),passive);
    window.addEventListener('pointermove',e=>{
      if(!this.mobile&&e.pointerType==='mouse')this.wake();
    },passive);
  }
  wake(){
    this.idleFrom=this.h.age;
    if(!this.asleep)return;
    this.asleep=false;
    this.root.classList.remove('quiet-controls');
  }
  ambient(){
    const h=this.h;
    const browsing=!!(h.world.free||h.world.exterior||h.focus||this.turning);
    if(this.browsing!==browsing){
      this.browsing=browsing;
      this.root.classList.toggle('free-camera',browsing);
    }
    if(this.asleep||h.age-this.idleFrom<(h.cinema?4:10)||this.hands.size)return;
    if(h.redirectable&&h.visible&&!h.layout.moveIn&&!this.atlas.active&&!this.nap&&
      !h.retrieve?.active&&!h.photo?.active&&h.ui.ready()&&h.ui.free()&&
      !this.root.querySelector('button:focus-visible')){
      this.asleep=true;this.hint.hidden=true;h.ui.hideToolFx?.();this.root.classList.add('quiet-controls');
    }else this.idleFrom=h.age;
  }
  showObserve(){this.wake();}
  get openPanel(){return !this.sheet.hidden;}
  close(){
    this.sheet.hidden=true;
    this.root.classList.remove('choosing-view');
  }
  back(){
    if(this.lapsing){this.endSkip();return true;}
    if(!this.openPanel)return this.atlas.back();
    this.close();return true;
  }
  saveGame(){
    const h=this.h;
    this.wake();this.beforeGame=snapshot(h);
    h.cinema=false;h.focus=false;h.world.reset();
  }
  restoreGame(){
    if(!this.beforeGame)return;
    const state=this.beforeGame;this.beforeGame=null;
    const h=this.h;
    if(h.inRoom&&!h.tools.open&&state.layout===h.layout)restore(h,state);
    this.wake();
  }
  saveFilm(){this.beforeFilm=snapshot(this.h);}
  restoreFilm(){restore(this.h,this.beforeFilm);this.beforeFilm=null;}
  open(menu,item){
    const h=this.h;
    if(!h.inRoom||!h.ui.ready()||h.game.active||h.retrieve?.active||h.riverside?.active||h.tools.open||h.tools.tray||h.book.open||h.lenses?.immersive)return;
    h.ui.hideHud();this.hint.hidden=true;
    const clock=menu==='rest'&&item,toys=menu==='toys'&&item;
    const root=this.sheet;
    root.hidden=false;this.root.classList.add('choosing-view');
    const text=toys?'挑玩具':clock?globalThis.QPetHabitat.catalog[item.type].name:'视角';
    root.querySelector('strong').textContent=text;root.firstChild.setAttribute('aria-label',text);
    const list=root.querySelector('#viewOptions'),notes=root.querySelector('small'),pets=root.querySelector('#focusRow');
    list.replaceChildren();pets.replaceChildren();
    notes.textContent='';
    const add=(id,svg,title,fn,dest=list)=>{
      const b=make(id,title,svg);
      const s=document.createElement('span');s.textContent=title;b.append(s);
      b.onclick=()=>{this.close();fn();};
      dest.append(b);return b;
    };
    if(toys)basketMenu(h,item,add);
    else if(clock){
      add('bedRest',icon('sleep'),'睡一觉 · 6 小时',()=>this.rest(item));
      add('bedSit',art('paw'),'趴一会儿',()=>h.invite(item));
    }else{
      add('everyday',art('view'),'日常视角',()=>{
        if(h.cinema)h.setCinema(false);
        else this.focus(this.guest);
      });
      add('seeEyes',art('eyes'),'跟着我看',()=>h.lenses.enter('eyes'));
      add('controlPaws',art('paw'),'带我散步',()=>h.lenses.enter('pilot'));
      add('flyPlane',art('plane'),'飞一架纸飞机',()=>h.lenses.enter('plane'));
      if(this.mobile){
        add('touchMode',glyph(this.turning?'move':'rotate-3d'),this.turning?'平移镜头':'旋转镜头',()=>this.toggleTurn(!this.turning,true));
      }
      const film=add('autoFilm',glyph('clapperboard'),'电影模式',()=>{
        h.setCinema(!h.cinema);
      });
      film.setAttribute('aria-pressed',String(!!h.cinema));
      if(h.company.others.length){
        notes.textContent='切换观察对象，不会换家';
        for(const pet of [h.ui.snapshot().state.pet,...h.company.others.filter(m=>!m.leaving).map(m=>m.record.pet)]){
          const b=add('watch-'+pet.breed,'<img alt="" src="./portraits/'+pet.breed+'.webp">',pet.name,()=>this.focus(pet.breed),pets);
          b.translate=false;
          b.setAttribute('aria-pressed',String((this.guest||h.ui.snapshot().state.pet.breed)===pet.breed));
        }
      }
    }
    root.querySelector('button').focus({preventScroll:true});
  }
  pick(x,y){
    const h=this.h,w=h.world;
    if(!h.company?.others.length||!w.camera||h.tools.open||h.book.open||h.game.active||
      h.retrieve?.active||h.lenses?.immersive||h.riverside?.active||h.photo?.active||w.exterior)return null;
    const u=2*x/innerWidth-1,v=1-2*y/innerHeight;
    let best=Infinity,result;
    for(const member of h.company.others){
      if(member.leaving||!member.node?.visible||!member.actor?.lastPose)continue;
      const hit=contactAt(w.camera,member.actor.rig,u,v);
      if(hit&&hit.dist<best){best=hit.dist;result=member.breed;}
    }
    if(result&&h.actor.rig.root.visible){
      const primary=contactAt(w.camera,h.actor.rig,u,v);
      if(primary?.dist<=best)return null;
    }
    return result;
  }
  focus(id){
    const h=this.h,w=h.world;
    const zoom=(this.atlas.prior?.view.zoom??(!h.focus&&!w.free?w.view.zoom:this.followZoom))||1;
    const prior=!w.free&&!h.focus&&!h.cinema?{orbitYaw:w.view.orbitYaw,orbitPitch:w.view.orbitPitch}:null;
    h.recenter();
    if(prior)Object.assign(w.view,prior);
    this.focusing=true;
    this.toggleTurn(true);
    // From a roof shot, the crosshair must bring the animal back into
    // view. Preserve ordinary zoom levels for changing the followed pet.
    w.view.zoom=zoom>1.73?1.5:Math.max(.62,zoom);
    const member=id&&h.company.peer(id);
    if(member&&!member.leaving){
      this.guest=id;
      this.tip((globalThis.qpetI18n?.format('正在看{0}',member.record.pet.name))||'正在看'+member.record.pet.name);
    }
    this.showPivot();
  }
  get subject(){
    if(!this.guest)return null;
    const m=this.h.company.peer(this.guest);
    if(!m||m.leaving){this.guest=null;return null;}
    return m;
  }
  prepareSwitch(breed){
    const h=this.h;
    if(!h.inRoom)return;
    h.lenses?.exit();
    const next=window.QPetCore.getBreed(breed).species==='dog'?'dog':'cat';
    h.contacts?.flush();
    if(next!==h.layout.kind){
      h.recenter();h.focus=true;h.world.view.zoom=1.5;
      this.root.classList.add('crossing-yard');
      setTimeout(()=>this.root.classList.remove('crossing-yard'),1580);
      const other=h.api.otherHome?.();
      return h.world.prefetch(other?.kind===next?other:globalThis.QPetHabitat.fresh(next));
    }
  }
  time(){return fmt(this.h.ui.snapshot().weather?.hour||0);}
  rest(item){
    const h=this.h,{state,config}=h.ui.snapshot();
    if(!h.inRoom||this.nap||this.lapsing||config.experience.realTime||
       !['bed','nest','strawNest','kennel'].includes(item?.type)||!h.layout.items.includes(item))return;
    if(h.company.supports?.includes(item.id))return this.tip('有伙伴在这里休息');
    if(state.sick||h.walk.inTray||h.walk.airborne||h.supper?.swallowing)return this.tip('等我站稳再出发吧');
    const atBed=h.walk.perch?.id===item.id&&!h.walk.moving;
    if(!atBed&&state.sleeping)return this.tip('等我醒来再散步吧');
    if(!atBed){h.ui.releaseRest?.();h.interrupt();}
    const nap=this.nap={item,breed:state.pet.breed,layout:h.layout};
    const settle=()=>{
      if(this.nap!==nap||h.walk.perch?.id!==item.id){this.cancelRest();return;}
      if(!h.ui.snapshot().state.sleeping&&!h.api.visitPlace(item.id,'lie',10)){
        this.cancelRest();return;
      }
      nap.since=h.age;h.delay=15;
    };
    if(atBed){h.calls.cancel();h.api.homeIntent();settle();return;}
        if(!h.move(item,null,settle,true,{onCancel:()=>{if(this.nap===nap)this.nap=null;}})){
      this.nap=null;this.tip('路被挡住了，挪开家具后我再过来');
    }
  }
  cancelRest(){
    const nap=this.nap;
    if(!nap)return false;
    this.nap=null;
    if(nap.since==null&&this.h.trip?.item===nap.item.id&&!this.h.walk.airborne)this.h.stopRoute('cancel');
    return true;
  }
  settle(){
    const nap=this.nap,h=this.h;
    if(!nap)return;
    const {state,config}=h.ui.snapshot();
    if(!h.inRoom||nap.layout!==h.layout||!h.layout.items.includes(nap.item)||nap.breed!==state.pet.breed||
       state.sick||config.experience.realTime||document.hidden||h.tools.open||h.book.open||h.calls.pending||
       h.company.supports?.includes(nap.item.id)){this.cancelRest();return;}
    if(nap.since==null)return;
    if(h.walk.moving||h.walk.perch?.id!==nap.item.id){this.cancelRest();return;}
    const elapsed=h.age-nap.since;
    if(elapsed<1.25)return;
    if(!state.sleeping&&h.actor.action!=='lie'){
      if(elapsed>3.5)this.cancelRest();
      return;
    }
    this.nap=null;this.skip(nap);
  }
  async skip(nap){
    const h=this.h,{config}=h.ui.snapshot(),value=6;
    if(!h.inRoom||this.lapsing||config.experience.realTime||h.walk.perch?.id!==nap?.item?.id)return;
    const S=window.QPetSeasons,now=Date.now();
    const hours=S.skipHours(value,S.calendar(config,now));
    if(!hours)return;
    h.api.homeIntent();
    this.lapsing={value,config,start:performance.now(),hours};
    this.lapse.hidden=false;this.root.classList.add('time-lapse');
    try{
      await h.api.saveConfig({restUntil:value});
    }catch{this.endSkip();h.ui.toast('无法保存小屋时间');}
  }
  timeFrame(config,now){
    const a=this.lapsing;if(!a)return;
    const progress=Math.min(1,(performance.now()-a.start)/4800);
    if(progress===1){this.endSkip();return;}
    const S=window.QPetSeasons,worldClock=S.checkpoint(a.config.worldClock,now);
    const offset=a.hours*S.fastDay/24*progress*progress*(3-2*progress);
    worldClock.phase+=offset;worldClock.season+=offset;
    return {...config,worldClock};
  }
  endSkip(){
    if(!this.lapsing)return;
    this.lapsing=null;
    this.root.classList.remove('time-lapse');this.lapse.hidden=true;
  }
  tick(weather){
    const h=this.h;
    if(!h.inRoom||!weather)return;
    this.settle();
    this.ambient();
    if(!h.world.free&&!h.focus&&!h.cinema)this.followZoom=h.world.view.zoom;
    if(this.lapsing){
      const time=fmt(weather.hour);
      if(this.shown!==time){
        this.shown=time;
        this.lapse.querySelector('time').textContent=time;
        this.lapse.querySelector('span').innerHTML=icon(weather.isDay?'wake':'sleep');
      }
    }
    if(!this.shownHelp&&h.age>2&&h.visible&&!h.layout.moveIn&&!h.active&&!h.photo?.active&&!h.observing&&h.ui.free()){
      this.shownHelp=true;
      try{
        const key='qpet.world.gesture.14';
        if(!localStorage.getItem(key)){
          this.tip(this.mobile?'拖动空地平移，再点四向箭头旋转':'左键旋转 · 右键平移 · 滚轮缩放',4000);
          localStorage.setItem(key,'1');
        }
      }catch{}
    }
  }
}
