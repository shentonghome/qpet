import {V} from '../renderer/math.js';
import {basketIcon} from './toyBasket.js';
import {glyph} from './roomIcons.js';

const H=globalThis.QPetHabitat;
export const beds=new Set(['bed','nest','strawNest','kennel']);
const kinds=new Set(['birdBowl','hearth','basket',...beds]);

// The action marker is 44px across. Leave a 6px breathing room from the
// actual controls, whose positions change with the display cutout and mode.
// Move a little below/above the anchor or wait for a clearer view.
export function markerY(x,y,rails,minY,maxY){
  const clear=cy=>cy>=minY&&cy<=maxY&&!rails.some(r=>
    x>r.left-28&&x<r.right+28&&cy>r.top-28&&cy<r.bottom+28);
  if(clear(y))return y;
  for(const r of rails){
    const under=Math.ceil(r.bottom+28),over=Math.floor(r.top-28);
    if(under>y&&under-y<=38&&clear(under))return under;
    if(over<y&&y-over<=38&&clear(over))return over;
  }
  return null;
}

export function nearby(h){
  const {at}=h.walk;
  const items=[];
  for(const item of h.layout.items){
    if(!kinds.has(item.type)||H.deckOf(item)!==H.deckOf(at))continue;
    if(item.type==='birdBowl'&&h.api.household()?.dropIns===false)continue;
    if(beds.has(item.type)&&h.ui?.snapshot?.()?.config?.experience?.realTime)continue;
    const distance=H.gapToBox(H.box(item),at.x,at.z);
    if(distance>1.72**2||!h.world.furniture.get(item.id)?.visible||!H.visibleBetween(h.layout,at,item))continue;
    items.push({item,distance});
  }
  for(const item of H.windows){
    const distance=(item.x-at.x)**2+(item.z-at.z)**2;
    if(distance<2.08**2&&!H.outside(at)&&H.visibleBetween(h.layout,at,{...item,deck:H.deckOf(at)}))items.push({item,distance});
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
      !h.refuge?.task&&!h.welcome&&!h.company?.meeting&&!h.company?.pair&&
      !h.navigator?.atlas?.wide&&!h.navigator?.openPanel&&!h.navigator?.lapsing&&!h.lenses?.immersive&&!h.riverside?.active&&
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
    const target=h.navigator?.atlas?.target;
    // Recompute proximity at walking cadence. Project the anchor at display cadence.
    if(this.target!==target||this.layout!==h.layout||this.deck!==H.deckOf(h.walk.at)||!this.next||h.age>=this.next||
        this.width!==innerWidth||this.height!==innerHeight){
      this.target=target;
      this.candidates=nearby(h);
      if(target){
        // The atlas centres a real object. Keep that tap free of unrelated
        // nearby actions, including a possible window on the other floor.
        this.candidates=this.candidates.filter(({item})=>target.deck===H.deckOf(h.walk.at)&&
          (target.kind==='window'?H.windows[target.index-1]===item:target.id!=null&&target.id===item.id));
      }
      this.width=innerWidth;this.height=innerHeight;
      if(this.candidates.length){
        const controls=this.controls??=h.root.querySelectorAll('.room-top,.room-actions,.room-rail,.room-lenses,#quickSwitch');
        this.rails=Array.from(controls,c=>c.getBoundingClientRect()).filter(r=>r.width&&r.height);
        if(target){
          const x=innerWidth*.5,y=innerHeight*.5;
          this.rails.unshift({left:x-10,right:x+10,top:y-10,bottom:y+10});
        }
      }
      this.deck=H.deckOf(h.walk.at);
      this.next=h.age+.14;
      this.layout=h.layout;
    }
    const wide=innerWidth/innerHeight>=1.2&&innerHeight<=520;
    const minY=wide?100:139,maxY=innerHeight-(wide?39:118);
    const maxX=innerWidth-(wide?118:29);
    for(const {item} of this.candidates){
      const toys=item.type==='basket',bird=item.type==='birdBowl',heat=item.type==='hearth',rest=beds.has(item.type);
      if(bird&&(h.wildlife?.food||h.wildlife?.current||h.wildlife?.last>h.age))continue;
      if(this.deck&&!h.world.deck)continue;
      p.set(item.x,this.deck*H.blueprint.height+(toys?.86:bird?.73:heat?.94:rest?H.catalog[item.type].h+.37:1.37),item.z);
      h.world.group.localToWorld(p).project(camera);
      if(Math.abs(p.z)>1)continue;
      const x=Math.round((1+p.x)*innerWidth/2),anchor=Math.round((1-p.y)*innerHeight/2);
      if(x<29||x>maxX||anchor<minY||anchor>maxY||x>innerWidth-87&&anchor>innerHeight-236)continue;
      const y=markerY(x,target?Math.min(anchor,Math.floor(innerHeight*.5-38)):anchor,this.rails,minY,maxY);
      if(y==null)continue;
      const life=h.api.household();
      const active=heat?life?.fireLit!==false:H.windowGap(life,item,this.deck)>.5;
      const op=toys?'toys':rest?'wait':bird?'feed':heat?'fireLit':'windowOpen';
      const label=toys?'挑玩具':rest?'睡一觉 · 6 小时':bird?'喂小鸟':heat?active?'熄灭炉火':'生起炉火':active?'关上窗户':'打开窗户';
      if(this.label!==label){
        this.label=button.title=label;
        button.setAttribute('aria-label',label);
        button.dataset.op=op;
        button.dataset.lit=String(heat&&active);
        button.innerHTML=toys?basketIcon:glyph(rest?'timer':bird?'wheat':heat?active?'flame':'flame-kindling':active?'panel-top-close':'wind');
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
  async toggleWindow(window,deck=0){
    const h=this.h;
    if(!H.windows.includes(window)||deck===1&&!h.layout.plan?.stairs)return false;
    const kind=h.layout.kind,id=H.windowKey(window,deck);
    const pending=this.pendingWindows??=new Map(),tag=kind+':'+id;
    const prior=pending.get(tag);
    const value=prior?!prior.value:H.windowGap(h.api.household(),window,deck)<.5;
    const record={value};
    const send=()=>{
      if(!h.inRoom||kind!==h.layout.kind)return false;
      return h.api.homeChange({kind,op:'windowOpen',id,value});
    };
    record.saved=(prior?.saved||Promise.resolve()).then(send,send);
    pending.set(tag,record);
    try{
      if(await record.saved)return true;
    }catch{}
    finally{if(pending.get(tag)===record)pending.delete(tag);}
    h.ui.toast('没有保存成功，请再试一次');
    return false;
  }
  async activate(){
    const {h,item,button}=this;
    if(button.disabled||button.hidden||!item||!this.enabled||
       !nearby(h).some(entry=>entry.item===item))return;
    if(item.type==='basket'){this.hide();h.navigator?.open('toys',item);return;}
    if(beds.has(item.type)){this.hide();h.navigator?.open('rest',item);return;}
    if(item.type==='birdBowl'){
      if(h.wildlife?.feed(item)){this.hide();h.ui.toast('邻居会闻到香味的。');}
      else h.ui.toast('这会儿先休息一下吧');
      return;
    }
    if(H.windows.includes(item))return this.toggleWindow(item,this.deck);
    const life=h.api.household();
    button.disabled=true;
    try{
      const ok=await h.api.homeChange({kind:h.layout.kind,op:'fireLit',value:life?.fireLit===false});
      if(!ok)h.ui.toast('没有保存成功，请再试一次');
    }catch{h.ui.toast('没有保存成功，请再试一次');}
    finally{button.disabled=false;}
  }
}
