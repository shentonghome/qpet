import {V} from '../renderer/math.js';
import {glyph} from './roomIcons.js';

const H=globalThis.QPetHabitat;
const kinds=new Set(['birdBowl','hearth','bed','nest']);

export function nearby(h){
  const {at}=h.walk,room=H.roomAt(at.x,at.z);
  const items=[];
  for(const item of h.layout.items){
    if(!kinds.has(item.type)||H.deckOf(item)!==H.deckOf(at)||H.roomAt(item.x,item.z)!==room)continue;
    if(item.type==='birdBowl'&&h.api.household()?.dropIns===false)continue;
    if((item.type==='bed'||item.type==='nest')&&h.ui?.snapshot?.()?.config?.experience?.realTime)continue;
    const distance=H.gapToBox(H.box(item),at.x,at.z);
    if(distance>1.72**2||!h.world.furniture.get(item.id)?.visible)continue;
    items.push({item,distance});
  }
  for(const item of H.windows){
    if(item.room!==room.id)continue;
    const distance=(item.x-at.x)**2+(item.z-at.z)**2;
    if(distance<2.08**2)items.push({item,distance});
  }
  return items.sort((a,b)=>a.distance-b.distance);
}

export class Fixtures{
  constructor(h){
    this.h=h;
    this.p=V();
    const button=this.button=document.createElement('button');
    button.type='button';
    button.id='nearFixture';
    button.hidden=true;
    button.onclick=()=>this.activate();
    h.root.append(button);
  }
  get enabled(){
    const h=this.h;
    return h.inRoom&&h.visible&&!h.world.exterior&&!h.observing&&!h.photo?.active&&!h.game.active&&
      !h.navigator?.openPanel&&!h.navigator?.lapsing&&!h.lenses?.immersive&&!h.riverside?.active&&
      !h.book.open&&!h.tools.open&&!h.tools.tray&&!h.company?.menu.visible&&!h.retrieve?.active&&
      !h.ui.snapshot().config.settingsOpen&&h.ui.free()&&!h.ui.guide?.open&&!document.hidden;
  }
  hide(){
    if(!this.button.hidden)this.button.hidden=true;
    this.item=null;
    this.next=0;
  }
  frame(camera){
    if(!this.enabled||this.h.world.range>20){this.hide();return;}
    const {h,p,button}=this;
    // Recompute proximity at walking cadence. Project the anchor at display cadence.
    if(this.layout!==h.layout||this.deck!==H.deckOf(h.walk.at)||!this.next||h.age>=this.next){
      this.candidates=nearby(h);
      this.deck=H.deckOf(h.walk.at);
      this.next=h.age+.14;
      this.layout=h.layout;
    }
    const wide=innerWidth/innerHeight>=1.2&&innerHeight<=520;
    const minY=wide?100:139,maxY=innerHeight-(wide?39:118);
    const maxX=innerWidth-(wide?118:29);
    for(const {item} of this.candidates){
      const bird=item.type==='birdBowl',heat=item.type==='hearth',rest=item.type==='bed'||item.type==='nest';
      if(bird&&(h.wildlife?.food||h.wildlife?.current||h.wildlife?.last>h.age))continue;
      if(this.deck&&!h.world.deck)continue;
      p.set(item.x,this.deck*H.blueprint.height+(bird?.73:heat?.94:rest?H.catalog[item.type].h+.37:1.37),item.z);
      h.world.group.localToWorld(p).project(camera);
      if(Math.abs(p.z)>1)continue;
      const x=Math.round((1+p.x)*innerWidth/2),y=Math.round((1-p.y)*innerHeight/2);
      if(x<29||x>maxX||y<minY||y>maxY||x>innerWidth-87&&y>innerHeight-236)continue;
      const life=h.api.household();
      const active=heat?life?.fireLit!==false:life?.windowOpen===true;
      const op=rest?'wait':bird?'feed':heat?'fireLit':'windowOpen';
      const label=rest?'等一会儿':bird?'喂小鸟':heat?active?'熄灭炉火':'生起炉火':active?'关上窗户':'打开窗户';
      if(this.label!==label){
        this.label=button.title=label;
        button.setAttribute('aria-label',label);
        button.dataset.op=op;
        button.dataset.lit=String(heat&&active);
        button.innerHTML=glyph(rest?'timer':bird?'wheat':heat?active?'flame':'flame-kindling':active?'panel-top-close':'wind');
      }
      if(this.x!==x||this.y!==y){
        this.x=x;this.y=y;
        button.style.transform='translate3d('+(x-22)+'px,'+(y-22)+'px,0)';
      }
      this.item=item;
      button.hidden=false;
      return;
    }
    if(!button.hidden)button.hidden=true;
    this.item=null;
  }
  async activate(){
    const {h,item,button}=this;
    if(button.disabled||button.hidden||!item||!this.enabled||
       !nearby(h).some(entry=>entry.item===item))return;
    if(item.type==='bed'||item.type==='nest'){this.hide();h.navigator?.open('clock');return;}
    if(item.type==='birdBowl'){
      if(h.wildlife?.feed(item)){this.hide();h.ui.toast('邻居会闻到香味的。');}
      else h.ui.toast('这会儿先休息一下吧');
      return;
    }
    const op=item.type==='hearth'?'fireLit':'windowOpen';
    const life=h.api.household();
    button.disabled=true;
    try{
      const ok=await h.api.homeChange({kind:h.layout.kind,op,value:op==='fireLit'?life?.fireLit===false:!life?.windowOpen});
      if(!ok)h.ui.toast('没有保存成功，请再试一次');
    }catch{h.ui.toast('没有保存成功，请再试一次');}
    finally{button.disabled=false;}
  }
}
