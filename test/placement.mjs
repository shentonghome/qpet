// Exercise real placement and building actions without a renderer or browser.
import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import locale from '../shared/locale.js';
globalThis.window={QPetHabitat:H,QPetLocale:locale,qpetI18n:{t:x=>x}};
globalThis.QPetHabitat=H;globalThis.QPetLocale=locale;
const {Decorate}=await import('../mobile/decorate.js');
const {edgeSpeed}=await import('../mobile/blueprintInput.js');
const {selectHouse}=await import('../mobile/blueprintDraft.js');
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

const plan=B.preset('cat',true);
B.draw(plan,0,[{x:-4,z:-2},{x:4,z:-2}]);
B.draw(plan,0,[{x:0,z:-6},{x:0,z:2}]);
const hit=B.target(plan,0,{x:-2,z:-2});
assert.equal(hit.a,-4);assert.equal(hit.b,0);
B.erase(plan,0,{x:-2,z:-2});
assert(!B.pick(plan,0,{x:-2,z:-2}));assert(B.pick(plan,0,{x:2,z:-2}));
console.log('Studio: safe-area ramps, preview cancellation, linked items, restore, removal, undo, redo and wall targets passed.');
