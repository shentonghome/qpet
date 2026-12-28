import assert from 'node:assert/strict';
import {Group,Vector3} from '../renderer/three.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import {contactFrame} from '../mobile/companyContact.js';
import core from '../shared/petCore.js';

const close=(a,b,why)=>assert.ok(Math.abs(a-b)<1e-6,why+' '+a+' vs '+b);
const anchor=new Vector3();
let checks=0;
for(const {id} of core.BREEDS){
  const pet=buildPet(id,.012),rig=pet.rig;
  const actor=new PetAnimator(rig,pet,()=>2.42);
  const apply=actor.avatar.apply.bind(actor.avatar);
  let framePose;
  actor.avatar.apply=(a,pose,gait,post)=>{framePose=()=>apply(a,{...pose},gait,post,0);};
  const room=new Group(),node=new Group(),m={node,actor};
  room.add(node);node.add(pet.group);
  const {meter}=actor.avatar.dimensions();
  node.scale.setScalar(meter);room.scale.setScalar(1/meter);
  actor.setModifiers(core.createState(id),{size:.89},{awake:1});
  pet.group.traverse(o=>{
    if(o.material?.defines?.HAIR)assert.equal(o.material.uniforms.contactFrame,rig.brush.contactFrame);
  });
  for(const pose of ['sit','lie','stand','sniff']){
    actor.play(pose,6000,'',{mode:'hold'});actor.blendFrom=null;
    actor.update(.016);
    const sample=()=>{
      contactFrame(m);
      framePose();
      contactFrame(m,true);
      const frame=rig.brush.contactFrame.value;
      const origin=node.getWorldPosition(anchor);
      close(frame.x,origin.x,id+' contact x');
      close(frame.y,origin.y,id+' contact y');
      close(frame.z,origin.z,id+' contact z');
      close(frame.w,room.scale.y*meter,id+' contact units');
      return [rig.ribbon,rig.bell,rig.ornament].filter(Boolean).flatMap(o=>{
        const world=o.getWorldPosition(new Vector3());
        if(o===rig.bell)close(world.distanceTo(rig.gleam.value),0,'pendant');
        if(o===rig.ribbon)close(world.distanceTo(rig.throat.value),0,'neck');
        return [...node.worldToLocal(world).toArray(),...o.scale.toArray()];
      });
    };
    room.position.set(0,0,0);node.position.set(0,0,0);
    const floor=sample();
    for(const [host,guest] of [[.41,.016],[1.425,0],[0,.41],[.65,.65],[1.783,.41]]){
      room.position.set(1.54/meter,-host/meter,.15/meter);
      node.position.set(-.65,guest,-1.06);
      const other=sample();
      floor.forEach((v,i)=>close(v,other[i],id+' '+pose+' at '+host+'/'+guest));
      // Even when a distant visitor skips an animation tick, the host can leap.
      room.position.y-=.87;
      contactFrame(m,true);
      close(rig.brush.contactFrame.value.y,node.getWorldPosition(anchor).y,'frame');
      close(rig.gleam.value.distanceTo(rig.bell.getWorldPosition(anchor)),0,'pendant');
      checks++;
    }
  }
  disposePet(pet);
}
console.log('Guest contact: '+checks+' furniture/pose pairs across all '+core.BREEDS.length+' breeds.');
