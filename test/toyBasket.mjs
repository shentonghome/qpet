import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import core from '../shared/petCore.js';
import local from '../shared/localSession.js';
import desktop from '../main/world.js';
import {PerspectiveCamera,Vector3,Group} from '../renderer/three.js';
globalThis.QPetHabitat=H;
globalThis.QPetCore=core;
const {station,borrow}=await import('../mobile/toyBasket.js');
const {selectHouse}=await import('../mobile/blueprintDraft.js');
const {Journey}=await import('../mobile/journey.js');
const {throwView,Retrieve}=await import('../mobile/retrieve.js');
const {flight,throwAim,toySpace}=await import('../mobile/toss.js');
const {materials,release}=await import('../mobile/craft.js');
const {makeFurniture}=await import('../mobile/furnishings.js');
const types=['fetchBall','fetchBird','fetchDisc','wool','ball','pomBall'];
const silent=()=>{};
let launches=0,framed=0;
for(const kind of ['cat','dog']){
  const start=H.fresh(kind);
  const layout=selectHouse(start,kind,false,true);
  const saved=structuredClone(layout);
  const baskets=layout.items.filter(f=>f.type==='basket');
  assert.equal(baskets.length,3);
  assert(!layout.items.some(H.looseToy));
  assert.equal(baskets.filter(f=>H.deckOf(f)).length,1);
  const mats=materials(),group=new Group(),world={mats,group};
  const mesh=makeFurniture(mats,baskets[0]);
  assert(mesh.getObjectByName('tug'));
  release(mesh);
  for(const radius of [.21,.3,.36]){
    const walk=new Journey(layout,radius);
    for(const basket of baskets){
      for(const type of types){
        const lane=station(layout,walk,basket,type);
        assert(lane,[kind,radius,basket.id,type].join('/'));
        const {item,pet,route,yaw}=lane;
        assert.equal(item.basket,basket.id);
        assert.equal(item.id,0);
        assert.equal(H.deckOf(item),H.deckOf(basket));
        assert.equal(H.deckOf(pet),H.deckOf(basket));
        assert(walk.space.free(pet));
        assert(H.gap(route.at(-1)||walk.at,pet)<.09);
        assert(H.gap(pet,item)>.54&&H.gap(pet,item)<.84);
        const track=H.toyTrack(layout,item);
        assert(track.free(item)&&track.clear(pet,item));
        if(!type.startsWith('fetch')&&radius===.3){
          const loan=borrow({layout,world},item);
          assert.equal(loan.model.parent,group);
          assert(loan.model.getObjectByName('rolling'));
          loan.return();
          assert(!group.children.length,'the basket must not create ghost obstacles');
          assert(!borrow({layout,world},{...item,basket:-1}));
          assert(!borrow({layout,world},{...item,deck:1-H.deckOf(item)}));
        }
        launches++;
        if(radius!==.3||!type.startsWith('fetch'))continue;
        const other=station(layout,walk,basket,type,[{at:pet}]);
        assert(!other||H.gap(other.pet,pet)>=.77);
        for(const angle of [0,1.57,3.14]){
          const aim=throwAim(0,-180,yaw+angle,390,844);
          const plan=flight(type.slice(5).toLowerCase(),{...item,y:.214},aim,toySpace(layout,.089,[],item),{});
          const cam=new PerspectiveCamera(26,1,.02,1000);
          const g={source:item,stationShot:throwView(item,plan,cam,yaw),plan};
          for(const aspect of [1,390/844,844/390,.6,1.45]){
            cam.aspect=aspect;cam.updateProjectionMatrix();
            Retrieve.prototype.adaptShot.call(g,cam);
            const shot=g.stationShot,{target,distance,pitch,yaw:heading}=shot;
            cam.position.setFromSphericalCoords(distance,Math.PI/2-pitch,heading).add(target);
            cam.lookAt(target);cam.updateMatrixWorld();
            for(const p of plan.frames){
              const q=new Vector3(p.x,p.y+H.baseY(item),p.z).project(cam);
              assert(Math.abs(q.x)<.99&&Math.abs(q.y)<.893&&q.z<1,JSON.stringify({p,q,aspect}));
              framed++;
            }
            Retrieve.prototype.adaptShot.call(g,cam);
            assert.equal(g.stationShot,shot,'the camera remains still as the pet returns');
          }
        }
      }
    }
  }
  assert.deepEqual(layout,saved);
  // 0.14 houses retain their furniture ids and custom toy colours on load.
  const old=structuredClone(layout);
  old.items=old.items.filter(f=>f.type!=='basket');
  const toy={type:'wool',x:1,z:.85,color:4,q:1,id:old.nextId++};
  old.items.push(toy,{type:'fetchBall',x:1.4,z:6.45,color:2,q:0,id:old.nextId++});
  const before=structuredClone(old),occupied=H.gatherToys(old);
  assert.equal(occupied.items.filter(f=>f.type==='basket').length,1);
  assert(!occupied.items.some(H.looseToy));
  assert.deepEqual(occupied.items.filter(f=>f.type!=='basket'),before.items.filter(f=>!H.looseToy(f)));
  assert.deepEqual(occupied.stored.filter(H.looseToy),before.items.filter(H.looseToy));
  assert.equal(station(occupied,new Journey(occupied,.29),occupied.items.find(f=>f.type==='basket'),'wool').item.color,4);
  const again=structuredClone(occupied);
  assert.deepEqual(H.gatherToys(occupied),again);
  assert.deepEqual(H.clean(occupied),again);
  const full={...before,stored:Array.from({length:H.capacity},(_,i)=>({...toy,id:i+before.nextId+2}))};
  const copy=structuredClone(full);H.gatherToys(full);assert.deepEqual(full,copy);
  const session=new local.LocalSession({});
  const breed=kind==='cat'?'siamese':'husky';
  session.adopt({breed,confirmed:true});
  session.home={inRoom:true};
  session.config.habitat=structuredClone(layout);
  const desk=new desktop.DesktopWorld({current:()=>({state:session.state,config:session.config}),
    intent:silent,toy:silent,changed:silent,connected:()=>false});
  desk.set(true);desk.data.habitat=structuredClone(layout);
  const play=id=>desk.command('toy',{start:true,mode:'yarn',id,serial:desk.serial});
  for(const id of [0,-1,98765,layout.items.find(f=>f.type==='bed').id]){
    assert.equal(session.startToy(id),false);
    assert.equal(play(id),false);
  }
  assert(play(baskets[0].id));assert(!play(baskets[1].id));
  assert(session.startToy(baskets[1].id));
  for(const [id,action] of [['golden','fetch'],['collie','roundup'],['shiba','cache']])
    assert.equal(H.habits.scene(id,baskets[0]),action);
}
console.log('Toys:',launches,'safe launch lanes on both floors and garden,',framed,'framed samples, borrowing, old homes and desktop/phone validation.');
