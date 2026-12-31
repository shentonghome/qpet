const H=globalThis.QPetHabitat||globalThis.window.QPetHabitat;
const key=f=>f.q+'@'+(f.q%2?f.x:f.z);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const angle=q=>q*Math.PI/2;

// Keep the candidate fixed to its plane. A blocked tap must never jump
// through a window to a different wall or to the other side of this wall.
export function slideOnWall(item,x,z){
  const along=item.q%2?'z':'x',v=along==='x'?x:z;
  return {...item,[along]:Math.round(v*20)/20};
}

export function wallOptions(layout,item,at=item){
  const slots=new Map(),anchor={...item,x:at.x,z:at.z};
  for(const p of H.wallSpots(anchor,null,layout)){
    const id=key(p);
    if(!slots.has(id)&&H.valid(layout,p))slots.set(id,p);
  }
  return [...slots.values()];
}

function opposite(item,options){
  const across=options.filter(v=>v.q===(item.q+2)%4&&
    Math.abs(Math.abs(item.q%2?v.x-item.x:v.z-item.z)-(H.catalog[item.type].d+.262))<.058);
  return across[0];
}

export function wallFocus(d,item,reset=false){
  const w=d.world,prior=w.wallView;
  if(!item||!H.hanging(item)){
    w.wallView=null;
    return;
  }
  if(!prior||reset||prior.item.id!==item.id||key(prior.item)!==key(item)){
    const options=prior?.item.id===item.id?prior.options:wallOptions(d.draft,item);
    const oppositeFace=opposite(item,options);
    const index=options.findIndex(v=>key(v)===key(item));
    w.wallView={item,options,index,oppositeFace,zoom:1,center:{x:item.x,z:item.z},
      axis:item.q%2?'z':'x'};
  }else prior.item=item;
}

export function changeWall(d,direction){
  const view=d.world.wallView;
  if(!view||!d.canMove()||d.drag||d.turning)return;
  const {item,index,options,oppositeFace}=view;
  const to=direction?options[(index+direction+options.length)%options.length]:oppositeFace;
  if(!to||key(to)===key(item))return;
  const projected={...to,color:item.color};
  d.preview(projected);
  d.ui.foley?.('turn');
}

export function wallFrame(view,camera,target){
  const {item,zoom,center}=view,azimuth=angle(item.q),elevation=.179;
  const ratio=camera.aspect,half=Math.tan(camera.fov*Math.PI/360);
  const wide=ratio>=1.25;
  const height=wide?3.86:5.21;
  const distance=Math.max(height,(wide?6.6:4.12)/ratio)*clamp(zoom,.72,1.85)/(2*half);
  const shift=(wide?.338:0)*ratio*distance*half;
  const t=wide?0:.235*distance*half;
  target.set(center.x+Math.cos(azimuth)*shift,1.363+H.baseY(item)-t,center.z-Math.sin(azimuth)*shift);
  return {distance,elevation,azimuth};
}
