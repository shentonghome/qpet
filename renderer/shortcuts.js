import {icon} from './icons.js';
import {envelope} from './keepsakeAlbum.js';
import {journalButton} from './adventure.js';
import {PetGallery} from './gallery.js';
import {disposePet} from './petModel.js';

window.QPetLocale.register(`
切换并回猫宅|Switch to cat cottage|猫の家へ切替|고양이 집으로 전환|Ir a la casa felina|Aller chez les chats
切换并回狗宅|Switch to dog cottage|犬の家へ切替|강아지 집으로 전환|Ir a la casa canina|Aller chez les chiens
切换伙伴|Switch pet|パートナー切替|반려동물 전환|Cambiar compañero|Changer de compagnon
猫咪的家|Cat cottage|猫のおうち|고양이 집|Casa de gatos|Maison des chats
狗狗的家|Dog cottage|犬のおうち|강아지 집|Casa de perros|Maison des chiens
正在陪你|With you|一緒にいるよ|함께 있어요|Contigo|Avec toi
在猫宅做客|Visiting the cats|猫の家にお呼ばれ|고양이 집 방문 중|De visita con los gatos|Chez les chats en visite
在狗宅做客|Visiting the dogs|犬の家にお呼ばれ|강아지 집 방문 중|De visita con los perros|Chez les chiens en visite
住在猫宅|Lives with the cats|猫の家に同居中|고양이 집에 거주|Vive con los gatos|Vit chez les chats
住在狗宅|Lives with the dogs|犬の家に同居中|강아지 집에 거주|Vive con los perros|Vit chez les chiens
暂时无法切换伙伴|Can’t switch pets right now|今は切り替えられません|지금은 변경할 수 없어요|No se puede cambiar ahora|Changement impossible pour le moment
`);

