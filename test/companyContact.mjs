import assert from 'node:assert/strict';
import {Group,Vector3} from '../renderer/three.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import {contactFrame} from '../mobile/companyContact.js';
import core from '../shared/petCore.js';
import H from '../shared/habitat.js';
import locale from '../shared/locale.js';
import {footContacts} from '../renderer/pawTiming.js';
import {seatBack} from '../mobile/seatPlaces.js';

const close=(a,b,why)=>assert.ok(Math.abs(a-b)<1e-6,why+' '+a+' vs '+b);
const anchor=new Vector3();
let checks=0,brushChecks=0;
for(const {id} of core.BREEDS){
  const pet=buildPet(id,.012),rig=pet.rig;
  const actor=new PetAnimator(rig,pet,()=>2.42);
  const apply=actor.avatar.apply.bind(actor.avatar);
  let framePose;
  actor.avatar.apply=(a,pose,gait,post)=>{framePose=()=>apply(a,{...pose},gait,post,0);};
  const room=new Group(),node=new Group(),m={node,actor};
  room.add(node);node.add(pet.group);
  const {meter}=actor.avatar.dimensions();
  node.scale.setScalar(meter);room.scale.setScalar(1/meter);
  actor.setModifiers(core.createState(id),{size:.89},{awake:1});
  pet.group.traverse(o=>{
    if(o.material?.defines?.HAIR)assert.equal(o.material.uniforms.contactFrame,rig.brush.contactFrame);
  });
  for(const pose of ['sit','lie','stand','sniff']){
    actor.play(pose,6000,'',{mode:'hold'});actor.blendFrom=null;
    actor.update(.016);
    const sample=()=>{
      contactFrame(m);
      framePose();
      contactFrame(m,true);
      const frame=rig.brush.contactFrame.value;
      const origin=node.getWorldPosition(anchor);
      close(frame.x,origin.x,id+' contact x');
      close(frame.y,origin.y,id+' contact y');
      close(frame.z,origin.z,id+' contact z');
      close(frame.w,room.scale.y*meter,id+' contact units');
      return [rig.ribbon,rig.bell,rig.ornament].filter(Boolean).flatMap(o=>{
        const world=o.getWorldPosition(new Vector3());
        if(o===rig.bell)close(world.distanceTo(rig.gleam.value),0,'pendant');
        if(o===rig.ribbon)close(world.distanceTo(rig.throat.value),0,'neck');
        return [...node.worldToLocal(world).toArray(),...o.scale.toArray()];
      });
    };
    room.position.set(0,0,0);node.position.set(0,0,0);
    const floor=sample();
    for(const [host,guest] of [[.41,.016],[1.425,0],[0,.41],[.65,.65],[1.783,.41]]){
      room.position.set(1.54/meter,-host/meter,.15/meter);
      node.position.set(-.65,guest,-1.06);
      const other=sample();
      floor.forEach((v,i)=>close(v,other[i],id+' '+pose+' at '+host+'/'+guest));
      // The host can leap after the visitor has sampled the frame.
      room.position.y-=.87;
      contactFrame(m,true);
      close(rig.brush.contactFrame.value.y,node.getWorldPosition(anchor).y,'frame');
      close(rig.gleam.value.distanceTo(rig.bell.getWorldPosition(anchor)),0,'pendant');
      checks++;
    }
  }
  // Exercise the rendered curve, not just the seat reservation or the
  // eight control points. An arched tail can vanish through the middle of
  // the sofa even when the base and tip are both on the correct side.
  let spline;
  rig.kit.traverse(o=>{
    if(o.material?.defines?.BRUSH_TAIL)spline=o.material.uniforms.frame.value;
  });
  assert.equal(spline.length,21);
  const point=new Vector3();
  for(const q of [0,1,2,3])for(const pad of [-.414,0,.414]){
    const sofa={type:'sofa',x:-1.43,z:2.21,q};
    const at=H.local(sofa,pad,pad===0?.11:.169),yaw=q*Math.PI/2;
    const landing=seatBack({at,sequence:[{mode:'leap',to:at,support:sofa}]});
    const rest=seatBack({at,perch:sofa,sequence:[]});
    assert.deepEqual(landing,rest);
    assert.equal(seatBack({at,perch:{...sofa,type:'bed'}}),null);
    for(const size of [.91,1])for(const action of ['stand','sit','lie','sniff']){
      actor.setModifiers(core.createState(id),{size},{awake:1});
      actor.play(action,6000,'',{mode:'hold'});actor.blendFrom=null;
      for(const turn of [Math.PI,Math.PI/2,.54,0,-.54]){
        actor.seatBack=rest;
        actor.homeYaw=yaw+turn;
        actor.update(.016);framePose();
        rig.kit.updateMatrix();rig.root.updateMatrix();
        for(const joint of spline){
          point.setFromMatrixPosition(joint).applyMatrix4(rig.kit.matrix).applyMatrix4(rig.root.matrix);
          const depth=rest.gap+meter*(point.x*rest.s+point.z*rest.c);
          assert.ok(depth>.018,[id,q,pad,size,action,turn,depth]);
          brushChecks++;
        }
      }
    }
    actor.seatBack=null;
    framePose();
    assert.equal(rig.seatBack,null);
  }
  disposePet(pet);
}
console.log('Sofa tail clearance: '+brushChecks+' spline samples across sizes and orientations.');
console.log('Guest contact: '+checks+' furniture/pose pairs across all '+core.BREEDS.length+' breeds.');

