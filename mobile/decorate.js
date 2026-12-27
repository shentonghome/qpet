import {palette} from './craft.js';
import {charm} from './charms.js';
import './traceLabels.js';
const H=window.QPetHabitat;
const clone=v=>JSON.parse(JSON.stringify(v));
const categories=['休息','陈设','厨房','玩乐','花园','地毯','墙和地板'];
const tiles=Object.keys(H.catalog);
const tile=type=>{
  const i=tiles.indexOf(type);
  return '<i class="tile" style="background-position:'+100*(i%8)/7+'% '+100*Math.floor(i/8)/3+'%"></i>';
};
const frame=(id,key,text)=>'<button type="button" id="'+id+'" aria-label="'+text+'">'+charm(key)+'</button>';
const swatches=prefix=>H.themes.map((name,n)=>'<button type="button" data-'+prefix+'="'+n+'" aria-label="'+name+
  '" style="--paint:'+palette[n][0]+';--halo:'+palette[n][1]+'"></button>').join('');
const grid=x=>Math.round(x*20)/20;
const roomFor=p=>H.roomAt(p.x,p.z);
const fabric=new Set(['sofa','bed','nest','cushion','tent','hammock','rug','mat','round','wool']);
const ceramic=new Set(['water','dish','bath','plant','flower','aquarium','lamp']);
const assembled=new Set(['bench','table','desk','books','piano','hearth','pantry','tree']);
function drop(ui,type,adding=false){
  if(type==='ball')return ui.foley?.('bounce');
  const surface=type==='litter'?'sand':fabric.has(type)?'fabric':ceramic.has(type)?'stone':'wood';
  ui.foley?.(adding&&assembled.has(type)?'build':'place',{surface});
}

