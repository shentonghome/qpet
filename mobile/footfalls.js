// Match the four support phases in kinematics.gait. Sample the rendered
// phase instead of playing footsteps from a timer or the navigation speed.
import {footContacts,pawLocation} from '../renderer/pawTiming.js';
const H=globalThis.QPetHabitat;
const soft=new Set(['sofa','bed','cushion','hammock','tent','nest','tree','rattan','kennel','rug','mat','round']);
export function materialAt(layout,at,support){
  if(support){
    const item=layout.items.find(f=>f.id===support);
    if(item?.type==='litter')return 'sand';
    if(item?.type==='fridge')return 'tile';
    if(soft.has(item?.type))return 'fabric';
    if(item)return 'wood';
  }
  const {x,z}=at;
  if(at.stair)return 'wood';
  for(const f of layout.items){
    if(H.deckOf(f)!==H.deckOf(at)||H.catalog[f.type].category!==5)continue;
    if(H.edge(f,at)>=0)return 'fabric';
  }
  if(!H.outside(at))return H.blueprint.surface(layout.plan,at)||'wood';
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
    // World-space anchors for every member share the lead pet's origin.
    const root=this.ui.home?.walk?.at||at;
    const spot=kind==='land'?at:Number.isFinite(hit.x)&&Number.isFinite(hit.z)?
      {x:root.x+hit.x,z:root.z+hit.z}:{x:at.x+c*side+s*front,z:at.z-s*side+c*front};
    this.ui.foley?.(kind,{surface:materialAt(layout,{...spot,deck:at.deck,stair:at.stair},support),
      snow:!support&&H.outside(spot,3.92)?this.ui.home?.world?.snowDepth||0:0,
      wet:!support&&H.outside(spot,3.9)?this.ui.home?.world?.moisture||0:0,
      dog:!!actor.rig.S.dog,breed:actor.breed||state.pet.breed,paw,speed,pan:hit.pan,distance:hit.distance,
      turn:hit.turn,run:hit.run,stealth:hit.stealth});
  }
  sample(layout,walk,actor){
    const previous=this.actor===actor?this.phase:undefined;
    this.phase=actor.phase;this.actor=actor;
    for(const step of footContacts(actor,previous,this.ui.home?.world?.camera))
      this.emit(step.kind,layout,walk,actor,step.paw,step.speed,walk.perch?.id,step);
  }
}
