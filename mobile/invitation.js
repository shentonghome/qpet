// A call is a piece of information for the animal. No path is changed
// before an answer. History stays here, not in the household or chat log.
const H=globalThis.QPetHabitat;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const quiet=new Set(['loaf','loaf_paws','lie','chin_rest','daze','doze','belly','nap','side_sleep']);
const resting=new Set(['soft','tent','warm','rest']);
const eager=new Set(['goofy','mischievous','lively']);
const active=new Set(['ball','climb','high','perch','hide','stroll']);

export function inclination(state,info,random=Math.random){
  const {pet,stats}=state;
  const {kind,use,activity,recent=0,visits=0,distance=0,type}=info;
  const sport=active.has(use)||kind==='yarn'||kind==='stroll';
  const rest=resting.has(use),tired=stats.energy<43;
  const dog=info.dog,temper=pet.personality;
  const needs=(type==='dish'&&stats.fullness<51)||(type==='water'&&stats.hydration<51);
  const hold=state.sick||state.sleeping||state.doze||state.waking?.end>Date.now()||stats.energy<16||
    sport&&stats.energy<30||info.cooling||recent>=4||info.samePerch;
  if(hold)return {answer:'stay',firm:true,chance:0};
  let chance=.72+({clingy:.093,tsundere:-.143,lazy:-.127,goofy:.012,lively:.082,
    mischievous:-.024,glutton:-.061}[temper]||0);
  chance+=(stats.mood-65)*.0027+(stats.attachment-25)*.0013;
  if(sport)chance+=(stats.boredom-42)*.0027+(eager.has(temper)?.082:0);
  if(tired)chance+=rest?.19:sport?-.32:-.183;
  if(temper==='glutton'&&type==='dish')chance+=.19;
  if(pet.breed==='siamese'&&use==='fish')chance+=.158;
  if(temper==='lazy'&&rest)chance+=.17;
  if(dog&&(kind==='spot'||kind==='stroll'||use==='ball'))chance+=.071;
  if(needs)chance+=.22;
  else if(stats.hydration<24||stats.fullness<24)chance-=.31;
  if(activity==='moving'||activity==='curious')chance-=.27;
  if(activity==='resting'&&!rest)chance-=.23;
  if(state.preferences?.quiet)chance-=.12;
  chance+=.02*Math.min(5,visits)-.016*Math.max(0,distance-2.7)-.136*recent;
  chance=clamp(chance,.08,.954);
  if(random()>=chance)return {answer:'stay',chance};
  const pause=(temper==='lazy'||temper==='tsundere'?.33:.129)+(activity==='free'?0:.17);
  return {answer:random()<pause?'wait':'come',chance};
}

