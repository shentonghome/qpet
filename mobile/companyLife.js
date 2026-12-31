// Friends keep their own routines and local relationships. A guest-guest
// encounter never plays a host animation or awards keeper XP.
import {bearing,turnTo} from './companyWalk.js';
import {spare} from './seatPlaces.js';
import {watchRoute} from './sharedOuting.js';
import {familiarity,rally} from './companyPlay.js';
import {discard} from '../renderer/miniatures.js';
import {floorLift} from './floorContact.js';
import {inviteTag,stepTag,finishTag} from './companyTag.js';
const H=globalThis.QPetHabitat;
const same=(p,q)=>H.deckOf(p)===H.deckOf(q);
const point=(p,x,z)=>({x:p.x+x,z:p.z+z,...(p.deck?{deck:1}:{})});
const lively=m=>['mischievous','goofy','curious','lively'].includes(m.record.pet.personality);
const shy=m=>['tsundere','lazy'].includes(m.record.pet.personality);
const mood=m=>m.record.stats?.mood??75;
const energy=m=>m.record.stats?.energy??75;
const seat=new Set(['rest','tent','perch','soft','hide','climb','warm','high']);
const other=new Set(['sniff','gaze','listen','fish']);
const sharedKey=(a,b)=>[a.breed,b.breed].sort().join('/');
const range=(a,b)=>H.gap(a,b)+(same(a,b)?0:5);
const reserved=new Set(['eat','drink','sniff_food','sleep','dream','nap','paws_sleep','belly','doze','dig','nod_off',
  'lie','loaf','loaf_paws','chin_rest','curl','sunbathe','belly_sun','lovie','groom','sick','wake']);
export function engaged(m){
  const s=m.record;
  return !!(m.fetch||m.outing||m.leaving||m.walk.perch||m.walk.inTray||m.at.stair||s.sleeping||
    s.sick||s.doze||s.waking||s.preferences?.quiet||m.actor.mods?.sleeping||m.actor.habitatGesture?.guest||
    reserved.has(m.actor.action));
}
const free=m=>!m.wish&&!m.walk.moving&&!engaged(m);
function host(h){
  const record=h.ui.snapshot().state;
  return {owner:true,record,walk:h.walk,actor:h.actor,breed:record.pet.breed,dog:!!h.actor.rig.S.dog,
    get at(){return h.walk.at;},
    play:(action,seconds)=>h.api.homeMotion(action,seconds)
  };
}

export function interests(c,m,random=Math.random){
  const h=c.home,pet=m.record.pet;
  const weather=h.ui.snapshot().weather;
  const tired=energy(m)<40||weather?.isDay===false;
  const occupied=new Set([h.walk.perch?.id,h.trip?.item,...c.supports]);
  const options=[];
  for(const f of h.layout.items){
    const share=occupied.has(f.id);
    if(f.on||m.lastSpot===f.id||share&&!spare(m.walk,f,c.peers(m)))continue;
    const use=H.affordance(f,pet,h.layout);
    if(!(seat.has(use)||other.has(use)))continue;
    const rest=seat.has(use);
    if(rest&&!H.canRest(h.layout,f,pet,weather))continue;
    if(use==='warm'&&weather?.fireLit===false)continue;
    if((use==='high'||use==='climb')&&tired)continue;
    let weight=H.appeal(h.layout,f,pet,weather,use);
    if(!weight)continue;
    if(rest)weight*=tired||shy(m)?2.6:1.1;
    if(share)weight*=pet.personality==='clingy'?5:shy(m)?1.3:3;
    if(['climb','high','hide'].includes(use))weight*=lively(m)?3.6:.64;
    if(m.dog&&use==='sniff')weight*=lively(m)?2.4:1.3;
    const nearHost=range(f,h.walk.at)<3.42;
    if(nearHost)weight*=pet.personality==='clingy'?3.4:1.22;
    const distance=range(f,m.at);
    const affinity=H.habits.likes(m.breed,f.type)||1;
    const rate=weight*Math.sqrt(affinity)/(1+.13*distance);
    // A weighted random order lets another safe piece win when the first
    // one is behind a visitor. Failed attempts do not consume an activity.
    options.push({item:f,use,rest,score:-Math.log(Math.max(.0001,random()))/rate});
  }
  return options.sort((a,b)=>a.score-b.score);
}

