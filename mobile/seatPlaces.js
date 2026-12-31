// Seat coordinates are local to the upholstery or tabletop, never to a
// camera. The same coordinates are used for cold restore and route booking.
const H=globalThis.QPetHabitat;
// The lower, forward edge of the tilted back cushion is the limiting
// surface. Keep this in sofa coordinates so a rotated seat and a guest
// under a different parent use the same contact plane.
export const backCushion={z:-.329,depth:.17,height:.64,tilt:.096};
const edge=backCushion.z+.5*(backCushion.depth*Math.cos(backCushion.tilt)+
  backCushion.height*Math.sin(backCushion.tilt));
export function seatBack(w){
  const step=w?.sequence?.[0];
  const seat=w?.perch||(step?.mode==='leap'&&step.support);
  if(seat?.type!=='sofa')return null;
  const yaw=(seat.q||0)*Math.PI/2,s=Math.sin(yaw),c=Math.cos(yaw);
  const {x,z}=w.at;
  // Hold the bend toward the free side of the cushion for the entire
  // jump. Distance to the back naturally releases it as the pet departs.
  const pad=w.perch?(step?.from||w.at):step.to;
  const side=(pad.x-seat.x)*c-(pad.z-seat.z)*s>.05?-1:1;
  return {yaw,s,c,side,gap:(x-seat.x)*s+(z-seat.z)*c-edge};
}
const pads={
  sofa:[[-.414,.169],[.414,.169]],
  bed:[[-.414,.27],[.414,.27]],
  longtable:[[-.856,0],[0,0],[.856,0]]
};
export function seats(item,layout){
  return (pads[item.type]||[]).flatMap(([x,z])=>{
    const seat={...H.local(item,x,z),y:H.baseY(item)+H.catalog[item.type].h};
    return layout.items.some(f=>f.on===item.id&&H.gap(f,seat)<.428+Math.hypot(H.catalog[f.type].w,H.catalog[f.type].d)/2)
      ?[]:[{seat,x}];
  });
}
function bookings(w,item,peers){
  const taken=[];
  for(const o of peers){
    if(o===w)continue;
    const step=o.sequence?.find(t=>t.support?.id===item.id);
    const at=o.perch?.id===item.id?o.at:step?.to;
    if(at)taken.push({at,foot:o.ground||step?.support.back.at(-1),apart:w.space.radius+o.space.radius+.157});
  }
  return taken;
}
function available(w,item,taken){
  return seats(item,w.space.layout).filter(({seat})=>taken.every(t=>H.gap(t.at,seat)>t.apart));
}
export function spare(w,item,peers){
  return !!(pads[item?.type]&&w?.space&&available(w,item,bookings(w,item,peers)).length);
}
// undefined keeps the ordinary one-animal leap. null means a shared
// surface really is occupied. Never replace a failed booking with a leap
// to the centre, as that could overlap a sleeping guest.
export function bookSeat(w,item,use,peers,space=w.space){
  if(!pads[item?.type]||!['rest','perch'].includes(use)||w.perch?.id===item.id)return;
  const taken=bookings(w,item,peers),from=w.ground||w.at;
  const free=available(w,item,taken).sort((a,b)=>H.gap(from,a.seat)-H.gap(from,b.seat));
  const spec=H.catalog[item.type],edge=w.space.radius+.158;
  for(const {seat,x} of free){
    const paths=[[x,spec.d/2+edge]];
    if(item.type==='longtable')paths.push([x,-spec.d/2-edge]);
    if(item.type==='bed')paths.push([Math.sign(x)*(spec.w/2+edge),.27]);
    for(const path of paths){
      const foot=H.local(item,...path);
      if(!space.free(foot)||taken.some(t=>t.foot&&H.gap(foot,t.foot)<t.apart))continue;
      const route=space.route(from,foot,.01);
      if(route&&H.gap(route.at(-1)||from,foot)<.05)return {route,seat};
    }
  }
  if(taken.length||space.layout.items.some(f=>f.on===item.id))return null;
}
