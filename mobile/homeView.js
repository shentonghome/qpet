import * as T from '../renderer/three.js';
import {floorLift,terrainPoint} from './floorContact.js';
import {RoomTraces} from './traces.js';
import {Silvering} from './lookingGlass.js';
import {Sunlight} from './sunlight.js';
import {outsideLight} from '../renderer/daylight.js';
import {firmament,lighting,skyLight} from './daySky.js';
import {clamp,lerp,smooth} from '../renderer/math.js';
import {materials,release,Craft} from './craft.js';
import {castShadows} from './surfaces.js';
import {cottage} from './cottage.js';
import {Cutaway,reveal} from './cutaway.js';
import {updateNeighbour} from './farCottage.js';
import {wallFrame} from './wallMount.js';
import {daylightAir,updateDaylightAir,sunlightLevel} from './sunshafts.js';
import {air} from './orchard.js';
import {makeFurniture,supportPlanter} from './furnishings.js';
import {GrowingBeds} from './growing.js';
import {WorldDetail} from './worldDetail.js';
import {slideWindows,windowAt} from './sashes.js';
import {petals,updatePetals} from './petals.js';
const H=globalThis.QPetHabitat;
const V=(...args)=>new T.Vector3(...args);
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const heights={sofa:1.05,bed:1.16,nest:.38,bench:.93,tree:1.49,pantry:1.31,tent:1.54,box:.45,hammock:.52,lamp:1.54,plant:1.37,kennel:1.39,flowerpot:1.01};
const softSeats=new Set(['sofa','bed','cushion','nest','tree','rattan']);

// Keep the old dent in world space while the pet pushes off. Each seat
// and each occupant has an independent spring, including visiting pets.
function cushion(mark,dt,actor,walk,seat){
  const at=walk?.at,step=walk?.sequence?.[0];
  const support=seat&&softSeats.has(seat.type)&&!actor.carried;
  const lift=support?Math.abs(at.y-H.baseY(seat)-H.catalog[seat.type].h):Infinity;
  const grounded=lift<.048&&(!walk.moving||step?.mode==='turn'||step?.mode==='rise'||
    step?.mode==='arrive'||step?.landed||step?.mode==='leap'&&walk.perch?.id===seat.id);
  let pressure=0;
  if(grounded){
    pressure=Math.min(.047,(seat.type==='tree'?.014:.031)*actor.avatar.dimensions().radius/.262);
    if(Math.hypot(mark.x-at.x,mark.y-at.y,mark.z-at.z)>.4)mark.w=0;
    mark.set(at.x,at.y,at.z,mark.w);
  }
  mark.w=lerp(mark.w,pressure,1-Math.exp(-(grounded?9.4:2.23)*dt));
  if(mark.w<.00008)mark.w=0;
  return grounded?mark.w*.83*(1-lift/.048):0;
}

function gardenArea(layout,index){
  const {gardenBeds:beds}=H.fields(layout);
  return beds.find(b=>b.slots.includes(index))||beds[0]||{x:4,z:8,w:5,d:5};
}
// Project all eight corners onto the camera basis. A fixed zoom multiplier
// crops a side of the eaves on tall phones, especially during a quarter turn.
export function estateDistance(aspect,fov,yaw,pitch,roof){
  const half=Math.tan(fov*Math.PI/360),c=Math.cos(yaw),s=Math.sin(yaw);
  const cp=Math.cos(pitch),sp=Math.sin(pitch),level=1.28+roof*.47;
  let result=0;
  for(const x of [-(H.bounds.r+2.5),H.bounds.r+2.5])for(const z of [-18.82,18.82])for(const y of [-1.53,2.815+3.862*roof]){
    const side=x*c-z*s,d=x*s+z*c,up=(y-level)*cp-d*sp,depth=d*cp+(y-level)*sp;
    result=Math.max(result,depth+Math.max(Math.abs(side)/(aspect*.951),Math.abs(up)/.819)/half);
  }
  return result;
}

