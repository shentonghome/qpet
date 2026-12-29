// A rod belongs to the player. Only an actual catch can enter the family
// pantry. The simulation uses real seconds irrespective of the world's clock.
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(require('./catalog'),()=>require('./seasons'));
  else root.QPetAngling=build(root.QPetCatalog,()=>root.QPetSeasons);
})(globalThis,function(catalog,seasons){
'use strict';
const spots=[
  {id:'rushes',name:'芦苇浅滩',x:-4.572,z:20.99},
  {id:'bridge',name:'木桥下',x:-1.524,z:20.99},
  {id:'pool',name:'镜潭深水',x:4.572,z:20.99}
];
const lures=['面包屑','闪银拟饵','莓果团'];
// cm, difficulty, tank suitability and colours also drive the model, field
// guide and bobber motion. Fantasy varieties are observations in this game.
const species=[
  ['silver','银线鱼',9,19,0,true,'#76bfce','#a3e5e4'],
  ['reed','芦花鲫',14,24,0,true,'#dba855','#ffcd76'],
  ['lantern','灯笼鳉',6,12,0,true,'#ec7253','#ffb053'],
  ['bass','青纹鲈',23,39,1,false,'#578f83','#a1cc78'],
  ['cherry','樱瓣鲤',19,37,1,true,'#f1949d','#ffe0c1'],
  ['lotus','荷叶鲂',17,34,1,true,'#61b5a7','#f3a1a7'],
  ['maple','枫尾鳟',23,46,1,false,'#e87a42','#ffc749'],
  ['frost','雪晶鱼',13,36,1,true,'#9fbff9','#e4f8fe'],
  ['raindrop','雨滴鱼',12,28,1,true,'#5b94cc','#86e4fc'],
  ['moon','月纱鱼',14,28,2,true,'#968bd6','#fbd583'],
  ['star','星河鳐',30,51,2,false,'#4679a7','#ffec99'],
  ['letter','漂流瓶',0,0,0,false,'#55acac','#f1c274'],
  ['boot','迷路的雨靴',0,0,0,false,'#f29d42','#b54d51']
].map(([id,name,min,max,level,tank,body,fin])=>({id,name,min,max,level,tank,body,fin}));
const notes=[
  '今天把窗台晒暖了，留给那只爱打盹的朋友。',
  '如果你看见萤火虫，请替我向夏天问好。',
  '我把一颗星星藏在桥下。下次天黑，一起来找吧。',
  '沿着爪印走，总会找到等你回家的小家伙。'
];
const lookup=new Map(species.map(s=>[s.id,s]));
const fish=id=>lookup.get(id);
const owns=(a,v)=>a.some(s=>s.id===v);
const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v));
const natural=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>0&&n<=max?n:0;
const copy=x=>JSON.parse(JSON.stringify(x));
function fresh(){return {serial:0,log:{},tank:[],letters:[],pending:null};}
function clean(data){
  const r=fresh();
  if(!data||typeof data!=='object')return r;
  r.serial=natural(data.serial);
  for(const f of species){
    const v=data.log?.[f.id];
    if(!natural(v?.count)||!natural(v.at,8640000000000000))continue;
    r.log[f.id]={at:v.at,count:v.count,best:clamp(natural(v.best),f.min,f.max)};
  }
  if(Array.isArray(data.tank))for(const id of data.tank.slice(0,2)){
    if(fish(id)?.tank&&r.log[id])r.tank.push(id);
  }
  if(Array.isArray(data.letters))r.letters=notes.map((_,i)=>i).filter(i=>data.letters.includes(i));
  const p=data.pending,f=fish(p?.id);
  if(f&&p.serial===r.serial&&r.serial>0&&natural(p.start,8640000000000000)&&
     natural(p.seed,1000000)&&Number.isInteger(p.cm)&&p.cm>=f.min&&p.cm<=f.max&&
     owns(spots,p.spot)&&Object.hasOwn(catalog.byId,p.breed)&&typeof p.breed==='string'&&
     ['cat','dog'].includes(p.kind)){
    r.pending={serial:r.serial,id:p.id,cm:p.cm,seed:p.seed,start:p.start,
      spot:p.spot,kind:p.kind,breed:p.breed,landed:p.landed===true&&!!r.log[p.id]};
  }
  return r;
}
function info(garden,layout){
  const {serial,log,pending,tank,letters}=garden.river||fresh();
  return {serial,log:copy(log),landed:pending?.landed?{...pending}:null,
    tank:[...tank],letters:[...letters],hasTank:layout.items.some(i=>i.type==='aquarium')};
}

