// Optional, transport-independent transfer of a whole household. This module
// never persists a result, requests a permission or contacts a remote service.
(function(root, factory) {
  if (typeof module==='object' && module.exports)
    module.exports=factory(require('node:crypto').webcrypto,require('./archive'),require('./localSession'));
  else root.QPetSaveSync=factory(root.crypto,root.QPetArchive,root.QPetLocal);
})(globalThis,function(crypto,archive,local) {
  'use strict';
  const format='qpet.sync.1', limit=4*1024*1024;
  const encoder=new TextEncoder();
  const copy=x=>JSON.parse(JSON.stringify(x));
  const hex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
  const pick=(obj,names)=>Object.fromEntries(names.filter(k=>Object.hasOwn(obj,k)).map(k=>[k,obj[k]]));
  const natural=x=>Number.isSafeInteger(x)&&x>=0;
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const canonical=x=>JSON.stringify(x,(_,v)=>object(v)?pick(v,Object.keys(v).sort()):v);
  const equal=(a,b)=>canonical(a)===canonical(b);
  const pets=doc=>[doc.state,...Object.values(doc.companions).map(slot=>slot.petState)];
  const byBreed=doc=>new Map(pets(doc).map(s=>[s.pet.breed,s]));
  function reject(code){throw Object.assign(new Error(code),{code});}
  function checked(fn) {
    try{return fn();}
    catch(e){
      if(['INCOMPATIBLE','CORRUPT'].includes(e?.code))throw e;
      reject(e?.code==='NEWER'?'INCOMPATIBLE':'CORRUPT');
    }
  }
  function decode(doc){
    const json=JSON.stringify(doc);
    if(json.length>limit||encoder.encode(json).length>limit)reject('CORRUPT');
    return local.decodeBackup(json);
  }

  // Positive lists are deliberate. New memories, chat metadata and device
  // settings must not become network data merely because an app adds a field.
  const care=['feed','water','bathe','heal','scoop','play','pet','highfive','chat',
    'sleep','wake','nose_touch','blanket','dance','nuzzle'];
  const stats=['fullness','hydration','energy','hygiene','health','boredom','mood','attachment'];
  function portablePet(s){
    const life=s.life;
    const firsts=Object.fromEntries(Object.entries(life.firsts).filter(([key,v])=>
      (care.includes(key)||/^(day\d+|year\d+|bond(好朋友|很信任你|默契搭档))$/.test(key))&&natural(v)));
    const daily=Object.fromEntries(Object.entries(pick(life.daily,care)).filter(([,v])=>natural(v)));
    return {
      version:2,pet:pick(s.pet,['name','breed']),outfit:s.outfit,stats:pick(s.stats,stats),
      life:{...pick(life,['met','birthday','birthYear','estimated','daysTogether','lastVisit',
          'bond','touches','lastCare','greeted','festivalDay']),firsts,daily},
      ...pick(s,['sleeping','sleepStyle','sleepSince','awakeSince','blanket','sick','lastTick','restMs',
        'lastMealAt','lastDrinkAt','lastBatheAt','lastPoopAt','lastScoopAt','poop',
        'totalInteractions','friends'])
    };
  }
  // Unlike a manual legacy import, sync must never invent missing pets,
  // replace a future garden with a fresh one or lose unfamiliar equipment.
  function portable(doc){
    return checked(()=>{
      if(doc?.version!==1||doc.keeper?.version!==1||doc.config?.habitat?.version!==1||
         doc.config?.garden?.version!==1||pets(doc).some(p=>p?.version!==2))reject('INCOMPATIBLE');
      const raw=archive.snapshot(doc,false), valid=decode(raw);
      if(!equal(valid.config.habitat,raw.config.habitat)||!equal(valid.config.garden,raw.config.garden)||
         !equal(valid.config.otherHabitat||null,raw.config.otherHabitat||null)||
         !equal(valid.keeper.slots,raw.keeper.slots))reject('CORRUPT');
      const validated=byBreed(valid);
      for(const s of pets(raw)){
        const p=validated.get(s.pet.breed);
        if(!equal(p.outfit,s.outfit)||p.pet.name!==s.pet.name||p.life.met!==s.life.met||s.life.met<=0||
           !natural(s.life.daysTogether)||!s.life.daysTogether||!natural(s.life.bond)||
           !natural(s.totalInteractions)||!natural(s.lastTick)||!equal(pick(s.stats,stats),pick(p.stats,stats)))
          reject('CORRUPT');
      }
      const k=valid.keeper;
      const first=k.adventure?.letter;
      const journey=k.adventure?{adventure:{at:{...k.adventure.at},
        ...first?{letter:pick(first,['at','breed','read','kept'])}:{}}}:{};
      return {version:1,config:pick(valid.config,['habitat','otherHabitat','household','garden']),
        keeper:{...pick(k,['version','slots','xp10','days','album','intro']),...journey,today:pick(k.today,['day','earned','counts','last','gift'])},
        state:portablePet(valid.state),companions:Object.fromEntries(Object.entries(valid.companions)
          .map(([id,v])=>[id,{pausedAt:v.pausedAt,petState:portablePet(v.petState)}]))};
    });
  }

  function successor(previous,next){
    const current=byBreed(next);
    for(const [slot,id] of previous.keeper.slots.entries()){
      if(!id)continue;
      if(!current.has(id))reject('MISSING_PET');
      if(next.keeper.slots[slot]!==id)reject('BINDING');
    }
    if(next.keeper.xp10<previous.keeper.xp10||next.keeper.days<previous.keeper.days)reject('ROLLBACK');
    const album=previous.keeper.album,newBook=next.keeper.album;
    if(album){
      const stamps=new Map(newBook?.stamps.map(v=>[v.day,v.breed]));
      if(album.stamps.some(v=>stamps.get(v.day)!==v.breed)||
         album.badges.some(b=>!newBook?.badges.some(v=>v.breed===b.breed&&v.id===b.id&&v.day===b.day))||
         (album.gifts.at(-1)?.day||0)>(newBook?.gifts.at(-1)?.day||0))reject('ROLLBACK');
    }
    for(const s of pets(previous)){
      const p=current.get(s.pet.breed);
      if(s.life.met!==p.life.met)reject('BINDING');
      if(p.life.daysTogether<s.life.daysTogether||p.life.bond<s.life.bond||
         p.totalInteractions<s.totalInteractions||p.lastTick<s.lastTick)reject('ROLLBACK');
    }
    // Crafted wearables and furniture are permanent. Food and raw material
    // counts legitimately decrease when used.
    for(const key of ['wreath','hammock','blossom','pomBall','snowMat','pressedFrame','pumpkinLamp','berryMat','strawNest','starVase'])
      if((next.config.garden.stock[key]||0)<(previous.config.garden.stock[key]||0))reject('ROLLBACK');
    for(const [id,record] of Object.entries(previous.config.garden.sharing?.contacts||{})){
      const nextRecord=next.config.garden.sharing?.contacts?.[id];
      if(!nextRecord||nextRecord.n<record.n||record.liked&&!nextRecord.liked||record.guest&&!nextRecord.guest)reject('ROLLBACK');
    }
    // Releasing a resident is a valid change. The separate field guide
    // always retains every sighting and the player's best length.
    const oldRiver=previous.config.garden.river,river=next.config.garden.river;
    if((river?.serial||0)<(oldRiver?.serial||0))reject('ROLLBACK');
    for(const [id,record] of Object.entries(oldRiver?.log||{})){
      const current=river?.log?.[id];
      if(!current||current.count<record.count||current.best<record.best)reject('ROLLBACK');
    }
    if(oldRiver?.letters.some(i=>!river?.letters.includes(i)))reject('ROLLBACK');
  }

  // Attach private data by breed, even when another pet is now active. Leave
  // all local platform preferences, consent and credentials on this device.
  function restore(portion,doc){
    const result=checked(()=>decode(portion));
    if(!doc)return result;
    result.config={...copy(doc.config),...copy(portion.config)};
    // The transfer only carries the item. Reattach a locally written letter
    // when it still belongs to the same pet and the very same event.
    const memo=doc.keeper?.adventure?.letter,next=result.keeper?.adventure?.letter;
    if(memo?.text&&next?.at===memo.at&&next.breed===memo.breed)Object.assign(next,pick(memo,['lang','text']));
    if(doc.keeper?.album){
      const letters=new Map([...doc.keeper.album.pending,...doc.keeper.album.gifts].filter(g=>g.text)
        .map(g=>[g.breed+'/'+g.at,g]));
      for(const g of [...result.keeper.album.pending,...result.keeper.album.gifts]){
        const localNote=letters.get(g.breed+'/'+g.at);
        if(g.item==='letter'&&localNote?.event===g.event)Object.assign(g,pick(localNote,['lang','text']));
      }
    }
    if(doc.state.ownerDay)result.state.ownerDay=copy(doc.state.ownerDay);
    const old=byBreed(doc);
    for(const p of pets(result)){
      const source=old.get(p.pet.breed);
      if(!source)continue;
      Object.assign(p,copy(pick(source,['memory','chatHistory','preferences','recentEvents',
        'corrections','appointment','appointments','daybook','promises','reminders'])));
      Object.assign(p.life,copy(pick(source.life,['memories','exchanges','birthZone'])));
    }
    return result;
  }

  function cursor(value){
    if(!value||typeof value.lineage!=='string'||!/^[a-f0-9]{32}$/.test(value.lineage)||
       !natural(value.revision)||(value.revision===0?value.digest!==null:
         typeof value.digest!=='string'||!/^[a-f0-9]{64}$/.test(value.digest)))reject('CURSOR');
    return pick(value,['lineage','revision','digest']);
  }
  function begin(lineage){
    if(lineage===undefined){
      if(!crypto?.getRandomValues)reject('UNAVAILABLE');
      lineage=hex(crypto.getRandomValues(new Uint8Array(16)));
    }
    return cursor({lineage,revision:0,digest:null});
  }
  async function digest(lineage,revision,document){
    if(!crypto?.subtle)reject('UNAVAILABLE');
    const bytes=encoder.encode(canonical({format,lineage,revision,document}));
    return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
  }
  async function read(store,base){
    const data=await store.pull(base.lineage);
    if(data===null){
      if(base.revision)reject('MISSING');
      return null;
    }
    if(!object(data))reject('CORRUPT');
    if(data.format!==format)reject('INCOMPATIBLE');
    if(data.lineage!==base.lineage)reject('LINEAGE');
    const {revision,digest:sum}=data;
    if(!natural(revision)||!revision||typeof sum!=='string'||Object.keys(data).length!==5)reject('CORRUPT');
    const document=portable(data.document);
    if(!equal(document,data.document)||sum!==await digest(base.lineage,revision,document))reject('CORRUPT');
    if(revision<base.revision||revision===base.revision&&base.digest!==sum)reject('CONFLICT');
    return {document,cursor:{lineage:base.lineage,revision,digest:sum}};
  }

  function create({enabled=false,store}={}){
    function guard(input){
      if(enabled!==true)reject('DISABLED');
      if(typeof store?.pull!=='function'||typeof store?.push!=='function')reject('UNAVAILABLE');
      return cursor(input);
    }
    async function push(doc,input){
      const base=guard(input),document=portable(doc),head=await read(store,base);
      if(head){
        if(base.revision!==head.cursor.revision)reject('CONFLICT');
        successor(head.document,document);
        if(equal(head.document,document))return base;
      }
      const {lineage}=base,revision=base.revision+1;
      if(!natural(revision))reject('INCOMPATIBLE');
      const sum=await digest(lineage,revision,document);
      // The store MUST compare and write atomically, even for revision zero.
      const accepted=await store.push(lineage,base.revision,{format,lineage,revision,digest:sum,document});
      if(accepted!==true)reject('CONFLICT');
      return {lineage,revision,digest:sum};
    }
    async function pull(doc,input){
      const base=guard(input);
      // A first import is explicitly for an empty home only. The client cannot
      // infer that two independently created homes belong to the same lineage.
      if(doc===null?base.revision!==0:base.revision===0)reject('UNBOUND');
      const before=doc===null?null:portable(doc),head=await read(store,base);
      if(!head)reject('MISSING');
      if(before){
        successor(before,head.document);
        if(base.digest!==await digest(base.lineage,base.revision,before)||
           !equal(before,portable(doc)))reject('LOCAL_CHANGES');
        if(head.cursor.revision===base.revision)return {document:copy(doc),cursor:base};
      }
      return {document:restore(head.document,doc),cursor:head.cursor};
    }
    return {pull,push};
  }
  return {create,begin,portable};
});
