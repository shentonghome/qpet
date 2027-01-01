import './gardenLabels.js';
import './scrapbookLabels.js';
import {GardenField} from './gardenField.js';
import {gardenTouch} from './gardenTouch.js';
import {renderGardenStories,seedClue} from './gardenStories.js';
import {gardenIcon} from './gardenIcons.js';

globalThis.QPetLocale?.register(`拖到田里连着种|Drag over beds to sow|畑をなぞって種まき|밭을 따라 끌어 파종|Arrastra para sembrar|Glisse pour semer`);
const t=label=>window.qpetI18n.t(label);
function node(tag,cls,text){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!==undefined)el.textContent=text;
  return el;
}
function art(id){
  const el=node('span','gb-picture');
  el.innerHTML=gardenIcon(id);
  return el;
}
function button(cls,title){
  const el=node('button',cls);
  el.type='button';
  if(title)el.setAttribute('aria-label',title);
  return el;
}
function timer(seconds){
  const n=Math.max(0,Math.ceil(seconds||0)),pad=x=>String(x).padStart(2,'0');
  return (n>=3600?Math.floor(n/3600)+':':'')+pad(Math.floor(n/60)%60)+':'+pad(n%60);
}
const tabs={plots:'种植',kitchen:'制作',bag:'背包',care:'照料'};
const sections={crop:'菜地',flower:'花圃',fiber:'手作园'};
const shelf={meal:'主食',soup:'汤羹',snack:'零食',craft:'手作'};
const stateLabel=p=>!p.id?t('空地'):p.faded?t('花谢了'):p.dry?t('缺水'):p.ready?t('成熟啦'):timer(p.remaining);
const stageName=(p,c)=>t((c.group==='flower'?['种子','出芽','展叶','花苞','盛开','花谢了']:
  ['种子','出芽','幼苗','长大','成熟啦'])[p.phase]);
const growth=p=>p.ready?1:Math.max(0,Math.min(1,p.progress||0));
const inventory=(info,id)=>Number(info.stock?.[id])||0;
const owned=(info,r)=>r.kind!=='meal'&&inventory(info,r.id)>0;
const localDate=at=>new Date(at).toLocaleDateString(document.documentElement.lang||undefined);
const missing=(info,r)=>Object.entries(r.cost).filter(([id,n])=>inventory(info,id)<n);

/** A sheet over the live scene. Read the host's clock; it continues to
 * grow the plants even if this sheet is dismissed or the app was paused. */
