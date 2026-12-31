import assert from 'node:assert/strict';
import C from '../shared/petCore.js';
import H from '../shared/habitat.js';
import locale from '../shared/locale.js';
Object.assign(globalThis,{window:globalThis,document:{hidden:false},QPetCore:C,QPetHabitat:H,
  QPetLocale:locale,QPetPlatform:{night:()=>false}});
const {House}=await import('../mobile/house.js');
const {Company}=await import('../mobile/company.js');
const {Journey}=await import('../mobile/journey.js');
const {Calls}=await import('../mobile/invitation.js');
const {PetAnimator}=await import('../renderer/animator.js');
const {Group}=await import('../renderer/three.js');
const dry={tempC:20,windSpeed:1,cloud:8,isDay:true,rainRate:0,snowRate:0,ground:{wet:0}};
const wet={...dry,isDay:false,ground:{wet:.69}};
const rain={...wet,rainRate:2};
const snow={...wet,snowRate:.42,tempC:-5,ground:{snow:.45}};
const origin={x:-2.22,z:6.28,y:0};
function makeActor(s,sim){
  const dog=C.getBreed(s.pet.breed).species==='dog';
  const actor=new PetAnimator({S:{dog},avatar:{dimensions:()=>({meter:.174,step:.174,radius:dog?.31:.285})}},
    {breed:s.pet.breed},()=>sim.time);
  actor.action=s.sleeping?'sleep':'stand';actor.mods.sleeping=s.sleeping;
  actor.update=()=>{};
  actor.play=id=>{actor.action=id;sim.actions.push(id);};
  return actor;
}
let ticks=0;
function scene(id='siamese',weather=wet,empty=false,asleep=true){
  const state=C.createState(id),layout=H.fresh(C.getBreed(id).species);
  delete layout.moveIn;
  if(empty)layout.items=[];
  const sim={state,layout,weather,time:0,actions:[],config:{experience:{quality:'fine'},capabilities:{touch:true}}};
  Object.assign(state,{sleeping:asleep,sleepSince:asleep?Date.now()-60000:null,blanket:asleep,sleepToy:'beside',arrival:null});
  state.stats.energy=2;
  const actor=makeActor(state,sim),w=new Journey(layout,actor.avatar.dimensions().radius);
  w.at={...w.space.anchor(origin),y:0};
  const h=Object.assign(Object.create(House.prototype),{
    roomBreed:id,layout,enabled:true,actor,age:0,walk:w,calls:new Calls(),
    ui:{stage:()=>true,ready:()=>true,free:()=>true,toast(){},snapshot:()=>sim},
    game:{},book:{},tools:{tell(){},closeTray(){}},delay:999,feet:{emit(){}},
    world:{group:new Group(),yaw:0,offset:{set(){}}},
    life:{stop(){h.effect=null;},continueTrip(){},visitWindow(){},finish(){this.stop();},choose(){},listen(){},start(){return false;}},
    api:{homeIntent(){},homeMind:()=>false,homeLayout:()=>layout,homeMotion(id){actor.play(id);return true;},
      social(){sim.social=(sim.social||0)+1;},
      visitPlace:()=>true,household:()=>({residents:[],dropIns:false}),saveHomePosition:r=>sim.saved=r}
  });
  const c=h.company=Object.assign(Object.create(Company.prototype),{
    home:h,menu:{close(){},render(){},dismiss(){}},cards:[],memory:new Map(),
    generation:0,running:true,others:[],loaders:new Map(),doorAt:Infinity
  });
  function join(id,pos){
    const s=C.createState(id),a=makeActor(s,sim),m=c.make(s,a);
    Object.assign(m,{node:new Group(),joined:0,due:999,feet:{sample(){},emit(){}},gallery:{close(){}},
      play:id=>a.action=id,dog:a.rig.S.dog,wish:null,leavesAt:Infinity,resident:true});
    m.walk.at={...m.walk.space.anchor(pos),y:0};a.action=m.dog?'lie':'loaf';
    c.others.push(m);
    return m;
  }
  let index=0;
  const frame=()=>{
    const before={...w.at};
    const dt=[.016,.033,.05,.066,.072,.09][index++%6];
    ticks++;
    sim.time+=dt;
    h.before(actor,dt);
    assert.ok(H.gap(before,w.at)<.39,'no shortcut '+JSON.stringify([before,w.at]));
    if(!w.airborne&&!w.perch&&!w.at.stair&&w.at.y===0)assert.ok(w.space.free(w.at),JSON.stringify(w.at));
    if(h.trip?.source==='refuge')assert.ok(actor.seekingShelter);
    if(w.moving&&H.gap(before,w.at)>.005&&actor.stroll?.walk>.01){
      const dot=(w.at.x-before.x)*Math.sin(w.heading)+(w.at.z-before.z)*Math.cos(w.heading);
      assert.ok(dot>=0,'no reverse walk');
    }
  };
  const step=span=>{const end=h.age+span;while(h.age<end)frame();};
  const settle=()=>{
    const end=h.age+60;
    do{frame();}while((h.refuge.task||w.moving||!H.canRest(layout,w.at,state.pet,sim.weather))&&h.age<end);
    assert.ok(h.age<end,'timeout '+JSON.stringify([id,w.at,w.sequence[0],h.trip]));
    assert.ok(!actor.seekingShelter);
    assert.ok(!w.moving);
  };
  Object.assign(sim,{h,c,w,actor,frame,step,settle,join});
  return sim;
}
export {C,H,scene,ticks,dry,wet,rain,snow};
