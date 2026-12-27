import './labels.js';
import {Journey} from './journey.js';
import {HomeLife} from './homeLife.js';
import {Calls} from './invitation.js';
import {Footfalls} from './footfalls.js';
import {HomeView} from './homeView.js';
import {Decorate} from './decorate.js';
import {YarnGame} from './yarn.js';
import {GardenBook} from './gardenBook.js';
import {gardenIcon} from './gardenIcons.js';

const H=window.QPetHabitat,C=window.QPetCore;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const draw=a=>a[Math.floor(Math.random()*a.length)];
const quietPoses=new Set(['sit','lie','stand','loaf','loaf_paws','company','listen','look','daze','slow_blink','idle','look_back']);
const getSpecies=s=>C.getBreed(s.pet.breed).species;
const pickGesture=(use,type,dog)=>{
  switch(use){
    case 'rest': case 'soft': case 'tent':
      if(type==='hammock')return dog?'lie':draw(['loaf','loaf_paws','lie']);
      if(type==='cushion'||type==='nest')return dog?'lie':'loaf';
      return draw(dog?['lie','chin_rest','sit']:['loaf_paws','lie','loaf','knead']);
    case 'high':case 'perch':case 'climb':return draw(['look_back','sit','loaf','listen']);
    case 'dig':return 'stand';
    case 'fish':return type==='bath'?'sniff':draw(['look','listen','sit']);
    case 'warm':return dog?'lie':draw(['loaf','loaf_paws','lie']);
    case 'hide':return 'sit';
    case 'ball':return dog?'play_bow':'flex_paw';
    case 'listen':return 'listen';
    default:return 'sniff';
  }
};

