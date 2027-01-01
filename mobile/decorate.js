import {palette} from './craft.js';
import {charm} from './charms.js';
import {glyph} from './roomIcons.js';
import {sheets,tile} from './furnitureTiles.js';
import {BlueprintStudio} from './blueprintStudio.js';
import {PlacementModel} from './blueprintPreview.js';
import {bindStudio} from './blueprintInput.js';
import {auditPlan} from './blueprintDraft.js';
import {snapshot,restore} from './atlas.js';
import {wallFocus,requestWall,flipWall,endMount,alignMount,snapOnce,slideOnWall} from './wallMount.js';
import {gardenTouch} from './gardenTouch.js';
import './traceLabels.js';
import './studioLabels.js';
const H=window.QPetHabitat;
const clone=v=>JSON.parse(JSON.stringify(v));
const categories=['休息','陈设','厨房','道具','花园','地毯','墙和地板','收纳箱'];
const frame=(id,key,text)=>'<button type="button" id="'+id+'" aria-label="'+text+'">'+charm(key)+'</button>';
const issues={outside:'小鸟碗要放在花园里',garden:'绕开花圃和风车吧',slope:'请选平整的地面',wall:'这里有墙，稍微挪一下',boundary:'放到屋里或花园内',
  floor:'这里没有楼板，先铺好地面',stair:'给楼梯留一点空间',
  occupied:'这里已经有东西啦',door:'别挡住门口呀',support:'需要给桌上的东西留点地方',
  mount:'换面墙试试，给窗和门留些位置',pet:'给伙伴留一点落脚的地方',route:'给门口和过道留一点空间'};
const crafts=new Set(['hammock','blossom','pomBall','snowMat','pressedFrame','starVase','strawNest','berryMat','pumpkinLamp']);
const contents=new Set(['dish','water','waterBowl','flowerpot','vase','starVase','birdBowl']);
const swatches=prefix=>H.themes.map((name,n)=>'<button type="button" data-'+prefix+'="'+n+'" aria-label="'+name+
  '" style="--paint:'+palette[n][0]+';--halo:'+palette[n][1]+'"></button>').join('');
const grid=x=>Math.round(x*20)/20;
// Align bounding edges, keeping one grid cell of clearance for collision rounding.
export function alignEdges(layout,item,snap){
  if(H.hanging(item)||item.on)return item;
  const b=H.box(item),delta={x:.126,z:.126};
  const near={};
  function test(other,wall){
    const gapX=Math.abs(b.x-other.x)-(b.w+other.w)/2,gapZ=Math.abs(b.z-other.z)-(b.d+other.d)/2;
    if(gapX>1.2||gapZ>1.2)return;
    for(const k of ['x','z']){
      if(wall&&(k==='x'?other.along:!other.along))continue;
      const d=k==='x'?'w':'d',sign=b[k]>other[k]?1:-1;
      const snap=target=>{
        const diff=grid(target)-b[k];
        if(Math.abs(diff)<Math.abs(delta[k])){
          delta[k]=diff;
          near[k]=[other.x,other.z,grid(target)].join(',');
        }
      };
      if((k==='x'?gapZ:gapX)<.03)snap(other[k]+sign*((other[d]+b[d])/2+.05));
      if(!wall){
        snap(other[k]);
        snap(other[k]+(b[d]-other[d])/2);
        snap(other[k]-(b[d]-other[d])/2);
      }
    }
  }
  for(const wall of H.wallsFor(layout,H.deckOf(item)))test(wall,true);
  for(const f of layout.items)if(H.deckOf(f)===H.deckOf(item)&&f.id!==item.id&&f.type===item.type&&!f.on)test(H.box(f),false);
  const x=delta.x===.126?item.x:item.x+delta.x,z=delta.z===.126?item.z:item.z+delta.z;
  if(!near.x&&!near.z)return item;
  const snapped=H.project(layout,{...item,x,z});
  if(!H.valid(layout,snapped))return item;
  if(snap)snap.key=[near.x,near.z].join('/');
  return snapped;
}
const roomFor=p=>H.roomAt(p.x,p.z);
const fabric=new Set(['sofa','bed','nest','cushion','tent','hammock','rug','mat','round','wool','basket','fetchBird','pomBall','snowMat']);
const ceramic=new Set(['water','dish','bath','plant','flower','aquarium','lamp','waterBowl','flowerpot','blossom','teapot']);
const assembled=new Set(['bench','table','desk','books','piano','hearth','pantry','tree','shelf','windowseat','kennel','trellis']);
function drop(ui,type,adding=false){
  const b=H.catalog[type];
  gardenTouch(!H.hanging({type})&&b.category!==5&&(b.w*b.d>1.6||b.h>1.5)?'heavyPlace':'lightPlace');
  if(type==='ball'||type==='fetchBall')return ui.foley?.('bounce');
  const surface=type==='litter'?'sand':fabric.has(type)?'fabric':ceramic.has(type)?'stone':'wood';
  ui.foley?.(adding&&assembled.has(type)?'build':'place',{surface});
}

