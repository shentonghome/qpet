// A welcome belongs to one real absence. It can yield to touch, eating or
// sleep without leaving a saved route that replays on the next visit.
const H=globalThis.QPetHabitat,C=globalThis.QPetCore;
const occupied=new Set(['eat','drink','groom','sleep','paws_sleep','nod_off','sick','dream','wake','sniff_food','lovie']);
const gentle=new Set(['lie','loaf','loaf_paws','daze','belly_sun','sunbathe','chin_rest','curl']);
const friendly=new Set(['lively','clingy','goofy','mischievous','curious']);
const shy=new Set(['tsundere','lazy']);
const dog=s=>C.getBreed(s.pet.breed).species==='dog';
const gate={x:0,z:5.94};

function occupiedNow(h,s){
  return !h.inRoom||h.layout.moveIn||h.world.homecoming||h.ui.guide?.open||!h.ui.stage()||
    s.sleeping||s.sick||s.doze||s.waking||s.preferences?.quiet||s.pendingOffer||
    s.stats.energy<17||Math.min(s.stats.hydration,s.stats.fullness)<25||
    h.calls.pending||h.supper?.busy||h.supper?.table||h.retrieve?.active||h.riverside?.active||
    h.tools.open||h.book.open||h.game.active||h.company?.busy||h.guests?.current||
    h.lenses?.immersive||h.navigator?.lapsing||h.photo?.active||h.refuge?.task||h.walk.inTray||
    h.walk.at.stair||h.effect||occupied.has(h.actor?.action)||
    s.behavior?.source==='llm'&&s.behavior.endsAt>Date.now();
}

export function welcomeChoice(h,seconds,roll=Math.random){
  const {state:s,weather,config}=h.ui.snapshot(),p=h.walk.at;
  if(seconds<14||occupiedNow(h,s)||h.walk.moving||!h.ui.free()||
    config.locked||window.QPetPlatform?.night?.(config.experience))return;
  const {personality}=s.pet,{attachment=18,energy,mood}=s.stats;
  const warm=friendly.has(personality),slow=shy.has(personality);
  const close=H.gap(p,gate)<1.18;
  const dry=H.canRest(h.layout,gate,s.pet,weather);
  if(seconds<105||close||slow||energy<44||mood<35||H.deckOf(p)||gentle.has(h.actor.action)||
    weather?.isDay===false||h.walk.perch)return 'glance';
  const odds=.14+(warm?.31:.05)+Math.min(.29,seconds/9000)+attachment*.0037+
    (energy-55)*.002+(mood-55)*.0015;
  if(roll()>Math.min(1,odds))return 'glance';
  return dry?'gate':'porch';
}

function pathToOwner(h,s,weather,kind){
  const w=h.walk,peers=h.company?.peers?.(null)||[];
  const space=peers.length?h.company.floor(w,peers):w.space;
  const front=kind==='gate'?gate:{x:0,z:3.02};
  const candidates=[front,{x:-.47,z:front.z-.4},{x:.47,z:front.z-.4}];
  const dry=p=>H.canRest(h.layout,p,s.pet,weather);
  for(const point of candidates){
    if(H.gap(point,w.at)<1.08||!dry(point)||!space.free(point)||h.company?.occupied?.({walk:w},point))continue;
    const route=space.route(w.at,point,.05);
    if(!route?.length||route.some(p=>!dry(p)))continue;
    if(route.reduce((sum,p,i)=>sum+H.gap(p,route[i-1]||w.at),0)>11)continue;
    return {point,route};
  }
}

export function noticeOwner(h,seconds,roll){
  if(h.lastWelcome&&Date.now()-h.lastWelcome<90000)return;
  let kind=welcomeChoice(h,seconds,roll);
  if(!kind)return;
  const {state,weather}=h.ui.snapshot();
  const path=kind!=='glance'&&pathToOwner(h,state,weather,kind);
  if(!path)kind='glance';
  const side=h.walk.at.x>0?-1:1;
  h.lastWelcome=Date.now();
  h.actor.interestCue={life:1.7,side,yaw:.31*side,nod:.4};
  if(!gentle.has(h.actor.action))h.api.homeMotion(kind==='glance'?'look':'listen',1.7);
  h.delay=Math.max(4.6,h.delay);
  if(path)h.welcome={kind,start:h.age,layout:h.layout,breed:state.pet.breed,...path};
  return kind;
}

export function endWelcome(h){
  if(!h.welcome)return;
  const {trip}=h.welcome;
  h.welcome=null;
  if(trip&&h.trip===trip)h.stopRoute('welcome');
}

export function welcomeFrame(h,s,weather){
  const job=h.welcome;
  if(!job)return;
  const age=h.age-job.start;
  if(job.breed!==s.pet.breed||job.layout!==h.layout||occupiedNow(h,s)||
    !H.canRest(h.layout,job.point,s.pet,weather)||age>19||job.trip&&h.trip!==job.trip){
    endWelcome(h);return;
  }
  if(job.trip||age<.72)return;
  if(h.walk.moving||!h.ui.free()){endWelcome(h);return;}
  const ok=h.move(null,job.point,()=>{
    if(h.welcome!==job)return null;
    h.welcome=null;
    h.api.homeMotion(dog(s)?'welcome_wag':'rub',3.25);
    h.delay=Math.max(5,h.delay);
    return true;
  },false,{external:true,swift:true,yaw:0,route:job.route,onCancel:()=>{if(h.welcome===job)h.welcome=null;}});
  if(ok)job.trip=h.trip;
  else endWelcome(h);
}
