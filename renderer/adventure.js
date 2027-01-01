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
const groups=['新手任务','伙伴心愿','庄园生活'];
const sections=[0,0,0,0,0,0,0,1,1,2,2];
const goals=[
  '打开礼物，和新伙伴见面。','拍拍我、摸摸我，或给我吃喝。','挑一座房子，确认入住。',
  '选种子，划过空地播种。','等作物成熟，用镰刀划过它。','用收获的食材做一份加餐。',
  '从背包里选餐点，给我尝一口。','和我说一句话。','在河边钓到一条鱼。',
  '放好一件家具，记得保存。','采下鲜花，摆进花瓶。'
];
const tasksTitle='任务手账';
const notebook='<svg aria-hidden="true" width="24" height="24" viewBox="0 0 32 32" stroke-width="1.8" stroke="#71472d" stroke-linejoin="round" stroke-linecap="round"><rect fill="#6faaa0" x="5" y="4" width="23" height="25" rx="4"/><rect fill="#ffefbf" x="5" y="2" width="23" height="24" rx="4"/><path fill="#eb8962" d="M19 2h5v8l-2.5-2L19 10Z"/><path d="M3 8h5M3 14h5M3 20h5"/><path fill="none" stroke="#287369" stroke-width="3.1" d="m12 16 3.5 3.5L23 12"/></svg>';
export function journalButton(id,prepare){
  const b=make('button','journal-button');
  b.id=id;b.innerHTML=notebook;b.title=tasksTitle;b.setAttribute('aria-label',tasksTitle);
  b.onclick=()=>{prepare?.();window.dispatchEvent(new Event('qpet-journal'));};
  return b;
}
const count=(learned,section)=>wishes.filter((w,i)=>(section==null||sections[i]===section)&&done(w,learned)).length;
const progress=learned=>count(learned)+' / '+wishes.length;
const sectionSize=section=>sections.filter(v=>v===section).length;
const medal=(parent,label)=>{
  const seal=make('span','ab-stamp',parent);
  make('b','',seal,'★');make('span','',seal,label);
};
export function openAdventureBook(data={},replay,firstTab=0){
  if(document.getElementById('adventureBook'))return;
  const book=make('dialog','adventure-book',document.body);
  book.id='adventureBook';book.translate=false;
  const learned=new Set(data.intro||[]),times=data.journey||{};
  const top=make('header','ab-head',book);
  const heading=make('strong','',top,tasksTitle);
  const close=make('button','ab-close',top,'×');close.setAttribute('aria-label',translate('关闭'));
  close.onclick=()=>book.close();
  const tabs=make('div','ab-tabs',book);
  const buttons=['分章重看','任务'].map((key,i)=>{
    const b=make('button','',tabs,key);
    if(i)b.textContent+='  '+progress(learned);
    b.onclick=()=>render(i);return b;
  });
  const list=make('div','ab-list',book);
  book.setAttribute('aria-label',heading.textContent);
  function render(i){
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    list.replaceChildren();
    const first=pendingWish(learned);
    if(i){
      const honours=make('div','ab-honours',list);
      if(learned.has('tour'))medal(honours,'引导结束');
      if(count(learned,0)===sectionSize(0))medal(honours,'新手毕业');
      if(!first)medal(honours,'心愿达成');
      if(!honours.children.length)honours.remove();
    }
    const add=(entry,index)=>{
      const [id,text]=entry;
      const complete=i?done(entry,learned):learned.has(entry[2]);
      const row=make(i&&complete?'div':'button','ab-row',list);
      if(i&&entry===first)row.classList.add('ab-next');
      make('span','ab-token',row,complete?'✓':String(index+1).padStart(2,'0'));
      const name=make('span','ab-name',row,text);
      const stamp=i?entry[3].map(k=>times[k]).filter(Boolean).sort((a,b)=>a-b)[0]:null;
      if(complete){
        row.classList.add('ab-done');
        if(stamp)make('small','',name,new Date(stamp).toLocaleDateString(window.qpetI18n?.lang));
      }else if(i)make('small','',name,goals[index]);
      make('span','ab-go',row,i?(complete?'已完成':'前往'):'↻');
      if(i&&complete)return;
      row.onclick=()=>{book.close();replay(i?'task:'+entry[3][0]:id);};
    };
    if(!i)chapters.forEach(add);
    else{
      groups.forEach((key,j)=>{
        const title=make('h4','',list,key);
        make('span','',title,count(learned,j)+' / '+sectionSize(j));
        wishes.forEach((w,n)=>{if(sections[n]===j&&!done(w,learned))add(w,n);});
        if(count(learned,j)===sectionSize(j))title.classList.add('full');
      });
      if(count(learned)){
        const heading=make('h4','',list,'已完成');
        make('span','',heading,String(count(learned)));
        wishes.forEach((w,n)=>{if(done(w,learned))add(w,n);});
      }
      if(data.memento){
        const photo=make('section','ab-photo',list,'今天我们有家了');
        make('small','',photo,new Date(data.memento).toLocaleDateString(window.qpetI18n?.lang));
      }
    }
    list.scrollTop=0;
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
    this.achieved=new Set(wishes.filter(w=>done(w,guide.learned)));
    const ticket=this.ticket=make('button','pm-paw',mark);
    ticket.innerHTML=notebook;
    ticket.setAttribute('aria-label',translate(tasksTitle));
    const title=make('button','pm-heading',mark);
    this.title=make('strong','',title);
    this.counter=make('b','',title);
    const fold=make('button','pm-fold',mark,'−');
    fold.setAttribute('aria-label',translate('收起'));
    fold.onclick=()=>guide.mark('folded');
    const go=this.go=make('button','pm-label',mark);
    this.goal=make('span','',go);
    make('b','',go,'›');
    this.bar=make('i','pm-bar',mark);
    const award=this.award=make('aside','',document.body);
    award.id='promiseAward';award.setAttribute('role','status');award.hidden=true;award.translate=false;
    this.results=[];
    ticket.onclick=()=>guide.learned.has('folded')?guide.forget('folded'):this.book();
    title.onclick=()=>this.book();
    window.addEventListener('qpet-journal',()=>this.book());
    go.onclick=()=>{
      const w=pendingWish(guide.learned);
      if(!w)this.book();else void this.replay('task:'+w[3][0]);
    };
    window.addEventListener('qpetLearned',e=>{
      if(guide.learned.has(e.detail))this.dates[e.detail]??=Date.now();
      const {learned}=guide;
      if(e.detail==='tour'&&learned.has('tour'))this.results.unshift(['引导结束','在任务手账里继续冒险']);
      const got=wishes.find(w=>!this.achieved.has(w)&&done(w,learned));
      if(got){
        this.achieved.add(got);
        // Several receipts can arrive behind a single open farm sheet.
        // Announce the latest change once, keeping milestones in the book.
        this.results=this.results.filter(r=>r[0]!=='任务完成');
        if(this.achieved.size===wishes.length)this.results.push(['心愿达成','我们的小约定']);
        else if(sections[wishes.indexOf(got)]===0&&count(learned,0)===sectionSize(0))
          this.results.push(['新手毕业','今天我们有家了']);
        else if(!['parcelSeen','estate'].includes(got[3][0])&&
          (got[3][0]!=='pet'||learned.has('end')))this.results.push(['任务完成',got[1]]);
      }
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
    this.achieved=new Set(wishes.filter(w=>done(w,this.guide.learned)));
    this.award.hidden=true;this.results=[];
  }
  book(){
    const {keeper}=this.snapshot();
    openAdventureBook({...keeper,intro:[...this.guide.learned],journey:this.dates},id=>this.replay(id),1);
  }
  badge(paused){
    const a=this.award,now=Date.now();
    if(paused){a.hidden=true;return;}
    if(!a.hidden&&now<this.fade)return;
    a.hidden=true;
    const result=this.results.shift();
    if(!result)return;
    a.replaceChildren();
    const [title,key]=result;
    this.showingTour=title==='引导结束';
    make('i','',a,'★');
    const info=make('div','',a);
    make('strong','',info,title);
    make('span','',info,key);
    make('b','',a,progress(this.guide.learned));
    this.fade=now+2850;a.hidden=false;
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
    const hold=!!pause||home?.discovery?.trail?.goal||home?.game?.active||home?.retrieve?.active||
      home?.navigator?.openPanel||home?.tools?.tray||home?.observing||home?.book?.open;
    const hide=!!hold||!home?.inRoom||!g.learned.has('estate')||!w;
    if(this.mark.hidden!==hide)this.mark.hidden=hide;
    if(!hide){
      const index=wishes.indexOf(w),section=sections[index];
      const heading=translate(groups[section]),number=count(g.learned,section),size=sectionSize(section);
      if(this.goal.textContent!==translate(w[1]))this.goal.textContent=translate(w[1]);
      if(this.title.textContent!==heading)this.title.textContent=heading;
      if(this.counter.textContent!==number+'/'+size)this.counter.textContent=number+'/'+size;
      this.bar.style.width=100*number/size+'%';
      const folded=g.learned.has('folded');
      this.mark.classList.toggle('folded',folded);
      const label=folded?translate('展开'):translate(tasksTitle);
      if(this.ticket.title!==label){this.ticket.title=label;this.ticket.setAttribute('aria-label',label);}
    }
    // A pet can leave a gift during the guided walk. Give the closing seal
    // its own moment, then show the still-clickable letter notification.
    const graduation=this.results[0]?.[0]==='引导结束'||this.showingTour&&!this.award.hidden;
    this.badge(!!hold||!!this.pending&&!graduation);
    if(graduation&&!this.award.hidden){this.toast.hidden=true;return;}
    if(!this.pending)return;
    const toast=this.toast;
    if(pause){toast.hidden=true;return;}
    if(!toast.hidden){
      if(Date.now()>this.until){this.pending=null;toast.hidden=true;}
      return;
    }
    const {count:pendingCount,label,icon}=this.pending;
    toast.replaceChildren();
    if(icon)toast.append(icon);else make('i','',toast).innerHTML=envelope;
    make('span','',toast,pendingCount>1?translate('收件箱')+' · '+pendingCount:label);
    make('b','',toast,'›');
    this.until=Date.now()+5500;toast.hidden=false;
  }
  async replay(id){
    const task=wishes.find(w=>'task:'+w[3][0]===id);
    if(task)id=task[2];
    if(!chapters.some(c=>c[0]===id))return;
    const token=this.request=Symbol();
    let changed=false;
    const chat=task?.[3][0]==='chat';
    const world=chat?!!(this.snapshot().home?.inRoom||this.snapshot().config.worldActive):!['parcel','nook','heart'].includes(id);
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
      if(task){
        if(chat)return this.snapshot().chat();
        if(!world)return this.guide.replay(id);
        // A task can only enter the tool. Nothing here mutates a household,
        // chooses a house, spends materials or awards completion.
        if(home.layout.moveIn||id==='estate')return;
        if(!home.visible||!home.ui.ready()){await wait();continue;}
        switch(task[3][0]){
          case 'craft':return home.openPouch('kitchen');
          case 'meal':
            home.openPouch('bag');
            if(home.book.open){home.book.filter='food';home.book.render();}
            return;
          case 'vase':
            home.openPouch('bag');
            if(home.book.open)home.book.navigate('flowers');
            return;
          case 'fish':return home.riverside.open();
          case 'place':return home.tools.begin();
          case 'seed':case 'harvest': {
            const plots=home.gardenInfo().plots;
            const empty=task[3][0]==='seed';
            const slot=plots.findIndex(p=>empty?!p.id:p.ready&&!p.faded);
            if(slot>=0)return home.book.show('plots',slot);
            return home.openPouch('plots');
          }
        }
      }
      if(world)home.discovery.replay(id);else this.guide.replay(id);
      return;
    }
  }
}
