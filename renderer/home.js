import { adoptionSheet } from './adoption.js';
import { catalog } from './catalog.js';

const $=id=>document.getElementById(id);
const fmt=n=>Math.round(n*10)/10;
const portrait=id=>'./portraits/'+id+'.webp';

function showRank(p) {
  const bar=$('keeperBar'),step=fmt(p.next-p.base),value=fmt(p.xp-p.base);
  $('keeperLevel').textContent='陪伴者 Lv.'+p.level;
  $('keeperXP').textContent=p.next?value+' / '+step+' 经验':'满级 · '+p.xp+' 经验';
  bar.max=p.next?step:1;
  bar.value=p.next?value:1;
  $('keeperNext').textContent=p.nextSlot?
    'Lv.'+p.nextSlot+' 解锁第 '+(p.slots.length+1)+' 个卡槽':'已解锁全部卡槽';
  $('slotCount').textContent='已领养 '+p.used+' / '+p.slots.length;
}

function showDetails(p) {
  $('keeperTotal').textContent='Lv.'+p.level+' · 累计 '+p.xp+' 经验 · 今日 +'+p.earned;
  $('dayCount').textContent='累计相伴 '+p.days+' 天';
  $('todayGift').textContent=(p.collected?'已领取':'首次互动')+' +'+p.bonus;
  $('todayTypes').textContent=p.diversity===3?'已领取 +4':'已互动 '+p.diversity+' / 3';
  $('xpExamples').replaceChildren(...['喂食','喝水','玩耍','聊天','摸摸'].map((name,i)=>{
    const li=document.createElement('li');
    li.textContent=name+' +'+p.examples[i];
    return li;
  }));
  $('unlockList').replaceChildren(...p.milestones.map(row=>{
    const li=document.createElement('li');
    const reached=p.level>=row.level,next=row.level===p.nextSlot;
    li.classList.toggle('reached',reached);
    if(next)li.setAttribute('aria-current','step');
    const level=document.createElement('b'),mark=document.createElement('span');
    level.textContent='Lv.'+row.level;
    mark.textContent=reached?'已解锁':next?'还差 '+fmt(row.at-p.xp)+' 经验':'累计 '+row.at+' 经验';
    li.append(level,row.slots+' 个卡槽',mark);
    return li;
  }));
}

// Slots retain their actual indices, including a skipped empty slot. The
// catalog only lives inside the picker and has no path to change an occupant.
export function setupHome({select,adopt}) {
  const confirm=adoptionSheet(),grid=$('breedGrid'),picker=$('slotPicker');
  const details=$('keeperDetails'),tiles=$('candidates'),input=$('slotName'),submit=$('pickAdopt');
  const filters=[...picker.querySelectorAll('[data-kind]')];
  const names=new Map();
  let progress,slot,choice;
  for(const btn of document.querySelectorAll('[data-dismiss]'))btn.onclick=()=>btn.closest('dialog').close();
  $('keeperCard').onclick=()=>{
    showDetails(progress);
    details.showModal();
    details.scrollTop=0;
  };

  function choose(b) {
    if(choice)names.set(choice.id,input.value);
    choice=b;
    for(const tile of tiles.children)tile.setAttribute('aria-pressed',String(tile.dataset.id===b?.id));
    $('pickStory').textContent=b?b.name+' · '+b.desc:'点一下头像，了解它的性格。';
    input.disabled=submit.disabled=!b;
    input.placeholder=b?.nick||'给它起个名字';
    input.value=b?names.get(b.id)??qpetI18n.t(b.nick):'';
  }
  function filter(kind) {
    for(const btn of filters)btn.setAttribute('aria-pressed',String(btn.dataset.kind===kind));
    for(const tile of tiles.children)tile.hidden=kind!=='all'&&tile.dataset.kind!==kind;
    if(kind!=='all' && choice?.species!==kind)choose(null);
    tiles.scrollTop=0;
  }
  for(const btn of filters)btn.onclick=()=>filter(btn.dataset.kind);
  input.onfocus=()=>input.select();
  function invite(index) {
    if(progress.slots[index]!==null||picker.open)return;
    slot=index;
    $('pickerTitle').textContent='卡槽 '+(index+1)+' · 认识新伙伴';
    $('pickerRule').textContent='已用 '+progress.used+' / '+progress.slots.length+' 个卡槽。每种伙伴只能领养一次，领养后不能替换或删除。';
    const candidates=catalog.breeds.filter(b=>!progress.slots.includes(b.id));
    tiles.replaceChildren(...candidates.map(b=>{
      const btn=document.createElement('button');
      btn.type='button';
      btn.dataset.id=b.id;
      btn.dataset.kind=b.species;
      const img=new Image(),name=document.createElement('b'),trait=document.createElement('small');
      img.src=portrait(b.id);
      img.alt='';
      name.textContent=b.name;
      trait.textContent=b.desc.split(' · ')[0];
      btn.append(img,name,trait);
      btn.onclick=()=>choose(b);
      return btn;
    }));
    for(const btn of filters)btn.hidden=btn.dataset.kind!=='all'&&!candidates.some(b=>b.species===btn.dataset.kind);
    choose(null);
    filter('all');
    picker.showModal();
    picker.scrollTop=0;
  }
  $('slotForm').onsubmit=e=>{
    e.preventDefault();
    if(!choice || progress.slots[slot]!==null || !picker.open)return;
    confirm({breed:choice,name:input.value.trim()||qpetI18n.t(choice.nick),slot,used:progress.used,capacity:progress.slots.length},
      async info=>{
        if(!await adopt(info))return false;
        names.delete(info.breed);
        choice=null;
        picker.close();
        return true;
      });
  };
  function rank(p) {
    progress=p;
    showRank(p);
    if(details.open)showDetails(p);
  }
  function render(p,selected,nameFor) {
    rank(p);
    grid.replaceChildren(...p.slots.map((id,i)=>{
      const btn=document.createElement('button');
      btn.type='button';
      btn.dataset.slot=String(i);
      if(!id) {
        btn.className='new-slot';
        btn.setAttribute('aria-label','卡槽 '+(i+1)+'，领养新伙伴');
        btn.setAttribute('aria-haspopup','dialog');
        btn.innerHTML='<span aria-hidden="true">+</span><b>领养伙伴</b><small>卡槽 '+(i+1)+'</small>';
        btn.onclick=()=>invite(i);
      } else {
        const b=catalog.byId[id];
        btn.className='breed-btn';
        btn.dataset.id=id;
        btn.title='卡槽 '+(i+1)+' · '+b.desc;
        const img=new Image(),name=document.createElement('b'),breed=document.createElement('small');
        img.src=portrait(id);
        img.alt='';
        name.translate=false;
        name.textContent=nameFor(id);
        breed.textContent=b.name;
        btn.append(img,name,breed);
        btn.classList.toggle('active',id===selected);
        btn.setAttribute('aria-pressed',String(id===selected));
        btn.onclick=()=>{
          if(btn.classList.contains('active'))return;
          select(id);
          for(const tile of grid.querySelectorAll('.breed-btn')){
            tile.classList.toggle('active',tile===btn);
            tile.setAttribute('aria-pressed',String(tile===btn));
          }
        };
      }
      return btn;
    }));
    grid.classList.toggle('many',p.slots.length>=7);
  }
  return {rank,render};
}
