import {V,clamp,smooth} from '../renderer/math.js';
import {release} from './craft.js';
import {RiverScene,specimen} from './riversideScene.js';

const t=x=>window.qpetI18n.t(x);
const left={early:'鱼还在试探，等浮漂沉下去',line:'线绷断了，下次试着松一松',late:'鱼溜走了',slack:'线太松，鱼跑啦'};
const seasonHints=['木桥下','芦苇浅滩','夜晚 · 木桥下','镜潭深水','春天 · 莓果团','夏天 · 莓果团',
  '秋天 · 闪银拟饵','冬天 · 清晨','雨雪天','夜晚 · 浅滩','深夜 · 远投','靠近木桥','浅水 · 近投'];
const el=(tag,cls,txt)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(txt!==undefined)node.textContent=txt;
  return node;
};
const icon=(path)=>'<svg viewBox="0 0 32 32" aria-hidden="true" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round" fill="none">'+path+'</svg>';
const journal=icon('<path d="M16 26C11 23 7 23 3 24V6c4-1 9-1 13 2 4-3 9-3 13-2v18c-4-1-8-1-13 2zm0 0V8M7 11l5 .8m8 .1 5-1M7 16l5 .8m8 .1 5-1"/>');
const bobber=icon('<path d="m5 24 5-1 11-12 2-5" stroke="#553a2f"/><path d="M10 22c-3-4 0-9 4-11 6-5 11 2 7 7-3 4-8 7-11 4Z" fill="#fffcdf" stroke="#773e31"/><path d="M14 11c6-5 11 2 7 7L14 11Z" fill="#fa7153" stroke="#773e31"/><path d="M3 27q3-2 6 0t6 0t6 0t6 0" stroke="#568c87"/>');
function button(cls,title,action,html){
  const b=el('button',cls);
  b.type='button';
  if(title)b.title=title,b.setAttribute('aria-label',title);
  if(html)b.innerHTML=html;
  else b.textContent=title;
  b.onclick=action;
  return b;
}
function specimenIcon(f,seen){
  if(!f.min)return icon(f.id==='letter'?
    '<path d="M12 3h8v7l4 4v14H8V14l4-4V3Z" fill="#68b8ad"/><path d="M9 17h14v7H9Z" fill="#fff2c8"/><path d="M11 4h10"/>':
    '<path d="M5 6h15v11c5-1 9 2 9 8H5Z" fill="#f1b44f"/><path d="M5 6h16M5 26h24"/>');
  const body=seen?f.body:'#b3a69d',fin=seen?f.fin:'#b3a69d';
  return icon('<path fill="'+fin+'" stroke="none" d="M18 14 29 8 27 16 29 24 18 18ZM11 12 14 6 19 12Z"/>'+
    '<path fill="'+body+'" stroke="none" d="M2 16C6 7 14 7 23 16 14 25 6 25 2 16Z"/>'+
    '<circle cx="8" cy="15" r="1.65" fill="#52362e" stroke="none"/><path d="m13 17 4 2" stroke="#fff5d0"/>');
}
const target=(spot,dog)=>({x:spot.x+(dog?.3:.51),z:dog?20.86:21.02});
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);

