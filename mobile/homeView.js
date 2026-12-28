import * as T from '../renderer/three.js';
import {floorLift} from './floorContact.js';
import {RoomTraces} from './traces.js';
import {Silvering} from './lookingGlass.js';
import {Sunlight} from './sunlight.js';
import {daylight,outsideLight} from '../renderer/daylight.js';
import {clamp,lerp,smooth} from '../renderer/math.js';
import {materials,release,Craft} from './craft.js';
import {castShadows} from './surfaces.js';
import {cottage,blocks} from './cottage.js';
import {air} from './orchard.js';
import {makeFurniture} from './furnishings.js';
import {GrowingBeds} from './growing.js';
import {WorldDetail} from './worldDetail.js';
const H=globalThis.QPetHabitat;
const V=(...args)=>new T.Vector3(...args);
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const heights={sofa:1.05,bed:1.16,nest:.38,bench:.93,tree:1.49,pantry:1.31,tent:1.54,box:.45,hammock:.52,lamp:1.54,plant:1.37,kennel:1.39,flowerpot:1.01};
const softSeats=new Set(['sofa','bed','cushion','nest','tree','rattan']);

// Keep the old dent in world space while the pet pushes off. Each seat
// and each occupant has an independent spring, including visiting pets.
function cushion(mark,dt,actor,walk,seat){
  const at=walk?.at,step=walk?.sequence?.[0];
  const grounded=seat&&softSeats.has(seat.type)&&!actor.carried&&
    Math.abs(at.y-H.catalog[seat.type].h)<.048&&
    (!walk.moving||step?.mode==='turn'||step?.mode==='arrive'||step?.landed);
  let pressure=0;
  if(grounded){
    pressure=Math.min(.047,(seat.type==='tree'?.014:.031)*actor.avatar.dimensions().radius/.262);
    if(Math.hypot(mark.x-at.x,mark.y-at.y,mark.z-at.z)>.4)mark.w=0;
    mark.set(at.x,at.y,at.z,mark.w);
  }
  mark.w=lerp(mark.w,pressure,1-Math.exp(-(grounded?9.4:2.23)*dt));
  if(mark.w<.00008)mark.w=0;
  return grounded?mark.w*.83:0;
}

