const H=globalThis.QPetHabitat;
const soften=d=>{const t=Math.max(0,Math.min(1,.5+d*3.4));return t*t*(3-2*t);};
export function floorLift(layout,at,support){
  const base=H.deckOf(at)||at.stair?0:H.relief(at.x,at.z);
  // Match the load-bearing surface, not knobs, fringe or raised trim.
  // Perch heights in the route are never changed, including during a leap.
  if(support){
    if(Math.abs(at.y-H.baseY(support)-H.catalog[support.type].h)>.05)return base;
    return base+(({sofa:-.008,tree:0,nest:.002,bed:-.004,box:0,tent:.024,cushion:.008})[support.type]||0);
  }
  const {x,z}=at,y=at.y-H.baseY(at);
  if(y>.032||at.stair)return base;
  let floor=layout.plan?0:x>2.3&&z<-.4?.004:0;
  if(H.outside(at)){
    floor=-.006;
    for(const s of H.stones){
      const dx=x-s.x,dz=z-s.z;
      const distance=Math.hypot((dx*s.cos-dz*s.sin)/.47,(dx*s.sin+dz*s.cos)/.27);
      floor=Math.max(floor,-.006+.024*soften((1-distance)*.29));
    }
  }
  for(const item of layout.items)if(H.deckOf(item)===H.deckOf(at)&&H.catalog[item.type].category===5){
    const overlap=H.edge(item,at);
    if(overlap>-.15)floor=Math.max(floor,floor+(.016-floor)*soften(overlap));
  }
  return base+floor*(1-Math.max(0,y/.032));
}
// Intersect the height field in local metres. Scan downward for the nearest
// crossing first so a shallow ray cannot select a point behind a hillside.
export function terrainPoint(p,dir){
  if(dir.y>-.001)return {x:p.x,z:p.z};
  const dx=dir.x/dir.y,dz=dir.z/dir.y;
  if(Math.min(p.x,p.x+dx)>-18.09&&Math.max(p.x,p.x+dx)<15)return {x:p.x,z:p.z};
  const above=y=>y-H.relief(p.x+dx*y,p.z+dz*y);
  let hi=1,lo=0;
  for(let i=1;i<=16;i++){
    lo=1-i/16;
    if(above(lo)<=0)break;
    hi=lo;
  }
  for(let i=0;i<12;i++){
    const test=(hi+lo)*.5;
    if(above(test)>0)hi=test;
    else lo=test;
  }
  return {x:p.x+dx*lo,z:p.z+dz*lo};
}
