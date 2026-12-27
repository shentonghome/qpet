// Match the four support phases in kinematics.gait. Sample the rendered
// phase instead of playing footsteps from a timer or the navigation speed.
import {footContacts,pawLocation} from '../renderer/pawTiming.js';
const H=globalThis.QPetHabitat;
const soft=new Set(['sofa','bed','cushion','hammock','tent','nest','tree','rug','mat','round']);
export function materialAt(layout,at,support){
  if(support){
    const item=layout.items.find(f=>f.id===support);
    if(item?.type==='litter')return 'sand';
    if(item?.type==='fridge')return 'tile';
    if(soft.has(item?.type))return 'fabric';
    if(item)return 'wood';
  }
  const {x,z}=at;
  for(const f of layout.items){
    if(H.catalog[f.type].category!==5)continue;
    const b=H.box(f),dx=2*Math.abs(x-b.x)/b.w,dz=2*Math.abs(z-b.z)/b.d;
    if(f.type==='round'?dx*dx+dz*dz<=1:Math.max(dx,dz)<=1)return 'fabric';
  }
  if(z<=3.6)return x>2.3&&z<-.4?'tile':'wood';
  for(const slab of H.stones){
    const dx=x-slab.x,dz=z-slab.z;
    const a=dx*slab.cos-dz*slab.sin,b=dz*slab.cos+dx*slab.sin;
    if(a*a/.216225+b*b/.065025<1||(dx-.58)**2/.011+(dz-.093)**2/.0065<1)return 'stone';
  }
  return 'grass';
}

export class Footfalls{
  constructor(ui){this.ui=ui;}
  emit(kind,layout,walk,actor,paw,speed,support,contact){
    const {state,config}=this.ui.snapshot();
    if(state.sleeping||state.preferences?.quiet||config.settingsOpen||config.paused||config.floating||config.docked)return;
    const {at,heading}=walk,side=paw%2?.073:-.073,front=paw<2?.126:-.104;
    const c=Math.cos(heading),s=Math.sin(heading);
    const hit=contact||pawLocation(actor,-1,this.ui.home?.world?.camera);
    const spot=kind==='land'?at:Number.isFinite(hit.x)&&Number.isFinite(hit.z)?
      {x:at.x+hit.x,z:at.z+hit.z}:{x:at.x+c*side+s*front,z:at.z-s*side+c*front};
    this.ui.foley?.(kind,{surface:materialAt(layout,spot,support),
      dog:!!actor.rig.S.dog,breed:state.pet.breed,paw,speed,pan:hit.pan,distance:hit.distance,
      turn:hit.turn,run:hit.run,stealth:hit.stealth});
  }
  sample(layout,walk,actor){
    const previous=this.actor===actor?this.phase:undefined;
    this.phase=actor.phase;this.actor=actor;
    for(const step of footContacts(actor,previous,this.ui.home?.world?.camera))
      this.emit(step.kind,layout,walk,actor,step.paw,step.speed,walk.perch?.id,step);
  }
}
