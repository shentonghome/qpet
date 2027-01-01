import {requestWall,targetWall} from './wallMount.js';
const H=globalThis.QPetHabitat||globalThis.window.QPetHabitat,B=H.blueprint;
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));

// Exclude all hardware insets and tool drawers before applying the ramp.
export function edgeSpeed(x,y,{left,right,top,bottom}){
  if(x<left||x>right||y<top||y>bottom)return {x:0,z:0};
  const band=clamp(Math.min(right-left,bottom-top)*.14,24,76);
  const speed=d=>Math.max(0,1-d/band)**2;
  return {x:speed(right-x)-speed(x-left),z:speed(bottom-y)-speed(y-top)};
}
function viewport(d){
  const rect=d.$('#draftSafe').getBoundingClientRect();
  const drawer=d.$('.drawer').getBoundingClientRect();
  const top=d.$('.craftbar').getBoundingClientRect().bottom+6;
  const side=drawer.left>rect.left+70;
  return {left:rect.left,right:side?drawer.left-6:rect.right,top:Math.max(top,rect.top),
    bottom:side?rect.bottom:Math.min(rect.bottom,drawer.top-6)};
}
function pan(d,x,z){
  const off=d.world.editShift;
  off.x=clamp(x,(d.world.floorChoice?B.left:H.bounds.l)-d.zone.x,(d.world.floorChoice?B.right:H.bounds.r)-d.zone.x);
  off.z=clamp(z,B.back-d.zone.z,(d.world.floorChoice?B.front:H.bounds.f)-d.zone.z);
}