// Regression for different host and guest animation clocks. Sample the real
// skeletons in both roles at 120, 90 and 60 Hz with an occasional long frame.
// The timing below measures CPU simulation, not Android GPU frame rate.
Object.assign(globalThis,{window:globalThis,QPetHabitat:H,QPetCore:core,QPetLocale:locale,QPetPlatform:{night:()=>false}});
const {Company}=await import('../mobile/company.js');
const {Footfalls}=await import('../mobile/footfalls.js');
const {Journey}=await import('../mobile/journey.js');
const {watch}=await import('../mobile/sharedOuting.js');
// Drive the actual front paws, not just the animation selector. Both
// animals see the same fish. Paw contact is staggered and stays on the
// near side of the glass after allowing for the depth of the toe pads.
for(const {id,species} of core.BREEDS){
  let time=0;
  const p=buildPet(id,.012),actor=new PetAnimator(p.rig,p,()=>time),state=core.createState(id);
  state.pet.personality='curious';
  actor.setModifiers(state,{size:1},{awake:1});
  actor.play('sit',14000,'',{mode:'hold'});actor.blendFrom=null;
  const world={t:0};
  for(const paw of [-1,1]){
    const w={at:{x:.414*paw,z:.70},heading:Math.PI},visit={item:{type:'aquarium',x:0,z:0,q:0},index:paw<0?1:0};
    const foot=p.rig.legs.find(l=>l.front&&l.s===paw).foot;
    let y=0,peak=0;
    for(let j=0;j<105;j++){
      const age=j/24;
      time+=1/24;world.t=age;
      watch({world},actor,visit,age,10-age,w,state.pet);
      actor.update(1/24);
      const tip=foot.getWorldPosition(anchor).multiplyScalar(.174);
      assert(tip.z+.051<.38,id+' must stay outside the pane');
      if(tip.y>y){y=tip.y;peak=age;}
    }
    if(species==='cat'){
      assert(y>.515&&y<.565,id+' reaches the glass above the bottom rail');
      assert((paw===1&&peak<2.6)||(paw===-1&&peak>3.2),id+' alternate paws');
    }else assert(y<.25,id+' watches from the floor');
  }
  disposePet(p);
}
const timeline=[];
let audible=0;
for(const [owner,visitor] of [['siamese','husky'],['husky','siamese']]){
  const layout={...H.fresh(),items:[],plan:H.blueprint.preset('cat',true)};
  let time=0;
  const pet=buildPet(owner,.014),guest=buildPet(visitor,.014);
  const hostActor=new PetAnimator(pet.rig,pet,()=>time),actor=new PetAnimator(guest.rig,guest,()=>time);
  const state=core.createState(owner),partner=core.createState(visitor);
  for(const [a,s] of [[hostActor,state],[actor,partner]]){
    a.setModifiers(s,{size:1},{awake:1});a.play('stand',12000,'',{mode:'hold'});
  }
  const world={group:new Group()};
  const cues=[];
  const ui={snapshot:()=>({state,config:{experience:{}}}),foley:(kind,p)=>cues.push([p.breed,p.paw,kind])};
  const h=ui.home={world,layout,ui,actor:hostActor,age:0,tools:{},game:{},api:{},feet:new Footfalls(ui),
    walk:new Journey(layout,hostActor.avatar.dimensions().radius)};
  const c=Object.assign(Object.create(Company.prototype),{home:h,others:[],menu:{},gatherUntil:0});
  const m=c.make(partner,actor);
  Object.assign(m,{node:new Group(),feet:new Footfalls(ui),joined:0,due:Infinity,leavesAt:Infinity,socialAt:Infinity});
  c.others.push(m);
  world.group.add(m.node);m.node.add(guest.group);
  m.node.scale.setScalar(actor.avatar.dimensions().meter);
  const meter=hostActor.avatar.dimensions().meter;
  world.group.scale.setScalar(1/meter);
  const hist={};
  for(const dist of [6,1.8]){
    h.walk.at={x:-dist/2,y:0,z:0};m.walk.at={x:dist/2,y:0,z:0};
    for(const j of [m.walk,h.walk]){j.sequence=[];j.heading=Math.PI;j.speed=0;}
    for(let n=0;n<165;n++){
      const dt=[1/120,1/90,1/60,.021,1/90,.031][n%6];
      time+=dt;h.age=time;c.home.navigator={subject:n>90?m:null};
      const start=performance.now();
      if(n===25)for(const j of [m.walk,h.walk])assert(j.follow({x:j.at.x,z:-5.5}));
      const before=[hostActor.phase,actor.phase];
      hostActor.stroll=null;
      if(h.walk.moving)h.walk.advance(hostActor,dt);
      hostActor.homeYaw=h.walk.heading;
      c.member(m,dt);hostActor.update(dt);
      close(hostActor.now,actor.now,'host and guest sample one clock');
      close(hostActor.ambientTime,actor.ambientTime,'no dropped idle updates');
      world.group.position.set(-h.walk.at.x/meter,0,-h.walk.at.z/meter);
      contactFrame(m,true);
      cues.length=0;
      h.feet.sample(layout,h.walk,hostActor);
      c.sample(dt);c.sample(dt);
      const row={dt,owner,visitor,dist,focus:n>90?visitor:owner,beats:[...cues]};
      const expected=[];
      for(const [i,rig] of [hostActor,actor].entries()){
        const p=rig.avatar.anchor('pawR'),limb=rig.rig.legs[0].foot;
        const q=limb.getWorldPosition(anchor);
        const stride=footContacts(rig,before[i]);
        for(const step of stride)expected.push([i?visitor:owner,step.paw,step.kind]);
        const record=row[i?'guest':'host']={at:{...(i?m.walk:h.walk).at},time:rig.now,phase:rig.phase,
          paw:[p.x,p.y,p.z],joint:[q.x,q.y,q.z],contacts:stride.map(s=>s.paw)};
        assert.ok([...record.paw,...record.joint,record.time,record.phase].every(Number.isFinite));
        if(stride.length){hist[i]=(hist[i]||0)+stride.length;audible+=stride.length;}
      }
      assert.deepEqual(cues,expected);
      row.simulationMs=performance.now()-start;timeline.push(row);
    }
  }
  assert(hist[0]>6&&hist[1]>6);
  disposePet(pet);disposePet(guest);
}
if(process.env.QPET_COMPANY_AUDIT==='1'){
  const {mkdirSync,writeFileSync}=await import('node:fs');
  mkdirSync('dist/v140',{recursive:true});
  writeFileSync('dist/v140/company-frames.json',JSON.stringify(timeline));
}
console.log('Companion timing: '+timeline.length+' paired frames and '+audible+' audible contact events, roles and focus swapped.');
