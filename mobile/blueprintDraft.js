// Each style preview uses the same inventory, never an earlier re-packed preview.
const H=globalThis.QPetHabitat||globalThis.window.QPetHabitat,B=H.blueprint;
const copy=x=>JSON.parse(JSON.stringify(x));
const gate=H.doors.at(-1);
const outside=f=>!f.deck&&H.outside(f);
function untouched(source){
  if(!source.moveIn||source.plan||source.stored?.length)return false;
  const pack=H.fresh(source.kind);
  return source.items.length===pack.items.length&&pack.items.every((f,i)=>{
    const item=source.items[i];
    return !item.deck&&!item.on&&Object.keys(f).every(key=>item[key]===f[key]);
  });
}
const keepStored=f=>{
  const item={...f};
  delete item.y;delete item.deck;
  return item;
};
function starterHome(style){
  const pack=H.fresh(style),dog=style==='dog';
  const upper=dog?[
    ['bed',6.7,-6.3,0,2],['desk',6.2,-3.45,0,0],['lamp',3.35,-6.8,0,3],
    ['nest',6.35,-1.65,0,1],['plant',3.3,-1.3,0,2],
    ['sofa',-1.05,-4.5,0,1],['rug',-1,-3,0,2],
    ['books',-7.9,-3.7,1,2],['basket',1.6,-2.85,3,1],['piano',5,2.65,2,0]
  ]:[
    ['desk',-5.55,-6.95,0,0],['books',-7.9,-4.3,1,2],['lamp',-3.45,-6.85,0,4],
    ['round',-5.65,-4.8,0,4],['cushion',-5.4,-4.3,0,1],['bed',-4.75,-1.7,0,3],
    ['sofa',.35,-5.05,0,3],['rug',.35,-3.55,0,1],['basket',1.6,-2.85,3,1],
    ['piano',6.75,-6.95,0,5],['plant',7.75,-4.3,0,0],['nest',6.5,1.6,0,4]
  ];
  // Keep the original pack's ids for collections tied to specific objects.
  if(dog){
    Object.assign(pack.items.find(o=>o.id===9),{x:-5.3,z:-6.8});
    Object.assign(pack.items.find(o=>o.id===10),{x:-6.3,z:-2.2});
  }else Object.assign(pack.items[15],{x:6.25,z:-4.6});
  for(const [type,x,z,q,color] of upper)pack.items.push({id:pack.nextId++,type,x,z,q,color,deck:1});
  // Keep both landings clear. Each group is a set of ordinary editable
  // pieces, including the rugs, partitions' prints and the tea service.
  const lower=dog?[
    ['plant',-7.65,-6.9,0,2],['books',-7.95,-1.55,1,0],
    ['rug',-5.25,1.45,0,3],['table',-5.65,2.2,0,2],['teapot',-6.05,2.2,0,0],
    ['plant',-3.1,.35,0,0],['aquarium',-1.45,-6.3,0,3],
    ['mat',-.1,.65,0,1],['plant',6.5,2.95,0,2],
    ['longtable',4.8,-3.9,0,2],['flowerpot',5.7,-3.9,0,0],['rug',4.8,-3.9,0,0],
    ['plant',7.85,-2.45,0,0],['print',.8,-7.45,0,2,1.65],['shelf',6,.05,0,0]
  ]:[
    ['books',-7.95,-4.45,1,0],['plant',-7.7,-6.95,0,3],['rug',-5.45,-2.75,0,1],
    ['windowseat',-7.7,-1.85,1,2],['plant',-3,-.95,0,2],
    ['rug',-5.95,1.65,0,3],['teapot',-7.75,1.6,0,2],['cushion',-5.7,1.45,0,0],
    ['round',-.05,-4.85,0,0],['rattan',-.05,-5.15,0,1],
    ['table',6.65,-3.25,0,3],['flowerpot',6.25,-3.25,0,1],['mat',6.65,-2.25,0,2],
    ['plant',7.7,-1.05,0,2],['plant',7.6,.15,0,1],
    ['print',-.8,-7.45,0,3,1.65],['shelf',6.1,.05,0,3]
  ];
  const gallery=dog?[
    ['round',5.45,-4.2,0,2],['books',7.95,-3.15,3,0],['plant',7.85,-4.85,0,2],
    ['hearth',0,-7.05,0,2],['plant',-1.5,-7,0,2],['clock',1.5,-7.4,0,2,1.5],
    ['table',-.65,-2.65,0,1],['teapot',-1.05,-2.65,0,2],
    ['windowseat',-6.25,2.85,2,2],['rug',-5.4,1.65,0,1],['cushion',-4.15,1.65,0,2],
    ['lamp',-7.6,2.75,0,4],['plant',-7.75,.55,0,3],['round',5,1.3,0,0],['box',7.55,2.5,0,1]
  ]:[
    ['plant',-7.75,-6.9,0,3],['plant',-7.65,-1.2,0,1],
    ['hearth',0,-7.05,0,0],['clock',-1.45,-7.4,0,3,1.55],['books',1.95,-7,0,0],
    ['lamp',-1.2,-5.2,0,4],['plant',2,-5.35,0,2],['round',6.55,-5.35,0,1],
    ['round',6.45,1.4,0,3],['tree',7.45,.1,0,2],
    ['windowseat',-6.25,2.85,2,3],['rug',-5.4,1.65,0,2],
    ['table',-4.35,1.35,0,3],['flowerpot',-4.75,1.35,0,0],['lamp',-7.6,2.75,0,4],['cushion',-6.25,.9,0,1]
  ];
  for(const [deck,group] of [lower,gallery].entries())for(const [type,x,z,q,color,y] of group){
    const item={type,x,z,q,color,id:pack.nextId++,...(deck?{deck}:{}),...(y?{y}:{})};
    pack.items.push(H.small(item)?H.project(pack,item):item);
  }
  return pack;
}
export function selectHouse(source,style,empty=false,first=false){
  const starter=empty?H.fresh(style):starterHome(style);
  const home={...copy(source),walls:starter.walls,floor:starter.floor,plan:B.preset(style,empty)};
  delete home.moveIn;
  if(first&&untouched(source)){
    // Only untouched starter packs may be exchanged at move-in. The owner
    // group remains fixed even when a cat chooses a dog's house or vice versa.
    home.items=empty?starter.items.filter(outside):starter.items;
    home.nextId=Math.max(source.nextId||1,starter.nextId);
    return home;
  }
  // Keep all garden placements (and their ids) including crafted items.
  // A replacement reuses matching pieces, and puts extras in the box.
  const reserved=home.items.filter(outside);
  const bin=[...home.items.filter(f=>!outside(f)),...(home.stored||[])];
  const reservedIds=new Set([...reserved,...bin].map(f=>f.id));
  let next=H.nextId(home);
  const allocate=()=>{
    while(reservedIds.has(next)||next>1e7)next=next>=1e7?1:next+1;
    reservedIds.add(next);return next++;
  };
  const parentIds=new Map();
  if(!empty)for(const f of starter.items.filter(f=>!outside(f))){
    const i=bin.findIndex(v=>v.type===f.type&&(!v.on||H.small(f)));
    const prior=i<0?null:bin.splice(i,1)[0];
    const id=prior?.id||allocate();
    parentIds.set(f.id,id);
    reserved.push({...f,id,...(f.on?{on:parentIds.get(f.on)}:{})});
    // Restore attached pieces to the box as independent objects: a new
    // table facing a different way may no longer support the same corner.
    if(prior)for(const v of bin)if(v.on===prior.id)delete v.on;
  }
  home.items=reserved;
  home.stored=bin.map(keepStored);
  home.nextId=H.nextId(home);
  return home;
}

