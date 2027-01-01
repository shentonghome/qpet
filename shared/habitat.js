// The same metre-based plan is used for navigation, drawing, hit tests,
// saved layouts and validating model suggestions. The space never unloads.
(function(root,make){
  if(typeof module==='object'&&module.exports)module.exports=make(require('./catalog'),require('./homeHabits'),require('./traces'),require('./blueprint'));
  else root.QPetHabitat=make(root.QPetCatalog,root.QPetHomeHabits,root.QPetTraces,root.QPetBlueprint);
})(globalThis,function(breeds,habits,traces,blueprint){
'use strict';
const {deckOf,baseY,styleOf,outside,outsideXZ}=blueprint;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const step=v=>Math.round(v*20)/20;
// Rotating a table with a flowerpot in 1° increments must not walk
// the pot along the rim. Snap only the parent to the room grid.
const childPoint=v=>Math.round(v*1e7)/1e7;
// Extensions are outside the old perimeter. Keep the original doors and
// partitions in place so furniture and planted beds in 0.11 homes do not move.
// The house and the gate keep their original world coordinates. Extensions
// are terraces, each with its own back edge. The same data masks the path
// grid, placement and terrain. Add a terrace without renumbering any bed.
const terraces=[
  [-28.4,-16.4,-4.6],[-16.4,-8.4,-.4],[-8.4,8.4,-7.6],
  [8.4,14.4,-4.2],[14.4,28.4,-2.4]
];
const bounds={l:terraces[0][0],r:terraces.at(-1)[1],b:-7.6,f:21.6};
const upperEdges=[[bounds.l,blueprint.left],[blueprint.right,bounds.r]].map(([l,r])=>({
  x:(l+r)/2,z:(blueprint.back+blueprint.front)/2,w:r-l,d:blueprint.front-blueprint.back
}));
const margins=terraces.filter(([, ,back])=>back>bounds.b).map(([l,r,back])=>({
  x:(l+r)/2,z:(back+bounds.b)/2,w:r-l,d:back-bounds.b
}));
const outcrops=[[-24,1,4,4],[-19,16.3,2.2,2.3],[-10,6.1,2.1,2.1],[12.6,5,2,2],
  [23.7,9.6,4.4,3.8],[11.6,17,3.5,2.7],[-4,18,1.7,1.6],[6.9,14.6,1.65,1.7]]
  .map(([x,z,w,d])=>({x,z,w,d}));
const capacity=128,landmarks=[{type:'mill',x:-7.45,z:10.02,w:1.28,d:1.22},...margins,...outcrops];
const gardenPath=x=>9.2+2.25*Math.sin(.25*x)+.8*Math.sin(.58*x);
// Ground height is separate from the storey and jump in a saved pose.
// Both shelves return to the undisturbed original garden and river bank.
function terrace(t){
  return t<=0?0:t>=1?1:t*t*(3-2*t);
}
function relief(x,z){
  if(x>19&&z<7.55)return .95*terrace((x-19)/4.9)*terrace((7.55-z)/4.66);
  if(x< -18.09&&z>1.97&&z<19.32)
    return .78*terrace((-x-18.09)/4.27)*terrace((z-1.97)/4.08)*terrace((19.32-z)/4.23);
  return 0;
}
function slopeFree(x,z,w,d){
  if(x-w*.5>=-18.09&&x+w*.5<=19)return true;
  const y=relief(x,z);
  for(const u of [x-w*.5,x,x+w*.5])for(const v of [z-d*.5,z,z+d*.5])
    if(Math.abs(relief(u,v)-y)>.012)return false;
  return true;
}
const rooms=[
  {id:'living',name:'暖炉客厅',x:0,z:-2,w:4.6,d:11.2,focus:[0,.4]},
  {id:'bedroom',name:'云朵卧室',x:-5.35,z:-4,w:6.1,d:7.2,focus:[-4.45,-2.9]},
  {id:'kitchen',name:'奶油厨房',x:5.35,z:-4,w:6.1,d:7.2,focus:[4.6,-3.2]},
  {id:'studio',name:'午后书房',x:5.35,z:1.6,w:6.1,d:4,focus:[3.55,1.6]},
  {id:'porch',name:'花草茶室',x:-5.35,z:1.6,w:6.1,d:4,focus:[-4.45,1.8]},
  {id:'garden',name:'风铃花园',x:0,z:12.6,w:bounds.r-bounds.l,d:18,focus:[0,10.35]}
];
function roomAt(x,z){
  return rooms[z>=3.6||Math.abs(x)>8.4?5:x< -2.3?(z<-.4?1:4):x>2.3?(z<-.4?2:3):0];
}
// Keep every saved slot id (including mixed legacy plantings) independent
// of its current position. Touch cells tile the whole bed, including paths.
const plots=[],gardenBeds=[],cropRows=[];
function gardenBed(group,x,z,cols,slots){
  const dx=1.43,dz=1.08,rows=slots.length/cols,w=cols*dx,d=rows*dz;
  const bed={group,slots,cols,rows,x:x+(cols-1)*dx/2,z:z+(rows-1)*dz/2,w,d,dx,dz};
  gardenBeds.push(bed);
  slots.forEach((slot,i)=>{
    const row=Math.floor(i/cols);
    // Leave one traversable furrow between each pair of planted ridges.
    const offset=rows===1?0:row===1?-.17:row===2?.17:0;
    plots[slot]={x:x+i%cols*dx,z:z+row*dz,w:dx,d:dz,offset};
  });
  if(rows===1)cropRows.push({x:bed.x,z,w:w-.14,d:d-.18});
  else for(const side of [-1,1])cropRows.push({x:bed.x,z:bed.z+side*1.21,w:w-.14,d:1.46});
}
gardenBed('crop',3.42,5.89,3,[0,1,10,2,3,11,12,13,18,19,20,21]);
gardenBed('flower',-16.77,11.54,3,[4,5,14,6,7,15,16,17,22,23,24,25]);
gardenBed('fiber',17.42,11.77,2,[8,9]);
// An absent field is the original layout (including old gardens). An empty
// array is a deliberate lawn. Positions and plants share the same slot order.
const fieldGroups=['crop','flower','fiber'],fieldLimit=144;
const cellWidth=1.43,cellDepth=1.08;
const cm=n=>Math.round(n*100);
const fieldKey=(x,z)=>cm(x)+','+cm(z);
const defaultField=plots.map(({x,z},slot)=>({
  x:cm(x)/100,z:cm(z)/100,group:gardenBeds.find(b=>b.slots.includes(slot)).group
}));
const initialFields={plots,gardenBeds,cropRows,cells:defaultField};
const fieldCache=new WeakMap();
function fields(layout){
  const cells=layout?.field;
  if(!Array.isArray(cells))return initialFields;
  if(fieldCache.has(cells))return fieldCache.get(cells);
  const dx=cellWidth,dz=cellDepth,plots=[],gardenBeds=[],cropRows=[];
  const index=new Map(cells.map(({x,z},i)=>[fieldKey(x,z),i]));
  const visited=new Set();
  for(const [first,c] of cells.entries()){
    if(visited.has(first))continue;
    const slots=[first],group=c.group;
    const at=(x,z)=>{
      const i=index.get(fieldKey(x,z));
      return i!=null&&cells[i].group===group?i:-1;
    };
    visited.add(first);
    let x0=c.x,x1=c.x,z0=c.z,z1=c.z;
    for(let j=0;j<slots.length;j++){
      const slot=slots[j],{x,z}=cells[slot];
      x0=Math.min(x,x0);x1=Math.max(x,x1);z0=Math.min(z,z0);z1=Math.max(z,z1);
      for(const i of [at(x-dx,z),at(x+dx,z),at(x,z-dz),at(x,z+dz)]){
        if(i>=0&&!visited.has(i)){slots.push(i);visited.add(i);}
      }
    }
    slots.sort((i,j)=>cells[i].z-cells[j].z||cells[i].x-cells[j].x);
    const cols=Math.round((x1-x0)/dx)+1,rows=Math.round((z1-z0)/dz)+1;
    const bed={x:(x0+x1)*.5,z:(z0+z1)*.5,w:cols*dx,d:rows*dz,cols,rows,dx,dz,group,slots};
    const edges=[];
    let run;
    for(const i of slots){
      const {x,z}=cells[i];
      const offset=rows<4?0:Math.round((z-z0)/dz)%4===1?-.17:Math.round((z-z0)/dz)%4===2?.17:0;
      const p=plots[i]={x,z,w:dx,d:dz,offset};
      if(typeof relief==='function')p.y=relief(x,z);
      if(run&&run.z===z&&Math.abs(run.x+run.w/2-x+dx/2+.07)<.001){
        run.x+=dx*.5;run.w+=dx;
      }else{
        run={x,z,w:dx-.14,d:dz-.25};cropRows.push(run);
      }
      for(const [sx,sz] of [[-1,0],[1,0],[0,-1],[0,1]])if(at(x+sx*dx,z+sz*dz)<0)
        edges.push({x:x-bed.x+sx*dx*.5,z:z-bed.z+sz*dz*.5,sx,sz,slot:i});
    }
    if(slots.length!==cols*rows)bed.edges=edges;
    gardenBeds.push(bed);
  }
  const result={plots,gardenBeds,cropRows,cells};
  fieldCache.set(cells,result);
  return result;
}
function fieldReason(layout,c,other=[]){
  if(!c||!Number.isFinite(c.x)||!Number.isFinite(c.z)||!fieldGroups.includes(c.group))return 'invalid';
  const p={x:cm(c.x)/100,z:cm(c.z)/100,w:cellWidth,d:cellDepth};
  if(!within(p))return 'boundary';
  if(Math.abs(p.x)<8.6+p.w/2&&p.z<4.4+p.d/2)return 'house';
  if(landmarks.some(b=>crosses(p,b,.09)))return 'obstacle';
  if(stones.some(s=>Math.abs(s.x-p.x)<p.w/2+.53&&Math.abs(s.z-p.z)<p.d/2+.36))return 'route';
  if(typeof slopeFree==='function'&&!slopeFree(p.x,p.z,p.w,p.d))return 'slope';
  if(layout?.items?.some(f=>!deckOf(f)&&!f.on&&crosses(box(f),p,.01)))return 'occupied';
  if(other.some(q=>Math.abs(q.x-p.x)<p.w-.001&&Math.abs(q.z-p.z)<p.d-.001))return 'overlap';
  return '';
}
function cleanField(cells,layout){
  if(!Array.isArray(cells)||cells.length>fieldLimit)return;
  const result=[];
  for(const c of cells){
    if(fieldReason(layout,c,result))return;
    result.push({x:cm(c.x)/100,z:cm(c.z)/100,group:c.group});
  }
  return result;
}
// The footprint used for each stone also controls contact sounds.
const stones=Array.from({length:32},(_,i)=>{
  const angle=.26*Math.cos(i);
  return {x:Math.sin(.83*i)*.57,z:3.963+i*.55,angle,cos:Math.cos(angle),sin:Math.sin(angle)};
});
// The sill surface and inward normal are shared by the visible joinery,
// visiting birds, pet observation points, and spatial audio.
const windows=[];
function windowAt(x,z,nx,nz,w){
  windows.push({x,y:1.092,z,nx,nz,w,room:roomAt(x,z).id});
}
for(const sign of [-1,1]){
  for(const z of [1.456,-1.91,-5.18])windowAt(sign*8.25,z,-sign,0,2.12);
  for(const x of [3.79,6.69])windowAt(sign*x,-7.45,0,1,2.06);
  for(const x of [3.26,6.53])windowAt(sign*x,3.45,0,-1,2.18);
}
habits.useWindows?.(windows);
// The fixed façade survives floor-plan edits. Key openings by sill position
// so a new bay can be added without renumbering previously saved windows.
const windowKey=(sill,deck=0)=>(deck===1?'1:':'0:')+sill.x+':'+sill.z;
const windowGap=(source,sill,deck=0)=>source?.windowStates?
  clamp(Number(source.windowStates[windowKey(sill,deck)])||0,0,1):Number(source?.windowOpen===true);
// A pair of sliding centre lights parks behind the side lights. The
// clear gap excludes the meeting stiles at the inside edges.
const sashTravel=w=>w*.238;
const clearGap=(w,open)=>Math.max(0,sashTravel(w)*open-.047);
const walls=[],doors=[];
function wall(x,z,w,d,outer=false){
  walls.push({x,z,w,d,outer,along:w>d});
}
wall(0,-7.6,16.8,.13,true);
for(const sign of [-1,1]){
  wall(8.4*sign,-2,.13,11.2,true);
  wall(5.35*sign,-.4,6.1,.12);
  for(const [a,b] of [[-7.6,-6.06],[-4.54,-2.62],[-1.1,.83],[2.36,3.6]])wall(sign*2.3,(a+b)/2,.12,b-a);
  for(const z of [-5.3,-1.86,1.595])doors.push({x:2.3*sign,z,w:1.24,d:1.16});
  wall(4.75*sign,3.6,7.3,.13,true);
}
doors.push({x:0,z:3.6,w:1.86,d:1.24});
const envelope=walls.filter(w=>w.outer),entrance=doors.at(-1);
const plans=new WeakMap();
function geometry(layout,deck=0){
  const plan=layout?.plan;
  if(!plan)return {walls,doors,holes:[]};
  let levels=plans.get(plan);
  if(!levels||levels.revision!==blueprint.revision(plan)){
    levels={revision:blueprint.revision(plan)};plans.set(plan,levels);
  }
  if(!levels[deck]){
    const lines=blueprint.segments(plan,deck);
    const boundary=deck?[...envelope,{x:0,z:3.6,w:2.21,d:.13,outer:true,along:true}]:envelope;
    levels[deck]={walls:[...boundary,...lines.walls],doors:deck?lines.doors:[...lines.doors,entrance],
      holes:deck?blueprint.holes(plan):[],stairs:blueprint.stairBox(plan)};
  }
  return levels[deck];
}
const wallsFor=(layout,deck=0)=>geometry(layout,deck).walls;
const doorsFor=(layout,deck=0)=>geometry(layout,deck).doors;

// Geometric quadrants are useful camera bookmarks, but are not rooms.
// A room's purpose comes from furnishings visible on this particular floor.
// A closed partition (including glazing) cuts influence at its centre plane.
// An open doorway admits heat and interaction, but separates room labels.
function visibleBetween(layout,a,b,divideDoors=false){
  const deck=deckOf(a);
  if(deck!==deckOf(b))return false;
  const level=geometry(layout,deck),dx=b.x-a.x,dz=b.z-a.z;
  const crossesPlane=w=>{
    const along=w.along??(w.w>w.d);
    const delta=along?dz:dx;
    if(Math.abs(delta)<1e-7)return false;
    const t=(along?w.z-a.z:w.x-a.x)/delta;
    if(t<=0||t>=1)return false;
    return along?Math.abs(a.x+t*dx-w.x)<=w.w*.5+.004:Math.abs(a.z+t*dz-w.z)<=w.d*.5+.004;
  };
  return !level.walls.some(crossesPlane)&&(!divideDoors||!level.doors.some(crossesPlane));
}
const purposes=Object.freeze({
  sofa:'living',tv:'living',hearth:'living',
  bed:'bedroom',nest:'bedroom',strawNest:'bedroom',kennel:'bedroom',
  fridge:'kitchen',pantry:'kitchen',stove:'kitchen',
  desk:'studio',books:'studio',piano:'studio',
  aquarium:'porch',windowseat:'porch',rattan:'porch',teapot:'porch',
  basket:'play',tree:'play',shelf:'play',litter:'litter'
});
const regionNames=Object.freeze({living:'客厅',bedroom:'休息区',kitchen:'厨房',studio:'书房',porch:'休闲区',
  play:'玩耍区',litter:'猫砂区',garden:'花园',inside:'室内'});
const regionName=id=>Object.hasOwn(regionNames,id)?regionNames[id]:undefined;
function regionAt(layout,p){
  if(outside(p))return 'garden';
  let region='inside',best=5.6;
  for(const f of layout.items){
    const purpose=purposes[f.type];
    if(!purpose||deckOf(f)!==deckOf(p)||outside(f))continue;
    if(p===f)return purpose;
    const distance=gap(f,p);
    if(distance>=best||distance>(purpose==='litter'?1.55:purpose==='play'?2.75:5.6))continue;
    if(!visibleBetween(layout,p,f,true))continue;
    region=purpose;best=distance;
  }
  return region;
}
const rows=[
 // key, name, floor width/depth, top, behaviour, category
 ['sofa','焦糖沙发',2.05,.93,.41,'rest',0],
 ['bed','棉花糖床',1.64,1.96,.52,'rest',0],
 ['nest','小熊窝',1.12,.92,.14,'rest',0],
 ['cushion','花瓣软垫',.93,.93,.125,'rest',0],
 ['bench','长凳',1.65,.82,.44,'rest',0],
 ['table','橡木圆桌',1.36,1.36,.76,'perch',1],
 ['desk','写字台',1.82,.94,.77,'perch',1],
 ['longtable','林间长桌',2.58,1.04,.74,'perch',1],
 ['tv','小鸟电视',1.56,.19,.906,'listen',1],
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
 ['mirror','落地镜',.8,.38,1.28,'gaze',1],
 ['waterBowl','水滴碗',.44,.42,.15,'drink',2],
 ['flowerpot','小陶盆',.42,.42,.34,'sniff',4],
 ['blossom','花瓣夜灯',.39,.39,.44,'listen',1],
 ['basket','玩具筐',.87,.63,.58,'sniff',3],
 ['kennel','小木屋',1.58,1.41,.08,'tent',3],
 ['windowseat','看鸟矮柜',1.88,.85,.64,'rest',0],
 ['rattan','藤编日光榻',1.74,.99,.31,'rest',0],
 ['print','花园挂画',.82,.08,.73,'sniff',1],
 ['shelf','浮云猫道',1.44,.66,1.07,'perch',3],
 ['teapot','下午茶',.42,.39,.33,'sniff',1],
 ['clock','小屋电子钟',.54,.18,.86,'listen',1],
 ['trellis','蔷薇花架',1.68,.62,1.76,'sniff',4],
 ['fetchBird','布艺小鸟',.29,.23,.18,'sniff',3],
 ['fetchDisc','软飞盘',.31,.31,.07,'sniff',3],
 ['fetchBall','弹力球',.22,.22,.16,'sniff',3],
 ['birdBowl','小鸟碗',.66,.6,.54,'sniff',4],
 ['pomBall','星铃绒球',.32,.32,.31,'ball',3],
 ['snowMat','初雪织毯',1.62,1.19,.018,'soft',5],
 ['pressedFrame','四季压花相框',.48,.27,.45,'listen',1],
 ['vase','小瓷花瓶',.38,.38,.36,'sniff',1],
 ['starVase','星月花瓶',.38,.38,.36,'sniff',1],
 ['pumpkinLamp','秋夜南瓜灯',.45,.45,.38,'listen',1],
 ['strawNest','稻香窝垫',1.12,.92,.14,'rest',0],
 ['berryMat','莓染棉麻毯',1.62,1.19,.018,'soft',5],
 ['shareBasket','门口分享篮',.65,.5,.46,'sniff',2]
];
const catalog=Object.fromEntries(rows.map(([type,name,w,d,h,use,category])=>[type,{type,name,w,d,h,use,category}]));
const themes=['蜂蜜','玫瑰','湖蓝','青杏','薰衣草','栗棕'];
const catHome=[
 ['hearth',0,-7.1],['plant',-1.58,-7],['sofa',-1.63,-.15,1,0],['tree',1.49,-3.5,0,2],
 ['rug',0,.16,0,1],['wool',.89,.97,0,1],['lamp',1.83,-.43,0,1],
 ['bed',-5.49,-6.23,0,4],['nest',-5.77,-1.14,0,1],['mat',-5.45,-4.63,0,4],['lamp',-4.15,-6.95,0,0],
 ['fridge',7.53,-6.77,0,2],['pantry',4.73,-6.87,0,0],['dish',6.42,-1.34,3,0],['water',5.49,-.91,0,2],['mat',4.75,-5.47],
 ['desk',4.14,.23,0,5],['books',7.91,1.62,3,2],['box',5.55,2.74,0,0],['round',4,1.57,0,2],
 ['aquarium',-4.16,.095,0,3],['table',-7.37,1.6,0,0],['litter',-3.42,2.93],['plant',-5.4,5.9,1,3],
 ['bench',4.85,4.36,0,0],['flower',6.79,4.32,0,1],['tent',-3.95,5.10,0,1],['cushion',-2.26,5.42,0,1],
 ['bath',-4.25,7.15],['ball',1.39,6.44,0,2],['flower',-1.82,7.85,2,1],['flower',-.25,7.95,2,2],
 ['mirror',1.9,2.8,3,5]
];
const dogHome=[
 ['hearth',0,-7.1],['plant',1.67,-7],['sofa',0,-4.37,0,2],['basket',-1.76,-.36,1,5],
 ['rug',0,-3.31,0,2],['ball',.61,-2.92,0,1],['lamp',1.83,-.43,0,0],
 ['bed',-6.77,-5.32,1,2],['nest',-5.42,-6.7,0,0],['round',-4.69,-4.74,0,0],['lamp',-7.84,-3.9,0,5],
 ['fridge',7.42,-5.87,3,0],['pantry',5.13,-6.95,0,5],['dish',5.82,-1.03,2,2],['waterBowl',4.99,-1.01,2,0],['mat',5.38,-1.87,0,2],
 ['desk',7.68,1.68,3,0],['books',4.12,.086,0,3],['cushion',4.33,2.55,0,0],['round',5.67,1.69,0,0],
 ['rattan',-5.16,.39,0,2],['windowseat',-7.72,1.65,1,1],['water',-3.69,2.87,0,2],['plant',-5.4,5.9,1,3],
 ['bench',6.8,4.43,0,5],['flower',2.11,6.61,1,1],['kennel',-6.84,4.85,0,2],['mat',-.07,4.06,0,0],
 ['bath',-5.76,7.15],['ball',1.39,6.44,0,2],['trellis',-2.42,9.85,2,1],['flower',-1.92,6.62,3,2],
 ['mirror',1.9,2.8,3,5]
];
// Assemble the original ids first. The old single-storey import relies on
// the order of this pack to preserve the identity of customised pieces.
function starterPack(kind='cat'){
 const dog=kind==='dog',initial=[...(dog?dogHome:catHome),
   [dog?'fetchDisc':'fetchBird',-.68,1.51],['birdBowl',-2.9,7.05,0,2]];
  const result={version:1,moveIn:true,kind:dog?'dog':'cat',walls:dog?2:0,floor:dog?1:0,items:initial.map(([type,x,z,q=0,color=0],n)=>
    ({id:n+1,type,x:step(x),z:step(z),q,color})),stored:[],nextId:initial.length+1,likes:{}};
  result.items.push({id:result.nextId++,type:'clock',x:dog?-1.5:1.5,z:-7.4,q:0,y:1.45,color:dog?2:0});
  result.items.push({id:result.nextId++,type:'tv',x:dog?2.05:-2.05,z:-3.7,q:dog?3:1,y:1.33,color:dog?1:2});
  return result;
}
function fresh(kind='cat'){
  const layout=starterPack(kind);
  // Basket positions leave the central runway and entrance clear.
  for(const f of layout.items){
    if(f.type==='wool')Object.assign(f,{type:'basket',x:1,z:.85,q:3});
    if(f.type==='ball'&&f.z>4)Object.assign(f,{type:'basket',x:1.4,z:6.45,q:3});
  }
  layout.items=layout.items.filter(f=>!looseToy(f));
  for(const f of layout.items)if(f.type==='basket'){
    f.x=step(f.x);f.z=step(f.z);
  }
  return layout;
}
// Migration is applied only to existing, occupied homes, not loose object
// drafts or the first-run chooser. Never stuff a basket into a doorway.
function gatherToys(layout){
  if(layout.moveIn||!layout.items.some(looseToy))return layout;
  const previous=layout.items.filter(looseToy);
  if(layout.stored.length+previous.length>capacity)return layout;
  const layoutWithout={...layout,items:layout.items.filter(f=>!looseToy(f))};
  if(!layoutWithout.items.some(f=>f.type==='basket')){
    const sites=[...fresh(layout.kind).items.filter(f=>f.type==='basket'),...previous];
    const id=nextId(layout);
    for(const p of sites){
      const item={id,type:'basket',x:p.x,z:p.z,q:p.q,color:p.color,...(p.deck?{deck:1}:{})};
      if(!valid(layoutWithout,item))continue;
      const space=new Floor({...layoutWithout,items:[...layoutWithout.items,item]},.36);
      if(!space.connected()||!space.approach(world(space.nearest({x:0,z:0})),item))continue;
      layoutWithout.items.push(item);break;
    }
    if(!layoutWithout.items.some(f=>f.type==='basket'))return layout;
  }
  layout.items=layoutWithout.items;
  for(const item of previous){
    const packed={...item};delete packed.deck;delete packed.y;layout.stored.push(packed);
  }
  layout.nextId=nextId(layout);
  return layout;
}
// q remains a quarter-turn count for old saves. Fractions store any angle
// to 1/10 degree without losing exact right angles on repeated edits.
const degrees=q=>Number.isFinite(q)?((Math.round(q*900)%3600+3600)%3600)/10:0;
const quarter=q=>degrees(q)/90;
const trig=q=>Number.isInteger(q)?[[1,0],[0,1],[-1,0],[0,-1]][q&3]:[Math.cos(q*Math.PI/2),Math.sin(q*Math.PI/2)];
function box(item){
  const d=catalog[item.type],q=item.q||0,[c,s]=trig(q);
  const w=d.w*Math.abs(c)+d.d*Math.abs(s),h=d.d*Math.abs(c)+d.w*Math.abs(s);
  const a={x:item.x,z:item.z,w,d:h};
  if(!Number.isInteger(q))Object.assign(a,{c,s,a:d.w*.5,b:d.d*.5});
  return a;
}
function edge(f,p){
  const [c,s]=trig(f.q||0),dx=p.x-f.x,dz=p.z-f.z,d=catalog[f.type];
  return f.type==='round'?d.w*.5-Math.hypot(dx,dz):
    Math.min(d.w*.5-Math.abs(dx*c-dz*s),d.d*.5-Math.abs(dx*s+dz*c));
}
function gapToBox(o,x,z){
  const dx=x-o.x,dz=z-o.z;
  const u=Math.max(0,o.a?Math.abs(dx*o.c-dz*o.s)-o.a:Math.abs(dx)-o.w*.5);
  const v=Math.max(0,o.b?Math.abs(dz*o.c+dx*o.s)-o.b:Math.abs(dz)-o.d*.5);
  return u*u+v*v;
}
function overlapsAxis(a,b,pad){
  if(!a.a)return true;
  const x=b.x-a.x,z=b.z-a.z;
  const c=b.a?Math.abs(a.c*b.c+a.s*b.s):Math.abs(a.c);
  const s=b.a?Math.abs(a.c*b.s-a.s*b.c):Math.abs(a.s);
  const w=b.a||b.w*.5,d=b.b||b.d*.5;
  return Math.abs(x*a.c-z*a.s)<a.a+c*w+s*d+pad&&Math.abs(z*a.c+x*a.s)<a.b+s*w+c*d+pad;
}
function crosses(a,b,pad=.005){
  return Math.abs(a.x-b.x)<(a.w+b.w)*.5+pad&&Math.abs(a.z-b.z)<(a.d+b.d)*.5+pad&&
    overlapsAxis(a,b,pad)&&overlapsAxis(b,a,pad);
}
function within(a){
  return a.x-a.w/2>=bounds.l+.03&&a.x+a.w/2<=bounds.r-.03&&a.z-a.d/2>=bounds.b+.03&&a.z+a.d/2<=bounds.f-.03&&
    !margins.some(m=>crosses(m,a));
}
const hanging=f=>f.type==='clock'||f.type==='print'||f.type==='shelf'||f.type==='tv';
const small=f=>['blossom','flowerpot','teapot','pressedFrame','vase','starVase','pumpkinLamp'].includes(f.type);
const supports=f=>f.type==='desk'||f.type==='table'||f.type==='windowseat'||f.type==='longtable';
const planter=f=>f.type==='vase'||f.type==='starVase'||f.type==='flowerpot';
// The ledge has room for one bracket inside each window, on the side
// opposite the visitor's landing spot. The sliding panes stay behind it.
function sillSpot(f){
  if(!planter(f))return;
  for(const w of windows){
    const dx=f.x-w.x,dz=f.z-w.z;
    const inset=dx*w.nx+dz*w.nz,offset=dx*w.nz-dz*w.nx;
    if(inset<-.16||inset>.41||Math.abs(offset)>.74)continue;
    return {...f,x:step(w.x+w.nx*.275-w.nz*.472),z:step(w.z+w.nz*.275+w.nx*.472),y:w.y,
      q:w.nx===1?1:w.nx===-1?3:w.nz===1?0:2};
  }
}
function sillPlant(f){
  if(!planter(f)||f.on||!f.y)return false;
  const spot=sillSpot(f);
  return !!spot&&spot.y===f.y&&spot.x===f.x&&spot.z===f.z&&spot.q===f.q;
}
// Height is the bottom of the model. Leave room for the skirting board
// and the top rail. The climbable shelf has fixed steps and a landing.
function mountHeight(f){
  if(f.type==='shelf')return;
  const original=f.type==='clock'?1.45:1.33;
  // Existing saves and starter packs use a centimetre-specific datum.
  // Keep it lossless when only changing walls or reading an older save.
  if(!Number.isFinite(f.y)||Math.abs(f.y-original)<1e-6)return original;
  const y=f.y;
  return clamp(step(y),.25,Math.floor((2.68-catalog[f.type].h)*20)/20);
}
function mount(f,wall,side){
  const a=wall.along?'x':'z',b=wall.along?'z':'x',spec=catalog[f.type];
  const span=((wall.along?wall.w:wall.d)-spec.w)*.5-.045;
  if(span<0)return;
  const q=wall.along?(side>0?0:2):(side>0?1:3);
  if(wall.outer&&side!==(wall[b]>0?-1:1))return;
  const pos={...f,q,[a]:step(clamp(f[a],wall[a]-span,wall[a]+span)),[b]:step(wall[b]+side*(spec.d*.5+.131))};
  // Leave the glazing, gathered curtains and door jambs clear.
  if(wall.outer&&windows.some(w=>Math.abs(w[b]-wall[b])<.23&&Math.abs(w[a]-pos[a])<(w.w+spec.w)*.5+.31))return;
  if(f.type!=='shelf')pos.y=mountHeight(f);
  return pos;
}
function wallSpot(f,layout){
  let out,dist=Infinity;
  for(const wall of wallsFor(layout,deckOf(f)))if(!wall.window)for(const side of [-1,1]){
    const p=mount(f,wall,side);
    if(p&&gap(f,p)<dist){out=p;dist=gap(f,p);}
  }
  return out;
}
function wallSpots(f,room,layout){
  const options=[];
  for(const wall of wallsFor(layout,deckOf(f)))if(!wall.window)for(const side of [-1,1]){
    const count=Math.ceil((wall.along?wall.w:wall.d)*4);
    for(let i=1;i<count;i++){
      const along=wall.along?'x':'z',t=i/count-.5;
      const p=mount({...f,[along]:wall[along]+(wall.along?wall.w:wall.d)*t},wall,side);
      if(p&&(!room||roomAt(p.x,p.z)===room))options.push(p);
    }
  }
  return options.sort((a,b)=>gap(a,f)-gap(b,f));
}
// Keep a mug or potted plant clear of the centre where a cat can sit.
// Project a small thing near the end of a cabinet onto its actual top.
function onTopOf(f,o){
  if(!o||!supports(o)||deckOf(o)!==deckOf(f))return false;
  const x=f.x-o.x,z=f.z-o.z,[c,s]=trig(o.q),cx=x*c-z*s,cz=x*s+z*c;
  const width=catalog[f.type].w*.5;
  if(o.type==='table')return Math.hypot(x,z)<.656-width&&Math.hypot(x,z)>.36;
  const d=catalog[o.type];
  return Math.abs(cx)<d.w*.5-width-.032&&Math.abs(cx)>.47&&
    Math.abs(cz-(o.type==='desk'?.091:0))<d.d*.5-width-(o.type==='desk'?.147:.024);
}
function project(layout,f){
  const item={...f,q:quarter(f.q),x:step(f.x),z:step(f.z)};
  delete item.on;delete item.y;
  if(hanging(item))return wallSpot(item,layout)||item;
  if(small(item)){
    const parent=layout.items.find(o=>onTopOf(item,o));
    if(parent){item.on=parent.id;item.y=catalog[parent.type].h;}
    else if(planter(item))return sillSpot(item)||item;
  }
  return item;
}
function moveParts(layout,move){
  const old=layout.items.find(o=>o.id===move.id);
  const parts=[move];
  if(!old||!supports(old))return parts;
  for(const f of layout.items)if(f.on===old.id){
    const [c,s]=trig(move.q-old.q),dx=f.x-old.x,dz=f.z-old.z;
    const child={...f,x:childPoint(move.x+c*dx+s*dz),z:childPoint(move.z+c*dz-s*dx),q:quarter(f.q+move.q-old.q)};
    if(move.deck)child.deck=1;else delete child.deck;
    parts.push(child);
  }
  return parts;
}
function reason(layout,item,ignore=item.id){
  if(!Object.hasOwn(catalog,item.type)||!Number.isFinite(item.x)||!Number.isFinite(item.z)||
    !Number.isFinite(item.q??0))return 'invalid';
  const b=box(item),flat=catalog[item.type].category===5;
  if(!within(b))return 'boundary';
  const deck=deckOf(item),level=geometry(layout,deck);
  if(deck&&(b.x-b.w/2<blueprint.left+.03||b.x+b.w/2>blueprint.right-.03||!layout.plan?.stairs||
    b.z+b.d/2>blueprint.front-.04||level.holes.some(r=>crosses(r,b))))return 'floor';
  if(level.stairs&&crosses(level.stairs,b))return 'stair';
  if(item.type==='birdBowl'&&Math.abs(b.x)-b.w*.5<8.4&&b.z-b.d*.5<3.74)return 'outside';
  if(!deck&&!item.on&&!slopeFree(b.x,b.z,b.w,b.d))return 'slope';
  if(item.on){
    const parent=layout.items.find(o=>o.id===item.on);
    if(!small(item)||!onTopOf(item,parent)||item.y!==catalog[parent.type].h)return 'support';
  }else if(hanging(item)){
    const p=wallSpot(item,layout);
    if(!p||gap(item,p)>.001||item.q!==p.q||item.y!==p.y)return 'mount';
  }else if(item.y&&!sillPlant(item))return 'support';
  if(!deck&&(fields(layout).plots.some(p=>crosses(p,b))||landmarks.some(p=>crosses(p,b))))return 'garden';
  if(level.walls.some(w=>crosses(w,b)))return 'wall';
  if(!flat&&level.doors.some(d=>crosses(d.outer===false?
    {...d,w:d.along?Math.min(d.w,1.16):d.w,d:d.along?d.d:Math.min(d.d,1.16)}:d,b,-.02)))return 'door';
  for(const o of layout.items){
    if(deckOf(o)!==deck||o.id===ignore||o.id===item.on||o.on===item.id||flat!==(catalog[o.type].category===5))continue;
    if(!crosses(box(o),b))continue;
    if((item.y||0)>=((o.y||0)+catalog[o.type].h+.08)||(o.y||0)>=((item.y||0)+catalog[item.type].h+.08))continue;
    return 'occupied';
  }
  return '';
}
function valid(layout,item,ignore=item.id){return !reason(layout,item,ignore);}
const number=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0;
function nextId(layout){
  const entries=[...layout.items,...(layout.stored||[])];
  const next=Math.max(1,number(layout.nextId,1e7),...entries.map(o=>o.id+1));
  if(next<=1e7)return next;
  let id=1;
  while(entries.some(o=>o.id===id))id++;
  return id;
}
// Frozen 0.11.1 starter after its 5 cm save-grid rounding. Match every ID,
// finish, turn and position. A single move or recolour belongs to the player.
const starter111=[
  ['hearth',-.15,-4],['plant',-1.55,-3.9],['sofa',-1.65,-.15,1],['tree',1.55,-3.5,0,2],
  ['rug',0,.15,0,1],['wool',.9,.95,0,1],['lamp',1.85,-.45,0,1],
  ['bed',-4.3,-3.25,0,4],['nest',-5.2,-1.15,0,1],['mat',-3.7,-1.65,0,4],['lamp',-2.95,-3.9],
  ['fridge',5.25,-3.7,0,2],['pantry',3.55,-3.85],['dish',5.4,-1.05,3],['water',4.5,-.9,0,2],['mat',3.7,-2.45],
  ['desk',4.15,.25,0,5],['books',5.6,1.6,3,2],['box',4.55,2.75],['round',4,1.55,0,2],
  ['aquarium',-4.15,.1,0,3],['table',-4.95,1.6],['litter',-3.4,2.95],['plant',-5.4,5.9,1,3],
  ['bench',4.85,4.15],['flower',2.15,4.15,0,1],['tent',-3.95,4.75,0,1],['cushion',-2.25,4.65,0,1],
  ['bath',-4.25,7.15],['ball',1.4,6.45,0,2],['flower',-1.8,7.85,2,1],['flower',-.25,7.95,2,2],
  ['mirror',1.9,2.8,3,5]
];
function extendFirstHome(data,layout){
  // kind persists on the very first save, including after a player removes
  // an extra. Never re-stock an emptied house or a modern storage layout.
  if(data.kind!==undefined||data.stored!==undefined||data.nextId!==undefined||
    !layout.items.length||data.items.length>64||layout.items.length!==data.items.length)return;
  const original=layout.items;
  const untouched=!layout.walls&&!layout.floor&&!data.changes?.ids?.length&&original.length===starter111.length&&
    original.every(f=>{
      const [type,x,z,q=0,color=0]=starter111[f.id-1]||[];
      return f.type===type&&f.x===x&&f.z===z&&f.q===q&&f.color===color;
    });
  if(untouched){
    const next=starterPack(layout.kind);
    // Keep the identity of every matching piece, including the fountain
    // which changes slots in the dog house. Retired pieces go into storage.
    // A memory about a tree must never start pointing at a basket.
    const spare=original.filter(f=>next.items[f.id-1]?.type!==f.type);
    for(const f of next.items){
      if(starter111[f.id-1]?.[0]===f.type)continue;
      const i=spare.findIndex(v=>v.type===f.type);
      f.id=i<0?layout.nextId++:spare.splice(i,1)[0].id;
    }
    layout.items=next.items;layout.stored=spare;
    layout.walls=next.walls;layout.floor=next.floor;
    return;
  }
  // Preserve the entire old footprint, even if the owner had repainted
  // just one wall. The old windows are now several metres from their seats.
  // Put missing essentials and a watch spot only in the new side wings.
  const has=type=>original.some(f=>f.type===type);
  const add=(type,x,z,q,color)=>{
    const id=nextId({...layout,nextId:Math.max(layout.nextId,starter111.length+1)});
    const f={type,x,z,q,color,id};
    if(has(type)||!valid(layout,f))return;
    const trial=new Floor({...layout,items:[...original,f]},.36);
    if(!trial.connected()||!trial.approach(world(trial.nearest({x:0,z:0})),f))return;
    original.push(f);
    layout.nextId=nextId(layout);
  };
  add('dish',7.25,-3.3,3,0);
  if(!has('water'))add('waterBowl',7.25,-2.45,3,2);
  if(!original.some(f=>habits.windowFor(f))){
    add('windowseat',-6.75,-6.9,0,1);
    add('windowseat',-7.7,1.65,1,1);
  }
  if(layout.kind==='dog'){
    add('basket',6.95,4.45,0,5);
    add('kennel',-6.85,4.85,0,2);
  }
}
function clean(data,kind='cat'){
  if(data?.version!==1||!Array.isArray(data.items))return fresh(kind);
  const layout={version:1,kind:['dog','cat'].includes(data.kind)?data.kind:kind==='dog'?'dog':'cat',
    walls:number(data.walls,5),floor:number(data.floor,5),items:[],stored:[],likes:{},nextId:data.nextId};
  // A 0.13 or earlier layout has no flag. Never cover an existing home
  // with the first-run chooser, including when its owner emptied every room.
  if(data.moveIn===true)layout.moveIn=true;
  const field=cleanField(data.field,layout);
  if(field)layout.field=field;
  const plan=blueprint.clean(data.plan);
  // A damaged plan can strand upstairs pieces. Keep their ids in storage
  // and let the owner choose a new shell. Older single-floor saves are valid.
  const recover=(data.plan!=null&&(!plan||(data.plan.stairs&&!plan.stairs)))||
    (!plan?.stairs&&data.items.some(f=>f?.deck===1));
  if(recover)layout.moveIn=true;
  if(plan)layout.plan=plan;
  const sketch=blueprint.clean(data.sketch);
  if(sketch)layout.sketch=sketch;
  const placed=data.items.slice(0,capacity),saved=Array.isArray(data.stored)?data.stored.slice(0,capacity):[];
  const ids=new Set(),displaced=new Map();
  // A table may come later than its flowerpot in a player's item list.
  const unpack=(f,stored)=>{
    if(!f||!number(f.id,1e7)||!Object.hasOwn(catalog,f.type)||typeof f.type!=='string'||
      !Number.isFinite(f.x)||!Number.isFinite(f.z)||ids.has(f.id))return;
    const point=f.on&&small(f)?childPoint:step;
    const next={id:f.id,type:f.type,x:point(clamp(f.x,-100,100)),z:point(clamp(f.z,-100,100)),q:quarter(f.q),color:number(f.color,5)};
    if(!stored&&f.deck===1)next.deck=1;
    if(stored){
      if(f.on&&small(f))next.on=f.on;
      layout.stored.push(next);
    }else{
      if(f.on&&small(next)){
        const host=layout.items.find(o=>o.id===f.on);
        if(!host)return;
        next.on=host.id;next.y=catalog[host.type].h;
      }
      if(hanging(next)&&next.type!=='shelf')next.y=mountHeight(f);
      if(!next.on&&planter(next)&&f.y===1.092)next.y=f.y;
      const blocked=reason(layout,next);
      // Consolidated beds can cover a former lawn. Store those pieces and
      // their tabletop objects together instead of silently losing either.
      if(!next.deck&&(blocked==='slope'||blocked==='garden'&&[...fields(layout).plots,...outcrops].some(b=>crosses(b,box(next)))))displaced.set(next.id,next);
      if(blocked)return;
      layout.items.push(next);
    }
    ids.add(f.id);
  };
  for(const f of placed)if(!f?.on)unpack(f,false);
  for(const f of placed)if(f?.on)unpack(f,false);
  for(const f of saved)unpack(f,true);
  for(const f of displaced.values()){
    if(ids.has(f.id))continue;
    const children=placed.filter(o=>o?.on===f.id);
    if(layout.stored.length+1+children.length<=capacity){
      unpack(f,true);
      for(const child of children)unpack(child,true);
      continue;
    }
    // A full old storeroom is legal. Look on the new terraces first,
    // shifting the entire table setting by exactly the same amount.
    const side=f.x<0?-1:1;
    search:for(const sign of [side,-side])for(let x=10.5;x<=bounds.r-1;x+=.75){
      for(let z=4.75;z<=bounds.f-1;z+=.75){
        const target={...f,x:sign*x,z};
        if(!valid(layout,target))continue;
        unpack(target,false);
        for(const o of children)unpack({...o,x:o.x+target.x-f.x,z:o.z+target.z-f.z},false);
        break search;
      }
    }
  }
  const index=new Map(placed.map((f,i)=>[f?.id,i]));
  layout.items.sort((a,b)=>index.get(a.id)-index.get(b.id));
  if(recover)for(const f of placed)if(layout.stored.length<capacity)unpack(f,true);
  for(const f of layout.stored)if(f.on&&!layout.stored.some(o=>o.id===f.on&&supports(o)))delete f.on;
  layout.nextId=nextId(layout);
  extendFirstHome(data,layout);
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
  const [c,s]=trig(p.q||0);
  return {x:p.x+dx*c+dz*s,z:p.z+dz*c-dx*s,...(p.deck===1?{deck:1}:{})};
}
function gap(p,r){return Math.hypot(p.x-r.x,p.z-r.z);}
// Portable toys are tested continuously by ToyContacts. Keeping a second
// static footprint here would leave an invisible obstacle after a throw.
function looseToy(f){return catalog[f.type]?.use==='ball'||f.type==='fetchBall'||f.type==='fetchBird'||f.type==='fetchDisc';}
function solid(f){
  // Low wall pieces protrude far enough to catch a passing ear or shoulder.
  if(hanging(f))return !f.y||f.y<1.16;
  return !f.y&&!looseToy(f)&&catalog[f.type].use!=='soft';
}
const cell=.2,W=Math.round((bounds.r-bounds.l)/cell)+1,H=Math.round((bounds.f-bounds.b)/cell)+1;
// Flood fills are synchronous. Only their parent maps escape; reuse the
// queue across pets and precompute neighbours rather than allocating an
// array at every cell (the wider terraces now contain over 40,000 cells).
const queue=new Int32Array(W*H),neighbours=[1,W,-1,-W,W+1,W-1,-W+1,-W-1];
const world=i=>({x:i%W*cell+bounds.l,z:Math.floor(i/W)*cell+bounds.b});
const cellAt=p=>clamp(Math.round((p.x-bounds.l)/cell),0,W-1)+W*clamp(Math.round((p.z-bounds.b)/cell),0,H-1);

// Paw routes and rolling furniture share swept contact tests. A small toy
// needs its own radius and can hit other toys, but never needs a path grid.
class Clearance {
  constructor(radius,objects,layout,deck=0){
    this.radius=radius;
    this.deck=deck;
    const level=geometry(layout,deck);
    this.solids=[...level.walls,...(deck?[...level.holes,...upperEdges]:[...fields(layout).cropRows,...landmarks]),...objects.map(box)];
    if(level.stairs&&!deck)this.solids.push(level.stairs);
  }
  free({x,z}){
    const r=this.radius;
    if(!Number.isFinite(x)||!Number.isFinite(z)||x<bounds.l+r||x>bounds.r-r||z<bounds.b+r||z>(this.deck?3.6:bounds.f)-r)return false;
    for(const o of this.solids){
      if(Math.abs(x-o.x)>o.w*.5+r||Math.abs(z-o.z)>o.d*.5+r)continue;
      if(gapToBox(o,x,z)<r*r-1e-10)return false;
    }
    return true;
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
      if(o.x+o.w*.5<x0||o.x-o.w*.5>x1||o.z+o.d*.5<z0||o.z-o.d*.5>z1)continue;
      // Transform the route into the local frame of a rotated object;
      // empty corners of the broad-phase box must remain walkable.
      const c=o.c??1,s=o.s||0,u=(a.x-o.x)*c-(a.z-o.z)*s,v=(a.z-o.z)*c+(a.x-o.x)*s;
      const w=o.a||o.w*.5,d=o.b||o.d*.5,du=dx*c-dz*s,dv=dx*s+dz*c;
      if(Math.abs(u*dv-v*du)<Math.abs(dv)*w+Math.abs(du)*d&&
         Math.max(u,u+du)>=-w&&Math.min(u,u+du)<=w&&
         Math.max(v,v+dv)>=-d&&Math.min(v,v+dv)<=d)return false;
      for(const x of [-w,w])for(const z of [-d,d]){
        const t=clamp(((x-u)*du+(z-v)*dv)/l2,0,1);
        const ex=x-u-du*t,ez=z-v-dv*t;
        if(ex*ex+ez*ez<r*r-1e-10)return false;
      }
    }
    return true;
  }
}

function toyTrack(layout,item){
  const deck=deckOf(item);
  return new Clearance(catalog[item.type].w*.5,layout.items.filter(f=>deckOf(f)===deck&&f.id!==item.id&&!f.y&&catalog[f.type].category!==5),layout,deck);
}

// Build once after moving furniture. Clearance is the pet radius, independent
// of rig topology. A flood fill prevents routing through blocked diagonals.
class Lane extends Clearance {
  constructor(layout,radius=.29,guests=[],deck=0){
    super(clamp(radius,.18,.36),layout.items.filter(f=>deckOf(f)===deck&&solid(f)),layout,deck);
    for(const g of guests)if(deckOf(g)===deck&&Number.isFinite(g.x)&&Number.isFinite(g.z)&&g.w>0&&g.d>0)
      this.solids.push({x:g.x,z:g.z,w:g.w,d:g.d});
    this.layout=layout;
    this.cells=new Uint8Array(W*H);
    // Stamp only each obstacle's local rectangle. Building a full-size
    // 128-piece floor during an edit must be cheap on a mobile device.
    const r=this.radius;
    const rows=deck?Math.round((3.6-bounds.b)/cell)+1:H;
    for(let j=Math.ceil(r/cell);j<rows-Math.ceil(r/cell);j++)this.cells.fill(1,j*W+Math.ceil(r/cell),(j+1)*W-Math.ceil(r/cell));
    for(const o of this.solids){
      const low=cellAt({x:o.x-o.w*.5-r,z:o.z-o.d*.5-r}),high=cellAt({x:o.x+o.w*.5+r,z:o.z+o.d*.5+r});
      for(let z=Math.floor(low/W);z<=Math.floor(high/W);z++)for(let x=low%W;x<=high%W;x++){
        if(gapToBox(o,bounds.l+x*cell,bounds.b+z*cell)<r*r-1e-10)this.cells[z*W+x]=0;
      }
    }
  }
  nearest(p,mask=this.cells){
    const start=cellAt(p);
    if(mask[start])return start;
    // Most taps are just inside a chair or ridge. A point within 8 cells
    // cannot be beaten by anything outside the 17x17 local square.
    let best=-1,dist=Infinity;
    const x=start%W,z=Math.floor(start/W);
    for(const n of [8,Math.max(W,H)]){
      const left=Math.max(0,x-n),right=Math.min(W-1,x+n),end=Math.min(H-1,z+n);
      for(let j=Math.max(0,z-n);j<=end;j++){
        const dz=bounds.b+j*cell-p.z;
        if(dz*dz>dist)continue;
        for(let i=left;i<=right;i++){
          const index=j*W+i;
          if(!mask[index])continue;
          const dx=bounds.l+i*cell-p.x,d=dx*dx+dz*dz;
          if(d<dist){best=index;dist=d;}
        }
      }
      if(dist<(n*cell)**2)break;
    }
    return best;
  }
  anchor(p){
    if(this.free(p))return {x:p.x,z:p.z};
    const i=this.nearest(p);
    return i<0?null:world(i);
  }
  fill(start){
    if(this.lastFill?.start===start)return this.lastFill.parent;
    const q=queue,parent=new Int32Array(W*H);
    let n=1;
    q[0]=start;parent[start]=-1;
    for(let head=0;head<n;head++){
      const v=q[head];
      for(let i=0;i<8;i++){
        const d=neighbours[i];
        const next=v+d;
        if(!this.cells[next]||parent[next])continue;
        if(i>=4){
          const row=i<6?W:-W;
          if(!this.cells[v+row]||!this.cells[next-row])continue;
        }
        parent[next]=v;
        q[n++]=next;
      }
    }
    this.lastFill={start,parent};
    return parent;
  }
  connected(){
    if(this.layout.plan){
      const start=this.deck?blueprint.landing(this.layout.plan,1):entrance;
      if(!start||!this.free(start))return false;
      const home=this.nearest(start);
      if(home<0||!this.clear(start,world(home)))return false;
      const map=this.fill(home);
      for(const door of doorsFor(this.layout,this.deck))if(!this.free(door)||!map[this.nearest(door)])return false;
      // Sealed rooms remain usable as a draft but never strand an animal
      // in the live layout. Ignore tiny pockets between two chair legs.
      // A sliver behind the dog bed should not invalidate a well-connected
      // floor plan. Test structural enclosures independently of loose pieces.
      for(let p=0;p<map.length;p++)if(this.cells[p]&&!map[p]&&
        this.cells[p-1]&&this.cells[p+1]&&this.cells[p-W]&&this.cells[p+W]){
        if(!this.layout.items.length)return false;
        return new Lane({...this.layout,items:[]},this.radius,[],this.deck).connected();
      }
      return true;
    }
    const home=this.nearest({x:0,z:0});
    if(home<0)return false;
    const map=this.fill(home);
    return rooms.every(r=>{
      const i=this.nearest({x:r.focus[0],z:r.focus[1]},map);
      return i>=0&&Math.abs(world(i).x-r.x)<r.w*.5-.35&&Math.abs(world(i).z-r.z)<r.d*.5-.35;
    })&&doors.every(d=>this.free(d)&&!!map[this.nearest(d)]);
  }
  route(from,to,slack=.57){
    if(!this.free(from)||!Number.isFinite(to?.x)||!Number.isFinite(to?.z))return null;
    if(this.clear(from,to))return gap(from,to)>.006?[{x:to.x,z:to.z}]:[];
    const start=this.nearest(from);
    if(start<0)return null;
    const parent=this.fill(start),end=this.nearest(to,parent);
    if(end<0)return null;
    const exact=this.clear(world(end),to);
    if(!exact&&gap(world(end),to)>slack)return null;
    const trail=[];
    for(let cur=end;cur!==start;cur=parent[cur])trail.push(world(cur));
    trail.reverse();
    if(exact)trail.push({x:to.x,z:to.z});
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
    if(f.on){
      const support=this.layout.items.find(o=>o.id===f.on);
      if(support)return this.approach(from,support);
    }
    if(['dish','waterBowl','water'].includes(f.type)){
      const double=f.type==='dish',reach=Math.max(spec.d/2+this.radius+.012,f.type==='water'?.56:.49);
      const sites=[];
      for(const side of [-1,1]){
        for(const x of double?[-.202,.202]:[0])sites.push({point:local(f,x,side*reach),face:local(f,x,0)});
        const dx=double?.202*side:0;
        sites.push({point:local(f,dx+side*(double?Math.max(.51,.216+this.radius):reach),0),face:local(f,dx,0)});
      }
      for(const {point,face} of sites.sort((a,b)=>gap(a.point,from)-gap(b.point,from))){
        if(!this.free(point))continue;
        const path=this.route(from,point,.12);
        if(!path)continue;
        if(!path.length)path.push(point);
        path.at(-1).face=face;
        return path;
      }
      return null;
    }
    // Reach a ball from the near side, never walk through its centre. The
    // mirror is one-sided: reflections and noses belong on the glass side.
    if(looseToy(f)||spec.use==='gaze'){
      const ball=looseToy(f),turn=ball?Math.atan2(from.x-f.x,from.z-f.z):0;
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
    // A clock or picture hangs above the skirting. Approach it from the
    // visible face, leaving space to look up and clearing the hearth.
    if(f.y&&hanging(f)){
      for(const depth of f.type==='tv'?[1.95,1.61,1.23]:[.96,1.28,1.65])for(const x of [0,-.42,.42]){
        const aim=local(f,x,depth);
        if(!this.free(aim))continue;
        const path=this.route(from,aim,.12);
        if(path)return path;
      }
      return null;
    }
    const options=solid(f)?[[0,d],[-w,0],[w,0],[0,-d],[.45*w,d],[-.45*w,d]]:[[0,0]];
    let fallback=null;
    for(const [a,b] of options){
      const aim=local(f,a,b),path=this.route(from,aim,.28);
      if(!path)continue;
      // A flower bed is also a favourite rolling spot. Try the other
      // edges first if a wall or a neighbouring pot would block the roll.
      if(f.type==='flower'){
        const p=path.at(-1)||from;
        if([[.11,0],[-.11,0],[0,.11],[0,-.11]].some(([x,z])=>!this.clear(p,{x:p.x+x,z:p.z+z}))){
          fallback??=path;
          continue;
        }
      }
      return path;
    }
    return fallback;
  }
}
// The two planar maps deliberately do not share obstacles, even when an
// upstairs table is directly above downstairs furniture. A stair segment is
// a real route with a horizontal run, not an instantaneous height change.
class Floor {
  constructor(layout,radius=.29,guests=[]){
    this.layout=layout;
    this.lower=new Lane(layout,radius,guests);
    if(layout.plan?.stairs)this.upper=new Lane(layout,radius,guests,1);
    this.radius=this.lower.radius;
  }
  get cells(){return this.lower.cells;}
  get solids(){return this.lower.solids;}
  lane(point){return deckOf(point)?this.upper:this.lower;}
  free(p){return p?.stair?!!blueprint.onFlight(this.layout.plan,p):!!this.lane(p)?.free(p);}
  clear(a,b){return deckOf(a)===deckOf(b)&&!!this.lane(a)?.clear(a,b);}
  nearest(p,mask){return this.lane(p)?.nearest(p,mask)??-1;}
  fill(start){return this.lower.fill(start);}
  anchor(p){
    const lane=this.lane(p)||this.lower;
    const at=lane.anchor(p);
    if(at&&lane.deck)at.deck=1;
    return at;
  }
  connected(){
    if(!this.lower.connected())return false;
    if(!this.upper)return true;
    const {plan}=this.layout;
    const stair=blueprint.stairBox(plan);
    for(const d of [0,1]){
      if(wallsFor(this.layout,d).some(w=>crosses(stair,w))||
        doorsFor(this.layout,d).some(w=>crosses(stair,w)))return false;
    }
    return this.upper.connected()&&this.lower.free(blueprint.landing(plan,0))&&
      !!this.lower.route(entrance,blueprint.landing(plan,0),.03);
  }
  via(from,to,approach,slack){
    const first=this.lane(from),last=this.lane(to);
    if(!first||!last||!from||!to)return null;
    const onDeck=(points,lane)=>{
      if(!points||!lane.deck)return points;
      return points.map(p=>({...p,deck:1}));
    };
    const finish=p=>onDeck(approach?last.approach(p,to):last.route(p,to,slack),last);
    if(from.stair&&blueprint.onFlight(this.layout.plan,from)){
      const exit=blueprint.landing(this.layout.plan,last.deck),rest=finish(exit);
      return rest?[{...exit,stair:true},...rest]:null;
    }
    if(first===last)return finish(from);
    const enter=blueprint.landing(this.layout.plan,first.deck),exit=blueprint.landing(this.layout.plan,last.deck);
    const start=onDeck(first.route(from,enter,.03),first);
    if(!start||!first.free(enter)||!last.free(exit))return null;
    const rest=finish(exit);
    if(!rest)return null;
    return [...start,{...exit,stair:true},...rest];
  }
  route(from,to,slack){return this.via(from,to,false,slack);}
  approach(from,item){return this.via(from,item,true);}
}
// The planner receives only this bounded vocabulary. No application data,
// coordinates, free-form names or device signals are sent to a provider.
function affordance(item,pet,layout,now){
  const {use}=catalog[item.type],dog=(pet.species||breeds.byId[pet.breed]?.species)==='dog';
  if(item.y&&!item.on&&item.type!=='tv')return null;
  if(layout&&supports(item)&&item.type!=='longtable'&&layout.items.some(f=>f.on===item.id))return 'sniff';
  if(use==='dig'&&(dog||layout&&!habits.trayReady(layout,pet,now)))return null;
  if(dog&&['perch','climb','high'].includes(use))return 'sniff';
  return use;
}
// Weather is sampled at the place, not just at the centre of the house.
// Labels are fixed vocabulary for the model. No user-entered names escape.
function comfort(layout,f,pet,weather={}){
  const deck=deckOf(f),outside=!deck&&blueprint.outside(f,3.61);
  // A saved paw contact carries coordinates and support, never the type of
  // the furniture. Require a real footprint below the body, including a
  // kennel, rather than declaring every point near a canopy dry.
  const hut=outside&&layout.items.some(i=>!deckOf(i)&&
    (i.type==='tent'||i.type==='kennel')&&Math.abs(f.x-i.x)<.64&&Math.abs(f.z-i.z)<.64&&
    gap(f,i)<.49&&(f.y||0)<.33);
  const roof=outside&&(hut||Math.abs(f.x)<1.12&&f.z<4.29);
  const shelter=!outside||roof;
  const precipitation=(weather?.snowRate||0)>.02||(weather?.rainRate||0)>.03;
  const frost=!shelter&&((weather?.ground?.snow||0)>.085||(weather?.snowRate||0)>.13);
  const damp=!shelter&&(precipitation||(weather?.ground?.wet||0)>.21);
  const normal=Number.isFinite(weather?.tempC)?weather.tempC:21;
  const fire=!outside&&weather?.fireLit!==false&&layout.items.some(g=>g.type==='hearth'&&deckOf(g)===deck&&
    gap(f,g)<2.14&&visibleBetween(layout,f,g));
  const window=!outside&&windows.find(w=>gap(f,w)<1.84&&visibleBetween(layout,f,{...w,deck}));
  const opening=window?windowGap(weather,window,deckOf(f)):0;
  const sunny=!!weather?.isDay&&!precipitation&&(weather?.cloud??40)<56&&(outside&&!roof||!!window);
  const breeze=!shelter?clamp((weather?.windSpeed||0)*.148,0,6):opening*1.8;
  const feel=(outside?normal:21+clamp(normal-21,-22,22)*(.23+.24*opening))+
    (fire?5.7:0)+(sunny?2.1:0)-breeze-(frost?4.5:damp?2:0);
  const hardy=['husky','samoyed'].includes(pet.breed);
  const cold=feel<(hardy?7:17),hot=feel>(hardy?25:30);
  const air=frost?'snow':damp?'wet':fire?'fire':cold?'cold':hot?'hot':sunny?'sun':roof?'cover':outside?'open':'dry';
  return {air,cold,hot,damp,frost,fire,shelter,hardy,sunny,feel,outside,roof};
}
const restingUses=new Set(['rest','soft','warm','tent','perch','high','climb','hide']);
function canRest(layout,point,pet,weather){
  const c=comfort(layout,point,pet,weather);
  // Being hardy affects how long it is pleasant to play in snow, not
  // whether it is a sensible bed. Keep the dry room as the last resort.
  return !c.damp&&!c.frost&&!(c.outside&&!c.roof&&(c.cold||c.hot));
}
function safeUse(layout,point,use,pet,weather){
  return !restingUses.has(use)||canRest(layout,point,pet,weather);
}
function appeal(layout,f,pet,weather,use=catalog[f.type]?.use){
  if(!weather)return 1;
  const c=comfort(layout,f,pet,weather);
  const settle=restingUses.has(use);
  if(settle&&(c.frost||c.damp))return 0;
  if(use==='warm'&&weather.fireLit===false)return .06;
  if(c.fire&&weather.tempC<15&&!c.hardy)return use==='warm'?17.5:settle?4.4:1.3;
  if(c.cold&&!c.shelter)return settle?.028:c.hardy?.86:.18;
  if(c.hot&&!c.shelter||c.hot&&c.fire)return .22;
  if(c.sunny&&settle&&!c.hot)return 2.85;
  if(c.hardy&&c.frost&&!settle)return 1.52;
  return c.damp?.35:1;
}
function choices(layout,pet,at,limit=12,now=Date.now(),perch,options={}){
  const fav=layout.likes[pet.breed]||{},used=new Set();
  const {favorite,changed,toy}=habits.interest(layout,pet,now);
  const {space,ground}=options;
  const rank=f=>gap(f,at)+(deckOf(f)===deckOf(at)?0:4)-(f.id===perch?80:changed?.includes(f.id)?36:f.id===favorite||f.id===toy?18:0);
  const ranked=layout.items.slice().sort((a,b)=>rank(a)-rank(b)).flatMap(f=>{
    const use=affordance(f,pet,layout,now);
    const region=regionAt(layout,f);
    const kind=f.type+(deckOf(f)?'@up':'')+(options.regions?'@'+region:'');
    if(!use||used.has(kind))return [];
    if(f.id!==perch&&space&&!space.approach(ground||at,f))return [];
    used.add(kind);
    const visits=layout.memories?.[pet.breed]?.places.find(p=>p.id===f.id)?.n??fav[f.type]??0;
    return [{id:f.id,type:f.type,room:region,use,visits,...(deckOf(f)?{deck:1}:{})}];
  });
  const must=limit>12?['fridge','desk','sofa','tree','aquarium','tv','basket','mirror']:[];
  const picked=ranked.slice(0,limit);
  // Keep recognizable anchors available to the model even when a
  // larger home pushes a distant anchor beyond the compact scene window.
  for(const type of must){
    const item=ranked.find(f=>f.type===type);
    if(!item||picked.some(f=>f.type===type))continue;
    const replace=picked.slice().reverse().findIndex(f=>!must.includes(f.type));
    if(replace>=0)picked[picked.length-1-replace]=item;
  }
  return picked;
}
// Landmarks use a separate namespace above the largest furniture id.
// Never save them as items, or send arbitrary coordinates to the model.
const siteNames=Object.freeze({
  10000001:'一楼窗边',10000002:'二楼窗边',10000003:'河边浅滩',10000004:'花园',
  10000005:'客厅',10000006:'卧室',10000007:'厨房',10000008:'书房',10000009:'花草茶室'
});
function shoreOpen(weather){
  return !(weather?.snowRate>.02||weather?.ground?.snow>.05||weather?.rainRate>.14||weather?.tempC<13||weather?.windSpeed>12);
}
function sites(layout,weather){
  const present=new Set(layout.items.filter(f=>!outside(f)).map(f=>purposes[f.type]));
  return Object.keys(siteNames).map(Number).filter(id=>
    (id!==10000002||layout.plan?.stairs)&&(id!==10000003||shoreOpen(weather))&&
    (id<10000005||present.has(rooms[id-10000005].id)));
}
function siteRoute(space,from,id,weather){
  if(!sites(space.layout,weather).includes(id))return;
  const aims=[];
  if(id===10000001||id===10000002){
    const deck=id===10000002?1:0;
    for(const win of windows)for(const d of [.75,1.18,1.54]){
      const p={x:win.x+win.nx*d,z:win.z+win.nz*d,deck};
      aims.push({...p,face:{x:win.x,z:win.z}});
    }
  }else if(id===10000003){
    // Stay to the right of the bridge. Fishing, reeds and the jetty
    // occupy the opposite bank of the path.
    for(const x of [3.61,4.65,5.67])aims.push({x,z:21.19,face:{x,z:22.3}});
  }else if(id===10000004){
    const [x,z]=rooms[5].focus,p=space.anchor({x,z});
    if(p&&outside(p))aims.push(p);
  }else{
    const purpose=rooms[id-10000005].id;
    const weight=f=>gap(f,from)+(deckOf(from)===deckOf(f)?0:8);
    const anchors=space.layout.items.filter(f=>!outside(f)&&purposes[f.type]===purpose);
    for(const f of anchors.sort((a,b)=>weight(a)-weight(b))){
      const route=space.approach(from,f);
      if(!route)continue;
      const p=route.at(-1)||from;
      if(visibleBetween(space.layout,p,f,true))return {point:{...p,face:{x:f.x,z:f.z}},route};
    }
  }
  for(const point of aims.sort((a,b)=>gap(from,a)-gap(from,b))){
    if(!space.free(point))continue;
    const route=space.route(from,point,.06);
    if(route)return {point,route};
  }
}
function sense(layout,pet,at,{perch,ownerActivity,weather,now=Date.now(),story,sound,space,ground}={}){
  const items=choices(layout,pet,at,32,now,perch,{space,ground,regions:true});
  const local=comfort(layout,at,pet,weather).air;
  for(const info of items){
    const f=layout.items.find(i=>i.id===info.id);
    const c=comfort(layout,f,pet,weather);
    info.air=c.air;
    if(!safeUse(layout,f,info.use,pet,weather))info.use='sniff';
  }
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
  const near=layout.items.filter(f=>gap(f,at)<1.94&&f.id!==perch&&visibleBetween(layout,at,f))
    .sort((a,b)=>gap(a,at)-gap(b,at)).slice(0,4).map(f=>f.id);
  return {room:regionAt(layout,at),deck:deckOf(at),local,perch,ownerActivity,items,sites:sites(layout,weather),interest,near,story,sound};
}
// Respond to the scent or sound left by an owner, without taking over
// their task. Called at most once for each recent household activity.
function investigate(layout,state,activity,at,random=Math.random){
  const {plots}=fields(layout);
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
  const special=pet.breed==='tuxedo'&&activity.crop==='cotton'||
    pet.breed==='siamese'&&activity.crop==='corn'||pet.breed==='calico'&&plots[activity.slot]&&activity.crop==='daisy'||
    dog&&activity.crop==='carrot';
  const chance=(cooking?.43:.21)+(activity.favorite?.27:0)+(special?.33:0)+(curious?.19:0)+(dog?.11:0)+(cooking&&stats.fullness<55?.21:0);
  if(random()>=Math.min(.974,chance+(cooking&&pet.breed==='orange'?.23:0)))return null;
  if(cooking||activity.kind==='craft'){
    const objects=cooking?['dish','pantry','fridge']:['wool','cushion','nest'];
    const item=layout.items.find(f=>f.type===objects[0])||
      layout.items.find(f=>objects.includes(f.type));
    return item?{item}:null;
  }
  const plot=Number.isInteger(activity.slot)?plots[activity.slot]:null;
  if(!plot||gap(at,plot)>10.7)return null;
  return {plot,gesture:special&&!dog||activity.kind==='waterPlants'&&!dog?'look':'sniff'};
}
const bedTypes=new Set(['sofa','bed','nest','tent','kennel','cushion','hammock','strawNest']);
// The care clock decides when to sleep. The same check runs during the
// first yawn, after rain starts and when a sleeping contact is restored.
function bedtime(layout,state,walk,random=Math.random,weather,blocked=[]){
  const {at,space,perch,ground}=walk;
  const seat=layout.items.find(f=>f.id===perch?.id);
  const {stats,pet}=state,cat=breeds.byId[pet.breed]?.species==='cat';
  const escape=!canRest(layout,at,pet,weather);
  if(!escape&&(seat&&bedTypes.has(seat.type)||state.sick||state.sleeping))return null;
  const cozy=state.roomC<19;
  const choices=[];
  for(const f of layout.items){
    if(!bedTypes.has(f.type)||f===seat||blocked.includes(f.id)||!canRest(layout,f,pet,weather))continue;
    const d=gap(ground||at,f);
    if(outside(f)&&(escape||cozy||stats.energy<14))continue;
    let score={sofa:cat?2.9:1.95,bed:cat?3.7:2.6,nest:cat?3.5:4.6,strawNest:cat?3.4:4.2,tent:1.09,kennel:1.36,cushion:1.3,hammock:1.8}[f.type];
    score*=appeal(layout,f,pet,weather);
    if(cozy&&f.type==='nest')score*=1.9;
    if(pet.personality==='clingy'&&f.type==='sofa')score*=1.27;
    if(pet.personality==='lazy'&&f.type==='bed')score*=1.6;
    const visits=layout.likes?.[pet.breed]?.[f.type]||0;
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
function pause(state,random=Math.random,weather){
  const {stats,pet}=state;
  const pace={lazy:1.48,lively:.79,goofy:.92,mischievous:.75,tsundere:1.21,glutton:1.18};
  const energy=stats.energy<39?1.5:stats.boredom>68?.74:1;
  const night=weather?.isDay===false;
  const mood=stats.mood<35?1.22:stats.mood>78?.91:1;
  const rest=(night?33+random()*39:6.4+random()*10.1)*(pace[pet.personality]||1)*energy*mood;
  return clamp(rest,night?25:4.9,night?105:39);
}
function choose(layout,state,at,last,random=Math.random,{weather,now=Date.now(),avoid=[]}={}){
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
    const area=regionAt(layout,f);
    if(area==='kitchen'&&stats.fullness<42)w*=1.34;
    if(area==='bedroom'&&calm)w*=1.43;
    if(area==='play'&&!calm&&stats.boredom>44)w*=1.39;
    if(area==='living'&&pet.personality==='clingy')w*=1.21;
    if(area==='porch'&&!calm&&weather?.isDay&&pet.personality==='curious')w*=1.22;
    if(stats.boredom>58&&!calm&&['fish','climb','ball','hide'].includes(use))w*=1.94;
    if(!calm&&weather?.isDay!==false){
      if(['aquarium','tv','mirror','tree','basket','ball'].includes(f.type))w*=stats.mood>54?1.72:1.28;
      if(['rest','soft','warm'].includes(use)&&stats.energy>52&&habits.likes(pet.breed,f.type)<2)w*=.69;
    }
    if(avoid.includes(f.id))w*=.058;
    if(!calm||['rest','soft','warm','tent'].includes(use))w*=habits.weight(layout,pet,f,now,sky);
    if(['glutton','lazy'].includes(pet.personality)&&['rest','soft','tent'].includes(use))w*=1.81;
    w*=appeal(layout,f,pet,weather,use);
    const visits=fav[f.type]||0;
    w*=!visits&&['mischievous','goofy'].includes(pet.personality)?1.75:1+.13*Math.min(5,visits);
    return [f,w/(1+.151*gap(f,at))/Math.sqrt(counts.get(f.type))];
  });
  let draw=random()*pool.reduce((n,row)=>n+row[1],0);
  for(const [f,w] of pool)if(w>0&&(draw-=w)<0)return f;
  return null;
}
return {habits,noteVisit,sense,bounds,terraces,outcrops,rooms,walls,doors,plots,gardenBeds,roomAt,outside,outsideXZ,catalog,themes,fresh,clean,local,valid,box,solid,Floor,toyTrack,choices,choose,bedtime,comfort,appeal,stones,pause,investigate,affordance,gap,
  fields,fieldGroups,cellWidth,cellDepth,fieldLimit,cleanField,fieldReason,relief,slopeFree,
  blueprint,deckOf,baseY,styleOf,wallsFor,doorsFor,crosses,visibleBetween,regionAt,regionName,looseToy,gatherToys,siteNames,sites,siteRoute,shoreOpen,canRest,safeUse,
  capacity,landmarks,gardenPath,windows,windowKey,windowGap,sashTravel,clearGap,nextId,quarter,degrees,edge,gapToBox,project,moveParts,hanging,small,supports,reason,wallSpots,mountHeight,sillPlant};
});
