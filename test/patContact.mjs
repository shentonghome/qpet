import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import {stroke,contactPreview} from '../renderer/strokes.js';
import {Vector3} from '../renderer/three.js';
let frames=0,deepest=0,slip=0;
for(const {id} of core.BREEDS){
  let t=0;
  const pet=buildPet(id,.012),a=new PetAnimator(pet.rig,pet,()=>t);
  const r=pet.rig,s=core.createState(id);
  a.setModifiers(s,core.lifeSummary(s),core.mind.senses(s));
  assert.equal(r.brush.press.value.w,0,'a new coat must have no pressure at world zero');
  assert.equal(r.brush.ruffle.value.w,0,'the coat starts untangled');
  const contacts=[
    {part:'body',parent:r.torso,local:new Vector3(.08,-.11,-.814)},
    {part:'body',parent:r.torso,local:new Vector3(.802,.26,.03)},
    {part:'rump',parent:r.kit,local:new Vector3(.12,.12,0),node:r.tail[0]},
    {part:'ear',parent:r.face.ears[0],local:new Vector3(-.08,r.S.drop?-.55:.78,.02)},
    {part:'paw',parent:r.legs[0].foot,local:new Vector3(.01,.2,.04)}
  ];
  // Isolate the pat from the next requested animation. Even an asymmetric
  // impulse must leave the planted feet at the same floor coordinates.
  a.play('stand',9000,'',{mode:'hold'});
  for(let i=0;i<35;i++){t+=.05;a.update(.05);}
  const planted=r.legs.map(l=>l.foot.getWorldPosition(new Vector3()));
  for(let i=0;i<48;i++){
    if(i===0||i===4||i===8)stroke(a,contacts[1],112,157,true);
    t+=1/48;a.update(1/48);
    r.legs.forEach(({foot},k)=>{
      const p=foot.getWorldPosition(new Vector3()),start=planted[k];
      const drift=Math.hypot(p.x-start.x,p.z-start.z);
      slip=Math.max(slip,drift);
      assert.ok(drift<.005,id+' supporting paw '+k+' slipped '+drift);
    });
  }
  const across={...contacts[0],local:contacts[0].local.clone()};
  across.local.y+=.37;
  stroke(a,contacts[0],110,160,true);
  t+=.12;a.update(.12);
  stroke(a,across,142,138,true);
  assert.equal(a.stroke.rough,0,'separate taps cannot ruffle fur');
  assert.ok(a.stroke.amplitude>1&&a.stroke.amplitude<=1.16,'retain bounded energy on repeat');
  stroke(a,contacts[0],110,160,false);
  assert.equal(a.stroke.travel,0,'a new stroke has no travel from the previous tap');
  stroke(a,across,142,138,false);
  assert.ok(a.stroke.rough>.2,'a continuous reverse stroke can still ruffle fur');
  stroke(a,contacts[0],110,160,false);
  stroke(a,{...contacts[0],local:new Vector3(.08,-.51,-.814)},100,170,false);
  stroke(a,{...contacts[0],local:new Vector3(.08,-.93,-.814)},94,178,false);
  assert.equal(a.stroke.rough,0,'brushing with the grain calms the fur');
  let backDepth;
  for(const hit of contacts){
    a.play('stand',9000,'',{mode:'hold'});
    for(let i=0;i<9;i++){t+=.06;a.update(.06);}
    const original=r.root.scale.clone();
    contactPreview(a,hit);
    t+=.035;a.update(.035);
    assert.ok(r.brush.press.value.w>0,'contact should show before deciding tap vs swipe');
    assert.equal(r.brush.pat.value.w,0,'preview cannot start body recoil');
    a.play('pat',9000,'',{mode:'hold'});
    let min=0,max=0,skinMin=0,skinMax=0;
    for(let i=0;i<82;i++){
      if(i===0||i===4||i===8||i===12)stroke(a,hit,110,170,true);
      t+=1/37;a.update(1/37);frames++;
      const press=r.brush.press.value;
      assert.ok(press.toArray().every(Number.isFinite));
      assert.ok(press.w>=-.5&&press.w<=1.38);
      min=Math.min(min,press.w);max=Math.max(max,press.w);
      const skin=r.brush.pat.value;
      assert.ok(skin.toArray().every(Number.isFinite));
      skinMin=Math.min(skinMin,skin.w);skinMax=Math.max(skinMax,skin.w);
      if(i>28)assert.equal(skin.w,0,'local rebound must settle within .43 s of last tap');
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
    if(hit===contacts[0])backDepth=skinMax;
    if(hit===contacts[1])assert.ok(skinMax>backDepth*1.14,id+' flank must compress more than the back');
    if(hit.part==='body'||hit.part==='rump'){
      assert.ok(skinMax>.015&&skinMin<-.002,[id,hit.part,skinMax,skinMin]);
    }else assert.equal(skinMax-skinMin,0,'no torso pressure when touching paws and ears');
    a.play('pet',9000,'',{mode:'hold'});
    for(let j=0;j<8;j++){
      stroke(a,hit,110+j*4,170,false);
      t+=.025;a.update(.025);
      assert.equal(r.brush.pat.value.w,0,'combing fur must not trigger a pat');
    }
    for(let i=0;i<32;i++){t+=.05;a.update(.05);}
  }
  disposePet(pet);
}
console.log('Touch: five contact zones, rapid repeats, compression / spring / release and all four feet on 15 rigs,',frames,'frames. Most rebound:',deepest.toFixed(3),'maximum stance drift:',slip.toFixed(5));
