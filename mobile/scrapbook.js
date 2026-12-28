import './scrapbookLabels.js';
import {charm} from './charms.js';
import {KeepsakeAlbum} from './album.js';
import {inPhoto} from './photoSubject.js';

const skies={'':'跟随天气设置',sunshine:'和煦晴天',breeze:'悠悠微风',wind:'风起庭院',drizzle:'细雨',
  rain:'檐下听雨',storm:'远处的雷',flurry:'初雪',snow:'大雪纷飞',thaw:'雪后初晴'};
const paths={
  journal:'<path d="M8 3h17a3 3 0 0 1 3 3v21a2 2 0 0 1-2 2H7a3 3 0 0 1-3-3V6q0-3 4-3Z" fill="#e38364"/><path d="M8 3v23h20M5 26h22" stroke="#ffda9f"/><path d="M17 25v6l3-2 3 2v-6" fill="#73bdaf"/><g fill="#fff2cb" stroke="none"><ellipse cx="12" cy="12" rx="2" ry="2.5"/><ellipse cx="17" cy="10" rx="2" ry="2.6"/><ellipse cx="22" cy="12" rx="2" ry="2.5"/><path d="M17 14c-4 0-9 8-3 7l3-.7 3 .7c6 1 1-7-3-7"/></g>',
  floating:'<rect x="7" y="2" rx="4" width="18" height="28" fill="#91c3cf"/><path d="m11 14-2-4q-1-4 5 0h4q6-4 5 0l-2 4c6 11-16 11-10 0Z" fill="#fff4ca"/><path d="M13 15v1m6-1v1m-4 10h3"/><path d="m25 6 4-3m-2 7h4" stroke="#e49456"/>',
  camera:'<rect x="2" y="9" width="28" height="18" rx="5" fill="#86bfbf"/><path d="M10 9l2-5h8l2 5M6 6h3" fill="#f4c187"/><circle cx="16" cy="18" r="7" fill="#fff6d1"/><circle cx="16" cy="18" r="4" fill="#6899a0"/><circle cx="25" cy="13" r="1" fill="#fff"/>',
  friends:'<path d="m4 11-1-7 6 4q4-1 6 1l5-3v8c2 13-22 12-16-3Z" fill="#eda471"/><path d="M8 15v1m6-1v1"/><path d="M16 16q4-5 10-2l5 8-4 1c0 8-15 6-14 0l-4-1Z" fill="#ffedc5"/><path d="M17 20v1m6-1v1m-4 2h2"/>',
  bird:'<path d="M2 18q14 7 16-6t11-1l-2 3C28 28 6 28 2 18Z" fill="#77b9c9"/><path d="m24 14 6-2-4-2" fill="#f9bf74"/><path d="M19 19Q12 8 6 11q3 11 13 8Z" fill="#fde5a0"/><circle cx="23" cy="9" r="1" fill="currentColor"/><path d="m10 18 3 2m2 0h2" stroke-dasharray="1 2"/>',
  ball:'<circle cx="16" cy="16" r="12" fill="#ee8f83"/><path d="M4 15q9 6 19-8M9 26q3-10 18-10" stroke="#fff2bd" stroke-width="3"/><ellipse cx="10" cy="10" rx="3" ry="2" fill="#fffbda" stroke="none"/>',
  disc:'<g transform="rotate(-24 16 16)"><ellipse cx="16" cy="17" rx="14" ry="7" fill="#e78949"/><ellipse cx="16" cy="15" rx="14" ry="6" fill="#f8c164"/><ellipse cx="16" cy="15" rx="8" ry="3.2" fill="#f49454"/><path d="M4 24h9M1 27h5"/></g>',
  sun:'<circle cx="16" cy="16" r="8" fill="#ffce70"/><path d="M16 1v4m0 22v4M1 16h4m22 0h4M5 5l3 3m16 16 3 3m-22 0 3-3M24 8l3-3"/>',
  corn:'<ellipse cx="16" cy="15" rx="7" ry="12" fill="#ffc74d" transform="rotate(22 16 15)"/><path d="M14 9l7 3m-9 2 7 3M6 30q12 0 19-10l-12 3q-1-6-8-10Z" fill="#9eb978"/>'
};
const picture=key=>'<svg aria-hidden="true" viewBox="0 0 32 32" width="30" height="30" stroke="#754533" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" fill="none">'+paths[key]+'</svg>';
function button(key,label,art,attr=''){
  return '<button type="button" data-choice="'+key+'" '+attr+'>'+(art?picture(art):'')+'<span>'+label+'</span></button>';
}
export class Scrapbook{
  constructor(h,ui){
    this.h=h;this.ui=ui;this.album=new KeepsakeAlbum(h,ui);
    const root=h.root;
    root.insertAdjacentHTML('beforeend','<div class="day-buttons">'+
      button('open','小日子','journal','id="openJournal" aria-haspopup="dialog"')+
      (!h.api.desktop&&ui.snapshot().config.capabilities.overlay?button('floating','带到桌面','floating','id="nestFloat"'):'')+
      '</div><button type="button" id="endSky" hidden>'+picture('sun')+'<span>结束赏景</span></button>');
    this.exit=root.querySelector('#endSky');
    this.exit.onclick=()=>this.forecast('');
    const open=root.querySelector('#openJournal');
    open.onclick=()=>this.open();
    const float=root.querySelector('#nestFloat');
    if(float)float.onclick=()=>h.api.requestFloat();
    const sheet=this.sheet=document.createElement('dialog');
    sheet.id='windowJournal';sheet.setAttribute('aria-label','窗边手账');
    root.append(sheet);
    sheet.innerHTML='<section><header><h2></h2><button type="button" data-choice="close" aria-label="关闭">'+charm('cancel')+'</button></header>'+
      '<nav>'+button('home','小日子','journal')+button('camera','拍一张','camera')+button('gallery','影集',null)+'</nav>'+
      '<article class="daybook"></article><article class="gallery" hidden><label><input type="checkbox">自动拍下纪念瞬间</label>'+
      '<small>只在这台设备上保存</small><div class="snapshots"></div></article></section>';
    this.book=sheet.querySelector('.daybook');
    this.list=sheet.querySelector('.gallery');
    this.list.querySelector('input').onchange=e=>this.album.enable(e.target.checked);
    sheet.onclick=e=>{
      const item=e.target.closest('[data-choice]');
      if(item)this.choose(item);
      else if(e.target===sheet)this.close();
    };
    sheet.onclose=()=>{this.album.clear();this.list.querySelector('.snapshots').replaceChildren();};
    h.api.onConfig(c=>{
      if(c.floating||c.docked||c.paused||c.settingsOpen)this.close();
      if(!h.inRoom)this.forecast('');
    });
    h.api.onReset(()=>{this.close();this.forecast('');});
    h.api.onAction(p=>{
      if(p.occasion)this.album.capture('special',700,false,p.occasion.id);
    });
    this.time=0;
  }
  open(){
    const h=this.h;
    if(this.sheet.open||!this.ui.ready()||h.tools.open||h.book.open||h.game.active)return;
    h.tools.closeTray();
    this.sheet.querySelector('h2').textContent=h.enabled?(h.layout.kind==='dog'?'狗狗的小家':'猫咪的小家'):'窗边手账';
    this.page('home');
    this.sheet.showModal();
  }
  page(which){
    const home=which==='home';
    this.list.hidden=home;this.book.hidden=!home;
    for(const b of this.sheet.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.choice===which));
    if(home){this.album.clear();this.paint();}
    else{
      this.list.querySelector('input').checked=this.album.auto;
      this.album.list(this.list.querySelector('.snapshots'));
    }
  }
  paint(){
    const h=this.h;
    const flags=h.api.household()||{};
    const check=(key,label)=>button(key,label,'','aria-pressed="'+(!!flags[key])+'"');
    this.book.innerHTML=(h.inRoom?'<div class="host">'+button('friends','约朋友来玩','friends')+
      button('corn','添点玉米','corn')+'</div>':'')+
      '<h3>一起玩衔回</h3><div class="toys">'+button('bird','布艺小鸟','bird')+button('disc','软飞盘','disc')+button('ball','弹力球','ball')+'</div>'+
      (h.inRoom?'<div class="toggles">'+(h.layout.items.some(x=>x.type==='hearth')?check('fireLit','生起炉火'):'')+
        check('windowOpen','打开窗户')+check('dropIns','邻居来访')+'</div><h3>临时赏景</h3><div class="skies">'+
        Object.keys(skies).map(k=>button('sky-'+k,skies[k],'','aria-pressed="'+((h.skyPreview||'')===k)+'"')).join('')+
        '</div><small>仅改变眼前的景色，不影响花草和伙伴。</small>':'');
  }
  close(){if(this.sheet.open)this.sheet.close();}
  forecast(value){
    this.h.skyPreview=value;this.exit.hidden=!value;
  }
  async choose(item){
    const choice=item.dataset.choice,h=this.h;
    if(choice==='gallery'||choice==='home')return this.page(choice);
    if(['fireLit','windowOpen','dropIns'].includes(choice)){
      const on=item.getAttribute('aria-pressed')!=='true';
      item.disabled=true;
      try{
        const changed=await h.api.homeChange({kind:h.layout.kind,op:choice,value:on});
        if(changed)item.setAttribute('aria-pressed',String(changed[choice]));
      }finally{item.disabled=false;}
      return;
    }
    this.close();
    if(choice==='camera')return this.album.capture('day',0,true);
    if(choice==='friends')return h.company?.open();
    if(choice==='corn'){
      if(h.wildlife?.feed())this.ui.toast('邻居会闻到香味的。');
      else this.ui.toast('这会儿先休息一下吧');
      return;
    }
    if(choice.startsWith('sky-'))return this.forecast(choice.slice(4));
    if(['ball','bird','disc'].includes(choice)){
      if(h.retrieve?.open(choice)===false)this.ui.toast('这会儿先休息一下吧');
    }
  }
  event(kind,detail){
    if(kind==='suspend')this.forecast('');
    const pending=this.album.request;
    if(pending&&!pending.manual&&(kind==='suspend'||kind==='call'&&
      ['fetch','together','cuddle','visitor','neighbor','bloom'].includes(pending.event)))this.album.request=null;
    if(kind==='fetch'||kind==='together')this.album.capture(kind,kind==='fetch'?170:700);
    if(kind==='visitor')this.album.capture(['dove','pigeon','parrot'].includes(detail?.id)?'visitor':'neighbor',2300);
    if(kind==='story'&&detail.story==='sill')this.album.capture('visitor',2470);
  }
  tick(dt){
    const h=this.h;
    if(!h.inRoom||document.hidden||!this.album.auto)return;
    this.time+=dt;
    if(this.time<2)return;
    this.time=0;
    const {state,weather}=this.ui.snapshot();
    if(weather?.preview||!h.visible||h.book.open||h.tools.open||this.sheet.open||document.body.dataset.arriving||
      this.album.busy||this.album.request||this.album.full||performance.now()<this.album.retryAfter)return;
    // One photo per memory. A permanent housemate must not prevent first
    // snowfall or flowers being recorded for the rest of the year.
    const tryPhoto=(event,delay=0)=>!this.album.seen.has(state.pet.breed+'-'+event)&&
      inPhoto(h,event)&&this.album.capture(event,delay);
    if(h.life?.story?.id==='sill'||h.wildlife?.current){
      if(tryPhoto('visitor')||tryPhoto('neighbor'))return;
    }
    if(h.retrieve?.active){tryPhoto('fetch');return;}
    if(h.company?.pair?.kind==='nap'&&tryPhoto('cuddle'))return;
    if(h.company?.others?.length&&tryPhoto('together',300))return;
    if(weather?.snowRate>.02&&this.album.capture('snow'))return;
    if(state.sleeping&&this.album.capture('nap'))return;
    tryPhoto('bloom');
  }
}
