'use strict';

// A room is a view of the active desktop companion. There is one clock,
// one renderer and one state writer; an old window may never publish a save.
const Habitat=require('../shared/habitat');
const Garden=require('../shared/garden');
const Homes=require('../shared/homes');
const Keeper=require('../shared/keeper');
const Scene=require('../shared/sceneMind');
const Seasons=require('../shared/seasons');
const {LocalSession}=require('../shared/localSession');
const model=require('../shared/modelLink');
const core=require('../shared/petCore');
const clone=value=>JSON.parse(JSON.stringify(value));
const activities=new Set(['plant','waterPlants','harvest','cook','craft','serve','decorate']);
const floorMotion=new Set(['stand','look','sharpen_claws','sniff','listen','groom','shake','stretch','look_back','slow_blink']);
const places=new Set(['sit','lie','stand','knead','loaf','loaf_paws','look_back','listen','sniff','play_bow','look','flex_paw','chin_rest']);
const approach=(f,pet)=>f&&Habitat.affordance(f,pet);

const loadHouse=Homes.load;

class DesktopWorld{
  constructor(host){
    this.host=host;
    this.active=false;this.serial=0;this.sequence=0;this.data=loadHouse();
    this.reset();
  }
  load(value,breed){
    this.data=loadHouse(value,breed);
    this.reset();
  }
  reset(){
    this.arrival=null;this.serial++;this.story=null;this.heard=null;this.scene=null;
    this.location={x:0,z:.4};
    this.perch=null;this.occupied=false;this.activity=null;this.toy=null;
  }
  set(active){
    if(active===this.active)return;
    if(active)Homes.select(this.data,this.host.current().state?.pet?.breed);
    this.reset();this.active=active;
  }
  snapshot(){
    return {data:this.data,serial:this.serial,active:this.active,mind:this.host.connected()};
  }
  get busy(){
    if(!this.active)return false;
    if(this.arrival&&this.arrival.until<Date.now())this.arrival=null;
    return !!(this.arrival||this.occupied||this.toy);
  }
  cancel(){
    this.arrival=null;
  }
  sense(){
    if(!this.active)return;
    const {state}=this.host.current();
    if(!state)return;
    const {x,z,deck}=this.location;
    const ownerActivity=this.activity?.until>Date.now()?this.activity.id:'';
    const actual=this.host.weather?.();
    const sky=Seasons.scene(this.host.current().config,this.data.household[this.data.habitat.kind]);
    const weather=actual&&!sky.welcoming?{...sky,...Seasons.profile(actual),isDay:sky.isDay,realWeather:true}:sky;
    const layout=this.data.habitat;
    if(this.space?.layout!==layout)this.space=new Habitat.Floor(layout,state.pet.species==='dog'?.31:.285);
    const home=Habitat.sense(layout,state.pet,{x,z,deck},{perch:this.perch||undefined,ownerActivity,
      space:this.space,ground:this.space.anchor({x,z,deck}),
      weather,story:this.story,sound:this.heard?.until>Date.now()?this.heard.id:undefined});
    return Scene.observe(this.data,state,home,this.scene,weather);
  }
  requestVisit(id,windowEnd,callback,companion,returnHome){
    const {state}=this.host.current();
    const friend=typeof id==='string';
    if(!this.active||this.busy||state?.sick||state?.sleeping||!this.host.connected()||
        !Number.isFinite(windowEnd)||windowEnd<=Date.now()||
        (friend?!Scene.company(this.sense()).some(g=>g.breed===id):
        !Number.isInteger(id)||!(this.sense()?.sites?.includes(id)||this.sense()?.items.some(item=>item.id===id))))return false;
    const token=++this.sequence;
    this.arrival={id,token,callback,until:Math.min(windowEnd,Date.now()+45000),breed:state.pet.breed};
    this.host.send({type:'visit',token,id,serial:this.serial,...(companion?{companion}:{}),...(returnHome?{returnHome:true}:{})});
    return true;
  }
  finishVisit({token,success,id,withMemory}){
    const job=this.arrival,{state}=this.host.current();
    if(!job||job.token!==token)return false;
    this.arrival=null;
    const item=this.data.habitat.items.find(i=>i.id===id);
    if(!success||id!==job.id||!this.active||Date.now()>job.until||state.sleeping||state.sick||
      state.pet.breed!==job.breed||!this.host.connected()||!this.host.present())return false;
    if(typeof id==='string'){
      const peer=this.scene?.guests?.find(g=>g.breed===id&&!g.leaving);
      if(!peer||peer.pose==='sleep')return false;
      this.occupied=false;
      return job.callback()?{ok:true}:false;
    }
    if(this.sense()?.sites?.includes(id)){
      this.occupied=false;
      return job.callback()==null?false:{ok:true};
    }
    if(!approach(item,state.pet))return false;
    this.occupied=false;
    const custom=job.callback();
    if(withMemory===true&&custom==null)return false;
    // Renderer-managed native choreography records its own first accepted
    // beat. Neither retries nor later beats may increment the visit count.
    if(custom===false&&withMemory===true)return {ok:true,native:true};
    this.note(item,state,state.activity);
    if(custom===false){
      const use=approach(item,state.pet),dog=core.getBreed(state.pet.breed).species==='dog';
      const pose=['rest','soft','tent','warm'].includes(use)?dog?'lie':'loaf':
        ['perch','high','climb'].includes(use)?'sit':use==='dig'?'stand':use==='fish'?'look':use==='listen'?'listen':'sniff';
      this.host.pose(pose,['lie','loaf','sit'].includes(pose)?14:4);
    }
    return withMemory===true?this.memory():true;
  }
  memory(){
    const {likes,memories,traces}=this.data.habitat;
    return {ok:true,records:{likes,memories,traces}};
  }
  note(item,state,action){
    Habitat.noteVisit(this.data.habitat,state.pet.breed,item,action);
    this.host.changed();
  }
  report({x,z,deck,perch,occupied,story,sound,scene}){
    this.scene=Scene.live(scene,this.data.habitat);
    if(Habitat.habits.sound(sound))this.heard={id:sound,until:Date.now()+30000};
    this.story=typeof story==='string'&&Habitat.habits.script(story)?story:null;
    const b=Habitat.bounds;
    if(Number.isFinite(x)&&Number.isFinite(z)&&x>=b.l&&x<=b.r&&z>=b.b&&z<=b.f)this.location={x,z,...(deck===1&&this.data.habitat.plan?.stairs?{deck:1}:{})};
    this.perch=this.data.habitat.items.find(f=>f.id===perch)?.id||null;
    this.occupied=occupied===true;
  }
  command(op,args={}){
    if(!this.active||!args||args.serial!==this.serial)return false;
    const {state,keeper,companions,config}=this.host.current();
    if(!state)return false;
    if(op==='report'){this.report(args);return true;}
    if(op==='arrive')return this.finishVisit(args);
    if(op==='company')return require('../shared/visits').company(state,companions);
    if(op==='social'){
      if(!require('../shared/visits').socialize(state,companions,args.value))return false;
      this.host.changed();this.host.social?.(require('../shared/visits').playerSocial(args.value));
      return true;
    }
    if(op==='household'){
      const life=Homes.change(this.data,args.value,keeper,Date.now(),state);
      if(!life)return false;
      if(args.value.op==='watchFish'&&this.host.present())
        Keeper.offer(keeper,state,'fish',Date.now(),Seasons.calendar(config).season,config.experience?.souvenirs!==false);
      this.host.changed();
      return {ok:true,life};
    }
    if(op==='position'){
      if(!Homes.remember(this.data,args.record,state.pet.breed,keeper))return false;
      this.host.changed();
      return true;
    }
    if(op==='wake'){
      if(!Homes.wake(state))return false;
      this.host.awake?.();
      return true;
    }
    if(op==='intent'){
      this.cancel();this.host.intent();
      return true;
    }
    if(op==='motion'||op==='visit'){
      if(state.sleeping||state.sick||!Number.isFinite(args.seconds))return false;
      const f=op==='visit'&&this.data.habitat.items.find(i=>i.id===args.id);
      const action=args.action;
      const story=Habitat.habits.storyAction(action)&&core.getBreedPlanToolActions(state.pet.breed).includes(action);
      if(op==='visit'&&(!approach(f,state.pet)||!places.has(action)&&!story))return false;
      if(f?.type==='litter'&&(action!=='stand'||!Habitat.habits.trayReady(this.data.habitat,state.pet)))return false;
      if(op==='motion'&&!floorMotion.has(action)&&!story)return false;
      if(!model.canInWorld(action)||this.perch&&!model.canPerch(action)&&action!=='sharpen_claws'||
         !core.planAllowed(state,action))return false;
      if(this.host.pose(action,Math.min(40,Math.max(1,args.seconds)))===false)return false;
      if(f)this.note(f,state,action);
      return f&&args.withMemory===true?this.memory():true;
    }
    if(op==='retrieve'){
      if(!Homes.retrieve(state,args.id))return false;
      Keeper.offer(keeper,state,'retrieve',Date.now(),Seasons.calendar(config).season,config.experience?.souvenirs!==false);
      this.host.retrieved?.();
      return true;
    }
    if(op==='toy'){
      if(args.mode!=='yarn')return false;
      if(args.start===true){
        const item=this.data.habitat.items.find(f=>f.id===args.id);
        if(!item||(Habitat.catalog[item.type].use!=='ball'&&item.type!=='basket')||this.toy||state.sleeping||state.sick||
            state.doze||state.stats.energy<16)return false;
        this.toy=args.mode;this.host.intent();this.host.toy(true,args.mode,0);
        this.note(item,state,'sit');
        if(args.withMemory===true)return this.memory();
      }else{
        if(!this.toy||args.mode!==this.toy)return false;
        this.toy=null;
        this.host.toy(false,args.mode,Number.isFinite(args.hits)?Math.min(500,Math.max(0,args.hits)):0);
      }
      return true;
    }
    if(!['garden','layout'].includes(op))return false;
    if(op==='layout'&&(!Array.isArray(args.value?.items)||args.value.items.length>Habitat.capacity))return false;
    // A short-lived transaction uses the mobile validation and household
    // rules with a detached snapshot. It never starts a timer or a model.
    let accepted,events=[];
    const session=new LocalSession({write:(doc,commit)=>{
      if(!commit)return true;
      if(!this.host.commit(doc))return false;
      accepted=doc;return true;
    },publish:(type,data)=>events.push({type,data})});
    session.config={...config,...clone(this.data),littleWorld:true};
    session.state=clone(state);session.keeper=clone(keeper);
    session.otherPets=companions;session.revision=0;
    let result;
    if(op==='layout'){
      // Likes come from actual visits, never from a stale editor snapshot.
      const ok=session.furnish({...args.value,likes:this.data.habitat.likes});
      result={ok};
    }else result=session.gardenAct(args.value);
    if(accepted){
      this.data=Homes.fields(accepted.config);
      const operation=args.value?.op;
      const id=op==='layout'?'decorate':operation==='craft'?
        (Garden.recipe(args.value.id)?.kind==='meal'?'cook':'craft'):
        operation==='water'?'waterPlants':operation;
      if(activities.has(id))this.activity={id,until:Date.now()+60000};
      this.cancel();this.host.accept(accepted,events,session.queue);
    }
    return {...result,data:this.data};
  }
}

module.exports={DesktopWorld,loadHouse};
