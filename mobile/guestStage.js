import {V,clamp,smooth,lerp} from '../renderer/math.js';
import {group,glow,discard,fade} from '../renderer/miniatures.js';
import {makeVisitor} from '../renderer/visitors.js';
import {tales} from '../renderer/tales.js';
import {yardSaucer,followBeam} from './yardFlight.js';
import {floorLift} from './floorContact.js';
import {visibleAt} from './guestSight.js';

const {sin,cos,PI}=Math;
const groundHeight={flock:.105,cups:.128,napkin:.034,citrus:.108,stick:.051,snowball:.109,ladybug:.044};
const lights=new Set(['prism','beam']);
const nearFace=new Set(['crystal','petal','snowball','stick']);
const flying=new Set(['plane','bird','feather','butterfly','ladybug']);
function relative(node,stage){
  if(!node)return;
  return {
    getWorldPosition:p=>stage.worldToLocal(node.getWorldPosition(p)),
    localToWorld:p=>stage.worldToLocal(node.localToWorld(p))
  };
}
function episode(e,t,rig){
  const cast=tales[e.id],root=e.root;
  const m={kind:e.id,story:true,game:cast.game,guest:cast.guest,side:e.side,t,hits:[],follow:1,
    joy:0,watch:0,tap:0,close:0,focus:0,owner:0,leave:smooth(e.obj.duration-1.47,e.obj.duration-.137,t)};
  const actor={rig:{head:relative(rig.head,root),bell:relative(rig.bell,root),face:rig.face}};
  e.obj.play(t,m,actor,1);
  e.obj.outcome=m.outcome;
  e.obj.sound=m.sound;
  e.hits=m.hits;
  e.target=m.target;
  // The room owns the camera. Only a watched event may request framing.
  m.rail=null;m.close=0;
  return m;
}
function gift(e,t,rig){
  const stage=e.root;
  const propAnchor=ear=>{
    const p=ear?rig.face.ears[1].localToWorld(V(.18,.84,.039)):rig.head.localToWorld(rig.face.noseTip.clone());
    const local=stage.worldToLocal(p);
    e.anchor=local;
    return {x:local.x,y:local.y-.8};
  };
  const result=e.obj.update(t,1,{propAnchor});
  const mover=e.root.children[0],id=e.id,v=mover.position;
  const approach=smooth(.08,2.36,t);
  const foreground=.928;
  const light=lights.has(id),fly=flying.has(id);
  const contact=nearFace.has(id)?approach*(['stick','snowball'].includes(id)?smooth(4.26,3.36,t):1):0;
  v.z=contact&&e.anchor?lerp(foreground,e.anchor.z+.139,contact):foreground;
  if(light){
    v.z+=.23*v.y;v.y=.028;mover.rotation.x=-PI/2;
  }else{
    v.y+=.8;
    if(fly){
      v.z+=.27*sin(1.61*t);
      if(id==='ladybug')v.y=.052+.007*cos(12*t);
      if(id==='plane')v.y-=.16;
    }
    if(Object.hasOwn(groundHeight,id))v.y=Math.max(groundHeight[id],v.y-.121+groundHeight[id]);
    if(id==='maple'||id==='feather')v.y=Math.max(.13,v.y);
    if(id==='napkin')mover.rotation.x=-1.46*approach;
    if(id==='citrus')mover.rotation.z=6.25*(1-approach)*e.side;
    if(id==='page')mover.rotation.x=-.66*approach;
  }
  for(const sparkle of stage.children.slice(1))if(sparkle.visible&&sparkle!==e.shadow){
    sparkle.position.y+=.8;sparkle.position.z=v.z+.037;
  }
  e.shadow.visible=!light&&v.y<1.2;
  e.shadow.position.set(v.x,.01,v.z);
  e.shadow.scale.setScalar((1-smooth(.03,1.32,v.y))*(fly?1:Math.min(1,mover.scale.y)));
  e.target=v.clone();
  e.hits=(e.obj.targets||[]).map(h=>[V(h.x,v.y,v.z),h.r,h.side,h]);
  if(fly&&t>.46&&t<e.obj.duration-.56)e.hits=[[v.clone(),.26]];
  return result.moment;
}
export function stageGuest(h,id,manual,random=Math.random){
  const {walk,world,actor}=h,p=walk.at;
  const root=group(world.group,p.x,p.y+floorLift(h.layout,p),p.z);
  const side=random()<.5?-1:1,story=Object.hasOwn(tales,id),sky=id==='ufo';
  const obj=sky?yardSaucer(root):makeVisitor(root,id,side,random()<.5);
  const size=sky?1:story?actor.avatar.dimensions().meter*actor.rig.root.scale.x:.524;
  root.scale.setScalar(size);
  root.rotation.y=walk.heading;
  const e={root,obj,id,t:0,manual,side,story,sky,size,watched:new Set(),heading:walk.heading,
    layout:h.layout,origin:{...p},breed:actor.breed,hits:[],shown:0};
  if(!story&&!sky){
    e.shadow=glow(root,0x351f24,0,.01,0,.488,.26,.42);
    e.shadow.rotation.x=-PI/2;
  }
  root.traverse(o=>{
    if(o.material?.isMeshPhongMaterial){
      o.material.depthWrite=true;
      o.material.toneMapped=true;
    }
  });
  return e;
}
export function frameGuest(h,e){
  const {t,root,obj}=e,rig=h.actor.rig;
  if(e.sky){
    obj.update(t);
    e.hits=[[obj.target,.51],[obj.spot,.58]];e.target=obj.target;
    followBeam(h,e);
  }else{
    e.moment=e.story?episode(e,t,rig):gift(e,t,rig);
    fade(root,smooth(0,.42,t)*smooth(0,.59,obj.duration-t));
  }
  const cam=h.world.camera;
  const screen=(p,r)=>{
    if(!p||!cam)return;
    const center=root.localToWorld(p.clone()),distance=center.distanceTo(cam.position);
    const q=center.project(cam);
    if(Math.abs(q.z)>1||Math.abs(q.x)>1.03||Math.abs(q.y)>1.03)return;
    const radius=r*e.size*innerHeight/(2*h.world.scale*distance*Math.tan(cam.fov*PI/360));
    return {x:(1+q.x)*innerWidth/2,y:(1-q.y)*innerHeight/2,r:clamp(radius,21,104),
      ndc:q,distance:distance*h.world.scale};
  };
  e.screen=e.hits.map(([p,r,choice,raw])=>{
    const hit=screen(p,r);return hit&&{...hit,choice,raw};
  }).filter(Boolean);
  const dot=screen(e.target,.21);
  if(!dot){e.visible=false;e.nextCheck=0;}
  else if(t>=(e.nextCheck||0)){
    e.visible=visibleAt(h.world,dot.ndc,dot.distance,e.origin.deck);
    e.nextCheck=t+.19;
  }
  if(e.visible&&e.t>.46){
    e.shown+=h.dt||.016;
    if(!e.moment&&!e.sky)h.actor.triggerNotice?.((dot.x/innerWidth-.5)*2,(dot.y/innerHeight-.5)*2,true);
  }
}
export function touchGuest(e,x,y,view){
  const hit=e.screen?.find(a=>Math.hypot(x-a.x,y-a.y)<a.r);
  if(!hit||view&&!visibleAt(view,hit.ndc,hit.distance,e.origin.deck))return false;
  if(e.story)return e.obj.choose(e.t,hit.choice);
  if(e.sky)return e.obj.tap(e.t);
  if(hit.raw)return e.obj.tap(e.t,hit.raw.x,hit.raw.y);
  e.obj.duration=Math.min(e.obj.duration,e.t+.63);
  return true;
}
export function releaseGuest(e){discard(e.root);}
