import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import {stroke} from '../renderer/strokes.js';
import {Vector3} from '../renderer/three.js';
let frames=0,deepest=0;
for(const {id} of core.BREEDS){
  let t=0;
  const pet=buildPet(id,.012),a=new PetAnimator(pet.rig,pet,()=>t);
  const r=pet.rig,s=core.createState(id);
  a.setModifiers(s,core.lifeSummary(s),core.mind.senses(s));
  const contacts=[
    {part:'body',parent:r.torso,local:new Vector3(.08,-.11,-.814)},
    {part:'body',parent:r.torso,local:new Vector3(.802,.26,.03)},
    {part:'rump',parent:r.kit,local:new Vector3(.12,.12,0),node:r.tail[0]},
    {part:'ear',parent:r.face.ears[0],local:new Vector3(-.08,r.S.drop?-.55:.78,.02)},
    {part:'paw',parent:r.legs[0].foot,local:new Vector3(.01,.2,.04)}
  ];
  for(const hit of contacts){
    a.play('stand',9000,'',{mode:'hold'});
    for(let i=0;i<9;i++){t+=.06;a.update(.06);}
    const original=r.root.scale.clone();
    a.play('pat',9000,'',{mode:'hold'});
    let min=0,max=0;
    for(let i=0;i<82;i++){
      if(i===0||i===4||i===8||i===12)stroke(a,hit,110,170,true);
      t+=1/37;a.update(1/37);frames++;
      const press=r.brush.press.value;
      assert.ok(press.toArray().every(Number.isFinite));
      assert.ok(press.w>=-.5&&press.w<=1.38);
      min=Math.min(min,press.w);max=Math.max(max,press.w);
      assert.ok(original.distanceTo(r.root.scale)<.00001);
      assert.ok(r.face.ears.every(e=>Number.isFinite(e.rotation.x+e.rotation.z)&&e.scale.y>0));
      for(const side of ['pawL','pawR','hindL','hindR']){
        const p=a.avatar.anchor(side);
        assert.ok(p.toArray().every(Number.isFinite));
        assert.ok(p.y>-.17,id+' '+hit.part+' '+side+' sank through floor: '+p.y);
      }
    }
    deepest=Math.min(min,deepest);
    assert.ok(max>.28,[id,hit.part,max]);
    assert.ok(Math.abs(r.brush.press.value.w)<.001,'transient impulse should fully release');
    if(hit.part==='body')assert.ok(min<-.035,[id,hit.part,min]);
  }
  disposePet(pet);
}
console.log('Touch: five contact zones, rapid repeats, compression / spring / release and all four feet on 15 rigs,',frames,'frames. Most rebound:',deepest.toFixed(3));
