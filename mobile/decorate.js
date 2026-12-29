import {palette} from './craft.js';
import {charm} from './charms.js';
import {glyph} from './roomIcons.js';
import {BlueprintStudio} from './blueprintStudio.js';
import {auditPlan} from './blueprintDraft.js';
import './traceLabels.js';
import './studioLabels.js';
const H=window.QPetHabitat;
const clone=v=>JSON.parse(JSON.stringify(v));
const categories=['休息','陈设','厨房','玩乐','花园','地毯','墙和地板','收纳箱'];
const tiles=Object.keys(H.catalog);
const tile=type=>{
  const sign={fetchBird:'bird',fetchBall:'circle-dot',fetchDisc:'disc',birdBowl:'wheat'}[type];
  if(sign)return '<i class="tile tool-tile '+type+'">'+glyph(sign)+'</i>';
  const i=tiles.indexOf(type);
  if(i>=30)return '<i class="tile craft-tile" style="background-position:'+100*((i-30)%4)/3+'% '+50*Math.floor((i-30)/4)+'%"></i>';
  return '<i class="tile" style="background-position:'+100*(i%8)/7+'% '+100*Math.floor(i/8)/3+'%"></i>';
};
const frame=(id,key,text)=>'<button type="button" id="'+id+'" aria-label="'+text+'">'+charm(key)+'</button>';
const issues={outside:'小鸟碗要放在花园里',garden:'绕开花圃和风车吧',wall:'这里有墙，稍微挪一下',boundary:'放到屋里或花园内',
  floor:'这里没有楼板，先铺好地面',stair:'给楼梯留一点空间',
  occupied:'这里已经有东西啦',door:'别挡住门口呀',support:'需要给桌上的东西留点地方',
  mount:'换面墙试试，给窗和门留些位置',pet:'给伙伴留一点落脚的地方',route:'给门口和过道留一点空间'};
const crafts=new Set(['hammock','blossom','pomBall','snowMat','pressedFrame']);
const contents=new Set(['dish','water','waterBowl','flowerpot']);
const swatches=prefix=>H.themes.map((name,n)=>'<button type="button" data-'+prefix+'="'+n+'" aria-label="'+name+
  '" style="--paint:'+palette[n][0]+';--halo:'+palette[n][1]+'"></button>').join('');
