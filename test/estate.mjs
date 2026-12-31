import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import Homes from '../shared/homes.js';
globalThis.QPetHabitat=H;
const {estateDistance}=await import('../mobile/homeView.js');
const {blocks}=await import('../mobile/cottage.js');
const {points,clusters}=await import('../mobile/atlas.js');
const {CompanyWalk}=await import('../mobile/companyWalk.js');
const {materialAt}=await import('../mobile/footfalls.js');
const start={x:0,z:.4};
const item=(type,id,x,z,q=0)=>({id,type,x,z,q,color:id%6});
const blank=()=>({version:1,walls:0,floor:0,items:[],stored:[],likes:{}});
const {l,r,b,f}=H.bounds;
assert.ok((r-l)*(f-b)>=2*12*12.8);
assert.ok(H.capacity>=128&&Object.keys(H.catalog).length>=42);
assert.equal(H.plots.length,26);
assert.equal((f-3.6)/7.2,2.5);
assert.ok(H.windows.length>=12);
for(const w of H.windows){
  assert.equal(H.roomAt(w.x,w.z).id,w.room);
  assert.ok(w.y>1&&w.y<1.2&&Math.hypot(w.nx,w.nz)===1);
}
for(let i=0;i<4;i++){
  assert.equal(H.plots[i].x,3.42+i%2*1.43);assert.equal(H.plots[i].z,5.89+Math.floor(i/2)*1.08);
}
// Real 0.11.1 positions closest to the former walls and the first beds.
const old={version:1,items:[item('bed',8,-4.3,-3.25),item('fridge',12,5.25,-3.7),
  item('dish',14,5.4,-1.05,3),item('table',22,-4.95,1.6),item('books',18,5.6,1.6,3),
  item('bench',25,4.85,4.15),item('flower',26,2.15,4.15),item('flower',31,-1.8,7.85,2)],
  floor:0,walls:3,likes:{siamese:{bench:6}}};
const unchanged=structuredClone(old);
for(const kind of ['cat','dog']){
  const rebuilt=H.clean(old,kind);
  assert.equal(rebuilt.kind,kind);assert.deepEqual(rebuilt.items.slice(0,old.items.length),old.items);
  const extras=rebuilt.items.slice(old.items.length);
  assert.deepEqual(extras.map(f=>f.type),kind==='dog'?['waterBowl','windowseat','basket','kennel']:['waterBowl','windowseat']);
  for(const f of extras){
    const b=H.box(f);
    assert.ok(Math.abs(f.x)-b.w/2>6||f.z+b.d/2< -4.4||f.z-b.d/2>8.4);
  }
  assert.deepEqual(H.clean(rebuilt),rebuilt);
  assert.deepEqual(rebuilt.likes,old.likes);assert.deepEqual(old,unchanged);
}
const estate=H.fresh(),dog=H.fresh('dog');
// A side terrace remains outdoors even behind the old front-door line.
// The same space must work for the guest entrance, paws, toys and weather.
for(const home of [estate,dog]){
  const pins=points(home,{x:0,z:22},{});
  assert.deepEqual(pins.filter(p=>p.group).map(p=>p.group),['crop','flower','fiber']);
  for(const p of pins){p.left=195+p.x*5;p.top=380+p.z*6;}
  const map=clusters(pins,390,844,{top:102,bottom:48,left:43,right:43});
  assert.equal(map.filter(g=>g.key.startsWith('plot')).length,H.gardenBeds.length);
  for(const a of map)for(const b of map)if(a!==b)
    assert.ok(Math.abs(a.x-b.x)>=56||Math.abs(a.y-b.y)>=44,'distinct reachable pins');
  for(const radius of [.22,.31,.36]){
    const floor=new H.Floor(home,radius);
    for(const x of [-27,-17,-12,11,17,25]){
      const at={x,z:1.5};
      assert.equal(H.roomAt(x,at.z).id,'garden');
      assert.equal(materialAt(home,at),'grass');
      assert.equal(H.valid(home,item('birdBowl',142,x,at.z)),true);
      assert(!floor.free({...at,deck:1}));
      assert(H.comfort(home,at,{breed:'siamese'},{rainRate:1}).damp);
      let prev=start;
      for(const next of floor.route(start,at,0)){assert.ok(floor.clear(prev,next));prev=next;}
      assert.ok(H.gap(prev,at)<.001);
      const group=new CompanyWalk({walk:{at,space:floor,sequence:[]}});
      const gate=group.gate({walk:{space:floor,at:start,sequence:[]}});
      assert.ok(gate&&floor.free(gate)&&Math.abs(gate.x-x)<7);
      assert.equal(gate.z,H.gardenPath(gate.x));
    }
    for(const rock of H.outcrops)assert(!floor.free(rock));
    for(const [a,b,back] of H.terraces)assert(!floor.free({x:(a+b)/2,z:back-.3}));
  }
}
// A serialized 0.11.1 home. Keep the fixture independent of both current
// starter arrays, so changes to new homes cannot change the old input.
const furniture111=[
  'hearth plant sofa tree rug wool lamp bed nest mat lamp fridge pantry dish water mat',
  'desk books box round aquarium table litter plant bench flower tent cushion bath ball flower flower mirror'
].join(' ').split(' ');
const places111=[
  [-.15,-4],[-1.55,-3.9],[-1.65,-.15,1],[1.55,-3.5,0,2],[0,.15,0,1],[.9,.95,0,1],[1.85,-.45,0,1],
  [-4.3,-3.25,0,4],[-5.2,-1.15,0,1],[-3.7,-1.65,0,4],[-2.95,-3.9],[5.25,-3.7,0,2],[3.55,-3.85],
  [5.4,-1.05,3],[4.5,-.9,0,2],[3.7,-2.45],[4.15,.25,0,5],[5.6,1.6,3,2],[4.55,2.75],[4,1.55,0,2],
  [-4.15,.1,0,3],[-4.95,1.6],[-3.4,2.95],[-5.4,5.9,1,3],[4.85,4.15],[2.15,4.15,0,1],[-3.95,4.75,0,1],
  [-2.25,4.65,0,1],[-4.25,7.15],[1.4,6.45,0,2],[-1.8,7.85,2,1],[-.25,7.95,2,2],[1.9,2.8,3,5]
];
const legacy111={version:1,walls:0,floor:0,likes:{siamese:{bed:5},husky:{rug:3}},
  items:places111.map(([x,z,q=0,color=0],i)=>({id:i+1,type:furniture111[i],x,z,q,color})),
  memories:{husky:{places:[{id:15,type:'water',n:4},{id:4,type:'tree',n:1}],recent:[15,4]}},
  traces:{siamese:{fur:[{id:8,type:'bed',n:2}]}}};
