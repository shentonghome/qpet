import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera} from '../renderer/three.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import {framePet} from '../renderer/framing.js';
import {startle} from '../renderer/expressions/feelings.js';
import {tales,personalTale} from '../renderer/tales.js';
import {Atmosphere} from '../renderer/atmosphere.js';
import {invitedVisitor} from '../renderer/visitors.js';
import platform from '../shared/platform.js';
import core from '../shared/petCore.js';
import agency from '../shared/agency.js';

const env={visitors:true,scenery:true,mood:60,energy:77};
const screens=[[284,282],[240,411],[664,319]];
assert.equal(Object.keys(tales).length,core.BREEDS.length);
assert.equal(Object.keys(personalTale).length,core.BREEDS.length);
assert.equal(invitedVisitor('我今天被小老鼠吓到了','british'),undefined);
assert.equal(invitedVisitor('惊喜盒','siamese'),'thiefMouse');
assert.equal(invitedVisitor('惊喜盒','devon'),'hatchling');
let checks=0,plots=0;
function model(s,id){
  const t=Date.now(),before=JSON.stringify(s);
  assert(!agency.rememberVisitor(s,'another-pet',id,'watched',t));
  for(const bad of [null,'__proto__','constructor','未知','toString',{}]){
    assert(!agency.rememberVisitor(s,s.pet.breed,bad,'found',t));
    assert(!agency.rememberVisitor(s,s.pet.breed,id,bad,t));
  }
  assert.ok(agency.rememberVisitor(s,s.pet.breed,id,'found',t));
  assert.ok(agency.summary(s,t).includes(platform.guests[id]));
  assert.ok(!agency.summary(s,t,false).includes(platform.guests[id]));
  assert.ok(!agency.summary(core.createState(s.pet.breed),t).includes(platform.guests[id]));
  assert.ok(!agency.summary(s,t+481000).includes(platform.guests[id]));
  assert.equal(JSON.stringify(s),before);
  for(const emotion of ['wary','relieved','bashful','disappointed']){
    const plan={steps:[{action:'sit'}]};
    agency.arrange(plan,[{name:'plan_actions',args:{steps:[{action:'sit',emotion}]}}]);
    assert.equal(plan.steps[0].tone.emotion,emotion);
    assert.ok(agency.expressionSchema.emotion.enum.includes(emotion));
  }
}

function body(pet){
  const {rig,breed}=pet;
  let now=0;
  const a=new PetAnimator(rig,pet,()=>now);
  a.play('sit',34000,'',{mode:'hold'});
  function advance(n){
    for(let i=0;i<n;i++){now+=1/40;a.update(1/40);}
    return a.lastPose;
  }
  const baseline=advance(24);
  for(const key of ['sleeping','sick']){
    a.mods[key]=true;assert.equal(startle(a),false);a.mods[key]=false;
  }
  a.vitals.quiet=true;assert.equal(startle(a),false);a.vitals.quiet=false;
  assert(startle(a,1,-1));
  assert(!startle(a,1,1));
  const p=advance(20);
  assert(p.hackles>(rig.S.dog?.4:.94),breed+' nape');
  assert(Math.abs(p.brace-1)<.01);
  assert(rig.S.dog?p.tailPuff<.1&&p.arch<.09:p.tailPuff>.75&&p.arch>.51);
  // Compare to this pet's iris under the same ambient light.
  assert(p.pupil>baseline.pupil+.45,breed+' did not dilate '+baseline.pupil+' -> '+p.pupil);
  assert.equal(rig.brush.hackles.value.x,p.hackles);
  assert.equal(rig.brush.hackles.value.y,p.tailPuff);
  for(const l of rig.legs){
    assert.ok(l.foot.position.y>=.14&&l.foot.position.y<.238,breed+' paws must stay grounded');
  }
  a.play('pet',2100,'',{touch:{part:'head',style:'pleased'}});
  const comfort=advance(33);
  assert.ok(comfort.hackles<.01 && comfort.eyes<.54,breed+' deflated and blinked after touch');
  advance(102);assert.equal(a.alarm,null);
  assert.equal(rig.brush.hackles.value.length(),0);
  assert.ok(startle(a));
  advance(264);assert.equal(a.alarm,null,breed+' can relax alone');
  assert.equal(rig.brush.hackles.value.length(),0);
  for(const fragment of ['startled','wary','relieved','bashful','disappointed']){
    assert(platform.fragments[fragment]);
    a.facePreview={fragment,strength:.73};
    a.play('idle',6500,'',{mode:'hold'});
    const pose=advance(28);
    for(const key of ['nod','tilt','gazeX','eyes','pupil','ears','smile','earBack','tailPuff'])
      assert(Number.isFinite(pose[key]),breed+' '+fragment+'/'+key);
  }
}

