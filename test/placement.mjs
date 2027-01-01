// Exercise real placement and building actions without a renderer or browser.
import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import locale from '../shared/locale.js';
globalThis.window={QPetHabitat:H,QPetLocale:locale,qpetI18n:{t:x=>x}};
globalThis.QPetHabitat=H;globalThis.QPetLocale=locale;
const {Decorate}=await import('../mobile/decorate.js');
const {edgeSpeed}=await import('../mobile/blueprintInput.js');
const {wallHit,targetWall,requestWall,flipWall,slideOnWall,wallFrame,alignMount,carryMounts,wallRuns,supportedBy}=await import('../mobile/wallMount.js');
const {sheets,tile}=await import('../mobile/furnitureTiles.js');
const {selectHouse,arrange}=await import('../mobile/blueprintDraft.js');
const B=H.blueprint;
const area={left:17,right:341,top:68,bottom:517};
assert.deepEqual(edgeSpeed(200,275,area),{x:0,z:0});
assert.deepEqual(edgeSpeed(15,270,area),{x:0,z:0});
assert.deepEqual(edgeSpeed(220,541,area),{x:0,z:0});
assert(edgeSpeed(18,270,area).x<edgeSpeed(34,270,area).x);
assert(edgeSpeed(338,270,area).x>edgeSpeed(326,270,area).x);
assert(edgeSpeed(39,70,area).z<0&&edgeSpeed(138,509,area).z>0);

const draft=selectHouse(H.fresh('cat'),'cat',true,true);
const table={id:120,type:'table',x:-3,z:-2,q:0,color:1};
const teapot={id:121,type:'teapot',x:-2.6,z:-2,q:0,color:2,y:H.catalog.table.h,on:120};
draft.items.push(table,teapot);draft.nextId=H.nextId(draft);
const original=structuredClone(draft);
const marks=[],world={setLayout(){},select(){},pick:()=>edit.selection,homePoint:(x,z)=>({x:x/10,z:z/10})};
const edit=Object.assign(Object.create(Decorate.prototype),{
  ui:{toast:message=>marks.push(message)},world,open:true,areaId:0,history:[],redo:[],draft,
  home:{walk:{at:{x:0,z:.4},space:{radius:.36}}},root:{querySelectorAll:()=>[]},
  tab(){},$:()=>({hidden:true}),hintSpot(){},syncPlacement(){}
});
edit.select(table);edit.placeAt(2,-2);edit.turn(90);edit.paint('color',4);
assert.deepEqual(edit.draft,original);assert.equal(edit.history.length,0);
assert.equal(edit.selection.q,1);assert.equal(edit.selection.color,4);
const posed=edit.parts(edit.selection);
assert.equal(posed[1].on,120);assert.equal(posed[1].x,2);assert.equal(posed[1].z,-2.4);
edit.select(null);assert.deepEqual(edit.draft,original);
edit.select(table);edit.placeAt(-9.3,0);
assert.equal(edit.pending.issue,'boundary');assert(!edit.confirmPlace());
assert.equal(edit.history.length,0);assert.deepEqual(edit.draft,original);
edit.placeAt(2,-2);edit.turn(90);edit.paint('color',4);assert(edit.confirmPlace());
assert.equal(edit.history.length,1);
assert.deepEqual(edit.draft.items.slice(-2),posed);
edit.undo();assert.deepEqual(edit.draft,original);
edit.undo(true);assert.deepEqual(edit.draft.items.slice(-2),posed);
edit.select(edit.draft.items.find(f=>f.id===120));edit.store();
const packed=structuredClone(edit.draft);
assert.equal(packed.stored.length,2);assert.equal(packed.stored.at(-1).on,120);
edit.add('',120);edit.turn(180);
assert.deepEqual(edit.draft,packed);
edit.select(null);assert.deepEqual(edit.draft,packed);
edit.add('',120);edit.placeAt(-4,-4);assert(edit.confirmPlace());
assert.equal(edit.draft.stored.length,0);
assert.equal(edit.draft.items.at(-1).on,120);
assert.equal(edit.draft.items.at(-1).y,H.catalog.table.h);
assert.deepEqual(H.clean(edit.draft),edit.draft);
edit.store(true);assert.equal(edit.draft.stored.length,1);assert(!edit.draft.stored[0].on);
edit.undo();assert.deepEqual(H.clean(edit.draft),edit.draft);
const baseline=structuredClone(edit.draft);
edit.add('cushion');assert.deepEqual(edit.draft,baseline);
assert.equal(edit.pending.source,'new');const id=edit.selection.id;
edit.placeAt(2,0);assert.ok(edit.confirmPlace());assert.equal(edit.draft.items.at(-1).id,id);
edit.undo();assert.deepEqual(edit.draft,baseline);
// The editor can pan between areas without changing its title. The first
// preview must use the area in view, not the room selected on entry.
for(const x of [-15,18]){
  world.editShift={x:x-edit.zone.x,z:1.5-edit.zone.z};
  edit.add('birdBowl');
  assert.equal(edit.selection.x,x);
  assert.equal(edit.selection.z,1.5);
  assert.ok(edit.confirmPlace());
  assert.equal(H.clean(edit.draft).items.at(-1).x,x);
  edit.undo();assert.deepEqual(edit.draft,baseline);
}