export class GardenBook {
  constructor(home,root){
    this.home=home;
    this.tab='plots';
    this.slot=0;
    this.selection={bag:null,kitchen:null,care:null};
    this.sheet=node('dialog');
    this.sheet.id='gardenBook';
    this.sheet.translate=false;
    this.nav=node('nav','gb-tabs');
    for(const [key,label] of Object.entries(tabs)){
      const tab=button('gb-tab');
      tab.dataset.gardenTab=key;
      tab.append(art(key),node('span','',t(label)));
      this.nav.append(tab);
    }
    const close=button('gb-close',t('关闭'));
    close.id='gardenClose';
    close.append(art('close'));
    const header=node('header','gb-header');
    header.append(this.nav,close);
    this.page=node('div','gb-page');
    this.status=node('div','gb-note');
    this.status.setAttribute('role','status');
    this.status.setAttribute('aria-atomic','true');
    this.sheet.append(header,this.page,this.status);
    root.append(this.sheet);
    this.sheet.addEventListener('close',()=>{if(!this.open)this.stop();});
    this.sheet.addEventListener('click',e=>this.click(e));
    this.field=new GardenField(this);
    this.sheet.addEventListener('cancel',e=>{e.preventDefault();this.back();});
    this.enableSwipes();
    this.nav.addEventListener('keydown',e=>{
      if(!['ArrowRight','ArrowLeft'].includes(e.key)||this.pending)return;
      const all=Array.from(this.nav.querySelectorAll('button:not([hidden])'));
      const index=all.indexOf(e.target);
      if(index===-1)return;
      const next=all[(index+(e.key==='ArrowLeft'?-1:1)+all.length)%all.length];
      e.preventDefault();next.focus();next.click();
    });
    window.addEventListener('qpet-language',()=>{if(this.open)this.render();});
  }
  get open(){return this.sheet.open;}
  enableSwipes(){
    let start;
    const clear=()=>{start=null;};
    this.sheet.addEventListener('touchstart',e=>{
      clear();
      if(!this.field.active&&!this.brush&&e.touches.length===1&&!this.pending&&!this.sheet.classList.contains('gb-nook')&&
         e.target.closest('.gb-tabs,.gb-page')&&!e.target.closest('.gb-uses'))start=e.touches[0];
    },{passive:true});
    // Cancel horizontal inertia before the page changes, otherwise Chromium
    // can swallow the player's first tap on the new page. Leave vertical
    // scrolling to the WebView on short screens.
    this.sheet.addEventListener('touchmove',e=>{
      if(!start)return;
      const p=e.touches[0],x=Math.abs(p.clientX-start.clientX),y=Math.abs(p.clientY-start.clientY);
      if(y>18&&y>x)return clear();
      if(x>14&&x>1.4*y&&e.cancelable)e.preventDefault();
    },{passive:false});
    this.sheet.addEventListener('touchcancel',clear,{passive:true});
    this.sheet.addEventListener('touchend',e=>{
      if(!start)return;
      const end=e.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
      clear();
      if(this.pending||e.touches.length||Math.abs(dx)<44||Math.abs(dx)<Math.abs(dy)*1.5)return;
      if(e.cancelable)e.preventDefault();
      const current=this.nav.querySelector('[aria-pressed=true]');
      const next=dx<0?current.nextElementSibling:current.previousElementSibling;
      if(next&&!next.hidden)next.click();
    },{passive:false});
  }
  showItem(id){
    this.show('care',0,id);
  }
  showBasket(){
    this.show('bag');
    if(this.open){this.panel='share';this.render();}
  }
  show(tab='plots',plot=0,item=null){
    const cfg=this.home.ui.snapshot().config;
    if(cfg.floating||cfg.paused||cfg.docked)return;
    this.home.finds?.hide();
    this.item=item;
    this.supply=null;this.filter='all';this.offset=0;this.origin=null;
    this.panel=null;this.afterPick=null;
    this.gift=null;this.recipient=null;this.shareCount=1;this.stem=0;
    this.slot=Number.isInteger(plot)&&plot>=0&&plot<this.home.gardenInfo().plots.length?plot:0;
    this.tab=Object.hasOwn(tabs,tab)?tab:'plots';
    this.selection.bag=null;
    this.selection.kitchen=null;
    this.selection.care=null;
    this.render();
    if(!this.open){
      this.sheet.showModal();
      this.nav.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    }
    clearInterval(this.clock);
    this.clock=setInterval(()=>this.tick(),1000);
  }
  stop(){
    this.field.hide();
    clearInterval(this.clock);
    clearTimeout(this.clearMessage);
    this.clock=null;
    this.pending=null;
    this.sheet.removeAttribute('aria-busy');
    this.page.replaceChildren();
  }
  close(){
    if(this.field.busy){this.field.leave=()=>this.close();return;}
    if(this.open)this.sheet.close();
    this.stop();
  }
  back(){
    if(!this.open)return false;
    if(this.field.editor){this.field.editor.close();return true;}
    if(this.field.active&&!this.field.menu.hidden){this.field.menu.hidden=true;return true;}
    if(this.panel){this.panel=null;this.render();return true;}
    if(this.tab==='bag'&&(this.selection.bag||this.supply)){
      this.supply=this.selection.bag=null;
      this.render();return true;
    }
    if(this.origin&&this.tab!==this.origin){
      this.tab=this.origin;this.origin=null;this.render();return true;
    }
    this.close();
    return true;
  }
  tick(){
    if(this.brush||!this.open||document.hidden||this.pending||this.panel||!['plots','care'].includes(this.tab))return;
    const info=this.home.gardenInfo();
    if(this.field.active&&info.world){this.field.tick(info);return;}
    const changed=(p,before)=>!before||['id','phase','dry','canWater','watered','revision'].some(k=>p?.[k]!==before[k]);
    const view=this.tab==='care'?this.container(info):info.plots[this.slot];
    if(!info.world||!view||changed(view,this.view)||this.tab==='plots'&&info.plots.some((p,i)=>changed(p,this.plants[i]))){
      this.render(info);
      return;
    }
    const clock=this.page.querySelector('.gb-clock');
    if(clock)clock.textContent=timer(view.remaining);
  }
  click(event){
    if(event.target===this.sheet){
      const r=this.sheet.getBoundingClientRect();
      const {clientX:x,clientY:y}=event;
      if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)return;
      this.close();
      return;
    }
    const b=event.target.closest('button');
    if(!b||b.disabled)return;
    if(b.id==='gardenClose')return this.close();
    if(b.dataset.mail){this.close();this.home.api.openSettings('inbox');return;}
    if(this.pending)return;
    if(b.dataset.panel!==undefined){
      this.panel=b.dataset.panel||null;
      if(this.panel==='stories')this.route=undefined;
      if(b.dataset.meal)this.selection.bag=b.dataset.meal;
      this.shareCount=1;
      if(this.panel==='share'||this.panel==='flowers'||this.panel==='corn')this.tab='bag';
      this.render();return;
    }
    if(b.dataset.filter){
      this.filter=b.dataset.filter;this.selection.bag=this.supply=null;
      this.offset=0;this.render();return;
    }
    if(b.dataset.return==='bag')return this.back();
    if(b.dataset.studio){
      const type=b.dataset.studio,tools=this.home.tools;
      const find=Number(b.dataset.find);
      const {tab,slot,item,panel}=this;
      this.close();
      requestAnimationFrame(()=>{
        tools?.begin();
        if(!tools?.open)return;
        const H=window.QPetHabitat;
        tools.tab(H.catalog[type].category);
        const existing=tools.draft.items.find(f=>f.id===find&&f.type===type);
        const saved=tools.draft.stored?.find(f=>!f.on&&f.type===type);
        if(existing||type==='birdBowl'||type==='shareBasket'){
          const zone=existing?H.rooms.indexOf(H.roomAt(existing.x,existing.z)):
            H.rooms.findIndex(r=>r.id==='garden');
          tools.world.floorChoice=existing?.deck||0;
          if(zone>=0){tools.areaId=zone;tools.area(0);}
          if(existing)tools.world.editShift={zoom:Math.min(1,4.5/tools.zone.d),x:existing.x-tools.zone.x,z:existing.z-tools.zone.z};
          else if(type==='shareBasket')tools.world.editShift={zoom:.9,x:1.25,z:4.85-tools.zone.z};
        }
        if(existing)tools.select(existing);
        else tools.add(type,saved?.id);
        const focus=tools.selection;
        if(!focus||focus.type!==type)return;
        if(['flowerpot','vase','starVase','shareBasket','birdBowl'].includes(type))tools.gardenReturn=()=>{
          const living=this.home.layout.items.find(f=>f.id===focus.id&&f.type===type);
          if(!living||!this.home.inRoom||tools.open||this.open)return;
          if(type==='shareBasket')return this.showBasket();
          if(type==='birdBowl'){
            this.show('bag');this.panel='corn';this.render();return;
          }
          if(type==='flowerpot'&&panel==='transfer'){
            this.show(tab,slot,item);
            if(this.view?.id){this.panel='transfer';this.render();return;}
          }
          this.showItem(living.id);
        };
      });
      return;
    }
    if(b.dataset.stem!==undefined){
      this.stem=Number(b.dataset.stem);this.render();return;
    }
    if(b.dataset.recipient){this.recipient=b.dataset.recipient;this.render();return;}
    if(b.dataset.gift){this.gift=b.dataset.gift;this.render();return;}
    if(b.dataset.amount){this.shareCount=Number(b.dataset.amount);this.render();return;}
    if(b.dataset.shareFood){
      this.selection.bag=b.dataset.shareFood;
      this.shareCount=1;this.render();return;
    }
    if(b.hasAttribute('data-river')){
      this.close();
      this.home.riverside?.open();
      return;
    }
    if(b.dataset.grow){
      this.origin=this.tab;
      return this.navigate('plots',b.dataset.grow);
    }
    if(b.hasAttribute('data-world')){
      this.close();
      this.sheet.parentElement.querySelector('#worldMode[aria-pressed=false]')?.click();
      return;
    }
    const {gardenTab,plot,recipe,op,id,quantity,index,call,hand,item}=b.dataset;
    if(op&&b.gardenArgs)return this.act(op,id,b.gardenArgs);
    if(call){
      const h=this.home,goal=h.layout.items.find(f=>f.id===this.item);
      this.close();
      requestAnimationFrame(()=>{
        if(call==='furnish')return this.sheet.parentElement.querySelector('#furnish')?.click();
        if(!h.inRoom||!goal||!h.layout.items.includes(goal))return;
        if(call==='near')h.callTo(goal);else h.invite(goal);
      });
      return;
    }
    if(hand){
      this.close();
      this.home.api.interact(hand).then(v=>{if(v?.reply)this.home.ui.toast(v.reply);});
      return;
    }
    if(item){
      this.item=Number(item);this.selection.care=b.dataset.serve||null;
    }
    if(op)return this.act(op,id,{quantity:quantity==='all'?quantity:quantity?Number(quantity):undefined,
      index:index?Number(index):undefined,start:index?Number(b.dataset.start):this.view?.start});
    if(this.tab==='bag'&&!this.panel&&!this.supply&&!this.selection.bag)this.offset=this.page.scrollTop;
    if(b.dataset.supply){this.supply=b.dataset.supply;this.selection.bag=null;this.render();return;}
    if(recipe)this.supply=null;
    if(gardenTab){
      if(gardenTab!==this.tab)this.origin=this.origin===gardenTab?null:this.tab;
      this.supply=null;this.tab=gardenTab;this.panel=null;this.afterPick=null;this.stem=0;
      if(gardenTab==='bag'&&!recipe&&!b.classList.contains('gb-link'))this.selection.bag=null;
    }
    if((plot??b.dataset.section)!==undefined){
      this.slot=Number(plot??b.dataset.section);this.afterPick=null;
    }
    if(recipe||b.dataset.shelf)this.selection[this.tab]=recipe||b.dataset.shelf;
    this.render();
  }
  navigate(tab,id){
    if(this.field.busy){this.field.leave=()=>this.navigate(tab,id);return;}
    const info=this.home.gardenInfo();
    const panel={stories:'stories',birdBowl:'corn',vase:'flowers',share:'share',shareBasket:'share',flowers:'flowers',transplant:'transplant'};
    if(this.field.active&&tab!=='plots'&&tab!=='transplant')this.origin='plots';
    this.panel=panel[tab]||null;
    this.tab=tab==='plots'||tab==='transplant'?'plots':tab==='kitchen'?'kitchen':'bag';
    this.afterPick=null;this.supply=null;
    if(tab==='stories')this.route=id;
    else if(tab==='plots'&&id){
      const c=info.crops.find(c=>c.id===id);
      if(c){
        const ready=info.plots.findIndex(p=>p.id===id&&p.ready);
        const growing=info.plots.findIndex(p=>p.id===id);
        const empty=info.plots.findIndex(p=>p.group===c.group&&!p.id);
        const index=info.plots.findIndex(p=>p.group===c.group);
        this.slot=[ready,growing,empty,index].find(i=>i>=0)??0;
        this.field.selected[c.group]=id;
        if(growing<0&&index<0)this.field.preferred=c.group;
      }
    }else if(tab==='birdBowl'||tab==='vase'){
      if(id&&[...info.vases,...info.feeders].some(v=>v.item===id)&&tab==='vase'){
        this.item=id;this.tab='care';this.panel=null;
      }
    }else if(tab==='kitchen')this.selection.kitchen=id;
    else this.selection.bag=id;
    this.render(info);
    if(this.field.active&&id&&seedClue(info,id))this.field.say(seedClue(info,id),3000,id);
  }
  async act(op,id,extra={}){
    const token={};
    const placing=op==='place'&&id==='hammock'&&!this.home.layout?.items?.some(item=>item.type==='hammock');
    this.pending=token;
    this.sheet.setAttribute('aria-busy','true');
    let result;
    try{
      result=await this.home.gardenAct({op,slot:this.slot,id,...this.scope,...extra,
        ...(this.tab==='care'?{item:this.item,revision:this.view?.revision}:{})});
    }catch{
      result={ok:false};
    }
    if(token!==this.pending||!this.open)return;
    this.pending=null;
    this.sheet.removeAttribute('aria-busy');
    const ok=!!result?.ok;
    const message=t(result?.message||(ok?'完成啦':'暂时没能完成，请再试一次。'));
    if(ok){
      if(op==='craft'||op==='compost')gardenTouch('craft');
      if(placing)this.home.ui.foley?.('place',{surface:'fabric'});
      else if(op==='craft')this.home.ui.foley?.(id?.endsWith('Meal')?'cook':'weave');
      else if(['fill','empty'].includes(op))this.home.ui.foley?.(id==='spring'?'water':'serve');
      else if(['prune','transplant','lift'].includes(op))this.home.ui.foley?.(op==='transplant'?'plant':'harvest');
      else if(['plant','water','harvest','serve','wear'].includes(op))this.home.ui.foley?.(op);
    }
    if(ok&&result.close){
      this.close();
      this.home.ui.toast?.(message);
      return;
    }
    if(ok&&op==='craft'){
      this.selection.bag=id;this.supply=null;this.origin='kitchen';
      this.tab='bag';
    }
    if(ok&&op==='compost'&&!inventory(this.home.gardenInfo(),id))this.supply=null;
    if(ok&&op==='movePot'){
      this.panel=null;this.tab='care';this.item=extra.destination;
    }
    if(ok&&op==='insertStem')this.stem=5;
    if(ok&&op==='shareMeal'){
      this.panel=null;this.shareCount=1;
      window.dispatchEvent(new Event('qpet-mail'));
    }
    if(ok&&op==='offerCorn')this.home.wildlife?.offer?.(extra.item);
    if(ok&&op==='packPicnic')this.home.supper?.invitePicnic?.();
    if(ok)this.afterPick=['harvest','prune'].includes(op)?id:null;
    if(ok&&(op==='empty'||op==='fill'))this.selection.care=null;
    const info=this.home.gardenInfo();
    this.render(info);
    this.status.dataset.outcome=ok?'ok':'error';
    this.status.textContent=message;
    if(ok&&result.letter){
      const letter=button('gb-open-letter');
      letter.textContent=message+' ›';
      letter.onclick=e=>{
        e.stopPropagation();
        this.close();
        this.home.api.openSettings('newmail');
      };
      this.status.replaceChildren(letter);
    }
    if(ok&&['harvest','prune'].includes(op)){
      const c=info.crops.find(c=>c.id===id);
      if(c)this.status.append(' · '+t(c.name)+' +'+(op==='prune'?1:c.yield));
      if(result.straw)this.status.append(' · '+t('稻草')+' +'+result.straw);
    }
    if(ok&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
      if(op==='harvest')this.collect(id);
      else this.page.querySelector('[aria-pressed=true] .gb-picture')?.animate([
        {transform:'scale(.82) rotate(-8deg)'},{transform:'scale(1.09) rotate(4deg)'},{transform:'none'}
      ],{duration:360});
    }
    this.clearMessage=setTimeout(()=>this.note(this.tip),ok?3100:5000);
  }
  collect(id){
    const source=this.page.querySelector('[aria-pressed=true] .gb-picture');
    const target=this.nav.querySelector('[data-garden-tab=bag] .gb-picture');
    if(!source||!target)return;
    const crop=art(id);
    crop.classList.add('gb-gather');
    this.page.append(crop);
    const s=this.sheet.getBoundingClientRect();
    const pos=e=>{
      const r=e.getBoundingClientRect();
      return [r.left+r.width/2-s.left,r.top+r.height/2-s.top];
    };
    const [x,y]=pos(source),[tx,ty]=pos(target);
    const at=(x,y,scale)=>'translate('+x+'px,'+y+'px) translate(-50%,-50%) scale('+scale+')';
    const trail=crop.animate([
      {transform:at(x,y,1),opacity:1},
      {transform:at((x+tx)*.5,ty+7,1.15),opacity:1,offset:.54},
      {transform:at(tx,ty,.42),opacity:0}
    ],{duration:560,easing:'ease-in-out'});
    trail.onfinish=trail.oncancel=()=>crop.remove();
  }
  note(label){
    clearTimeout(this.clearMessage);
    this.tip=label;
    delete this.status.dataset.outcome;
    this.status.textContent=t(label);
  }
  render(info=this.home.gardenInfo()){
    this.field.hide();
    if(!info.world)this.tab='bag';
    this.scope={breed:info.breed,kind:info.kind,plotRevision:info.plotRevision,farmRevision:info.farmRevision};
    if(this.item&&!this.container(info))this.item=null;
    if(this.tab==='care'&&!this.item)this.tab='plots';
    this.sheet.dataset.page=this.tab;
    this.sheet.classList.toggle('gb-nook',!info.world);
    this.sheet.setAttribute('aria-label',t('花园手账'));
    this.nav.setAttribute('aria-label',t('花园手账'));
    this.sheet.querySelector('#gardenClose').setAttribute('aria-label',t('关闭'));
    for(const b of this.nav.children){
      const key=b.dataset.gardenTab;
      b.hidden=key!=='bag'&&!info.world||key==='care'&&!this.item;
      b.lastChild.textContent=t(tabs[key]);
      b.setAttribute('aria-pressed',String(key===this.tab));
      b.classList.toggle('gb-ready',key!==this.tab&&(
        key==='plots'&&info.plots.some(p=>p.ready)||
        key==='kitchen'&&info.recipes.some(r=>!owned(info,r)&&!missing(info,r).length)
      ));
    }
    const active=document.activeElement,restore=this.page.contains(active);
    const samePanel=this.open&&this.panel==='share'&&this.lastPanel===this.panel;
    const field=samePanel&&restore&&['recipient','amount','shareFood','gift'].find(k=>active.dataset[k]);
    this.lastPanel=this.panel;
    const offset=samePanel?this.page.scrollTop:this.tab==='bag'&&!this.panel&&!this.supply&&!this.selection.bag?this.offset||0:0;
    this.page.replaceChildren();
    if(!info.world)this.panel=null;
    this.status.textContent='';
    if(this.panel==='stories'){
      this.route=renderGardenStories(this.page,info,(tab,id)=>this.navigate(tab,id),this.route);
    }else if(this.panel==='transplant'){
      this.plants=info.plots;
      const choices=node('div','gb-chips');
      const back=this.chip('返回',false);back.dataset.panel='';choices.append(back);
      for(const [i,p] of info.plots.entries())if(p.group==='flower'){
        const b=this.chip(String(i+1),this.slot===i);b.dataset.plot=i;b.prepend(art(p.id||'soil'));choices.append(b);
      }
      this.page.append(choices);
      this.view=info.plots[this.slot];this.plantCare(info,this.view,'flower');
    }else if(this.panel)this.extraPage(info);
    else if(this.tab==='plots')this.field.open(info);
    else if(this.tab==='care')this.care(info);
    else this.items(info);
    this.page.scrollTop=offset;
    const selected=this.page.querySelector('.gb-recipes [aria-pressed=true]');
    if(selected)selected.scrollIntoView({block:'nearest',inline:'nearest'});
    if(restore){
      const match=field&&Array.from(this.page.querySelectorAll('button')).find(b=>b.dataset[field]===active.dataset[field]);
      (match||this.page.querySelector('[aria-pressed=true]'))?.focus({preventScroll:true});
    }
  }
  action(label,op,id){
    const btn=button('gb-action');
    btn.dataset.op=op;
    btn.dataset.id=id;
    if(op==='water')btn.append(art('water'));
    btn.append(node('span','',t(label)));
    return btn;
  }
  mealAction(info,op,id){
    const btn=this.action(op==='craft'?'给 {0} 做加餐':'给 {0} 加餐',op,id);
    const [before,after]=btn.textContent.split('{0}');
    btn.replaceChildren(before,node('b','gb-name',info.petName),after);
    return btn;
  }
  pageButton(label,panel,icon){
    const b=button('gb-action gb-link');
    b.dataset.panel=panel;
    if(icon)b.append(art(icon));
    b.append(node('span','',t(label)));return b;
  }
  studio(type,item){
    const b=button('gb-action gb-link');
    b.dataset.studio=type;
    if(item)b.dataset.find=item;
    b.append(art(type),node('span','',t('去布置')+' · '+t(window.QPetHabitat.catalog[type].name)));
    return b;
  }
  transaction(label,op,id,args={},icon=null){
    const b=this.action(label,op,id);
    b.gardenArgs=args;
    if(icon)b.prepend(art(icon));
    return b;
  }
  title(label){
    this.page.append(node('h3','gb-subtitle',t(label)));
  }
  uses(info,id){
    const variants=info.recipes.filter(r=>r.cost[id]||(id==='rice'&&r.cost.straw));
    const rail=node('div','gb-uses');
    for(const r of variants){
      const b=button('gb-seed');b.dataset.gardenTab='kitchen';b.dataset.recipe=r.id;
      const needs=Object.entries(r.cost).map(([k,n])=>t(info.supplies.find(s=>s.id===k).name)+' ×'+n).join(' · ');
      b.append(art(r.id),node('b','',t(r.name)),node('small','',needs));
      rail.append(b);
    }
    if(id==='corn')rail.prepend(this.pageButton('喂小鸟','corn','corn'));

    if(info.crops.some(c=>c.id===id&&c.group==='flower'))rail.prepend(this.pageButton('插花','flowers','vase'));
    if(rail.children.length){
      const c=info.supplies.find(s=>s.id===id);
      this.title(t(c.name)+' ×'+inventory(info,id)+' · '+t('收成用途'));
      this.page.append(rail);
    }
  }
  extraPage(info){
    const head=node('div','gb-strip');
    const back=this.chip('返回',false);back.dataset.panel='';
    const label={corn:'喂小鸟',flowers:'插花',share:'分享篮',transfer:'移到花盆'}[this.panel];
    head.append(back,node('b','',t(label)));
    if(this.panel==='share'){
      const mail=this.chip('收件箱',false);mail.dataset.mail='1';head.append(mail);
    }
    this.page.append(head);
    if(this.panel==='transfer'){
      const p=this.tab==='plots'?info.plots[this.slot]:this.container(info);
      if(!p?.id){this.panel=null;return this.render(info);}
      const c=info.crops.find(c=>c.id===p.id);
      this.title(t(c.name)+' · '+stageName(p,c));
      const empty=info.pots.filter(other=>!other.id);
      for(const dest of empty){
        const item=this.home.layout.items.find(f=>f.id===dest.item);
        const parent=this.home.layout.items.find(f=>f.id===item?.on);
        const pos=parent?t(window.QPetHabitat.catalog[parent.type].name):t(item&&window.QPetHabitat.sillPlant(item)?'窗台':'地面');
        const move=this.transaction('移到花盆','movePot',p.id,{start:p.start,destination:dest.item},p.id);
        move.append(node('small','',pos+' · '+(info.pots.indexOf(dest)+1)));
        this.page.append(move);
      }
      this.page.append(this.studio('flowerpot'));
      this.note(empty.length?'带着根和生长进度一起搬家。':'先摆一个空花盆，再来移栽。');
    }else if(this.panel==='flowers'){
      for(const [i,v] of info.vases.entries()){
        const b=this.link('插花','care');
        b.dataset.item=v.item;b.prepend(art(v.type));
        b.append(t(window.QPetHabitat.catalog[v.type].name)+' '+(i+1)+' · '+v.stems.length+' / 5');
        this.page.append(b);
      }
      this.page.append(this.studio('vase'));
      this.note('把花瓶拖到窗台、桌上或地面。');
    }else if(this.panel==='corn'){
      this.title(t('奶油玉米')+' ×'+inventory(info,'corn'));
      for(const [i,b] of info.feeders.entries()){
        const action=this.transaction(b.full?'取回玉米':'放入一份玉米',b.full?'takeCorn':'offerCorn','corn',{item:b.item},'corn');
        action.disabled=!b.full&&!info.stock.corn;
        action.append(node('small','',t('小鸟碗')+' '+(i+1)));this.page.append(action);
      }
      if(!info.feeders.length)this.page.append(this.studio('birdBowl'));
      this.note('天气合适时，小鸟会来吃玉米。没吃完可以取回。');
    }
    else this.sharing(info);
  }
  vase(info,v){
    this.title(t(window.QPetHabitat.catalog[v.type].name)+' · '+v.stems.length+' / 5');
    this.stem=Math.max(0,Math.min(this.stem,v.stems.length-1));
    const row=node('div','gb-garden-links gb-stems');
    for(const [i,s] of v.stems.entries()){
      const label=t(info.supplies.find(c=>c.id===s.id).name);
      const b=this.chip((i+1)+' · '+label,this.stem===i);
      b.dataset.stem=i;b.prepend(art(s.id));if(s.dried)b.classList.add('gb-dried');
      row.append(b);
    }
    this.page.append(row);
    const s=v.stems[this.stem];
    if(s){
      const adjust=(label,data)=>this.transaction(label,'adjustStem',s.id,
        {index:this.stem,height:s.height,turn:s.turn,...data});
      const lower=adjust('降低',{height:s.height-1}),raise=adjust('升高',{height:s.height+1});
      lower.disabled=s.height===0;raise.disabled=s.height===4;
      this.cluster(lower,raise,adjust('转动',{turn:(s.turn+1)%12}));
      const take=this.transaction('取回花枝','removeStem',s.id,{index:this.stem});
      const dry=this.transaction(s.dried?'干花':'做成干花','dryStem',s.id,{index:this.stem});
      dry.disabled=s.dried;dry.classList.add('gb-link');
      this.cluster(take,dry);
    }
    if(v.stems.length<5){
      this.title('从背包选花');
      const list=node('div','gb-seeds');
      for(const c of info.supplies.filter(c=>c.group==='flower'))for(const dried of [false,true]){
        const n=(dried?info.dried:info.stock)[c.id];
        if(!n)continue;
        const b=this.transaction(c.name,'insertStem',c.id,{height:2,turn:0,dried},c.id);
        b.className='gb-seed'+(dried?' gb-dried':'');
        b.append(node('small','',(dried?t('干花')+' ':'')+'×'+n));
        list.append(b);
      }
      if(!list.children.length){
        const plots=this.link('去种植','plots');
        plots.dataset.plot=info.plots.findIndex(p=>p.group==='flower');
        this.page.append(plots);
      }else this.page.append(list);
    }
    this.page.append(this.studio(v.type,v.item));
    this.note('每瓶最多五枝。做成干花后仍能取回和插瓶。');
  }
  sharing(info){
    const meals=info.recipes.filter(r=>r.kind==='meal'&&inventory(info,r.id));
    const picnic=info.picnic;
    if(picnic){
      const meal=info.recipes.find(r=>r.id===picnic.id);
      this.title(t('野餐篮')+' · '+t(meal.name)+' ×'+picnic.qty);
      this.page.append(this.transaction('取回余粮','unpackPicnic',meal.id,{},meal.id));
      this.page.append(node('p','gb-explain',t('客人吃到才会用掉一份，离线不会变质。')));
    }
    const selected=meals.find(r=>r.id===this.selection.bag)||meals[0];
    if(!selected){
      this.page.append(this.link('去制作','kitchen'));this.note('做好餐食就能送给附近的伙伴。');return;
    }
    this.selection.bag=selected.id;
    const options=node('div','gb-uses');
    for(const r of meals){
      const choice=this.chip(t(r.name)+' ×'+inventory(info,r.id),r===selected);
      choice.dataset.shareFood=r.id;choice.prepend(art(r.id));options.append(choice);
    }
    this.page.append(options);
    const max=inventory(info,selected.id);
    this.shareCount=Math.min(max,this.shareCount);
    const amounts=node('div','gb-chips');
    for(const n of new Set([1,Math.min(3,max),Math.min(10,max),max])){
      const b=this.chip('×'+n,n===this.shareCount);b.dataset.amount=n;amounts.append(b);
    }
    this.page.append(amounts);
    const compatible=info.sharing.neighbors.filter(n=>selected.species==='both'||selected.species===n.species)
      .sort((a,b)=>Number(b.favorite===selected.id)-Number(a.favorite===selected.id));
    const choice=compatible.find(n=>n.id===this.recipient)||compatible[0];
    this.recipient=choice.id;
    this.title(t('附近的伙伴')+' · '+t(selected.species==='cat'?'猫咪专享':selected.species==='dog'?'狗狗专享':'猫狗都爱'));
    const friends=node('div','gb-uses gb-friends');
    for(const n of compatible){
      const b=this.chip(n.name,n===choice);b.dataset.recipient=n.id;
      const img=node('img');img.src=new URL('../renderer/portraits/'+n.id+'.webp',import.meta.url).href;img.alt='';
      b.prepend(img);
      if(n.favorite===selected.id)b.append(art('heart'));
      friends.append(b);
    }
    this.page.append(friends);
    this.title('想收到的回礼');
    const gifts=node('div','gb-uses');
    const available=id=>!info.sharing.fullGifts.includes(id);
    if(!this.gift||!available(this.gift))this.gift=info.sharing.rewards.find(available);
    for(const id of info.sharing.rewards){
      const c=info.supplies.find(c=>c.id===id);
      const b=this.chip(c.name,this.gift===id);b.prepend(art(id));
      b.dataset.gift=id;b.disabled=!available(id);gifts.append(b);
    }
    this.page.append(gifts);
    const send=this.transaction('送给邻居','shareMeal',selected.id,{quantity:this.shareCount,to:choice.id,gift:this.gift});
    send.disabled=!this.gift;
    send.append(node('small','',t(choice.name)+' ×'+this.shareCount));
    if(!picnic){
      const pack=this.transaction('装野餐篮','packPicnic',selected.id,{quantity:this.shareCount},'shareBasket');
      pack.classList.add('gb-link');pack.disabled=this.shareCount>99;
      this.cluster(send,pack);
    }else this.page.append(send);
    if(!this.home.layout.items.some(f=>f.type==='shareBasket'))this.page.append(this.studio('shareBasket'));
    this.note(this.gift?'送给邻居会收到一封回信。装野餐篮可留给来客。':'背包装满了');
    for(const line of [options,friends,gifts]){
      const on=line.querySelector('[aria-pressed=true]');
      if(on)requestAnimationFrame(()=>{line.scrollLeft=on.offsetLeft-line.offsetLeft-(line.clientWidth-on.offsetWidth)/2;});
    }
  }
  link(label,tab){
    const b=button('gb-action gb-link');
    b.dataset.gardenTab=tab;
    b.append(node('span','',t(label)));
    return b;
  }
  container(info){
    return info.pots.find(p=>p.item===this.item)||info.bowls.find(p=>p.item===this.item)||
      info.vases?.find(p=>p.item===this.item);
  }
  chip(label,current){
    const b=button('gb-chip');
    b.textContent=t(label);
    b.setAttribute('aria-pressed',String(current));
    return b;
  }
  cluster(...buttons){
    const line=node('div','gb-pair');
    line.append(...buttons);
    this.page.append(line);
  }
  call(label,op){
    const b=button('gb-action gb-link');
    b.textContent=t(label);b.dataset.call=op;
    return b;
  }
  fishingButton(){
    const b=button('gb-chip');
    b.dataset.river='';b.append(art('riverFish'),node('span','',t('去钓鱼')));
    return b;
  }
  plantPots(info){
    const row=node('div','gb-chips gb-pots');
    info.pots.forEach((p,i)=>{
      const b=this.chip(t('花盆')+' '+(i+1),this.item===p.item&&this.tab==='care');
      b.dataset.item=p.item;
      b.dataset.gardenTab='care';b.prepend(art(p.id||'pot'));
      row.append(b);
    });
    this.page.append(row);
  }
  plantCare(info,p,group){
    if(this.afterPick)this.uses(info,this.afterPick);
    if(!p.id){
      if(group==='flower'&&info.nursery.length){
        this.page.append(node('h3','gb-subtitle',t('移栽育苗盘里的花')));
        const row=node('div','gb-seeds');
        for(const [i,saved] of info.nursery.entries()){
          const variety=info.crops.find(c=>c.id===saved.id);
          const b=button('gb-seed');
          Object.assign(b.dataset,{op:'transplant',id:saved.id,index:i,start:saved.start});
          const desc=node('span','gb-desc');
          desc.append(node('b','',t(variety.name)),node('small','',stageName(saved,variety)));
          b.append(art(saved.id),desc);
          row.append(b);
        }
        this.page.append(row);
      }
      this.page.append(node('h3','gb-subtitle',t('选择种子')));
      const seeds=node('div','gb-seeds');
      for(const c of info.crops.filter(c=>c.group===group)){
        const seed=button('gb-seed');
        seed.dataset.op='plant';
        if(seedClue(info,c.id)){seed.disabled=true;seed.title=seedClue(info,c.id);}
        seed.dataset.id=c.id;
        const desc=node('span','gb-desc');
        desc.append(node('b','',t(c.name)),node('small','',timer(c.minutes*60)+'  ·  ×'+c.yield));
        seed.append(art(c.id),desc);
        seeds.append(seed);
      }
      this.page.append(seeds);
      this.note('点一下播种，种子免费。');

      return;
    }
    const c=info.crops.find(c=>c.id===p.id);
    const main=node('div','gb-crop'),text=node('div','gb-desc');
    text.append(node('strong','',t(c.name)+' · '+stageName(p,c)),
      node('small','',t('每次收获')+' ×'+c.yield+'   ·   '+t('背包里')+' ×'+inventory(info,p.id)));
    main.append(art(p.id),text);
    const moisture=node('span','gb-moisture');
    moisture.classList.toggle('gb-dry',p.dry);
    moisture.append(art('drop'),Math.round(100*p.moisture)+'%');
    moisture.title=t('土壤水分');
    main.append(moisture);
    this.page.append(main);
    if(p.ready){
      if(c.group==='flower'){
        const trim=this.action('修剪再开花','prune',p.id);
        const pick=this.action('采收整株','harvest',p.id);
        pick.classList.add('gb-link');
        this.cluster(trim,pick);
      }else this.page.append(this.action('收获','harvest',p.id));
    }
    const buttons=[];
    if(!p.ready||p.canWater){
      const action=this.action(p.canWater?'浇水':'已浇水','water',p.id);
      action.disabled=!p.canWater;
      if(!p.ready)action.append(node('time','gb-clock',timer(p.remaining)));
      buttons.push(action);
    }
    if(c.group==='flower'){
      const lift=this.action('移到育苗盘','lift',p.id);
      lift.classList.add('gb-link');
      buttons.push(lift);
    }
    if(buttons.length)this.cluster(...buttons);
    if(c.group==='flower')this.page.append(this.pageButton('移到花盆','transfer','pot'));
    if(p.ready&&p.id!==this.afterPick)this.uses(info,p.id);
    this.note(p.faded?'花谢了，修剪后会再开花。':p.dry?'叶子有点蔫了，浇点水就能恢复。':p.ready?
      c.group==='flower'?'修剪收一朵，保留根系。采收整株可腾出空位。':'成熟后不会枯萎，等你来收。':
      p.watered?'浇好啦，安心等它长大吧。':'首次浇水可缩短 30% 剩余时间。');
  }
  care(info){
    const b=this.view=this.container(info);
    if(b.stems)return this.vase(info,b);
    if(!b.type){
      this.page.append(node('h3','gb-subtitle',t('花盆')));
      this.plantCare(info,b,'flower');
      this.plantPots(info);
      this.page.append(this.call('来这里','near'));
      return;
    }
    const dish=b.type==='dish',free=dish?'kibble':'spring';
    const typeName=dish?'饭碗':b.type==='water'?'喷泉':'水碗';
    const main=node('div','gb-crop gb-serving'),text=node('div','gb-desc');
    const base=dish?'基础粮':'清水';
    const name=info.recipes.find(r=>r.id===b.id)?.name||base;
    text.append(node('strong','',t(typeName)+' · '+t(b.qty?name:'空碗')));
    const level=node('span','gb-level');
    for(let i=0;i<b.capacity;i++)level.append(node('i',i<b.qty?'gb-filled':''));
    level.classList.toggle('gb-blue',!dish);
    text.append(level);
    main.append(art(b.qty?b.id:free),text,node('b','gb-rations',b.qty+' / '+b.capacity));
    this.page.append(main);
    const supplies=[{id:free,name:base,group:'meal'}];
    if(dish)supplies.push(...info.recipes.filter(r=>r.kind==='meal'&&r.suitable&&inventory(info,r.id)>0));
    const chosen=supplies.find(r=>r.id===(this.selection.care||b.id))||supplies[0];
    this.selection.care=chosen.id;
    if(dish){
      const split=supplies.length>6&&supplies.some(r=>r.group!==chosen.group);
      if(split){
        const chips=node('div','gb-chips');
        for(const [group,label] of Object.entries(shelf)){
          const match=supplies.find(r=>r.group===group);
          if(!match)continue;
          const chip=this.chip(label,chosen.group===group);
          chip.dataset.shelf=chosen.group===group?chosen.id:match.id;
          chips.append(chip);
        }
        this.page.append(chips);
      }
      const row=node('div','gb-recipes gb-fillings');
      for(const r of supplies){
        if(split&&r.group!==chosen.group)continue;
        const btn=button('gb-item');
        btn.dataset.recipe=r.id;
        btn.setAttribute('aria-pressed',String(chosen===r));
        btn.append(art(r.id),node('b','',t(r.name)),node('span','gb-amount',r.id===free?'∞':'×'+inventory(info,r.id)));
        row.append(btn);
      }
      this.page.append(row);
    }
    const changing=b.qty&&b.id!==chosen.id;
    const one=this.action(changing?'换一份':'添一份','fill',chosen.id);
    one.dataset.quantity='1';
    const all=this.action(changing?'换粮并添满':'添满','fill',chosen.id);
    all.dataset.quantity='all';
    all.classList.add('gb-link');
    all.disabled=one.disabled=!changing&&b.qty>=b.capacity;
    this.cluster(one,all);
    const away=this.action(b.id===free?'倒空':'取回余粮','empty',b.id);
    away.classList.add('gb-link');away.disabled=!b.qty;
    const hand=button('gb-action gb-link');
    hand.dataset.hand=dish?'feed':'water';
    hand.textContent=t(dish?'直接喂饭':'直接喂水');
    this.cluster(away,hand);
    const use=this.call(b.drink?'叫它来喝水':'叫它来吃饭','use');
    use.disabled=!b.qty||!b.suitable;
    this.cluster(this.call('来这里','near'),use);
    this.note(changing?'换粮时剩下的手作食物会放回背包。':
      !b.suitable?'这份留给别的伙伴吧':'碗里的食物吃到才算，手喂不消耗碗中余量。');
  }
  enterWorld(){
    if(!this.sheet.parentElement.querySelector('#worldMode[aria-pressed=false]'))return;
    const enter=button('gb-action gb-link');enter.dataset.world='';
    enter.append(art('plots'),node('span','',t('去小小世界')));this.page.append(enter);
  }
  recipePane(r,first){
    const detail=node('section','gb-recipe-info');
    detail.append(node('strong','gb-recipe-title',t(r.name)));
    while(first.nextElementSibling)detail.append(first.nextElementSibling);
    const action=detail.querySelector('button.gb-action,button[data-river]');
    const wrap=node('section','gb-recipe-pane');
    wrap.append(detail);
    if(action)wrap.append(action);
    this.page.append(wrap);
  }
  inventoryPage(info){
    const goods=info.recipes.filter(o=>inventory(info,o.id)>0&&(info.world||o.kind!=='place'));
    const raw=info.supplies.filter(o=>inventory(info,o.id)>0);
    const recipe=goods.find(o=>o.id===this.selection.bag);
    const material=raw.find(o=>o.id===this.supply);
    const item=material||recipe;
    if(!item){
      this.selection.bag=this.supply=null;
      if(!goods.length&&!raw.length){
        const empty=node('div','gb-vacant');
        empty.append(art('bag'),node('h3','gb-subtitle',t('还没有收获')));
        this.page.append(empty,this.link('去种植','plots'));
        return;
      }
      const categories={all:'全部物品',food:'餐点',crop:'收成',flowers:'花材',craft:'手作'};
      const entries=[
        ...goods.map(o=>[o,o.kind==='meal'?'food':'craft',true]),
        ...raw.map(o=>[o,info.crops.some(c=>c.id===o.id&&c.group==='flower')?'flowers':'crop',false])
      ];
      const filters=node('div','gb-chips gb-filters'),grid=node('div','gb-owned');
      if(!entries.some(([,k])=>k===this.filter))this.filter='all';
      for(const [key,label] of Object.entries(categories)){
        if(key!=='all'&&!entries.some(([,k])=>k===key))continue;
        const chip=this.chip(label,key===this.filter);chip.dataset.filter=key;filters.append(chip);
      }
      this.page.append(filters,grid);
      for(const [o,kind,made] of entries){
        if(this.filter!=='all'&&kind!==this.filter)continue;
        const b=button('gb-item',t(o.name)+' ×'+inventory(info,o.id));
        b.dataset[made?'recipe':'supply']=o.id;
        b.append(art(o.id),node('b','',t(o.name)),node('span','gb-amount','×'+inventory(info,o.id)));
        grid.append(b);
      }
      return;
    }
    const head=node('div','gb-strip gb-detail');
    const back=this.chip('返回',false);back.dataset.return='bag';
    head.append(back,art(item.id),node('b','',t(item.name)+' ×'+inventory(info,item.id)));
    this.page.append(head);
    if(recipe)return recipe;
    const id=material.id;
    this.uses(info,id);
    if(inventory(info,id)>=6&&(id==='straw'||info.crops.some(c=>c.id===id))){
      const b=this.transaction('堆肥','compost',id,{},id);
      b.append(node('small','','−6  →  ×3'));this.page.append(b);
      this.note('六份余料肥三格田，生长用时减少两成');
    }
  }
  items(info){
    this.view=null;
    const bag=this.tab==='bag',count=id=>inventory(info,id);
    const r=bag?this.inventoryPage(info):info.recipes.find(row=>row.id===this.selection.kitchen)||
      info.recipes.find(row=>row.suitable&&!owned(info,row)&&!missing(info,row).length)||info.recipes[0];
    if(!r)return;
    this.selection[this.tab]=r.id;
    if(!bag){
    const chips=node('div','gb-chips');
    for(const [group,label] of Object.entries(shelf)){
      const subset=info.recipes.filter(x=>x.group===group);
      const available=subset.find(x=>bag?count(x.id)&&x.suitable:!missing(info,x).length&&!owned(info,x));
      const chip=this.chip(label,r.group===group);
      chip.dataset.shelf=(available||subset[0]).id;
      chip.classList.toggle('gb-picked',r.group!==group&&!!available);
      chips.append(chip);
    }
    this.page.append(chips);
    const row=node('div','gb-recipes');
    for(const food of info.recipes.filter(x=>x.group===r.group)){
      const tile=button('gb-item');
      tile.dataset.recipe=food.id;
      tile.setAttribute('aria-pressed',String(food===r));
      tile.classList.toggle('gb-empty',bag&&!count(food.id));
      tile.append(art(food.id),node('b','',t(food.name)));
      if(bag||owned(info,food)){
        const tag=node('span','gb-amount');
        if(owned(info,food)){
          tag.append(art('check'));
          tag.setAttribute('aria-label',t('已经做好'));
        }else tag.textContent='×'+count(food.id);
        tile.append(tag);
      }
      if(food.favorite){
        const like=art('heart');
        like.classList.add('gb-like');
        like.setAttribute('title',t('它最爱'));
        like.setAttribute('role','img');
        like.setAttribute('aria-label',t('它最爱'));
        tile.append(like);
      }
      row.append(tile);
    }
    const options=node('section','gb-options');
    options.append(chips,row);
    this.page.append(options);
    }
    const first=this.page.lastElementChild;
    if(r.kind==='meal'){
      const species=t(r.species==='cat'?'猫咪专享':r.species==='dog'?'狗狗专享':'猫狗都爱');
      const kind=t(r.group==='soup'?'补充水分':r.group==='snack'?'小小奖励':'饱腹一餐');
      const label=node('h3','gb-subtitle',species+' · '+kind);
      if(!r.suitable)label.classList.add('gb-incompatible');
      this.page.append(label);
    }
    if(!bag&&!owned(info,r)){
      const materials=node('div','gb-stock gb-cost');
      for(const [id,need] of Object.entries(r.cost)){
        const c=info.supplies.find(c=>c.id===id);
        const line=node('div','gb-ingredient');
        const qty=count(id)+' / '+need;
        line.classList.toggle('gb-lacking',count(id)<need);
        line.append(art(id),node('span','gb-material-name',t(c.name)),node('b','',qty));
        line.title=t(c.name)+' · '+qty;
        materials.append(line);
      }
      this.page.append(materials);
    }
    if(!bag){
      if(owned(info,r)){
        this.selection.bag=r.id;
        this.page.append(this.link('去背包','bag'));
        this.note('你亲手做的礼物可以一直用。');
      }else if(missing(info,r).length){
        const needed=missing(info,r).map(([id])=>id);
        if(needed.includes('riverFish')){
          this.page.append(this.fishingButton());
          this.note('收下鱼获，就能做一份河鲜加餐。');
          return this.recipePane(r,first);
        }
        if(needed.includes('straw')){
          needed.push('rice');
          this.page.append(node('p','gb-explain',t('收获月光稻时还能得到两束稻草。')));
        }
        const targets=needed.filter(id=>id!=='straw');
        const ready=info.plots.find(p=>p.ready&&targets.includes(p.id));
        const growing=info.plots.find(p=>targets.includes(p.id));
        // Resolve the packet only when this link is actually followed. A
        // recipe preview must never redirect a later, unrelated farm visit.
        const link=this.link('去种植','plots');
        link.dataset.grow=ready?.id||growing?.id||targets.find(id=>info.stories.seeds.includes(id))||targets[0];
        if(ready)link.firstChild.textContent=t('收获');
        link.prepend(art(link.dataset.grow));
        this.page.append(link);
        this.note('先收集材料，再来制作吧。');
      }else{
        this.page.append(r.kind==='meal'&&r.suitable?this.mealAction(info,'craft',r.id):this.action('亲手制作','craft',r.id));
      }
      return this.recipePane(r,first);
    }
    if(!info.world&&r.kind==='place')this.enterWorld();
    if(!count(r.id)){
      this.selection.kitchen=r.id;
      if(info.world)this.page.append(this.link('去制作','kitchen'));
      this.note('去「小小世界」收获材料、制作新物品。');
    }else if(r.kind==='meal'){
      const serve=this.mealAction(info,'serve',r.id);
      serve.disabled=!r.suitable;
      const dish=info.world&&info.bowls.find(b=>b.type==='dish');
      if(dish&&r.suitable){
        const b=this.link('放进饭碗','care');
        b.dataset.item=dish.item;
        b.dataset.serve=r.id;
        this.cluster(serve,b);
      }else this.page.append(serve);
      if(info.world){
        const send=this.pageButton('分享或装野餐篮','share','shareBasket');
        send.dataset.meal=r.id;this.page.append(send);
      }
      if(!r.suitable)this.note('这份留给别的伙伴吧');
    }else if(r.kind==='wear'){
      this.page.append(this.action(info.wearing?'摘下':'戴上','wear',r.id));
      this.note('你亲手做的礼物可以一直用。');
    }else if(r.id==='hammock'&&(info.placed||!r.claimed)){
      if(info.world)this.page.append(this.action(info.placed?'去看看':'摆进花园','place',r.id));
      this.note(info.placed?'花藤下有个打盹的好地方。':'把吊床摆进「小小世界」的花园，给它留个打盹的角落。');
    }else{
      if(info.world)this.page.append(r.claimed?this.call('去布置','furnish'):this.studio(r.id));
      this.note(r.claimed?'已放置或收纳，请到布置里查看':'在布置里选个合适的位置吧。');
    }
    if(this.page.lastElementChild)this.page.lastElementChild.dataset.detail='';
    if(r.group==='craft'){
      if(info.firsts?.[r.id])this.page.append(node('h3','gb-subtitle',t('制作于')+' · '+localDate(info.firsts[r.id])));
      const flowers=info.crops.filter(c=>c.group==='flower');
      const collected=c=>!!info.firsts?.[c.id]||count(c.id)>0;
      const n=flowers.filter(collected).length;
      this.page.append(node('h3','gb-subtitle',t('花卉收藏')+' · '+n+' / '+flowers.length));
      const collection=node('div','gb-stock gb-cost gb-herbarium');
      for(const c of flowers){
        const line=node('div','gb-ingredient'),date=info.firsts?.[c.id];
        const desc=node('span','gb-desc');
        desc.append(node('b','',t(c.name)));
        if(date){
          const stamp=node('small','',localDate(date));
          stamp.title=t('初次采集')+' · '+stamp.textContent;
          desc.append(stamp);
        }else if(!collected(c))desc.append(node('small','',t('尚未采集')));
        line.classList.toggle('gb-unpicked',!collected(c));
        line.append(art(c.id),desc);
        collection.append(line);
      }
      this.page.append(collection);
    }
    if(info.world&&info.bowls.length){
      const row=node('div','gb-chips gb-pots');
      for(const b of info.bowls){
        const chip=this.chip(b.qty+' / '+b.capacity,false);
        chip.dataset.item=b.item;chip.dataset.gardenTab='care';
        const name=t(b.type==='dish'?'饭碗':b.type==='water'?'喷泉':'水碗');
        chip.setAttribute('aria-label',name+' '+b.qty+' / '+b.capacity);
        chip.prepend(art(b.id));row.append(chip);
      }
      this.page.append(row);
    }
  }
}