export function explore(c,m){
  const h=c.home;
  for(const choice of interests(c,m).slice(0,5)){
    const {item,use,rest}=choice;
    const arrive=()=>{
      m.lastSpot=item.id;
      if(rest&&!H.canRest(h.layout,m.at,m.record.pet,h.ui.snapshot().weather)){
        m.play('sniff',1.6);m.due=h.age+1.6;return;
      }
      const stay=rest?(shy(m)?22:13)+Math.random()*11:4+Math.random()*4;
      const action=rest?(use==='climb'||use==='high'?'look':m.dog?'lie':'loaf'):
        use==='sniff'?'sniff':use==='fish'?'look':'listen';
      m.play(action,stay);
      m.due=h.age+stay;
      m.socialAt=h.age+Math.min(14,stay*.8);
      if(['tv','aquarium','mirror'].includes(item.type)){
        m.outing={item,goal:{...m.at},start:h.age};
      }
    };
    if(c.to(m,null,{item,use,arrive,...watchRoute(m.walk,item),swift:lively(m)&&energy(m)>52&&H.gap(item,m.at)>3.2})){
      m.play('stand',30);return true;
    }
  }
  return false;
}

// Around a low table the two cats can each retreat to their own side.
// Test the flank and the later peek separately before committing a route.
function tableSeats(c,a,b){
  const h=c.home;
  const tables=h.layout.items.filter(f=>['table','desk','box'].includes(f.type)&&same(f,a.at)&&
    Math.min(H.gap(a.at,f),H.gap(b.at,f))<3.8&&
    ![h.walk.perch?.id,h.trip?.item,...c.supports].includes(f.id));
  tables.sort((x,y)=>H.gap(x,a.at)+H.gap(x,b.at)-H.gap(y,a.at)-H.gap(y,b.at));
  for(const f of tables)for(const across of [true,false]){
    const box=H.box(f),r=(across?box.w:box.d)/2+.48;
    const dz=(across?box.d:box.w)/2+.17;
    const sides=[-1,1].map(s=>point(f,across?r*s:0,across?0:r*s));
    if(H.gap(sides[1],a.at)<H.gap(sides[0],a.at))sides.reverse();
    for(const sign of [1,-1]){
      const peeks=sides.map(s=>point(s,across?0:dz*sign,across?dz*sign:0));
      if([a,b].every((m,i)=>!c.occupied(m,sides[i])&&!c.occupied(m,peeks[i])&&
        m.walk.space.clear(sides[i],peeks[i])&&m.walk.space.route(m.at,sides[i],.05))){
        return {sides,peeks,table:f};
      }
    }
  }
}

export function socialScene(a,b,bond,previous,random=Math.random){
  const tired=Math.min(energy(a),energy(b))<42;
  if(tired||bond>.56&&previous!=='rest'&&random()<(shy(a)||shy(b)?.48:.24))return 'rest';
  if(previous&&previous!=='circle'&&(lively(a)||lively(b))&&random()<.34+bond*.31)return 'circle';
  if(a.dog!==b.dog)return 'nose';
  if(previous==='ball'||previous==='hide')return 'nose';
  return a.dog?'ball':'hide';
}
function occupiedBallLane(c,a,b,x,y){
  const dx=y.x-x.x,dz=y.z-x.z;
  return c.peers(a).some(w=>{
    const p=w.at;
    if(w===b.walk||!same(p,x))return false;
    const u=Math.max(0,Math.min(1,((p.x-x.x)*dx+(p.z-x.z)*dz)/(dx*dx+dz*dz||1)));
    return H.gap(p,point(x,dx*u,dz*u))<w.space.radius+.24;
  });
}

