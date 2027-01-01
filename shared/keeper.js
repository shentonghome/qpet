// One progress record per home. No currency, streak reset or pet-specific multiplier.
// The saved order is independent of the currently active companion. Indices are
// zero-based in the save and are never recycled, even after changing devices.
(function(root,factory) {
  if (typeof module==='object' && module.exports) module.exports=factory(require('./catalog'));
  else root.QPetKeeper=factory(root.QPetCatalog);
})(typeof self!=='undefined'?self:this,function(catalog) {
  'use strict';
  const total=catalog.breeds.length;
  const initial=Math.min(3,total);
  const maxLevel=1+2*(total-initial);
  const capacity=level=>Math.min(total,initial+Math.floor((level-1)/2));
  const unlockLevel=count=>1+Math.max(0,count-initial)*2;
  const known=id=>typeof id==='string' && Object.hasOwn(catalog.byId,id);
  const thresholds=[0];
  for(let i=0;i<maxLevel-1;i++)
    thresholds.push(thresholds[i]+24+4*i+Math.floor(i*i/12));
  const levelAt=points=>{
    let level=1;
    while(level<maxLevel && points>=10*thresholds[level])level++;
    return level;
  };
  const dayKey=now=>{
    const d=new Date(now);
    return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
  };
  const dayGift=days=>days>=30?15:days>=14?12:days>=7?10:8;
  const groups={
    feed:[9,30], water:[6,15], bathe:[8,60], heal:[10,60], scoop:[6,8],
    play:[6,5], together:[5,10], handshake:[4,3], blanket:[4,15], chat:[3,1],
    trick:[2,1], touch:[1,0.25]
  };
  const types={
    pet:'touch',pat:'touch',nuzzle:'touch',rub:'touch',nose_touch:'touch',
    shake_hands:'handshake',highfive:'handshake',uncover:'touch',
    tease:'play',pom:'play',bat_ball:'play',duck:'play',hide_box:'play',yarn:'play'
  };
  const group=id=>Object.hasOwn(types,id)?types[id]:Object.hasOwn(groups,id)?id:'trick';
  function today(day=0) {
    return {day,earned:0,counts:{},last:{},gift:0};
  }
  const unsigned=n=>Number.isSafeInteger(n)&&n>=0;
  const record=v=>!!v && typeof v==='object'&&!Array.isArray(v);
  // The album uses the owner's local civil day. The room's clock only chooses
  // the colour of a leaf, never a payment date or a delivery deadline.
  const badges=['retrieve','fish','month'];
  const events=['retrieve','fish','feed','play','touch','together','handshake','water'];
  const items=['leaf','stone','letter'];
  const seasons=['spring','summer','autumn','winter'];
  const voices=['clingy','tsundere','glutton','mischievous','goofy','lively','lazy'];
  const languages=['zh-CN','en-US','ja-JP','ko-KR','es-ES','fr-FR'];
  const validDay=d=>unsigned(d)&&d>0&&d<1000000;
  const list=a=>Array.isArray(a)?a:[];
  const letterText=v=>typeof v==='string'&&v.length<=160&&v.trim().length>=2&&
    !/[\u0000-\u001f<>\u202a-\u202e\u2066-\u2069{}]|https?:|www\.|@|\d{5}/iu.test(v)?v.trim():'';
  function album(raw,slots){
    const good=r=>known(r?.breed)&&slots.includes(r.breed);
    const book={stamps:[],badges:[],gifts:[],pending:[]};
    for(const r of list(raw?.stamps).slice(-36500)){
      if(good(r)&&validDay(r.day)&&r.day>(book.stamps.at(-1)?.day||0))
        book.stamps.push({day:r.day,breed:r.breed});
    }
    for(const r of list(raw?.badges).slice(0,total*badges.length)){
      if(good(r)&&badges.includes(r.id)&&validDay(r.day)&&!hasBadge(book,r.breed,r.id))
        book.badges.push({day:r.day,breed:r.breed,id:r.id});
    }
    function entry(r){
      if(!good(r)||!events.includes(r.event)||!items.includes(r.item)||!seasons.includes(r.season)||
          !voices.includes(r.voice)||!unsigned(r.at)||r.at>8640000000000000)return null;
      const {breed,event,item,season,voice,at}=r;
      const text=item==='letter'&&languages.includes(r.lang)&&letterText(r.text);
      return {breed,event,item,season,voice,at,...text?{text,lang:r.lang}:{}};
    }
    for(const r of list(raw?.gifts)){
      const clean=entry(r);
      if(clean&&validDay(r.day)&&r.day>(book.gifts.at(-1)?.day||0))
        book.gifts.push({...clean,day:r.day,kept:r.kept===true,read:r.read!==false,claimed:r.claimed!==false});
    }
    for(const r of list(raw?.pending).slice(0,total)){
      const clean=entry(r);
      if(clean&&!book.pending.some(g=>g.breed===r.breed))book.pending.push(clean);
    }
    return book;
  }
  const hasBadge=(book,breed,id)=>book.badges.some(b=>b.breed===breed&&b.id===id);
  function badge(h,s,id,now){
    const breed=s?.pet?.breed,day=dayKey(now);
    if(!known(breed)||!h?.slots.includes(breed)||!badges.includes(id)||!validDay(day)||
       hasBadge(h.album,breed,id))return false;
    h.album.badges.push({breed,id,day});
    return true;
  }
  function meet(h,s,now=Date.now()){
    const breed=s?.pet?.breed,day=dayKey(now);
    if(!known(breed)||!h?.slots.includes(breed)||!validDay(day))return false;
    const stamps=h.album.stamps;
    let changed=s.life?.daysTogether>=30&&badge(h,s,'month',now);
    if(day>(stamps.at(-1)?.day||0)){
      stamps.push({day,breed});
      changed=true;
    }
    return changed;
  }
  // Candidates are only created by an accepted interaction or a confirmed
  // arrival. They are invisible to the journal and cannot be pinned yet.
  function offer(h,s,event,now,season,enabled=true,random=Math.random){
    const breed=s?.pet?.breed,day=dayKey(now);
    if(!known(breed)||!h?.slots.includes(breed)||!events.includes(event)||!validDay(day)||
       !seasons.includes(season)||s.sick||s.sleeping)return false;
    const first=['retrieve','fish'].includes(event)&&badge(h,s,event,now);
    const {gifts,pending}=h.album;
    if(!enabled||day<=(gifts.at(-1)?.day||0)+1||pending.some(p=>p.breed===breed)||
       !first&&random()>.13)return first;
    const voice=voices.includes(s.pet.personality)?s.pet.personality:catalog.byId[breed].temper;
    const choices=[...items,...(season==='spring'||season==='autumn'?['leaf','leaf']:season==='summer'?['stone']:['letter']),
      ['clingy','lazy','tsundere'].includes(voice)?'letter':'stone',
      event==='fish'||event==='retrieve'?'stone':event==='touch'?'letter':'leaf'];
    const item=choices[Math.floor(random()*choices.length)]||'letter';
    pending.push({breed,event,item,voice,season,at:now});
    return true;
  }
  function ready(h,s,now,enabled){
    if(!enabled||!h?.album||s?.sick||s?.sleeping||s?.doze||s?.waking||s?.preferences?.quiet||
       dayKey(now)<=(h.album.gifts.at(-1)?.day||0)+1)return;
    return h.album.pending.find(p=>p.breed===s?.pet?.breed&&p.at<=now);
  }
  function deliver(h,s,now,enabled,save){
    const p=ready(h,s,now,enabled);
    if(!p||now-p.at<18000||now-s.lastOwnerAt<5500)return null;
    const before=h.album,day=dayKey(now);
    const gift={...p,day,kept:false,read:false,claimed:p.item==='letter'};
    const gifts=before.gifts;
    h.album={...before,gifts:[...gifts,gift],pending:before.pending.filter(q=>q!==p)};
    if(save()===false){h.album=before;return null;}
    return gift.item;
  }
  function keep(h,edit,save){
    const gift=h?.album?.gifts.find(g=>g.breed===edit?.breed&&g.day===edit?.day);
    if(!gift)return false;
    const was={...gift};
    if(edit.op==='read')gift.read=true;
    else if(edit.op==='claim'&&gift.claimed===false)gift.claimed=true;
    else if((!edit.op||edit.op==='keep')&&typeof edit.kept==='boolean')gift.kept=edit.kept;
    else return false;
    try{if(save()!==false)return true;}catch{}
    Object.assign(gift,was);return false;
  }
  function inbox(h,garden,inventory,edit,save){
    const mail=inventory?.sharing?.letters||[],keeps=[...(h?.album?.gifts||[])];
    const letter=h?.adventure?.letter;
    if(letter)keeps.push({...letter,item:'letter',adventure:true,claimed:true});
    const count=()=>keeps.filter(m=>m.read===false||m.claimed===false).length+
      mail.filter(m=>m.read===false||m.claimed===false).length;
    if(edit?.op==='count')return {count:count()};
    let result='ok';
    if(edit?.adventure){
      if(!letter||edit.at!==letter.at||!['read','keep'].includes(edit.op))result='failed';
      else{
        const field=edit.op==='read'?'read':'kept',was=letter[field];
        letter[field]=field==='read'||edit.kept===true;
        try{if(save()===false)result='failed';}catch{result='failed';}
        if(result==='failed')letter[field]=was;
        keeps.at(-1)[field]=letter[field];
      }
    }else if(edit)result=edit.mailId?garden.editLetter(inventory,edit,save):keep(h,edit,save)?'ok':'failed';
    const rows=mail.map(l=>({...l,mealName:garden.recipe(l.id)?.name,
      giftName:garden.supplies.find(s=>s.id===l.gift)?.name}));
    return {result,count:count(),messages:[...keeps.map(r=>({...r})),...rows].sort((a,b)=>b.at-a.at)};
  }
  function journal(h){
    const {stamps,badges,gifts}=h.album;
    return JSON.parse(JSON.stringify({stamps,badges,gifts}));
  }
  // A letter can use one normally scheduled awake turn. The only input to
  // that turn consists of catalogue data and enums, never the usual prompt,
  // private memories, nicknames, locations, or conversation history.
  const attempted=new WeakSet();
  function letterTurn(h,s,now,prefs){
    const first=h?.adventure?.letter;
    if(first&&!first.read&&!first.text&&first.breed===s?.pet?.breed&&prefs?.souvenirs&&
        languages.includes(prefs.language)&&!s.sleeping&&!s.sick&&!s.preferences?.quiet&&!attempted.has(first)){
      attempted.add(first);
      const lang=prefs.language;
      return {p:first,first:true,lang,messages:[
        {role:'system',content:'Write a warm little first-person note as this pet to its human. We planted a seed, harvested a crop and shared our first homemade meal. One sentence under 110 characters. No other events, names, gifts, dates, requests, commands or rewards. Return only JSON {"note":"..."}.'},
        {role:'user',content:JSON.stringify({language:lang,breed:first.breed,voice:catalog.byId[first.breed].temper})}
      ]};
    }
    const p=ready(h,s,now,prefs?.souvenirs);
    if(!p||p.item!=='letter'||p.text||attempted.has(p)||!languages.includes(prefs.language))return;
    attempted.add(p);
    const {breed,season,voice,event}=p;
    const lang=prefs.language;
    const messages=[{role:'system',content:'Write a tiny warm note in the first person as this pet to their human, recalling just this shared moment. fish means we watched the aquarium, retrieve means I brought back a toy. One sentence under 110 characters. No names, gifts, instructions, requests, dates, rewards or other events. Reply only with JSON {"note":"..."}.'},
      {role:'user',content:JSON.stringify({species:catalog.byId[breed].species,breed,season,voice,event,language:lang})}];
    return {p,lang,messages};
  }
  function finishLetter(h,s,now,prefs,turn,content){
    if(!turn||turn.lang!==prefs?.language||turn.p?.text)return false;
    if(turn.first){
      if(!prefs.souvenirs||!turn.p||turn.p!==h?.adventure?.letter||turn.p.read||turn.p.breed!==s?.pet?.breed)return false;
    }else if(turn.p!==ready(h,s,now,prefs?.souvenirs))return false;
    let text;
    try{text=letterText(JSON.parse(content).note);}catch{return false;}
    if(!text)return false;
    Object.assign(turn.p,{text,lang:turn.lang});
    return true;
  }
  function check(raw,owned) {
    // Pre-slot homes had no ledger. An unknown format must not silently turn
    // into a new Lv.1 or replace anybody on a future-version save.
    if(raw===undefined)return;
    if(raw?.version>1)throw Object.assign(Error('请升级 QPet 后再打开这个小窝。'),{code:'NEWER'});
    const fail=()=>{throw Error('卡槽与伙伴记录不一致，请检查存档备份。');};
    if(raw?.version!==1||!unsigned(raw.xp10)||!unsigned(raw.days)||!Array.isArray(raw.slots)||
       raw.slots.length>capacity(levelAt(raw.xp10))||!record(raw.today))fail();
    const ids=raw.slots.filter(id=>id!==null);
    if(!ids.length||ids.length!==owned.length||new Set(ids).size!==ids.length||
       !ids.every(id=>known(id)&&owned.includes(id)))fail();
    const t=raw.today;
    if(!Number.isSafeInteger(t.day)||!unsigned(t.earned)||t.earned>raw.xp10||
       !unsigned(t.gift)||!record(t.counts)||!record(t.last))fail();
    for(const map of [t.counts,t.last])
      for(const [key,v] of Object.entries(map))if(!Object.hasOwn(groups,key)||!unsigned(v))fail();
  }
  function open(raw,state,companions={}) {
    const pets=[state,...Object.values(companions).map(slot=>slot.petState)];
    const owned=pets.map(s=>s.pet.breed);
    check(raw,owned);
    if(raw!==undefined){
      const {version,slots,xp10,days,today:t}=raw;
      const ledger={version,slots:slots.slice(),xp10,days,today:{...t,counts:{...t.counts},last:{...t.last}},album:album(raw.album,slots)};
      if(raw.intro)ledger.intro=lessons.filter(step=>Array.isArray(raw.intro)&&raw.intro.includes(step));
      if(record(raw.adventure)){
        const {at,letter}=raw.adventure;
        const valid=v=>unsigned(v)&&v>0&&v<8640000000000000;
        ledger.adventure={at:Object.fromEntries(lessons.filter(k=>valid(at?.[k])).map(k=>[k,at[k]]))};
        if(valid(letter?.at)&&known(letter.breed)&&slots.includes(letter.breed))
          ledger.adventure.letter={at:letter.at,breed:letter.breed,kept:letter.kept===true,read:letter.read===true,
            ...languages.includes(letter.lang)&&letterText(letter.text)?{lang:letter.lang,text:letterText(letter.text)}:{}};
      }
      expand(ledger);
      return ledger;
    }
    if(!owned.every(known) || new Set(owned).size!==owned.length)throw Error('请检查伙伴记录');
    // Keep every pre-0.6 adoption and its identity, including full collections.
    // Credit the longest shared history once, never sum overlapping calendars.
    const slots=pets.slice().sort((a,b)=>(a.life?.met||0)-(b.life?.met||0)).map(p=>p.pet.breed);
    const days=Math.max(0,...pets.map(p=>Math.min(36500,Math.max(0,Math.floor(Number(p.life?.daysTogether)||1)-1))));
    const xp10=10*Math.max(thresholds[unlockLevel(slots.length)-1],days*8);
    const ledger={version:1,xp10,slots,days,today:today(),album:album(null,slots)};
    expand(ledger);
    return ledger;
  }
  function expand(h) {
    const cap=capacity(levelAt(h.xp10));
    while(h.slots.length<cap)h.slots.push(null);
  }
  function reserve(h,info) {
    const {slot,breed,confirmed}=info||{};
    if(confirmed!==true || !Number.isInteger(slot)|| slot<0||slot>=capacity(levelAt(h.xp10))||
       h.slots[slot]!==null||!known(breed)||h.slots.includes(breed))return null;
    // The caller commits the new pet and the updated ledger in one save.
    const slots=h.slots.slice();
    slots[slot]=breed;
    return {...h,slots};
  }
  // Tutorial control flags may be cleared for replay. Action receipts and the
  // keepsake belong to the household, never to a transient play-through.
  const flags=['end','skipAll','parcelSeen','nookMeet','nookTouch','nookUI','link','estateUI',
    'tour','tourSeed','tourFlower','tourRiver','tourHome','farmUI','bagUI','fishingUI','buildUI','folded'];
  const lessons=['begin','pet','pat','menu','care','chat','estate','seed','flower','river','harvest',
    'craft','meal','place','arrange','fish','vase',...flags];
  function learn(h,step,save,breed=h?.slots?.[0],now=Date.now()){
    if(!h||typeof step!=='string')return false;
    const unset=step.startsWith('-'),id=unset?step.slice(1):step;
    if(unset?!flags.includes(id):step!=='resume'&&!lessons.includes(id))return false;
    const before=h.intro,previous=h.adventure;
    if(unset?!before?.includes(id):before?.includes(id))return true;
    const intro=new Set(before||[]);
    if(unset)intro.delete(id);
    else if(step==='resume'){intro.add('begin');intro.delete('end');intro.delete('skipAll');}
    else intro.add(id);
    h.intro=[...intro];
    const at={...previous?.at};
    if(!unset&&step!=='resume'&&!at[id])at[id]=now;
    h.adventure={...previous,at};
    if(!previous?.letter&&['estate','seed','harvest','craft','meal'].every(k=>intro.has(k))&&
        known(breed)&&h.slots.includes(breed)){
      h.adventure.letter={breed,at:now,read:false,kept:false};
    }
    try{if(save()!==false)return true;}catch{}
    if(before)h.intro=before;else delete h.intro;
    if(previous)h.adventure=previous;else delete h.adventure;
    return false;
  }
  function summary(h,now=Date.now()) {
    const level=levelAt(h.xp10),cap=capacity(level),base=thresholds[level-1];
    const next=level===maxLevel?null:thresholds[level];
    const nextSlot=cap<total?unlockLevel(cap+1):null;
    const t=dayKey(now)>h.today.day?today():h.today;
    return { level,maxLevel,intro:h.intro?.slice(),journey:{...h.adventure?.at},memento:h.adventure?.letter?.at,xp:h.xp10/10,base,next,
      slots:h.slots.slice(),total,used:h.slots.filter(Boolean).length,
      examples:['feed','water','play','chat','touch'].map(id=>groups[id][0]),
      nextSlot,goal:nextSlot?thresholds[nextSlot-1]:null,days:h.days,
      earned:t.earned/10,diversity:Math.min(3,Object.keys(t.counts).length),
      bonus:t.gift||dayGift(h.days+1),collected:!!t.gift,
      milestones:thresholds.map((at,i)=>({level:i+1,at,slots:capacity(i+1)})).filter(row=>row.level%2===1)
    };
  }
  function reward(h,id,now=Date.now()) {
    if(!h||!id||!unsigned(now))return null;
    const key=group(id),[base,minutes]=groups[key];
    const previousLevel=levelAt(h.xp10),day=dayKey(now);
    if(day>h.today.day)h.today=today(day);
    const t=h.today;
    let gift=0;
    if(!t.gift)gift=t.gift=dayGift(++h.days);
    const count=t.counts[key]||0, elapsed=now-(t.last[key]??-1e12);
    // Tenths keep even tiny accepted gestures meaningful. Limits are shared
    // across the roster so swapping pets cannot restart the reward curve.
    const frequent=elapsed<minutes*60000;
    const quality=frequent?(elapsed<3000?.06:.26):count<3?1:count<6?.62:.34;
    const daily=t.earned>=800?.2:t.earned>=540?.55:1;
    const points=Math.max(1,Math.round(base*10*quality*daily));
    t.counts[key]=count+1;
    t.last[key]=now;
    const variety=count===0 && Object.keys(t.counts).length===3?4:0;
    const gain=points+10*(gift+variety);
    h.xp10+=gain;
    t.earned+=gain;
    expand(h);
    const level=levelAt(h.xp10);
    return {key,gain:gain/10,gift,variety,level,up:level>previousLevel,
      unlocked:capacity(level)>capacity(previousLevel),progress:summary(h,now)};
  }
  function interaction(id,res) {
    if(!res?.ok||res.changed===false||res.over||res.refused||['dislike','dodge'].includes(res.touch?.style))return null;
    if(['highfive','handshake'].includes(res.touch?.style))return 'handshake';
    if(id==='blanket' && res.covered===false)return 'uncover';
    return id;
  }
  function chat(request,result) {
    // A spoken command is one interaction. A free conversation earns chat
    // credit regardless of how many gestures an offline or remote plan adds.
    if(!result)return 'chat';
    if(result.changed===false)return null;
    if(result.touch||request==='pet'||request==='pat')return interaction(request==='pat'?'pat':'pet',result);
    if(request==='purr')return result.cue?'touch':null;
    if(!result.action && request)return null;
    return request==='scoop'?'scoop':result.action||'chat';
  }
  return {open,check,summary,learn,reserve,reward,interaction,chat,levelAt,thresholds:Object.freeze(thresholds),
    initial,capacity,maxLevel,dayKey,meet,offer,deliver,keep,journal,inbox,letterTurn,finishLetter};
});
