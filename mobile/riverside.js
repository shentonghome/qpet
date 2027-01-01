import {gardenTouch} from './gardenTouch.js';
import {V,clamp,smooth} from '../renderer/math.js';
import {release} from './craft.js';
import {RiverScene,specimen} from './riversideScene.js';
import {RiverTank,petEyeHeight} from './riverTank.js';

const t=x=>window.qpetI18n.t(x);
const rarity=f=>t(['常见','少见','稀有'][f.rarity]);
const size=v=>v.cm?v.cm+' cm':t('尺寸未知');
const date=v=>v.at?new Date(v.at).toLocaleString(document.documentElement.lang||undefined,
  {year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):t('时间未知');
const left={early:'鱼还在试探，等浮漂沉下去',line:'线绷断了，下次试着松一松',late:'鱼溜走了',slack:'线太松，鱼跑啦'};
const catchHints={
  silver:'木桥下',reed:'芦苇浅滩',lantern:'夜晚 · 木桥下',bass:'镜潭深水',cherry:'春天 · 莓果团',
  lotus:'夏天 · 莓果团',maple:'秋天 · 闪银拟饵',frost:'冬天 · 清晨',raindrop:'雨雪天',
  moon:'夜晚 · 浅滩',star:'深夜 · 远投',letter:'靠近木桥',boot:'浅水 · 近投',
  angel:'晨昏 · 莓果团',clown:'近投 · 莓果团',tang:'夏天 · 莓果团',butterfly:'白天 · 浅滩',
  tetra:'夜晚 · 浅滩',sardine:'木桥下',jelly:'夜晚 · 木桥下',
  orca:'投到最远 · 闪银拟饵',dolphin:'晨昏 · 远投',sail:'白天 · 远投',sword:'夜晚 · 远投'
};
const emptyTank=[];
// Clearance at the two turns in the miniature tank. Veils, tall fins,
// a ray's wings and jellyfish tentacles need more room than a short tail.
const tankLimits={cherry:.56,moon:.56,star:.38,angel:.49,jelly:.46,sail:.57};
const el=(tag,cls,txt)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(txt!==undefined)node.textContent=txt;
  return node;
};
const icon=(path)=>'<svg viewBox="0 0 32 32" aria-hidden="true" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round" fill="none">'+path+'</svg>';
const journal=icon('<path d="M16 26C11 23 7 23 3 24V6c4-1 9-1 13 2 4-3 9-3 13-2v18c-4-1-8-1-13 2zm0 0V8M7 11l5 .8m8 .1 5-1M7 16l5 .8m8 .1 5-1"/>');
const bobber=icon('<path d="m5 24 5-1 11-12 2-5" stroke="#553a2f"/><path d="M10 22c-3-4 0-9 4-11 6-5 11 2 7 7-3 4-8 7-11 4Z" fill="#fffcdf" stroke="#773e31"/><path d="M14 11c6-5 11 2 7 7L14 11Z" fill="#fa7153" stroke="#773e31"/><path d="M3 27q3-2 6 0t6 0t6 0t6 0" stroke="#568c87"/>');
// Ink motifs for the journal. A mark records a discovery even if the
// player releases the catch or moves it out of the tank later.
const marks=[
  icon('<path d="M16 4C14 9 7 14 7 20a9 9 0 0 0 18 0c0-6-7-11-9-16Zm-5 15q0 4 4 5"/>'),
  icon('<path d="M13 27C8 21 2 17 4 12Q5 8 9 9q2-5 7-3 5-2 7 3 4-1 5 3 2 5-9 15Zm-3-14 4 9m2-12v12m6-9-4 9"/>'),
  icon('<path d="M4 16q9-12 18 0-9 12-18 0Zm18 0 6-6v12Zm-10-6 4-4 3 5"/><circle cx="10" cy="16" r="1"/>'),
  icon('<path d="M5 21h23l-5 6H10ZM16 4 5 17h11ZM20 8l7 9h-7Z"/>'),
  icon('<path d="M16 3 20 12 29 13 22 20 24 29 16 24 8 29 10 20 3 13 12 12Z" fill="#ffe695"/>')
];
const ribbon=icon('<circle cx="16" cy="12" r="8"/><path d="M12 12l3 3 5-6M11 19 8 28l8-4 8 4-3-9"/>');
const ruler=icon('<path d="M3 12h26v11H3ZM8 12v5m5-5v3m6-3v5m5-5v3"/>');
function album(api,log){
  const count=api.discovered(log),total=api.species.filter(f=>f.tank).length;
  const panel=el('div','river-album');
  panel.append(el('strong','',t('已钓获的水族')+' · '+count+' / '+total));
  const strip=el('div','river-marks');
  for(const [i,n] of api.milestones.entries()){
    const earned=count>=n;
    const badge=el('span',earned?'earned':'');
    badge.innerHTML=marks[i]||ribbon;
    badge.append(el('b','',String(n)));
    badge.setAttribute('role','img');
    badge.setAttribute('aria-label',n+' · '+t(earned?'已获得徽章':'尚未获得徽章'));
    strip.append(badge);
  }
  panel.append(strip);
  return panel;
}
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
  if(f.id==='orca'||f.id==='dolphin'){
    const whale=f.id==='orca';
    return icon('<path fill="'+body+'" stroke="none" d="M2 18Q3 11 13 11L16 5Q19 8 18 12L25 16Q28 13 31 14L29 17 31 21 25 19 17 19 18 24Q14 24 12 20Q3 21 2 18Z"/>'+
      (seen?'<path fill="'+fin+'" stroke="none" d="M3 18Q8 16 13 19Q7 21 3 18Z"/>'+
        (whale?'<ellipse cx="10" cy="14" rx="2.7" ry="1.5" stroke="none" fill="#fff"/>':'<path d="M5 18H1.5" stroke="'+body+'"/>'):''));
  }
  if(f.id==='jelly')return icon('<path stroke="'+fin+'" d="M9 15q-2 3 0 6t0 5m5-11q-2 4 0 7t0 6m5-13q-2 3 0 6t0 5m5-11q-2 3 0 6t0 3"/>'+
    '<path d="M5 16a11 11 0 0 1 22 0Q23 20 16 17Q9 20 5 16Z" fill="'+body+'" stroke="none"/>'+
    (seen?'<path stroke="#fff" d="M10 12q1-3 4-3"/>':''));
  if(f.id==='sail'||f.id==='sword')return icon(
    '<path d="'+(f.id==='sail'?'M12 14Q15 3 22 6L21 15Z':'M13 13L17 9 18 14Z')+'" fill="'+fin+'" stroke="none"/>'+
    '<path fill="'+body+'" stroke="none" d="M1 16L8 15Q14 9 24 15L30 9 28 16 30 23 24 17Q15 22 8 17Z"/>'+
    '<circle cx="12" cy="15" r="1" stroke="none" fill="#fff"/>');
  if(f.aquariumOnly){
    const tall=f.id==='angel',thin=f.id==='tetra'||f.id==='sardine';
    const hue=f.id==='clown'?'#fff':f.id==='tang'||f.id==='angel'||f.id==='butterfly'?'#223b57':fin;
    return icon('<path fill="'+fin+'" stroke="none" d="M18 16 29 9 28 16 29 23Z"/>'+
      '<path fill="'+body+'" stroke="none" d="'+(tall?'M2 16Q12 9 15 2L22 16 16 30Q11 22 2 16Z':
        thin?'M2 16Q10 9 24 16Q10 23 2 16Z':'M2 16C7 5 18 6 24 16 18 26 7 27 2 16Z')+'"/>'+
      (seen?'<path stroke="'+hue+'" d="'+(thin?'M10 16H22':f.id==='tang'?'M8 13Q19 8 21 16L15 17':
        'M10 11Q8 16 10 21M16 10Q14 16 16 22')+'"/><circle cx="6" cy="15.5" r="1.3" fill="#283644" stroke="none"/>':''));
  }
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
    this.vibrate=false;
    try{this.vibrate=localStorage.getItem('qpet.fishing.vibration')==='1';}catch{}
    this.watch=button('',t('看鱼'),()=>this.inspect(this.tankSite));
    this.watch.id='watchFish';this.watch.hidden=true;
    const spot=this.marker=button('',t('去钓鱼'),()=>this.open(),bobber);
    spot.id='riverSpot';spot.hidden=true;
    const wrap=this.wrap=el('section');
    wrap.id='riverTrip';wrap.hidden=true;wrap.translate=false;
    root.append(spot,this.watch,wrap);
    this.root=root;
    this.keys=e=>{
      if(!this.active)return;
      if(e.key==='Escape'&&e.type==='keydown'){
        e.preventDefault();e.stopPropagation();this.back();return;
      }
      if(this.tankView&&e.type==='keydown'&&this.register.hidden&&e.key.startsWith('Arrow')){
        this.tankView.rotate((Number(e.key==='ArrowLeft')-Number(e.key==='ArrowRight'))*.063,
          (Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown'))*.063);
        e.preventDefault();e.stopPropagation();return;
      }
      if(this.tankView||this.guideOpen||this.landed||e.code!=='Space'||e.repeat||
         e.target.closest?.('button')&&e.target!==this.handle)return;
      e.preventDefault();e.stopPropagation();
      if(e.type==='keydown')this.take('key',0,0);
      else this.drop('key',false);
    };
    wrap.addEventListener('pointerdown',e=>{
      if(this.tankView){
        if(e.isPrimary&&e.button===0&&!e.target.closest('button,.tank-record,.tank-register')){
          this.gaze={id:e.pointerId,x:e.clientX,y:e.clientY,
            uid:this.tankView.pick(e.clientX,e.clientY,innerWidth,innerHeight)};
          e.preventDefault();wrap.setPointerCapture(e.pointerId);
        }
        return;
      }
      if(!this.active||!e.isPrimary||e.button!==0||e.target.closest('button')!==this.handle&&
        e.target.closest('button,.river-notes,.river-decision,.river-switch'))return;
      if(this.take(e.pointerId,e.clientX,e.clientY)){
        e.preventDefault();wrap.setPointerCapture(e.pointerId);
      }
    });
    wrap.addEventListener('pointermove',e=>{
      const g=this.gaze;
      if(g&&g.id===e.pointerId){
        const dx=e.clientX-g.x,dy=e.clientY-g.y;
        if(!g.turning&&dx*dx+dy*dy<25)return;
        const scale=1.17/Math.min(innerWidth,innerHeight);
        this.tankView.rotate(dx*scale,dy*scale);
        g.turning=true;g.x=e.clientX;g.y=e.clientY;
        return;
      }
      const p=this.drag;
      if(!p?.aim||p.id!==e.pointerId)return;
      const k=Math.max(82,Math.min(167,Math.min(innerWidth,innerHeight)*.344));
      this.aim.x=clamp(p.aim.x-(e.clientX-p.x)/k,-1,1);
      this.aim.reach=clamp(p.aim.reach-(e.clientY-p.y)/(k*1.36));
      this.showWater();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      wrap.addEventListener(type,e=>{
        const g=this.gaze;
        if(g&&g.id===e.pointerId){
          this.gaze=null;
          if(type!=='pointerup'||g.turning||this.busy)return;
          if(!this.register.hidden)this.indexFish();
          else if(g.uid!==undefined)this.showFish(g.uid);
          else this.record.hidden=!this.record.hidden;
          return;
        }
        this.drop(e.pointerId,type!=='pointerup');
      });
    }
    this.hide=()=>{
      if(!this.active)return;
      if(document.hidden){
        this.gaze=null;
        if(this.drag)this.drop(this.drag.id,true);
        this.awaySince=Date.now();
      }else{
        if(this.round&&Date.now()-this.round.plan.start>=108000)this.close();
        this.awaySince=null;
      }
    };
    this.blur=()=>{this.gaze=null;if(this.drag)this.drop(this.drag.id,true);};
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
    return this.open();
  }
  open(){
    if(this.active||!this.available)return false;
    const h=this.home;
    this.info=h.gardenInfo();
    if(!this.info.river||!this.info.world)return false;
    this.dog=this.info.species==='dog';
    this.session={breed:this.info.breed,kind:this.info.kind};
    this.landed=this.info.river.landed;
    this.first=!!this.landed&&this.info.river.log[this.landed.id]?.count===1;
    this.catchAt=h.world.t-1;
    this.busy=null;this.guideOpen=false;this.noticeTime=0;
    this.active=true;this.round=null;this.drag=null;
    this.wrap.hidden=false;this.marker.hidden=true;
    document.body.classList.add('river-time');
    h.calls.cancel();h.api.homeIntent();
    h.ui.hideHud?.();
    this.build();
    this.select(this.api.spots[0]);
    this.refresh();
    window.addEventListener('keydown',this.keys,true);
    window.addEventListener('keyup',this.keys,true);
    this.wrap.focus({preventScroll:true});
    return true;
  }
  select(spot){
    this.spot=spot;
    this.aim.x=-.31;
    this.aim.reach=.54;
    this.approachAt=0;this.arrived=false;this.coming=false;
    this.start=this.home.world.t;this.reactAt=-10;
    this.shot={target:V(spot.x,.25,22.87),yaw:Math.PI+.17,pitch:.769,distance:14};
    this.showWater();
    this.inform('');
    this.invite();
  }
  showWater(){
    const water=this.api.water({reach:this.aim.reach,across:this.aim.x});
    this.site.textContent=t(this.api.waterNames[water]);
    this.site.title=t(this.spot.name);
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
    if(this.tankView)return;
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
    this.site=el('b');
    sw.append(this.site);
    if(typeof globalThis.QPetSurface?.gardenTouch==='function'){
      const vibration=button('river-vibrate',t('咬钩时轻震'),()=>{
        this.vibrate=!this.vibrate;
        vibration.setAttribute('aria-pressed',String(this.vibrate));
        try{localStorage.setItem('qpet.fishing.vibration',this.vibrate?'1':'0');}catch{}
      },icon('<rect x="10" y="5" width="12" height="22" rx="4"/><path d="M6 10v12M2 13v6m24-9v12m4-9v6"/>'));
      vibration.setAttribute('aria-pressed',String(this.vibrate));sw.append(vibration);
    }
    this.guide=button('river-guide',t('河畔图鉴'),()=>this.notebook(true),journal);
    this.switches=[this.guide];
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
      if(canceled){this.aim=drag.aim;this.showWater();this.refresh();}
      else this.cast();
    }else this.press(false);
  }
  press(value){
    const r=this.round;
    if(!r||r.done)return;
    const before=r.phase,retry=r.retry;
    r.press(value);
    if(r.retry&&!retry)this.inform('小鱼还在，松手再等一等',2.2);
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
    this.home.ui.guide?.mark?.('river');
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
      this.noticeTime=0;this.notice='';
      if(this.vibrate&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)gardenTouch('bite');
      if(this.arrived)h.api.homeMotion('listen',2.1);
      this.reactAt=h.world.t;
    }else if(r.phase==='nibble'){
      this.scene?.ripple(h.world.t,.61);
    }else if(r.phase==='waiting'&&r.retry){
      this.inform('小鱼还在，松手再等一等',2.2);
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
    if(result.first&&this.api.fish(result.catch.id)?.tank&&this.api.discovered(this.info.river.log)===1){
      Promise.resolve(this.home.api.homeChange?.({...this.session,op:'daybook',id:'firstFish'})).catch(()=>{});
    }
    // Only a newly confirmed landing carries the animation and bonus. UI
    // refreshes and resumed decisions must never replay a reward.
    this.round=null;this.refresh(result);
  }
  async decide(op){
    if(this.busy||!this.landed)return;
    const fish=this.api.fish(this.landed.id);
    const result=await this.request(op,{serial:this.landed.serial});
    if(!result)return;
    if(fish?.min&&['riverKeep','riverCook','riverTank'].includes(op))this.home.ui.guide?.mark?.('fish');
    if(op==='riverCook')this.home.ui.guide?.mark?.('craft');
    this.landed=null;this.first=false;this.refresh();
    if(op==='riverRelease'){this.scene?.ripple(this.home.world.t);this.sfx('riverSplash');}
    if(op==='riverCook'){
      this.close();
      const b=this.home.book;
      b.show('bag');b.selection.bag='riverMeal';b.render();
      b.note('溪鱼小蒸盅做好啦');
      return;
    }
    this.inform(result.message,3);
  }
  inform(message,seconds=2.8){
    this.notice=message;this.noticeTime=message?this.home.world.t+seconds:0;
    if(this.hint)this.hint.textContent=t(message||'按住拖动瞄准，松开抛竿');
  }
  result(landing){
    const box=this.decision,p=this.landed;
    box.replaceChildren();
    if(!p)return;
    const f=this.api.fish(p.id);
    const title=el('div','river-name');
    const picture=el('i');
    picture.innerHTML=specimenIcon(f,true);
    title.append(picture,el('strong','',t(f.name)));
    if(p.cm)title.append(el('span','',p.cm+' cm'));
    const fresh=landing?.catch===p&&f.tank&&(this.first||p.record);
    if(!fresh&&this.first)title.append(el('small','',t('首次钓获')));
    if(!fresh&&p.record)title.append(el('small','',t('新尺寸纪录')));
    if(f.min)title.append(el('small','',rarity(f)));
    box.append(title);
    if(fresh){
      const note=el('div','river-prize');
      note.setAttribute('role','status');
      const count=landing.bonus?.count??this.api.discovered(this.info.river.log);
      const total=this.api.species.filter(v=>v.tank).length;
      const stamp=el('strong',this.first?'river-stamp':'river-stamp record');
      const mark=this.api.milestones.indexOf(count);
      stamp.innerHTML=this.first?(marks[mark]||ribbon):ruler;
      const caption=this.first?t(count===total?'水族图鉴集齐啦':'首次钓获')+' · '+count+'/'+total:t('新尺寸纪录');
      stamp.append(el('span','',caption));
      note.append(stamp);
      if(this.first&&landing.bonus?.rice>0)note.append(el('b','',t('稻米')+' +'+landing.bonus.rice));
      box.append(note);
    }
    const actions=el('div','river-choices');
    const choose=(label,op)=>button('',t(label),()=>this.decide(op));
    if(p.id==='letter'){
      box.append(el('p','',t(this.api.notes[p.seed%this.api.notes.length])));
      actions.append(choose('收好信笺','riverKeep'));
    }else if(p.id==='boot'){
      actions.append(choose('清理掉','riverRelease'),choose('换一束亚麻','riverKeep'));
    }else{
      actions.append(choose('放生','riverRelease'));
      if(!f.aquariumOnly)actions.append(choose('收进背包','riverKeep'),choose('做加餐','riverCook'));
      actions.append(choose('放进鱼缸','riverTank'));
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
      heading.append(el('strong','',t('河畔图鉴')),
        button('',t('关闭'),()=>this.notebook(false),icon('<path d="m9 9 14 14M9 23 23 9"/>')));
      const list=el('div','river-list');
      for(const f of this.api.species){
        const log=river.log[f.id];
        const row=el('div',log?'':'river-unknown');
        const picture=el('i');
        picture.innerHTML=specimenIcon(f,!!log);
        const title=el('strong','',log?t(f.name):'???');
        row.append(picture,title,el('span','',(f.min?rarity(f)+' · ':'')+t(catchHints[f.id])));
        if(log){
          const date=new Date(log.at).toLocaleDateString(document.documentElement.lang||undefined);
          row.append(el('small','',date+' · ×'+log.count+(log.best?' · '+log.best+' cm':'')));
        }
        const fish=river.tank.filter(v=>v.id===f.id);
        if(fish.length){
          const view=button('river-locate',t('看鱼')+' ×'+fish.length,()=>this.inspect(null,fish[0].uid));
          row.append(view);
        }
        list.append(row);
      }
      sheet.append(heading,album(this.api,river.log));
      const tank=el('div','river-tank');
      tank.append(button('',t('看鱼')+' · '+river.tank.length,()=>this.inspect(null,river.tank[0]?.uid)));
      sheet.append(tank);
      sheet.append(list);
      for(const i of river.letters)sheet.append(el('p','',t(this.api.notes[i])));
    }
    this.refresh();
  }
  refresh(landing){
    if(this.tankView)return;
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
      this.result(landing);
      for(const b of this.decision.querySelectorAll('button'))b.disabled=!!this.busy;
      return;
    }
    this.lures.hidden=!idle||!!this.drag;
    if(idle&&this.bait===3&&!this.info.stock.rice)this.bait=0;
    for(const [i,b] of Array.from(this.lures.children).entries()){
      b.setAttribute('aria-pressed',String(i===this.bait));
      if(i===3){
        b.disabled=!this.info.stock.rice;
        const text=t(this.api.lures[i])+' ×'+(this.info.stock.rice||0);
        b.lastChild.textContent=text;
        b.title=t('每次抛竿用一份稻米，更容易钓到芦花鲫和季节鱼。');
        b.setAttribute('aria-label',text+' · '+b.title);
      }
    }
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
    if(document.hidden||this.awaySince)return;
    if(!this.available){this.close();return;}
    if(this.tankView){
      this.tankView.update(dt,innerWidth,innerHeight);
      this.movePointer();
      return;
    }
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
      const cue=danger?'松松手，别绷断了':weak?'按住收线':r.pull>.68&&r.level?'鱼在发力，松一点':
        !r.grip?'按住收线':'快到红色时松手';
      const label=t(cue);
      if(this.hint.textContent!==label)this.hint.textContent=label;
      this.meter.classList.toggle('river-danger',danger||weak);
    }
  }
  inspect(site,uid){
    if(this.tankView||this.busy||this.round||this.landed||!this.available)return false;
    const h=this.home,w=this.wrap;
    this.returnGuide=!!(this.active&&this.guideOpen);
    this.guideOffset=this.returnGuide?this.notes.scrollTop:0;
    if(!this.returnGuide){
      this.info=h.gardenInfo();
      if(!this.info.world||!this.info.river)return false;
      this.session={breed:this.info.breed,kind:this.info.kind};
      this.active=true;this.noticeTime=0;
      this.watch.hidden=this.marker.hidden=true;
      document.body.classList.add('river-time');
      h.ui.hideHud?.();
      window.addEventListener('keydown',this.keys,true);
      window.addEventListener('keyup',this.keys,true);
    }
    this.guideOpen=false;
    this.tankSite=site;
    this.tankView=new RiverTank(this.api,petEyeHeight(this.info));
    w.classList.add('river-underwater');
    w.classList.remove('river-reading','river-aiming');w.hidden=false;w.tabIndex=-1;
    w.setAttribute('aria-label',t('看鱼'));w.replaceChildren();
    const top=el('div','river-top');
    const exit=button('river-exit',t('返回'),()=>this.back(),icon('<path d="M14 7 5 16l9 9M5 16h22"/>'));
    exit.append(el('span','',t('返回')));
    const hint=el('div','tank-gaze');
    hint.innerHTML=icon('<path d="m7 12-4 4 4 4M25 12l4 4-4 4M12 7l4-4 4 4M12 25l4 4 4-4"/><circle cx="16" cy="16" r="4"/>');
    hint.setAttribute('aria-hidden','true');
    this.tankIndex=button('tank-index',t('鱼群记录'),()=>this.indexFish(),journal);
    top.append(exit,hint,this.tankIndex);
    this.cursor=el('div','tank-pointer');
    this.cursor.setAttribute('aria-hidden','true');
    this.record=el('div','tank-record');
    this.record.setAttribute('aria-live','polite');
    this.register=el('div','tank-register');this.register.hidden=true;
    w.append(top,this.cursor,this.record,this.register);
    this.showFish(uid||this.info.river.tank.at(-1)?.uid);
    this.record.hidden=!uid&&!!this.info.river.tank.length;
    this.tankView.update(0,innerWidth,innerHeight);this.movePointer();
    w.focus({preventScroll:true});return true;
  }
  showFish(uid,confirm=false){
    if(!this.tankView||this.busy)return;
    this.register.hidden=true;this.record.hidden=false;
    const tank=this.info.river.tank;
    const index=Math.max(0,tank.findIndex(v=>v.uid===uid)),entry=tank[index];
    if(this.tankResidents!==tank){
      this.tankView.fill(tank,entry?.uid);
      this.tankResidents=tank;
    }else this.tankView.selected=entry?.uid;
    this.record.replaceChildren();
    this.tankIndex.disabled=!entry;
    if(!entry){
      const hint=el('div','tank-data');
      hint.append(el('strong','',t('鱼缸里还没有鱼')),el('span','',t('去小桥边钓鱼，钓到后选「放进鱼缸」。')));
      this.record.append(hint,button('',t(this.info.river.landed?'先看看鱼篓里的收获吧':'去钓鱼'),()=>{
        this.close();this.open();
      }));
      return;
    }
    const f=this.api.fish(entry.id),data=el('div','tank-data');
    data.append(el('strong','',t(f.name)+' · '+size(entry)),
      el('span','',rarity(f)+' · '+t('入缸')+' '+date(entry)));
    this.record.append(data);
    if(!confirm){
      if(this.info.river.landed){
        this.record.append(button('',t('先看看鱼篓里的收获吧'),()=>{this.close();this.open();}));
      }else this.record.append(button('',t('放生'),()=>this.showFish(entry.uid,true)));
      if(this.tankSite)this.record.append(button('tank-call',t('一起看鱼'),()=>{
        const item=this.tankSite;this.close();this.home.invite(item);
      }));
    }else{
      this.record.append(button('',t('取消'),()=>this.showFish(entry.uid)),
        button('tank-free',t('确认放生'),()=>this.freeFish(entry)));
    }
  }
  async freeFish(entry){
    if(this.busy||!this.tankView)return;
    const old=this.tankView;
    const result=await this.request('riverFree',{uid:entry.uid,id:entry.id});
    if(!this.tankView||this.tankView!==old)return;
    this.tankResidents=null;
    const backup=this.info.river.tank.at(-1)?.uid;
    this.showFish(result?backup:entry.uid);
    if(result)this.sfx('riverSplash');
    else this.record.append(el('span','',t(this.notice)));
  }
  movePointer(){
    const at=this.tankView.position(this.tankView.selected);
    this.cursor.hidden=!at||!this.register.hidden||this.record.hidden;
    if(this.cursor.hidden)return;
    const x=innerWidth*(1+at.x)/2,y=innerHeight*(1-at.y)/2-Math.min(54,innerHeight*.064);
    const dir=x<9?90:x>innerWidth-9?-90:y<12?180:0;
    this.cursor.style.transform='translate3d('+(clamp(x,10,innerWidth-10)-6)+'px,'+
      clamp(y,12,innerHeight-20)+'px,0) rotate('+dir+'deg)';
  }
  indexFish(){
    if(this.busy)return;
    const list=this.register;
    list.hidden=!list.hidden;this.record.hidden=!list.hidden;
    if(list.hidden)return;
    list.replaceChildren();
    const tank=this.info.river.tank;
    const head=el('header');
    head.append(el('strong','',t('鱼群记录')+' · '+tank.length),
      button('',t('关闭'),()=>this.indexFish(),icon('<path d="m9 9 14 14M9 23 23 9"/>')));
    list.append(head);
    for(const [i,v] of tank.entries()){
      const f=this.api.fish(v.id);
      const b=button('tank-find',t(f.name)+' · '+size(v),()=>this.showFish(v.uid),specimenIcon(f,true));
      b.setAttribute('aria-pressed',String(v.uid===this.tankView.selected));
      const record=el('div','tank-data');
      record.append(el('strong','',t(f.name)+' · '+size(v)),el('span','',date(v)));
      b.append(record,el('small','','#'+(i+1)));
      list.append(b);
    }
    list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  }
  leaveTank(){
    this.tankView?.dispose();this.tankView=null;
    this.gaze=null;this.tankResidents=null;this.tankSite=null;
    this.wrap.classList.remove('river-underwater');
  }
  aquarium(w){
    const tank=w.crops?.info?.river?.tank||emptyTank;
    if(this.tankList===tank&&this.tankGroup===w.fish)return;
    this.tankList=tank;this.tankGroup=w.fish;
    for(const [i,c] of w.fish.entries()){
      const record=tank.at(-1-i%2);
      const f=this.api.fish(record?.id);
      if(c.riverFish===(record?.uid||null))continue;
      if(c.specimen){release(c.specimen);c.specimen=null;}
      for(const mesh of c.children)mesh.visible=false;
      c.riverFish=record?.uid||null;
      if(f){
        c.specimen=specimen(w.mats,f,record.seed);
        const limit=tankLimits[f.id]||.78;
        c.specimen.scale.multiplyScalar(Math.min(limit,.457+.01*(record.cm||17)));c.add(c.specimen);
      }
    }
  }
  frame(camera){
    const h=this.home,w=h.world;
    if(!this.scene||this.tankView)return;
    this.aquarium(w);
    this.watch.hidden=true;
    const passing=h.refuge?.task||h.welcome||h.company?.meeting||h.company?.pair;
    if(!this.active&&!passing&&this.available&&h.ui.free()&&!h.navigator?.openPanel&&!h.navigator?.lapsing&&!w.exterior){
      const at=w.aim||h.walk.at;
      const site=h.layout.items.filter(f=>f.type==='aquarium'&&(f.deck||0)===(w.deck||0)&&gap(f,at)<3.63)
        .sort((a,b)=>gap(a,at)-gap(b,at))[0];
      if(site){
        this.tankSite=site;
        this.watch.hidden=!this.place(this.watch,this.p.set(site.x,(site.deck?3:0)+1.53,site.z),camera);
      }
    }
    this.scene.animate(w.t,w,this);
    if(this.active){
      const p=this.project.copy(this.scene.rod.float.position);
      p.y=.049;
      this.pin.hidden=!this.drag?.aim;
      if(!this.pin.hidden)this.place(this.pin,p,camera);
      return;
    }
    if(passing||!this.available||!h.ui.free()||h.navigator?.openPanel||h.navigator?.lapsing||
      h.walk.at.z<17.82&&w.aim?.z<18.87){
      this.marker.hidden=true;return;
    }
    const p=h.walk.at.z>=17.82?h.walk.at:w.aim;
    const spot=this.api.spots[0];
    this.marker.hidden=gap(spot,p)>3.92||!this.place(this.marker,this.p.set(spot.x,.59,21.924),camera);
  }
  place(node,p,camera){
    this.home.world.group.localToWorld(p).project(camera);
    if(Math.abs(p.z)>1)return false;
    const x=Math.round((1+p.x)*innerWidth*.5),y=Math.round((1-p.y)*innerHeight*.5);
    if((node===this.marker||node===this.watch)&&(x<44||x>innerWidth-44||y<105||y>innerHeight-92))return false;
    node.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)';
    return true;
  }
  back(){
    if(!this.active)return false;
    if(this.tankView){
      if(!this.register.hidden){this.indexFish();return true;}
      if(this.returnGuide){
        this.leaveTank();this.build();this.showWater();this.notebook(true);
        this.notes.scrollTop=this.guideOffset;
      }else this.close();
      return true;
    }
    if(this.guideOpen)this.notebook(false);else this.close();
    return true;
  }
  close(){
    this.watch.hidden=this.marker.hidden=true;
    if(!this.active)return;
    const h=this.home;
    if(this.round&&!this.round.done&&!this.busy){
      const req={...this.session,op:'riverCancel',serial:this.round.plan.serial};
      Promise.resolve(h.api.gardenAct(req)).catch(()=>{});
    }
    if(this.tankView)this.leaveTank();
    this.session=null;this.busy=null;this.guideOpen=false;this.awaySince=null;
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
    this.watch.remove();this.marker.remove();this.wrap.remove();
  }
}
