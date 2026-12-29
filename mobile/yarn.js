import {borrow} from './toyBasket.js';
import {Quaternion} from '../renderer/three.js';
import {clamp,smooth,V} from '../renderer/math.js';
import {floorLift} from './floorContact.js';
import {RollingBall} from './rolling.js';
import {Sling} from './slingshot.js';
import {flight,atTime,toySpace} from './toss.js';

const H=globalThis.QPetHabitat;
const snap=v=>Math.round(20*v)/20;
const t=label=>globalThis.qpetI18n?.t(label)||label;

// The ball has line of sight to its starting spot throughout a pass.
// Work back along that segment when the end lies on a doorstep or a paw.
export function rollEnd(layout,ball,walkers=[]){
  const item=layout.items.find(f=>f.id===ball.item.id);
  if(!item||item.type!==ball.item.type||H.deckOf(item)!==H.deckOf(ball.item)||
    H.gap(item,ball.item)>.001||item.y)return null;
  const p=ball.point(),dist=H.gap(item,p);
  if(!Number.isFinite(dist)||dist<.045)return null;
  const track=H.toyTrack(layout,item);
  for(let i=0;i<Math.min(40,Math.ceil(dist/.04));i++){
    const k=.04*i/dist;
    const goal={...item,x:snap(p.x+k*(item.x-p.x)),z:snap(p.z+k*(item.z-p.z))};
    if(!H.gap(item,goal)||!H.valid(layout,goal)||!track.clear(item,goal))continue;
    if(walkers.some(w=>H.deckOf(w.at)===H.deckOf(goal)&&w.at.y-H.baseY(w.at)<.38&&
      H.gap(w.at,goal)<(w.space?.radius||.29)+track.radius+.025))continue;
    if(walkers[0]&&!walkers[0].space.approach(walkers[0].at,goal))continue;
    return goal;
  }
  return null;
}

