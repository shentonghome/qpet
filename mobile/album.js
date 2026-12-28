import {inPhoto} from './photoSubject.js';

// Store only a rendered in-game frame, never the desktop, settings, chat,
// location, model transcript or another app. Photographs live outside the
// save, so frequent autosaves never encode or sync the album.
const stories={
  first:'第一次见到你',visitor:'我听见窗外有翅膀扑棱。',together:'今天有朋友陪我一起玩。',
  fetch:'我把玩具送回来了。',snow:'雪花落在我的小院里。',bloom:'小花开了，凑近闻一闻。',
  nap:'在这里做了个好梦。',special:'今天是我们的特别日子！',day:'和你在一起的一天',
  neighbor:'花园里来了个小邻居。',cuddle:'我们挨在一起打了个盹。'
};
let opening;
function database(){
  if(opening)return opening;
  opening=new Promise((resolve,reject)=>{
    const task=indexedDB.open('qpet.windowsill',1);
    task.onupgradeneeded=()=>task.result.createObjectStore('photos',{keyPath:'id',autoIncrement:true});
    task.onerror=()=>{opening=null;reject(task.error);};
    task.onsuccess=()=>{
      const db=task.result;
      db.onversionchange=()=>{db.close();opening=null;};
      db.onclose=()=>{opening=null;};
      resolve(db);
    };
  });
  return opening;
}
async function store(action){
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('photos','readwrite'),s=tx.objectStore('photos');
    const read=s.getAll();
    let answer;
    read.onsuccess=()=>{answer=action(s,read.result.reverse());};
    tx.oncomplete=()=>resolve(answer);
    tx.onabort=()=>reject(tx.error);
  });
}
function snapshot(stage,background,mode){
  const c=document.createElement('canvas'),r=Math.min(1,1700/Math.max(1,stage.width,stage.height));
  c.width=Math.max(1,Math.round(stage.width*r));c.height=Math.max(1,Math.round(stage.height*r));
  const g=c.getContext('2d',{alpha:false});
  const sky={dusk:'#e9be9c',night:'#465560',wet:'#bccdd2'};
  g.fillStyle=sky[mode]||'#fff1d8';g.fillRect(0,0,c.width,c.height);
  if(background?.naturalWidth){
    const k=Math.max(c.width/background.naturalWidth,c.height/background.naturalHeight);
    const w=background.naturalWidth*k,h=background.naturalHeight*k;
    g.drawImage(background,(c.width-w)/2,(c.height-h)*.54,w,h);
    if(mode==='night'){g.fillStyle='#12303c6b';g.fillRect(0,0,c.width,c.height);}
  }
  g.drawImage(stage,0,0,c.width,c.height);
  return new Promise((resolve,reject)=>c.toBlob(blob=>blob&&blob.size?resolve(blob):reject(Error()),'image/jpeg',.94));
}
export class KeepsakeAlbum{
  constructor(h,ui){
    this.h=h;this.ui=ui;this.seen=new Set();this.urls=[];
    try{this.auto=localStorage.getItem('qpet.album')!=='off';}catch{this.auto=false;}
  }
  enable(on){
    this.auto=on;
    try{localStorage.setItem('qpet.album',on?'on':'off');}catch{}
    if(!on&&this.request&&!this.request.manual)this.request=null;
  }
  capture(event='day',delay=0,manual=false,occasion=''){
    const {state,config}=this.ui.snapshot();
    if(!state||!Object.hasOwn(stories,event)||config.floating||config.paused||config.docked||this.busy||
      (!manual&&(!this.auto||this.request||document.hidden||config.settingsOpen||
        this.full||performance.now()<this.retryAfter)))return false;
    const breed=state.pet.breed;
    const key=typeof occasion==='string'&&/^[a-z]{1,28}$/i.test(occasion)?occasion:'';
    const stamp=breed+'-'+event+(event==='special'?'-'+key+'-'+new Date().getFullYear():'');
    if(!manual&&this.seen.has(stamp))return false;
    const backdrop=document.getElementById('nestBackdrop');
    const place=backdrop&&!backdrop.hidden&&backdrop.dataset.place;
    const background=place?new Image():null;
    if(background)background.src=new URL('../renderer/places/'+place+'.webp',import.meta.url).href;
    this.request={event,breed,stamp,manual,at:performance.now()+delay,world:this.h.enabled,background};
    return true;
  }
  afterDraw(canvas){
    const job=this.request;
    if(!job||performance.now()<job.at)return;
    // Wait for the backdrop to decode, not for another WebGL frame after
    // drawing it. Mobile GPUs may discard their drawing buffer immediately.
    if(job.background&&!job.background.complete&&performance.now()-job.at<1800)return;
    const {state:s,config:c}=this.ui.snapshot();
    this.request=null;
    if(c.floating||c.paused||c.docked||c.settingsOpen||s.pet.breed!==job.breed||job.world!==this.h.enabled||
       document.hidden||performance.now()-job.at>4500)return;
    if(job.event==='first'&&this.h.visible&&job.world&&!document.body.dataset.arriving)return;
    if(!job.manual&&job.event!=='first'&&document.body.dataset.arriving)return;
    // A visitor can leave or the owner can pan away between the event and
    // the shutter. Recheck here before encoding or marking a memory seen.
    if(!job.manual&&!inPhoto(this.h,job.event))return;
    this.busy=true;
    // Mark automatic frames only after IndexedDB finishes the transaction.
    const {breed,stamp,event,manual,background}=job;
    const light=document.getElementById('nestBackdrop')?.dataset.light||document.body.dataset.sky;
    snapshot(canvas,background,light).then(blob=>store((s,items)=>{
      if(!manual&&items.some(x=>x.stamp===stamp))return;
      if(items.length>=48)return false;
      s.add({breed,stamp,event,blob,time:Date.now(),manual,favorite:false});
      return true;
    })).then(ok=>{
      this.full=ok===false;
      if(!manual&&!this.full)this.seen.add(stamp);
      if(manual)this.ui.toast(ok?'已放入影集':'影集已满，请先整理照片。');
    }).catch(()=>{
      // Do not keep encoding the canvas when storage is full or unavailable.
      this.retryAfter=performance.now()+300000;
      if(manual)this.ui.toast('这张没拍好，再试一次吧');
    })
      .finally(()=>{this.busy=false;});
  }
  clear(){
    this.generation=(this.generation||0)+1;
    for(const url of this.urls)URL.revokeObjectURL(url);
    this.urls=[];
  }
  async list(container){
    this.clear();
    const stamp=this.generation;
    container.replaceChildren();
    const items=await store((s,rows)=>rows).catch(()=>null);
    if(this.generation!==stamp)return;
    if(!items){container.textContent='影集暂时打不开，稍后再试吧。';return;}
    this.full=items.length>=48;
    items.sort((a,b)=>Number(b.favorite)-Number(a.favorite)||b.time-a.time);
    if(!items.length)container.textContent='还没有照片，拍下第一张吧。';
    for(const shot of items){
      const row=document.createElement('figure');
      row.innerHTML='<button type="button" class="print"><img loading="lazy" alt=""></button>'+
        '<figcaption><time translate="no"></time><span></span></figcaption><footer>'+
        '<button type="button" aria-label="收藏照片">♥</button><button type="button">保存到设备</button>'+
        '<button type="button" aria-label="删除照片">×</button></footer>';
      const image=row.querySelector('img'),url=URL.createObjectURL(shot.blob);
      this.urls.push(url);image.src=url;
      row.querySelector('time').textContent=new Date(shot.time).toLocaleDateString(window.qpetI18n.lang);
      row.querySelector('span').textContent=stories[shot.event]||stories.day;
      const [zoom,like,save,remove]=row.querySelectorAll('button');
      zoom.setAttribute('aria-label',stories[shot.event]||stories.day);
      zoom.onclick=()=>{row.classList.toggle('enlarged');row.scrollIntoView({block:'nearest'});};
      like.setAttribute('aria-pressed',String(!!shot.favorite));
      const update=fn=>store((s,rows)=>{const record=rows.find(r=>r.id===shot.id);if(record)fn(s,record);})
        .then(()=>{if(this.generation===stamp)this.list(container);})
        .catch(()=>this.ui.toast('影集暂时打不开，稍后再试吧。'));
      like.onclick=()=>update((s,r)=>s.put({...r,favorite:!r.favorite}));
      let until=0;
      remove.onclick=()=>{
        if(performance.now()>until){
          until=performance.now()+4000;remove.textContent='再点一次删除';
          setTimeout(()=>{if(performance.now()>=until)remove.textContent='×';},4100);
        }else update(s=>s.delete(shot.id));
      };
      save.onclick=()=>{
        if(!this.h.api.exportPhoto)return;
        const reader=new FileReader();
        reader.onload=()=>this.h.api.exportPhoto(reader.result.split(',')[1]);
        reader.readAsDataURL(shot.blob);
      };
      container.append(row);
    }
  }
}