// All three sites can yield an easy fish. The cast length controls water
// depth. A particular bait or time improves the chance without making a
// rare fish mandatory to finish a recipe. The first catch is always easy.
function pool({spot,bait,reach,across},sky,log={}){
  const first=!Object.keys(log).length;
  const {hour,season}=sky;
  const night=hour>=19||hour<5.5,dawn=hour>=5&&hour<8||hour>=16.5&&hour<19.5;
  const reeds=spot==='rushes',bridge=spot==='bridge',deep=spot==='pool';
  const near=reach<.44,far=reach>.68,wet=sky.rainRate>0||sky.snowRate>0;
  const weights={
    silver:9+(bridge?8:0)+(bait===1?6:0),
    reed:6+(reeds?10:0)+(near?4:0)+(bait===0?5:0),
    lantern:3+(night?9:0)+(bridge?7:0)+(bait===2?5:0)
  };
  if(!first){
    weights.bass=3+(deep?12:0)+(far?7:0)+(bait===1?6:0);
    const seasonal={spring:'cherry',summer:'lotus',autumn:'maple',winter:'frost'}[season];
    if(seasonal)weights[seasonal]=4+(dawn?5:0)+(bait===2?5:0)+(reeds?4:0);
    if(wet)weights.raindrop=9+(bridge?6:0)+(sky.rainRate>4?4:0);
    if(night||dawn)weights.moon=1+(night?4:0)+(reeds&&near?5:0);
    if(night&&far)weights.star=1+(deep?3:0)+(bait===1?2:0);
    weights.letter=1.9+(bridge&&across>.18?5:0);
    weights.boot=1.45+(reeds&&near?1.5:0);
  }
  for(const id of Object.keys(weights))if(!log[id])weights[id]*=1.34;
  return weights;
}
function select(req,sky,log,rand=Math.random){
  const rows=Object.entries(pool(req,sky,log));
  let p=rand()*rows.reduce((sum,[,w])=>sum+w,0);
  const [id]=rows.find(([,w])=>(p-=w)<0)||rows.at(-1);
  const f=fish(id);
  const cm=f.min+Math.floor(rand()*(f.max-f.min+1));
  return {id,cm,seed:1+Math.floor(rand()*1000000)};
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
    this.wait=68+plan.seed%82;
    this.dipAt=37+this.wait+this.pulses*39;
    this.until=this.dipAt+100-f.level*19;
    this.tension=.27;this.progress=0;this.pull=0;this.trace=[];
  }
  get done(){return this.phase==='caught'||this.phase==='miss';}
  miss(reason){this.reason=reason;this.phase='miss';}
  press(value){
    if(this.done||value===this.grip||typeof value!=='boolean')return;
    if(this.trace.length>=256){this.miss('line');return;}
    this.trace.push(this.ticks);
    this.grip=value;
    if(!value||this.phase==='reel')return;
    if(this.phase==='dip'){
      this.phase='reel';
      this.hooked=this.ticks;
    }else if(this.phase!=='flight')this.miss('early');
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
      const pulse=Math.sin(age*(3.9+.52*k)+this.plan.seed*.001);
      this.pull=.16+.84*Math.max(0,pulse)**2;
      this.tension=clamp(this.tension+(this.grip?
        .136+.145*k+(.096+.161*k)*this.pull:-.632+.126*this.pull)/60);
      this.progress=clamp(this.progress+(this.grip?
        (.439-.057*k)*(1-.225*this.pull):-.026)/60);
      if(this.tension>=1)this.miss('line');
      else if(this.tension<=0&&age>.76)this.miss('slack');
      else if(age>25)this.miss('late');
      else if(this.progress>=1)this.phase='caught';
      return;
    }
    if(t>=this.until)this.miss('late');
    else if(t>=this.dipAt)this.phase='dip';
    else if(t>=37+this.wait)this.phase='nibble';
    else if(t>=37)this.phase='waiting';
  }
}
function validCatch(plan,req,now){
  const {trace,ticks}=req;
  if(!Array.isArray(trace)||!trace.length||trace.length>256||!natural(ticks,2048)||
    ticks>(now-plan.start)*.06+12||now-plan.start>180000)return false;
  const round=new Round(plan);
  let i=0;
  while(round.ticks<ticks&&!round.done){
    while(i<trace.length&&trace[i]===round.ticks){round.press(!(i%2));i++;}
    round.step();
  }
  return i===trace.length&&round.phase==='caught'&&round.ticks===ticks;
}
const actions=new Set(['riverCast','riverLand','riverKeep','riverRelease','riverTank','riverFree','riverCancel']);
function act(g,layout,req,now,state,config){
  const r=g.river||(g.river=fresh()),p=r.pending;
  const no=(message='这里刚刚变了，请再看一眼')=>({ok:false,message});
  const yes=(message,detail={})=>({ok:true,message,...detail});
  if(req.serial!==r.serial||req.kind!==layout.kind||req.breed!==state.pet.breed)return no();
  if(req.op==='riverCast'){
    if(p?.landed)return no('先看看鱼篓里的收获吧');
    if(!owns(spots,req.spot)||!Number.isInteger(req.bait)||!lures[req.bait]||
      !Number.isFinite(req.reach)||req.reach<0||req.reach>1||
      !Number.isFinite(req.across)||Math.abs(req.across)>1)return no();
    const sky=seasons().scene(config,config.household?.[layout.kind],null,now);
    const choice=select(req,sky,r.log);
    r.pending={serial:++r.serial,...choice,start:now,spot:req.spot,kind:req.kind,breed:req.breed,landed:false};
    return yes('鱼漂入水啦',{plan:{...r.pending}});
  }
  if(req.op==='riverFree'){
    if(!Number.isInteger(req.index)||!r.tank[req.index]||r.tank[req.index]!==req.id||p?.landed)return no();
    r.tank.splice(req.index,1);r.serial++;r.pending=null;
    return yes('游回小河啦');
  }
  if(!p||req.serial!==p.serial)return no();
  if(!p.landed){
    if(p.breed!==req.breed||p.kind!==req.kind)return no();
    if(req.op==='riverCancel'){r.pending=null;return yes('收竿');}
    if(req.op!=='riverLand'||!validCatch(p,req,now))return no();
    p.landed=true;
    const entry=r.log[p.id]||={at:now,count:0,best:0};
    entry.best=Math.max(entry.best,p.cm);
    entry.count++;
    return yes('记进图鉴啦',{catch:{...p},first:entry.count===1});
  }
  const f=fish(p.id);
  let message;
  if(req.op==='riverRelease'&&f.min)message='游回小河啦';
  else if(req.op==='riverRelease'&&f.id==='boot')message='小河干净了一点';
  else if(req.op==='riverTank'&&f.tank&&layout.items.some(i=>i.type==='aquarium')){
    if(r.tank.length>=2)return no('鱼缸住满啦');
    r.tank.push(f.id);message='鱼缸里多了一位新朋友';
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
return {spots,lures,species,notes,fish,clean,fresh,info,pool,select,Round,validCatch,actions,act};
});
