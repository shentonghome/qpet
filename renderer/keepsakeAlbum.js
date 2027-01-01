// Only this settings view reads stored notes. Never treat a private note as
// a translation key or merge it into the companion's memory or model context.
import './locales/souvenirs.js';
import {glyph} from '../mobile/roomIcons.js';
export const envelope=glyph('mail')+glyph('heart');

const badges={retrieve:'第一次衔回',fish:'第一次一起看鱼',month:'相伴三十天'};
const items={leaf:'风里的叶子',stone:'圆圆的小石头',letter:'给你的短笺'};
const lines={stone:'信箱里有一颗小石头。',letter:'我给你写了封信。',leaf:'信箱里有一片叶子。'};
const season={spring:'春日',summer:'夏日',autumn:'秋日',winter:'冬日'};
const entries={retrieve:'我把玩具带回你身边了。',fish:'我们一起数了数鱼尾巴。',month:'我们已经见过三十天啦。'};
const events={
  ...entries,feed:'吃饱以后，我又想起你了。',water:'喝完水，胡子上还挂着小水珠。',play:'刚刚那一局，我还想再玩。',touch:'你摸过的地方还暖暖的。',
  together:'跟大家一起玩真好。',handshake:'我的爪印正好落在你手心。'
};
const voices={
  clingy:'下次我还挨着你。',tsundere:'只是顺路来看看你。',glutton:'下顿饭也一起吧。',
  mischievous:'猜猜我藏在哪只爪子里？',goofy:'尾巴一摇，心事就露馅啦。',lively:'一听见你，我就跑来了。',lazy:'在你旁边打个盹吧。'
};
const paper={spring:'#9faa61',summer:'#44998c',autumn:'#d67a42',winter:'#7893a6'};
const shapes={
  stamp:'<g fill="#a25143" stroke="none"><ellipse cx="17" cy="27" rx="5" ry="7" transform="rotate(-23 17 27)"/><ellipse cx="28" cy="19" rx="5" ry="7"/><ellipse cx="41" cy="21" rx="5" ry="7" transform="rotate(20 41 21)"/><ellipse cx="49" cy="32" rx="5" ry="7" transform="rotate(28 49 32)"/><path d="M18 43Q18 38 25 33Q32 25 39 35C54 49 39 52 32 49Q15 54 18 43Z"/></g>',
  retrieve:'<circle cx="32" cy="32" r="19" fill="#e8a064"/><path d="M18 20Q34 25 32 51M13 33Q37 34 43 17M35 29Q42 29 51 36" stroke="#fff1c8" stroke-width="4"/>',
  fish:'<path d="M41 31Q34 14 20 25L11 33Q22 50 38 39L42 35L53 42L52 22Z" fill="#77b7b0"/><path d="M21 25Q31 33 23 43M30 32L36 34"/><circle cx="18" cy="33" r="2" fill="#694437"/><circle cx="16" cy="18" r="3" fill="#fffae0"/><circle cx="26" cy="12" r="2" fill="#fffae0"/>',
  month:'<path fill="#e6a044" d="M36 11C14 11 5 39 25 50Q43 59 53 40C29 46 22 25 36 11Z"/><path fill="#fff4a5" d="M44 13L47 21L55 24L47 27L44 35L41 27L33 24L41 21Z"/>',
  leaf:'<path d="M16 44C7 25 28 19 48 11Q56 43 24 47Z" fill="currentColor"/><path d="M12 54L43 19M23 42L23 30M29 35L40 34"/>',
  stone:'<ellipse cx="33" cy="47" rx="22" ry="4" fill="#b2966d" opacity=".24" stroke="none"/><path d="M11 39Q18 13 36 18Q51 19 54 39C53 50 10 50 11 39Z" fill="#97aaa8"/><path d="M14 33Q31 40 47 24L51 30Q35 45 12 37" fill="#f9e9c8" stroke="none"/><path d="M25 24L33 22" stroke="#fcf2d8" stroke-width="3"/>',
  letter:'<path fill="#eabc80" d="M9 24L31 9L55 24V48H9Z"/><rect x="15" y="14" width="34" height="29" rx="2" fill="#fff9dc"/><path d="M23 22H42M23 28H35" stroke="currentColor"/><path d="M9 24L32 39L55 24V49H9Z" fill="#edca91"/><path d="M9 49L32 34L55 49" fill="#f8d698"/><circle cx="32" cy="35" r="5" fill="#bf6149"/>'
};
function illustration(key,col){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 64 64');
  svg.style.color=col||'#af6940';
  svg.innerHTML='<g stroke="#70513d" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" fill="none">'+shapes[key]+'</g>';
  return svg;
}
export function giftNotice(item,season){
  if(!Object.hasOwn(lines,item))return;
  return {icon:illustration(item,paper[season]),text:window.qpetI18n.t(lines[item])};
}
function make(tag,css,text){
  const node=document.createElement(tag);
  if(css)node.className=css;
  if(text)node.textContent=text;
  if(tag==='button')node.type='button';
  return node;
}
export function albumPages(book,breed,daybook){
  if(!book)return daybook;
  const pages=new Map((daybook||[]).map(page=>[page.day,{day:page.day,entries:page.entries.slice()}]));
  function note(record,text){
    if(record.breed!==breed)return;
    const day=record.day;
    if(!pages.has(day))pages.set(day,{day,entries:[]});
    pages.get(day).entries.push({text});
  }
  for(const row of book.stamps)note(row,'今天的见面印章盖好啦。');
  for(const row of book.badges)note(row,entries[row.id]);
  return [...pages.values()].sort((a,b)=>a.day-b.day);
}
let signature;
export function showAlbum(book,breed){
  const el=document.querySelector('#petAlbum');
  el.hidden=!book;
  if(!book){signature=null;return;}
  const {lang,t}=window.qpetI18n;
  const only=row=>row.breed===breed;
  const awards=book.badges.filter(only);
  const cache=JSON.stringify([lang,breed,awards,book.stamps.length]);
  if(cache===signature)return;
  signature=cache;
  const date=new Intl.DateTimeFormat(lang,{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'});
  const stamp=d=>date.format(new Date(d*86400000));
  const heading=make('div','albumHeading'),title=make('h3','',t('纪念册'));
  title.id='albumName';
  const count=make('span','albumCount');
  count.append(illustration('stamp'),t('全家见面印章')+' · '+book.stamps.length);
  heading.append(title,count);
  const shelf=make('div','albumBadges');
  for(const [id,label] of Object.entries(badges)){
    const b=awards.find(v=>v.id===id);
    const tile=make('div','albumMedal'+(b?'':' albumFuture'));
    tile.append(illustration(id),make('strong','',t(label)),make('small','',b?stamp(b.day):t('尚未获得')));
    shelf.append(tile);
  }
  el.replaceChildren(heading,shelf);
}

export function openMailbox(api,companions,direct=false,latest=false){
  if(document.querySelector('#mailbox'))return;
  const {t,lang}=window.qpetI18n;
  const dialog=make('dialog','mailbox'),header=make('div','mail-top');
  dialog.id='mailbox';dialog.translate=false;dialog.setAttribute('aria-label',t('收件箱'));
  const back=make('button','mail-back'),close=make('button','mail-close');
  back.innerHTML=glyph('chevron-left');close.innerHTML=glyph('x');
  back.title=t('返回');close.title=t('关闭');
  back.setAttribute('aria-label',back.title);close.setAttribute('aria-label',close.title);
  header.append(back,make('strong','',t('收件箱')),close);
  const page=make('div','mail-page'),status=make('p','mail-status');
  status.setAttribute('role','status');dialog.append(header,page,status);
  document.body.append(dialog);
  let selected,busy=false,offset=0,rows=[];
  const key=m=>m.adventure?'homecoming':m.mailId?'m'+m.mailId:'p'+m.day+m.breed;
  const label=m=>m.adventure?t('今天我们有家了'):m.mailId?t('爪印回信'):t(items[m.item]);
  const author=m=>companions[m.to||m.breed]?.name||t(window.QPetCatalog?.byId?.[m.to||m.breed]?.name||'附近的伙伴');
  const stamp=m=>new Date(m.at).toLocaleDateString(lang,{month:'short',day:'numeric',year:'numeric'});
  function portrait(m){
    const img=make('img');img.alt='';img.width=48;img.height=48;
    img.src='./portraits/'+(m.to||m.breed)+'.webp';return img;
  }
  function list(){
    back.hidden=true;selected=null;page.replaceChildren();status.textContent='';
    if(!rows.length)page.append(illustration('letter'),make('p','mail-empty',t('今天还没有来信')));
    for(const m of rows){
      const b=make('button','mail-row'),who=make('span'),flags=make('small');
      who.append(make('strong','',author(m)),make('small','',label(m)));
      if(m.kept)flags.innerHTML=glyph('star');
      flags.append(make('time','',stamp(m)));
      if(!m.claimed)flags.append(make('b','',t('待领取')));
      b.classList.toggle('unread',!m.read);
      b.append(portrait(m),who,flags);
      b.onclick=()=>{
        if(busy)return;
        offset=page.scrollTop;selected=key(m);
        if(!m.read)return update(m,'read');
        detail(m);
      };
      page.append(b);
    }
    page.scrollTop=offset;
  }
  function detail(m){
    back.hidden=false;
    const note=make('article','mail-note');
    const heading=make('div','mail-author');
    heading.append(portrait(m),make('strong','',author(m)),make('time','',stamp(m)));
    if(m.adventure){
      note.classList.add('first-letter');
      note.append(make('strong','first-stamp',t('今天我们有家了')));
    }
    const body=m.adventure&&m.text&&m.lang===lang?m.text:m.adventure?t('从第一粒种子到第一顿亲手做的饭，我都记得。以后每次回家，我都会给你留个位置。'):m.mailId?t(m.guest?'野餐真开心，下次再一起吃吧！':'谢谢你的心意，给你留了一份小礼物。'):
      m.text&&m.lang===lang?m.text:[t(events[m.event]),t(voices[m.voice])].join(/^zh|^ja/.test(lang)?'':' ');
    note.append(heading,make('p','',body));
    const pin=make('button','mail-pin',t(m.kept?'已收藏':'珍藏'));
    pin.insertAdjacentHTML('afterbegin',glyph('star'));pin.setAttribute('aria-pressed',String(m.kept));
    pin.onclick=()=>update(m,'keep');
    if(m.item!=='letter'){
      const gift=make('div','mail-gift');
      const where=make('span');
      if(m.mailId){
        where.append(make('small','',t(m.mealName)+' ×'+m.qty+' →'),make('b','',t(m.giftName)+' ×1'));
      }else{
        gift.append(illustration(m.item,paper[m.season]));
        where.append(make('b','',t(items[m.item])));
      }
      gift.append(where);
      if(!m.claimed){
        const take=make('button','mail-claim',t('领取'));take.onclick=()=>update(m,'claim');
        gift.append(take);
      }else gift.append(make('small','',t(m.mailId?'已放进背包':'已收好 · 纪念品')));
      note.append(gift);
    }
    note.append(pin);page.replaceChildren(note);page.scrollTop=0;
  }
  async function update(m,op){
    if(busy)return;
    busy=true;page.inert=true;status.textContent='';
    try{
      const result=await api.inbox(m?{op,adventure:m.adventure,breed:m.breed,day:m.day,mailId:m.mailId,at:m.at,to:m.to,kept:!m.kept}:undefined);
      if(!dialog.open)return;
      if(!result)throw Error();
      rows=result.messages;
      if(latest&&!m){
        latest=false;
        const fresh=rows.filter(x=>x.read===false||x.claimed===false);
        if(fresh.length===1){
          selected=key(fresh[0]);
          if(!fresh[0].read){busy=false;return await update(fresh[0],'read');}
        }
      }
      const open=rows.find(r=>key(r)===selected);
      if(open)detail(open);else list();
      if(result.result==='full')status.textContent=t('背包装满了');
      else if(!['ok','claimed'].includes(result.result))status.textContent=t('保存失败');
    }catch{status.textContent=t('保存失败');}
    finally{busy=false;page.inert=false;}
  }
  back.onclick=list;close.onclick=()=>dialog.close();
  dialog.oncancel=e=>{e.preventDefault();if(selected)list();else dialog.close();};
  dialog.onclose=()=>{dialog.remove();if(direct)api.closeSettings();};
  dialog.showModal();update();
}
