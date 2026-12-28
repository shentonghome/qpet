import {Vector3} from '../renderer/three.js';

// A photo is a view of an actual subject. The room, the pet and a carried
// toy use different scene roots, so compare them in camera space after the
// renderer has applied the current crop, portrait offset and orbit.
const subjects=new Set(['together','cuddle','visitor','neighbor','fetch','bloom']);
const birds=new Set(['pigeon','dove','parrot']);
const {abs,hypot}=Math;
function shown(node){
  for(let part=node;part;part=part.parent)if(part.visible===false)return false;
  return !!node;
}
function center(node,y=0){
  return shown(node)?node.localToWorld(new Vector3(0,y,0)):null;
}
function project(camera,world,diameter,minimum){
  if(!world)return;
  const eye=world.clone().applyMatrix4(camera.matrixWorldInverse);
  if(eye.z>=0)return;
  const p=world.clone().project(camera),e=camera.projectionMatrix.elements;
  const width=diameter*e[0]/(-2*eye.z),height=diameter*e[5]/(-2*eye.z);
  if(!(p.z>=-1&&p.z<=1&&height>=minimum&&
       abs(p.x)+Math.min(.17,width*.72)<1&&abs(p.y)+Math.min(.17,height*.72)<1))return;
  return {x:p.x,y:p.y,height,world};
}
function animal(camera,actor,meter){
  if(!actor?.avatar||!shown(actor.rig?.root))return;
  const head=project(camera,actor.avatar.anchor('head'),.38/meter,.062);
  if(head&&project(camera,actor.avatar.anchor('body'),.26/meter,.032))return head;
}

export function inPhoto(h,event){
  if(!subjects.has(event))return true;
  const {actor,camera,weather}=h.ui.snapshot();
  if(!camera||!actor||h.enabled&&!h.visible||h.tools.open||h.book.open||h.scrapbook?.sheet.open)return false;
  const meter=actor.avatar.dimensions().meter;
  const primary=animal(camera,actor,meter);
  if(event==='fetch'){
    const g=h.retrieve;
    return !!(primary&&g?.phase==='won'&&g.layer?.root.visible&&
      project(camera,center(g.layer.toy),2*g.size.radius/meter,.023));
  }
  if(!h.inRoom||weather?.preview||h.retrieve?.active||h.calls?.pending||h.trip?.source==='call')return false;
  if(event==='together'||event==='cuddle'){
    if(!primary)return false;
    const c=h.company,pair=c?.pair,nap=event==='cuddle';
    if(nap&&(pair?.kind!=='nap'||pair.age<2))return false;
    return !!c?.others.some(m=>{
      if(m.leaving||nap&&m!==pair.guest||!shown(m.node))return false;
      const other=animal(camera,m.actor,meter);
      if(!other||other.world.distanceTo(primary.world)*meter>2.85)return false;
      // A second head hidden exactly behind the first isn't a group shot.
      const gap=hypot((other.x-primary.x)*camera.aspect,other.y-primary.y);
      return gap>(nap?.36:.57)*(primary.height+other.height);
    });
  }
  const framed=(point,diameter,minimum,near)=>{
    const p=project(camera,point,diameter/meter,minimum);
    if(!p)return false;
    const close=primary&&p.world.distanceTo(primary.world)*meter<near;
    const centered=abs(p.x)<.52&&abs(p.y)<.58&&p.height>=minimum*1.68;
    return !!(close||centered);
  };
  if(event==='bloom'){
    const beds=h.world.crops,g=beds?.info;
    if(!g)return false;
    const open=p=>p.ready&&!p.faded;
    if(g.plots.some((p,i)=>p.group==='flower'&&open(p)&&beds.plots[i]?.id===p.id&&
      framed(center(beds.plots[i].crop,.28),.38,.035,2.11)))return true;
    return g.pots.some(p=>open(p)&&framed(center(h.supper.contents.get(p.item)?.model,.23),.24,.027,1.83));
  }
  const story=h.life?.story;
  if(event==='visitor'&&story?.id==='sill'){
    const w=story.sill;
    if(!w||h.world.traces?.storyId!=='sill'||story.elapsed<2.12||story.elapsed>=(story.shooAt??8.4))return false;
    // The dove occupies the inner opening from landing to take-off.
    const at=new Vector3(w.x+w.nz*w.w*.112,w.y+.13,w.z-w.nx*w.w*.112);
    return framed(h.world.group.localToWorld(at),.34,.025,3.12);
  }
  const e=h.wildlife?.current;
  if(!e||e.interrupted||e.leave||e.t<1.86||birds.has(e.id)!==(event==='visitor'))return false;
  const large=event==='visitor'||e.id==='squirrel';
  return e.actors.some(a=>framed(center(a.root),large?.31:.115,large?.029:.015,3.34));
}