function moveMember(c,m,p,options){
  if(!m.owner)return c.to(m,p,options);
  const yaw=options.face&&bearing(p,options.face);
  if(!c.home.goTo(p,{...options,yaw}))return false;
  m.trip=c.home.trip;
  return true;
}
function stopMember(c,m){
  if(!m.walk.moving||m.fetch||m.walk.airborne||m.wish||m.leaving)return;
  if(m.owner){
    if(m.trip&&c.home.trip===m.trip)c.home.stopRoute('play');
  }else {m.walk.interrupt();m.target=null;}
}

// On a stretch of open floor, a stronger nudge can send the ball past
// both dogs. Each chases one pass. In a narrow room the seated game keeps
// going, so neither dog has to squeeze past a table or across a void.
function startChase(c,g){
  const {lead:a,guest:b}=g;
  const d=H.gap(a.at,b.at),ux=(b.at.x-a.at.x)/d,uz=(b.at.z-a.at.z)/d;
  const track=H.toyTrack(c.home.layout,{type:'fetchBall',id:-1,deck:a.at.deck});
  const start={x:g.ball.position.x,z:g.ball.position.z};
  for(const side of [1,-1]){
    const ends=[a,b].map((m,i)=>{
      const span=(i?1.62:1.93)*side;
      return point(m.at,-uz*span,ux*span);
    });
    const hits=ends.map((p,i)=>point(p,ux*(i?-.4:.4),uz*(i?-.4:.4)));
    if(!track.clear(start,hits[1])||!track.clear(hits[1],hits[0])||
       [a,b].some((m,i)=>!m.walk.space.clear(m.at,ends[i])||c.occupied(m,ends[i])||
         occupiedBallLane(c,a,b,m.at,ends[i])))continue;
    if(occupiedBallLane(c,a,b,ends[0],ends[1])||occupiedBallLane(c,a,b,start,hits[1]))continue;
    if(!moveMember(c,b,ends[1],{swift:true,face:ends[0]}))return false;
    g.run={ends,hits,index:1,start,time:0};
    for(const m of g.members){m.actor.yarn=null;m.play('stand',10);}
    return true;
  }
  return false;
}
function chase(c,g,dt){
  const r=g.run,{index:i,ends,hits,start}=r;
  const runner=g.members[i],watcher=g.members[1-i];
  const t=r.time+=dt,q=Math.min(1,t/1.49),u=q*(1.76-.76*q);
  const dx=hits[i].x-start.x,dz=hits[i].z-start.z;
  const p=point(start,dx*u,dz*u),y=H.baseY(runner.at);
  const size=r.caught?Math.min(1,(r.caught+1.46-t)*4):1;
  if(size<=0){endMeeting(c,true);return;}
  g.ball.position.set(p.x,y+.057*size+floorLift(c.home.layout,{...p,y,deck:runner.at.deck}),p.z);
  g.ball.rotation.set(dz*u/.057,0,-dx*u/.057);g.ball.scale.setScalar(size*.29);
  turnTo(watcher.walk,p,dt);
  if(runner.walk.moving||q<1)return;
  if(H.gap(runner.at,ends[i])>.12){endMeeting(c);return;}
  turnTo(runner.walk,p,dt);
  if(!r.caught){
    r.caught=t;runner.play('sniff',2);watcher.play('listen',2);
    return;
  }
  if(i===1&&t>r.caught+.87){
    if(!moveMember(c,watcher,ends[0],{swift:true,face:ends[1]})){endMeeting(c);return;}
    c.home.ui.hit?.();
    watcher.play('stand',7);runner.play('welcome_wag',4);
    g.run={ends,hits,index:0,start:hits[1],time:0};
  }
}

