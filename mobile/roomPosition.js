// Only the room knows where a visible foot can land. The host persists
// validated contacts and destinations, never callbacks or a live scene.
import {noticeOwner,endWelcome} from './gardenWelcome.js';
const H=globalThis.QPetHabitat,C=globalThis.QPetCore;
const wrap=yaw=>Math.atan2(Math.sin(yaw),Math.cos(yaw));

export function savedGoal(call){
  if(!call)return;
  return {...(call.id?{id:call.id,type:call.type}:call.goal),
    manual:true,near:call.kind==='near',swift:!!call.response?.swift};
}
export function checkpoint(h,reason='save',force=false){
  if(!h.api.saveHomePosition||!h.walk?.contact||h.restoring||h.tools.open&&!force)return;
  const {state}=h.ui.snapshot(),breed=state?.pet?.breed;
  if(!breed||breed!==h.roomBreed)return;
  const now=Date.now();
  if(!force&&now>=h.savedAt&&now-h.savedAt<2250)return;
  const pending=savedGoal(h.calls.pending),goal=pending||h.trip?.goal;
  const order=!pending&&h.trip?.order;
  const rest=!goal&&h.effect?.item&&h.effect.item.id===h.walk.perch?.id&&
    {action:h.effect.action||h.actor?.action,left:h.effect.duration-(h.age-h.effect.start)};
  const record=H.habits.cleanPosition({
    v:1,breed,kind:h.layout.kind||'cat',savedAt:now,reason,...h.walk.contact(),goal,order,rest,resting:state.sleeping
  },h.layout,breed);
  if(!record)return;
  h.savedAt=now;
  (h.layout.positions||={})[breed]=record;
  h.api.saveHomePosition(record);
  return record;
}

// Skip completed route segments in O(number of corners). Do not fast-forward
// the body simulator, replay a mouthful, emit old sounds or run stale actions.
export function advanceAway(walk,actor,seconds){
  const {walkHz,stride,runHz,sprint}=actor.moves.gait;
  const size=actor.avatar.dimensions().step;
  let left=Math.max(0,seconds);
  while(left>0&&walk.moving){
    const step=walk.sequence[0];
    if(step.mode==='arrive')break;
    if(step.mode==='turn'){
      const yaw=wrap(step.yaw-walk.heading),time=Math.abs(yaw)/4.42;
      if(left<time){
        walk.heading=wrap(walk.heading+yaw*left/time);return;
      }
      walk.heading=wrap(step.yaw);left-=time;
    }else if(step.mode==='walk'){
      const at=walk.at,d=H.gap(at,step.to);
      const target=Math.atan2(step.to.x-at.x,step.to.z-at.z);
      const yaw=wrap(target-walk.heading),time=Math.abs(yaw)/4.76;
      if(left<time){walk.heading=wrap(walk.heading+yaw*left/time);return;}
      walk.heading=target;left-=time;
      const pace=step.swift&&runHz&&sprint?runHz*sprint*1.5:walkHz*stride*1.95*step.speed;
      const mps=Math.max(.07,size*pace);
      const distance=Math.min(d,left*mps);
      walk.traveled+=distance;left-=distance/mps;
      if(d>distance){
        at.x+=(step.to.x-at.x)*distance/d;
        at.z+=(step.to.z-at.z)*distance/d;
        if(step.stair){
          delete at.deck;
          Object.assign(at,H.blueprint.onFlight(walk.space.layout.plan,at));
        }
        return;
      }
      if(step.stair){delete at.stair;delete at.deck;}
      Object.assign(at,step.to);
    }else if(step.mode==='leap'){
      // An off-screen hop takes the same curve as a live one. At most one
      // pose per ledge is sampled, even when a whole month has elapsed.
      step.from={...walk.at};step.age=Math.min(left,2)-.0001;
      walk.advance(actor,.0001);
      if(walk.sequence[0]===step)return;
      left-=step.span;
      continue;
    }else{
      const time=step.time||0;
      if(left<time){step.from={...walk.at};step.age=left;return;}
      left-=time;
    }
    walk.sequence.shift();
  }
}
const comfortable=new Set(['rest','tent','soft','warm']);
function nextCorner(h,state,record,seconds,weather){
  if(seconds<150||state.sick||state.sleeping||state.doze||state.waking||state.stats.energy<7||
     state.preferences?.quiet||record.resting)return;
  // Only an actual need warrants a new journey. Rank by route length,
  // accounting for walls. No portion or care record is spent off-screen.
  const {energy,fullness,hydration,boredom}=state.stats;
  const from=h.walk.ground||h.walk.at;
  const exposed=!H.canRest(h.layout,h.walk.at,state.pet,weather);
  const hungry=Math.min(fullness,hydration)<42;
  const tired=energy<34||weather?.isDay===false||exposed;
  if(!hungry&&!tired&&!(boredom>68&&seconds>=900))return;
  const bowls=hungry?h.api.gardenInfo?.()?.bowls:[];
  const seat=h.layout.items.find(f=>f.id===h.walk.perch?.id);
  if(!hungry&&!exposed&&seat&&comfortable.has(H.catalog[seat.type].use))return;
  const options=[];
  for(const f of h.layout.items){
    if(f===seat||f.on||!H.canRest(h.layout,f,state.pet,weather))continue;
    const use=H.affordance(f,state.pet,h.layout);
    if(!use)continue;
    const bowl=bowls?.find(b=>b.item===f.id&&b.suitable&&b.qty);
    const need=bowl&&(bowl.drink?hydration:fullness);
    if(bowl&&need<42)options.push({f,priority:64-need});
    else if(tired&&comfortable.has(use))options.push({f,priority:4+Math.sqrt(H.habits.likes(state.pet.breed,f.type))});
    else if(!hungry&&!tired&&['fish','gaze','listen','sniff'].includes(use)&&
        H.habits.likes(state.pet.breed,f.type)>1)options.push({f,priority:2});
  }
  let best,score=-Infinity;
  for(const {f,priority} of options.sort((a,b)=>b.priority-a.priority||H.gap(a.f,from)-H.gap(b.f,from)).slice(0,8)){
    const path=h.walk.space.approach(from,f);
    if(!path)continue;
    const length=path.reduce((n,p,i)=>n+H.gap(p,i?path[i-1]:from),0);
    if(length>Math.min(seconds*.22,energy*.63)||priority-length*.44<=score)continue;
    best=f;score=priority-length*.44;
  }
  if(best&&H.gap(h.walk.at,best)>.55)return {id:best.id,type:best.type};
}
function resumeRest(h,state,record,seconds){
  if(!record?.rest||!h.walk.perch||h.effect||h.walk.moving||seconds>=12||state.sick||
    state.sleeping||state.doze||state.waking||state.pendingOffer||state.behavior?.source==='llm')return;
  const item=h.layout.items.find(f=>f.id===h.walk.perch.id),{action,left}=record.rest;
  if(!H.canRest(h.layout,h.walk.at,state.pet,h.ui.snapshot().weather))return;
  if(!item||left<=seconds+.25||!C.planAllowed(state,action,Date.now()))return;
  const duration=left-seconds;
  h.api.homeMotion(action,duration);
  h.effect={item,action,use:H.catalog[item.type].use,start:h.age,duration};
}
function continueGoal(h,actor,s,goal,seconds,savedAt,order){
  const item=goal.id&&h.layout.items.find(f=>f.id===goal.id&&f.type===goal.type);
  if(goal.id&&!item)return;
  if(item?.type==='litter')return;
  let near=goal.near;
  if(item&&!near&&['dish','water','waterBowl'].includes(item.type)){
    // Soup is served in the same bowl as food. On a cold restart the
    // last hand-feeding time substitutes for the in-memory bowl receipt.
    const info=h.api.gardenInfo?.(),b=info?.bowls.find(row=>row.item===item.id);
    const changed=order?.item===item.id&&info?h.supper?.changed(order,info):b?.token>savedAt;
    if(changed&&h.supper)h.supper.nextCheck=Math.max(h.supper.nextCheck,h.age+35);
    if(changed||!b?.qty||!b.suitable||(b.drink?s.stats.hydration>=87:s.stats.fullness>=84)){
      if(!goal.manual)return;
      near=true;
    }
  }
  const point=item?null:{x:goal.x,z:goal.z,face:goal.face,...(goal.deck?{deck:1}:{})};
  const options={near,swift:goal.swift,slow:s.sick||s.stats.energy<28,resuming:true};
  const live=seconds<12;
  // Older trips complete only the physical movement. The current state
  // chooses what to do there, especially after a meal in another mode.
  if(!h.move(item||null,point,live?null:()=>null,!!goal.manual,options))return;
  if(seconds>=1)advanceAway(h.walk,actor,Math.min(seconds,120));
  if(h.walk.sequence[0]?.mode==='arrive'){
    h.walk.advance(actor,.001);
    actor.stroll=null;
    if(!live&&!s.sleeping&&!s.sick&&!s.waking&&!s.pendingOffer){
      const action=h.walk.perch?C.getBreed(s.pet.breed).species==='dog'?'lie':'loaf':'look';
      h.api.homeMotion(action,6);
    }
  }
}

