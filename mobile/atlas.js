import {V} from '../renderer/math.js';
import {basketIcon} from './toyBasket.js';
import {glyph} from './roomIcons.js';
import {charm} from './charms.js';
import {gardenIcon} from './gardenIcons.js';
import {icon} from '../renderer/icons.js';

const H=globalThis.QPetHabitat;
const tr=s=>globalThis.qpetI18n?.t(s)||s;
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
const palette={fire:'flame',bird:'bird',window:'wind',clock:'timer'};
const beds={crop:['菜地','carrot'],flower:['花圃','daisy'],fiber:['手作园','cotton']};
const pointArt=p=>p.group?gardenIcon(beds[p.group][1]):art(p.kind);
const typeArt={hearth:'fire',bed:'sleep',nest:'sleep',kennel:'sleep',strawNest:'sleep',basket:'toy',waterBowl:'water',water:'water',
  birdBowl:'bird',clock:'clock',aquarium:'fish',dish:'feed',shareBasket:'feed',flowerpot:'farm',vase:'farm',starVase:'farm'};
const art=k=>k==='toy'?basketIcon:palette[k]?glyph(palette[k]):k==='farm'?gardenIcon('plots'):k==='sleep'||k==='feed'?icon(k):
  k==='fish'||k==='pier'?'<svg viewBox="0 0 24 24" fill="#62bad3" stroke="#26536a" stroke-width="1.7"><path d="M2 12Q9 1 17 10L22 6V18L17 14Q9 23 2 12Z"/><circle cx="7" cy="11.5" r=".7"/><path d="M10 8Q14 12 10 16" fill="none"/></svg>':
  charm(k==='water'?'water':'home');

// Read the living layout, never a second set of points embedded in a map.
export function points(layout,spot,sky){
  const out=[];
  if(spot)out.push({key:'pier',name:'钓鱼',kind:'pier',x:spot.x,y:.39,z:spot.z,deck:0});
  const fields=H.fields(layout);
  for(const p of fields.gardenBeds){
    const center=p.edges?fields.plots[p.slots.reduce((a,b)=>H.gap(fields.plots[a],p)<H.gap(fields.plots[b],p)?a:b)]:p;
    out.push({key:'plot'+p.slots[0],name:beds[p.group][0],kind:'farm',group:p.group,
      x:center.x,z:center.z,y:.16+(fields.plots[p.slots[0]].y||0),deck:0,size:Math.max(p.w,p.d)});
  }
  for(const f of layout.items){
    const c=H.catalog[f.type];
    if(!c||c.category===5)continue;
    const kind=typeArt[f.type]||(H.looseToy?.(f)?'toy':'home');
    out.push({key:'object'+f.id,id:f.id,name:c.name,kind,x:f.x,z:f.z,deck:H.deckOf(f),
      y:H.baseY(f)+H.relief(f.x,f.z)+(f.y||0)+c.h*.63,size:Math.max(c.w,c.d,c.h)});
  }
  for(const deck of layout.plan?.stairs?[0,1]:[0]){
    H.windows.forEach((s,i)=>out.push({key:'window'+deck+'-'+i,name:H.windowGap(sky,s,deck)>.5?'关上窗户':'打开窗户',
      kind:'window',deck,x:s.x,y:deck*H.blueprint.height+s.y+.34,z:s.z,yaw:Math.atan2(s.nx,s.nz),index:i+1}));
  }
  for(const p of out)p.area=H.roomAt(p.x,p.z);
  return out;
}