export function invitePeers(c,a,b,kind){
  const h=c.home;
  if(!free(a)||!free(b)||!same(a.at,b.at)||c.meeting||c.busy||h.retrieve?.active||h.riverside?.active)return false;
  const group={kind,lead:a,guest:b,members:[a,b],start:h.age,elapsed:0,ready:false};
  if(kind==='hide'){
    const table=tableSeats(c,a,b);
    if(!table)return false;
    Object.assign(group,table);
  }else{
    const stay=kind==='rest';
    if(stay&&!H.canRest(h.layout,a.at,a.record.pet,h.ui.snapshot().weather))return false;
    const yaw=stay?a.walk.heading+Math.PI/2:bearing(a.at,b.at);
    const distance=Math.max(a.walk.space.radius+b.walk.space.radius+.27,
      kind==='ball'?1.83:kind==='circle'?1.36:stay?.97:kind==='tap'?.93:1.03);
    const p=c.place(b,a.at,{yaw,distance,sight:true,spread:false});
    if(!p||occupiedBallLane(c,a,b,a.at,p))return false;
    if(stay&&!H.canRest(h.layout,p,b.record.pet,h.ui.snapshot().weather))return false;
    group.sides=[{...a.at},p];
    if(kind==='circle'){
      // The inviter stays put. Test an entire circuit before moving the
      // friend so nobody runs into a sofa (or the third animal watching).
      const angle=bearing(a.at,p);
      const lane=Array.from({length:8},(_,i)=>{
        const heading=angle+(i+1)*Math.PI/4;
        return point(a.at,Math.sin(heading)*distance,Math.cos(heading)*distance);
      });
      if(lane.some((to,i)=>{
        const from=lane[i-1]||p;
        return !b.walk.space.clear(from,to)||occupiedBallLane(c,a,b,from,to);
      }))return false;
      group.lane=lane;
    }
  }
  for(const [i,m] of group.members.entries()){
    const target=group.sides[i];
    if(H.gap(m.at,target)<.04)continue;
    const approach={stalk:kind==='hide',face:group.sides[1-i],swift:kind==='ball'&&H.gap(m.at,target)>2.36};
    if(!moveMember(c,m,target,approach)){
      stopMember(c,a);
      return false;
    }
    m.play('stand',20);
  }
  for(const m of group.members){m.inMeeting=true;m.facing=null;}
  c.meeting=group;
  return true;
}

export function homePlay(c,m){
  const h=c.home;
  if(c.meeting||c.nextHome>h.age||h.walk.moving||h.effect||h.lenses?.driving||h.riverside?.active)return false;
  const a=host(h);
  if(energy(a)<34||energy(m)<30||mood(a)<27||mood(m)<27)return false;
  const previous=c.friendships?.get(sharedKey(a,m));
  const bond=familiarity(m);
  const chance=.44+bond*.24+(lively(a)||lively(m)?.16:0);
  if(Math.random()>chance)return false;
  if(h.age-m.joined>8&&previous?.last!=='tag'&&inviteTag(c,a,m,bond))return true;
  const scene=socialScene(a,m,bond,previous?.last);
  if(scene==='rest')return false;
  return invitePeers(c,a,m,scene);
}

