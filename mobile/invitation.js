// Calls are local movement requests. A single replaceable destination lives
// on the room clock, never in a model response or a wall-clock timeout.
const H=globalThis.QPetHabitat;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const temperament={
  siamese:[.211,1,'look_up'],british:[.307,0,'slow_blink'],american:[.192,0,'sniff'],
  orange:[.23,1,'sniff_food'],calico:[.218,0,'head_tilt'],tuxedo:[.118,1,'look'],
  ragdoll:[.296,0,'slow_blink'],devon:[.103,1,'ear_scout'],
  husky:[.191,1,'head_tilt'],golden:[.157,1,'welcome_wag'],bichon:[.133,1,'look_up'],
  collie:[.094,1,'listen'],samoyed:[.183,1,'sunny_smile'],shiba:[.201,0,'look_back'],
  yorkie:[.157,1,'listen']
};
export function response(state){
  const [pause,eager,action]=temperament[state.pet.breed]||[.21,0,'look'];
  const slow=!!(state.sick||state.stats.energy<28);
  return {pause:pause+(slow?.164:0),swift:!!eager&&!slow,slow,action:slow?'look':action};
}
const duplicate=(a,b)=>a&&a.breed===b.breed&&a.kind===b.kind&&
  (a.id?a.id===b.id:!b.id&&(a.goal.deck||0)===(b.goal.deck||0)&&H.gap(a.goal,b.goal)<.085);
export class Calls{
  constructor(){
    this.pending=null;
    this.voice=null;
  }
  cancel(){
    if(this.cancelButton)this.cancelButton.hidden=true;
    this.pending=null;
    this.voice=null;
  }
  offer(house,kind,item,point,toy=false){
    const {state,config}=house.ui.snapshot();
    const breed=state.pet.breed,goal=item||point;
    if(!house.inRoom||config.settingsOpen||!Number.isFinite(goal?.x)||!Number.isFinite(goal.z))return false;
    const request={breed,kind,goal:{x:goal.x,z:goal.z,...(goal.deck===1?{deck:1}:{})},id:item?.id,type:item?.type,toy,
      firstFrame:house.pausedAt!=null||house.roomBreed!==breed};
    if(point?.face)request.goal.face={...point.face};
    if(duplicate(this.pending,request)||duplicate(house.trip?.call,request))return true;
    const previous=this.pending;
    this.cancel();
    const now=house.age,voice=this.voice={start:now,goal:request.goal,kind,duration:1.28,answer:'come'};
    this.pending=request;
    request.response=response(state);
    request.ready=now+request.response.pause;
    house.api.homeIntent();
    house.emit?.('call',{item:item?.id,point:request.goal});
    house.tools.tell('听见啦…');
    if(state.sleeping||state.doze){
      request.ready=Math.max(request.ready,now+.78);
      request.wakeAt=previous?.wakeAt??-Infinity;
      voice.duration=2;
      this.wake(house,request);
    }
    if(!house.walk.inTray&&!house.walk.enteringTray&&!house.supper?.swallowing){
      house.stopRoute?.('replaced');
      house.life?.stop();
    }
    house.remember?.('call',true);
    return true;
  }
  wake(house,call){
    if(house.age-call.wakeAt<2)return;
    call.wakeAt=house.age;
    house.api.homeWake?.();
  }
  blocked(house,call){
    call.retry=house.age+1.75;
    if(call.blocked)return;
    call.blocked=true;
    house.tools.tell('路被挡住了，挪开家具后我再过来');
    // A blocked route is a retained request. Offer a quiet, explicit way
    // out instead of silently forgetting it when the hint fades.
    if(!house.root)return;
    if(!this.cancelButton){
      const button=this.cancelButton=document.createElement('button');
      button.type='button';button.id='roomCallStop';button.textContent='取消召唤';
      button.onclick=()=>{this.cancel();house.tools.tell(null);house.remember('cancel',true);};
      house.root.append(button);
    }
    this.cancelButton.hidden=false;
  }
  advance(house){
    const call=this.pending;
    if(!call)return;
    const {state:s,config:c}=house.ui.snapshot();
    if(s.pet.breed!==call.breed){this.cancel();return;}
    if(!house.inRoom||c.settingsOpen||document.hidden||house.book.open||house.game.active||
       house.tools.open||house.tools.tray||!house.ui.stage())return;
    if(s.sleeping||s.doze){
      if(call.wakeAt==null)call.wakeAt=-Infinity;
      this.wake(house,call);return;
    }
    const walk=house.walk;
    if(house.age<call.ready||house.age<call.retry||walk.airborne||walk.inTray||
       walk.enteringTray||house.supper?.swallowing)return;
    const item=call.id&&house.layout.items.find(f=>f.id===call.id&&f.type===call.type);
    // Furniture moved since the click? Follow the same physical item.
    // Removed entirely? Its last location still makes sense as a call.
    if(call.id&&!item){
      call.kind='spot';delete call.id;delete call.type;
    }
    if(walk.moving)house.stopRoute('replaced');
    if(house.dispatchCall(call,item||null)){
      if(this.cancelButton)this.cancelButton.hidden=true;
      this.pending=null;
      if(!house.walk.moving)house.remember?.('arrive',true);
      if(this.voice)this.voice.duration=Math.min(2.1,this.voice.duration);
    }else this.blocked(house,call);
  }
  animate(house,actor){
    const v=this.voice;
    if(!v)return;
    const t=house.age-v.start;
    if(t>v.duration){this.voice=null;return;}
    if(house.walk.moving||actor.mods.sleeping||house.game.active||house.tools.open||
      house.supper?.swallowing||house.walk.inTray)return;
    const from=house.walk.at;
    const angle=Math.atan2(v.goal.x-from.x,v.goal.z-from.z)-house.walk.heading;
    const towards=clamp(Math.sin(angle),-.9,.9);
    actor.habitatGesture={use:'call',age:t,weight:clamp(Math.min(t*9,(v.duration-t)*3.6),0,1),towards};
  }
}