export class House {
  constructor(api,ui,root){
    this.ui=ui;this.api=api;this.root=root;
    this.layout=api.homeLayout();
    this.calls=new Calls();
    this.life=new HomeLife(this);
    this.feet=new Footfalls(ui);
    this.walk=new Journey(this.layout,.29);
    this.world=new HomeView(ui.scene,this.layout,ui.view);
    this.enabled=!!ui.snapshot().config.littleWorld;
    this.game=new YarnGame(api,ui,root);
    ui.home=this.enabled?this:null;
    this.tools=new Decorate(this,root);
    this.book=new GardenBook(this,root);
    const pouch=this.pouch=document.createElement('button');
    pouch.id='seedBox';pouch.type='button';
    root.querySelector('.room-rail').appendChild(pouch);
    pouch.onclick=()=>{
      if(!this.ui.ready()||this.tools.open||this.active)return;
      this.calls.cancel();
      this.api.homeIntent();
      this.book.show(this.enabled?'plots':'bag');
    };
    this.delay=24+Math.random()*28;
    this.focus=false;
    this.dt=.033;
    this.age=0;
    this.watchButton=root.querySelector('#watchWorld');
    this.watchButton.onclick=()=>this.observe(!this.observing);
    this.setMode(this.enabled);
    root.querySelector('#worldMode').onclick=()=>{
      if(this.game.active||this.book.open||this.tools.open||!this.ui.ready())return;
      this.api.homeIntent();
      if(this.walk.moving){
        this.interrupt();
        if(this.walk.moving)this.walk.cancel();
        if(this.actor)this.actor.stroll=null;
      }
      this.tools.closeTray();
      this.setMode(!this.enabled);
      this.api.saveConfig({littleWorld:this.enabled});
    };
    root.querySelector('#roomHeart').onclick=()=>api.openSettings('brain');
    api.connectHome(this);
    api.onReset(p=>{
      if(p?.outfitOnly)return;
      this.book.close();this.tools.discard();
      this.layout=api.homeLayout();
      this.setMode(api.homeMode());
      this.walk=new Journey(this.layout,.29);
      this.recenter();
      this.effect=null;this.lastId=null;this.owner=null;this.lastDoze=0;
      this.life.reset();
      this.delay=42;
    });
    api.onConfig(c=>{
      if(c.floating||c.docked||c.paused){
        this.shedRoom(c.floating||c.docked?4000:14000);
      }else if(this.enabled){
        clearTimeout(this.unload);
        this.unload=null;
      }
      if(this.tools.open)this.tools.pause(c);
      if(c.settingsOpen||c.paused||c.floating||c.docked){
        this.calls.cancel();if(this.observing)this.observe(false);
      }
      if(c.paused||c.floating||c.docked){
        this.life.stop();this.life.reset();
        this.world.hide();
        if(this.lens){this.lens.clearViewOffset();this.lens=null;}
        this.book.close();
        this.tools.closeTray();
      }
    });
    api.onAction(p=>{
      if(p.source==='habitat'||!p.actionId)return;
      if(this.effect?.script||p.directed||['ui','command','chat'].includes(p.source)||p.actionId==='sleep'){
        this.calls.cancel();
        if(this.walk.moving)this.interrupt();
        this.delay=40;
        this.life.stop();
      }
    });
  }
  observe(on){
    if(on&&(!this.inRoom||this.book.open||this.tools.open||this.game.active))return;
    this.calls.cancel();
    this.tools.closeTray();
    this.tools.tell(null);
    this.observing=on;
    this.root.classList.toggle('observing',on);
    document.body.classList.toggle('observing',on);
    this.watchButton.setAttribute('aria-pressed',String(on));
    const title=on?'退出观察':'安静观察';
    this.watchButton.setAttribute('aria-label',title);
    this.watchButton.title=title;
    this.watchButton.querySelector('span').textContent=on?'退出观察':'观察';
    if(on)this.recenter();
  }
  shedRoom(delay){
    if(!this.world.room||this.unload&&this.unloadBy<=Date.now()+delay)return;
    clearTimeout(this.unload);
    this.unloadBy=Date.now()+delay;
    this.unload=setTimeout(()=>{
      this.unload=null;
      if(this.inRoom||this.world.group.visible)return;
      this.world.unload();
      this.nextPlants=0;
      this.ui.releaseRoom?.();
    },delay);
  }
  setMode(on){
    if(on)this.ui.enterRoom?.();
    else this.game.finish(true);
    if(this.observing)this.observe(false);
    this.calls.cancel();
    this.enabled=on;
    this.ui.home=on?this:null;
    this.root.classList.toggle('little-world',on);
    this.pouch.innerHTML=gardenIcon(on?'plots':'bag')+'<span>'+(on?'花圃':'背包')+'</span>';
    this.pouch.setAttribute('aria-label',on?'花圃与制作':'背包');
    this.nextPlants=0;
    document.body.classList.toggle('in-world',on);
    this.root.querySelector('#worldMode span').textContent=on?this.api.desktop?'回到桌面':'回小窝':'小小世界';
    this.root.querySelector('#worldMode').setAttribute('aria-pressed',String(on));
    this.recenter();
    clearTimeout(this.unload);
    this.unload=null;
    if(on&&this.inRoom)this.world.setLayout(this.layout);
    if(!on){
      this.world.hide();
      // Short visits reuse the meshes. A background desktop pet should
      // release the heavy room geometry after the user has gone back.
      this.shedRoom(this.api.desktop?45000:14000);
      this.life.stop();this.life.reset();this.walk.heading=0;
    }
  }
  get inRoom(){
    const c=this.ui.snapshot().config;
    return this.enabled&&!c.docked&&!c.paused&&!c.floating;
  }
  get active(){return !!(this.book.open||this.game.active||this.tools.open||this.walk.moving||this.tools.tray);}
  get visible(){return this.world.group.visible;}
  get redirectable(){
    return this.walk.canRetarget&&!this.book.open&&!this.tools.open&&!this.game.active;
  }
  gardenInfo(){return this.api.gardenInfo();}
  async gardenAct(request){
    const {config}=this.ui.snapshot();
    if(config.paused||config.docked||config.floating||!this.book.open)return {ok:false,message:'先回小窝吧'};
    if(request.op==='place'&&request.id==='hammock'){
      const info=this.gardenInfo();
      if(!this.enabled||!info.stock.hammock)return {ok:false,message:'去小小世界试试吧'};
      let hammock=this.layout.items.find(i=>i.type==='hammock');
      if(!hammock){
        if(this.layout.items.length>=64)return {ok:false,message:'先收起一件家具吧'};
        const id=1+Math.max(0,...this.layout.items.map(i=>i.id));
        const candidate={id,type:'hammock',q:0,color:1};
        for(const [x,z,q] of [[1.35,7.5,0],[-.75,5.4,1],[-.55,5.15,0],[.85,5.15,0],[.7,7.5,0]]){
          const f={...candidate,x,z,q};
          if(!H.valid(this.layout,f)||H.gap(f,this.walk.at)<1.41)continue;
          const layout={...this.layout,items:[...this.layout.items,f]};
          const space=new H.Floor(layout,.36);
          if(!space.connected()||!space.approach(this.walk.ground||this.walk.at,f))continue;
          if(!await this.api.saveLayout(layout))return {ok:false,message:'没有保存成功，请再试一次'};
          this.owner={kind:'decorate',at:Date.now()};
          this.layout=this.api.homeLayout();
          this.world.setLayout(this.layout);
          this.walk.space=new H.Floor(this.layout,this.walk.space.radius);
          hammock=f;break;
        }
        if(!hammock)return {ok:false,message:'请在布置里找个空位放吊床'};
      }
      requestAnimationFrame(()=>{
        if(this.available()&&this.ui.ready())this.invite(hammock);
      });
      return {ok:true,close:true,message:'吊床已经摆好了'};
    }
    const result=await this.api.gardenAct(request);
    if(result.ok){
      const activity={plant:'plant',water:'waterPlants',harvest:'harvest',serve:'serve',
        craft:request.id?.endsWith('Meal')?'cook':'craft'}[request.op];
      if(activity)this.owner={kind:activity,at:Date.now(),slot:request.slot,after:1.8+Math.random()*3.2};
      this.nextPlants=0;
      this.delay=45;
      if(request.op==='water')this.world.crops?.rain(request.slot,this.world.t);
    }
    return result;
  }
  get busy(){
    const c=this.ui.snapshot().config;
    return this.walk.moving||(!(c.floating||c.paused)&&(this.active||!!this.calls.pending||!!this.effect?.script||this.walk.inTray));
  }
  available(arriving=false){
    const {state:s,config:c}=this.ui.snapshot();
    return this.enabled&&(arriving||!this.walk.inTray)&&!this.active&&!this.calls.pending&&!this.effect?.script&&!c.docked&&!c.paused&&!c.floating&&!c.settingsOpen&&
      !document.hidden&&this.ui.stage()&&!s.sleeping&&!s.sick;
  }
  hear(kind){this.life.hear(kind);}
  readMemory(){
    const live=this.api.homeLayout();
    for(const key of ['likes','memories','traces']){
      if(live[key])this.layout[key]=live[key];
      else delete this.layout[key];
    }
  }
  sense(){
    const {state,weather}=this.ui.snapshot();
    const {x,z}=this.walk.at;
    const ownerActivity=this.owner&&Date.now()-this.owner.at<60000?this.owner.kind:'';
    return H.sense(this.layout,state.pet,{x,z},{perch:this.walk.perch?.id,ownerActivity,weather,
      story:this.life.story?.id,sound:this.life.sound});
  }
  recenter(){this.focus=false;this.world.reset();}
  pan(dx,dy){
    if(!this.visible||this.tools.open)return;
    // Looking around never changes when a companion decides to go exploring.
    this.world.pan(dx,dy);
    return true;
  }
  back(){
    if(this.observing){this.observe(false);return true;}
    if(this.game.active){this.finish();return true;}
    if(this.book.back()||this.tools.back())return true;
    if(this.focus||this.world.offset.lengthSq()>.001){this.recenter();return true;}
    return false;
  }
  interrupt(){
    this.walk.interrupt();
    this.life.stop();
    this.delay=35;
  }
  finish(...args){
    this.game.finish(...args);
  }
  canExplore(){
    const {state:s}=this.ui.snapshot();
    if(s.sleeping){this.ui.toast('等它睡醒再一起玩吧');return false;}
    if(s.sick||s.stats.energy<16){this.ui.toast('今天先陪它休息一会儿吧');return false;}
    return this.ui.ready()&&this.ui.stage();
  }
  floorTap(x,y){
    if(this.observing)return;
    if(!this.visible||(this.active&&!this.redirectable)||!this.ui.free())return;
    if(this.life.shoo(x,y))return;
    const patch=this.world.plotAt(x,y);
    if(patch>=0){
      this.calls.cancel();
      if(!this.walk.moving)this.api.homeIntent();
      this.book.show('plots',patch);return;
    }
    const toy=this.world.traces?.toyAt(x,y);
    const obj=(toy&&this.layout.items.find(f=>f.id===toy))||this.world.pick(x,y,!!this.ui.snapshot().config.capabilities?.touch);
    // A tap invites the animal to investigate. A carpet is also a path.
    const p=this.world.homePoint(x,y);
    if(obj&&(toy||H.catalog[obj.type].category!==5||p&&H.gap(p,obj)<.48))this.invite(obj,null,!!toy);
    else if(p)this.invite(null,p);
  }
  invite(item,target,toy=false){
    this.tools.closeTray();
    if(this.walk.inTray||!this.canExplore()||this.active&&!this.redirectable)return;
    if(!item&&!target)return;
    const {state}=this.ui.snapshot();
    if(item&&!H.affordance(item,state.pet))return this.ui.toast('这是小猫专用的');
    if(item?.type==='litter'&&!H.habits.trayReady(this.layout,state.pet))return this.tools.tell('等一会儿再叫我吧');
    const from=this.walk.ground||this.walk.at;
    if(!(item?this.walk.space.approach(from,item):this.walk.space.route(from,target,.73)))
      return this.ui.toast('换个能走到的地方试试');
    return this.calls.offer(this,item?'place':'spot',item,target,()=>{
      if(!this.move(item,target,null,true,{toy}))this.ui.toast('换个能走到的地方试试');
    });
  }
  visit(id,callback){
    const item=this.layout.items.find(f=>f.id===id);
    if(!item||!this.available())return false;
    return this.move(item,null,callback);
  }
  move(item,target,callback,manual=false,options={}){
    const {state:s}=this.ui.snapshot();
    const species=getSpecies(s);
    const use=item&&H.affordance(item,s.pet,this.layout);
    if(s.sleeping||s.sick||(this.walk.moving&&!(manual&&this.redirectable))||(!item&&!target)||item&&!use)return false;
    if(this.walk.inTray||use==='dig'&&s.doze)return false;
    const breed=s.pet.breed;
    const plan=this.life.choose(item,options);
    const done=skip=>{
      const {state,config}=this.ui.snapshot();
      if(skip||!this.inRoom||state.pet.breed!==breed||state.sleeping||state.sick)return;
      const planned=callback?.();
      if(callback&&planned==null)return;
      if(planned){
        if(item){
          this.lastId=item.id;
          this.readMemory();
          this.effect={item,use,start:this.age,duration:use==='ball'?2.8:5,nativePlan:plan};
        }
        return;
      }
      if(!item){
        if(!this.game.active)this.api.homeMotion('look',2.8);
        return;
      }
      this.lastId=item.id;
      const dog=species==='dog';
      // Calling a contented pet over to a bowl may get just a sniff.
      if(manual&&(item.type==='water'&&state.stats.hydration<88||item.type==='dish'&&state.stats.fullness<83)){
        this.effect={item,use:'bowl',start:this.age,duration:4.6};
        const action=item.type==='dish'?'feed':'water';
        this.api.interact(action).then(v=>{if(v?.reply)this.ui.toast(v.reply);});
        return;
      }
      // Only a real, accepted invitation can open the pass game. A pet
      // exploring by itself nudges the same object and carries on.
      if(manual&&use==='ball'&&!config.floating&&this.game.start(item)){
        this.recenter();this.delay=54;this.readMemory();
        return;
      }
      this.atFurniture(item,use,plan,dog);
    };
    const yaw=plan?.id==='sill'?Math.atan2(-5.85-item.x,1.73-item.z):undefined;
    const ok=this.walk.follow(target,item,use,species,done,{yaw,swift:options.swift});
    if(ok){
      if(manual){
        this.api.homeIntent();
        if(this.owner)this.owner.after=0;
      }
      if(manual){
        this.world.offset.set(0,0,0);
        this.focus=false;
      }
      this.life.stop();this.delay=H.pause(s);
      this.api.homeMotion('stand',18);
      if(!this.observing)this.tools.tell(item?H.catalog[item.type].name:null);
    }
    return ok;
  }
  atFurniture(item,use,plan,dog){
    if(this.life.start(item,use,plan))return;
    const pose=pickGesture(use,item.type,dog);
    const seconds=['rest','tent','soft','warm','high','perch','climb'].includes(use)?12+Math.random()*14:
      use==='dig'?4.8:use==='ball'?2.8:use==='fish'?7.8:4.6;
    if(!this.api.visitPlace(item.id,pose,seconds))this.api.visitPlace(item.id,'sit',seconds);
    this.readMemory();
    this.effect={item,use,start:this.age,duration:seconds};
  }
  // An Electron arrival is validated by the owner process asynchronously.
  // A newer interaction, switch or layout edit always wins the race.
  nativeArrival(id,expected){
    const e=this.effect,{state}=this.ui.snapshot();
    if(e!==expected||e?.item?.id!==id||!this.available(true)||!this.layout.items.includes(e.item))return;
    this.atFurniture(e.item,e.use,e.nativePlan,getSpecies(state)==='dog');
    if(e.use==='dig')this.effect.start=e.start;
  }
  effectFrame(actor){
    const effect=this.effect;
    actor.habitatGesture=null;
    this.world.hiddenItem=undefined;
    if(!effect)return;
    const {item,start,duration,use}=effect,age=this.age-start;
    if(this.walk.moving||actor.mods.sleeping||this.tools.open){this.life.stop();return;}
    if(age>=duration){this.life.finish(effect);return;}
    if(effect.script){this.life.perform(actor,effect,age);return;}
    if(use==='bowl')this.world.hiddenItem=item.id;
    if(use==='dig'||use==='fish'){
      actor.habitatGesture={use,age,weight:Math.min(1,age*3,(duration-age)*3)};
    }
    if(use==='ball')this.life.roll(effect,age);
  }
  reactToOwner(state,dt){
    const event=this.owner;
    if(event?.kind==='decorate'&&event.after==null)event.after=2.6;
    if(!event||!event.after||Date.now()-event.at>60000)return false;
    if((event.after-=dt)>0)return false;
    event.after=0;
    const idea=H.investigate(this.layout,state,event,this.walk.at);
    if(!idea)return false;
    if(idea.item)return this.move(idea.item);
    const from=this.walk.ground||this.walk.at;
    const route=this.walk.space.route(from,idea.plot,1.36);
    if(!route)return false;
    const point={...(route.at(-1)||from),face:idea.plot};
    return this.move(null,point,()=>{
      this.api.homeMotion(idea.gesture,3.8);
      this.effect={use:'garden',start:this.age,duration:3.8};
      this.delay=47;
      return true;
    });
  }
  settleForNight(state,now){
    const d=state.doze;
    if(!d||this.lastDoze===d.start||now-d.start<3500||d.end-now<4300)return;
    this.lastDoze=d.start;
    const bed=H.bedtime(this.layout,state,this.walk);
    if(!bed){
      if(this.walk.perch&&this.walk.ground){
        const here=this.layout.items.find(f=>f.id===this.walk.perch.id);
        if(here&&!['rest','tent'].includes(H.catalog[here.type].use))
          this.move(null,this.walk.ground,()=>true);
      }
      return;
    }
    this.move(bed,null,()=>{
      const {state:s}=this.ui.snapshot();
      if(s.doze?.start!==d.start||s.sleeping||s.sick)return null;
      const pose=getSpecies(s)==='dog'?'lie':s.stats.energy<12?'lie':'loaf';
      const seconds=clamp((d.end-Date.now())/1000,3,26);
      return this.api.visitPlace(bed.id,pose,seconds);
    });
  }
  before(actor,dt){
    this.actor=actor;
    actor.treeScratch=false;
    this.age+=this.dt=dt=clamp(dt,.001,.09);
    const {state:s,config:c}=this.ui.snapshot();
    if((this.walk.inTray||this.walk.enteringTray)&&
       (!this.inRoom||this.tools.open||s.sleeping||s.sick||actor.mods.sleeping)){
      this.life.stop();
      this.walk.cancel();
    }
    if(this.walk.moving&&(s.sleeping||s.sick))this.interrupt();
    if(!this.enabled){
      actor.homeYaw=0;actor.habitatGesture=null;
      return;
    }
    const dims=actor.avatar.dimensions();
    if(!this.walk.moving&&!this.walk.perch&&Math.abs(this.walk.space.radius-dims.radius)>.015){
      this.walk.setFloor(this.layout,dims.radius);
    }
    actor.stroll=null;
    actor.homeYaw=0;
    actor.habitatGesture=null;
    if(this.game.group)this.game.before(actor,dt);
    else if((!this.tools.open||c.floating)&&this.ui.stage()){
      if(this.walk.moving){
        actor.treeScratch=!c.floating&&this.walk.sequence[0].mode==='scratch';
        this.walk.advance(actor,dt,(v,support,speed)=>{
          if(v==='scratch')this.api.homeMotion('sharpen_claws',2.8);
          if(v==='land'&&this.inRoom&&!document.hidden)this.feet.emit('land',this.layout,this.walk,actor,0,speed,support);
        });
      }else if(s.doze&&this.ui.free()&&this.available()&&!s.waking){
        this.settleForNight(s,Date.now());
      }else if(this.ui.free()&&this.available()&&s.stats.energy>19&&!s.waking&&!s.doze&&
        !s.preferences?.quiet&&!s.pendingOffer&&!window.QPetPlatform.night(c.experience)){
        const {llm,weather}=this.ui.snapshot(),now=Date.now();
        const online=this.api.homeMind();
        const deliberate=online&&(llm?.busy||s.behavior?.source==='llm'&&s.behavior.endsAt>now);
        // Quiet ears and eyes stay active even when a model is thinking.
        // A fresh plan owns the body. A long gap between plans allows a
        // short, unscripted local trip instead of freezing in one spot.
        this.delay-=dt;
        if(!this.effect&&!deliberate){
          const followed=this.life.continueTrip();
          if(!followed&&quietPoses.has(actor.action)&&!this.reactToOwner(s,dt)&&this.delay<=0&&
              (!online||now-(llm?.lastAt||0)>52000)){
            this.delay=26;
            const item=H.choose(this.layout,s,this.walk.at,this.lastId,Math.random,{weather,now});
            if(item)this.move(item);
          }
        }
      }
      this.effectFrame(actor);
      // The tray is a temporary support. Release it after the gesture, on
      // a cancelled arrival, or at the first yawn, even in quiet mode.
      if(this.walk.inTray&&!this.walk.moving&&(this.effect?.use!=='dig'||s.doze)){
        this.life.stop();
        this.walk.leaveTray();
      }
      this.life.listen(actor,dt);
      this.calls.animate(this,actor);
    }
    if(!this.game.group&&!this.walk.moving&&!this.effect&&!s.sleeping&&!this.walk.perch)
      this.walk.heading*=Math.exp(-dt*2.6);
    actor.homeYaw=this.ui.stage(true)&&!actor.drag?.active?this.walk.heading:0;
  }
  // Compose the subject into the space left by the book. An off-axis
  // projection keeps the ground under the pet and avoids moving the canvas
  // relative to touch coordinates. Planting has its own garden camera.
  cardX=0;
  cardY=0;
  frameBook(camera,c){
    if(this.book.open&&this.book.tab!=='plots'&&!c.floating&&!c.docked&&!c.paused){
      const sheet=this.book.sheet,w=innerWidth,h=innerHeight,wide=w/h>=1.18;
      const x=wide?Math.max(1,w-sheet.offsetWidth-14):w;
      const y=wide?h:Math.max(1,h-sheet.offsetHeight);
      const k=Math.min(1,wide?x/h*1.09:y/w*.99,wide?1:y/h*1.94);
      camera.setViewOffset(w*k,h*k,(w*k-x)/2,(h*k-y)/2,w,h);
      this.lens=camera;
      this.cardX=this.cardY=0;
      return;
    }
    if(this.statusSpace||this.cardX||this.cardY){
      const inset=this.statusSpace,reset=c.floating||c.paused||c.docked||this.book.open;
      const k=reset||this.reducePeek?1:1-Math.exp(-this.dt*18);
      const to=(v,target=0)=>Math.abs(target-v)<.5?target:v+(target-v)*k;
      this.cardX=reset?0:to(this.cardX,inset?.x);
      this.cardY=reset?0:to(this.cardY,inset?.y);
      if(this.cardX||this.cardY){
        // Shift the projection, never the orbit, the world or the touch plane.
        camera.setViewOffset(innerWidth,innerHeight,this.cardX,this.cardY,innerWidth,innerHeight);
        this.lens=camera;
        return;
      }
    }
    if(this.lens){
      this.lens.clearViewOffset();this.lens=null;
    }
  }
  frame(camera){
    const {config:c,weather,llm}=this.ui.snapshot();
    this.frameBook(camera,c);
    if(!this.enabled){
      if(!c.floating)this.tools.update(this.walk.at,llm);
      return;
    }
    if(!this.actor||c.docked||c.floating||c.paused||!this.ui.stage(true)){
      this.world.hide();return;
    }
    if(!this.world.room){
      // An unfinished decorating session owns a small data draft, never a
      // second copy of the scene. Resume it at the current zoom/selection.
      this.world.setLayout(this.tools.open&&this.tools.draft||this.layout);
      if(this.tools.open)this.world.select(this.tools.selection);
    }
    this.tools.update(this.walk.at,llm);
    if(this.age>=this.nextPlants){
      this.nextPlants=this.age+2;
      const {plots}=this.gardenInfo();
      this.world.crops.set(plots);
      this.pouch.classList.toggle('harvest',plots.some(p=>p.ready));
    }
    this.world.update(camera,this.actor,this.walk,this.dt,{
      edit:this.tools.open,playing:this.game.group?.position,focus:this.tools.open?this.tools.zone:this.focus,
      tend:this.book.open&&this.book.tab==='plots'?this.book:null,weather,quality:c.experience.worldQuality||c.experience.quality,perch:this.walk.perch?.id,
      calling:this.calls.voice,age:this.age,observing:this.observing,config:c,story:this.life.story
    });
    if(!document.hidden)this.feet.sample(this.layout,this.walk,this.actor);
  }
}
