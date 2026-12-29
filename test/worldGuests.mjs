import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import C from '../shared/petCore.js';
import P from '../shared/platform.js';
import locale from '../shared/locale.js';
import * as T from '../renderer/three.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
Object.assign(globalThis,{QPetHabitat:H,QPetCore:C,QPetPlatform:P,QPetLocale:locale,window:globalThis,
  innerWidth:390,innerHeight:760,document:{hidden:false}});
const {WorldGuests}=await import('../mobile/worldGuests.js');
const {HomeLife}=await import('../mobile/homeLife.js');
const {guestSpace,guestSpot,eligibleGuest,places}=await import('../mobile/guestPlaces.js');
const {invitedVisitor}=await import('../renderer/visitors.js');
const {readyForGuest}=await import('../renderer/guestPace.js');
const {stageGuest,frameGuest,touchGuest,releaseGuest}=await import('../mobile/guestStage.js');
const {Journey}=await import('../mobile/journey.js');
const {ledge}=await import('../mobile/sillVisit.js');
const {storyShot}=await import('../mobile/roomStories.js');
assert.deepEqual(Object.keys(places).sort(),Object.keys(P.guests).sort());
for(const [id,name] of Object.entries(P.guests)){
  for(const lang of Object.keys(P.languages)){
    const local=locale.translate(name,lang);
    if(lang!=='zh-CN')assert.notEqual(local,name);
    assert.equal(invitedVisitor(local,'siamese'),id,local);
  }
}
assert(!eligibleGuest('ufo',{windSpeed:34},true));
assert(!eligibleGuest('icePenguin',{tempC:26}));
assert(!eligibleGuest('moonMoth',{isDay:true}));
const weather={isDay:true,windSpeed:4,tempC:24,windowStates:{}};
const config={experience:{visitors:true}};
const make=breed=>{
  const state=C.createState(breed),layout=H.fresh(C.getBreed(breed).species);
  const pet=buildPet(breed,.085),actor=new PetAnimator(pet.rig,pet,()=>0);
  actor.play('sit',30000,'',{mode:'hold'});actor.update(.025);
  const group=new T.Group(),camera=new T.PerspectiveCamera(30,390/760,.1,100);
  const scale=actor.avatar.dimensions().meter;
  group.scale.setScalar(1/scale);
  const walk=new Journey(layout,actor.avatar.dimensions().radius);
  const cues=[],memories=[];
  const h={enabled:true,inRoom:true,visible:true,age:48,dt:.07,layout,actor,walk,world:{group,camera,scale,deck:0},
    book:{},tools:{},game:{},calls:{},company:{others:[]},life:{},ui:{snapshot:()=>({state,config,weather}),free:()=>true,
      foley:(kind,opts)=>cues.push({kind,...opts}),hit(){}},available:()=>true,readMemory(){},emit(){},
    api:{homeMotion(){},homeMind:()=>false,rememberVisitor:(...args)=>memories.push(args),household:()=>({dropIns:true})}};
  h.life=new HomeLife(h);h.guests=new WorldGuests(h,()=>.21);
  function place(p){
    walk.at={...p,y:H.baseY(p)};
    group.position.set(-p.x/scale,-walk.at.y/scale,-p.z/scale);
    camera.position.set(1.3,4,16);
    camera.lookAt(0,2,0);camera.updateMatrixWorld();
    group.updateMatrixWorld(true);
  }
  place({x:0,z:.53});
  return {h,pet,state,place,cues,memories};
};
let scenes=0,contacts=0,frames=0;
for(const breed of ['siamese','husky']){
  const {h,pet,place}=make(breed);
  for(const id of Object.keys(P.guests)){
    if(['dove','goldfish'].includes(id))continue;
    const point=guestSpot(h,id);
    assert(point&&guestSpace(h,id,point),breed+' '+id);
    place(point);
    if(['butterfly','ladybug'].includes(id))continue;
    const e=stageGuest(h,id,true,()=>.71);scenes++;
    const before={...h.walk.at},roll=h.actor.rig.kit.position.clone();
    h.guests.current=e;
    let hit=false;
    for(e.t=.031;e.t<e.obj.duration;e.t+=.109){
      frameGuest(h,e);frames++;
      if(e.sky&&e.obj.flight?.air>.52&&!hit){
        assert.throws(()=>h.guests.draw(()=>{throw Error('cancelled');}),/cancelled/);
        assert.deepEqual(h.actor.rig.kit.position,roll);
      }
      if(!hit&&e.t>(e.sky?3.18:1.29)&&e.screen.length){
        const target=e.screen.at(-1);
        hit=touchGuest(e,target.x,target.y);
      }
      e.root.updateMatrixWorld(true);
      e.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite),id));
    }
    assert(hit,breed+' '+id+' unreachable');contacts++;
    assert.deepEqual(h.walk.at,before);
    releaseGuest(e);h.guests.current=null;
    assert.equal(h.world.group.children.length,0);
  }
  const p=guestSpot(h,'ufo');place(p);
  const fake={at:{...p,x:p.x+.81}};
  h.company.others.push(fake);assert(!guestSpace(h,'ufo',p));h.company.others.pop();
  const e=h.guests.current=stageGuest(h,'ufo',false);
  h.world.free=true;
  assert(!h.guests.shot);
  h.world.free=false;
  assert(!storyShot(h.guests.shot,h.actor,h.walk,{orbitYaw:.83},new T.Vector3(),6,0,0,h.world));
  h.layout=H.fresh('dog');h.guests.tick(.04);
  assert.equal(e.root.parent,null);
  assert.equal(h.guests.flight,undefined);
  disposePet(pet);
}

