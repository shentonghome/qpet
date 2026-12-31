// Domestic preferences are tied to a pet, not the save slot's current occupant.
// The same small vocabulary feeds offline choices, gestures and the model view.
(function(root,make){
  if(typeof module==='object'&&module.exports)module.exports=make(require('./catalog'),require('./blueprint').outside);
  else root.QPetHomeHabits=make(root.QPetCatalog,p=>root.QPetBlueprint.outside(p));
})(globalThis,function(catalog,outside){
'use strict';
const profiles={
  siamese:['守在窗边找斑鸠，爱追着鱼影看，在阳光下眯眼。',{table:11,aquarium:12,bath:4,rug:3.2}],
  british:['爱占沙发软角，睡足了才慢慢伸展。',{sofa:16,cushion:6,hammock:7,bed:4}],
  american:['巡查新来的家具，喜欢贴着柜边东闻西看。',{books:9,desk:5,box:3.3,pantry:6,wool:2.1}],
  orange:['饭碗一响就侧耳，循着香味钻进厨房。',{dish:12,pantry:7,fridge:2,mat:3.4}],
  calico:['镜前歪头找漂亮角度，闻过花再到软垫理腮毛。',{mirror:14,flower:7,cushion:6,plant:3}],
  tuxedo:['蹲在纸箱边埋伏，忽然蹿出去，又若无其事地看爪子。',{box:9,round:4,wool:2.9,ball:2.3}],
  ragdoll:['喜欢陷进软床，挨着小玩偶安静地搁下巴。',{bed:14,nest:5,hammock:9,cushion:5}],
  devon:['爬高追光，两只耳朵轮流听，闹累了钻进被窝。',{tree:6,fridge:4,desk:3,bed:4}],
  husky:['爱在凉地板摊开身子，窗边听见动静会昂头长嚎。',{mat:11,bench:5,bath:4,water:5,round:3}],
  golden:['爱把球送回来，趴在通往花园的门边等人。',{ball:6,wool:3,basket:3.8,rug:6,bench:4}],
  bichon:['喜欢依偎软玩偶，会在窝边抬脸讨摸摸。',{nest:12,sofa:7,cushion:7,mat:3}],
  collie:['盯住四散的球，压低前身，左右照应。',{ball:8,wool:4,basket:4.5,round:4,bench:3}],
  samoyed:['喜欢在花园草丛里打滚，遇见雪格外兴奋。',{tent:7,flower:6,cushion:5,bench:4,bath:3}],
  shiba:['爱在安静的角落藏玩具，转身后还会偷偷回望。',{tent:9,nest:7,bench:5,ball:3.6,basket:2.45}],
  yorkie:['爱卧在温暖的高垫上，听到门口动静先竖耳。',{bench:10,sofa:9,hearth:6,lamp:3.5,bed:4}]
};
// Entry weights express affinities, never scripted commands. A missing piece
// of furniture removes that choice without creating a fake substitute.
function weight(layout,pet,f,now,sky){
  const id=pet.breed,profile=Object.hasOwn(profiles,id)&&profiles[id];
  if(!profile)return 1;
  const memory=layout.memories?.[id];
  const recent=memory?.recent?.indexOf(f.id)??-1;
  const corner=memory?.places.find(p=>p.id===f.id);
  let w=likes(id,f.type);
  if(id==='american'&&news(layout,now)?.includes(f.id))w*=5;
  if(outside(f)){
    if(id==='samoyed')w*=sky==='snow'?3.1:1.55;
    if(sky==='rain')w*=.34;
    if(id==='husky'&&sky==='snow')w*=2;
  }
  if(id==='siamese'&&f.type==='table'&&!byWindow(f))w*=.24;
  if(corner)w*=1+Math.min(7,corner.n)*.056+(corner.period===period(now)?.29:0);
  if(recent>=0)w*=[.25,.51,.71,.91][recent];
  return w;
}
// The builder supplies the ledges that are really present in this house.
// Do not cache an item id: a cabinet can be moved, stored, or rotated.
let windows=[];
function useWindows(list){windows=Array.isArray(list)?list:[];}
function windowFor(f,list=windows){
  if(!f||!['table','bench','desk','windowseat','shelf','rattan'].includes(f.type))return;
  let best,score=Infinity;
  for(const p of list){
    const x=f.x-p.x,z=f.z-p.z,inward=x*p.nx+z*p.nz,side=x*p.nz-z*p.nx;
    if(inward<.29||inward>1.66||Math.abs(side)>Math.min(1.14,(p.w||1.21)*.74))continue;
    const d=Math.hypot(inward,side);
    if(d<score){score=d;best=p;}
  }
  return best;
}
const byWindow=f=>!!windowFor(f);
const period=now=>Math.floor(new Date(now).getHours()/6);
function sky(weather){
  const condition=typeof weather==='string'?weather:weather?.condition;
  if(typeof condition==='string'){
    if(/雪|snow/i.test(condition))return 'snow';
    if(/雨|rain|drizzle|storm/i.test(condition))return 'rain';
    if(/阴|云|cloud|fog/i.test(condition))return 'cloud';
    if(/晴|sun|clear/i.test(condition))return 'clear';
  }
}
// A position never contains an executable plan or a raw route. Restore
// supports and derive a new route from the current house's collision map.
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z)&&Math.max(Math.abs(p.x),Math.abs(p.z))<=32?
  {x:p.x,z:p.z,...(p.deck===1?{deck:1}:{})}:undefined;
const reasons=new Set(['pause','save','depart','arrive','edit','cancel','resume','call','land']);
function cleanPosition(record,layout,breed){
  const xy=point(record),kind=layout?.kind||'cat';
  if(!xy||record.v!==1||!Object.hasOwn(profiles,breed)||record.breed!==breed||record.kind!==kind||
    !Number.isSafeInteger(record.savedAt)||record.savedAt<0||record.savedAt>8640000000000000||
    !Number.isFinite(record.heading)||!Number.isFinite(record.y)||record.y<0||record.y>(layout.plan?.stairs?5.2:4))return;
  const r={v:1,breed,kind,savedAt:record.savedAt,...xy,y:record.y,heading:Math.max(-Math.PI,Math.min(Math.PI,record.heading))};
  if(!layout.plan?.stairs)delete r.deck;
  if(record.stair===true&&layout.plan?.stairs)r.stair=true;
  if(reasons.has(record.reason))r.reason=record.reason;
  if(record.resting===true)r.resting=true;
  const locate=p=>p&&Number.isSafeInteger(p.id)&&layout.items.find(f=>f.id===p.id&&p.type===f.type);
  const seat=locate(record.perch),ground=point(record.ground);
  // A litter tray is only a temporary stop, never a place to resume a nap.
  if(seat&&seat.type!=='litter'&&ground&&seat.x===record.perch.x&&seat.z===record.perch.z&&seat.q===record.perch.q&&
    !!seat.deck===!!r.deck&&!!ground.deck===!!r.deck){
    const {id,type,x,z,q}=seat;
    const level=record.perch.level;
    r.perch={id,type,x,z,q,level:Number.isInteger(level)&&level>=0&&level<3?level:0,...(seat.deck?{deck:1}:{})};
    r.ground=ground;
    const rest=record.rest;
    if(!record.goal&&['lie','loaf','loaf_paws','curl','sit','chin_rest','slow_blink','listen'].includes(rest?.action)&&
      Number.isFinite(rest.left)&&rest.left>0)r.rest={action:rest.action,left:Math.min(60,rest.left)};
  }else if(!r.stair&&(r.y>.001||record.perch||r.deck)){
    if(ground){delete r.deck;Object.assign(r,ground);}
    if(!layout.plan?.stairs)delete r.deck;
    r.y=r.deck?3:0;
  }
  const goal=record.goal;
  if(goal){
    const target=point(goal),f=locate(goal);
    if(f&&f.type!=='litter')r.goal={id:f.id,type:f.type};
    else if(target&&!goal.id&&(!target.deck||layout.plan?.stairs))r.goal=target;
    if(r.goal){
      if(goal.near===true)r.goal.near=true;
      if(goal.manual===true)r.goal.manual=true;
      if(goal.swift===true)r.goal.swift=true;
      const face=point(goal.face);
      if(face)r.goal.face=face;
      const order=record.order,site=point(order?.site);
      if(f&&['dish','water','waterBowl'].includes(f.type)&&order?.item===f.id&&
         order.kind===kind&&order.breed===breed&&site&&Number.isFinite(order.site.q)&&
         Number.isSafeInteger(order.revision)&&order.revision>=0&&Number.isSafeInteger(order.token)&&order.token>=0)
        r.order={item:f.id,kind,breed,revision:order.revision,token:order.token,site:{...site,q:order.site.q}};
    }
  }
  return r;
}
function clean(data,layout){
  if(data?.positions&&typeof data.positions==='object'){
    for(const {id} of catalog.breeds)if(Object.hasOwn(data.positions,id)){
      const record=cleanPosition(data.positions[id],layout,id);
      if(record)(layout.positions||={})[id]=record;
    }
  }
  const items=new Map(layout.items.map(i=>[i.id,i.type]));
  const memories={};
  for(const {id} of catalog.breeds){
    if(!data.memories||!Object.hasOwn(data.memories,id))continue;
    const row=data.memories[id];
    if(!Array.isArray(row?.places))continue;
    const places=[];
    for(const p of row.places.slice(0,16)){
      if(!items.has(p?.id)||items.get(p.id)!==p.type||p.type==='litter'||places.some(q=>q.id===p.id)||
          !Number.isSafeInteger(p.n)||p.n<=0)continue;
      places.push({id:p.id,type:p.type,n:Math.min(30,p.n),period:[0,1,2,3].includes(p.period)?p.period:0});
      if(places.length===8)break;
    }
    const lastTray=Number.isSafeInteger(row.lastTray)&&row.lastTray>0?row.lastTray:0;
    if(!places.length&&!lastTray)continue;
    const recent=Array.isArray(row.recent)?[...new Set(row.recent.slice(0,8))].filter(k=>places.some(p=>p.id===k)).slice(0,4):[];
    memories[id]={places,recent};
    if(lastTray)memories[id].lastTray=lastTray;
  }
  if(Object.keys(memories).length)layout.memories=memories;
  const changes=data.changes;
  if(Number.isSafeInteger(changes?.at)&&changes.at>0&&Array.isArray(changes.ids)){
    const ids=[...new Set(changes.ids.slice(0,8))].filter(id=>items.has(id)).slice(0,3);
    if(ids.length)layout.changes={at:changes.at,ids};
  }
}
function notice(layout,old,now){
  const prior=new Map(old.items.map(f=>[f.id,f]));
  const ids=layout.items.filter(f=>{
    const before=prior.get(f.id);
    return !before||['type','x','z','q','color'].some(k=>before[k]!==f[k]);
  }).sort((a,b)=>Number(prior.has(a.id))-Number(prior.has(b.id))).map(f=>f.id).slice(0,3);
  if(ids.length)layout.changes={at:now,ids};
}
function news(layout,now){
  const c=layout.changes;
  return c&&now>=c.at&&now-c.at<180000?c.ids:undefined;
}
function visit(layout,breed,item,now){
  if(!Object.hasOwn(profiles,breed))return;
  const memory=((layout.memories||={})[breed]||={places:[],recent:[]});
  // A bathroom trip does not make a favourite corner, even with several trays.
  if(item.type==='litter'){memory.lastTray=now;return;}
  const past=memory.places.find(p=>p.id===item.id&&p.type===item.type);
  const mark={id:item.id,type:item.type,n:Math.min(30,(past?.n||0)+1),period:period(now)};
  // Keep a favourite even if the animal spends a whole afternoon exploring.
  const places=memory.places.filter(p=>p.id!==item.id);
  if(places.length>=8){
    const lightest=Math.min(...places.map(p=>p.n));
    places.splice(places.map(p=>p.n).lastIndexOf(lightest),1);
  }
  memory.places=[mark,...places];
  memory.recent=[mark.id,...memory.recent.filter(i=>i!==mark.id&&places.some(p=>p.id===i))].slice(0,4);
}
function trayReady(layout,pet,now=Date.now()){
  const last=layout.memories?.[pet.breed]?.lastTray;
  return !last||now<last||now-last>=20*60000;
}
function interest(layout,pet,now,weather){
  const memory=layout.memories?.[pet.breed],favorite=memory?.places.filter(p=>p.n>=2).sort((a,b)=>b.n-a.n)[0];
  return {favorite:favorite?.id,recent:memory?.recent.slice(0,3),changed:news(layout,now),
    toy:layout.traces?.[pet.breed]?.toy?.[0]?.id,sky:sky(weather)};
}
function character(id){return Object.hasOwn(profiles,id)?profiles[id][0]:undefined;}
function likes(breed,type){
  if(!Object.hasOwn(profiles,breed))return 1;
  const prefs=profiles[breed][1];
  return Object.hasOwn(prefs,type)?prefs[type]:1;
}


// All numbers are relative to arrival, in seconds. A beat only owns the
// animal's body. Navigation, contact sounds and care stay on their own clocks.
const stories={
  sill:[['listen',2.2],['look',3.8],['sit',4.5],['look',3.9],['listen',4.6],['sit',4.1],['look',3.1],['look_up',1.6],['look_back',2.6]],
  fishing:[['sit',2.4],['look',4.5],['listen',2.1],['look_back',2.4]],
  patch:[['sniff',2],['loaf_paws',6.9],['slow_blink',2.7]],
  velvet:[['loaf_paws',7.2],['yawn',3.1],['stand',3.2],['loaf',5.6]],
  patrol:[['listen',1.8],['sniff',2.7],['look_back',2.8]],
  pantry:[['listen',1.8],['sniff_food',3.6],['look_up',2.4],['meow',1.8]],
  vanity:[['head_tilt',2.7],['cheek_fluff',4.2],['pretty_pose',4],['slow_blink',1.7]],
  bouquet:[['sniff',3.4],['head_tilt',2.2],['look_back',2.2]],
  powder:[['groom',4.8],['pretty_pose',3.6],['sit',3.4]],
  ambush:[['look',2],['sit',3],['paw_mystery',3.4]],
  sprint:[['pretend',3.6],['look_back',2.2],['sit',3.2]],
  blanket:[['pillow_chin',4.8],['lie',8.2],['slow_blink',3]],
  firefly:[['listen',2.1],['ear_scout',4.5],['look_up',1.8],['sit',1.2]],
  burrow:[['sniff',2],['curl',8],['slow_blink',2.6]],
  cool:[['head_tilt',2.3],['lie',7.4],['chin_rest',5.3]],
  north:[['listen',2.3],['look_up',2.1],['howl',3.4],['head_tilt',2.3]],
  fetch:[['sniff',2.1],['play_bow',2.8],['welcome_wag',2.7]],
  doorstep:[['listen',2.3],['welcome_wag',2.2],['chin_rest',6.4]],
  teddy:[['sit',2.4],['lie',6.6],['head_tilt',3.8]],
  roundup:[['herd_watch',2.6],['play_bow',3.4],['look',2.8]],
  meadow:[['sniff',2.2],['roll',3.7],['sunny_smile',3.1]],
  cache:[['sniff',2.7],['look',2.4],['secret_look',3.4]],
  den:[['lie',6.4],['look_back',2.8],['chin_rest',3.9]],
  footfall:[['listen',3.4],['head_tilt',2.7],['look_back',2.5],['sit',4.6]],
  fireside:[['sit',3],['lie',5.3],['chin_rest',4.9]],
  reflection:[['look',2.1],['head_tilt',2.5],['slow_blink',2.8]],
  sunny:[['sunny_smile',3.2],['lie',5.3],['listen',2.7]],
  rediscover:[['sniff',2.1],['lovie',7.5],['look_back',2.6]]
};
const routines={
  siamese:{table:'sill',aquarium:'fishing',bath:'fishing',rug:'patch'},
  british:{sofa:'velvet',bed:'velvet'},
  american:{books:'patrol',pantry:'patrol',desk:'patrol',lamp:'patrol',plant:'patrol'},
  orange:{dish:'pantry',pantry:'pantry'},
  calico:{mirror:'vanity',flower:'bouquet',plant:'bouquet',cushion:'powder'},
  tuxedo:{box:'ambush',round:'sprint',rug:'sprint'},
  ragdoll:{bed:'blanket',nest:'blanket',hammock:'blanket'},
  devon:{tree:'firefly',fridge:'firefly',bed:'burrow'},
  husky:{mat:'cool',round:'cool',bench:'north',rug:'north'},
  golden:{basket:'fetch',ball:'fetch',wool:'fetch',rug:'doorstep'},
  bichon:{nest:'teddy',sofa:'teddy',cushion:'teddy'},
  collie:{basket:'roundup',ball:'roundup',wool:'roundup'},
  samoyed:{flower:'meadow',tent:'sunny',cushion:'sunny'},
  shiba:{basket:'cache',ball:'cache',wool:'cache',tent:'den',nest:'den'},
  yorkie:{bench:'footfall',sofa:'footfall',bed:'footfall',hearth:'fireside'}
};
function scene(breed,item){
  if(!item||!Object.hasOwn(routines,breed))return;
  if(breed==='siamese'&&byWindow(item))return 'sill';
  const row=routines[breed];
  const id=Object.hasOwn(row,item.type)?row[item.type]:item.type==='mirror'?'reflection':undefined;
  if(id==='sill'&&!byWindow(item))return;
  if(id==='meadow'&&!outside(item))return;
  return id;
}
function availableScene(breed,item,weather){
  const id=scene(breed,item);
  if(id==='sill'&&(weather?.isDay===false||sky(weather)==='rain'))return;
  if(id==='meadow'&&sky(weather)==='rain')return 'sunny';
  return id;
}
function script(id){
  if(!Object.hasOwn(stories,id))return;
  const beats=stories[id];
  return {id,beats,duration:beats.reduce((sum,b)=>sum+b[1],0)};
}
const scenes={
  sill:'盯着窗外的斑鸠',fishing:'追看鱼影',patch:'趴在地毯上',velvet:'在软角伸懒腰',
  patrol:'巡视家具',pantry:'闻食物的味道',vanity:'照镜子理腮毛',bouquet:'闻花',powder:'理毛',
  ambush:'藏在纸箱里',sprint:'突然跑开又装作没事',blanket:'依偎玩偶',firefly:'在高处追光',burrow:'钻被窝',
  cool:'趴着纳凉',north:'抬头听风',fetch:'等你一起追球',doorstep:'守候在门边',teddy:'抱着玩偶',
  roundup:'看住散开的球',meadow:'在草地打滚',cache:'守着自己的玩具',den:'赖在自己的角落',
  footfall:'侧耳听门口',fireside:'卧在暖炉边',sunny:'趴在垫上微笑',reflection:'好奇地看着镜子',rediscover:'重逢自己的玩具'
};
const sounds={
  'dove-coo':'斑鸠咕咕叫','dove-wings':'扑翅声',place:'家具落地',build:'敲打声',finish:'布置完成的轻响',
  bounce:'球弹跳',plant:'拨土声',water:'浇水声',harvest:'采摘声',weave:'编织声',cook:'做饭声',serve:'摆碗声'
};
const label=(table,id)=>typeof id==='string'&&Object.hasOwn(table,id)?table[id]:undefined;
const sound=id=>label(sounds,id),sceneName=id=>label(scenes,id);
const domestic=new Set(Object.values(stories).flat().map(([action])=>action));
function storyAction(id){return domestic.has(id);}
return {sound,sceneName,weight,visit,clean,cleanPosition,useWindows,windowFor,notice,news,character,interest,scene,availableScene,script,storyAction,sky,likes,trayReady};
});