export function arrange(source,plan){
  const layout={...source,plan:B.clean(plan),items:[],stored:[...(source.stored||[])]};
  const moved=new Set();
  for(const item of source.items){
    if(item.on)continue;
    if(H.valid(layout,item))layout.items.push(item);
    else moved.add(item.id);
  }
  for(const item of source.items){
    if(!item.on)continue;
    if(!moved.has(item.on)&&H.valid(layout,item))layout.items.push(item);
    else moved.add(item.id);
  }
  layout.items=source.items.filter(f=>!moved.has(f.id));
  for(const item of source.items)if(moved.has(item.id)){
    const f=keepStored(item);
    if(!moved.has(item.on))delete f.on;
    layout.stored.push(f);
  }
  return layout;
}

export function auditPlan(layout,radius=.36){
  const space=new H.Floor(layout,radius);
  const paths=[],blocked=[];
  const route=(key,goal,approach=false)=>{
    const path=approach?space.approach(gate,goal):space.route(gate,goal,.24);
    if(path)paths.push({key,goal,points:[gate,...path]});
    else blocked.push({key,goal});
  };
  if(layout.plan?.stairs){
    route('stairs',B.landing(layout.plan,1));
    for(const deck of [0,1])if(!space.free(B.landing(layout.plan,deck)))blocked.push({key:'stairs',goal:B.landing(layout.plan,deck)});
  }
  // The garden has several valid paths. A planter sitting on the first
  // stepping stone is harmless if a pet can still get around it.
  const garden=[{x:0,z:4.7},{x:0,z:6.3},{x:1.45,z:5.8},{x:-1.45,z:5.8},{x:0,z:8}];
  route('garden',garden.find(p=>space.free(p)&&space.route(gate,p,.24))||garden[0]);
  for(const f of layout.items){
    if(['water','waterBowl','dish','bed','nest','litter','kennel'].includes(f.type))route(f.type,f,true);
  }
  const connected=space.connected();
  if(!connected)for(const deck of layout.plan?.stairs?[0,1]:[0]){
    for(const d of H.doorsFor(layout,deck)){
      const p=deck?{...d,deck}:d;
      if(!space.free(p)||!space.route(gate,p,.1))blocked.push({key:'door',goal:p});
    }
  }
  const overflow=layout.stored?.length>H.capacity||layout.items.length>H.capacity;
  return {ok:!!(connected&&!overflow&&!blocked.length),connected,overflow,paths,blocked};
}
