import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import Homes from '../shared/homes.js';
import locale from '../shared/locale.js';
import catalog from '../shared/catalog.js';
import local from '../shared/localSession.js';
import {readFileSync} from 'node:fs';
globalThis.QPetHabitat=H;globalThis.QPetLocale=locale;
const B=H.blueprint;
const {selectHouse,arrange,auditPlan}=await import('../mobile/blueprintDraft.js');
const {Journey,reachable,landing}=await import('../mobile/journey.js');
const {advanceAway}=await import('../mobile/roomPosition.js');
const {materialAt}=await import('../mobile/footfalls.js');
const {floorLift}=await import('../mobile/floorContact.js');
const {cottage}=await import('../mobile/cottage.js');
const {materials,release}=await import('../mobile/craft.js');
await import('../mobile/blueprintLabels.js');
const p=(x,z,d=0)=>({x,z,...(d?{deck:1}:{})});
const fixture=(id,type,x,z,d=0)=>({id,type,...p(x,z,d),q:0,color:0});
const blank=(style='cat')=>selectHouse(H.fresh(style),style,true,true);
const gate=H.doors.at(-1),copy=structuredClone;

// Text must work after a cold start in any supported language.
for(const line of readFileSync(new URL('../mobile/blueprintLabels.js',import.meta.url),'utf8').split('\n')){
  const [zh,...others]=line.split('|');
  if(others.length)for(const lang of Object.keys(locale.names).slice(1)){
    assert.notEqual(locale.translate(zh,lang),zh,lang+' '+zh);
  }
}
for(const kind of ['cat','dog']){
  const ready=H.fresh(kind),old=copy(ready);
  assert.equal(H.clean(ready).moveIn,true);
  delete old.moveIn;
  old.items[0].color=4;
  assert.deepEqual(H.clean(old),old);
  assert.ok(!H.clean({...old,items:[]}).moveIn);
  for(const style of ['dog','cat'])for(const empty of [false,true]){
    const entry=selectHouse(ready,style,empty,true);
    assert.equal(entry.kind,kind);assert.equal(H.styleOf(entry),style);
    assert.equal(entry.moveIn,undefined);assert.equal(ready.moveIn,true);
    assert.deepEqual(H.clean(entry),entry);
    assert.ok(auditPlan(entry).ok);
    if(empty){
      assert(!entry.items.some(f=>f.z<B.front));
      assert.equal(entry.plan.decks[0].lines.length,0);
      assert.equal(entry.plan.decks[0].tiles,'0'.repeat(B.count));
    }else{
      assert(entry.items.some(f=>f.type===(style==='cat'?'tree':'kennel')));
      assert.ok(entry.plan.stairs);
      assert.ok(entry.items.filter(f=>f.deck===1).length>=6);
      const space=new H.Floor(entry,.36);
      assert.ok(space.route(gate,B.landing(entry.plan,1),.18));
      const reset=selectHouse(entry,style,true);
      assert.deepEqual(reset.items,entry.items.filter(f=>f.z>B.front));
      assert.deepEqual(reset.stored.map(f=>f.id),entry.items.filter(f=>f.z<=B.front).map(f=>f.id));
      assert.deepEqual(H.clean(reset),reset);
      assert(!reset.plan.stairs);
      const bad=copy(entry);
      bad.plan.stairs.x=99;
      const recovered=H.clean(bad);
      assert(recovered.moveIn);
      assert.equal(recovered.items.length+recovered.stored.length,entry.items.length);
    }
  }
  const other=kind==='cat'?'dog':'cat';
  // A partially uploaded starter pack may still carry the initial marker.
  // Exchanging it must not throw away a custom piece or an occupied box.
  const pending=copy(ready);
  pending.items[0].color=4;
  const migrated=selectHouse(pending,other,true,true);
  assert(migrated.stored.some(f=>f.id===pending.items[0].id&&f.color===4));
  assert.equal(migrated.items.length+migrated.stored.length,pending.items.length);
  const original=copy(old),swapped=selectHouse(old,other);
  assert.deepEqual(old,original);
  assert.equal(swapped.kind,kind);
  const ids=new Map([...swapped.items,...swapped.stored].map(f=>[f.id,f.type]));
  assert.equal(ids.size,swapped.items.length+swapped.stored.length);
  for(const f of old.items)assert.equal(ids.get(f.id),f.type);
  assert.deepEqual(swapped.items.filter(f=>f.z>B.front),old.items.filter(f=>f.z>B.front));
  assert.deepEqual(H.clean(swapped),swapped);
  // Each furnished plan has its own inventory. On the first round trip
  // only the missing objects can be issued. Further swaps add nothing.
  const firstReturn=selectHouse(swapped,kind),again=selectHouse(firstReturn,other);
  const counts=home=>[...home.items,...home.stored].map(f=>f.type).sort();
  const available=counts(swapped),needed=firstReturn.items.map(f=>f.type);
  for(const type of available){
    const i=needed.indexOf(type);
    if(i>=0)needed.splice(i,1);
  }
  assert.deepEqual(counts(again),[...available,...needed].sort());
  const repeat=selectHouse(selectHouse(again,kind),other);
  assert.deepEqual(counts(repeat),counts(again));
  for(const h of [firstReturn,again,repeat]){
    assert.deepEqual(H.clean(h),h);
    assert.ok(auditPlan(h).ok);
    for(const f of h.items.filter(f=>f.on))assert.ok(H.valid(h,f));
  }
  const house=Homes.load({habitat:swapped},kind==='cat'?'siamese':'husky');
  assert.equal(Homes.select(house,other==='cat'?'siamese':'husky'),true);
  assert.equal(house.habitat.moveIn,true);assert.deepEqual(house.otherHabitat,swapped);
}

