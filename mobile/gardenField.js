import {Vector3} from '../renderer/three.js';
import {workAt,crossingCells,startHarvest} from './gardenBrush.js';
import {gardenTouch} from './gardenTouch.js';
import {FieldEditor} from './fieldEditor.js';
import {glyph} from './roomIcons.js';
import {storyHint,seedClue} from './gardenStories.js';
import {gardenIcon} from './gardenIcons.js';

const H=globalThis.QPetHabitat;
const names={crop:'菜地',flower:'花圃',fiber:'手作园'};
const t=k=>window.qpetI18n.t(k);
globalThis.QPetLocale?.register(`堆肥|Compost|堆肥|퇴비|Compost|Compost
下次播种时自动用上|Applied on your next sowing|次の種まきで自動使用|다음 파종에 자동 사용|Se aplica en la próxima siembra|Utilisé au prochain semis
六份余料肥三格田，生长用时减少两成|Six extras fertilize three plots for 20% less growing time|余り6個で3区画の生育時間を20%短縮|재료 6개로 세 칸의 재배 시간 20% 단축|Seis unidades abonan tres parcelas y reducen el tiempo un 20 %|Six surplus fertilisent trois cases et réduisent le temps de pousse de 20 %
划过空地播种|Sweep empty soil to sow|空いた土をなぞってまく|빈 땅을 쓸어 파종|Desliza para sembrar|Glisse pour semer
划过花朵采摘|Sweep blossoms to pick|花をなぞって摘む|꽃을 쓸어 수확|Desliza para recoger flores|Glisse pour cueillir les fleurs
划过棉桃采摘|Sweep cotton to pick|綿をなぞって摘む|목화를 쓸어 수확|Desliza para recoger algodón|Glisse pour cueillir le coton
划过果实收获|Sweep ripe crops to pick|実をなぞって収穫|익은 작물을 쓸어 수확|Desliza para cosechar|Glisse pour récolter
划过幼苗浇水|Sweep sprouts to water|苗をなぞって水やり|싹을 쓸어 물 주기|Desliza para regar|Glisse pour arroser
种子袋|Seed packets|種袋|씨앗 주머니|Semillas|Sachets
保留花根|Cut and regrow|根を残す|뿌리 남기기|Dejar la raíz|Garder la racine
整株收获|Pick whole|株ごと収穫|통째로 수확|Recoger entera|Récolte entière
田间触感|Garden haptics|畑の振動|텃밭 진동|Vibración del huerto|Vibrations du jardin
种子解锁|New seeds|新しい種|새 씨앗|Nuevas semillas|Nouvelles graines
收进篮子啦|In your basket|かごに入れたよ|바구니에 담았어요|En tu cesta|Dans ton panier
再来看看|Check back in|あとで見に来て|다시 오세요|Vuelve en|Reviens dans
开花啦|In bloom|咲いたよ|피었어요|En flor|En fleurs
快看，熟啦！|Look, it's ripe!|ほら、実ったよ！|봐, 다 익었어!|¡Ya maduró!|C’est mûr !
小苗想喝水啦|Thirsty sprouts!|芽がのど渇いたって|새싹이 목말라!|¡Brotes con sed!|Les pousses ont soif !
我来陪你呀|I'm here with you|そばにいるよ|같이 있을게|Te acompaño|Je reste avec toi
摘一朵|Cut one|一輪摘む|한 송이 따기|Cortar una|Cueillir une fleur
更多种子|More seeds|ほかの種|씨앗 더보기|Más semillas|Autres graines
换片田|Switch beds|畑を切り替え|밭 전환|Cambiar de parcela|Changer de parcelle`);
const el=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const icon=id=>{
  const e=el('span','gf-art');
  if(id==='shovel'){e.innerHTML=glyph(id);return e;}
  e.innerHTML=id==='sickle'?'<svg viewBox="0 0 64 64" fill="#e7f9fa" stroke="#724935" stroke-width="3.4" stroke-linejoin="round"><path d="M9 25C8-9 69 8 44 44l-9-9C49 17 23 8 9 25Z"/><path d="M36 33 48 45 24 60Q16 60 16 52Z" fill="#f9ae42"/><path d="M33 36 43 47" /></svg>':gardenIcon(id);
  return e;
};
const btn=(cls,id,label,fn,show=false)=>{
  const b=el('button',cls);b.type='button';b.setAttribute('aria-label',label);b.title=label;
  if(id)b.append(icon(id));
  if(show)b.append(el('span','gf-text',label));
  if(fn)b.onclick=e=>{e.stopPropagation();fn(e);};
  return b;
};
const pos=e=>({x:e.clientX,y:e.clientY});
const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const hintIcon={plant:'plots',water:'water',prune:'daisy',harvest:'sickle'};
function cue(job){
  if(job.op==='prune')return 'flower';
  if(job.op!=='harvest')return job.op;
  if(['carrot','potato','turnip','pumpkin'].includes(job.id))return 'root';
  if(['berry','pea','corn'].includes(job.id))return 'berry';
  return job.group==='flower'?'flower':'harvest';
}
// The whole viewport belongs to this tool, including the grass and the air
// between rows. No invisible DOM grid: hits use the actual projected soil.
export class GardenField{
  constructor(book){
    this.book=book;this.home=book.home;this.active=false;
    this.selected={};this.queue=[];this.claims=new Set();this.points=new Map();
    this.root=el('section','gf');book.sheet.append(this.root);
    this.root.addEventListener('pointerdown',e=>this.start(e));
    this.root.addEventListener('pointermove',e=>this.move(e));
    this.root.addEventListener('pointerup',e=>this.end(e));
    this.root.addEventListener('pointercancel',()=>this.cancel());
    this.root.addEventListener('lostpointercapture',e=>{
      if(e.pointerId===book.brush?.pointer||e.pointerId===this.editor?.drag?.pointer)this.cancel();
    });
    this.root.addEventListener('pointerout',e=>{if(e.pointerType==='mouse'&&!e.relatedTarget)this.cancel();});
    this.root.addEventListener('click',e=>e.stopPropagation());
    this.root.addEventListener('touchmove',e=>{
      if((this.book.brush||this.editor?.drag)&&e.cancelable)e.preventDefault();
    },{passive:false});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.cancel();});
    window.addEventListener('blur',()=>this.cancel());
    window.addEventListener('resize',()=>{if(this.active)this.cancel();});
    this.resize=new ResizeObserver(()=>this.measure());
  }
  measure(){
    if(!this.active)return;
    if(this.editor){
      const e=this.editor,bar=e.top.getBoundingClientRect(),tools=e.tools.getBoundingClientRect();
      this.inset={l:12,r:12,t:bar.bottom+6,b:innerHeight-tools.top+10};
      return;
    }
    const rect=this.root.getBoundingClientRect(),b=this.tray.getBoundingClientRect();
    const wide=rect.width>=rect.height*1.18;
    const edge=this.top.getBoundingClientRect();
    // Reserve the follow-up button even while hidden. A harvest never moves
    // the view and the last row stays reachable while the suggestion is up.
    const bottom=parseFloat(getComputedStyle(this.next).bottom)||0;
    const narrow=wide&&this.story.getBoundingClientRect().left-
      this.top.children[1].getBoundingClientRect().right<rect.height*.76;
    this.inset={l:wide?b.right+6:12,r:wide?innerWidth-this.actions.getBoundingClientRect().left+6:12,
      t:wide&&!narrow?rect.top+12:edge.bottom+5,
      b:Math.max(wide?12:innerHeight-b.top+4,bottom+26)};
    if(this.width!==innerWidth||this.height!==innerHeight){this.cancel();this.menu.hidden=true;}
    this.topOffset=rect.top;
    const bag=this.bag.getBoundingClientRect();
    this.targetBag={x:bag.left+bag.width/2,y:bag.top+bag.height/2-rect.top};
    this.width=innerWidth;this.height=innerHeight;
  }
  hide(){
    if(!this.active)return;
    this.active=false;this.cancel();this.editor?.dispose();clearTimeout(this.fade);this.resize.disconnect();
    this.book.sheet.classList.remove('gb-open-field');
    document.body.classList.remove('tending-field');
    this.root.replaceChildren();this.points.clear();this.hudKey=null;
    this.chat=null;
    // The field object lives for the entire WebView session, including
    // hours in overlay mode. Drop the previous grid, art and listeners,
    // but keep the packet choice and any in-flight transaction callback.
    this.top=this.menu=this.story=this.cook=this.bag=this.stage=null;
    this.next=this.notice=this.tray=this.actions=this.tool=this.compost=null;
    this.follow=this.info=this.fields=this.bed=null;
  }
  open(info){
    this.hide();this.active=true;this.info=info;
    this.topOffset=0;this.fields=H.fields(this.home.layout);
    const beds=this.fields.gardenBeds;
    this.bed=beds.find(b=>b.slots.includes(this.book.slot))||beds[0]||{slots:[],group:'crop',x:4,z:8,w:5,d:5};
    this.mode=null;this.prune=false;
    this.book.sheet.classList.add('gb-open-field');document.body.classList.add('tending-field');
    this.root.oncontextmenu=e=>e.preventDefault();
    const go=tab=>this.book.navigate(tab);
    this.top=el('div','gf-top');
    const leave=()=>this.book.back();
    const back=btn('gf-back','close',t(this.book.origin?'返回':'关闭'),()=>{
      if(this.busy)this.leave=leave;else leave();
    });
    const menu=btn('gf-zone',this.groupIcon(this.bed.group),t(names[this.bed.group]),()=>this.menu.hidden=!this.menu.hidden,true);
    this.menu=el('div','gf-menu');this.menu.hidden=true;
    const count={};
    for(const b of beds){
      const k=b.group;
      count[k]=(count[k]||0)+1;
      const number=beds.some(o=>o!==b&&o.group===k)?' '+count[k]:'';
      const z=btn('gf-option',this.groupIcon(k),t(names[k])+number,()=>{
        const change=()=>{this.book.slot=b.slots[0];this.book.render();};
        if(this.busy)this.leave=change;else change();
      },true);
      z.dataset.zone=k;
      z.setAttribute('aria-pressed',String(this.bed===b));
      z.counter=el('b','gf-n');z.append(z.counter);
      this.menu.append(z);
    }
    if(this.bed.group==='flower')this.menu.append(btn('gf-option','pot',t('移到花盆'),()=>this.book.navigate('transplant'),true));
    this.story=btn('gf-story',null,t('田间手记'),()=>this.book.navigate('stories',this.route));
    this.cook=btn('gf-cook','kitchen',t('制作'),()=>go('kitchen'));this.cook.dataset.gardenTab='kitchen';
    this.bag=btn('gf-bag','bag',t('背包'),()=>go('bag'));this.bag.dataset.gardenTab='bag';
    const dig=btn('gf-dig','shovel',t('开垦'),()=>this.edit());
    this.top.append(back,menu,dig,this.story,this.cook,this.bag);
    this.stage=el('div','gf-stage');
    this.points.clear();
    for(const slot of [...this.bed.slots,...this.fields.plots.keys()].filter((i,n,a)=>a.indexOf(i)===n)){
      const b=btn('gf-cell',null,'',e=>{if(!e.detail)this.key(slot);});
      b.dataset.plot=slot;this.points.set(slot,b);this.stage.append(b);
    }
    this.next=btn('gf-next',null,'',()=>this.follow?.());this.next.hidden=true;
    this.notice=el('div','gf-notice');this.notice.setAttribute('role','status');
    this.tray=el('div','gf-tray');
    this.actions=el('div','gf-actions');
    this.tool=el('div','gf-tool');this.tool.hidden=true;
    this.compost=el('span','gf-soil');
    this.root.replaceChildren(this.stage,this.top,this.tray,this.menu,this.notice,this.next,this.tool,this.compost,this.actions);
    this.group=this.bed.group;
    this.selectMode(null);
    this.refresh(info);this.seedTray();this.resize.observe(this.root);this.resize.observe(this.tray);
    this.measure();
    const preferred=this.preferred;
    this.preferred=null;
    if(!beds.length||preferred&&!beds.some(b=>b.group===preferred))this.edit(preferred);
    else{
      this.suggest();
      this.home.farmFriend?.enter(this);
    }
  }
  edit(group){
    if(this.busy||this.book.brush||this.editor)return;
    this.menu.hidden=this.next.hidden=this.notice.hidden=true;
    this.editor=new FieldEditor(this,group);
    this.measure();
  }
  selectMode(mode){
    this.mode=mode;this.prune=mode==='prune';
    this.actions.replaceChildren();
    const tools=[['water','water','浇水'],['harvest','sickle',this.group==='flower'?'整株收获':'镰刀']];
    if(this.group==='flower'||this.bed.slots.some(i=>this.info.plots[i]?.group==='flower'))
      tools.push(['prune','daisy','保留花根']);
    for(const [key,id,label] of tools){
      const tool=btn('gf-action',id,t(label),()=>{
        const next=this.mode===key?null:key;
        this.selectMode(next);this.say(t(next?label:'自动选工具'),1300,id);
      });
      tool.dataset.tool=key;tool.setAttribute('aria-pressed',String(key===mode));
      this.actions.append(tool);
    }
    for(const pick of this.tray.querySelectorAll('.gf-seed'))
      pick.setAttribute('aria-pressed',String((!mode||mode==='plant')&&pick.dataset.id===this.selected[this.group]));
  }
  seconds(c){
    const bloom=c.group==='crop'&&this.info.stories?.blooms?.length>=2;
    return Math.ceil(Math.ceil((this.info.starter||c.minutes*60)*(bloom?.85:1))*(this.info.compost?.8:1));
  }
  groupIcon(group){return {flower:'daisy',crop:'carrot',fiber:'cotton'}[group];}
  seedTray(){
    const info=this.info,key=this.group;
    const all=info.crops.filter(c=>c.group===key);
    const can=c=>!info.stories||info.stories.seeds.includes(c.id);
    all.sort((a,b)=>Number(can(b))-Number(can(a)));
    let index=all.findIndex(c=>c.id===this.selected[key]&&can(c));
    if(index<0){index=0;this.selected[key]=all[0].id;}
    const page=this.packetPage??Math.floor(index/3);
    const packets=all.slice(page*3,page*3+3);
    this.packetPage=null;
    this.tray.replaceChildren();
    for(const c of packets){
      const pick=btn('gf-seed',c.id,t(c.name),e=>{
        if(!can(c)){this.say(seedClue(info,c.id),3100,c.id);return;}
        if(!e.detail)this.select(c);
      },true);
      pick.dataset.id=c.id;pick.dataset.op='plant';pick.dataset.locked=String(!can(c));
      pick.querySelector('.gf-text').classList.toggle('long',t(c.name).length>6);
      pick.setAttribute('aria-pressed',String((!this.mode||this.mode==='plant')&&c.id===this.selected[key]));
      pick.append(el('small','gf-time',can(c)?time(this.seconds(c)):'＋'));
      this.tray.append(pick);
    }
    if(all.length>3)this.tray.append(btn('gf-more',null,t('更多种子'),()=>{
      this.packetPage=(page+1)%Math.ceil(all.length/3);this.seedTray();
    }));
  }
  select(c){
    this.selected[this.group]=c.id;
    this.selectMode('plant');
    this.say(t(this.info.starter?'这一茬快熟':c.name)+' · '+time(this.seconds(c))+'  ×'+c.yield,1300,c.id);
  }
  refresh(info){
    this.info=info;this.book.plants=info.plots;
    const bonus=[info.starter&&t('这一茬快熟'),info.compost&&t('堆肥')+' ×'+info.compost,
      this.group==='crop'&&info.stories?.blooms?.length>=2&&t('花伴种')].filter(Boolean).join(' · ');
    this.compost.hidden=!bonus;
    if(bonus&&this.compost.textContent!==bonus)this.compost.textContent=bonus;
    for(const seed of this.tray.querySelectorAll('.gf-seed[data-locked=false]')){
      const seconds=this.seconds(info.crops.find(c=>c.id===seed.dataset.id));
      if(seed.lastChild.textContent!==time(seconds))seed.lastChild.textContent=time(seconds);
    }
    for(const [i,b] of this.points){
      const p=info.plots[i];
      if(!p)continue;
      const k=[p.id,p.ready,p.canWater,p.phase,p.group].join('/');
      if(b.dataset.state===k)continue;
      b.dataset.state=k;
      const op=p.ready?'harvest':!p.id?'plant':p.canWater?'water':'';
      b.dataset.op=op;
      b.setAttribute('aria-label',t(info.crops.find(c=>c.id===p.id)?.name||names[p.group])+' '+(i+1)+' '+t(p.ready?'成熟啦':!p.id?'种植':p.canWater?'浇水':''));
      b.ready=!!p.ready;b.classList.toggle('gf-ready',b.ready);b.replaceChildren();
      if(p.ready)b.append(icon(p.id));
    }
    for(const [i,area] of this.fields.gardenBeds.entries()){
      const {counter}=this.menu.children[i];
      const n=area.slots.filter(slot=>info.plots[slot]?.ready).length;
      if(counter.textContent!==String(n))counter.textContent=n;
      counter.hidden=!n;
    }
    const hint=storyHint(info),signature=hint.label+hint.icon;
    if(this.hudKey!==signature){
      this.hudKey=signature;this.route=hint.route;
      this.story.title=hint.label;this.story.setAttribute('aria-label',hint.label);
      this.story.replaceChildren(icon(hint.icon),el('span','gf-text',hint.label));
    }
    const ready=info.recipes.some(r=>r.suitable&&Object.entries(r.cost).every(([k,n])=>(info.stock[k]||0)>=n)&&
      (r.kind==='meal'||!info.stock[r.id]));
    this.cook.classList.toggle('gf-dot',ready);
  }
  tick(info){
    if(this.editor)return;
    if(info.breed!==this.info.breed||info.kind!==this.info.kind||info.plotRevision!==this.info.plotRevision){
      this.book.close();return;
    }
    if(this.active&&!this.book.brush&&!this.busy)this.refresh(info);
  }
  suggest(){
    const rows=this.bed.slots.map(i=>this.info.plots[i]);
    if(rows.some(p=>p.ready)){
      const text={flower:'划过花朵采摘',fiber:'划过棉桃采摘',crop:'划过果实收获'};
      this.say(t(text[this.group]),2500,'sickle');
    }
    else if(rows.some(p=>!p.id))this.say(t('划过空地播种'),2400,'plots');
    else if(rows.some(p=>p.canWater))this.say(t('划过幼苗浇水'),2000,'water');
    else this.say(t('再来看看')+' · '+time(Math.min(...rows.map(p=>p.remaining))),2100,'heart');
  }
  say(label,ms=1700,id){
    if(!this.active)return;
    clearTimeout(this.fade);this.next.hidden=true;
    this.notice.replaceChildren(el('span','',label));
    if(id)this.notice.prepend(icon(id));
    this.notice.hidden=false;
    this.fade=setTimeout(()=>this.notice.hidden=true,ms);
  }
  onCompanion({kind,crop}){
    if(kind==='watch'){
      if(!this.active||this.editor||this.book.brush)return;
      const rows=this.bed.slots.map(i=>this.info.plots[i]);
      const label=rows.some(p=>p.ready&&!p.faded)?(this.group==='flower'?'开花啦':'快看，熟啦！'):
        rows.some(p=>p.canWater&&!p.ready)?'小苗想喝水啦':'我来陪你呀';
      this.chat?.remove();
      this.chat=el('div','gf-chat',t(label));
      this.chat.setAttribute('role','status');this.chat.hidden=true;
      this.stage.append(this.chat);
      this.chatEnd=this.home.age+3.3;
      return;
    }
    if(this.active&&kind==='ready'&&!this.book.brush)this.say(t('成熟啦'),2000,crop);
    else if(this.active)this.story.animate([{transform:'rotate(-4deg)'},{transform:'rotate(6deg)'},{transform:'none'}],{duration:430});
  }
  frame(camera){
    if(!this.active)return;
    if(this.editor){this.editor.frame(camera);return;}
    const v=this.vector??=new Vector3();
    const cx=innerWidth/2,cy=innerHeight/2;
    if(this.chat){
      if(this.home.age>this.chatEnd||this.home.walk.moving||this.book.brush){
        this.chat.remove();this.chat=null;
      }else{
        const p=this.home.walk.at;
        v.set(p.x,(p.y||0)+.78,p.z).applyMatrix4(this.home.world.group.matrixWorld).project(camera);
        const x=cx+cx*v.x,y=cy-cy*v.y;
        const side=this.width>this.height*1.14;
        const l=this.inset.l+63,r=innerWidth-this.inset.r-63;
        const u=Math.max(l,Math.min(r,x)),top=y-(side?68:58);
        this.chat.hidden=v.z>1||v.z< -1||Math.abs(u-x)>48||top<this.inset.t||
          p.z>this.bed.z&&Math.abs(p.x-this.bed.x)<this.bed.w*.5;
        this.chat.style.transform='translate3d('+u+'px,'+(top-this.topOffset)+'px,0) translateX(-50%)';
        this.chat.style.setProperty('--tail',(x-u)+'px');
      }
    }
    // Keep the bubbles clear of the fruit in the preceding row on short screens.
    let lift=Math.min(34,cy*.107),prev;
    for(const [slot,b] of this.points){
      const p=this.fields.plots[slot];
      v.set(p.x,(p.y||0)+.1,p.z+p.offset).applyMatrix4(this.home.world.group.matrixWorld).project(camera);
      const x=cx+cx*v.x,y=cy-cy*v.y-this.topOffset;
      b.groundY=y;b.groundX=x;
      const hidden=v.z>1||v.z< -1||x< -20||x>innerWidth+20||y< -20||y>innerHeight+40;
      if(hidden!==b.hidden)b.hidden=hidden;
      if(!hidden&&this.bed.slots.includes(slot)&&(!prev||p.z!==prev.z)){
        if(prev)lift=Math.min(lift,Math.abs(y-prev.y)*.46);
        prev={z:p.z,y};
      }
    }
    for(const b of this.points.values()){
      if(b.hidden)continue;
      const x=b.groundX,top=b.groundY-(b.ready?lift:0);
      if(Math.abs(x-b.cx)<.2&&Math.abs(top-b.cy)<.2)continue;
      b.cx=x;b.cy=top;
      b.style.transform='translate3d('+x.toFixed(1)+'px,'+top.toFixed(1)+'px,0)';
    }
  }
  hit(a,x,y){
    if(a.lift===undefined&&(!a.op||a.op==='harvest'||a.op==='prune')){
      const marker=startHarvest(this.points,x,y-this.topOffset);
      if(marker){a.lift=marker.lift;return marker.slot;}
    }
    const i=this.home.world.bedAt(x,y+(a.lift??0));
    if(!this.points.has(i))return -1;
    a.lift??=0;
    return i;
  }
  start(e){
    if(!this.active||e.button!==0)return;
    if(!e.isPrimary||this.book.brush||this.editor?.drag){this.cancel();return;}
    if(this.editor){this.editor.start(e);return;}
    const control=e.target.closest('button');
    const seed=control?.classList.contains('gf-seed');
    if(control&&!seed&&!control.classList.contains('gf-cell')||control?.dataset.locked==='true'||
       !seed&&e.target.closest('.gf-menu,.gf-top,.gf-tray,.gf-actions'))return;
    if(!this.menu.hidden){this.menu.hidden=true;return;}
    this.next.hidden=true;
    this.root.setPointerCapture(e.pointerId);e.preventDefault();
    const id=seed?control.dataset.id:this.selected[this.group];
    if(seed)this.select(this.info.crops.find(c=>c.id===id));
    const brush=this.book.brush={pointer:e.pointerId,seen:new Set(),count:0,op:this.mode,
      group:this.group,id,last:pos(e),bed:this.bed,scope:{...this.book.scope}};
    if(!seed)this.visit(brush,e.clientX,e.clientY);
  }
  move(e){
    if(this.editor){this.editor.move(e);return;}
    const a=this.book.brush;
    if(!a||a.pointer!==e.pointerId)return;
    const points=e.getCoalescedEvents?.()||[];
    for(const p of [...points,e]){
      const next=pos(p);
      const point=p=>this.home.world.fieldPoint(p.x,p.y+(a.lift||0));
      const from=point(a.last),to=point(next);
      if(from&&to){
        for(const i of crossingCells(this.fields.plots,from,to))this.apply(a,i);
      }else this.visit(a,next.x,next.y);
      a.last=next;
    }
    if(a.seen.size)this.placeTool(a,e.clientX,e.clientY);
  }
  key(slot){
    if(!this.active||this.book.brush)return;
    const a={seen:new Set(),count:0,group:this.group,id:this.selected[this.group],bed:this.bed,scope:{...this.book.scope}};
    this.apply(a,slot);a.done=true;
  }
  visit(a,x,y){
    const i=this.hit(a,x,y);
    if(i>=0)this.apply(a,i);
  }
  apply(a,i){
    if(this.claims.has(i)||a.seen.has(i))return;
    const p=this.info.plots[i];
    if(!p||p.group!==this.group&&!this.bed.slots.includes(i))return;
    if(!a.op){
      if(p.id&&!p.ready&&!p.canWater){
        if(a.paused!==i)this.say(t('再来看看')+' · '+time(p.remaining),1500,p.id);
        a.paused=i;return;
      }
      a.op=p.ready?(this.prune&&p.group==='flower'?'prune':'harvest'):p.id?'water':'plant';
      a.group=p.group;
    }
    // Water and harvest all compatible plants, including misplaced flowers
    // in an older save. Planting never silently switches the packet in hand.
    if(a.op==='water'||a.op==='harvest')a.group=p.group;
    const job=workAt(a,this.info.plots,i);
    if(!job)return;
    this.claims.add(i);
    this.queue.push({a,job:{...job,...a.scope,seedBook:true,starter:true},group:p.group});
    this.notice.hidden=true;this.next.hidden=true;
    this.drain();
  }
  placeTool(a,x,y){
    if(this.tool.hidden)this.tool.replaceChildren(icon(a.op==='plant'?a.id:hintIcon[a.op]));
    this.tool.hidden=false;this.tool.style.transform='translate3d('+x+'px,'+(y-this.topOffset)+'px,0)';
  }
  end(e){
    if(this.editor){this.editor.end(e);return;}
    const a=this.book.brush;
    if(a?.pointer!==e.pointerId)return;
    this.move(e);a.done=true;this.cancel(true);this.finish(a);
  }
  cancel(released=false){
    const brush=this.book.brush;
    const ptr=brush?.pointer??this.editor?.drag?.pointer;
    if(brush&&!released){
      brush.cancelled=true;
      this.queue=this.queue.filter(({a,job})=>{
        if(brush!==a)return true;
        this.claims.delete(job.slot);return false;
      });
    }
    this.editor?.cancel();
    this.book.brush=null;
    if(this.tool)this.tool.hidden=true;
    if(ptr!=null&&this.root.hasPointerCapture(ptr))this.root.releasePointerCapture(ptr);
  }
  finish(a){
    if(!a.done||a.pending||!a.count||a.reported||!this.active||this.bed!==a.bed)return;
    a.reported=true;
    if(a.unlock){
      this.seedTray();this.say(t('种子解锁')+' · '+t(a.unlock.name),3300,a.unlock.id);
    }else if(a.op==='plant')this.say(t('浇水后快长三成'),1850,'water');
    else if(a.op==='water')this.say(t('土壤湿润啦')+' ×'+a.count,1500,'water');
    else this.say(t('收进篮子啦')+'  +'+a.units,1800,'bag');
    if(a.op==='harvest'||a.op==='prune')this.offer(a);
  }
  offer(stroke){
    // One optional next use, never a blocking recipe or a seed picker.
    const info=this.info,ids=stroke.collected;
    const dishes=info.recipes.filter(r=>r.suitable&&(r.kind==='meal'||!info.stock[r.id])&&
      Object.keys(r.cost).some(k=>ids.has(k))&&Object.entries(r.cost).every(([k,n])=>(info.stock[k]||0)>=n));
    const dish=dishes.find(d=>!d.tastedAt)||dishes.find(d=>d.favorite)||dishes[0];
    let label,id,action;
    if(ids.has('corn')&&info.feeders.some(f=>!f.full)){
      label=t('喂小鸟');id='corn';action=()=>this.book.navigate('birdBowl');
    }else if(this.bed.group==='flower'&&info.vases.some(v=>v.stems.length<5)){
      label=t('插花');id='vase';action=()=>this.book.navigate('vase');
    }else if(dish){
      label=t(dish.name);id=dish.id;action=()=>this.book.navigate('kitchen',dish.id);
    }else{
      label=t('田间手记');id='pawLetter';action=()=>this.book.navigate('stories');
    }
    this.follow=action;
    const note=stroke.unlock?'＋ '+t(stroke.unlock.name):t('收进篮子啦')+' +'+stroke.units;
    this.next.replaceChildren(icon(stroke.unlock?.id||'bag'),el('span','gf-text',note),icon(id),el('span','gf-text',label+' ›'));
    this.next.title=label;this.next.setAttribute('aria-label',label);
    this.notice.hidden=true;this.next.hidden=false;
    clearTimeout(this.fade);this.fade=setTimeout(()=>this.next.hidden=true,6500);
  }
  // Each crossing starts a real transaction. On desktop keep requests
  // serialized so the next one uses the new save revision, even after up.
  async drain(){
    if(this.busy)return;
    this.busy=true;
    const {sheet}=this.book;
    sheet.setAttribute('aria-busy','true');
    try{
      while(this.queue.length){
        const {a,job,group}=this.queue.shift();
        const {slot,id,op}=job;
        a.pending=true;
        try{
          const result=await this.home.gardenAct(job);
          if(!this.active||this.bed!==a.bed||this.book.scope.breed!==a.scope.breed)continue;
          const info=this.home.gardenInfo();
          this.refresh(info);
          if(a.cancelled||document.hidden)continue;
          if(!result?.ok){this.say(t(result?.message||'暂时没能完成，请再试一次。'));continue;}
          a.count++;(a.collected??=new Set()).add(id);
          const crop=info.crops.find(c=>c.id===id),qty=op==='prune'?1:crop?.yield||1;
          a.units=(a.units||0)+qty;
          a.unlock=info.crops.find(c=>result.unlockedSeeds?.includes(c.id))||a.unlock;
          const kind=op==='prune'?'harvest':op;
          gardenTouch(cue({...job,group}));
          this.home.world.crops?.set(info.plots,info);
          this.home.ui.foley?.(kind);
          this.home.farmMoment?.(kind,slot,result);
          this.spark(slot,id,kind,qty);
        }catch(error){
          console.warn('Garden action failed',error);
          if(this.active)this.say(t('暂时没能完成，请再试一次。'));
        }finally{
          this.claims.delete(slot);
          a.pending=this.queue.some(row=>row.a===a);
          this.finish(a);
        }
      }
    }finally{
      this.busy=false;sheet.removeAttribute('aria-busy');
      const leave=this.leave;this.leave=null;leave?.();
    }
  }
  spark(slot,id,op,n){
    const b=this.points.get(slot);
    if(!b||!Number.isFinite(b.cx))return;
    const x=b.cx,y=b.cy;
    const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
    const harvest=op==='harvest';
    const fx=el('div','gf-fx');fx.append(icon(harvest?id:hintIcon[op]));
    if(harvest)fx.append(el('b','','+'+n));
    fx.style.left=x+'px';fx.style.top=y+'px';this.stage.append(fx);
    const bag=this.targetBag;
    const frames=harvest&&bag&&!reduced?[
      {transform:'scale(.7)'},{transform:'translateY(-33px) scale(1.18) rotate(-10deg)',offset:.29},
      {transform:'translate('+(bag.x-x)+'px,'+(bag.y-y)+'px) scale(.38) rotate(18deg)',opacity:.9}
    ]:[{transform:'scale(.76)'},{transform:'translateY(-31px) scale(1.05)',opacity:0}];
    fx.animate(frames,{duration:reduced?150:harvest?620:420,easing:'ease-in-out'}).onfinish=()=>{
      if(fx.parentNode!==this.stage)return;
      fx.remove();
      if(harvest&&!reduced)this.bag.animate([{transform:'scale(1.13)'},{transform:'none'}],{duration:205});
    };
    if(!reduced&&harvest&&!this.tool.hidden)this.tool.firstChild?.animate([{transform:'rotate(-56deg)'},{transform:'rotate(42deg)'},{transform:'none'}],{duration:186});
  }
}
