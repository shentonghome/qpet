import {gardenIcon} from './gardenIcons.js';
import {Vector3} from '../renderer/three.js';
import {markerY} from './fixtures.js';
const H=globalThis.QPetHabitat;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function discoveries(info,layout,at,state){
  const out=[];
  for(const [i,p] of [...info.plots,...info.pots].entries()){
    if(!p.id||p.faded||!(p.ready||p.dry&&p.canWater))continue;
    const place=p.item?layout.items.find(f=>f.id===p.item):H.fields(layout).plots[i];
    if(!place||(place.deck||0)!==(at.deck||0))continue;
    const d=gap(place,at);
    const favorite=info.recipes.some(r=>r.favorite&&r.suitable&&r.cost?.[p.id]&&r.tastedAt);
    const key=[info.kind,p.item?'pot'+p.item:i,p.id,p.start,p.ready?'ripe':'dry'].join('/');
    out.push({key,id:p.id,slot:i,place,d,favorite,dry:!p.ready,
      priority:d-(favorite&&state.stats.fullness<60?2:0)-(p.ready?.6:0)});
  }
  return out.sort((a,b)=>a.priority-b.priority);
}
export function readySites(info,layout){
  if(info.kind!==layout.kind)return [];
  const fields=H.fields(layout),rows=[];
  for(const bed of fields.gardenBeds){
    for(const slot of bed.slots){
      const p=info.plots[slot],pos=fields.plots[slot];
      if(!p?.ready||p.faded)continue;
      rows.push({bed,slot,point:{x:pos.x,z:pos.z+pos.offset,y:(pos.y||0)+.33},plant:p,deck:0});
    }
  }
  for(const p of info.pots){
    const pot=layout.items.find(f=>f.id===p.item&&f.type==='flowerpot');
    if(!pot||!p.ready||p.faded)continue;
    const {x,z}=pot;
    rows.push({item:p.item,point:{x,z,y:H.baseY(pot)+(pot.y||0)+H.relief(x,z)+.55},plant:p,deck:H.deckOf(pot)});
  }
  return rows;
}
export function groupMarkers(rows,distant){
  const out=[];
  for(const row of rows){
    const near=out.find(b=>row.bed&&row.bed===b.bed&&(distant||Math.hypot(row.x-b.x,row.y-b.y)<45));
    if(near)near.n++;
    else out.push({...row,n:1});
  }
  return out;
}
const tr=k=>window.qpetI18n.t(k);
class HarvestMarkers{
  constructor(home){
    this.home=home;
    this.p=new Vector3();this.buttons=[];
    this.root=document.createElement('div');this.root.id='ripePlants';this.root.hidden=true;
    home.root.append(this.root);
  }
  hide(){
    if(!this.root.hidden)this.root.hidden=true;
    // A second finger can transfer pointer capture to the scene before
    // Chromium delivers gotpointercapture. In that case lostpointercapture
    // never runs on this button. Do not leave a stale press on a reused pin.
    for(const b of this.buttons)b.down=b.targetSite=null;
  }
  visible(){
    const h=this.home;
    return h.inRoom&&h.visible&&h.redirectable&&!h.layout.moveIn&&!h.photo?.active&&
      !h.retrieve?.active&&!h.navigator?.atlas?.wide&&!h.welcome&&!h.ui.snapshot().config.settingsOpen&&
      !document.hidden&&h.ui.stage()&&h.ui.free();
  }
  press(site){
    const h=this.home;
    if(!site||!this.visible()||site.layout!==h.layout||site.deck!==h.world.deck)return;
    const info=h.gardenInfo(),p=site.item?info.pots.find(p=>p.item===site.item):info.plots[site.slot];
    if(info.kind!==h.layout.kind||info.plotRevision!==site.revision||
       !p?.ready||p.faded||p.id!==site.plant.id||p.start!==site.plant.start)return;
    h.calls.cancel();
    if(site.item)h.book.showItem(site.item);
    else{
      h.book.show('plots',site.slot);
      if(h.book.field.active)h.book.field.selectMode(p.group==='flower'?'prune':'harvest');
    }
  }
  create(){
    const b=document.createElement('button');b.type='button';b.translate=false;
    b.dataset.orbitPin='';
    b.className='ripe-pin';this.root.append(b);this.buttons.push(b);
    b.onpointerdown=e=>{
      e.stopPropagation();
      if(!b.targetSite)return;
      b.setPointerCapture(e.pointerId);
      b.down={site:b.targetSite,x:e.clientX,y:e.clientY};
    };
    b.onpointercancel=b.onlostpointercapture=()=>{b.down=null;};
    b.onpointerup=e=>{
      e.stopPropagation();
      const down=b.down;b.down=null;
      if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<11&&b.targetSite===down.site)
        this.press(down.site);
    };
    b.onclick=e=>{e.stopPropagation();if(!e.detail)this.press(b.targetSite);};
    return b;
  }
  frame(camera){
    const h=this.home,world=h.world,info=world.crops?.info;
    if(!info||!this.visible()){this.hide();return;}
    if(this.info!==info||this.layout!==h.layout){
      this.info=info;this.layout=h.layout;
      this.rows=readySites(info,h.layout).map(s=>({...s,layout:h.layout,revision:info.plotRevision}));
    }
    if(!this.rows.length){this.hide();return;}
    if(!this.rails||this.at<h.age||this.width!==innerWidth||this.height!==innerHeight){
      const controls=h.root.querySelectorAll('.room-top,.room-actions,.room-rail,.room-lenses,#quickSwitch,#nearFixture,#gardenFind');
      this.rails=Array.from(controls,c=>c.getBoundingClientRect()).filter(r=>r.width&&r.height);
      this.at=h.age+.23;this.width=innerWidth;this.height=innerHeight;
    }
    const v=this.p,project=(p,y)=>{
      v.set(p.x,y,p.z).applyMatrix4(world.group.matrixWorld).project(camera);
      if(Math.abs(v.z)>1)return;
      return {x:Math.round((1+v.x)*innerWidth*.5),y:Math.round((1-v.y)*innerHeight*.5)};
    };
    const visible=[],occupied=this.rails.slice();
    for(const pet of [h.walk.at,...(h.company?.others||[]).map(o=>o.walk.at)]){
      const eye=project(pet,(pet.y||0)+H.relief(pet.x,pet.z)+.54);
      if(eye)occupied.push({left:eye.x-22,right:eye.x+22,top:eye.y-24,bottom:eye.y+19});
    }
    for(const row of this.rows){
      if(row.deck!==world.deck)continue;
      const p=project(row.point,row.point.y);
      if(!p||p.x<25||p.x>innerWidth-25||p.y<25||p.y>innerHeight+6)continue;
      visible.push({site:row,bed:row.bed,...p});
    }
    let used=0;
    for(const {site,x,y,n} of groupMarkers(visible,world.range>23)){
      const top=markerY(x,y-35,occupied,28,innerHeight-30);
      if(top==null)continue;
      occupied.push({left:x-20,right:x+20,top:top-20,bottom:top+20});
      const b=this.buttons[used]||this.create();
      const id=site.plant.id,label=info.crops.find(c=>c.id===id)?.name;
      if(b.name!==id+'/'+n){
        b.name=id+'/'+n;b.innerHTML=gardenIcon(id);
        if(n>1){
          const count=document.createElement('span');count.textContent=n;b.append(count);
        }
        b.title=tr(label||'小农场')+' · '+tr('成熟啦')+(n>1?' ×'+n:'');b.setAttribute('aria-label',b.title);
      }
      if(!b.down||b.down.site.slot!==site.slot||b.down.site.item!==site.item)b.targetSite=site;
      if(b.x!==x||b.y!==top){
        b.x=x;b.y=top;b.style.transform='translate3d('+(x-21)+'px,'+(top-21)+'px,0)';
      }
      if(b.hidden)b.hidden=false;
      used++;
    }
    for(let i=used;i<this.buttons.length;i++){
      const b=this.buttons[i];b.down=b.targetSite=null;if(!b.hidden)b.hidden=true;
    }
    if(this.root.hidden!==!used)this.root.hidden=!used;
  }
}
export class GardenFinds{
  constructor(home){
    this.h=home;this.blocked=new Map();this.next=22;
    this.markers=new HarvestMarkers(home);
    const btn=this.btn=document.createElement('button');
    btn.id='gardenFind';btn.hidden=true;btn.type='button';
    home.root.append(btn);
    btn.onclick=()=>this.lead();
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.hide();});
  }
  hide(){this.btn.hidden=true;this.current=null;this.markers.hide();}
  frame(camera){this.markers.frame(camera);}
  awake(){
    const h=this.h,{state:s,config:c}=h.ui.snapshot();
    return !document.hidden&&h.inRoom&&s&&!s.preferences?.quiet&&!s.pendingOffer&&!s.waking&&!s.doze&&
      !s.sleeping&&!s.sick&&s.stats.energy>23&&s.stats.mood>15&&!h.tools.open&&!h.supper?.busy&&!h.focus&&
      !h.lenses?.immersive&&!h.game.active&&!h.book.open&&!h.world.free&&!h.navigator?.guest&&
      !h.retrieve?.active&&!h.walk.inTray&&!h.walk.airborne&&!h.company?.busy&&!h.effect&&!h.trip?.call&&
      !c.paused&&!c.settingsOpen&&!c.floating&&!c.docked&&!c.locked&&h.ui.free()&&h.ui.stage()&&
      !window.QPetPlatform.night(c.experience);
  }
  valid(find,info=this.h.gardenInfo()){
    const h=this.h,s=h.ui.snapshot().state;
    return h.layout===find.layout&&s.pet.breed===find.breed&&discoveries(info,h.layout,h.walk.at,s)
      .some(n=>n.key===find.key&&gap(n.place,find.place)<.05);
  }
  lead(){
    const h=this.h,find=this.current;this.hide();
    if(!find||!this.awake()||!this.valid(find)||h.age>find.until)return;
    const from=h.walk.at,goal=find.place,d=Math.max(.01,gap(from,goal));
    const target={...goal,x:goal.x+(from.x-goal.x)*.95/d,z:goal.z+(from.z-goal.z)*.95/d};
    const arrive=()=>{
      if(h.inRoom&&this.valid(find)&&!h.book.open&&!h.ui.snapshot().state.sleeping){
        h.api.homeMotion('sniff',2.8);h.delay=5;
      }
    };
    if(d<1.46)return arrive();
    h.goTo(target,{slow:true,yaw:Math.atan2(goal.x-from.x,goal.z-from.z),onArrive:arrive});
  }
  update(info,ripened){
    const h=this.h,t=h.age;
    if(!this.awake()){this.hide();return;}
    if(this.current){
      if(t>this.current.until||!this.valid(this.current,info))this.hide();
      return;
    }
    if(t<this.next||h.walk.moving||h.walk.perch||!h.available())return;
    this.next=t+9+Math.random()*9;
    const s=h.ui.snapshot().state;
    for(const [key,until] of this.blocked)if(until<t)this.blocked.delete(key);
    const candidates=discoveries(info,h.layout,h.walk.at,s).filter(f=>f.d<5.4&&!this.blocked.has(f.key));
    const find=candidates.find(f=>f.slot===ripened)||candidates[0];
    if(!find)return;
    const lively=['curious','mischievous','lively','goofy'].includes(s.pet.personality);
    if(find.slot!==ripened&&Math.random()>(lively?.58:.32)+(find.favorite?.17:0)+(find.d<2?.12:0))return;
    for(const f of candidates)this.blocked.set(f.key,t+480);
    this.next=t+130+Math.random()*130;
    this.current={...find,place:{...find.place},layout:h.layout,breed:s.pet.breed,until:t+8};
    this.btn.innerHTML=gardenIcon(find.dry?'water':find.id);
    const name=info.crops.find(c=>c.id===find.id)?.name;
    this.btn.setAttribute('aria-label',window.qpetI18n.t(name||'小农场')+' · '+window.qpetI18n.t(find.dry?'缺水':'成熟啦'));
    this.btn.hidden=false;
    h.delay=Math.max(h.delay||0,4);
    const side=(find.place.x-h.walk.at.x)*Math.cos(h.walk.heading)-(find.place.z-h.walk.at.z)*Math.sin(h.walk.heading);
    h.actor.interestCue={life:2.1,side:side<0?-1:1,yaw:Math.max(-.73,Math.min(.73,side*.29)),nod:.24};
    h.api.homeMotion(find.d<1.6?'sniff':'look',2.3);
  }
}
