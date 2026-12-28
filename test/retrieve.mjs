// Real actor, real Journey, real prop. Only the surrounding window and
// persistence adapter are stubbed. No Chromium profile or user save needed.
import assert from 'node:assert/strict';
import {PerspectiveCamera,Group,Scene,Vector3} from '../renderer/three.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import H from '../shared/habitat.js';
import core from '../shared/petCore.js';
globalThis.QPetHabitat=H;
const {Journey}=await import('../mobile/journey.js');
const {Retrieve}=await import('../mobile/retrieve.js');
const {atTime,throwAim,toySpace,flight,putDown,doorstep,toySize}=await import('../mobile/toss.js');
const {PI,cos,sin,hypot}=Math;
const ids=['bird','disc','ball'];
let frames=0,checks=0,completed=0,contacts=0;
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
globalThis.window={addEventListener:passive};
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
  scene.add(pet.group,h.world.group);
  const g=new Retrieve(h,ui);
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
    if(world&&walk.moving)walk.advance(a,dt);
    g.before(a,dt);
    a.update(dt);
    h.world.group.position.set(-walk.at.x/dims.meter,0,-walk.at.z/dims.meter);
    g.frame(camera);
    if(!g.active)return;
    const pos=g.layer.toy.position;
    assert(Number.isFinite(pos.x+pos.z+pos.y)&&pos.y>0,breed+' invalid toy pose');
    if(g.held>.999){
      const lip=a.rig.head.localToWorld(a.rig.face.lip.clone()).multiplyScalar(dims.meter);
      if(world)lip.add(new Vector3(walk.at.x,0,walk.at.z));
      const miss=Math.abs(hypot(lip.x-pos.x,lip.z-pos.z)-g.hold());
      assert(miss<.008&&Math.abs(lip.y-pos.y)<.049,breed+' '+g.id+' mouth contact');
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
console.log('Fetch:',completed,'returns,',frames,'frames,',contacts,'muzzle contacts,',checks,'swept toy segments');