export function endMeeting(c,completed=false){
  const pair=c.meeting;
  if(!pair)return;
  c.meeting=null;
  const {lead:a,guest:b}=pair,age=c.home.age;
  if(pair.kind==='tag')finishTag(c,pair,completed);
  if(pair.ball){
    discard(pair.ball);a.actor.yarn=b.actor.yarn=null;
  }
  for(const m of pair.members){
    m.inMeeting=false;
    m.due=age+2.2+Math.random()*4.3;
    m.socialAt=age+9.3+Math.random()*8.4;
    if(!completed)stopMember(c,m);
  }
  if(completed){
    const history=c.friendships||=new Map(),key=sharedKey(a,b);
    history.set(key,{count:(history.get(key)?.count||0)+1,last:pair.kind});
  }
  c.nextMeet=age+(completed?12:6)+Math.random()*7;
  c.socialAfter=age+(completed?10:7.2);
  if(a.owner)c.nextHome=age+(completed?26:11)+Math.random()*13;
}
function meet(c,dt){
  const h=c.home,g=c.meeting,{lead:a,guest:b,kind}=g;
  if(a.owner)a.record=h.ui.snapshot().state;
  if(h.age>g.start+39||!same(a.at,b.at)||g.members.some(m=>m.leaving||m.fetch||m.wish||
    m.walk.perch||m.record.sleeping||m.record.sick||m.record.doze||!m.owner&&!c.others.includes(m))||
    g.table&&g.table!==h.layout.items.find(f=>f.id===g.table.id)){
    endMeeting(c);return;
  }
  if(kind==='offer'){answer(c,g,dt);return;}
  if(kind==='tag'){stepTag(c,g,dt,moveMember,endMeeting);return;}
  if(g.run){chase(c,g,dt);return;}
  if(g.members.some(m=>m.walk.moving))return;
  if(g.members.some((m,i)=>H.gap(m.at,g.sides[i])>.18)){endMeeting(c);return;}
  if(!g.ready){
    g.ready=true;
    if(kind==='hide'){g.cover=g.sides.slice();g.peek=0;a.play('loaf_paws',2);b.play('listen',3);}
    if(kind==='ball'){a.play('sit',11);b.play('sit',11);}
    if(kind==='nose'){a.play('sniff',2.5);b.play('listen',2);}
    if(kind==='tap'){a.play('listen',1.8);b.play('head_tilt',2.1);}
    if(kind==='circle'){a.play(a.dog?'play_bow':'listen',2.2);b.play('sniff',2.1);}
    if(kind==='rest'){a.play(a.dog?'lie':'loaf',14);b.play(b.dog?'lie':'loaf_paws',14);}
  }
  const t=g.elapsed+=dt;
  if(kind==='rest'){
    turnTo(b.walk,point(b.at,Math.sin(a.walk.heading),Math.cos(a.walk.heading)),dt);
    if(t>11.7)endMeeting(c,true);
    return;
  }
  turnTo(a.walk,b.at,dt);turnTo(b.walk,a.at,dt);
  if(kind==='tap'){
    if(!g.tapped&&t>.88){g.tapped=true;a.play('flex_paw',1.72);b.play('look',1.7);}
    if(!g.answer&&t>2.61){g.answer=true;b.play('flex_paw',1.66);a.play('head_tilt',2.02);}
    if(!g.blink&&t>4.4){g.blink=true;a.play('slow_blink',1.75);b.play('sniff',1.74);}
    if(t>6.15)endMeeting(c,true);
    return;
  }
  if(kind==='circle'){
    if(t>.83&&g.lane.length){
      const p=g.lane.shift();
      if(!b.walk.space.clear(b.at,p)||occupiedBallLane(c,a,b,b.at,p)||
         !moveMember(c,b,p,{swift:true,route:[p],face:g.lane[0]||a.at})){endMeeting(c);return;}
      g.sides[1]=p;b.play('stand',3.8);
    }else if(!g.lane.length&&!g.answer){
      g.answer=true;
      a.play(a.dog?'welcome_wag':'flex_paw',2.4);
      b.play(b.dog?'play_bow':'head_tilt',2.9);
    }
    if(t>3.6)endMeeting(c,true);
    return;
  }
  if(kind==='ball'){
    if(occupiedBallLane(c,a,b,a.at,b.at)||!a.walk.space.clear(a.at,b.at)){endMeeting(c);return;}
    rally(h,g,t,a);
    if(t>=4.34&&!g.triedChase&&g.ball&&a.dog&&b.dog){
      g.triedChase=true;
      if(startChase(c,g))return;
    }
    if(t>9.74)endMeeting(c,true);
    return;
  }
  if(kind==='hide'){
    // First one peeks and slips back behind the table. Then its friend
    // tries the same trick, before both come round the corner together.
    if(g.peek<6&&t>[1.25,2.53,3.07,4.27,4.9,5.22][g.peek]){
      const i=[0,0,1,1,0,1][g.peek];
      const to=([1,3].includes(g.peek)?g.cover:g.peeks)[i];
      const m=g.members[i];
      if(!moveMember(c,m,to,{stalk:true,face:g.sides[1-i]})){endMeeting(c);return;}
      g.sides[i]=to;g.peek++;m.play('stand',6);
      g.members[1-i].play('look',3);return;
    }
    if(t>5.55&&!g.glimpse){g.glimpse=true;a.play('head_tilt',2.5);b.play('slow_blink',2.7);}
    if(t>7.85)endMeeting(c,true);
    return;
  }
  if(!g.nose&&t>.84){b.play('sniff',2.15);g.nose=true;}
  if(!g.answer&&t>2.13){
    g.answer=true;
    for(const m of g.members)m.play(m.dog?(lively(m)?'play_bow':'welcome_wag'):'slow_blink',2.6);
  }
  if(t>4.87)endMeeting(c,true);
}