export function suspendRoom(h){
  h.company?.pause();
  endWelcome(h);
  if(h.refuge?.task){
    if(h.trip?.source==='refuge')h.stopRoute('suspend');
    h.refuge.reset();
  }
  if(!h.roomBreed||h.pausedAt!=null)return;
  h.pausedAt=Date.now();
  h.pausedRecord=checkpoint(h,'pause',true);
  h.emit('suspend');
}
export function resumeRoom(h,actor){
  const {state:s,weather}=h.ui.snapshot();
  if(!s?.pet)return;
  const breed=s.pet.breed,now=Date.now(),live=h.roomBreed===breed;
  const saved=live?h.pausedRecord:h.layout.positions?.[breed];
  const record=H.habits.cleanPosition(saved,h.layout,breed);
  const seconds=record?Math.max(0,(now-record.savedAt)/1000):0;
  const order=live&&h.trip?.order||record?.order;
  const justCalled=h.calls.pending?.firstFrame;
  if(justCalled)h.calls.pending.firstFrame=false;
  h.roomBreed=breed;h.pausedAt=null;h.pausedRecord=null;
  if(h.refuge)h.refuge.next=0;
  if(record&&(!live||seconds>=12)){
    h.restoring=true;
    try{
      h.stopRoute('resume');
      if(!justCalled)h.calls.cancel();
      h.walk.restore(record,C.getBreed(breed).species);
      const goal=!justCalled&&(record.goal||nextCorner(h,s,record,seconds,weather));
      if(goal&&!s.sleeping&&!s.doze&&(!s.sick||goal.manual))
        continueGoal(h,actor,s,goal,seconds,record.savedAt,order);
    }finally{h.restoring=false;}
  }else if(order&&h.trip?.source!=='call'&&h.supper?.changed(order)){
    // The owner may have offered a meal in the overlay, even if the pet
    // is still hungry. An explicit call, unlike a food search, stays put.
    h.stopRoute('meal-changed');
  }
  if(!justCalled&&!h.calls.pending)resumeRest(h,s,record,seconds);
  if(record&&!record.goal&&!justCalled&&!h.calls.pending&&seconds>=14)noticeOwner(h,seconds);
  checkpoint(h,'resume',true);
  h.emit('resume');
}