// Edits are isolated until Save, including theme changes. A partially moved
// wardrobe can never leak through a timed autosave or a companion switch.
export class Decorate{
  constructor(home,root){
    for(const [name] of sheets){
      const tileSheet=new Image();
      tileSheet.decoding='async';tileSheet.src=new URL('./'+name+'.webp',import.meta.url).href;
    }
    this.home=home;
    this.root=root;this.world=home.world;this.api=home.api;this.ui=home.ui;
    this.$=q=>root.querySelector(q);
    const $=this.$;
    root.insertAdjacentHTML('beforeend',`
      <div id="waypoint" class="pet-tag" hidden></div>
      <div id="studio" hidden>
        <div id="draftPad"></div><div id="draftSafe" aria-hidden="true"></div>
        <div class="craftbar">
          ${frame('studioCancel','cancel','取消')}${frame('studioUndo','undo','撤销')}${frame('studioRedo','undo','重做')}
          <button type="button" id="openBlueprint" aria-pressed="false">${charm('brush')}<span>建筑</span></button>
          <button type="button" id="studioSave">${charm('check')}<b>保存</b></button>
        </div>
        <div id="spotHint" role="status" hidden></div>
        <div class="drawer">
          <div id="furnitureTools">
            <span id="furnitureName"></span>
            <div class="paintStrip">${swatches('color')}</div>
            <button type="button" id="studioMore" aria-label="同款再摆一件" title="同款再摆一件">${glyph('copy-plus')}</button>
            <button type="button" id="studioAlign" aria-label="对齐边缘" title="对齐边缘" aria-pressed="true">${glyph('magnet')}</button>
            ${frame('studioTurn','turn','旋转')}${frame('studioStore','storage','收起来')}
            <button type="button" id="studioDelete" aria-label="删除摆件">
              <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M6 9h20M12 8V5h8v3M9 10l1 16h12l1-16M14 14v8m4-8v8"/>
              </svg>
            </button>
          </div>
          <div id="angleTools" hidden>
            <button type="button" id="turnLeft" aria-label="逆时针转动">−</button>
            <input id="angleRange" type="range" min="0" max="360" step="15" aria-label="旋转角度">
            <button type="button" id="turnRight" aria-label="顺时针转动">+</button>
            <output id="angleText" for="angleRange"></output>
            <button type="button" id="snapTurn" aria-pressed="true" aria-label="角度吸附">
              <svg viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11v5a9 9 0 0 0 18 0v-5h-5v5a4 4 0 0 1-8 0v-5zM5 7V4h5v3m8 0V4h5v3"/></svg>
              <span>15°</span>
            </button>
          </div>
          <div id="wallTools" hidden>
            <button type="button" id="wallChoose">${glyph('map-pin')}<span>选墙</span></button>
            ${frame('wallFlip','turn','挂到背面')}
            <output id="wallHeight"></output>
          </div>
          <div id="placement" hidden>
            <button type="button" id="cancelPlace">取消</button>
            <button type="button" id="placeHere">${charm('check')}<b>放这里</b></button>
          </div>
          <section id="removeFurniture" hidden>
            <strong>要删除这件摆设吗？</strong><p></p>
            <button type="button" id="keepFurniture">取消</button><button type="button" id="confirmRemove">删除摆件</button>
          </section>
          <div id="editHint"><span>点选家具，预览摆放位置</span>
            <button type="button" id="studioTidy" hidden>${charm('tidy')}<span>打扫一下</span></button>
          </div>
          <div class="bins">${categories.map((c,i)=>'<button type="button" data-cat="'+i+'">'+c+'</button>').join('')}</div>
          <div id="catalog"></div>
        </div>
      </div>`);
    $('#places').onclick=()=>this.begin();
    $('#overview').onclick=()=>home.navigator?.atlas.toggle();
    $('#furnish').onclick=()=>this.begin();
    $('#studioCancel').onclick=()=>this.discard();
    $('#studioSave').onclick=()=>this.save();
    $('#studioUndo').onclick=()=>this.undo();
    $('#studioRedo').onclick=()=>this.undo(true);
    $('#studioTidy').onclick=()=>this.tidy();
    $('#studioTurn').onclick=()=>this.turn();
    $('#wallChoose').onclick=()=>{if(!this.drag)requestWall(this);};
    $('#wallFlip').onclick=()=>flipWall(this);
    $('#wallFlip').title=$('#wallFlip').getAttribute('aria-label');
    $('#placeHere').onclick=()=>this.confirmPlace();
    $('#cancelPlace').onclick=()=>this.select(null);
    this.model=new PlacementModel(this.world);
    this.align=true;
    $('#studioAlign').onclick=()=>{
      this.align=!this.align;
      $('#studioAlign').setAttribute('aria-pressed',String(this.align));
      if(!this.align){
        this.alignment=this.lastSnap=null;
        this.guides?.draw(this);
      }
    };
    $('#studioMore').onclick=()=>{
      const f=this.selection;
      if(f&&!crafts.has(f.type)&&!this.drag&&!this.turning)this.add(f.type,null,f);
    };
    $('#studioStore').onclick=()=>this.store();
    $('#studioDelete').onclick=()=>this.confirmDelete(true);
    $('#keepFurniture').onclick=()=>this.confirmDelete(false);
    $('#confirmRemove').onclick=()=>this.store(true);
    $('#turnLeft').onclick=()=>this.turn(-(this.snapping?15:1));
    $('#turnRight').onclick=()=>this.turn(this.snapping?15:1);
    this.snapping=true;
    $('#snapTurn').onclick=()=>{
      this.snapping=!this.snapping;
      $('#snapTurn').setAttribute('aria-pressed',String(this.snapping));
      $('#angleRange').step=this.snapping?'15':'1';
    };
    $('#angleRange').oninput=e=>this.previewTurn(+e.target.value);
    $('#angleRange').onchange=()=>this.endTurn(true);
    $('#angleRange').onpointercancel=()=>this.endTurn(false);
    $('.bins').onclick=e=>{
      const c=e.target.closest('[data-cat]');
      if(c){
        this.tab(Number(c.dataset.cat));
        c.scrollIntoView({block:'nearest',inline:'nearest'});
      }
    };
    $('#studio').onclick=e=>{
      const b=e.target.closest('button');
      if(!b||!this.open||this.saving)return;
      if(b.dataset.type)this.add(b.dataset.type);
      if(b.dataset.restore)this.add('',+b.dataset.restore);
      for(const key of ['color','floor','walls'])if(b.hasAttribute('data-'+key))this.paint(key,+b.dataset[key]);
    };
    this.plans=new BlueprintStudio(this);
    this.bind($('#draftPad'));
    root.addEventListener('keydown',e=>{
      if(!this.open||this.drag||this.saving||this.turning)return;
      if(this.plans.open){
        if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();this.undo(e.shiftKey);}
        if(e.key==='Escape'){e.preventDefault();this.back();}
        return;
      }
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();this.undo(e.shiftKey);}
      if(e.key==='Delete'&&this.selection){e.preventDefault();this.confirmDelete(true);}
      if(e.key==='Escape'){e.preventDefault();this.back();}
    });
    // A mouse wheel should reach hidden categories even on a short screen.
    for(const node of [$('#catalog'),$('.bins')]){
      node.addEventListener('wheel',e=>{
        if(node.scrollWidth<=node.clientWidth||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
        e.preventDefault();
        node.scrollLeft+=e.deltaY*(e.deltaMode?22:1);
      },{passive:false});
    }
  }
  focus(){
    this.$('#overview').setAttribute('aria-pressed',String(this.home.focus===true));
    this.$('#findPet')?.setAttribute('aria-pressed',String(!this.home.focus&&!this.world.free));
  }
  get zone(){return H.rooms[this.areaId];}
  update(_at,llm){
    this.plans.update();
    const connected=!!(llm?.ready&&llm.connectedUntil>Date.now()&&!llm.lastError);
    if(this.lastLink!==connected){
      this.lastLink=connected;
      this.$('#roomHeart').classList.toggle('connected',connected);
    }
    if(this.lastFocus!==this.home.focus||this.lastFree!==this.world.free){
      this.focus();this.lastFocus=this.home.focus;this.lastFree=this.world.free;
    }
  }
  tell(what){
    const tag=this.$('#waypoint');
    clearTimeout(this.hint);
    tag.hidden=!what;
    if(what){
      tag.textContent=what;
      this.hint=setTimeout(()=>{tag.hidden=true;},2000);
    }
  }
  closeTray(){
    if(this.plans.chooser.open)this.plans.hideChooser();
    this.tray=false;
  }
  back(){
    if(this.plans.back())return true;
    if(this.tray){this.closeTray();return true;}
    if(!this.open)return false;
    if(!this.$('#removeFurniture').hidden)this.confirmDelete(false);
    else if(this.selection)this.select(null);
    else this.discard();
    return true;
  }
  begin(){
    this.home.contacts?.flush();
    if(!this.ui.ready()||!this.home.visible||this.home.game.active||this.open)return;
    if(this.home.walk.canRetarget)this.home.stopRoute('edit');
    if(this.home.walk.moving)return this.ui.toast('等它停下脚步再布置吧');
    if(!this.home.calls.pending?.blocked)this.home.calls.cancel();
    this.home.api.homeIntent();
    this.home.effect=null;
    this.closeTray();this.tell(null);
    this.returnView=snapshot(this.home);
    this.draft=clone(this.home.layout);
    this.breed=this.ui.snapshot().state.pet.breed;
    this.swept=false;
    this.originalSupport=this.home.layout.items.find(f=>f.id===this.home.walk.perch?.id);
    this.history=[];this.redo=[];
    this.open=true;
    this.previousFloor=this.world.floorChoice;
    this.world.floorChoice=this.world.deck;
    const anchor=this.world.free&&this.world.aim?this.world.aim:this.home.walk.at;
    this.world.setLayout(this.draft);
    this.areaId=H.rooms.indexOf(this.home.focus?.name?this.home.focus:roomFor(anchor));this.area(0);
    // Keep the inspected terrace in view instead of jumping back to the
    // centre of the lawn every time the furniture drawer opens.
    if(this.zone.id==='garden'&&H.outside(anchor)){
      this.world.editShift.x=Math.max(H.bounds.l,Math.min(H.bounds.r,anchor.x))-this.zone.x;
      this.world.editShift.z=Math.max(H.bounds.b,Math.min(H.bounds.f,anchor.z))-this.zone.z;
    }
    this.tab(0);
    this.pause(this.ui.snapshot().config);
    this.$('#studioUndo').disabled=this.$('#studioRedo').disabled=true;
  }
  pause(config){
    const active=!!(this.open&&!config.floating&&!config.paused&&!config.docked);
    document.body.classList.toggle('arranging',active);
    this.$('#studio').hidden=!active;
    this.plans.panel.hidden=!active||!this.plans.open;
    if(!active){
      this.endTurn(false);
      this.interrupt();
    }else if(this.pending&&!this.world.choosingWall){
      this.preview(this.selection);
    }
  }
  discard(){
    if(this.plans.chooser.open)this.plans.hideChooser();
    if(!this.open)return;
    this.plans.close();
    this.open=false;this.drag=null;
    this.gardenReturn=null;
    this.pause({});
    this.draft=null;this.history=this.redo=null;
    this.select(null);
    this.world.setLayout(this.home.layout);
    this.world.floorChoice=this.home.layout.plan?.stairs?this.previousFloor:null;
    this.world.editShift=null;
    const view=this.returnView;
    if(view&&view.layout.kind===this.home.layout.kind&&(!view.deck||this.home.layout.plan?.stairs))
      restore(this.home,{...view,layout:this.home.layout});
    this.returnView=null;
    this.home.delay=25;
  }
  async save(){
    if(!this.open||this.drag||this.saving||this.turning||!this.$('#removeFurniture').hidden)return;
    if(this.home.walk.moving)return this.ui.toast('等它停下脚步再布置吧');
    if(this.pending||this.plans?.pending)return this.hintSpot('请先确认或取消预览',true);
    if(this.plans?.open&&!this.plans.test(true))return;
    if(!this.plans?.open&&(this.draft.plan?!auditPlan(this.draft).ok:!new H.Floor(this.draft,.36).connected()))return this.ui.toast('给门口和过道留一点空间');
    if(this.home.layout?.sketch)this.draft.sketch=this.home.layout.sketch;
    const saving=this.draft;
    this.saving=true;this.$('#studio').inert=true;
    let ok;
    try {ok=await this.api.saveLayout(saving);} catch {ok=false;}
    finally {this.saving=false;this.$('#studio').inert=false;}
    if(!this.open||saving!==this.draft)return;
    if(!ok)return this.ui.toast('没有保存成功，请再试一次');
    if(this.history.length&&this.home.layout&&this.ui.guide){
      const old=this.home.layout,changed=(a,b)=>JSON.stringify(a)!==JSON.stringify(b);
      if(changed(old.items,saving.items)||changed(old.plan,saving.plan)||changed(old.theme,saving.theme))
        this.ui.guide?.mark?.('arrange');
      if(saving.items.some(f=>!old.items.some(p=>p.id===f.id&&p.type===f.type)))
        this.ui.guide?.mark?.('place');
    }
    if(this.history.length)this.ui.foley?.('finish');
    if(this.swept)this.world.traces?.trail.reset();
    this.home.owner={kind:'decorate',at:Date.now()};
    this.home.layout=this.api.homeLayout();
    const j=this.home.walk;
    const perch=this.home.layout.items.find(f=>f.id===j.perch?.id);
    if(perch&&this.originalSupport&&perch.type===this.originalSupport.type&&H.gap(perch,this.originalSupport)<.01&&perch.q===this.originalSupport.q&&H.deckOf(perch)===H.deckOf(this.originalSupport)){
      j.space=new H.Floor(this.home.layout,j.space.radius);
      if(!j.space.free(j.ground))j.cancel();
    }else j.setFloor(this.home.layout,j.space.radius);
    const gardenReturn=this.gardenReturn;
    this.discard();
    this.ui.toast('小窝布置好了');
    if(gardenReturn)requestAnimationFrame(()=>gardenReturn());
  }
  area(change){
    this.interrupt();
    this.areaId=(this.areaId+H.rooms.length+change)%H.rooms.length;
    if(this.world.floorChoice&&this.zone.id==='garden')this.areaId=change<0?H.rooms.length-2:0;
    this.world.editShift={zoom:1,x:0,z:0};
    this.drag=null;
    this.select(null);
    if(this.plans.open)this.plans.cancelPreview();
  }
  select(f){
    endMount(this);
    this.turning=this.pending=null;
    this.model?.clear();
    this.hintSpot();
    this.selection=f;
    wallFocus(this,f,true);
    this.world.select(f);
    this.confirmDelete(false);
    this.syncPlacement();
    if(!f)return;
    const j=this.home.walk;
    if(j.perch?.id===f.id&&j.ground&&!j.moving){
      j.follow(j.ground,null,null,window.QPetCore.getBreed(this.breed).species,()=>this.home.remember?.('edit',true));
    }
    if(H.sillPlant(f))this.hintSpot('窗台',true);
    else if(H.hanging(f))this.hintSpot(f.type==='shelf'?'沿墙拖动，猫道保持可跳跃高度':'拖动可调位置和高度',true);
    else if(H.small(f)&&!f.on)this.hintSpot('挪到桌边试试',true);
  }
  syncPlacement(issue=''){
    const $=this.$,f=this.selection,pending=!!this.pending;
    $('#furnitureTools').hidden=!f;$('#editHint').hidden=!!f;
    $('#angleTools').hidden=!f||H.hanging(f)||H.sillPlant(f)||f.type==='round';
    const wall=this.world.wallView,picking=this.world.choosingWall;
    const magnet=$('#studioAlign'),row=wall?$('#wallTools'):$('#furnitureTools');
    if(magnet.parentElement!==row)row.insertBefore(magnet,wall?$('#wallHeight'):$('#studioTurn'));
    $('#wallTools').hidden=!wall;
    $('#studioTurn').hidden=!!wall||!!picking;
    if(wall){
      $('#wallFlip').disabled=!wall.oppositeFace;
      $('#wallHeight').textContent='↑ '+((f.y||0)+(f.type==='shelf'?H.catalog.shelf.h:0)).toFixed(2)+' m';
    }
    $('#placement').hidden=!pending;
    $('#placeHere').disabled=!!issue||!!picking;
    $('#openBlueprint').disabled=pending;
    $('#studioSave').disabled=pending;
    $('#studioStore').hidden=$('#studioDelete').hidden=pending;
    if(!f){
      $('#studioTidy').hidden=!this.draft||this.swept||!(this.draft.traces?.[this.breed]||this.world.traces?.trail.marks.length);
      return;
    }
    $('#furnitureName').textContent=H.catalog[f.type].name;
    $('#angleText').textContent=H.degrees(f.q)+'°';
    $('#angleRange').value=H.degrees(f.q);
    for(const b of this.root.querySelectorAll('[data-color]'))b.setAttribute('aria-pressed',String(+b.dataset.color===f.color));
    $('#studioTurn').disabled=H.hanging(f)||H.sillPlant(f)||f.type==='round';
    $('#studioMore').hidden=pending||crafts.has(f.type);
    $('#studioAlign').hidden=!!picking;
  }
  hintSpot(text='',fades=false){
    clearTimeout(this.timer);
    const e=this.$('#spotHint');
    e.hidden=!text;
    if(text){
      if(text!==this.spotText||e.hidden!==this.spotHidden)e.textContent=text;
      if(fades)this.timer=setTimeout(()=>this.hintSpot(),2050);
    }
    this.spotText=text;this.spotHidden=e.hidden;
  }
  confirmDelete(open){
    const f=this.selection,$=this.$;
    if(open&&(!f||this.pending||!this.canMove()))return;
    $('#removeFurniture').hidden=!open;
    if(open){
      const grouped=this.draft.items.some(o=>o.on===f.id);
      $('#removeFurniture p').textContent=contents.has(f.type)?'花草回育苗盘，剩余零食回背包':
        grouped||crafts.has(f.type)?'桌上的东西会收好，手作仍然保留':'删除后，保存前还可以撤销';
      $('#keepFurniture').focus();
    }
  }
  tab(n){
    this.category=n;
    for(const b of this.root.querySelectorAll('[data-cat]'))b.setAttribute('aria-pressed',String(+b.dataset.cat===n));
    const bin=this.$('#catalog');
    const stock=this.home.gardenInfo().stock;
    const saved=(this.draft.stored||[]).filter(f=>!f.on&&!H.looseToy(f));
    this.$('[data-cat="7"]').classList.toggle('filled',saved.length>0);
    bin.innerHTML=n===7?saved.length?saved.map(f=>'<button type="button" data-restore="'+f.id+'" title="取出来">'+
      tile(f.type)+'<span>'+H.catalog[f.type].name+'</span><em style="--sample:'+palette[f.color][0]+'"></em></button>').join(''):
      '<p>收起来的家具会放在这里</p>':n===6?
      ['walls','floor'].map(k=>'<div class="paintStrip"><b>'+(k==='walls'?'墙纸':'地板')+'</b>'+swatches(k)+'</div>').join(''):
      Object.values(H.catalog).filter(f=>f.category===n&&!H.looseToy(f)&&(!crafts.has(f.type)||stock[f.type])).map(f=>'<button type="button" data-type="'+f.type+'">'+
        tile(f.type)+'<span>'+f.name+'</span>'+charm('add')+'</button>').join('');
    bin.classList.toggle('samples',n===6);
    bin.scrollLeft=0;
    if(n===6)for(const key of ['walls','floor']){
      for(const b of bin.querySelectorAll('[data-'+key+']'))b.setAttribute('aria-pressed',String(+b.dataset[key]===this.draft[key]));
    }
  }
  change(){
    this.history.push({draft:clone(this.draft),swept:this.swept});
    if(this.history.length>36)this.history.shift();
    this.redo=[];this.refreshHistory();
  }
  refreshHistory(){
    this.$('#studioUndo').disabled=!this.history.length;
    this.$('#studioRedo').disabled=!this.redo.length;
  }
  undo(forward=false){
    const from=forward?this.redo:this.history,to=forward?this.history:this.redo;
    if(!from.length||this.turning||this.drag||this.saving||!this.canMove())return;
    to.push({draft:this.draft,swept:this.swept});
    const previous=from.pop();
    this.draft=previous.draft;this.swept=previous.swept;
    this.select(null);this.world.setLayout(this.draft);
    if(this.plans?.open)this.plans.refresh();
    this.tab(this.category);
    this.refreshHistory();
    this.ui.foley?.('store');
  }
  tidy(){
    if(!this.open||this.saving||this.swept||this.breed!==this.ui.snapshot().state.pet.breed)return;
    this.change();
    window.QPetTraces.tidy(this.draft,this.breed);
    this.swept=true;
    this.select(null);
    this.ui.foley?.('paint');
    this.ui.toast('毛毛和脚印扫好了，玩偶也收好啦');
  }
  canMove(){
    const j=this.home.walk;
    if(this.saving||!this.open)return false;
    if(j.moving){this.ui.toast('等它停下脚步再布置吧');return false;}
    if(this.selection&&j.perch?.id===this.selection.id){this.ui.toast(issues.pet);return false;}
    return true;
  }
  store(remove=false){
    if(!this.selection||this.pending||!this.canMove())return;
    const f=this.selection,items=this.draft.items,stored=this.draft.stored||=[];
    const linked=items.filter(o=>o.on===f.id);
    if(stored.length+linked.length+Number(!remove)>H.capacity)return this.ui.toast('先从收纳箱取出一件吧');
    this.change();
    if(!remove){
      const item={...f};
      delete item.y;delete item.on;delete item.deck;
      stored.push(item);
    }
    for(const o of linked){
      const copy={...o};delete copy.y;delete copy.deck;
      if(remove)delete copy.on;
      stored.push(copy);
    }
    this.draft.items=items.filter(i=>i.id!==f.id&&i.on!==f.id);
    if(this.draft.traces){
      const marks=window.QPetTraces.clean(this.draft.traces,this.draft);
      if(marks)this.draft.traces=marks;
      else delete this.draft.traces;
    }
    this.select(null);
    this.world.setLayout(this.draft);
    this.tab(this.category);
    if(!remove)this.hintSpot('已放进收纳箱',true);
    this.ui.foley?.('store');
  }
  problem(item,checkRoute=false,additional){
    const draft=this.draft;
    const error=H.reason(draft,item);
    if(error)return error;
    const parts=additional||H.moveParts(draft,item);
    if(parts.length>1){
      const rest=draft.items.filter(f=>f.id!==item.id&&f.on!==item.id);
      const next={...draft,items:[...rest,...parts]};
      if(parts.slice(1).some(f=>!H.valid(next,f)))return 'support';
    }
    if(!H.solid(item))return '';
    const b=H.box(item),walk=this.home.walk;
    for(const p of [walk.at,walk.ground]){
      if(p&&H.deckOf(p)===H.deckOf(item)&&H.gapToBox(b,p.x,p.z)<(walk.space.radius+.08)**2)return 'pet';
    }
    if(checkRoute){
      const items=[...draft.items.filter(o=>o.id!==item.id),item];
      const space=new H.Floor({...draft,items},.36);
      if(!space.connected())return 'route';
      const target=space.anchor(walk.ground||walk.at);
      if(!target||!space.route(target,H.doors.at(-1),.42))return 'route';
    }
    return '';
  }
  parts(item){
    if(this.pending?.source!=='stored')return H.moveParts(this.draft,item);
    return H.moveParts({items:this.draft.stored},item).map((f,i)=>i?{...f,y:H.catalog[item.type].h}:f);
  }
  preview(item,source='move'){
    if(!this.pending)this.pending={source};
    const parts=this.parts(item),issue=this.problem(item,false,parts);
    const f=this.selection;
    const update=H.hanging(item)||!f||f.q!==item.q||f.id!==item.id||f.color!==item.color||f.y!==item.y||
      this.pending.issue!==issue;
    this.selection=item;
    this.pending.issue=issue;
    wallFocus(this,item);
    this.model?.show(parts,!issue);
    this.world.select(item,!issue);
    this.hintSpot(issue?issues[issue]||issues.occupied:'');
    if(update)this.syncPlacement(issue);
  }
  placeAt(x,z,y){
    const f=this.selection;
    if(!f||this.world.choosingWall||this.home.walk.moving||this.home.walk.perch?.id===f.id)return;
    const wall=H.hanging(f),snap={};
    const raw=wall?slideOnWall(f,x,z,y):H.project(this.draft,{...f,x:grid(x),z:grid(z)});
    const priorAlignment=this.alignment?.key;
    this.alignment=wall&&this.align?alignMount(this.draft,raw):null;
    const item=this.alignment?.item||(!wall&&this.align?alignEdges(this.draft,raw,snap):raw);
    if(this.pending&&f.x===item.x&&f.z===item.z&&f.on===item.on&&f.y===item.y&&f.q===item.q&&
      priorAlignment===this.alignment?.key)return;
    this.preview(item);
    if(!this.pending.issue)snapOnce(this,this.alignment?.key||snap.key||(item.on?'support-'+item.on:H.sillPlant(item)?'sill-'+item.q:null));
  }
  confirmPlace(){
    if(!this.pending||this.world.choosingWall||this.drag||this.turning||!this.canMove())return;
    const item=this.selection,parts=this.parts(item),issue=this.problem(item,true,parts);
    if(issue){
      this.world.select(item,false);this.model?.show(parts,false);
      this.pending.issue=issue;
      this.hintSpot(issues[issue]||issues.occupied);this.syncPlacement(issue);return;
    }
    const adding=this.pending.source!=='move';
    const {items,stored}=this.draft;
    if(adding&&items.length+parts.length>H.capacity)return this.ui.toast('先收起一件家具吧');
    if(this.pending.source==='stored'&&!stored.some(f=>f.id===item.id))return;
    const previous=items.find(f=>f.id===item.id);
    if(!adding){
      if(!previous)return;
      if(['x','z','q','color','y','on','deck'].every(k=>previous[k]===item[k]))return this.select(previous);
    }
    this.change();
    if(adding){
      items.push(...parts);
      if(this.pending.source==='stored')this.draft.stored=stored.filter(f=>f.id!==item.id&&f.on!==item.id);
      this.draft.nextId=H.nextId(this.draft);
    }else{
      const moved=new Map(parts.map(f=>[f.id,f]));
      this.draft.items=items.map(f=>moved.get(f.id)||f);
    }
    this.world.setLayout(this.draft);this.select(H.hanging(item)?null:item);this.tab(this.category);
    drop(this.ui,item.type,adding);
    return true;
  }
  freeSpot(item,nudge=5,parts){
    const fits=trial=>H.outside(trial)===H.outside(item)&&H.visibleBetween(this.draft,item,trial)&&
      !this.problem(trial,false,parts?.(trial));
    if(fits(item))return item;
    for(let i=1;i<nudge*10;i++){
      for(let j=0;j<8*i;j++){
        const a=j*Math.PI/(4*i);
        const t=H.project(this.draft,{...item,x:grid(item.x+i*.1*Math.sin(a)),z:grid(item.z+i*.1*Math.cos(a))});
        if(fits(t))return t;
      }
    }
  }
  previewTurn(angle){
    const f=this.selection;
    if(!f||H.hanging(f)||!this.canMove())return;
    if(!this.turning)this.turning={item:f,source:this.pending?.source};
    this.preview({...f,q:H.quarter(angle/90)});
    this.$('#angleText').textContent=angle+'°';
  }
  endTurn(commit){
    if(!this.turning)return;
    const {item,source}=this.turning;this.turning=null;
    if(!this.selection||!this.draft)return;
    if(commit)this.ui.foley?.('turn');
    else if(source)this.preview(item,source);
    else this.select(item);
  }
  turn(deg=90){
    const f=this.selection;
    if(!f||H.hanging(f)||!this.canMove())return;
    this.preview({...f,q:H.quarter(f.q+deg/90)});
    this.ui.foley?.('turn');
  }
  add(type,id,copy){
    if(!this.canMove())return;
    const items=this.draft.items,stored=this.draft.stored||[];
    const old=stored.find(f=>f.id===id);
    if(id&&!old)return;
    if(old)type=old.type;
    if(!old&&crafts.has(type)&&[...items,...stored].some(i=>i.type===type))return this.ui.toast('这件手作已经摆好或收起来了');
    const parts=old&&stored.filter(f=>f.on===old.id);
    if(items.length+(parts?.length||0)>=H.capacity)return this.ui.toast('先收起一件家具吧');
    const shifted=parts?.length?candidate=>H.moveParts({items:stored},candidate).map((f,i)=>
      i?{...f,y:H.catalog[candidate.type].h}:f):undefined;
    const off=this.world.editShift;
    const base={type,id:id||H.nextId(this.draft),x:grid(this.zone.x+(off?.x||0)),z:grid(this.zone.z+(off?.z||0)),q:old?.q||0,color:old?.color||0};
    if(this.world.floorChoice)base.deck=1;
    if(copy){
      const b=H.box(copy);
      Object.assign(base,{x:grid(copy.x+b.w+.05),z:copy.z,color:copy.color,q:copy.q});
    }
    if(type==='birdBowl'&&!H.outside(base))return this.hintSpot(issues.outside,true);
    this.select(null);
    if(H.hanging(base))return requestWall(this,base,old?'stored':'new');
    const projected=H.project(this.draft,base);
    const item=this.freeSpot(projected,4,shifted)||projected;
    this.preview(item,old?'stored':'new');
  }
  paint(key,n){
    const source=key==='color'?this.selection:this.draft;
    if(!source||source[key]===n)return;
    if(key==='color'&&this.world.choosingWall){
      this.selection={...source,color:n};
      this.model?.clear();this.world.select(null);
      this.guides?.draw(this);this.syncPlacement('mount');
    }else if(key==='color')this.preview({...source,color:n});
    else{
      this.change();source[key]=n;
      this.world.setLayout(this.draft);this.tab(6);
    }
    this.ui.foley?.('paint');
  }
  bind(pad){bindStudio(this,pad);}
}
