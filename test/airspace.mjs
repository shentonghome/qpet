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
