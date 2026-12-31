import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import core from '../shared/petCore.js';
import G from '../shared/garden.js';
Object.assign(globalThis,{QPetHabitat:H,document:{createElement:()=>({})}});
const {GardenGuide,storyTarget}=await import('../mobile/gardenGuide.js');
for(const [breed,kind] of [['siamese','cat'],['golden','dog']]){
  const state=core.createState(breed);
  const layout=H.fresh(kind);
  const space=new H.Floor(layout,.29);
  const plots=H.fields(layout).plots.map(({group})=>({group}));
  const config={experience:{}},weather={tempC:22},seen=new Set(['begin']);
  const origin=space.anchor({x:0,z:7});
  const calls=[],spoken=[];
  const h={ui:{free:()=>true,snapshot:()=>({state,weather,config}),guide:{learned:seen,mark:id=>seen.add(id)}},
    layout,actor:{},tools:{},book:{},world:{},api:{homeMotion:(id)=>calls.push(id)},calls:{},navigator:{atlas:{},tip:s=>spoken.push(s)},
    available:()=>true,age:8,delay:2,root:{append(){}},walk:{space,at:origin},inRoom:true,
    move(item,to,arrive,manual,options){
      assert(!manual&&options.external);
      assert(options.route.length>0&&space.free(to));this.walk.at=to;this.finish=arrive;return true;
    },gardenInfo:()=>({plots})};
  assert(origin&&plots.length);
  for(let i=0;i<plots.length;i++)plots[i].group=H.fields(layout).cells[i].group;
  if(layout.moveIn)delete layout.moveIn;
  const guide=new GardenGuide(h);
  const seed=storyTarget(h,seen);
  assert.equal(seed.key,'seed');
  guide.tick();
  assert(guide.goal&&!guide.button.hidden);
  assert.equal(calls.at(-1),'look_back');
  assert.deepEqual(spoken,[]);
  plots[seed.slot].id='rice';
  guide.accept();
  assert.equal(guide.goal,null);
  delete plots[seed.slot].id;
  h.age+=60;guide.tick();guide.accept();
  assert(h.finish);
  h.finish();
  if(guide.goal?.phase==='wait'){h.age+=2;guide.tick();h.finish();}
  assert(seen.has('seed'));assert.equal(spoken.length,1);
  const flower=plots.find(p=>p.group==='flower');
  Object.assign(flower,{id:'daisy',ready:true});
  assert.equal(storyTarget(h,seen).key,'flower');
  h.age+=61;guide.tick();flower.faded=true;guide.accept();
  assert.equal(spoken.length,1);
  assert.equal(storyTarget(h,seen).key,'river');
  weather.rainRate=.35;assert.equal(storyTarget(h,seen),undefined);
  state.sleeping=true;weather.rainRate=0;h.age+=60;guide.tick();
  assert(!guide.goal);
  assert.equal(spoken.length,1);
  assert.equal(Object.keys(G.fresh().homes).length,2);
}
// An idle "come" can arrive while the guide has paused to look back.
const {scene,dry}=await import('./manorSimulation.mjs');
for(const breed of ['siamese','golden']){
  const q=scene(breed,dry,false,false);
  q.state.stats.energy=91;
  const {h,w,actor,state}=q;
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
  q.step(.75);
  assert(H.gap(w.at,at)>.08,'ordinary idle movement must recover after the guide');
}
console.log('Garden encounters: cat and dog routes, waiting, fresh seeds, wilted blooms, weather, sleep and no automatic planting passed.');
