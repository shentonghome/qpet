import {CompanyWalk,bearing,turnTo} from './companyWalk.js';
import {spare,seatBack} from './seatPlaces.js';
import {guestView} from './sharedOuting.js';
import {playStats} from './companyTag.js';
import {CompanyMenu} from './companyMenu.js';
import {HouseholdSign} from './companySign.js';
import {atPlay,playTogether,endPair,familiarity,greetDistance} from './companyPlay.js';
import {explore,peerLife,endMeeting,engaged} from './companyLife.js';
import {Footfalls} from './footfalls.js';
import {floorLift} from './floorContact.js';
import {contactFrame} from './companyContact.js';
import {shelterGuest} from './refuge.js';
import {PetGallery} from '../renderer/gallery.js';
import {PetAnimator} from '../renderer/animator.js';
import {Group} from '../renderer/three.js';

const H=globalThis.QPetHabitat,C=globalThis.QPetCore;
const face=(a,yaw,d)=>({x:a.x+Math.sin(yaw)*d,z:a.z+Math.cos(yaw)*d,...(a.deck?{deck:1}:{})});
const same=(a,b)=>H.deckOf(a)===H.deckOf(b);
const floor=w=>w.ground||w.at;
const groundPose=new Set(['stand','sit','look','lie','company','listen','loaf','loaf_paws','sniff','daze','idle','head_tilt','slow_blink']);
const pick=list=>list[Math.floor(Math.random()*list.length)];
const someone=record=>record.pet.breed;
const paused=h=>!h.inRoom||document.hidden||h.ui.snapshot().config.settingsOpen;
const quiet=h=>{
  const {state:s,config:c}=h.ui.snapshot();
  return !!(s.sleeping||s.waking||s.doze||s.sick||s.preferences?.quiet||window.QPetPlatform.night(c.experience));
};
function visitor(b,history){
  const s=C.createState(b.id);
  return {pet:{breed:b.id,name:b.nick,personality:b.temper},stats:{energy:78,mood:82},
    outfit:C.catalog.outfit(b.id,s.outfit),life:C.lifeSummary(s),
    previous:history?.game,visits:history?.count||0};
}
export class Company extends CompanyWalk{
  get tagStats(){return playStats(this);}
  constructor(home){
    super(home);
    home.world.company=this;
    this.menu=new CompanyMenu(this);
    this.sign=new HouseholdSign(this);
    this.generation=0;
    this.loaders=new Map();
    this.cards=[];
    this.memory=new Map();
    this.doorAt=128+Math.random()*115;
  }
  get busy(){return !!(this.menu.visible||this.pair||this.meeting?.lead.owner||this.request?.kind==='ball'||this.gatherUntil>this.home.age);}
  get life(){return this.home.api.household?.()||{};}
  get capacity(){
    const {config}=this.home.ui.snapshot();
    const touch=config.capabilities?.touch;
    const quality=config.experience?.worldQuality||config.experience?.quality;
    const low=typeof navigator!=='undefined'&&(navigator.deviceMemory<=3||navigator.hardwareConcurrency<=4);
    return quality==='battery'||low||touch&&!['fine','ultra'].includes(quality)?1:2;
  }
  get count(){return this.others.length+this.loaders.size;}
  get blocked(){
    const h=this.home;
    return this.supports.filter(id=>!spare(h.walk,h.layout.items.find(f=>f.id===id),this.peers(null)));
  }
  get supports(){
    if(!this.others.length)return [];
    return this.others.flatMap(m=>[m.walk.perch?.id,m.walk.sequence[0]?.support?.id,m.target?.item]).filter(Boolean);
  }
  get together(){
    const h=this.home;
    if(!this.others.length||h.tools.open||h.book.open||h.game.active||h.walk.inTray||h.effect?.script&&!h.effect.outing)return null;
    const a=h.walk.at;
    const peers=this.others.filter(m=>same(a,m.at)&&!m.leaving&&
      H.gap(a,m.at)<(m.inMeeting&&this.meeting?.lead.owner?4.8:m===this.pair?.guest?2.9:2.35));
    if(!peers.length)return null;
    const group=[a,...peers.map(m=>m.at)];
    const mid=(k)=>group.reduce((sum,p)=>sum+p[k],0)/group.length;
    const anchor={x:mid('x'),y:mid('y')+.33,z:mid('z')};
    const radius=Math.max(...group.map((p,i)=>{
      const w=i?peers[i-1].walk:h.walk;
      return H.gap(anchor,p)+Math.max(.53,w.space.radius*1.98);
    }));
    return {anchor,radius,members:group,playing:!!(this.pair||this.meeting?.lead.owner)};
  }
  peer(id){return this.others.find(m=>m.breed===id);}
  async refresh(){
    const h=this.home,serial=this.generation,host=h.ui.snapshot().state.pet.breed;
    let records;
    try{records=await h.api.company?.();}catch{return false;}
    if(serial!==this.generation||!Array.isArray(records)||host!==h.ui.snapshot().state.pet.breed)return false;
    const list=C.BREEDS.filter(b=>b.id!==host);
    this.cards=list.map(b=>{
      const record=records.find(rec=>rec?.pet?.breed===b.id);
      return record?{...record,adopted:true}:visitor(b,h.ui.snapshot().state.friends?.[b.id]);
    }).sort((a,b)=>(+!!b.adopted)-(+!!a.adopted)||b.visits-a.visits);
    return true;
  }
  async open(tab='visits'){
    const h=this.home;
    if(paused(h)||h.tools.open||h.book.open||h.game.active||!h.ui.ready())return false;
    h.ui.hideHud?.();h.tools.closeTray();
    if(h.navigator?.hint)h.navigator.hint.hidden=true;
    this.menu.dismiss();
    this.menu.show(tab);
    if(!await this.refresh()){this.menu.message('朋友簿暂时没打开');return false;}
    this.menu.render();
    return true;
  }
  // A hidden WebView keeps a tiny validated address book, no second rig,
  // queued worker, pending timer or invitation surface.
  pause(reset=false){
    if(!this.running&&!reset&&!this.loaders.size&&!this.others.length)return;
    this.generation++;this.running=false;
    if(this.sign)this.sign.button.hidden=true;
    this.menu.close();this.menu.dismiss();
    this.finish();
    for(const m of [...this.others]){
      if(!reset&&!m.leaving)this.save(m,'pause');
      this.remove(m);
    }
    for(const loader of this.loaders.values())loader.close();
    this.loaders.clear();
    if(reset){this.memory.clear();this.cards=[];this.friendships?.clear();this.nextMeet=this.nextHome=0;}
  }
  resume(){
    if(this.running)return;
    this.running=true;
    const serial=this.generation;
    this.refresh().then(ok=>{
      if(!ok||serial!==this.generation||paused(this.home))return;
      const residents=this.life.residents||[];
      const recent=Object.entries(this.life.guests||{}).filter(([,visit])=>visit.until>Date.now()).map(([id])=>id);
      for(const id of new Set([...residents,...recent])){
        const record=this.cards.find(card=>someone(card)===id);
        if(!record||residents.includes(id)&&!record.adopted||record.sleeping||record.sick)continue;
        if(this.count>=this.capacity)break;
        this.arrange(record,true);
      }
    });
  }
  save(m,reason){
    const h=this.home;
    if(m.leaving)return;
    const rest=m.walk.perch&&{action:m.actor.action,left:m.due-h.age};
    const goal=m.walk.moving&&m.target;
    const item=goal?.item&&h.layout.items.find(f=>f.id===goal.item);
    const record=H.habits.cleanPosition({v:1,breed:m.breed,kind:h.layout.kind,savedAt:Date.now(),reason,
      ...m.walk.contact(),rest,goal:item?{id:item.id,type:item.type}:goal},h.layout,m.breed);
    if(!record)return;
    this.memory.set(m.breed,record);
    (h.layout.positions||={})[m.breed]=record;
    m.savedAt=h.age;
    if(m.resident)return Promise.resolve(h.api.saveHomePosition?.(record)).catch(()=>false);
    if(m.untilWall>Date.now())return this.visit(m,m.untilWall,record);
  }
  visit(m,until,position){
    const h=this.home;
    return Promise.resolve(h.api.homeChange?.({op:'guest',host:h.ui.snapshot().state.pet.breed,
      kind:h.layout.kind,id:m.breed,until,position})).catch(()=>false);
  }
  async checkpoint(){
    await Promise.all(this.others.filter(m=>!m.leaving).map(m=>this.save(m,'pause')));
  }
  remove(m){
    this.home.supper?.farewell?.(m);
    if(m.inMeeting)endMeeting(this);
    if(this.pair?.guest===m||this.request?.guest===m)this.finish();
    m.node.removeFromParent();
    m.shadow?.removeFromParent();
    m.gallery.close();
    this.others=this.others.filter(o=>o!==m);
    this.menu.render();
  }
  async liveWith(card,value){
    const h=this.home,id=someone(card),serial=this.generation;
    if(!card.adopted||paused(h)||value&&this.life.residents?.length>=2)return false;
    const result=await h.api.homeChange({kind:h.layout.kind,op:'resident',id,value});
    if(!result||serial!==this.generation)return false;
    const m=this.peer(id);
    if(m){
      m.resident=value;
      if(value){m.leaving=false;this.save(m,'arrive');}
      else this.goodbye(m);
    }else if(value&&this.count<this.capacity&&!card.sleeping&&!card.sick)this.arrange(card);
    this.menu.render();return true;
  }
  arrange(record,resume=false){
    const id=someone(record),h=this.home,serial=this.generation;
    if(record.sleeping||record.sick||this.count>=this.capacity||this.peer(id)||this.loaders.has(id)||
       paused(h)||h.ui.snapshot().state.pet.breed===id)return false;
    const mobile=h.ui.snapshot().config.capabilities?.touch;
    const gallery=new PetGallery(mobile?.082:.14,1);
    this.loaders.set(id,gallery);
    gallery.select([{id,outfit:record.outfit}],pet=>{
      this.loaders.delete(id);
      if(serial!==this.generation||paused(h)||!h.actor){gallery.close();return;}
      // This gallery keeps a single animal for the lifetime of the visit.
      // Its geometry worker and module graph are no longer needed.
      gallery.worker?.terminate();gallery.worker=null;
      const actor=new PetAnimator(pet.rig,pet,h.actor.clock);
      actor.setModifiers(record,record.life,{awake:1});
      actor.nextLight=h.actor.nextLight;actor.hour=h.actor.hour;
      const m=this.make(record,actor);
      m.dog=!!actor.rig.S.dog;m.feet=new Footfalls(h.ui);
      m.resident=!!this.life.residents?.includes(id)&&!!record.adopted;
      m.invited=!resume;
      const until=this.life.guests?.[id]?.until;
      if(resume&&!m.resident&&!(until>Date.now())){gallery.close();return;}
      const prior=resume&&H.habits.cleanPosition(this.memory.get(id)||h.layout.positions?.[id],h.layout,id);
      if(prior)m.walk.restore(prior,m.dog?'dog':'cat');
      const nearby=prior&&!this.occupied(m,m.at)&&!this.occupied(m,floor(m.walk))&&
        !(m.at.stair&&this.peers(m).some(w=>w.at.stair));
      if(!nearby){
        const gate=this.gate(m);
        if(!gate){gallery.close();h.tools.tell('给朋友留一条过道吧');return;}
        m.walk.restore({...gate,heading:Math.PI},m.dog?'dog':'cat');
      }
      m.gallery=gallery;m.node=new Group();m.node.add(pet.group);
      m.node.scale.setScalar(actor.avatar.dimensions().meter);
      m.node.position.set(m.at.x,m.at.y,m.at.z);
      h.world.group.add(m.node);
      // The room owns this contact texture and its geometry. A guest
      // needs only an independent transform while its feet touch ground.
      m.shadow=h.world.shade?.clone();
      if(m.shadow)h.world.group.add(m.shadow);
      m.untilWall=resume&&until||Date.now()+120000+Math.floor(Math.random()*96000);
      m.joined=h.age;m.due=h.age+.43;m.leavesAt=h.age+(m.untilWall-Date.now())/1000;
      m.play=(id,seconds=6)=>{
        if(actor.action!==id||!actor.lastPose)actor.play(id,seconds*1000,'同伴',{mode:C.ACTIONS[id]?.kind==='hold'?'hold':'once'});
      };
      m.play('stand');
      contactFrame(m);
      actor.update(.017);
      this.others.push(m);
      if(nearby&&prior.rest&&m.walk.perch){
        const time=prior.rest.left-Math.max(0,Date.now()-prior.savedAt)/1000;
        if(time>0){m.play(prior.rest.action,time);m.due=h.age+time;}
      }else if(nearby&&prior.goal&&Date.now()-prior.savedAt<45000){
        const item=prior.goal.id&&h.layout.items.find(f=>f.id===prior.goal.id&&f.type===prior.goal.type);
        if(item)this.to(m,null,{item,use:H.affordance(item,m.record.pet)});
        else if(!prior.goal.id)this.to(m,prior.goal);
      }
      if(!nearby){
        m.wish='greet';
        this.escort(m);
      }
      this.save(m,'resume');
      this.menu.render();
    });
    return true;
  }
  // Only the locally observed partner can be approached. The model never
  // supplies coordinates, steers a guest or claims a successful greeting.
  meetFriend(breed,arrive,cancel){
    const h=this.home,m=this.others.find(member=>member.breed===breed);
    const ready=()=>m&&this.others.includes(m)&&!m.leaving&&!m.inMeeting&&!m.fetch&&
      !m.walk.moving&&!m.walk.airborne&&!m.walk.inTray&&!m.walk.perch&&groundPose.has(m.actor.action);
    if(!ready()||this.busy||quiet(h)||h.walk.moving||h.walk.airborne)return false;
    const start=floor(h.walk),target={...m.at},yaw=bearing(target,start);
    const space=h.walk.space,around=this.floor(h.walk,this.peers());
    for(const delta of [0,.62,-.62,1.25,-1.25,Math.PI]){
      const dest=face(target,yaw+delta,Math.max(1.05,greetDistance(m)));
      if(!space.clear(target,dest)||this.others.some(o=>o!==m&&same(o.at,dest)&&H.gap(o.at,dest)<1.05))continue;
      const route=around.route(start,dest,.06);
      if(!route)continue;
      const ok=h.goTo(dest,{route,yaw:bearing(dest,target),onCancel:cancel,onArrive:()=>{
        if(!ready()||!same(h.walk.at,m.at)||H.gap(h.walk.at,m.at)>1.65||H.gap(m.at,target)>.42){
          cancel?.();return;
        }
        arrive();
      }});
      if(ok)return true;
    }
    return false;
  }
  escort(m){
    const h=this.home;
    if(quiet(h)||h.busy||h.walk.perch||h.effect||!h.ui.free()||!groundPose.has(h.actor.action))return;
    const p=floor(h.walk),gate=floor(m.walk),d=H.gap(p,gate);
    if(d<1.55)return;
    const path=h.walk.space.route(p,gate,.18),a=path?.[0];
    if(!a)return;
    const next=face(p,bearing(p,a),Math.min(1.28,H.gap(p,a),d-1.06));
    if(h.walk.space.clear(p,next))h.goTo(next,{yaw:bearing(p,a),onArrive:()=>h.api.homeMotion('listen',2.4)});
  }
  goodbye(m){
    if(!m||m.leaving)return;
    if(m.inMeeting)endMeeting(this);
    m.fetch?.finish(true);
    if(this.pair?.guest===m||this.request?.guest===m)this.finish();
    m.leaving=true;m.wish='gate';m.due=0;
    this.memory.delete(m.breed);
    if(!m.resident&&m.untilWall)this.visit(m,0);
    if(!m.walk.airborne)m.walk.interrupt();
    const h=this.home;
    if(!quiet(h)&&!h.busy&&!h.effect&&same(h.walk.at,m.at)&&H.gap(h.walk.at,m.at)<1.6)h.api.homeMotion('wave',2.1);
    this.menu.render();
  }
  event(kind,detail){
    if(!this.others.length)return;
    if(kind==='call'){
      this.finish();
      for(const m of this.others)if(m.wish==='greet')m.due=this.home.age+.34;
    }
    if(kind==='story'&&detail.sill)this.signal('visitor',detail.sill);
    // An arrival at an already reserved seat is handled on the floor.
    // Never evict an occupant to make space for a second jumping pet.
  }
  finish(){
    endMeeting(this);
    endPair(this.home,this.pair);
    this.request=this.pair=null;this.gatherUntil=0;
  }
  signal(kind,target){
    const h=this.home;
    if(!this.others.length||paused(h)||quiet(h)||!Number.isFinite(target?.x)||!Number.isFinite(target.z))return;
    const watch=kind==='visitor',meal=kind==='meal',done=kind==='celebrate';
    if((watch||meal)&&(this.pair||this.request||this.menu.visible||
      this.others.some(m=>m.wish==='here')))return;
    this.finish();
    for(const m of this.others){
      if(m.leaving||m.walk.airborne||m.fetch||h.supper?.table?.m===m)continue;
      if(h.retrieve?.active&&!done){
        // Companions follow the airborne toy with their eyes. Only the
        // designated retriever is allowed to run through the landing zone.
        if(m.walk.canRetarget){m.walk.interrupt();m.target=null;}
        m.wish=null;m.facing={...target};m.lookUntil=h.age+12;
        if(!m.walk.moving)m.play(kind==='bird'||kind==='disc'?'look_up':'listen',6);
        continue;
      }
      if(done&&same(h.walk.at,m.at)&&H.gap(h.walk.at,m.at)<2.26){
        if(!m.walk.moving)m.play(m.dog?'welcome_wag':'head_tilt',2.4);
        continue;
      }
      const center=watch||meal?floor(h.walk):target;
      m.wish='look';m.stimulus={...target};m.notice=kind;
      m.lookUntil=h.age+(watch?9:meal?7:14);
      this.approach(m,center,watch?greetDistance(m):meal?.95:1.08);
    }
  }
  gather(){
    const h=this.home;
    if(!this.others.length||h.game.active||!h.canExplore())return false;
    const w=h.walk,a=floor(w),yaw=h.world.yaw||0;
    const candidates=[1.34,.82,.38,0,-.42,-.96].map(d=>face(a,yaw,d)).filter(p=>w.space.clear(a,p));
    const sides=this.others.length>1?[-1,1]:[-1];
    const target=candidates.find(p=>H.doorsFor(h.layout,H.deckOf(p)).every(door=>H.gap(p,door)>.98)&&
      sides.every(side=>w.space.clear(p,face(p,yaw+side*1.49,.978))))||candidates[0];
    if(!target||!h.invite(null,target))return false;
    this.menu.close();
    this.gatherUntil=h.age+35;
    this.others.forEach((m,i)=>{
      if(m.leaving)return;
      m.wish='here';m.until=h.age+30;
      m.stimulus={...target};
      m.side=yaw+(i?1:-1)*1.39;
      this.approach(m,target,.974);
    });
    return true;
  }
  relay(m){
    const h=this.home;
    if(!m||m.leaving||quiet(h)||h.game.active||h.walk.moving||h.supper?.busy||h.retrieve?.active||h.riverside?.active||
       h.walk.inTray||h.tools.open||h.calls.pending||h.effect?.script)return false;
    this.finish();
    this.menu.close();
    h.api.homeIntent();
    if(h.walk.perch&&!h.goTo(h.walk.ground,{yaw:h.world.yaw||0}))return false;
    m.wish='ball';m.due=0;
    this.request={guest:m,kind:'ball',until:h.age+45};
    if(!m.walk.airborne)m.walk.interrupt();
    return true;
  }
  approach(m,center,distance){
    const h=this.home;
    if(m.walk.airborne)return false;
    const ball=m.wish==='ball';
    const near=same(m.at,center)&&H.gap(m.at,center)<2.2;
    const yaw=m.wish==='here'?m.side:ball?(h.world.yaw||0)+(this.others.indexOf(m)?1:-1)*1.47:
      near?bearing(center,m.at):this.others.indexOf(m)?-1.54:1.54;
    const arrived=member=>{member.due=0;member.docked=member.wish;};
    const target=m.wish==='look'?m.stimulus:center;
    const ok=this.reserve(m,center,yaw,{face:target,distance,sight:ball||m.wish==='greet'&&!h.walk.perch,spread:!ball,
      heading:m.wish==='here'?h.world.yaw||0:undefined,
      swift:!near&&m.record.stats.energy>39,stalk:near&&!m.dog&&m.notice==='bird',arrive:arrived});
    if(ok){m.play('stand',35);m.docked=null;m.destination={...center};}
    else m.due=h.age+1.11;
    return ok;
  }
  follow(m){
    const h=this.home,host=h.walk,w=m.walk,kind=m.wish;
    const center=kind==='here'?m.stimulus:kind==='look'&&!['visitor','meal'].includes(m.notice)?m.stimulus:floor(host);
    if(kind==='gate'){
      const gate=this.gate(m);
      if(gate&&this.to(m,gate,{yaw:Math.PI,arrive:()=>{m.leaveAt=h.age+.47;}}))m.play('stand',30);
      else m.due=h.age+1.43;
      return;
    }
    if(kind==='ball'&&this.request?.guest!==m||kind==='look'&&m.lookUntil<h.age||kind==='here'&&m.until<h.age){
      m.wish=null;m.due=h.age+3;return;
    }
    if(kind==='ball'&&host.moving)return;
    if(m.docked===kind&&same(m.destination,center)&&H.gap(m.destination,center)<.45){
      m.wish=null;m.due=h.age+6;
      if(kind==='look'){
        m.facing=m.stimulus;
        m.play(m.notice==='visitor'?'look_up':m.notice==='meal'?'sniff_food':m.dog?'play_bow':'listen',4);
        if(m.notice==='visitor'&&familiarity(m)>=.5&&this.ready(m)&&H.gap(host.at,m.at)<1.38)
          this.pair=atPlay(h,m,'watch',m.stimulus);
        if(m.notice==='meal')h.supper?.welcome?.(m,m.stimulus);
      }else if(kind==='here'){
        m.facing=face(m.at,h.world.yaw||0,1);
        m.lookUntil=h.age+6;
        m.play(m.dog?'welcome_wag':'slow_blink',3.4);
      }
      else if(kind==='ball'){
        const d=H.gap(host.at,m.at);
        if(!host.perch&&!w.perch&&d>=1.16&&d<=2.52&&w.space.clear(host.at,m.at)){
          this.request=null;this.pair=atPlay(h,m,'ball');
        }else this.finish();
      }else if(kind==='greet'&&this.ready(m)&&H.gap(host.at,m.at)<1.28&&
          (m.invited||!(this.socialAfter>h.age)&&!(m.socialAt>h.age))){
        this.pair=atPlay(h,m,'greet');
      }else m.play('sniff',3.3);
      return;
    }
    this.approach(m,center,kind==='ball'?1.74:kind==='look'?1.15:kind==='here'?.972:greetDistance(m));
  }
  ready(m){
    const h=this.home;
    return same(m.at,h.walk.at)&&!this.meeting&&!this.busy&&!h.busy&&!h.walk.perch&&!m.walk.perch&&!h.effect&&!h.retrieve?.active&&!h.riverside?.active&&
      !h.welcome&&!h.refuge?.task&&!engaged(m)&&!engaged({record:h.ui.snapshot().state,actor:h.actor,walk:h.walk,at:h.walk.at})&&
      h.walk.space.clear(h.walk.at,m.at)&&
      !quiet(h)&&h.ui.free()&&groundPose.has(h.actor.action);
  }
  idle(m){
    const h=this.home,d=H.gap(h.walk.at,m.at);
    m.due=h.age+4.4+Math.random()*6;m.facing=null;
    const weather=h.ui.snapshot().weather;
    const standIn=H.comfort(h.layout,m.at,m.record.pet,weather);
    const outside=!standIn.shelter&&(standIn.damp||standIn.cold||standIn.frost);
    if(outside&&explore(this,m))return;
    if(quiet(h)||h.ui.snapshot().state.sleeping){m.play(m.dog?'lie':'loaf',14);return;}
    if(this.ready(m)&&d<1.22&&!(m.socialAt>h.age)&&!(this.nextHome>h.age)&&!(this.socialAfter>h.age)){
      const bond=familiarity(m);
      m.socialAt=h.age+28-bond*11;
      const nap=!outside&&H.canRest(h.layout,h.walk.at,h.ui.snapshot().state.pet,weather)&&
        (m.record.stats.energy<35||m.record.previous!=='nap'&&
        Math.random()<.14+.24*bond+(m.record.pet.personality==='lazy'?.18:0));
      this.pair=atPlay(h,m,nap?'nap':'mimic');return;
    }
    if(Math.random()<(m.resident?.73:.54)&&explore(this,m))return;
    if(!this.meeting&&!(m.socialAt>h.age)&&!(this.socialAfter>h.age)&&
      (d>2.1||Math.random()<.19+.3*familiarity(m))){m.wish='greet';this.follow(m);}
    else m.play(pick(m.dog?['head_tilt','listen','sniff','lie']:['slow_blink','listen','loaf_paws','groom']),8);
  }
  member(m,dt){
    const h=this.home,w=m.walk,a=m.actor;
    a.homeYaw=w.heading;a.stroll=null;a.treeScratch=w.sequence[0]?.mode==='scratch';
    if(m.leaveAt&&h.age>=m.leaveAt){this.remove(m);return;}
    if(!m.leaving&&!m.resident&&(h.age>=m.leavesAt||Date.now()>=m.untilWall))this.goodbye(m);
    if(w.space.layout!==h.layout){
      if(m.inMeeting)endMeeting(this);
      w.setFloor(h.layout,a.avatar.dimensions().radius);
      if(this.occupied(m,w.at,false)){
        const space=this.floor(w,this.peers(m));
        const safe=this.place(m,w.at,{distance:1.12,spread:true});
        if(safe&&space.free(safe))w.restore({...safe,heading:w.heading},m.dog?'dog':'cat');
      }
      m.target=m.docked=null;m.due=h.age+.6;
    }
    const watching=!m.fetch&&!m.leaving&&(h.retrieve?.active||h.riverside?.active);
    if(!watching)shelterGuest(this,m);
    const dining=!m.fetch&&!m.inMeeting&&h.supper?.guest?.(m,dt);
    if(!m.fetch&&!dining&&!m.inMeeting&&!watching&&!m.leaving&&!m.wish&&!this.busy&&!this.meeting&&
      !engaged(m)&&!(m.socialAt>h.age)&&!(this.socialAfter>h.age)&&!quiet(h)&&H.gap(w.at,h.walk.at)>4.8&&m.joined+5<h.age&&
      !(m.retry>h.age)&&!w.moving)m.wish='greet';
    if(w.moving){
      if(this.proceed(m,dt)){
        w.advance(a,dt,(kind,support,speed)=>{
          if(kind==='land')m.landing={speed,support};
        });
      }
    }else if(!m.fetch&&!m.inMeeting&&!watching&&!dining&&!m.leaveAt&&m!==this.pair?.guest&&m.due<=h.age&&!(m.retry>h.age)){
      if(m.wish)this.follow(m);
      else if(!this.busy)this.idle(m);
    }
    if(!m.fetch&&!dining&&!m.inMeeting&&!w.moving&&m.facing&&m.lookUntil>h.age)turnTo(w,m.facing,dt);
    if(m.fetch&&a.stroll)a.stroll.retrieve=m.fetch.held>.5;
    if(m.outing)guestView(h,m);
    a.homeYaw=w.heading;
    if((m.resident||m.untilWall)&&h.age>(m.savedAt||0)+12&&(w.moving||m.wasMoving))this.save(m,'save');
    if((m.resident||m.untilWall)&&m.wasMoving&&!w.moving)this.save(m,'arrive');
    m.wasMoving=w.moving;
    a.nextLight=h.actor.nextLight;a.hour=h.actor.hour;
    a.viewAzimuth=h.actor.viewAzimuth;a.viewElevation=h.actor.viewElevation;
    const lift=floorLift(h.layout,w.at,w.perch);
    m.node.position.set(w.at.x,w.at.y+lift,w.at.z);
    if(m.shadow){
      const size=a.avatar.dimensions().step/.174;
      m.shadow.visible=!w.airborne&&!w.inTray;
      m.shadow.rotation.y=w.heading;
      m.shadow.position.set(w.at.x,w.at.y+lift+.002,w.at.z);
      m.shadow.scale.set(.785*size,1,1.14*size);
    }
    // Root motion, the gait phase and the skeleton must agree on every
    // displayed frame. WorldDetail budgets hair by projected size instead.
    contactFrame(m);
    a.seatBack=seatBack(w);
    a.update(dt);
    m.sampleDue=true;
  }
  // The room translates under the host after animation. Sampling feet at
  // this point gives both pets the final camera pan and material underfoot.
  sample(){
    const h=this.home;
    for(const m of this.others){
      if(!m.sampleDue)continue;
      m.sampleDue=false;
      const landing=m.landing;
      m.landing=null;
      if(!m.node.visible||h.tools.open||h.game.active||this.menu.visible){
        m.feet.phase=m.actor.phase;continue;
      }
      if(landing)m.feet.emit('land',h.layout,m.walk,m.actor,0,landing.speed,landing.support);
      m.feet.sample(h.layout,m.walk,m.actor);
    }
  }
  update(dt){
    const h=this.home;
    if(paused(h)){this.pause();return;}
    this.resume();
    for(const m of this.others){
      m.node.visible=!h.tools.open;
      if(m.shadow&&h.tools.open)m.shadow.visible=false;
    }
    if(h.tools.open||this.menu.visible||h.game.active||!h.ui.stage()){
      if(h.supper?.table)h.supper.farewell();return;
    }
    if(this.request?.until<h.age){this.finish();h.tools.tell('给朋友留一条过道吧');}
    if(this.gatherUntil>h.age&&!h.walk.moving&&!h.calls.pending&&
       this.others.every(m=>m.leaving||m.wish!=='here'&&!m.walk.moving)){
      this.gatherUntil=Math.min(this.gatherUntil,h.age+4.2);
    }
    if(this.pair&&!playTogether(h,this.pair,dt))this.finish();
    if(this.others.length||this.meeting)peerLife(this,dt,quiet(h));
    for(const m of this.others)this.member(m,dt);
    // A familiar face at the gate asks first. Neither an unseen invitation
    // nor quiet hours can start a visit or wake a sleeping pet.
    if(this.menu.waiting&&(h.age>=this.menu.waiting||quiet(h)||h.observing))this.menu.dismiss();
    if(h.age>this.doorAt&&this.life.dropIns!==false&&this.count<this.capacity&&
       !h.busy&&!h.observing&&!h.effect&&!quiet(h)&&h.ui.free()){
      this.doorAt=h.age+467+Math.random()*455;
      const familiar=this.cards.filter(r=>r.visits>0&&!r.sick&&!r.sleeping&&!this.peer(someone(r)));
      if(familiar.length)this.menu.knock(pick(familiar));
    }
  }
}
