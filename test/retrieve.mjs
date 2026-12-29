// Real actor, real Journey, real prop. Only the surrounding window and
// persistence adapter are stubbed. No Chromium profile or user save needed.
import assert from 'node:assert/strict';
import {PerspectiveCamera,Group,Scene,Vector3} from '../renderer/three.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import H from '../shared/habitat.js';
import core from '../shared/petCore.js';
globalThis.QPetHabitat=H;
globalThis.QPetCore=core;
const {Journey}=await import('../mobile/journey.js');
const {Retrieve}=await import('../mobile/retrieve.js');
const {ToyContacts}=await import('../mobile/toyContacts.js');
const {atTime,throwAim,pullAim,toySpace,flight,putDown,doorstep,toySize}=await import('../mobile/toss.js');
const {PI,cos,sin,hypot}=Math;
const ids=['bird','disc','ball'];
let frames=0,checks=0,completed=0,contacts=0,interceptions=0;
const passive=()=>{};
const close=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,`${a} versus ${b}`);
let seed=3471;
Math.random=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
for(const heading of [0,PI*.5,PI,-PI*.5,1.73]){
  const p=throwAim(80,-110,heading,390,844,220);
  const right=p.x*cos(heading)-p.z*sin(heading);
  const up=-p.x*sin(heading)-p.z*cos(heading);
  close(right/up,80/110);close(hypot(p.x,p.z),1);
}
for(const kind of ['cat','dog']){
  const layout=H.fresh(kind);
  const space=new H.Floor(layout,.285);
  for(const spot of [{x:0,z:.4},{x:0,z:7},{x:8.16,z:10.55},{x:3.97,z:-5.23}]){
    const at=space.anchor(spot);
    for(const id of ids){
      const size=toySize(id,kind==='cat'?'siamese':'golden',kind==='dog');
      const track=toySpace(layout,size.radius);
      const launch=putDown(track,at,.39,.45);assert(launch);
      launch.y=.213;
      assert(doorstep(space,track,at,launch));
      for(let j=0;j<15;j++){
        const aim=throwAim(sin(j*2.37)*178,cos(j*2.37)*179,1.211,390,844);
        const path=flight(id,launch,aim,track,{windSpeed:56,windDirection:263,snowRate:1.4});
        assert(path.duration>0&&path.duration<=3.29);
        assert(path.final.y<.005);
        for(let i=1;i<path.frames.length;i++){
          const p=path.frames[i],last=path.frames[i-1];
          assert(track.clear(last,p),kind+' '+id+' crossed a hard edge');
          assert(p.y>=0&&Number.isFinite(p.spin));checks++;
        }
        const fine=atTime(path,path.duration),slow=atTime(path,path.duration+.3);
        close(fine.x,slow.x);close(fine.z,slow.z);
      }
    }
  }
  const open=toySpace(layout,.072);
  const from={x:0,z:7.1,y:.2},heading=throwAim(0,-190,0,390,844);
  const calm=flight('disc',from,heading,open);
  const windy=flight('disc',from,heading,open,{windDirection:90,windSpeed:31});
  assert(windy.frames[38].x<calm.frames[38].x-.04);
  const guard=flight('ball',{x:0,z:.49,y:.08},throwAim(0,-29,0,390,844),open,{},false,
    {x:0,z:0,radius:.28,height:.55});
  assert(guard.events.some(e=>e.kind==='paw'));
  assert(guard.frames.every(p=>p.z>.26));
}

globalThis.document={hidden:false,addEventListener:passive,body:{classList:{add:passive,remove:passive}},
  documentElement:{clientWidth:390,clientHeight:844}};
