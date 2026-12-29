// Continuous motion, view projection, layer isolation and paw steering.
import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import H from '../shared/habitat.js';
import {Vector3,PerspectiveCamera} from '../renderer/three.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
Object.assign(globalThis,{QPetHabitat:H,QPetCore:core});
const {Airspace,Glider,distance}=await import('../mobile/flight.js');
const {Lenses}=await import('../mobile/lenses.js');
const {Journey}=await import('../mobile/journey.js');
const room=H.fresh();room.items=[];
const field=new Airspace(room,[{x:5,z:14,w:3.4,d:3.1,h:3.9}]);
const p=(x,y,z)=>({x,y,z});
assert.equal(field.sweep(p(0,1.7,1),p(0,1.7,5)).block,undefined);
assert.equal(field.sweep(p(1.7,1.7,2),p(1.7,1.7,5)).block,'wall');
assert.equal(field.sweep(p(3.26,1.7,2),p(3.26,1.7,5)).block,'wall');
field.open=true;
assert.equal(field.sweep(p(3.26,1.7,2),p(3.26,1.7,5)).block,undefined);
assert.equal(field.sweep(p(3.26,.6,2),p(3.26,.6,5)).block,'wall');
assert.equal(field.sweep(p(0,.29,23.66),p(1.21,.29,23.66)).block,undefined);
assert.equal(field.hit(p(.62,.94,23.66)),'bridge');
assert.equal(field.hit(p(0,.745,23.66)),'bridge');
assert.equal(field.hit(p(0,.04,23.66)),'water');
assert.equal(field.hit(p(5,.6,14)),'trunk');
assert.equal(field.hit(p(5.87,2.2,14)),'branches');
assert.equal(field.sweep(p(1.12,2,-6),p(1.12,7,-6)).block,'roof');
assert.equal(field.hit(p(0,1,30)),'edge');
assert.equal(field.hit(p(0,1,NaN)),'edge');
const table=H.fresh('dog');table.items=[{id:1,type:'table',color:2,q:1,x:0,z:1}];
const under=new Airspace(table);
assert.ok(!under.hit(p(0,.21,1)));
assert.ok(under.hit(p(0,H.catalog.table.h,1)));
const trial=(at,frames,stick,throttle=0,wind={})=>{
  const g=new Glider(field);g.reset(at,0);
  const hits=[];
  for(let i=0;i<frames;i++){
    const impact=g.advance(1/60,stick[0],stick[1],wind,throttle);
    if(impact)hits.push(impact);
    assert(!g.hit(g.p),'banked wing in a solid surface');
  }
  return {g,hits};
};
// Clear the door, then brush the jamb with a wing while the fuselage
// still fits. A reflection must not trap the opposite tip in the frame.
const straight=trial(p(0,1.13,2),96,[0,0]);
assert(!straight.hits.length&&straight.g.p.z>5.6);
for(const x of [-1.4,-.94,.94,1.4]){
  const {g,hits}=trial(p(x,1.13,2),96,[0,0]);
  assert.deepEqual(hits,['wall']);
  assert(!g.stopped&&g.p.z<1.5&&Math.abs(g.yaw)>3);
  g.launch(p(0,0,.4),0);
  assert(!g.bumps&&!g.rebound&&!g.hit(g.p));
}
const orbit=new Glider(field);orbit.reset(p(6.1,.86,13.4),0);
let sweep=0;
for(let i=0;i<192;i++){
  assert(!orbit.advance(1/60,1,0));
  const radius=Math.hypot(orbit.p.x-5,orbit.p.z-14);
  assert(radius>.97&&radius<1.26,'circle the trunk below its canopy');
  sweep-=orbit.turn/60;
}
assert(sweep>2*Math.PI);
const outdoors=()=>p(0,3.8,10);
const dive=trial(outdoors(),35,[0,-1]),climb=trial(outdoors(),35,[0,1]);
const trim=trial(outdoors(),35,[0,-.15]),cruise=trial(outdoors(),35,[0,0]);
assert(dive.g.speed>cruise.g.speed&&cruise.g.speed>climb.g.speed);
assert(Math.abs(trim.g.pitch)<.1&&dive.g.pitch<-.84&&climb.g.pitch>.82);
const fast=trial(outdoors(),60,[0,0],1).g,slow=trial(outdoors(),60,[0,0],-1).g;
assert(fast.speed>4.9&&slow.speed<1.1);
const peak=fast.speed;
fast.advance(1/60,0,0);
assert(fast.speed<peak&&fast.speed>peak-.15,'smooth throttle release');
for(let i=0;i<90;i++)fast.advance(1/60,0,0);
assert(fast.speed>2.6&&fast.speed<2.67);
const indoors=trial(p(0,1.3,-.8),60,[0,0],1).g;
assert(indoors.speed<3&&indoors.speed>2.75);
const headwind={windSpeed:20,windDirection:180};
assert(trial(outdoors(),60,[0,0],0,headwind).g.p.z<trial(outdoors(),60,[0,0]).g.p.z-.34);
const reference=[];
let maxDrift=0;
for(const fps of [120,10,15,24,30,60,90,144]){
  const g=new Glider(field);g.reset(p(0,2.9,10),0);
  for(let i=0;i<fps*3;i++){
    assert(!g.advance(1/fps,i<fps?1:0,i<fps?-.3:0,headwind,.46));
    if(i===0)assert(g.bank>0&&Math.abs(g.yaw)<g.bank*.1,'bank before steering');
    if((i+1)%fps===0){
      const j=(i+1)/fps-1;
      if(fps===120)reference.push({...g.p,yaw:g.yaw,bank:g.bank});
      const target=reference[j];
      maxDrift=Math.max(maxDrift,distance(g.p,target));
      assert(Math.abs(g.yaw-target.yaw)<.002&&Math.abs(g.bank-target.bank)<.001);
    }
  }
  assert(Math.abs(g.bank)<.001&&Math.abs(g.turn)<.001);
}
assert(maxDrift<.008,'turn radius must not depend on presentation rate');
console.log('Headwind, throttle, door and tree circuits. Largest frame-rate drift (m):',maxDrift.toFixed(5));
let trials=0,bounces=0;
for(const kind of ['cat','dog'])for(const fps of [10,15,24,30,60,90,120]){
  const layout=H.fresh(kind);
  const fly=new Glider(new Airspace(layout));
  fly.launch({x:0,y:0,z:.4},0);
  for(let i=0;i<fps*55;i++){
    const t=i/fps,q={...fly.p};
    const impact=fly.advance(1/fps,.89*Math.cos(t*.74),Math.sin(.93*t)-.09,{windSpeed:32,windDirection:130});
    assert(distance(q,fly.p)<.51,'no travel discontinuity');
    assert.ok(!fly.space.hit(fly.p,.143),kind+' '+JSON.stringify(fly.p));
    assert.ok(!fly.hit(fly.p),'nose and tips clear at '+fps+' Hz');
    assert.ok(Number.isFinite(fly.yaw+fly.bank+fly.speed));
    if(impact)bounces++;
    if(fly.stopped)fly.launch(p(0,0,6),t*.33);
    trials++;
  }
}
assert(bounces>0);
let eyes=0;
for(const {id} of core.BREEDS){
  let t=0;
  const pet=buildPet(id,.012),actor=new PetAnimator(pet.rig,pet,()=>t);
  const state=core.createState(id);
  actor.setModifiers(state,core.lifeSummary(state),core.mind.senses(state));
  const {radius,meter}=actor.avatar.dimensions(),w=new Journey(room,radius);
  const h={walk:w,world:{scale:meter},age:0,navigator:{},company:{others:[]},remember(){}};
  const l=Object.assign(Object.create(Lenses.prototype),{h,mode:'eyes',fresh:true,hidden:[],
    tilt:0,yaw:0,eye:new Vector3(),aim:new Vector3(),bearing:new Vector3(),space:field});
  const cam=new PerspectiveCamera(26,.49),eye=new Vector3(),origin=new Vector3();
  const layers=[];
  actor.rig.root.traverse(o=>layers.push([o,o.layers.mask]));
  const reports={};
  for(const action of ['stand','sit','lie']){
    actor.play(action,9000,'',{mode:'hold'});
    l.fresh=true;
    let max=0,last;
    for(let i=0;i<32;i++){
      t+=.055;actor.update(.055);
      const aim=l.compose(cam,eye,origin,.055,actor);
      if(last)max=Math.max(max,last.distanceTo(eye));
      last=eye.clone();
      assert.ok(eye.y>.11&&eye.y<1.2&&eye.distanceTo(aim)>.94&&cam.near>0,id+' '+action);
      eyes++;
    }
    assert(max<.22,'soft eye damping');
    reports[action]=eye.y;
  }
  assert(reports.lie<reports.stand,id+' '+JSON.stringify(reports));
  assert(l.hidden.length>0);l.reveal();
  for(const [node,mask] of layers)assert.equal(node.layers.mask,mask);
  l.mode='pilot';l.speed=0;
  for(let n=0;n<130;n++){
    const start={...w.at};
    l.drive(actor,1/30,0,1);
    assert.ok(w.space.clear(start,w.at));
    assert.ok(w.at.z>=start.z);
    t+=1/30;actor.update(1/30);
  }
  assert.ok(w.at.z>1.45);
  const before=w.at.z;
  for(let n=0;n<180;n++)l.drive(actor,1/60,.8,.63);
  assert.ok(w.space.free(w.at)&&Number.isFinite(w.heading)&&Number.isFinite(before));
  disposePet(pet);
}
console.log('Views:',trials,'flight frames,',bounces,'impacts,',eyes,'eye samples, layer restoration and walking on all 15 rigs.');