const labels=sheets.flatMap(([,cols,rows,ids])=>{
  assert.ok(ids.length<=cols*rows);return ids.filter(Boolean);
});
assert.deepEqual(labels.sort(),Object.keys(H.catalog).sort());
assert.equal(tile('no-such-thing'),'');
for(const type of labels)assert.match(tile(type),/background-position/);
// A translated catalogue must still distinguish items such as the ordinary
// play ball and the bouncy fetch ball after a save is restored.
await import('../shared/commonLabels.js');
for(const name of ['labels','gardenLabels','scrapbookLabels','studioLabels','worldLabels'])
  await import('../mobile/'+name+'.js');
for(const lang of Object.keys(locale.names)){
  const seen=new Map();
  for(const type of labels){
    const title=H.catalog[type].name;
    const text=locale.translate(title,lang).trim();
    assert(text&&(lang==='zh-CN'||text!==title),lang+' missing '+type);
    assert(!seen.has(text),lang+' '+type+' shares its title with '+seen.get(text));
    seen.set(text,type);
  }
}
const terrace={...baseline,items:[...baseline.items,{id:999,type:'bench',x:16,z:1.4,q:1,color:3}]};
assert.deepEqual(selectHouse(terrace,'dog',true).items.find(f=>f.id===999),terrace.items.at(-1));
for(const kind of ['cat','dog'])for(const deck of [0,1])for(const type of ['tv','shelf','clock','print']){
  const dwelling=selectHouse(H.fresh(kind),kind,false,true);
  edit.draft=dwelling;edit.history=[];edit.redo=[];world.deck=deck;world.floorChoice=deck;
  world.editShift={x:0,z:0,zoom:1.14};
  const before=structuredClone(edit.draft);
  edit.add(type);
  assert(world.choosingWall&&world.wallView==null);
  assert(!edit.confirmPlace(),'placement requires a targeted wall');
  assert(!targetWall(edit,{x:33,z:-27},true));
  assert(!edit.confirmPlace(),'empty air cannot confirm placement');
  assert(!targetWall(edit,H.windows[1],true));
  assert(world.choosingWall&&edit.pending.issue&&!edit.confirmPlace(),'a tap on glass stays in plan view');
  assert.equal(edit.lastSnap,null);
  const options=[];
  for(const run of edit.runs)for(const side of [-1,1]){
    for(let u=run.min;u<=run.max;u+=.3){
      const point={[run.a]:u,[run.b]:run.c+side*.17};
      const hit=wallHit(edit.selection,edit.runs,point);
      if(!hit||!H.valid(edit.draft,hit.item))continue;
      options.push({point,...hit});break;
    }
  }
  // On a furnished mezzanine a bulky climbing shelf can have one free
  // face. All structural runs must remain targetable, including conflicts.
  assert(edit.runs.length>1&&options.length>0,kind+' '+deck+' '+type);
  targetWall(edit,options[0].point,true);
  const start=edit.selection;
  assert.ok(H.valid(edit.draft,start));assert.equal(H.deckOf(start),deck);
  assert.equal(world.wallView.item,start);
  const fixedAxis=start.q%2?'x':'z';
  assert.equal(slideOnWall(start,20,20)[fixedAxis],start[fixedAxis]);
  edit.placeAt(20,20);
  assert.ok(edit.pending.issue);assert.ok(!edit.confirmPlace());assert.deepEqual(edit.draft,before);
  edit.select(null);assert.equal(world.wallView,null);
  edit.add(type);
  const destination=options.find(o=>!o.run.outer&&o.item.q!==start.q)||options.at(-1);
  const other=edit.runs.find(r=>r!==destination.run);
  targetWall(edit,{[other.a]:other.min,[other.b]:other.c});
  assert.notDeepEqual(edit.selection,destination.item);
  if(edit.pending.issue)assert(!edit.confirmPlace());
  targetWall(edit,destination.point);
  assert.equal(world.wallView,null);
  assert.deepEqual(edit.selection,destination.item);
  assert(!edit.confirmPlace());
  targetWall(edit,destination.point,true);
  const to=edit.selection;
  const frame=wallFrame(world.wallView,{aspect:390/844,fov:24},{set(){}});
  assert.equal(frame.azimuth,to.q*Math.PI/2);
  assert(frame.elevation>0&&frame.elevation<.5);
  if(world.wallView.oppositeFace){
    flipWall(edit);
    assert.equal(edit.selection.q,(to.q+2)%4);
    flipWall(edit);
    assert.deepEqual(edit.selection,to);
  }
  requestWall(edit);targetWall(edit,destination.point,true);
  const raised=slideOnWall(to,to.x,to.z,1.65);
  if(H.valid(edit.draft,raised)){
    edit.placeAt(to.x,to.z,1.65);
    assert.equal(edit.selection.y,type==='shelf'?undefined:1.65);
  }
  assert(H.valid(edit.draft,edit.selection));
  assert.ok(edit.confirmPlace(),kind+' '+deck+' '+type);
  assert.equal(world.wallView,null);assert.equal(world.editShift.zoom,1.14);
  const hung=edit.draft.items.at(-1);
  assert.equal(H.deckOf(hung),deck);
  assert.deepEqual(H.clean(edit.draft),edit.draft);
  assert.equal(H.reason(edit.draft,{...hung,id:1111}),'occupied');
  edit.select(hung);edit.store();assert.equal(edit.draft.stored.at(-1).id,hung.id);
  edit.add('',hung.id);targetWall(edit,destination.point,true);
  assert.ok(edit.confirmPlace());assert.equal(edit.draft.stored.length,0);
  edit.undo();edit.undo();edit.undo();
  assert.deepEqual(edit.draft,before);
}
const plan=B.preset('cat',true);
B.draw(plan,0,[{x:-4,z:-2},{x:4,z:-2}]);
B.draw(plan,0,[{x:0,z:-6},{x:0,z:2}]);
const hit=B.target(plan,0,{x:-2,z:-2});
assert.equal(hit.a,-4);assert.equal(hit.b,0);
B.erase(plan,0,{x:-2,z:-2});
assert(!B.pick(plan,0,{x:-2,z:-2}));assert(B.pick(plan,0,{x:2,z:-2}));

