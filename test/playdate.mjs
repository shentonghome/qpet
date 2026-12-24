import assert from 'node:assert/strict';
import * as T from '../renderer/three.js';
import {PetAnimator} from '../renderer/animator.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {Playdate} from '../renderer/playdate.js';
import {framePet} from '../renderer/framing.js';
import core from '../shared/petCore.js';
import visits from '../shared/visits.js';

const scene=new T.Scene();
const pets=core.BREEDS.map(({id})=>buildPet(id,.009));
const nose=a=>a.rig.head.localToWorld(a.rig.face.noseTip.clone());
const pos=a=>a.rig.head.getWorldPosition(new T.Vector3());
const foot=(a,s)=>a.rig.legs.find(l=>l.front&&l.s===s).foot.getWorldPosition(new T.Vector3());
const axis=(p,c)=>p.clone().project(c);
let count=0,maxGap=0,minGap=1;
const cases=['nap','ball','greet','mimic'];
const bad=[];
for(const a of pets)for(const b of pets){
  if(a===b)continue;
  count++;
  const camera=new T.PerspectiveCamera(26,[.46,.77,1,1.36][count%4],.1,80);
  const view={orbitYaw:count%3?.24:0,orbitPitch:count%2?.14:0};
  let t=0;
  const actor=new PetAnimator(a.rig,a,()=>t);
  const owner=core.createState(a.breed);
  const other=core.createState(b.breed);
  const visit=visits.invite(owner,{[b.breed]:{petState:other}},b.breed);
  const guestFirst=count%3===1;
  visit.plan={game:cases[count%cases.length],first:guestFirst?'guest':'host',pause:.51};
  visit.view.life.size=count%2?.91:1;
  actor.setModifiers(owner,{size:count%3?1:.91});
  actor.play('sit',3000);
  actor.update(.1);
  scene.add(a.group);
  const calls=[];
  const date=new Playdate(scene,actor,b,{...visit,token:1},(token,op,game)=>calls.push([token,op,game]));
  const id=a.breed+' '+b.breed;
  const check=(v,msg)=>{if(!v)bad.push(id+' '+t+' '+msg);};
  for(const at of [.14,.98,1.33,1.54,1.75,1.89,2,2.1,2.2,2.32,2.84,3.13,3.29,3.46,3.57,3.83,4.63,5.27,6.116,7.39,9.13,13.12,18.8,24.5]){
    t=at;
    assert.ok(date.update(.092));
    if(t<1.54)continue;
    framePet(camera,actor,.1,view);
    date.frame(camera,view);
    const l=nose(a),r=nose(b);
    minGap=Math.min(minGap,r.x-l.x);
    const gap=l.distanceTo(r);
    check(r.x-l.x>=-.001,'nose crossed '+(r.x-l.x));
    if(t===2.32){
      maxGap=Math.max(maxGap,gap);
      check(gap<.25,'nose too far '+gap);
    }
    if(t>=2){
      for(const pet of [a,b]){
        const p=axis(pos(pet),camera);
        check(Math.abs(p.x)<.81&&Math.abs(p.y)<.85,'head out of frame');
        if(t>4&&date.ball.visible===false)check(date.pick(camera,p.x,p.y)===(pet===a?'host':'guest'),'wrong tap');
      }
    }
    if(visit.plan.game==='ball'&&(t===5.27||t===7.39)){
      const ball=date.ball.position;
      const left=guestFirst===(t===7.39);
      const distance=ball.distanceTo(foot(left?a:b,left?1:-1));
      check(distance<.65,'missed ball '+distance);
    }
    if(t===7.39)date.touch('guest');
    if(t===9.13)date.touch('ball');
  }
  date.goodbye();
  t+=1.8;
  assert.equal(date.update(.08),false);
  date.dispose();
  scene.remove(a.group,b.group);
  assert.equal(actor.encounter,null);
  assert.equal(scene.children.length,0);
  assert.deepEqual(calls.map(c=>c[1]),['ready','memory','end']);
}
for(const p of pets)disposePet(p);
console.log({count,minGap,maxGap,failures:bad.length});
assert.equal(bad.length,0,bad.slice(0,15).join('\n'));
console.log('Playdates passed for every host/visitor pair, including registration, touches and farewell.');