globalThis.window={addEventListener:passive,QPetPlatform:{night:()=>false},QPetLocale:{register:passive}};
const {Company}=await import('../mobile/company.js');
const widget=()=>({setAttribute:passive,remove:passive,style:{},dataset:{}});
function gameFor(pet,breed,clock,world){
  const scene=new Scene(),camera=new PerspectiveCamera(26,.462,.1,320);
  const a=new PetAnimator(pet.rig,pet,()=>clock.t);
  const species=pet.rig.S.dog?'dog':'cat';
  const state=core.createState(breed);
  const config={floating:false};
  const dims=a.avatar.dimensions(),layout=H.fresh(species),walk=new Journey(layout,dims.radius);
  const record={toy:null,count:0,events:[],signals:[]};
  const ui={scene,stage:()=>true,view:{},toast:m=>{throw Error(breed+' '+m);},
    playMusic:passive,snapshot:()=>({actor:a,config,state,camera,weather:{windSpeed:32,windDirection:79}})};
  const h={actor:a,layout,walk,game:{},tools:{closeTray:passive},book:{},calls:{},ui,
    world:{group:new Group(),yaw:0,offset:new Vector3()},nookWalk:{places:new Map()},
    inRoom:world,interrupt:passive,emit:k=>record.events.push(k),
    api:{household:()=>record,homeIntent:passive,homeChange:c=>{record.toy=c.toy;},
      homeMotion:(action,seconds)=>a.play(action,seconds*1000,'',{mode:'hold'}),
      retrieveDone:()=>record.count++},company:{others:[],signal:k=>record.signals.push(k)},
    stopRoute(){const prev=this.trip;this.trip=null;walk.interrupt();prev?.onCancel?.();},
    goTo(point,opts){
      this.trip={source:'trip',...opts};
      return walk.follow(point,null,null,species,()=>{this.trip=null;opts.onArrive();},opts);
    }};
  if(world&&['collie','ragdoll'].includes(breed))walk.at={...walk.space.anchor({x:0,z:7.2}),y:0};
  h.world.group.scale.setScalar(1/dims.meter);
  scene.add(pet.group,h.world.group);
  const g=h.retrieve=new Retrieve(h,ui);
  h.contacts=new ToyContacts(h);
  g.controls=()=>{
    for(const k of ['panel','close','handle','caption','launch','hint','count','line'])g[k]=widget();
  };
  function tick(dt=.053){
    clock.t+=dt;
    camera.position.set(0,5.22,20);
    camera.lookAt(0,1.7,0);
    camera.updateMatrixWorld();
    a.homeRoute=a.nookAt=a.habitatGesture=a.stroll=null;
    a.homeYaw=walk.heading;
    if(world)h.contacts.tick(dt);
    if(h.company.member){
      h.age+=dt;
      for(const m of h.company.others)h.company.member(m,dt);
    }
    if(world&&walk.moving)walk.advance(a,dt);
    g.before(a,dt);
    a.update(dt);
    h.world.group.position.set(-walk.at.x/dims.meter,-walk.at.y/dims.meter,-walk.at.z/dims.meter);
    for(const obj of h.world.furniture?.values()||[])obj.visible=true;
    g.frame(camera);
    if(!g.active)return;
    const pos=g.layer.toy.position;
    assert(Number.isFinite(pos.x+pos.z+pos.y)&&pos.y>0,breed+' invalid toy pose');
    if(g.held>.999){
      const rig=g.player.rig;
      const lip=rig.head.localToWorld(rig.face.lip.clone()).multiplyScalar(dims.meter);
      if(world)lip.add(new Vector3(walk.at.x,walk.at.y,walk.at.z));
      const miss=Math.abs(hypot(lip.x-pos.x,lip.z-pos.z)-g.hold());
      assert(miss<.008&&Math.abs(lip.y-pos.y)<.049,breed+' '+g.id+' mouth contact '+
        JSON.stringify({held:g.held,phase:g.phase,u:g.elapsed,miss,lip,pos}));
      contacts++;
    }
    frames++;
  }
  tick();
  return {h,g,record,tick,config,scene};
}