function gardenArea(index){
  const start=index>7?8:index>3?4:0,first=H.plots[start],last=H.plots[start===8?9:start+3];
  return {x:(first.x+last.x)/2,z:(first.z+last.z)/2,w:last.x-first.x+first.w,d:last.z-first.z+first.d};
}
// Project all eight corners onto the camera basis. A fixed zoom multiplier
// crops a side of the eaves on tall phones, especially during a quarter turn.
export function estateDistance(aspect,fov,yaw,pitch,roof){
  const half=Math.tan(fov*Math.PI/360),c=Math.cos(yaw),s=Math.sin(yaw);
  const cp=Math.cos(pitch),sp=Math.sin(pitch),level=1.28+roof*.47;
  let result=0;
  for(const x of [-10.861,10.861])for(const z of [-11.81,11.81])for(const y of [-1.53,2.815+3.862*roof]){
    const side=x*c-z*s,d=x*s+z*c,up=(y-level)*cp-d*sp,depth=d*cp+(y-level)*sp;
    result=Math.max(result,depth+Math.max(Math.abs(side)/(aspect*.951),Math.abs(up)/.819)/half);
  }
  return result;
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
  view.millSpeed=lerp(view.millSpeed||0,Math.min(3.45,wind.z*3.67),1-Math.exp(-dt*.846));
  view.room.mill.rotor.rotation.z-=view.millSpeed*dt;
  const drift=u.drift.value;
  const wet=rate(ground.wet,day.rain?.89:0),depth=rate(ground.snow,day.snow?.36:0,130);
  drift.set(lerp(drift.x,depth,blend),lerp(drift.y,rate(ground.shade,depth,130),blend),
    lerp(drift.z,rate(ground.roof,depth,130),blend),lerp(drift.w,rate(w.cloud,day.wet?81:16,100)*.01,blend));
  u.sun.value*=1.-drift.w*.26;
  const fall=u.fall.value;
  fall.set(rain>0?clamp(.18+Math.sqrt(rain/17)):0,snow>0?clamp(.18+Math.sqrt(snow/3.5)):0,
    lerp(fall.z,wet,blend),lerp(fall.w,rate(ground.drip,day.rain?.61:0),blend));
  u.fire.value=lerp(u.fire.value,w.fireLit===false||u.emitters.value[0].y<-.1?0:1,blend);
  view.mats.fire.visible=u.fire.value>.16;
  view.room.shell.smoke.visible=u.unfold.value>.886&&(u.fire.value>.04||fall.w>.05);
  for(const panel of view.room.partitions)for(const child of panel.children)if(child.userData.weatherGlass)
    child.visible=!view.editing&&w.windowOpen!==true&&(fall.x>.04||fall.w>.06);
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
    this.traces=new RoomTraces(this.group,this.mats);
    this.detail=new WorldDetail();
    this.furniture=new Map();
    this.ray=new T.Raycaster();
    this.ground=new T.Plane(V(0,1,0),0);
    this.motes=air(this.mats);
    this.group.add(this.motes);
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
  setLayout(layout){
    this.layout=layout;
    const u=this.mats.china.uniforms;
    u.dent.value.w=0;
    for(const mark of u.seatMarks.value)mark.w=0;
    const label=layout.floor+':'+layout.walls+':'+layout.kind;
    if(!this.room||this.theme!==label){
      if(this.room)release(this.room.base);
      this.room=cottage(this.mats,layout);
      this.group.add(this.room.base);
      this.theme=label;
    }
    for(const [id,g] of this.furniture)if(!layout.items.some(f=>f.id===id)){
      release(g);this.furniture.delete(id);
    }
    if(!this.crops){this.crops=new GrowingBeds(this.mats);this.group.add(this.crops.root);}
    castShadows(this.mats,layout);this.sunlight.invalidate();
    this.fish=[];this.bubble=[];this.hammock=[];this.glass=[];
    for(const f of layout.items){
      let obj=this.furniture.get(f.id);
      const style=f.type+':'+f.color+':'+!!f.on;
      if(!obj||obj.userData.style!==style){
        if(obj)release(obj);
        obj=makeFurniture(this.mats,f);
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
  }
  position(f){
    const obj=this.furniture.get(f.id);
    if(!obj)return;
    obj.position.set(f.x,f.y||0,f.z);
    obj.rotation.set(0,f.q*Math.PI/2,0);
    if(H.catalog[f.type].use==='ball')obj.getObjectByName('rolling').quaternion.identity();
  }
  refreshFloor(){
    castShadows(this.mats,this.layout);
    this.sunlight.invalidate();
  }
  select(f,ok=true){
    this.marker.visible=!!f;
    this.forward.visible=!!f;
    if(!f)return;
    this.marker.position.set(f.x,(f.y||0)+.052,f.z);
    const b=H.catalog[f.type];
    this.marker.rotation.set(-Math.PI/2,f.q*Math.PI/2,0,'YXZ');
    this.marker.scale.set(b.w+.22,b.d+.22,1);
    this.marker.material.color.set(ok?'#ffefac':'#ed4354');
  }
  homePoint(x,y){
    if(!this.camera||!this.group.visible)return null;
    this.ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.camera);
    const v=this.ray.ray.intersectPlane(this.ground,V());
    if(!v)return null;
    const p=this.group.worldToLocal(v);
    return {x:p.x,z:p.z};
  }
  openRoof(x,y){
    if(!this.exterior||!this.group.visible||!this.camera)return false;
    this.ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.camera);
    const hit=this.ray.intersectObject(this.room.shell.group,true);
    if(!hit.some(t=>t.object.isMesh))return false;
    this.reset();
    return true;
  }
  plotAt(x,y){
    if(!this.camera||!this.group.visible||!this.crops)return -1;
    this.ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.camera);
    const pt=this.homePoint(x,y);
    if(!pt||pt.z<4.55||pt.x<2.22)return -1;
    return this.crops.plots.findIndex(p=>this.ray.intersectObject(p.g,true).length>0);
  }
  pick(x,y,touch=false){
    if(!this.camera||!this.group.visible)return;
    this.ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.camera);
    let first=Infinity,chosen;
    for(const [id,g] of this.furniture){
      if(!g.visible)continue;
      const hit=this.ray.intersectObject(g,true).find(h=>h.object.visible&&h.object.material!==this.mats.ink);
      if(hit&&hit.distance<first){first=hit.distance;chosen=id;}
    }
    const found=this.layout.items.find(i=>i.id===chosen);
    // In an overview a yarn ball can be only a few pixels wide. Give a
    // fingertip a little room over empty floor or rugs. Never steal a tap
    // on another object, or find a ball through a closed cabinet.
    if(touch&&(!found||H.catalog[found.type].category===5)){
      let limit=18,near;
      for(const f of this.layout.items){
        if(H.catalog[f.type].use!=='ball')continue;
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
    view.zoom=outer>.001?1.99+outer*.31:zoom;
    this.fixed={
      pivot:this.aim.clone(),distance:this.range,zoom:view.zoom,wide,
      yaw:this.yaw-(view.orbitYaw||0),pitch:this.pitch-(view.orbitPitch||0),
      near
    };
    this.offset.set(0,0,0);
    this.free=true;
    return true;
  }
  pan(dx,dy){
    if(!this.pin())return false;
    const amount=this.range*2*Math.tan(this.camera.fov*Math.PI/360)/innerHeight;
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
    const p=this.fixed.pivot;
    dy/=Math.max(.36,Math.sin(this.pitch));
    this.offset.x=clamp(this.offset.x-(dx*c+dy*s)*amount,H.bounds.l-p.x,H.bounds.r-p.x);
    this.offset.z=clamp(this.offset.z-(-dx*s+dy*c)*amount,H.bounds.b-p.z,H.bounds.f-p.z);
    return true;
  }
  reset(){
    this.free=false;this.fixed=null;
    this.view.orbitYaw=this.view.orbitPitch=0;
    this.view.zoom=1;this.offset.set(0,0,0);
  }
  hide(){
    this.detail.finish(true);
    if(this.group.visible)this.traces.reset();
    this.group.visible=false;this.eye=null;
    if(this.camera&&this.previousFar){
      this.camera.far=this.previousFar;this.camera.near=this.previousNear;this.camera.updateProjectionMatrix();
      this.previousFar=0;
    }
  }
  update(camera,actor,walk,dt,settings){
    const {edit,playing,weather,perch}=settings;
    const focus=this.free&&!edit?false:settings.focus;
    const centerBed=gardenArea(settings.tend?.slot);
    this.camera=camera;
    this.t+=dt;
    const root=this.group,t=this.t,view=this.view;
    const dims=actor.avatar.dimensions(),m=this.scale=dims.meter;
    let at=walk.at;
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
    for(let i=0;i<u.seatMarks.value.length;i++){
      const peer=guests[i],w=peer?.walk;
      const support=!edit&&peer?.node?.visible&&w?.perch;
      const delta=cushion(u.seatMarks.value[i],dt,peer?.actor,w,support);
      if(!support)continue;
      const y=w.at.y+floorLift(this.layout,w.at,support)-delta;
      peer.node.position.y=y;
      if(peer.shadow)peer.shadow.position.y=y+.002;
    }
    // The walking graph stays planar. Only the presentation height follows
    // pile, paving stones and the compressed upholstery at each landing.
    const correction=floorLift(this.layout,at,seat);
    if(dent||correction!==0)at={...at,y:at.y+correction-dent};
    root.visible=true;
    root.scale.setScalar(1/m);
    root.position.set(-at.x/m,-at.y/m,-at.z/m);
    this.ground.constant=-root.position.y;
    if(!this.previousFar){
      this.previousFar=camera.far;this.previousNear=camera.near;
    }
    const sky=weather&&typeof weather==='object'?weather:settings.config?outsideLight(settings.config,weather):weather;
    const day=this.day=daylight(sky,settings.hour??sky?.hour);
    u.home.value.set(at.x,at.y,at.z);
    u.meter.value=m;u.sky.value.set(day.sky);
    u.time.value=t;u.sun.value=day.sun;
    u.season.value={spring:0,summer:1,autumn:2,winter:3}[sky?.season]??0;
    u.quality.value=settings.quality==='battery'?0:settings.quality==='ultra'?3:settings.quality==='fine'?2:1;
    this.placing=!!edit;
    this.editing=!!(edit||focus);
    environment(this,settings,day,dt);
    const {night,wet,dusk:evening}=day;
    this.warmth=0;
    u.climate.value.set(day.key,day.dusk?.69:1,day.rain?1:0,day.snow?1:0);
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
    if(!edit)cast(trunk,cheek,dims.radius,actor);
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
    this.shade.visible=lift<.08&&!actor.carried&&!seat;
    this.shade.rotation.y=heading;
    this.shade.scale.set(.785*size,1,(1.08+reach*.46)*size);
    const backdrop=night?'night':wet?'wet':evening?'dusk':'day';
    if(document.body.dataset.sky!==backdrop)document.body.dataset.sky=backdrop;
    this.motes.visible=(night||wet||evening)&&!edit;
    if(this.motes.visible){
      const rate=Math.max(.13,u.fall.value.x,u.fall.value.y);
      this.motes.geometry.setDrawRange(0,wet?Math.floor((u.quality.value===0?772:2220)*rate):night?64:27);
    }
    this.crops.update(t,settings.tend?.slot);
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
    const care=settings.care&&this.layout.items.find(item=>item.id===settings.care.item);
    if(settings.tend){
      // Fit the selected garden group to the remaining canvas.
      // Shift in the camera plane to avoid a second perspective distortion.
      const wide=ratio>=1.18,sheet=settings.tend.sheet;
      const width=wide?Math.max(.26,(innerWidth-sheet.offsetWidth-12)/innerWidth):1;
      const height=wide?1:Math.max(.17,(innerHeight-sheet.offsetHeight)/innerHeight);
      azimuth=0;elevation=1.04;
      distance=Math.max((centerBed.w+.63)/(width*ratio),(centerBed.d+.67)/height)/(half*2);
      const vertical=(1-height)*distance*half;
      target.set(centerBed.x+(1-width)*distance*half*ratio,.27-vertical*Math.cos(elevation),centerBed.z+vertical*Math.sin(elevation));
    }else if(care){
      target.set(care.x,(care.y||0)+(care.type==='flowerpot'?.481:.185),care.z);
      azimuth=care.q*Math.PI/2+.267;elevation=care.type==='flowerpot'?.475:.76;
      distance=Math.max(1.68,1.74/ratio)/(half*2);
      this.aperture=.45;
    }else if(edit){
      const zone=focus;
      const off=this.editShift||{x:0,z:0,zoom:1};
      distance=Math.max((zone.w+1.1)/ratio,zone.d*1.6+1.3)*off.zoom/(2*half);
      target.set(zone.x+off.x,.17,zone.z+off.z+(ratio>1.25?0:.26)*distance*half);
      if(ratio>1.25)target.x+=distance*half*.4*ratio;
      azimuth=0;elevation=1.203;
    }else if(this.free){
      const pin=this.fixed;
      const zoom=clamp(view.zoom||1,.62,2.3);
      target.copy(pin.pivot).add(this.offset);
      azimuth=pin.yaw+(view.orbitYaw||0);
      const diff=zoom-pin.zoom;
      const mult=Math.pow(pin.wide/pin.near,(Math.min(1.99,zoom)-Math.min(1.99,pin.zoom))/1.37);
      distance=clamp(pin.distance*mult,1.25,pin.wide*1.15);
      panorama=smooth(13,Math.max(32,pin.wide*.68),distance);
      unfold=clamp((zoom-1.99)/.31);
      if(pin.distance>13)target.y=lerp(.317,pin.pivot.y,smooth(6,Math.min(29,pin.distance),distance));
      elevation=clamp(pin.pitch+(view.orbitPitch||0)+.36*diff,.12,1.33);
      this.editing=panorama>.25;
      this.aperture=.72*(1.-panorama);
    }else if(playing){
      // Keep both the paws and the full return path in frame. Match the
      // room's orbit interpolation so a pass never cuts to another scene.
      azimuth=walk.heading+.623;elevation=.548;
      distance=Math.max(1.72,1.46/ratio)/(2*half);
      target.set(at.x+.162*Math.sin(walk.heading)+.33*(playing.x-at.x),.288,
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
        target.set(entry.x,.16,entry.z+.38);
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
      const pair=settings.together;
      if(settings.fetch&&!focus){
        const {anchor,radius}=settings.fetch;
        target.set(anchor.x,Math.max(.241,anchor.y||.28),anchor.z);
        distance=Math.max(distance,(radius*1.184/(half*Math.min(ratio,1))+.36)*(view.zoom||1));
      }else if(pair&&!supper&&!focus&&!settings.story&&this.offset.lengthSq()<.004&&
          Math.abs((view.zoom||1)-1)<.012&&Math.abs(view.orbitYaw||0)<.012&&Math.abs(view.orbitPitch||0)<.012){
        target.set(pair.anchor.x,Math.max(.261,pair.anchor.y||0),pair.anchor.z);
        distance=Math.max(distance,pair.radius*1.169/(half*Math.min(ratio,1))+.42);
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
      if(perch&&!move&&!focus){
        // Show the face as well as the seat when furniture faces sideways.
        const place=this.layout.items.find(f=>f.id===perch);
        if(place){
          azimuth+=wrap(place.q*Math.PI/2)*.79;
          distance*=place.type==='hammock'?1.16:1.07;
        }
        elevation=Math.max(.31,elevation);
      }
      if(settings.cinema&&!focus&&!move&&!settings.fetch&&!settings.together&&!settings.story&&
          !view.orbitYaw&&!view.orbitPitch&&Math.abs((view.zoom||1)-1)<.003){
        const arc=t*.133,rest=actor.mods.sleeping;
        azimuth+=Math.sin(arc)*(rest?.17:.34);
        elevation+=.082+.067*Math.cos(arc*.69);
        distance*=1.+.056*Math.cos(arc*.84);
      }
      // Pinch from a room through a complete cutaway to the closed house.
      // The overview button jumps to the cutaway scale, still allowing a
      // further pull-back to see the roofs. Positions remain in metres.
      const zoom=view.zoom||1;
      panorama=focus===true?smooth(.67,1,zoom):smooth(focus?1.23:1.42,1.99,zoom);
      unfold=focus===true?smooth(1.06,1.48,zoom):smooth(1.992,2.278,zoom);
      if(panorama>0){
        const yaw=(view.orbitYaw||0)-.273;
        const pitch=clamp(1.014-.431*unfold+(view.orbitPitch||0),.287,1.33);
        const wide=estateDistance(ratio,camera.fov,yaw,pitch,unfold);
        distance=lerp(distance,wide,panorama);
        azimuth+=wrap(yaw-azimuth)*panorama;elevation=lerp(elevation,pitch,panorama);
        target.lerp(V(0,1.28+unfold*.47,1.6),panorama);
        this.aperture*=1.-panorama;
        this.editing=panorama>.12||this.editing;
      }
    }
    if(!this.free&&!edit&&!focus&&!settings.tend&&!care&&!settings.fetch&&!walk.moving&&!playing&&panorama===0){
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
    const blend=this.eye?1-Math.exp(-Math.min(.09,dt)*(edit?9:5.8)):1;
    this.yaw=(this.yaw||0)+wrap(azimuth-(this.yaw||0))*blend;
    this.pitch=lerp(this.pitch||0,elevation,blend);
    this.range=lerp(this.range||0,distance,blend);
    u.scaleDetail.value=1-smooth(10,32,this.range);
    const prevShell=u.unfold.value;
    u.unfold.value=lerp(prevShell,edit||care||settings.tend?0:unfold,blend);
    if(edit||settings.tend||care||u.unfold.value<.003)u.unfold.value=0;
    const outer=u.unfold.value;
    this.exterior=outer>.51;
    this.room.shell.group.visible=outer>0;
    if(!this.aim)this.aim=target.clone();
    this.aim.lerp(target,Math.max(blend,move&&!this.free?.26:0));
    // Orbit distances are metres, while Three's clipping planes are in
    // rig units. Include the hillside even at the farthest garden zoom.
    // With a fixed near plane the depth spacing at a tall-phone overview
    // exceeds the thickness of the inlaid tiles and the woven threads.
    const far=(this.range+125)/m;
    const near=Math.max(1,(this.range-32)*.71/m);
    if(camera.far!==far||camera.near!==near){
      camera.far=far;camera.near=near;camera.updateProjectionMatrix();
    }
    const blades=this.room.blades.geometry;
    const amount=[.26,.61,.89,1][u.quality.value]*(1-.927*smooth(7,26,this.range));
    blades.setDrawRange(0,Math.floor(blades.index.count*amount/27)*27);
    const dxz=this.range*Math.cos(this.pitch);
    eye.set(dxz*Math.sin(this.yaw),this.range*Math.sin(this.pitch),dxz*Math.cos(this.yaw)).add(this.aim);
    this.eye=eye;
    const screen=(globalThis.innerHeight||840)*Math.min(2,globalThis.devicePixelRatio||1)/(2*half);
    this.detail.begin();
    this.detail.fit(actor,eye.distanceTo(origin),screen,u.quality.value);
    for(const member of guests){
      if(member.node?.visible)this.detail.fit(member.actor,eye.distanceTo(member.node.position),screen,u.quality.value);
    }
    this.detail.finish();
    // Cut away near walls instead of pushing the camera through a wall.
    const anchor=settings.tend?V(centerBed.x,.28,centerBed.z):target.clone();
    if(edit)anchor.z=focus.z;
    const company=!this.free&&!edit&&!focus&&!care&&!settings.tend&&panorama<.55&&settings.together?.members;
    const heads=company?.length?company.map(p=>V(p.x,(p.y||0)+.32,p.z)):null;
    const obstructs=(rect,h,pad)=>blocks(rect,h,eye,anchor,pad)||
      !!heads?.some(head=>blocks(rect,h,eye,head,pad+.056));
    // Door jambs and fruit trees can be nearer than a wall at oblique
    // angles. Keep the whole canopy out of the view of the active bed.
    for(const tree of this.room.trees){
      const front=(tree.x-this.aim.x)*Math.sin(this.yaw)+(tree.z-this.aim.z)*Math.cos(this.yaw);
      const trim=panorama>.6&&!tree.rail&&!tree.low&&tree!==this.room.mill&&front>5.2;
      tree.obj.visible=!settings.tend&&!trim&&!obstructs(tree,tree.h,tree.rail?.34:focus?1.2:.44);
    }
    const wallHeight=edit?.196:lerp(focus?.196:1-.804*panorama,1,smooth(0,.37,outer));
    for(const frame of this.room.frames){
      frame.obj.visible=outer>.4||!obstructs(frame,frame.h,.43);
      frame.obj.scale.y=wallHeight;
    }
    for(let i=0;i<H.walls.length;i++){
      const wall=H.walls[i],obj=this.room.partitions[i];
      const keep=outer>.4||panorama>.749||!obstructs(wall,2.84,focus?.27:.145);
      const scale=keep?wallHeight:.001;
      obj.scale.y=lerp(obj.scale.y,scale,Math.min(1,blend*2.27));
      obj.visible=obj.scale.y>.01;
    }
    for(const f of this.layout.items){
      const obj=this.furniture.get(f.id),spec=H.catalog[f.type];
      obj.visible=edit||focus||panorama>.55||!H.solid(f)&&!f.y||f.id===perch||f.id===care?.id||
        settings.supports?.includes(f.id)||f.id===step?.support?.id||
        !obstructs(H.box(f),(f.y||0)+(heights[f.type]||spec.h),settings.tend?1.26:.164);
      if(outer>.985&&f.z<3.56)obj.visible=false;
      if(!edit&&f.id===this.hiddenItem)obj.visible=false;
    }
    if(!edit){
      this.forward.visible=false;
      const call=settings.calling;
      const t=call?(settings.age-call.start):0;
      this.marker.visible=!!call&&['spot','place'].includes(call.kind)&&t<1.22&&!settings.tend;
      if(this.marker.visible){
        const f=call.goal;
        this.marker.rotation.set(-Math.PI/2,0,0);
        this.marker.position.set(f.x,.045+(H.catalog[f.type]?.h||0),f.z);
        this.marker.scale.setScalar(.23+.52*t);
        this.marker.material.color.set('#fff5b1');
        this.marker.material.opacity=.92*(1-t/1.22);
      }
    }else this.marker.material.opacity=.91;
    const kp=this.aim.clone().sub(origin).divideScalar(m);
    camera.position.copy(eye).sub(origin).divideScalar(m);
    camera.lookAt(kp);
    camera.updateMatrixWorld();
    actor.viewAzimuth=this.yaw;
    actor.viewElevation=this.pitch;
    this.traces.update(this.layout,actor,walk,dt,settings,this);
  }
  unload(){
    if(this.group.visible)return;
    this.traces.reset();
    if(this.room)release(this.room.base);
    this.room=null;
    for(const obj of this.furniture.values())release(obj);
    this.furniture.clear();
    this.fish=[];this.bubble=[];this.hammock=[];
    if(this.crops){
      release(this.crops.root);
      this.crops.material.dispose();
      this.crops=null;
    }
    this.aim=this.eye=null;
    this.sunlight.free();this.silvering.dispose();this.glass=[];
  }
  dispose(){
    this.detail.finish(true);
    this.crops?.material.dispose();
    this.traces.dispose();
    this.sunlight.dispose();this.silvering.dispose();
    release(this.group);
    this.mats.ink.dispose();this.mats.china.dispose();this.mats.glass.dispose();this.mats.fire.dispose();this.marker.material.dispose();
  }
}