// Let the building, not a mass of overlapping icons, occupy the centre.
// Keep each area together even while orbiting, and reserve the pier's own
// pin so it is reachable when the river is below the bottom edge.
export function clusters(list,width,height,margin){
  const buckets=new Map(),roomArt={bedroom:'sleep',living:'fire',porch:'fish',studio:'clock',kitchen:'feed'};
  for(const p of list){
    // Each real bed gets a pin. A very short split-screen view combines
    // them into a three-choice list instead of overlapping touch targets.
    const key=p.kind==='pier'?'pier':p.area.id!=='garden'?p.area.id:
      p.group?(height-margin.top-margin.bottom<176?'farm':p.key):'garden';
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(p);
  }
  const groups=[];
  for(const [key,items] of buckets){
    const mean=k=>Math.round(items.reduce((sum,p)=>sum+p[k],0)/items.length);
    const x=limit(mean('left'),margin.left,width-margin.right),y=limit(mean('top'),margin.top,height-margin.bottom);
    const icon=items.find(p=>p.kind===roomArt[key])||items.find(p=>p.kind!=='home'&&p.kind!=='window')||items[0];
    const name=key==='farm'?'小农场':items[0].group||key==='pier'?items[0].name:items[0].area.name;
    groups.push({key,items,name,icon,x,y,cx:x,cy:y});
  }
  const rows=groups.filter(g=>g.key!=='pier').sort((a,b)=>a.cx-b.cx);
  for(const [i,g] of rows.entries()){
    const right=i>=Math.ceil(rows.length/2);
    const offset=limit(Math.min(width,height)*.19,58,132);
    const outer=Math.min(width/2-(right?margin.right:margin.left),height*.8);
    const lane=Math.min(outer,Math.max(outer*.79,Math.abs(g.cx-width/2)+offset));
    g.x=Math.round(width/2+(right?lane:-lane));
    g.right=right;
  }
  const pier=groups.find(g=>g.key==='pier');
  if(pier){
    pier.y=Math.min(height-margin.bottom,pier.cy+24);
    // Turning the island sideways can project the pier onto another pin.
    pier.x=limit(pier.x,Math.max(...rows.filter(g=>!g.right).map(g=>g.x+56)),
      Math.min(...rows.filter(g=>g.right).map(g=>g.x-56)));
  }
  for(const side of [false,true]){
    const col=rows.filter(g=>g.right===side).sort((a,b)=>a.y-b.y);
    const gap=Math.min(52,(height-margin.top-margin.bottom)/Math.max(1,col.length-1));
    let min=margin.top;
    for(const g of col){g.y=Math.max(min,g.y);min=g.y+gap;}
    let max=height-margin.bottom;
    for(const g of col.reverse()){g.y=Math.round(Math.min(max,g.y));max=g.y-gap;}
  }
  return groups;
}
export function snapshot(h){
  const w=h.world,v=w.view;
  return {layout:h.layout,focus:h.focus,free:w.free,deck:w.deck,floorChoice:w.floorChoice,
    fixed:w.fixed&&{...w.fixed,pivot:w.fixed.pivot.clone()},offset:w.offset.clone(),
    turning:h.navigator.turning,focusing:h.navigator.focusing,guest:h.navigator.guest,cinema:h.cinema,view:{zoom:v.zoom,orbitYaw:v.orbitYaw,orbitPitch:v.orbitPitch}};
}
export function restore(h,s){
  if(!s||s.layout!==h.layout)return;
  const w=h.world;
  h.focus=s.focus;h.cinema=!!s.cinema;h.navigator.guest=s.guest;h.navigator.focusing=s.focusing;h.navigator.toggleTurn?.(!!s.turning);
  Object.assign(w,{free:s.free,fixed:s.fixed,deck:s.deck,floorChoice:s.floorChoice});
  w.offset.copy(s.offset);Object.assign(w.view,s.view);
  h.tools.focus();
}
function button(text,svg,fn){
  const b=document.createElement('button');
  b.type='button';b.innerHTML=svg;b.title=text;b.setAttribute('aria-label',text);b.onclick=fn;
  return b;
}
export class Atlas{
  constructor(h){
    this.h=h;this.p=V();
    const el=this.el=document.createElement('aside');
    el.id='atlas';el.hidden=true;
    el.innerHTML='<div id="atlasPins"></div><nav><button id="atlasBack" type="button">'+glyph('rotate-ccw')+'<span></span></button><button id="atlasIndex" type="button">'+charm('home')+'<span>地点</span></button><button type="button" aria-pressed="true" id="atlasToggle" aria-label="地图标记" title="地图标记">'+charm('pin')+'</button></nav><div id="atlasShade" hidden><section><header><b>地点</b><button type="button" aria-label="关闭">'+glyph('x')+'</button></header><div id="atlasItems"></div></section></div>';
    h.root.append(el);
    const get=s=>el.querySelector(s);
    this.pins=get('#atlasPins');this.card=get('#atlasShade');
    this.backButton=get('#atlasBack');this.index=get('#atlasIndex');
    this.backButton.onclick=()=>this.back();
    this.index.onclick=()=>this.list(this.entries);
    this.togglePins=get('#atlasToggle');
    this.togglePins.onclick=()=>{
      this.pins.hidden=!this.pins.hidden;
      this.togglePins.setAttribute('aria-pressed',String(!this.pins.hidden));
    };
    get('header button').onclick=()=>this.collapse();
    this.card.onclick=e=>{if(e.target===this.card)this.collapse();};
  }
  get active(){return !!this.prior;}
  get wide(){return this.active&&!this.target;}
  toggle(){
    if(this.active){this.back();return;}
    const h=this.h;
    if(!h.inRoom||!h.visible||h.tools.open||h.book.open||h.lenses?.immersive||h.riverside?.active||h.photo?.active||h.retrieve?.active||h.game.active)return;
    h.ui.hideHud();h.tools.closeTray();h.navigator.close();
    this.prior=snapshot(h);
    this.map();
  }
  map(){
    const h=this.h,w=h.world;
    this.collapse();
    this.target=null;
    this.entries=points(h.layout,h.riverside?.api?.spots?.[0],h.api.household());
    this.el.hidden=false;this.pins.hidden=false;this.index.hidden=this.togglePins.hidden=false;
    this.togglePins.setAttribute('aria-pressed','true');
    this.backButton.querySelector('span').textContent='返回';
    h.root.classList.add('map-open');h.root.classList.remove('map-place');
    w.reset();h.focus=true;h.cinema=false;
    Object.assign(w.view,this.mapView||{orbitYaw:0,orbitPitch:0,zoom:1});
    h.tools.focus();this.signature=null;
    this.pins.replaceChildren();this.next=0;
  }
  list(items,g){
    if(!items?.length)return;
    const body=this.card.querySelector('#atlasItems');
    body.replaceChildren();
    const area=p=>p.area.id==='garden'?tr(p.area.name):((p.deck+1)+'F · '+tr(p.area.name));
    const sorted=items.slice().sort((a,b)=>a.deck-b.deck||H.rooms.indexOf(a.area)-H.rooms.indexOf(b.area)||a.name.localeCompare(b.name));
    let last;
    for(const p of sorted){
      const key=area(p);
      if(last!==key){
        const title=document.createElement('strong');title.textContent=key;title.translate=false;body.append(title);last=key;
      }
      const name=tr(p.name)+(p.index?' '+p.index:'');
      const b=button(name,pointArt(p),()=>this.go(p));
      b.dataset.point=p.key;b.translate=false;
      const span=document.createElement('span');span.textContent=name;b.append(span);body.append(b);
    }
    this.card.querySelector('header b').textContent=g?.name||'全部地点';
    this.card.hidden=false;
    body.scrollTop=0;
    const page=this.card.firstElementChild,rect=page.getBoundingClientRect();
    page.style.left=Math.round(limit((g?.x??innerWidth/2)-rect.width*.5,10,innerWidth-rect.width-10))+'px';
    page.style.top=Math.round(limit((g?.y??innerHeight/2)-rect.height*.45,38,innerHeight-rect.height-14))+'px';
  }
  collapse(){this.card.hidden=true;}
  go(p){
    const h=this.h,w=h.world;
    if(!this.active||!this.entries.includes(p)||!w.camera||!w.pin())return;
    this.collapse();
    this.target=p;
    this.pins.hidden=true;this.index.hidden=this.togglePins.hidden=true;
    this.backButton.querySelector('span').textContent='返回地图';
    h.root.classList.remove('map-open');h.root.classList.add('map-place');
    h.focus=false;w.floorChoice=w.deck=p.deck;
    const ratio=w.camera.aspect,half=Math.tan(w.camera.fov*Math.PI/360);
    const size=p.kind==='pier'?4:p.group?p.size*1.33:p.kind==='window'?2.98:Math.max(2.24,(p.size||1)*1.58);
    const distance=Math.max(2.46,size/(Math.min(1,ratio)*half*2));
    w.view.orbitYaw=w.view.orbitPitch=0;
    w.view.zoom=1;
    // Look into the western bed from the path, clear of the cherry crown.
    Object.assign(w.fixed,{pivot:V(p.x,p.y,p.z),distance,zoom:1,deck:p.deck,near:1.45,locked:true,
      subject:p.id?w.furniture.get(p.id):null,yaw:p.yaw??(p.kind==='pier'?Math.PI:p.group==='flower'?.12:-.14),
      pitch:p.kind==='window'?.26:p.group?1.24:p.kind==='farm'?.97:.64});
    w.offset.set(0,0,0);h.tools.focus();
    h.navigator.tip(p.name,1600);
  }
  back(){
    if(!this.active)return false;
    if(!this.card.hidden)this.collapse();
    else if(this.target)this.map();
    else this.close(true);
    return true;
  }
  close(resume=false){
    const prior=this.prior;
    this.collapse();this.prior=this.mapView=this.target=this.entries=null;
    this.el.hidden=true;this.pins.replaceChildren();
    this.h.root.classList.remove('map-open','map-place');
    if(resume)restore(this.h,prior);
  }
  frame(camera){
    if(!this.wide||this.pins.hidden||!this.card.hidden)return;
    const h=this.h,w=h.world;
    if(h.age<this.next&&this.width===innerWidth&&this.height===innerHeight)return;
    this.next=h.age+.07;this.width=innerWidth;this.height=innerHeight;
    if(w.mats.china.uniforms.unfold.value<.67)return;
    this.mapView={zoom:w.view.zoom,orbitYaw:w.view.orbitYaw,orbitPitch:w.view.orbitPitch};
    const v=this.p;
    for(const p of this.entries){
      w.group.localToWorld(v.set(p.x,p.y,p.z)).project(camera);
      p.left=(1+v.x)*innerWidth*.5;p.top=(1-v.y)*innerHeight*.5;
    }
    // Reading inline host values doesn't force layout. A 180° turn can
    // move the cutout to the other side without changing viewport size.
    const style=document.documentElement.style;
    const inset=side=>parseFloat(style.getPropertyValue('--safe-'+side))||0;
    const short=innerWidth>innerHeight&&innerHeight<=520;
    const top=short?parseFloat(style.getPropertyValue('--tap-top')):NaN;
    const groups=clusters(this.entries,innerWidth,innerHeight,{
      left:Math.max(40,32+inset('left')),right:Math.max(40,32+inset('right')),
      top:Math.max(short?76:102,(Number.isFinite(top)?top:inset('top'))+66),
      bottom:Math.max(40,22+inset('bottom'))
    });
    const signature=groups.map(g=>g.items.map(p=>p.key).join(':')).join(',');
    if(signature!==this.signature){
      this.signature=signature;
      this.pins.replaceChildren(...groups.map((g,i)=>{
        const p=g.icon,n=g.items.length;
        const name=n===1?tr(p.name):tr(g.name)+' · '+n;
        const b=button(name,'<i aria-hidden="true"></i>'+(n===1?pointArt(p):art(p.kind))+(n>1?'<b>'+n+'</b>':''),()=>{
          const group=this.groups[i];
          if(group.items.length===1)this.go(group.items[0]);else this.list(group.items,group);
        });
        b.className='atlas-pin '+p.kind;b.dataset.point=g.key;
        return b;
      }));
    }
    this.groups=groups;
    groups.forEach(({x,y,cx,cy},i)=>{
      const b=this.pins.children[i],line=b.firstElementChild;
      b.style.transform='translate3d('+(x-28)+'px,'+(y-22)+'px,0)';
      const r=Math.hypot(cx-x,cy-y);
      line.style.width=r+'px';
      line.style.transform='rotate('+Math.atan2(cy-y,cx-x)+'rad)';
    });
  }
}
