import assert from 'node:assert/strict';
import agency from '../shared/agency.js';
import core from '../shared/petCore.js';
import { PetAnimator } from '../renderer/animator.js';
import { buildPet, disposePet } from '../renderer/petModel.js';
import { Vector3 } from '../renderer/three.js';

// Same boundary as actual tool calls, including defaults on the plan.
const plan={steps:[{action:'wave'},{action:'wander'},{action:'sit',autoQuiet:true}]};
agency.arrange(plan,[{name:'plan_actions',args:{direction:-1,speed:.85,steps:[
  {action:'wave',paw:1,tilt:92,strength:-3},
  {action:'wander',speed:900,direction:4,paw:0},
  {action:'sit',tilt:-12}
]}}]);
assert.deepEqual(plan.steps[0].tone,{emotion:null,attention:null,direction:-1,speed:.85,paw:1,tilt:12,strength:.2});
assert.deepEqual(plan.steps[1].tone,{emotion:null,attention:null,direction:1,speed:1.25});
assert.equal(plan.steps[2].tone,undefined);
const chat={planKind:'chat',steps:[{action:'sit'}]};
agency.arrange(chat,[{name:'do_action',args:{action:'sit',direction:-Infinity,speed:'2',tilt:NaN,paw:2}}]);
assert.equal(chat.steps[0].tone,undefined);
agency.arrange(chat,[{name:'do_action',args:{action:'sit',direction:-3,speed:0,tilt:-15}}]);
assert.deepEqual(chat.steps[0].tone,{emotion:null,attention:null,direction:-1,speed:.75,tilt:-12});

function verify(pet) {
  const {rig,breed}=pet;
  let time=0;
  const actor=new PetAnimator(rig,pet,()=>time);
  actor.nextBlink=actor.habits.next=Infinity;
  actor.nextEar=[Infinity,Infinity];
  const step=(frames=1,dt=1/30)=>{
    for(let i=0;i<frames;i++){
      time+=dt;
      actor.update(dt);
      const p=actor.lastPose;
      for(const key of ['tilt','yaw','nod','look','gazeX','gazeY'])assert.ok(Number.isFinite(p[key]),breed+'/'+key);
      assert.ok(Math.abs(p.tilt)<=.287,breed+' over-tilt');
    }
    return actor.lastPose;
  };
  step(20);
  const planted=rig.legs.map(leg=>leg.foot.position.clone());
  for(const side of [-1,1]){
    const tone={paw:side,tilt:side*12,direction:side,speed:1+side*.25,strength:side===1?.2:1};
    const greeting=rig.legs.find(l=>l.front&&l.s===side);
    let crest=0;
    actor.play('wave',3200,'',{tone});
    for(let i=0;i<93;i++){
      const p=step();
      if(actor.blendFrom)continue;
      rig.legs.forEach((l,index)=>{
        if(l===greeting)return;
        assert.ok(l.foot.position.distanceTo(planted[index])<.002,breed+' supporting paw moved');
        if(!l.front)return;
        const {base,joint,wrist}=l;
        const axis=base.clone().lerp(wrist,(base.y-joint.y)/(base.y-wrist.y));
        assert.ok(joint.z<axis.z && Math.abs(joint.x-axis.x)<.03,breed+' support elbow');
      });
      if(Math.abs(p.wave)<.99)continue;
      crest++;
      const {foot,wrist,joint}=greeting;
      assert.ok(rig.chest.position.x*side<-.1 && rig.head.position.x*side<-.14,breed+' weight transfer');
      const toes=new Vector3(0,0,1).applyQuaternion(foot.quaternion);
      assert.ok(wrist.clone().sub(joint).angleTo(toes)<Math.PI/6,breed+' wrist reversed');
      assert.ok(foot.position.z>1,breed+' missed reach');
    }
    assert.ok(crest>0);
    actor.play('sit',80000,'',{mode:'hold',tone:{tilt:side*12,direction:side}});
    const settled=step(37);
    assert.ok(side*settled.look>.23 && side*settled.tilt<-.19,breed+' directed glance');
    actor.play('wander',8000,'',{mode:'loop',tone});
    step(29);
    assert.ok(side*actor.lastPose.yaw>.6,breed+' walk direction');
    const before=actor.motionU;
    actor.play('wander',8000,'',{mode:'loop',tone:{...tone,speed:2-tone.speed}});
    step(1,.0001);
    assert.ok(Math.abs(before-actor.motionU)<.001,breed+' changed speed reset loop');
  }
  actor.play('sit',90000,'',{mode:'hold',tone:{direction:1,tilt:12,attention:'owner'}});
  actor.viewAzimuth=-.75;
  assert.ok(step(40).look<-.39,breed+' eye contact must win over side');
  actor.viewAzimuth=0;
  step(45,.1);
  assert.ok(Math.abs(actor.lastPose.tilt)<.2,breed+' locked neck during rest');
  actor.play('sit',90000,'',{mode:'hold',tone:{direction:1,tilt:-12}});
  assert.ok(step(38).tilt>.18,breed+' fresh cue ignored during the same hold');
  actor.play('head_tilt',2000,'',{tone:{speed:.75}});
  step(29);
  const slow=actor.motionU;
  actor.play('head_tilt',2000,'',{tone:{speed:1.25}});
  step(29);
  assert.ok(actor.motionU>slow+.08,breed+' one-shot response');
  step(32);
  assert.equal(actor.action,'sit',breed+' one-shot did not release into the seated layer');
  if(!rig.S.dog){
    actor.play('glass_single',5000,'',{tone:{paw:1}});
    assert.equal(actor.round.swipe.hits[0].s,-1);
    actor.play('reach_out',4000,'',{tone:{paw:1}});
    assert.equal(actor.round.swipe.hits[0].s,1);
  }
}
for(const {id} of core.BREEDS){
  const pet=buildPet(id);
  try{verify(pet);}finally{disposePet(pet);}
}
console.log('Model gesture hints and planted support limbs verified across',core.BREEDS.length,'breeds.');
