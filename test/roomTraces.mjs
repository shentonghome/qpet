import assert from 'node:assert/strict';
import catalog from '../shared/catalog.js';
import H from '../shared/habitat.js';
import traces from '../shared/traces.js';
import * as T from '../renderer/three.js';

globalThis.QPetHabitat=H;
const {PawTrail,RoomTraces}=await import('../mobile/traces.js');
const {materials,release}=await import('../mobile/craft.js');
const {makeFurniture}=await import('../mobile/furnishings.js');
const {makeStory,storyShot}=await import('../mobile/roomStories.js');

const layout=H.fresh();
const site=type=>layout.items.find(f=>f.type===type);
const mark=(type,n=1)=>({type,n,id:site(type).id});
assert.ok(!H.clean(layout).traces);
assert.equal(traces.clean(null,layout),undefined);
assert.equal(traces.clean(Object.create({siamese:{fur:[mark('bed')]}}),layout),undefined);
const corrupt={constructor:{fur:[mark('bed')]},tuxedo:{fur:[null,{},mark('basket'),mark('bed',0),mark('tree',5),
  mark('tree',2),mark('rug'),mark('sofa'),mark('bed')],toy:[mark('litter'),mark('bed',NaN)]},
  shiba:{scratch:[mark('tree')],fur:[mark('tree'),{...mark('bed'),type:'sofa'}],toy:[mark('table')]}};
assert.deepEqual(traces.clean(corrupt,layout),{tuxedo:{fur:[mark('tree',4),mark('rug'),mark('sofa')]}});
traces.note(layout,'__proto__',site('bed'),'lie');
traces.note(layout,'british',{...site('bed'),id:999},'lie');
assert.ok(!layout.traces);
H.noteVisit(layout,'british',site('sofa'),'lie');
assert.ok(!layout.traces.british.toy);
H.noteVisit(layout,'british',site('sofa'),'lie');
assert.deepEqual(layout.traces.british.toy,[mark('sofa')]);
assert.ok(traces.tidy(layout,'british'));
assert.ok(!layout.traces&&!traces.tidy(layout,'british'));
assert.equal(layout.likes.british.sofa,2);

const mats=materials(),parent=new T.Group();
const view={mats,day:{wet:true,snow:false},furniture:new Map(),camera:new T.PerspectiveCamera(40,.54),yaw:0};
for(const f of layout.items){
  const mesh=makeFurniture(mats,f);
  mesh.position.set(f.x,0,f.z);
  mesh.rotation.y=f.q*Math.PI/2;
  view.furniture.set(f.id,mesh);
}
const actor={phase:0,breed:'siamese',stroll:{walk:1},moves:{gait:{hindPhase:.21}},
  avatar:{dimensions:()=>({radius:.285,height:.61})},rig:{S:{dog:false}}};
const walk={at:{x:0,y:0,z:.3},heading:0};
const room=new RoomTraces(parent,mats);
const original=JSON.stringify(layout.items);
for(const {id,species} of catalog.breeds){
  for(const type of ['mat','bed','sofa','rug','tree','basket'])H.noteVisit(layout,id,site(type),'sit');
  const row=layout.traces[id];
  assert.equal(row.fur.length,3);
  assert.equal(!!row.scratch,species==='cat');
  assert.equal(row.toy.length,1);
  actor.breed=id;
  room.update(layout,actor,walk,.03,{},view);
  const {den,rows}=room.keepsakes;
  assert.equal(den.id,row.toy[0].id,id+' keeps its own comfort toy');
  assert.ok(rows.length<=5);
  const piece=den.group.userData.toy.children[0];
  assert.equal(piece.material,mats.china);
  assert.equal(piece.geometry.attributes.finish.count,piece.geometry.attributes.position.count);
  assert.ok(den.group.visible);
  const {spot,y}=den.group.userData;
  room.update(layout,actor,{at:{...spot,y},heading:0},.04,{},view);
  assert.ok(!den.group.visible,'avoid clipping a pet with its toy');
  const objects=rows.map(entry=>entry.group);
  layout.traces=structuredClone(layout.traces);
  room.update(layout,actor,walk,.03,{},view);
  assert.equal(room.keepsakes.den,den,'no rebuild for unchanged traces');
  assert.ok(room.keepsakes.rows.every((entry,i)=>entry.group===objects[i]));
}
assert.equal(JSON.stringify(layout.items),original);
const saved=H.clean(JSON.parse(JSON.stringify(layout)));
assert.deepEqual(saved.traces,layout.traces);
const other=saved.traces.british,likes=saved.likes,memories=saved.memories;
traces.tidy(saved,'siamese');
assert.ok(!saved.traces.siamese);
assert.equal(saved.traces.british,other);
assert.equal(saved.likes,likes);assert.equal(saved.memories,memories);
saved.items=saved.items.filter(f=>f.type!=='tree');
for(const row of Object.values(H.clean(saved).traces))assert.ok(!row.scratch);
room.dispose();assert.equal(parent.children.length,0);

