// A rod belongs to the player. Only an actual catch can enter the family
// pantry. The simulation uses real seconds irrespective of the world's clock.
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(require('./catalog'),()=>require('./seasons'));
  else root.QPetAngling=build(root.QPetCatalog,()=>root.QPetSeasons);
})(globalThis,function(catalog,seasons){
'use strict';
const spots=[{id:'bridge',name:'小桥河岸',x:-1.727,z:20.99}];
const previousSpots=['rushes','bridge','pool'];
const waterNames={rushes:'芦苇浅滩',bridge:'木桥下',pool:'镜潭深水'};
// The same bank reaches all three currents. The bridge is to the
// angler's right (screen left); the deep channel runs along the far bank.
const water=({across,reach})=>across>.37?'bridge':reach>.64?'pool':across<-.27||reach<.42?'rushes':'bridge';
const lures=['面包屑','闪银拟饵','莓果团','稻米饵'];
// cm, difficulty, tank suitability and colours also drive the model, field
// guide and bobber motion. Fantasy varieties are observations in this game.
const species=[
  ['silver','银线鱼',9,19,0,true,'#76bfce','#a3e5e4'],
  ['reed','芦花鲫',14,24,0,true,'#dba855','#ffcd76'],
  ['lantern','灯笼鳉',6,12,0,true,'#ec7253','#ffb053'],
  ['bass','青纹鲈',23,39,2,true,'#578f83','#a1cc78'],
  ['cherry','樱瓣鲤',19,37,1,true,'#f1949d','#ffe0c1'],
  ['lotus','荷叶鲂',17,34,1,true,'#61b5a7','#f3a1a7'],
  ['maple','枫尾鳟',23,46,2,true,'#e87a42','#ffc749'],
  ['frost','雪晶鱼',13,36,1,true,'#9fbff9','#e4f8fe'],
  ['raindrop','雨滴鱼',12,28,0,true,'#5b94cc','#86e4fc'],
  ['moon','月纱鱼',14,28,1,true,'#968bd6','#fbd583'],
  ['star','星河鳐',30,51,2,true,'#4679a7','#ffec99'],
  ['letter','漂流瓶',0,0,0,false,'#55acac','#f1c274'],
  ['boot','迷路的雨靴',0,0,0,false,'#f29d42','#b54d51']
].map(([id,name,min,max,level,tank,body,fin])=>({id,name,min,max,level,tank,body,fin,
  rarity:['star','moon','raindrop'].includes(id)?2:['cherry','lotus','maple','frost','letter'].includes(id)?1:0}));
// Keep the original field guide order. These encounters use the same cast,
// landing proof and individual tank records, but never become ingredients.
for(const [id,name,min,max,level,rarity,body,fin] of [
  ['angel','神仙鱼',8,17,1,1,'#fdcf54','#edbd44'],
  ['clown','小丑鱼',6,14,0,1,'#ff7715','#f95a19'],
  ['tang','蓝倒吊',12,31,1,1,'#2f68ff','#ffd84d'],
  ['butterfly','蝶鱼',9,22,1,1,'#ffe158','#ffd042'],
  ['tetra','霓虹灯鱼',3,5,0,0,'#2adfea','#f54b48'],
  ['sardine','沙丁鱼',11,24,0,0,'#8bceec','#698bbf'],
  ['orca','虎鲸',300,850,2,2,'#102945','#e1f6ff'],
  ['dolphin','海豚',155,370,2,2,'#5496bf','#bcdeec'],
  ['sail','旗鱼',120,320,2,2,'#366d94','#478ac1'],
  ['sword','剑鱼',115,380,2,2,'#366d94','#9ccbe0'],
  ['jelly','水母',8,36,1,1,'#98d5fe','#88cfff']
])species.push({id,name,min,max,level,rarity,body,fin,tank:true,aquariumOnly:true});
const notes=[
  '今天把窗台晒暖了，留给那只爱打盹的朋友。',
  '如果你看见萤火虫，请替我向夏天问好。',
  '我把一颗星星藏在桥下。下次天黑，一起来找吧。',
  '沿着爪印走，总会找到等你回家的小家伙。'
];
// The journal survives release and cooking. Only a new species can cross a
// milestone, so a reopened game or a repeated catch cannot grant it twice.
const milestones=Object.freeze([1,5,10,16,22]);
const discovered=log=>species.filter(f=>f.tank&&log[f.id]?.count>0).length;
const lookup=new Map(species.map(s=>[s.id,s]));
const fish=id=>lookup.get(id);
const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v));
const natural=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>0&&n<=max?n:0;
const repeatLimit=6;
const copy=x=>JSON.parse(JSON.stringify(x));
function fresh(){return {serial:0,log:{},tank:[],letters:[],pending:null};}
// Keep a legacy save byte-compatible until its first collection edit.
// The guide's record length may belong to a completely different fish.
function residents(r){
  return r.tank.map((v,i)=>typeof v==='string'?
    {uid:-(i+1),id:v,cm:null,at:null,seed:151+3571*i}:{...v});
}
function clean(data){
  const r=fresh();
  if(!data||typeof data!=='object')return r;
  r.serial=natural(data.serial);
  for(const f of species){
    const v=data.log?.[f.id];
    if(!natural(v?.count)||!natural(v.at,8640000000000000))continue;
    r.log[f.id]={at:v.at,count:v.count,best:clamp(natural(v.best),f.min,f.max)};
  }
  // Older saves have no landing order. Do not guess from first-catch dates.
  const last=data.variety?.last;
  if(fish(last)?.tank&&r.log[last]){
    r.variety={last,repeats:Math.min(repeatLimit,natural(data.variety.repeats))};
  }
  const known=new Set();
  if(Array.isArray(data.tank))for(const v of data.tank){
    if(typeof v==='string'){
      if(fish(v)?.tank&&r.log[v])r.tank.push(v);
      continue;
    }
    const f=fish(v?.id);
    if(!f?.tank||!r.log[v.id]||known.has(v.uid)||!natural(v.seed,1000000))continue;
    if(!(natural(v.uid,r.serial)&&natural(v.at,8640000000000000)&&Number.isInteger(v.cm)&&v.cm>=f.min&&v.cm<=f.max)&&
       !(natural(-v.uid)&&v.at===null&&v.cm===null))continue;
    known.add(v.uid);
    r.tank.push({uid:v.uid,id:f.id,cm:v.cm,at:v.at,seed:v.seed});
  }
  if(Array.isArray(data.letters))r.letters=notes.map((_,i)=>i).filter(i=>data.letters.includes(i));
  const p=data.pending,f=fish(p?.id);
  if(f&&p.serial===r.serial&&r.serial>0&&natural(p.start,8640000000000000)&&
     natural(p.seed,1000000)&&Number.isInteger(p.cm)&&p.cm>=f.min&&p.cm<=f.max&&
     previousSpots.includes(p.spot)&&Object.hasOwn(catalog.byId,p.breed)&&typeof p.breed==='string'&&
     ['cat','dog'].includes(p.kind)){
    r.pending={serial:r.serial,id:p.id,cm:p.cm,seed:p.seed,start:p.start,
      spot:p.spot,kind:p.kind,breed:p.breed,landed:p.landed===true&&!!r.log[p.id],
      ...(p.first===true?{first:true}:{}),...(p.record===true?{record:true}:{})};
  }
  return r;
}
function info(garden,layout){
  const {serial,log,pending,tank,letters}=garden.river||fresh();
  return {serial,log:copy(log),landed:pending?.landed?{...pending}:null,
    tank:residents({tank}),letters:[...letters],hasTank:layout.items.some(i=>i.type==='aquarium')};
}

