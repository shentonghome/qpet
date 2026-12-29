// One local clock for the nook and the walkable house. Never replay the
// same encounter simply because the player changed views.
const seen=new Map();
let last=-Infinity,lastView;
export function readyForGuest(id,manual=false,now=Date.now(),view='world'){
  // The nook already schedules its ordinary visits several minutes apart.
  // Keep its explicit playback controls independent of that schedule.
  const record=seen.get(id);
  if(view==='nook'&&lastView!=='world'&&record?.view!=='world')return true;
  const before=record?.at??-Infinity;
  return (now<last||now-last>=(manual?3000:54000))&&(now<before||now-before>=(manual?19000:172000));
}
export function sawGuest(id,now=Date.now(),view='world'){
  seen.set(id,{at:now,view});last=now;lastView=view;
}