// Rain and snow follow the rig's contact phase. No extra stamps from
// repeated frames, a high perch or the dry garden, and none persisted.
const trail=new PawTrail(parent);
const u=mats.china.uniforms;
u.contact.value.x=1;
function walkTo(z,count){
  for(let i=0;i<count;i++){
    actor.phase=(i*.103)%1;
    u.feet.value.forEach((v,paw)=>v.set(paw%2?.09:-.09,0,z-.047*i-(paw<2?.17:0)));
    trail.update(layout,actor,walk,.034,{},view);
  }
}
view.day.wet=false;walkTo(5,30);assert.ok(!trail.mesh);
view.day.wet=true;walkTo(2,22);assert.ok(!trail.mesh);
walk.perch=site('bench');walkTo(5,30);assert.ok(!trail.mesh);
walk.perch=null;walkTo(5,56);
assert.ok(trail.marks.some(m=>m.z>3.6)&&trail.marks.some(m=>m.z<3.6));
assert.ok(trail.marks.every(m=>Math.abs(m.x)===.09));
assert.equal(parent.children.length,1);
const count=trail.marks.length;
trail.update(layout,actor,walk,.016,{},view);
assert.equal(trail.marks.length,count);
trail.update(layout,actor,walk,25,{},view);
assert.ok(!trail.marks.length&&!trail.mesh.visible);
view.day.snow=true;actor.rig.S.dog=true;
walkTo(7,83);
assert.equal(trail.mesh.count,24);
assert.ok(trail.marks.every(m=>m.dog&&m.snow>0));
trail.update(layout,actor,walk,.01,{edit:true},view);
assert.ok(!trail.mesh.visible);
trail.reset();view.day.wet=false;view.day.snow=false;
view.snowDepth=2;view.snowFall=0;walkTo(8,24);
assert.ok(trail.marks.some(m=>m.snow>0));
trail.update(layout,actor,walk,25,{},view);
assert.ok(trail.mesh.visible);
view.snowFall=4;trail.update(layout,actor,walk,8,{},view);
assert.ok(!trail.mesh.visible);
view.snowDepth=0;view.snowFall=0;view.moisture=.52;walkTo(5,24);
assert.ok(trail.mesh.visible&&trail.marks.every(m=>!m.snow));
view.moisture=0;
trail.reset();view.moisture=.49;
const visitorNode=new T.Group();
const guest={node:visitorNode,walk:{at:{x:4,y:0,z:6},heading:0},
  actor:{stroll:{walk:.83},phase:0,moves:actor.moves,avatar:{dimensions:()=>({radius:.273})},
         rig:{S:{dog:false},legs:[0,1,2,3].map(()=>({foot:new T.Object3D()}))}}};
for(const {foot} of guest.actor.rig.legs)visitorNode.add(foot);
parent.add(visitorNode);
parent.position.set(2,1.2,-6);parent.scale.setScalar(5.1);
view.company={others:[guest]};
for(let i=0;i<29;i++){
  guest.actor.phase=(i*.113)%1;
  visitorNode.position.set(4,0,6-.08*i);
  walkTo(1,1);
}
assert.ok(trail.marks.length>3&&trail.marks.every(m=>!m.dog&&Math.abs(m.x-4)<.0001));
assert.equal(trail.wet,0);
assert.ok(trail.visitors.get(guest).wet>0);
assert.equal(parent.children.length,2,'all prints share one draw');
visitorNode.removeFromParent();delete view.company;
parent.position.set(0,0,0);parent.scale.setScalar(1);view.moisture=0;
trail.dispose();assert.equal(parent.children.length,0);

