import {attachRoom} from '../mobile/room.js';

window.QPetLocale.register(`
最小化|Minimize|最小化|최소화|Minimizar|Réduire
关闭小小世界，回到桌面|Close Little World and return to the desktop|小さな世界を閉じてデスクトップに戻る|작은 세계를 닫고 바탕화면으로 돌아가기|Cerrar Pequeño mundo y volver al escritorio|Fermer Petit monde et retourner au bureau
拖动窗口|Drag to move|ドラッグで移動|끌어서 이동|Arrastra para mover|Glisser pour déplacer
左键旋转 · 右键平移 · 滚轮缩放|Left drag to orbit · Right drag to pan · Wheel to zoom|左ドラッグで回転 · 右ドラッグで移動 · ホイールでズーム|왼쪽 회전 · 오른쪽 이동 · 휠 확대|Izquierdo para girar · Derecho para mover · Rueda para ampliar|Clic gauche pour tourner · Droit pour déplacer · Molette pour zoomer
`);

// Keep navigation separate from the room HUD. Use a constrained drag
// instead of native snapping, so the small window stays on screen.
function titleBar(room){
  const bar=document.createElement('div');
  bar.id='worldTitlebar';
  bar.translate=false;
  const mac=room.ui.snapshot().config.platform==='darwin';
  bar.classList.toggle('traffic',mac);
  const icons={
    minimize:'M3 9h10',close:'M3 3l10 10m0-10L3 13'
  };
  const controls=mac?['close','minimize']:['minimize','close'];
  const button=op=>`<button type="button" id="world${op==='close'?'Close':'Minimize'}" data-command="${op}">
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[op]}"/></svg></button>`;
  bar.innerHTML=`<div class="world-grip"><img src="./portraits/siamese.webp" draggable="false" alt=""><span></span></div>
    <div class="world-controls">${controls.map(button).join('')}</div>`;
  const grip=bar.querySelector('.world-grip');
  function refresh(){
    const {t}=window.qpetI18n;
    const labels={minimize:'最小化',close:'关闭小小世界，回到桌面'};
    grip.querySelector('span').textContent='QPet · '+t('小小世界');
    grip.title=t('拖动窗口')+'\n'+t('左键旋转 · 右键平移 · 滚轮缩放');
    for(const b of bar.querySelectorAll('button')){
      const op=b.dataset.command;
      b.title=t(labels[op]);b.setAttribute('aria-label',b.title);
    }
  }
  bar.onclick=e=>{
    e.stopPropagation();
    const command=e.target.closest('button')?.dataset.command;
    if(command==='close')room.house?.remember?.('pause',true);
    if(command)room.send(command);
  };
  bar.onpointerdown=e=>e.stopPropagation();
  let drag;
  grip.onpointerdown=e=>{
    if(e.button||!e.isPrimary)return;
    grip.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.screenX,y:e.screenY,at:e.clientX/innerWidth,offset:e.clientY};
  };
  grip.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    if(!drag.moving&&Math.hypot(e.screenX-drag.x,e.screenY-drag.y)<4)return;
    drag.moving=true;
    room.send('move',{x:e.screenX,y:e.screenY,at:drag.at,offset:drag.offset});
  };
  grip.onlostpointercapture=grip.onpointercancel=grip.onpointerup=()=>{drag=null;};
  // showModal() makes siblings inert, including controls with a high z-index.
  // Put this same bar in the top layer while the garden notebook is open.
  const sheets=[room.house.book.sheet];
  const mount=()=>{if(room.active)(sheets.find(s=>s.open)||room.house.root).append(bar);};
  const observer=new MutationObserver(mount);
  return {
    refresh,
    show(){
      refresh();mount();
      for(const sheet of sheets)observer.observe(sheet,{attributes:true,attributeFilter:['open']});
      window.addEventListener('qpet-language',refresh);
    },
    hide(){
      drag=null;observer.disconnect();bar.remove();
      window.removeEventListener('qpet-language',refresh);
    }
  };
}

