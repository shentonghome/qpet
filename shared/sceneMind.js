// A shared, deliberately small projection of what this animal can see.
// No camera coordinates, imported labels, guest conversations or location metadata.
(function(root,make){
  if(typeof module==='object'&&module.exports)
    module.exports=make(require('./petCore'),require('./habitat'),require('./garden'),require('./seasons'));
  else root.QPetSceneMind=make(root.QPetCore,root.QPetHabitat,root.QPetGarden,root.QPetSeasons);
})(globalThis,function(core,H,G,S){
'use strict';
const names={dove:'珠颈斑鸠',pigeon:'鸽子',parrot:'鹦鹉',squirrel:'松鼠',butterfly:'蝴蝶',
  ladybug:'瓢虫',dragonfly:'蜻蜓',firefly:'萤火虫',snail:'蜗牛',cricket:'蟋蟀'};
const phases={prepare:'准备',ready:'等主人抛出',fly:'飞行中',chase:'追逐中',grab:'正在拾取',back:'正叼回来',drop:'正在放下',won:'已交还',call:'回应召唤'};
const critter={leaving:'离开中',arriving:'刚到',eating:'在吃东西',visiting:'在花园'};
const toys={disc:'飞盘',ball:'小球',bird:'布鸟'};
const moments={paper:'纸飞机正在飞',pilot:'主人带我散步',studio:'主人正在布置',waiting:'主人在等时间过去',fishing:'主人在河边垂钓'};
const places={fire:'炉边暖和',sun:'晒得到太阳',cold:'凉飕飕',snow:'积雪',wet:'湿滑',hot:'有些热',dry:'室内干燥',open:'露天',cover:'有遮蔽'};
const events={depart:'动身',arrive:'已到达',cancel:'途中被打断',fetch:'已交还',call:'主人刚召唤',
  visitor:'来过',story:'正在玩',storyEnd:'刚结束'};
const known=(dict,key)=>typeof key==='string'&&Object.hasOwn(dict,key)?dict[key]:undefined;
const count=(n,max=100)=>Number.isFinite(n)?Math.min(max,Math.max(0,Math.floor(n))):0;
const sample=(arr,n=3)=>Array.isArray(arr)?arr.slice(0,n):[];
const room=H.regionName;
const breed=id=>known(core.catalog.byId,id)?.name;
const label=id=>known(H.catalog,id)?.name;
// A moved sofa can keep the same id and type. Compare its local transform
// without serializing any room coordinates into model requests or saves.
const contacts=new WeakMap();
// Validate at the IPC boundary before retaining anything in the main process.
function live(raw,layout){
  const {visitor,game,action}=raw||{};
  const item=id=>Number.isSafeInteger(id)&&layout.items.find(f=>f.id===id);
  const guests=sample(raw?.guests,2).filter(g=>breed(g?.breed)).map(g=>({
    breed:g.breed,room:room(g.room)?g.room:undefined,leaving:g.leaving===true,moving:g.moving===true,
    pose:known(core.ACTIONS,g.pose)?g.pose:undefined,near:g.near===true,...(g.deck===1?{deck:1}:{})
  }));
  const activity=known(moments,raw?.activity)?raw.activity:undefined;
  return {guests,activity,destination:item(raw?.destination)?.id,goal:item(raw?.goal)?.id,occupied:sample(raw?.occupied,8).filter(id=>item(id)),
    focused:sample(raw?.focused,2).filter(id=>item(id)),
    visitor:known(names,visitor?.id)&&known(critter,visitor.state)?
      {id:visitor.id,state:visitor.state,near:visitor.near===true,familiar:visitor.familiar===true}:null,
    game:known(toys,game?.id)&&known(phases,game.phase)?{id:game.id,phase:game.phase,round:count(game.round)}:null,
    action:known(events,action?.kind)?{kind:action.kind,item:item(action.item)?.id,
      subject:known(names,action.subject)||known(toys,action.subject)?action.subject:undefined}:null};
}
function observe(data,state,home,raw,sky,now=Date.now()){
  const layout=data?.habitat;
  if(!layout||!home||!Array.isArray(home.items)||!state)return home;
  const life=data.household?.[layout.kind];
  const facts=live(raw,layout);
  const occupied=new Set(facts.occupied);
  const items=home.items.filter(o=>!occupied.has(o.id));
  // A distant or duplicate furnishing under the lens gets its own entry
  // even when another chair of the same type already made the shortlist.
  const selected=[...new Set([facts.action?.item,...facts.focused].filter(Boolean))];
  for(const id of selected.reverse()){
    if(occupied.has(id))continue;
    const at=items.findIndex(o=>o.id===id);
    if(at>=0){items.unshift(...items.splice(at,1));continue;}
    const f=layout.items.find(o=>o.id===id),use=H.affordance(f,state.pet,layout,now);
    if(use)items.unshift({id,type:f.type,room:H.regionAt(layout,f),use,deck:H.deckOf(f)});
  }
  if(items.length>32)items.length=32;
  const garden=data.garden?.homes?.[layout.kind]&&G.info({config:data,state,now:()=>now});
  const water=!!sky?.ground;
  const climate=sky&&!sky.preview?S.profile(sky):null;
  const fresh=climate&&Number.isFinite(sky.tempC);
  const see=state.pet.breed;
  const scene={...facts,
    kind:layout.kind,style:H.styleOf(layout),deck:home.deck===1?1:0,local:home.local,
    tankStock:items.some(f=>f.type==='aquarium')&&garden?.river?.tank?Math.min(garden.river.tank.length,999):undefined,
    spots:items.filter(o=>known(places,o.air)&&!['dry','open'].includes(o.air)).slice(0,7)
      .map(o=>({id:o.id,type:o.type,air:o.air})),
    inside:life?{fire:layout.items.some(f=>f.type==='hearth')?life.fireLit!==false:null,open:life.windowOpen===true}:undefined,
    guests:facts.guests.filter(v=>v.breed!==see).map(g=>({...g,
      resident:!!life?.residents?.includes(g.breed),count:count(state.friends?.[g.breed]?.count)})),
    objects:layout.items.filter(f=>occupied.has(f.id)||f.id===facts.action?.item||f.id===facts.destination||f.id===facts.goal).map(f=>({id:f.id,type:f.type})),
    bowls:garden?.bowls.map(b=>({qty:b.qty,drink:b.drink,suitable:b.suitable,occupied:occupied.has(b.item)})),
    garden:garden&&[...garden.plots,...garden.pots].flatMap((p,i)=>{
      if(!p.id)return [];
      const plot=i<garden.plots.length&&H.fields(layout).plots[i],flower=G.crops.find(c=>c.id===p.id)?.group==='flower';
      return [{id:p.id,dry:p.dry,faded:p.faded,ready:p.ready,phase:p.phase,flower,
        location:!plot?'盆栽':plot.z<9?'近门':plot.z>14?'近河':plot.x<0?'西园':'东园'}];
    }).sort((a,b)=>Number(b.dry)-Number(a.dry)||Number(b.ready)-Number(a.ready)).slice(0,6),
    sky:climate?{temp:fresh?Math.round(climate.tempC):null,wind:climate.windSpeed,rain:climate.rainRate,
      simulated:sky.realWeather===false,season:known({spring:'春',summer:'夏',autumn:'秋',winter:'冬'},sky.season),
      night:sky.isDay===false,virtualTime:sky.realTime===false,
      snow:climate.snowRate,ground:water&&sky.ground.snow>.12,wet:water&&sky.ground.wet>.12}:undefined};
  const result={...home,items,scene};
  contacts.set(result,new Map(layout.items.map(f=>[f.id,[f.type,f.x,f.z,f.q,f.deck||0,f.on||0].join('/')])));
  return result;
}
function company(home){
  const scene=home?.scene;
  if(!scene||scene.activity||scene.game||scene.goal||scene.destination)return [];
  return sample(scene.guests,2).filter(g=>breed(g?.breed)&&!g.leaving&&!g.moving&&
    !['sleep','paws_sleep','nod_off','eat','drink','dig'].includes(g.pose));
}
function describe(scene){
  if(!scene||typeof scene!=='object')return;
  const {visitor,game,action,inside,sky}=scene;
  const objectName=id=>Number.isInteger(id)?label(sample(scene.objects,12).find(f=>f?.id===id)?.type):null;
  const when=known(events,action?.kind);
  const people=sample(scene.guests,2).filter(v=>breed(v?.breed)).map(v=>[
    breed(v.breed),v.resident?'同住':'来客',v.near?'身边':v.deck===1?'楼上·'+(room(v.room)||'房间'):room(v.room),v.leaving?'告别':v.moving?'走动':known(core.ACTIONS,v.pose)?v.pose:'在场',
    count(v.count)>0?'相遇'+count(v.count)+'次':'刚认识']);
  const bowls=sample(scene.bowls,6).filter(Boolean).map(b=>[b.drink?'水或汤':'食物',count(b.qty,30),b.occupied?'有伙伴在用':b.suitable?'可用':'不合口味']);
  const garden=sample(scene.garden,4).filter(p=>p?.id).flatMap(p=>{
    const plant=G.crops.find(c=>c.id===p.id);
    if(!plant)return [];
    const phase=p.faded?'花谢':p.ready?(p.flower?'开花':'成熟'):['刚播种','幼苗','长高了',p.flower?'有花苞':'快成熟了'][count(p.phase,3)];
    return [[plant.name,['盆栽','近门','近河','西园','东园'].includes(p.location)?p.location:'庭院',phase,...(p.dry?['偏干']:[])]];
  });
  const unavailable=sample(scene.occupied,5).map(objectName).filter(Boolean);
  const spots=sample(scene.spots,7).filter(f=>Number.isInteger(f?.id)&&label(f.type)&&known(places,f.air))
    .map(f=>[f.id,label(f.type),places[f.air]]);
  return {家:(scene.style||scene.kind)==='dog'?'狗狗家':'猫咪家',
    所在楼层:scene.deck===1?'二楼':'一楼或庭院',附近体感:known(places,scene.local),
    地点体感:spots.length?spots:undefined,眼下:known(moments,scene.activity),
    正走向:objectName(scene.destination)||undefined,等着去:objectName(scene.goal)||undefined,
    室内:inside?[...(inside.fire==null?[]:[inside.fire?'壁炉点着':'壁炉熄灭']),inside.open?'窗开着':'窗关着']:undefined,
    院子:sky?[sky.simulated?'游戏内天气':null,sky.virtualTime?'游戏内时令':null,
      sky.season,sky.night?'夜晚':'白天',Number.isFinite(sky.temp)?Math.max(-70,Math.min(60,sky.temp))+'℃':'',
      sky.wind>23?'大风':sky.wind>5?'有风':'',sky.snow>0?'飘雪':sky.rain>0?'下雨':'',
      sky.ground?'有积雪':sky.wet?'地面潮湿':''].filter(Boolean):undefined,
    同伴:people.length?people:undefined,暂时占用:unavailable.length?unavailable:undefined,
    碗和剩余份数:bowls.length?bowls:undefined,花圃菜地:garden.length?garden:undefined,
    小访客:known(names,visitor?.id)?[names[visitor.id],known(critter,visitor.state),visitor.near?'身边':'远处',
      visitor.familiar?'老朋友':'刚认识']:undefined,
    捡回游戏:known(toys,game?.id)?[toys[game.id],known(phases,game.phase),count(game.round)]:undefined,
    最近的事:when?[when,objectName(action.item)||known(names,action.subject)||known(toys,action.subject)].filter(Boolean):undefined};
}
function signature(home){
  const s=home?.scene;
  if(!s)return '';
  return [s.visitor?.id,s.visitor?.state,s.game?.phase,s.action?.kind,s.action?.item,
    s.deck,s.activity,s.destination,s.goal,s.inside?.fire,s.sky?.ground,s.sky?.wet,s.tankStock,
    sample(s.guests,2).map(g=>g?.breed).join(','),sample(s.occupied,8).join(','),
    sample(s.bowls,6).map(b=>b?.qty).join(','),sample(s.garden,4).map(p=>[p.id,p.phase,+p.dry].join('.')).join(',')].join('/');
}
// A chat reply can still be shown when the scene changes. Its motion must
// never chase a guest that has gone or replace a throw the owner just began.
function changed(before,after,target){
  if(!before||!after)return !!before!==!!after;
  const a=before.scene,b=after.scene;
  if(!a||!b)return false;
  if(a.visitor&&a.visitor.state!=='leaving'&&(a.visitor.id!==b.visitor?.id||b.visitor.state==='leaving'))return true;
  if(a.game?.id!==b.game?.id||a.game?.round!==b.game?.round)return true;
  if(a.guests.some(g=>!g.leaving&&!b.guests.some(v=>v.breed===g.breed&&!v.leaving)))return true;
  if(a.deck!==b.deck||a.activity!==b.activity||a.goal!==b.goal)return true;
  if(target){
    if(b.occupied.includes(target))return true;
    const old=before.items?.find(f=>f.id===target),current=after.items?.find(f=>f.id===target);
    if(old&&!current||old?.type==='aquarium'&&a.tankStock!==b.tankStock)return true;
    if(old&&current&&(current.type!==old.type||current.use!==old.use||current.room!==old.room||!!current.deck!==!!old.deck))return true;
    if(before.sites?.includes(target)&&!after.sites?.includes(target))return true;
    if(current&&contacts.has(before)&&contacts.has(after)&&contacts.get(before).get(target)!==contacts.get(after).get(target))return true;
    if(old?.type==='hearth'&&a.inside?.fire!==b.inside?.fire)return true;
  }
  return false;
}
return {observe,describe,signature,live,changed,company};
});
