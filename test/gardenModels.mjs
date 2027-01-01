import assert from 'node:assert/strict';
import {Scene,Box3,MeshBasicMaterial} from '../renderer/three.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import core from '../shared/petCore.js';
import H from '../shared/habitat.js';
import garden from '../shared/garden.js';

globalThis.QPetHabitat=H;
const {GrowingBeds,potted}=await import('../mobile/growing.js');
const {Supper}=await import('../mobile/supper.js');
const {release}=await import('../mobile/craft.js');
const mats={china:new MeshBasicMaterial(),ink:new MeshBasicMaterial()};
const beds=new GrowingBeds(mats);
// A sweep may cross several former islands. A seam is a change of slot
// only, never a gap in the ground, a plank, a new normal or a cursor.
assert.deepEqual(H.gardenBeds.flatMap(b=>b.slots).sort((a,b)=>a-b),Array.from({length:26},(_,i)=>i));
const close=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' vs '+b);
for(const bed of H.gardenBeds){
  assert.equal(bed.cols*bed.rows,bed.slots.length);
  for(const [i,id] of bed.slots.entries()){
    const row=Math.floor(i/bed.cols),col=i%bed.cols,p=H.plots[id];
    close(p.x,bed.x-bed.w/2+(col+.5)*bed.dx);close(p.z,bed.z-bed.d/2+(row+.5)*bed.dz);
    const g=beds.plots[id].g;
    const geo=g.children[0].geometry;
    const w=geo.parameters.widthSegments+1,h=geo.parameters.heightSegments+1;
    assert(new Box3().setFromObject(g).max.y<.126);
    for(const across of [false,true]){
      if(across?col===0:row===0)continue;
      const other=beds.plots[bed.slots[i-(across?1:bed.cols)]].g.children[0].geometry;
      for(let k=0;k<(across?h:w);k++){
        const v=across?w*k:k,u=across?v+w-1:v+w*(h-1);
        close(geo.attributes.position.getY(v),other.attributes.position.getY(u));
        for(const key of ['color','normal'])for(const component of ['getX','getY','getZ'])
          close(geo.attributes[key][component](v),other.attributes[key][component](u));
      }
    }
  }
}
for(const kind of ['cat','dog']){
  const home=H.clean(H.fresh(kind));
  assert.equal(home.stored.length,0);
  const floor=new H.Floor(home,.36);
  for(const p of H.plots){
    assert(floor.route({x:0,z:.4},p,1.36));
    assert(!floor.free({x:p.x,z:p.z+p.offset}));
  }
}
const previous={version:1,kind:'cat',items:[
  {id:99,type:'table',x:6.3,z:8.35,q:0,color:2},
  {id:100,type:'vase',x:5.9,z:8.35,q:0,on:99,color:0},
  {id:101,type:'flowerpot',x:4.15,z:7.95,q:0,color:3}
]};
assert.deepEqual(H.clean(H.clean(previous)).stored,previous.items);
const fullRoom=H.clean({...previous,stored:Array.from({length:H.capacity},(_,i)=>({
  id:500+i,x:0,z:0,type:'cushion',q:0,color:0
}))});
assert.equal(fullRoom.stored.length,H.capacity);
assert.deepEqual(fullRoom.items.map(o=>o.id),[99,100,101]);
assert.equal(fullRoom.items[1].on,99);
close(fullRoom.items[1].x,fullRoom.items[0].x-.4);
assert.deepEqual(H.clean(fullRoom),fullRoom);
let count=0,peak=0,bites=0;
function geometry(mesh){
  let vertices=0,signature=0;
  mesh.traverse(o=>{
    if(!o.geometry)return;
    const g=o.geometry;
    for(const {array} of Object.values(g.attributes))assert(array.every(Number.isFinite));
    const pos=g.attributes.position;
    assert(g.index.array.every(i=>i>=0&&i<pos.count));
    for(let i=0;i<pos.count;i++)signature+=pos.getY(i)+.37*pos.getX(i);
    vertices+=pos.count;
  });
  assert(vertices>0);
  peak=Math.max(peak,vertices);
  return [vertices,Math.round(signature*1000)].join('/');
}
const unique=new Set();
for(const spec of garden.crops){
  const stages=new Set();
  for(const phase of [0,1,2,3,4,...(spec.group==='flower'?[5]:[])]){
    const row={id:spec.id,phase,progress:Math.min(phase*.25,1),dry:phase===5,ready:phase>=4,moisture:phase===5?0:.5};
    beds.set([row]);
    const crop=beds.plots[0].crop;
    const shape=geometry(crop);
    stages.add(shape);
    if(phase===4)unique.add(shape);
    beds.set([{...row,moisture:.78}]);
    assert.equal(crop,beds.plots[0].crop);
    assert(Number.isFinite(crop.scale.y));
    if(spec.group==='flower'){
      const model=potted(mats,row);geometry(model);release(model);
    }
    count++;
  }
  assert(stages.size>=4,spec.id+' lacks distinct growth stages');
}
assert(unique.size>=16);
beds.set(H.plots.map(()=>({id:null,phase:0})));
const soil=beds.plots[0].g.children[0].geometry.attributes.color;
const center=(soil.count-1)/2,original=soil.getX(center);
beds.set([{id:'corn',phase:0,moisture:1}]);
assert(soil.getX(center)<original*.6);
const shoot=beds.plots[0].crop;
beds.update(28,0);
assert(shoot.scale.y<.6);
beds.update(28.15,0);assert(shoot.scale.y>1);
beds.update(29,0);assert.equal(shoot.scale.y,1);
assert(new Box3().setFromObject(shoot).max.y>.24);
beds.set([{id:null,phase:0}]);
close(soil.getX(center),original);
assert(!shoot.parent);
beds.rain(8,31);
beds.update(32,8);assert(beds.water.visible);
beds.update(33,-1);assert(!beds.water.visible&&!beds.selected);
// The same instant may contain planting, rain and a save. A start time
// alone must not count as watering, or a restored plot looks unchanged.
{
  const now=1799500217453,day=86400000;
  const g=garden.fresh(now);
  for(const kind of ['cat','dog']){
    const home=g.homes[kind];
    for(const [i,spec] of garden.crops.entries()){
      const seed=home.plots[i]={id:spec.id,start:now,end:now+spec.minutes*60000,watered:false,wet:now};
      const row=garden.progress(seed,now);
      assert(!row.dry&&row.canWater&&row.moisture<.5);
    }
  }
  const rows=g=>g.homes.cat.plots.map(p=>garden.progress(p,now));
  beds.set(rows(g));
  const before=soil.getX(center);
  assert(garden.rain(g,{rainRate:.4},now));
  const copy=garden.clean(g,now);
  assert(!garden.rain(copy,{rainRate:.4},now+1000,null,true));
  for(const kind of ['cat','dog'])for(const [i,spec] of garden.crops.entries()){
    const p=copy.homes[kind].plots[i],row=garden.progress(p,now);
    assert(row.watered&&!row.canWater&&row.moisture===1);
    close(p.end-now,spec.minutes*42000);
    assert(!garden.progress(p,now+.299*day).canWater);
    assert(garden.progress(p,now+.3*day).canWater);
    assert(garden.progress(p,now+day).dry);
  }
  beds.set(rows(copy));const wet=soil.getX(center);
  assert(wet<before*.41);
  const seed=copy.homes.cat.plots[0];
  beds.set([garden.progress(seed,now+day*.15)]);
  assert(soil.getX(center)>wet&&soil.getX(center)<before);
  beds.set([garden.progress(seed,now+day*.3)]);close(soil.getX(center),before);
  for(let i=0;i<3;i++)beds.rain(i,34+i*.11);
  beds.update(34.41);
  assert(beds.water.isInstancedMesh&&beds.water.visible&&beds.water.count>9);
  const matrix=beds.water.instanceMatrix.array;
  for(const index of [0,1,2]){
    const p=H.plots[index];
    assert(Array.from({length:beds.water.count},(_,i)=>i*16).some(i=>
      Math.abs(matrix[i+12]-p.x)<.715&&Math.abs(matrix[i+14]-p.z-p.offset)<.54));
  }
  beds.update(36);assert(!beds.water.visible&&beds.water.count===0);
  const old=beds.ground;
  beds.setLayout(H.fresh('dog'));assert.notEqual(old,beds.ground);
  const coast=beds.ground;
  beds.setLayout(H.fresh('dog'));assert.equal(coast,beds.ground);
  // The shoreline shares a batch with the pebbles and foliage. Never
  // accidentally stitch a bank triangle to unrelated vertices.
  coast.traverse(({geometry:g})=>{
    if(!g)return;
    const {finish,position}=g.attributes;
    assert(position.count<65536);
    if(!finish)return;
    for(let i=0;i<g.index.count;i+=3){
      const a=g.index.getX(i);
      for(let k=1;k<3;k++){
        const b=g.index.getX(i+k);
        assert.equal(finish.getX(a),finish.getX(b));
        if(finish.getX(a)===6)assert(Math.hypot(position.getX(a)-position.getX(b),position.getZ(a)-position.getZ(b))<.62);
      }
    }
  });
}
release(beds.root);beds.material.dispose();
// A favourite soup beats a fountain just a few steps nearer. A thirsty
// companion should not walk to the far end of the yard to find one.
{
  const items=[{type:'water',id:7,x:.5,z:0},{type:'dish',id:11,x:1.7,z:0}];
  const info={kind:'cat',breed:'ragdoll',bowls:items.map(f=>({
    item:f.id,id:f.id===7?'spring':'brothMeal',drink:true,qty:2,revision:1,suitable:true
  })),recipes:[{id:'brothMeal',favorite:true}]};
  const h={age:11,inRoom:true,layout:{items},walk:{at:{x:0,z:0},space:{approach:()=>true}},
    move:()=>true,gardenInfo:()=>info,ui:{snapshot:()=>({state:{stats:{fullness:87,hydration:27}}})}};
  const meal=new Supper(h);
  assert(meal.seek());assert.equal(meal.plan.item,11);
  items[1].x=4.3;h.age+=9;
  assert(meal.seek());assert.equal(meal.plan.item,7);
}
// Two visiting friends queue for the complimentary saucer. Its geometry
// is temporary, and their visit never consumes a rare pantry recipe.
{
  const scene=new Scene(),layout=H.fresh(),dish=layout.items.find(f=>f.type==='dish');
  const record={item:dish.id,id:'starMeal',qty:1,drink:false};
  const guest=(x,z)=>({walk:{at:{x,z},heading:0},get at(){return this.walk.at;},play(){},
    actor:{avatar:{dimensions:()=>({step:.174})}}});
  const h={layout,tools:{},calls:{},walk:{at:{x:0,z:-2.5}},age:132,inRoom:true,book:{},game:{},
    company:{others:[guest(-1.21,-2.5),guest(1.16,-2.5)]},world:{mats,group:scene},ui:{snapshot:()=>({state:{}})},
    gardenInfo:()=>({bowls:[record]})};
  const meals=new Supper(h);
  for(const m of h.company.others)meals.welcome(m,dish);
  const sips=new Set();
  for(let j=0;j<250;j++){
    h.age+=.048;
    for(const m of h.company.others){
      meals.guest(m,.048);
      if(m.actor.habitatGesture?.guest)sips.add(m);
      assert(scene.children.length<=1);
    }
  }
  assert.equal(sips.size,2);
  assert.equal(scene.children.length,0);
  assert.equal(record.qty,1);
  h.age+=184;
  const m=h.company.others[1];
  meals.welcome(m,dish);meals.guest(m,.04);
  assert(meals.table);h.book.open=true;meals.guest(m,.04);
  assert(!meals.table&&!m.actor.habitatGesture);
  // A guest invited over soup may arrive once the dish was emptied. They
  // get their own water without resetting the owner's bowl to a full one.
  h.age+=220;h.book.open=false;record.qty=0;m.lookUntil=h.age+3;
  meals.welcome(m,{...dish,guestDrink:true});meals.guest(m,.04);
  assert(meals.table?.drink);
  assert.equal(record.qty,0);
  const ownerPosition=h.walk.at;
  h.calls.pending={kind:'spot'};h.walk.moving=true;h.walk.at={x:3,z:1};
  for(let n=0;n<26;n++)meals.guest(m,.04);
  assert(meals.table?.drink&&m.actor.habitatGesture?.guest);
  for(let n=0;n<120;n++)meals.guest(m,.04);
  assert(!meals.table&&!scene.children.length);
  assert(!m.actor.habitatGesture);
  h.age+=220;h.walk.moving=false;h.calls.pending=null;
  layout.plan=H.blueprint.preset('cat',true);
  assert(H.blueprint.staircase(layout.plan,{x:5,z:-2},{x:5,z:-2}));
  h.world.deck=1;
  h.walk.at={...ownerPosition,deck:1,y:3};
  m.walk.at={...m.walk.at,deck:1,y:3};
  m.lookUntil=h.age+4;
  meals.welcome(m,{...dish,guestDrink:true});
  assert.equal(meals.waiters.length,0);
  meals.welcome(m,{...dish,deck:1,guestDrink:true});meals.guest(m,.04);
  assert(meals.table?.plate.visible&&meals.table.plate.position.y>=3);
  h.world.deck=0;meals.guest(m,.04);
  assert(!meals.table.plate.visible);
  meals.farewell(m);
  assert(!scene.children.length);
}
mats.china.dispose();mats.ink.dispose();

