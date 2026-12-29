import {Vector3} from '../renderer/three.js';
import {visibleAt} from './guestSight.js';

const H=globalThis.QPetHabitat;
export const landed=2.14,departAt=26.2,flightLimit=29;
export const kernels=[3.83,5.18,10.31,16.46,23.72];
export const preening=[8.13,19.84];
export const calls=[[.35,'dove-wings'],[2.45,'dove-coo'],[13.32,'dove-coo'],[departAt,'dove-wings']];

// The bird always approaches the exterior lip. A sash may be sliding
// (even reversing) during this visit. Only the line of sight crosses it.
export function ledge(p,deck=0){
  return new Vector3(p.x+p.nz*p.w*.112-p.nx*.399,p.y+deck*3,p.z-p.nx*p.w*.112-p.nz*.399);
}
function lens(h,sill,deck){
  const v=h.world,cam=v.camera;
  if(!cam||!v.group)return;
  const at=ledge(sill,deck);at.y+=.165;
  v.group.localToWorld(at);
  const distance=at.distanceTo(cam.position)*(v.scale||1);
  return {p:at.project(cam),distance};
}
export function framed(h,sill,deck){
  const v=h.world;
  if(v.group?.visible===false||v.deck!=null&&deck!==v.deck||h.tools.open||h.book.open)return false;
  const l=lens(h,sill,deck);
  if(!l)return true;
  const {p,distance}=l;
  if(Math.abs(p.x)>.92||Math.abs(p.y)>.9||Math.abs(p.z)>1||distance>13)return false;
  return visibleAt(v,p,distance,deck);
}
export function sound(h,plan,kind){
  const {sill,deck=0}=plan;
  const follow=()=>{
    const l=lens(h,sill,deck);
    const open=H.windowGap(h.world.windowStates?h.world:h.ui.snapshot().weather,sill,deck);
    return {distance:l?.distance??2,pan:Math.max(-.96,Math.min(.96,l?.p.x||0)),open};
  };
  h.ui.foley?.(kind,{...follow(),follow});
}