// Edits are isolated until Save, including theme changes. A partially moved
// wardrobe can never leak through a timed autosave or a companion switch.
export class Decorate{
  constructor(home,root){
    this.home=home;
    this.root=root;this.world=home.world;this.api=home.api;this.ui=home.ui;
    this.$=q=>root.querySelector(q);
    const $=this.$;
    root.insertAdjacentHTML('beforeend',`
      <div id="waypoint" class="pet-tag" hidden></div>
      <div id="placeSheet" hidden>
        <div class="place-page">
          <header><strong>房间与花园</strong>${frame('placesClose','cancel','关闭')}</header>
          <div id="zoneTiles"></div>
          <h3>在这里唤它，来不来由它决定</h3>
          <div id="visitList"></div>
        </div>
      </div>
      <div id="studio" hidden>
        <div id="draftPad"></div>
        <div class="craftbar">
          ${frame('studioCancel','cancel','取消')}${frame('studioUndo','undo','撤销')}
          <div class="zone-select">${frame('areaBack','prev','上一个房间')}<b id="areaTitle"></b>${frame('areaNext','next','下一个房间')}</div>
          <button type="button" id="studioSave">${charm('check')}<b>保存</b></button>
        </div>
        <div class="drawer">
          <div id="furnitureTools">
            <span id="furnitureName"></span>
            <div class="paintStrip">${swatches('color')}</div>
            ${frame('studioTurn','turn','旋转')}${frame('studioStore','storage','收起来')}
          </div>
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
    $('#placeSheet').onclick=e=>{if(e.target.id==='placeSheet')this.closeTray();};
    $('#furnish').onclick=()=>this.begin();
    $('#areaBack').onclick=()=>this.area(-1);
    $('#areaNext').onclick=()=>this.area(1);
    $('#studioCancel').onclick=()=>this.discard();
    $('#studioSave').onclick=()=>this.save();
    $('#studioUndo').onclick=()=>this.undo();
    $('#studioTidy').onclick=()=>this.tidy();
    $('#studioTurn').onclick=()=>this.turn();
    $('#studioStore').onclick=()=>this.store();
    $('.bins').onclick=e=>{
      const c=e.target.closest('[data-cat]');
      if(c){
        this.tab(Number(c.dataset.cat));
        c.scrollIntoView({block:'nearest',inline:'nearest'});
      }
    };
    $('#studio').onclick=e=>{
      const b=e.target.closest('button');
      if(!b||!this.open)return;
      if(b.dataset.type)this.add(b.dataset.type);
      for(const key of ['color','floor','walls'])if(b.hasAttribute('data-'+key))this.paint(key,+b.dataset[key]);
    };
    this.bind($('#draftPad'));
    // A mouse wheel should reach hidden categories even on a short screen.
    for(const node of [$('#catalog'),$('#visitList'),$('.bins')]){
      node.addEventListener('wheel',e=>{
        if(node.scrollWidth<=node.clientWidth||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
        e.preventDefault();
        node.scrollLeft+=e.deltaY*(e.deltaMode?22:1);
      },{passive:false});
    }
  }
  focus(){this.$('#overview').setAttribute('aria-pressed',String(!!this.home.focus));}
  get zone(){return H.rooms[this.areaId];}
  update(at,llm){
    const place=roomFor(at);
    const viewing=this.home.focus?.name?this.home.focus:place;
    if(place!==this.room||viewing!==this.viewing){
      this.room=place;this.viewing=viewing;this.$('#places span').textContent=viewing.name;
    }
    const connected=!!(llm?.ready&&llm.connectedUntil>Date.now()&&!llm.lastError);
    if(this.lastLink!==connected){
      this.lastLink=connected;
      this.$('#roomHeart').classList.toggle('connected',connected);
    }
    if(this.lastFocus!==this.home.focus){this.focus();this.lastFocus=this.home.focus;}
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
    this.home.calls.cancel();
    this.tray=true;
    this.inspect(this.home.focus?.name?this.home.focus:this.room||roomFor(this.home.walk.at));
    $('#placeSheet').hidden=false;
  }
  inspect(zone){
    const $=this.$,layout=this.home.layout;
    const list=$('#zoneTiles');
    list.innerHTML=H.rooms.map((r,i)=>{
      const type=['hearth','bed','fridge','desk','aquarium','flower'][i];
      return '<button type="button" data-zone="'+i+'" aria-pressed="'+(zone===r)+'">'+tile(type)+'<span>'+r.name+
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
    const items=layout.items.filter(f=>roomFor(f)===zone);
    bin.innerHTML='<button type="button" id="goArea">'+charm('pin')+'<span>唤它过来</span></button>'+
      '<button type="button" id="viewArea">'+charm('view')+'<span>去看看</span></button>'+
      items.map(f=>'<button type="button" data-visit="'+f.id+'">'+tile(f.type)+'<span>'+H.catalog[f.type].name+'</span></button>').join('');
    bin.scrollLeft=0;
    $('#goArea').onclick=()=>this.go(zone);
    $('#viewArea').onclick=()=>this.look(zone);
    for(const b of bin.querySelectorAll('[data-visit]'))b.onclick=()=>this.home.invite(items.find(i=>i.id===+b.dataset.visit));
  }
  look(zone){
    this.closeTray();
    this.home.recenter();
    this.home.focus=zone;
    this.tell(zone.name);
    this.focus();
  }
  go(zone){
    const [x,z]=zone.focus;
    const to=this.home.walk.space.anchor({x,z});
    this.home.invite(null,to);
  }
  closeTray(){this.tray=false;this.$('#placeSheet').hidden=true;}
  back(){
    if(this.tray){this.closeTray();return true;}
    if(!this.open)return false;
    if(this.selection)this.select(null);
    else this.discard();
    return true;
  }
  begin(){
    if(!this.ui.ready()||!this.home.visible||this.home.game.active||this.open)return;
    if(this.home.walk.moving)return this.ui.toast('等它停下脚步再布置吧');
    this.home.calls.cancel();
    this.home.api.homeIntent();
    this.home.effect=null;
    this.closeTray();this.tell(null);
    this.draft=clone(this.home.layout);
    this.breed=this.ui.snapshot().state.pet.breed;
    this.swept=false;
    this.originalSupport=this.home.layout.items.find(f=>f.id===this.home.walk.perch?.id);
    this.history=[];
    this.open=true;
    this.world.setLayout(this.draft);
    this.areaId=H.rooms.indexOf(this.home.focus?.name?this.home.focus:roomFor(this.home.walk.at));this.area(0);
    this.tab(0);
    this.pause(this.ui.snapshot().config);
    this.$('#studioUndo').disabled=true;
  }
  pause(config){
    const active=!!(this.open&&!config.floating&&!config.paused&&!config.docked);
    document.body.classList.toggle('arranging',active);
    this.$('#studio').hidden=!active;
    if(!active){
      if(this.drag?.target){
        this.world.position(this.drag.target);
        this.world.select(this.drag.target);
      }
      this.contacts?.clear();
      this.drag=null;
    }
  }
  discard(){
    if(!this.open)return;
    this.open=false;this.drag=null;
    this.pause({});
    this.draft=null;this.history=null;
    this.select(null);
    this.world.setLayout(this.home.layout);
    this.world.editShift=null;
    this.home.delay=25;
  }
  async save(){
    if(!this.open||this.drag||this.saving)return;
    if(!new H.Floor(this.draft,.36).connected())return this.ui.toast('给门口和过道留一点空间');
    const saving=this.draft;
    this.saving=true;
    let ok;
    try {ok=await this.api.saveLayout(saving);} finally {this.saving=false;}
    if(!this.open||saving!==this.draft)return;
    if(!ok)return this.ui.toast('没有保存成功，请再试一次');
    if(this.history.length)this.ui.foley?.('finish');
    if(this.swept)this.world.traces?.trail.reset();
    this.home.owner={kind:'decorate',at:Date.now()};
    this.home.layout=this.api.homeLayout();
    const j=this.home.walk;
    const perch=this.home.layout.items.find(f=>f.id===j.perch?.id);
    if(perch&&this.originalSupport&&perch.type===this.originalSupport.type&&H.gap(perch,this.originalSupport)<.01&&perch.q===this.originalSupport.q){
      j.space=new H.Floor(this.home.layout,j.space.radius);
      if(!j.space.free(j.ground))j.cancel();
    }else j.setFloor(this.home.layout,j.space.radius);
    this.discard();
    this.home.recenter();this.ui.toast('小窝布置好了');
  }
  area(change){
    this.areaId=(this.areaId+H.rooms.length+change)%H.rooms.length;
    this.$('#areaTitle').textContent=this.zone.name;
    this.world.editShift={zoom:1,x:0,z:0};
    this.drag=null;
    this.select(null);
  }
  select(f){
    this.selection=f;
    this.world.select(f);
    const $=this.$;
    $('#furnitureTools').hidden=!f;$('#editHint').hidden=!!f;
    if(!f){
      $('#studioTidy').hidden=!this.draft||this.swept||!(this.draft.traces?.[this.breed]||this.world.traces?.trail.marks.length);
      return;
    }
    $('#furnitureName').textContent=H.catalog[f.type].name;
    for(const b of this.root.querySelectorAll('[data-color]'))b.setAttribute('aria-pressed',String(+b.dataset.color===f.color));
    $('#studioTurn').disabled=H.catalog[f.type].type==='round';
  }
  tab(n){
    this.category=n;
    for(const b of this.root.querySelectorAll('[data-cat]'))b.setAttribute('aria-pressed',String(+b.dataset.cat===n));
    const bin=this.$('#catalog');
    bin.innerHTML=n===6?
      ['walls','floor'].map(k=>'<div class="paintStrip"><b>'+(k==='walls'?'墙纸':'地板')+'</b>'+swatches(k)+'</div>').join(''):
      Object.values(H.catalog).filter(f=>f.category===n&&(f.type!=='hammock'||this.home.gardenInfo().stock.hammock)).map(f=>'<button type="button" data-type="'+f.type+'">'+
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
    this.$('#studioUndo').disabled=false;
  }
  undo(){
    if(!this.history.length)return;
    const previous=this.history.pop();
    this.draft=previous.draft;this.swept=previous.swept;
    this.world.setLayout(this.draft);this.select(null);
    this.tab(this.category);
    this.$('#studioUndo').disabled=!this.history.length;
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
  store(){
    if(!this.selection)return;
    this.change();
    this.draft.items=this.draft.items.filter(i=>i!==this.selection);
    if(this.draft.traces){
      const marks=window.QPetTraces.clean(this.draft.traces,this.draft);
      if(marks)this.draft.traces=marks;
      else delete this.draft.traces;
    }
    this.select(null);
    this.world.setLayout(this.draft);
    this.ui.foley?.('store');
  }
  fits(item){
    if(!H.valid(this.draft,item))return false;
    if(!H.solid(item)||item.id===this.home.walk.perch?.id)return true;
    const b=H.box(item),walk=this.home.walk;
    for(const p of [walk.at,walk.ground]){
      if(!p)continue;
      const dx=Math.max(0,Math.abs(b.x-p.x)-b.w/2);
      const dz=Math.max(0,Math.abs(b.z-p.z)-b.d/2);
      if(Math.hypot(dx,dz)<walk.space.radius+.08)return false;
    }
    return true;
  }
  freeSpot(item,nudge=5){
    const zone=this.zone;
    const fits=trial=>roomFor(trial)===zone&&this.fits(trial);
    if(fits(item))return item;
    for(let i=1;i<nudge*10;i++){
      for(let j=0;j<8*i;j++){
        const a=j*Math.PI/(4*i);
        const t={...item,x:grid(item.x+i*.1*Math.sin(a)),z:grid(item.z+i*.1*Math.cos(a))};
        if(fits(t))return t;
      }
    }
  }
  turn(){
    const f=this.selection;
    if(!f)return;
    const next=this.freeSpot({...f,q:(f.q+1)%4},.66);
    if(!next)return this.ui.toast('这里太挤了');
    this.change();Object.assign(f,next);
    this.world.position(f);this.select(f);
    this.ui.foley?.('turn');
  }
  add(type){
    const items=this.draft.items;
    if(type==='hammock'&&items.some(i=>i.type===type))return this.ui.toast('吊床已经摆好了');
    if(items.length>=64)return this.ui.toast('先收起一件家具吧');
    const base={type,id:items.reduce((max,f)=>Math.max(f.id,max),0)+1,x:grid(this.zone.x),z:grid(this.zone.z),q:0,color:0};
    const item=this.freeSpot(base,6)||this.freeSpot({...base,q:1},6);
    if(!item)return this.ui.toast('这里太挤了');
    this.change();
    items.push(item);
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
      if(!this.open||this.saving||points.size>=2||e.button===2)return;
      pad.setPointerCapture(e.pointerId);
      const x=e.clientX,y=e.clientY;
      points.set(e.pointerId,{x,y});
      if(points.size===2){
        if(this.drag?.target){this.world.position(this.drag.target);this.select(this.drag.target);}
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
        off.x=Math.max(-6,Math.min(6,off.x-(after.x-before.x)*delta));
        off.z=Math.max(-5,Math.min(5,off.z-(after.y-before.y)*delta));
        return;
      }
      const d=this.drag;
      if(d?.pan){
        const off=this.world.editShift,delta=this.world.range*.46/innerHeight;
        off.x=Math.max(-6,Math.min(6,d.pan.x-(x-d.x)*delta));
        off.z=Math.max(-5,Math.min(5,d.pan.z-(y-d.y)*delta));
        return;
      }
      if(!d?.target||!d.origin||Math.hypot(d.x-x,d.y-y)<4)return;
      const p=this.world.homePoint(x,y);if(!p)return;
      const item=d.next={...d.target,x:grid(d.target.x+p.x-d.origin.x),z:grid(d.target.z+p.z-d.origin.z)};
      d.ok=this.fits(item);
      this.world.position(item);this.world.select(item,d.ok);
    };
    pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
      if(!points.delete(e.pointerId))return;
      const d=this.drag;this.drag=null;
      if(!d?.target||!d.next||!this.open)return;
      if(e.type==='pointerup'&&d.ok&&(d.next.x!==d.target.x||d.next.z!==d.target.z)){
        this.change();Object.assign(d.target,d.next);
        drop(this.ui,d.target.type);
      }
      this.world.position(d.target);
      this.select(d.target);
    };
  }
}