// The window may have been visible for 17 seconds while Tutu was still
// crossing the house. Do not spend the interaction time on that journey.
for(const watching of [false,true]){
  const {h,pet,place,cues,memories}=make('siamese');
  const sill=H.windows.find(w=>w.x===6.69&&w.nz===1);
  const goal={x:sill.x,z:sill.z+1.27},near={x:sill.x,z:sill.z+.693};
  place(goal);
  const plan={...H.habits.script('sill'),sill,near,ground:true};
  h.life.depart(null,goal,plan,{},'autonomy');
  for(let k=0;k<170;k++){h.age+=.1;h.life.tickWindow();}
  assert(h.life.start(goal,'watch',plan));
  h.world.group.visible=false;
  const {camera,group,scale}=h.world;
  const target=group.localToWorld(ledge(sill).add(new T.Vector3(0,.15,0)));
  camera.position.copy(target).add(new T.Vector3(0,0,3/scale));
  camera.lookAt(target);camera.updateMatrixWorld();
  let start,takeoff;
  for(let i=0;i<380&&h.effect;i++){
    h.age+=.1;
    if(watching&&i===35)group.visible=true;
    const e=h.effect,age=h.age-e.start;
    e.pounce=false;
    if(age>=e.duration)h.life.finish(e);
    else h.life.perform(h.actor,e,age);
    if(e.seen)start??=h.age;
    if(cues.length===4)takeoff??=h.age;
  }
  assert(!h.effect);
  if(watching){
    assert(takeoff-start>23.8&&takeoff-start<24.3);
    assert.deepEqual(cues.map(row=>row.kind),['dove-wings','dove-coo','dove-coo','dove-wings']);
    assert(cues.every(row=>Number.isFinite(row.distance)&&Math.abs(row.pan)<=1&&row.open===0));
    assert.deepEqual(memories,[['siamese','dove','watched']]);
    assert(!readyForGuest('dove',true,Date.now(),'nook'));
  }else assert.equal(memories.length,0);
  disposePet(pet);
}
console.log('World guests: 37 titles in six languages, '+scenes+' room scenes, '+frames+' frames, '+contacts+' hits, lift cleanup, 24s visible sill and unseen timeout.');
