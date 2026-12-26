import './gardenLabels.js';
import {gardenIcon} from './gardenIcons.js';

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
const tabs={plots:'种植',kitchen:'制作',bag:'背包'};
const stateLabel=p=>!p.id?t('空地'):p.ready?t('成熟啦'):timer(p.remaining);
const growth=p=>p.ready?1:Math.max(0,Math.min(1,p.progress||0));
const inventory=(info,id)=>Number(info.stock?.[id])||0;
const owned=(info,r)=>r.kind!=='meal'&&inventory(info,r.id)>0;
const missing=(info,r)=>Object.entries(r.cost).filter(([id,n])=>inventory(info,id)<n);

/** A sheet over the live scene. Read the host's clock; it continues to
 * grow the plants even if this sheet is dismissed or the app was paused. */
export class GardenBook {
  constructor(home,root){
    this.home=home;
    this.tab='plots';
    this.slot=0;
    this.selection={bag:null,kitchen:null};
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
      if(e.touches.length===1&&!this.pending&&!this.sheet.classList.contains('gb-nook')&&
         e.target.closest('.gb-tabs,.gb-page'))start=e.touches[0];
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
  show(tab='plots',plot=0){
    const cfg=this.home.ui.snapshot().config;
    if(cfg.floating||cfg.paused||cfg.docked)return;
    this.slot=Number.isInteger(plot)&&plot>=0&&plot<4?plot:0;
    this.tab=Object.hasOwn(tabs,tab)?tab:'plots';
    this.selection.bag=null;
    this.selection.kitchen=null;
    this.render();
    if(!this.open){
      this.sheet.showModal();
      this.nav.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    }
    clearInterval(this.clock);
    this.clock=setInterval(()=>this.tick(),1000);
  }
  stop(){
    clearInterval(this.clock);
    clearTimeout(this.clearMessage);
    this.clock=null;
    this.pending=null;
    this.sheet.removeAttribute('aria-busy');
    this.page.replaceChildren();
  }
  close(){
    if(this.open)this.sheet.close();
    this.stop();
  }
  back(){
    if(!this.open)return false;
    this.close();
    return true;
  }
  tick(){
    if(!this.open||document.hidden||this.pending||this.tab!=='plots')return;
    const info=this.home.gardenInfo();
    if(!info.world||info.plots.some((p,i)=>{
      const before=this.plants[i];
      return !before||p.id!==before.id||p.ready!==before.ready||p.watered!==before.watered;
    })){
      this.render(info);
      return;
    }
    for(const [i,p] of info.plots.entries()){
      if(!p.id||p.ready)continue;
      const tile=this.page.querySelector('[data-plot="'+i+'"]');
      tile.querySelector('small').textContent=stateLabel(p);
      tile.querySelector('progress').value=growth(p);
      if(i===this.slot)this.page.querySelector('.gb-clock').textContent=timer(p.remaining);
    }
  }
  click(event){
    if(event.target===this.sheet){
      const r=this.sheet.getBoundingClientRect();
      const {clientX:x,clientY:y}=event;
      if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)return;
      // The world is input-inert under a modal. Only the visible planting
      // beds share the same selection as the paper plot buttons.
      if(this.tab==='plots'&&!this.pending){
        const slot=this.home.world?.plotAt?.(x,y);
        if(Number.isInteger(slot)&&slot>=0&&slot<this.plants.length){
          this.slot=slot;
          this.render();
          return;
        }
      }
      this.close();
      return;
    }
    const b=event.target.closest('button');
    if(!b||b.disabled)return;
    if(b.id==='gardenClose')return this.close();
    if(this.pending)return;
    if(b.hasAttribute('data-world')){
      this.close();
      this.sheet.parentElement.querySelector('#worldMode[aria-pressed=false]')?.click();
      return;
    }
    const {gardenTab,plot,recipe,op,id}=b.dataset;
    if(op)return this.act(op,id);
    if(gardenTab)this.tab=gardenTab;
    if(plot!==undefined)this.slot=Number(plot);
    if(recipe)this.selection[this.tab]=recipe;
    this.render();
  }
  async act(op,id){
    const token={};
    const placing=op==='place'&&id==='hammock'&&!this.home.layout?.items?.some(item=>item.type==='hammock');
    this.pending=token;
    this.sheet.setAttribute('aria-busy','true');
    let result;
    try{
      result=await this.home.gardenAct({op,slot:this.slot,id});
    }catch{
      result={ok:false};
    }
    if(token!==this.pending||!this.open)return;
    this.pending=null;
    this.sheet.removeAttribute('aria-busy');
    const ok=!!result?.ok;
    const message=t(result?.message||(ok?'完成啦':'暂时没能完成，请再试一次。'));
    if(ok){
      if(placing)this.home.ui.foley?.('place',{surface:'fabric'});
      else if(op==='craft')this.home.ui.foley?.(id?.endsWith('Meal')?'cook':'weave');
      else if(['plant','water','harvest','serve','wear'].includes(op))this.home.ui.foley?.(op);
    }
    if(ok&&result.close){
      this.close();
      this.home.ui.toast?.(message);
      return;
    }
    if(ok&&op==='craft'){
      this.selection.bag=id;
      this.tab='bag';
    }
    const info=this.home.gardenInfo();
    this.render(info);
    this.status.dataset.outcome=ok?'ok':'error';
    this.status.textContent=message;
    if(ok&&op==='harvest'){
      const c=info.crops.find(c=>c.id===id);
      if(c)this.status.append(' · '+t(c.name)+' +'+c.yield);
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
    if(!info.world)this.tab='bag';
    this.sheet.dataset.page=this.tab;
    this.sheet.classList.toggle('gb-nook',!info.world);
    this.sheet.setAttribute('aria-label',t('花园手账'));
    this.nav.setAttribute('aria-label',t('花园手账'));
    this.sheet.querySelector('#gardenClose').setAttribute('aria-label',t('关闭'));
    for(const b of this.nav.children){
      const key=b.dataset.gardenTab;
      b.hidden=key!=='bag'&&!info.world;
      b.lastChild.textContent=t(tabs[key]);
      b.setAttribute('aria-pressed',String(key===this.tab));
      b.classList.toggle('gb-ready',key!==this.tab&&(
        key==='plots'&&info.plots.some(p=>p.ready)||
        key==='kitchen'&&info.recipes.some(r=>!owned(info,r)&&!missing(info,r).length)
      ));
    }
    const restore=this.page.contains(document.activeElement);
    this.page.replaceChildren();
    if(this.tab==='plots')this.plots(info);
    else this.items(info);
    this.page.scrollTop=0;
    if(restore)this.page.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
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
  link(label,tab){
    const b=button('gb-action gb-link');
    b.dataset.gardenTab=tab;
    b.append(node('span','',t(label)));
    return b;
  }
  plots(info){
    this.plants=info.plots.map(p=>({...p}));
    const row=node('div','gb-fields');
    for(const [i,p] of info.plots.entries()){
      const name=info.crops.find(c=>c.id===p.id)?.name;
      const tile=button('gb-field',[
        t('地块 '+(i+1)),name&&t(name),p.ready||!p.id?stateLabel(p):p.watered?t('已浇水'):t('浇水')
      ].filter(Boolean).join(' · '));
      tile.dataset.plot=String(i);
      tile.setAttribute('aria-pressed',String(i===this.slot));
      tile.classList.toggle('gb-ripe',!!p.ready);
      const picture=art(!p.id?'soil':p.ready?p.id:'plots');
      if(p.id&&!p.ready){
        const badge=art(p.id);
        badge.classList.add('gb-badge');
        picture.append(badge);
      }
      if(!p.id)picture.append(node('span','gb-plus','+'));
      const progress=node('progress');
      progress.value=growth(p);
      progress.setAttribute('aria-hidden','true');
      tile.append(picture,progress,node('small','',stateLabel(p)));
      row.append(tile);
    }
    this.page.append(row);
    const p=info.plots[this.slot];
    if(!p.id){
      this.page.append(node('h3','gb-subtitle',t('选择种子')));
      const seeds=node('div','gb-seeds');
      for(const c of info.crops){
        const seed=button('gb-seed');
        seed.dataset.op='plant';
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
    const crop=info.crops.find(c=>c.id===p.id);
    const main=node('div','gb-crop'),text=node('div','gb-desc');
    text.append(node('strong','',t(crop.name)),node('small','',t('每次收获')+' ×'+crop.yield+'   ·   '+t('背包里')+' ×'+inventory(info,p.id)));
    main.append(art(p.id),text);
    this.page.append(main);
    if(p.ready){
      this.page.append(this.action('收获','harvest',p.id));
      this.note('成熟后不会枯萎，等你来收。');
    }else{
      const action=this.action(p.watered?'已浇水':'浇水','water',p.id);
      action.disabled=!!p.watered;
      action.append(node('time','gb-clock',timer(p.remaining)));
      this.page.append(action);
      this.note(p.watered?'浇好啦，安心等它长大吧。':'每块地可浇一次水，剩下的时间缩短 30%。');
    }
  }
  items(info){
    const bag=this.tab==='bag',count=id=>inventory(info,id);
    // Bag opens on something the pet can use right away. In the workshop
    // show a makeable recipe first, then preserve the player's selection.
    const recipe=info.recipes.find(r=>r.id===this.selection[this.tab])||
      info.recipes.find(r=>bag?count(r.id)&&(info.world||r.kind!=='place'):!owned(info,r)&&!missing(info,r).length)||
      info.recipes[0];
    this.selection[this.tab]=recipe.id;
    const row=node('div','gb-recipes');
    for(const r of info.recipes){
      const tile=button('gb-item');
      tile.dataset.recipe=r.id;
      tile.setAttribute('aria-pressed',String(r===recipe));
      tile.classList.toggle('gb-empty',bag&&!count(r.id));
      tile.append(art(r.id),node('b','',t(r.name)));
      if(bag||owned(info,r)){
        const tag=node('span','gb-amount');
        if(owned(info,r)){
          tag.append(art('check'));
          tag.setAttribute('aria-label',t('已经做好'));
        }else tag.textContent='×'+count(r.id);
        tile.append(tag);
      }
      if(r.favorite){
        const like=art('heart');
        like.classList.add('gb-like');
        like.setAttribute('title',t('它最爱'));
        like.setAttribute('role','img');
        like.setAttribute('aria-label',t('它最爱'));
        tile.append(like);
      }
      row.append(tile);
    }
    this.page.append(row);
    const supplies=bag||owned(info,recipe);
    const title=node('h3','gb-subtitle',t(supplies?'材料':'所需材料'));
    const materials=node('div','gb-stock');
    materials.classList.toggle('gb-cost',!supplies);
    for(const c of info.crops){
      const need=supplies?0:recipe.cost[c.id];
      if(!supplies&&!need)continue;
      const line=node('div','gb-ingredient');
      const qty=count(c.id)+(supplies?'':' / '+need);
      line.classList.toggle('gb-lacking',count(c.id)<need);
      const name=node('span','gb-material-name',t(c.name));
      line.append(art(c.id),name,node('b','',qty));
      line.title=t(c.name)+' · '+qty;
      materials.append(line);
    }
    this.page.append(title,materials);
    const r=recipe;
    if(!bag){
      if(owned(info,r)){
        this.selection.bag=r.id;
        this.page.append(this.link('去背包','bag'));
        this.note('你亲手做的礼物可以一直用。');
      }else if(missing(info,r).length){
        const needed=missing(info,r).map(([id])=>id);
        const plot=info.plots.findIndex(p=>p.ready&&needed.includes(p.id));
        const empty=info.plots.findIndex(p=>!p.id);
        const growing=info.plots.findIndex(p=>needed.includes(p.id));
        const link=this.link('去种植','plots');
        link.dataset.plot=String([plot,growing,empty,this.slot].find(n=>n>=0));
        this.page.append(link);
        this.note('先收集材料，再来制作吧。');
      }else{
        this.page.append(r.kind==='meal'?this.mealAction(info,'craft',r.id):this.action('亲手制作','craft',r.id));
        this.note(r.kind==='meal'?'用「喂饭」就有基础粮，不限量，不花材料。':'你亲手做的礼物可以一直用。');
      }
      return;
    }
    if(!info.world&&(!count(r.id)||r.kind==='place')&&
       this.sheet.parentElement.querySelector('#worldMode[aria-pressed=false]')){
      const enter=button('gb-action gb-link');
      enter.dataset.world='';
      enter.append(art('plots'),node('span','',t('去小小世界')));
      this.page.append(enter);
    }
    if(!count(r.id)){
      this.selection.kitchen=r.id;
      if(info.world)this.page.append(this.link('去制作','kitchen'));
      this.note('去「小小世界」收获材料、制作新物品。');
    }else if(r.kind==='meal'){
      this.page.append(this.mealAction(info,'serve',r.id));
      this.note('用「喂饭」就有基础粮，不限量，不花材料。');
    }else if(r.kind==='wear'){
      this.page.append(this.action(info.wearing?'摘下':'戴上','wear',r.id));
      this.note('你亲手做的礼物可以一直用。');
    }else{
      if(info.world)this.page.append(this.action(info.placed?'去看看':'摆进花园','place',r.id));
      this.note(info.placed?'花藤下有个打盹的好地方。':'把吊床摆进「小小世界」的花园，给它留个打盹的角落。');
    }
  }
}