const room=blank(),plan=room.plan,level=plan.decks[0];
const rough=blank().plan;
assert(B.draw(rough,0,[p(-3,-5),p(2,-4.9),p(2,-1),p(-2.55,-1),p(-3.02,-4.89)]));
assert.equal(rough.decks[0].lines.length,4);
assert(rough.decks[0].lines.some(f=>!f.along&&f.c===-3&&f.a===-5&&f.b===-1));
assert(B.aperture(rough,0,p(-3,-3),'window'));
assert(B.aperture(rough,0,p(2,-3),'door'));
const intact=copy(rough);
assert(!B.move(rough,0,p(-3,-4.72),p(2,-4.72)));
assert.deepEqual(rough,intact);
const detour=blank();
const urn=fixture(126,'plant',0,4.7);
assert(H.valid(detour,urn));
detour.items.push(urn);
const walkAround=auditPlan(detour);
assert(walkAround.ok);
assert(walkAround.paths.find(p=>p.key==='garden').goal.z>4.7);
assert.equal(B.draw(plan,0,[p(1,2),p(1.06,2.02)]),false);
assert.equal(B.draw(plan,0,[p(-8.38,-3.93),p(-7,-3.96),p(-4.01,-4.06),p(-3.95,-6),p(-4.07,-7.54)]),true);
assert.deepEqual(level.lines.map(l=>[l.c,l.a,l.b]),[[-4,-8.4,-4],[-4,-7.6,-4]]);
assert.equal(auditPlan(room).connected,false);
assert(B.aperture(plan,0,p(-6,-4),'window'));
assert.equal(auditPlan(room).connected,false);
assert(!B.aperture(plan,0,p(.5,3.6),'door'));
assert(B.aperture(plan,0,p(-6,-4),'door'));
assert(B.aperture(plan,0,p(-4,-6),'window'));
assert(auditPlan(room).ok);
assert(B.move(plan,0,p(-6,-4),p(-6.8,-4)));
assert(B.move(plan,0,p(-4,-6),p(-4,-5.4)));
assert(B.move(plan,0,p(-4,-7.4),p(-3,-7.4)));
assert.equal(B.pick(plan,0,p(-3,-5.4)).slot.kind,'window');
assert.equal(B.pick(plan,0,p(-6.8,-4)).slot.kind,'door');
assert.equal(B.draw(plan,0,[p(-6.8,-7),p(-6.8,-1)]),false);
assert(B.paint(plan,0,p(-5,-6),p(-5,-6),'4',true));
assert.equal(materialAt(room,p(-5,-6)),'tile');
assert.equal(materialAt(room,p(-2.5,-6)),'stone');
assert.equal(materialAt(room,p(-5,-3.6)),'stone');
assert(B.paint(plan,0,p(-5,-3.6),p(-1,-3),'6'));
assert.equal(materialAt(room,p(-3.4,-3.4)),'wood');
const flooring=level.tiles;
assert(B.erase(plan,0,p(-6.8,-4)));assert.equal(B.segments(plan).doors.length,0);
assert(B.erase(plan,0,p(-6.8,-4)));
assert.equal(level.tiles,flooring);assert(auditPlan(room).ok);
assert(B.draw(plan,0,[p(1,-6),p(1,1)]));
assert(B.draw(plan,0,[p(-1,-2),p(5,-2)]));
assert(B.erase(plan,0,p(4,-2)));
assert(!B.pick(plan,0,p(4,-2)));assert(B.pick(plan,0,p(0,-2)));
assert(B.pick(plan,0,p(1,-2)));assert.deepEqual(B.clean(plan),plan);
assert.equal(B.paint(plan,0,p(1,0),p(3,0),'.'),false);
assert(!B.clean({...plan,v:8}));
assert(!B.clean({...plan,decks:[level]}));
assert(!B.clean({...plan,decks:[level,{lines:[],tiles:'n'.repeat(B.count)}]}));
assert(!B.clean({...plan,stairs:{x:2.7,z:0,q:0}}).stairs);
assert(B.validStairs({x:0,z:-4.4,q:0}));assert(B.validStairs({x:0,z:.4,q:0}));
assert(!B.staircase(plan,p(-8,3),p(-7.8,3)));
const clear=blank();
assert(B.draw(clear.plan,0,[p(-6,-5),p(-2,-5),p(-2,-1),p(-6,-1),p(-6,-5)]));
assert.equal(clear.plan.decks[0].lines.length,4);
assert(!auditPlan(clear).connected);
assert(B.aperture(clear.plan,0,p(-2,-3),'door'));assert(auditPlan(clear).ok);