for(const [id,type,duration,breed] of [
  ['sill','table',12.6,'siamese'],['firefly','tree',9.6,'devon'],['teddy','nest',12.8,'bichon'],
  ['blanket','bed',16,'ragdoll'],['roundup','basket',8.8,'collie']
]){
  const f=site(type),story={id,subject:f.id,duration,elapsed:0};
  actor.breed=breed;actor.rig.S.dog=catalog.byId[breed].species==='dog';
  walk.at={x:f.x,y:H.catalog[f.type].h,z:f.z};walk.heading=id==='sill'?-Math.PI/2:f.q*Math.PI/2;
  u.home.value.copy(walk.at);
  const scene=makeStory(id,parent,mats,layout,actor,walk,f.id);
  assert.equal(parent.children.length,1);
  for(const elapsed of [0,1.3,2.83,5,7,duration-.12]){
    story.elapsed=elapsed;scene.update(story,actor,walk,view);
    parent.updateMatrixWorld(true);
    parent.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),id+' finite transforms'));
    const args=[actor,walk,{},new T.Vector3(),4,0,.5,view];
    assert.ok(storyShot(story,...args).distance>0);
    args[2]={orbitYaw:.36};
    assert.ok(!storyShot(story,...args),'viewer input has priority over '+id);
    if(id==='sill'&&elapsed===1.3)assert.ok(!scene.shoo(()=>true));
    if(id==='sill'&&elapsed===2.83){
      assert.ok(!scene.shoo(()=>false));
      assert.ok(scene.shoo(()=>true));
      assert.ok(!scene.shoo(()=>true));
      story.shooAt=elapsed;
    }
  }
  scene.dispose();assert.equal(parent.children.length,0);
}

// Check the real bird against all four building elevations. The inward
// normal and opening width are shared with the actual window trim.
const point=new T.Vector3();
const openings=[...new Map(H.windows.map(s=>[s.nx+','+s.nz,s])).values()];
assert.equal(openings.length,4);
for(const sill of openings)for(const shooAt of [3.11,6.6,8.4]){
  const scene=makeStory('sill',parent,mats,layout,actor,walk,site('table').id);
  const bird=parent.children[0].children[0];
  for(const start of [1.215,shooAt]){
    for(let frame=0;frame<60;frame++){
      const elapsed=start+frame/60;
      scene.update({elapsed,shooAt,sill});
      parent.updateMatrixWorld(true);
      bird.traverse(o=>{
        if(!o.isMesh)return;
        const vertices=o.geometry.attributes.position;
        for(let i=0;i<vertices.count;i++){
          const {x,y,z}=point.fromBufferAttribute(vertices,i).applyMatrix4(o.matrixWorld);
          const normal=(x-sill.x)*sill.nx+(z-sill.z)*sill.nz+.15;
          const side=Math.abs((z-sill.z)*sill.nx-(x-sill.x)*sill.nz);
          if(normal>=-.135&&normal<=.227&&y<sill.y-.0005||
             Math.abs(normal)<.08&&(side<.0265||Math.abs(y-1.702)<.0245)||
             Math.abs(normal)<.06&&Math.abs(side-sill.w*.242)<.0175)
            assert.fail('dove crossed window trim '+JSON.stringify({elapsed,normal,side,y,sill}));
        }
      });
    }
  }
  scene.dispose();
}
for(const id of ['meadow','fetch','cache']){
  const story={id,elapsed:3.7,duration:8.5};
  const shot=storyShot(story,actor,walk,{},new T.Vector3(),4,0,.5,view);
  assert.ok(shot.distance>0&&Math.abs(shot.azimuth-walk.heading)>1.17);
}
for(const mesh of view.furniture.values())release(mesh);
for(const material of Object.values(mats))material.dispose();
console.log('Room traces: bounded saves, individual toys, wet paws, eight scenes and window clearance passed.');