export class Calls{
  constructor(){
    this.history=new Map();
    this.pending=null;
    this.voice=null;
  }
  cancel(){
    if(this.pending)clearTimeout(this.pending.timer);
    this.pending=null;
    this.voice=null;
  }
  offer(house,kind,item,point,accept,random=Math.random){
    if(this.pending)return false;
    const {state:s}=house.ui.snapshot();
    const now=Date.now(),breed=s.pet.breed,walk=house.walk;
    const key=kind+(item?item.id:'');
    const old=(this.history.get(breed)||[]).filter(r=>now-r.at<30000);
    const last=old.at(-1);
    if(last&&now-last.at<1950)return false;
    const goal=item||point||walk.at;
    const activity=walk.moving?'moving':house.effect?'curious':quiet.has(house.actor?.action)?'resting':'free';
    const proposal={kind,room:H.roomAt(goal.x,goal.z).id,activity,recent:Math.min(old.length,4)};
    if(item)proposal.id=item.id;
    const result=inclination(s,{...proposal,use:item?H.affordance(item,s.pet):kind,
      type:item?.type,dog:!!house.actor?.rig.S.dog,visits:house.layout.likes[breed]?.[item?.type],
      distance:H.gap(goal,walk.at),samePerch:!!item&&walk.perch?.id===item.id,
      cooling:old.some(r=>r.key===key&&r.declined&&now-r.at<12000)},random);
    if(result.firm&&old.length>=4){
      house.tools.tell('等一会儿再叫我吧');
      return false;
    }
    const entry={key,at:now};
    this.history.set(breed,old.concat(entry));
    const call=this.pending={};
    this.voice={start:house.age,goal,kind,duration:4.3,answer:'hear'};
    house.tools.tell('听见啦…');
    const valid=()=>{
      const {state,config}=house.ui.snapshot();
      return this.pending===call&&house.inRoom&&house.visible&&house.ui.ready()&&house.ui.stage()&&
        !document.hidden&&!config.settingsOpen&&state.pet.breed===breed&&!state.sleeping&&!state.sick&&
        !state.doze&&state.stats.energy>=16&&Date.now()-now<9000&&
        (!house.active||house.redirectable)&&(!item||house.layout.items.includes(item));
    };
    const settle=raw=>{
      if(this.pending!==call||call.settled)return;
      call.settled=true;
      clearTimeout(call.timer);
      if(!valid()){this.cancel();return;}
      const answer=['stay','wait','come'].includes(raw)?raw:result.answer;
      const late=answer==='wait';
      const elapsed=Date.now()-now;
      const delay=late?1320+random()*1550:Math.max(60,360+random()*370-elapsed);
      this.voice.answer=answer;
      this.voice.duration=(house.age-this.voice.start)+delay/1000+(answer==='stay'?1.25:.15);
      if(late)house.tools.tell('等我一下下…');
      call.timer=setTimeout(()=>{
        if(!valid()){if(this.pending===call)this.cancel();return;}
        this.pending=null;
        if(answer==='stay'){
          entry.declined=true;
          house.tools.tell(result.firm&&old.length?'等一会儿再叫我吧':
            activity==='moving'?'我想先去那边看看':activity==='resting'?'这里好舒服，再赖一会儿':
              s.stats.energy<43?'让我歇歇嘛':random()<.5?'耳朵听见了，爪爪没动':'我还想在这里待一会儿');
          return;
        }
        house.tools.tell(null);
        this.voice=null;
        accept();
      },delay);
    };
    if(result.firm||!house.api.considerCall||!house.api.homeMind()||old.some(r=>r.asked&&now-r.at<14000)){
      settle(result.answer);
    }else{
      if(!walk.moving&&!house.effect)house.api.homeIntent();
      entry.asked=true;
      call.timer=setTimeout(()=>settle(null),3700);
      Promise.resolve().then(()=>house.api.considerCall({...proposal,leaning:result.answer})).then(settle,()=>settle(null));
    }
    return true;
  }
  animate(house,actor){
    const v=this.voice;
    if(!v)return;
    const t=house.age-v.start;
    if(t>v.duration){this.voice=null;return;}
    if(house.walk.moving||actor.mods.sleeping||house.game.active||house.tools.open)return;
    const from=house.walk.at;
    const angle=Math.atan2(v.goal.x-from.x,v.goal.z-from.z)-house.walk.heading;
    const towards=clamp(Math.sin(angle),-.9,.9);
    actor.habitatGesture={use:'call',age:t,weight:clamp(Math.min(t*5,(v.duration-t)*3.6),0,1),
      towards,stay:v.answer==='stay'};
  }
}

// A sustained tilt is a hint, not a stream of requests. Keep the response
// for a short stride so a 120 Hz device cannot reroll a refusal every frame.
export function willingToFollow(state,pad,goal,from,dog,random=Math.random){
  if(state.sleeping||state.sick||state.doze||state.stats.energy<18)return false;
  if(pad.time<(pad.pauseUntil||0))return false;
  if(pad.time<(pad.followUntil||0))return true;
  const info={kind:'spot',use:'guide',dog,distance:H.gap(goal,from),activity:'free'};
  const {chance,firm}=inclination(state,info,()=>1);
  if(firm)return false;
  if(random()<clamp(chance+.145,.4,.95)){
    pad.followUntil=pad.time+1.8+1.7*random();
    return true;
  }
  pad.pauseUntil=pad.time+1.4+1.5*random();
  return false;
}
