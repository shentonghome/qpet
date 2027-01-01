// One pantry per family, one garden and set of placed containers per home.
// Progress is saved as timestamps, counts and a short illustrated journal.
// No growing or eating timer runs when the room is off-screen.
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(require('./catalog'),require('./angling'),require('./blueprint'),require('./habitat'),()=>require('./seasons'));
  else root.QPetGarden=build(root.QPetCatalog,root.QPetAngling,root.QPetBlueprint,root.QPetHabitat,()=>root.QPetSeasons);
})(globalThis,function(catalog,river,blueprint,H,seasons){
'use strict';
const crops=[
  ['pumpkin','金蜜南瓜',15,3],['carrot','甜脆胡萝卜',3,3],
  ['corn','奶油玉米',12,3],['potato','紫心薯',9,3],
  ['pea','翡翠豌豆',4,4],['rice','月光稻',16,5],
  ['berry','草莓',15,3],['turnip','樱桃萝卜',2,3],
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
  ['blossom','花瓣夜灯','craft',{sunflower:2,flax:2}],
  ['pomBall','星铃绒球','craft',{bluebell:2,cotton:2}],
  ['snowMat','初雪织毯','craft',{viola:2,flax:3,cotton:3}],
  ['pressedFrame','四季压花相框','craft',{rose:1,cosmos:1,snapdragon:1,zinnia:1}]
].map(([id,name,group,cost,species='both'])=>({
  id,name,group,cost,species,kind:group!=='craft'?'meal':id==='wreath'?'wear':'place'
}));
const twin={...crops.find(c=>c.id==='daisy'),id:'twinDaisy',name:'双色雏菊'};
const supplies=[...crops,{id:'riverFish',name:'河鲜',group:'fish'},twin,{id:'straw',name:'稻草',group:'fiber'}];
// Only add new inventory keys when first used. Older portable saves compare
// their entire garden against a validated round trip, including absent keys.
const ids=[...crops,...recipes].map(row=>row.id).concat('riverFish');
for(const [id,name,cost] of [
  ['strawNest','稻香窝垫',{straw:2,flax:1}],
  ['pumpkinLamp','秋夜南瓜灯',{pumpkin:1}],
  ['berryMat','莓染棉麻毯',{berry:2,cotton:1,flax:1}],
  ['starVase','星月花瓶',{twinDaisy:1,flax:1}]
])recipes.push({id,name,group:'craft',cost,species:'both',kind:'place'});
const additions=['straw','twinDaisy',...recipes.slice(-4).map(r=>r.id)];
const placeables=recipes.filter(r=>r.kind==='place').map(r=>r.id);
const byId=new Map([...crops,twin].map(c=>[c.id,c])),byRecipe=new Map(recipes.map(r=>[r.id,r]));
const crop=id=>byId.get(id);
const recipe=id=>byRecipe.get(id);
const cap=id=>recipe(id)?.group==='craft'?1:999;
const speciesOf=breed=>catalog.byId[breed]?.species==='dog'?'dog':'cat';
const vaseType=type=>type==='vase'||type==='starVase';
const flower=id=>crop(id)?.group==='flower';
const rewards=['rice','corn','cotton','flax','pumpkin','berry','carrot','pea'];
const cleanStem=s=>flower(s?.id)&&Number.isInteger(s.height)&&s.height>=0&&s.height<=4&&
  Number.isInteger(s.turn)&&s.turn>=0&&s.turn<12?{id:s.id,height:s.height,turn:s.turn,...(s.dried===true?{dried:true}:{})}:null;
const validBreed=id=>typeof id==='string'&&Object.hasOwn(catalog.byId,id);
const timestamp=n=>integer(n,8640000000000000);
const kindOf=layout=>layout?.kind==='dog'?'dog':'cat';
const groupOf=i=>i<4||i>=10&&i<14||i>=18&&i<22?'crop':i===8||i===9?'fiber':'flower';
const LIMIT=10000000;
// A legacy player may have moved individual beds. A living plant keeps
// its species and time to maturity. Empty soil always joins its new field.
const soilGroup=(home,i)=>crop(home.plots[i]?.id)?.group||(home.custom?home.groups[i]:groupOf(i));
const plotsCount=26;
const rowTypes=()=>Array.from({length:plotsCount},(_,i)=>groupOf(i));
const HOUR=3600000;
const legacyMinutes={carrot:6,pea:8,turnip:7};
const bloomSpan=id=>(['rose','bluebell','twinDaisy'].includes(id)?72:['sunflower','zinnia','snapdragon'].includes(id)?60:48)*HOUR;
const bloomEnd=p=>p.bloomUntil??p.end+bloomSpan(p.id);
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
  plots[1]=kind==='dog'?plant('potato',now-182000):plant('carrot',now-91000);
  plots[4]=plant('daisy',now-601000);
  plots[5]=plant(kind==='dog'?'sunflower':'rose',now-638000);
  plots[8]=plant('cotton',now-288000);
  return {plots,groups:rowTypes(),revision:0,pots:{},bowls:{},nursery:[]};
}
function fresh(now=Date.now()){
  return {version:1,stock:Object.fromEntries(ids.map(id=>[id,0])),previous:{},
    homes:{cat:grounds(now,'cat'),dog:grounds(now,'dog')},rainedAt:0,
    firsts:{},tastings:{},river:river.fresh(),stories:newJournal()};
}
function cleanPlant(p,now,flowersOnly=false){
  const spec=crop(p?.id);
  if(!spec||flowersOnly&&spec.group!=='flower'||!Number.isSafeInteger(p.start)||!Number.isSafeInteger(p.end))return {id:null};
  // Clock corrections preserve the remaining length of a cycle, and never
  // move a seed into the future. Old four-bed saves have no wet timestamp.
  const start=Math.min(now,Math.max(0,p.start));
  const duration=Math.max(0,Math.min(p.end-p.start,(legacyMinutes[p.id]||spec.minutes)*60000));
  const wet=Math.max(start,Math.min(now,integer(p.wet,Number.MAX_SAFE_INTEGER,start)));
  return {id:p.id,start,end:start+duration,watered:p.watered===true,wet,
    ...(spec.group==='flower'&&timestamp(p.bloomUntil)>start+duration&&p.bloomUntil<=wet+bloomSpan(p.id)?{bloomUntil:p.bloomUntil}:{}),
    ...(spec.group==='crop'&&p.companions===true?{companions:true}:{})};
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
  if(raw.custom===true&&Array.isArray(raw.groups)&&raw.groups.length===raw.plots.length&&
     raw.plots.length<=H.fieldLimit&&raw.groups.every(g=>H.fieldGroups.includes(g))){
    area.custom=true;
    area.groups=raw.groups.slice();
  }else if(Array.isArray(raw.groups)&&raw.groups.length===plotsCount&&
    ['flower','crop','fiber'].every(k=>raw.groups.filter(v=>v===k).length===area.groups.filter(v=>v===k).length)){
    area.groups=raw.groups.slice();
  }
  for(let i=0;i<area.groups.length;i++)area.plots.push(cleanPlant(raw.plots[i],now));
  if(Array.isArray(raw.roots)){
    // A migrated home may have both a full tray and a full invalid layout.
    const roots=raw.roots.slice(0,H.fieldLimit*2).map(p=>cleanPlant(p,now)).filter(p=>p.id);
    if(roots.length)area.roots=roots;
  }
  if(legacy)return area;
  for(const [id,p] of Object.entries(raw.pots||{}).slice(0,256)){
    const plant=cleanPlant(p,now,true);
    if(plant.id&&cleanId(id))area.pots[id]=plant;
  }
  if(Array.isArray(raw.nursery))area.nursery=raw.nursery.slice(0,256).map(p=>cleanPlant(p,now,true)).filter(p=>p.id);
  for(const [id,v] of Object.entries(raw.vases||{}).slice(0,256)){
    if(!cleanId(id)||!Array.isArray(v?.stems))continue;
    const stems=v.stems.slice(0,5).map(cleanStem).filter(Boolean);
    if(stems.length)(area.vases||={})[id]={stems};
  }
  for(const id of Object.keys(raw.feeders||{}).slice(0,256)){
    if(cleanId(id)&&raw.feeders[id]===1)(area.feeders||={})[id]=1;
  }
  const pic=raw.picnic;
  if(recipe(pic?.id)?.kind==='meal'&&integer(pic.qty,99))area.picnic={id:pic.id,qty:pic.qty};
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
  for(const k of [...ids,...additions]){
    const n=value.stock?.[k];
    if(ids.includes(k)||integer(n,cap(k)))g.stock[k]=Number.isSafeInteger(n)?Math.max(0,Math.min(cap(k),n)):0;
    const at=integer(value.firsts?.[k],8640000000000000);
    // Keep the first-crafted timestamp even after the last unit is spent.
    // It is history, not an inventory assertion, and must survive portable
    // validation so a legitimate stock decrease reaches rollback checks.
    if(at&&(crop(k)?.group==='flower'||recipe(k)?.group==='craft'))g.firsts[k]=at;
  }
  if(integer(value.compost,LIMIT))g.compost=value.compost;
  if(timestamp(value.firstSown))g.firstSown=Math.min(now,value.firstSown);
  if(integer(value.farmRevision,Number.MAX_SAFE_INTEGER))g.farmRevision=value.farmRevision;
  for(const [id,n] of Object.entries(value.dried||{}))if(flower(id)&&integer(n,999))(g.dried||={})[id]=n;
  const history=value.sharing;
  if(history?.contacts){
    const contacts={};
    for(const b of catalog.breeds){
      const c=history.contacts[b.id];
      if(timestamp(c?.at)&&integer(c.n,LIMIT))contacts[b.id]={at:c.at,n:c.n,liked:c.liked===true,guest:c.guest===true};
    }
    const letters=[];
    let mailSerial=Number.isSafeInteger(history.mailSerial)?Math.max(0,history.mailSerial):0;
    const ids=new Set();
    if(Array.isArray(history.letters))for(const l of history.letters){
      if(!timestamp(l?.at)||!validBreed(l.to)||!validBreed(l.from)||!recipe(l.id)||!edible(recipe(l.id),speciesOf(l.to))||
        !integer(l.qty,999)||!rewards.includes(l.gift))continue;
      const tracked=Number.isSafeInteger(l.mailId)&&l.mailId>0;
      if(tracked&&ids.has(l.mailId))continue;
      const mailId=tracked?l.mailId:++mailSerial;
      ids.add(mailId);mailSerial=Math.max(mailSerial,mailId);
      letters.push({at:l.at,from:l.from,to:l.to,id:l.id,qty:l.qty,gift:l.gift,guest:l.guest===true,
        mailId,read:!tracked||l.read===true,claimed:!tracked||l.claimed!==false,kept:l.kept===true});
    }
    if(Object.keys(contacts).length||letters.length)g.sharing={contacts,letters,mailSerial};
  }
  for(const b of catalog.breeds){
    const prev=value.previous?.[b.id];
    if(prev&&prev!=='wreath'&&catalog.items.some(i=>i.id===prev&&i.slot==='head'&&catalog.fits(i,b)))g.previous[b.id]=prev;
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
  // Portable saves require an exact round trip. An absent journal denotes
  // an existing household. Its old seed catalogue stays open permanently.
  if(value.stories?.v===1)g.stories=cleanJournal(value.stories);
  else delete g.stories;
  return g;
}
function progress(p,now=Date.now()){
  if(!p?.id)return {id:null,ready:false,watered:false,progress:0,remaining:0,phase:0};
  const remaining=Math.max(0,Math.ceil((p.end-now)/1000)),flower=crop(p.id).group==='flower';
  const ratio=remaining?Math.max(0,(now-p.start)/Math.max(1,p.end-p.start)):1;
  // wet=start is also used for seeds that have never received water. Keep
  // the old wilting deadline but don't show freshly sown dirt as saturated.
  const age=Math.max(0,(now-(p.wet??p.start))/dayLength);
  const soaked=p.watered||p.wet>p.start;
  const moisture=Math.max(0,soaked||age>=.82?1-age:.18+.19*(1-age/.82));
  const faded=flower&&!remaining&&now>=bloomEnd(p);
  const phase=faded?5:!remaining?4:ratio<.08?0:ratio<.32?1:ratio<.68?2:3;
  return {id:p.id,ready:!remaining,remaining,watered:p.watered,progress:ratio,phase,
    moisture,dry:age>.82,faded,canWater:age>=.3||!p.watered&&remaining>0,start:p.start,
    ...(p.companions?{companions:true}:{})};
}
function irrigate(p,now,inPot=false){
  if(!p?.id)return false;
  const row=progress(p,now);
  if(!row.canWater)return false;
  p.wet=now;
  // Watering a living potted flower prolongs its bloom. Once wilted it
  // needs pruning, and can still be harvested without losing any petals.
  if(inPot&&flower(p.id)&&row.ready&&!row.faded)p.bloomUntil=now+bloomSpan(p.id);
  if(!p.watered&&p.end>now){
    p.watered=true;
    p.end=now+Math.ceil(.7*(p.end-now));
  }
  return true;
}
// Consume one rain observation per quarter hour. Never use a forecast or
// turn the time spent off-line into additional showers.
function rain(g,weather,now=Date.now(),household,ongoing=false){
  if(!g?.homes||!Number.isFinite(weather?.rainRate)||weather.rainRate<.05||weather.preview||weather.manual)return false;
  const observed=weather.observedAt??weather.at??now;
  if(!Number.isFinite(observed)||observed>now+900000||now-observed>90*60000)return false;
  const bucket=Math.floor(Math.min(observed,now)/900000)*900000;
  if(bucket<g.rainedAt||bucket===g.rainedAt&&!ongoing)return false;
  // A newly planted seed can catch the same sustained shower as its
  // neighbours. Existing wet soil causes neither another boost nor a save.
  let changed=bucket!==g.rainedAt;
  g.rainedAt=bucket;
  for(const area of Object.values(g.homes))for(const p of area.plots)if(irrigate(p,now))changed=true;
  // The eave shelters the porch up to the drip line, even in a cutaway
  // view. Only the current placement matters, never the pot's saved
  // position on the storage shelf or the contents of the nursery tray.
  for(const layout of [household?.habitat,household?.otherHabitat]){
    if(!layout)continue;
    const home=g.homes[kindOf(layout)];
    for(const f of layout.items)if(f.type==='flowerpot'&&blueprint.outside(f,4.29)&&irrigate(home.pots[f.id],now,true))changed=true;
  }
  return changed;
}
// Sample only while visiting. No off-screen timer and no way to replay
// yesterday's rain. Real observations go through rain() when fetched.
function shower(config,now=Date.now(),garden=config?.garden,household=config){
  if(!garden?.homes)return false;
  const sky=seasons().scene(config,null,null,now);
  return !sky.realWeather&&!sky.welcoming&&rain(garden,sky,now,household,true);
}
const tastes={
  siamese:'pumpkinMeal',british:'gardenMeal',american:'riceMeal',orange:'tunaMeal',
  calico:'pawsMeal',tuxedo:'starMeal',ragdoll:'brothMeal',devon:'moonMeal',
  husky:'iceMeal',golden:'chewMeal',bichon:'chickenMeal',collie:'picnicMeal',
  samoyed:'goldenMeal',shiba:'jerkyMeal',yorkie:'beefMeal'
};
function favorite(breed,id){return tastes[breed]===id;}

// There is no streak, expiry or daily reset. Discovering different plants
// is a fallback for players who prefer not to host guests or feed birds.
// The two-colour daisy remains tied to a real letter (including old saves).
const seedRules={
  potato:[1],rice:[2],flax:[2],pea:[3],berry:[4,'taste'],turnip:[5,'picnic'],
  sunflower:[3,'bird'],viola:[4,'vase'],cosmos:[5,'bouquet'],snapdragon:[6],
  zinnia:[8,'dried'],bluebell:[10,'return']
};
const birdTypes=['dove','pigeon','parrot'];
const memoryKinds=['plant','harvest','taste','peck','picnic','arrange','dry','make'];
const newJournal=()=>({v:1,harvested:{},birds:{},events:[]});
function journal(g){
  return g.stories||={...newJournal(),legacy:true};
}
function cleanJournal(raw){
  const book=newJournal();
  for(const k of ['legacy','vase','bouquet','dried'])if(raw[k]===true)book[k]=true;
  for(const id of byId.keys()){
    const at=timestamp(raw.harvested?.[id]);
    if(at)book.harvested[id]=at;
  }
  for(const house of ['cat','dog']){
    const b=raw.birds?.[house];
    if(timestamp(b?.at)&&integer(b.n,LIMIT)&&key(b.item))book.birds[house]={
      at:b.at,n:b.n,item:b.item,...(birdTypes.includes(b.visitor)?{visitor:b.visitor}:{})
    };
  }
  if(Array.isArray(raw.events))for(const m of raw.events.slice(-24)){
    if(!memoryKinds.includes(m?.op)||!timestamp(m.at)||!validBreed(m.breed))continue;
    const {op,at,id,breed}=m;
    if(op==='taste'&&!edible(recipe(id),speciesOf(breed))||
       op==='make'&&!recipe(id)||
       op==='picnic'&&(!validBreed(m.to)||!edible(recipe(id),speciesOf(m.to)))||
       (op==='plant'||op==='harvest')&&!crop(id)||
       (op==='arrange'||op==='dry')&&!flower(id)||op==='peck'&&id!=='corn')continue;
    const row={op,at,id,breed};
    if(op==='picnic')row.to=m.to;
    if(op==='peck'&&birdTypes.includes(m.visitor))row.visitor=m.visitor;
    if(op==='taste'&&m.bowl===true)row.bowl=true;
    if(op==='taste'&&m.again===true)row.again=true;
    if((op==='plant'||op==='harvest')&&m.companions===true)row.companions=true;
    book.events.push(row);
  }
  return book;
}
function remember(book,entry){
  // A swipe over a row of the same plant makes a single entry. A burst
  // of planting can't displace the only record of a visit or first taste.
  const log=book.events;
  if(entry.op==='plant'||entry.op==='harvest'){
    const recent=log.findIndex(m=>m.op===entry.op&&m.id===entry.id&&m.breed===entry.breed&&
      entry.at>=m.at&&entry.at-m.at<60000);
    if(recent>=0)log.splice(recent,1);
  }
  const family=entry.op==='plant'||entry.op==='harvest'?['plant','harvest']:[entry.op];
  if(log.filter(m=>family.includes(m.op)).length>=6)log.splice(log.findIndex(m=>family.includes(m.op)),1);
  log.push(entry);
  if(log.length>24)log.shift();
}
function seedBook(g){
  const book=g.stories,open=!book||book.legacy;
  const picked=Object.keys(book?.harvested||{});
  const visits=Object.values(book?.birds||{}).reduce((n,b)=>n+b.n,0);
  const paths={vase:book?.vase,bouquet:book?.bouquet,dried:book?.dried,
    bird:visits>0,return:visits>=2,picnic:!!g.sharing,
    taste:Object.keys(tastes).some(id=>g.tastings?.[id]?.[tastes[id]])};
  const seeds=[],locked={};
  for(const c of crops){
    const [count,path]=seedRules[c.id]||[0];
    if(open||picked.length>=count||paths[path]||picked.includes(c.id))seeds.push(c.id);
    else locked[c.id]={more:count-picked.length,...(path?{path}:{})};
  }
  if(g.sharing)seeds.push(twin.id);
  else locked[twin.id]={path:'picnic'};
  return {seeds,locked,picked};
}
function flowering(home,layout,now){
  const ids=new Set();
  const add=p=>{
    if(flower(p?.id)&&p.end<=now&&now<bloomEnd(p))ids.add(p.id);
  };
  home.plots.forEach(add);
  for(const item of layout.items)if(item.type==='flowerpot'&&blueprint.outside(item,4.29))add(home.pots[item.id]);
  return [...ids];
}
function storyInfo(g,config,now){
  const layout=config.habitat,kind=kindOf(layout),life=config.household?.[kind];
  const visitors=birdTypes.flatMap(id=>{
    const entry=life?.wildlife?.[id];
    return entry?[{id,at:entry.at,count:entry.count,result:entry.result}]:[];
  }).sort((a,b)=>b.at-a.at);
  return {...seedBook(g),blooms:flowering(g.homes[kind],layout,now),
    birds:{n:0,...g.stories?.birds?.[kind]},visitors,dropIns:life?.dropIns!==false,
    memories:(g.stories?.events||[]).map(m=>({...m}))};
}
function withUnlocks(result,before,g){
  const known=seedBook(before).seeds;
  const unlocked=seedBook(g).seeds.filter(id=>!known.includes(id));
  if(unlocked.length)result.unlockedSeeds=unlocked;
  return result;
}
function recordSuccess(before,g,layout,req,now,breed,result){
  const {op,slot,item}=req;
  const kind=kindOf(layout),home=g.homes[kind],old=before.homes[kind];
  const entry={op,at:now,id:req.id,breed};
  if(op==='plant'||op==='water'||op==='harvest'||op==='prune'){
    result.crop=(op==='plant'?req.id:(item!=null?old.pots[item]:old.plots[slot])?.id);
  }
  if(op==='plant'){
    if((item!=null?home.pots[item]:home.plots[slot])?.companions)entry.companions=result.companions=true;
  }else if(op==='harvest'||op==='prune'){
    const prior=item!=null?old.pots[item]:old.plots[slot];
    entry.op='harvest';entry.id=prior.id;
    if(prior.companions)entry.companions=true;
    journal(g).harvested[entry.id]||=now;
  }else if(op==='peckCorn'){
    const book=journal(g),last=book.birds[kind];
    const n=Math.min(LIMIT,(last?.n||0)+1);
    const visitor=birdTypes.includes(req.visitor)?req.visitor:null;
    book.birds[kind]={n,item,at:now,...(visitor?{visitor}:{})};
    entry.op='peck';entry.id='corn';
    if(visitor)entry.visitor=visitor;
    result.visits=n;
  }else if(op==='shareMeal'||op==='guestBite'){
    entry.op='picnic';entry.to=req.to;
  }else if(op==='insertStem'||op==='dryStem'){
    const book=journal(g);
    book.vase=true;
    if(op==='dryStem')book.dried=true;
    if(new Set(home.vases[item].stems.map(s=>s.id)).size>=2)book.bouquet=true;
    entry.op=op==='dryStem'?'dry':'arrange';
  }else if(op==='craft')entry.op='make';
  else return;
  remember(journal(g),entry);
  withUnlocks(result,before,g);
}
// Called on a private draft at actual food contact, never while approaching.
// Keep the history bounded to a single timestamp for each recipe and pet.
function reaction(g,breed,id,now,bowl=false){
  const dog=speciesOf(breed)==='dog',like=favorite(breed,id);
  const seen=(g.tastings||={})[breed]||={};
  const prev=seen[id],first=!prev,recent=!!prev&&now-prev<120000;
  seen[id]=now;
  if(!recent)remember(journal(g),{op:'taste',id,breed,at:now,
    ...(bowl?{bowl:true}:{}),...(!first?{again:true}:{})});
  const pleased=like&&!recent;
  const action=pleased?(dog?'welcome_wag':'knead'):recent?'slow_blink':
    first?'head_tilt':dog?'look_up':'slow_blink';
  const familiar=pleased&&!first&&now-prev>=6*HOUR;
  return {action,seconds:familiar?4.6:pleased?3.7:recent?1.8:2.45,emote:pleased?'💕':recent?'':'♥',mode:'once'};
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
// The first continuous sowing gets a shared finish time. Preset seedlings,
// users returning to an old farm and transplants never consume this window.
function starterSeconds(g,now){
  if(!g.stories||g.stories.legacy)return 0;
  if(g.firstSown==null)return g.stories.events.some(e=>e.op==='plant')?0:75;
  const elapsed=now-g.firstSown;
  return elapsed>=0&&elapsed<8000?75-Math.floor(elapsed/1000):0;
}
function info(h){
  const {config,state}=h,g=config.garden,pet=state.pet,now=h.now();
  const layout=config.habitat,kind=kindOf(layout),home=g.homes[kind],species=speciesOf(pet.breed);
  const bowls=[],pots=[],vases=[],feeders=[];
  for(const item of layout.items){
    if(item.type==='flowerpot')pots.push({item:item.id,...progress(home.pots[item.id],now)});
    if(vaseType(item.type))vases.push({item:item.id,type:item.type,stems:copy(home.vases?.[item.id]?.stems||[])});
    if(item.type==='birdBowl')feeders.push({item:item.id,full:!!home.feeders?.[item.id]});
    const b=serving(home,item);
    if(!b)continue;
    const drink=b.id==='spring'||recipe(b.id)?.group==='soup';
    bowls.push({...b,item:item.id,capacity:vessel(b.type).capacity,drink,token:token(state,drink),
      favorite:favorite(pet.breed,b.id),tastedAt:g.tastings?.[pet.breed]?.[b.id]||0,
      suitable:b.id==='kibble'||b.id==='spring'||edible(recipe(b.id),species)});
  }
  const all=[...layout.items,...(layout.stored||[]),...(config.otherHabitat?.items||[]),...(config.otherHabitat?.stored||[])];
  const sharing=copy(g.sharing||{contacts:{},letters:[]});
  const friends=Object.values(sharing.contacts);
  const unlocked=friends.length>0;
  const stars=friends.length>=3||friends.some(c=>c.guest||c.liked&&c.n>=2);
  return {kind,breed:pet.breed,species,stories:storyInfo(g,config,now),
    plots:home.plots.map((p,i)=>({...progress(p,now),group:soilGroup(home,i)})),
    roots:(home.roots||[]).map(p=>({...progress(p,now),group:crop(p.id).group})),starter:starterSeconds(g,now),
    supplies,compost:g.compost||0,river:river.info(g,layout),plotRevision:home.revision,
    farmRevision:g.farmRevision||0,vases,feeders,dried:{...g.dried},picnic:home.picnic?{...home.picnic}:null,
    sharing:{...sharing,unlocked,stars,rewards,fullGifts:rewards.filter(id=>retained(g,id)>=cap(id)),
      neighbors:catalog.breeds.filter(b=>b.id!==pet.breed)
      .map(b=>({id:b.id,name:b.name,species:b.species,favorite:tastes[b.id]}))},
    pots,nursery:home.nursery.map(p=>progress(p,now)),bowls,
    stock:{...g.stock},firsts:{...g.firsts},petName:pet.name,crops:unlocked?[...crops,twin]:crops,recipes:recipes.filter(r=>r.id!=='starVase'||stars).map(r=>({...r,
      favorite:favorite(pet.breed,r.id),tastedAt:g.tastings?.[pet.breed]?.[r.id]||0,suitable:r.kind!=='meal'||edible(r,species),
      claimed:r.kind==='place'&&all.some(item=>item.type===r.id)})),
    world:config.littleWorld,wearing:state.outfit?.head==='wreath',
    placed:layout.items.some(f=>f.type==='hammock')};
}
function retained(g,id){
  let total=g.stock[id]||0;
  for(const area of Object.values(g.homes)){
    for(const b of Object.values(area.bowls))if(b.id===id)total+=b.qty;
    if(area.picnic?.id===id)total+=area.picnic.qty;
    if(id==='corn')total+=Object.keys(area.feeders||{}).length;
    if(flower(id))for(const v of Object.values(area.vases||{}))total+=v.stems.filter(s=>s.id===id&&!s.dried).length;
  }
  return total;
}
function changeStock(g,id,delta){
  g.stock[id]=(g.stock[id]||0)+delta;
  if(!g.stock[id]&&additions.includes(id))delete g.stock[id];
}
function releaseStem(g,stem){
  if(stem.dried){
    if(g.dried?.[stem.id]>=999)return false;
    (g.dried||={})[stem.id]=(g.dried[stem.id]||0)+1;
  }else{
    if(g.stock[stem.id]>=cap(stem.id))return false;
    changeStock(g,stem.id,1);
  }
  return true;
}
function removeEntry(home,field,id){
  delete home[field][id];
  if(!Object.keys(home[field]).length)delete home[field];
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
  for(const [id,v] of Object.entries(home.vases||{})){
    if(vaseType(present.get(+id)))continue;
    for(const stem of v.stems)if(!releaseStem(g,stem))return false;
    removeEntry(home,'vases',id);
  }
  for(const id of Object.keys(home.feeders||{})){
    if(present.get(+id)==='birdBowl')continue;
    if(g.stock.corn>=cap('corn'))return false;
    changeStock(g,'corn',1);
    removeEntry(home,'feeders',id);
  }
  return recipes.every(r=>(g.stock[r.id]||0)<=cap(r.id));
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
// Positions and plants must be committed in one save. The editor supplies
// only validated indices; it cannot invent a plant or its growth timestamp.
function editField(h,req,now){
  const {habitat:layout,garden:previous}=h.config;
  const kind=kindOf(layout),draft=copy(previous),home=draft.homes[kind];
  if(req.kind!==kind||req.breed!==h.state.pet.breed||req.plotRevision!==home.revision||
      req.farmRevision!==(draft.farmRevision||0)||home.revision>=Number.MAX_SAFE_INTEGER)return stale();
  const cells=H.cleanField(req.cells,layout);
  if(!cells)return no('这片地放不下');
  const old=home.plots,stored=home.roots||[],used=new Set(),next=[];
  for(const [i,c] of cells.entries()){
    const source=req.cells[i].source;
    if(source==null){next.push({id:null});continue;}
    if(!Number.isSafeInteger(source)||used.has(source))return stale();
    const plant=source<0?stored[-source-1]:old[source];
    if(!plant)return stale();
    if(plant.id&&crop(plant.id).group!==c.group&&
       !(source>=0&&H.fields(layout).cells[source]?.group===c.group))return stale();
    used.add(source);next.push(plant);
  }
  const roots=stored.filter((_,i)=>!used.has(-i-1));
  for(const [i,p] of old.entries())if(p.id&&!used.has(i))roots.push(p);
  if(roots.length>Math.max(H.fieldLimit,stored.length))return trayFull();
  if(roots.length)home.roots=roots;else delete home.roots;
  const nextLayout={...layout,field:cells};
  if(!new H.Floor(nextLayout,.36).connected())return no('给伙伴留一条小路');
  home.custom=true;
  home.revision++;
  home.groups=cells.map(c=>c.group);
  home.plots=next;
  draft.farmRevision=(draft.farmRevision||0)+1;
  h.config.habitat=nextLayout;
  h.config.garden=draft;
  if(!h.persist(true)){
    h.config.habitat=layout;h.config.garden=previous;
    return no('没有保存成功，请再试一次');
  }
  h.invalidateMind();
  return yes('田地整理好了');
}
function handlePlants(home,g,req,now,layout){
  const {op,slot,id}=req;
  const pot=key(req.item)&&layout.items.some(f=>f.id===req.item&&f.type==='flowerpot');
  const bed=Number.isInteger(slot)&&slot>=0&&slot<home.plots.length;
  const inPot=req.item!=null;
  if(inPot&&!pot||!inPot&&!bed)return no('这块地不在花园里');
  const p=inPot?home.pots[req.item]:home.plots[slot];
  const group=inPot?'flower':soilGroup(home,slot);
  if(!inPot&&req.plotRevision!==undefined&&req.plotRevision!==home.revision)return stale();
  if(!inPot&&home.custom&&req.plotRevision!==home.revision)return stale();
  if(op==='swapBeds'&&!inPot){
    const {destination}=req;
    if(home.custom||!Number.isInteger(destination)||destination<0||destination>=plotsCount||destination===slot||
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
    if(op==='plant'&&crop(id)?.group===group&&(id!==twin.id||g.sharing)){
      // Older clients and developer tools can still plant by id. The
      // interactive packet tray also checks that the discovery is current.
      if(req.seedBook===true&&!seedBook(g).seeds.includes(id))return stale();
      const seed=plant(id,now);
      if(!inPot&&req.starter===true&&starterSeconds(g,now)){
        g.firstSown??=now;
        seed.end=g.firstSown+75000;
      }
      if(group==='crop'&&flowering(home,layout,now).length>=2){
        seed.end=now+Math.ceil((seed.end-now)*.85);
        seed.companions=true;
      }
      // Compost is optional. Use it only on a real sow, never on a
      // transplant, rain tick or migration. Times are stored with the seed.
      if(!inPot&&g.compost){
        if(!--g.compost)delete g.compost;
        seed.end=now+Math.ceil((seed.end-now)*.8);
        replace(seed);return {...yes('种下啦'),enriched:true};
      }
      replace(seed);return yes('种下啦');
    }
    if(op==='transplant'&&group==='flower'){
      const n=req.index,stored=Number.isInteger(n)&&n>=0&&home.nursery[n];
      if(!stored||stored.id!==id||stored.start!==req.start)return stale();
      replace(home.nursery.splice(n,1)[0]);return yes('换好新家了');
    }
    return stale();
  }
  if(id!==undefined&&p.id!==id||req.start!==undefined&&p.start!==req.start)return stale();
  if(op==='movePot'&&flower(p.id)&&req.start===p.start&&req.id===p.id){
    const dest=req.destination;
    if(!key(dest)||home.pots[dest]||!layout.items.some(f=>f.id===dest&&f.type==='flowerpot'))return stale();
    replace({id:null});home.pots[dest]=p;
    return yes('已经带着根移到花盆了');
  }
  if(op==='water'){
    const before=p.end;
    if(!irrigate(p,now,inPot))return stale();
    return yes(p.end<before?'喝饱水了，长得更快啦':progress(p,now).faded?'土已浇湿，修剪后才会再开花。':'土壤湿润啦');
  }
  if(op==='lift'&&crop(p.id).group==='flower'){
    if(home.nursery.length>=256)return trayFull();
    home.nursery.push(p);replace({id:null});return yes('移到育苗盘了，长势会保留');
  }
  if(op==='prune'&&crop(p.id).group==='flower'&&p.end<=now){
    // Trim for another bloom. Picking instead collects all the flowers
    // once and makes room for a different seed.
    if(retained(g,p.id)>=cap(p.id))return no('背包装满了');
    changeStock(g,p.id,1);
    (g.firsts||={})[p.id]||=now;
    const sprout=plant(p.id,now);
    sprout.start-=Math.floor((sprout.end-sprout.start)*.46);
    sprout.end=now+Math.ceil(crop(p.id).minutes*60000*.54);
    replace(sprout);return yes('剪下一朵，等下一次花开');
  }
  if(op==='harvest'&&p.end<=now){
    const plus=crop(p.id).yield;
    if(retained(g,p.id)+plus>cap(p.id))return no('背包装满了');
    changeStock(g,p.id,plus);
    const straw=p.id==='rice'?Math.max(0,Math.min(2,cap('straw')-retained(g,'straw'))):0;
    if(straw)changeStock(g,'straw',straw);
    if(crop(p.id).group==='flower')(g.firsts||={})[p.id]||=now;
    replace({id:null});
    return {...yes('收进背包啦'),straw};
  }
  return stale();
}
const gardenOps=new Set(['compost','movePot','insertStem','adjustStem','removeStem','dryStem',
  'offerCorn','takeCorn','peckCorn','packPicnic','unpackPicnic','guestBite','shareMeal']);
function arrangeFlowers(home,g,layout,req){
  const {item,id,op,index}=req;
  if(!key(item)||!layout.items.some(f=>f.id===item&&vaseType(f.type)))return stale();
  const v=home.vases?.[item]||{stems:[]};
  if(op==='insertStem'){
    const stem=cleanStem(req);
    if(!stem||v.stems.length>=5)return stale();
    if(stem.dried){
      if(!g.dried?.[id])return stale();
      g.dried[id]--;
      if(!g.dried[id])removeEntry(g,'dried',id);
    }else{
      if(!g.stock[id])return stale();
      changeStock(g,id,-1);
    }
    v.stems.push(stem);(home.vases||={})[item]=v;
    return yes('插好啦');
  }
  const stem=Number.isInteger(index)&&v.stems[index];
  if(!stem||stem.id!==id)return stale();
  if(op==='adjustStem'){
    const next=cleanStem({...stem,height:req.height,turn:req.turn});
    if(!next)return stale();
    v.stems[index]=next;
    return yes('花枝调整好了');
  }
  if(op==='dryStem'){
    if(stem.dried)return stale();
    const stored=(g.dried?.[id]||0)+Object.values(g.homes).reduce((n,a)=>n+
      Object.values(a.vases||{}).reduce((sum,v)=>sum+v.stems.filter(s=>s.id===id&&s.dried).length,0),0);
    if(stored>=999)return no('背包装满了');
    stem.dried=true;
    return yes('做成干花啦');
  }
  if(!releaseStem(g,stem))return no('背包装满了');
  v.stems.splice(index,1);
  if(!v.stems.length)removeEntry(home,'vases',item);
  return yes('花枝已收回背包');
}
function offer(home,g,layout,req){
  const {item,op}=req;
  if(!key(item)||!layout.items.some(f=>f.id===item&&f.type==='birdBowl'))return stale();
  if(op==='offerCorn'){
    if(home.feeders?.[item]||!g.stock.corn)return stale();
    changeStock(g,'corn',-1);(home.feeders||={})[item]=1;
    return yes('小鸟碗里放好玉米了');
  }
  if(!home.feeders?.[item])return stale();
  if(op==='takeCorn')changeStock(g,'corn',1);
  removeEntry(home,'feeders',item);
  return yes(op==='takeCorn'?'收进背包啦':'小鸟吃到了玉米');
}
// Old letters were already credited. A new attachment and its receipt are
// committed together in the same household save, regardless of active home.
function editLetter(g,request,save){
  const row=g?.sharing?.letters?.find(m=>m.mailId===request?.mailId&&m.at===request.at&&m.to===request.to);
  if(!row||!['read','keep','claim'].includes(request.op))return 'stale';
  const old={...row},stock=g.stock[row.gift],revision=g.farmRevision;
  if(request.op==='claim'){
    if(row.claimed!==false)return 'claimed';
    if(retained(g,row.gift)>=cap(row.gift))return 'full';
    changeStock(g,row.gift,1);row.claimed=true;
    g.farmRevision=(g.farmRevision||0)+1;
  }else if(request.op==='read')row.read=true;
  else if(typeof request.kept==='boolean')row.kept=request.kept;
  else return 'stale';
  try{if(save()!==false)return 'ok';}catch{}
  Object.assign(row,old);
  if(stock===undefined)delete g.stock[row.gift];else g.stock[row.gift]=stock;
  if(revision===undefined)delete g.farmRevision;else g.farmRevision=revision;
  return 'failed';
}
function share(home,g,req,now,state){
  const {op,id,to,quantity}=req,meal=recipe(id);
  if(!meal||meal.kind!=='meal')return stale();
  if(op==='unpackPicnic'){
    if(home.picnic?.id!==id||g.stock[id]+home.picnic.qty>cap(id))return stale();
    changeStock(g,id,home.picnic.qty);delete home.picnic;
    return yes('余下的餐食已收回');
  }
  if(op==='packPicnic'){
    if(!integer(quantity,99)||g.stock[id]<quantity||home.picnic)return stale();
    changeStock(g,id,-quantity);home.picnic={id,qty:quantity};
    return yes('野餐篮装好了');
  }
  const guest=op==='guestBite';
  if(!validBreed(to)||state.pet.breed===to||!edible(meal,speciesOf(to)))return stale();
  const gift=guest?rewards.find(k=>retained(g,k)<cap(k)):req.gift;
  if(!guest&&(!integer(quantity,999)||g.stock[id]<quantity||!rewards.includes(gift)))return stale();
  if(guest){
    if(home.picnic?.id!==id||!home.picnic.qty)return stale();
    home.picnic.qty--;
    if(!home.picnic.qty)delete home.picnic;
  }else changeStock(g,id,-quantity);
  if(!gift||retained(g,gift)>=cap(gift))return no('背包装满了');
  const history=g.sharing||={contacts:{},letters:[]};
  const old=history.contacts[to];
  history.contacts[to]={at:now,n:Math.min((old?.n||0)+1,LIMIT),
    liked:favorite(to,id)||!!old?.liked,guest:guest||!!old?.guest};
  history.mailSerial=(history.mailSerial||0)+1;
  const letter={at:now,from:state.pet.breed,to,id,qty:guest?1:quantity,gift,guest,
    mailId:history.mailSerial,read:false,claimed:false,kept:false};
  history.letters.push(letter);
  return {...yes('收到一封爪印回信'),letter:{...letter}};
}
function work(g,layout,req,now,state){
  const {op,id}=req;
  const home=g.homes[kindOf(layout)];
  if(gardenOps.has(op)){
    if(req.farmRevision!==(g.farmRevision||0)||req.kind!==kindOf(layout)||req.breed!==state.pet.breed)return stale();
    g.farmRevision=(g.farmRevision||0)+1;
    if(op==='compost'){
      if(!(crop(id)||id==='straw')||!(g.stock[id]>=6)||(g.compost||0)>LIMIT-3)return stale();
      changeStock(g,id,-6);g.compost=(g.compost||0)+3;
      return yes('下次播种时自动用上');
    }
    if(op.endsWith('Stem'))return arrangeFlowers(home,g,layout,req);
    if(op.endsWith('Corn'))return offer(home,g,layout,req);
    if(op!=='movePot')return share(home,g,req,now,state);
  }
  if(op==='craft'){
    const r=recipe(id);
    if(!r)return no('没有这个配方');
    if(id==='starVase'){
      const friends=Object.values(g.sharing?.contacts||{});
      if(friends.length<3&&!friends.some(c=>c.guest||c.liked&&c.n>=2))return stale();
    }
    if(retained(g,id)>=cap(id))return no(cap(id)>1?'背包装满了':'已经做好啦');
    for(const [k,n] of Object.entries(r.cost))if((g.stock[k]||0)<n)return no('材料还不够');
    for(const [k,n] of Object.entries(r.cost))changeStock(g,k,-n);
    changeStock(g,id,1);
    g.farmRevision=(g.farmRevision||0)+1;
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
  if(r)reaction(g,s.pet.breed,b.id,now,true);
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
  const result={ok:true,qty:b.qty,revision:b.revision,token:now};
  return r?withUnlocks(result,original,g):result;
}
function act(h,req={}){
  const s=h.state,g=h.config.garden,now=h.now(),{op,id}=req||{};
  if(!s||h.docked||!req||typeof req!=='object')return invalid();
  if(req.kind&&req.kind!==kindOf(h.config.habitat)||req.breed&&req.breed!==s.pet.breed)return stale();
  // These buttons spend or toggle the item once per displayed revision.
  // Legacy requests may omit it. A saved command replay must not spend twice.
  if((op==='craft'||op==='serve'||op==='wear')&&req.farmRevision!==undefined&&
     req.farmRevision!==(g.farmRevision||0))return stale();
  if(op==='bite')return bite(h,req,now);
  if(op==='serve'){
    const r=recipe(id);
    if(r?.kind!=='meal'||g.stock[id]<1)return no('这份小餐吃完了');
    if(!edible(r,speciesOf(s.pet.breed)))return no('这份留给别的伙伴吧');
    if(s.sleeping)return no('等它睡醒再一起吃吧');
    if(r.group==='soup'?s.stats.hydration>=94:s.stats.fullness>=94)return no('已经吃饱喝足啦');
    if(!h.serveMeal(r))return no('这次先留着吧');
    return withUnlocks(yes(favorite(s.pet.breed,id)?'是最喜欢的味道！':'一起吃饭真开心',true),g,h.config.garden);
  }
  if(op==='wear'&&id==='wreath'&&g.stock.wreath){
    const wear=s.outfit.head!=='wreath';
    const previous=g.previous[s.pet.breed],old=s.outfit;
    const draft={...g,previous:{...g.previous},farmRevision:(g.farmRevision||0)+1};
    if(wear)draft.previous[s.pet.breed]=old.head;
    h.config.garden=draft;
    s.outfit=catalog.outfit(s.pet.breed,{...old,head:wear?'wreath':previous||'none'});
    if(!h.persist(true)){
      s.outfit=old;h.config.garden=g;
      return no('没有保存成功，请再试一次');
    }
    h.invalidateMind();
    h.publish('reset',copy({state:s,changed:false,outfitOnly:true}));
    h.broadcast();
    return yes(wear?'戴上小花冠了':'小花冠收好啦',true);
  }
  if(!h.config.littleWorld)return no('去小小世界试试吧');
  if(op==='editField')return editField(h,req,now);
  const draft=copy(g),result=river.actions.has(op)?
    river.act(draft,h.config.habitat,req,now,s,h.config):work(draft,h.config.habitat,req,now,s);
  if(!result.ok)return result;
  recordSuccess(g,draft,h.config.habitat,req,now,s.pet.breed,result);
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
return {editLetter,crops,supplies,recipes,placeables,clean,fresh,progress,favorite,reaction,recipe,info,act,reconcile,rain,shower,nutrition};
});
