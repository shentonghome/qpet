import {eligibleGuest,guestSpot,guestSpace,chooseGuest,places} from './guestPlaces.js';
import {stageGuest,frameGuest,touchGuest,releaseGuest} from './guestStage.js';
import {drawLift} from './yardFlight.js';
import {readyForGuest,sawGuest} from '../renderer/guestPace.js';
const H=globalThis.QPetHabitat;
const unavailable=(h,s,c)=>!h.inRoom||!h.visible||document.hidden||s.sleeping||s.doze||s.waking||s.sick||
  s.pendingOffer||s.preferences?.quiet||c.settingsOpen||c.paused||h.tools.open||h.book.open||h.game.active||
  h.supper?.busy||h.calls.pending||h.lenses?.driving||h.riverside?.active||h.retrieve?.active||
  globalThis.QPetPlatform.night(c.experience);

export class WorldGuests{
  constructor(h,random=Math.random){
    this.h=h;this.random=random;this.next=55+random()*40;
  }
  get flight(){return this.current?.obj.flight;}
  get moment(){return this.current?.moment;}
  get shot(){
    const e=this.current;
    if(!e||this.h.world.free||this.h.observing||this.h.photo?.active)return;
    return {id:'encounter',elapsed:e.t,duration:e.obj.duration,sky:e.sky,watch:e.manual||e.tapped};
  }
  draw(draw){return drawLift(this.h,this.flight,draw);}
  tap(x,y){
    const e=this.current;
    if(!e||!touchGuest(e,x,y,this.h.world))return false;
    e.tapped=true;
    this.h.ui.hit?.();
    return true;
  }
  clear(){
    this.pending=null;
    const e=this.current;
    if(!e)return;
    releaseGuest(e);this.current=null;
    this.next=this.h.age+91+this.random()*70;
  }
  invite(id,manual=true){
    const h=this.h,{state:s,weather:w={},config:c}=h.ui.snapshot();
    if(!Object.hasOwn(places,id)||unavailable(h,s,c)||!h.available()||h.effect||this.current||this.pending||
      h.life.story||h.wildlife?.current||!eligibleGuest(id,w,manual)||!readyForGuest(id,manual))return false;
    if(id==='dove')return h.life.visitWindow(s,w,true,true);
    if(id==='goldfish'){
      const tank=h.layout.items.find(f=>f.type==='aquarium');
      if(tank&&h.riverside?.inspect(tank)){sawGuest(id);return true;}
      return false;
    }
    if(!manual&&(h.observing||h.world.free||h.focus||h.photo?.active||!h.ui.free()))return false;
    const target=manual?guestSpot(h,id):h.walk.at;
    if(!target||!manual&&!guestSpace(h,id,target))return false;
    const request={id,manual,layout:h.layout,breed:s.pet.breed};
    const arrive=()=>{
      if(this.pending!==request)return false;
      this.pending=null;
      const {state,weather,config}=h.ui.snapshot();
      if(request.layout!==h.layout||state.pet.breed!==request.breed||unavailable(h,state,config)||
         !eligibleGuest(id,weather||{},manual)||!guestSpace(h,id,h.walk.at)||h.walk.perch||h.wildlife?.current)return false;
      if(id==='butterfly'||id==='ladybug'){
        const ok=h.wildlife.enter(id);
        if(ok){
          h.wildlife.current.invited=manual;
          h.wildlife.wait=87;this.next=h.age+99;
        }
        return ok;
      }
      this.current=stageGuest(h,id,manual,this.random);
      h.api.homeMotion(this.current.sky?'stand':'sit',this.current.obj.duration+.18);
      h.delay=this.current.obj.duration+5;
      return true;
    };
    this.pending=request;
    if(!h.walk.perch&&H.gap(h.walk.at,target)<.035)return arrive();
    if(h.goTo(target,{yaw:h.world.yaw||0,onArrive:arrive,onCancel:()=>{
      if(this.pending===request)this.pending=null;
    }}))return true;
    this.pending=null;return false;
  }
  tick(dt){
    const {h,current:e}=this;
    if(!h.inRoom){if(e||this.pending)this.clear();return;}
    const {state:s,weather:w={},config:c}=h.ui.snapshot();
    if(unavailable(h,s,c)){
      if(e||this.pending)this.clear();return;
    }
    if(!e){
      if(this.pending||this.next>h.age||!h.ui.free()||!c.experience?.visitors||h.ui.present?.()===false||
        !h.api.household?.()?.dropIns||h.wildlife?.current||h.life.story||h.busy||h.effect||
        h.walk.perch||s.stats.energy<38||s.stats.mood<32)return;
      this.next=h.age+46+this.random()*64;
      const id=chooseGuest(h,s,w,this.random);
      if(id)this.invite(id,false);
      return;
    }
    if(e.layout!==h.layout||e.breed!==s.pet.breed||h.walk.moving||h.walk.perch||h.effect||
      H.deckOf(e.origin)!==H.deckOf(h.walk.at)||H.gap(h.walk.at,e.origin)>.037||!eligibleGuest(e.id,w,e.manual)||
      h.company?.others.some(m=>H.deckOf(m.at)===H.deckOf(h.walk.at)&&H.gap(m.at,h.walk.at)<.89)){
      this.clear();return;
    }
    e.t+=Math.min(.09,dt);
    if(e.t>=e.obj.duration){this.clear();return;}
    frameGuest(h,e);
    if(e.shown>.41&&!e.counted){
      e.counted=true;sawGuest(e.id);h.emit?.('visitor',{id:e.id,at:e.origin});
    }
    if(e.sky&&e.t>=(e.obj.returnAt==null?5.86:e.obj.returnAt+.81)&&!e.landed){
      e.landed=true;h.ui.foley?.('land',{dog:h.actor.rig.S.dog,breed:e.breed,surface:'grass',speed:.89});
    }
    if(e.story&&e.visible&&e.shown>1.66&&!e.noted&&e.moment.dt>(e.moment.game==='box'?3.11:.85)){
      e.noted=true;
      h.api.rememberVisitor?.(e.breed,e.id,e.obj.outcome);
    }
  }
}
