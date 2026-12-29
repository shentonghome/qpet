import {charm} from './charms.js';
import {BlueprintBoard,stains} from './blueprintBoard.js';
import {arrange,auditPlan,selectHouse} from './blueprintDraft.js';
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
  wall:['画墙','沿着想要的墙线拖动，转弯也可以','M4 20V4h10v6h6v10M4 13h5'],
  move:['挪动','拖动内墙、门或窗，调整它的位置','M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3'],
  door:['装门','点内墙开门，留出两侧通道','M3 21h18M5 21V4h14v17M5 4l9 3v14M11 14h.1'],
  window:['内窗','点内墙开窗，外窗位置保持不变','M4 4h16v15H4zM3 20h18M12 4v15M4 11h16'],
  brush:['铺地','拖出一片区域，铺上喜欢的地材','M4 4h16v16H4zM4 9h16M4 15h16M12 4v5M8 9v6M16 9v6M12 15v5'],
  fill:['整间','点房间铺满地面，遇到门口停下','M4 13l9-9 7 7-9 9zM4 13h13M5 3l7 7M20 17v3'],
  stairs:['楼梯','从下往上拖出楼梯，自动搭好二楼','M2 20h20M3 20v-4h5v-4h5V8h5V4h3v16M3 10l7-7M4 3h6v6'],
  void:['挑空','在二楼拖出挑空区，铺地可补回来','M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M8 12h8M12 8v8'],
  erase:['擦除','点门窗、墙段或楼梯拆除，保留铺地','M3 15L15 3l6 6L9 21zM7 11l6 6M9 21h12'],
  pan:['平移','拖动图纸，双指或滚轮缩放','M5 12V8a2 2 0 0 1 4 0v3-6a2 2 0 0 1 4 0v6-4a2 2 0 0 1 4 0v5-2a2 2 0 0 1 4 0v5a7 7 0 0 1-7 7h-2c-4 0-7-4-9-8-1-2 1-4 3-2l2 2']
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
const choices=(key='house')=>cards.map((style,i)=>`<button type="button" data-${key}="${style}">${houseIcon(i)}<span>${keys[i]}</span></button>`).join('');
const layout=`
  <dialog id="moveIn" aria-labelledby="chooseHome" hidden>
    <article>
      <header><strong id="chooseHome">挑一座新家</strong>${button('moveInLater','返回',charm('cancel'))}</header>
      <canvas id="houseSample" width="880" height="600"></canvas>
      <div id="houseOptions">${choices()}</div>
      <div id="houseShell" hidden><span>小屋外观</span><button type="button" data-shell="cat">猫咪小屋</button><button type="button" data-shell="dog">汪汪小屋</button></div>
      <p id="houseIntro"></p><p id="moveInError" role="alert" hidden></p>
      <button type="button" id="moveInConfirm">${charm('paw')}<b>搬进新家</b></button>
    </article>
  </dialog>
  <section id="blueprint" role="dialog" aria-modal="true" aria-labelledby="planTitle" hidden>
    <article>
      <header>${button('planBack','返回',charm('prev'))}<strong id="planTitle">小屋图纸</strong>
        ${button('planUndo','撤销',charm('undo'))}${button('planRedo','重做',charm('undo'))}
        <button type="button" id="planApply">${charm('check')}<b>立体预览</b></button>
      </header>
      <div class="plan-paper">
        <div class="plan-rule">
          <div class="bp-decks">
            <button type="button" data-deck="0">1F</button><button type="button" data-deck="1">2F</button>
          </div>
          <button type="button" id="testPlan">${charm('paw')}<span>试走</span></button>
          <div class="bp-zoom">
            ${button('planSmaller','缩小','−')}${button('planCenter','重置视角','1×')}${button('planLarger','放大','+')}
          </div>
        </div>
        <canvas id="planBoard" width="1584" height="1080" aria-label="小屋图纸"></canvas>
        <div class="plan-bottom"><span id="planBox"></span><span id="planStep">每格 40 cm</span></div>
      </div>
      <div class="plan-tools">
        <div id="planStatus" role="status"></div>
        <div class="plan-pencils">${Object.entries(tools).map(([tool,[word,tip,d]])=>`<button type="button" data-pencil="${tool}" title="${tip}">${icon(d)}<span>${word}</span></button>`).join('')}</div>
        <div class="plan-stains" hidden>${wood.map((word,i)=>`<button type="button" data-stain="${i}"><i style="--timber:${stains[i]}"></i><span>${word}</span></button>`).join('')}</div>
        <footer>
          <button type="button" id="planPresets">${charm('home')}<span>换户型</span></button>
          <button type="button" id="restoreSketch" hidden>打开草稿</button>
          <button type="button" id="saveSketch">${charm('storage')}<span>存草稿</span></button>
        </footer>
      </div>
      <aside id="presetSheet" hidden><strong>预览新户型</strong><div>${choices('preset')}</div>
        <p>花园保留，多余家具收入箱子，保存前可撤销</p>
        <div><button type="button" id="presetBack">取消</button><button type="button" id="presetOk">使用此户型</button></div>
      </aside>
    </article>
  </section>`;

