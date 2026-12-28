import {Quaternion} from '../renderer/three.js';
import {clamp,smooth,V} from '../renderer/math.js';
import {floorLift} from './floorContact.js';
import {RollingBall} from './rolling.js';

const H=globalThis.QPetHabitat;
const snap=v=>Math.round(20*v)/20;

// The ball has line of sight to its starting spot throughout a pass.
// Work back along that segment when the end lies on a doorstep or a paw.
export function rollEnd(layout,ball,walkers=[]){
  const item=layout.items.find(f=>f.id===ball.item.id);
  if(!item||item.type!==ball.item.type||H.gap(item,ball.item)>.001||item.y)return null;
  const p=ball.point(),dist=H.gap(item,p);
  if(!Number.isFinite(dist)||dist<.045)return null;
  const track=H.toyTrack(layout,item);
  for(let i=0;i<Math.min(40,Math.ceil(dist/.04));i++){
    const k=.04*i/dist;
    const goal={...item,x:snap(p.x+k*(item.x-p.x)),z:snap(p.z+k*(item.z-p.z))};
    if(!H.gap(item,goal)||!H.valid(layout,goal)||!track.clear(item,goal))continue;
    if(walkers.some(w=>w.at.y<.38&&H.gap(w.at,goal)<(w.space?.radius||.29)+track.radius+.025))continue;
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
    const pad=this.pad=room.querySelector('#yarnPad');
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
    pad.onpointerdown=e=>{
      if(!this.active||this.pointer||e.button!==0)return;
      this.pointer={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now()};
      pad.setPointerCapture(e.pointerId);
    };
    pad.onpointercancel=pad.onlostpointercapture=e=>{if(this.pointer?.id===e.pointerId)this.pointer=null;};
    pad.onpointerup=e=>{
      const start=this.pointer;
      if(!this.active||e.pointerId!==start?.id)return;
      this.pointer=null;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      if(Math.hypot(dx,dy)<11)return this.ball.pass();
      const k=.051*clamp(235/Math.max(100,performance.now()-start.t),.72,1.75);
      this.ball.flick(...this.ball.input(dx*k,dy*k*1.5,this.world.yaw));
    };
  }
  start(item){
    const h=this.ui.home;
    if(this.active||!h?.inRoom||!h.visible||!this.ui.ready()||!this.ui.stage()||document.hidden||
      h.walk.moving||h.walk.perch||!h.actor||!h.layout.items.includes(item)||H.catalog[item.type]?.use!=='ball')return false;
    const {state:s,config:c}=this.ui.snapshot();
    const group=h.world.furniture.get(item.id),near=H.gap(h.walk.at,item);
    if(!group||near<.54||near>.84||c.settingsOpen||s.sleeping||s.sick||s.doze||s.stats.energy<16)return false;
    if(this.group)this.finish(true);
    const ball=new RollingBall(H.toyTrack(h.layout,item),item,h.walk.at,h.actor.avatar.dimensions().meter);
    if(!this.api.playYarn(true,0,'yarn',item.id))return false;
    this.active=true;
    this.ball=ball;this.group=group;this.world=h.world;
    this.shell=group.getObjectByName('rolling');
    this.center=this.shell.position.y;
    // The desktop owner acknowledges the pose over IPC. Don't treat an
    // older rendered standing frame as an interruption while it arrives.
    this.awaitPose=this.api.desktop?2.5:0;
    this.sensing=!!(c.capabilities.tilt&&c.experience.tilt);
    this.ui.playMusic('play');
    document.body.classList.add('playing-yarn');
    this.counter.textContent='接球 0 次';
    this.note.textContent=this.api.desktop?'拖动球，或点击传球':
      this.sensing?'轻轻倾斜，或轻点传球':'手指拨球，或轻点传球';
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
      this.pointer=null;
      if(this.actor)this.actor.yarn=null;
      document.body.classList.remove('playing-yarn');
      const {hits,item}=this.ball;
      this.api.playYarn(false,hits,'yarn',item.id);
      this.settle();
      if(hits&&!immediately)this.ui.toast('一起接了 '+hits+' 次球');
      this.returning=this.shell.quaternion.clone();
      this.mix=1;
    }
    if(immediately){
      if(this.world.furniture.get(this.ball.item.id)===this.group)this.world.position(this.ball.item);
      this.group=this.ball=this.actor=this.world=this.returning=this.shell=null;
      this.mix=0;
    }
  }
  place(point,weight=1){
    const lift=floorLift(this.world.layout,point,null)*weight;
    this.group.position.set(point.x,lift,point.z);
  }
  before(actor,dt){
    if(!this.group||!actor)return;
    this.actor=actor;
    const ball=this.ball;
    if(!this.ui.home?.inRoom||!this.ui.stage()||this.world.furniture.get(ball.item.id)!==this.group)
      return this.finish(true);
    const ready=actor.action==='sit';
    if(ready)this.awaitPose=0;
    if(this.active&&!ready&&!actor.mods.sleeping&&this.awaitPose>0){
      this.awaitPose-=dt;return;
    }
    if(this.active&&(actor.mods.sleeping||!ready||ball.seconds>90))this.finish();
    if(!this.active){
      this.mix=clamp(this.mix-dt*3.2);
      if(!this.mix)return this.finish(true);
      const k=smooth(0,1,this.mix);
      this.shell.quaternion.identity().slerp(this.returning,k);
      const p=ball.point(),item=ball.item;
      this.place({x:item.x+(p.x-item.x)*k,z:item.z+(p.z-item.z)*k,y:0},k);
      return;
    }
    const {x,z,hits}=ball;
    ball.advance(dt,actor.rig.root.scale.x);
    if(hits!==ball.hits){
      this.counter.textContent='接球 '+ball.hits+' 次';
      this.ui.hit();
    }
    const old=ball.point(x,z),pos=ball.point();
    const distance=H.gap(old,pos);
    if(distance>1e-6){
      this.rollAxis.set(pos.z-old.z,0,old.x-pos.x).normalize().applyAxisAngle(this.up,-this.group.rotation.y);
      this.shell.quaternion.premultiply(this.spin.setFromAxisAngle(this.rollAxis,distance/this.center));
    }
    const focus=smooth(0,.36,ball.seconds);
    this.place(pos,focus);
    actor.yarn={x:ball.x,z:ball.z,paw:ball.paw,focus};
  }
}
