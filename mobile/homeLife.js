import {Vector3} from '../renderer/three.js';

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
  reset(){this.cue=null;this.follow=null;this.lastChange=0;this.notice=null;}
  get story(){
    const e=this.home.effect;
    if(!e?.script)return;
    return {id:e.script.id,subject:e.item.id,elapsed:this.home.age-e.start,duration:e.duration,
      beat:e.beat,beatAge:this.home.age-e.start-e.beatStart,shooAt:e.shooAt,sill:e.script.sill,
      ground:e.script.ground,pursuit:e.pursuit};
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
      if(!sill||house.layout.items.some(f=>f.on===item.id))return;
      return {...plan,sill};
    }
    return plan;
  }
  // Moving the table doesn't banish the dove. A free ledge is enough.
  // With no nearby furniture Tutu watches from a clear stretch of floor.
  visitWindow(state,weather,encouraged=false){
    const h=this.home;
    if(state.pet.breed!=='siamese'||!H.windows?.length||!h.walk.space.approach||
       (!encouraged&&h.age<20)||weather?.isDay===false||H.habits.sky(weather)==='rain'||
       h.age-(this.last.get('siamese/sill')??-Infinity)<coolDown('sill')||!encouraged&&Math.random()>.37)return false;
    const from=h.walk.ground||h.walk.at;
    const byDistance=(a,b)=>H.gap(a,from)-H.gap(b,from);
    if(!encouraged)for(const item of h.layout.items.filter(f=>H.habits.windowFor(f)&&!h.layout.items.some(o=>o.on===f.id)).sort(byDistance)){
      if(h.move(item))return true;
    }
    for(const sill of [...H.windows].sort(byDistance)){
      const point=d=>({x:sill.x+sill.nx*d,z:sill.z+sill.nz*d,face:sill});
      const goal=point(1.27),near=point(.693);
      if(!h.walk.space.free(goal)||!h.walk.space.clear(goal,near))continue;
      if(h.move(null,goal,()=>{
        const plan={...H.habits.script('sill'),sill,ground:true,near};
        return this.start(goal,'watch',plan)||null;
      }))return true;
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
    const [first,seconds]=plan.beats[0];
    const pose=safe(s,first,Date.now())?first:'sit';
    if(plan.ground)h.api.homeMotion(pose,seconds);
    else if(!h.api.visitPlace(item.id,pose,seconds))return false;
    this.last.set(s.pet.breed+'/'+plan.id,h.age);
    h.readMemory();
    h.effect={item,use,script:plan,start:h.age,duration:plan.duration,beat:0,beatStart:0,breed:s.pet.breed,
      signals:0,action:pose};
    h.emit?.('story',{story:plan.id,item:item.id,sill:plan.sill});
    return true;
  }
  stop(){
    const h=this.home,e=h.effect;
    if(e?.use==='ball'&&e.item)h.world.position(e.item);
    h.effect=null;
    if(e?.script)h.emit?.('storyEnd',{story:e.script.id,item:e.item.id,shoo:e.shooAt!=null});
    this.follow=null;
  }
  shoo(x,y){
    const h=this.home,e=h.effect;
    if(e?.script?.id!=='sill'||e.shooAt!=null||!h.world.traces?.shoo(x,y))return false;
    if(e.pursuit&&h.walk.moving)h.walk.interrupt();
    e.shooAt=h.age-e.start;
    e.duration=e.shooAt+2.65;
    e.beat=e.script.beats.length-1;e.beatStart=e.shooAt;
    h.ui.foley?.('dove-wings');h.api.homeMotion('look_back',2.65);
    return true;
  }
  perform(actor,e,age){
    const h=this.home,{state:s,config}=h.ui.snapshot(),id=e.script.id;
    if(s.pet.breed!==e.breed||s.sleeping||s.sick||s.doze||s.preferences?.quiet||s.pendingOffer||
       config.paused||config.floating||config.docked||config.settingsOpen||h.book.open||C.mind.meeting(s,Date.now())||
       globalThis.QPetPlatform.night(config.experience)||document.hidden){
      this.stop();return;
    }
    const beats=e.script.beats;
    if(e.shooAt==null&&age>=e.beatStart+beats[e.beat][1]&&e.beat+1<beats.length){
      e.beatStart+=beats[e.beat][1];
      const [action,seconds]=beats[++e.beat];
      e.action=safe(s,action,Date.now())?action:'sit';
      h.api.homeMotion(e.action,seconds);
    }
    if(id==='sill'&&e.shooAt==null){
      const cues=[[.35,'dove-wings'],[1.75,'dove-coo'],[5.5,'dove-coo'],[8.4,'dove-wings']];
      if(e.signals<cues.length&&age>=cues[e.signals][0])h.ui.foley?.(cues[e.signals++][1]);
      // Only a clear floor allows a real pounce. From furniture just lift
      // one paw. If the owner has shooed the bird, neither is repeated.
      if(e.script.ground&&age>=7.76&&age<8.21&&!e.pursuit&&!h.walk.perch&&
        h.walk.space.clear(h.walk.at,e.script.near)){
        e.pursuit=h.walk.follow(e.script.near,null,null,'cat',null,
          {skip:true,yaw:h.walk.heading,route:[e.script.near]});
      }
    }
    if(contactToys.has(id))this.roll(e,age);
    actor.habitatGesture={use:'home',...this.story,weight:Math.min(1,age*3,(e.duration-age)*3)};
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
    shell.quaternion.setFromAxisAngle(axis,amount*delta.length()/r);
    obj.position.set(item.x,0,item.z).addScaledVector(delta,amount);
  }
  finish(e){
    const h=this.home;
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
