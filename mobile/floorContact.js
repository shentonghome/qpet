const H=globalThis.QPetHabitat;
const soften=d=>{const t=Math.max(0,Math.min(1,.5+d*3.4));return t*t*(3-2*t);};
export function floorLift(layout,at,support){
  // Match the load-bearing surface, not knobs, fringe or raised trim.
  // Perch heights in the route are never changed, including during a leap.
  if(support){
    if(Math.abs(at.y-H.catalog[support.type].h)>.05)return 0;
    return ({sofa:-.008,tree:0,nest:.002,bed:-.004,box:0,tent:.024,cushion:.008})[support.type]||0;
  }
  const {x,z,y}=at;
  if(y>.032)return 0;
  let floor=x>2.3&&z<-.4?.004:0;
  if(z>3.6){
    floor=-.006;
    for(const s of H.stones){
      const dx=x-s.x,dz=z-s.z;
      const distance=Math.hypot((dx*s.cos-dz*s.sin)/.47,(dx*s.sin+dz*s.cos)/.27);
      floor=Math.max(floor,-.006+.024*soften((1-distance)*.29));
    }
  }
  for(const item of layout.items)if(H.catalog[item.type].category===5){
    const b=H.box(item),dx=Math.abs(x-b.x),dz=Math.abs(z-b.z);
    const overlap=item.type==='round'?b.w*.5-Math.hypot(dx,dz):Math.min(b.w*.5-dx,b.d*.5-dz);
    if(overlap>-.15)floor=Math.max(floor,floor+(.016-floor)*soften(overlap));
  }
  return floor*(1-Math.max(0,y/.032));
}
