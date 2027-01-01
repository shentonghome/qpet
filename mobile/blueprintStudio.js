import {charm} from './charms.js';
import {stains} from './blueprintBoard.js';
import {HouseTour} from './blueprintTour.js';
import {arrange,auditPlan,selectHouse} from './blueprintDraft.js';
import {BuildGuide} from './blueprintPreview.js';
import {gardenTouch} from './gardenTouch.js';
import {carryMounts} from './wallMount.js';
import './blueprintLabels.js';

const H=globalThis.QPetHabitat||globalThis.window.QPetHabitat,B=H.blueprint;
const tr=text=>window.qpetI18n?.t(text)||text;
const countText=(key,n)=>window.qpetI18n?.format(key,n)||key.replace('{0}',n);
const copy=v=>JSON.parse(JSON.stringify(v));
const keys=['猫咪小屋','汪汪小屋','从空屋开始'];
const cards=['cat','dog','empty'];
const details=['窗边晒太阳，爬高再钻进小帐篷','宽敞的跑道、门廊和小狗木屋','保留外壳和花园，房间由你来画'];
const wood=['素底','枫木','胡桃木','白瓷','青瓷','石板','竖铺'];
const tools={
  wall:['墙','沿着想要的墙线拖动，转弯也可以','M4 20V4h10v6h6v10M4 13h5'],
  move:['挪动','拖动内墙、门或窗，调整它的位置','M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3'],
  door:['装门','点内墙开门，留出两侧通道','M3 21h18M5 21V4h14v17M5 4l9 3v14M11 14h.1'],
  window:['内窗','点内墙开窗，外窗位置保持不变','M4 4h16v15H4zM3 20h18M12 4v15M4 11h16'],
  brush:['铺地','拖出一片区域，铺上喜欢的地材','M4 4h16v16H4zM4 9h16M4 15h16M12 4v5M8 9v6M16 9v6M12 15v5'],
  fill:['整间','点房间铺满地面，遇到门口停下','M4 13l9-9 7 7-9 9zM4 13h13M5 3l7 7M20 17v3'],
  stairs:['楼梯','从下往上拖出楼梯，自动搭好二楼','M2 20h20M3 20v-4h5v-4h5V8h5V4h3v16M3 10l7-7M4 3h6v6'],
  void:['挑空','在二楼拖出挑空区，铺地可补回来','M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M8 12h8M12 8v8'],
  erase:['擦除','点门窗、墙段或楼梯拆除，保留铺地','M3 15L15 3l6 6L9 21zM7 11l6 6M9 21h12'],
  rub:['擦地板','拖动擦去地材，保留楼板','M3 15L15 3l6 6L9 21zM7 11l6 6M9 21h12'],
  pan:['平移','拖动房间，双指或滚轮缩放','M5 12V8a2 2 0 0 1 4 0v3-6a2 2 0 0 1 4 0v6-4a2 2 0 0 1 4 0v5-2a2 2 0 0 1 4 0v5a7 7 0 0 1-7 7h-2c-4 0-7-4-9-8-1-2 1-4 3-2l2 2']
};
const icon=path=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const button=(id,title,ch)=>`<button type="button" id="${id}" title="${title}" aria-label="${title}">${ch}</button>`;
function houseIcon(i){
  const roof=['#397975','#ae5141','#7088a2'][i];
  const ears=i===0?'<path d="M14 29V6l16 14M45 20 62 6v23" fill="#477d7a"/>':i===1?
    '<path d="M21 15Q4 10 4 30q8 8 15-8M55 15q17-5 17 15-8 8-15-8" fill="#ba654c"/>':'';
  return `<svg viewBox="0 0 76 60" aria-hidden="true"><ellipse cx="38" cy="52" rx="34" ry="5" fill="#96654129"/>
    <g stroke="#604234" stroke-linejoin="round" stroke-width="2.2">${ears}
    <path d="M13 49V24L37 9l26 15v25q0 3-3 3H16q-3 0-3-3Z" fill="${i===2?'#dae8f0':'#ffdda0'}"/>
    <path d="M6 27 35 6q3-2 6 0l29 21-4 5L38 14 10 32Z" fill="${roof}"/>
    <path d="M29 52V39a9 9 0 0 1 18 0v13" fill="${roof}"/>
    <circle cx="38" cy="23" r="4" fill="#ffe6a1"/>
    <path d="M17 33h7v8h-7zM52 33h7v8h-7z" fill="#e0f4ed"/></g>
    ${i===2?'<g stroke="#775137" stroke-linecap="round" stroke-width="3"><path d="m51 48 17-22 5 4-17 22-7 4z" fill="#edb654"/><path d="m64 32 5 4"/></g>':''}</svg>`;
}
const choices=()=>cards.slice(0,2).map((style,i)=>`<button type="button" data-house="${style}">${houseIcon(i)}<span>${keys[i]}</span></button>`).join('');
// Keep the numeral stable across locales. Highlight the physical slab as
// well as the label so the current deck is apparent at a glance.
function levelMark(deck){
  return '<svg aria-hidden="true" viewBox="0 0 24 23" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">'+
    '<path d="m2 14 10-5 10 5v2l-10 5-10-5Z" fill="'+(!deck?'#63bec0':'#f5ecda')+'"/>'+
    '<path d="m2 14 10 5 10-5M12 19v2"/>'+
    '<path d="m2 7 10-5 10 5v2l-10 5L2 9Z" fill="'+(deck?'#63bec0':'#fff9ed')+'"/>'+
    '<path d="m2 7 10 5 10-5M12 12v2"/></svg><b translate="no">'+(deck+1)+'F</b>';
}
const layout=`
  <dialog id="moveIn" aria-labelledby="chooseHome" hidden>
    <div id="houseSample" role="img" aria-label="拖动环看房子"></div>
    <header>
      ${button('moveInLater','返回',charm('cancel'))}
      <strong id="chooseHome">挑一座新家</strong>
      <div id="sampleFloors" class="floor-tabs" hidden>
        <button type="button" data-sample="0" aria-label="一楼">${levelMark(0)}</button><button type="button" data-sample="1" aria-label="二楼">${levelMark(1)}</button>
      </div>
    </header>
    <article>
      <div id="houseOptions">${choices()}</div>
      <div id="housePlans" hidden>
        <button type="button" data-plan="preset">${charm('home')}<span>拎包入住</span></button>
        <button type="button" data-plan="empty">${charm('brush')}<span>从空屋开始</span></button>
      </div>
      <p id="houseIntro"></p><p id="houseScope" hidden></p>
      <p id="moveInError" role="alert" hidden></p>
      <footer>
        <button type="button" id="tourHome"><b>进去看看</b>${charm('next')}</button>
        <button type="button" id="tourBack" aria-label="小屋外观" hidden>${charm('prev')}</button>
        <button type="button" id="moveInConfirm" hidden>${charm('paw')}<b>搬进新家</b></button>
      </footer>
    </article>
  </dialog>`;