// Moving a wall keeps both faces attached. Demolition returns their
// inventory and leaves the opposite storey and original draft unchanged.
const blank=()=>({...selectHouse(H.fresh('cat'),'cat',true,true),items:[]});
const studio=blank();
assert(B.draw(studio.plan,0,[{x:-5,z:-2},{x:5,z:-2}]));
const picture={type:'print',id:121,x:0,z:0,q:0,color:2,y:1.45};
const runs=wallRuns(studio,picture);
const front=wallHit(picture,runs,{x:0,z:-1.83}).item;
const back=wallHit({...picture,id:122},runs,{x:0,z:-2.17}).item;
assert.equal(front.q,0);assert.equal(back.q,2);
assert(!wallHit(picture,runs,H.windows[1]),'outside glass is not a wall target');
assert(!H.valid(studio,{...front,z:2.7}));
assert(H.solid(slideOnWall(front,0,0,.8))&&!H.solid(front));
assert(H.mountHeight({...picture,y:70})+H.catalog.print.h<=2.68);
studio.items.push(front,back);studio.nextId=123;
const adjacent={...front,id:123,x:-1.4,y:1.54};
assert.equal(alignMount(studio,adjacent).item.y,front.y);
assert.equal(alignMount(studio,{...adjacent,deck:1}).key,undefined);
const from={x:2,z:-2},to={x:2,z:-4};
const movedPlan=structuredClone(studio.plan);
assert(B.move(movedPlan,0,from,to));
const carried=arrange(carryMounts(studio,studio.plan,0,from,to),movedPlan);
assert.equal(carried.stored.length,0);
assert.deepEqual(carried.items.map(f=>f.z),[-3.85,-4.15]);
assert.deepEqual(studio.items.map(f=>f.z),[-1.85,-2.15]);
for(const f of carried.items){
  assert(H.valid(carried,f));
  assert(H.wallsFor(carried).some(w=>supportedBy(f,w)));
}
const stripped=structuredClone(movedPlan);
assert(B.erase(stripped,0,to));
const packedArt=arrange(carried,stripped);
assert.deepEqual(packedArt.items,[]);
assert.deepEqual(packedArt.stored.map(f=>f.id),[121,122]);

