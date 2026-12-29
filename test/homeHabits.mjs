import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import core from '../shared/petCore.js';
import platform from '../shared/platform.js';
import model from '../shared/modelLink.js';
import local from '../shared/localSession.js';
import desktop from '../main/world.js';
import context from '../main/context.js';
import {homeGesture} from '../renderer/atHome.js';
import {Group,Vector3} from '../renderer/three.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';

Object.assign(globalThis,{QPetHabitat:H,QPetCore:core,QPetPlatform:platform,document:{hidden:false}});
const {Journey}=await import('../mobile/journey.js');
const {HomeLife}=await import('../mobile/homeLife.js');
const {floorLift}=await import('../mobile/floorContact.js');
globalThis.window={QPetHabitat:H,QPetCore:core,QPetPlatform:platform,QPetLocale:{register(){}}};
const {House}=await import('../mobile/house.js');
const noon=new Date(2026,10,12,13,5).getTime(),start={x:0,z:.4};
const now=Date.now;
Date.now=()=>noon;
const signatures={
  siamese:['table','sill'],british:['sofa','velvet'],orange:['dish','pantry'],
  american:['desk','patrol'],calico:['mirror','vanity'],tuxedo:['box','ambush'],
  ragdoll:['bed','blanket'],devon:['tree','firefly'],husky:['bench','north'],
  golden:['ball','fetch'],bichon:['nest','teddy'],collie:['ball','roundup'],
  samoyed:['flower','meadow'],shiba:['tent','den'],yorkie:['sofa','footfall']
};
const find=(layout,type)=>layout.items.find(i=>i.type===type);
const eyes=layout=>layout.memories?.siamese;
const empty=()=>new Proxy({eyes:1},{get:(o,k)=>o[k]??0});
const read=req=>JSON.parse(req.messages[1].content.split('\n')[0]);
const travel=(layout,state,item,swift=false)=>{
  const walk=new Journey(layout,.29),breed=core.getBreed(state.pet.breed);
  const actor={moves:{gait:{walkHz:1.16,stride:1.01}},avatar:{dimensions:()=>({step:.61})}};
  let count=0,arrived=0;
  const use=H.affordance(item,state.pet);
  assert.ok(walk.follow(null,item,use,breed.species,()=>arrived++,{swift}));
  while(walk.moving){
    const last={...walk.at},op=walk.sequence[0].mode;
    walk.advance(actor,.041,()=>{});
    assert.ok(++count<2000,'route did not finish');
    if(op!=='walk')continue;
    const dx=walk.at.x-last.x,dz=walk.at.z-last.z;
    const projection=dx*Math.sin(walk.heading)+dz*Math.cos(walk.heading);
    assert.ok(projection>=-1e-6,'backward skating at a corner');
    assert.ok(walk.space.clear(last,walk.at));
    assert.ok(Number.isFinite(actor.stroll.cadence));
    assert.ok(actor.stroll.cadence>=0&&actor.stroll.cadence<=1.16*2.63);
  }
  assert.equal(arrived,1);
  if(use==='ball')assert.ok(H.gap(walk.at,item)>=.62);
  return walk;
};
// Independent check against the deformed skin, including TRUNK's section
// interpolation. A white dog should not appear to float on just its ears.
function checkRoll(id){
  const pet=buildPet(id,.11),{rig}=pet;
  let clock=0,touches=0;
  const actor=new PetAnimator(rig,pet,()=>clock);
  actor.habits.next=actor.nextBlink=actor.nextEar[0]=actor.nextEar[1]=1e9;
  actor.setModifiers(core.createState(id),{size:1});
  actor.play('sniff',2200);
  const tick=()=>{clock+=1/24;actor.update(1/24);};
  for(let i=0;i<50;i++)tick();
  actor.play('roll',3700,'',{source:'habitat'});
  for(let i=0;i<88;i++){
    tick();
    if(Math.abs(actor.lastPose.flip)<.82)continue;
    rig.root.updateMatrixWorld(true);
    const {kit,face,torso}=rig;
    const m=torso.matrixWorld.elements,pos=torso.geometry.attributes.position.array;
    const sections=torso.material.uniforms.sections.value;
    let bottom=Infinity;
    for(let j=0;j<pos.length;j+=3){
      const y=pos[j+1],u=Math.max(0,Math.min(32,(y+1)*16));
      const k=Math.min(31,Math.floor(u)),a=sections[k],b=sections[k+1],t=u-k;
      const x=pos[j]*(a.x+(b.x-a.x)*t)+a.z+(b.z-a.z)*t;
      const z=pos[j+2]*(a.y+(b.y-a.y)*t)+a.w+(b.w-a.w)*t;
      bottom=Math.min(bottom,m[1]*x+m[5]*y+m[9]*z+m[13]);
    }
    const meter=actor.avatar.dimensions().meter;
    const head=kit.position.y-face.supportHeight(kit.quaternion);
    assert.ok(bottom*meter<.011&&bottom*meter>-.005,id+' floating or buried back '+bottom);
    assert.ok(head*meter<.007&&head*meter>-.012,id+' floating or buried cheek '+head);
    touches++;
  }
  assert.ok(touches>30);
  disposePet(pet);
}
// Older homes and props brought out of the basket can have a physical
// ball on the floor. Keep the rolling and carrying scenes exercised.
function withBall(){
  const layout=H.fresh();
  Object.assign(layout.items.find(f=>f.id===30),{type:'ball',q:0});
  return layout;
}
function homeFor(breed,type){
  const layout=withBall(),item=find(layout,type);
  const state=core.createState(breed),walk=travel(layout,state,item,breed==='tuxedo');
  const cues=[],actions=[];
  const config={experience:{quietNight:false}};
  const obj=new Group();
  if(H.catalog[item.type].use==='ball'){
    const shell=new Group();
    shell.name='rolling';shell.position.y=H.catalog[item.type].h/2;
    obj.add(shell);
  }
  const house={
    age:5,layout,walk,inRoom:true,book:{},tools:{},calls:{},
    ui:{free:()=>true,snapshot:()=>({state,config}),foley:s=>cues.push(s)},
    world:{position(){},furniture:new Map([[item.id,obj]]),traces:{shoo:()=>true}},
    api:{homeMind:()=>false,
      homeMotion:a=>actions.push(a),
      visitPlace(id,a){assert.equal(id,item.id);actions.push(a);return H.noteVisit(layout,breed,item,a);}},
    readMemory(){}
  };
  return {house,state,config,layout,item,actions,cues,life:new HomeLife(house)};
}

