// Small, interruptible scenes in the actual room. Actors keep their
// independent feet, clock and size; the ball lives in floor coordinates.
import {turnTo} from './companyWalk.js';
import {yarnBall} from '../renderer/playdate.js';
import {discard} from '../renderer/miniatures.js';
import {floorLift} from './floorContact.js';

const H=globalThis.QPetHabitat;
const clamp=v=>Math.max(0,Math.min(1,v));
const span={greet:3.42,mimic:5.24,nap:13.8,ball:9.74,watch:5.22};
const closeEnough=(a,b)=>H.gap(a,b)<1.29&&Math.abs(a.y-b.y)<.36;
export function familiarity(m){return Math.min(1,(m.record?.visits||0)/6);}
export function greetDistance(m){
  const shy=['lazy','tsundere'].includes(m.record?.pet.personality);
  return .992+.044*Number(shy)-.178*familiarity(m);
}

function tap(actor,walk,p,age,side,focus){
  const dx=p.x-walk.at.x,dz=p.z-walk.at.z;
  const c=Math.cos(walk.heading),s=Math.sin(walk.heading),m=actor.avatar.dimensions().meter;
  const x=(dx*c-dz*s)/m,z=(dx*s+dz*c)/m;
  actor.yarn={x,z,focus,paw:age>=0&&age<.52?{side,x,age}:null};
}
export function rally(home,pair,time,lead=home){
  const guest=pair.guest,a=lead.walk.at,b=guest.at;
  const ball=pair.ball||(pair.ball=yarnBall(home.world.group));
  const warmup=.88,interval=1.626,beat=Math.max(0,(time-warmup)/interval);
  const which=Math.floor(beat),t=beat-which,dir=which%2;
  const travel=clamp((t-.12)/.823),progress=travel*(1.71-.71*travel);
  const focus=clamp(time*2.66)*clamp((span.ball-time)*2.49);
  if(time<warmup-.37){ball.visible=false;return;}
  const gap=H.gap(a,b),ux=(b.x-a.x)/gap,uz=(b.z-a.z)/gap;
  // A receiver cushions the rolling ball. The next swat happens just
  // after the front paw begins its downward stroke, on either side.
  const rA=lead.actor.avatar.dimensions().step*1.74+.028;
  const rB=guest.actor.avatar.dimensions().step*1.74+.028;
  const distance=rA+(gap-rA-rB)*(dir?1-progress:progress);
  const x=a.x+ux*distance+.063*uz,z=a.z+uz*distance-.063*ux;
  const size=clamp((time-warmup+.37)*4)*clamp((span.ball-time)*4);
  ball.scale.setScalar(size*.29);
  const y=H.baseY(a);
  ball.position.set(x,y+.057*size+.009*Math.sin(Math.PI*travel)+floorLift(home.layout,{x,y,z,deck:a.deck}),z);
  const spin=(distance-rA)/.057;
  ball.rotation.set(spin*uz,0,-spin*ux);
  ball.visible=true;
  const age=time-warmup-which*interval;
  tap(lead.actor,lead.walk,ball.position,dir?-1:age,1,focus);
  tap(guest.actor,guest.walk,ball.position,dir?age:-1,-1,focus);
  if(age>=.181&&pair.tapped!==which){
    pair.tapped=which;
    home.ui.hit?.();
  }
}
export function endPair(h,pair){
  if(!pair)return;
  if(pair.ball){
    discard(pair.ball);
    if(h.actor&&!h.game?.active)h.actor.yarn=null;
    pair.guest.actor.yarn=null;
  }
  pair.guest.due=h.age+6+Math.random()*6;
  pair.guest.facing=null;
  if(pair.kind!=='watch'){
    pair.guest.socialAt=h.age+(pair.noted?15:22);
    if(h.company)h.company.socialAfter=h.age+10;
  }
}
export function atPlay(h,m,kind,target){
  const dog=h.actor.rig.S.dog;
  const primary=kind==='greet'?'sniff':kind==='mimic'?'head_tilt':kind==='ball'?'sit':
    kind==='nap'?dog?'lie':'loaf':target?.y>.62?'look_up':'listen';
  const pair={kind,guest:m,age:0,target,action:primary};
  h.api.homeMotion(primary,span[kind]+.6);
  m.play(kind==='mimic'?'listen':kind==='nap'?m.dog?'lie':'loaf_paws':primary,span[kind]+.6);
  h.delay=15;
  m.due=h.age+span[kind]+5;
  return pair;
}
export function playTogether(h,pair,dt){
  const m=pair.guest,{kind}=pair,here=h.walk.at,there=m.at;
  const {state}=h.ui.snapshot();
  if(h.walk.moving||m.walk.moving||m.leaving||state.sleeping||state.sick||state.doze||
    m.record.sleeping||m.record.doze||m.record.sick||
    h.tools.open||h.game.active||h.supper?.busy||h.calls.pending||h.retrieve?.active||h.riverside?.active)return false;
  const t=pair.age+=dt,d=H.gap(here,there);
  if(t>span[kind]||d>2.69||H.deckOf(here)!==H.deckOf(there)||kind==='greet'&&!closeEnough(here,there))return false;
  if(kind==='watch'){
    if(!h.walk.perch)turnTo(h.walk,pair.target,dt);
    turnTo(m.walk,pair.target,dt);
    return true;
  }
  if(kind==='nap'||kind==='mimic'){
    if(!closeEnough(here,there))return false;
    if(kind==='nap'){
      const {weather}=h.ui.snapshot();
      if(!H.canRest(h.layout,here,state.pet,weather)||!H.canRest(h.layout,there,m.record.pet,weather))return false;
    }
    if(!m.walk.perch)turnTo(m.walk,{x:there.x+Math.sin(h.walk.heading),z:there.z+Math.cos(h.walk.heading)},dt);
    if(kind==='mimic'&&!pair.copied&&t>=.87){
      m.play('head_tilt',3.96);pair.copied=true;
    }
  }else{
    turnTo(m.walk,here,dt);
    if(!h.walk.perch)turnTo(h.walk,there,dt);
    if(kind==='greet'&&!pair.answered&&t>1.29){
      pair.answered=true;
      const shy=['tsundere','lazy'].includes(m.record.pet.personality);
      m.play(m.dog?shy?'head_tilt':'welcome_wag':h.actor.rig.S.dog?'listen':'slow_blink',2.1);
    }
    if(kind==='ball'){
      if(d<1.16||d>2.52||h.walk.perch||m.walk.perch)return false;
      rally(h,pair,t);
    }
  }
  // Record only something the player could actually see. Dismissal during
  // approach, interrupted naps and a ball never passed earn no friendship.
  if(!pair.noted&&(kind==='ball'?pair.tapped>=2:kind==='nap'?t>5.12&&closeEnough(here,there):
     kind==='mimic'?pair.copied&&t>2.8:t>2.04)){
    pair.noted=true;
    const invited=kind==='greet'&&!!m.invited;
    if(invited)m.invited=false;
    Promise.resolve(h.api.social?.({id:m.breed,game:kind,invited})).then(ok=>{
      if(ok!==true)return;
      m.record.visits=(m.record.visits||0)+1;
      m.record.previous=kind;
    }).catch(()=>{});
  }
  return true;
}
