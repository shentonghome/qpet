import * as T from '../renderer/three.js';
import {smooth} from '../renderer/math.js';

const H=globalThis.QPetHabitat;
const cream='#fff4dc',gold='#d49b53';

// Four lights, two tracks. Only the two centre lights slide. Keep all
// joinery in its wall batch so the main view, sun and mirror agree.
export function fitSash(p,x,sill,deck){
  const w=sill.w,span=w*.25;
  const bay={x,sill,deck,key:H.windowKey(sill,deck),index:H.windows.indexOf(sill)+deck*H.windows.length,
    travel:H.sashTravel(w),ranges:[]};
  p.surface='metal';
  for(const y of [1.108,2.309])p.b(x,y,.006,w-.083,.019,.148,gold);
  for(const side of [-1,1]){
    p.surface='wood';
    p.b(x+side*span,1.706,-.041,.046,1.223,.056,cream,.009);
    p.b(x+side*span*1.5,1.702,-.041,span,.041,.056,cream);
    const a=p.p.length;
    const center=x+side*span*.5;
    for(const rim of [-1,1])p.b(center+rim*(span-.034)*.5,1.707,.035,.033,1.197,.062,cream,.006);
    for(const y of [1.129,1.702,2.285])p.b(center,y,.035,span,.033,.061,cream);
    p.surface='metal';
    p.b(x+side*.025,1.646,.077,.028,.113,.022,gold,.006);
    p.b(x+side*.025,1.648,.091,.013,.068,.015,'#fff0c7');
    bay.ranges.push({a,side});
    p.surface='wall';
    bay.ranges.at(-1).b=p.p.length;
  }
  bay.after=p.finishes.length;
  return bay;
}

export function bindSashes(panel,bays,glass){
  panel.add(glass);
  // Keep live geometry handles out of Three's JSON-serialised userData.
  panel.bays=bays;
  const frame=panel.children[0].geometry.attributes.position;
  for(const bay of bays){
    bay.panel=panel;
    bay.glass=glass;
    for(const part of bay.ranges){
      part.attr=part.glass?glass.geometry.attributes.position:frame;
      const {attr,a,b}=part;
      part.start=Float32Array.from({length:(b-a)/3},(_,i)=>attr.array[a+3*i]);
    }
  }
}

// The same continuous opening drives glass, wind, audio and safe clearance.
// Reversing mid-flight follows the same curve back from the current frame.
export function slideWindows(view,weather,dt){
  const u=view.mats.china.uniforms;
  const states=view.windowStates??={};
  const frames=view.room.bays;
  let changed=false,settled=false;
  for(const bay of frames){
    const {sill,deck,key}=bay;
    const target=H.windowGap(weather,sill,deck);
    bay.glass.visible=!view.placing&&(!view.exterior||view.wasSolid);
    if(bay.phase===target)continue;
    const first=bay.phase==null;
    const step=Math.min(.085,Math.max(0,dt))/.62;
    bay.phase=first?target:target>bay.phase?Math.min(target,bay.phase+step):Math.max(target,bay.phase-step);
    const open=smooth(0,1,bay.phase);
    states[key]=open;
    u.slides.value[bay.index]=open;
    if(first&&!open)continue;
    for(const {attr,a,side,start} of bay.ranges){
      const offset=side*bay.travel*open;
      for(let i=0;i<start.length;i++)attr.array[a+3*i]=start[i]+offset;
      attr.needsUpdate=true;
    }
    changed=true;
    if(first||bay.phase===target)settled=true;
  }
  // Updating the cached sun at most six times a second is sufficient for
  // moving window bars. A final bake always lands exactly on the stop.
  if(changed&&(settled||view.t>=(view.nextSash??0))){
    view.nextSash=view.t+.166;
    view.sunlight.key=null;
  }
}

// Intersect the whole opening, including the empty centre of an open
// window. Pick through a faded wall, never a cabinet or a solid partition.
export function windowAt(view,x,y){
  if(!view.camera||!view.group.visible||view.exterior||view.placing||!view.room?.bays)return;
  const ray=view.ray;
  ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},view.camera);
  const at=view.eye,d=ray.ray.direction;
  if(!at)return;
  let target,nearest=Infinity;
  const point=new T.Vector3();
  for(const {sill:w,deck,panel} of view.room.bays){
    if(deck!==view.deck||!panel.visible)continue;
    const front=d.x*w.nx+d.z*w.nz;
    if(Math.abs(front)<.065)continue;
    const t=((w.x-at.x)*w.nx+(w.z-at.z)*w.nz-.15)/front;
    if(t<0||t>=nearest||Math.abs(at.y+d.y*t-deck*3-1.705)>.623)continue;
    if(Math.abs((at.x+d.x*t-w.x)*w.nz-(at.z+d.z*t-w.z)*w.nx)>w.w*.5-.022)continue;
    ray.ray.at(t/view.scale,point);
    if(view.cutaway.through(panel.children[0],point))continue;
    nearest=t;target={window:w,deck,panel};
  }
  if(!target)return;
  const storey=view.deck?view.room.loft:view.room;
  for(const list of [storey.partitions,view.furniture.values()]){
    for(const obj of list){
      if(!obj.visible||obj===target.panel)continue;
      if(ray.intersectObject(obj,true).some(h=>h.distance*view.scale<nearest-.095&&h.object.visible&&
        h.object.material.depthWrite!==false&&!view.cutaway.through(h.object,h.point)))return;
    }
  }
  return {window:target.window,deck:target.deck};
}
