import * as T from '../renderer/three.js';
import {gardenTouch} from './gardenTouch.js';

const H=globalThis.QPetHabitat||globalThis.window?.QPetHabitat;
const key=f=>f.q+'@'+(f.q%2?f.x:f.z);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const grid=v=>Math.round(v*20)/20;
const angle=q=>q*Math.PI/2;
const side=q=>q<2?1:-1;
const center=f=>f.type==='shelf'?.883:f.y+H.catalog[f.type].h*.5;
const rail=f=>(f.q%2?f.x:f.z)-side(f.q)*(H.catalog[f.type].d*.5+.131);

export function supportedBy(f,wall){
  if(!wall||wall.window||wall.along!==(f.q%2===0))return false;
  const offset=wall.along?f.x-wall.x:f.z-wall.z;
  return Math.abs(rail(f)-(wall.along?wall.z:wall.x))<.03&&
    Math.abs(offset)<(wall.along?wall.w:wall.d)*.5;
}

// A wall slide carries its hangings on both faces. The normal draft
// collision and storage pass still validates every piece at its new spot.
export function carryMounts(layout,plan,deck,from,to){
  const B=H.blueprint,hit=B.pick(plan,deck,from);
  if(!hit||hit.slot)return layout;
  const {line}=hit,a=line.along?'x':'z',b=line.along?'z':'x';
  const c=B.snapTo(to,plan.decks[deck].lines,line)[b];
  if(c===line.c)return layout;
  let carried=false;
  const items=layout.items.map(f=>{
    if(!H.hanging(f)||H.deckOf(f)!==deck||line.along!==(f.q%2===0)||
      f[a]<line.a||f[a]>line.b||Math.abs(rail(f)-line.c)>.03)return f;
    carried=true;
    return {...f,[b]:grid(c+side(f.q)*(H.catalog[f.type].d*.5+.131))};
  });
  return carried?{...layout,items}:layout;
}

// Split the painted strips at windows and doorways. Hit testing uses exactly
// the same runs as the guides, on the floor that is currently being edited.
export function wallRuns(layout,item){
  const out=[],spec=H.catalog[item.type];
  for(const w of H.wallsFor(layout,H.deckOf(item))){
    if(w.window)continue;
    const a=w.along?'x':'z',b=w.along?'z':'x',half=(w.along?w.w:w.d)*.5;
    let spans=[[w[a]-half,w[a]+half]];
    if(w.outer)for(const win of H.windows){
      if(Math.abs(win[b]-w[b])>=.23)continue;
      const lo=win[a]-win.w*.5-.31,hi=win[a]+win.w*.5+.31;
      spans=spans.flatMap(([l,h])=>h<=lo||l>=hi?[[l,h]]:[[l,lo],[hi,h]]);
    }
    for(const [l,h] of spans){
      const min=Math.ceil((l+spec.w*.5+.045)*20)/20,max=Math.floor((h-spec.w*.5-.045)*20)/20;
      if(max<min)continue;
      out.push({a,b,c:w[b],min,max,l,h,outer:w.outer,id:a+w[b]+'/'+l});
    }
  }
  return out;
}

function onFace(item,run,s,coordinate){
  const {a,b,c,min,max}=run,spec=H.catalog[item.type];
  const f={...item,q:a==='x'?(s>0?0:2):(s>0?1:3),[a]:clamp(grid(coordinate),min,max),
    [b]:grid(c+s*(spec.d*.5+.131))};
  if(item.type!=='shelf')f.y=H.mountHeight(item);
  return f;
}

export function wallHit(item,runs,p,tolerance=.53){
  let found,best=tolerance;
  if(!p)return;
  for(const run of runs){
    const {a,b,l,h,c,outer}=run;
    const delta=p[b]-c,dist=Math.hypot(delta,p[a]-clamp(p[a],l,h));
    if(dist>best)continue;
    best=dist;
    const s=outer?(c>0?-1:1):delta<-.06?-1:1;
    found={run,item:onFace(item,run,s,p[a]),side:s};
  }
  return found;
}

function currentRun(runs,f){
  return runs.find(r=>r.a===(f.q%2?'z':'x')&&Math.abs(r.c-rail(f))<.029&&
    f[r.a]>=r.l&&f[r.a]<=r.h);
}

