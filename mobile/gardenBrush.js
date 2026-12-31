// The tool owns the contact from down to up. The sheet stays modal until
// the last pointer lifts, so neither the orbit rig nor a pet gets the tail.
// One stroke uses either the soil plane or the lifted harvest markers.
// Re-picking after every disappearing marker hits the row behind it.
export function startHarvest(points,x,y){
  let near=21*21,hit;
  for(const [slot,b] of points){
    if(b.hidden)continue;
    const dx=(x-b.cx)**2;
    const ground=dx+(y-b.groundY)**2;
    if(ground<=near){near=ground;hit=undefined;}
    if(!b.ready)continue;
    const tip=dx+(y-b.cy)**2;
    if(tip<near){near=tip;hit={slot,lift:b.groundY-y};}
  }
  return hit;
}

export function workAt(brush,plants,slot){
  const p=plants[slot];
  if(!p||p.group!==brush.group||brush.seen.has(slot))return;
  const op=brush.op;
  if(op==='plant'?p.id:!p.id||(op==='water'?!p.canWater:!p.ready))return;
  if(op==='prune'&&p.group!=='flower')return;
  brush.seen.add(slot);
  return {slot,op,id:op==='plant'?brush.id:p.id,start:p.start};
}

export function sweep(a,b,visit){
  const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/7));
  for(let i=1;i<=steps;i++)visit(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps);
}

// A low frame rate can turn a diagonal stroke into a single event. Clip
// its line against the real soil rectangles; never fill their bounding box.
export function crossingCells(plots,a,b){
  const hits=[],dx=b.x-a.x,dz=b.z-a.z;
  for(let i=0;i<plots.length;i++){
    const p=plots[i],x=p.x-a.x,z=p.z-a.z;
    if(Math.abs(x-dx*.5)>(p.w+Math.abs(dx))*.5||Math.abs(z-dz*.5)>(p.d+Math.abs(dz))*.5)continue;
    const tx=dx?x/dx:0,tz=dz?z/dz:0;
    const lx=dx?Math.abs(p.w*.5/dx):Infinity,lz=dz?Math.abs(p.d*.5/dz):Infinity;
    const first=Math.max(0,tx-lx,tz-lz);
    if(first+1e-7<Math.min(1,tx+lx,tz+lz))hits.push({slot:i,first});
  }
  return hits.sort((a,b)=>a.first-b.first).map(h=>h.slot);
}