// Reuse the room's controls and 3-D scene. All durable writes go through
// the same desktop owner as the transparent pet, never through localStorage.
const sheets=['../mobile/touch.css','../mobile/house.css','../mobile/gardenBook.css','./desktopRoom.css'];
function sheet(href){
  const link=document.createElement('link');
  link.rel='stylesheet';link.href=href;link.media='not all';
  const ready=new Promise((resolve,reject)=>{link.onload=resolve;link.onerror=reject;});
  document.head.append(link);
  return {link,ready};
}
export class DesktopRoom {
  constructor(api,ui){
    this.api=api;this.ui=ui;
    this.sheets=sheets.map(sheet);
    this.resets=[];this.generation=0;
    api.onReset(p=>{
      if(p?.outfitOnly||!this.active)return;
      this.refresh(p);
    });
    api.onWorld(e=>{
      if(!this.active||e.serial!==this.serial)return;
      if(e.type==='rain'){this.data.garden=e.garden;return;}
      if(e.type!=='visit')return;
      const {token,id}=e;
      const serial=this.serial;
      const confirm=success=>{
        if(this.active&&this.serial===serial){
          const acceptance=this.send('arrive',{token,id,success,withMemory:true});
          // Capture the specific landing placeholder after House.move has
          // returned from this callback. Late IPC cannot resume an old trip.
          queueMicrotask(async()=>{
            const expected=this.house?.effect;
            const result=await acceptance;
            if(!this.active||this.serial!==serial||!result?.ok)return;
            if(result.native)this.house?.nativeArrival(id,expected);
          });
        }
        return true;
      };
      if(typeof id==='string'){
        if(!this.house?.visitFriend(id,()=>confirm(true),()=>confirm(false)))confirm(false);
      }else if(!this.house?.visit(id,()=>confirm(true),e.companion,e.returnHome,()=>confirm(false)))confirm(false);
    });
  }
  async refresh(payload){
    const gen=this.generation;
    const s=await this.api.world('snapshot');
    if(!s?.active||gen!==this.generation||!this.active)return;
    this.serial=s.serial;this.data=s.data;this.last=null;
    for(const reset of this.resets)reset(payload);
  }
  async send(op,args){
    if(!this.active)return false;
    const serial=this.serial;
    const result=await this.api.world(op,{serial,...args});
    if(!this.active||serial!==this.serial)return false;
    if(result?.data)this.data=result.data;
    if(result?.records){
      Object.assign(this.data.habitat,result.records);
      this.house?.readMemory();
    }
    return result;
  }
  report(){
    if(!this.active||!this.house)return;
    const {walk,busy}=this.house;
    const {x,z,deck=0}=walk.at,perch=walk.perch?.id||null,now=performance.now();
    const old=this.last,story=this.house.life.story?.id;
    const cue=this.house.life.cue;
    // Poll settled guests at 2 Hz; the render loop must not serialize arrays every frame.
    if(!old||now-(this.lastSceneAt||0)>=500){
      this.lastSceneAt=now;
      this.scene=this.house.liveScene?.();
      this.sceneKey=JSON.stringify(this.scene);
    }
    if(old&&old.deck===deck&&old.sceneKey===this.sceneKey&&old.occupied===busy&&old.perch===perch&&old.story===story&&old.cue===cue&&
      (now-old.at<500||Math.hypot(old.x-x,old.z-z)<.04))return;
    const sample={x,z,deck,perch,occupied:busy,story,scene:this.scene,sound:old?.cue!==cue?this.house.life.sound:undefined};
    this.last={...sample,at:now,cue,sceneKey:this.sceneKey};
    this.send('report',sample);
  }
  build(){
    const {api,ui}=this;
    const adapter={
      desktop:true,inbox:api.inbox,exportPhoto:api.exportPhoto,saveConfig:api.saveConfig,considerCall:api.considerCall,openSettings:api.openSettings,interact:api.interact,
      onState:api.onState,onConfig:api.onConfig,onAction:api.onAction,onUi:api.onUi,
      onReset:cb=>this.resets.push(cb),onTilt:()=>{},connectHome:()=>{},
      homeMode:()=>this.active,homeMind:()=>{
        const {llm}=ui.snapshot();
        return !!(llm?.ready&&!llm.lastError);
      },
      homeLayout:()=>structuredClone(this.data.habitat),
      otherHome:()=>this.data.otherHabitat,
      household:()=>this.data.household?.[this.data.habitat.kind],
      company:()=>this.send('company'),
      social:value=>this.send('social',{value}),
      homeChange:async value=>{
        const result=await this.send('household',{value});
        if(result?.life)this.data.household[value.kind]=result.life;
        return result?.life||null;
      },
      retrieveDone:id=>this.send('retrieve',{id}),
      homeIntent:()=>this.send('intent'),
      homeWake:()=>this.send('wake'),
      saveHomePosition:record=>this.send('position',{record}),
      homeMotion:(action,seconds)=>this.send('motion',{action,seconds}),
      rememberVisitor:api.rememberVisitor,
      visitPlace:(id,action,seconds)=>{
        const stamp=this.serial;
        this.send('visit',{id,action,seconds,withMemory:true}).then(result=>{
          if(!this.active||stamp!==this.serial||result?.ok)return;
          if(action!=='sit'&&this.house.effect?.item?.id===id&&!this.house.walk.moving)
            this.send('visit',{id,action:'sit',seconds,withMemory:true});
        });
        return true;
      },
      playYarn:(start,hits,mode,id)=>{
        if(!this.active)return false;
        const stamp=this.serial;
        this.send('toy',{start,hits,mode,id,withMemory:true}).then(ok=>{
          if(!ok&&start&&this.active&&stamp===this.serial&&this.house.game.ball?.item.id===id)this.house.finish(true);
        });
        return true;
      },
      saveLayout:async value=>!!(await this.send('layout',{value}))?.ok,
      gardenAct:async value=>(await this.send('garden',{value}))||{ok:false,message:'没有保存成功，请再试一次'},
      gardenInfo:()=>window.QPetGarden.info({
        config:{...this.data,littleWorld:true},state:ui.snapshot().state,now:Date.now
      })
    };
    const house=this.house=attachRoom(adapter,ui.snapshot().state,{
      ...ui,snapshot:()=>{
        const now=ui.snapshot();
        return {...now,config:{...now.config,littleWorld:this.active}};
      }
    });
    const frame=house.frame.bind(house);
    house.frame=camera=>{frame(camera);this.report();};
    this.title=titleBar(this);
    house.root.querySelector('#worldMode').onclick=()=>{house.remember?.('pause',true);return api.world('close');};
  }
  async enter(){
    const gen=++this.generation;
    const [s]=await Promise.all([this.api.world('snapshot'),...this.sheets.map(i=>i.ready)]);
    if(gen!==this.generation||!s?.active||!this.ui.snapshot().config.worldActive)return;
    this.serial=s.serial;this.data=s.data;this.last=null;
    this.active=true;
    for(const {link} of this.sheets)link.media='all';
    document.body.classList.add('touch','index','pc-world');
    if(!this.house)this.build();
    else{
      this.house.root.hidden=false;
      for(const reset of this.resets)reset({});
    }
    this.title.show();
    this.house.delay=16+Math.random()*11;
    return this.house;
  }
  leave(){
    ++this.generation;
    this.active=false;
    const h=this.house;
    if(h){
      this.title.hide();
      h.finish(true);
      h.tools.closeTray();h.tools.discard();
      h.book.close();h.photo?.close();
      h.setMode(false);
      if(h.lens){h.lens.clearViewOffset();h.lens=null;}
      h.root.hidden=true;
    }
    document.body.classList.remove('touch','index','pc-world','in-world');
    for(const {link} of this.sheets)link.media='not all';
  }
}