const grid=x=>Math.round(x*20)/20;
// Align bounding edges, keeping one grid cell of clearance for collision rounding.
export function alignEdges(layout,item){
  if(H.hanging(item)||item.on)return item;
  const b=H.box(item),delta={x:.126,z:.126};
  function test(other,wall){
    const gapX=Math.abs(b.x-other.x)-(b.w+other.w)/2,gapZ=Math.abs(b.z-other.z)-(b.d+other.d)/2;
    if(gapX>1.2||gapZ>1.2)return;
    for(const k of ['x','z']){
      if(wall&&(k==='x'?other.along:!other.along))continue;
      const d=k==='x'?'w':'d',sign=b[k]>other[k]?1:-1;
      const snap=target=>{
        const diff=grid(target)-b[k];
        if(Math.abs(diff)<Math.abs(delta[k]))delta[k]=diff;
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
  if(x===item.x&&z===item.z)return item;
  const snapped=H.project(layout,{...item,x,z});
  return H.valid(layout,snapped)?snapped:item;
}
const roomFor=p=>H.roomAt(p.x,p.z);
// On custom floors the shortcuts refer to regions of the plan. Calling the
// back right corner a kitchen would be misleading in an empty studio.
const sideNames=['屋子中央','左后区','右后区','右前区','左前区'];
const originalWalls=H.blueprint.preset('cat').decks[0].lines;
function zoneName(room,plan,deck){
  if(!plan||room.id==='garden')return room.name;
  const walls=plan.decks[deck||0].lines;
  const standard=walls.length===originalWalls.length&&originalWalls.every(s=>
    walls.some(w=>s.c===w.c&&s.along===w.along&&s.a===w.a&&s.b===w.b));
  return standard?room.name:sideNames[H.rooms.indexOf(room)]||room.name;
}
const fabric=new Set(['sofa','bed','nest','cushion','tent','hammock','rug','mat','round','wool','basket','fetchBird','pomBall','snowMat']);
const ceramic=new Set(['water','dish','bath','plant','flower','aquarium','lamp','waterBowl','flowerpot','blossom','teapot']);
const assembled=new Set(['bench','table','desk','books','piano','hearth','pantry','tree','shelf','windowseat','kennel','trellis']);
function drop(ui,type,adding=false){
  if(type==='ball'||type==='fetchBall')return ui.foley?.('bounce');
  const surface=type==='litter'?'sand':fabric.has(type)?'fabric':ceramic.has(type)?'stone':'wood';
  ui.foley?.(adding&&assembled.has(type)?'build':'place',{surface});
}

// Edits are isolated until Save, including theme changes. A partially moved
// wardrobe can never leak through a timed autosave or a companion switch.
export class Decorate{
  constructor(home,root){
    for(const name of ['tiles','studioTiles']){
      const tileSheet=new Image();
      tileSheet.decoding='async';tileSheet.src=new URL('./'+name+'.webp',import.meta.url).href;
    }
    this.home=home;
    this.root=root;this.world=home.world;this.api=home.api;this.ui=home.ui;
    this.$=q=>root.querySelector(q);
    const $=this.$;
    root.insertAdjacentHTML('beforeend',`
      <div id="waypoint" class="pet-tag" hidden></div>
      <div id="placeSheet" hidden>
        <div class="place-page">
          <header><strong>房间与花园</strong><button type="button" id="viewRoof">${charm('home')}<span>看整座家</span></button>${frame('placesClose','cancel','关闭')}</header>
          <div id="roomCalendar"><span></span><time></time><span></span></div>
          <div id="zoneTiles"></div>
          <div class="visit-mode">
            <button type="button" id="visitUse" aria-pressed="true">试试看</button>
            <button type="button" id="visitNear" aria-pressed="false">叫到旁边</button>
          </div>
          <div id="visitList"></div>
        </div>
      </div>
      <div id="studio" hidden>
        <div id="draftPad"></div>
        <div class="craftbar">
          ${frame('studioCancel','cancel','取消')}${frame('studioUndo','undo','撤销')}${frame('studioRedo','undo','重做')}
          <div class="zone-select">${frame('areaBack','prev','上一个房间')}<b id="areaTitle"></b>${frame('areaNext','next','下一个房间')}</div>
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
          <section id="removeFurniture" hidden>
            <strong>要删除这件摆设吗？</strong><p></p>
            <button type="button" id="keepFurniture">取消</button><button type="button" id="confirmRemove">删除摆件</button>
          </section>
          <div id="editHint"><span>拖动家具摆放，点下方添加</span>
            <button type="button" id="studioTidy" hidden>${charm('tidy')}<span>打扫一下</span></button>
          </div>
          <div class="bins">${categories.map((c,i)=>'<button type="button" data-cat="'+i+'">'+c+'</button>').join('')}</div>
          <div id="catalog"></div>
        </div>
      </div>`);
    $('#places').onclick=()=>this.tray?this.closeTray():this.openTray();
    $('#overview').onclick=()=>{
      if(home.focus)home.recenter();
      else{home.recenter();home.focus=true;}
      this.focus();
    };
    $('#placesClose').onclick=()=>this.closeTray();
    $('#viewRoof').onclick=()=>{
      this.closeTray();home.recenter();home.focus=true;this.world.view.zoom=1.52;this.focus();
    };
    for(const near of [false,true])$(near?'#visitNear':'#visitUse').onclick=()=>{
      this.near=near;
      $('#visitUse').setAttribute('aria-pressed',String(!near));$('#visitNear').setAttribute('aria-pressed',String(near));
    };
    $('#placeSheet').onclick=e=>{if(e.target.id==='placeSheet')this.closeTray();};
    $('#furnish').onclick=()=>this.begin();
    $('#areaBack').onclick=()=>this.area(-1);
    $('#areaNext').onclick=()=>this.area(1);
    $('#studioCancel').onclick=()=>this.discard();
    $('#studioSave').onclick=()=>this.save();
    $('#studioUndo').onclick=()=>this.undo();
    $('#studioRedo').onclick=()=>this.undo(true);
    $('#studioTidy').onclick=()=>this.tidy();
    $('#studioTurn').onclick=()=>this.turn();
    this.align=true;
    $('#studioAlign').onclick=()=>{
      this.align=!this.align;
      $('#studioAlign').setAttribute('aria-pressed',String(this.align));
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
        if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();this.plans.undo(e.shiftKey);}
        if(e.key==='Escape'){e.preventDefault();this.back();}
        return;
      }
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();this.undo(e.shiftKey);}
      if(e.key==='Delete'&&this.selection){e.preventDefault();this.confirmDelete(true);}
      if(e.key==='Escape'){e.preventDefault();this.back();}
    });
    // A mouse wheel should reach hidden categories even on a short screen.
    for(const node of [$('#catalog'),$('#visitList'),$('.bins')]){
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
  update(at,llm){
    this.plans.update();
    if(this.tray&&!this.plans.chooser.open&&Date.now()>=this.nextClock)this.calendar();
    const place=roomFor(at);
    const viewing=this.world.free&&this.world.aim?roomFor(this.world.aim):this.home.focus?.name?this.home.focus:place;
    const plan=this.home.layout.plan;
    if(place!==this.room||viewing!==this.viewing||plan!==this.shownPlan||this.world.deck!==this.shownDeck){
      this.shownPlan=plan;this.shownDeck=this.world.deck;
      this.room=place;this.viewing=viewing;this.$('#places span').textContent=zoneName(viewing,plan,this.shownDeck);
    }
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
  openTray(){
    if(!this.home.visible||this.open||this.home.game.active)return;
    const $=this.$;
    if(!this.home.calls.pending?.blocked)this.home.calls.cancel();
    this.tray=true;
    this.calendar();
    this.inspect(this.viewing||this.room||roomFor(this.home.walk.at));
    $('#placeSheet').hidden=false;
  }
  calendar(){
    this.nextClock=Date.now()+2000;
    const sky=this.ui.snapshot().weather;
    const bar=this.$('#roomCalendar');
    bar.hidden=!sky?.season;
    if(bar.hidden)return;
    const tr=k=>window.qpetI18n?.t(k)||k;
    const [season,clock,weather]=bar.children;
    const pad=n=>String(Math.floor(n)).padStart(2,'0');
    season.textContent=tr({spring:'春季',summer:'夏季',autumn:'秋季',winter:'冬季'}[sky.season]);
    const day=!sky.realTime&&sky.seasonDay?(window.qpetI18n?.format('第 {0} 天',sky.seasonDay)||'第 '+sky.seasonDay+' 天'):pad(sky.month)+'/'+pad(sky.day);
    clock.textContent=tr(sky.realTime?'本地时间':'小屋时间')+' '+day+' '+pad(sky.hour)+':'+pad(sky.hour*60%60);
    const condition=sky.snowRate>0?'降雪':sky.rainRate>0?'降雨':sky.cloud>=72?'阴天':sky.cloud>33?'多云':'晴天';
    weather.textContent=tr(sky.realWeather?'当地天气':'小屋天气')+' · '+tr(condition);
  }
  inspect(zone){
    const $=this.$,layout=this.home.layout;
    const list=$('#zoneTiles');
    list.innerHTML=H.rooms.map((r,i)=>{
      const type=['hearth','bed','fridge','desk','aquarium','flower'][i];
      return '<button type="button" data-zone="'+i+'" aria-pressed="'+(zone===r)+'">'+tile(type)+'<span>'+zoneName(r,layout.plan,this.world.deck)+
        '</span>'+(r===this.room?charm('pin'):'')+'</button>';
    }).join('');
    for(const b of list.children){
      b.onclick=()=>{
        const room=H.rooms[+b.dataset.zone];
        if(room===zone)this.look(room);
        else this.inspect(room);
      };
    }
    const bin=$('#visitList');
    const items=layout.items.filter(f=>roomFor(f)===zone&&!(H.hanging(f)&&f.y));
    bin.innerHTML='<button type="button" id="goArea">'+charm('pin')+'<span>唤它过来</span></button>'+
      '<button type="button" id="viewArea">'+charm('view')+'<span>去看看</span></button>'+
      items.map(f=>'<button type="button" data-visit="'+f.id+'">'+tile(f.type)+'<span>'+H.catalog[f.type].name+'</span>'+(f.deck?'<small>2F</small>':'')+'</button>').join('');
    bin.scrollLeft=0;
    $('#goArea').onclick=()=>this.go(zone);
    $('#viewArea').onclick=()=>this.look(zone);
    for(const b of bin.querySelectorAll('[data-visit]'))b.onclick=()=>{
      const item=items.find(i=>i.id===+b.dataset.visit);
      if(this.near)this.home.callTo(item);else this.home.invite(item);
    };
  }
  look(zone){
    this.closeTray();
    const level=this.world.floorChoice;
    this.home.recenter();
    if(zone.id!=='garden'&&level!=null)this.world.floorChoice=this.world.deck=level;
    this.home.focus=zone;
    this.tell(zoneName(zone,this.home.layout.plan,this.world.deck));
    this.focus();
  }
  go(zone){
    const [x,z]=zone.focus;
    const to=this.home.walk.space.anchor({x,z,deck:zone.id==='garden'?0:this.world.deck});
    this.home.invite(null,to);
  }
  closeTray(){
    if(this.plans.chooser.open)this.plans.hideChooser();
    this.tray=false;this.$('#placeSheet').hidden=true;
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
    this.draft=clone(this.home.layout);
    this.breed=this.ui.snapshot().state.pet.breed;
    this.swept=false;
    this.originalSupport=this.home.layout.items.find(f=>f.id===this.home.walk.perch?.id);
    this.history=[];this.redo=[];
    this.open=true;
    this.previousFloor=this.world.floorChoice;
    this.world.floorChoice=this.world.deck;
    this.world.setLayout(this.draft);
    this.areaId=H.rooms.indexOf(this.home.focus?.name?this.home.focus:roomFor(this.home.walk.at));this.area(0);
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
      if(this.drag?.target)this.preview(this.drag.target);
      this.contacts?.clear();
      this.drag=null;this.hintSpot();
    }
  }
  discard(){
    if(this.plans.chooser.open)this.plans.hideChooser();
    if(!this.open)return;
    this.plans.close();
    this.open=false;this.drag=null;
    this.pause({});
    this.draft=null;this.history=this.redo=null;
    this.select(null);
    this.world.setLayout(this.home.layout);
    this.world.floorChoice=this.home.layout.plan?.stairs?this.previousFloor:null;
    this.world.editShift=null;
    this.home.delay=25;
  }
  async save(){
    if(!this.open||this.drag||this.saving||this.turning||!this.$('#removeFurniture').hidden)return;
    if(this.home.walk.moving)return this.ui.toast('等它停下脚步再布置吧');
    if(this.plans?.open)return;
    if(this.draft.plan?!auditPlan(this.draft).ok:!new H.Floor(this.draft,.36).connected())return this.ui.toast('给门口和过道留一点空间');
    if(this.home.layout?.sketch)this.draft.sketch=this.home.layout.sketch;
    const saving=this.draft;
    this.saving=true;this.$('#studio').inert=true;
    let ok;
    try {ok=await this.api.saveLayout(saving);} catch {ok=false;}
    finally {this.saving=false;this.$('#studio').inert=false;}
    if(!this.open||saving!==this.draft)return;
    if(!ok)return this.ui.toast('没有保存成功，请再试一次');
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
    this.discard();
    this.home.recenter();this.ui.toast('小窝布置好了');
  }
  area(change){
    if(this.drag?.target)this.preview(this.drag.target);
    this.areaId=(this.areaId+H.rooms.length+change)%H.rooms.length;
    if(this.world.floorChoice&&this.zone.id==='garden')this.areaId=change<0?H.rooms.length-2:0;
    this.$('#areaTitle').textContent=zoneName(this.zone,this.draft?.plan,this.world.floorChoice??this.world.deck);
    this.world.editShift={zoom:1,x:0,z:0};
    this.drag=null;
    this.select(null);
  }
  select(f){
    if(this.turning)this.endTurn(false);
    this.hintSpot();
    this.selection=f;
    this.world.select(f);
    const $=this.$;
    this.confirmDelete(false);
    $('#furnitureTools').hidden=!f;$('#editHint').hidden=!!f;
    $('#angleTools').hidden=!f||H.hanging(f)||f.type==='round';
    if(!f){
      $('#studioTidy').hidden=!this.draft||this.swept||!(this.draft.traces?.[this.breed]||this.world.traces?.trail.marks.length);
      return;
    }
    const j=this.home.walk;
    // The original layout stays untouched while the pet climbs down.
    if(j.perch?.id===f.id&&j.ground&&!j.moving){
      j.follow(j.ground,null,null,window.QPetCore.getBreed(this.breed).species,()=>this.home.remember?.('edit',true));
    }
    $('#furnitureName').textContent=H.catalog[f.type].name;
    $('#angleText').textContent=H.degrees(f.q)+'°';
    $('#angleRange').value=H.degrees(f.q);
    for(const b of this.root.querySelectorAll('[data-color]'))b.setAttribute('aria-pressed',String(+b.dataset.color===f.color));
    $('#studioTurn').disabled=H.hanging(f)||f.type==='round';
    $('#studioMore').hidden=crafts.has(f.type);
    $('#studioAlign').hidden=H.hanging(f);
    if(H.hanging(f))this.hintSpot('靠墙摆放，自动调整朝向',true);
    else if(H.small(f)&&!f.on)this.hintSpot('挪到桌边试试',true);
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
    if(open&&(!f||!this.canMove()))return;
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
    const saved=(this.draft.stored||[]).filter(f=>!f.on);
    this.$('[data-cat="7"]').classList.toggle('filled',saved.length>0);
    bin.innerHTML=n===7?saved.length?saved.map(f=>'<button type="button" data-restore="'+f.id+'" title="取出来">'+
      tile(f.type)+'<span>'+H.catalog[f.type].name+'</span><em style="--sample:'+palette[f.color][0]+'"></em></button>').join(''):
      '<p>收起来的家具会放在这里</p>':n===6?
      ['walls','floor'].map(k=>'<div class="paintStrip"><b>'+(k==='walls'?'墙纸':'地板')+'</b>'+swatches(k)+'</div>').join(''):
      Object.values(H.catalog).filter(f=>f.category===n&&(!crafts.has(f.type)||stock[f.type])).map(f=>'<button type="button" data-type="'+f.type+'">'+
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
    this.world.setLayout(this.draft);this.select(null);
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
    if(!this.selection||!this.canMove())return;
    const f=this.selection,items=this.draft.items,stored=this.draft.stored||=[];
    const linked=items.filter(o=>o.on===f.id);
    if(stored.length+linked.length+Number(!remove)>H.capacity)return this.ui.toast('先从收纳箱取出一件吧');
    this.change();
    if(!remove){
      const item={...f};
      delete item.y;delete item.on;
      stored.push(item);
    }
    for(const o of linked){
      const copy={...o};delete copy.y;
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
  preview(item,problem){
    for(const f of H.moveParts(this.draft,item))this.world.position(f);
    this.world.select(item,!problem);
    this.hintSpot(problem?issues[problem]||issues.occupied:'');
  }
  commitPose(item){
    const f=this.selection,issue=this.problem(item,true);
    if(issue){
      this.preview(f);this.select(f);this.hintSpot(issues[issue]||issues.occupied,true);return false;
    }
    if(f.x!==item.x||f.z!==item.z||f.q!==item.q||f.on!==item.on){
      this.change();
      for(const next of H.moveParts(this.draft,item)){
        const o=this.draft.items.find(e=>e.id===next.id);
        if(!next.y)delete o.y;
        if(!next.on)delete o.on;
        Object.assign(o,next);
        this.world.position(o);
      }
      this.world.refreshFloor?.();
    }else this.preview(f);
    this.select(f);return true;
  }
  freeSpot(item,nudge=5,parts){
    const zone=this.zone;
    const fits=trial=>roomFor(trial)===zone&&!this.problem(trial,false,parts?.(trial));
    if(H.hanging(item))return H.wallSpots(item,zone,this.draft).find(fits);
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
    const item=this.turning={...f,q:H.quarter(angle/90)};
    this.preview(item,this.problem(item));
    this.$('#angleText').textContent=angle+'°';
  }
  endTurn(commit){
    if(!this.turning)return;
    const item=this.turning;this.turning=null;
    if(!this.selection||!this.draft)return;
    if(commit&&this.canMove()){
      if(this.commitPose(item))this.ui.foley?.('turn');
    }else{
      this.preview(this.selection);
      this.$('#angleText').textContent=H.degrees(this.selection.q)+'°';
      this.$('#angleRange').value=H.degrees(this.selection.q);
    }
  }
  turn(deg=90){
    const f=this.selection;
    if(!f||H.hanging(f)||!this.canMove())return;
    const target={...f,q:H.quarter(f.q+deg/90)};
    const next=this.freeSpot(target,deg===90?.66:0);
    if(!next)return this.hintSpot(issues[this.problem(target)]||'这里太挤了',true);
    if(this.commitPose(next))this.ui.foley?.('turn');
  }
  add(type,id,copy){
    if(!this.canMove())return;
    const items=this.draft.items,stored=this.draft.stored||[];
    const old=stored.find(f=>f.id===id);
    if(id&&!old)return;
    if(old)type=old.type;
    if(type==='birdBowl'&&this.zone.id!=='garden')return this.hintSpot(issues.outside,true);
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
    const item=this.freeSpot(H.project(this.draft,base),7,shifted)||(!copy&&this.freeSpot({...base,q:H.quarter(base.q+1)},7,shifted));
    if(!item)return this.hintSpot(H.hanging(base)?issues.mount:'这里太挤了',true);
    const group=shifted?.(item)||[item];
    const reason=this.problem(item,true,group);
    if(reason)return this.hintSpot(issues[reason]||'这里太挤了',true);
    this.change();
    items.push(...group);
    if(old)this.draft.stored=stored.filter(f=>f.id!==id&&f.on!==id);
    this.draft.nextId=H.nextId(this.draft);
    if(old)this.tab(this.category);
    this.world.setLayout(this.draft);this.select(item);
    drop(this.ui,type,true);
  }
  paint(key,n){
    const source=key==='color'?this.selection:this.draft;
    if(!source||source[key]===n)return;
    this.change();source[key]=n;
    this.world.setLayout(this.draft);
    if(key==='color')this.select(source);
    else this.tab(6);
    this.ui.foley?.('paint');
  }
  bind(pad){
    const points=this.contacts=new Map();
    const status=()=>{
      const [a,b]=points.values();
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,r:Math.max(20,Math.hypot(a.x-b.x,a.y-b.y))};
    };
    pad.onwheel=e=>{
      if(!this.open||this.drag)return;
      e.preventDefault();
      const off=this.world.editShift;
      off.zoom=Math.max(.25,Math.min(1.24,off.zoom*Math.exp(Math.min(.31,Math.max(-.31,e.deltaY*(e.deltaMode?.08:.0016))))));
    };
    pad.onpointerdown=e=>{
      if(!this.open||this.saving||this.turning||!this.$('#removeFurniture').hidden||points.size>=2||e.button===2)return;
      pad.setPointerCapture(e.pointerId);
      const x=e.clientX,y=e.clientY;
      points.set(e.pointerId,{x,y});
      if(points.size===2){
        if(this.drag?.target){this.preview(this.drag.target);this.select(this.drag.target);}
        this.drag=null;
        return;
      }
      const target=this.world.pick(x,y),origin=this.world.homePoint(x,y);
      if(e.pointerType==='mouse'&&(e.button===1||!target)){
        this.drag={id:e.pointerId,x,y,pan:{...this.world.editShift}};
        if(e.button===0)this.select(null);
        return;
      }
      this.drag={id:e.pointerId,x,y,target,origin};
      this.select(target);
    };
    pad.onpointermove=e=>{
      if(!points.has(e.pointerId)||!this.open)return;
      const before=points.size===2&&status();
      const x=e.clientX,y=e.clientY;
      points.set(e.pointerId,{x,y});
      if(before){
        const after=status(),off=this.world.editShift,delta=this.world.range*.46/innerHeight;
        off.zoom=Math.max(.25,Math.min(1.2,off.zoom*before.r/after.r));
        off.x=Math.max(-8.4,Math.min(8.4,off.x-(after.x-before.x)*delta));
        off.z=Math.max(-7.6,Math.min(H.bounds.f,off.z-(after.y-before.y)*delta));
        return;
      }
      const d=this.drag;
      if(d?.pan){
        const off=this.world.editShift,delta=this.world.range*.46/innerHeight;
        off.x=Math.max(-8.4,Math.min(8.4,d.pan.x-(x-d.x)*delta));
        off.z=Math.max(-7.6,Math.min(H.bounds.f,d.pan.z-(y-d.y)*delta));
        return;
      }
      if(!d?.target||!d.origin||Math.hypot(d.x-x,d.y-y)<4)return;
      const p=this.world.homePoint(x,y);if(!p)return;
      if(this.home.walk.moving||this.home.walk.perch?.id===d.target.id)return;
      const raw=H.project(this.draft,{...d.target,x:grid(d.target.x+p.x-d.origin.x),z:grid(d.target.z+p.z-d.origin.z)});
      const item=d.next=this.align?alignEdges(this.draft,raw):raw;
      const issue=this.problem(item);
      this.preview(item,issue);
    };
    pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
      if(!points.delete(e.pointerId))return;
      const d=this.drag;this.drag=null;
      if(!d?.target||!d.next||!this.open)return;
      if(e.type==='pointerup'&&this.canMove()){
        if(this.commitPose(d.next))drop(this.ui,d.target.type);
      }else{
        this.preview(d.target);this.select(d.target);
      }
    };
  }
}