// Both horizontal dragging and vertical fine adjustment stay on one plane.
// An obstructed drag is red, never teleported to a neighbouring clear wall.
export function slideOnWall(item,x,z,y){
  const a=item.q%2?'z':'x',f={...item,[a]:grid(a==='x'?x:z)};
  if(f.type!=='shelf'&&Number.isFinite(y))f.y=H.mountHeight({...item,y});
  return f;
}

export function alignMount(layout,item){
  const a=item.q%2?'z':'x',line=rail(item);
  let dy=.112,dx=.095,h,v;
  for(const o of layout.items){
    if(o.id===item.id||!H.hanging(o)||H.deckOf(o)!==H.deckOf(item)||o.q!==item.q||
      Math.abs(line-rail(o))>.052||Math.abs(o[a]-item[a])>4.8)continue;
    const delta=center(o)-center(item);
    if(item.type!=='shelf'&&Number.isFinite(delta)&&Math.abs(delta)<Math.abs(dy)){
      h=o;dy=delta;
    }
    if(Math.abs(o[a]-item[a])<Math.abs(dx)){v=o;dx=o[a]-item[a];}
  }
  if(!h&&!v)return {item};
  const snapped={...item};
  if(h)snapped.y=H.mountHeight({...item,y:item.y+dy});
  if(v)snapped[a]=v[a];
  if(!H.valid(layout,snapped))return {item};
  return {item:snapped,h,v,key:'level/'+(h?.id||'')+'/'+(v?.id||'')};
}

// One reusable overlay with a fixed set of materials per gesture. The guide
// never enters the saved furnishings, the shadow map, or the raycast list.
class Guides{
  constructor(world){
    this.root=new T.Group();
    world.group.add(this.root);
    this.box=new T.BoxGeometry();
    this.inks=['#197a75','#a3fff0','#fff1ac','#ff786f'].map((color,i)=>
      new T.MeshBasicMaterial({color,opacity:i===0?.73:.96,transparent:true,depthTest:false,depthWrite:false}));
  }
  mark(a,x,y,z,w,h,d,i){
    const obj=this.root.children[this.n]||new T.Mesh(this.box);
    if(!obj.parent)this.root.add(obj);
    this.n++;obj.material=this.inks[i];
    obj.position.set(x,y,z);
    obj.scale.set(a==='x'?w:d,h,a==='x'?d:w);
    obj.renderOrder=30+i;obj.visible=true;
  }
  draw(d,hit){
    const f=d.selection,base=H.baseY(f);this.n=0;
    if(d.world.choosingWall){
      for(const run of d.runs){
        const {a,l,h,c}=run,m=(l+h)*.5,x=a==='x'?m:c,z=a==='x'?c:m;
        this.mark(a,x,base+.032,z,h-l,.018,.26,0);
        this.mark(a,x,base+.045,z,h-l,.018,.095,1);
      }
      if(hit){
        const {a,b,c}=hit.run,n=c+hit.side*.14;
        this.mark(a,b==='x'?n:f.x,base+.065,b==='z'?n:f.z,H.catalog[f.type].w,.026,.24,d.pending.issue?3:2);
      }
    }else if(d.alignment&&!d.pending?.issue){
      const a=f.q%2?'z':'x',b=f.q%2?'x':'z',n=f[b]+side(f.q)*(H.catalog[f.type].d*.5+.048);
      const {h,v}=d.alignment;
      if(h){
        const u=(h[a]+f[a])*.5;
        this.mark(a,b==='x'?n:u,base+center(f),b==='z'?n:u,Math.abs(h[a]-f[a])+1.1,.022,.022,2);
      }
      if(v)this.mark(a,b==='x'?n:f.x,base+1.35,b==='z'?n:f.z,.022,2.64,.022,2);
    }
    for(let i=this.n;i<this.root.children.length;i++)this.root.children[i].visible=false;
  }
  clear(){
    this.root.removeFromParent();this.box.dispose();this.inks.forEach(m=>m.dispose());
  }
}

function exitPlan(d){
  const w=d.world;
  if(w.choosingWall)w.editShift=d.originalShift;
  d.originalShift=null;w.choosingWall=false;
}
export function endMount(d){
  exitPlan(d);
  d.guides?.clear();
  d.guides=d.runs=d.blockedRuns=d.alignment=d.lastSnap=null;
}
export function snapOnce(d,id){
  if(id&&d.lastSnap!==id)gardenTouch('snap');
  d.lastSnap=id;
}

