// A stroke can get an ear twitch, a curious glance or a real visit.
// The owner's camera and the current activity always take precedence.
const H=globalThis.QPetHabitat;
const resting=new Set(['idle','sit','stand','look','look_back','listen','daze','loaf',
  'loaf_paws','lie','slow_blink','gaze','company']);
const keen=new Set(['curious','lively','mischievous','goofy','clingy']);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const followingPlan=s=>s.behavior?.source==='llm'&&s.behavior.endsAt>Date.now();

// The planting camera leaves spare height on a phone held vertically and
// spare width in landscape. Keep paws, ears and tail outside the tool area.
function verge(h,field,plot){
  const b=field.bed,w=h.walk,from=w.ground||w.at;
  const back=b.z-b.d*.5-.89,side=b.w*.5+.91,spread=Math.min(b.w*.37,1.57);
  const horizontal=(field.width||390)>(field.height||844)*1.14;
  const offset=clamp(plot.x-b.x,-spread,spread);
  const choices=[];
  if(horizontal){
    // Leave the stream on the right and the shoulder flowers alone.
    const first=-1;
    for(const k of [first,-first]){
      // Stay below the row of zone and recipe controls on short screens.
      for(const depth of [.05,.23,-.17,.32,-.24])choices.push({x:b.x+side*k,z:b.z+b.d*depth});
    }
  }else{
    // The bench behind the vegetable bed is a real obstacle. Try the
    // gaps along the rear path before considering the near verge.
    const first=offset>0?1:-1;
    for(const z of [back,back+.32,b.z+b.d*.5+.96]){
      for(const dx of [0,-Math.min(spread,1.46),offset,first*spread,-first*spread,-.59,.59])choices.push({x:b.x+dx,z});
    }
  }
  for(const to of choices){
    if(!w.space.free(to)||h.company?.occupied?.({walk:w},to))continue;
    const route=w.space.route(from,to,.045);
    if(!route)continue;
    const stop=route.at(-1)||from;
    // Face the crop with a slight turn towards the gardener on a side
    // approach. The native walk also performs the final turn in place.
    const yaw=horizontal?Math.sign(b.x-stop.x)*.63:
      stop.z<b.z?clamp(Math.atan2(plot.x-stop.x,plot.z-stop.z),-.29,.29):
        Math.atan2(plot.x-stop.x,plot.z-stop.z);
    return {stop,route,yaw};
  }
}

function available(h,s,c){
  if(!h.inRoom||!h.actor||!s||document.hidden||!h.ui.stage()||!h.ui.free()||
    c.floating||c.locked||c.paused||c.settingsOpen||c.docked||s.preferences?.quiet||s.pendingOffer||
    s.waking||s.doze||s.sleeping||s.sick||s.stats.energy<20||s.stats.mood<12||
    globalThis.QPetPlatform?.night(c.experience)||globalThis.QPetCore?.mind?.meeting(s,Date.now()))return false;
  if(h.discovery?.goal||h.walk.airborne||h.walk.inTray||h.walk.moving||h.walk.perch||h.effect||h.lenses?.immersive||
    h.company?.busy||h.calls?.pending||h.tools?.open||h.game?.active||h.supper?.busy||h.photo?.active||
    h.retrieve?.active||h.riverside?.active||h.guests?.current||h.wildlife?.current||h.actor.mods?.sleeping)return false;
  return (!h.book?.open||h.book.field?.active)&&resting.has(h.actor.action);
}