function willing(m){
  const s=m.record.stats;
  return free(m)&&energy(m)>=30&&mood(m)>=27&&(s.fullness??75)>=29&&(s.hydration??75)>=31;
}

// Keep the first reaction local. An animal in another room can later
// visit of its own accord, but can't start playing through the wall.
function nearby(a,b){
  const d=H.gap(a.at,b.at);
  return same(a.at,b.at)&&Math.abs(a.at.y-b.at.y)<.28&&
    d<=2.29+a.walk.space.radius+b.walk.space.radius&&
    d>a.walk.space.radius+b.walk.space.radius+.04&&a.walk.space.clear(a.at,b.at);
}

function sayHello(c,a,b,bond,last,roll){
  const h=c.home;
  const eager=m=>(lively(m)?1.4:shy(m)?.58:1)+energy(m)*.005+mood(m)*.003;
  const first=roll()*(eager(a)+eager(b))<eager(a)?a:b,second=first===a?b:a;
  let variant=socialScene(a,b,bond,last,roll);
  if(!a.dog&&!b.dog&&variant==='hide'&&last!=='tap')variant='tap';
  if(a.dog!==b.dog&&variant===last&&variant==='nose')variant='circle';
  const interest=Math.min(.96,.41+eager(second)*.2+bond*.19-(shy(second)?.17:0));
  const group={kind:'offer',variant,lead:a,guest:b,members:[a,b],first,second,interest,roll,
    start:h.age,elapsed:0,layout:h.layout,phase:'notice'};
  for(const m of group.members){
    m.inMeeting=true;m.facing=null;
    const other=m===a?b:a;
    const side=Math.sin(bearing(m.at,other.at)-m.walk.heading)<0?-1:1;
    m.actor.interestCue={life:1.35,side,yaw:.29*side,nod:.21};
  }
  c.meeting=group;
}

function answer(c,g,dt){
  const {lead:a,guest:b,first,second,roll}=g,h=c.home,t=g.elapsed+=dt;
  if(h.layout!==g.layout||!nearby(a,b)||g.members.some(m=>!willing(m)))return endMeeting(c);
  turnTo(first.walk,second.at,dt);
  if(t>.25)turnTo(second.walk,first.at,dt);
  if(t>.37&&g.phase==='notice'){
    first.play(first.dog?'play_bow':'head_tilt',1.69);
    second.play('listen',1.33);
    g.phase='ask';
  }
  if(t>1.48&&g.phase==='ask'){
    const log=c.responses??={accepted:0,declined:0};
    if(roll()>g.interest){
      g.phase='decline';log.declined++;
      first.play('listen',1.8);second.play(second.dog?'head_tilt':'slow_blink',2.22);
    }else{
      g.phase='answer';log.accepted++;
      second.play(second.dog?'play_bow':'sniff',1.42);
    }
  }
  if(g.phase==='decline'){
    if(t>2.2)turnTo(second.walk,point(second.at,second.at.x-first.at.x,second.at.z-first.at.z),dt*.53);
    if(t>3.46)endMeeting(c);
    return;
  }
  if(g.phase!=='answer'||t<2.55)return;
  c.meeting=null;
  const fallback=a.dog||b.dog||g.variant==='hide'?'nose':'tap';
  if(!invitePeers(c,a,b,g.variant)&&(g.variant===fallback||!invitePeers(c,a,b,fallback))){
    c.meeting=g;endMeeting(c);return;
  }
  // Preserve the invitation's identity and timing throughout the scene.
  Object.assign(g,c.meeting,{phase:'play'});
  c.meeting=g;
}