// Use the existing roster and the same permanent-slot checks as Settings.
// Picking a camera subject in the garden is deliberately a different action.
export class Shortcuts{
  constructor(api,{chat,toast,snapshot,allowed,refresh}){
    this.api=api;this.snapshot=snapshot;this.toast=toast;this.allowed=allowed;this.refresh=refresh;
    this.ticket=0;
    const tray=this.tray=document.createElement('nav');
    tray.id='petShortcuts';
    tray.hidden=true;
    const make=(id,key,title,fn)=>{
      const b=document.createElement('button');
      b.id=id;b.type='button';b.innerHTML=key==='mail'?envelope:icon(key);b.title=title;
      b.setAttribute('aria-label',title);
      b.onclick=()=>{this.hide();fn();};
      tray.append(b);
    };
    make('desktopHome','nook','小小世界',()=>api.world?.('open'));
    make('desktopChat','chat','聊天',chat);
    make('desktopSwitch','friends','切换伙伴',()=>this.choose());
    make('desktopInbox','mail','收件箱',()=>api.openSettings('inbox'));
    tray.append(journalButton('desktopJournal',()=>this.hide()));
    const mail=tray.querySelector('#desktopInbox');
    mail.classList.add('inbox-button');
    let ticket=0;
    const refreshMail=()=>{
      const key=++ticket;
      void api.inbox?.({op:'count'}).then(r=>{
        if(key!==ticket||!r)return;
        for(const b of document.querySelectorAll('.inbox-button'))b.classList.toggle('has-mail',r.count>0);
      }).catch(()=>{});
    };
    this.refreshMail=refreshMail;
    let editing=false;
    api.onConfig(c=>{
      if(editing&&!c.settingsOpen)refreshMail();
      editing=c.settingsOpen;
    });
    api.onProgress?.(e=>{if(e.souvenir)refreshMail();});
    window.addEventListener('qpet-mail',refreshMail);
    api.onReset(refreshMail);
    window.addEventListener('focus',refreshMail);
    refreshMail();
    tray.onpointerenter=()=>clearTimeout(this.fade);
    tray.onpointerleave=()=>this.linger();
    document.body.append(tray);
    const sheet=this.sheet=document.createElement('section');
    sheet.id='changeCompanion';
    sheet.hidden=true;
    sheet.innerHTML='<div role="dialog" aria-modal="true" aria-label="切换伙伴"><header><strong>切换伙伴</strong><button aria-label="关闭" type="button">'+icon('close')+'</button></header><div class="pet-options"></div></div>';
    sheet.onclick=e=>{if(e.target===sheet)this.close();};
    sheet.querySelector('button').onclick=()=>this.close();
    document.body.append(sheet);
    window.addEventListener('blur',()=>this.hide());
    window.addEventListener('keydown',e=>{
      if(e.key!=='Escape'||!this.open)return;
      e.preventDefault();e.stopImmediatePropagation();this.close();
    },true);
    api.onConfig(c=>{
      if(c.docked||c.worldActive||c.paused||c.settingsOpen||c.floating)this.hide();
      if(c.docked||c.paused||c.settingsOpen||c.floating)this.close();
    });
    api.onReset(()=>{this.hide();this.close();});
  }
  get open(){return !this.sheet.hidden;}
  hover(hit){
    if(!hit||this.open||!this.allowed()){
      clearTimeout(this.wait);this.wait=null;
      if(!this.tray.hidden)this.linger();
      return;
    }
    clearTimeout(this.fade);
    if(this.wait||!this.tray.hidden)return;
    this.wait=setTimeout(()=>{
      this.wait=null;
      if(!this.allowed()||this.open)return;
      this.tray.querySelector('#desktopSwitch').hidden=false;
      this.tray.hidden=false;this.refresh();
    },260);
  }
  linger(){
    clearTimeout(this.fade);
    this.fade=setTimeout(()=>{if(!this.tray.matches(':hover'))this.hide();},780);
  }
  hide(){
    clearTimeout(this.fade);clearTimeout(this.wait);this.wait=null;
    if(!this.tray.hidden){this.tray.hidden=true;this.refresh();}
  }
  close(){
    this.ticket++;
    if(this.open){
      this.sheet.hidden=true;document.body.classList.remove('switching-pet');
      this.refresh();
    }
  }
  prepare(breed,outfit,density){
    this.discard();
    const gallery=this.gallery=new PetGallery(density,1);
    return new Promise(resolve=>{
      const finish=()=>{
        clearTimeout(timer);gallery.close();if(this.gallery===gallery)this.gallery=null;
        resolve();
      };
      const timer=setTimeout(finish,2200);
      gallery.select([{id:breed,outfit}],pet=>{
        if(this.gallery===gallery){
          gallery.cache.delete(breed);
          this.pending=pet;
          this.expire=setTimeout(()=>this.discard(),5700);
        }
        finish();
      });
    });
  }
  take(breed,outfit){
    const pet=this.pending;
    if(!pet)return null;
    if(pet.breed!==breed||JSON.stringify(pet.rig.S.outfit)!==JSON.stringify(window.QPetCore.catalog.outfit(breed,outfit))){
      this.discard();return null;
    }
    this.pending=null;clearTimeout(this.expire);return pet;
  }
  discard(){
    clearTimeout(this.expire);
    if(this.pending)disposePet(this.pending);
    this.pending=null;
  }
  async switchTo(breed,outfit){
    const {state,home}=this.snapshot();
    if(this.switching||!state?.pet||breed===state.pet.breed||!this.allowed(true))return false;
    this.switching=true;
    const token=++this.ticket;
    try{
      if(home?.inRoom){
        home.calls.cancel();home.api.homeIntent();
        await Promise.all([home.navigator?.prepareSwitch(breed),home.company?.checkpoint(),
          this.prepare(breed,outfit,home.api.desktop?.342:.213)]);
        if(token!==this.ticket||!home.inRoom||this.snapshot().state.pet.breed!==state.pet.breed){
          this.discard();return false;
        }
        home.remember('pause',true);
      }
      if(await this.api.updatePet({breed}))return true;
    }catch{}
    finally{this.switching=false;}
    this.discard();
    if(home?.inRoom)home.recenter();
    this.toast('暂时无法切换伙伴');return false;
  }
  async choose(){
    if(this.open||!this.allowed(true))return;
    this.hide();
    const n=++this.ticket;
    const {home,state}=this.snapshot();
    if(!state?.pet)return;
    const options=this.sheet.querySelector('.pet-options');
    options.replaceChildren();
    this.sheet.hidden=false;document.body.classList.add('switching-pet');this.refresh();
    try{
      const {keeper,companions}=await this.api.bootstrap();
      if(n!==this.ticket)return;
      for(const breed of keeper.slots.filter(Boolean)){
        const def=window.QPetCore.getBreed(breed);
        if(!def)continue;
        const b=document.createElement('button');b.type='button';
        b.className='pet-option';b.dataset.breed=breed;
        const current=state.pet.breed===breed;
        b.setAttribute('aria-current',String(current));
        b.innerHTML='<img alt=""><span translate="no"></span><small></small>';
        b.querySelector('img').src='./portraits/'+breed+'.webp';
        b.querySelector('span').textContent=companions?.[breed]?.name||def.name;
        const place=companions?.[breed];
        if(!current&&place?.role&&place.role!=='home'){
          const away=document.createElement('small');
          away.textContent=place.role==='guest'?(place.at==='dog'?'在狗宅做客':'在猫宅做客'):
            (place.at==='dog'?'住在狗宅':'住在猫宅');
          b.append(away);
        }
        b.querySelector('small').textContent=current?'伙伴档案':def.species==='dog'?'切换并回狗宅':'切换并回猫宅';
        b.onclick=async()=>{
          if(n!==this.ticket)return;
          if(current){this.close();return this.api.openSettings('profile');}
          options.inert=true;b.setAttribute('aria-busy','true');
          try{
            await this.switchTo(breed,companions?.[breed]?.outfit);
          }catch{this.toast('暂时无法切换伙伴');}
          finally{options.inert=false;b.removeAttribute('aria-busy');this.close();}
        };
        options.append(b);
      }
      (options.querySelector('button:not(:disabled)')||this.sheet.querySelector('button')).focus({preventScroll:true});
    }catch{this.close();this.toast('暂时无法切换伙伴');}
  }
}
