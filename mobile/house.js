import {GardenGuide} from './gardenGuide.js';
import './labels.js';
import {ToyContacts} from './toyContacts.js';
import {Journey,reachable} from './journey.js';
import {checkpoint,resumeRoom,suspendRoom,savedGoal} from './roomPosition.js';
import {Supper} from './supper.js';
import {Company} from './company.js';
import {Ramble} from './ramble.js';
import {Refuge} from './refuge.js';
import {endWelcome,welcomeFrame} from './gardenWelcome.js';
import {snapshot as saveView,restore as resumeView} from './atlas.js';
import {HomeLife} from './homeLife.js';
import {Calls} from './invitation.js';
import {Footfalls} from './footfalls.js';
import {Fixtures,beds} from './fixtures.js';
import {HomeView} from './homeView.js';
import {Decorate} from './decorate.js';
import {YarnGame} from './yarn.js';
import {Riverside} from './riverside.js';
import {bookSeat,seatBack} from './seatPlaces.js';
import {accepts,gather,watch,watchRoute,shore} from './sharedOuting.js';
import {GardenFinds} from './gardenFinds.js';
import {FarmCompanion} from './farmCompanion.js';
import {GardenBook} from './gardenBook.js';
import {gardenIcon} from './gardenIcons.js';

const H=window.QPetHabitat,C=window.QPetCore;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const draw=a=>a[Math.floor(Math.random()*a.length)];
const routeActions=new Set(['wander','run','come','pounce','stalk','hop','pom','bat_ball']);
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
    this.finds=new GardenFinds(this);
    this.farmFriend=new FarmCompanion(this);
    this.discovery=new GardenGuide(this);
    this.riverside=new Riverside(this,root);
    this.supper=new Supper(this);
    this.company=new Company(this);
    this.contacts=new ToyContacts(this);
    this.fixtures=new Fixtures(this);
    const pouch=this.pouch=document.createElement('button');
    pouch.id='seedBox';pouch.type='button';
    const bag=this.worldBag=document.createElement('button');
    bag.id='worldBag';bag.type='button';
    for(const [button,page,name] of [[pouch,'plots','小农场'],[bag,'bag','背包']]){
      button.innerHTML=gardenIcon(page)+'<span>'+name+'</span>';
      button.title=name;button.setAttribute('aria-label',name);
      button.onclick=()=>this.openPouch(page);
    }
    root.querySelector('#places').before(pouch,bag);
    this.ramble=new Ramble(this);
    this.refuge=new Refuge(this);
    this.delay=6.4+Math.random()*6.8;
    this.focus=false;
    this.dt=.033;
    this.age=0;
    this.setMode(this.enabled);
    root.querySelector('#worldMode').onclick=()=>{
      if(this.game.active||this.book.open||this.tools.open||!this.ui.ready())return;
      this.api.homeIntent();
      this.tools.closeTray();
      this.setMode(!this.enabled);
      this.api.saveConfig({littleWorld:this.enabled});
    };
    root.querySelector('#roomHeart').onclick=()=>api.openSettings('brain');
    api.connectHome(this);
    api.onReset(p=>{
      if(p?.outfitOnly)return;
      this.guests?.clear();
      this.lenses?.exit();this.contacts?.flush();
      this.company.pause(true);
      this.supper.stop(true);
      this.calls.cancel();
      endWelcome(this);
      this.roomView=null;
      this.stopRoute('switch');
      this.roomBreed=this.pausedAt=this.pausedRecord=this.lastMove=null;
      this.finds?.hide();this.book.close();this.tools.discard();
      this.farmFriend.reset();
      this.discovery.cancel();
      this.layout=api.homeLayout();
      this.walk=new Journey(this.layout,.29);
      this.setMode(api.homeMode());
      this.recenter();
      this.effect=null;this.lastId=null;this.owner=null;this.lastDoze=0;
      this.life.reset();
      this.ramble.reset();
      this.refuge.reset();
      this.delay=7+Math.random()*6;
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
        this.discovery.suspend();
        this.fixtures.hide();
        this.lenses?.exit();
        if(this.enabled){this.contacts?.flush();suspendRoom(this);}
        if(this.observing)this.observe(false);
      }
      if(c.paused||c.floating||c.docked){
        this.supper.stop(true);
        this.life.stop();this.life.reset();
        this.world.hide();
        if(this.lens){this.lens.clearViewOffset();this.lens=null;}
        this.book.close();
        this.tools.closeTray();
      }
    });
    api.onAction(p=>{
      if(!this.inRoom||p.source==='habitat'||!p.actionId)return;
      if((this.calls.pending||this.trip?.call)&&
        (p.actionId==='wake'||p.actionId==='stand'||p.source==='llm'||p.source==='auto'))return;
      if(this.effect?.script||p.directed||['ui','command','chat'].includes(p.source)||p.actionId==='sleep'){
        this.interrupt();
        this.delay=9.6;
      }
    });
    window.addEventListener('pagehide',()=>{this.contacts?.flush();if(this.inRoom)this.remember('pause',true);});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&this.enabled){this.discovery.suspend();this.contacts?.flush();suspendRoom(this);}
    });
  }
  emit(kind,detail={}){
    this.life?.event?.(kind,detail);
    this.company?.event(kind,detail);
    // An invitation is only a request. Count it once the walk really
    // finished, never while opening the tank, routing, or cancelling.
    if(kind==='arrive'&&detail.source==='call'&&detail.item&&this.inRoom&&!document.hidden&&
        this.layout.items.some(f=>f.type==='aquarium'&&f.id===detail.item)){
      const {state}=this.ui.snapshot();
      if(!state.sleeping&&!state.sick&&this.gardenInfo()?.river?.tank?.length)
        Promise.resolve(this.api.homeChange?.({op:'watchFish',breed:state.pet.breed,
          kind:this.layout.kind,id:detail.item})).catch(()=>{});
    }
    if(!this.events)return;
    this.events(kind,{breed:this.roomBreed||this.ui.snapshot().state.pet.breed,
      kind:this.layout.kind,at:{...this.walk.at},heading:this.walk.heading,...detail});
  }
  remember(reason,force=false){return checkpoint(this,reason,force);}
  observe(on){
    if(on&&(!this.inRoom||this.book.open||this.tools.open||this.game.active))return;
    this.tools.closeTray();
    this.tools.tell(null);
    this.observing=on;
    if(on)this.navigator?.showObserve();
    this.root.classList.toggle('observing',on);
    document.body.classList.toggle('observing',on);
    if(!on)this.setCinema(false);
  }
  setCinema(on,keepShot=false){
    if(on){
      if(!this.cinema)this.navigator?.saveFilm();
      const id=this.navigator?.guest;this.recenter();if(id)this.navigator.guest=id;
    }else if(this.cinema){
      if(keepShot)this.world.pin();
      else this.navigator?.restoreFilm();
    }
    this.cinema=on;
  }
  shedRoom(delay){
    if(!this.world.room||this.unload&&this.unloadBy<=Date.now()+delay)return;
    clearTimeout(this.unload);
    this.unloadBy=Date.now()+delay;
    this.unload=setTimeout(()=>{
      this.unload=null;
      if(this.inRoom||this.world.group.visible)return;
      this.riverside?.close();
      this.world.unload();
      this.nextPlants=0;
      this.ui.releaseRoom?.();
    },delay);
  }
  setMode(on){
    if(!on)this.discovery?.cancel();
    this.riverside?.close();
    this.photo?.close();
    this.fixtures.hide();
    if(!on&&this.enabled&&this.navigator&&this.roomBreed&&!this.layout.moveIn&&!this.tools.open&&
        !this.book.open&&!this.lenses?.immersive&&!this.navigator.atlas?.wide&&!this.cinema){
      this.roomView={at:Date.now(),breed:this.roomBreed,scene:saveView(this)};
    }
    if(on)this.ui.enterRoom?.();
    else{
      this.lenses?.exit();
      if(this.enabled){this.contacts?.flush();suspendRoom(this);}
      this.supper?.stop(true);
      this.game.finish(true);
      if(this.actor){
        this.actor.stroll=this.actor.homeRoute=this.actor.habitatGesture=null;
        this.actor.homeYaw=0;
        this.actor.seatBack=null;
      }
    }
    if(this.observing)this.observe(false);
    this.enabled=on;
    if(on){
      this.discovery?.enter();
      if(!this.layout.moveIn)this.ui.guide?.mark?.('estate');
    }
    this.navigator?.mode(on);
    this.ui.home=on?this:null;
    this.root.classList.toggle('little-world',on);
    this.pouch.hidden=this.worldBag.hidden=!on;
    this.nextPlants=0;
    document.body.classList.toggle('in-world',on);
    this.root.querySelector('#worldMode span').textContent=on?this.api.desktop?'回到桌面':'回小窝':'小小世界';
    this.root.querySelector('#worldMode').setAttribute('aria-pressed',String(on));
    this.recenter();
    if(on&&this.roomView){
      const {at,breed,scene}=this.roomView;
      this.roomView=null;
      if(Date.now()-at<12000&&breed===this.ui.snapshot().state.pet.breed)resumeView(this,scene);
    }
    clearTimeout(this.unload);
    this.unload=null;
    if(on&&this.inRoom)this.world.setLayout(this.layout);
    if(!on){
      this.world.hide();
      // Short visits reuse the meshes. A background desktop pet should
      // release the heavy room geometry after the user has gone back.
      this.shedRoom(this.api.desktop?45000:14000);
      this.life.stop();this.life.reset();
    }
  }
  get inRoom(){
    const c=this.ui.snapshot().config;
    return this.enabled&&!c.docked&&!c.paused&&!c.floating;
  }
  get active(){return !!(this.navigator?.openPanel||this.navigator?.lapsing||this.lenses?.driving||this.lenses?.capture||this.riverside?.active||this.book.open||this.game.active||this.tools.open||this.tools.tray||this.company?.busy||
    this.inRoom&&(this.walk.moving||this.supper?.busy||this.guests?.current));}
  get visible(){return this.world.group.visible;}
  get redirectable(){
    return !this.navigator?.openPanel&&!this.navigator?.lapsing&&!this.lenses?.immersive&&!this.riverside?.active&&!this.book.open&&!this.tools.open&&!this.game.active&&!this.tools.tray&&!this.company?.menu.visible;
  }
  openPouch(page='plots'){
    if(!this.inRoom||this.layout.moveIn)return;
    // Like tapping a plot, opening the bag is independent of an animal's
    // stroll. Only another UI or an interactive camera owns this tap.
    if(!this.ui.ready()||!this.redirectable||this.photo?.active||this.retrieve?.active)return;
    this.calls.cancel();
    if(!this.walk.moving)this.api.homeIntent();
    if(page==='plots'){
      const info=this.gardenInfo();
      const slot=info.plots.findIndex(p=>p.ready&&!p.faded);
      const pot=info.pots.find(p=>p.ready&&!p.faded);
      if(slot<0&&pot)this.book.showItem(pot.item);
      else this.book.show(page,Math.max(0,slot));
    }else this.book.show(page);
  }
  gardenInfo(){return this.api.gardenInfo();}
  farmMoment(kind,slot,result){return this.farmFriend.moment(kind,slot,result);}
  async gardenAct(request){
    const {config}=this.ui.snapshot();
    if(config.paused||config.docked||config.floating||!this.book.open)return {ok:false,message:'先回小窝吧'};
    if(request.op==='place'&&request.id==='hammock'){
      const info=this.gardenInfo();
      if(!this.enabled||!info.stock.hammock)return {ok:false,message:'去小小世界试试吧'};
      let hammock=this.layout.items.find(i=>i.type==='hammock');
      if(!hammock){
        if(this.layout.stored?.some(i=>i.type==='hammock')||info.recipes.find(r=>r.id==='hammock')?.claimed)
          return {ok:false,message:'已放置或收纳，请到布置里查看'};
        if(this.layout.items.length>=H.capacity)return {ok:false,message:'先收起一件家具吧'};
        const id=H.nextId(this.layout);
        const candidate={id,type:'hammock',q:0,color:1};
        for(const [x,z,q] of [[1.35,7.5,0],[-.75,5.4,1],[-.55,5.15,0],[.85,5.15,0],[.7,7.5,0]]){
          const f={...candidate,x,z,q};
          if(!H.valid(this.layout,f)||H.gap(f,this.walk.at)<1.41)continue;
          const layout={...this.layout,items:[...this.layout.items,f]};
          const space=new H.Floor(layout,.36);
          if(!space.connected()||!space.approach(this.walk.ground||this.walk.at,f))continue;
          if(!await this.api.saveLayout(layout))return {ok:false,message:'没有保存成功，请再试一次'};
          this.ui.guide?.mark?.('place');
          this.ui.guide?.mark?.('arrange');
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
      if(request.op==='plant')this.ui.guide?.mark?.('seed');
      if(request.op==='harvest'||request.op==='prune')this.ui.guide?.mark?.('harvest');
      if(['plant','harvest','prune'].includes(request.op)&&
          globalThis.QPetGarden?.supplies.some(c=>c.group==='flower'&&c.id===(result.crop||request.id)))
        this.ui.guide?.mark?.('flower');
      if(request.op==='insertStem')this.ui.guide?.mark?.('vase');
      if(request.op==='craft'&&globalThis.QPetGarden?.recipe(request.id)?.kind==='meal')this.ui.guide?.mark?.('craft');
      if(request.op==='serve')this.ui.guide?.mark?.('meal');
      if(result.letter){
        window.dispatchEvent(new Event('qpet-mail'));
        window.dispatchEvent(new Event('qpet-letter'));
      }
      if(request.op==='editField'){
        this.layout=this.api.homeLayout();
        this.walk.setFloor(this.layout,this.walk.space.radius);
        this.world.setLayout(this.layout);
        const info=this.gardenInfo();
        this.world.crops.set(info.plots,info);
        this.finds?.hide();this.farmFriend?.reset();
        this.owner=null;
      }
      const activity={plant:'plant',water:'waterPlants',harvest:'harvest',prune:'harvest',serve:'serve',fill:'serve',
        craft:request.id?.endsWith('Meal')?'cook':'craft'}[request.op];
      if(activity&&(!request.item||request.op==='fill'))
        this.owner={kind:activity,crop:result.crop||request.id,at:Date.now(),slot:request.slot,after:1.8+Math.random()*3.2};
      this.nextPlants=0;
      this.delay=request.op==='fill'?1.8:['plant','water','harvest','prune'].includes(request.op)?4+Math.random()*2:45;
      if(request.op==='water'&&!request.item)this.world.crops?.rain(request.slot,this.world.t);
    }
    return result;
  }
  get busy(){
    const c=this.ui.snapshot().config;
    return this.inRoom&&!(c.settingsOpen||c.floating||c.paused)&&
      (this.active||!!this.calls.pending||!!this.effect?.script||this.walk.inTray);
  }
  available(arriving=false){
    const {state:s,config:c}=this.ui.snapshot();
    return this.enabled&&(arriving||!this.walk.inTray)&&!this.active&&!this.calls.pending&&!this.effect?.script&&!this.retrieve?.active&&!c.docked&&!c.paused&&!c.floating&&!c.settingsOpen&&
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
    return H.sense(this.layout,state.pet,{x,z,deck:this.walk.at.deck},{perch:this.walk.perch?.id,ownerActivity,weather,
      space:this.walk.space,ground:this.walk.ground,
      story:this.life.story?.id,sound:this.life.sound});
  }
  recenter(){
    this.navigator?.atlas?.close();
    this.focus=false;this.setCinema(false);this.world.floorChoice=null;this.world.reset();
    this.navigator?.follow();
  }
  pan(dx,dy){
    if(!this.visible||this.tools.open||this.navigator?.atlas?.wide)return;
    // Looking around never changes when a companion decides to go exploring.
    if(this.cinema)this.setCinema(false,true);
    const ok=this.world.pan(dx,dy);
    if(ok){
      if(this.navigator)this.navigator.focusing=false;
      this.focus=false;
      this.navigator?.showPivot();
    }
    return ok;
  }
  back(){
    if(this.navigator?.cancelRest?.()||this.lenses?.exit()||this.riverside?.back())return true;
    if(this.photo?.close())return true;
    if(this.company?.menu.visible){this.company.menu.close();return true;}
    if(this.observing){this.observe(false);return true;}
    if(this.game.active){this.finish();return true;}
    if(this.book.back()||this.tools.back()||this.navigator?.back())return true;
    if(this.cinema){this.setCinema(false);return true;}
    if(this.focus||this.world.free||this.navigator?.guest||this.world.offset.lengthSq()>.001){this.recenter();return true;}
    return false;
  }
  stopRoute(reason='interrupt'){
    const trip=this.trip;
    this.trip=null;
    if(this.walk.moving)this.walk.interrupt();
    if(trip){
      this.emit('cancel',{source:trip.source,item:trip.item,point:trip.point,reason});
      trip.onCancel?.(reason);
    }
  }
  interrupt(){
    endWelcome(this);
    this.guests?.clear();
    this.navigator?.cancelRest?.();
    this.company?.finish();
    this.calls.cancel?.();
    this.supper?.stop();
    this.stopRoute();
    this.life.stop();
    this.delay=35;
    if(this.pausedRecord)delete this.pausedRecord.goal;
    this.remember('cancel',true);
  }
  finish(...args){
    this.game.finish(...args);
  }
  canExplore(){
    return this.inRoom&&this.ui.ready()&&this.ui.stage()&&!this.riverside?.active&&!this.book.open&&!this.tools.open&&!this.game.active;
  }
  floorTap(x,y){
    if(this.navigator?.justWoke){this.navigator.justWoke=false;return;}
    if(this.photo?.active)return;
    if(this.navigator?.atlas?.wide)return;
    if(this.cinema){this.setCinema(false);return;}
    const picked=this.navigator?.pick(x,y);
    if(picked){this.navigator.focus(picked);return;}
    if(this.observing){this.navigator?.showObserve();return;}
    if(!this.visible||(this.active&&!this.redirectable)||!this.ui.free())return;
    this.navigator?.cancelRest?.();
    if(this.world.openRoof?.(x,y))return;
    if(this.riverside?.tap(x,y))return;
    if(this.life.shoo(x,y)||this.guests?.tap(x,y)||this.wildlife?.tap(x,y))return;
    const opening=this.world.windowAt?.(x,y);
    if(opening){this.fixtures.toggleWindow(opening.window,opening.deck);return;}
    this.ui.releaseRest?.();
    if(this.retrieve?.pick(x,y))return;
    const counter=this.world.marketAt?.(x,y);
    if(counter){
      if(counter==='share')this.book.showBasket();
      else this.book.show('kitchen');
      return;
    }
    const patch=this.world.plotAt(x,y);
    if(patch>=0){
      this.calls.cancel();
      if(!this.walk.moving)this.api.homeIntent();
      this.book.show('plots',patch);return;
    }
    const toy=this.world.traces?.toyAt(x,y);
    const obj=(toy&&this.layout.items.find(f=>f.id===toy))||this.world.pick(x,y,!!this.ui.snapshot().config.capabilities?.touch);
    if(obj?.type==='basket'){this.navigator?.open('toys',obj);return;}
    const game={fetchDisc:'disc',fetchBird:'bird',fetchBall:'ball'}[obj?.type];
    if(game){
      if(!this.retrieve?.open(game,obj))this.ui.toast('这会儿先休息一下吧');
      return;
    }
    if(obj?.type==='aquarium'&&this.riverside?.inspect(obj))return;
    if(obj?.type==='clock'){this.navigator?.tip(this.navigator.time(),3200);return;}
    if(beds.has(obj?.type)&&!this.ui.snapshot().config.experience.realTime){
      this.navigator?.open('rest',obj);return;
    }
    if(obj&&this.supper?.tap(obj))return;
    if(obj?.type==='birdBowl'||obj?.type==='hearth'){
      this.callTo(obj);
      return;
    }
    // A tap invites the animal to investigate. A carpet is also a path.
    const p=this.world.homePoint(x,y);
    if(obj&&(toy||H.catalog[obj.type].category!==5))this.invite(obj,null,!!toy);
    else if(p)this.invite(null,p);
  }
  invite(item,target,toy=false){
    this.tools.closeTray();
    if(item||target)this.ui.releaseRest?.();
    if(!this.canExplore()||!item&&!target)return false;
    return this.calls.offer(this,item?'place':'spot',item,target,toy);
  }
  callTo(item){
    this.tools.closeTray();
    if(item)this.ui.releaseRest?.();
    if(!item||!this.canExplore())return false;
    return this.calls.offer(this,'near',item,null);
  }
  dispatchCall(call,item){
    const {state:s}=this.ui.snapshot();
    const {walk}=this;
    const use=item&&H.affordance(item,s.pet,this.layout);
    // A call always has a safe ground alternative. It does not force a
    // sick dog to climb or make a full cat eat or use its tray again.
    const occupied=item&&(this.company?.blocked||this.company?.supports)?.includes(item.id);
    const near=!!item&&(call.kind==='near'||!use||s.sick||s.stats.energy<16||occupied||
      ['perch','high','climb','ball'].includes(use)&&s.stats.energy<29);
    let target=item?null:reachable(walk.space,walk.ground||walk.at,call.goal);
    if(occupied&&!call.occupied){
      call.occupied=true;this.ui.toast('有伙伴在这里休息');
    }
    if(!item&&!target)return false;
    const route=this.company?.callRoute?.(item,target);
    if(!item&&route)target=route.at(-1)||walk.ground||walk.at;
    const distance=H.gap(walk.at,item||target);
    const close=!walk.moving&&(item&&walk.perch?.id===item.id&&!near||
      !item&&!walk.perch&&distance<.125&&(walk.at.deck||0)===(target.deck||0));
    if(close){
      this.supper?.stop();
      this.life.stop();
      this.api.homeMotion(call.response.action,2.44);
      this.tools.tell('在这里呀');
      this.emit('arrive',{source:'call',item:item?.id,point:target});
      this.delay=H.pause(s,Math.random,this.ui.snapshot().weather);
      return true;
    }
    const moved=this.move(item,target,null,true,{
      ...call.response,swift:call.response.swift&&distance>1.31,call,near,route,toy:!!call.toy});
    if(moved&&this.calls.voice&&!item)this.calls.voice.goal=target;
    return moved;
  }
  // Toy retrieval and meet-ups share the very same floor solver as a
  // call. Only an actual final contact runs onArrive, and only once.
  goTo(point,options={}){
    if(!this.inRoom||this.calls.pending||this.trip?.call||this.book.open||
      this.tools.open||this.game.active||this.walk.inTray||this.supper?.busy||this.walk.airborne)return false;
    const target=reachable(this.walk.space,this.walk.ground||this.walk.at,point,.82);
    if(!target)return false;
    if(this.walk.moving)this.stopRoute('replaced');
    const ok=this.move(null,target,()=>{
      options.onArrive?.({...this.walk.at});
      return true;
    },false,{...options,external:true});
    if(ok&&options.carry)this.walk.carryHome();
    return ok;
  }
  visitFriend(breed,callback,cancel){
    return this.available()&&!!this.company?.meetFriend(breed,callback,cancel);
  }
  visit(id,callback,companion,returnHome=false,onCancel){
    if(!this.available())return false;
    const origin=returnHome?{...(this.walk.ground||this.walk.at)}:null;
    const peer=companion&&this.company?.peer?.(companion),start=this.walk.at;
    if(peer&&H.gap(start,peer.at)>2.3&&H.gap(start,peer.at)<8.2&&H.deckOf(start)===H.deckOf(peer.at)&&
       accepts(peer,true,()=>0)){
      const floor=this.layout;
      // Actually go and fetch a nearby playmate. Preserve the original
      // return point and let a new call, edit or sleeping friend cancel it.
      if(this.company.meetFriend(companion,()=>{
        if(floor!==this.layout||!this.available()||
           !this.visitSite(id,callback,companion,origin,onCancel))onCancel?.();
      },onCancel)){
        peer.due=peer.socialAt=this.age+12;
        return true;
      }
    }
    return this.visitSite(id,callback,companion,origin,onCancel);
  }
  visitSite(id,callback,companion,origin,onCancel){
    if(Object.hasOwn(H.siteNames,id)){
      const {weather}=this.ui.snapshot();
      const itinerary=H.siteRoute(this.walk.space,this.walk.ground||this.walk.at,id,weather);
      if(!itinerary)return false;
      const {point,route}=itinerary;
      const site={...point,id,type:id===shore?'shore':'site'};
      const depart=this.move(null,point,()=>{
        if(id===shore&&!H.shoreOpen(this.ui.snapshot().weather)||H.gap(this.walk.at,point)>.21){
          onCancel?.();return null;
        }
        const result=callback?callback():false;
        if(result==null)return null;
        const duration=id===shore?9.72:5.75;
        if(!result)this.api.homeMotion(id===shore?'look':point.face?'look_up':'listen',duration);
        this.effect={item:site,use:site.type,start:this.age,duration,origin};
        return true;
      },false,{route,onCancel,external:true,companion,site,swift:id===shore});
      return depart;
    }
    const item=this.layout.items.find(f=>f.id===id);
    if(!item)return false;
    return this.move(item,null,callback,false,{companion,origin,onCancel});
  }
  move(item,target,callback,manual=false,options={}){
    const {state:s,weather}=this.ui.snapshot();
    const species=getSpecies(s);
    const use=item&&(options.near?'sniff':H.affordance(item,s.pet,this.layout));
    if(s.sleeping||s.sick&&!manual||(this.walk.moving&&!(manual&&this.walk.canRetarget))||(!item&&!target)||item&&!use)return false;
    if(this.walk.inTray||use==='dig'&&s.doze)return false;
    if(item&&!H.safeUse(this.layout,item,use,s.pet,weather))
      return manual&&this.move(item,target,callback,true,{...options,near:true});
    const breed=s.pet.breed;
    const place=bookSeat(this.walk,item,use,this.company?.peers?.(null)||[]);
    if(place===null)return manual&&!options.near&&this.move(item,target,callback,true,{...options,near:true});
    const watching=!options.near&&watchRoute(this.walk,item,!!this.company?.others?.length);
    const plan=options.near||options.resuming?undefined:options.story||this.life.choose(item,options);
    const source=manual?'call':options.external?'trip':'autonomy';
    const trip={source,call:options.call,item:item?.id,point:target,onCancel:options.onCancel};
    if(item&&!options.near)trip.order=options.order||this.supper?.order?.(item);
    if(!options.external)trip.goal=savedGoal(options.call)||{
      ...(item?{id:item.id,type:item.type}:target),manual,near:options.near,swift:options.swift
    };
    const done=skip=>{
      if(this.trip!==trip)return;
      this.trip=null;
      const {state,config}=this.ui.snapshot();
      if(skip||!this.inRoom||state.pet.breed!==breed||state.sleeping||state.sick&&!manual||
         item&&!this.layout.items.some(f=>f.id===item.id&&f.type===item.type&&H.gap(f,item)<.01&&H.deckOf(f)===H.deckOf(item))){
        trip.onCancel?.('stale');return;
      }
      this.remember('arrive',true);
      this.emit('arrive',{source,item:item?.id,point:target});
      if(this.trip)return;
      if(item&&!H.safeUse(this.layout,this.walk.at,use,state.pet,this.ui.snapshot().weather)){
        trip.onCancel?.('weather');
        this.api.homeMotion('sniff',2.3);
        this.delay=2.5;
        return;
      }
      if(options.near||state.sick||trip.order&&this.supper.changed(trip.order)){
        this.api.homeMotion(state.sick?'look':'sniff',2.8);return;
      }
      const planned=callback?.();
      if(callback&&planned==null)return;
      if(item&&this.supper?.arrive(item,manual))return;
      if(planned){
        if(item){
          this.lastId=item.id;
          this.readMemory();
          this.effect={item,use,start:this.age,duration:watching?10:use==='ball'?2.8:5,nativePlan:plan};
        }
        if(this.effect)Object.assign(this.effect,{outing:trip.outing,origin:options.origin||this.effect.origin});
        return;
      }
      if(!item){
        if(!this.game.active)this.api.homeMotion(options.action||'look',2.8);
        return;
      }
      this.lastId=item.id;
      const dog=species==='dog';
      // Only a real, accepted invitation can open the pass game. A pet
      // exploring by itself nudges the same object and carries on.
      if(manual&&use==='ball'&&!config.floating&&this.game.start(item)){
        this.recenter();this.delay=54;this.readMemory();
        return;
      }
      this.atFurniture(item,use,plan,dog);
      if(this.effect)Object.assign(this.effect,{outing:trip.outing,origin:options.origin});
    };
    const sill=plan?.sill;
    const yaw=sill?Math.atan2(sill.x-item.x,sill.z-item.z):watching?.yaw??options.yaw;
    const ok=this.walk.follow(target,item,use,species,done,{yaw,swift:options.swift,slow:options.slow,leadPace:options.leadPace,
      stalk:options.stalk,skip:options.skip,route:place?.route||watching?.route||options.route,seat:place?.seat});
    if(ok){
      this.trip=trip;
      if(!options.near&&!options.resuming&&(options.site||watching)){
        const base=watching?.route.at(-1)||target||this.walk.at;
        trip.outing=gather(this,item||options.site,base,options.companion);
      }
      this.life?.depart?.(item,target,plan,options,source);
      if(manual&&!options.resuming){
        this.supper?.stop();
        if(!options.call)this.api.homeIntent();
        if(this.owner)this.owner.after=0;
        if(!this.world.free){
          this.world.offset.set(0,0,0);
          this.focus=false;
        }
      }
      this.life.stop();this.delay=H.pause(s,Math.random,this.ui.snapshot().weather);
      if(manual&&this.ramble)this.ramble.after=null;
      if(!options.resuming&&!options.clip)this.api.homeMotion('stand',18);
      if(!this.observing&&!options.resuming&&manual)this.tools.tell('来啦');
      if(!options.resuming)this.emit('depart',{source,item:item?.id,point:target});
      this.remember('depart',true);
    }
    return ok;
  }
  atFurniture(item,use,plan,dog){
    if(this.life.start(item,use,plan))return;
    const pose=item.type==='basket'?'sit':pickGesture(use,item.type,dog);
    const {state,weather}=this.ui.snapshot();
    const alert=state.stats.energy>42&&!state.sick&&weather?.isDay!==false&&state.pet.personality!=='lazy';
    const seconds=['rest','tent','soft','warm','high','perch','climb'].includes(use)?(alert?7+Math.random()*7:12+Math.random()*14):
      use==='dig'?4.8:use==='ball'?2.8:use==='fish'||item.type==='tv'?10.8:item.type==='basket'?6:4.6;
    if(!this.api.visitPlace(item.id,pose,seconds))this.api.visitPlace(item.id,'sit',seconds);
    this.readMemory();
    this.effect={item,use,start:this.age,duration:seconds};
  }
  // An Electron arrival is validated by the owner process asynchronously.
  // A newer interaction, switch or layout edit always wins the race.
  nativeArrival(id,expected){
    const e=this.effect,{state}=this.ui.snapshot();
    if(e!==expected||e?.item?.id!==id||!this.available(true)||!this.layout.items.includes(e.item))return;
    if(!H.safeUse(this.layout,this.walk.at,e.use,state.pet,this.ui.snapshot().weather))return;
    this.atFurniture(e.item,e.use,e.nativePlan,getSpecies(state)==='dog');
    if(this.effect)Object.assign(this.effect,{outing:e.outing,origin:e.origin});
    if(e.use==='dig')this.effect.start=e.start;
  }
  effectFrame(actor){
    const effect=this.effect;
    actor.habitatGesture=null;
    this.world.hiddenItem=undefined;
    if(!effect)return;
    const {item,start,duration,use}=effect,age=this.age-start;
    if(use==='supper')return;
    if(this.walk.moving&&!effect.pursuit||actor.mods.sleeping||this.tools.open){this.life.stop();return;}
    if(age>=duration){
      if(use==='dig'){
        const {state,weather}=this.ui.snapshot();
        this.ramble?.throughTray(state,weather);
      }
      this.life.finish(effect);
      if(effect.origin&&!this.trip&&!this.effect&&this.available()&&!this.calls.pending&&
         this.walk.space.free(effect.origin))this.goTo(effect.origin,{onArrive:()=>this.api.homeMotion('rub',3.2)});
      return;
    }
    if(effect.script){
      this.life.perform(actor,effect,age);
      if(effect.script.id==='fishing')watch(this,actor,effect,age,duration-age);
      return;
    }
    if(use==='bowl')this.world.hiddenItem=item.id;
    if(use==='dig'||use==='fish'){
      actor.habitatGesture={use,age,weight:Math.min(1,age*3,(duration-age)*3)};
    }
    if(use==='ball')this.life.roll(effect,age);
    if(item?.type==='basket')this.life.basket?.(actor,effect,age);
    watch(this,actor,effect,age,duration-age);
  }
  reactToOwner(state,dt){
    const event=this.owner;
    if(event?.kind==='decorate'&&event.after==null)event.after=2.6;
    if(!event||!event.after||Date.now()-event.at>60000)return false;
    if((event.after-=dt)>0)return false;
    event.after=0;
    const isHarvest=event.kind==='harvest';
    if(isHarvest&&event.crop&&state.stats.fullness<66){
      event.favorite=this.gardenInfo().recipes?.some(r=>r.tastedAt&&r.favorite&&r.cost?.[event.crop]);
    }
    const idea=H.investigate(this.layout,state,event,this.walk.at);
    if(!idea)return false;
    if(idea.item)return this.move(idea.item);
    const from=this.walk.ground||this.walk.at;
    const route=this.walk.space.route(from,idea.plot,1.36);
    if(!route)return false;
    const point={...(route.at(-1)||from),face:idea.plot};
    return this.move(null,point,()=>{
      if(event.crop&&this.actor){
        const side=Math.sin(this.walk.heading)>.02?-1:1;
        this.actor.interestCue={life:2.25,side,yaw:side*.38,nod:idea.gesture==='look'?.35:-.12};
      }
      this.api.homeMotion(idea.gesture,3.8);
      this.effect={use:'garden',start:this.age,duration:3.8};
      this.delay=12;
      if(isHarvest&&event.favorite)this.owner={kind:'cook',at:Date.now(),after:4.5};
      return true;
    });
  }
  settleForNight(state,now){
    const d=state.doze;
    if(!d||this.lastDoze===d.start||now-d.start<3500||d.end-now<4300)return;
    if(this.nextBedCheck>this.age)return;
    this.nextBedCheck=this.age+2.2;
    const bed=H.bedtime(this.layout,state,this.walk,Math.random,this.ui.snapshot().weather,this.company?.blocked);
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
      if(s.doze?.start!==d.start||s.sleeping||s.sick||!H.canRest(this.layout,this.walk.at,s.pet,this.ui.snapshot().weather))return null;
      this.lastDoze=d.start;
      const pose=getSpecies(s)==='dog'?'lie':s.stats.energy<12?'lie':'loaf';
      const seconds=clamp((d.end-Date.now())/1000,3,26);
      return this.api.visitPlace(bed.id,pose,seconds);
    });
  }
  // Local idle rolls, directed clips, and model replies all pass through
  // this gate. A world action may use a safe lane or glance from its perch,
  // but may never play the walking cycle against an immobile floor.
  routeCue(actor,state){
    const id=actor.action;
    if(!routeActions.has(id))return;
    actor.homeRoute=id;
    const started=actor.start;
    if(this.lastMove?.id===id&&this.lastMove.start===started)return;
    this.lastMove={id,start:started};
    const j=this.walk;
    if(this.discovery?.goal||j.moving||j.perch||this.effect||this.calls.pending||this.active||state.sleeping||state.sick||
       state.doze||state.waking||state.stats.energy<14)return;
    const direction=actor.wanderDir||1,fast=id==='run',come=id==='come';
    const leap=['pounce','hop','pom','bat_ball'].includes(id);
    const yaw=come?(this.world.yaw||0):j.heading+(fast||id==='wander'?direction*.94:0);
    const d=fast?2.86:leap?id==='hop'?.55:.82:come?.96:id==='stalk'?.71:1.64;
    for(const scale of [1,.68,.42]){
      if(scale*d<.295)continue;
      for(const a of [0,.49,-.49,1.19,-1.19,2.12,-2.12,Math.PI]){
        if(come&&Math.abs(a)>1.25)continue;
        const target={x:j.at.x+Math.sin(yaw+a)*d*scale,z:j.at.z+Math.cos(yaw+a)*d*scale,deck:H.deckOf(j.at)};
        if(!j.space.clear(j.at,target))continue;
        if(this.move(null,target,()=>true,false,{
          clip:true,skip:leap,swift:fast||come,stalk:id==='stalk',yaw:yaw+a}))return;
      }
    }
    this.api.homeMotion('look',2.3);
  }
  before(actor,dt){
    this.actor=actor;
    this.ramble??=new Ramble(this);
    actor.treeScratch=false;
    actor.stroll=null;actor.homeRoute=null;actor.homeYaw=0;actor.habitatGesture=null;
    actor.seatBack=null;
    this.dt=dt=clamp(dt,.001,.09);
    const {state:s,config:c}=this.ui.snapshot();
    if((this.walk.inTray||this.walk.enteringTray)&&
       (!this.inRoom||this.tools.open||s.sleeping||s.sick||actor.mods.sleeping)){
      this.life.stop();
      this.walk.cancel();
    }
    if(!this.inRoom||c.settingsOpen||document.hidden){
      this.lenses?.exit();
      if(this.enabled){this.contacts?.flush();suspendRoom(this);}
      if(this.inRoom){actor.homeYaw=this.walk.heading;actor.seatBack=seatBack(this.walk);}
      return;
    }
    this.age+=dt;
    const dims=actor.avatar.dimensions();
    if(!this.walk.moving&&!this.walk.perch&&Math.abs(this.walk.space.radius-dims.radius)>.015){
      this.walk.setFloor(this.layout,dims.radius);
    }
    if(this.roomBreed!==s.pet.breed||this.pausedAt!=null)resumeRoom(this,actor);
    this.contacts?.tick(dt);
    this.lenses?.before(actor,dt);
    if(this.walk.moving&&this.trip?.source!=='refuge'&&(s.sleeping||s.sick&&this.trip?.source!=='call')&&!this.calls.pending&&!this.walk.airborne)this.interrupt();
    this.refuge??=new Refuge(this);
    const takingShelter=this.refuge.check(actor,s,this.ui.snapshot().weather);
    if(this.welcome)welcomeFrame(this,s,this.ui.snapshot().weather);
    if(this.effect&&!this.walk.moving&&!this.tools.open&&!this.lenses?.driving)this.ramble.survey(s,this.ui.snapshot().weather);
    if(this.game.group)this.game.before(actor,dt);
    else if((!this.tools.open||this.walk.moving)&&this.ui.stage()){
      // Selecting the occupied seat in the decorator may request a safe
      // dismount. Finish that route without starting a new activity.
      if(!this.tools.open&&!takingShelter&&!this.welcome){
        this.calls.advance?.(this);
        this.farmFriend?.update();
        this.routeCue(actor,s);
      }
      if(this.walk.moving){
        actor.treeScratch=this.walk.sequence[0].mode==='scratch';
        if(this.tools.open||!this.company||this.company.proceed(null,dt))this.walk.advance(actor,dt,(v,support,speed)=>{
          if(v==='scratch')this.api.homeMotion('sharpen_claws',2.8);
          if(v==='land'&&this.inRoom&&!document.hidden){
            this.feet.emit('land',this.layout,this.walk,actor,0,speed,support);
            this.emit('land',{item:support});
            this.remember('land',true);
          }
        });
        this.remember('save');
      }else if(!takingShelter&&s.doze&&this.ui.free()&&this.available()&&!s.waking){
        this.settleForNight(s,Date.now());
      }else if(!takingShelter&&!this.welcome&&!this.discovery?.goal&&this.ui.free()&&this.available()&&s.stats.energy>19&&!s.waking&&!s.doze&&
        !s.preferences?.quiet&&!s.pendingOffer&&!window.QPetPlatform.night(c.experience)){
        this.ramble.update(actor,dt);
      }
      if(!this.tools.open){
        this.effectFrame(actor);
        this.supper?.update(actor);
      }
      // The tray is a temporary support. Release it after the gesture, on
      // a cancelled arrival, or at the first yawn, even in quiet mode.
      if(this.walk.inTray&&!this.walk.moving&&(this.effect?.use!=='dig'||s.doze)){
        this.life.stop();
        this.walk.leaveTray();
      }
      this.life.listen(actor,dt);
      this.calls.animate(this,actor);
      if(this.riverside?.active)this.riverside.companion();
    }
    this.company?.update(dt);
    actor.homeYaw=this.ui.stage(true)&&!actor.drag?.active?this.walk.heading:0;
    actor.seatBack=seatBack(this.walk);
    if(this.world.homecoming?.heading!=null)actor.homeYaw=this.world.homecoming.heading;
  }
  // Compose the subject into the space left by the book. An off-axis
  // projection keeps the ground under the pet and avoids moving the canvas
  // relative to touch coordinates. Planting has its own garden camera.
  cardX=0;
  cardY=0;
  cardScale=1;
  introductionTime=0;
  frameBook(camera,c){
    if(this.book.open&&this.book.tab!=='plots'&&!c.floating&&!c.docked&&!c.paused){
      const sheet=this.book.sheet,w=innerWidth,h=innerHeight,wide=w/h>=1.18;
      const x=wide?Math.max(1,w-sheet.offsetWidth-14):w;
      const y=wide?h:Math.max(1,h-sheet.offsetHeight);
      const k=Math.min(1,wide?x/h*1.09:y/w*.99,wide?1:y/h*1.94);
      camera.setViewOffset(w*k,h*k,(w*k-x)/2,(h*k-y)/2,w,h);
      this.lens=camera;
      this.cardX=this.cardY=0;
      this.cardScale=1;
      this.introductionTime=0;
      return;
    }
    const intro=this.ui.guide?.space;
    const reset=c.floating||c.paused||c.docked||this.book.open;
    // Leave the ears below the top controls on short landscape phones.
    // Reuse the temporary projection so orbit, camera mode and overlay zoom
    // remain independent of this margin.
    const rail=!reset&&!this.enabled&&this.nookWalk&&!this.photo?.active&&
      innerWidth>innerHeight&&innerHeight<=520;
    if(!intro||reset||this.statusSpace)this.introductionTime=0;
    if(intro||this.statusSpace||rail||this.cardX||this.cardY||this.cardScale!==1){
      const pose=rail&&this.actor?.lastPose;
      const low=Math.min(1,(pose?.lie||0)+(pose?.loaf||0));
      const inset=this.statusSpace||intro||(rail?{x:11,y:-Math.min(14+5*low,innerHeight*.049),scale:.956-.021*low}:null);
      // The parcel camera ends centred. While the card fades in, carry that
      // view into the measured gap without a cut (also on a wide screen).
      const entering=intro&&!reset&&!this.statusSpace&&!this.reducePeek&&this.introductionTime<1;
      if(entering)this.introductionTime=Math.min(1,this.introductionTime+this.dt/.38);
      const u=entering?this.introductionTime:1;
      const mix=u*u*(3-2*u);
      const k=reset||this.reducePeek||entering?1:1-Math.exp(-this.dt*18);
      const to=(v,target=0)=>Math.abs(target-v)<.5?target:v+(target-v)*k;
      this.cardX=reset?0:to(this.cardX,(inset?.x||0)*mix);
      this.cardY=reset?0:to(this.cardY,(inset?.y||0)*mix);
      const scale=reset?1:1+((inset?.scale||1)-1)*mix;
      this.cardScale=Math.abs(scale-this.cardScale)<.002?scale:this.cardScale+(scale-this.cardScale)*k;
      if(this.cardX||this.cardY||this.cardScale!==1){
        // Shift the projection, never the orbit, the world or the touch plane.
        const w=innerWidth*this.cardScale,h=innerHeight*this.cardScale;
        camera.setViewOffset(w,h,(w-innerWidth)/2+this.cardX,(h-innerHeight)/2+this.cardY,innerWidth,innerHeight);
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
      this.fixtures.hide();
      this.world.hide();return;
    }
    if(!this.world.room){
      // An unfinished decorating session owns a small data draft, never a
      // second copy of the scene. Resume it at the current zoom/selection.
      this.world.setLayout(this.tools.open&&this.tools.draft||this.layout);
      if(this.tools.open)this.world.select(this.tools.selection);
    }
    this.tools.update(this.walk.at,llm);
    this.discovery?.update();
    if(this.age>=this.nextPlants){
      this.nextPlants=this.age+2;
      const info=this.gardenInfo(),{plots}=info;
      this.world.crops.set(plots,info);
      const ripened=this.farmFriend?.observe(info);
      this.finds?.update(info,ripened);
      this.pouch.classList.toggle('harvest',[...plots,...info.pots].some(p=>p.ready&&!p.faded));
    }
    this.riverside?.update(this.dt,weather);
    if(this.riverside?.tankView)return;
    this.navigator?.tick(weather);
    this.world.update(camera,this.actor,this.walk,this.dt,{
      lenses:this.lenses?.immersive?this.lenses:null,subject:this.navigator?.subject,lapse:!!this.navigator?.lapsing,
      manualFocus:this.navigator?.focusing,aimThrow:this.game?.sling?.shot||this.retrieve?.sling?.shot||this.retrieve?.stationShot,
      angling:this.riverside?.shot,otherHome:this.api.otherHome?.(),solidView:!!this.lenses?.immersive,
      edit:this.tools.open,playing:this.game.group?.position,focus:this.tools.open?this.tools.zone:this.focus,
      tend:this.book.open&&this.book.field.active?this.book:null,care:this.book.open&&(this.book.tab==='care'||this.book.preview)?this.book:null,
      weather,quality:c.experience.worldQuality||c.experience.quality,conserve:!!this.ui.snapshot().simple,
      supports:[this.game.group&&this.game.ball?.item?.id,this.walk.perch?.id,
        this.walk.sequence[0]?.support?.id,this.trip?.item,this.supper?.meal?.item?.id,
        ...(this.company?.supports||[])].filter(Boolean),
      together:this.company?.together,sharedTarget:this.effect?.outing?.item,fetch:this.retrieve?.shot,
      welcome:this.welcome,trail:this.discovery?.trail?.shot,
      perch:this.walk.sequence[0]?.landed?this.walk.sequence[0].support?.id:this.walk.perch?.id,
      calling:this.photo?.active?null:this.calls.voice,age:this.age,observing:this.observing,cinema:!!this.cinema,config:c,story:this.life.story||this.guests?.shot
    });
    if(this.book.field.active)this.book.field.frame(camera);
    this.discovery?.trail?.frame(camera);
    this.finds?.frame(camera);
    if(!this.lenses?.immersive&&!this.navigator?.lapsing&&!(this.discovery?.trail?.farewell>this.age))this.fixtures.frame(camera);
    else this.fixtures.hide();
    this.company?.sign?.frame(camera);
    this.riverside?.frame(camera);
    this.navigator?.atlas?.frame(camera);
    if(!document.hidden){
      this.feet.sample(this.layout,this.walk,this.actor);
      this.company?.sample?.(this.dt);
    }
  }
}
