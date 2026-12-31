import { Vector3 } from './three.js';
import { poseRig } from './kinematics.js';
import { prepareRig, finishDaily } from './daily.js';
import { settleStroke } from './strokes.js';

// Runtime boundaries for model-dependent work. A provider preloads its
// template before registration and returns a separate actor per instance.
// Props in the legacy player still use rig.S and the compatibility nodes.
const providers=new Map();
export function registerActor(breed,create){
  if(!breed||typeof create!=='function')throw new TypeError('Actor factory required');
  providers.set(breed,create);
  return ()=>{if(providers.get(breed)===create)providers.delete(breed);};
}
export function buildActor(cfg,density,outfit,geometry){
  const create=providers.get(cfg.breed);
  const pet=create?create({breed:cfg.breed,species:cfg.species,density,outfit,geometry}):cfg.builder(density,outfit,geometry);
  if(!pet?.rig?.root||!pet.group)throw new TypeError('Missing actor root: '+cfg.breed);
  const avatar=pet.avatar||new ProceduralBody(pet.rig,pet.species);
  if(!avatar.apply||!avatar.anchor||!avatar.dimensions)throw new TypeError('Incomplete actor adapter: '+cfg.breed);
  Object.defineProperty(pet.rig,'avatar',{value:avatar,configurable:true});
  Object.defineProperty(pet,'avatar',{value:avatar,configurable:true});
  return pet;
}

// x right, y up, +z forward. World navigation uses metres, not mesh units.
export class ProceduralBody {
  constructor(rig,species){
    this.rig=rig;
    this.dog=species==='dog'||!!rig.S.dog;
    this.meter=.174;
  }
  dimensions(){
    const scale=this.rig.root.scale.x;
    return {meter:this.meter,height:(this.dog?.75:.72)*scale,
      radius:(this.dog?.31:.285)*scale,step:this.meter*scale,
      leap:(this.dog?.48:1.05)*Math.max(.8,scale)};
  }
  anchor(slot,target=new Vector3()){
    const {kit,head,face,legs,tail,chest,torso}=this.rig;
    const left=slot.endsWith('L');
    target.set(0,0,0);
    let node=head;
    switch(slot){
      case 'head': break;
      case 'eyeL':case 'eyeR':target.set(left?.52:-.52,.04,.99);break;
      case 'nose':target.copy(face.noseTip);break;
      case 'chin':target.set(0,-.66,.99);break;
      case 'ear':case 'earL':case 'earR':
        node=face.ears[slot==='earL'?1:0];target.set(left?.16:-.16,this.rig.S.drop?-.65:.52,.27);break;
      case 'paw':case 'pawL':case 'pawR':case 'hindL':case 'hindR':{
        const front=!slot.startsWith('hind');
        const pair=legs.filter(l=>!!l.front===front);
        node=(pair.find(l=>slot!=='paw'&&l.s===(left?1:-1))||pair[left?1:0]).foot;target.set(0,.14,.25);break;
      }
      case 'tail':case 'rump':node=kit;target.copy(tail[slot==='tail'?tail.length-2:0]);
        if(slot==='tail')target.z+=.241;else {target.y+=.165;target.z-=.24;}break;
      case 'neck':node=chest;target.y=.42;break;
      case 'back':node=torso;target.y=.75;break;
      case 'body':case 'belly':node=torso;target.set(.16,0,.86);break;
      case 'floor':node=this.rig.root;break;
      default:target.set(.12,.78,.82);
    }
    return node.localToWorld(target);
  }
  apply(actor,pose,gait,post,dt){
    prepareRig(actor);
    this.rig.seatBack=actor.seatBack;
    poseRig(this.rig,pose,actor.ambientTime,actor.phase,gait);
    finishDaily(actor,pose,post);
    settleStroke(actor,dt);
    this.rig.ornament?.settle();
  }
}
