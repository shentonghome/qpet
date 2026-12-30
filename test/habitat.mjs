import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import core from '../shared/petCore.js';
import local from '../shared/localSession.js';
const {LocalSession}=local;
import archive from '../shared/archive.js';
import platform from '../shared/platform.js';
import river from '../shared/angling.js';
import {Box3} from '../renderer/three.js';

globalThis.QPetHabitat=H;
const {Journey}=await import('../mobile/journey.js');
const {materials,release}=await import('../mobile/craft.js');
const {makeFurniture}=await import('../mobile/furnishings.js');
const {Riverside}=await import('../mobile/riverside.js');
const {cottage,blocks}=await import('../mobile/cottage.js');
const {stagePixelRatio}=await import('../renderer/framing.js');
const layout=H.clean(H.fresh());
assert.equal(layout.items.length,36);
assert.equal(layout.items.filter(f=>f.type==='tv'&&f.y>1).length,1);
assert.equal(layout.items.filter(f=>f.type==='clock'&&f.y>1).length,1);
assert(!layout.items.some(H.looseToy));
assert.equal(layout.items.filter(f=>f.type==='basket').length,2);
assert(layout.items.some(f=>f.type==='basket')&&layout.items.some(f=>f.type==='birdBowl'));
assert.equal(H.rooms.length,6);
assert.deepEqual(H.clean(layout),layout);
const initial={x:0,z:.4};
const bed=layout.items.find(i=>i.type==='bed');
const blank={version:1,walls:0,floor:0,likes:{},items:[]};
assert(!H.valid(layout,{...bed,id:444}));
assert(!H.valid(layout,{...bed,x:8}));
assert(!H.valid(layout,{...bed,x:0,z:3.6}));
const invalid={...layout,items:[...layout.items,null,{},bed,{type:'constructor',x:2,z:1,id:523}],
  likes:{constructor:{bed:12},siamese:{aquarium:6,bed:100000,fridge:-1,bad:77}}};
assert.deepEqual(H.clean(invalid).likes,{siamese:{aquarium:6,bed:0,fridge:0}});
assert.equal(H.clean(invalid).items.length,layout.items.length);
for(const r of [.18,.23,.26,.3,.31,.36]){
  const floor=new H.Floor(layout,r);
  assert(floor.connected());
  assert(!floor.free(bed));
  assert(floor.free({x:0,z:9}),'the garden now extends beyond the former fence');
  assert(!floor.free({x:0,z:H.bounds.f+.2}));
  assert(!floor.route(initial,{x:Infinity,z:NaN}));
  for(const plot of H.plots){
    const path=floor.route(initial,plot,1.36);
    assert(path&&H.gap(path.at(-1),plot)<Math.max(plot.w,plot.d)*.5+r+.2,'reachable outside each planting bed to within a grid step');
  }
  for(const room of H.rooms){
    const path=floor.route(initial,{x:room.focus[0],z:room.focus[1]},.8);
    assert(path,room.id+' '+r);
    for(let i=0;i<path.length;i++)assert(floor.clear(path[i-1]||initial,path[i]));
  }
  for(const item of layout.items)assert(floor.approach(initial,item),item.type+' '+r);
}
const blocksDoor={...blank,items:[{...bed,type:'sofa',x:0,z:3.62}]};
assert(!new H.Floor(blocksDoor,.36).connected());
assert(blocks({x:0,z:1,w:3,d:.2},1,{x:0,y:1,z:2},{x:0,y:.4,z:0}));
assert(!blocks({x:0,z:1,w:3,d:.2},1,{x:0,y:10,z:2},{x:0,y:.4,z:0}));
const mats=materials(),scene=cottage(mats,layout);
let meshes=0;
function geometry(node){
  node.traverse(o=>{
    if(!o.geometry)return;
    meshes++;
    for(const attr of Object.values(o.geometry.attributes))assert(attr.array.every(Number.isFinite));
    assert(o.geometry.boundingSphere?.radius>0);
    assert(o.geometry.index.array.every(n=>n<o.geometry.attributes.position.count));
  });
  release(node);
}
geometry(scene.base);
for(const [i,type] of Object.keys(H.catalog).entries()){
  const piece=makeFurniture(mats,{type,id:i+1,x:0,z:0,q:i%4,color:i%6});
  if(type==='aquarium'){
    // Furniture can be drawn before garden data arrives, and after release.
    const fish=piece.children.filter(o=>o.userData.effect==='fish');
    assert(fish.length&&fish.every(o=>!o.children.length));
    const view=Object.assign(Object.create(Riverside.prototype),{api:river});
    const show=tank=>view.aquarium({mats,fish,crops:{info:{river:{tank}}}});
    const whale={uid:1,id:'orca',seed:8,cm:river.fish('orca').max};
    show([whale]);
    assert.equal(fish.filter(o=>o.specimen).length,1);
    const box=new Box3().setFromObject(fish.find(o=>o.specimen));
    assert(!box.isEmpty()&&Math.max(Math.abs(box.min.x),Math.abs(box.max.x))<H.catalog.aquarium.w/2,
      'a large catch fits inside the small room tank');
    show([]);
    assert(fish.every(o=>!o.children.length));
  }
  if(H.catalog[type].use==='ball'){
    const skin=piece.getObjectByName('rolling');
    assert.equal(skin.position.y,H.catalog[type].h/2);
    assert.equal(skin.children.length,1,'windings are batched');
    assert.ok(piece.children.some(c=>c.material===mats.ink),'shadow stays on the floor');
  }
  geometry(piece);
}
mats.ink.dispose();mats.china.dispose();mats.glass.dispose();mats.fire.dispose();