for(const {id:breed} of core.BREEDS){
  const pet=buildPet(breed,.014),clock={t:0};
  for(const world of [false,true]){
    const {h,g,record,tick,config,scene}=gameFor(pet,breed,clock,world);
    for(const id of ids){
      assert(g.open(id));assert.equal(g.phase,'ready');
      assert(!g.open(id));
      const mesh=g.layer.toy;
      const source={...g.source};
      for(let i=0;i<17;i++)tick();
      const quick=id==='ball',short=id==='bird';
      const start=record.count;
      assert(g.throw(quick?0:short?14:-119,quick?0:short?-29:-185));
      assert.equal(g.pick(17,19),false,'throw must not disable floor taps');
      assert(!g.throw(3,4));
      const events=new Set();
      for(let i=0;i<690&&g.phase!=='won';i++){
        events.add(g.phase);
        tick([.074,.05,.039,.086][i%4]);
        assert.equal(g.layer?.toy,mesh,breed+' '+id+' lost mesh');
      }
      assert.equal(g.phase,'won',breed+' '+id+' '+world+' '+g.phase);
      for(const phase of ['fly','grab','back','drop'])assert(events.has(phase));
      assert.equal(record.count,start+1);
      assert.equal(record.toy,null);
      close(g.point.x,source.x);close(g.point.z,source.z);
      assert.equal(record.events.at(-1),'fetch');
      assert(record.signals.includes(id));
      g.finish();assert(!g.active);
      assert.equal(g.pick(17,19),false,'floor tap after fetch');
      assert.equal(scene.children.length,2);completed++;
    }
    if(world&&pet.rig.S.dog)for(const deck of [0,1]){
      // A player-owned legacy disc, plus a distinct copy on the same deck.
      const w=h.walk,item={type:'fetchDisc',q:0,color:1,id:564+deck};
      h.layout.items.push(item);
      if(deck){
        h.layout.plan=H.blueprint.preset('dog',true);
        H.blueprint.staircase(h.layout.plan,{x:0,z:-2},{x:0,z:-2},0);
        item.deck=1;
      }
      const x=deck?4:0,z=deck?-2:6.56,base=H.baseY(item);
      Object.assign(item,{x,z});
      const other={...item,id:566+deck,x:x-1.21};
      h.layout.items.push(other);
      w.setFloor(h.layout,w.space.radius);
      w.restore({x,z:z-.485,heading:0,deck},'dog');
      assert.equal(H.deckOf(w.at),deck);
      h.world.deck=deck;
      const original=new Group(),second=new Group();
      h.world.furniture=new Map([[item.id,original],[other.id,second]]);
      h.ui.snapshot=(()=>{
        const previous=h.ui.snapshot;
        return ()=>({...previous(),weather:{}});
      })();
      assert.equal(g.open('bird',item),false);
      assert.equal(g.open('disc',{...item}),false,'stale furniture');
      assert.ok(g.open('disc',item));
      for(let i=0;i<180&&g.phase!=='ready';i++)tick();
      assert.equal(g.phase,'ready');
      for(let i=0;i<16;i++)tick(.034);
      const n=record.count;
      assert.ok(!original.visible&&second.visible,'borrow only the selected disc');
      assert.ok(g.throw(0,0));
      assert.equal(record.toy?.item,item.id);
      assert.equal(H.deckOf(record.toy),deck);
      assert.ok(g.bound,breed+' short open throw must be reachable: '+JSON.stringify({at:w.at,heading:w.heading,origin:g.source,events:g.plan.events}));
      let maxHeight=0,gripped=false;
      const prev=g.layer.toy.position.clone();
      for(let i=0;i<720&&g.phase!=='won';i++){
        tick(1/60);
        assert.ok(!original.visible&&second.visible);
        assert.equal(H.deckOf(w.at),deck);assert(w.at.y>=base);
        maxHeight=Math.max(maxHeight,w.at.y-base);
        if(g.bound){
          const pos=g.layer.toy.position;
          assert.ok(pos.distanceTo(prev)<.089,breed+' abrupt disc correction');
          if(g.held>.999&&w.at.y-base>.04)gripped=true;
        }
        prev.copy(g.layer.toy.position);
      }
      assert.ok(gripped&&maxHeight>.055,breed+' air grip');
      assert.equal(record.count,n+1);
      assert.equal(record.toy,null);
      assert.equal(w.at.y,base);
      assert.equal(g.phase,'won');
      g.finish();
      tick();
      assert.ok(original.visible&&second.visible);
      interceptions++;
    }
    if(world&&breed==='siamese'){
      const n=record.count;
      assert(g.open('ball'));tick();assert(g.throw(0,0));
      for(let i=0;i<660&&g.phase!=='back';i++)tick();
      assert.equal(g.phase,'back');
      g.event('suspend');
      assert(!g.active,'Suspend must park a toy before another WebView frame is scheduled');
      config.floating=true;tick();
      assert(!g.active);assert.equal(record.toy?.id,'ball');
      config.floating=false;
      assert(g.open('ball'));
      assert(g.recovery);
      for(let i=0;i<660&&g.phase!=='won';i++)tick();
      assert.equal(g.phase,'won');
      assert.equal(record.count,n,'suspension should not farm XP');
      assert.equal(record.toy,null);
      g.finish();
      assert(g.open('bird'));tick();assert(g.throw(0,0));
      for(let i=0;i<660&&g.phase!=='back';i++)tick();
      assert.equal(g.phase,'back');
      g.event('call',{item:h.layout.items.find(f=>f.type==='sofa').id});
      assert(!g.active);
      assert.equal(record.toy?.id,'bird','recall onto furniture leaves the toy on a safe floor');
      assert(toySpace(h.layout,g.size.radius).free(record.toy));
      assert.equal(record.count,n);
    }
    g.dispose();
  }
  disposePet(pet);
}
let turns=0;
for(const [host,visitor] of [['siamese','bichon'],['golden','tuxedo'],['shiba','collie'],['devon','ragdoll']]){
  const pet=buildPet(host,.014),companion=buildPet(visitor,.014),clock={t:0};
  const {h,g,record,tick}=gameFor(pet,host,clock,true);
  const c=h.company=Object.assign(Object.create(Company.prototype),{home:h,others:[],menu:{}});
  h.retrieve=g;h.age=0;
  const a=new PetAnimator(companion.rig,companion,()=>clock.t);
  const m=c.make(core.createState(visitor),a);
  Object.assign(m,{node:new Group(),feet:{sample:passive,emit:passive},play:id=>a.play(id,12000,'',{mode:'hold'}),
    dog:!!companion.rig.S.dog,due:Infinity,leavesAt:Infinity});
  m.node.scale.setScalar(a.avatar.dimensions().meter);
  m.node.add(companion.group);h.world.group.add(m.node);
  h.walk.restore({x:0,z:7,heading:0},pet.rig.S.dog?'dog':'cat');
  m.walk.restore({x:1.53,z:7.21,heading:-1.45},m.dog?'dog':'cat');
  m.play('stand');tick();
  assert(g.open('ball'));
  for(let i=0;i<16;i++)tick();
  assert(g.throw(0,0));
  for(let i=0;i<700&&g.phase!=='won';i++)tick();
  assert.equal(g.score,1);
  c.others.push(m);
  for(let i=0;i<16;i++)tick();
  const origin={...h.walk.at};
  assert(g.throw(0,108));
  assert.equal(g.guest?.breed,visitor,host+' offers second turn to '+visitor);
  const mesh=g.layer.toy;
  let held=false;
  for(let i=0;i<700&&g.phase!=='won';i++){
    tick(.047);
    assert.equal(g.layer?.toy,mesh);
    assert.equal(H.gap(h.walk.at,origin),0);
    assert(H.gap(h.walk.at,m.at)>.55);
    if(g.held>.5){
      assert.equal(g.context().heldBy,visitor);
      held=true;
    }
  }
  assert(held);assert.equal(g.phase,'won');
  assert.equal(record.count,2);assert.equal(record.toy,null);
  assert.equal(m.fetch,null);assert.equal(g.guest,null);
  assert.equal(m.actor.habitatGesture,null);
  turns++;
  if(host==='siamese'){
    const total=record.count;
    // Start another visitor turn in the same room and interrupt it on
    // the way home. The guest releases ownership before the next frame.
    g.score=3;
    m.wish=null;m.walk.interrupt();m.due=Infinity;
    m.walk.restore({x:1.53,z:7.21,heading:-1.45},m.dog?'dog':'cat');
    for(let i=0;i<16;i++)tick();
    assert(g.throw(0,109));assert.equal(g.guest?.breed,visitor);
    for(let i=0;i<700&&g.phase!=='back';i++)tick(.047);
    assert.equal(g.phase,'back');
    g.event('call',{});
    assert(!g.active&&!m.walk.moving&&!m.fetch);
    assert.ok(record.toy&&record.toy.id==='ball');
    assert.equal(record.count,total);
    assert.ok(g.open('ball'));assert.equal(g.recovery,true);
    for(let i=0;i<700&&g.phase!=='won';i++)tick();
    assert.equal(g.phase,'won');
    assert.equal(record.count,total);
    assert.equal(record.toy,null);
  }
  g.dispose();disposePet(pet);disposePet(companion);
}
// A hand-aimed throw uses the exact preview object. Close the approach
// during release to model a blocked landing. Even an unreachable throw
// follows the whole arc; recall reverses it without granting a catch.
{
  const pet=buildPet('siamese',.014),clock={t:0};
  const {h,g,record,tick}=gameFor(pet,'siamese',clock,true);
  assert(g.open('ball'));
  for(let i=0;i<17;i++)tick();
  for(const automatic of [false,true]){
    const preview=g.preview(pullAim(-52,-136,.117,390,844,34));
    const lane=h.walk.space,route=lane.route;
    lane.route=()=>null;
    assert(g.throw(0,0,0,.117,preview));
    lane.route=route;
    assert.equal(g.plan,preview.plan);
    assert(g.stranded);
    for(let i=0;i<76&&g.phase==='fly';i++)tick(.069);
    assert.equal(g.phase,'stranded');
    assert.equal(g.launch.hidden,false);
    assert(H.gap(g.point,preview.plan.final)<1e-6);
    if(!automatic)g.recall();
    for(let i=0;i<150&&g.phase!=='ready';i++)tick(.078);
    assert.equal(g.phase,'ready');
    assert(H.gap(g.point,preview.plan.frames[0])<1e-6);
    assert.equal(record.toy,null);assert.equal(record.count,0);
    for(let i=0;i<15;i++)tick();
  }
  const shot=g.preview(pullAim(0,-34,0,390,844,11));
  assert(g.throw(0,0,0,0,shot));
  assert.equal(g.plan,shot.plan);
  for(let i=0;i<560&&g.phase!=='won';i++)tick();
  assert.equal(g.phase,'won');assert.equal(record.count,1);
  g.dispose();disposePet(pet);
}
console.log('Fetch:',completed,'returns,',interceptions,'air catches,',turns,'visitor turns,',frames,'frames,',contacts,'muzzle contacts,',checks,'swept toy segments, manual and timed recall');