// A pass borrows the exact piece of furniture the animal walked up to.
// The layout stays immutable while the ball rolls, even during a save.
export class YarnGame {
  active=false;
  mix=0;
  rollAxis=V();
  up=V(0,1,0);
  spin=new Quaternion();
  constructor(api,ui,room){
    this.api=api;this.ui=ui;
    this.pad=room.querySelector('#yarnPad');
    this.counter=room.querySelector('#yarnHits');
    this.note=room.querySelector('#yarnHint');
    room.querySelector('#yarnStop').onclick=()=>this.finish();
    api.onTilt(({x,y})=>{
      if(this.active&&this.sensing&&Number.isFinite(x)&&Number.isFinite(y))
        this.ball.tilt(...this.ball.input(x,y,this.world.yaw));
    });
    api.onConfig(c=>{if(c.floating||c.paused||c.docked||c.settingsOpen)this.finish(true);});
    api.onReset(()=>this.finish(true));
    api.onUi(v=>{if(v==='stop-toy')this.finish();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.finish(true);});
    window.addEventListener('pagehide',()=>this.finish(true));
  }
  preview(a){
    const {item}=this.ball,h=this.ui.home;
    const guests=(h.company?.others||[]).map(m=>({...m.walk.at,w:.436,d:.436}));
    const track=toySpace(h.layout,this.ball.track.radius-.008,guests,item);
    // An installed toy is bigger than a pocket fetch ball. It must leave a
    // clear rolling line home, including if the player closes mid-flight.
    const clear=track.clear.bind(track);
    track.clear=(from,to)=>clear(from,to)&&clear(item,to);
    track.under=null;
    const type=item.type==='ball'?'ball':'wool';
    const guard={...h.walk.at,radius:h.walk.space.radius*.884+track.radius,height:.608};
    const plan=flight(type,this.ball.point(),{...a,big:true},track,this.ui.snapshot().weather||{},false,guard);
    return {plan,a,bottom:this.center,actor:guard};
  }
  launch(packet){
    if(!this.active)return;
    this.arc={...packet,age:0,event:0};
    this.ball.paw=null;
    this.ball.vx=this.ball.vz=this.ball.ax=this.ball.az=0;
    this.sling.show(false);this.sling.shot=packet.shot;
    this.note.textContent=t('盯紧啦');
    this.ui.foley?.('throw');
  }
  chase(h){
    const ball=this.ball,goal={...ball.item,...ball.point()};
    const walk=h.walk,standing={...walk.at},arc=this.arc;
    const path=walk.space.approach(standing,goal);
    if(!path)return false;
    const stop=path.at(-1)||standing;
    if(H.deckOf(stop)!==H.deckOf(goal)||H.gap(stop,goal)<.509||H.gap(stop,goal)>.842)return false;
    const complete=()=>{
      if(!this.active||this.arc!==arc)return;
      ball.rebase(walk.at,goal);
      ball.next=ball.seconds;
      ball.pass();
      this.arc=null;
      this.sling.shot=null;
      this.sling.show(true);
      this.note.textContent=t('向后拉，松手弹出 · 轻点传球');
    };
    const yaw=Math.atan2(goal.x-stop.x,goal.z-stop.z);
    if(H.gap(standing,stop)<.021&&Math.cos(walk.heading-yaw)>.996){complete();return true;}
    if(!walk.follow(stop,null,null,this.actor.rig.S.dog?'dog':'cat',complete,
      {route:path,yaw,swift:true,stalk:!this.actor.rig.S.dog}))return false;
    arc.chasing=true;
    return true;
  }
  showFlight(actor,dt){
    const arc=this.arc,h=this.ui.home,{plan}=arc,ball=this.ball;
    arc.age+=dt;
    if(arc.chasing){
      actor.yarn=null;
      if(!h.walk.moving||arc.age-plan.duration>11){
        if(h.walk.moving)h.walk.interrupt();
        this.finish();return;
      }
      if(!h.company||h.company.proceed(null,dt))h.walk.advance(actor,dt,()=>{});
      return;
    }
    const old=ball.point();
    const fraction=arc.returning?smooth(.0,.76,arc.age):0;
    const p=atTime(plan,arc.returning?(1-fraction)*plan.duration:arc.age);
    if(!arc.returning&&plan.events[arc.event]?.frame<=p.frame){
      while(plan.events[arc.event]?.frame<=p.frame)arc.event++;
      this.ui.foley?.(ball.item.type==='ball'?'bounce':'fetchDrop');
    }
    ball.put(p);this.place(p);this.turn(old,p);
    actor.yarn={x:ball.x,z:ball.z,focus:1};
    if(arc.returning){
      if(fraction>=1){
        this.arc=null;this.sling.shot=null;this.sling.show(true);
        this.note.textContent=t('向后拉，松手弹出 · 轻点传球');
      }
      return;
    }
    if(arc.age>=plan.duration+.12&&!this.chase(h)){
      arc.returning=true;arc.age=0;
      this.note.textContent=t('收回玩具');
    }
  }
  start(item){
    const h=this.ui.home;
    if(this.active||h?.riverside?.active||!h?.inRoom||!h.visible||!this.ui.ready()||!this.ui.stage()||document.hidden||
      h.walk.moving||h.walk.perch||!h.actor||(!item?.basket&&!h.layout.items.includes(item))||H.catalog[item.type]?.use!=='ball')return false;
    const {state:s,config:c}=this.ui.snapshot();
    const near=H.gap(h.walk.at,item);
    if(near<.54||near>.84||c.settingsOpen||s.sleeping||s.sick||s.doze||s.stats.energy<16)return false;
    if(this.group)this.finish(true);
    const loan=borrow(h,item);
    const group=loan?.model||h.world.furniture.get(item.id);
    if(!group)return false;
    const ball=new RollingBall(H.toyTrack(h.layout,item),item,h.walk.at,h.actor.avatar.dimensions().meter);
    if(!this.api.playYarn(true,0,'yarn',item.basket||item.id)){loan?.return();return false;}
    this.loan=loan;
    if(h.navigator?.saveGame)h.navigator.saveGame();
    this.active=true;
    this.arc=null;
    this.ball=ball;this.group=group;this.world=h.world;
    this.sling||=new Sling({pad:this.pad,world:()=>this.world,yaw:()=>this.world.yaw,
      ready:()=>this.active&&!this.arc,preview:aim=>this.preview(aim),
      launch:p=>this.launch(p),tap:()=>this.ball.pass()});
    this.sling.show(true);
    this.shell=group.getObjectByName('rolling');
    this.center=this.shell.position.y;
    // The desktop owner acknowledges the pose over IPC. Don't treat an
    // older rendered standing frame as an interruption while it arrives.
    this.awaitPose=this.api.desktop?2.5:0;
    this.sensing=!!(c.capabilities.tilt&&c.experience.tilt);
    this.ui.playMusic('play');
    document.body.classList.add('playing-yarn');
    this.counter.textContent=t('接球 0 次');
    this.note.textContent=t('向后拉，松手弹出 · 轻点传球');
    this.pad.focus({preventScroll:true});
    return true;
  }
  settle(){
    const h=this.ui.home,ball=this.ball,layout=h?.layout;
    if(!layout?.items.includes(ball.item)||!this.api.saveLayout||!this.api.homeLayout)return;
    const draft=this.api.homeLayout();
    if(draft.kind!==layout.kind)return;
    const next=rollEnd(draft,ball,[h.walk,...(h.company?.others||[]).map(m=>m.walk)]);
    if(!next)return;
    Object.assign(draft.items.find(f=>f.id===next.id),next);
    const commit=ok=>{
      if(!ok||layout!==h.layout||!layout.items.includes(ball.item))return;
      // Floor navigation intentionally ignores rolling toys. Update just
      // their anchor, retaining pending journeys and other room state.
      Object.assign(ball.item,{x:next.x,z:next.z});
      if(this.ball!==ball&&!h.tools?.open&&h.world?.furniture?.has(next.id))h.world.position(ball.item);
    };
    const saved=this.api.saveLayout(draft);
    if(saved?.then)saved.then(commit).catch(()=>{});
    else commit(saved);
  }
  finish(immediately=false){
    if(!this.group)return;
    if(this.active){
      this.active=false;
      this.sling?.show(false);
      if(this.arc?.chasing&&this.ui.home?.walk.moving)this.ui.home.walk.interrupt();
      this.arc=null;
      if(this.actor)this.actor.yarn=null;
      document.body.classList.remove('playing-yarn');
      const {hits,item}=this.ball;
      this.api.playYarn(false,hits,'yarn',item.basket||item.id);
      if(!this.loan)this.settle();
      else immediately=true;
      this.ui.home?.navigator?.restoreGame?.();
      if(hits&&!immediately)this.ui.toast('一起接了 '+hits+' 次球');
      this.returning=this.shell.quaternion.clone();
      this.mix=1;
    }
    if(immediately){
      if(this.loan){this.loan.return();this.loan=null;}
      else if(this.world.furniture.get(this.ball.item.id)===this.group)this.world.position(this.ball.item);
      this.group=this.ball=this.actor=this.world=this.returning=this.shell=null;
      this.mix=0;
    }
  }
  place(point,weight=1){
    const deck=H.deckOf(this.ball.item),base=deck*H.blueprint.height;
    const lift=floorLift(this.world.layout,{...point,deck,y:base},null)*weight;
    this.group.position.set(point.x,base+lift+(point.y||0),point.z);
  }
  turn(old,pos){
    const distance=H.gap(old,pos);
    if(distance>1e-6){
      this.rollAxis.set(pos.z-old.z,0,old.x-pos.x).normalize().applyAxisAngle(this.up,-this.group.rotation.y);
      this.shell.quaternion.premultiply(this.spin.setFromAxisAngle(this.rollAxis,distance/this.center));
    }
  }
  before(actor,dt){
    if(!this.group||!actor)return;
    this.actor=actor;
    const ball=this.ball;
    if(!this.ui.home?.inRoom||!this.ui.stage()||(!this.loan&&this.world.furniture.get(ball.item.id)!==this.group))
      return this.finish(true);
    const ready=actor.action==='sit';
    if(ready)this.awaitPose=0;
    if(this.active&&!ready&&!actor.mods.sleeping&&this.awaitPose>0){
      this.awaitPose-=dt;return;
    }
    if(this.active&&(actor.mods.sleeping||!ready||ball.seconds>90&&!this.arc&&!this.sling?.pulling))this.finish();
    if(!this.active){
      this.mix=clamp(this.mix-dt*3.2);
      if(!this.mix)return this.finish(true);
      const k=smooth(0,1,this.mix);
      this.shell.quaternion.identity().slerp(this.returning,k);
      const p=ball.point(),item=ball.item;
      this.place({x:item.x+(p.x-item.x)*k,z:item.z+(p.z-item.z)*k,y:0},k);
      return;
    }
    if(this.arc){ball.seconds+=dt;this.showFlight(actor,dt);return;}
    const {x,z,hits}=ball;
    if(this.sling?.pulling){
      actor.yarn={x,z,focus:1};
      this.sling.frame(this.world.camera);
      return;
    }
    const start=ball.point();
    ball.dragMultiplier=this.ui.home.layout.items.some(f=>H.deckOf(f)===H.deckOf(start)&&
      H.catalog[f.type].category===5&&H.edge(f,start)>0)?ball.item.type==='ball'?1.28:1.78:1;
    ball.advance(dt,actor.rig.root.scale.x);
    if(hits!==ball.hits){
      this.counter.textContent=t('接球 '+ball.hits+' 次');
      this.ui.hit();
    }
    const old=ball.point(x,z),pos=ball.point();
    this.turn(old,pos);
    const focus=smooth(0,.36,ball.seconds);
    this.place(pos,focus);
    actor.yarn={x:ball.x,z:ball.z,paw:ball.paw,focus};
  }
}