export function requestWall(d,item=d.selection,source=d.pending?.source||'move'){
  if(!item||!H.hanging(item)||!d.canMove()||d.turning)return;
  d.runs=wallRuns(d.draft,item);
  if(!d.runs.length)return d.hintSpot('换面墙试试，给窗和门留些位置',true);
  // A finger over the glass or an opening should see the obstruction,
  // without snapping the item sideways or buzzing as if it had landed.
  const deck=H.deckOf(item);
  d.blockedRuns=[...H.wallsFor(d.draft,deck),...H.doorsFor(d.draft,deck)].map(w=>{
    const along=w.along??(w.w>w.d),a=along?'x':'z',b=along?'z':'x';
    const half=(along?w.w:w.d)*.5,l=w[a]-half,h=w[a]+half;
    return {a,b,c:w[b],outer:w.outer,l,h,min:l,max:h};
  });
  const w=d.world;
  d.selection=item;d.pending={source,issue:'mount'};
  d.alignment=d.lastSnap=null;
  d.model?.clear();w.select(null);w.wallView=null;
  if(!w.choosingWall){
    d.originalShift=w.editShift;
    w.editShift={zoom:1,x:-d.zone.x,z:-2-d.zone.z};
  }
  w.choosingWall=true;
  if(w.group?.isGroup)d.guides??=new Guides(w);
  d.guides?.draw(d);
  d.syncPlacement('mount');d.hintSpot('点选亮起的墙面，也可以拖过几面墙');
}

export function targetWall(d,p,finish=false){
  const hit=wallHit(d.selection,d.runs,p);
  if(!hit){
    const blocked=wallHit(d.selection,d.blockedRuns,p,.32);
    if(blocked&&!H.valid(d.draft,blocked.item)){
      d.preview(blocked.item);
      d.guides?.draw(d,blocked);
      return;
    }
    d.model?.clear();d.world.select(null);d.guides?.draw(d);
    d.hintSpot('点选亮起的墙面，也可以拖过几面墙');
    return;
  }
  if(finish)exitPlan(d);
  d.preview(hit.item);
  if(!d.pending.issue)snapOnce(d,hit.run.id+'/'+hit.side);
  if(finish){
    if(!d.pending.issue)d.hintSpot(hit.item.type==='shelf'?'沿墙拖动，猫道保持可跳跃高度':'拖动可调位置和高度',true);
    d.ui.foley?.('turn');
  }else d.guides?.draw(d,hit);
  return hit;
}

export function wallFocus(d,item,reset=false){
  const w=d.world,prior=w.wallView;
  if(!item||!H.hanging(item)||w.choosingWall){
    w.wallView=null;
    return;
  }
  if(!prior||reset||prior.item.id!==item.id||key(prior.item)!==key(item)){
    d.runs??=wallRuns(d.draft,item);
    w.wallView={item,zoom:1,center:{x:item.x,z:item.z},axis:item.q%2?'z':'x'};
  }else prior.item=item;
  const run=currentRun(d.runs,item);
  w.wallView.oppositeFace=run&&!run.outer?onFace(item,run,-side(item.q),item[run.a]):null;
  if(w.group?.isGroup&&d.alignment)d.guides??=new Guides(w);
  d.guides?.draw(d);
}

export function flipWall(d){
  const to=d.world.wallView?.oppositeFace;
  if(!to||!d.canMove()||d.drag||d.turning)return;
  d.alignment=null;d.preview(to);
  if(!d.pending.issue)snapOnce(d,key(to));
  d.ui.foley?.('turn');
}

export function wallFrame(view,camera,target){
  const {item,zoom,center}=view,azimuth=angle(item.q),elevation=.32;
  const ratio=camera.aspect,half=Math.tan(camera.fov*Math.PI/360);
  const wide=ratio>=1.25;
  const height=wide?4.52:5.8;
  const distance=Math.max(height,(wide?6.6:2.92)/ratio)*clamp(zoom,.72,1.85)/(2*half);
  const shift=(wide?.338:0)*ratio*distance*half;
  const t=(wide?-.039:.17)*distance*half;
  target.set(center.x+Math.cos(azimuth)*shift,1.363+H.baseY(item)-t,center.z-Math.sin(azimuth)*shift);
  return {distance,elevation,azimuth};
}