// The player always owns the rod. The pet uses the same path, footholds
// and interruptions as other excursions. It has no effect on the catch.
export class Riverside{
  constructor(home,root){
    this.home=home;this.api=window.QPetAngling;
    this.active=false;this.shot=null;this.aim={x:0,reach:.53};
    this.bait=0;this.p=V();this.project=V();
    const spot=this.marker=button('',t('去钓鱼'),()=>this.open(this.near),bobber);
    spot.id='riverSpot';spot.hidden=true;
    const wrap=this.wrap=el('section');
    wrap.id='riverTrip';wrap.hidden=true;wrap.translate=false;
    root.append(spot,wrap);
    this.root=root;
    this.keys=e=>{
      if(!this.active)return;
      if(e.key==='Escape'&&e.type==='keydown'){
        e.preventDefault();e.stopPropagation();this.back();return;
      }
      if(this.guideOpen||this.landed||e.code!=='Space'||e.repeat||
         e.target.closest?.('button')&&e.target!==this.handle)return;
      e.preventDefault();e.stopPropagation();
      if(e.type==='keydown')this.take('key',0,0);
      else this.drop('key',false);
    };
    wrap.addEventListener('pointerdown',e=>{
      if(!this.active||!e.isPrimary||e.button!==0||e.target.closest('button')!==this.handle&&
        e.target.closest('button,.river-notes,.river-decision,.river-switch'))return;
      if(this.take(e.pointerId,e.clientX,e.clientY)){
        e.preventDefault();wrap.setPointerCapture(e.pointerId);
      }
    });
    wrap.addEventListener('pointermove',e=>{
      const p=this.drag;
      if(!p?.aim||p.id!==e.pointerId)return;
      const k=Math.max(82,Math.min(167,Math.min(innerWidth,innerHeight)*.344));
      this.aim.x=clamp(p.aim.x-(e.clientX-p.x)/k,-1,1);
      this.aim.reach=clamp(p.aim.reach-(e.clientY-p.y)/(k*1.36));
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      wrap.addEventListener(type,e=>this.drop(e.pointerId,type!=='pointerup'));
    }
    this.hide=()=>{if(document.hidden)this.close();};
    this.blur=()=>{if(this.drag)this.drop(this.drag.id,true);};
    this.leave=()=>this.close();
    document.addEventListener('visibilitychange',this.hide);
    window.addEventListener('pagehide',this.leave);
    window.addEventListener('blur',this.blur);
    home.api.onConfig(c=>{
      if(c.settingsOpen||c.paused||c.floating||c.docked)this.close();
    });
    home.api.onReset(e=>{if(!e?.outfitOnly)this.close();});
  }
  get available(){
    const h=this.home;
    return h.inRoom&&h.visible&&!h.photo?.active&&!h.game.active&&!h.observing&&!h.lenses?.immersive&&
      !h.book.open&&!h.tools.open&&!h.tools.tray&&!h.company?.menu.visible&&!h.retrieve?.active&&
      !h.ui.snapshot().config.settingsOpen&&!h.ui.guide?.open&&!document.hidden;
  }
  tap(x,y){
    if(this.active)return true;
    if(!this.available)return false;
    const p=this.home.world.homePoint(x,y);
    if(!p||p.deck||p.z<21.45||p.z>25.81||Math.abs(p.x)>10.25)return false;
    return this.open(this.nearest(p));
  }
  nearest(p){
    return this.api.spots.reduce((a,b)=>gap(p,a)<=gap(p,b)?a:b);
  }
  open(spot){
    if(this.active||!this.available)return false;
    const h=this.home;
    this.info=h.gardenInfo();
    if(!this.info.river||!this.info.world)return false;
    this.dog=this.info.species==='dog';
    this.session={breed:this.info.breed,kind:this.info.kind};
    this.landed=this.info.river.landed;
    this.first=false;
    this.catchAt=h.world.t-1;
    this.busy=null;this.guideOpen=false;this.noticeTime=0;
    this.active=true;this.round=null;this.drag=null;
    this.wrap.hidden=false;this.marker.hidden=true;
    document.body.classList.add('river-time');
    h.calls.cancel();h.api.homeIntent();
    h.ui.hideHud?.();
    this.build();
    this.select(this.api.spots.find(s=>s.id===this.landed?.spot)||spot||this.api.spots[0]);
    this.refresh();
    window.addEventListener('keydown',this.keys,true);
    window.addEventListener('keyup',this.keys,true);
    this.wrap.focus({preventScroll:true});
    return true;
  }
  select(spot){
    this.spot=spot;
    this.aim.x=spot.id==='bridge'?-.31:0;
    this.aim.reach=.54;
    this.approachAt=0;this.arrived=false;this.coming=false;
    this.start=this.home.world.t;this.reactAt=-10;
    this.shot={target:V(spot.x,.25,22.87),yaw:Math.PI+.17,pitch:.769,distance:14};
    this.site.textContent=t(spot.name);
    this.inform('');
    this.invite();
  }
  stepSite(dir){
    if(this.round||this.landed||this.busy||this.guideOpen)return;
    const sites=this.api.spots;
    this.select(sites[(sites.indexOf(this.spot)+dir+sites.length)%sites.length]);
  }
  invite(){
    const h=this.home,spot=this.spot,session=this.session;
    const s=h.ui.snapshot().state;
    if(this.coming||h.world.t<this.approachAt||s.sleeping||s.sick||s.waking||h.walk.airborne)return;
    this.approachAt=h.world.t+4;
    const at=target(spot,this.dog);
    if(gap(h.walk.at,at)<.31&&!h.walk.moving&&Math.abs(h.walk.heading)<.53){
      this.arrived=true;return;
    }
    const done=()=>{
      if(!this.active||this.session!==session||this.spot!==spot)return;
      this.coming=false;this.arrived=gap(h.walk.at,at)<.86;
      if(this.arrived)h.api.homeMotion(this.dog?'sniff':'look',3.4);
    };
    this.coming=h.goTo(at,{yaw:this.dog?-.097:-.23,swift:gap(h.walk.at,at)>7,
      onArrive:done,onCancel:()=>{if(this.spot===spot&&this.session===session)this.coming=false;}});
  }
  companion(){
    const h=this.home,{state}=h.ui.snapshot();
    if(state.sleeping||state.sick||state.waking||!h.actor)return;
    if(!this.arrived||gap(h.walk.at,this.spot)>1.13){
      this.invite();return;
    }
    if(h.walk.moving||h.walk.inTray)return;
    const age=h.world.t-this.start;
    const phase=this.round?.phase;
    const float=this.scene?.rod?.float.position;
    const dx=(float?.x??this.spot.x)-h.walk.at.x,dz=(float?.z??23)-h.walk.at.z;
    const towards=clamp(Math.atan2(dx,Math.max(.5,dz))-h.walk.heading,-.87,.87);
    const shy=['ragdoll','yorkie','bichon'].includes(this.info.breed);
    const paw=!this.dog&&!shy&&phase==='nibble'?this.round.ticks-37-this.round.wait:-1;
    h.actor.habitatGesture={use:'fish',river:true,age,towards,
      weight:smooth(.0,.47,age),paw,dog:this.dog,shy,
      attentive:phase==='dip'||phase==='reel',
      splash:h.world.t-this.reactAt};
  }
  build(){
    const w=this.wrap;
    w.replaceChildren();w.tabIndex=-1;w.setAttribute('aria-label',t('去钓鱼'));
    const top=el('div','river-top');
    const exit=button('river-exit',t('收竿'),()=>this.back(),icon('<path d="M14 7 5 16l9 9M5 16h22"/>'));
    exit.append(el('span','',t('收竿')));
    const sw=el('div','river-switch');
    const sides=[-1,1].map(dir=>button('',t(dir<0?'上一个钓点':'下一个钓点'),()=>this.stepSite(dir),
      icon(dir<0?'<path d="m20 8-8 8 8 8"/>':'<path d="m12 8 8 8-8 8"/>')));
    this.site=el('b');
    sw.append(sides[0],this.site,sides[1]);
    this.guide=button('river-guide',t('河畔图鉴'),()=>this.notebook(true),journal);
    this.switches=[...sides,this.guide];
    top.append(exit,sw,this.guide);
    this.pin=el('div','river-pin');this.pin.hidden=true;
    const dock=this.dock=el('div','river-dock');
    const hint=this.hint=el('span','river-hint');
    hint.setAttribute('role','status');
    const bait=this.lures=el('div','river-lures');
    this.api.lures.forEach((label,i)=>{
      const b=button('',t(label),()=>{this.bait=i;this.refresh();});
      b.prepend(el('i','river-bait'+i));
      bait.append(b);
    });
    const display=this.meter=el('div','river-meter');
    this.rodLoad=el('i');this.gain=el('i');
    const track=el('div','river-line');
    track.append(this.rodLoad);
    display.append(track,this.gain);
    const handle=this.handle=button('river-handle',t('抛竿'),e=>{
      // Screen readers synthesize a click with detail=0. A second
      // activation pays out slack or resumes reeling.
      if(e.detail!==0||this.drag||this.busy)return;
      if(!this.round)this.cast();
      else this.press(!this.round.grip);
    },bobber);
    this.verb=el('b');handle.append(this.verb);
    dock.append(hint,bait,display,handle);
    this.decision=el('div','river-decision');
    this.notes=el('div','river-notes');
    this.notes.hidden=true;
    w.append(this.pin,top,dock,this.decision,this.notes);
  }
  take(id,x,y){
    if(this.busy||this.drag||this.guideOpen||this.landed||this.round?.done)return false;
    if(!this.round){
      this.drag={id,x,y,aim:{...this.aim}};
      this.inform('');this.refresh();
    }else{
      if(this.round.phase==='flight')return false;
      this.drag={id};this.press(true);
    }
    return true;
  }
  drop(id,canceled){
    if(this.drag?.id!==id)return;
    const drag=this.drag;this.drag=null;
    if(drag.aim){
      if(canceled){this.aim=drag.aim;this.refresh();}
      else this.cast();
    }else this.press(false);
  }
  press(value){
    const r=this.round;
    if(!r||r.done)return;
    const before=r.phase;
    r.press(value);
    if(r.grip&&r.phase==='reel')this.sfx('riverReel');
    if(r.phase!==before)this.changed();
    this.refresh();
  }
  sfx(kind){this.home.ui.foley?.(kind);}
  async request(op,extra={}){
    if(!this.active||this.busy)return;
    const current=this.session;
    const token=this.busy={};
    const serial=this.info.river.serial;
    this.refresh();
    let result;
    try{
      result=await this.home.api.gardenAct({...current,op,serial,...extra});
    }catch{}
    if(this.session!==current||this.busy!==token)return;
    this.busy=null;
    this.info=this.home.gardenInfo();
    this.home.nextPlants=0;
    if(!result?.ok){
      this.round=null;this.drag=null;this.first=false;
      this.landed=this.info.river.landed;
      this.inform(result?.message||'没有保存成功，请再试一次');
      if(this.landed)this.result();
      this.refresh();return;
    }
    return result;
  }
  async cast(){
    if(this.busy||this.round||this.guideOpen||this.landed)return;
    const result=await this.request('riverCast',{spot:this.spot.id,bait:this.bait,reach:this.aim.reach,across:this.aim.x});
    if(!result)return;
    this.round=new this.api.Round(result.plan);
    this.sfx('riverCast');this.inform('');this.refresh();
  }
  changed(){
    const h=this.home,r=this.round;
    if(r.phase==='waiting'||r.phase==='dip'||r.phase==='caught'||r.phase==='miss'){
      this.scene?.ripple(h.world.t,r.phase==='dip'?1.4:r.phase==='miss'?.7:1);
      this.sfx('riverSplash');
    }
    if(r.phase==='dip'){
      if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)navigator.vibrate?.(18);
      if(this.arrived)h.api.homeMotion('listen',2.1);
    }
    if(r.done){
      this.drag=null;
      if(r.phase==='miss'){
        this.missedAt=h.world.t;this.inform(left[r.reason],3.4);
      }else{
        this.catchAt=this.reactAt=h.world.t;
        if(this.arrived)h.api.homeMotion(this.dog?'sniff':'look',3.1);
        this.land(r);
      }
    }
    this.refresh();
  }
  async land(round){
    const result=await this.request('riverLand',{serial:round.plan.serial,ticks:round.ticks,trace:round.trace});
    if(!result)return;
    this.landed=result.catch;this.first=result.first;
    if(result.first&&result.catch.cm>0&&Object.keys(this.info.river.log).filter(id=>this.api.fish(id)?.min).length===1){
      Promise.resolve(this.home.api.homeChange?.({...this.session,op:'daybook',id:'firstFish'})).catch(()=>{});
    }
    this.round=null;this.refresh();
  }
  async decide(op,cook=false){
    if(this.busy||!this.landed)return;
    const result=await this.request(op,{serial:this.landed.serial});
    if(!result)return;
    this.landed=null;this.first=false;this.refresh();
    if(op==='riverRelease'){this.scene?.ripple(this.home.world.t);this.sfx('riverSplash');}
    if(cook){
      this.close();
      const b=this.home.book;
      b.show('kitchen');b.selection.kitchen='riverMeal';b.render();
      return;
    }
    this.inform(result.message,3);
  }
  async free(id,index){
    const result=await this.request('riverFree',{id,index});
    if(!result)return;
    this.sfx('riverSplash');
    if(this.guideOpen)this.notebook(true);
    this.refresh();
  }
  inform(message,seconds=2.8){
    this.notice=message;this.noticeTime=message?this.home.world.t+seconds:0;
    if(this.hint)this.hint.textContent=t(message||'按住拖动瞄准，松开抛竿');
  }
  result(){
    const box=this.decision,p=this.landed;
    box.replaceChildren();
    if(!p)return;
    const f=this.api.fish(p.id);
    const title=el('div','river-name');
    const picture=el('i');
    picture.innerHTML=specimenIcon(f,true);
    title.append(picture,el('strong','',t(f.name)));
    if(p.cm)title.append(el('span','',p.cm+' cm'));
    if(this.first)title.append(el('small','',t('首次钓获')));
    box.append(title);
    const actions=el('div','river-choices');
    const choose=(label,op,cook=false)=>button('',t(label),()=>this.decide(op,cook));
    if(p.id==='letter'){
      box.append(el('p','',t(this.api.notes[p.seed%this.api.notes.length])));
      actions.append(choose('收好信笺','riverKeep'));
    }else if(p.id==='boot'){
      actions.append(choose('清理掉','riverRelease'),choose('换一束亚麻','riverKeep'));
    }else{
      const river=this.info.river;
      actions.append(choose('放生','riverRelease'));
      if(f.tank&&river.hasTank&&river.tank.length<2)actions.append(choose('放进鱼缸','riverTank'));
      actions.append(choose('收进背包','riverKeep'),choose('做加餐','riverKeep',true));
    }
    if(this.notice&&this.noticeTime>this.home.world.t)box.append(el('p','',t(this.notice)));
    box.append(actions);
  }
  notebook(open){
    if(open&&(this.round||this.landed||this.busy))return;
    this.guideOpen=open;
    const sheet=this.notes;
    sheet.hidden=!open;
    sheet.replaceChildren();
    if(open){
      const river=this.info.river;
      const heading=el('header');
      heading.append(el('strong','',t('河畔图鉴')),el('span','',Object.keys(river.log).length+' / '+this.api.species.length),
        button('',t('关闭'),()=>this.notebook(false),icon('<path d="m9 9 14 14M9 23 23 9"/>')));
      const list=el('div','river-list');
      for(const [i,f] of this.api.species.entries()){
        const log=river.log[f.id];
        const row=el('div',log?'':'river-unknown');
        const picture=el('i');
        picture.innerHTML=specimenIcon(f,!!log);
        const title=el('strong','',log?t(f.name):'???');
        row.append(picture,title,el('span','',t(seasonHints[i])));
        if(log){
          const date=new Date(log.at).toLocaleDateString(document.documentElement.lang||undefined);
          row.append(el('small','',date+' · ×'+log.count+(log.best?' · '+log.best+' cm':'')));
        }
        list.append(row);
      }
      sheet.append(heading);
      if(river.tank.length){
        const tank=el('div','river-tank');
        tank.append(el('b','',t('鱼缸')));
        for(const [index,id] of river.tank.entries()){
          tank.append(button('',t(this.api.fish(id).name)+' · '+t('放生'),()=>this.free(id,index)));
        }
        sheet.append(tank);
      }
      sheet.append(list);
      for(const i of river.letters)sheet.append(el('p','',t(this.api.notes[i])));
    }
    this.refresh();
  }
  refresh(){
    const r=this.round,phase=r?.phase||'idle',p=this.landed;
    const idle=!this.busy&&!r&&!p;
    this.wrap.dataset.phase=p?'landed':phase;
    this.wrap.classList.toggle('river-aiming',!!this.drag?.aim);
    this.wrap.classList.toggle('river-reading',this.guideOpen);
    this.wrap.setAttribute('aria-busy',String(!!this.busy));
    for(const b of this.switches)b.disabled=!idle||this.guideOpen;
    this.dock.hidden=this.guideOpen||!!p;
    this.decision.hidden=!p;
    if(p){
      this.result();
      for(const b of this.decision.querySelectorAll('button'))b.disabled=!!this.busy;
      return;
    }
    this.lures.hidden=!idle||!!this.drag;
    for(const [i,b] of Array.from(this.lures.children).entries())b.setAttribute('aria-pressed',String(i===this.bait));
    this.meter.hidden=phase!=='reel';
    this.handle.disabled=!!this.busy||r?.done===true;
    const label=this.drag?.aim?'松手抛竿':phase==='idle'?'抛竿':phase==='reel'?(r.grip?'收线':'按住收线'):
      phase==='dip'?'提竿':phase==='miss'?'再来':'等一等';
    this.verb.textContent=t(label);this.handle.setAttribute('aria-label',t(label));
    this.handle.title=t(label);
    if(this.noticeTime>this.home.world.t)return;
    const hint={idle:this.drag?.aim?'上下调远近，左右调方向':'按住拖动瞄准，松开抛竿',flight:'看着浮漂',
      waiting:'等浮漂沉下去',nibble:'轻轻试探，先别急',dip:'沉漂了！按住收线',caught:'记进图鉴啦'};
    if(phase!=='reel')this.hint.textContent=t(hint[phase]||'再来');
  }
  update(dt){
    const h=this.home,w=h.world;
    if(!this.scene||this.scene.base!==w.room.base){
      const scene=this.scene=new RiverScene(w,this.api);
      scene.stream.geometry.addEventListener('dispose',()=>{
        if(w.riverBanks===scene.rocks)w.riverBanks=null;
        if(this.scene===scene)this.scene=null;
      });
    }
    if(!this.active)return;
    if(!this.available){this.close();return;}
    const ratio=innerWidth/innerHeight;
    const half=Math.tan((w.camera?.fov||24)*Math.PI/360);
    const wide=ratio>1.26&&innerHeight<550;
    const engaged=['dip','reel','waiting','nibble'].includes(this.round?.phase);
    const close=!!this.landed;
    const frame=wide?5.01:close?4.36:engaged?5.43:6.06;
    this.shot.distance=Math.max((close?2.75:3.18)/ratio,frame)/(2*half);
    this.shot.pitch=close?.483:.769;
    this.shot.target.set(this.spot.x+(wide?-.42:0),close?.59:.259,close?21.829:wide?22.972:22.464);
    const r=this.round;
    if(this.noticeTime&&this.noticeTime<=w.t){this.noticeTime=0;this.notice='';this.refresh();}
    if(!r)return;
    const phase=r.phase;
    if(phase==='miss'){
      if(w.t-this.missedAt>.65){this.round=null;this.refresh();}
      return;
    }
    r.advance(dt);
    if(phase!==r.phase)this.changed();
    if(r.phase==='reel'){
      const danger=r.tension>.68,weak=r.tension<.25;
      this.rodLoad.style.left=(r.tension*100)+'%';
      this.gain.style.transform='scaleX('+r.progress+')';
      const cue=danger?'松松手，别绷断了':weak||!r.grip?'按住收线':'快到红色时松手';
      const label=t(cue);
      if(this.hint.textContent!==label)this.hint.textContent=label;
      this.meter.classList.toggle('river-danger',danger||weak);
    }
  }
  aquarium(w){
    const tank=w.crops?.info?.river?.tank;
    if(!tank)return;
    const key=tank.join(',');
    if(this.tankKey===key&&this.tankGroup===w.fish[0])return;
    this.tankKey=key;this.tankGroup=w.fish[0];
    for(const [i,c] of w.fish.entries()){
      const f=this.api.fish(tank[i]);
      if(c.riverFish===f)continue;
      if(c.specimen){release(c.specimen);c.specimen=null;}
      for(const mesh of c.children)mesh.visible=!f;
      c.riverFish=f;
      if(f){
        c.specimen=specimen(w.mats,f);
        c.specimen.scale.setScalar(.755);c.add(c.specimen);
      }
    }
  }
  frame(camera){
    const h=this.home,w=h.world;
    if(!this.scene)return;
    this.aquarium(w);
    this.scene.animate(w.t,w,this);
    if(this.active){
      const p=this.project.copy(this.scene.rod.float.position);
      p.y=.049;
      this.pin.hidden=!this.drag?.aim;
      if(!this.pin.hidden)this.place(this.pin,p,camera);
      return;
    }
    if(!this.available||!h.ui.free()||h.navigator?.openPanel||h.navigator?.lapsing||
      h.walk.at.z<17.82&&w.aim?.z<18.87){
      this.marker.hidden=true;return;
    }
    const p=h.walk.at.z>=17.82?h.walk.at:w.aim;
    const spot=this.nearest(p);
    this.near=spot;
    this.marker.hidden=gap(spot,p)>3.92||!this.place(this.marker,this.p.set(spot.x,.59,21.924),camera);
  }
  place(node,p,camera){
    this.home.world.group.localToWorld(p).project(camera);
    if(Math.abs(p.z)>1)return false;
    const x=Math.round((1+p.x)*innerWidth*.5),y=Math.round((1-p.y)*innerHeight*.5);
    if(node===this.marker&&(x<32||x>innerWidth-32||y<105||y>innerHeight-92))return false;
    node.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)';
    return true;
  }
  back(){
    if(!this.active)return false;
    if(this.guideOpen)this.notebook(false);else this.close();
    return true;
  }
  close(){
    this.marker.hidden=true;
    if(!this.active)return;
    const h=this.home;
    if(this.round&&!this.round.done&&!this.busy){
      const req={...this.session,op:'riverCancel',serial:this.round.plan.serial};
      Promise.resolve(h.api.gardenAct(req)).catch(()=>{});
    }
    this.session=null;this.busy=null;this.guideOpen=false;
    this.active=false;this.shot=this.round=this.landed=this.drag=null;
    this.wrap.hidden=true;this.wrap.replaceChildren();
    document.body.classList.remove('river-time');
    if(this.scene?.rod)this.scene.rod.root.visible=false;
    if(this.scene?.catch)this.scene.catch.visible=false;
    if(h.actor?.habitatGesture?.river)h.actor.habitatGesture=null;
    h.nextPlants=0;
    window.removeEventListener('keydown',this.keys,true);
    window.removeEventListener('keyup',this.keys,true);
  }
  dispose(){
    this.close();
    document.removeEventListener('visibilitychange',this.hide);
    window.removeEventListener('pagehide',this.leave);
    window.removeEventListener('blur',this.blur);
    this.marker.remove();this.wrap.remove();
  }
}