// All three currents can yield an easy fish. The cast length controls water
// depth. A particular bait or time improves the chance without making a
// rare fish mandatory to finish a recipe. The first catch is always easy.
function pool({bait,reach,across},sky,log={},variety){
  const first=!Object.keys(log).length;
  const {hour,season}=sky;
  const sunrise=sky.sunrise??5.5,sunset=sky.sunset??19;
  const night=sky.isDay===false||(sky.isDay!==true&&(hour>=sunset||hour<sunrise));
  const dawn=hour>=sunrise-.5&&hour<sunrise+2.5||hour>=sunset-2.5&&hour<sunset+.5;
  const site=water({across,reach}),reeds=site==='rushes',bridge=site==='bridge',deep=site==='pool';
  const near=reach<.44,far=reach>.68,wet=sky.rainRate>0||sky.snowRate>0;
  const weights={
    silver:9+(bridge?8:0)+(bait===1?6:0),
    reed:6+(reeds?10:0)+(near?4:0)+(bait===0?5:bait===3?12:0),
    lantern:3+(night?9:0)+(bridge?7:0)+(bait===2?5:0)
  };
  if(!first){
    weights.bass=3+(deep?12:0)+(far?7:0)+(bait===1?6:0);
    const seasonal={spring:'cherry',summer:'lotus',autumn:'maple',winter:'frost'}[season];
    if(seasonal)weights[seasonal]=4+(dawn?5:0)+(bait===2?5:bait===3?11:0)+(reeds?4:0);
    // Harvested rice gives a small chance to fill missing pages even for
    // players using local seasons. First catches stay in the easy pool.
    if(bait===3)for(const id of ['cherry','lotus','maple','frost']){
      if(id!==seasonal&&!log[id])weights[id]=.72;
    }
    if(wet)weights.raindrop=9+(bridge?6:0)+(sky.rainRate>4?4:0);
    if(night||dawn)weights.moon=1+(night?4:0)+(reeds&&near?5:0);
    if(night&&far)weights.star=1+(deep?3:0)+(bait===1?2:0);
    weights.letter=1.9+(bridge&&across>.18?5:0);
    weights.boot=1.45+(reeds&&near?1.5:0);
    // Aim near the reeds with berries, into the bridge shade, or far
    // out with a silver lure. No special bait or season is required.
    const reef=(reeds?2:0)+(bait===2?2:0);
    weights.angel=1+reef+(dawn?2:0);
    weights.clown=1+reef+(near?2:0);
    weights.tang=1+reef+(season==='summer'?2:0);
    weights.butterfly=1+reef+(!night?1:0);
    weights.tetra=2+reef+(night?2:0);
    weights.sardine=2+(bridge?6:0);
    weights.jelly=1+(bridge?3:0)+(night?3:0);
    if(far){
      const ocean=1+(bait===1?2:0);
      weights.orca=ocean+(reach>.9?1:0);
      weights.dolphin=ocean+(dawn?4:0);
      weights.sail=ocean+(!night?3:0);
      weights.sword=ocean+(night?3:0);
    }
  }
  // Adjust only encounters already in this water. Preserve a chance of
  // repeats, and give rare species a smaller lift than ordinary fish.
  const repeats=Math.min(repeatLimit,natural(variety?.repeats));
  for(const id of Object.keys(weights)){
    const f=fish(id);
    if(!log[id])weights[id]*=1.34+(f.tank?repeats*(f.rarity===2?.095:.16):0);
    else if(id===variety?.last&&f.tank)weights[id]*=.42;
  }
  return weights;
}
function select(req,sky,log,rand=Math.random,variety){
  const rows=Object.entries(pool(req,sky,log,variety));
  let p=rand()*rows.reduce((sum,[,w])=>sum+w,0);
  const [id]=rows.find(([,w])=>(p-=w)<0)||rows.at(-1);
  const f=fish(id);
  const cm=f.min+Math.floor(rand()*(f.max-f.min+1));
  return {id,cm,seed:1+Math.floor(rand()*1000000)};
}

