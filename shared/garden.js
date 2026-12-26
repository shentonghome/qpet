// A garden belongs to the household. Plants grow from timestamps, never a
// background timer. Normal food, play and veterinary care stay unlimited.
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(require('./catalog'));
  else root.QPetGarden=build(root.QPetCatalog);
})(globalThis,function(catalog){
'use strict';
const crops=[
  {id:'pumpkin',name:'金蜜南瓜',minutes:15,yield:3},
  {id:'carrot',name:'甜脆胡萝卜',minutes:6,yield:3},
  {id:'daisy',name:'奶油雏菊',minutes:10,yield:3},
  {id:'cotton',name:'云朵棉花',minutes:20,yield:3}
];
const recipes=[
  {id:'pumpkinMeal',name:'南瓜小餐',kind:'meal',cost:{pumpkin:1}},
  {id:'gardenMeal',name:'田园双拼',kind:'meal',cost:{carrot:1,pumpkin:1}},
  {id:'wreath',name:'雏菊花冠',kind:'wear',cost:{daisy:3,cotton:1}},
  {id:'hammock',name:'花藤吊床',kind:'place',cost:{daisy:4,cotton:4}}
];
const ids=[...crops,...recipes].map(row=>row.id);
const recipe=id=>recipes.find(r=>r.id===id);
const crop=id=>crops.find(c=>c.id===id);
const cap=id=>['place','wear'].includes(recipe(id)?.kind)?1:999;
function plant(id,start){
  return {id,start,end:start+crop(id).minutes*60000,watered:false};
}
function fresh(now=Date.now()){
  return {version:1,stock:Object.fromEntries(ids.map(id=>[id,0])),
    plots:[plant('pumpkin',now-901000),plant('daisy',now-601000),plant('cotton',now-288000),{id:null}],
    previous:{}};
}
function clean(value,now=Date.now()){
  if(value?.version!==1||!Array.isArray(value.plots))return fresh(now);
  const g=fresh(now);
  for(const k of ids){
    const n=value.stock?.[k];
    g.stock[k]=Number.isSafeInteger(n)?Math.max(0,Math.min(cap(k),n)):0;
  }
  for(const b of catalog.breeds){
    const prev=value.previous?.[b.id];
    if(['bow','flower','none'].includes(prev))g.previous[b.id]=prev;
  }
  for(let i=0;i<4;i++){
    const p=value.plots[i],spec=crop(p?.id);
    if(!spec||!Number.isSafeInteger(p.start)||!Number.isSafeInteger(p.end)){
      g.plots[i]={id:null};continue;
    }
    // A correction to the device clock must not cause an indefinite wait.
    const start=Math.min(now,Math.max(0,p.start));
    const duration=Math.max(0,Math.min(p.end-p.start,spec.minutes*60000));
    g.plots[i]={id:p.id,start,end:start+duration,watered:p.watered===true};
  }
  return g;
}
function progress(p,now){
  if(!p.id)return {id:null,ready:false,watered:false,progress:0,remaining:0};
  const remaining=Math.max(0,Math.ceil((p.end-now)/1000));
  return {id:p.id,ready:remaining===0,remaining,watered:p.watered,
    progress:remaining?Math.max(0,(now-p.start)/Math.max(1,p.end-p.start)):1};
}
function favorite(breed,id){
  const pumpkin=['siamese','british','bichon','orange','calico','samoyed','ragdoll','yorkie'];
  return id===(pumpkin.includes(breed)?'pumpkinMeal':'gardenMeal');
}
function info(h){
  const {config,state}=h,g=config.garden,pet=state.pet,now=h.now();
  return {plots:g.plots.map(p=>progress(p,now)),stock:{...g.stock},petName:pet.name,
    crops,recipes:recipes.map(r=>({...r,favorite:favorite(pet.breed,r.id)})),
    world:config.littleWorld,wearing:state.outfit.head==='wreath',
    placed:config.habitat.items.some(f=>f.type==='hammock')};
}
const yes=(message,close=false)=>({ok:true,message,close});
const no=message=>({ok:false,message});
function work(g,{op,slot,id},now){
  if(op==='craft'){
    const r=recipe(id);
    if(!r)return no('没有这个配方');
    if(g.stock[id]>=cap(id))return no(cap(id)>1?'背包装满了':'已经做好啦');
    for(const [k,n] of Object.entries(r.cost))if(g.stock[k]<n)return no('材料还不够');
    for(const [k,n] of Object.entries(r.cost))g.stock[k]-=n;
    g.stock[id]++;
    return yes(r.kind==='meal'?'做好了，去背包里尝尝吧':'手作完成，收进背包了');
  }
  if(!Number.isInteger(slot)||slot<0||slot>=4)return no('这块地不在花园里');
  const plot=g.plots[slot];
  if(op==='plant'&&crop(id)&&!plot.id){
    g.plots[slot]=plant(id,now);return yes('种下啦');
  }
  if(op==='water'&&plot.id&&plot.end>now&&!plot.watered){
    plot.watered=true;
    plot.end=now+Math.ceil(.7*(plot.end-now));
    return yes('喝饱水了，长得更快啦');
  }
  if(op==='harvest'&&plot.id&&plot.end<=now){
    const plus=crop(plot.id).yield;
    if(g.stock[plot.id]+plus>cap(plot.id))return no('背包装满了');
    g.stock[plot.id]+=plus;g.plots[slot]={id:null};
    return yes('收进背包啦');
  }
  return no('这块地刚刚变了');
}
function act(h,req={}){
  const s=h.state,g=h.config.garden,now=h.now(),{op,id}=req||{};
  if(!s||h.docked||!req)return no('先回小窝吧');
  if(op==='serve'){
    const r=recipe(id);
    if(r?.kind!=='meal'||g.stock[id]<1)return no('这份小餐吃完了');
    if(s.sleeping)return no('等它睡醒再一起吃吧');
    if(s.stats.fullness>=94)return no('肚子饱饱的，留到下次吧');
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
    h.publish('reset',JSON.parse(JSON.stringify({state:s,changed:false,outfitOnly:true})));
    h.broadcast();
    return yes(wear?'戴上小花冠了':'小花冠收好啦',true);
  }
  if(!h.config.littleWorld)return no('去小小世界试试吧');
  const draft=JSON.parse(JSON.stringify(g)),result=work(draft,req,now);
  if(!result.ok)return result;
  h.config.garden=draft;
  if(!h.persist(true)){
    h.config.garden=g;return no('没有保存成功，请再试一次');
  }
  if(op==='harvest')h.notice('主人在花园里收获了'+crop(g.plots[req.slot].id).name,now);
  if(op==='plant')h.notice('主人种下了'+crop(req.id).name,now);
  if(op==='water')h.notice('主人在花园浇水',now);
  if(op==='craft')h.notice('主人刚刚做好了'+recipe(id).name,now);
  return result;
}
return {crops,recipes,clean,fresh,progress,favorite,recipe,info,act};
});
