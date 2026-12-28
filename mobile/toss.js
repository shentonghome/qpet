// Tosses run in metres at a fixed physics rate. A slow renderer only skips
// samples. It cannot tunnel through a wall, duplicate a catch or change aim.
import {clamp,lerp} from '../renderer/math.js';

const H=globalThis.QPetHabitat;
const {sin,cos,PI,hypot,atan2}=Math;
const delta=1/90;
const bounce={ball:.49,bird:.09,disc:.15};
const resistance={ball:1.91,bird:5.3,disc:3.41};

export function toySize(id,breed,dog){
  const small=['yorkie','bichon','devon'].includes(breed);
  const scale=small?.83:dog?1.1:1;
  const radius=scale*({disc:.108,ball:.062,bird:.081}[id]||.062);
  return {radius,bottom:id==='disc'?.021*scale:id==='ball'?radius:.053*scale,scale};
}

// Screen right and screen down expressed in the player's ground plane.
// Neither zoom nor the follow camera's pitch can reverse that direction.
export function throwAim(x,y,yaw,width,height,ms=240){
  const len=hypot(x,y),tap=len<11;
  const dx=tap?.12:x/len,dy=tap?-.993:y/len;
  const strength=tap?.63:clamp(len/Math.max(96,Math.min(width*.49,height*.298))*
    clamp(1.1-.00049*ms,.75,1.05),.06,1);
  return {tap,strength,x:dx*cos(yaw)+dy*sin(yaw),z:dy*cos(yaw)-dx*sin(yaw)};
}

// A ball must fit through the gap *and* leave space for a muzzle to reach
// it. Use the same swept shape as pathfinding, with a toy-sized footprint.
export function toySpace(layout,radius,peers=[],item){
  if(layout){
    const track=H.toyTrack(layout,{type:'ball',id:item?.id});
    track.radius=radius+.008;
    for(const p of peers)if(p.w>0&&p.d>0)track.solids.push({...p});
    return track;
  }
  const bound=.73-radius;
  return {free:p=>Math.abs(p.x)<bound&&Math.abs(p.z)<bound,
    clear(a,b){return this.free(a)&&this.free(b);}};
}

export function putDown(space,from,angle,reach=.42){
  for(const r of [reach,.348,.455]){
    for(const turn of [0,.38,-.38,.83,-.83,1.35,-1.35,1.79,-1.79,2.42,-2.42,PI]){
      const yaw=angle+turn;
      const q={x:from.x+sin(yaw)*r,z:from.z+cos(yaw)*r};
      if(space.clear(from,q))return q;
    }
  }
  return null;
}

export function doorstep(space,track,from,to,reach=.41){
  const front=atan2(to.x-from.x,to.z-from.z);
  for(const d of [reach,reach*.88,reach*1.14]){
    for(const turn of [0,.47,-.47,.94,-.94,1.41,-1.41,1.88,-1.88,2.35,-2.35,2.81,-2.81,PI]){
      const yaw=front+turn,point={x:to.x-sin(yaw)*d,z:to.z-cos(yaw)*d};
      if(space.free(point)&&track.clear(point,to)&&space.route(from,point,.03))
        return {point,yaw,reach:d};
    }
  }
  return null;
}

// Wind direction is meteorological, the bearing the wind comes from.
// Damp turf, snow or the fabric bird decelerate sooner than a rubber ball.
export function flight(id,from,aim,track,weather={},nook=false,guard){
  const {strength}=aim;
  const compact=nook?.382:1,roll=strength<.245;
  // Tapping the soft disc lobs it along a short lane. A swipe is still a
  // directed throw, so long, fast passes may outrun a dog.
  const lob=aim.lob&&id==='disc'&&!nook;
  const speed=lob?1.49:compact*(.96+strength*(id==='disc'?4.95:id==='bird'?4.47:3.45));
  const gravity=id==='disc'?6.8:9.81;
  let vy=lob?2.36:roll?.17:.48+strength*(id==='disc'?2.08:3.55);
  let vx=aim.x*speed,vz=aim.z*speed;
  if(nook)vy*=.64;
  const dir=(weather.windDirection||0)*PI/180;
  const force=clamp((weather.windSpeed||0)/30,0,1.7)*(id==='disc'?2.1:id==='bird'?1.35:.42);
  let {x,z}=from,y=from.y||0,spin=0,ground=false;
  const collar=guard&&Math.min(guard.radius,hypot(x-guard.x,z-guard.z)*.97);
  const frames=[{x,y,z,spin,ground}],events=[];
  let distance=0;
  for(let i=1;i<=294;i++){
    const outside=!nook&&z>3.6;
    if(outside&&!ground&&y>.024){
      vx-=sin(dir)*force*delta;vz+=cos(dir)*force*delta;
    }
    if(!ground){
      y+=vy*delta-gravity*delta*delta/2;
      vy-=gravity*delta;
      if(y<=0){
        y=0;
        if(vy<-.56)events.push({frame:i,kind:'bounce',speed:-vy});
        vy=-vy*bounce[id]*(outside?.66:1);
        if(vy<.59){ground=true;vy=0;}
        const slow=id==='ball'?.83:id==='bird'?.31:.61;
        vx*=slow;vz*=slow;
      }
    }
    const loss=ground?resistance[id]*(outside?(weather.snow||weather.snowRate?2.85:1.53):1):.106;
    const ratio=Math.max(0,1-loss*delta);
    vx*=ratio;vz*=ratio;
    const start={x,z},p={x:x+vx*delta,z:z+vz*delta};
    if(guard&&i*delta<.69&&y<guard.height&&hypot(p.x-guard.x,p.z-guard.z)<collar){
      // A short throw towards the waiting animal glances off the forelegs.
      // A high throw can still pass over its head.
      const l=Math.max(.0001,hypot(x-guard.x,z-guard.z));
      const nx=(x-guard.x)/l,nz=(z-guard.z)/l;
      const dot=Math.min(0,vx*nx+vz*nz);
      vx-=1.37*nx*dot;vz-=1.37*nz*dot;
      p.x=x+vx*delta;p.z=z+vz*delta;
      if(dot<-.17)events.push({frame:i,kind:'paw'});
    }
    if(track.clear(start,p)){x=p.x;z=p.z;}
    else{
      // Slide along the unblocked tangent. Use a normal impulse only on
      // blocked axes, including both axes at an outside corner.
      const xFree=track.clear(start,{x:p.x,z}),zFree=track.clear(start,{x,z:p.z});
      const kick=id==='ball'?.59:id==='bird'?.13:.365;
      if(xFree&&(!zFree||Math.abs(vx)>Math.abs(vz))){x=p.x;vz*=-kick;}
      else if(zFree){z=p.z;vx*=-kick;}
      else{vx*=-kick;vz*=-kick;}
      if(hypot(vx,vz)>.23)events.push({frame:i,kind:'wall'});
    }
    const advance=hypot(x-start.x,z-start.z);
    spin+=id==='ball'?advance/.062:(id==='disc'?16:7)*delta*(ground?.36:1);
    distance+=advance;
    frames.push({x,y,z,spin,ground});
    if(ground&&hypot(vx,vz)<.095)break;
  }
  return {frames,events,distance,duration:(frames.length-1)*delta,final:frames.at(-1)};
}

