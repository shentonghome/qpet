// Shared sight test in the final camera space. A faded wall can be seen
// through. A cabinet in front of a tiny guest also blocks its tap target.
export function visibleAt(view,ndc,distance,deck=0){
  if(!view.ray||!view.camera)return true;
  if(view.deck!=null&&view.deck!==deck)return false;
  view.ray.setFromCamera(ndc,view.camera);
  const room=deck?view.room?.loft:view.room;
  for(const list of [room?.partitions,view.furniture?.values()]){
    if(!list)continue;
    for(const o of list){
      if(!o.visible)continue;
      if(view.ray.intersectObject(o,true).some(hit=>hit.object.visible&&hit.object.material?.depthWrite!==false&&
        hit.distance*(view.scale||1)<distance-.096&&!view.cutaway?.through(hit.object,hit.point)))return false;
    }
  }
  return true;
}
