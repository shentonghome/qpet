import {lessonOpen} from './lesson.js';
import {envelope} from './keepsakeAlbum.js';

const translate=value=>window.qpetI18n?.t?.(value)||value;
const chapters=[
  ['parcel','初次见面','parcelSeen'],['nook','小窝里的生活','nookUI'],['heart','心有灵犀','link'],
  ['estate','搬进新家','estateUI'],['tour','庄园探索','tour'],['farm','农场小课堂','farmUI'],
  ['bag','背包','bagUI'],['fishing','钓鱼与水族缸','fishingUI'],['build','布置我的家','buildUI']
];
// The first unfulfilled wish is the bookmark, not a gate on other actions.
export const wishes=[
  ['神秘的礼物','初次见面','parcel',['parcelSeen','nookMeet','end']],
  ['我们成为朋友吧','摸摸我吧','nook',['pet','pat','care']],
  ['搬进新家','一起去庄园','estate',['estate']],
  ['花园里的秘密','种下第一粒种子','farm',['seed'],'seed'],
  ['花园里的秘密','收获第一份作物','farm',['harvest'],'harvest'],
  ['属于我们的家','动手做一顿饭','bag',['craft']],
  ['今天我们有家了','分享亲手做的饭','bag',['meal']],
  ['我们的小约定','和我聊聊天','heart',['chat']],
  ['我们的小约定','把鱼带回家','fishing',['fish'],'river'],
  ['我们的小约定','动手布置新家','build',['place','arrange'],'home'],
  ['我们的小约定','插一束花','farm',['vase'],'flower']
];
const done=(w,set)=>w[3].some(id=>set.has(id));
export const pendingWish=set=>wishes.find(w=>!done(w,set));
const make=(tag,cls,parent,label)=>{
  const e=document.createElement(tag);
  if(cls)e.className=cls;
  if(label)e.textContent=translate(label);
  if(tag==='button')e.type='button';
  parent?.append(e);return e;
};
export function openAdventureBook(data={},replay,firstTab=0,locate){
  if(document.getElementById('adventureBook'))return;
  const book=make('dialog','adventure-book',document.body);
  book.id='adventureBook';book.translate=false;
  const learned=new Set(data.intro||[]),times=data.journey||{};
  const top=make('header','ab-head',book);
  const heading=make('strong','',top,'第一次的冒险');
  const close=make('button','ab-close',top,'×');close.setAttribute('aria-label',translate('关闭'));
  close.onclick=()=>book.close();
  const tabs=make('div','ab-tabs',book);
  const buttons=['分章重看','我们的小约定'].map((key,i)=>{
    const b=make('button','',tabs,key);b.onclick=()=>render(i);return b;
  });
  const list=make('div','ab-list',book);
  book.setAttribute('aria-label',heading.textContent);
  function render(i){
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    list.replaceChildren();
    const first=pendingWish(learned);
    let previous;
    (i?wishes:chapters).forEach((entry,index)=>{
      const [id,text]=entry;
      const complete=i?done(entry,learned):learned.has(entry[2]);
      if(i&&previous!==id){make('h4','',list,id);previous=id;}
      const row=make('button','ab-row',list);
      if(i&&entry===first)row.classList.add('ab-next');
      make('span','ab-token',row,complete?'✓':String(index+1).padStart(2,'0'));
      const name=make('span','ab-name',row,text);
      const stamp=i?entry[3].map(k=>times[k]).filter(Boolean).sort((a,b)=>a-b)[0]:null;
      if(complete){
        row.classList.add('ab-done');
        if(stamp)make('small','',name,new Date(stamp).toLocaleDateString(window.qpetI18n?.lang));
      }
      const lead=i&&entry[4]&&!complete&&locate;
      make('span','ab-go',row,lead?'带我去':i?'查看教学':'↻');
      row.onclick=()=>{book.close();if(lead)locate(entry[4]);else replay(i?entry[2]:id);};
    });
    list.scrollTop=0;
    if(i&&data.memento){
      const photo=make('section','ab-photo',list,'今天我们有家了');
      make('small','',photo,new Date(data.memento).toLocaleDateString(window.qpetI18n?.lang));
    }
  }
  book.onclose=()=>book.remove();render(firstTab);book.showModal();
}

