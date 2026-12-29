import './scrapbookLabels.js';
import {glyph} from './roomIcons.js';
import {cropFrame,encodePhoto,priorPhotos,savePriorPhoto} from './album.js';
import {clamp} from '../renderer/math.js';

const control=(id,key,label,attr='')=>'<button type="button" id="'+id+'" aria-label="'+label+'" title="'+label+'" '+attr+'>'+glyph(key)+'</button>';

export class CameraMode {
  constructor(h,ui){
    this.h=h;
    this.ui=ui;
    this.mode='photo';
    const el=this.panel=document.createElement('section');
    el.id='viewfinder';
    el.hidden=true;
    el.setAttribute('aria-label','摄影');
    el.innerHTML='<div class="crop" aria-hidden="true"></div><div class="shutter-flash"></div>'+
      '<header>'+control('cameraExit','x','退出摄影')+control('cameraGrid','grid-3x3','构图网格','aria-pressed="false"')+
      control('cameraTimer','timer','延时三秒','aria-pressed="false"')+
      '<button id="cameraPostcard" type="button" title="四季明信片" aria-label="四季明信片" aria-pressed="false" hidden>'+
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="2" y="4.5" width="20" height="15" rx="3"/><circle cx="15.5" cy="9" r="1.6"/><path d="m3 17 5.2-6 5.2 6 3.5-3.6 4.4 4.6M5 2h14"/></svg></button>'+
      '<button type="button" id="oldPhotos" hidden>导出旧照片</button></header>'+
      '<output aria-live="polite"></output><div class="lens-controls"><nav>'+
      ['照片','方形','宽幅'].map((name,i)=>'<button type="button" data-crop="'+['photo','square','wide'][i]+'">'+name+'</button>').join('')+
      '</nav><footer>'+control('cameraPan','move','平移镜头','aria-pressed="false"')+
      '<button type="button" id="shutter" aria-label="拍一张" title="拍一张"></button>'+
      control('cameraCenter','crosshair','找回伙伴')+'</footer></div>';
    h.root.append(el);
    const $=s=>el.querySelector(s);
    this.count=$('output');
    this.shutter=$('#shutter');
    this.crop=$('.crop');
    this.exporter=$('#oldPhotos');
    this.grid=$('#cameraGrid');
    this.delay=$('#cameraTimer');
    this.card=$('#cameraPostcard');
    this.card.onclick=()=>this.postcard();
    this.panner=$('#cameraPan');
    this.panner.onclick=()=>this.panner.setAttribute('aria-pressed',String(!this.panning));
    this.delay.onclick=()=>this.delay.setAttribute('aria-pressed',String(this.delay.getAttribute('aria-pressed')!=='true'));
    this.grid.onclick=()=>this.grid.setAttribute('aria-pressed',String(this.crop.classList.toggle('grid')));
    h.root.querySelector('#cameraMode').onclick=()=>this.open();
    $('#cameraExit').onclick=()=>this.close();
    $('#cameraCenter').onclick=()=>this.center();
    this.shutter.onclick=()=>this.take();
    this.exporter.onclick=()=>this.exportLegacy();
    for(const b of el.querySelectorAll('[data-crop]'))b.onclick=()=>this.choose(b.dataset.crop);
    h.api.onConfig(c=>{
      if(c.floating||c.docked||c.paused||c.settingsOpen)this.close();
    });
    h.api.onReset(()=>this.close());
    window.addEventListener('resize',()=>{if(this.active)this.measure();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.close();});
    window.addEventListener('keydown',e=>{
      if(!this.active||e.repeat||e.isComposing)return;
      if(e.key==='Escape'){e.preventDefault();this.close();}
      else if(e.key===' '&&!e.target.closest?.('button')){e.preventDefault();this.take();}
    });
  }
  get active(){return !this.panel.hidden;}
  get panning(){return this.active&&this.panner.getAttribute('aria-pressed')==='true';}
  open(){
    const {h,ui}=this;
    if(this.active||!ui.ready()||h.tools.open||h.book.open||h.game.active||h.retrieve?.active||
        h.company?.menu.visible||h.navigator?.lapsing||h.navigator?.openPanel||h.lenses?.immersive||h.riverside?.active||
        ui.guide?.open||!ui.stage(true))return;
    ui.hideHud();
    h.tools.closeTray();
    const w=h.world,v=ui.view;
    this.card.hidden=!h.inRoom;
    this.preset=0;this.card.setAttribute('aria-pressed','false');
    this.prior={focus:h.focus,fixed:w.fixed&&{...w.fixed,pivot:w.fixed.pivot?.clone()},free:w.free,offset:w.offset.clone(),
      floorChoice:w.floorChoice,guest:h.navigator?.guest,
      orbitPitch:v.orbitPitch,orbitYaw:v.orbitYaw,zoom:v.zoom};
    this.dx=this.dy=0;
    this.panner.setAttribute('aria-pressed','false');
    this.panel.hidden=false;
    document.body.classList.add('photographing');
    this.choose(this.mode);
    if(h.inRoom&&w.pin())h.focus=false;
    this.background=null;
    const back=document.getElementById('nestBackdrop');
    if(!h.inRoom&&back&&!back.hidden&&back.dataset.place){
      const img=this.background=new Image();
      img.src=new URL('../renderer/places/'+back.dataset.place+'.webp',import.meta.url).href;
    }
    if(!this.checked){
      this.checked=true;
      priorPhotos().then(ids=>{this.legacy=ids;this.exporter.hidden=!ids?.length;}).catch(()=>{});
    }
  }
  choose(mode){
    if(this.job)return;
    this.mode=mode;
    for(const b of this.panel.querySelectorAll('[data-crop]'))b.setAttribute('aria-pressed',String(b.dataset.crop===mode));
    this.measure();
  }
  measure(){
    const {x,y,w,h}=cropFrame(innerWidth,innerHeight,this.mode);
    Object.assign(this.crop.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
    this.compose=!this.manual&&!this.prior?.focus&&!this.prior?.free;
    this.fitY=this.fitX=0;
    this.fit=1;
  }
  postcard(){
    if(this.job||!this.h.inRoom)return;
    const roof=this.preset===1;
    if(!this.h.world.postcard(roof))return;
    this.preset=roof?2:1;
    this.card.setAttribute('aria-pressed','true');
    this.manual=true;this.compose=false;
    this.dx=this.dy=this.fitX=this.fitY=0;this.fit=1;this.resetLens();
    const day=this.h.world.day;
    this.ui.toast(roof?(day?.night&&!day.wet?'屋顶看星星':'屋顶风景'):'四季明信片 · 再点一次到屋顶');
  }
  center(){
    this.preset=0;this.card.setAttribute('aria-pressed','false');
    this.dx=this.dy=0;
    this.manual=false;
    this.fit=1;this.fitX=this.fitY=0;
    this.compose=true;
    this.h.recenter();
  }
  pan(dx,dy){
    this.manual=true;
    this.compose=false;
    if(this.h.inRoom)return this.h.pan(dx,dy);
    this.dx=clamp(this.dx-dx/innerWidth,-.44,.44);
    this.dy=clamp(this.dy-dy/innerHeight,-.42,.42);
    return true;
  }
  frame(camera){
    if(!this.active)return;
    if(this.compose){
      this.resetLens();
      const a=this.ui.snapshot().actor?.avatar;
      if(!a)return;
      const head=a.anchor('head').project(camera);
      const chest=a.anchor('body').project(camera);
      const crop=cropFrame(innerWidth,innerHeight,this.mode);
      const ratio=crop.h/innerHeight;
      const room=this.h.inRoom;
      // Leave a little headroom in a landscape frame on a tall phone.
      this.fit=room?Math.min(1,ratio*2.85):Math.min(1,ratio*1.68);
      if(ratio<.95&&Math.abs(head.y)<1&&Math.abs(head.x)<1){
        this.fitX=-(head.x*.79+chest.x*.21)*.5;
        this.fitY=(head.y*.81+chest.y*.19)*.5;
      }
      this.compose=false;
    }
    if(this.dx||this.dy||this.fitX||this.fitY||this.fit!==1){
      const w=innerWidth*this.fit,h=innerHeight*this.fit;
      camera.setViewOffset(w,h,(w-innerWidth)/2+this.dx*innerWidth-this.fitX*w,
        (h-innerHeight)/2+this.dy*innerHeight-this.fitY*h,innerWidth,innerHeight);
      this.lens=camera;
    }else this.resetLens();
  }
  resetLens(){
    if(this.lens){this.lens.clearViewOffset();this.lens=null;}
  }
  close(){
    if(!this.active)return false;
    this.panel.hidden=true;
    document.body.classList.remove('photographing');
    this.resetLens();
    const {focus,fixed,free,offset,floorChoice,guest,...view}=this.prior;
    Object.assign(this.ui.view,view);
    this.h.focus=focus;
    Object.assign(this.h.world,{free,fixed,floorChoice});
    if(this.h.navigator)this.h.navigator.guest=guest;
    this.h.world.offset.copy(offset);
    this.job=this.background=this.prior=null;
    this.manual=false;
    this.count.textContent='';
    this.shutter.disabled=!!this.writing;
    return true;
  }
  take(){
    if(!this.active||this.writing||this.job||document.hidden)return;
    const {state,config}=this.ui.snapshot();
    if(config.floating||config.paused||config.settingsOpen||config.docked)return;
    const wait=this.delay.getAttribute('aria-pressed')==='true'?3000:0;
    this.shutter.disabled=true;
    this.job={mode:this.mode,at:performance.now()+wait,breed:state.pet.breed,world:this.h.enabled,
      background:this.background,frost:config.nestFrost};
  }
  afterDraw(canvas){
    const job=this.job;
    if(!job)return;
    const left=job.at-performance.now();
    if(left>0){
      const t=String(Math.ceil(left/1000));
      if(this.count.textContent!==t)this.count.textContent=t;
      return;
    }
    if(job.background&&!job.background.complete&&left>-2400)return;
    this.job=null;
    this.count.textContent='';
    const {state,config}=this.ui.snapshot();
    if(!this.active||document.hidden||config.floating||config.docked||config.paused||config.settingsOpen||
      state.pet.breed!==job.breed||job.world!==this.h.enabled||left< -3000||
      job.world&&!this.h.visible||job.background&&!job.background.naturalWidth){
      this.shutter.disabled=false;
      this.ui.toast('这张没拍好，再试一次吧');
      return;
    }
    job.light=job.world?document.body.dataset.sky:document.getElementById('nestBackdrop')?.dataset.light;
    if(!this.h.reducePeek)this.panel.querySelector('.shutter-flash').animate([{opacity:.58},{opacity:0}],160);
    this.writing=true;
    this.write(canvas,job);
  }
  async write(canvas,job){
    let ok=false;
    try{
      const data=await encodePhoto(canvas,job);
      if(!this.active||document.hidden||this.ui.snapshot().state.pet.breed!==job.breed)return;
      ok=await this.h.api.exportPhoto(data);
    }catch{}finally{
      this.writing=this.shutter.disabled=false;
      if(this.active)this.ui.toast(ok?'已保存到图片文件夹 QPet':'这张没拍好，再试一次吧');
    }
  }
  async exportLegacy(){
    if(this.writing||this.job||!this.legacy?.length)return;
    this.writing=this.shutter.disabled=this.exporter.disabled=true;
    try{
      while(this.active&&this.legacy.length){
        if(!await savePriorPhoto(this.h.api,this.legacy[0]))break;
        this.legacy.shift();
      }
    }catch{}finally{
      this.writing=this.shutter.disabled=this.exporter.disabled=false;
      this.exporter.hidden=!this.legacy.length;
      if(this.active)this.ui.toast(!this.legacy.length?'已保存到图片文件夹 QPet':'未全部保存，稍后可继续');
    }
  }
}
