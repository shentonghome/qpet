import assert from 'node:assert/strict';
import * as T from '../renderer/three.js';
import H from '../shared/habitat.js';
import core from '../shared/petCore.js';
import Homes from '../shared/homes.js';
Object.assign(globalThis,{QPetCore:core,QPetHabitat:H});
const {Lenses,fold}=await import('../mobile/lenses.js');
const {Airspace,Glider}=await import('../mobile/flight.js');
const seasons=['spring','summer','autumn','winter'];
const now=Date.now();
for(const key of ['classic',...seasons]){
  const plane=fold(key),geo=plane.geometry;
  assert.ok(geo.attributes.position.array.every(Number.isFinite));
  assert.equal(geo.attributes.position.count,geo.attributes.color.count);
  geo.computeBoundingBox();
  assert.ok(geo.boundingBox.max.z<.29&&geo.boundingBox.min.z>-.22);
  plane.geometry.dispose();plane.material.dispose();
}
const s=core.createState('siamese'),data=Homes.load(null,'siamese');
const change=(op,id,breed='siamese')=>Homes.change(data,{kind:'cat',op,id,breed},null,now,s);
assert.ok(!change('fold','spring')&&!change('imprint','not a season')&&!change('imprint','winter','ragdoll'));
for(const id of seasons){
  assert.ok(change('imprint',id));assert.ok(change('imprint',id));
  assert.equal(change('fold',id).paper,id);
}
assert.equal(s.daybook.flatMap(p=>p.entries).filter(e=>e.kind==='glider').length,1);
assert.equal(change('fold','classic').paper,undefined);
change('fold','summer');
assert.deepEqual(Homes.load(JSON.parse(JSON.stringify(data)),'siamese').household.cat.papers,seasons);
assert.equal(Homes.household(data.household).cat.paper,'summer');
assert.ok(!data.household.dog.papers);
assert.ok(!Homes.household({cat:{papers:{includes:1}}}).cat.papers);
let n=0;
for(const {id,species} of core.BREEDS){
  const state=core.createState(id),room=H.fresh(species);
  state.pet.personality='mischievous';state.sleeping=false;state.sick=false;
  room.items=[];const space=new Airspace(room);
  const w={at:{x:0,y:0,z:0},heading:0,moving:false};
  const actor={mods:{},avatar:{dimensions:()=>({height:.67}),anchor:()=>new T.Vector3(0,.2,.21)},rig:{S:{dog:species==='dog'}}};
  const h={age:2,actor,walk:w,calls:{},company:{others:[]},layout:room,world:{scale:1},
    ui:{snapshot:()=>({state,weather:{}}),foley(){}},api:{homeMotion(){}},delay:1};
  const l=Object.assign(Object.create(Lenses.prototype),{h,mode:'plane',origin:{...w.at},hint(){},
    fresh:true,space,notice:new Map(),plane:fold(),glider:new Glider(space),contactY:0,press:0,
    eye:new T.Vector3(),aim:new T.Vector3(),bearing:new T.Vector3()});
  const p={x:0,y:.31,z:.55},cam=new T.PerspectiveCamera(26,.58),eye=new T.Vector3();
  l.glider.reset({...p},Math.PI);l.glider.age=1;
  const old=Math.random,real=l.space.sweep.bind(space);
  try{
    Math.random=()=>.02;
    l.space.sweep=()=>({block:'wall'});l.flyby();
    assert.ok(!l.capture&&!l.notice.size);
    l.space.sweep=real;actor.mods.sleeping=true;l.flyby();assert.ok(!l.capture);
    actor.mods.sleeping=false;l.flyby();
    assert.ok(l.capture&&l.glider.stopped&&actor.paperCatch);
    for(let i=0;i<160;i++){
      h.age+=1/40;
      if(l.capture)l.settleCatch();
      l.compose(cam,eye,new T.Vector3(),1/40,actor);n++;
      assert.ok(eye.toArray().every(Number.isFinite));
    }
    assert.ok(!l.capture&&!actor.paperCatch);
    assert.ok(l.plane.position.y<.034&&l.plane.position.y>0&&l.plane.scale.y<.15);
    l.glider.reset({...p},Math.PI);l.glider.age=1;l.flyby();
    assert.ok(!l.capture,'do not repeat the surprise on every lap');
  }finally{Math.random=old;l.plane.geometry.dispose();l.plane.material.dispose();}
}
console.log('Paper planes: four saved paw stamps, each house independent, wall occlusion, sleep, contact, release and cooldown. Frames:',n);
