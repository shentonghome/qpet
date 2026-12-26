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

export function footContacts(actor,prev){
  const nav=actor.stroll,p=actor.lastPose;
  if(nav?.air||nav?.spring||actor.carried>.01||actor.mods?.sleeping)return silent;
  const walk=nav?.walk??p?.walk??0,run=nav?0:(p?.run||0);
  const speed=Math.min(1,Math.max(walk,run));
  if(speed<.16||!nav&&(p?.air>.06||p?.leap>.08))return silent;
  const motion=actor.moves.gait;
  const hits=run>walk?contacts(prev,actor.phase,runHindPhase,motion.lead):
    contacts(prev,actor.phase,motion.hindPhase);
  return hits.length?hits.map(paw=>({paw,speed})):silent;
}