// Neither the planner nor local destination selection should infer a kitchen
// from an empty corner, an upstairs fridge, or an item behind a new wall.
const loft=blank();
const west={x:-.55,z:-2},east={x:.7,z:-2};
assert.equal(H.regionAt(loft,west),'inside');
assert(!H.sites(loft).some(id=>id>=10000005));
loft.items.push({id:201,type:'fridge',x:-1.45,z:-2,q:0,color:0});
assert.equal(H.regionAt(loft,east),'kitchen');
assert.equal(H.regionAt(loft,{...west,deck:1}),'inside');
assert(B.draw(loft.plan,0,[{x:0,z:-7.6},{x:0,z:.4}]));
assert(!H.visibleBetween(loft,west,east));
assert.equal(H.regionAt(loft,east),'inside');
const wake={breed:'siamese',personality:'lively'};
assert(!H.sense(loft,wake,{x:.25,z:-2}).near.includes(201));
assert(B.aperture(loft.plan,0,{x:0,z:-2},'door'));
assert(H.visibleBetween(loft,west,east));
assert.equal(H.regionAt(loft,east),'inside','a doorway still divides functional areas');
loft.items.push({id:202,type:'sofa',x:3.7,z:-2,q:0,color:0});
assert.equal(H.regionAt(loft,east),'living');
assert.equal(H.regionAt(loft,west),'kitchen');
const here=H.sense(loft,wake,east);
assert.equal(here.room,'living');
assert.equal(here.items.find(f=>f.id===201).room,'kitchen');
assert(here.sites.includes(10000005)&&here.sites.includes(10000007));
assert(!here.sites.includes(10000006));
const floor=new H.Floor(loft,.36);
const destination=H.siteRoute(floor,east,10000007);
assert(destination?.point.x<0&&destination.route.length);
assert(!H.siteRoute(floor,west,10000006));
loft.items.shift();
assert(!H.sites(loft).includes(10000007));
assert.equal(H.regionAt(loft,west),'inside');
console.log('Studio: safe-area ramps, preview cancellation, linked items, restore, removal, undo, redo and wall targets passed.');
