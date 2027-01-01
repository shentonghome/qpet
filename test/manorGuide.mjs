import assert from 'node:assert/strict';
import {H,scene,dry,rain,snow} from './manorSimulation.mjs';
import {GardenGuide} from '../mobile/gardenGuide.js';
import {trailTarget} from '../mobile/manorTrail.js';
import {BlueprintStudio} from '../mobile/blueprintStudio.js';
import garden from '../shared/garden.js';
import {Riverside} from '../mobile/riverside.js';
import {HouseTour,frameHome} from '../mobile/blueprintTour.js';
import {Group,PerspectiveCamera,Vector3} from '../renderer/three.js';

globalThis.QPetGarden=garden;
document.createElement=()=>({append(){},setAttribute(){}});
document.createTextNode=s=>s;
function interior(breed,weather,empty=false){
  const q=scene(breed,weather,empty,false);
  const {h,w,state}=q;
  state.stats.energy=91;
  const logs=[],seen=new Set(['begin','end']),writes=[];
  const plots=H.fields(h.layout).cells.map(({group})=>({group}));
  const clear=()=>{h.book.open=h.book.field.active=h.tools.open=h.riverside.active=false;};
  h.ui.guide={learned:seen,mark:id=>seen.add(id)};
  h.api.saveConfig=async patch=>{writes.push(patch);};
  h.root={append(){},querySelector:s=>s};
  h.book={field:{},show(tab,slot){this.tab=tab;this.slot=slot;this.open=true;this.field.active=tab==='plots';}};
  h.tools.plans={open:false};
  h.tools.begin=()=>{h.tools.open=true;};
  h.riverside={open(){this.active=true;},companion(){}};
  h.navigator={wake(){},atlas:{active:false}};
  h.gardenInfo=()=>({plots,crops:[{id:'daisy',group:'flower'},{id:'corn',group:'crop'}]});
  h.recenter=()=>{h.world.free=h.cinema=h.focus=false;};
  const guide=h.discovery=new GardenGuide(h,row=>{logs.push(row);return {close(){}};});
  const step=(dt=.08)=>{
    const now=h.age;
    do{q.frame();guide.update();}while(h.age-now<dt);
  };
  const advance=()=>{
    const c=guide.lesson?.chapter;
    for(let n=0;guide.lesson&&n<20;n++)logs.at(-1).onNext();
    assert(!guide.lesson,c);
    step();
  };
  const finishLeg=()=>{
    const g=guide.trail.goal;
    const end=h.age+48;
    do{step();}while(g.phase!=='arrived'&&!g.paused&&h.age<end);
    assert.equal(g.phase,'arrived',JSON.stringify([breed,g.index,w.at,g.paused,h.trip?.source,h.age]));
    assert(!w.moving);
    assert(H.gap(w.at,g.target.point)<.24);
    assert(guide.trail.shot.near);
  };
  return {...q,logs,guide,writes,plots,seen,advance,finishLeg,step,clear};
}

