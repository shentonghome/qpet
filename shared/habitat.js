// The same metre-based plan is used for navigation, drawing, hit tests,
// saved layouts and validating model suggestions. The space never unloads.
(function(root,make){
  if(typeof module==='object'&&module.exports)module.exports=make(require('./catalog'),require('./homeHabits'),require('./traces'));
  else root.QPetHabitat=make(root.QPetCatalog,root.QPetHomeHabits,root.QPetTraces);
})(globalThis,function(breeds,habits,traces){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const step=v=>Math.round(v*20)/20;
const bounds={l:-6,r:6,b:-4.4,f:8.4};
const rooms=[
  {id:'living',name:'暖炉客厅',x:0,z:-.35,w:4.6,d:7.9,focus:[0,.4]},
  {id:'bedroom',name:'云朵卧室',x:-4.15,z:-2.4,w:3.7,d:4,focus:[-3.5,-1.7]},
  {id:'kitchen',name:'奶油厨房',x:4.15,z:-2.4,w:3.7,d:4,focus:[4.2,-1.65]},
  {id:'studio',name:'午后书房',x:4.15,z:1.6,w:3.7,d:4,focus:[3.55,1.6]},
  {id:'porch',name:'花草茶室',x:-4.15,z:1.6,w:3.7,d:4,focus:[-3.55,1.8]},
  {id:'garden',name:'风铃花园',x:0,z:6,w:12,d:4.8,focus:[0,5.95]}
];
function roomAt(x,z){
  return rooms[z>=3.6?5:x< -2.3?(z<-.4?1:4):x>2.3?(z<-.4?2:3):0];
}
// Four raised beds share a strip of land with the garden. Paths stop
// outside their rims, even if the crop is currently just a seed.
const plots=Array.from({length:4},(_,i)=>({x:3.42+(i%2)*1.43,z:5.89+Math.floor(i/2)*1.08,w:1.27,d:.94}));
// The footprint used for each stone also controls contact sounds.
const stones=Array.from({length:8},(_,i)=>{
  const angle=.26*Math.cos(i);
  return {x:Math.sin(.83*i)*.57,z:3.963+i*.55,angle,cos:Math.cos(angle),sin:Math.sin(angle)};
});
const walls=[],doors=[];
function wall(x,z,w,d,outer=false){
  walls.push({x,z,w,d,outer,along:w>d});
}
wall(0,-4.4,12,.13,true);
for(const sign of [-1,1]){
  wall(6*sign,-.4,.13,8,true);
  wall(4.15*sign,-.4,3.7,.12);
  for(const [a,b] of [[-4.4,-2.62],[-1.1,.83],[2.36,3.6]])wall(sign*2.3,(a+b)/2,.12,b-a);
  for(const z of [-1.86,1.595])doors.push({x:2.3*sign,z,w:1.24,d:1.16});
  wall(3.55*sign,3.6,4.9,.13,true);
}
doors.push({x:0,z:3.6,w:1.86,d:1.24});
const rows=[
 // key, name, floor width/depth, top, behaviour, category
 ['sofa','焦糖沙发',2.05,.93,.41,'rest',0],
 ['bed','棉花糖床',1.64,1.96,.52,'rest',0],
 ['nest','小熊窝',1.12,.92,.14,'rest',0],
 ['cushion','花瓣软垫',.93,.93,.125,'rest',0],
 ['bench','长凳',1.65,.82,.44,'rest',0],
 ['table','橡木圆桌',1.36,1.36,.76,'perch',1],
 ['desk','写字台',1.82,.94,.77,'perch',1],
 ['books','绘本书架',1.52,.46,1.58,'sniff',1],
 ['piano','小钢琴',1.52,.72,1.32,'listen',1],
 ['hearth','壁炉',1.86,.56,1.4,'warm',1],
 ['fridge','奶油冰箱',1.08,1.06,1.58,'high',2],
 ['pantry','水槽橱柜',1.9,.76,1,'sniff',2],
 ['dish','双耳食碗',.81,.39,.14,'sniff',2],
 ['water','小喷泉',.54,.54,.31,'drink',2],
 ['box','纸箱乐园',.87,.87,.28,'hide',3],
 ['tree','猫爬架',1.26,1.07,1.4,'climb',3],
 ['litter','猫砂盆',1.03,.92,.12,'dig',3],
 ['aquarium','小鱼缸',1.25,.64,1.15,'fish',3],
 ['wool','毛线球',.32,.32,.31,'ball',3],
 ['ball','皮球',.38,.38,.38,'ball',3],
 ['plant','琴叶榕',.62,.62,1.56,'sniff',4],
 ['lamp','蘑菇灯',.58,.58,1.52,'listen',4],
 ['flower','雏菊花箱',1.21,.53,.58,'sniff',4],
 ['tent','小帐篷',1.6,1.48,.07,'tent',4],
 ['bath','睡莲池',1.72,1.46,.35,'fish',4],
 ['rug','编织地毯',2.76,2,.018,'soft',5],
 ['round','圆毯',2.05,2.05,.018,'soft',5],
 ['mat','绣花地垫',1.16,.72,.018,'soft',5],
 ['hammock','花藤吊床',1.92,1.15,.255,'rest',4],
 ['mirror','落地镜',.8,.38,1.28,'gaze',1]
];
const catalog=Object.fromEntries(rows.map(([type,name,w,d,h,use,category])=>[type,{type,name,w,d,h,use,category}]));
const themes=['蜂蜜','玫瑰','湖蓝','青杏','薰衣草','栗棕'];
const initial=[
 ['hearth',-.15,-4],['plant',-1.53,-3.9],['sofa',-1.63,-.15,1,0],['tree',1.55,-3.5,0,2],
 ['rug',0,.16,0,1],['wool',.89,.97,0,1],['lamp',1.83,-.43,0,1],
 ['bed',-4.29,-3.23,0,4],['nest',-5.22,-1.14,0,1],['mat',-3.68,-1.63,0,4],['lamp',-2.95,-3.9,0,0],
 ['fridge',5.23,-3.68,0,2],['pantry',3.53,-3.87,0,0],['dish',5.42,-1.04,3,0],['water',4.49,-.91,0,2],['mat',3.69,-2.47],
 ['desk',4.14,.23,0,5],['books',5.61,1.62,3,2],['box',4.55,2.74,0,0],['round',4,1.57,0,2],
 ['aquarium',-4.16,.095,0,3],['table',-4.97,1.6,0,0],['litter',-3.42,2.93],['plant',-5.4,5.9,1,3],
 ['bench',4.85,4.15,0,0],['flower',2.14,4.13,0,1],['tent',-3.95,4.73,0,1],['cushion',-2.26,4.63,0,1],
 ['bath',-4.25,7.15],['ball',1.39,6.44,0,2],['flower',-1.82,7.85,2,1],['flower',-.25,7.95,2,2],
 ['mirror',1.9,2.8,3,5]
];
function fresh(){
  return {version:1,walls:0,floor:0,items:initial.map(([type,x,z,q=0,color=0],n)=>({id:n+1,type,x:step(x),z:step(z),q,color})),likes:{}};
}
function box(item){
  const d=catalog[item.type],turn=item.q%2;
  return {x:item.x,z:item.z,w:turn?d.d:d.w,d:turn?d.w:d.d};
}
function crosses(a,b,pad=.005){
  return Math.abs(a.x-b.x)<(a.w+b.w)*.5+pad && Math.abs(a.z-b.z)<(a.d+b.d)*.5+pad;
}
function within(a){
  return a.x-a.w/2>=bounds.l+.03&&a.x+a.w/2<=bounds.r-.03&&a.z-a.d/2>=bounds.b+.03&&a.z+a.d/2<=bounds.f-.03;
}
function valid(layout,item,ignore=item.id){
  if(!Object.hasOwn(catalog,item.type)||!Number.isFinite(item.x)||!Number.isFinite(item.z))return false;
  const b=box(item),flat=catalog[item.type].category===5;
  if(!within(b)||plots.some(p=>crosses(p,b))||walls.some(w=>crosses(w,b))||(!flat&&doors.some(d=>crosses(d,b,-.02))))return false;
  return !layout.items.some(o=>o.id!==ignore && flat===(catalog[o.type].category===5)&&crosses(box(o),b));
}
const number=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0;
function clean(data){
  if(data?.version!==1||!Array.isArray(data.items))return fresh();
  const layout={version:1,walls:number(data.walls,5),floor:number(data.floor,5),items:[],likes:{}};
  for(const f of data.items.slice(0,64)){
    if(!f||!number(f.id,1e7)||!Object.hasOwn(catalog,f.type)||typeof f.type!=='string'||
      !Number.isFinite(f.x)||!Number.isFinite(f.z)||layout.items.some(i=>i.id===f.id))continue;
    const next={id:f.id,type:f.type,x:step(f.x),z:step(f.z),q:number(f.q,3),color:number(f.color,5)};
    if(valid(layout,next))layout.items.push(next);
  }
  if(data.likes&&typeof data.likes==='object'){
    for(const [breed,values] of Object.entries(data.likes).slice(0,30)){
      if(!Object.hasOwn(breeds.byId,breed)||!values||typeof values!=='object'||!Object.hasOwn(data.likes,breed))continue;
      layout.likes[breed]=Object.fromEntries(Object.entries(values).filter(([k])=>Object.hasOwn(catalog,k)&&k!=='litter')
        .map(([k,v])=>[k,number(v,30)]));
    }
  }
  habits.clean(data,layout);
  const marks=traces.clean(data.traces,layout);
  if(marks)layout.traces=marks;
  return layout;
}
function noteVisit(layout,breed,item,action,now=Date.now()){
  if(!Object.hasOwn(breeds.byId,breed)||!item||!layout.items.some(i=>i.id===item.id&&i.type===item.type))return false;
  if(item.type!=='litter'){
    const likes=layout.likes[breed]||={};
    likes[item.type]=Math.min(30,(likes[item.type]||0)+1);
  }
  habits.visit(layout,breed,item,now);
  traces.note(layout,breed,item,action);
  return true;
}
function local(p,dx,dz){
  const s=[0,1,0,-1][p.q],c=[1,0,-1,0][p.q];
  return {x:p.x+dx*c+dz*s,z:p.z+dz*c-dx*s};
}
function gap(p,r){return Math.hypot(p.x-r.x,p.z-r.z);}
function solid(f){return !['soft','ball'].includes(catalog[f.type].use);}
const W=61,H=65,cell=.2;
const world=i=>({x:i%W*cell-6,z:Math.floor(i/W)*cell-4.4});
const cellAt=p=>clamp(Math.round((p.x+6)/cell),0,W-1)+W*clamp(Math.round((p.z+4.4)/cell),0,H-1);

// Paw routes and rolling furniture share swept contact tests. A small toy
// needs its own radius and can hit other toys, but never needs a path grid.
class Clearance {
  constructor(radius,objects){
    this.radius=radius;
    this.solids=[...walls,...plots,...objects.map(box)];
  }
  free({x,z}){
    const r=this.radius;
    if(!Number.isFinite(x)||!Number.isFinite(z)||x<bounds.l+r||x>bounds.r-r||z<bounds.b+r||z>bounds.f-r)return false;
    return !this.solids.some(o=>{
      const dx=Math.max(0,Math.abs(x-o.x)-o.w*.5),dz=Math.max(0,Math.abs(z-o.z)-o.d*.5);
      return dx*dx+dz*dz<r*r;
    });
  }
  clear(a,b){
    if(!this.free(a)||!this.free(b))return false;
    // Sweep a disc, including the rounded corners. Discrete samples can
    // skip a millimetre at a tangent and cut through a chair on slower
    // phones. Test the actual line and each corner's closest point.
    const dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz,r=this.radius;
    if(!l2)return true;
    const x0=Math.min(a.x,b.x)-r,x1=Math.max(a.x,b.x)+r;
    const z0=Math.min(a.z,b.z)-r,z1=Math.max(a.z,b.z)+r;
    for(const o of this.solids){
      const left=o.x-o.w*.5,right=o.x+o.w*.5,back=o.z-o.d*.5,front=o.z+o.d*.5;
      if(right<x0||left>x1||front<z0||back>z1)continue;
      const line=(o.x-a.x)*dz-(o.z-a.z)*dx;
      if(Math.abs(line)<Math.abs(dz)*o.w*.5+Math.abs(dx)*o.d*.5&&
         Math.max(a.x,b.x)>=left&&Math.min(a.x,b.x)<=right&&
         Math.max(a.z,b.z)>=back&&Math.min(a.z,b.z)<=front)return false;
      for(const x of [left,right])for(const z of [back,front]){
        const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/l2,0,1);
        const ex=x-a.x-dx*t,ez=z-a.z-dz*t;
        if(ex*ex+ez*ez<r*r)return false;
      }
    }
    return true;
  }
}

function toyTrack(layout,item){
  return new Clearance(catalog[item.type].w*.5,layout.items.filter(f=>f.id!==item.id&&catalog[f.type].category!==5));
}

// Build once after moving furniture. Clearance is the pet radius, independent
// of rig topology. A flood fill prevents routing through blocked diagonals.
class Floor extends Clearance {
  constructor(layout,radius=.29){
    super(clamp(radius,.18,.36),layout.items.filter(solid));
    this.layout=layout;
    this.cells=new Uint8Array(W*H);
    for(let i=0;i<this.cells.length;i++)this.cells[i]=+this.free(world(i));
  }
  nearest(p,mask=this.cells){
    const start=cellAt(p);
    if(mask[start])return start;
    let best=-1,dist=Infinity;
    for(let i=0;i<mask.length;i++)if(mask[i]){
      const d=gap(p,world(i));if(d<dist){best=i;dist=d;}
    }
    return best;
  }
  anchor(p){
    if(this.free(p))return {x:p.x,z:p.z};
    const i=this.nearest(p);
    return i<0?null:world(i);
  }
  fill(start){
    const q=new Int32Array(W*H),parent=new Int32Array(W*H);
    let n=1;
    q[0]=start;parent[start]=-1;
    for(let head=0;head<n;head++){
      const v=q[head];
      for(const d of [1,W,-1,-W,W+1,W-1,-W+1,-W-1]){
        const next=v+d;
        if(!this.cells[next]||parent[next])continue;
        if(Math.abs(d)!==1&&Math.abs(d)!==W&&
            (!this.cells[v+Math.sign(d)*W]||!this.cells[next-Math.sign(d)*W]))continue;
        parent[next]=v;
        q[n++]=next;
      }
    }
    return parent;
  }
  connected(){
    const home=this.nearest({x:0,z:0});
    if(home<0)return false;
    const map=this.fill(home);
    return rooms.every(r=>{
      const i=this.nearest({x:r.focus[0],z:r.focus[1]},map);
      return i>=0&&Math.abs(world(i).x-r.x)<r.w*.5-.35&&Math.abs(world(i).z-r.z)<r.d*.5-.35;
    })&&doors.every(d=>!!map[this.nearest(d)]);
  }
  route(from,to,slack=.57){
    const start=this.nearest(from);
    if(start<0||!Number.isFinite(to?.x)||!Number.isFinite(to?.z))return null;
    const parent=this.fill(start),end=this.nearest(to,parent);
    if(end<0||gap(world(end),to)>slack)return null;
    const trail=[];
    for(let cur=end;cur!==start;cur=parent[cur])trail.push(world(cur));
    trail.reverse();
    if(this.free(to))trail.push({x:to.x,z:to.z});
    const path=[];
    let p=from;
    if(!this.clear(p,world(start)))return null;
    for(let a=0;a<trail.length;){
      let b=trail.length-1;
      while(b>=a&&!this.clear(p,trail[b]))b--;
      if(b<a)return null;
      if(gap(p,trail[b])>.006)path.push(trail[b]);
      p=trail[b];a=b+1;
    }
    return path;
  }
  approach(from,f){
    const spec=catalog[f.type],margin=f.type==='flower'?.215:.09;
    const w=spec.w/2+this.radius+margin,d=spec.d/2+this.radius+margin;
    // Reach a ball from the near side, never walk through its centre. The
    // mirror is one-sided: reflections and noses belong on the glass side.
    if(spec.use==='ball'||spec.use==='gaze'){
      const ball=spec.use==='ball',turn=ball?Math.atan2(from.x-f.x,from.z-f.z):0;
      const reach=ball?Math.max(.636,this.radius+.354):.83;
      const track=ball&&toyTrack(this.layout,f);
      for(const angle of ball?[0,.65,-.65,1.37,-1.37,2.21,-2.21,Math.PI]:[0,.28,-.28]){
        const x=reach*Math.sin(turn+angle),z=reach*Math.cos(turn+angle);
        const aim=ball?{x:f.x+x,z:f.z+z}:local(f,x,z);
        if(!this.free(aim)||track&&!track.clear(f,aim))continue;
        const path=this.route(from,aim,.12);
        if(path)return path;
      }
      return null;
    }
    const options=solid(f)?[[0,d],[-w,0],[w,0],[0,-d],[.45*w,d],[-.45*w,d]]:[[0,0]];
    for(const [a,b] of options){
      const aim=local(f,a,b),path=this.route(from,aim,.28);
      if(path)return path;
    }
    return null;
  }
}
// The planner receives only this bounded vocabulary. No application data,
// coordinates, free-form names or device signals are sent to a provider.
function affordance(item,pet,layout,now){
  const {use}=catalog[item.type],dog=(pet.species||breeds.byId[pet.breed]?.species)==='dog';
  if(use==='dig'&&(dog||layout&&!habits.trayReady(layout,pet,now)))return null;
  if(dog&&['perch','climb','high'].includes(use))return 'sniff';
  return use;
}
function choices(layout,pet,at,limit=12,now=Date.now(),perch){
  const fav=layout.likes[pet.breed]||{},used=new Set();
  const {favorite,changed,toy}=habits.interest(layout,pet,now);
  const rank=f=>gap(f,at)-(f.id===perch?80:changed?.includes(f.id)?36:f.id===favorite||f.id===toy?18:0);
  return layout.items.slice().sort((a,b)=>rank(a)-rank(b)).flatMap(f=>{
    const use=affordance(f,pet,layout,now);
    if(!use||used.has(f.type))return [];
    used.add(f.type);
    const visits=layout.memories?.[pet.breed]?.places.find(p=>p.id===f.id)?.n??fav[f.type]??0;
    return [{id:f.id,type:f.type,room:roomAt(f.x,f.z).id,use,visits}];
  }).slice(0,limit);
}
function sense(layout,pet,at,{perch,ownerActivity,weather,now=Date.now(),story,sound}={}){
  const items=choices(layout,pet,at,30,now,perch);
  const interest=habits.interest(layout,pet,now,weather);
  // Describe only things this animal could investigate from this layout.
  // A scene remains a possibility, never evidence that an event occurred.
  const observed=new Set();
  const candidates=[];
  for(const f of items){
    const site=layout.items.find(i=>i.id===f.id);
    const idea=habits.availableScene(pet.breed,site,weather);
    if(!idea||idea==='reflection'||observed.has(idea)||f.id===perch)continue;
    observed.add(idea);
    candidates.push({id:f.id,idea});
    if(candidates.length===3)break;
  }
  if(candidates.length)interest.candidates=candidates;
  const near=layout.items.filter(f=>gap(f,at)<1.94&&f.id!==perch)
    .sort((a,b)=>gap(a,at)-gap(b,at)).slice(0,4).map(f=>f.id);
  return {room:roomAt(at.x,at.z).id,perch,ownerActivity,items,interest,near,story,sound};
}
// Respond to the scent or sound left by an owner, without taking over
// their task. Called at most once for each recent household activity.
function investigate(layout,state,activity,at,random=Math.random){
  const {pet,stats}=state;
  if(!activity||state.sleeping||state.sick||state.pendingOffer||state.doze||stats.energy<29||
    state.preferences?.quiet||!['plant','waterPlants','harvest','cook','craft','decorate'].includes(activity.kind))return null;
  const dog=breeds.byId[pet.breed]?.species==='dog';
  const curious=['lively','curious','mischievous','goofy'].includes(pet.personality);
  if(activity.kind==='decorate'){
    const changed=habits.news(layout,activity.at);
    const item=layout.items.find(f=>changed?.includes(f.id)&&f.type!=='litter'&&affordance(f,pet));
    const chance=pet.breed==='american'?.91:curious?.56:.3;
    return item&&random()<chance?{item}:null;
  }
  const cooking=activity.kind==='cook';
  const chance=(cooking?.43:.21)+(curious?.19:0)+(dog?.11:0)+(cooking&&stats.fullness<55?.21:0);
  if(random()>=Math.min(.974,chance+(cooking&&pet.breed==='orange'?.23:0)))return null;
  if(cooking||activity.kind==='craft'){
    const objects=cooking?['dish','pantry','fridge']:['wool','cushion','nest'];
    const item=layout.items.find(f=>f.type===objects[0])||
      layout.items.find(f=>objects.includes(f.type));
    return item?{item}:null;
  }
  const plot=Number.isInteger(activity.slot)?plots[activity.slot]:null;
  if(!plot||gap(at,plot)>10.7)return null;
  return {plot,gesture:activity.kind==='waterPlants'&&!dog?'look':'sniff'};
}
// The sleep clock still decides when a nap starts. This is only the
// choice of a safe resting place in the few seconds after the first yawn.
function bedtime(layout,state,walk,random=Math.random){
  const {at,space,perch,ground}=walk;
  const seat=layout.items.find(f=>f.id===perch?.id);
  const safe=['sofa','bed','nest','tent','cushion','hammock'];
  if(seat&&safe.includes(seat.type)||state.sick||state.sleeping)return null;
  const {stats,pet}=state,cat=breeds.byId[pet.breed]?.species==='cat';
  const cozy=state.roomC<19;
  const choices=[];
  for(const f of layout.items){
    if(!safe.includes(f.type))continue;
    const d=gap(ground||at,f);
    if(!seat&&stats.energy<6&&d>3.3)continue;
    if(f.z>3.6&&(cozy||stats.energy<14))continue;
    let score={sofa:cat?2.9:1.95,bed:cat?3.7:2.6,nest:cat?3.5:4.6,tent:1.09,cushion:1.3,hammock:1.8}[f.type];
    if(cozy&&f.type==='nest')score*=1.9;
    if(pet.personality==='clingy'&&f.type==='sofa')score*=1.27;
    if(pet.personality==='lazy'&&f.type==='bed')score*=1.6;
    const visits=layout.likes[pet.breed]?.[f.type]||0;
    score*=Math.sqrt(habits.likes(pet.breed,f.type))*(1+Math.min(9,visits)*.14);
    const quiet=stats.energy<19?.12:.044;
    choices.push({f,weight:score/(1+quiet*d*d)});
  }
  while(choices.length){
    let n=random()*choices.reduce((sum,i)=>sum+i.weight,0);
    const index=choices.findIndex(i=>(n-=i.weight)<=0);
    const {f}=choices.splice(index,1)[0];
    if(space.approach(ground||at,f))return f;
  }
  return null;
}
function pause(state,random=Math.random){
  const {stats,pet}=state;
  const pace={lazy:1.48,lively:.79,goofy:.92,mischievous:.75,tsundere:1.21,glutton:1.18};
  const energy=stats.energy<39?1.5:stats.boredom>68?.74:1;
  return clamp((37+random()*48)*(pace[pet.personality]||1)*energy,24,136);
}
function choose(layout,state,at,last,random=Math.random,{weather,now=Date.now()}={}){
  const sky=habits.sky(weather);
  const {pet,stats}=state,calm=stats.energy<43||state.sick;
  const fav=layout.likes[pet.breed]||{};
  const counts=new Map();
  for(const f of layout.items)counts.set(f.type,(counts.get(f.type)||0)+1);
  const pool=layout.items.filter(f=>f.id!==last&&affordance(f,pet,layout,now)).map(f=>{
    const use=affordance(f,pet);
    let w=1;
    if(['rest','warm','soft','tent'].includes(use)) w=calm?6:1.05;
    if(['ball','climb','high','perch','hide'].includes(use)) w=calm?0:['mischievous','lively','goofy','curious'].includes(pet.personality)?3.3:pet.personality==='lazy'?.65:1.45;

    if(use==='sniff'&&breeds.byId[pet.breed]?.species==='dog')w*=1.65;
    if(use==='warm'&&state.roomC<19)w*=3;
    // A fresh care event may cue burying. An uncleaned tray is not a
    // persistent attraction and adding trays must not increase the urge.
    if(use==='dig'){
      const fresh=state.poop?.has&&now>=state.poop.at&&now-state.poop.at<600000;
      return [f,calm?0:(fresh?1.6:.18)/counts.get(f.type)];
    }
    if(use==='drink')w=stats.hydration<39?4.1:.65;
    if(f.type==='dish')w*=stats.fullness<42?3.8:pet.personality==='glutton'?1.6:.68;
    if(stats.boredom>58&&!calm&&['fish','climb','ball','hide'].includes(use))w*=1.94;
    if(!calm||['rest','soft','warm','tent'].includes(use))w*=habits.weight(layout,pet,f,now,sky);
    if(['glutton','lazy'].includes(pet.personality)&&['rest','soft','tent'].includes(use))w*=1.81;
    const visits=fav[f.type]||0;
    w*=!visits&&['mischievous','goofy'].includes(pet.personality)?1.75:1+.13*Math.min(5,visits);
    return [f,w/(1+.151*gap(f,at))/Math.sqrt(counts.get(f.type))];
  });
  let draw=random()*pool.reduce((n,row)=>n+row[1],0);
  for(const [f,w] of pool)if((draw-=w)<0)return f;
  return null;
}
return {habits,noteVisit,sense,bounds,rooms,walls,doors,plots,roomAt,catalog,themes,fresh,clean,local,valid,box,solid,Floor,toyTrack,choices,choose,bedtime,stones,pause,investigate,affordance,gap};
});