// Route through a true opening. Every destination after the climb carries
// its own storey, even when it is directly over the starting point.
const stairs=(q=0)=>{
  const l=blank(),s=p(0,-2);
  assert(B.staircase(l.plan,s,s,q));return l;
};
for(let q=0;q<4;q++){
  const layout=stairs(q);
  const steps=B.stairBox(layout.plan);
  assert.equal(B.holes(layout.plan).length,1);
  for(const k of ['x','z','w','d'])assert.equal(steps[k],B.holes(layout.plan)[0][k]);
  assert.equal(B.surface(layout.plan,p(0,-2,1)),undefined);
  assert.equal(H.reason(layout,fixture(125,'lamp',0,-2)),'stair');
  assert.equal(H.reason(layout,fixture(125,'lamp',0,-2,1)),'floor');
  const here=p(4,.5),there=p(4,.5,1);
  for(const radius of [.18,.25,.36]){
    const space=new H.Floor(layout,radius);
    assert(space.connected());assert(!space.clear(here,there));
    const route=space.route(here,there,.01),back=space.route(there,here,.01);
    for(const [path,deck] of [[route,1],[back,0]]){
      assert.equal(path.filter(x=>x.stair).length,1);
      const index=path.findIndex(x=>x.stair);
      assert.deepEqual(path[index-1],B.landing(layout.plan,1-deck));
      assert.deepEqual(path[index],{...B.landing(layout.plan,deck),stair:true});
      assert(path.slice(index).every(v=>H.deckOf(v)===deck));
    }
    assert.equal(reachable(space,here,there).deck,1);
  }
  const blocked=copy(layout),exit=B.landing(blocked.plan,1);
  assert(B.paint(blocked.plan,1,exit,exit,'.'));
  assert(!auditPlan(blocked).ok);
  assert(B.paint(layout.plan,1,p(-7,-5),p(-5,-3),'.'));
  assert.equal(H.reason(layout,fixture(127,'lamp',-6,-4,1)),'floor');
  assert(H.valid(layout,fixture(127,'lamp',-6,-4)));
  assert.equal(new H.Floor(layout,.36).connected(),true);
  assert(B.paint(layout.plan,1,p(-7,-5),p(-5,-3),'3'));
  assert.equal(materialAt(layout,p(-6,-4,1)),'tile');
  assert.equal(materialAt(layout,p(-6,-4)),'stone');
  assert.equal(materialAt(layout,{...p(0,-2),stair:true}),'wood');
  assert.deepEqual(H.clean(layout),layout);
}

const twin=stairs();
const bed=fixture(96,'bed',-5,-5,1),below=fixture(97,'bed',-5,-5);
twin.items.push(bed,below);
twin.nextId=H.nextId(twin);
assert.deepEqual(H.clean(twin),twin);
assert(H.valid(twin,bed)&&H.valid(twin,below));
assert(!H.valid(twin,{...bed,deck:0}));
assert(!H.valid(twin,{...bed,z:6}));
assert.equal(floorLift(twin,{...bed,y:3+H.catalog.bed.h},bed),-.004);
assert.equal(materialAt(twin,p(-5,-5,1),96),'fabric');
assert.equal(landing({...bed,type:'tree'},'climb','dog').length,0);
assert.equal(landing({...bed,type:'tree'},'climb','cat').length,3);
const actor={moves:{gait:{walkHz:.97,stride:1.7}},avatar:{dimensions:()=>({step:.166})}};
let frames=0;
for(const [index,breed] of catalog.breeds.entries()){
  const radius=.18+.18*index/(catalog.breeds.length-1);
  const walk=new Journey(twin,radius);
  const finish=()=>{
    let n=0,stair;
    while(walk.moving&&n++<3500){
      const before={...walk.at};
      walk.advance(actor,1/30);
      frames++;
      assert(Math.abs(walk.at.y-before.y)<.21);
      if(walk.at.stair&&walk.at.y>.83&&walk.at.y<2.13){
        assert(Math.abs(B.onFlight(twin.plan,walk.at).y-walk.at.y)<1e-6);
        stair=walk.contact();
      }
    }
    assert(n<3500);assert(stair?.stair);
    const restore=new Journey(twin,radius);
    restore.restore(stair,breed.species);
    assert.equal(restore.at.y,stair.y);
    assert(restore.moving);
    advanceAway(restore,actor,240);
    assert(!restore.at.stair&&restore.space.free(restore.at));
  };
  assert(walk.follow(null,bed,'rest',breed.species));
  finish();
  assert(walk.at.deck===1&&walk.at.y>3);
  assert.equal(walk.perch.id,bed.id);
  const pos=H.habits.cleanPosition({v:1,breed:breed.id,kind:twin.kind,savedAt:3,...walk.contact()},twin,breed.id);
  assert.equal(pos.perch.deck,1);assert.equal(pos.ground.deck,1);
  const resumed=new Journey(twin,radius);
  resumed.restore(pos,breed.species);
  assert.equal(resumed.perch.id,bed.id);
  resumed.setFloor(blank(),radius);
  assert(!resumed.at.deck&&!resumed.perch&&resumed.space.free(resumed.at));
  assert(walk.follow(null,below,'rest',breed.species));
  finish();
  assert.equal(walk.perch.id,below.id);assert(!walk.at.deck&&walk.at.y<1);
}