const then=1780800000000,plant={id:'daisy',start:then-30000,end:then+570000,watered:true};
const garden111={version:1,plots:[{},plant,{},{}],stock:{wreath:1,hammock:1,cotton:4},previous:{siamese:'flower'}};
const outside=f=>Math.abs(f.x)>6||f.z< -4.4||f.z>8.4;
for(const [breed,other,kind] of [['siamese','husky','cat'],['husky','siamese','dog']]){
  const source={habitat:structuredClone(legacy111),garden:structuredClone(garden111)};
  const before=structuredClone(source),data=Homes.load(source,breed,then),home=data.habitat;
  const starter=H.fresh(kind),withoutId=({id,...f})=>f;
  assert.deepEqual(source,before);
  const furniture=f=>f.type!=='basket'&&!H.looseToy(f);
  assert.deepEqual(home.items.filter(furniture).map(withoutId),starter.items.filter(furniture).map(withoutId));
  assert(home.items.some(f=>f.type==='basket'));
  assert(!home.items.some(H.looseToy));
  for(const toy of legacy111.items.filter(H.looseToy)){
    const packed=home.stored.find(f=>f.id===toy.id);
    assert.equal(packed?.type,toy.type);
    assert.equal(packed.color,toy.color);
  }
  assert.equal(home.walls,starter.walls);assert.equal(home.floor,starter.floor);
  assert.equal(home.stored.length,kind==='dog'?11:3);
  assert.ok(home.items.filter(outside).length>=12);
  const all=[...home.items,...home.stored];
  assert.equal(new Set(all.map(f=>f.id)).size,all.length);
  for(const f of legacy111.items)assert.equal(all.find(t=>t.id===f.id)?.type,f.type);
  assert.equal(H.nextId(home),Math.max(...all.map(f=>f.id))+1);
  assert.deepEqual(home.likes,legacy111.likes);assert.deepEqual(home.traces,legacy111.traces);
  assert.deepEqual(home.memories.husky.recent,kind==='dog'?[15]:[15,4]);
  assert.equal(home.items.find(f=>f.id===15).type,'water');
  assert.equal(home.items.find(f=>f.id===14).type,'dish');
  assert.equal(data.garden.previous.siamese,'flower');
  for(const [id,n] of Object.entries(garden111.stock))assert.equal(data.garden.stock[id],n);
  assert.equal(data.garden.homes[kind].plots[1].id,plant.id);
  assert.equal(data.garden.homes[kind].plots[1].end,plant.end);
  assert.deepEqual(H.clean(home),home);
  assert.ok(Homes.select(data,other));assert.ok(Homes.select(data,breed));
  assert.deepEqual(Homes.load(JSON.parse(JSON.stringify(data)),breed,then),data);
  for(const customize of [h=>h.items[0].x=-.1,h=>h.items[2].color=2,h=>h.items[4].q=2,
    h=>h.walls=2,h=>h.floor=3,h=>h.items.splice(13,2),h=>h.items.pop()]){
    const original=structuredClone(legacy111);
    customize(original);
    const changed=H.clean(original,kind),extras=changed.items.slice(original.items.length);
    assert.deepEqual(changed.items.slice(0,original.items.length),original.items);
    assert.equal(changed.floor,original.floor);assert.equal(changed.walls,original.walls);
    assert(extras.every(f=>outside(f)&&f.id>33));
    assert.equal(changed.items.filter(f=>f.type==='dish').length,1);
    assert.equal(changed.items.filter(f=>['water','waterBowl'].includes(f.type)).length,1);
    assert.equal(changed.items.filter(f=>f.type==='kennel').length,Number(kind==='dog'));
    assert.equal(changed.items.filter(f=>f.type==='basket').length,Number(kind==='dog'));
    assert(changed.items.some(f=>H.habits.scene('siamese',f)==='sill'));
    const floor=new H.Floor(changed,.36);
    assert(floor.connected()&&changed.items.every(f=>floor.approach(start,f)));
    assert.deepEqual(H.clean(changed),changed);
    changed.items.splice(original.items.length);
    assert.deepEqual(H.clean(changed),changed,'player removal of an extra must persist');
  }
  const withStorage=H.clean({...legacy111,stored:[item('hammock',87,-2,6)]},kind);
  assert.deepEqual(withStorage.items,legacy111.items);assert.equal(withStorage.stored[0].id,87);
  assert.deepEqual(H.clean(withStorage),withStorage);
  assert.deepEqual(H.clean({version:1,items:[]},kind).items,[]);
}
assert.ok(estate.items.some(v=>v.type==='litter')&&estate.items.some(v=>v.type==='tree'));
assert.ok(dog.items.some(v=>v.type==='kennel')&&dog.items.some(v=>v.type==='basket')&&!dog.items.some(v=>v.type==='litter'));
assert.notEqual(estate.walls,dog.walls);assert.notEqual(estate.floor,dog.floor);
let trips=0;
for(const layout of [estate,dog]){
  assert.deepEqual(H.clean(layout).items,layout.items);
  for(const radius of [.18,.22,.25,.29,.31,.36]){
    const floor=new H.Floor(layout,radius);
    assert.ok(floor.connected());
    for(const entry of [...layout.items,...H.doors]){
      const path=entry.id?floor.approach(start,entry):floor.route(start,entry,.06);
      assert.ok(path,layout.kind+' '+radius+' '+entry.type);
      let p=start;
      for(const next of path){assert.ok(floor.clear(p,next));p=next;}
      if(['water','waterBowl','dish'].includes(entry.type)){
        assert.ok(p.face&&H.gap(p,p.face)>.45&&H.gap(p,p.face)<.68);
      }
      trips++;
    }
  }
}
const people=new H.Floor(blank(),.25,[{x:0,z:2,w:.62,d:.62}]);
assert.equal(people.clear(start,{x:0,z:3}),false);
const around=people.route(start,{x:0,z:3});
assert.ok(around?.length>1&&around.every((v,i)=>people.clear(around[i-1]||start,v)));
// Rotating two thin pieces must not block empty corners of their AABBs.
for(let i=0;i<360;i++){
  const q=i/90,bench=item('bench',1,0,-2,q),room=blank();
  room.items.push(bench);
  const second={...bench,id:2,...H.local(bench,0,.91)};
  assert.ok(H.valid(room,second));
  assert.ok(!H.valid(room,{...second,...H.local(bench,0,.77)}));
  assert.equal(H.degrees(H.quarter(q-8)),i);
  assert.equal(H.degrees(H.clean(room).items[0].q),i);
  const route=new H.Floor(room,.24);
  const point=(x,z)=>H.local(bench,x,z);
  assert.ok(route.clear(point(-1.5,.656),point(1.5,.656)),i+' free');
  assert.ok(!route.clear(point(-1.5,.649),point(1.5,.649)),i+' blocked');
  assert.ok(H.edge(bench,point(.799,.342))>0&&H.edge(bench,point(.831,.07))<0);
}
// Attached objects keep a stable local pose across rotations and saves.
for(const host of ['table','desk','windowseat']){
  let data=blank();
  data.items.push(item(host,1,0,-2));
  const pot=H.project(data,item('flowerpot',2,host==='table'?.4:.61,-1.95));
  assert.equal(pot.on,1);assert.equal(pot.y,H.catalog[host].h);
  data.items.unshift(pot);
  assert.deepEqual(H.clean(data).items,data.items);
  for(let i=1;i<=360;i++){
    const owner=data.items.find(o=>o.id===1);
    data.items=H.moveParts(data,{...owner,q:H.quarter(i/90)});
    data=H.clean(data);
    assert.equal(data.items.length,2,i+' '+host);
    assert.ok(data.items.every(o=>H.valid(data,o)));
  }
  assert.ok(H.gap(data.items[1],pot)<.0001);
  data.stored=data.items;data.items=[];
  assert.equal(H.clean(data).stored[1].on,1);
  data.stored.reverse();assert.equal(H.clean(data).stored[0].on,1);
  data.stored.pop();assert.ok(!H.clean(data).stored[0].on);
}
for(const type of ['clock','print','shelf']){
  const fixture=item(type,12,-3,-.5),room=blank();
  assert.ok(!H.valid(room,fixture));
  const slots=H.wallSpots(fixture,H.rooms[1]).filter(f=>H.valid(room,f));
  assert.ok(slots.length,type);
  room.items.push(slots[0]);
  assert.deepEqual(H.clean(room).items,room.items);
}
const full=blank();
for(let i=0;i<H.capacity;i++){
  full.items.push(item('wool',i+1,-8+(.415*(i%11)),-7.17+.411*Math.floor(i/11)));
  full.stored.push(item('flowerpot',i+401,0,0));
}
full.nextId=900;
const packed=H.clean(full);
assert.equal(packed.items.length,H.capacity);assert.equal(packed.stored.length,H.capacity);
assert.equal(H.nextId(packed),900);
assert.deepEqual(H.clean(packed),packed);
const corrupt={...packed,stored:[{...packed.stored[0],id:1},{type:'constructor',id:8},null]};
assert.equal(H.clean(corrupt).stored.length,0);
// Bottom plinth corners and chimney cap on tall and wide displays.
let angles=0;
for(const aspect of [.389,.462,.75,1,1.37,2.1])for(const roof of [0,.5,1])
for(const pitch of [.287,.631,1.014,1.33])for(let i=0;i<24;i++){
  const yaw=2*Math.PI*i/24,angle=24;
  const dist=estateDistance(aspect,angle,yaw,pitch,roof);
  const c=Math.cos(yaw),s=Math.sin(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
  const h=Math.tan(angle*Math.PI/360);
  for(const x of [-10.84,10.84])for(const z of [-18.78,18.78])for(const y of [-1.53,2.81+3.85*roof]){
    const front=x*s+z*c,up=y-1.28-roof*.47,depth=dist-front*cp-up*sp;
    assert.ok(depth>0&&Math.abs(x*c-z*s)<depth*h*aspect&&Math.abs(up*cp-front*sp)<depth*h);
  }
  angles++;
}
const eye={x:1.94,y:1.27,z:6.3},wall=H.walls.find(w=>w.outer&&w.z===3.6&&w.x>0);
assert.equal(blocks(wall,2.84,eye,{x:-1.72,y:.33,z:1}),false);
assert.equal(blocks(wall,2.84,eye,{x:1.64,y:.33,z:1}),true);
console.log('Estate: '+trips+' routes, 360 support angles, two dwellings, storage and '+angles+' camera projections passed.');