function trayTrip(breed,scenario){
  const state=core.createState(breed),layout=H.fresh(),tray=find(layout,'litter');
  const config={experience:{quietNight:false}},walk=new Journey(layout,.29);
  const actor={moves:{gait:{walkHz:1.16,stride:1.01}},mods:{},action:'stand',
    avatar:{dimensions:()=>({step:.5,radius:.29})}};
  const landings=[],visits=[];
  const h=Object.assign(Object.create(House.prototype),{
    age:0,enabled:true,layout,walk,book:{},game:{},world:{offset:new Vector3()},tools:{tell(){},closeTray(){}},
    calls:{animate(){}},feet:{emit:(kind,l,w,a,p,s,id)=>landings.push(id)},
    ui:{free:()=>true,stage:()=>true,snapshot:()=>({state,config})},
    api:{homeMind:()=>false,homeLayout:()=>layout,homeMotion(){},homeIntent(){},
      visitPlace(id,a){assert.equal(id,tray.id);visits.push(a);return H.noteVisit(layout,breed,tray,a);}}
  });
  h.life=new HomeLife(h);
  const done=scenario==='stale'?()=>null:scenario==='desktop'?()=>true:undefined;
  if(core.getBreed(breed).species==='dog'){
    assert.equal(h.move(tray),false);
    return;
  }
  assert.ok(h.move(tray,null,done,scenario==='call'));
  let tick=0;
  const frame=()=>{h.before(actor,1/30);assert.ok(++tick<760,breed+' '+scenario);};
  while(walk.moving&&!walk.inTray)frame();
  assert.ok(walk.inTray&&h.busy&&!h.available());
  while(walk.moving&&walk.sequence[0].mode!=='arrive')frame();
  frame();
  const entered=h.age;
  if(scenario==='desktop'){
    const expected=h.effect;
    for(let i=0;i<36;i++)frame();
    h.nativeArrival(tray.id,expected);
  }
  if(scenario==='sleep')state.sleeping=true;
  if(scenario==='ill')state.sick=true;
  if(scenario==='doze')state.doze={start:noon,end:noon+12000};
  if(scenario==='overlay')config.floating=true;
  if(scenario==='quiet')state.preferences={quiet:true};
  if(scenario==='touch')h.interrupt();
  while(walk.moving||walk.inTray)frame();
  assert.ok(h.age-entered<8,'tray trip failed to release the floor');
  assert.equal(walk.at.y,0);
  assert.ok(walk.space.free(walk.at)&&!walk.perch&&!h.effect);
  assert.deepEqual(visits,scenario==='stale'?[]:['stand']);
  if(['normal','call','desktop','quiet'].includes(scenario)){
    assert.deepEqual(landings,[tray.id,undefined]);
    assert.ok(H.gap(walk.at,tray)>1.2);
    assert.ok(h.age-entered>=4.8);
    assert.equal(h.move(tray),false);
  }
}
try {
  for(const {id,species} of core.BREEDS){
    trayTrip(id,'normal');
    if(species==='cat'){
      for(const mode of ['call','desktop','stale','touch','sleep','ill','doze','overlay','quiet'])trayTrip(id,mode);
    }
  }
  const old=H.fresh(),tray=find(old,'litter'),bed=find(old,'bed');
  old.likes.siamese={litter:22,bed:3};
  old.memories={siamese:{recent:[tray.id,bed.id],places:[{...tray,n:22},{...bed,n:3}]}};
  const upgraded=H.clean(old),cat=core.createState('siamese');
  assert.deepEqual(upgraded.likes.siamese,{bed:3});
  assert.equal(H.habits.interest(upgraded,cat.pet,noon).favorite,bed.id);
  H.noteVisit(upgraded,'siamese',tray,'stand',noon);
  const loaded=H.clean(upgraded);
  assert.deepEqual(loaded.likes.siamese,{bed:3});
  assert.deepEqual(loaded.memories.siamese.recent,[bed.id]);
  assert.ok(H.habits.trayReady(loaded,{breed:'british'},noon));
  assert.ok(H.habits.trayReady(loaded,cat.pet,noon+1200000));
  const trays={...loaded,items:[tray,{...tray,id:90,x:0}]};
  assert.deepEqual(H.choices(trays,cat.pet,start,20,noon+1000),[]);
  assert.equal(H.choose(trays,cat,start,null,()=>0,{now:noon+1000}),null);
  assert.ok(H.choose(trays,cat,start,null,()=>0,{now:noon+1200000}));
  const archive=H.fresh();
  const archiveCount=archive.items.length;
  archive.items.splice(archive.items.findIndex(f=>f.type==='mirror'),1);
  archive.nextId=Math.max(...archive.items.map(f=>f.id))+1;
  assert.equal(archive.items.length,archiveCount-1);
  assert.deepEqual(H.clean(archive),archive,'never inject a mirror into a furnished home');
  const shared=withBall();
  assert.equal(find(shared,'mirror').id,33);
  const table=find(shared,'table');
  assert.equal(H.habits.scene('siamese',{...table,x:2}),undefined);
  assert.equal(H.habits.availableScene('siamese',table,{isDay:false}),undefined);
  assert.equal(H.habits.availableScene('siamese',table,'rain'),undefined);
  assert.equal(H.habits.availableScene('samoyed',find(shared,'flower'),'rain'),'sunny');
  assert.equal(H.habits.scene('siamese',{type:'constructor'}),undefined);
  for(const key of ['constructor','__proto__','missing']){
    assert.equal(H.noteVisit(shared,key,table,'sit'),false);
    assert.equal(H.habits.character(key),undefined);
    assert.equal(H.habits.script(key),undefined);
    assert.equal(H.habits.sound(key),undefined);
    assert.equal(H.habits.likes(key,'bed'),1);
  }
  const unique=new Set(),played=new Set();
  assert.equal(core.BREEDS.length,Object.keys(signatures).length);
  for(const {id} of core.BREEDS){
    const [type,signature]=signatures[id];
    unique.add(signature);
    const {life,house,state,layout,item,cues,actions}=homeFor(id,type);
    let seen=0,other=0;
    for(let i=0;i<250;i++){
      const pick=H.choose(layout,state,start,null,()=>i/250);
      const story=H.habits.scene(id,pick);
      if(story&&story!=='reflection')seen++;else other++;
      assert.notEqual(H.choose(layout,state,start,pick.id,()=>i/250)?.id,pick.id);
    }
    assert.ok(seen>65&&other>55,id+' needs both a recognizable habit and room for variation');
    assert.equal(life.choose(item)?.id,signature);
    if(id==='samoyed'){
      const weight=sky=>H.habits.weight(layout,state.pet,item,noon,sky);
      assert.ok(weight('snow')>weight('clear')&&weight('clear')>weight('rain'));
    }
    const exercise=(f,script,id)=>{
      const {life,house,layout,item,actions,state,cues}=f;
      const use=H.affordance(item,state.pet);
      assert.ok(life.start(item,use,script));
      assert.equal(life.story.id,script.id,id+' safe arrival');
      const actor={homeYaw:house.walk.heading,viewAzimuth:.1};
      for(let frame=0;frame<Math.floor(script.duration*30);frame++){
        const age=frame/30;
        house.age=5+age;
        life.perform(actor,house.effect,age);
        const gesture=actor.habitatGesture;
        const pose=empty();
        homeGesture(pose,gesture,actor,house.effect.action);
        assert.ok(Object.values(pose).every(Number.isFinite),script.id+' non-finite pose');
        assert.equal(gesture.id,script.id);
        if(use==='ball'){
          const mesh=house.world.furniture.get(item.id);
          if(script.id==='fetch'||script.id==='cache'){
            const r=H.catalog[item.type].h/2;
            const shell=mesh.getObjectByName('rolling');
            const centre=shell.getWorldPosition(new Vector3());
            assert.equal(mesh.rotation.x,0,'floor shadow rotated with the ball');
            if(H.gap(item,centre)>.035)assert.ok(Math.abs(shell.quaternion.w)<.999);
            const y=H.baseY(item)+(item.y||0);
            const support=item.on?y:y+floorLift(layout,{x:centre.x,z:centre.z,y,deck:H.deckOf(item)});
            assert.ok(Math.abs(centre.y-r-support)<1e-6,'rolling ball lifted off the floor');
            assert.ok(H.gap(item,centre)<.28,'rolling ball escaped');
          }
        }
      }
      const expected=script.beats.map(([a])=>a);
      assert.deepEqual(actions,expected,id+' '+script.id);
      assert.equal(layout.memories[id].places[0].n,1);
      assert.equal(layout.likes[id][item.type],1,'one visit per script');
      assert.equal(life.choose(item),undefined,'cooldown ignored');
      for(const action of actions){
        assert.ok(model.canInWorld(action),action);
        if(house.walk.perch)assert.ok(model.canPerch(action),action+' unsafe on '+item.type);
      }
      if(script.id==='sill')assert.deepEqual(cues,['dove-wings','dove-coo','dove-coo','dove-wings']);
      else assert.equal(cues.length,0);
      life.finish(house.effect);
      assert.equal(life.story,undefined);
      played.add(script.id);
    };
    for(const site of layout.items){
      const key=H.habits.scene(id,site);
      if(!key||key==='reflection'&&played.has(key))continue;
      const test=homeFor(id,site.type);
      exercise(test,test.life.choose(test.item),id);
    }
    const st=state.stats.energy;
    state.stats.energy=17;
    assert.equal(life.choose(item),undefined);
    state.stats.energy=st;
    state.sleeping=true;
    assert.equal(life.choose(item),undefined);
    state.sleeping=false;
    H.noteVisit(shared,id,find(shared,type),'sit');
    H.noteVisit(shared,id,find(shared,type),'sit');
    const view=H.sense(shared,state.pet,start,{weather:{condition:'阵雪 PRIVATE',lat:4.321},
      story:signature,sound:'place',ownerActivity:'decorate'});
    const info={...view,secret:'PRIVATE'};
    for(const contextSize of [2048,4096,8192]){
      const req=model.requestBody('awake',state,noon,{contextSize},'','',0,{home:info,phase:'present'});
      assert.ok(context.estimate({messages:req.messages})+req.limit<=contextSize);
      assert.doesNotMatch(JSON.stringify(req.messages),/PRIVATE|4\.321/);
      if(contextSize===8192){
        const cues=read(req).居家感知;
        assert.equal(cues.天气,'雪');
        assert.equal(cues.正在做,H.habits.sceneName(signature));
        assert.equal(cues.刚听见,'家具落地');
        assert.equal(cues.常去角落,H.catalog[type].name);
        assert.ok(cues.可能感兴趣的玩法.some(([ref])=>ref===item.id));
      }
    }
    const req=(home,phase)=>model.requestBody('awake',state,noon,{contextSize:8192},'','',0,{home,phase});
    assert.equal(read(req(view,'away')).居家感知,undefined);
    const tainted={...info,interest:{sky:'PRIVATE',favorite:'PRIVATE',changed:['PRIVATE'],
      candidates:[{id:item.id,idea:'PRIVATE'},{id:'PRIVATE',idea:'sill'}]},sound:'PRIVATE',story:'PRIVATE'};
    assert.doesNotMatch(JSON.stringify(req(tainted,'present').messages),/PRIVATE/);
  }
  assert.equal(unique.size,15);
  for(const id of ['samoyed','husky'])checkRoll(id);
  assert.equal(Object.keys(shared.memories).length,15);
  for(const memory of Object.values(shared.memories))assert.equal(memory.places[0].n,2);
  assert.deepEqual(H.clean(shared),shared);
  // Fetch and hiding the toy use ordinary navigation. The carry fades
  // off at the destination, and redirecting a trip cannot leave a toy stuck.
  for(const breed of ['golden','shiba']){
    const {house,life,item,layout,state,actions}=homeFor(breed,'ball');
    const {walk}=house;
    const plan=life.choose(item);
    life.start(item,'ball',plan);
    const actor={moves:{gait:{walkHz:1.18,stride:1.15}},avatar:{dimensions:()=>({step:.48})}};
    house.move=(item,target,callback,_,opts)=>walk.follow(target,item,item&&H.affordance(item,state.pet),'dog',callback,opts);
    const random=Math.random;
    try{Math.random=()=>.97;life.finish(house.effect);}
    finally{Math.random=random;}
    assert.equal(life.follow.breed,breed);
    if(breed==='shiba')assert.equal(life.follow.object.id,layout.traces.shiba.toy[0].id);
    house.age+=.65;
    assert.ok(life.continueTrip());
    let frames=0,carried=0;
    while(walk.moving){
      walk.advance(actor,.074,()=>{});
      if(actor.stroll.carry===1)carried++;
      assert.ok(++frames<1400);
    }
    assert.ok(carried>10);
    if(breed==='golden')assert.equal(actions.at(-1),'lovie');
    assert.equal(actor.stroll.carry,0);
    walk.follow({x:.45,z:2.8},null,null,null,()=>{});
    assert.ok(walk.sequence.every(s=>!s.toy));
    walk.cancel();
  }
  const found=homeFor('golden','rug');
  const toy=found.life.choose(found.item,{toy:true});
  assert.equal(toy.id,'rediscover');
  assert.ok(found.life.start(found.item,'soft',toy));
  found.house.age+=2.3;
  found.life.perform({},found.house.effect,2.3);
  assert.equal(found.actions.at(-1),'lovie');
  assert.equal(found.layout.memories.golden.places[0].n,1);
  played.add(toy.id);
  // A real window shoo takes precedence over all later pecks and coos.
  const p=homeFor('siamese','table');
  p.life.start(p.item,'perch',p.life.choose(p.item));
  for(let frame=1;frame<89;frame++){
    p.house.age=5+frame/30;
    p.life.perform({},p.house.effect,frame/30);
  }
  assert.ok(p.life.shoo(4,7));
  assert.equal(p.life.shoo(4,7),false);
  assert.equal(p.actions.at(-1),'look_back');
  assert.deepEqual(p.cues,['dove-wings','dove-coo','dove-wings']);
  const actor={homeYaw:-1.43,viewAzimuth:.08};
  p.house.age+=1.1;
  p.life.perform(actor,p.house.effect,p.house.age-5);
  const look=empty();
  homeGesture(look,actor.habitatGesture,actor,'look_back');
  assert.ok(Math.abs(actor.homeYaw+look.yaw+look.look-actor.viewAzimuth)<.15);
  p.config.floating=true;
  p.life.perform(actor,p.house.effect,p.house.age-5);
  assert.equal(p.life.story,undefined);
  const forgot=homeFor('orange','dish');
  forgot.life.hear('PRIVATE');
  assert.equal(forgot.life.sound,undefined);
  forgot.life.hear('serve');
  assert.equal(forgot.life.sound,'serve');
  const hear={mods:{},action:'sit'};
  forgot.life.listen(hear,.06);
  assert.equal(hear.habitatGesture.weight,1);
  forgot.life.cue.at=noon-32000;
  assert.equal(forgot.life.sound,undefined);

  // The owner can move, recolour and tidy furniture. Actual visits are
  // authoritative and remain isolated when switching between animals.
  for(let i=0;i<50;i++)H.noteVisit(shared,'siamese',table,'sit');
  for(const f of shared.items.slice(0,16))H.noteVisit(shared,'siamese',f,'sit');
  assert.equal(eyes(shared).places.length,8);
  assert.equal(eyes(shared).recent.length,4);
  assert.equal(eyes(shared).places.find(p=>p.id===table.id).n,30);
  const reuse=structuredClone(shared);
  reuse.items.find(i=>i.id===table.id).type='lamp';
  assert.ok(!eyes(H.clean(reuse)).places.some(r=>r.id===table.id));
  let saved;
  const session=new local.LocalSession({now:()=>noon,
    data:{version:1,state:core.createState('american'),config:{littleWorld:true,habitat:shared}},
    write:value=>{saved=structuredClone(value);return true;}});
  const edit=structuredClone(session.config.habitat);
  const desk=find(edit,'desk');
  const visits=edit.likes.american.desk;
  desk.color=(desk.color+1)%6;
  assert.ok(session.visitPlace(desk.id,'listen'));
  assert.ok(session.furnish(edit));
  const restored=H.clean(saved.config.habitat);
  assert.equal(restored.likes.american.desk,visits+1);
  assert.deepEqual(restored.memories.american.recent,[desk.id]);
  assert.deepEqual(H.habits.news(restored,noon+20),[desk.id]);
  assert.equal(H.habits.news(restored,noon+180000),undefined);
  const notice=H.investigate(restored,session.state,{kind:'decorate',at:noon},start,()=>.78);
  assert.equal(notice.item.id,desk.id);
  assert.equal(H.investigate(restored,session.state,{kind:'decorate',at:noon},start,()=>.99),null);
  assert.equal(session.visitPlace(tray.id,'lie',6),false);
  assert.ok(session.visitPlace(tray.id,'stand',4.8));
  assert.equal(session.visitPlace(tray.id,'stand',4.8),false);

  // Renderer-managed native routines and model-managed arrivals use different
  // first beats. Each route writes exactly once, stale acks write nothing.
  const state=core.createState('british'),sent=[];
  const room=new desktop.DesktopWorld({
    current:()=>({state}),connected:()=>true,present:()=>true,changed(){},
    send:e=>sent.push(e),pose:()=>true,weather:()=>({condition:'多云'})
  });
  room.set(true);
  const id=find(room.data.habitat,'sofa').id;
  const fire=(op,params)=>room.command(op,{serial:room.serial,withMemory:true,...params});
  const land=value=>{
    assert.ok(room.requestVisit(id,noon+5000,()=>value));
    const done={...sent.at(-1),success:true};
    const result=fire('arrive',done);
    assert.equal(fire('arrive',done),false);
    return result;
  };
  assert.equal(land(undefined),false);
  assert.deepEqual(land(false),{ok:true,native:true});
  assert.deepEqual(room.data.habitat.likes,{});
  const started=fire('visit',{id,action:'loaf_paws',seconds:7});
  assert.equal(started.records.likes.british.sofa,1);
  assert.equal(started.records.traces.british.fur[0].id,id);
  assert.equal(fire('motion',{action:'yawn',seconds:3}),true);
  assert.equal(started.records.memories.british.places[0].n,1);
  assert.equal(land(true).records.likes.british.sofa,2);
  fire('report',{x:.1,z:.15,story:'velvet',perch:id,sound:'cook'});
  const world=room.sense();
  assert.equal(world.story,'velvet');
  assert.equal(world.sound,'cook');
  assert.equal(world.interest.sky,'cloud');
  assert.equal(fire('motion',{action:'roll',seconds:3}),false);
  const trayPose=action=>fire('visit',{id:tray.id,action,seconds:4.8});
  assert.equal(trayPose('loaf'),false);
  assert.ok(trayPose('stand').ok);
  assert.equal(trayPose('stand'),false);
  assert.ok(!room.sense().items.some(f=>f.type==='litter'));
  room.set(false);
  assert.equal(room.sense(),undefined);
  console.log('Home life: 15 personalities, '+played.size+' furniture routines, gaze, motion, weather, memory, privacy, desktop arrivals and touch saves passed.');
} finally { Date.now=now; }
