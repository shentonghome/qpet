// Only this settings view reads stored notes. Never treat a private note as
// a translation key or merge it into the companion's memory or model context.
import './locales/souvenirs.js';

const badges={retrieve:'第一次衔回',fish:'第一次一起看鱼',month:'相伴三十天'};
const items={leaf:'风里的叶子',stone:'圆圆的小石头',letter:'给你的短笺'};
const lines={stone:'给你的小石头，收在日记里啦。',letter:'我在日记里留了张短笺。',leaf:'给你一片叶子，夹在日记里啦。'};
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
  for(const row of book.gifts)note(row,lines[row.item]);
  return [...pages.values()].sort((a,b)=>a.day-b.day);
}
let chosen,signature;
export function showAlbum(book,breed,onKeep){
  const el=document.querySelector('#petAlbum');
  el.hidden=!book;
  if(!book){signature=null;return;}
  const {lang,t}=window.qpetI18n;
  const only=row=>row.breed===breed;
  const awards=book.badges.filter(only),gifts=book.gifts.filter(only).reverse();
  const cache=JSON.stringify([lang,breed,awards,gifts,book.stamps.length]);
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
  if(!gifts.length){
    el.append(make('p','albumHint',t('收到的叶子、石头和短笺会留在这里。')));
    return;
  }
  const pane=make('div','albumPaper'),line=make('div','albumActions'),prev=make('button','','‹'),next=make('button','','›');
  const label=make('span'),pin=make('button','albumKeep');
  prev.setAttribute('aria-label',t('上一份礼物'));next.setAttribute('aria-label',t('下一份礼物'));
  pane.setAttribute('aria-live','polite');
  line.append(prev,label,next,pin);
  el.append(pane,line,make('p','albumHint',t('每位伙伴保留最近三份未收藏的礼物，收藏的会一直留着。')));
  function open(index){
    const g=gifts[index];chosen=g.day;
    label.textContent=(index+1)+' / '+gifts.length;
    prev.disabled=index===0;next.disabled=index===gifts.length-1;
    prev.onclick=()=>open(index-1);next.onclick=()=>open(index+1);
    const note=make('div','albumNote');
    const line=g.text&&g.lang===lang?g.text:[t(events[g.event]),t(voices[g.voice])].join(/^zh|^ja/.test(lang)?'':' ');
    const name=make('strong','',t(items[g.item]));
    note.append(name,make('small','',t(season[g.season])+' · '+stamp(g.day)),make('p','',line));
    pane.replaceChildren(illustration(g.item,paper[g.season]),note);
    pin.setAttribute('aria-pressed',String(g.kept));
    pin.textContent=(g.kept?'★ ':'☆ ')+t(g.kept?'已收藏':'收藏礼物');
    pin.onclick=async()=>{
      pin.disabled=true;
      try{await onKeep({breed,day:g.day,kept:!g.kept});}
      finally{pin.disabled=false;}
      if(document.querySelector('#petAlbum .albumKeep')!==pin)
        document.querySelector('#petAlbum .albumKeep')?.focus({preventScroll:true});
    };
  }
  const index=gifts.findIndex(g=>g.day===chosen);
  open(index<0?0:index);
}
