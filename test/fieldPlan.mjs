import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import G from '../shared/garden.js';
import sessionModule from '../shared/localSession.js';
import sync from '../shared/saveSync.js';
import {crossingCells,workAt} from '../mobile/gardenBrush.js';
globalThis.QPetHabitat=H;
const {FieldPlan}=await import('../mobile/fieldPlan.js');
const {readySites,groupMarkers}=await import('../mobile/gardenFinds.js');
const {LocalSession}=sessionModule;
const clone=structuredClone;
const p=(i,j)=>({x:Math.round((3.42+i*H.cellWidth)*100)/100,z:Math.round((5.89+j*H.cellDepth)*100)/100});
function stroke(plan,mode,group,at,to=at,root){
  plan.begin(at,mode,group,root);
  const preview=plan.extend(to);
  plan.finish();
  return preview;
}
for(const kind of ['cat','dog']){
  let now=Date.now()-10*86400000,fail=false,saved;
  const start=data=>new LocalSession({data,now:()=>now,write:(doc,commit)=>{
    if(fail)return false;
    if(commit)saved=clone(doc);
    return true;
  }});
  let session=start();
  const info=()=>session.gardenInfo(),home=()=>session.config.habitat,area=()=>session.config.garden.homes[kind];
  const request=(op,extra={})=>{
    const {breed,kind,farmRevision,plotRevision}=info();
    return {op,breed,kind,farmRevision,plotRevision,...extra};
  };
  const run=(op,extra={})=>{
    const result=session.gardenAct(request(op,extra));
    assert(result.ok,JSON.stringify({op,extra,result}));return result;
  };
  const rejected=cmd=>{
    const old=clone(session.config);
    assert.equal(session.gardenAct(cmd).ok,false);assert.deepEqual(session.config,old);
  };
  const reload=()=>{
    const g=clone(session.config.garden),f=clone(home().field);
    session=start(clone(saved));
    assert.deepEqual(session.config.garden,g);assert.deepEqual(home().field,f);
    assert.deepEqual(sync.portable(saved).config.garden,g);
  };
  const breed=kind==='cat'?'siamese':'samoyed';
  assert(session.adopt({breed}));session.saveConfig({littleWorld:true});
  const initial=info(),stock=clone(initial.stock),other=clone(session.config.garden.homes[kind==='cat'?'dog':'cat']);
  assert.equal(initial.starter,75);assert.equal(initial.stories.seeds.length,6);
  const plan=new FieldPlan(home(),initial);
  assert.equal(plan.cells.length,26);
  const old=clone(area().plots);
  plan.change([]);
  assert.equal(plan.roots.length,old.filter(c=>c.id).length);
  plan.revert();assert.equal(plan.roots.length,0);
  plan.change([]);
  stroke(plan,'paint','crop',p(0,1),p(0,4));
  stroke(plan,'paint','crop',p(0,4),p(3,4));
  assert.equal(plan.cells.length,7);assert(plan.fields.gardenBeds[0].edges);
  stroke(plan,'box','crop',p(4,1),p(5,4));
  assert.equal(plan.cells.length,15);
  assert.equal(plan.fields.gardenBeds.length,1);
  stroke(plan,'erase','crop',p(2,4));
  assert.equal(plan.fields.gardenBeds.length,2);
  stroke(plan,'paint','crop',p(2,4));
  assert.equal(plan.fields.gardenBeds.length,1);
  stroke(plan,'paint','flower',p(1,1));
  stroke(plan,'paint','fiber',p(2,1));
  assert.equal(plan.fields.gardenBeds.length,3);
  stroke(plan,'root','crop',p(0,1),p(0,1),plan.roots[0]);
  assert.equal(plan.roots.length,4);
  const slots=clone(plan.cells);
  stroke(plan,'move','crop',p(0,1),p(0,0));assert.notDeepEqual(plan.cells,slots);
  plan.revert();assert.deepEqual(plan.cells,slots);
  const command=request('editField',{cells:slots});
  fail=true;rejected(command);fail=false;
  rejected(request('editField',{cells:[slots[0],slots[0]]}));
  rejected(request('editField',{cells:[{...slots[0],x:0,z:0}]}));
  rejected(request('editField',{cells:[slots[0],{...slots[1],source:slots[0].source}]}));
  run('editField',{cells:slots});rejected(command);
  assert.deepEqual(area().plots[0],old[0]);assert.deepEqual(info().stock,stock);
  assert.deepEqual(session.config.garden.homes[kind==='cat'?'dog':'cat'],other);
  assert.equal(info().roots.length,4);reload();
  // If this location becomes a slope in a future map, every root must be
  // accessible after migration, including the original tray contents.
  const damaged=clone(saved);
  damaged.config.habitat.field[0].x=99;
  const salvaged=start(damaged).config;
  assert.deepEqual(salvaged.habitat.field,[]);
  assert.equal(salvaged.garden.homes[kind].roots.length,5);
  assert.deepEqual(salvaged.garden.homes[kind].roots.at(-1),old[0]);
  run('plant',{slot:1,id:'carrot',starter:true,seedBook:true});
  assert.equal(info().plots[1].remaining,75);
  now+=3000;run('plant',{slot:2,id:'corn',starter:true,seedBook:true});
  assert.equal(info().plots[2].remaining,72);
  now+=11000;run('water',{slot:1});
  assert.equal(info().plots[1].remaining,43);
  const partial=clone(area().plots[1]);
  rejected(request('water',{slot:1}));
  const moved=new FieldPlan(home(),info());
  stroke(moved,'move','crop',p(0,1),p(0,0));
  run('editField',{cells:moved.cells});
  assert.deepEqual(area().plots[1],partial);assert.deepEqual(home().field,moved.cells.map(({source,...c})=>c));
  const beforeHarvest=request('harvest',{slot:1,start:partial.start,id:partial.id});
  const lifting=new FieldPlan(home(),info());
  stroke(lifting,'erase','crop',p(0,1));
  run('editField',{cells:lifting.cells});reload();
  assert.deepEqual(area().roots.at(-1),partial);
  const restoring=new FieldPlan(home(),info()),spot=p(6,3);
  stroke(restoring,'root','crop',spot,spot,restoring.roots.at(-1));
  run('editField',{cells:restoring.cells});reload();
  const slot=area().plots.length-1;
  assert.deepEqual(area().plots[slot],partial);
  now+=45000;assert(info().plots[slot].ready);rejected(beforeHarvest);
  const markers=readySites(info(),home());
  assert.equal(markers.find(m=>m.slot===slot).point.x,spot.x);
  assert.equal(readySites(info(),{...home(),kind:kind==='cat'?'dog':'cat'}).length,0);
  const harvest=request('harvest',{slot,start:partial.start,id:partial.id});
  session.config.garden.stock.carrot=998;rejected(harvest);
  session.config.garden.stock.carrot=0;
  fail=true;rejected(harvest);fail=false;
  run('harvest',harvest);rejected(harvest);
  assert.equal(info().stock.carrot,3);reload();
  assert(!readySites(info(),home()).some(m=>m.slot===slot));
  assert(!new H.Floor(home(),.33).free(spot));
  const clear=request('editField',{cells:[]});
  run('editField',clear);reload();rejected(clear);
  assert.equal(info().plots.length,0);assert.equal(info().stock.carrot,3);
  assert(new H.Floor(home(),.33).free(spot));
  const layout=clone(home());
  const lamp=H.project(layout,{id:H.nextId(layout),type:'flowerpot',q:0,color:1,...spot});
  assert(H.valid(layout,lamp));layout.items.push(lamp);
  assert(session.furnish(layout));reload();
  assert.equal(H.fieldReason(home(),{...spot,group:'crop'}),'occupied');
  assert.equal(H.fieldReason(home(),{x:0,z:0,group:'crop'}),'house');
  assert.equal(H.fieldReason(home(),{x:20.9,z:2,group:'crop'}),'slope');
  assert.equal(H.fieldReason(home(),{x:25,z:2,group:'crop'}),'');
  assert.equal(H.fieldReason(home(),{x:0,z:12,group:'crop'}),'route');
  assert.equal(H.fieldReason(home(),{x:0,z:25,group:'crop'}),'boundary');
  const next=kind==='cat'?'golden':'siamese';
  assert(session.adoptSlot({breed:next,confirmed:true,slot:1}));assert.equal(info().plots.length,26);
  assert.equal(info().stock.carrot,3);
  assert(session.updatePet({breed}));
  assert.equal(info().plots.length,0);assert.equal(info().stock.carrot,3);
  assert.equal(info().roots.length,6);reload();
  assert.equal(info().starter,0);
}
{
  const field=[p(0,3),p(1,3),p(3,3),p(4,3),p(5,3)].map((c,i)=>({...c,group:i===2?'flower':'crop'}));
  const {plots}=H.fields({field}),plants=field.map(c=>({id:null,group:c.group}));
  const brush={op:'plant',group:'crop',id:'carrot',seen:new Set()};
  const rows=[];
  for(const pair of [[p(-2,3),p(7,3)],[p(7,3),p(-2,3)]]){
    for(const i of crossingCells(plots,...pair)){
      if(workAt(brush,plants,i))rows.push(i);
    }
  }
  assert.deepEqual(rows,[0,1,3,4]);
  const first={},second={};
  const hits=[{x:0,y:10,bed:first},{x:55,y:10,bed:first},{x:200,y:10,bed:second}];
  assert.equal(groupMarkers(hits,true).length,2);assert.equal(groupMarkers(hits,false).length,3);
  assert.equal(groupMarkers(hits,true)[0].n,2);
  assert.deepEqual(groupMarkers(hits,true).map(row=>row.n),[2,1]);
}
{
  const g=G.fresh();
  const now=Date.now();
  const floor=H.fresh();
  const flowers=g.homes.cat.plots;
  flowers[2]={id:'corn',start:now,end:now+720000,watered:false,wet:now};
  assert(G.rain(g,{rainRate:1,observedAt:now},now,{habitat:floor}));
  assert.equal(flowers[2].end,now+504000);
  assert(!G.rain(g,{rainRate:1,observedAt:now},now,{habitat:floor}));
  assert.equal(flowers[2].end,now+504000);
  assert(G.progress(flowers[2],now+7*86400000).ready);
}
console.log('Both residences: 15-cell L bed, split/rejoin, move, cancellation, wet transplant, tool paths, ready markers, full inventory, stale and failed saves, furniture recovery and shared stock passed.');
