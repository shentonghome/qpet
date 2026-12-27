import * as T from '../renderer/three.js';
import {floorLift} from './floorContact.js';
import {RoomTraces} from './traces.js';
import {Silvering} from './lookingGlass.js';
import {Sunlight} from './sunlight.js';
import {daylight,outsideLight} from '../renderer/daylight.js';
import {clamp,lerp} from '../renderer/math.js';
import {materials,release,Craft} from './craft.js';
import {castShadows} from './surfaces.js';
import {cottage,blocks} from './cottage.js';
import {air} from './orchard.js';
import {makeFurniture} from './furnishings.js';
import {GrowingBeds} from './growing.js';
const H=globalThis.QPetHabitat;
const V=(...args)=>new T.Vector3(...args);
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const centerBed={x:(H.plots[0].x+H.plots[3].x)/2,z:(H.plots[0].z+H.plots[3].z)/2};
const heights={sofa:1.05,bed:1.16,nest:.38,bench:.93,tree:1.49,pantry:1.31,tent:1.54,box:.45,hammock:.52,lamp:1.54,plant:1.37};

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
    this.furniture=new Map();
    this.ray=new T.Raycaster();
    this.ground=new T.Plane(V(0,1,0),0);
    this.motes=air(this.mats);
    this.group.add(this.motes);
    this.t=0;this.offset=V();this.scale=.174;
    this.marker=new T.Mesh(new T.RingGeometry(.47,.5,56),new T.MeshBasicMaterial({
      color:0xfff8ae,transparent:true,opacity:.91,depthTest:false,depthWrite:false,toneMapped:false}));
    this.marker.rotation.x=-Math.PI/2;this.marker.renderOrder=23;this.marker.visible=false;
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
    const label=layout.floor+':'+layout.walls;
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
      const style=f.type+':'+f.color;
      if(!obj||obj.userData.style!==style){
        if(obj)release(obj);
        obj=makeFurniture(this.mats,f);
        obj.userData.style=style;
        this.group.add(obj);this.furniture.set(f.id,obj);
      }
      for(const c of obj.children){
        if(c.userData.glass)this.glass.push(c);
        const tag=c.userData.effect;
        if(tag)this[tag].push(c);
      }
      this.position(f);
    }
  }
  position(f){
    const obj=this.furniture.get(f.id);
    if(!obj)return;
    obj.position.set(f.x,0,f.z);
    obj.rotation.set(0,f.q*Math.PI/2,0);
    if(H.catalog[f.type].use==='ball')obj.getObjectByName('rolling').quaternion.identity();
  }
  select(f,ok=true){
    this.marker.visible=!!f;
    if(!f)return;
    this.marker.position.set(f.x,.052,f.z);
    const b=H.box(f);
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
  plotAt(x,y){
    if(!this.camera||!this.group.visible||!this.crops)return -1;
    this.ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.camera);
    const pt=this.homePoint(x,y);
    if(!pt||pt.z<4.72||pt.x<2.4)return -1;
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
  pan(dx,dy){
    const amount=(this.range||2.6)*.72/innerHeight,c=Math.cos(this.yaw||0),s=Math.sin(this.yaw||0);
    this.offset.x=clamp(this.offset.x-(dx*c+dy*s)*amount,-6,6);
    this.offset.z=clamp(this.offset.z-(-dx*s+dy*c)*amount,-7,7);
    return true;
  }
  reset(){
    this.view.orbitYaw=this.view.orbitPitch=0;
    this.view.zoom=1;this.offset.set(0,0,0);
  }
  hide(){
    if(this.group.visible)this.traces.reset();
    this.group.visible=false;this.eye=null;
    if(this.camera&&this.previousFar){
      this.camera.far=this.previousFar;this.camera.near=this.previousNear;this.camera.updateProjectionMatrix();
      this.previousFar=0;
    }
  }
  update(camera,actor,walk,dt,settings){
    const {edit,playing,focus,weather,perch}=settings;
    this.camera=camera;
    this.t+=dt;
    const root=this.group,t=this.t,view=this.view;
    const dims=actor.avatar.dimensions(),m=this.scale=dims.meter;
    let at=walk.at;
    const fabric=this.mats.china.uniforms.sag;
    fabric.value=0;
    for(const cot of this.hammock){
      const occupied=!edit&&perch===cot.parent.userData.item&&walk.at.y>.17&&
        (!walk.moving||walk.sequence[0]?.mode==='turn');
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
    // The support point and the mesh share one load so paws stay planted.
    // Keep the old dent in world space as the pet pushes off the cushion.
    const d=this.mats.china.uniforms.dent.value;
    const seat=perch&&this.layout.items.find(f=>f.id===perch);
    const soft=seat&&['sofa','bed','cushion','nest','tree'].includes(seat.type);
    const grounded=soft&&!actor.carried&&Math.abs(walk.at.y-H.catalog[seat.type].h)<.048&&
      (!walk.moving||walk.sequence[0]?.mode==='turn');
    const press=grounded?Math.min(.047,(seat.type==='tree'?.014:.031)*dims.radius/.262):0;
    if(grounded){
      if(Math.hypot(d.x-at.x,d.z-at.z)>.4)d.w=0;
      d.set(at.x,at.y,at.z,d.w);
    }
    d.w=lerp(d.w,press,1-Math.exp(-(grounded?9.4:2.23)*dt));
    if(d.w<.00008)d.w=0;
    // The walking graph stays planar. Only the presentation height follows
    // pile, paving stones and the compressed upholstery at each landing.
    const correction=floorLift(this.layout,at,seat);
    if(grounded||correction!==0)at={...at,y:at.y+correction-(grounded?d.w*.83:0)};
    root.visible=true;
    root.scale.setScalar(1/m);
    root.position.set(-at.x/m,-at.y/m,-at.z/m);
    this.ground.constant=-root.position.y;
    if(!this.previousFar){
      this.previousFar=camera.far;this.previousNear=camera.near;
    }
    const day=this.day=daylight(settings.config?outsideLight(settings.config,weather):weather,settings.hour);
    const {night,wet,dusk:evening}=day;
    const u=this.mats.china.uniforms;
    u.home.value.set(at.x,at.y,at.z);
    u.meter.value=m;u.sky.value.set(day.sky);
    u.time.value=t;u.sun.value=day.sun;
    u.quality.value=settings.quality==='battery'?0:settings.quality==='ultra'?3:settings.quality==='fine'?2:1;
    this.editing=!!(edit||focus);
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
    for(const light of u.emitters.value){
      const d=u.home.value.distanceTo(light);
      this.warmth=Math.max(this.warmth,Math.max(0,1-d*.45)*(1+.041*Math.sin(t*6.128)));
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
    if(this.motes.visible)this.motes.geometry.setDrawRange(0,wet?(u.quality.value===0?430:1120):night?64:27);
    const blades=this.room.blades.geometry;
    const amount=[.23,.62,.91,1][u.quality.value];
    blades.setDrawRange(0,Math.floor(blades.index.count*amount/18)*18);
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
    let distance,azimuth,elevation;
    if(settings.tend){
      // Fit all four beds to the remaining canvas, not the full device.
      // Shift in the camera plane to avoid a second perspective distortion.
      const wide=ratio>=1.18,sheet=settings.tend.sheet;
      const width=wide?Math.max(.26,(innerWidth-sheet.offsetWidth-12)/innerWidth):1;
      const height=wide?1:Math.max(.17,(innerHeight-sheet.offsetHeight)/innerHeight);
      azimuth=0;elevation=1.04;
      distance=Math.max(3.32/(width*ratio),2.56/height)/(half*2);
      const vertical=(1-height)*distance*half;
      target.set(centerBed.x+(1-width)*distance*half*ratio,.27-vertical*Math.cos(elevation),centerBed.z+vertical*Math.sin(elevation));
    }else if(edit){
      const zone=focus;
      const off=this.editShift||{x:0,z:0,zoom:1};
      distance=Math.max((zone.w+1.1)/ratio,zone.d*1.6+1.3)*off.zoom/(2*half);
      target.set(zone.x+off.x,.17,zone.z+off.z+(ratio>1.25?0:.26)*distance*half);
      if(ratio>1.25)target.x+=distance*half*.4*ratio;
      azimuth=0;elevation=1.203;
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
      if(move)distance*=1.57;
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
      target.add(this.offset);
      target.x=clamp(target.x,-5.8,5.8);target.z=clamp(target.z,-4.16,8.2);
      azimuth=(view.orbitYaw||0)+(focus?-.185:.092);
      elevation=clamp((focus?.99:move?.58:.294)+(view.orbitPitch||0),.12,1.296);
      if(perch&&!move&&!focus){
        // Show the face as well as the seat when furniture faces sideways.
        const place=this.layout.items.find(f=>f.id===perch);
        if(place){
          azimuth+=wrap(place.q*Math.PI/2)*.79;
          distance*=place.type==='hammock'?1.16:1.07;
        }
        elevation=Math.max(.31,elevation);
      }
    }
    if(!edit&&!focus&&!settings.tend&&!walk.moving&&!playing){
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
    if(!this.aim)this.aim=target.clone();
    this.aim.lerp(target,Math.max(blend,move?.26:0));
    // Orbit distances are metres, while Three's clipping planes are in
    // rig units. Include the hillside even at the farthest garden zoom.
    const far=Math.max(320,Math.ceil((this.range+31)/(m*64))*64);
    if(camera.far!==far||camera.near!==1){
      camera.far=far;camera.near=1;camera.updateProjectionMatrix();
    }
    const dxz=this.range*Math.cos(this.pitch);
    eye.set(dxz*Math.sin(this.yaw),this.range*Math.sin(this.pitch),dxz*Math.cos(this.yaw)).add(this.aim);
    this.eye=eye;
    // Cut away near walls instead of pushing the camera through a wall.
    const anchor=settings.tend?V(centerBed.x,.28,centerBed.z):target.clone();
    if(edit)anchor.z=focus.z;
    // Door jambs and fruit trees can be nearer than a wall at oblique
    // angles. Keep the whole canopy out of the view of the active bed.
    for(const tree of this.room.trees)
      tree.obj.visible=!settings.tend&&!blocks(tree,tree.h,eye,anchor,tree.rail?.34:focus?1.2:.44);
    for(const frame of this.room.frames){
      frame.obj.visible=!blocks(frame,frame.h,eye,anchor,.43);
      frame.obj.scale.y=(edit||focus) ? .196 : 1;
    }
    for(let i=0;i<H.walls.length;i++){
      const wall=H.walls[i],obj=this.room.partitions[i];
      obj.visible=!blocks(wall,2.84,eye,anchor,focus?.27:.145);
      if(edit||focus)obj.scale.y=.196;
      else obj.scale.y=1;
    }
    for(const f of this.layout.items){
      const obj=this.furniture.get(f.id),spec=H.catalog[f.type];
      obj.visible=edit||focus||!H.solid(f)||f.id===perch||
        !blocks(H.box(f),heights[f.type]||spec.h,eye,anchor,settings.tend?1.26:.164);
      if(!edit&&f.id===this.hiddenItem)obj.visible=false;
    }
    if(!edit){
      const call=settings.calling;
      const t=call?(settings.age-call.start):0;
      this.marker.visible=!!call&&['spot','place'].includes(call.kind)&&t<1.22&&!settings.tend;
      if(this.marker.visible){
        const f=call.goal;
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
    this.crops?.material.dispose();
    this.traces.dispose();
    this.sunlight.dispose();this.silvering.dispose();
    release(this.group);
    this.mats.ink.dispose();this.mats.china.dispose();this.mats.glass.dispose();this.mats.fire.dispose();this.marker.material.dispose();
  }
}