export class Adventure{
  constructor(api,guide,snapshot){
    this.api=api;this.guide=guide;this.snapshot=snapshot;
    this.dates={...snapshot().keeper?.journey};
    this.sent=!!snapshot().keeper?.memento;
    const mark=this.mark=make('aside','',document.body);
    mark.id='promiseMark';mark.hidden=true;mark.translate=false;
    const paw=make('button','pm-paw',mark);
    paw.setAttribute('aria-label',translate('我们的小约定'));
    // A stitched leather bookmark with a cut-out paw.
    paw.innerHTML='<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><ellipse cx="6" cy="13" rx="3" ry="4"/><ellipse cx="12" cy="8" rx="3" ry="4"/><ellipse cx="20" cy="8" rx="3" ry="4"/><ellipse cx="26" cy="13" rx="3" ry="4"/><path d="M6 23Q6 20 12 15Q16 11 20 15Q26 20 26 23Q26 28 20 26Q16 24 12 26Q6 28 6 23"/></svg>';
    const go=this.go=make('button','pm-label',mark);
    const fold=make('button','pm-fold',mark,'›');fold.setAttribute('aria-label',translate('收起'));
    fold.onclick=()=>{guide.mark('folded');this.refresh();};
    paw.onclick=()=>{
      if(guide.learned.has('folded')){guide.forget('folded');this.refresh();return;}
      const {keeper}=snapshot();
      openAdventureBook({...keeper,intro:[...guide.learned],journey:this.dates},id=>this.replay(id),1,stop=>this.lead(stop));
    };
    go.onclick=()=>{
      const goal=pendingWish(guide.learned);
      if(goal?.[4])this.lead(goal[4]);else if(goal)void this.replay(goal[2]);
    };
    window.addEventListener('qpetLearned',e=>{
      if(guide.learned.has(e.detail))this.dates[e.detail]??=Date.now();
      if(!this.sent&&['estate','seed','harvest','craft','meal'].every(k=>guide.learned.has(k))){
        this.sent=true;
        void api.bootstrap().then(({keeper})=>{
          if(!keeper?.memento){this.sent=false;return;}
          this.notify(translate('今天我们有家了'));
        }).catch(()=>{this.sent=false;});
      }
      this.refresh();
    });
    window.addEventListener('qpet-letter',()=>this.notify(translate('收到一封爪印回信')));
    const toast=this.toast=make('button','',document.body);
    toast.id='letterAlert';toast.hidden=true;toast.translate=false;
    let start;
    toast.onpointerdown=e=>{start=e.clientX;toast.setPointerCapture(e.pointerId);};
    toast.onpointerup=e=>{if(Math.abs(e.clientX-start)>30){toast.hidden=true;this.pending=null;}};
    toast.onclick=()=>{if(!toast.hidden){toast.hidden=true;this.pending=null;api.openSettings('newmail');}};
    this.refresh();
  }
  reset(keeper){
    this.request=null;
    this.dates={...keeper?.journey};
    this.sent=!!keeper?.memento;
    this.pending=null;this.toast.hidden=true;
  }
  lead(stop){
    const d=this.snapshot().home?.discovery;
    if(d)d.replay('tour',stop);else void this.replay('tour');
  }
  notify(label,icon){
    window.dispatchEvent(new Event('qpet-mail'));
    this.pending={label,icon,count:(this.pending?.count||0)+1};
    this.toast.hidden=true;
    this.refresh();
  }
  tick(now){
    if(now<this.next)return;
    this.next=now+240;this.refresh();
  }
  refresh(){
    const {home,config,busy}=this.snapshot(),g=this.guide;
    const pause=busy||g.open||g.practicing||lessonOpen()||document.hidden||config.floating||config.paused||config.settingsOpen||
      config.docked||!!document.querySelector('dialog[open]')||home?.discovery?.goal||home?.cinema||home?.tools?.open||
      home?.photo?.active||home?.riverside?.active||home?.lenses?.immersive||home?.layout?.moveIn&&home.inRoom;
    const w=pendingWish(g.learned);
    const hide=!!pause||!home?.inRoom||!g.learned.has('estateUI')||!g.learned.has('tour')||g.learned.has('skipAll')||!w;
    if(this.mark.hidden!==hide)this.mark.hidden=hide;
    if(!hide){
      if(this.go.textContent!==translate(w[1]))this.go.textContent=translate(w[1]);
      this.mark.classList.toggle('folded',g.learned.has('folded'));
    }
    if(!this.pending)return;
    const toast=this.toast;
    if(pause){toast.hidden=true;return;}
    if(!toast.hidden){
      if(Date.now()>this.until){this.pending=null;toast.hidden=true;}
      return;
    }
    const {count,label,icon}=this.pending;
    toast.replaceChildren();
    if(icon)toast.append(icon);else make('i','',toast).innerHTML=envelope;
    make('span','',toast,count>1?translate('收件箱')+' · '+count:label);
    make('b','',toast,'›');
    this.until=Date.now()+5500;toast.hidden=false;
  }
  async replay(id){
    if(!chapters.some(c=>c[0]===id))return;
    const token=this.request=Symbol();
    let changed=false;
    const world=!['parcel','nook','heart'].includes(id);
    const wait=()=>new Promise(resolve=>setTimeout(resolve,70));
    for(let n=0;n<120&&token===this.request;n++){
      const {config,home}=this.snapshot();
      if(config.paused||config.docked||config.floating||config.settingsOpen||document.hidden){await wait();continue;}
      if(!changed){
        if(!!(home?.inRoom||config.worldActive)!==world){
          changed=true;
          if(config.capabilities.touch&&home){
            home.tools?.closeTray?.();home.setMode(world);await this.api.saveConfig({littleWorld:world});
          }else await this.api.world(world?'open':'close');
          await wait();continue;
        }
      }
      if(world&&!home?.inRoom||!world&&(home?.inRoom||config.worldActive)){await wait();continue;}
      if(world)home.discovery.replay(id);else this.guide.replay(id);
      return;
    }
  }
}