// Fresh data with a skipped nook, bad weather and no idle time. The house
// chooser is the only prerequisite. In an empty home teach the builder first.
for(const breed of ['siamese','golden']){
  for(const weather of [dry,rain,snow]){
    for(const empty of [false,true]){
      const {guide,seen,h,logs,step,writes}=interior(breed,weather,empty);
      h.layout.moveIn=true;guide.enter();guide.enter();step();assert(!logs.length);
      assert(!seen.has('estate'),'Opening the chooser alone does not finish moving in');
      await guide.summer;delete h.layout.moveIn;
      h.tools.open=h.tools.plans.open=empty;
      guide.movedIn();step();
      assert(seen.has('estate'));
      if(empty){
        assert.equal(guide.lesson.chapter,'build');assert.equal(logs.at(-1).target,'[data-pencil="wall"]');
        logs.at(-1).onSkip();
        h.tools.open=h.tools.plans.open=false;step();
      }
      assert.equal(guide.lesson.chapter,'estate');
      assert.equal(logs.at(-1).target,'#worldMove');
      logs.at(-1).onExtra();
      step();assert(!guide.goal);
      await Promise.resolve();
      assert.deepEqual(writes,[{firstSummer:'begin'},{firstSummer:'finish'}]);
      assert(seen.has('skipAll')&&!seen.has('seed'));
      guide.cancel();guide.enter();step();assert(!guide.goal);
    }
  }
  const {h,w,guide,step,finishLeg,logs,advance,seen,clear,plots,actions}=interior(breed,dry);
  const trail=guide.trail;
  guide.enter();step();advance();
  for(const key of ['#worldMove','#findPet','#seedBox','#worldBag','#overview','#viewModes','#places','#quickSwitch','#roomJournal','#worldMode'])
    assert(logs.some(s=>s.target===key),key);
  assert.equal(trail.goal.phase,'hello');assert(h.actor.interestCue.nod>.5);
  step(3.2);assert(w.moving);
  trail.pause();const hold={...w.at};step(.67);
  assert(!w.moving&&!trail.shot);assert(H.gap(hold,w.at)<.001);
  trail.resume();
  for(let i=0;i<4;i++){
    assert.equal(trail.goal.index,i);
    finishLeg();
    assert(!seen.has('seed')&&!seen.has('flower')&&!seen.has('river')&&!seen.has('meal')&&!seen.has('fish'));
    trail.use();step();
    if(i===0){assert.equal(guide.lesson.chapter,'farm');advance();}
    if(i===1){assert.equal(plots[h.book.slot].group,'flower');assert(!guide.lesson);}
    if(i===2){assert.equal(guide.lesson.chapter,'fishing');advance();}
    if(i===3){assert.equal(guide.lesson.chapter,'build');advance();Object.assign(plots[0],{id:'corn',ready:true});}
    clear();step();
  }
  assert(actions.includes('look_back'));
  assert.equal(trail.goal.index,4);
  finishLeg();trail.next();step();
  assert(seen.has('tour'));assert(!guide.goal);
  h.book.show('bag');step();assert.equal(guide.lesson.chapter,'bag');advance();
  clear();step();assert(!guide.goal);
  const before=[...seen];
  guide.replay('tour');step(3.5);const at={...w.at};
  trail.next();assert.equal(trail.goal.index,1);
  assert.equal(H.gap(w.at,at),0);finishLeg();
  h.world.free=true;step();assert(trail.goal.paused&&!trail.shot);
  trail.stop(true);step();assert.deepEqual([...seen],before);
  guide.replay('tour','river');step();finishLeg();trail.next();
  assert(!guide.goal);assert.deepEqual([...seen],before);
  guide.cancel();guide.enter();step();assert(!guide.lesson&&!trail.goal);

  // Swapping to a deliberately empty field must not fake a farm receipt.
  h.layout.field=[];plots.length=0;
  assert.equal(trailTarget(h,0),undefined);
  guide.replay('tour');step(4.3);assert(trail.goal.paused);
  trail.next();step(1);assert(trail.goal.paused);trail.next();finishLeg();
  trail.stop(true);assert.deepEqual([...seen],before);

  // Real operations alone count, and only after the host confirms them.
  h.book.open=true;
  h.api.gardenAct=async()=>({ok:false});
  await h.gardenAct({op:'plant',id:'daisy'});assert(!seen.has('seed'));
  h.api.gardenAct=async()=>({ok:true});
  await h.gardenAct({op:'plant',id:'daisy'});assert(seen.has('seed')&&seen.has('flower'));
  await h.gardenAct({op:'craft',id:'hammock'});assert(!seen.has('craft'));
  await h.gardenAct({op:'craft',id:'pumpkinMeal'});assert(seen.has('craft'));
  await h.gardenAct({op:'serve'});assert(seen.has('meal'));
  await h.gardenAct({op:'insertStem'});assert(seen.has('vase'));
  const river=Object.assign(Object.create(Riverside.prototype),{home:h,api:{fish:id=>({min:id==='boot'?0:1})},
    request:async()=>({ok:true}),inform(){},refresh(){},sfx(){}});
  for(const [id,op,ok] of [['boot','riverKeep',false],['carp','riverRelease',false],['carp','riverTank',true]]){
    river.landed={id};
    await river.decide(op);assert.equal(seen.has('fish'),ok);
  }
}
{
  const {guide,h,step,state,logs}=interior('siamese',rain);
  state.sleeping=true;guide.enter();step();assert.equal(guide.lesson.chapter,'estate');
  logs.at(-1).onSkip();step();step();
  assert(guide.trail.goal.paused);
  assert(!h.walk.moving);
  guide.trail.stop(true);
  const before=h.layout;
  const studio={h,d:{},$:()=>({disabled:false}),inside:true,replay:true,proposal:{kind:'dog'},source:h.layout,
    hideChooser(){this.closed=true;}};
  await BlueprintStudio.prototype.moveIn.call(studio);
  assert(studio.closed&&h.layout===before&&guide.request==='review');
  step();assert.equal(guide.lesson.chapter,'estate');
}
{
  const {guide,h,step,seen,logs}=interior('siamese',dry);
  h.openPouch=tab=>h.book.show(tab,0);
  guide.enter();
  guide.replay('farm');
  step(.25);assert.equal(guide.lesson.chapter,'farm');
  logs.at(-1).onSkip();step(.4);
  assert(!guide.lesson&&h.book.open&&seen.has('farmUI')&&!seen.has('seed'));
}
// An idle "come" must not override the route even when waiting to look back.
for(const breed of ['siamese','golden']){
  const {h,w,actor,state,step}=scene(breed,dry,false,false);
  state.stats.energy=91;
  h.discovery={goal:{phase:'wait'},tick(){}};
  const at={...w.at};
  actor.action='come';actor.start=23;
  h.routeCue(actor,state);
  assert(!w.moving&&!h.trip);
  h.discovery.goal=null;
  h.routeCue(actor,state);
  assert(!w.moving,'do not replay the interrupted clip');
  actor.start=24;
  h.routeCue(actor,state);
  assert(w.moving);
  step(.75);
  assert(H.gap(w.at,at)>.08,'ordinary idle movement must recover after the guide');
}
// Compare the promotional beats on a phone and tablet. The real cottage
// remains fully in frame until an explicit selection. Reduced motion and
// changing an existing home must skip both the flight and its allocation.
for(const aspect of [390/844,700/910,844/390]){
  const camera=new PerspectiveCamera(26,aspect,.1,800),target=new Vector3();
  const group=new Group(),world={group},h={world,ui:{snapshot:()=>({config:{},state:{}})},api:{homeMotion(){}}};
  const studio={h,chooser:{dataset:{}}};
  const flight=new HouseTour(studio,false);
  assert(flight.flight&&group.children.length===1);
  for(let n=0;n<234;n++){
    flight.tick(1/60);
    const shot=flight.shot(camera,target);
    flight.flight?.frame(camera,flight.elapsed);
    const close=frameHome(camera,shot.azimuth,shot.elevation,false,true,true);
    assert(shot.distance>=close.distance*.95,'no early push towards the pet');
    if(n===75)assert(flight.flight.badge.visible&&flight.flight.sky.material.opacity<.55);
    if(n===150)assert(shot.elevation>.76&&shot.elevation<.86&&flight.status==='arrival');
    if(n===233)assert.equal(shot.elevation,.44);
  }
  assert(flight.status==='choose'&&!flight.flight&&!group.children.length);
  flight.dispose();
  const again=new HouseTour(studio,true);
  assert(!again.flight&&again.status==='choose');
  again.dispose();
  const cancelled=new HouseTour(studio,false);
  cancelled.dispose();assert(!group.children.length);
}
{
  const {Adventure,wishes,pendingWish}=await import('../renderer/adventure.js');
  const ui={ready:()=>true},opened=[];
  const home={ui,inRoom:true,visible:true,layout:{},tools:{begin:()=>opened.push('place')},
    riverside:{open:()=>opened.push('fish')},openPouch:tab=>opened.push(tab),
    gardenInfo:()=>({plots:[{id:'corn'},{},{id:'bean',ready:true}]}),
    book:{show:(_,n)=>opened.push(n),open:true,navigate:()=>opened.push('vase'),render(){}}};
  const stage=Object.create(Adventure.prototype);
  stage.snapshot=()=>({config:{capabilities:{touch:true}},home,chat:()=>opened.push('chat')});
  for(const id of ['seed','harvest','craft','meal','chat','fish','place','vase','missing']){
    await stage.replay('task:'+id);
  }
  assert.deepEqual(opened,[1,2,'kitchen','bag','chat','fish','place','bag','vase']);
  assert.equal(home.book.filter,'food');
  const all=new Set(wishes.map(row=>row[3][0]));
  assert(!pendingWish(all));
  all.delete('seed');all.add('farmUI');assert.equal(pendingWish(all)[3][0],'seed');
}
console.log('Estate lessons, cat and dog walks, skipped nook, 12 move-ins, empty plots, weather, pause, replay, camera beats, task destinations and action receipts passed.');
