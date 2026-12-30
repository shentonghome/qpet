import {gardenIcon} from './gardenIcons.js';
const H=globalThis.QPetHabitat;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function discoveries(info,layout,at,state){
  const out=[];
  for(const [i,p] of [...info.plots,...info.pots].entries()){
    if(!p.id||p.faded||!(p.ready||p.dry&&p.canWater))continue;
    const place=p.item?layout.items.find(f=>f.id===p.item):H.plots[i];
    if(!place||(place.deck||0)!==(at.deck||0))continue;
    const d=gap(place,at);
    const favorite=info.recipes.some(r=>r.favorite&&r.suitable&&r.cost?.[p.id]&&r.tastedAt);
    const key=[info.kind,p.item?'pot'+p.item:i,p.id,p.start,p.ready?'ripe':'dry'].join('/');
    out.push({key,id:p.id,slot:i,place,d,favorite,dry:!p.ready,
      priority:d-(favorite&&state.stats.fullness<60?2:0)-(p.ready?.6:0)});
  }
  return out.sort((a,b)=>a.priority-b.priority);
}
export class GardenFinds{
  constructor(home){
    this.h=home;this.blocked=new Map();this.next=22;
    const btn=this.btn=document.createElement('button');
    btn.id='gardenFind';btn.hidden=true;btn.type='button';
    home.root.append(btn);
    btn.onclick=()=>this.lead();
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.hide();});
  }
  hide(){this.btn.hidden=true;this.current=null;}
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
  update(info){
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
    const find=candidates[0];
    if(!find)return;
    const lively=['curious','mischievous','lively','goofy'].includes(s.pet.personality);
    if(Math.random()>(lively?.58:.32)+(find.favorite?.17:0)+(find.d<2?.12:0))return;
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