function watchFriends(c){
  const g=c.meeting;
  if(!g)return;
  for(const m of c.others){
    if(m.inMeeting||!free(m)||!g.members.some(n=>nearby(m,n)))continue;
    const at=g.runner?.at||g.lead.at;
    m.lookUntil=c.home.age+1.61;
    m.due=Math.max(m.due,m.lookUntil);
    m.facing=at;
    m.play(m.dog?'listen':'look',2.8);
  }
}

export function encounter(c,roll=Math.random){
  const h=c.home,age=h.age;
  if(!c.others.length||c.meeting||c.busy||c.request||age<c.nextMeet||age<c.socialAfter||h.refuge?.task||h.welcome||
     h.tools.open||h.game.active||h.book.open||h.lenses?.immersive||h.calls.pending||h.retrieve?.active||
     h.riverside?.active||h.supper?.busy||h.supper?.table||h.world.homecoming||h.layout.moveIn)return false;
  const owner=host(h),s=owner.record;
  const guests=c.others.filter(m=>age-m.joined>2.4&&!(m.socialAt>age)&&!(m.lookUntil>age)&&willing(m));
  if(!guests.length)return false;
  const available=!h.effect&&!h.guests?.current&&!s.pendingOffer&&!h.busy&&h.ui.free()&&
    !(s.behavior?.source==='llm'&&s.behavior.endsAt>Date.now())&&!(c.nextHome>age)&&
    !s.preferences?.quiet&&willing(owner);
  const group=available?[owner,...guests]:guests;
  const choices=[];
  for(let i=0;i<group.length-1;i++)for(const b of group.slice(i+1)){
    const a=group[i];
    if(!nearby(a,b))continue;
    const history=c.friendships?.get(sharedKey(a,b));
    const bond=Math.min(1,(history?.count||0)*.18+(familiarity(a)+familiarity(b))*.36);
    const pace=(lively(a)||lively(b)?.18:0)-(shy(a)&&shy(b)?.18:0);
    const chance=.53+bond*.17+pace+(Math.min(energy(a),energy(b))-58)*.003+
      (Math.min(mood(a),mood(b))-48)*.002-Math.max(0,H.gap(a.at,b.at)-1.27)*.12;
    choices.push({a,b,bond,chance,history,priority:chance+roll()*.54-(history?.count||0)*.12});
  }
  const next=choices.sort((x,y)=>y.priority-x.priority)[0];
  if(!next||roll()>next.chance)return false;
  const {a,b,bond,history}=next;
  if(history?.last==='tag'||!inviteTag(c,a,b,bond,roll))sayHello(c,a,b,bond,history?.last,roll);
  watchFriends(c);
  return true;
}

export function peerLife(c,dt,quiet){
  const h=c.home,age=h.age;
  if(quiet||h.tools.open||h.game.active||h.book.open||h.retrieve?.active||h.riverside?.active||h.supper?.busy||h.supper?.table||
     h.lenses?.driving||h.calls.pending||c.busy&&!c.meeting?.lead.owner||h.refuge?.task||h.welcome){
    endMeeting(c);return;
  }
  if(c.meeting){meet(c,dt);return;}
  if(age<(c.nextMeet||0)||!c.others.length)return;
  if(!encounter(c))c.nextMeet=age+1.29;
}
