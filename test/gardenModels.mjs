import assert from 'node:assert/strict';
import {Scene,MeshBasicMaterial} from '../renderer/three.js';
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
beds.rain(8,31);
beds.update(32,8);assert(beds.water.visible);
beds.update(33,-1);assert(!beds.water.visible&&!beds.selected.visible);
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
