import {clamp} from '../renderer/math.js';
import {Vector3} from '../renderer/three.js';
import {yarnBall} from '../renderer/playdate.js';
import {discard} from '../renderer/miniatures.js';
import {floorLift} from './floorContact.js';
import {landed,departAt,flightLimit,calls,framed,sound,kernels} from './sillVisit.js';
import {readyForGuest,sawGuest} from '../renderer/guestPace.js';

const H=globalThis.QPetHabitat;
const C=globalThis.QPetCore;
const soft=['lie','sit','loaf','loaf_paws','listen','head_tilt','look','look_back','slow_blink','gaze'];
const contactToys=new Set(['fetch','cache']);
const coolDown=id=>id==='sill'?172:id==='north'?205:82;
const safe=(s,a,now)=>C.getBreedPlanToolActions(s.pet.breed).includes(a)&&C.planAllowed(s,a,now);
const toward=(p,r)=>Math.atan2(r.x-p.x,r.z-p.z);
const up=new Vector3(0,1,0);

// Landing and animation are separate. A routine starts only after reaching
// its actual support. It may be cancelled between any two beats, including
// while waiting for a desktop acknowledgement or a meal.
export class HomeLife {
  constructor(home){
    this.home=home;
    this.last=new Map();
    this.reset();
  }
  reset(){
    this.cue=null;this.follow=null;this.lastChange=0;this.notice=null;
    this.intent=null;this.guest=null;
  }
  // A visitor and an animal watching it have different lifetimes. The
  // visitor can finish its own flight while a call owns the animal's body.
  depart(item,target,plan,options,source){
    plan=plan||options.windowPlan;
    if(source==='call'||source==='trip'){
      if(source==='trip'&&this.intent)this.intent.phase='cancelled';
      return;
    }
    if(!plan?.sill){
      if(this.intent)this.intent.phase='cancelled';
      return;
    }
    if(this.intent?.plan===plan&&this.intent.phase==='paused'){
      this.intent.phase='going';
      return;
    }
    const h=this.home;
    const seat=item&&{id:item.id,type:item.type,x:item.x,z:item.z,q:item.q,deck:item.deck};
    this.intent={phase:'going',plan,seat,target,breed:h.ui.snapshot().state.pet.breed};
    this.guest={start:h.age,subject:item?.id,sill:plan.sill,deck:plan.deck||0,signals:0};
  }
  event(kind,detail){
    const intent=this.intent,h=this.home;
    if(!intent)return;
    if(kind==='call'&&['going','active','paused'].includes(intent.phase)){
      if(!this.guest||this.guest.shooAt!=null||h.age-this.guest.start>=flightLimit){
        intent.phase='cancelled';return;
      }
      intent.phase='paused';intent.after=Infinity;
    }else if(kind==='arrive'&&detail.source==='call'&&intent.phase==='paused'){
      intent.after=h.age+2.65;
    }else if(kind==='cancel'&&intent.phase==='going'){
      intent.phase='cancelled';
    }else if(kind==='suspend'){
      this.guest=null;intent.phase='cancelled';
    }
  }
  validWindow(){
    const h=this.home,i=this.intent;
    if(!i||!this.guest||this.guest.shooAt!=null||h.age-this.guest.start>=flightLimit)return false;
    const {state:s,weather}=h.ui.snapshot(),sill=i.plan.sill;
    if(s.pet.breed!==i.breed||s.sick||s.sleeping||s.doze||s.preferences?.quiet||s.pendingOffer||
      weather?.isDay===false||H.habits.sky(weather)==='rain'||!H.windows.includes(sill))return false;
    if(!i.seat)return h.walk.space.free(i.target)&&h.walk.space.clear(i.target,i.plan.near);
    const f=h.layout.items.find(f=>f.id===i.seat.id);
    return !!f&&['type','x','z','q','deck'].every(k=>f[k]===i.seat[k])&&
      !h.layout.items.some(o=>o.on===f.id)&&H.habits.windowFor(f)===sill;
  }
  tickWindow(){
    const h=this.home,i=this.intent,g=this.guest;
    if(!g||!i||i.phase==='active')return;
    const t=h.age-g.start;
    if(t>=(g.shooAt??flightLimit)+1.75){this.guest=null;return;}
    if(g.shooAt==null){
      if(g.signals<2&&t>=calls[g.signals][0])sound(h,i.plan,calls[g.signals++][1]);
      if(t>=flightLimit||!['going','paused'].includes(i.phase)){
        g.shooAt=t;sound(h,i.plan,'dove-wings');
      }
    }
    if(!['going','paused'].includes(i.phase))return;
    if(this.validWindow())return;
    const walking=i.phase==='going';
    i.phase='cancelled';
    if(walking&&h.trip?.source==='autonomy')h.stopRoute('visitor-left');
  }
  returnToWindow(){
    const i=this.intent,h=this.home;
    if(i?.phase!=='paused'||h.age<i.after||h.calls.pending||h.walk.moving)return false;
    if(!this.validWindow()){i.phase='cancelled';return false;}
    const {state, llm}=h.ui.snapshot();
    const item=i.seat&&h.layout.items.find(f=>f.id===i.seat.id);
    const from=h.walk.ground||h.walk.at;
    const route=item?h.walk.space.approach(from,item):h.walk.space.route(from,i.target,.73);
    if(!route){i.phase='failed';return false;}
    const length=route.reduce((d,p,j)=>d+H.gap(p,j?route[j-1]:from),0);
    const remaining=flightLimit-(h.age-this.guest.start);
    if(remaining<length*.7+(item?1.36:.54)||state.stats.energy<32||llm?.busy||
       C.mind.meeting(state,Date.now())){
      i.phase='cancelled';return false;
    }
    const ok=item?h.move(item,null,null,false,{story:i.plan}):
      h.move(null,i.target,()=>this.start(i.target,'watch',i.plan)||null,false,{windowPlan:i.plan});
    if(!ok)i.phase='failed';
    return !!ok;
  }
  get story(){
    const e=this.home.effect;
    if(!e?.script&&this.guest){
      const g=this.guest,elapsed=this.home.age-g.start;
      const t=Math.min(landed,g.shooAt??elapsed);
      if(elapsed<(g.shooAt??flightLimit)+1.75)
        return {id:'windowGuest',sill:g.sill,deck:g.deck,subject:g.subject,
          elapsed:t+(g.shooAt==null?0:elapsed-g.shooAt),waited:(g.shooAt??elapsed)-t,
          shooAt:g.shooAt==null?null:t};
    }
    if(!e?.script)return;
    return {id:e.script.id,subject:e.item.id,elapsed:this.home.age-e.start,duration:e.duration,
      beat:e.beat,beatAge:this.home.age-e.start-e.beatStart,shooAt:e.shooAt,sill:e.script.sill,
      ground:e.script.ground,pursuit:e.pursuit,deck:e.script.deck,waited:e.waited,
      takeoff:departAt,kernels,pounce:e.pounce};
  }
  hear(kind){
    if(!H.habits.sound(kind)||!this.home.inRoom)return;
    this.cue={kind,at:Date.now()};
    // Multiple sounds in a single decorating gesture elicit one reaction.
    if(!this.home.effect?.script)this.notice={kind,at:this.cue.at,age:0};
  }
  get sound(){
    return this.cue&&Date.now()-this.cue.at<30000?this.cue.kind:undefined;
  }
  listen(actor,dt){
    if(this.guest)this.tickWindow();
    const note=this.notice;
    if(!note||actor.habitatGesture||actor.stroll||actor.mods.sleeping)return;
    const {state,config}=this.home.ui.snapshot();
    if(Date.now()-note.at>15000||state.sick||state.sleeping||state.preferences?.quiet||config.floating||
       this.home.effect||this.home.tools.open||this.home.book.open||!this.home.ui.free()||
       !soft.includes(actor.action))return;
    const interested=state.pet.breed==='orange'&&['serve','cook'].includes(note.kind);
    note.age+=dt;
    actor.habitatGesture={use:'heard',age:note.age,weight:interested?1:.66};
    if(note.age>1.55)this.notice=null;
  }
  choose(item,options={}){
    if(!item)return;
    const house=this.home;
    const {state:s,config,weather}=house.ui.snapshot();
    if(s.sick||s.sleeping||s.doze||s.waking||s.preferences?.quiet||s.pendingOffer||s.stats.energy<28||
       config.floating||globalThis.QPetPlatform.night(config.experience)||C.mind.meeting(s,Date.now()))return;
    let id=H.habits.availableScene(s.pet.breed,item,weather);
    if(options.toy&&['soft','warm'].includes(H.catalog[item.type].use)&&safe(s,'lovie',Date.now()))id='rediscover';
    if(id==='north'&&(s.stats.energy<42||s.stats.mood<48||config.experience?.autoVoice===false))return;
    if(!id)return;
    const key=s.pet.breed+'/'+id;
    const recent=this.last.get(key);
    if(Number.isFinite(recent)&&house.age-recent<coolDown(id))return;
    // A favourite is still a choice. A repeated invitation cannot farm
    // rare encounters. The first trip keeps the breed's signature clear.
    if(Number.isFinite(recent)&&Math.random()<.22)return;
    const plan=H.habits.script(id);
    if(id==='sill'){
      const sill=H.habits.windowFor(item);
      if(!sill||house.layout.items.some(f=>f.on===item.id)||!readyForGuest('dove'))return;
      return {...plan,sill,deck:H.deckOf(item)};
    }
    return plan;
  }
  // Moving the table doesn't banish the dove. A free ledge is enough.
  // With no nearby furniture Tutu watches from a clear stretch of floor.
  visitWindow(state,weather,encouraged=false,manual=false){
    const h=this.home;
    if(!manual&&state.pet.breed!=='siamese'||!H.windows?.length||!h.walk.space.approach||!readyForGuest('dove',manual)||
       (!encouraged&&h.age<20)||weather?.isDay===false||H.habits.sky(weather)==='rain'||
       h.age-(this.last.get(state.pet.breed+'/sill')??-Infinity)<(manual?19:coolDown('sill'))||!encouraged&&Math.random()>.37)return false;
    const from=h.walk.ground||h.walk.at;
    const byDistance=(a,b)=>H.gap(a,from)-H.gap(b,from);
    if(!encouraged)for(const item of h.layout.items.filter(f=>H.habits.windowFor(f)&&!h.layout.items.some(o=>o.on===f.id)).sort(byDistance)){
      if(h.move(item))return true;
    }
    for(const sill of [...H.windows].sort(byDistance)){
      const deck=H.deckOf(from);
      const point=d=>({x:sill.x+sill.nx*d,z:sill.z+sill.nz*d,face:sill,...(deck?{deck}:{})});
      const goal=point(1.27),near=point(.693);
      if(!h.walk.space.free(goal)||!h.walk.space.clear(goal,near))continue;
      const plan={...H.habits.script('sill'),sill,ground:true,near,deck};
      if(h.move(null,goal,()=>this.start(goal,'watch',plan)||null,false,{windowPlan:plan}))return true;
    }
    return false;
  }
  start(item,use,plan){
    const h=this.home,{state:s,config}=h.ui.snapshot();
    if(!plan||s.sleeping||s.sick||s.doze||s.pendingOffer||s.preferences?.quiet||s.stats.energy<26||C.mind.meeting(s,Date.now())||
      !h.inRoom||globalThis.QPetPlatform.night(config.experience))return false;
    if(plan.id==='meadow'){
      const p=h.walk.at;
      // A dog will not roll over the flower box or off a seat.
      if(h.walk.perch||[0,1,2,3].some(i=>!h.walk.space.clear(p,{
        x:p.x+.105*Math.cos(i*Math.PI/2),z:p.z+.105*Math.sin(i*Math.PI/2)})))plan=H.habits.script('sunny');
    }
    const watching=plan.id==='sill'&&this.intent?.plan===plan;
    if(watching&&(this.intent.phase!=='going'||!this.validWindow()))return false;
    const transit=watching?h.age-this.guest.start:0;
    const elapsed=Math.min(landed,transit);
    let beat=0,beatStart=0;
    while(beat<plan.beats.length-1&&beatStart+plan.beats[beat][1]<=elapsed)beatStart+=plan.beats[beat++][1];
    const [first,span]=plan.beats[beat],seconds=Math.max(.15,span+beatStart-elapsed);
    const pose=safe(s,first,Date.now())?first:'sit';
    if(plan.ground)h.api.homeMotion(pose,seconds);
    else if(!h.api.visitPlace(item.id,pose,seconds))return false;
    this.last.set(s.pet.breed+'/'+plan.id,h.age);
    h.readMemory();
    if(watching)this.intent.phase='active';
    h.effect={item,use,script:plan,start:h.age-elapsed,duration:plan.duration,beat,beatStart,breed:s.pet.breed,
      signals:watching?this.guest.signals:0,action:pose,waited:transit-elapsed,
      pounce:plan.id==='sill'&&plan.ground&&C.getBreed(s.pet.breed).species==='cat'&&s.stats.energy>=44&&Math.random()<.56};
    h.emit?.('story',{story:plan.id,item:item.id,sill:plan.sill});
    return true;
  }
  stop(){
    const h=this.home,e=h.effect;
    if(e?.use==='ball'&&e.item)h.world.position(e.item);
    if(e?.ball){
      discard(e.ball);
      if(h.actor?.yarn?.homeBall)h.actor.yarn=null;
    }
    if(e?.tug){e.tug.position.copy(e.tug.userData.home);e.tug.rotation.z=0;}
    if(e?.script&&this.intent?.plan===e.script&&this.intent.phase==='active'){
      this.intent.phase='cancelled';this.guest=null;
    }
    h.effect=null;
    if(e?.script)h.emit?.('storyEnd',{story:e.script.id,item:e.item.id,shoo:e.shooAt!=null,seen:!!e.seen});
    if(e?.script?.id==='sill'&&(e.shooAt!=null||e.seen&&h.age-e.start>=departAt+1.61)&&!h.ui.snapshot().weather?.preview)
      h.api.rememberVisitor?.(e.breed,'dove',e.shooAt!=null?'startled':e.pursuit?'chased':'watched');
    this.follow=null;
  }
  shoo(x,y){
    const h=this.home,e=h.effect;
    if(this.guest&&e?.script?.id!=='sill'&&this.guest.shooAt==null&&h.world.traces?.shoo(x,y)){
      this.guest.shooAt=h.age-this.guest.start;
      this.tickWindow();sound(h,this.guest,'dove-wings');return true;
    }
    if(e?.script?.id!=='sill'||e.shooAt!=null||!h.world.traces?.shoo(x,y))return false;
    if(e.pursuit&&h.walk.moving)h.walk.interrupt();
    e.shooAt=h.age-e.start;
    if(this.guest)this.guest.shooAt=e.shooAt;
    e.duration=e.shooAt+2.65;
    e.beat=e.script.beats.length-1;e.beatStart=e.shooAt;
    sound(h,e.script,'dove-wings');h.api.homeMotion('look_back',2.65);
    return true;
  }
  perform(actor,e,age){
    const h=this.home,{state:s,config}=h.ui.snapshot(),id=e.script.id;
    if(s.pet.breed!==e.breed||s.sleeping||s.sick||s.doze||s.preferences?.quiet||s.pendingOffer||
       config.paused||config.floating||config.docked||config.settingsOpen||h.book.open||C.mind.meeting(s,Date.now())||
       globalThis.QPetPlatform.night(config.experience)||document.hidden){
      this.stop();return;
    }
    if(id==='sill'&&age>=landed&&!e.seen&&e.shooAt==null){
      if(h.age>=(e.nextFrame||0)){
        e.seen=framed(h,e.script.sill,e.script.deck||0);
        if(e.seen&&h.world.camera)sawGuest('dove');
        e.nextFrame=h.age+.19;
      }
      if(!e.seen){
        e.awaiting??=h.age;
        if(h.age-e.awaiting>8){
          this.last.set(e.breed+'/sill',h.age-coolDown('sill')+39);
          this.stop();return;
        }
        e.waited+=age-landed;e.start=h.age-landed;age=landed;
      }
    }
    const beats=e.script.beats;
    if(e.shooAt==null&&age>=e.beatStart+beats[e.beat][1]&&e.beat+1<beats.length){
      e.beatStart+=beats[e.beat][1];
      const [action,seconds]=beats[++e.beat];
      e.action=safe(s,action,Date.now())?action:'sit';
      h.api.homeMotion(e.action,seconds);
    }
    if(id==='sill'&&e.shooAt==null){
      if(e.signals<calls.length&&age>=calls[e.signals][0])sound(h,e.script,calls[e.signals++][1]);
      // Only a clear floor allows a real pounce. From furniture just lift
      // one paw. If the owner has shooed the bird, neither is repeated.
      if(e.pounce&&age>=departAt-.64&&age<departAt-.19&&!e.pursuit&&!h.walk.perch&&
        h.walk.space.clear(h.walk.at,e.script.near)&&
        !h.company?.others?.some(m=>H.deckOf(m.at)===H.deckOf(h.walk.at)&&H.gap(m.at,e.script.near)<1.1)){
        e.pursuit=h.walk.follow(e.script.near,null,null,'cat',null,
          {skip:true,yaw:h.walk.heading,route:[e.script.near]});
      }
    }
    if(e.item.type==='basket'&&(contactToys.has(id)||id==='roundup')){
      // Nudge the little bone in the basket. The basket itself is fixed
      // furniture, never a ball and never a second interactive play mode.
      const tug=e.tug??=h.world.furniture.get(e.item.id)?.getObjectByName('tug');
      if(tug){
        const t=age/e.duration;
        const nudge=Math.sin(Math.PI*clamp((t-.12)*2.6))**2;
        tug.position.y=tug.userData.home.y+nudge*.076;
        tug.rotation.z=Math.sin(t*27)*.32*nudge;
      }
    }else if(contactToys.has(id))this.roll(e,age);
    actor.habitatGesture={use:'home',...this.story,weight:Math.min(1,age*3,(e.duration-age)*3)};
    if(e.item.type==='basket')this.basket(actor,e,age);
  }
  // A loose ball tumbles out of the toy basket and rolls across the
  // paws. This scene never starts a fetch session or mutates inventory.
  basket(actor,e,age){
    const h=this.home,w=h.walk,f=e.item,p=w.at;
    if(!h.world?.group||!actor.avatar||w.moving||h.game?.active||h.retrieve?.active)return;
    const size=actor.avatar.dimensions().step;
    const t=age/e.duration,dx=Math.sin(w.heading),dz=Math.cos(w.heading);
    if(!e.lane){
      const track=H.toyTrack(h.layout,{type:'fetchBall',id:f.id,deck:f.deck});
      const a={x:p.x+dx*size*1.81,z:p.z+dz*size*1.81};
      const side=[1,-1].find(side=>track.clear(a,{x:a.x+dz*side*.79,z:a.z-dx*side*.79}));
      if(!side||!track.clear(f,a))return;
      e.lane={a,side};e.ball=yarnBall(h.world.group);
    }
    const {a,side}=e.lane;
    const drop=clamp((t-.08)/.218),travel=clamp((t-.361)/.548);
    const d=side*.76*(1-(1-travel)**2);
    const x=f.x+(a.x-f.x)*drop+dz*d,z=f.z+(a.z-f.z)*drop-dx*d;
    const visible=clamp(t*10)*clamp((1-t)*8);
    const y=H.baseY(f)+floorLift(h.layout,{x,z,deck:f.deck,y:H.baseY(f)});
    e.ball.visible=true;
    e.ball.scale.setScalar(.293*visible);
    e.ball.position.set(x,y+.061+.438*(1-drop*drop)+.146*Math.sin(Math.PI*drop),z);
    e.ball.rotation.set((z-f.z)/.06,0,(f.x-x)/.06);
    const beat=age-e.duration*.361+.18;
    actor.yarn={homeBall:true,x:d/size,z:1.81,focus:visible,
      paw:beat>=0&&beat<.52?{side:-side,x:0,age:beat}:null};
    if(beat>=.18&&!e.tapped){e.tapped=true;h.ui.hit?.();}
  }
  roll(e,age){
    const {item}=e,home=this.home,obj=home.world.furniture.get(item.id);
    if(!obj)return;
    if(!e.push){
      const r=H.catalog[item.type].h/2;
      const angle=toward(home.walk.at,item);
      const delta=new Vector3(.24*Math.sin(angle)+.077*Math.cos(angle),0,.24*Math.cos(angle)-.077*Math.sin(angle));
      const next={x:item.x+delta.x,z:item.z+delta.z};
      if(!H.toyTrack(home.layout,item).clear(item,next))delta.set(0,0,0);
      const axis=new Vector3(delta.z,0,-delta.x).normalize().applyAxisAngle(up,-item.q*Math.PI/2);
      e.push={delta,r,axis,shell:obj.getObjectByName('rolling')};
    }
    const {axis,delta,r,shell}=e.push;
    const u=age/e.duration;
    const amount=Math.sin(Math.PI*Math.min(1,Math.max(0,(u-.22)/.7)))**2;
    if(home.contacts?.scripted(item,{x:item.x+delta.x*amount,z:item.z+delta.z*amount})===false)return;
    shell.quaternion.setFromAxisAngle(axis,amount*delta.length()/r);
    const y=H.baseY(item)+(item.y||0);
    obj.position.set(item.x,y,item.z).addScaledVector(delta,amount);
    if(!item.on)obj.position.y+=floorLift(home.layout,{x:obj.position.x,z:obj.position.z,y,deck:H.deckOf(item)});
  }
  finish(e){
    const h=this.home;
    if(e.script&&this.intent?.plan===e.script&&this.intent.phase==='active'){
      this.intent.phase=e.shooAt==null?'complete':'cancelled';this.guest=null;
    }
    this.stop();
    if(!e.script||e.shooAt!=null||h.calls.pending||h.api.homeMind()&&h.ui.snapshot().llm?.busy)return;
    // At most one connected journey. A route always goes through the real
    // floor solver and is dropped if the pet or furniture changed.
    const next={ambush:'round',cache:'tent',bouquet:'cushion',patrol:'box'};
    const id=e.script.id;
    if(id==='fetch'||next[id]){
      const den=id==='cache'&&h.layout.traces?.[e.breed]?.toy?.[0];
      const object=(den&&h.layout.items.find(f=>f.id===den.id&&['nest','tent','bench'].includes(f.type)))||
        h.layout.items.find(f=>f.type===next[id]);
      if(id!=='fetch'&&!object)return;
      if(id!=='fetch'&&H.gap(h.walk.at,object)>(den?15:8.8))return;
      if(Math.random()<(id==='patrol'?.52:.19))return;
      this.follow={breed:e.breed,from:id,object,after:h.age+.43,expires:h.age+4};
    }
  }
  continueTrip(){
    if(this.returnToWindow())return true;
    const job=this.follow,h=this.home;
    if(!job||h.age<job.after)return false;
    this.follow=null;
    const {state:s,llm}=h.ui.snapshot();
    if(h.age>job.expires||s.pet.breed!==job.breed||s.stats.energy<42||llm?.busy)return false;
    if(job.from==='fetch'){
      const point={x:.37,z:3,face:{x:0,z:4.3}};
      if(!h.walk.space.free(point))return false;
      const moved=h.move(null,point,()=>{
        // Keep the same cloth bone through the final nuzzle. The general
        // invitation action would replace it with a flying disc.
        const hug=safe(h.ui.snapshot().state,'lovie',Date.now());
        const duration=hug?7.4:4.8;
        h.api.homeMotion(hug?'lovie':'welcome_wag',duration);
        h.effect={use:'wait',start:h.age,duration};
        return true;
      },false,{swift:true});
      if(moved)h.walk.carryHome();
      return moved;
    }
    if(!h.layout.items.includes(job.object))return false;
    const moved=h.move(job.object,null,null,false,{swift:job.from==='ambush'});
    if(moved&&job.from==='cache')h.walk.carryHome();
    return moved;
  }
}