export class FarmCompanion{
  constructor(home,random=Math.random){
    this.home=home;this.random=random;this.reset();
  }
  reset(){
    this.known=null;
    this.next=0;this.callAt=0;this.remindAt=0;
    this.pending=null;this.visitAt=0;this.watching=null;
    this.portraitSpace=0;
    this.favorites=new Set();
  }
  // A quiet invitation on entry, including when the player is only looking.
  // Never wake, redirect, or move a pet while switching between seed trays.
  enter(field){
    const h=this.home,bed=field.bed;
    if(!bed?.slots.length||!h.move||this.pending?.bed===bed||h.age<this.visitAt)return;
    const {state:s,weather:w}=h.ui.snapshot();
    if(!s||s.sleeping||s.sick||s.doze||s.preferences?.quiet||followingPlan(s)||
      s.stats.energy<32||s.stats.fullness<21||s.stats.hydration<23||
      w?.rainRate>.2||w?.snowRate>.15||w?.ground?.snow>.32)return;
    const slot=bed.slots.find(i=>field.info.plots[i]?.ready)??bed.slots[0];
    this.pending={start:h.age+.63,expires:h.age+26,bed,slot,breed:s.pet.breed};
  }
  // Coalesce an entire sweep, then plan off the input path. Do not
  // reroll every tile or interrupt an animal on its way to something else.
  consider(kind,slot,s,special,engaged){
    const h=this.home,t=h.age,field=h.book?.field;
    if(!field?.active||!field.bed?.slots.includes(slot)||!h.move||kind==='ready')return;
    if(this.pending?.bed===field.bed){this.pending.slot=slot;return;}
    if(t<this.visitAt||s.stats.energy<32||s.stats.hydration<23||s.stats.fullness<21||followingPlan(s))return;
    const {weather}=h.ui.snapshot();
    const rain=weather?.rainRate>.2||weather?.snowRate>.15;
    const bonus=(special?.26:0)+(engaged?.17:0)+(kind==='harvest'?.13:0);
    const chance=(.45+bonus)*(s.stats.energy<47?.6:1)*(rain?.27:1);
    this.visitAt=t+12;
    if(this.random()>chance)return;
    this.pending={start:t+.47,expires:t+9,bed:field.bed,slot,breed:s.pet.breed};
  }
  update(){
    const h=this.home,p=this.pending;
    const field=h.book?.field;
    if(!field?.active||field.bed!==this.watching||h.walk.moving||field.editor)this.watching=null;
    if(!p||h.age<p.start)return;
    const {state:s,config:c,llm}=h.ui.snapshot();
    if(!field?.active||field.editor||field.bed!==p.bed||p.breed!==s.pet.breed||h.age>p.expires||
      s.doze||s.sick||s.sleeping||s.preferences?.quiet||h.calls?.pending||followingPlan(s)){
      this.pending=null;return;
    }
    if(llm?.busy||!available(h,s,c)){p.start=h.age+.32;return;}
    this.pending=null;
    const target=H.fields(h.layout).plots[p.slot];
    if(!target)return;
    const approach=verge(h,field,target);
    if(!approach)return;
    const {stop,route,yaw}=approach;
    const brisk=s.stats.energy>45&&H.gap(h.walk.at,stop)>2.35;
    const arrived=()=>{
      const {state,config}=h.ui.snapshot();
      if(!field.active||field.editor||field.bed!==p.bed||state.pet.breed!==p.breed||
        !available(h,state,config)||followingPlan(state)||H.gap(h.walk.at,stop)>.12)return null;
      this.watching=p.bed;
      this.portraitSpace=.448;
      for(const item of h.layout.items){
        if(H.deckOf(item)||H.hanging(item))continue;
        this.portraitSpace=Math.min(this.portraitSpace,Math.sqrt(H.gapToBox(H.box(item),stop.x,stop.z))-.104);
      }
      const side=-Math.sign(yaw)||1;
      h.actor.interestCue={life:1.84,side,yaw:clamp(-yaw,-.47,.47),nod:1.58};
      h.api.homeMotion('look_up',2.9);
      h.delay=Math.max(h.delay||0,6.25);
      field.onCompanion?.({kind:'watch',slot:p.slot});
      return true;
    };
    if(h.move(null,stop,arrived,false,{external:true,route,yaw,swift:brisk})){
      this.visitAt=h.age+48+this.random()*28;
      if(h.owner?.slot!=null)h.owner.after=0;
    }
  }
  // Called with the same snapshot used by the field meshes, including
  // after re-entry. An initial already-ripe crop is left to GardenFinds.
  observe(info){
    const h=this.home;
    const old=this.known;
    this.known=info;
    this.favorites=new Set(info.recipes.filter(r=>r.tastedAt&&r.favorite).flatMap(r=>Object.keys(r.cost)));
    if(!old||old.breed!==info.breed||old.kind!==info.kind||h.age<this.remindAt)return;
    const newlyRipe=[];
    const field=h.book?.field;
    for(const [slot,p] of info.plots.entries()){
      // A flower maturing across the river shouldn't announce itself as a
      // ripe carrot in the current view. Its own zone retains the badge.
      if(field?.active&&field.bed&&!field.bed.slots.includes(slot))continue;
      const prev=old.plots[slot];
      if(p.ready&&!p.faded&&prev?.id===p.id&&prev.start===p.start&&!prev.ready)newlyRipe.push(slot);
    }
    if(!newlyRipe.length)return;
    const slot=newlyRipe.find(i=>this.favorites.has(info.plots[i].id))??newlyRipe[0];
    if(!h.book?.field?.active)return slot;
    if(this.moment('ready',slot,{ok:true,crop:info.plots[slot].id})){
      this.remindAt=h.age+65;
      // No second bubble on exiting the field during this harvest.
      if(h.finds)h.finds.next=Math.max(h.finds.next,this.remindAt);
    }
  }
  moment(kind,slot,result){
    const h=this.home,t=h.age;
    if(!result?.ok||!Number.isInteger(slot)||!H.fields(h.layout).plots[slot]||
       !['plant','water','harvest','ready'].includes(kind))return false;
    const crop=result.crop||result.id||this.known?.plots[slot]?.id;
    const {state:s,config:c}=h.ui.snapshot();
    if(!crop||!s||!h.actor||s.sleeping||s.sick||s.doze||s.preferences?.quiet)return false;
    const at=h.walk.at,target=H.fields(h.layout).plots[slot],dog=h.actor.rig?.S?.dog;
    const dx=target.x-at.x,dz=target.z-at.z;
    const range=Math.hypot(dx,dz),nearby=!at.deck&&range<6.6;
    const heading=Math.atan2(dx,dz)-h.walk.heading;
    const angle=Math.atan2(Math.sin(heading),Math.cos(heading));
    const liked=this.favorites.has(crop);
    const special=liked||s.pet.breed==='siamese'&&crop==='corn'||
      s.pet.breed==='tuxedo'&&crop==='cotton'||s.pet.breed==='calico'&&crop==='daisy'||
      dog&&crop==='carrot';
    const engaged=keen.has(s.pet.personality);
    this.consider(kind,slot,s,special,engaged);
    if(t<this.next||!available(h,s,c)||kind==='ready'&&h.ui.present?.()===false)return false;
    const harvest=kind==='harvest'||kind==='ready';
    const chance=(nearby?.54:.22)+(special?.33:0)+(engaged?.12:0)+(harvest?.19:0);
    this.next=t+4.4+this.random()*3;
    if(kind!=='ready'&&this.random()>chance)return false;
    // The rig applies its own ear, pupil, gaze and neck limits. Turn an
    // ear towards a sound behind the pet, never twist its neck backwards.
    const cue={life:1.84,side:Math.sign(angle)||1,yaw:clamp(angle,-.56,.56),
      nod:nearby&&Math.abs(angle)<1.3?-clamp(.96/Math.max(range,1),.13,.68):.1};
    h.actor.interestCue=cue;
    let action='listen';
    const modelBusy=followingPlan(s);
    const voice=harvest&&t>=this.callAt&&special&&c.experience?.autoVoice!==false&&
      c.experience?.voice!==false&&s.stats.energy>39&&this.random()<.27;
    if(nearby&&!modelBusy){
      if(voice)action=dog?'bark':'meow';
      else if(this.watching&&this.watching===h.book?.field?.bed&&h.book.field.active&&
        Math.abs(h.walk.heading)<1.23&&this.random()<.33)action='look_up';
      else if(Math.abs(angle)>1.78)action='look_back';
      else if(kind==='water')action=dog?'head_tilt':'listen';
      else if(range<1.85)action='sniff';
      else if(harvest&&special)action=dog?'welcome_wag':'slow_blink';
      else action=kind==='plant'?'head_tilt':'look';
      if(h.api.homeMotion(action,voice?1.85:2.45)!==false){
        if(voice)this.callAt=t+112;
        h.delay=Math.max(h.delay||0,3.1);
      }else action='listen';
    }
    if(kind!=='ready'&&h.owner?.slot===slot)h.owner.after=0;
    if(h.book?.field?.active)h.book.field.onCompanion?.({kind,crop,slot,action});
    return true;
  }
}