export function bindStudio(d,pad){
  const points=d.contacts=new Map(),world=d.world;
  const status=()=>{
    const [a,b]=points.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,r:Math.max(20,Math.hypot(a.x-b.x,a.y-b.y))};
  };
  const stop=()=>{
    if(world.editShift){
      delete world.editShift.track;
      delete world.editShift.direct;
    }
    if(d.edgeHandle)cancelAnimationFrame(d.edgeHandle);
    d.edgeHandle=null;
  };
  const interrupt=d.interrupt=()=>{
    stop();points.clear();
    if(d.drag?.stroke)d.plans.cancelPreview();
    d.drag=null;
  };
  const track=()=>{
    const drag=d.drag;
    if(!drag?.move||!d.selection)return;
    const p=world.homePoint(drag.x,drag.y);
    if(p)d.placeAt(p.x+drag.dx,p.z+drag.dz,p.y+drag.dy);
  };
  const drift=now=>{
    const drag=d.drag;
    d.edgeHandle=null;
    if(!drag?.move||!d.open||!d.selection)return;
    const dir=edgeSpeed(drag.x,drag.y,drag.safe);
    if(!dir.x&&!dir.z)return;
    const off=world.editShift;
    const delta=clamp((now-drag.last)/1000,.001,.05)*clamp(world.range*.13,1.15,5);
    drag.last=now;
    off.direct=true;
    // Stop the camera when the ground hit reaches the edge of this floor.
    // A held fingertip can still pull the preview back in the other direction.
    const hit=world.homePoint(drag.x,drag.y);
    const step=(n,min,max,v)=>clamp(delta*v,Math.min(0,min-n),Math.max(0,max-n));
    if(!hit)return;
    const dx=step(hit.x,d.world.floorChoice?B.left:H.bounds.l,d.world.floorChoice?B.right:H.bounds.r,dir.x);
    const dz=step(hit.z,B.back,d.world.floorChoice?B.front:H.bounds.f,dir.z);
    if(!dx&&!dz)return;
    pan(d,off.x+dx,off.z+dz);
    d.edgeHandle=requestAnimationFrame(drift);
  };
  function place(drag,x,y){
    drag.x=x;drag.y=y;track();
    if(!drag.safe)return;
    const dir=edgeSpeed(x,y,drag.safe);
    world.editShift.track=track;
    if((dir.x||dir.z)&&!d.edgeHandle){
      drag.last=performance.now();d.edgeHandle=requestAnimationFrame(drift);
    }else if(!dir.x&&!dir.z&&d.edgeHandle){
      cancelAnimationFrame(d.edgeHandle);d.edgeHandle=null;
    }
  }
  pad.onwheel=e=>{
    if(!d.open||d.drag)return;
    e.preventDefault();
    const off=world.wallView||world.editShift;
    off.zoom=clamp(off.zoom*Math.exp(clamp(e.deltaY*(e.deltaMode?.08:.0016),-.31,.31)),.25,d.plans.open?3.2:1.65);
  };
  pad.onpointerdown=e=>{
    if(!d.open||d.saving||d.turning||!d.$('#removeFurniture').hidden||points.size>=2||e.button===2)return;
    pad.setPointerCapture(e.pointerId);
    const x=e.clientX,y=e.clientY;
    points.set(e.pointerId,{x,y});
    if(points.size===2){
      stop();
      if(d.drag?.stroke)d.plans.cancelPreview();
      d.drag=null;return;
    }
    const drag=d.drag={id:e.pointerId,x,y};
    const p=world.homePoint(x,y);
    if(!p)return;
    if(e.button!==1&&d.plans?.open&&d.plans.pencil!=='pan'){
      if(!B.validPoint(p))return;
      drag.stroke=[p];d.plans.preview(drag.stroke);return;
    }
    if(e.button!==1&&!d.plans?.open){
      if(world.choosingWall){
        drag.choosing=true;
        targetWall(d,p);
        return;
      }
      if(world.wallView&&(p.y<-.09||p.y>2.98)){
        drag.returnToPlan=true;
        return;
      }
      const target=world.wallView?null:world.pick(x,y);
      const wasActive=d.pending||(!target&&d.selection);
      if(!wasActive&&target){
        d.select(target);
        if(world.wallView)return;
      }
      if(d.selection){
        const f=d.selection;
        drag.before=f;drag.source=d.pending?.source;
        const spec=H.catalog[f.type];
        const near=Math.hypot(f.x-p.x,f.z-p.z)<Math.max(.5,spec.w*.6)&&
          (!world.wallView||Math.abs((f.y||0)+spec.h*.5-p.y)<spec.h*.5+.18);
        const keep=(!wasActive&&target)||near;
        drag.dx=keep?f.x-p.x:0;drag.dz=keep?f.z-p.z:0;
        drag.dy=world.wallView?(keep?(f.y||0)-p.y:-spec.h*.5):0;
        drag.grab=true;drag.jump=!!wasActive&&!keep;
        return;
      }
    }
    drag.pan={...world.editShift};
  };
  pad.onpointermove=e=>{
    if(!points.has(e.pointerId)||!d.open)return;
    const before=points.size===2&&status();
    const x=e.clientX,y=e.clientY;
    points.set(e.pointerId,{x,y});
    if(before){
      const after=status(),off=world.wallView||world.editShift,delta=world.range*.46/innerHeight;
      off.zoom=clamp(off.zoom*before.r/after.r,.25,d.plans.open?3.2:1.65);
      if(!world.wallView)pan(d,off.x-(after.x-before.x)*delta,off.z-(after.y-before.y)*delta);
      return;
    }
    const drag=d.drag;
    if(!drag)return;
    if(drag.choosing){
      targetWall(d,world.homePoint(x,y));
    }else if(drag.pan){
      const delta=world.range*.46/innerHeight;
      pan(d,drag.pan.x-(x-drag.x)*delta,drag.pan.z-(y-drag.y)*delta);
    }else if(drag.stroke){
      const p=world.homePoint(x,y);
      if(p&&H.gap(p,drag.stroke.at(-1))>.06&&drag.stroke.length<512){
        drag.stroke.push(p);d.plans.preview(drag.stroke);
      }
    }else if(drag.grab&&(drag.move||Math.hypot(x-drag.x,y-drag.y)>=4)){
      if(!drag.move){
        drag.move=true;
        if(world.editShift&&!world.wallView)drag.safe=viewport(d);
      }
      place(drag,x,y);
    }
  };
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
    if(!points.delete(e.pointerId))return;
    const drag=d.drag;d.drag=null;stop();
    if(!drag||!d.open)return;
    if(e.type!=='pointerup'){
      if(drag.choosing)targetWall(d,null);
      if(drag.stroke)d.plans.cancelPreview();
      if(drag.move&&drag.before){
        if(drag.source)d.preview(drag.before,drag.source);
        else d.select(drag.before);
      }
      return;
    }
    const p=world.homePoint(e.clientX,e.clientY);
    if(drag.choosing){
      targetWall(d,p,true);
    }else if(drag.returnToPlan){
      requestWall(d);
    }else if(drag.stroke){
      if(p)drag.stroke.push(p);
      d.plans.edit(drag.stroke);
    }else if(drag.grab&&p&&(drag.move||drag.jump)){
      d.placeAt(p.x+drag.dx,p.z+drag.dz,p.y+drag.dy);
    }
  };
  if(typeof document!=='undefined'){
    document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();});
    window.addEventListener('blur',interrupt);
    window.addEventListener('resize',interrupt);
  }
}
