// One pantry per family, one garden and set of placed containers per home.
// Only timestamps and quantities survive a save. No growing or eating timer
// runs when the room is off-screen.
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(require('./catalog'),require('./angling'));
  else root.QPetGarden=build(root.QPetCatalog,root.QPetAngling);
})(globalThis,function(catalog,river){
'use strict';
const crops=[
  ['pumpkin','金蜜南瓜',15,3],['carrot','甜脆胡萝卜',6,3],
  ['corn','奶油玉米',12,3],['potato','紫心薯',9,3],
  ['pea','翡翠豌豆',8,4],['rice','月光稻',16,5],
  ['berry','草莓',14,3],['turnip','樱桃萝卜',7,3],
  ['daisy','奶油雏菊',10,3,'flower'],['sunflower','向日葵',19,4,'flower'],
  ['rose','蔷薇',16,3,'flower'],['viola','三色堇',12,3,'flower'],
  ['cosmos','波斯菊',9,3,'flower'],['snapdragon','金鱼草',16,4,'flower'],
  ['zinnia','百日菊',13,3,'flower'],['bluebell','星铃花',18,4,'flower'],
  ['cotton','云朵棉花',20,3,'fiber'],['flax','亚麻',13,3,'fiber']
].map(([id,name,minutes,yieldCount,group='crop'])=>({id,name,minutes,yield:yieldCount,group}));
// The kitchen supplies ordinary ingredients. Flowers and fibres are used
// exclusively in keepsakes. Each entry is a game item, not a feeding guide.
const recipes=[
  ['pumpkinMeal','南瓜小餐','meal',{pumpkin:1}],
  ['gardenMeal','田园双拼','meal',{carrot:1,pumpkin:1}],
  ['riceMeal','鳕鱼饭团','meal',{rice:1,pea:1},'cat'],
  ['beefMeal','牛肉薯泥','meal',{potato:1,carrot:1},'dog'],
  ['cornMeal','玉米鸡肉盅','meal',{corn:1,pea:1}],
  ['picnicMeal','野餐小便当','meal',{rice:1,turnip:1,carrot:1}],
  ['brothMeal','鱼汤小舟','soup',{turnip:1}],
  ['goldenMeal','金汤鸡丝','soup',{corn:1}],
  ['stewMeal','暖炉浓汤','soup',{potato:1,pea:1}],
  ['tunaMeal','金枪鱼猫条','snack',{pumpkin:1,pea:1},'cat'],
  ['chickenMeal','鸡肉冻干','snack',{carrot:1}],
  ['chewMeal','牛肉磨牙棒','snack',{potato:1},'dog'],
  ['jerkyMeal','香烤肉干','snack',{corn:1,carrot:1},'dog'],
  ['starMeal','星星鱼酥','snack',{rice:1,corn:1},'cat'],
  ['pawsMeal','云朵爪爪冻','snack',{berry:1}],
  ['moonMeal','月牙小饼','snack',{rice:1,pumpkin:1}],
  ['iceMeal','雪山莓莓冰','snack',{berry:1,turnip:1}],
  ['riverMeal','溪鱼小蒸盅','meal',{riverFish:1}],
  ['cloudMeal','鱼米云朵汤','soup',{riverFish:1,rice:1}],
  ['fishPuffMeal','金鱼小酥','snack',{riverFish:1,potato:1}],
  ['wreath','雏菊花冠','craft',{daisy:3,cotton:1}],
  ['hammock','花藤吊床','craft',{daisy:4,cotton:4}],
  ['blossom','花灯','craft',{sunflower:2,flax:2}],
  ['pomBall','星铃绒球','craft',{bluebell:2,cotton:2}],
  ['snowMat','初雪织毯','craft',{viola:2,flax:3,cotton:3}],
  ['pressedFrame','四季压花相框','craft',{rose:1,cosmos:1,snapdragon:1,zinnia:1}]
].map(([id,name,group,cost,species='both'])=>({
  id,name,group,cost,species,kind:group!=='craft'?'meal':id==='wreath'?'wear':'place'
}));
const supplies=[...crops,{id:'riverFish',name:'河鲜',group:'fish'}];
const ids=[...supplies,...recipes].map(row=>row.id);
const placeables=recipes.filter(r=>r.kind==='place').map(r=>r.id);
const byId=new Map(crops.map(c=>[c.id,c])),byRecipe=new Map(recipes.map(r=>[r.id,r]));
const crop=id=>byId.get(id);
const recipe=id=>byRecipe.get(id);
const cap=id=>recipe(id)?.group==='craft'?1:999;
const speciesOf=breed=>catalog.byId[breed]?.species==='dog'?'dog':'cat';
const kindOf=layout=>layout?.kind==='dog'?'dog':'cat';
const groupOf=i=>i<4||i>=10&&i<14||i>=18&&i<22?'crop':i===8||i===9?'fiber':'flower';
const LIMIT=10000000;
const plotsCount=26;
const rowTypes=()=>Array.from({length:plotsCount},(_,i)=>groupOf(i));
const HOUR=3600000;
const copy=v=>JSON.parse(JSON.stringify(v));
const key=n=>Number.isSafeInteger(n)&&n>0&&n<=LIMIT;
const integer=(n,max,otherwise=0)=>Number.isSafeInteger(n)&&n>=0&&n<=max?n:otherwise;
const yes=(message,close=false)=>({ok:true,message,close});
const no=message=>({ok:false,message});
const stale=()=>no('这里刚刚变了，请再看一眼');
const trayFull=()=>no('育苗盘暂时放不下了');
const invalid=()=>no('先回小窝吧');
const dayLength=24*HOUR;
function plant(id,start){
  return {id,start,end:start+crop(id).minutes*60000,watered:false,wet:start};
}
function grounds(now,kind){
  const plots=Array.from({length:plotsCount},()=>({id:null}));
  plots[0]=plant('pumpkin',now-901000);
  plots[1]=plant(kind==='dog'?'potato':'carrot',now-182000);
  plots[4]=plant('daisy',now-601000);
  plots[5]=plant(kind==='dog'?'sunflower':'rose',now-638000);
  plots[8]=plant('cotton',now-288000);
  return {plots,groups:rowTypes(),revision:0,pots:{},bowls:{},nursery:[]};
}
function fresh(now=Date.now()){
  return {version:1,stock:Object.fromEntries(ids.map(id=>[id,0])),previous:{},
    homes:{cat:grounds(now,'cat'),dog:grounds(now,'dog')},rainedAt:0,
    firsts:{},tastings:{},river:river.fresh()};
}
function cleanPlant(p,now,flowersOnly=false){
  const spec=crop(p?.id);
  if(!spec||flowersOnly&&spec.group!=='flower'||!Number.isSafeInteger(p.start)||!Number.isSafeInteger(p.end))return {id:null};
  // Clock corrections preserve the remaining length of a cycle, and never
  // move a seed into the future. Old four-bed saves have no wet timestamp.
  const start=Math.min(now,Math.max(0,p.start));
  const duration=Math.max(0,Math.min(p.end-p.start,spec.minutes*60000));
  const wet=Math.max(start,Math.min(now,integer(p.wet,Number.MAX_SAFE_INTEGER,start)));
  return {id:p.id,start,end:start+duration,watered:p.watered===true,wet};
}
const vessels={dish:{key:'kibble',capacity:3},water:{key:'spring',capacity:5},waterBowl:{key:'spring',capacity:3}};
const vessel=type=>Object.hasOwn(vessels,type)&&vessels[type];
const edible=(r,species)=>r?.kind==='meal'&&(r.species==='both'||r.species===species);
const accepts=(spec,id)=>spec.key===id||spec.key==='kibble'&&recipe(id)?.kind==='meal';
const cleanId=id=>key(+id)&&String(+id)===id;
function cleanHome(raw,now,kind,legacy){
  if(!Array.isArray(raw?.plots))return grounds(now,kind);
  // A mixed legacy bed stays exactly where the player left it until
  // harvested. Subsequent planting always respects the new zones.
  const area={plots:[],groups:rowTypes(),revision:integer(raw.revision,Number.MAX_SAFE_INTEGER),pots:{},bowls:{},nursery:[]};
  if(Array.isArray(raw.groups)&&raw.groups.length===plotsCount&&
    ['flower','crop','fiber'].every(k=>raw.groups.filter(v=>v===k).length===area.groups.filter(v=>v===k).length)){
    area.groups=raw.groups.slice();
  }
  for(let i=0;i<plotsCount;i++)area.plots.push(cleanPlant(raw.plots[i],now));
  if(legacy)return area;
  for(const [id,p] of Object.entries(raw.pots||{}).slice(0,256)){
    const plant=cleanPlant(p,now,true);
    if(plant.id&&cleanId(id))area.pots[id]=plant;
  }
  if(Array.isArray(raw.nursery))area.nursery=raw.nursery.slice(0,256).map(p=>cleanPlant(p,now,true)).filter(p=>p.id);
  for(const [id,row] of Object.entries(raw.bowls||{}).slice(0,256)){
    const spec=vessel(row?.type);
    if(!cleanId(id)||!spec||typeof row.type!=='string')continue;
    const qty=accepts(spec,row.id)?integer(row.qty,spec.capacity):0;
    area.bowls[id]={type:row.type,id:qty?row.id:spec.key,qty,revision:integer(row.revision,Number.MAX_SAFE_INTEGER)};
  }
  return area;
}
function clean(value,now=Date.now(),kind='cat'){
  if(value?.version!==1||!value.homes&&!Array.isArray(value.plots))return fresh(now);
  const g=fresh(now);
  for(const k of ids){
    const n=value.stock?.[k];
    g.stock[k]=Number.isSafeInteger(n)?Math.max(0,Math.min(cap(k),n)):0;
    const at=integer(value.firsts?.[k],8640000000000000);
    // Keep the first-crafted timestamp even after the last unit is spent.
    // It is history, not an inventory assertion, and must survive portable
    // validation so a legitimate stock decrease reaches rollback checks.
    if(at&&(crop(k)?.group==='flower'||recipe(k)?.group==='craft'))g.firsts[k]=at;
  }
  for(const b of catalog.breeds){
    const prev=value.previous?.[b.id];
    if(['bow','flower','none'].includes(prev))g.previous[b.id]=prev;
    const history=value.tastings?.[b.id];
    if(history)for(const r of recipes){
      const at=integer(history[r.id],8640000000000000);
      if(at&&edible(r,b.species))(g.tastings[b.id]||={})[r.id]=at;
    }
  }
  for(const home of ['cat','dog']){
    const legacy=!value.homes&&home===kind;
    g.homes[home]=cleanHome(legacy?value:value.homes?.[home],now,home,legacy);
  }
  g.rainedAt=integer(value.rainedAt,Number.MAX_SAFE_INTEGER);
  g.river=river.clean(value.river);
  return g;
}
function progress(p,now=Date.now()){
  if(!p?.id)return {id:null,ready:false,watered:false,progress:0,remaining:0,phase:0};
  const remaining=Math.max(0,Math.ceil((p.end-now)/1000)),flower=crop(p.id).group==='flower';
  const ratio=remaining?Math.max(0,(now-p.start)/Math.max(1,p.end-p.start)):1;
  const moisture=Math.min(1,Math.max(0,1-(now-(p.wet??p.start))/(flower?8*HOUR:dayLength)));
  const faded=flower&&!remaining&&now-p.end>=8*HOUR;
  const phase=faded?5:!remaining?4:ratio<.08?0:ratio<.32?1:ratio<.68?2:3;
  return {id:p.id,ready:!remaining,remaining,watered:p.watered,progress:ratio,phase,
    moisture,dry:moisture<.18,faded,canWater:moisture<=.7||!p.watered&&remaining>0,start:p.start};
}
function irrigate(p,now){
  if(!p?.id)return false;
  const row=progress(p,now);
  if(!row.canWater)return false;
  p.wet=now;
  if(!p.watered&&p.end>now){
    p.watered=true;
    p.end=now+Math.ceil(.7*(p.end-now));
  }
  return true;
}
// Consume one rain observation per quarter hour. Never use a forecast or
// turn the time spent off-line into additional showers.
function rain(g,weather,now=Date.now(),household){
  if(!g?.homes||!Number.isFinite(weather?.rainRate)||weather.rainRate<.05||weather.preview||weather.manual)return false;
  const observed=weather.observedAt??weather.at??now;
  if(!Number.isFinite(observed)||observed>now+900000||now-observed>90*60000)return false;
  const bucket=Math.floor(Math.min(observed,now)/900000)*900000;
  if(bucket<=g.rainedAt)return false;
  g.rainedAt=bucket;
  for(const area of Object.values(g.homes))for(const p of area.plots)irrigate(p,now);
  // The eave shelters the porch up to the drip line, even in a cutaway
  // view. Only the current placement matters, never the pot's saved
  // position on the storage shelf or the contents of the nursery tray.
  for(const layout of [household?.habitat,household?.otherHabitat]){
    if(!layout)continue;
    const home=g.homes[kindOf(layout)];
    for(const f of layout.items)if(f.type==='flowerpot'&&f.z>4.29)irrigate(home.pots[f.id],now);
  }
  return true;
}
const tastes={
  siamese:'pumpkinMeal',british:'gardenMeal',american:'riceMeal',orange:'tunaMeal',
  calico:'pawsMeal',tuxedo:'starMeal',ragdoll:'brothMeal',devon:'moonMeal',
  husky:'iceMeal',golden:'chewMeal',bichon:'chickenMeal',collie:'picnicMeal',
  samoyed:'goldenMeal',shiba:'jerkyMeal',yorkie:'beefMeal'
};
function favorite(breed,id){return tastes[breed]===id;}
// Called on a private draft at actual food contact, never while approaching.
// Keep the history bounded to a single timestamp for each recipe and pet.
function reaction(g,breed,id,now){
  const dog=speciesOf(breed)==='dog',like=favorite(breed,id);
  const seen=(g.tastings||={})[breed]||={};
  const prev=seen[id],first=!prev,recent=!!prev&&now-prev<120000;
  seen[id]=now;
  const pleased=like&&!recent;
  const action=pleased?(dog?'welcome_wag':'knead'):recent?'slow_blink':
    first?'head_tilt':dog?'look_up':'slow_blink';
  return {action,seconds:pleased?3.7:recent?1.8:2.45,emote:pleased?'💕':recent?'':'♥',mode:'once'};
}
function nutrition(id){
  if(id==='spring')return {fullness:0,hydration:21};
  const group=recipe(id)?.group;
  if(group==='soup')return {fullness:6,hydration:19};
  if(group==='snack')return {fullness:9,hydration:0};
  return {fullness:17,hydration:2};
}
function serving(home,item){
  const spec=vessel(item?.type);
  if(!spec)return;
  const row=home.bowls[item.id];
  return row?.type===item.type?row:{type:item.type,id:spec.key,qty:2,revision:0};
}
function token(state,water){return (water?state.lastDrinkAt:state.lastMealAt)||0;}
function info(h){
  const {config,state}=h,g=config.garden,pet=state.pet,now=h.now();
  const layout=config.habitat,kind=kindOf(layout),home=g.homes[kind],species=speciesOf(pet.breed);
  const bowls=[],pots=[];
  for(const item of layout.items){
    if(item.type==='flowerpot')pots.push({item:item.id,...progress(home.pots[item.id],now)});
    const b=serving(home,item);
    if(!b)continue;
    const drink=b.id==='spring'||recipe(b.id)?.group==='soup';
    bowls.push({...b,item:item.id,capacity:vessel(b.type).capacity,drink,token:token(state,drink),
      favorite:favorite(pet.breed,b.id),tastedAt:g.tastings?.[pet.breed]?.[b.id]||0,
      suitable:b.id==='kibble'||b.id==='spring'||edible(recipe(b.id),species)});
  }
  const all=[...layout.items,...(layout.stored||[]),...(config.otherHabitat?.items||[]),...(config.otherHabitat?.stored||[])];
  return {kind,breed:pet.breed,species,plots:home.plots.map((p,i)=>({...progress(p,now),group:home.groups[i]})),
    supplies,river:river.info(g,layout),plotRevision:home.revision,
    pots,nursery:home.nursery.map(p=>progress(p,now)),bowls,
    stock:{...g.stock},firsts:{...g.firsts},petName:pet.name,crops,recipes:recipes.map(r=>({...r,
      favorite:favorite(pet.breed,r.id),suitable:r.kind!=='meal'||edible(r,species),
      claimed:r.kind==='place'&&all.some(item=>item.type===r.id)})),
    world:config.littleWorld,wearing:state.outfit?.head==='wreath',
    placed:layout.items.some(f=>f.type==='hammock')};
}
function retained(g,id){
  let total=g.stock[id];
  for(const area of Object.values(g.homes))for(const b of Object.values(area.bowls))if(b.id===id)total+=b.qty;
  return total;
}
function refund(g,b){
  if(b&&b.qty>0&&recipe(b.id))g.stock[b.id]+=b.qty;
}
// Call on the same detached save as a layout edit. Putting a pot on the
// shelf preserves its contents. Deleting one sends the plant to the tray.
function reconcile(g,layout){
  const home=g.homes[kindOf(layout)];
  const present=new Map([...layout.items,...(layout.stored||[])].map(f=>[f.id,f.type]));
  for(const [id,b] of Object.entries(home.bowls)){
    if(present.get(+id)===b.type)continue;
    refund(g,b);
    delete home.bowls[id];
  }
  for(const [id,p] of Object.entries(home.pots)){
    if(present.get(+id)==='flowerpot')continue;
    if(home.nursery.length>=256)return false;
    home.nursery.push(p);delete home.pots[id];
  }
  return recipes.every(r=>g.stock[r.id]<=cap(r.id));
}
function arrange(home,g,item,req,state){
  const row=serving(home,item);
  if(!row||row.revision!==req.revision)return stale();
  const spec=vessel(item.type),id=req.id,empty=req.op==='empty';
  if(!empty&&!accepts(spec,id))return no('这个碗装不了它');
  if(!empty&&recipe(id)&&!edible(recipe(id),speciesOf(state.pet.breed)))return no('这份留给别的伙伴吧');
  if(empty||id!==row.id){
    if(!row.qty&&empty)return stale();
    refund(g,row);
    row.qty=0;row.id=empty?spec.key:id;
  }
  if(!empty){
    const n=req.quantity==='all'?Math.min(spec.capacity-row.qty,recipe(id)?g.stock[id]:spec.capacity):req.quantity;
    if(!Number.isInteger(n)||n<=0||n>spec.capacity-row.qty)return no('一次不能装这么多');
    if(recipe(id)){
      if(g.stock[id]<n)return no('背包里没有这么多');
      g.stock[id]-=n;
    }
    row.qty+=n;
  }
  row.revision++;
  home.bowls[item.id]=row;
  return yes(empty?'碗收拾干净了':'添好了，等它来尝尝吧');
}
function handlePlants(home,g,req,now,layout){
  const {op,slot,id}=req;
  const pot=key(req.item)&&layout.items.some(f=>f.id===req.item&&f.type==='flowerpot');
  const bed=Number.isInteger(slot)&&slot>=0&&slot<plotsCount;
  const inPot=req.item!=null;
  if(inPot&&!pot||!inPot&&!bed)return no('这块地不在花园里');
  const p=inPot?home.pots[req.item]:home.plots[slot];
  const group=inPot?'flower':home.groups[slot];
  if(!inPot&&req.plotRevision!==undefined&&req.plotRevision!==home.revision)return stale();
  if(op==='swapBeds'&&!inPot){
    const {destination}=req;
    if(!Number.isInteger(destination)||destination<0||destination>=plotsCount||destination===slot||
      req.plotRevision!==home.revision)return stale();
    // Move the entire planted bed, including growth times, moisture and
    // purpose. The paving, paths and occupied footprints stay unchanged.
    for(const a of [home.plots,home.groups])[a[slot],a[destination]]=[a[destination],a[slot]];
    home.revision++;
    return yes('整块花田换好位置了');
  }
  function replace(next){
    if(!inPot)home.plots[slot]=next;
    else if(next.id)home.pots[req.item]=next;
    else delete home.pots[req.item];
  }
  if(!p?.id){
    if(op==='plant'&&crop(id)?.group===group){
      replace(plant(id,now));return yes('种下啦');
    }
    if(op==='transplant'&&group==='flower'){
      const n=req.index,stored=Number.isInteger(n)&&n>=0&&home.nursery[n];
      if(!stored||stored.id!==id||stored.start!==req.start)return stale();
      replace(home.nursery.splice(n,1)[0]);return yes('换好新家了');
    }
    return stale();
  }
  if(id!==undefined&&p.id!==id||req.start!==undefined&&p.start!==req.start)return stale();
  if(op==='water'&&irrigate(p,now))return yes('喝饱水了，长得更快啦');
  if(op==='lift'&&crop(p.id).group==='flower'){
    if(home.nursery.length>=256)return trayFull();
    home.nursery.push(p);replace({id:null});return yes('移到育苗盘了，长势会保留');
  }
  if(op==='prune'&&crop(p.id).group==='flower'&&p.end<=now){
    // Trim for another bloom. Picking instead collects all the flowers
    // once and makes room for a different seed.
    if(g.stock[p.id]>=cap(p.id))return no('背包装满了');
    g.stock[p.id]++;
    (g.firsts||={})[p.id]||=now;
    const sprout=plant(p.id,now);
    sprout.start-=Math.floor((sprout.end-sprout.start)*.46);
    sprout.end=now+Math.ceil(crop(p.id).minutes*60000*.54);
    replace(sprout);return yes('剪下一朵，等下一次花开');
  }
  if(op==='harvest'&&p.end<=now){
    const plus=crop(p.id).yield;
    if(g.stock[p.id]+plus>cap(p.id))return no('背包装满了');
    g.stock[p.id]+=plus;
    if(crop(p.id).group==='flower')(g.firsts||={})[p.id]||=now;
    replace({id:null});
    return yes('收进背包啦');
  }
  return stale();
}
function work(g,layout,req,now,state){
  const {op,id}=req;
  const home=g.homes[kindOf(layout)];
  if(op==='craft'){
    const r=recipe(id);
    if(!r)return no('没有这个配方');
    if(retained(g,id)>=cap(id))return no(cap(id)>1?'背包装满了':'已经做好啦');
    for(const [k,n] of Object.entries(r.cost))if(g.stock[k]<n)return no('材料还不够');
    for(const [k,n] of Object.entries(r.cost))g.stock[k]-=n;
    g.stock[id]++;
    if(r.group==='craft')(g.firsts||={})[id]||=now;
    return yes(r.kind==='meal'?'做好了，去背包里尝尝吧':'手作完成，收进背包了');
  }
  if(op==='fill'||op==='empty')return arrange(home,g,layout.items.find(f=>f.id===req.item),req,state);
  return handlePlants(home,g,req,now,layout);
}
// World bites are deliberately separate from player care. There is no
// emulated click, no hand-held bowl, and no XP for eating independently.
function bite(h,req,now){
  const s=h.state,layout=h.config.habitat,kind=kindOf(layout);
  if(s.sleeping||s.sick||s.waking||!h.config.littleWorld||req.kind!==kind||req.breed!==s.pet.breed)return stale();
  const item=layout.items.find(f=>f.id===req.item);
  const original=h.config.garden,g=copy(original),home=g.homes[kind],b=serving(home,item);
  if(!b||item.on||b.qty<1||req.revision!==b.revision||req.id!==b.id)return stale();
  if(req.site&&(item.x!==req.site.x||item.z!==req.site.z||item.q!==req.site.q))return stale();
  const r=recipe(b.id),drink=b.id==='spring'||r?.group==='soup';
  if(r&&!edible(r,speciesOf(s.pet.breed)))return stale();
  // The last meal/drink timestamp protects a walk to the bowl from a
  // concurrent hand feeding, including the desktop's asynchronous path.
  const previous=token(s,drink);
  if(req.token!==previous||now<=previous||
      (drink?s.stats.hydration>=87:s.stats.fullness>=84))return stale();
  const next=copy(s),stats=next.stats,life=next.life,n=nutrition(b.id);
  stats.fullness=Math.min(100,stats.fullness+n.fullness);
  stats.hydration=Math.min(100,stats.hydration+n.hydration);
  stats.mood=Math.min(100,stats.mood+(favorite(s.pet.breed,b.id)?2:.75));
  const timer=drink?'lastDrinkAt':'lastMealAt';
  next[timer]=now;
  (next.restMs||={})[timer]=0;
  (life.lastCare||={})[drink?'water':'feed']=now;
  life.lastCare[drink?'ownWater':'ownFeed']=now;
  if((drink?['water','thirsty']:['feed','hungry']).includes(next.intent?.type))next.intent=null;
  if(r)reaction(g,s.pet.breed,b.id,now);
  b.qty--;
  if(!b.qty)b.id=vessel(item.type).key;
  b.revision++;
  home.bowls[item.id]=b;
  h.state=next;h.config.garden=g;
  if(!h.persist(true)){
    h.state=s;h.config.garden=original;
    return no('没有保存成功，请再试一次');
  }
  h.revision++;
  h.publish('state',copy(next));
  return {ok:true,qty:b.qty,revision:b.revision,token:now};
}
function act(h,req={}){
  const s=h.state,g=h.config.garden,now=h.now(),{op,id}=req||{};
  if(!s||h.docked||!req||typeof req!=='object')return invalid();
  if(req.kind&&req.kind!==kindOf(h.config.habitat)||req.breed&&req.breed!==s.pet.breed)return stale();
  if(op==='bite')return bite(h,req,now);
  if(op==='serve'){
    const r=recipe(id);
    if(r?.kind!=='meal'||g.stock[id]<1)return no('这份小餐吃完了');
    if(!edible(r,speciesOf(s.pet.breed)))return no('这份留给别的伙伴吧');
    if(s.sleeping)return no('等它睡醒再一起吃吧');
    if(r.group==='soup'?s.stats.hydration>=94:s.stats.fullness>=94)return no('已经吃饱喝足啦');
    if(!h.serveMeal(r))return no('这次先留着吧');
    return yes(favorite(s.pet.breed,id)?'是最喜欢的味道！':'一起吃饭真开心',true);
  }
  if(op==='wear'&&id==='wreath'&&g.stock.wreath){
    const wear=s.outfit.head!=='wreath';
    const previous=g.previous[s.pet.breed],old=s.outfit;
    if(wear)g.previous[s.pet.breed]=old.head;
    s.outfit=catalog.outfit(s.pet.breed,{...old,head:wear?'wreath':previous||'none'});
    if(!h.persist(true)){
      s.outfit=old;
      if(previous)g.previous[s.pet.breed]=previous;else delete g.previous[s.pet.breed];
      return no('没有保存成功，请再试一次');
    }
    h.invalidateMind();
    h.publish('reset',copy({state:s,changed:false,outfitOnly:true}));
    h.broadcast();
    return yes(wear?'戴上小花冠了':'小花冠收好啦',true);
  }
  if(!h.config.littleWorld)return no('去小小世界试试吧');
  const draft=copy(g),result=river.actions.has(op)?
    river.act(draft,h.config.habitat,req,now,s,h.config):work(draft,h.config.habitat,req,now,s);
  if(!result.ok)return result;
  h.config.garden=draft;
  if(!h.persist(true)){
    h.config.garden=g;return no('没有保存成功，请再试一次');
  }
  const plantName=crop(id||g.homes[kindOf(h.config.habitat)].plots[req.slot]?.id)?.name;
  if(op==='harvest')h.notice('主人在花园里收获了'+plantName,now);
  if(op==='plant')h.notice('主人种下了'+plantName,now);
  if(op==='water')h.notice('主人在花园浇水',now);
  if(op==='craft')h.notice('主人刚刚做好了'+recipe(id).name,now);
  if(op==='fill')h.notice('主人刚刚添好了'+(recipe(id)?.name||(id==='spring'?'清水':'基础粮')),now);
  if(op==='riverCast')h.notice('主人正在河边钓鱼',now);
  if(op==='riverLand')h.notice('主人在小河钓到了'+river.fish(result.catch.id).name,now);
  return result;
}
return {crops,supplies,recipes,placeables,clean,fresh,progress,favorite,reaction,recipe,info,act,reconcile,rain,nutrition};
});