export class BlueprintStudio{
  constructor(d){
    this.d=d;this.h=d.home;this.$=d.$;
    const $=d.$;
    d.root.insertAdjacentHTML('beforeend',layout);
    $('.room-lenses').insertAdjacentHTML('afterbegin',button('floorCycle','换楼层，点找回伙伴恢复跟随','1F'));
    $('#editHint').insertAdjacentHTML('afterbegin',`<button id="openBlueprint" type="button">${charm('brush')}<span>小屋图纸</span></button>
      <button id="studioLevel" type="button" hidden title="切换楼层">1F</button>`);
    this.chooser=$('#moveIn');
    this.panel=$('#blueprint');
    this.chooser.oncancel=e=>{e.preventDefault();this.leave();};
    this.chooser.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||this.saving)return;
      if(b.dataset.house)this.choose(b.dataset.house);
      if(b.dataset.shell){this.shell=b.dataset.shell;this.choose('empty');}
      if(b.id==='moveInConfirm')this.moveIn();
      if(b.id==='moveInLater')this.leave();
    };
    this.sample=new BlueprintBoard($('#houseSample'));
    this.board=new BlueprintBoard($('#planBoard'),{
      active:()=>this.open&&!this.saving&&!this.preset,
      isPan:()=>this.pencil==='pan',
      update:points=>this.preview(points),
      finish:points=>this.edit(points),
      repaint:()=>this.paint()
    });
    $('#openBlueprint').onclick=()=>this.start();
    $('#floorCycle').onclick=()=>this.switchLevel(false);
    $('#studioLevel').onclick=()=>this.switchLevel(true);
    this.panel.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||!this.open||this.saving)return;
      const {pencil,stain,deck,preset}=b.dataset;
      if(pencil)this.tool(pencil);
      if(stain){this.stain=stain;this.syncTools();}
      if(deck!==undefined){
        this.level=+deck;
        if(!this.level&&this.pencil==='void')this.tool('brush');
        this.paint();
      }
      if(preset)this.changeType(preset);
      switch(b.id){
        case 'planBack':this.back();break;
        case 'planUndo':this.undo();break;
        case 'planRedo':this.undo(true);break;
        case 'planApply':this.apply();break;
        case 'testPlan':this.test();break;
        case 'saveSketch':this.saveSketch();break;
        case 'restoreSketch':this.restoreSketch();break;
        case 'planPresets':this.changeType(H.styleOf(this.doc.source));break;
        case 'presetOk':this.closePresets(true);break;
        case 'presetBack':this.closePresets();break;
        case 'planLarger':case 'planSmaller':case 'planCenter':{
          const board=this.board;
          board.zoom=b.id==='planCenter'?1:Math.max(1,Math.min(3.6,board.zoom+(b.id==='planLarger'?.6:-.6)));
          board.shift(board.x,board.z);break;
        }
      }
    };
  }
  update(){
    const {d,h}=this,$=this.$;
    if(this.chooser.open&&(!h.inRoom||this.source!==h.layout))this.hideChooser();
    if(!this.chooser.open&&h.inRoom&&h.layout.moveIn&&h.visible&&!d.open&&!d.tray&&!h.game.active&&
      !h.book.open&&!h.observing&&!h.photo?.active&&!h.ui.snapshot().config.settingsOpen&&h.ui.ready()&&!this.saving){
      this.source=h.layout;
      this.shell=h.layout.kind;
      this.choose(this.shell);
      d.tray=true;
      this.chooser.hidden=false;
      this.chooser.showModal();
      $('#moveInConfirm').focus({preventScroll:true});
    }
    const stairs=!!(d.open?d.draft:h.layout)?.plan?.stairs;
    const deck=stairs?(d.world.floorChoice??d.world.deck):0;
    const status=(stairs?2:0)+deck;
    if(status!==this.stage){
      this.stage=status;
      for(const id of ['#floorCycle','#studioLevel']){
        const node=$(id);
        node.hidden=!stairs;node.textContent=deck?'2F':'1F';
      }
    }
  }
  choose(kind){
    const $=this.$,empty=kind==='empty';
    this.kind=kind;
    if(!empty)this.shell=kind;
    this.proposal=selectHouse(this.source,this.shell,empty,true);
    this.sample.draw(this.proposal);
    for(const b of $('#houseOptions').children){
      b.setAttribute('aria-pressed',String(b.dataset.house===kind));
      b.classList.toggle('suggested',this.source.kind===b.dataset.house);
    }
    for(const b of $('#houseShell').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.shell===this.shell));
    $('#houseShell').hidden=!empty;
    $('#houseIntro').textContent=details[cards.indexOf(kind)];
    $('#moveInError').hidden=true;
    $('#moveInConfirm b').textContent=empty?'动手创造':'搬进新家';
  }
  leave(){
    if(this.saving)return;
    this.hideChooser();
    if(this.h.enabled)this.$('#worldMode').click();
  }
  hideChooser(){
    if(this.chooser.open)this.chooser.close();
    this.chooser.hidden=true;
    this.source=this.proposal=null;
    this.d.tray=false;
  }
  async moveIn(){
    const {d,h,$,source,proposal,kind}=this;
    if(this.saving||!source||h.layout!==source)return;
    this.saving=true;this.chooser.inert=true;
    let ok;
    try{ok=await h.api.saveLayout(proposal);}catch{ok=false;}
    finally{this.saving=false;this.chooser.inert=false;}
    if(h.layout!==source)return;
    if(!ok){
      $('#moveInError').textContent='没有保存成功，请再试一次';$('#moveInError').hidden=false;
      return;
    }
    this.hideChooser();
    h.layout=h.api.homeLayout();
    h.api.homeChange?.({op:'daybook',kind:h.layout.kind,breed:h.ui.snapshot().state.pet.breed,id:'moveIn'});
    h.stopRoute('move-in');
    h.walk.setFloor(h.layout,h.walk.space.radius);
    h.recenter();
    if(!h.inRoom)return;
    d.world.setLayout(h.layout);
    d.ui.foley?.('finish');
    h.delay=10;
    if(kind==='empty'){
      d.begin();
      if(d.open)this.start();
    }else{
      const {state}=h.ui.snapshot();
      if(!state.sleeping&&!state.sick)h.api.homeMotion('sniff',2.2);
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
      if(!d.draft?.plan?.stairs||d.drag||d.turning||d.saving)return;
      const deck=1-(w.floorChoice??w.deck);
      w.floorChoice=w.deck=deck;
      if(deck&&d.zone.id==='garden')d.areaId=0;
      d.area(0);
    }else{
      if(!h.layout.plan?.stairs||!h.inRoom||h.game.active||d.open||this.chooser.open)return;
      if(h.cinema)h.setCinema(false,true);
      if(!w.pin())return;
      const deck=1-w.deck;
      h.focus=false;w.floorChoice=w.deck=deck;
      const p=w.fixed;
      p.deck=deck;p.locked=true;p.subject=null;
      p.pivot.y=deck*B.height+.31;
      if(p.pivot.z>B.front||p.pivot.z<B.back)p.pivot.set(0,deck*B.height+.31,-2);
      w.offset.set(0,0,0);
      w.view.zoom=Math.min(w.view.zoom,1.74);
      d.focus();
    }
    this.update();
    d.ui.foley?.('turn');
  }
  start(){
    const {d,$}=this;
    if(!d.open||d.drag||d.turning||d.saving||!d.draft||this.open)return;
    this.original=d.draft;
    this.doc={source:this.original,plan:B.clean(this.original.plan)||B.preset(H.styleOf(this.original))};
    this.level=d.world.floorChoice??d.world.deck;
    this.past=[];this.future=[];
    this.stain='1';this.board.center();
    this.open=true;
    $('#studio').inert=true;
    this.panel.hidden=false;
    this.tool('wall');this.refresh();
    $('#planBack').focus({preventScroll:true});
  }
  close(){
    if(!this.open)return;
    if(this.preset)this.closePresets();
    this.open=false;
    this.board.cancel();
    this.$('#studio').inert=false;
    this.panel.hidden=true;
    this.$('#presetSheet').hidden=true;
    this.preset=this.report=this.doc=this.original=this.layout=this.ghost=this.stroke=this.past=this.future=null;
    cancelAnimationFrame(this.paintHandle);
    this.paintHandle=null;
  }
  back(){
    if(this.saving)return true;
    if(this.chooser.open){this.leave();return true;}
    if(!this.open)return false;
    if(this.preset)this.closePresets();
    else this.close();
    return true;
  }
  undo(forward=false){
    const from=forward?this.future:this.past,to=forward?this.past:this.future;
    if(this.preset||this.saving||!from.length)return;
    to.push(this.doc);this.doc=from.pop();
    this.refresh();
  }
  push(doc){
    this.past.push(this.doc);if(this.past.length>48)this.past.shift();
    this.future=[];this.doc=doc;
    this.refresh();
  }
  tool(key){
    this.pencil=key;
    this.report=null;
    this.syncTools();
    this.notice();
    if(this.layout)this.paint();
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
    const $=this.$;
    this.board.cancel();this.ghost=this.stroke=this.report=null;
    this.layout=arrange(this.doc.source,this.doc.plan);
    if(!this.layout.plan.stairs)this.level=0;
    if(!this.level&&this.pencil==='void')this.pencil='brush';
    $('#planUndo').disabled=!this.past.length;$('#planRedo').disabled=!this.future.length;
    $('#restoreSketch').hidden=!this.h.layout.sketch;
    this.paint();this.notice();
  }
  paint(){
    if(!this.open)return;
    const $=this.$,preview=this.preset||this.layout,plan=this.ghost||preview.plan;
    const level=plan.stairs?this.level:0;
    this.board.draw(preview,level,plan,this.report,this.stroke);
    for(const b of this.panel.querySelectorAll('[data-deck]')){
      b.disabled=!!(+b.dataset.deck)&&!plan.stairs;
      b.setAttribute('aria-pressed',String(+b.dataset.deck===level));
    }
    $('#planCenter').textContent=Number(this.board.zoom.toFixed(1))+'×';
    $('#testPlan').setAttribute('aria-pressed',String(!!this.report));
    const ids=new Set(this.original.items.map(f=>f.id));
    const packed=preview.stored.filter(f=>ids.has(f.id)).length;
    $('#planBox').textContent=packed?countText('将收起 {0} 件家具',packed):'';
    this.syncTools();
  }
  mutate(points){
    const plan=copy(this.doc.plan),level=this.level;
    const a=points[0],b=points.at(-1);
    let ok=false;
    switch(this.pencil){
      case 'wall':ok=B.draw(plan,level,points);break;
      case 'move':ok=B.move(plan,level,a,b);break;
      case 'door':case 'window':ok=B.aperture(plan,level,b,this.pencil);break;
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
    this.stroke=points;
    if(this.paintHandle)return;
    this.paintHandle=requestAnimationFrame(()=>{
      this.paintHandle=null;
      if(!this.open)return;
      this.ghost=this.stroke&&this.mutate(this.stroke);
      this.paint();
    });
  }
  edit(points){
    if(!this.open||this.saving||this.preset)return;
    this.stroke=this.ghost=null;
    const plan=this.mutate(points);
    if(!plan){
      this.paint();
      if(this.pencil==='stairs')this.notice('楼梯两端需要空地，试试往屋里挪',true);
      else if(['door','window'].includes(this.pencil))this.notice('选一段较长的内墙，避开拐角',true);
      return;
    }
    this.push({...this.doc,plan});
    this.d.ui.foley?.(['brush','fill','void'].includes(this.pencil)?'paint':this.pencil==='erase'?'store':'build');
    if(this.pencil==='stairs')this.notice('切换到 2F 可布置二楼，也可以留出挑空');
  }

  test(required=false){
    if(this.report&&!required){this.report=null;this.notice();this.paint();return;}
    const result=this.report=auditPlan(this.layout);
    const first=result.blocked[0];
    if(first)this.level=H.deckOf(first.goal);
    this.paint();
    if(result.overflow)this.notice('先从收纳箱取出一件吧',true);
    else if(first?.key==='stairs'||(!result.connected&&this.layout.plan.stairs))
      this.notice('检查楼梯两端、挑空区和门洞',true);
    else if(!result.connected)this.notice('有房间进不去，开一扇门或加宽过道',true);
    else if(first)this.notice('红叉处走不到，请留出一条路',true);
    else this.notice('小爪印走通啦，可以预览新家了');
    return result.ok;
  }
  changeType(type){
    const style=type==='empty'?H.styleOf(this.doc.source):type;
    this.preset=selectHouse(this.original,style,type==='empty');
    this.report=null;
    this.board.center();
    this.$('#presetSheet').hidden=false;
    for(const b of this.panel.querySelectorAll('[data-preset]'))b.setAttribute('aria-pressed',String(b.dataset.preset===type));
    for(const el of this.panel.querySelectorAll('.plan-tools,.plan-rule,header'))el.inert=true;
    this.paint();
  }
  closePresets(accept=false){
    const choice=this.preset;
    this.preset=null;this.$('#presetSheet').hidden=true;
    for(const el of this.panel.querySelectorAll('.plan-tools,.plan-rule,header'))el.inert=false;
    if(accept&&choice)this.push({source:choice,plan:choice.plan});
    else this.paint();
  }
  async saveSketch(){
    const {h,d,$}=this;
    const archive={...h.layout,sketch:B.clean(this.doc.plan)};
    this.saving=true;this.panel.inert=true;
    let ok;
    try{ok=await h.api.saveLayout(archive);}catch{ok=false;}
    finally{this.saving=false;this.panel.inert=false;}
    if(!this.open||d.draft!==this.original)return;
    if(!ok)return this.notice('没有保存成功，请再试一次',true);
    h.layout.sketch=d.draft.sketch=archive.sketch;
    $('#restoreSketch').hidden=false;
    this.notice('图纸已存为草稿，住着的小屋没有改变');
    d.ui.foley?.('store');
  }
  restoreSketch(){
    const plan=B.clean(this.h.layout.sketch);
    if(!plan)return;
    this.push({source:this.original,plan});
  }
  apply(){
    if(!this.test(true))return;
    const {d,h,layout:next,level}=this;
    if(h.layout.sketch)next.sketch=h.layout.sketch;
    this.close();
    d.change();d.draft=next;
    d.world.setLayout(next);
    d.world.deck=d.world.floorChoice=level;
    if(level&&d.zone.id==='garden')d.areaId=0;
    d.area(0);d.tab(d.category);
    d.hintSpot('预览中，点保存后才会入住',true);
    d.ui.foley?.('finish');
  }
}
