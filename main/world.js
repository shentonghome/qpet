'use strict';

// A room is a view of the active desktop companion. There is one clock,
// one renderer and one state writer; an old window may never publish a save.
const Habitat=require('../shared/habitat');
const Garden=require('../shared/garden');
const {LocalSession}=require('../shared/localSession');
const model=require('../shared/modelLink');
const clone=value=>JSON.parse(JSON.stringify(value));
const activities=new Set(['plant','waterPlants','harvest','cook','craft','serve','decorate']);
const floorMotion=new Set(['stand','look','sharpen_claws','sniff','listen']);
const places=new Set(['sit','lie','stand','knead','loaf','loaf_paws','look_back','listen','sniff','play_bow','look','flex_paw','chin_rest']);
const approach=(f,pet)=>f&&Habitat.affordance(f,pet);

function loadHouse(value){
  const garden=Garden.clean(value?.garden);
  const habitat=Habitat.clean(value?.habitat);
  let cot=false;
  habitat.items=habitat.items.filter(f=>{
    if(f.type!=='hammock')return true;
    if(cot||!garden.stock.hammock)return false;
    return cot=true;
  });
  return {habitat,garden};
}

class DesktopWorld{
  constructor(host){
    this.host=host;
    this.active=false;this.serial=0;this.sequence=0;this.data=loadHouse();
    this.reset();
  }
  load(value){
    this.data=loadHouse(value);
    this.reset();
  }
  reset(){
    this.arrival=null;this.serial++;
    this.location={x:0,z:.4};
    this.perch=null;this.occupied=false;this.activity=null;this.toy=null;
  }
  set(active){
    if(active===this.active)return;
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
    const {x,z}=this.location;
    const ownerActivity=this.activity?.until>Date.now()?this.activity.id:'';
    return {room:Habitat.roomAt(x,z).id,perch:this.perch||undefined,ownerActivity,
      items:Habitat.choices(this.data.habitat,state.pet,{x,z},28)};
  }
  requestVisit(id,windowEnd,callback){
    const {state}=this.host.current();
    if(!this.active||this.busy||state?.sick||state?.sleeping||!this.host.connected()||
        !Number.isInteger(id)||!Number.isFinite(windowEnd)||windowEnd<=Date.now()||
        !this.sense()?.items.some(item=>item.id===id))return false;
    const token=++this.sequence;
    this.arrival={id,token,callback,until:Math.min(windowEnd,Date.now()+45000),breed:state.pet.breed};
    this.host.send({type:'visit',token,id,serial:this.serial});
    return true;
  }
  finishVisit({token,success,id}){
    const job=this.arrival,{state}=this.host.current();
    if(!job||job.token!==token)return false;
    this.arrival=null;
    const item=this.data.habitat.items.find(i=>i.id===id);
    if(!success||id!==job.id||!this.active||Date.now()>job.until||state.sleeping||state.sick||
      state.pet.breed!==job.breed||!approach(item,state.pet)||!this.host.connected()||!this.host.present())return false;
    this.occupied=false;
    this.note(item,state);
    if(job.callback()===false){
      const use=approach(item,state.pet),dog=require('../shared/petCore').getBreed(state.pet.breed).species==='dog';
      const pose=['rest','soft','tent','warm'].includes(use)?dog?'lie':'loaf':
        ['perch','high','climb'].includes(use)?'sit':use==='fish'?'look':use==='listen'?'listen':'sniff';
      this.host.pose(pose,['lie','loaf','sit'].includes(pose)?14:4);
    }
    return true;
  }
  note(item,state){
    const prior=this.data.habitat.likes[state.pet.breed]||={};
    prior[item.type]=Math.min(30,1+(prior[item.type]||0));
    this.host.changed();
  }
  report({x,z,perch,occupied}){
    if(Number.isFinite(x)&&Number.isFinite(z)&&x>=-6&&x<=6&&z>=-4.4&&z<=8.4)this.location={x,z};
    this.perch=this.data.habitat.items.find(f=>f.id===perch)?.id||null;
    this.occupied=occupied===true;
  }
  command(op,args={}){
    if(!this.active||!args||args.serial!==this.serial)return false;
    const {state,keeper,companions,config}=this.host.current();
    if(!state)return false;
    if(op==='report'){this.report(args);return true;}
    if(op==='arrive')return this.finishVisit(args);
    if(op==='intent'){
      this.cancel();this.host.intent();
      return true;
    }
    if(op==='motion'||op==='visit'){
      if(state.sleeping||state.sick||!Number.isFinite(args.seconds))return false;
      const f=op==='visit'&&this.data.habitat.items.find(i=>i.id===args.id);
      if(op==='visit'&&(!approach(f,state.pet)||!places.has(args.action)))return false;
      if(op==='motion'&&!floorMotion.has(args.action))return false;
      if(!model.canInWorld(args.action))return false;
      if(f)this.note(f,state);
      this.host.pose(args.action,Math.min(40,Math.max(1,args.seconds)));
      return true;
    }
    if(op==='toy'){
      if(!['stroll','yarn'].includes(args.mode))return false;
      if(args.start===true){
        if(this.toy||state.sleeping||state.sick)return false;
        this.toy=args.mode;this.host.intent();this.host.toy(true,args.mode,0);
      }else{
        if(!this.toy||args.mode!==this.toy)return false;
        this.toy=null;
        this.host.toy(false,args.mode,Number.isFinite(args.hits)?Math.min(500,Math.max(0,args.hits)):0);
      }
      return true;
    }
    if(!['garden','layout'].includes(op))return false;
    if(op==='layout'&&(!Array.isArray(args.value?.items)||args.value.items.length>64))return false;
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
      const {habitat,garden}=accepted.config;
      this.data={habitat,garden};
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
