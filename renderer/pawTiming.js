// The rig and the sound mixer use the same four stance origins. Phase zero
// is the frame on which a paw finishes swinging and accepts weight.
export const runHindPhase=.486;
export const pawOffset=(paw,hind,lead=.5)=>(paw%2)*lead+(paw>=2?hind:0);
const silent=Object.freeze([]);

export function contacts(prev,phase,hind,lead=.5){
  if(!Number.isFinite(prev)||!Number.isFinite(phase)||prev===phase)return silent;
  const wrap=phase<prev?1:0;
  if(phase+wrap-prev>.52)return silent; // Don't replay a seek or a suspended tab.
  const hits=[];
  for(let paw=0;paw<4;paw++){
    const offset=pawOffset(paw,hind,lead);
    const cycle=Math.floor(prev+offset);
    // Test both ends with the rig's arithmetic. A tolerance on only one
    // end can fire twice on either side of an almost-exact footfall.
    if(Math.floor(phase+offset)+wrap>cycle)hits.push({paw,t:cycle+1-offset});
  }
  return hits.length?hits.sort((a,b)=>a.t-b.t).map(hit=>hit.paw):silent;
}

// Use the actual animated feet, including the pose's local offset and yaw.
// This also works with a stationary character and a moving dollhouse.
const slots=['pawR','pawL','hindR','hindL'];
export function pawLocation(actor,paw,camera){
  if(!actor.avatar?.anchor)return {};
  const p=actor.avatar.anchor(slots[paw]||'floor');
  const unit=actor.avatar.dimensions().meter;
  const pos={x:p.x*unit,z:p.z*unit};
  if(camera&&p.project){
    pos.distance=camera.position.distanceTo(p)*unit;
    pos.pan=p.project(camera).x;
  }
  return pos;
}

const jumping=new WeakMap(), raised=new WeakMap();
// A stationary dance or a dig has no walk cycle. Wait for each lifted
// forepaw to settle, so a slower dance or an early stop sounds right too.
function forepaws(actor,dig,camera){
  let last=raised.get(actor);
  if(!last||last.dig!==dig||last.start!==actor.start){
    last={start:actor.start,dig,peak:[0,0]};
    raised.set(actor,last);
  }
  const p=actor.lastPose;
  let contacts;
  for(let paw=0;paw<2;paw++){
    const y=dig?.31*(paw?1:-1)*p.digLift:p[paw?'pawL':'pawR'];
    if(y>.075)last.peak[paw]=Math.max(y,last.peak[paw]);
    if(y<.026&&last.peak[paw]){
      const speed=Math.min(.79,.21+last.peak[paw]*1.86);
      last.peak[paw]=0;
      (contacts??=[]).push({kind:'step',paw,speed,...pawLocation(actor,paw,camera)});
    }
  }
  return contacts||silent;
}
export function footContacts(actor,prev,camera){
  const nav=actor.stroll,p=actor.lastPose;
  if(nav?.air||nav?.spring||actor.carried>.01||actor.mods?.sleeping||p?.lifted>.01){
    jumping.delete(actor);raised.delete(actor);return silent;
  }
  // Furniture jumps are emitted by Journey at touchdown. Free animation
  // leaps have a real vertical offset instead of a navigation arc.
  const jump=p?.jump||0,peak=jumping.get(actor);
  if(nav||!Number.isFinite(prev)||peak?.action!==actor.action||peak?.start!==actor.start)jumping.delete(actor);
  if(!nav&&jump>.16){
    jumping.set(actor,{action:actor.action,start:actor.start,height:Math.max(jump,jumping.get(actor)?.height||0)});
  }else if(jumping.has(actor)&&jump<.065){
    jumping.delete(actor);
    return [{kind:'land',paw:0,speed:Math.min(1,.32+peak.height*.66),...pawLocation(actor,-1,camera)}];
  }
  const dig=actor.action==='dig'||actor.habitatGesture?.use==='dig';
  if(!nav&&p&&jump<.065&&(dig||actor.action==='dance'))return forepaws(actor,dig,camera);
  raised.delete(actor);
  const walk=nav?.walk??p?.walk??0,run=nav?(nav.run||0):(p?.run||0);
  const speed=Math.min(1,Math.max(walk,run));
  if(speed<.16||jump>.065||!nav&&(p?.air>.06||p?.leap>.08))return silent;
  const motion=actor.moves.gait;
  const hits=run>walk?contacts(prev,actor.phase,runHindPhase,motion.lead):
    contacts(prev,actor.phase,motion.hindPhase);
  return hits.length?hits.map(paw=>({kind:'step',paw,speed,run:run>walk,
    turn:Math.abs(nav?.turn||0)>.37,stealth:!!nav?.stalk||actor.action==='stalk'&&!nav,
    ...pawLocation(actor,paw,camera)})):silent;
}