const seed={t:0};
for(const {id} of core.BREEDS){
  const pet=buildPet(id,.012),scene=new Scene(),rig=pet.rig;scene.add(pet.group);
  const a=new PetAnimator(rig,pet,()=>seed.t);
  const {step,meter}=a.avatar.dimensions();
  for(const angle of [0,Math.PI/2,-1.21,Math.PI]){
    for(const [drink,surface,reach] of [[false,.17,.455],[true,.139,.464],[true,.183,.425]]){
      a.play('stand',4500,'',{mode:'hold'});
      a.homeYaw=angle;
      for(let j=0;j<=35;j++){
        seed.t+=.09;
        a.habitatGesture={id:'supper',use:'home',drink,surface:surface/step,reach:reach/step,duration:3.15,elapsed:j*.09};
        a.update(.09);
        if(a.lastPose.dine<.996||a.lastPose.bite<.5)continue;
        const q=rig.head.localToWorld(rig.face.lip.clone()).multiplyScalar(meter);
        const forward=q.x*Math.sin(angle)+q.z*Math.cos(angle);
        const side=q.x*Math.cos(angle)-q.z*Math.sin(angle);
        assert(Math.abs(forward-reach)<.017&&Math.abs(side)<.037,
          id+' '+angle+' '+JSON.stringify({forward,reach,side}));
        assert(q.y>=surface-.012&&q.y<surface+.086,id+' jaw is not at the serving height');
        bites++;
      }
    }
  }
  disposePet(pet);
}
assert(bites>440);
console.log('Garden models:',count,'growth stages,',unique.size,'mature silhouettes,',peak,'max vertices per bed,',bites,'oriented mouth contacts');