const bar=`
  <div id="buildTools" hidden>
    <div class="build-head">
      <button type="button" id="planBack">${charm('prev')}<span>家具</span></button>
      <button type="button" id="testPlan">${charm('paw')}<span>试走</span></button>
      <button type="button" id="planPresets">${charm('home')}<span>换户型</span></button>
    </div>
    <div id="planStatus" role="status"></div>
    <div id="buildCheck" hidden>
      <button type="button" id="planCancel">取消</button>
      <button type="button" id="planApply">${charm('check')}<span>安装</span></button>
    </div>
        <div class="plan-pencils">${Object.entries(tools).map(([tool,[word,tip,d]])=>`<button type="button" data-pencil="${tool}" title="${tip}">${icon(d)}<span>${word}</span></button>`).join('')}</div>
        <div class="plan-stains" hidden>${wood.map((word,i)=>`<button type="button" data-stain="${i}"><i style="--timber:${stains[i]}"></i><span>${word}</span></button>`).join('')}</div>
    <div class="build-foot">
      <button type="button" id="clearHouse">清空室内</button>
      <button type="button" id="restoreSketch" hidden>打开草稿</button>
      <button type="button" id="saveSketch">${charm('storage')}<span>存草稿</span></button>
    </div>
  </div>`;

export class BlueprintStudio{
  constructor(d){
    this.d=d;this.h=d.home;this.$=d.$;
    const $=this.$;
    d.root.insertAdjacentHTML('beforeend',layout);
    $('.drawer').insertAdjacentHTML('beforeend',bar);
    $('.room-lenses').insertAdjacentHTML('afterbegin',button('floorCycle','换楼层，点找回伙伴恢复跟随',levelMark(0)));
    $('#draftPad').insertAdjacentHTML('afterend','<div id="studioLevel" class="floor-tabs"><button type="button" data-deck="0" aria-label="一楼">'+levelMark(0)+'</button><button type="button" data-deck="1" aria-label="二楼">'+levelMark(1)+'</button></div>');
    this.chooser=$('#moveIn');
    this.panel=$('#buildTools');
    this.chooser.oncancel=e=>{e.preventDefault();this.leave();};
    this.chooser.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||this.saving||this.tour?.status==='entering')return;
      if(b.dataset.house)this.choose(b.dataset.house);
      if(b.dataset.plan)this.choose(b.dataset.plan==='empty'?'empty':this.shell,true);
      if(b.id==='tourHome')this.choose(this.kind,true);
      if(b.id==='tourBack')this.choose(this.shell,false);
      if(b.dataset.sample!==undefined)this.sampleFloor(+b.dataset.sample);
      if(b.id==='moveInConfirm')this.moveIn();
      if(b.id==='moveInLater')this.leave();
    };
    this.bindTour();
    $('#openBlueprint').onclick=()=>this.open?this.back():this.start();
    $('#floorCycle').onclick=()=>this.switchLevel(false);
    $('#studioLevel').onclick=e=>{
      const b=e.target.closest('[data-deck]');
      if(!b||+b.dataset.deck===this.level||d.pending||d.drag||d.saving)return;
      if(!d.draft?.plan?.stairs&&!this.open)this.start();
      this.switchLevel(true);
    };
    this.panel.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||!this.open||this.saving||d.drag||d.saving)return;
      const {pencil,stain}=b.dataset;
      if(pencil)this.tool(pencil);
      if(stain){this.stain=stain;this.syncTools();}
      switch(b.id){
        case 'planBack':this.close();break;
        case 'planApply':this.apply();break;
        case 'planCancel':this.cancelPreview();break;
        case 'testPlan':this.test();break;
        case 'saveSketch':this.saveSketch();break;
        case 'restoreSketch':this.restoreSketch();break;
        case 'planPresets':this.showChooser(H.styleOf(d.draft),true);break;
        case 'clearHouse':this.showChooser('empty',true);break;
      }
    };
  }
  bindTour(){
    const scene=this.$('#houseSample'),options=this.$('#houseOptions');
    let drag;
    this.chooser.addEventListener('pointerdown',e=>{
      if(!this.tour||drag||e.button!==0||!e.isPrimary)return;
      const swipe=options.contains(e.target);
      if(!swipe&&e.target!==scene)return;
      drag={x:e.clientX,y:e.clientY,id:e.pointerId,swipe};
      if(!swipe)scene.setPointerCapture(e.pointerId);
    });
    this.chooser.addEventListener('pointermove',e=>{
      if(!this.tour||drag?.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(drag.swipe){
        if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy))options.setPointerCapture(e.pointerId);
        return;
      }
      this.tour.orbit(dx/scene.clientWidth,dy/scene.clientHeight);
      drag.x=e.clientX;drag.y=e.clientY;
    });
    this.chooser.addEventListener('pointerup',e=>{
      if(drag?.id!==e.pointerId)return;
      const dx=e.clientX-drag.x;
      if(drag.swipe&&Math.abs(dx)>33&&Math.abs(dx)>Math.abs(e.clientY-drag.y)&&this.tour?.status==='choose')
        this.choose(this.shell==='cat'?'dog':'cat');
      drag=null;
    });
    this.chooser.addEventListener('pointercancel',()=>{drag=null;});
    this.chooser.addEventListener('close',()=>{drag=null;});
  }
  get level(){return this.d.world.floorChoice??this.d.world.deck??0;}
  update(){
    const {d,h}=this,$=this.$;
    if(this.chooser.open&&(!h.inRoom||this.source!==(this.replacing?d.draft:h.layout)))this.hideChooser();
    if(!this.chooser.open&&h.inRoom&&h.layout.moveIn&&!h.discovery?.preparing&&h.world.room&&!d.open&&!d.tray&&!h.game.active&&
      !h.book.open&&!h.observing&&!h.photo?.active&&!h.ui.snapshot().config.settingsOpen&&h.ui.ready()&&!this.saving)
      this.showChooser(h.layout.kind);
    if(this.chooser.open)this.tour.tick(h.dt);
    const stairs=!!(d.open?d.draft:h.layout)?.plan?.stairs;
    const deck=this.level;
    const status=(stairs?2:0)+deck+(d.pending?4:0);
    if(status!==this.stage){
      this.stage=status;
      $('#floorCycle').hidden=!stairs;
      const toggle=$('#floorCycle');
      toggle.innerHTML=levelMark(deck);
      toggle.setAttribute('aria-label',tr('切换楼层')+' · '+(deck+1)+'F');
      for(const b of $('#studioLevel').children){
        b.disabled=!!d.pending;
        b.setAttribute('aria-pressed',String(+b.dataset.deck===deck));
      }
    }
  }
  showChooser(kind,replacing=false,replay=false){
    const {d,h,$}=this;
    if(this.chooser.open)return;
    this.replacing=replacing;
    this.replay=replay;
    this.source=replacing?d.draft:h.layout;
    this.floor=0;
    this.shell=H.styleOf(this.source);
    this.tour=new HouseTour(this,replacing);
    if(this.guide)this.guide.root.visible=false;
    this.choose(kind,kind==='empty');
    if(!replacing)d.tray=true;
    this.chooser.hidden=false;
    this.chooser.showModal();
    $('#moveInLater').focus({preventScroll:true});
  }
  sampleFloor(deck){
    this.floor=deck;
    this.tour.preview(this.proposal,this.inside,deck);
    for(const b of this.$('#sampleFloors').children)b.setAttribute('aria-pressed',String(+b.dataset.sample===deck));
    this.$('#houseIntro').textContent=deck&&this.kind==='empty'?'虚线内可铺设楼板，搭好楼梯后通行':
      this.inside?details[cards.indexOf(this.kind)]:'拖动环看房子';
  }
  choose(kind,inside=false){
    const $=this.$,empty=kind==='empty';
    this.inside=inside;
    if(!empty)this.shell=kind;
    if(!this.proposal||kind!==this.kind)this.proposal=selectHouse(this.source,this.shell,empty,!this.replacing);
    this.kind=kind;
    if(!inside)this.floor=0;
    $('#chooseHome').textContent=this.replay?'重看小屋 · 仅预览':inside?keys[cards.indexOf(this.shell)]:this.replacing?'预览新户型':'挑一座新家';
    $('#houseOptions').hidden=$('#tourHome').hidden=inside;
    $('#tourBack').hidden=$('#sampleFloors').hidden=$('#housePlans').hidden=$('#moveInConfirm').hidden=!inside;
    this.sampleFloor(this.floor);
    for(const b of $('#houseOptions').children){
      b.setAttribute('aria-pressed',String(b.dataset.house===kind));
      b.classList.toggle('suggested',this.source.kind===b.dataset.house);
    }
    for(const b of $('#housePlans').children)b.setAttribute('aria-pressed',String(b.dataset.plan===(empty?'empty':'preset')));
    const ids=new Set(this.source.items.map(f=>f.id));
    const packed=this.proposal.stored.filter(f=>ids.has(f.id)).length;
    const explain=!this.replay&&(this.replacing||packed>0||this.source.plan);
    $('#houseScope').hidden=!inside||!explain;
    if(explain){
      const house=this.source.kind==='cat'?'仅替换猫宅两层室内':'仅替换狗宅两层室内';
      $('#houseScope').textContent=[tr(house),countText('将收起 {0} 件家具',packed),
        tr('花园、另一栋房、伙伴、收藏和个人进度都会保留'),this.replacing?tr('保存前可撤销'):''].filter(Boolean).join(' · ');
    }
    const overflow=!this.replay&&(this.proposal.stored.length>H.capacity||this.proposal.items.length>H.capacity);
    $('#moveInError').hidden=!overflow;
    $('#moveInError').textContent=overflow?'先从收纳箱取出一件吧':'';
    $('#moveInConfirm').disabled=overflow;
    $('#moveInConfirm b').textContent=this.replay?'回家看引导':this.replacing?(empty?'清空室内':'使用此户型'):empty?'动手创造':'搬进新家';
  }
  leave(){
    if(this.saving||this.tour?.status==='entering')return;
    const replacing=this.replacing||this.replay;
    this.hideChooser();
    if(!replacing&&this.h.enabled)this.$('#worldMode').click();
  }
  hideChooser(committed=false){
    this.tour?.dispose();
    this.tour=null;
    if(this.guide)this.guide.root.visible=true;
    if(!committed&&this.d.world.room){
      const original=this.replacing?this.d.draft:this.h.layout;
      if(original&&original!==this.d.world.layout)this.d.world.setLayout(original);
    }
    if(this.chooser.open)this.chooser.close();
    this.chooser.hidden=true;
    this.source=this.proposal=null;
    if(!this.replacing)this.d.tray=false;
    this.replacing=false;
    this.replay=false;
  }
  async moveIn(){
    const {d,h,$,source,proposal}=this;
    if(this.saving||!source||!this.inside||$('#moveInConfirm').disabled)return;
    // A replay is a view-only preview. Never install the proposal, emit a
    // move-in reward, or run enter(), which seats a new resident at the gate.
    if(this.replay){
      this.hideChooser();
      h.discovery.request='review';
      return;
    }
    if(this.replacing){
      if(source!==d.draft)return;
      this.hideChooser(true);
      this.install(proposal,0);
      this.tool('wall');
      this.notice('预览中，点保存后才会入住');
      return;
    }
    if(h.layout!==source)return;
    this.saving=true;this.chooser.inert=true;
    let ok;
    try{ok=await h.api.saveLayout(proposal);}catch{ok=false;}
    finally{this.saving=false;this.chooser.inert=false;}
    if(h.layout!==source)return;
    if(!ok){
      $('#moveInError').textContent='没有保存成功，请再试一次';$('#moveInError').hidden=false;
      return;
    }
    h.layout=h.api.homeLayout();
    this.source=h.layout;
    h.api.homeChange?.({op:'daybook',kind:h.layout.kind,breed:h.ui.snapshot().state.pet.breed,id:'moveIn'});
    h.stopRoute('move-in');
    h.walk.setFloor(h.layout,h.walk.space.radius);
    h.recenter();
    if(!h.inRoom||!this.tour){this.hideChooser();return;}
    d.world.setLayout(h.layout);
    d.ui.foley?.('finish');
    this.tour.enter();
  }
  finishMove(){
    const {h,d,kind}=this;
    this.hideChooser(true);
    h.delay=10;
    h.discovery?.movedIn();
    if(kind==='empty'){
      d.begin();
      if(d.open)this.start();
    }
  }
  switchLevel(editing){
    if(this.turning)return;
    const {d,h}=this;
    const stage=document.getElementById('stage');
    if(!stage||!document.startViewTransition||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      return this.cycle(editing);
    // Blend one compositor snapshot into the new cutaway. No duplicated
    // scene, transparent floor stack or extra WebGL render is needed.
    const previous=editing?d.draft:h.layout;
    const change=()=>{
      if(previous===(editing?d.draft:h.layout))this.cycle(editing);
    };
    document.documentElement.classList.add('qpet-level-turn');
    const done=()=>{
      this.turning=null;
      document.documentElement.classList.remove('qpet-level-turn');
    };
    try{
      this.turning=document.startViewTransition(change);
      this.turning.finished.then(done,done);
    }catch{done();change();}
  }
  cycle(editing){
    const {d,h}=this,w=h.world;
    if(editing){
      if(d.drag||d.pending||d.turning||d.saving||!d.draft||(!d.draft.plan?.stairs&&!this.open))return;
      const deck=1-this.level;
      w.floorChoice=w.deck=deck;
      if(deck&&d.zone.id==='garden')d.areaId=0;
      d.area(0);
      if(this.open){
        if(deck&&!d.draft.plan?.stairs)this.tool('brush');
        this.refresh();
      }
    }else{
      if(!h.layout.plan?.stairs||!h.inRoom||h.game.active||d.open||this.chooser.open)return;
      if(h.cinema)h.setCinema(false,true);
      if(!w.browseFloor(1-w.deck))return;
      h.focus=false;
      d.focus();
    }
    this.update();
    d.ui.foley?.('turn');
  }
  start(){
    const {d,$}=this;
    if(!d.open||d.drag||d.turning||d.saving||d.pending||!d.draft||this.open)return;
    d.select(null);
    this.open=d.world.building=true;
    this.guide=new BuildGuide(d.world);
    this.stain='1';this.pencil='wall';
    $('.drawer').classList.add('building');
    $('.drawer').scrollTop=0;
    this.panel.hidden=false;
    $('#openBlueprint').setAttribute('aria-pressed','true');
    d.areaId=0;d.area(0);
    this.refresh();
    $('#planBack').focus({preventScroll:true});
  }
  close(){
    if(!this.open)return;
    const {d,$}=this;
    d.interrupt();
    if(this.chooser.open)this.hideChooser();
    this.open=d.world.building=false;
    $('#openBlueprint').setAttribute('aria-pressed','false');
    this.guide.clear();this.guide=this.plan=this.report=this.pending=null;
    $('.drawer').classList.remove('building');
    this.panel.hidden=true;
    $('#studioSave').disabled=false;
    if(!d.draft.plan?.stairs)d.world.floorChoice=d.world.deck=0;
    d.area(0);d.tab(d.category);
    if(d.open)$('#openBlueprint').focus({preventScroll:true});
  }
  back(){
    if(this.saving)return true;
    if(this.chooser.open){this.leave();return true;}
    if(!this.open)return false;
    if(this.pending)this.cancelPreview();
    else this.close();
    return true;
  }
  tool(key){
    this.pencil=key;
    this.syncTools();
    this.cancelPreview();
  }
  syncTools(){
    const {panel,$}=this;
    for(const b of panel.querySelectorAll('[data-pencil]')){
      b.setAttribute('aria-pressed',String(b.dataset.pencil===this.pencil));
      b.disabled=b.dataset.pencil==='void'&&!this.level;
    }
    for(const b of panel.querySelectorAll('[data-stain]'))b.setAttribute('aria-pressed',String(b.dataset.stain===this.stain));
    $('.plan-stains').hidden=!['brush','fill'].includes(this.pencil);
  }
  notice(text='',error=false){
    const el=this.$('#planStatus');
    el.textContent=text||tools[this.pencil][1];el.classList.toggle('problem',error);
  }
  refresh(){
    const {d,$}=this;
    this.plan=d.draft.plan||B.preset(H.styleOf(d.draft),false,false);
    if(!this.level&&this.pencil==='void')this.pencil='brush';
    $('#restoreSketch').hidden=!this.h.layout.sketch;
    this.syncTools();this.cancelPreview();
  }
  paint(preview=null,points=null){
    if(!this.open||!this.plan)return;
    this.$('#testPlan').setAttribute('aria-pressed',String(!!this.report));
    this.guide.draw(this.plan,this.level,this.pencil,preview,points,this.report);
  }
  cancelPreview(){
    if(this.paintHandle)cancelAnimationFrame(this.paintHandle);
    this.paintHandle=this.pending=this.stroke=this.report=null;
    this.$('#buildCheck').hidden=true;
    this.$('#studioSave').disabled=false;
    this.paint();
    if(this.open)this.notice(this.level&&!this.plan?.stairs?'虚线内可铺设楼板，搭好楼梯后通行':'');
  }
  mutate(points){
    const plan=copy(this.plan),level=this.level;
    const a=points[0],b=points.at(-1);
    let ok=false;
    switch(this.pencil){
      case 'wall':ok=B.draw(plan,level,points);break;
      case 'move':ok=B.move(plan,level,a,b);break;
      case 'door':case 'window':ok=B.aperture(plan,level,b,this.pencil);break;
      case 'rub':ok=B.paint(plan,level,a,b,'0');break;
      case 'fill':case 'brush':case 'void':ok=B.paint(plan,level,a,b,this.pencil==='void'?'.':this.stain,this.pencil==='fill');break;
      case 'stairs':ok=B.staircase(plan,a,b,plan.stairs?.q||0);break;
      case 'erase':{
        const box=B.stairBox(plan);
        if(box&&Math.abs(box.x-b.x)<box.w*.5&&Math.abs(box.z-b.z)<box.d*.5){
          delete plan.stairs;ok=B.touch(plan);
        }else ok=B.erase(plan,level,b);
        break;
      }
    }
    return ok?plan:null;
  }
  preview(points){
    if(!this.stroke)this.cancelPreview();
    this.stroke=points;
    if(this.paintHandle)return;
    this.paintHandle=requestAnimationFrame(()=>{
      this.paintHandle=null;
      if(this.open&&this.stroke)this.paint(this.mutate(this.stroke),this.stroke);
    });
  }
  edit(points){
    if(!this.open||this.saving)return;
    this.cancelPreview();
    const plan=this.mutate(points);
    if(!plan){
      if(this.pencil==='stairs')this.notice('楼梯两端需要空地，试试往屋里挪',true);
      else if(['door','window'].includes(this.pencil))this.notice('选一段较长的内墙，避开拐角',true);
      else if(this.pencil==='erase')this.notice('点中要拆的墙段、门窗或楼梯',true);
      return;
    }
    const draft=this.d.draft;
    const carried=this.pencil==='move'?carryMounts(draft,this.plan,this.level,points[0],points.at(-1)):draft;
    const proposal=arrange(carried,plan);
    if(proposal.stored.length>H.capacity)return this.notice('先从收纳箱取出一件吧',true);
    const packed=proposal.stored.length-this.d.draft.stored.length;
    this.pending=proposal;
    if(['erase','door','window','stairs'].includes(this.pencil)||packed||carried!==draft){
      this.paint(plan,points);
      this.$('#buildCheck').hidden=false;
      this.$('#studioSave').disabled=true;
      this.$('#planApply span').textContent=this.pencil==='erase'?'拆除':'确认';
      this.notice(packed?countText('将收起 {0} 件家具',packed):carried!==draft?'墙上的摆件会一起移动':'请先确认或取消预览');
    }else this.apply();
  }
  apply(){
    if(!this.pending)return;
    const packed=this.pending.stored.length-this.d.draft.stored.length;
    this.install(this.pending);
    gardenTouch(['erase','wall','move','stairs'].includes(this.pencil)?'heavyPlace':'lightPlace');
    this.d.ui.foley?.(['brush','fill','void','rub'].includes(this.pencil)?'paint':this.pencil==='erase'?'store':'build');
    if(packed)this.notice(countText('已收起 {0} 件家具，可撤销',packed));
    else if(this.pencil==='stairs')this.notice('切换到 2F 可布置二楼，也可以留出挑空');
  }
  install(next,deck=this.level){
    const {d}=this;
    d.change();d.draft=next;
    d.world.setLayout(next);
    d.world.floorChoice=d.world.deck=deck;
    this.refresh();
    d.tab(d.category);
  }
  test(required=false){
    if(this.report&&!required){this.cancelPreview();return;}
    this.cancelPreview();
    const result=this.report=auditPlan(this.d.draft);
    const first=result.blocked[0];
    if(first){
      const w=this.d.world;
      w.deck=w.floorChoice=H.deckOf(first.goal);
      Object.assign(w.editShift,{x:first.goal.x-this.d.zone.x,z:first.goal.z-this.d.zone.z});
    }
    this.paint();
    if(result.overflow)this.notice('先从收纳箱取出一件吧',true);
    else if(first?.key==='stairs'||(!result.connected&&this.plan.stairs))
      this.notice('检查楼梯两端、挑空区和门洞',true);
    else if(!result.connected)this.notice('有房间进不去，开一扇门或加宽过道',true);
    else if(first)this.notice('红叉处走不到，请留出一条路',true);
    else this.notice('小爪印走通啦，可以预览新家了');
    return result.ok;
  }
  async saveSketch(){
    const {h,d,$}=this;
    const archive={...h.layout,sketch:B.clean(this.plan)};
    const original=d.draft;
    this.saving=true;this.panel.inert=true;
    let ok;
    try{ok=await h.api.saveLayout(archive);}catch{ok=false;}
    finally{this.saving=false;this.panel.inert=false;}
    if(!this.open||d.draft!==original)return;
    if(!ok)return this.notice('没有保存成功，请再试一次',true);
    h.layout.sketch=d.draft.sketch=archive.sketch;
    $('#restoreSketch').hidden=false;
    this.notice('图纸已存为草稿，住着的小屋没有改变');
    d.ui.foley?.('store');
  }
  restoreSketch(){
    const plan=B.clean(this.h.layout.sketch);
    if(!plan)return;
    const proposal=arrange(this.d.draft,plan);
    if(proposal.stored.length>H.capacity)return this.notice('先从收纳箱取出一件吧',true);
    this.install(proposal,0);
  }
}