// Frame the eaves, chimney and veranda. Using the box of the entire
// estate here sent the camera well beyond the river before the roof closed.
const houseY=loft=>3.25+loft*.52,houseZ=-.74;
const roofStart=1.615,roofEnd=1.91;
const facadePitch=.389;
// Animate all the way to either side of the reveal. Leaving two fingers
// still midway through a pinch must not leave a half-built roof on screen.
const closedRoof=(zoom,threshold,previous)=>Number(zoom>threshold-(previous>.5?.032:0));
const facadeBounds=[
  [8.75,-7.9,4.35,-.34],[5.52,4.35,5.6,-.22], // plinth, veranda
  [9.02,-8.37,4.4,3.18],[9.02,-2.31,-1.69,5.52], // eaves, ridge
  [3.34,-8.43,5.54,6.42],[1.77,-6.51,-5.47,6.72], // ears, chimney
  [6.96,-.15,3.12,5.6] // dormers
];
export function houseDistance(aspect,fov,yaw,pitch,loft=0){
  const s=Math.sin(yaw),c=Math.cos(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const half=Math.tan(fov*Math.PI/360);
  let far=0;
  for(const [radius,back,front,h] of facadeBounds){
    const y=h+(h>0?loft:0)-houseY(loft);
    for(let i=0;i<4;i++){
      const x=i&1?radius:-radius,z=(i&2?back:front)-houseZ;
      const d=x*s+z*c,up=y*cp-d*sp;
      far=Math.max(far,d*cp+y*sp+Math.max(Math.abs(x*c-z*s)/(aspect*(aspect<.75?.871:.902)),Math.abs(up)/.735)/half);
    }
  }
  return far;
}

// Interpolate from the current pivot to the building on a deliberate
// pull-back. The pin itself survives so pinching back in retraces the shot.
// Reserve the final bit of travel for more of the garden.
function facade(camera,view,loft,target,yaw,pitch,distance,k,zoom,start=0){
  // First reveal the familiar facade. A further, deliberate pull gives
  // the whole valley a separate frame without shrinking the map entry.
  const valley=smooth(2.065,2.3,zoom);
  const end=clamp(facadePitch+.291*valley+(view.orbitPitch||0),.18,1.29);
  const fit=houseDistance(camera.aspect,camera.fov,yaw,end,loft);
  target.x*=1-k;target.y=lerp(target.y,houseY(loft),k);target.z=lerp(target.z,houseZ,k);
  const base=Math.min(distance,Math.max(start,fit));
  target.z=lerp(target.z,8.4,k*valley);
  const wide=valley>0?estateDistance(camera.aspect,camera.fov,yaw,end,1):fit;
  return {pitch:lerp(pitch,end,k),distance:lerp(base,lerp(fit,wide,valley),k)};
}

// Both gesture release and drawing must use exactly the same camera.
// A pan committed on a wide frame takes ownership of its own pivot.
function freeShot(camera,view,f,target,loft){
  const zoom=clamp(view.zoom||1,.62,2.3);
  const yaw=f.yaw+(view.orbitYaw||0);
  let pitch=clamp(f.pitch+(view.orbitPitch||0)+.36*(zoom-f.zoom),f.rooftop?-.083:.12,1.33);
  const range=z=>clamp(f.distance*Math.pow(f.wide/f.near,
    (Math.min(1.99,z)-Math.min(1.99,f.zoom))/1.37),1.25,f.wide*1.15);
  let distance=range(zoom);
  target.copy(f.pivot);
  if(f.distance>13&&!f.locked)target.y=lerp(.317,f.pivot.y,smooth(6,Math.min(29,f.distance),distance));
  const start=Math.max(f.zoom,roofStart);
  if(zoom>start&&start<roofEnd){
    const k=smooth(start,roofEnd,zoom);
    ({pitch,distance}=facade(camera,view,loft,target,yaw,pitch,distance,k,zoom,range(start)));
  }
  return {yaw,pitch,distance};
}

function environment(view,settings,day,dt){
  const u=view.mats.china.uniforms;
  const w=settings.environment||(typeof settings.weather==='object'&&settings.weather)||settings.config?.weatherStatus?.data||{};
  const ground=w.ground||{};
  const rate=(v,fallback,max=1)=>clamp(Number.isFinite(v)?v:fallback,0,max);
  const snow=rate(w.snowRate,day.snow?.65:0,8),rain=rate(w.rainRate,day.rain?2:0,36);
  const blend=view.eye?1-Math.exp(-dt*1.74):1;
  const calm=rate(w.windSpeed,4,95),gust=rate(w.windGust,calm,110);
  const direction=(Number.isFinite(w.windDirection)?w.windDirection:220)*Math.PI/180;
  const swell=(.5+.5*Math.sin(view.t*1.41))*(.5+.5*Math.sin(view.t*.65+.36));
  const strength=Math.min(1.33,(calm+Math.max(0,gust-calm)*swell)/36);
  const turn=view.windAngle==null?direction:view.windAngle+wrap(direction-view.windAngle)*blend;
  view.windAngle=turn;
  const wind=u.wind.value;
  wind.set(-Math.sin(turn),Math.cos(turn),lerp(wind.z,strength,blend),lerp(wind.w,w.windowOpen===false?0:1,blend));
  const clouds=view.dome.material.uniforms.breeze;
  clouds.value=(clouds.value-dt*wind.x*(.00075+.0031*wind.z))%1;
  view.millSpeed=lerp(view.millSpeed||0,Math.min(3.45,wind.z*3.67),1-Math.exp(-dt*.846));
  view.room.mill.rotor.rotation.z-=view.millSpeed*dt;
  const drift=u.drift.value;
  const wet=rate(ground.wet,day.rain?.89:0),depth=rate(ground.snow,day.snow?.36:0,130);
  drift.set(lerp(drift.x,depth,blend),lerp(drift.y,rate(ground.shade,depth,130),blend),
    lerp(drift.z,rate(ground.roof,depth,130),blend),lerp(drift.w,rate(w.cloud,day.wet?81:16,100)*.01,blend));
  u.sun.value=sunlightLevel(u.sun.value,drift.w,view.t);
  const fall=u.fall.value;
  fall.set(clamp(.18+Math.sqrt(rain/17))*smooth(0,.08,rain),clamp(.18+Math.sqrt(snow/3.5))*smooth(0,.08,snow),
    lerp(fall.z,wet,blend),lerp(fall.w,rate(ground.drip,day.rain?.61:0),blend));
  u.fire.value=lerp(u.fire.value,w.fireLit===false||u.emitters.value[0].y<-.1?0:1,blend);
  view.mats.fire.visible=u.fire.value>.16;
  view.room.shell.smoke.visible=u.unfold.value>.886&&(u.fire.value>.04||fall.w>.05);
  slideWindows(view,w,dt);
  if(rain||snow)day.wet=true;
  if(rain)day.rain=true;
  if(snow)day.snow=true;
  view.snowDepth=drift.x;
  view.moisture=fall.z;
  view.snowFall=snow;
  u.uncovered.value=clamp(1-(view.t-(view.mats.movedAt??-120))/(snow>.03?35:84));
}

export class HomeView {
  constructor(scene,layout,view){
    this.view=view;
    this.scene=scene;
    this.group=new T.Group();
    this.group.name='Mallow cottage';
    this.group.visible=false;
    scene.add(this.group);
    this.mats=materials();this.sunlight=new Sunlight(this.mats);this.silvering=new Silvering();this.glass=[];
    this.silvering.cam.layers.enable(29);
    this.cutaway=new Cutaway(this.mats,this.group);
    this.traces=new RoomTraces(this.group,this.mats);
    this.detail=new WorldDetail();
    this.furniture=new Map();
    this.ray=new T.Raycaster();
    this.ground=new T.Plane(V(0,1,0),0);
    this.loftPlane=new T.Plane(V(0,1,0),0);
    this.deck=0;this.floorChoice=null;
    this.motes=air(this.mats);
    this.petals=petals(this.mats);
    this.dome=firmament(this.mats.china.uniforms);
    this.skyColor=new T.Color();
    this.group.add(this.motes,this.petals,this.dome);
    this.t=0;this.offset=V();this.scale=.174;
    this.free=false;
    this.marker=new T.Mesh(new T.RingGeometry(.47,.5,56),new T.MeshBasicMaterial({
      color:0xfff8ae,transparent:true,opacity:.91,depthTest:false,depthWrite:false,toneMapped:false}));
    this.marker.rotation.x=-Math.PI/2;this.marker.renderOrder=23;this.marker.visible=false;
    // A small arrow at the local front edge is especially useful for
    // bilaterally symmetrical objects such as seats and drinking bowls.
    const nose=new T.Shape();
    nose.moveTo(-.067,-.519);nose.lineTo(.067,-.519);
    nose.lineTo(0,-.604);nose.closePath();
    this.forward=new T.Mesh(new T.ShapeGeometry(nose),this.marker.material);
    this.forward.renderOrder=24;this.marker.add(this.forward);
    this.group.add(this.marker);
    const shade=new Craft(this.mats);
    shade.shadow(0,.02,1.43,1.21,.343,.006);
    shade.shadow(0,.019,.79,.78,.51,.008);
    this.shade=shade.group();
    this.group.add(this.shade);
    this.layout=layout;
  }
  // Pre-build only furniture that cannot be reused during a cross-house
  // handoff. Work in short slices and never hold a second full environment.
  async prefetch(layout){
    this.dropPrefetch();
    if(!layout||layout.kind===this.layout.kind)return;
    const gen=this.upcoming=new Map(),end=performance.now()+780;
    let slice=performance.now();
    for(const f of layout.items){
      if(gen!==this.upcoming||performance.now()>end)break;
      const style=f.type+':'+f.color+':'+!!f.on;
      if(this.furniture.get(f.id)?.userData.style===style)continue;
      const node=makeFurniture(this.mats,f);node.userData.style=style;gen.set(f.id,node);
      if(performance.now()-slice>=5){
        await new Promise(resolve=>setTimeout(resolve,8));slice=performance.now();
      }
    }
    this.releaseWarm=setTimeout(()=>this.dropPrefetch(),5400);
  }
  dropPrefetch(){
    clearTimeout(this.releaseWarm);
    if(this.upcoming)for(const node of this.upcoming.values())release(node);
    this.upcoming=null;
  }
  setLayout(layout){
    this.layout=layout;
    this.mounts=layout.items.filter(H.hanging);
    const u=this.mats.china.uniforms;
    u.dent.value.w=0;
    for(const mark of u.seatMarks.value)mark.w=0;
    const label=layout.floor+':'+layout.walls+':'+layout.kind+':'+(layout.plan?JSON.stringify(layout.plan):'');
    if(!layout.plan?.stairs){this.deck=0;this.floorChoice=null;}
    if(!this.room||this.theme!==label){
      const old=this.room;
      this.room=cottage(this.mats,layout,old);
      this.windowStates=null;
      u.slides.value.fill(0);
      this.beams=daylightAir(this.mats,!!this.room.loft);
      this.room.base.add(this.beams);
      if(old)release(old.base);
      this.group.add(this.room.base);
      this.theme=label;
    }
    for(const [id,g] of this.furniture)if(!layout.items.some(f=>f.id===id)){
      release(g);this.furniture.delete(id);
    }
    if(!this.crops){this.crops=new GrowingBeds(this.mats,layout);this.group.add(this.crops.root);}
    else this.crops.setLayout(layout);
    castShadows(this.mats,layout);this.sunlight.invalidate();
    this.fish=[];this.bubble=[];this.hammock=[];this.glass=[];this.clocks=[];this.tvs=[];
    for(const f of layout.items){
      let obj=this.furniture.get(f.id);
      const style=f.type+':'+f.color+':'+!!f.on;
      if(!obj||obj.userData.style!==style){
        if(obj)release(obj);
        const prepared=this.upcoming?.get(f.id);
        if(prepared?.userData.style===style){obj=prepared;this.upcoming.delete(f.id);}
        else obj=makeFurniture(this.mats,f);
        obj.userData.style=style;
        this.group.add(obj);this.furniture.set(f.id,obj);
      }
      for(const c of obj.children){
        if(c.userData.glass)this.glass.push(c);
        const tag=c.userData.effect;
        if(tag&&Array.isArray(this[tag]))this[tag].push(c);
      }
      this.position(f);
    }
    this.dropPrefetch();
  }
  position(f){
    const obj=this.furniture.get(f.id);
    if(!obj)return;
    obj.position.set(f.x,H.baseY(f)+(f.y||0),f.z);
    obj.userData.deck=H.deckOf(f);
    obj.rotation.set(0,f.q*Math.PI/2,0);
    supportPlanter(obj,this.mats,f);
    const rolling=H.catalog[f.type].use==='ball'||f.type==='fetchBall';
    if(rolling){
      obj.getObjectByName('rolling')?.quaternion.identity();
      if(!f.on)obj.position.y+=floorLift(this.layout,{x:f.x,z:f.z,y:obj.position.y,deck:H.deckOf(f)});
    }
    if(!rolling||f.on)obj.position.y+=H.relief(f.x,f.z);
  }
  refreshFloor(){
    castShadows(this.mats,this.layout);
    this.sunlight.invalidate();
  }
  select(f,ok=true){
    this.marker.visible=!!f;
    this.forward.visible=!!f;
    if(!f)return;
    this.marker.position.set(f.x,H.baseY(f)+H.relief(f.x,f.z)+(f.y||0)+.052,f.z);
    const b=H.catalog[f.type];
    if(H.hanging(f)){
      const a=f.q*Math.PI/2,offset=.065+b.d/2;
      this.marker.position.set(f.x+Math.sin(a)*offset,H.baseY(f)+(f.y||0)+(f.type==='shelf'?.883:b.h*.5),f.z+Math.cos(a)*offset);
      this.marker.rotation.set(0,a,0,'YXZ');
      this.marker.scale.set((b.w+.11)*1.29,(f.type==='shelf'?.48:b.h+.09)*1.29,1);
      this.marker.material.color.set(ok?'#b1f8bd':'#ff5a63');
      this.forward.visible=false;
      return;
    }
    this.marker.rotation.set(-Math.PI/2,f.q*Math.PI/2,0,'YXZ');
    this.marker.scale.set(b.w+.22,b.d+.22,1);
    this.marker.material.color.set(ok?'#ffefac':'#ed4354');
  }
  homePoint(x,y){
    if(!this.camera||!this.group.visible)return null;
    this.ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.camera);
    if(this.wallView){
      const item=this.wallView.item,ray=this.ray.ray;
      const origin=this.group.worldToLocal(ray.origin.clone());
      const axis=item.q%2?'x':'z';
      const t=(item[axis]-origin[axis])/ray.direction[axis];
      if(!Number.isFinite(t)||t<0||t>1024)return null;
      return {x:origin.x+t*ray.direction.x,y:origin.y+t*ray.direction.y-H.baseY(item),
        z:origin.z+t*ray.direction.z,deck:H.deckOf(item)};
    }
    if(this.deck&&(this.layout.plan?.stairs||this.building)){
      this.loftPlane.constant=this.ground.constant-H.blueprint.height*this.group.scale.y;
      const hit=this.ray.ray.intersectPlane(this.loftPlane,V());
      if(hit){
        const a=this.group.worldToLocal(hit);
        const pt={x:a.x,z:a.z,deck:1};
        if(this.placing||H.blueprint.surface(this.layout.plan,pt))return pt;
      }
    }
    const v=this.ray.ray.intersectPlane(this.ground,V());
    if(!v)return null;
    const p=this.group.worldToLocal(v);
    return terrainPoint(p,this.ray.ray.direction);
  }
  openRoof(x,y){
    if(!this.exterior||!this.group.visible||!this.camera)return false;
    this.ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.camera);
    const hit=this.ray.intersectObject(this.room.shell.group,true);
    if(!hit.some(t=>t.object.isMesh))return false;
    this.reset();
    return true;
  }
  bedAt(x,y){
    const a=this.fieldPoint(x,y);
    if(!a)return -1;
    return H.fields(this.layout).plots.findIndex(p=>Math.abs(a.x-p.x)<=p.w*.5&&Math.abs(a.z-p.z)<=p.d*.5);
  }
  fieldPoint(x,y){
    const p=this.homePoint(x,y);
    if(!p||p.deck)return;
    if(!H.relief)return p;
    for(let i=0;i<3;i++){
      const dy=H.relief(p.x,p.z);
      if(!Number.isFinite(dy))break;
      const ground=this.ground.clone();ground.constant-=dy*this.group.scale.y;
      const v=this.ray.ray.intersectPlane(ground,V());
      if(!v)break;
      const pos=this.group.worldToLocal(v);
      p.x=pos.x;p.z=pos.z;
    }
    return p;
  }
  marketAt(x,y){
    if(!this.camera||!this.group.visible||this.deck)return;
    this.ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.camera);
    const stall=this.room?.trees.find(t=>t.route&&t.obj.visible&&this.ray.intersectObject(t.obj,true)
      .some(h=>h.object.material!==this.mats.ink&&!this.cutaway.through(h.object,h.point)));
    return stall?.route;
  }
  plotAt(x,y){
    if(!this.camera||!this.group.visible||!this.crops)return -1;
    this.ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.camera);
    const pt=this.homePoint(x,y);
    if(!pt||pt.deck)return -1;
    return this.crops.plots.findIndex(p=>this.ray.intersectObject(p.g,true).length>0);
  }
  windowAt(x,y){return windowAt(this,x,y);}
  pick(x,y,touch=false){
    if(!this.camera||!this.group.visible)return;
    const viewed=this.deck?H.deckOf(this.homePoint(x,y)):0;
    this.ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.camera);
    let first=Infinity,chosen;
    for(const [id,g] of this.furniture){
      if(!g.visible||g.userData.deck&&this.deck===0||!g.userData.deck&&viewed)continue;
      const hit=this.ray.intersectObject(g,true).find(h=>h.object.visible&&h.object.material!==this.mats.ink&&
        !this.cutaway.through(h.object,h.point));
      if(hit&&hit.distance<first){first=hit.distance;chosen=id;}
    }
    const found=this.layout.items.find(i=>i.id===chosen);
    // In an overview a yarn ball can be only a few pixels wide. Give a
    // fingertip a little room over empty floor or rugs. Never steal a tap
    // on another object, or find a ball through a closed cabinet.
    if(touch&&(!found||H.catalog[found.type].category===5)){
      let limit=18,near;
      for(const f of this.layout.items){
        if(H.catalog[f.type].use!=='ball'||H.deckOf(f)!==viewed)continue;
        const obj=this.furniture.get(f.id);
        if(!obj?.visible)continue;
        const p=obj.getObjectByName('rolling').getWorldPosition(V()).project(this.camera);
        if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>=1)continue;
        const cx=(p.x+1)*innerWidth*.5,cy=(1-p.y)*innerHeight*.5,d=Math.hypot(cx-x,cy-y);
        if(d<limit&&this.pick(cx,cy)===f){limit=d;near=f;}
      }
      if(near)return near;
    }
    return found;
  }
  pin(){
    if(this.free)return true;
    if(!this.aim||!this.camera||!this.eye)return false;
    const {view,camera}=this;
    const outer=this.mats.china.uniforms.unfold.value;
    const wide=estateDistance(camera.aspect,camera.fov,this.yaw,this.pitch,0);
    const near=Math.max(1.65,1.16/camera.aspect);
    // Translate a room preset into the continuous zoom scale. Otherwise
    // a pinch from the cutaway starts at the following camera's distance.
    const zoom=.62+1.37*clamp(Math.log(this.range/near)/Math.log(wide/near));
    view.zoom=outer>.5?roofEnd:Math.min(roofStart,zoom);
    this.fixed={
      deck:this.deck||0,
      pivot:this.aim.clone(),distance:this.range,zoom:view.zoom,wide,
      yaw:this.yaw-(view.orbitYaw||0),pitch:this.pitch-(view.orbitPitch||0),
      near
    };
    this.offset.set(0,0,0);
    this.free=true;
    return true;
  }
  // A tracking shot may be only a paw's length from the stair rail.
  // Lift that camera into the room when changing floors. A player who
  // already panned to a spot keeps the same plan coordinates instead.
  browseFloor(deck){
    const B=H.blueprint;
    if(!this.layout.plan?.stairs||!this.camera||(deck!==0&&deck!==1))return false;
    const free=this.free;
    if(!this.pin())return false;
    const f=this.fixed,at=f.pivot.add(this.offset);
    this.offset.set(0,0,0);
    this.floorChoice=this.deck=f.deck=deck;
    f.subject=null;f.locked=true;
    const automatic=!free||f.rooftop||this.view.zoom>roofStart||!B.validPoint(at);
    if(automatic){
      const stairs=this.layout.plan.stairs;
      at.set(clamp(stairs.x*.32,-2.6,2.6),B.height*deck+.45,clamp(stairs.z*.35-1.08,-4.45,-1.7));
      f.yaw=stairs.x<0?-.19:.19;f.pitch=.827;
      f.rooftop=false;
      this.view.orbitPitch=this.view.orbitYaw=0;
      this.frameFloor();
    }else{
      at.y=deck*B.height+.45;
    }
    return true;
  }
  frameFloor(){
    const f=this.fixed,{aspect,fov}=this.camera;
    const half=Math.tan(fov*Math.PI/360);
    // Fit a landing, a seating area and a little of the floor below.
    const width=clamp(9.1+6.6*(aspect-.46),9.1,19.5);
    f.distance=Math.max(width/aspect,10.8)/(2*half);
    f.near=Math.max(1.65,1.16/aspect);
    f.wide=estateDistance(aspect,fov,f.yaw,f.pitch,0);
    f.zoom=this.view.zoom=Math.min(roofStart,.62+1.37*clamp(Math.log(f.distance/f.near)/Math.log(f.wide/f.near)));
    f.floorAspect=aspect;
  }
  // Two repeatable photographs, independent of the actor and of the
  // previous pan. The same lens can be reused next season, or nudged
  // afterwards. Never move the animal to the roof to create the shot.
  postcard(rooftop=false){
    if(!this.pin()||!this.camera||!this.room)return false;
    const {camera,view}=this,aspect=camera.aspect;
    const half=Math.tan(camera.fov*Math.PI/360);
    const loft=this.room.loft?3:0;
    const wide=estateDistance(aspect,camera.fov,-.23,.34,1);
    const distance=rooftop?Math.max(19,Math.min(30,3.4/(aspect*half))):
      5.8+Math.max(11.76/aspect,8.12+loft*.45)/half;
    const yaw=rooftop?-.055:-.23,pitch=rooftop?-.044:.274;
    view.zoom=2.3;view.orbitYaw=view.orbitPitch=0;
    this.fixed={pivot:rooftop?V(-.33,7.51+loft,-1.09):V(0,1.96+loft*.42,1.42),locked:true,rooftop,
      pitch,yaw,distance,zoom:2.3,deck:this.deck,wide:Math.max(distance,wide),near:1.65};
    this.offset.set(0,0,0);
    return true;
  }
  pan(dx,dy){
    if(!this.pin())return false;
    const amount=this.range*2*Math.tan(this.camera.fov*Math.PI/360)/innerHeight;
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
    this.fixed.subject=null;this.fixed.floorAspect=null;
    const p=this.fixed.pivot;
    dy/=Math.max(.36,Math.sin(this.pitch));
    this.offset.x=clamp(this.offset.x-(dx*c+dy*s)*amount,H.bounds.l-p.x,H.bounds.r-p.x);
    this.offset.z=clamp(this.offset.z-(-dx*s+dy*c)*amount,H.bounds.b-p.z,H.bounds.f+4.1-p.z);
    return true;
  }
  // Resolve the centre of the *intended* frame on release, not a frame
  // left behind by camera damping. Ray tests run once per gesture. Moving
  // the pivot along this line and changing range together preserves the eye.
  lockPivot(){
    if(!this.free||!this.camera||!this.group.visible)return false;
    const f=this.fixed,zoom=this.view.zoom||1;
    const aim=V();
    const {yaw,pitch,distance}=freeShot(this.camera,this.view,f,aim,this.room?.loft?3:0);
    const dir=V(-Math.cos(pitch)*Math.sin(yaw),-Math.sin(pitch),-Math.cos(pitch)*Math.cos(yaw));
    const origin=aim.add(this.offset).addScaledVector(dir,-distance);
    const groundY=(this.deck||0)*3;
    const floorD=(groundY-origin.y)/dir.y;
    const floor=origin.clone().addScaledVector(dir,floorD);
    const valid=p=>p.x>=H.bounds.l-.25&&p.x<=H.bounds.r+.25&&p.z>=H.bounds.b-.25&&p.z<=H.bounds.f+4.3;
    let anchored=null;
    let best=floorD>0&&valid(floor)?floorD:Infinity;
    this.group.updateWorldMatrix(true,false);
    const ray=this.ray;
    ray.set(this.group.localToWorld(origin.clone()),dir);
    const items=[...this.furniture.values(),...(this.room?.trees||[]).map(t=>t.obj)];
    if(this.exterior&&this.room?.shell?.group)items.push(this.room.shell.group);
    for(const obj of items){
      if(!obj?.visible)continue;
      obj.updateWorldMatrix(false,true);
      for(const hit of ray.intersectObject(obj,true)){
        const d=hit.distance*this.scale;
        if(d>=best||d<1.25||!hit.object.isMesh||hit.object.material===this.mats.ink||
           hit.object.material?.opacity<.63||hit.object.material?.depthWrite===false)continue;
        let visible=true;
        for(let n=hit.object;n&&n!==this.group;n=n.parent)if(!n.visible){visible=false;break;}
        if(!visible||this.cutaway?.through(hit.object,hit.point))continue;
        const p=origin.clone().addScaledVector(dir,d);
        if(valid(p)&&p.y>=groundY-.04){best=d;anchored=obj;}
        break;
      }
    }
    if(!Number.isFinite(best)||best<1.25||best>f.wide*1.15)return false;
    f.floorAspect=null;
    f.pivot.copy(origin).addScaledVector(dir,best);
    f.distance=best;f.zoom=zoom;f.pitch=pitch-(this.view.orbitPitch||0);f.locked=true;f.subject=anchored;
    this.offset.set(0,0,0);
    return true;
  }
  reset(){
    this.free=false;this.fixed=null;this.floorChoice=null;
    this.view.orbitYaw=this.view.orbitPitch=0;
    this.view.zoom=1;this.offset.set(0,0,0);
  }
  hide(){
    if(this.hiddenResident){this.hiddenResident.visible=true;this.hiddenResident=null;}
    this.detail.finish(true);
    if(this.group.visible)this.traces.reset();
    this.group.visible=false;this.eye=null;
    if(this.camera&&this.previousFar){
      this.camera.far=this.previousFar;this.camera.near=this.previousNear;this.camera.updateProjectionMatrix();
      this.previousFar=0;
    }
  }
  update(camera,actor,walk,dt,settings){
    const tour=this.homecoming;
    if(tour)settings={...settings,edit:false,focus:false,cinema:false,story:null,subject:null,perch:null};
    const {edit,playing,weather,perch}=settings;
    const focus=this.free&&!edit?false:settings.focus;
    const observed=settings.subject?.walk?.at||walk.at;
    const care=settings.care&&(settings.care.preview?.item||this.layout.items.find(item=>item.id===settings.care.item));
    this.deck=(this.room.loft||(edit&&this.building))&&!settings.tend&&!settings.angling?
      (care?H.deckOf(care):this.floorChoice??(this.free?this.fixed.deck:H.deckOf(observed))):0;
    if(this.hiddenResident){this.hiddenResident.visible=true;this.hiddenResident=null;}
    if(this.room.loft&&this.deck===0&&walk.at.deck&&!walk.at.stair&&!settings.solidView&&actor.rig.root?.visible){
      this.hiddenResident=actor.rig.root;this.hiddenResident.visible=false;
    }
    const centerBed=settings.tend?.field?.editor?.focus||settings.tend?.field?.bed||gardenArea(this.layout,settings.tend?.slot);
    this.camera=camera;
    this.t+=dt;
    const root=this.group,t=this.t,view=this.view;
    let dims=actor.avatar.dimensions();
    // With the wide gardening lens, a cat on the far verge can be only
    // twenty pixels across. Ease into miniature portrait proportions once
    // it sits down, preserving the same world-space paw anchor, field
    // projection and picking plane. Never apply this to a route or a seat.
    const garden=settings.tend;
    const posing=garden&&garden.home?.farmFriend?.watching===centerBed&&!garden.field?.editor&&
      !walk.moving&&!walk.perch&&!walk.at.deck&&!settings.together?.members?.length;
    if(posing||this.gardenPortrait){
      const userSpace=posing&&garden.home.farmFriend.portraitSpace;
      const gain=userSpace?Math.max(0,Math.min(.54,userSpace/dims.radius-1)):0;
      this.gardenPortrait=lerp(this.gardenPortrait||0,gain,1-Math.exp(-dt*(gain?3.9:12)));
      if(this.gardenPortrait<.001&&!gain)this.gardenPortrait=0;
      if(this.gardenPortrait&&!walk.perch){
        const k=1+this.gardenPortrait;
        dims={...dims,meter:dims.meter*k,radius:dims.radius*k,height:dims.height*k};
      }
    }
    const m=this.scale=dims.meter;
    let at=tour?.stagePet||walk.at;
    const u=this.mats.china.uniforms,fabric=u.sag;
    fabric.value=0;
    const step=walk.sequence?.[0];
    const landed=!walk.moving||['turn','arrive'].includes(step?.mode)||step?.landed;
    for(const cot of this.hammock){
      const occupied=!edit&&perch===cot.parent.userData.item&&walk.at.y>.17&&
        landed;
      // A single damped settling motion, with no sustained drive.
      const goal=occupied?(actor.rig.S.dog?.044:.034):0;
      let load=cot.userData.load||0,v=cot.userData.velocity||0;
      const n=Math.max(1,Math.ceil(dt/.016)),h=dt/n;
      for(let k=0;k<n;k++){
        v+=((goal-load)*120-v*13)*h;
        load+=v*h;
      }
      if(Math.abs(goal-load)+Math.abs(v)<.00022){load=goal;v=0;}
      cot.userData.load=load;cot.userData.velocity=v;
      fabric.value=Math.max(0,load);
      if(occupied)at={...walk.at,y:walk.at.y-fabric.value};
    }
    const seat=perch&&this.layout.items.find(f=>f.id===perch);
    const dent=cushion(u.dent.value,dt,actor,walk,!edit&&seat);
    const guests=this.company?.others||settings.companions||[];
    if(this.room.loft&&this.deck===0&&!settings.solidView)for(const m of guests){
      if(m.walk?.at.deck&&!m.walk.at.stair&&m.node){
        m.node.visible=false;
        if(m.shadow)m.shadow.visible=false;
      }
    }
    for(let i=0;i<u.seatMarks.value.length;i++){
      const peer=guests[i],w=peer?.walk;
      const support=!edit&&peer?.node?.visible&&w?.perch;
      const delta=cushion(u.seatMarks.value[i],dt,peer?.actor,w,support);
      if(!support)continue;
      const y=w.at.y+floorLift(this.layout,w.at,support)+this.crops.bridgeLift(w.at,support)-delta;
      peer.node.position.y=y;
      if(peer.shadow)peer.shadow.position.y=y+.002;
    }
    // The walking graph stays planar. Only the presentation height follows
    // pile, paving stones and the compressed upholstery at each landing.
    const correction=floorLift(this.layout,at,seat)+this.crops.bridgeLift(at,seat);
    if(dent||correction!==0)at={...at,y:at.y+correction-dent};
    root.visible=true;
    root.scale.setScalar(1/m);
    root.position.set(-at.x/m,-at.y/m,-at.z/m);
    this.ground.constant=-root.position.y;
    if(!this.previousFar){
      this.previousFar=camera.far;this.previousNear=camera.near;
    }
    const sky=weather&&typeof weather==='object'?weather:settings.config?outsideLight(settings.config,weather):weather;
    const day=this.day=lighting(this.eye?this.day:null,sky,settings.hour??sky?.hour,dt,settings.lapse);
    this.dome.material.uniforms.air.value.set(day.dark,day.tint,day.damp,day.clear);
    u.home.value.set(at.x,at.y,at.z);
    u.meter.value=m;u.sky.value.lerp(skyLight(this.skyColor,day),day.blend);
    u.time.value=t;u.sun.value=day.sun;
    u.season.value=sky?.foliage??{spring:0,summer:1,autumn:2,winter:3}[sky?.season]??0;
    u.coast.value=Number(this.room.kind==='dog');
    this.conserve=!!settings.conserve&&settings.quality!=='battery';
    this.requestedQuality=settings.quality==='battery'?0:settings.quality==='ultra'?3:settings.quality==='fine'?2:1;
    this.hot=(settings.config?.thermal||0)>=3;
    // A transient miss on a 90 Hz screen must not disable every light,
    // reflection and fine detail as if the player had selected battery mode.
    u.quality.value=this.conserve?Math.max(0,this.requestedQuality-(this.hot?2:1)):this.requestedQuality;
    this.placing=!!edit;
    this.editing=!!(edit||focus);
    environment(this,settings,day,dt);
    const {night,wet,dusk:evening}=day;
    this.warmth=0;
    u.climate.value.set(day.key,day.height,day.rainMix,day.snowMix);
    const feet=u.feet.value;
    for(let i=0;i<4;i++){
      const foot=actor.rig.legs[i].foot.getWorldPosition(feet[i]);
      foot.multiplyScalar(m).add(u.home.value);
    }
    const trunk=actor.rig.torso.getWorldPosition(u.trunk.value).multiplyScalar(m);
    const cheek=actor.rig.head.getWorldPosition(u.cheek.value).multiplyScalar(m);
    const heading=Math.atan2(cheek.x-trunk.x,cheek.z-trunk.z);
    u.contact.value.set(dims.radius/.285,heading,actor.carried?1:actor.stroll?.air||0);
    const bodies=u.bodies.value;
    let used=0;
    const cast=(body,head,size,pet)=>{
      const style=pet.rig.S.coat;
      for(const [i,center] of [body,head].entries()){
        const id=used++;
        bodies[id].set(center.x+at.x,center.y+at.y,center.z+at.z,size*(i?.802:.654));
        u.coats.value[id].setHex(parseInt(style?.[i?2:1]||'b29176',16));
      }
    };
    if(!edit&&!this.hiddenResident)cast(trunk,cheek,dims.radius,actor);
    for(const guest of guests){
      if(!guest.node?.visible||used>=6||edit)continue;
      const peer=guest.actor.rig;
      cast(peer.torso.getWorldPosition(V()).multiplyScalar(m),peer.head.getWorldPosition(V()).multiplyScalar(m),
        guest.actor.avatar.dimensions().radius,guest.actor);
    }
    u.visitors.value=used;
    for(let i=used;i<bodies.length;i++)bodies[i].y=-200;
    for(const light of u.emitters.value){
      const d=u.home.value.distanceTo(light);
      this.warmth=Math.max(this.warmth,Math.max(0,1-d*.45)*(1+.041*Math.sin(t*6.128))*(light===u.emitters.value[0]?u.fire.value:1));
    }
    this.aperture=edit||focus||settings.tend?0:settings.observing?1.21:walk.moving?.69:.93;
    const lift=actor.stroll?.air||0;
    const reach=clamp((.49-cheek.y)*3.4)*.27;
    const size=dims.radius/.285;
    this.shade.position.set(at.x+lerp(trunk.x,cheek.x,reach),at.y+.002,at.z+lerp(trunk.z,cheek.z,reach));
    this.shade.visible=lift<.08&&!actor.carried&&!seat&&!this.hiddenResident;
    this.shade.rotation.y=heading;
    this.shade.scale.set(.785*size,1,(1.08+reach*.46)*size);
    const backdrop=night?'night':wet?'wet':evening?'dusk':'day';
    if(document.body.dataset.sky!==backdrop)document.body.dataset.sky=backdrop;
    this.motes.visible=(night||wet||evening)&&!edit;
    if(this.motes.visible){
      const rate=Math.max(.13,u.fall.value.x,u.fall.value.y);
      this.motes.geometry.setDrawRange(0,wet?Math.floor((u.quality.value===0?772:2220)*rate):night?64:27);
    }
    this.crops.update(t);
    const minute=Math.floor((sky?.hour??settings.hour??12)*60)%1440;
    for(const panel of this.clocks||[]){
      const data=panel.userData;
      if(data.minute===minute)continue;
      data.minute=minute;
      const attr=panel.children[0].geometry.attributes.color;
      const digits=[Math.floor(minute/600),Math.floor(minute/60)%10,Math.floor(minute%60/10),minute%10];
      const mask=[63,6,91,79,102,109,125,7,127,111];
      data.spans.forEach(([start,end],i)=>{
        const lit=mask[digits[Math.floor(i/7)]]&(1<<(i%7));
        for(let j=start;j<end;j+=3)attr.setXYZ(j/3,lit?2.3:.038,lit?1.63:.07,lit?.53:.073);
      });
      attr.needsUpdate=true;
    }
    for(const bird of this.tvs){
      const phase=t*.822,x=.474*Math.sin(phase);
      bird.position.x=x;
      bird.scale.x=Math.cos(phase)>0?1:-1;
      bird.position.y=.351+.041*x+.214*Math.sin(phase*2)**6+.052*Math.abs(Math.sin(phase*6));
      bird.rotation.z=.106*Math.sin(phase*6);
    }
    for(const c of this.fish){
      const a=t*.961+c.userData.home.x*4.7;
      c.position.x=.338*Math.sin(a);c.position.y=c.userData.home.y+.048*Math.cos(2.18*a);
      c.position.z=c.userData.home.z+.051*Math.cos(a);
      c.rotation.y=Math.atan2(.15*Math.sin(a),Math.cos(a))+.09*Math.sin(t*12);
      c.rotation.z=.147*Math.sin(t*2.11+c.userData.home.x);
    }
    for(const c of this.bubble){
      const phase=((c.userData.home.y-.54)*1.855+t*.423)%1;
      c.position.y=.55+phase*.53;c.position.x=c.userData.home.x+.03*Math.sin(phase*10.);
      c.scale.setScalar(.29+.84*Math.sin(phase*Math.PI));
    }
    // Keep the animal at its native origin. Translate the world underneath
    // it, so all the existing paw, blanket and contact solvers still work.
    const origin=V(at.x,at.y,at.z);
    const target=origin.clone().add(V(0,dims.height*(actor.mods.sleeping?.32:.506),0));
    const eye=V();
    const ratio=camera.aspect;
    const half=Math.tan(camera.fov*Math.PI/360);
    const move=walk.moving;
    let distance,azimuth,elevation,unfold=0,panorama=0;
    const subject=settings.subject;
    const followGuest=subject&&!this.free&&!edit&&!focus&&!care&&!settings.tend&&!settings.fetch&&!playing;
    if(tour){
      ({distance,azimuth,elevation,unfold}=tour.shot(camera,target));
      panorama=1;this.aperture=0;
    }else if(settings.lapse){
      target.set(0,1.5,.8);
      distance=Math.max(18/ratio,16)/(2*half);azimuth=.39;elevation=.53;
      unfold=1;this.aperture=.55;
    }else if(focus===true&&!edit&&!settings.angling&&!settings.tend&&!care&&!settings.fetch&&!settings.aimThrow){
      azimuth=(view.orbitYaw||0)-.175;elevation=clamp(facadePitch+(view.orbitPitch||0),.221,1.28);
      const loft=this.room.loft?3:0;
      target.set(0,houseY(loft),houseZ);
      distance=houseDistance(ratio,camera.fov,azimuth,elevation,loft)*clamp(view.zoom||1,.71,1.35);
      unfold=panorama=1;this.aperture=0;
    }else if(settings.aimThrow){
      const a=settings.aimThrow;
      target.copy(a.target);distance=a.distance;azimuth=a.yaw;elevation=a.pitch;this.aperture=.56;
    }else if(settings.angling){
      const a=settings.angling;
      target.copy(a.target);distance=a.distance;azimuth=a.yaw;elevation=a.pitch;this.aperture=.45;
    }else if(settings.tend){
      // A single modal surface owns every contact. Reserve only the tool
      // rail and the safe area, never an entire second half of the screen.
      const pad=settings.tend.field?.inset||{l:14,r:14,t:68,b:108};
      const w=innerWidth,h=innerHeight;
      const width=Math.max(.45,1-(pad.l+pad.r)/w),height=Math.max(.35,1-(pad.t+pad.b)/h);
      azimuth=0;elevation=settings.tend.field?.editor?1.32:1.093;
      const fieldW=Math.max(4.6,centerBed.w+(ratio<.8?1.41:.97)),fieldD=Math.max(3.25,centerBed.d+.83);
      distance=Math.max(fieldW/(width*ratio),fieldD*Math.sin(elevation)/height)/(half*2)+fieldD*.215;
      const vertical=(pad.b-pad.t)/h*distance*half;
      target.set(centerBed.x+(pad.r-pad.l)/w*distance*half*ratio,
        .35+(H.relief?.(centerBed.x,centerBed.z)||0)-vertical*Math.cos(elevation),centerBed.z+vertical*Math.sin(elevation));
    }else if(care){
      const floral=['flowerpot','vase','starVase'].includes(care.type);
      target.set(care.x,H.baseY(care)+(care.y||0)+(floral?.427:.185),care.z);
      azimuth=care.q*Math.PI/2+.267;elevation=floral?.415:.76;
      distance=Math.max(1.68,1.74/ratio)/(half*2);
      if(floral||settings.care.preview){
        // House.frameBook centres the lens over the uncovered part of the
        // canvas. Fit the actual object to that rectangle only once.
        const sheet=settings.care.sheet,wide=ratio>=1.18,w=innerWidth,h=innerHeight;
        const x=wide?Math.max(1,w-sheet.offsetWidth-14):w,y=wide?h:Math.max(1,h-sheet.offsetHeight);
        const k=Math.min(1,wide?x/h*1.09:y/w*.99,wide?1:y/h*1.94);
        const spec=H.catalog[care.type],width=floral?.99:spec.w+.58,
          height=floral?1.22:spec.h+.93*spec.d+.34;
        distance=Math.max(1.24,width*k*h/x,height*k*h/y)/(2*half);
      }
      this.aperture=.45;
    }else if(edit&&this.wallView){
      ({distance,azimuth,elevation}=wallFrame(this.wallView,camera,target));
    }else if(edit){
      const zone=focus;
      const off=this.editShift||{x:0,z:0,zoom:1};
      const full=this.choosingWall||this.building&&zone.id==='living';
      const width=full?(ratio>1.25?29:19.8):zone.id==='garden'?17.9:zone.w+1.1;
      distance=Math.max(width/ratio,(this.choosingWall?11.2:zone.d)*1.6+1.3)*off.zoom/(2*half);
      target.set(zone.x+off.x,.17+this.deck*H.blueprint.height,zone.z+off.z+(ratio>1.25?-.12:full?.225:.26)*distance*half);
      if(ratio>1.25)target.x+=distance*half*.4*ratio;
      azimuth=0;elevation=1.203;
    }else if(this.free&&!playing&&!settings.fetch){
      const pin=this.fixed;
      if(pin.floorAspect!=null){
        if(view.zoom!==pin.zoom||view.orbitYaw||view.orbitPitch)pin.floorAspect=null;
        else if(pin.floorAspect!==ratio)this.frameFloor();
      }
      const zoom=clamp(view.zoom||1,.62,2.3);
      ({yaw:azimuth,pitch:elevation,distance}=freeShot(camera,view,pin,target,this.room.loft?3:0));
      target.add(this.offset);
      panorama=smooth(13,Math.max(32,pin.wide*.68),distance);
      unfold=closedRoof(zoom,1.765,u.unfold.value);
      this.editing=panorama>.25;
      this.aperture=pin.rooftop?0:.72*(1.-panorama);
    }else if(followGuest&&!playing&&!settings.fetch){
      const point=subject.walk.at;
      const height=subject.actor.avatar.dimensions().height;
      target.set(point.x,point.y+height*(subject.actor.mods.sleeping?.32:.49),point.z);
      const zoom=view.zoom||1;
      azimuth=(view.orbitYaw||0)+.065;
      elevation=clamp((view.orbitPitch||0)+.41,.12,1.296);
      distance=Math.max(1.62,1.28/ratio)/(2*half)*zoom*(subject.walk.moving?1.38:1.05);
      this.aperture=subject.walk.moving?.66:.91;
    }else if(playing){
      // Keep both the paws and the full return path in frame. Match the
      // room's orbit interpolation so a pass never cuts to another scene.
      azimuth=walk.heading+.623;elevation=.548;
      distance=Math.max(1.72,1.46/ratio)/(2*half);
      target.set(at.x+.162*Math.sin(walk.heading)+.33*(playing.x-at.x),H.baseY(at)+.288,
        at.z+.162*Math.cos(walk.heading)+.33*(playing.z-at.z));
    }else{
      const glance=actor.lastPose?.closeUp||0;
      const base=Math.max(1.68,1.083/Math.max(.3,ratio));
      distance=base/(half*2)*(view.zoom||1)*(1-glance*.27);
      if(move&&!settings.fetch)distance*=1.57;
      else if(actor.mods.sleeping&&!focus){
        // Side sleepers tuck their head well beyond the root, especially
        // on a sideways sofa. Center between cheek and hips, not the floor.
        const anchor=actor.avatar.anchor('head').lerp(actor.avatar.anchor('rump'),.37);
        target.x+=clamp(anchor.x*m,-.29,.29);
        target.z+=clamp(anchor.z*m,-.29,.29);
        distance*=ratio<.59?1.17:1.06;
      }else if(settings.observing)distance*=.96;
      if(focus){
        const entry=typeof focus==='object'?focus:H.roomAt(at.x,at.z);
        target.set(entry.x,.16+this.deck*H.blueprint.height,entry.z+.38);
        // A narrow screen should see the garden, not a distant speck.
        // Panning reveals its far edges.
        const span=entry.id==='garden'?Math.min(13.6,8.15+ratio*3.2):entry.w+1.85;
        distance=Math.max(span/ratio,entry.d*1.2)/(2*half)*clamp(view.zoom||1,.55,1.5);
      }
      const supper=actor.habitatGesture?.id==='supper'||actor.habitatGesture?.use==='supper';
      if(supper&&!focus){
        target.x+=Math.sin(walk.heading)*.183;
        target.z+=Math.cos(walk.heading)*.183;
        target.y=Math.max(.133,target.y-.043);
        distance*=ratio<.64?1.185:1.096;
      }
      const pair=!settings.manualFocus&&!this.free&&settings.together;
      const reunion=pair&&!supper&&!focus&&!settings.story&&this.offset.lengthSq()<.004&&
          Math.abs((view.zoom||1)-1)<.012&&Math.abs(view.orbitYaw||0)<.012&&Math.abs(view.orbitPitch||0)<.012;
      this.groupTime=reunion?(this.groupTime||0)+dt:0;
      if(settings.fetch&&!focus){
        const {anchor,radius}=settings.fetch;
        target.set(anchor.x,Math.max(.241,anchor.y||.28),anchor.z);
        distance=Math.max(distance,(radius*1.184/(half*Math.min(ratio,1))+.36)*(view.zoom||1));
      }else if(reunion){
        const weight=smooth(.18,.97,this.groupTime);
        const center=V(pair.anchor.x,Math.max(.261,pair.anchor.y||0),pair.anchor.z);
        const interest=settings.sharedTarget;
        if(interest&&Math.hypot(interest.x-center.x,interest.z-center.z)<2.7){
          center.x=lerp(center.x,interest.x,.26);center.z=lerp(center.z,interest.z,.26);
          center.y+=.12;
        }
        target.lerp(center,weight);
        // Allow two full silhouettes and the travelling ball on narrow
        // displays. A ceiling relative to a single standing pet clips tails
        // when the runner slows and the single-pet camera moves back in.
        const fit=pair.radius*1.129/(half*Math.min(ratio,1))+.42;
        distance=lerp(distance,Math.max(distance,pair.playing?fit:Math.min(distance*2.51,fit)),weight);
      }
      target.add(this.offset);
      target.x=clamp(target.x,H.bounds.l+.12,H.bounds.r-.12);target.z=clamp(target.z,H.bounds.b+.12,H.bounds.f-.12);
      azimuth=(view.orbitYaw||0)+(focus?-.185:.092);
      elevation=clamp((focus?.99:move?.58:.294)+(view.orbitPitch||0),.12,1.296);
      if(settings.fetch&&!focus&&!view.orbitYaw&&!view.orbitPitch){
        azimuth+=settings.fetch.orbit||0;
        elevation=clamp(elevation+(settings.fetch.rise||0),.12,1.296);
      }
      if(supper&&!focus)elevation=clamp(elevation+.134,.32,1.23);
      const hello=settings.welcome;
      if(hello&&!hello.handedOff){
        if(focus||supper||settings.manualFocus||settings.cinema||settings.story||view.orbitYaw||view.orbitPitch||
            Math.abs((view.zoom||1)-1)>.006||this.offset.lengthSq()>.004)hello.handedOff=true;
        else{
          const to=hello.point,span=H.gap(at,to),intro=smooth(.06,1.07,settings.age-hello.start);
          const k=smooth(.4,2.9,span)*intro;
          const lead=Math.min(1.46,span*.4)*k/Math.max(span,.01);
          target.x+=(to.x-at.x)*lead;target.z+=(to.z-at.z)*lead;
          distance=Math.max(distance,Math.max(1.68,1.083/ratio)*(1+1.29*k)/(2*half));
          elevation=lerp(elevation,.54,k);azimuth=lerp(azimuth,.21,k);
        }
      }
      if(perch&&!move&&!focus){
        // Show the face as well as the seat when furniture faces sideways.
        const place=this.layout.items.find(f=>f.id===perch);
        if(place){
          azimuth+=wrap(place.q*Math.PI/2)*.79;
          distance*=place.type==='hammock'?1.16:1.07;
        }
        elevation=Math.max(.31,elevation);
      }
      if(settings.cinema&&!focus&&!settings.story&&!settings.lenses&&
          !view.orbitYaw&&!view.orbitPitch&&Math.abs((view.zoom||1)-1)<.003){
        const arc=t*.133,rest=actor.mods.sleeping;
        if(settings.fetch){
          // Keep room ahead of the chase. Never replace the aiming camera.
          elevation=clamp(elevation+.05,.31,.9);azimuth+=Math.sin(.32*t)*.19;
        }else if(pair?.members?.length>1){
          const a=pair.members[0],b=pair.members[1];
          const line=Math.atan2(a.x-b.x,a.z-b.z),side=Math.cos(line)>.0?-1:1;
          // Hold the same side through a nose touch even if they cross.
          this.cinemaPair??=side;
          azimuth=line+this.cinemaPair*Math.PI*.5+Math.sin(.24*t)*.11;
          if(Math.abs(wrap(azimuth-this.yaw))>1.94){azimuth+=Math.PI;this.cinemaPair*=-1;}
          elevation=.238+.056*Math.cos(.19*t);
          distance*=1.025+.047*Math.sin(.31*t);
        }else if(move){
          this.cinemaPair=null;
          const dir=walk.heading;
          target.x+=.43*Math.sin(dir);target.z+=.43*Math.cos(dir);
          const side=Math.sin(this.yaw-dir)>0?1:-1;
          azimuth=dir+side*1.32;
          elevation=.362;distance*=1.07;
        }else{
          this.cinemaPair=null;
          const nearDusk=(weather?.hour||0)-(weather?.sunset??19.5);
          const sunset=smooth(-2.6,-1.78,nearDusk)*(1-smooth(-.58,.39,nearDusk));
          const widen=sunset*(.5+.5*Math.cos(arc))**2;
          azimuth+=Math.sin(arc)*(rest?.17:.34);
          elevation+=.082+.067*Math.cos(arc*.69)+widen*.12;
          distance*=1.+.056*Math.cos(arc*.84)+.52*widen;
        }
      }
    }
    // Small pinches always track the chosen animal. Pulling to the wide
    // end reveals the house, without changing the underlying follow state.
    // Keep game, album, flight and furniture lenses independent.
    if(!settings.lapse&&!settings.aimThrow&&!settings.angling&&!settings.tend&&!care&&!edit&&
       !this.free&&focus!==true&&!playing&&!settings.fetch&&!settings.lenses){
      const zoom=view.zoom||1;
      if(!focus&&zoom>1.18){
        const widening=smooth(1.18,1.84,zoom);
        distance*=1+widening*1.62;
        elevation=lerp(elevation,clamp(.78+(view.orbitPitch||0),.3,1.33),widening);
      }
      panorama=settings.manualFocus&&!focus?0:smooth(focus?1.26:1.73,focus?roofEnd:2.12,zoom);
      if(panorama>0){
        unfold=closedRoof(zoom,focus?1.71:1.987,u.unfold.value);
        const yaw=(view.orbitYaw||0)-.175;
        azimuth+=wrap(yaw-azimuth)*panorama;
        ({pitch:elevation,distance}=facade(camera,view,this.room.loft?3:0,target,azimuth,elevation,distance,panorama,zoom));
        this.aperture*=1.-panorama;
        this.editing=panorama>.12||this.editing;
      }
    }
    if(!settings.manualFocus&&!settings.aimThrow&&!settings.lapse&&!followGuest&&!settings.angling&&!this.free&&!edit&&!focus&&!settings.tend&&!care&&!settings.fetch&&!walk.moving&&!playing&&panorama===0){
      const shot=this.traces.shot(settings.story,actor,walk,view,target,distance,azimuth,elevation);
      if(shot)({distance,azimuth,elevation}=shot);
      if(['vanity','reflection'].includes(settings.story?.id)){
        const mirror=this.layout.items.find(f=>f.type==='mirror'&&Math.hypot(f.x-at.x,f.z-at.z)<1.45);
        if(mirror){
          // Over one shoulder: face, reflected eyes and brass frame are
          // visible at the same time. A drag still orbits the shot.
          target.x+=(mirror.x-at.x)*.44;target.z+=(mirror.z-at.z)*.44;target.y+=.178;
          azimuth=mirror.q*Math.PI/2+.235+(view.orbitYaw||0);
          elevation=clamp(.302+(view.orbitPitch||0),.076,1.14);
          distance=Math.max(1.78,1.32/ratio)/(2*half)*(view.zoom||1);
          this.aperture=.28;
        }
      }
    }
    // The trail uses the same damped eye as normal play. Rise behind the
    // welcome, lead a moving pet by half a step and include the destination
    // when it stops. No edits to user zoom or to the animal's world pose.
    if(settings.trail&&!this.free&&!tour&&!edit&&!settings.tend&&!settings.angling&&!settings.lenses){
      const {near,lift,leave=0}=settings.trail,k=smooth(0,1,lift),mix=smooth(0,1,leave);
      const lead=move?.16:0;
      const dx=near?clamp(near.x-at.x,-2,2)*.38:Math.sin(walk.heading)*lead;
      const dz=near?clamp(near.z-at.z,-2,2)*.38:Math.cos(walk.heading)*lead;
      target.lerp(V(at.x+dx,at.y+.31,at.z+dz),1-mix);
      // Keep both the footpath and a full plot in the shot at waypoints.
      distance=lerp(lerp(11.2,Math.max(15.65,6.5/(2*half*ratio)),k),distance,mix);
      azimuth=-.18+mix*wrap(azimuth+.18);
      elevation=lerp(lerp(.81,.964,k),elevation,mix);
      unfold=panorama=0;
      this.aperture=.54;
    }
    const blend=settings.tend?.field?.editor?.drag?1:settings.tend?.brush&&this.eye?0:this.eye&&!tour&&!settings.aimThrow?.firstPerson?1-Math.exp(-Math.min(.09,dt)*(settings.tend?10:edit?9:5.8)):1;
    const turn=wrap(azimuth-(this.yaw||0))*blend;
    this.yaw=(this.yaw||0)+(settings.cinema&&!settings.lapse&&!settings.tend?clamp(turn,-dt*.69,dt*.69):turn);
    this.pitch=lerp(this.pitch||0,elevation,blend);
    this.range=lerp(this.range||0,distance,blend);
    u.scaleDetail.value=1-smooth(10,32,this.range);
    const prevShell=this.wasSolid&&!settings.solidView?0:u.unfold.value;
    this.wasSolid=!!settings.solidView;
    u.unfold.value=settings.solidView?1:lerp(prevShell,edit||care||settings.tend?0:unfold,blend);
    if(edit||settings.tend||care||u.unfold.value<.003)u.unfold.value=0;
    const outer=u.unfold.value;
    this.exterior=outer>.51;
    updateNeighbour(this,settings.otherHome);
    this.room.shell.group.visible=outer>0;
    for(const part of this.room.shell.group.children){
      if(part.userData.closedFacade)part.visible=!settings.solidView;
    }
    if(!this.aim)this.aim=target.clone();
    this.aim.lerp(target,edit&&this.editShift?.direct?1:Math.max(blend,move&&!this.free&&!settings.tend?.brush ? .26 : 0));
    // Orbit distances are metres, while Three's clipping planes are in
    // rig units. Include the hillside even at the farthest garden zoom.
    // With a fixed near plane the depth spacing at a tall-phone overview
    // exceeds the thickness of the inlaid tiles and the woven threads.
    const far=(this.range+125)/m;
    // In a wall portrait the lens may be inside a neighbouring piece of
    // furniture. Retain a little foreground flooring for portrait screens.
    const near=settings.aimThrow?.firstPerson ? .025/m :
      edit&&this.wallView?Math.max(1,(this.range-(ratio<.75?3.5:2.15))/m):Math.max(1,(this.range-32)*.71/m);
    if(camera.far!==far||camera.near!==near){
      camera.far=far;camera.near=near;camera.updateProjectionMatrix();
    }
    const blades=this.room.blades.geometry;
    const amount=[.26,.61,.89,1][u.quality.value]*(1-.927*smooth(7,26,this.range));
    blades.setDrawRange(0,Math.floor(blades.index.count*amount/27)*27);
    const dxz=this.range*Math.cos(this.pitch);
    eye.set(dxz*Math.sin(this.yaw),this.range*Math.sin(this.pitch),dxz*Math.cos(this.yaw)).add(this.aim);
    this.eye=eye;
    const viewing=settings.lenses?.compose(camera,eye,origin,dt,actor);
    if(viewing)this.aperture=0;
    const screen=(globalThis.innerHeight||840)*Math.min(2,globalThis.devicePixelRatio||1)/(2*half);
    this.detail.begin();
    this.detail.fit(actor,eye.distanceTo(origin),screen,u.quality.value);
    for(const member of guests){
      if(member.node?.visible)this.detail.fit(member.actor,eye.distanceTo(member.node.position),screen,u.quality.value);
    }
    this.detail.finish();
    let anchor=settings.tend?V(centerBed.x,.28+(H.relief?.(centerBed.x,centerBed.z)||0),centerBed.z):this.aim;
    if(edit&&this.wallView){
      const f=this.wallView.item;
      anchor=V(f.x,H.baseY(f)+(f.y||0)+(f.type==='shelf'?.92:H.catalog[f.type].h*.5),f.z);
    }
    const throwing=settings.aimThrow||settings.fetch||playing;
    const tracking=!this.free&&!focus&&!care&&!settings.tend&&!settings.angling&&!throwing&&!settings.story&&panorama<.55;
    if(tracking){
      // Use the actual chest/head, including when a visiting animal leads
      // the shot. Lead the runner a little without shifting the camera.
      const lead=settings.subject?.walk||walk;
      const a=settings.subject?.actor?.rig||actor.rig;
      const point=a.torso.getWorldPosition(V()).lerp(a.head.getWorldPosition(V()),.56);
      anchor=point.multiplyScalar(m).add(u.home.value);
      if(lead.moving&&Number.isFinite(lead.heading)){
        anchor.x+=.148*Math.sin(lead.heading);anchor.z+=.148*Math.cos(lead.heading);
      }
    }
    const company=!this.free&&!edit&&!focus&&!care&&!settings.tend&&panorama<.55&&settings.together?.members;
    let heads=company?.length?company.map(p=>V(p.x,(p.y||0)+.32,p.z)):null;
    // A throwing camera is framed between the animal and its destination.
    // Open separate small sight lines to the handle and landing marker,
    // never a giant cutaway spanning the full length of the throw.
    if(!edit&&!settings.solidView&&throwing){
      // A point on the optical axis can be behind a sofa, particularly
      // during a lob. Only the player and the two ends need visibility.
      const player=settings.fetch?.runner||at;
      anchor=V(player.x,(player.y||0)+.327,player.z);
      heads=[];
      const include=(p,offset=.086)=>{
        if(p&&Number.isFinite(p.x)&&Number.isFinite(p.z))heads.push(V(p.x,(p.y??H.baseY(at))+offset,p.z));
      };
      include(settings.aimThrow?.landing);
      include(settings.fetch?.toy||playing,playing?.148:.088);
      if(player!==at&&!settings.aimThrow)include(at,.327);
    }
    reveal(this,tour?.indoor>.94&&tour.status!=='entering'?{...settings,edit:true}:settings,
      {anchor,heads,outer,care,perch,step,heights,tracking});
    if(!edit){
      this.forward.visible=false;
      const call=settings.calling;
      const t=call?(settings.age-call.start):0;
      this.marker.visible=!!call&&['spot','place'].includes(call.kind)&&t<1.22&&!settings.tend;
      if(this.marker.visible){
        const f=call.goal;
        this.marker.rotation.set(-Math.PI/2,0,0);
        this.marker.position.set(f.x,(f.deck===1?3:0)+.045+(H.catalog[f.type]?.h||0),f.z);
        this.marker.scale.setScalar(.23+.52*t);
        this.marker.material.color.set('#fff5b1');
        this.marker.material.opacity=.92*(1-t/1.22);
      }
    }else this.marker.material.opacity=.91;
    const kp=(viewing||this.aim).clone().sub(origin).divideScalar(m);
    camera.position.copy(eye).sub(origin).divideScalar(m);
    camera.lookAt(kp);
    camera.updateMatrixWorld();
    tour?.flight?.frame(camera,tour.elapsed);
    if(edit)this.editShift?.track?.();
    updateDaylightAir(this,settings);
    updatePetals(this);
    actor.viewAzimuth=this.yaw;
    actor.viewElevation=this.pitch;
    this.traces.update(this.layout,actor,walk,dt,settings,this);
  }
  unload(){
    if(this.group.visible)return;
    this.dropPrefetch();
    this.cutaway.free();
    this.traces.reset();
    if(this.room)release(this.room.base);
    this.room=null;this.beams=null;
    for(const obj of this.furniture.values())release(obj);
    this.furniture.clear();
    this.fish=[];this.bubble=[];this.hammock=[];this.clocks=[];this.tvs=[];
    if(this.crops){
      release(this.crops.root);
      this.crops.material.dispose();
      this.crops=null;
    }
    this.aim=this.eye=null;
    this.sunlight.free();this.silvering.dispose();this.glass=[];
  }
  dispose(){
    this.dropPrefetch();
    if(this.hiddenResident){this.hiddenResident.visible=true;this.hiddenResident=null;}
    this.detail.finish(true);
    this.crops?.material.dispose();
    this.traces.dispose();
    this.sunlight.dispose();this.silvering.dispose();this.cutaway.dispose();
    release(this.group);
    this.mats.ink.dispose();this.mats.china.dispose();this.mats.glass.dispose();this.mats.fire.dispose();this.marker.material.dispose();
  }
}
