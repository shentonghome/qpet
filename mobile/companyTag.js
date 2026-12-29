// Tag uses ordinary journeys. The runner reserves a clear stretch first,
// then the other pet follows its actual route after a short head start.
import {bearing,turnTo} from './companyWalk.js';
const H=globalThis.QPetHabitat;
const {sin,cos,min,max}=Math;
const outgoing=new Set(['mischievous','goofy','curious','lively']);
const cautious=new Set(['lazy','tsundere','shy']);
const trait=m=>m.record.pet.personality;
const stats=m=>m.record.stats||{};
const canRun=m=>{
  const {energy=70,mood=70,hydration=70,fullness=70}=stats(m);
  return !m.record.sleeping&&!m.record.doze&&!m.record.sick&&!m.record.preferences?.quiet&&
    !m.actor.mods?.sleeping&&energy>=40&&mood>=34&&min(hydration,fullness)>=35;
};
function interest(m,bond){
  const s=stats(m);
  return canRun(m)?min(.94,.28+.26*bond+.003*((s.energy??70)-40)+.0018*(s.mood??70)+
    (outgoing.has(trait(m))?.17:cautious.has(trait(m))?-.22:0)):0;
}
function tally(c,m){
  const log=c.playLog??=new Map();
  if(!log.has(m.breed))log.set(m.breed,{offered:0,received:0,accepted:0,declined:0,played:0,finished:0});
  return log.get(m.breed);
}
export function playStats(c){
  return Object.fromEntries(Array.from(c.playLog||[],([key,v])=>[key,{...v,
    initiation:v.offered/(v.offered+v.received||1),response:v.accepted/(v.received||1),
    refusal:v.declined/(v.received||1),completion:v.finished/(v.played||1)}]));
}
const along=(p,yaw,r)=>({x:p.x+r*sin(yaw),z:p.z+r*cos(yaw),...(p.deck?{deck:1}:{})});
function lane(c,runner,it){
  const h=c.home,deck=H.deckOf(runner.at);
  const keep=[...H.doorsFor(h.layout,deck)];
  if(h.layout.plan?.stairs)keep.push(H.blueprint.stairBox(h.layout.plan),{...H.blueprint.landing(h.layout.plan,deck),w:1,d:1});
  const other=c.peers(runner).filter(w=>w!==it.walk&&H.deckOf(w.at)===deck);
  const safe=(m,end)=>{
    const r=m.walk.space.radius;
    if(!m.walk.space.clear(m.at,end))return false;
    const steps=Math.ceil(H.gap(m.at,end)/.23);
    for(let i=0;i<=steps;i++){
      const x=m.at.x+(end.x-m.at.x)*i/steps,z=m.at.z+(end.z-m.at.z)*i/steps;
      if(keep.some(o=>H.gapToBox(o,x,z)<(r+.11)**2)||
        other.some(w=>H.gap({x,z},w.at)<r+w.space.radius+.24))return false;
    }
    return true;
  };
  const base=bearing(it.at,runner.at);
  const space=max(.97,runner.walk.space.radius+it.walk.space.radius+.35);
  for(const r of [2.94,2.39,1.91])for(const t of [.26,-.26,.6,-.6,0,.96,-.96]){
    const end=along(runner.at,base+t,r),stop=along(runner.at,base+t,r-space);
    if(safe(runner,end)&&safe(it,stop))return {end,stop,from:{...runner.at}};
  }
}
export function inviteTag(c,a,b,bond,random=Math.random){
  const h=c.home;
  if(c.meeting||c.busy||h.effect||h.calls.pending||h.age<c.tagAfter||H.deckOf(a.at)!==H.deckOf(b.at)||
    H.gap(a.at,b.at)>2.93||!a.walk.space.clear(a.at,b.at)||[a,b].some(m=>m.at.stair||m.leaving||m.fetch||
      m.walk.perch||m.walk.moving||m.walk.inTray||m.record.sleeping||m.record.sick||m.record.doze||m.wish))return false;
  const first=interest(a,bond),second=interest(b,bond);
  if(!first&&!second||random()>.37*(first+second))return false;
  const runner=random()*(first+second)<first?a:b,it=runner===a?b:a;
  const course=lane(c,runner,it);
  if(!course)return false;
  for(const m of [a,b]){m.inMeeting=true;m.facing=null;}
  c.meeting={kind:'tag',members:[a,b],lead:a,guest:b,runner,it,course,start:h.age,phase:'ask',
    layout:h.layout,bond,t:0,round:0,random};
  tally(c,runner).offered++;tally(c,it).received++;
  runner.play(runner.dog?'play_bow':'head_tilt',1.75);
  if(canRun(it))it.play('listen',1.32);
  return true;
}
export function finishTag(c,g,done){
  if(done)for(const m of g.members)tally(c,m).finished++;
  c.tagAfter=c.home.age+(done?48:27)+g.random()*22;
}
export function stepTag(c,g,dt,move,end){
  const h=c.home,{runner:a,it:b,course:r}=g;
  const set=phase=>{g.phase=phase;g.t=0;};
  const t=g.t+=dt;
  for(const m of g.members)if(m.owner)m.record=h.ui.snapshot().state;
  if(h.layout!==g.layout||h.effect||g.members.some(m=>m.owner&&h.trip&&m.trip!==h.trip||
     m.walk.inTray||m.record.sleeping||m.record.sick||m.record.doze))return end(c);
  if(g.phase!=='ask'&&g.phase!=='decline'&&g.members.some(m=>!canRun(m)))return end(c);
  if(g.phase==='ask'){
    turnTo(a.walk,b.at,dt);
    if(canRun(b))turnTo(b.walk,a.at,dt);
    if(t<1.08)return;
    if(!canRun(a))return end(c);
    if(!canRun(b)||g.random()>=interest(b,g.bond)){
      tally(c,b).declined++;
      a.play('listen',2);b.play(canRun(b)?'head_tilt':b.dog?'lie':'loaf',4);
      return set('decline');
    }
    tally(c,b).accepted++;
    b.play(b.dog?'play_bow':'head_tilt',1.22);
    return set('answer');
  }
  if(g.phase==='decline'){if(t>1.68)end(c);return;}
  if(g.phase==='answer'){
    if(t<.82)return;
    if(!move(c,a,r.end,{swift:true,face:r.stop,route:[r.end]}))return end(c);
    a.play('stand',9);
    return set('lead');
  }
  if(g.phase==='lead'){
    turnTo(b.walk,a.at,dt);
    if(H.gap(a.at,r.from)<.38){if(t>2.7)end(c);return;}
    if(!move(c,b,r.stop,{swift:true,face:r.end,route:[r.stop]}))return end(c);
    b.play('stand',9);
    if(!g.round)for(const m of g.members)tally(c,m).played++;
    return set('run');
  }
  if(g.phase==='run'){
    if(t>10)return end(c);
    if(!a.walk.moving&&!g.looking){
      g.looking=true;a.play(a.dog?'welcome_wag':'listen',3.1);
    }
    if(a.walk.moving||b.walk.moving)return;
    if(H.gap(a.at,r.end)>.13||H.gap(b.at,r.stop)>.13)return end(c);
    b.play('sniff',1.8);a.play('head_tilt',2.2);
    return set('caught');
  }
  if(g.phase==='caught'){
    turnTo(a.walk,b.at,dt);turnTo(b.walk,a.at,dt);
    if(t<1.49)return;
    const again=g.round===0&&g.random()<min(interest(a,g.bond),interest(b,g.bond))&&lane(c,b,a);
    if(again){
      g.round++;g.runner=b;g.it=a;g.course=again;g.looking=false;
      b.play(b.dog?'play_bow':'head_tilt',1.15);
      return set('answer');
    }
    for(const m of g.members)m.play(m.dog?'lie':'loaf',5.6);
    return set('rest');
  }
  if(t>3.65)end(c,true);
}