let count=0,frames=0;
for(const [i,breed] of core.BREEDS.entries()){
  const s=core.createState(breed.id);
  const dog=breed.species==='dog';
  const choices=H.choices(layout,s.pet,initial,Object.keys(H.catalog).length);
  assert.deepEqual(H.choices(layout,s.pet,initial),choices.slice(0,12));
  assert.equal(choices.some(f=>f.type==='litter'),!dog);
  assert.equal(choices.find(f=>f.type==='fridge').use,dog?'sniff':'high');
  assert.equal(choices.find(f=>f.type==='tree').use,dog?'sniff':'climb');
  assert.equal(new Set(choices.map(f=>f.type)).size,choices.length);
  for(const n of [.0001,.02,.42,.84,.999]){
    const obj=H.choose(layout,s,initial,bed.id,()=>n);
    assert(obj&&obj.id!==bed.id&&H.affordance(obj,s.pet));
  }
  const interested={...s,stats:{...s.stats,energy:75,fullness:40}};
  for(const kind of ['plant','waterPlants','harvest','cook','craft']){
    const owner={kind,slot:i%4};
    const idea=H.investigate(layout,interested,owner,initial,()=>0);
    if(kind==='cook'||kind==='craft')assert(idea?.item&&H.affordance(idea.item,s.pet));
    else{
      assert(H.plots.includes(idea.plot)&&['sniff','look'].includes(idea.gesture));
      assert(new H.Floor(layout,.36).route(initial,idea.plot,1.36));
    }
    for(const change of [{sick:true},{sleeping:true},{preferences:{quiet:true}}])
      assert.equal(H.investigate(layout,{...interested,...change},owner,initial,()=>0),null);
    assert.equal(H.investigate(layout,interested,owner,initial,()=>.9999),null);
  }
  const journey=new Journey(layout,.23+.01*(i%14));
  const actor={moves:{gait:{walkHz:.97,stride:1.7}},avatar:{dimensions:()=>({step:.166})}};
  // Sequential trips cause every visit to exercise leaving the last perch.
  for(const item of layout.items){
    const use=H.affordance(item,s.pet);
    if(!use)continue;
    const record=[];
    assert(journey.follow(null,item,use,breed.species,()=>record.push('done')),breed.id+' '+item.type);
    let n=0;
    while(journey.moving){
      const before={...journey.at},mode=journey.sequence[0].mode;
      actor.stroll=null;
      journey.advance(actor,1/30,code=>record.push(code));
      assert(Number.isFinite(journey.at.y)&&journey.at.y>=0);
      assert(H.gap(before,journey.at)<.25);
      if(mode==='walk')assert(journey.space.free(journey.at),JSON.stringify({at:journey.at,before,breed:breed.id,item,mode,step:journey.sequence[0]}));
      if(actor.stroll)assert(Object.values(actor.stroll).every(Number.isFinite));
      assert(++n<1600,breed.id+' '+item.type);
    }
    if(use==='climb')assert(record.includes('scratch')&&record.filter(k=>k==='land').length>=3);
    if(dog&&item.type==='fridge')assert.equal(journey.at.y,0);
    if(use==='high')assert.equal(journey.at.y,H.catalog.fridge.h);
    assert.equal(record.at(-1),'done');
    frames+=n;count++;
  }
}
// A stroke, meal or nap must not finish an obsolete trip. Interrupt
// every portion of a descent and a three-level climb, then route back down.
const testActor={moves:{gait:{walkHz:.97,stride:1.7}},avatar:{dimensions:()=>({step:.166})}};
const toItem=(j,type,done)=>{
  const f=layout.items.find(i=>i.type===type);
  assert(j.follow(null,f,H.affordance(f,{breed:'siamese'}),'cat',done));
};
const drive=(j,n=1000,cb=()=>{})=>{
  for(let i=0;i<n&&j.moving;i++)j.advance(testActor,.05,cb);
};
let interrupted=0;
for(const [start,goal] of [['fridge','tree'],['tree','sofa'],['sofa','fridge']]){
  for(let i=0;i<460;i+=3){
    const j=new Journey(layout,.32);
    toItem(j,start);drive(j);assert(j.perch);
    let triggered=false;
    toItem(j,goal,()=>{triggered=true;});drive(j,i);
    if(!j.moving)break;
    const inFlight=j.sequence[0].launched;
    const before={...j.at};
    j.interrupt();let landed=0;
    drive(j,36,code=>{assert.equal(code,'land');landed++;});
    assert(!j.moving&&!triggered&&landed<=1);
    if(!inFlight)assert.deepEqual(j.at,before);
    if(j.at.y>.01)assert(j.perch?.back.length&&j.space.free(j.ground));
    else assert(j.space.free(j.at));
    assert(j.follow(initial,null,null,'cat'));
    drive(j);
    assert(!j.moving&&!j.perch&&j.at.y===0);
    interrupted++;
  }
}
assert(interrupted>100);
let written,unwritable=false;
const session=new LocalSession({write:d=>{if(unwritable)return false;written=JSON.stringify(d);}});
assert(session.adopt({breed:'siamese'}));
const legacy=JSON.parse(written);
delete legacy.config.habitat;delete legacy.config.littleWorld;delete legacy.config.floatBedding;
const upgraded=new LocalSession({data:legacy});
assert.equal(upgraded.config.littleWorld,false);
assert.equal(upgraded.config.bedding,'auto');
assert.equal(upgraded.config.floatBedding,'off');
assert.equal(upgraded.config.habitat.items.length,layout.items.length);
session.saveConfig({littleWorld:true,bedding:'off',floatBedding:'always',experience:{quality:'fine'}});
assert.equal(platform.preferences({quality:'bad'}).quality,'fine');
for(const touch of [true,false]){
  const values=['battery','auto','fine'].map(q=>stagePixelRatio(412,891,3,touch,q));
  assert(values[0]<values[1]&&values[1]<values[2]);
}
const edited=H.clean(layout);edited.floor=3;edited.walls=4;edited.items.pop();
assert(session.furnish(edited));
assert(!session.furnish(blocksDoor));
const item=edited.items[0];
assert(session.visitPlace(item.id,'sit',3));
assert.equal(session.config.habitat.likes.siamese.hearth,1);
assert(!session.visitPlace(987623,'sit',3));
unwritable=true;
assert(!session.furnish(blank));
assert.equal(session.config.habitat.items.length,edited.items.length);
for(const data of [JSON.parse(written),await archive.unpack(await archive.pack(JSON.parse(written)))]){
  const restored=new LocalSession({data});
  assert.equal(restored.config.littleWorld,true);
  assert.equal(restored.config.bedding,'off');
  assert.equal(restored.config.floatBedding,'always');
  assert.equal(restored.config.experience.quality,'fine');
  assert.equal(restored.config.habitat.floor,3);
  assert.equal(restored.config.habitat.walls,4);
  assert.equal(restored.config.habitat.likes.siamese.hearth,1);
  assert.equal(restored.config.habitat.items.length,edited.items.length);
}
console.log('Habitat: %d meshes, %d successive trips, %d movement frames, independent modes, clearance, saves and backup passed.',meshes,count,frames);
