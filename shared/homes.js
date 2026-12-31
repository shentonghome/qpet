// The visible layout keeps its v1 address for old saves. Swapping households
// changes the layout, never the shared pantry or the real companion's age.
(function(root, factory) {
  if(typeof module==='object'&&module.exports)
    module.exports=factory(require('./petCore'),require('./habitat'),require('./garden'));
  else root.QPetHomes=factory(root.QPetCore,root.QPetHabitat,root.QPetGarden);
})(typeof self!=='undefined'?self:this,function(core,H,Garden){
  'use strict';
  const kindOf=breed=>breed&&core.getBreed(breed)?.species==='dog'?'dog':'cat';
  const other=kind=>kind==='dog'?'cat':'dog';
  const papers=['spring','summer','autumn','winter'];
  const visitors=['dove','pigeon','parrot','squirrel','butterfly','ladybug','dragonfly','firefly','snail','cricket'];
  const valid=id=>typeof id==='string'&&Object.hasOwn(core.catalog.byId,id);
  const keys=[0,1].flatMap(deck=>H.windows.map(w=>H.windowKey(w,deck)));
  const openWindows=s=>Object.fromEntries(keys.filter(k=>s?.windowStates?
    s.windowStates[k]===1:s?.windowOpen===true).map(k=>[k,1]));
  function roomLife(s,now=Date.now()){
    const life={fireLit:s?.fireLit!==false,windowOpen:s?.windowOpen===true,
      dropIns:s?.dropIns!==false,residents:[...new Set(Array.isArray(s?.residents)?s.residents.filter(valid):[])].slice(0,2),
      wildlife:{},toy:null};
    for(const [id,guest] of Object.entries(s?.guests||{})){
      if(!valid(id)||life.residents.includes(id)||!Number.isSafeInteger(guest?.until)||
         guest.until<=now||guest.until>now+240000)continue;
      (life.guests||={})[id]={until:guest.until};
      if(Object.keys(life.guests).length===2)break;
    }
    if(s?.windowStates){
      life.windowStates=openWindows(s);
      life.windowOpen=Object.keys(life.windowStates).length>0;
    }
    const known=Array.isArray(s?.papers)?papers.filter(id=>s.papers.includes(id)):[];
    if(known.length)life.papers=known;
    if(known.includes(s?.paper))life.paper=s.paper;
    for(const id of visitors){
      const encounter=s?.wildlife?.[id];
      if(Number.isSafeInteger(encounter?.at)&&encounter.at>0){
        life.wildlife[id]={at:encounter.at,count:Math.min(10000,Math.max(1,Math.floor(Number(encounter.count)||1))),
          result:['watched','fed','flew','buried','found'].includes(encounter.result)?encounter.result:'watched'};
      }
    }
    const toy=s?.toy,b=H.bounds;
    if(['ball','bird','disc'].includes(toy?.id)&&Number.isFinite(toy.x)&&Number.isFinite(toy.z)&&
       toy.x>=b.l&&toy.x<=b.r&&toy.z>=b.b&&toy.z<=(toy.deck===1?3.6:b.f))life.toy={id:toy.id,x:toy.x,z:toy.z,
         ...(toy.deck===1?{deck:1}:{}),
         ...(Number.isInteger(toy.item)&&toy.item>0&&toy.item<=1e7?{item:toy.item}:{})};
    return life;
  }
  function household(source,now){
    const data={cat:roomLife(source?.cat,now),dog:roomLife(source?.dog,now)};
    for(const id of data.cat.residents)data.dog.residents=data.dog.residents.filter(v=>v!==id);
    for(const kind of ['cat','dog']){
      const life=data[kind],elsewhere=data[other(kind)];
      for(const id of Object.keys(life.guests||{}))if(elsewhere.residents.includes(id)||
          elsewhere.guests?.[id]?.until>life.guests[id].until||
          kind==='dog'&&elsewhere.guests?.[id]?.until===life.guests[id].until)forgetGuest(life,id);
    }
    return data;
  }
  function forgetGuest(life,id){
    if(!life?.guests)return;
    delete life.guests[id];
    if(!Object.keys(life.guests).length)delete life.guests;
  }
  function expire(life,now){
    for(const [id,guest] of Object.entries(life.guests||{}))if(guest.until<=now)forgetGuest(life,id);
  }
  function removeElsewhere(data,kind,id){
    const away=data.household[other(kind)];
    forgetGuest(away,id);
    away.residents=away.residents.filter(v=>v!==id);
  }
  function change(data,request,keeper,now=Date.now(),state){
    if(!request||request.kind!==data.habitat?.kind)return false;
    const life=data.household[request.kind],{op,id}=request;
    if(op==='windowOpen'&&id!=null){
      if(!keys.includes(id)||typeof request.value!=='boolean'||id.startsWith('1:')&&!data.habitat.plan?.stairs)return false;
      const positions=openWindows(life);
      if(request.value)positions[id]=1;
      else delete positions[id];
      life.windowStates=positions;
      life.windowOpen=Object.keys(positions).length>0;
    }else if(['fireLit','windowOpen','dropIns'].includes(op)&&typeof request.value==='boolean'){
      life[op]=request.value;
      if(op==='windowOpen')delete life.windowStates;
    }else if(op==='guest'&&valid(id)){
      if(!state?.pet||state.pet.breed!==request.host||state.pet.breed===id)return false;
      expire(life,now);
      if(request.until===0)forgetGuest(life,id);
      else{
        if(life.residents.includes(id)||!Number.isSafeInteger(request.until)||request.until<=now||
           request.until>now+240000||!life.guests?.[id]&&Object.keys(life.guests||{}).length>=2)return false;
        const until=Math.min(request.until,life.guests?.[id]?.until||Infinity);
        if(request.position&&!position(data.habitat,request.position,id))return false;
        removeElsewhere(data,request.kind,id);
        (life.guests||={})[id]={until};
      }
    }else if(op==='resident'&&valid(id)&&typeof request.value==='boolean'){
      if(!keeper?.slots?.includes(id))return false;
      const rest=life.residents.filter(v=>v!==id);
      if(request.value){
        if(rest.length>=2)return false;
        rest.push(id);
        removeElsewhere(data,request.kind,id);
        forgetGuest(life,id);
      }
      life.residents=rest;
    }else if(op==='watchFish'){
      if(!state?.pet||state.sleeping||state.sick||request.breed!==state.pet.breed||
          !data.garden?.river?.tank?.length||
          !data.habitat.items.some(f=>f.id===id&&f.type==='aquarium'))return false;
    }else if(op==='daybook'){
      if(!state?.pet||request.breed!==state.pet.breed||!['called','interrupted','sill','moveIn','firstFish'].includes(id))return false;
      core.mind.noteDay(state,id,now);
    }else if(op==='fold'||op==='imprint'){
      if(!state?.pet||request.breed!==state.pet.breed)return false;
      if(op==='imprint'){
        if(!papers.includes(id))return false;
        const known=life.papers||=[];
        if(!known.includes(id)){
          known.push(id);
          life.paper=id;
          core.mind.noteDay(state,'glider',now);
        }
      }else if(id==='classic')delete life.paper;
      else if(papers.includes(id)&&life.papers?.includes(id))life.paper=id;
      else return false;
    }else if(op==='visitor'&&visitors.includes(id)){
      const old=life.wildlife[id];
      const count=Math.min(10000,(old?.count||0)+(!old||now-old.at>45000?1:0));
      life.wildlife[id]=roomLife({wildlife:{[id]:{at:now,count,result:request.result}}}).wildlife[id];
    }else if(op==='toy'){
      const {toy}=roomLife(request);
      if(request.toy!=null&&!toy)return false;
      life.toy=toy;
    }else return false;
    return life;
  }
  function load(value,breed,now=Date.now()){
    // A pre-duplex layout belongs to the pet in the old save. The second
    // house is created lazily so the first adoption also works offline.
    const kind=['cat','dog'].includes(value?.habitat?.kind)?value.habitat.kind:kindOf(breed);
    const habitat=H.clean(value?.habitat,kind);
    const otherHabitat=value?.otherHabitat?.kind===other(kind)?H.clean(value.otherHabitat,other(kind)):null;
    const garden=Garden.clean(value?.garden,now,kind);
    const available=Object.fromEntries(Garden.placeables.map(id=>[id,garden.stock[id]||0]));
    const allowed=f=>!Object.hasOwn(available,f.type)||available[f.type]-- > 0;
    for(const layout of [habitat,otherHabitat])if(layout){
      const farm=garden.homes[layout.kind];
      // If a terrain correction makes a previous position unsafe, never
      // bind a live plant to the old preset's unrelated slot. Keep its
      // complete record and let its owner replant it at a new location.
      if(farm.custom&&(!layout.field||layout.field.length!==farm.groups.length||
          layout.field.some((p,i)=>p.group!==farm.groups[i]))){
        const roots=[...(farm.roots||[]),...farm.plots.filter(p=>p.id)];
        if(roots.length)farm.roots=roots;
        farm.plots=[];farm.groups=[];layout.field=[];
      }else if(!farm.custom&&layout.field)delete layout.field;
      layout.items=layout.items.filter(allowed);
      if(layout.stored)layout.stored=layout.stored.filter(allowed);
      // A structurally valid legacy floor may still have a sealed entrance
      // or an unreachable landing. Offer recovery without replacing it here.
      H.gatherToys(layout);
      if(layout.plan&&!layout.moveIn&&!new H.Floor(layout,.36).connected())layout.moveIn=true;
    }
    const data={habitat,otherHabitat,garden,household:household(value?.household,now)};
    if(breed)select(data,breed,undefined,now);
    return data;
  }
  function select(data,breed,previous,now=Date.now()){
    const kind=kindOf(breed);
    if(valid(breed)&&data.household){
      for(const life of Object.values(data.household))expire(life,now);
      const life=data.household[kind],until=life.guests?.[breed]?.until;
      // When the camera hands over to a friend already at home, keep the
      // outgoing companion in that exact slot and leave other guests alone.
      if(previous!==breed&&valid(previous)&&kindOf(previous)===kind&&data.habitat?.kind===kind){
        const index=life.residents.indexOf(breed);
        if(index>=0&&!life.residents.includes(previous))life.residents[index]=previous;
        else if(until&&!life.residents.includes(previous))life.guests[previous]={until};
      }
      forgetGuest(life,breed);
      life.residents=life.residents.filter(id=>id!==breed);
      removeElsewhere(data,kind,breed);
    }
    if(!data.habitat||data.habitat.kind===kind||!data.habitat.kind)return false;
    const next=data.otherHabitat?.kind===kind?data.otherHabitat:H.fresh(kind);
    data.otherHabitat=data.habitat;
    data.habitat=next;
    return true;
  }
  function fields({habitat,otherHabitat,garden,household}){
    return {habitat,otherHabitat,garden,household};
  }
  function climate(data,breed,world,tempC){
    const home=data?.habitat, life=data?.household?.[home?.kind];
    const at=home?.positions?.[breed];
    const nearFire=!!(world&&at&&life?.fireLit!==false&&home.items?.some(item=>
      item.type==='hearth'&&H.deckOf(item)===H.deckOf(at)&&Math.hypot(item.x-at.x,item.z-at.z)<4.5));
    return {world:!!world,at:home?.positions?.[breed],tempC:Number.isFinite(tempC)?tempC:undefined,
      fire:nearFire,open:life?.windowStates&&at?H.windows.some(w=>
        H.windowGap(life,w,H.deckOf(at))>0&&Math.hypot(at.x-w.x,at.z-w.z)<2.85):life?.windowOpen};
  }
  function position(layout,record,breed){
    if(!layout||record?.breed!==breed||record.kind!==layout.kind)return false;
    const safe=H.habits.cleanPosition(record,layout,breed);
    if(!safe)return false;
    (layout.positions||={})[breed]=safe;
    return true;
  }
  function remember(data,record,primary,keeper){
    const id=record?.breed;
    if(!valid(id))return false;
    if(id!==primary&&(!keeper?.slots?.includes(id)||
       !data.household?.[data.habitat?.kind]?.residents?.includes(id)))return false;
    return position(data.habitat,record,id);
  }
  function retrieve(state,id,now=Date.now()){
    if(!state||state.sleeping||state.sick||!['ball','bird','disc'].includes(id))return false;
    const previous=state.life.lastCare.play||0;
    if(now-previous<2500)return false;
    core.noteInteraction(state,now);
    core.mind.resolveOffer(state,now,'play');
    if(now-previous>90000){
      core.recordCare(state,'play',now);
      state.stats.boredom=Math.max(0,state.stats.boredom-9);
      state.stats.mood=Math.min(100,state.stats.mood+4);
      state.stats.energy=Math.max(0,state.stats.energy-2);
      core.pushEvent(state,'我把玩具送回来了。',now);
    }
    return true;
  }
  function wake(state,now=Date.now()){
    if(!state)return false;
    if(!state.sleeping&&!state.doze)return true;
    if(!core.applyAction(state,'wake',now,{silent:true,natural:true}).ok)return false;
    state.napUntil=0;state.doze=null;
    state.activity='wake';state.activityUntil=now+920;
    return true;
  }
  function companyStatus(data,id,now=Date.now()){
    for(const k of ['cat','dog']){
      const house=data?.household?.[k];
      if(house?.residents?.includes(id))return {at:k,role:'resident'};
      if(house?.guests?.[id]?.until>now)return {at:k,role:'guest'};
    }
    return {at:kindOf(id),role:'home'};
  }
  return {companyStatus,kindOf,load,select,fields,climate,position,remember,retrieve,wake,household,change,visitors};
});