function story(pet,id,branch,screen){
  let now=0;
  const {breed,rig}=pet, messages=[];
  const room=new Scene(),camera=new PerspectiveCamera(26,screen[0]/screen[1],.1,80);
  const view={};
  const actor=new PetAnimator(rig,pet,()=>now);
  actor.play('sit',20000,'',{mode:'hold'});
  const [width,height]=screen,unit=Math.min(width,height)*.5;
  const canvas={getBoundingClientRect:()=>({left:27,top:18,width,height})};
  const fx=new Atmosphere(room,()=>now,()=>branch==='auto'?.17:.82,(...args)=>messages.push(args));
  fx.invite(id,branch!=='auto',true,branch!=='lab');
  const {game}=tales[id],obj=fx.feature.obj;
  let taps=0,seen=0,peak=0,shots=0;
  const expected=game==='hide'?{auto:'tracked',retry:'retry',early:'found'}:
    game==='box'?{auto:'surprise',early:'peek',late:'settle'}:{auto:'perched',early:'beckon',late:'send'};
  const timing=game==='hide'?[4.39,5.61]:branch==='late'?[5.24]:[2.34];
  for(let frame=0;frame<220&&fx.feature;frame++){
    const dt=.072;
    now+=dt;actor.update(dt);
    framePet(camera,actor,dt,view);
    camera.updateMatrixWorld();
    fx.update(camera,actor,env);
    const p=actor.lastPose,m=actor.moment;
    if(!fx.feature)break;
    assert(m?.story);
    if(game==='box' && branch==='late' && taps && now<5.58)
      assert(actor.alarm?.comfort>0,id+' settles when the visitor is tapped');
    if(m.close>.442)shots++;
    peak=Math.max(peak,p.hackles||0);
    for(const key of ['nod','tilt','yaw','look','gazeX','gazeY','eyes','pupil','wag','earBack'])
      assert(Number.isFinite(p[key]),id+'/'+branch+'/'+key);
    assert(Math.abs(p.tilt)<.287,id+' head roll');
    assert(camera.position.toArray().concat(camera.quaternion.toArray()).every(Number.isFinite));
    assert.ok(rig.tail.every(pt=>pt.toArray().every(Number.isFinite)));
    if(obj.targets.length){
      seen++;
      assert.equal(fx.at(0,0,canvas,true),false);
      if(branch!=='auto'&&branch!=='lab'&&now>timing[taps]){
        const mark=game==='hide'?obj.targets.find(x=>x.choice===(branch==='retry'&&!taps?-obj.winner:obj.winner)):obj.targets[0];
        assert(mark,id+' expected tappable actor');
        const x=27+width*.5+mark.x*unit,y=18+height*.5-mark.y*unit;
        assert.equal(fx.at(x,y,canvas),true);
        assert.equal(fx.at(x,y,canvas,true),true);
        assert.equal(fx.at(x,y,canvas,true),false,'no double tap');
        taps++;
      }
    }
    checks++;
  }
  assert(seen>8 && shots>5,id+' visible target and reaction close-up');
  assert.equal(taps,branch==='auto'||branch==='lab'?0:branch==='retry'?2:1,
    id+' '+branch+' '+screen.join('x')+' missed hit, count '+taps);
  assert.equal(room.children.length,0);
  assert.equal(actor.moment,null);
  assert.deepEqual(messages,branch==='lab'?[]:[[breed,id,expected[branch]]]);
  if(game==='box'){
    assert(branch==='early'?peak===0:peak>.39,id+' surprise choice');
  }
  plots++;
}

for(const {id:breed} of core.BREEDS){
  const id=personalTale[breed];
  assert.equal(invitedVisitor('来个彩蛋',breed),id);
  for(const alias of tales[id].names)assert.equal(invitedVisitor(alias,breed),id);
  const state=core.createState(breed);
  model(state,id);
  const pet=buildPet(breed);
  try{
    body(pet);
    const modes=['auto','early',tales[id].game==='hide'?'retry':'late','lab'];
    for(const [i,mode] of modes.entries())story(pet,id,mode,screens[i%3]);
  }finally{disposePet(pet);}
  const actor={breed,action:'idle',triggerNotice(){}};
  let clock=0;
  const scene=new Scene(),fx=new Atmosphere(scene,()=>clock,()=>.22);
  const cam=new PerspectiveCamera(26,1,.1,80);
  cam.position.set(0,2,14);cam.lookAt(0,2,0);
  const visit=(extra={})=>{
    clock=fx.nextVisit+1;
    fx.update(cam,actor,{...env,...extra});
    const name=fx.feature?.kind;
    fx.clear();
    return name;
  };
  assert.equal(visit({away:true}),undefined);
  assert.equal(visit({surprisesReady:false}),undefined);
  for(const patch of [{sick:true},{energy:8},{mood:11}])assert.notEqual(visit(patch),id);
  const own=Array.from({length:15},()=>visit());
  assert(own.includes(id),breed+' reached its own episode');
  assert(own.every(k=>!Object.hasOwn(tales,k)||k===id));
  const visits=own.map((kind,i)=>kind===id?i:-1).filter(i=>i>=0);
  assert(visits.slice(1).every((n,i)=>n-visits[i]>=3));
}
console.log('Guest stories:',plots,'endings and preview runs,',checks,'pose and projection frames. Per-pet privacy, reassurance, coat, scheduling and cleanup passed.');