// Rates are radians per second. These profiles shape the visible rod and
// the actual tension together, without changing the player's input window.
const fights={
  orca:['dive',2.5],dolphin:['leap',2.4],
  sail:['dart',5.65],sword:['dart',4.05],maple:['dart',5.15],
  tetra:['dart',6.15],sardine:['dart',5.6],clown:['dart',5.3],
  jelly:['glide',2.25],moon:['glide',2.7],star:['glide',3.05],
  angel:['glide',3.5],lotus:['glide',3.25]
};
function load(pattern,pulse){
  const peak=Math.max(0,pulse);
  if(pattern==='dive')return .15+.85*(.5+.5*pulse)**2;
  if(pattern==='leap')return .1+(pulse>0?.9:.63)*pulse*pulse;
  if(pattern==='dart')return .15+.85*peak**4;
  if(pattern==='glide')return .1+.9*peak;
  return .1+.9*peak**2;
}

// Cue and line physics share a 60 Hz timeline across phone, WebView and
// desktop. Only changes in the player's grip are replayed when landing.
class Round{
  constructor(plan){
    this.plan=plan;
    const f=fish(plan.id);
    this.level=f.level;
    this.pulses=1+(plan.seed%2);
    this.phase='flight';this.ticks=0;this.elapsed=0;this.grip=false;
    this.dipAt=480+plan.seed%(plan.first?181:721);
    this.wait=this.dipAt-37-this.pulses*62;
    this.window=plan.first?480:300+Math.floor(plan.seed/13)%181;
    this.until=this.dipAt+this.window;
    this.retry=false;
    this.turns=f.rarity===2?2:f.level?1:0;
    this.pattern=fights[f.id]?.[0];
    this.rate=fights[f.id]?.[1]??(3.1+.36*f.level+.44*this.turns);
    this.tension=.27;this.progress=0;this.pull=0;this.trace=[];
  }
  get done(){return this.phase==='caught'||this.phase==='miss';}
  miss(reason){this.reason=reason;this.phase='miss';}
  again(reason){
    if(this.retry){this.miss(reason);return;}
    this.retry=reason;
    this.phase='waiting';
    this.dipAt=Math.max(this.dipAt,this.ticks+198+this.plan.seed%88);
    this.wait=this.dipAt-37-104;
    this.until=this.dipAt+this.window;
  }
  press(value){
    if(this.done||value===this.grip||typeof value!=='boolean')return;
    if(this.trace.length>=256){this.miss('line');return;}
    this.trace.push(this.ticks);
    this.grip=value;
    if(!value||this.phase==='reel')return;
    if(this.phase==='dip'){
      this.phase='reel';
      this.hooked=this.ticks;
    }else if(this.phase!=='flight')this.again('early');
  }
  advance(seconds){
    if(this.done||!Number.isFinite(seconds)||seconds<=0)return;
    this.elapsed+=Math.min(.4,seconds)*60;
    while(this.elapsed+1e-8>=1&&!this.done){this.elapsed--;this.step();}
  }
  step(){
    const t=++this.ticks;
    if(this.phase==='reel'){
      const age=(t-this.hooked)/60,k=this.level;
      // The line loads on the fish's surges. A brief release pays out
      // slack. A novice can hold a small fish, but bigger ones need timing.
      const surge=age*this.rate+this.plan.seed*.001;
      this.turn=Math.sin(surge*.5);
      this.pull=load(this.pattern,Math.sin(surge));
      this.tension=clamp(this.tension+(this.grip?
        .095+.102*k+(.076+.258*k)*this.pull:-.44-.085*this.pull)/60);
      this.progress=clamp(this.progress+(this.grip?
        (.367-.06*k)*(1-.3*this.pull):-.016)/60);
      if(this.tension>=1)this.miss('line');
      else if(this.tension<=0&&age>.76)this.miss('slack');
      else if(age>25)this.miss('late');
      else if(this.progress>=1)this.phase='caught';
      return;
    }
    if(t>=this.until)this.again('late');
    else if(t>=this.dipAt){
      if(this.grip)this.miss('early');
      else this.phase='dip';
    }
    else if(t>=37+this.wait)this.phase='nibble';
    else if(t>=37)this.phase='waiting';
  }
}
function validCatch(plan,req,now){
  const {trace,ticks}=req;
  // Longest legitimate round: 20s, 8s, second approach, 8s and 25s reel.
  if(!Array.isArray(trace)||!trace.length||trace.length>256||!natural(ticks,68*60)||
    ticks>(now-plan.start)*.06+12||now-plan.start>180000)return false;
  const round=new Round(plan);
  let i=0;
  while(round.ticks<ticks&&!round.done){
    while(i<trace.length&&trace[i]===round.ticks){round.press(!(i%2));i++;}
    round.step();
  }
  return i===trace.length&&round.phase==='caught'&&round.ticks===ticks;
}
const actions=new Set(['riverCast','riverLand','riverKeep','riverRelease','riverTank','riverCook','riverFree','riverCancel']);
function act(g,layout,req,now,state,config){
  const r=g.river||(g.river=fresh()),p=r.pending;
  const no=(message='这里刚刚变了，请再看一眼')=>({ok:false,message});
  const yes=(message,detail={})=>({ok:true,message,...detail});
  if(req.serial!==r.serial||req.kind!==layout.kind||req.breed!==state.pet.breed)return no();
  if(req.op==='riverCast'){
    if(p?.landed)return no('先看看鱼篓里的收获吧');
    if(req.spot!==spots[0].id||!Number.isInteger(req.bait)||!lures[req.bait]||
      !Number.isFinite(req.reach)||req.reach<0||req.reach>1||
      !Number.isFinite(req.across)||Math.abs(req.across)>1)return no();
    if(req.bait===3){
      if(!g.stock.rice)return no('稻米用完啦，试试面包屑吧');
      g.stock.rice--;
    }
    const sky=seasons().scene(config,config.household?.[layout.kind],null,now);
    const choice=select(req,sky,r.log,Math.random,r.variety);
    r.pending={serial:++r.serial,...choice,start:now,spot:req.spot,kind:req.kind,breed:req.breed,landed:false,
      ...(!Object.keys(r.log).length?{first:true}:{})};
    return yes('鱼漂入水啦',{plan:{...r.pending}});
  }
  if(req.op==='riverFree'){
    const tank=residents(r),index=tank.findIndex(v=>v.uid===req.uid&&v.id===req.id);
    if(index<0||p?.landed)return no();
    tank.splice(index,1);r.tank=tank;r.serial++;r.pending=null;
    return yes('游回小河啦');
  }
  if(!p||req.serial!==p.serial)return no();
  if(!p.landed){
    if(p.breed!==req.breed||p.kind!==req.kind)return no();
    if(req.op==='riverCancel'){r.pending=null;return yes('收竿');}
    if(req.op!=='riverLand'||!validCatch(p,req,now))return no();
    p.landed=true;
    const entry=r.log[p.id]||={at:now,count:0,best:0};
    if(p.cm>entry.best&&entry.count)p.record=true;
    entry.best=Math.max(entry.best,p.cm);
    entry.count++;
    if(fish(p.id).tank){
      r.variety={last:p.id,repeats:entry.count===1?0:Math.min(repeatLimit,(r.variety?.repeats||0)+1)};
    }
    const result=yes('记进图鉴啦',{catch:{...p},first:entry.count===1});
    if(result.first&&fish(p.id).tank){
      const count=discovered(r.log);
      const rice=Math.min(milestones.indexOf(count)+1,999-(g.stock.rice||0));
      if(rice>0){
        g.stock.rice=(g.stock.rice||0)+rice;
        result.bonus={rice,count};
      }
    }
    return result;
  }
  const f=fish(p.id);
  let message;
  if(req.op==='riverRelease'&&f.min)message='游回小河啦';
  else if(req.op==='riverRelease'&&f.id==='boot')message='小河干净了一点';
  else if(req.op==='riverTank'&&f.tank){
    r.tank=residents(r);
    r.tank.push({uid:p.serial,id:f.id,cm:p.cm,at:now,seed:p.seed});
    message='鱼缸里多了一位新朋友';
  }else if(f.aquariumOnly){
    return no();
  }else if(req.op==='riverCook'&&f.min){
    const bowls=Object.values(g.homes).reduce((n,h)=>n+(h.picnic?.id==='riverMeal'?h.picnic.qty:0)+
      Object.values(h.bowls).reduce((m,b)=>m+(b.id==='riverMeal'?b.qty:0),0),0);
    if(g.stock.riverMeal+bowls>=999)return no('背包装满了');
    g.stock.riverMeal++;
    message='溪鱼小蒸盅做好啦';
  }else if(req.op==='riverKeep'){
    if(f.id==='letter'){
      const note=p.seed%notes.length;
      if(!r.letters.includes(note))r.letters.push(note);
      r.letters.sort((a,b)=>a-b);
      message=notes[note];
    }else{
      const id=f.id==='boot'?'flax':'riverFish';
      if(g.stock[id]>=999)return no('背包装满了');
      g.stock[id]++;
      message=id==='flax'?'旧靴换来一束亚麻':'收进背包啦';
    }
  }else return no();
  r.pending=null;
  return yes(message);
}
return {spots,waterNames,water,lures,species,notes,fish,milestones,discovered,clean,fresh,info,pool,select,Round,validCatch,actions,act};
});