export function atTime(plan,seconds){
  const i=clamp(seconds/delta,0,plan.frames.length-1);
  const a=plan.frames[Math.floor(i)],b=plan.frames[Math.ceil(i)],t=i%1;
  return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t),
    spin:lerp(a.spin,b.spin,t),frame:Math.floor(i),ground:a.ground};
}

// Lip height and forward reach at the peak of the short fetch bound.
// In rig units, so a puppy's dimensions affect both grip and jump reach.
const muzzle={
  collie:[2.41,2.58],golden:[2.34,2.36],husky:[2.38,2.37],samoyed:[2.37,2.7],
  shiba:[2.25,2.59],bichon:[2.20,2.40],yorkie:[2.12,2.44]
};
export function catchDisc(plan,actor,walk,track,size,guests=[],item){
  const lip=muzzle[actor.breed];
  if(!lip||!actor.rig.S.dog||walk.moving||walk.perch||walk.at.y>.01)return;
  const start=walk.at,space=walk.space,dims=actor.avatar.dimensions();
  const lane=item&&H.solid(item)?new H.Floor({...space.layout,items:space.layout.items.filter(f=>f!==item)},space.radius):space;
  const small=['bichon','yorkie'].includes(actor.breed);
  const reach=lip[1]*dims.step+size.radius*.78;
  const maxJump=dims.leap*(small?.49:.77);
  const maxSpeed=(small?2.27:2.89)*Math.min(1,dims.step/.154);
  for(let i=37;i<plan.frames.length;i++){
    const now=plan.frames[i],before=plan.frames[i-1],time=i*delta;
    if(now.ground||now.y<.25||plan.events[0]?.frame<=i)break;
    if(before.y<now.y||time>.79)continue;
    const dx=now.x-start.x,dz=now.z-start.z,d=hypot(dx,dz);
    if(d<reach+.135)continue;
    const yaw=atan2(dx,dz),angle=yaw-walk.heading;
    const turn=Math.abs(atan2(sin(angle),cos(angle)));
    const gather=.183+turn/4.38;
    if(turn>.73||time-gather<.194)continue;
    const phase=.585,span=(time-gather)/phase;
    const travel=(d-reach)/phase;
    const height=(now.y+size.bottom+.016-lip[0]*dims.step)/(4*phase*(1-phase));
    if(height<.055||height>maxJump||travel>span*maxSpeed||span>.675)continue;
    const to={x:start.x+dx*travel/d,y:0,z:start.z+dz*travel/d};
    if(!space.free(to)||!lane.clear(start,to)||!track.clear(start,to)||
       !track.clear(to,{x:to.x+dx*reach/d,z:to.z+dz*reach/d}))continue;
    // Reserve the whole approach and landing, including room for the jaw.
    const clear=guests.every(m=>{
      const p=m.walk?.sequence?.[0]?.to||m.at;
      if(!p)return true;
      const t=clamp(((p.x-start.x)*dx+(p.z-start.z)*dz)/d/(travel+reach));
      return hypot(p.x-start.x-t*(travel+reach)*dx/d,p.z-start.z-t*(travel+reach)*dz/d)>
        dims.radius+(m.walk?.space.radius||.29)+.14;
    });
    if(clear)return {to,yaw,contact:time,gather,span,height,lane};
  }
}