const after=copy(twin.plan);
delete after.stairs;
const packed=arrange(twin,after);
assert(!packed.items.some(f=>f.id===bed.id));
assert.equal(packed.stored[0].id,bed.id);
assert.deepEqual(H.clean(packed),packed);
const occupied=blank(),table=fixture(80,'table',-3,-2),vase=fixture(81,'teapot',-2.6,-2);
vase.on=table.id;vase.y=H.catalog.table.h;
occupied.items.push(table,vase);
occupied.nextId=H.nextId(occupied);
assert.deepEqual(H.clean(occupied),occupied);
const wall=copy(occupied.plan);
assert(B.draw(wall,0,[p(-3,-6),p(-3,1)]));
const stored=arrange(occupied,wall);
assert.deepEqual(stored.stored.map(f=>f.id),[80,81]);
assert.equal(stored.stored[1].on,80);
assert.deepEqual(H.clean(stored),stored);
assert.equal(occupied.stored.length,0);
assert.deepEqual(arrange(occupied,occupied.plan),occupied);

let saved,block=false;
const session=new local.LocalSession({write:d=>{if(block)return false;saved=copy(d);}});
assert(session.adopt({breed:'siamese'}));
assert(session.config.habitat.moveIn);
const house=selectHouse(session.config.habitat,'dog',false,true);
assert(session.furnish(house));
assert.equal(session.config.habitat.kind,'cat');
assert.equal(H.styleOf(session.config.habitat),'dog');
const sealed=copy(clear.plan);
assert(B.erase(sealed,0,p(-2,-3)));
assert(Homes.load({habitat:{...house,plan:sealed}},'siamese').habitat.moveIn);
assert(!session.furnish({...house,plan:sealed}));
assert(session.furnish({...house,sketch:sealed}));
const loaded=new local.LocalSession({data:saved});
assert.deepEqual(loaded.config.habitat.sketch,sealed);
assert.deepEqual(loaded.config.habitat.plan,house.plan);
assert(!loaded.config.habitat.moveIn);
assert(session.furnish({...twin,sketch:sealed}));
const settled=copy(session.config.habitat),garden=copy(session.config.garden);
block=true;
assert(!session.furnish(packed));
assert.deepEqual(session.config.habitat,settled);
assert.deepEqual(session.config.garden,garden);

const mats=materials();
const a=cottage(mats,twin),b=cottage(mats,packed,a);
assert.equal(a.grass,b.grass);assert.equal(a.mill,b.mill);assert.notEqual(a.shell,b.shell);
assert.equal(a.loft.position.y,3);assert(!b.loft);
assert(a.loft.rails.children.length&&a.loft.floor.children.length&&a.stairs.children.length);
for(const place of [a,b]){
  assert.equal(place.walls.length,place.partitions.length);
  assert(place.shell.group.children.some(g=>g.userData.closedFacade==='gate'));
  assert(place.shell.group.children.some(g=>g.userData.closedFacade==='windows'));
  place.base.traverse(node=>{
    if(node.geometry)for(const attr of Object.values(node.geometry.attributes)){
      assert(attr.array.every(Number.isFinite));
    }
  });
  release(place.base);
}
console.log('Blueprint: 2 owners and 3 move-in styles, drawn rooms, doors, paints, loft, 4 stair directions, storage and rollback, '+catalog.breeds.length+' pets and '+frames+' motion frames passed.');
