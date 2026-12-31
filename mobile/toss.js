// Tosses run in metres at a fixed physics rate. A slow renderer only skips
// samples. It cannot tunnel through a wall, duplicate a catch or change aim.
import {clamp,lerp} from '../renderer/math.js';
import {rollStep} from './rolling.js';

const H=globalThis.QPetHabitat;
const {sin,cos,PI,hypot,atan2}=Math;
const delta=1/90;
const bounce={ball:.49,wool:.201,bird:.09,disc:.15};
const resistance={ball:1.91,wool:2.55,bird:5.3,disc:3.41};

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

// A pull stores energy by distance. Deliberately holding it for a second
// to line up the target must not make the throw weaker. Hand coordinates
// are inverted exactly once, before rotation into the house.
export function pullAim(dx,dy,yaw,width,height,degrees){
  const length=hypot(dx,dy);
  const limit=clamp(Math.min(width,height)*.337,81,185);
  const pitch=Number.isFinite(degrees)?clamp(degrees,0,66):32;
  const tap=length<11;
  const x=tap?.12:-dx/length,z=tap?-.993:-dy/length;
  return {tap,strength:tap?.63:clamp((length-9)/(limit-9),.045,1),
    x:x*cos(yaw)+z*sin(yaw),z:z*cos(yaw)-x*sin(yaw),pitch};
}

// Below the tabletop the toy can pass *between* the feet. Model the
// pedestal on the round table and the four posts on the writing desk.
// A landing still needs a clear approach for the pet's nose.
function lowPass(layout,key,radius,guests){
  const items=layout.items.filter(f=>H.deckOf(f)===H.deckOf(key)&&['table','desk'].includes(f.type));
  if(!items.length)return;
  const low=H.toyTrack({...layout,items:layout.items.filter(f=>!items.includes(f))},key);
  low.radius=radius;
  for(const f of items){
    if(f.type==='table')low.solids.push({x:f.x,z:f.z,w:.793,d:.793});
    else for(const i of [-1,1])for(const j of [-1,1]){
      low.solids.push({...H.local(f,i*.746,j*.385),w:.12,d:.12});
    }
  }
  low.solids.push(...guests);
  return low;
}

// A ball must fit through the gap *and* leave space for a muzzle to reach
// it. Use the same swept shape as pathfinding, with a toy-sized footprint.
export function toySpace(layout,radius,peers=[],item){
  if(layout){
    const key={type:'ball',id:item?.id,deck:H.deckOf(item)};
    const track=H.toyTrack(layout,key);
    track.radius=radius+.008;
    const guests=peers.filter(p=>p.w>0&&p.d>0&&H.deckOf(p)===key.deck).map(p=>({...p}));
    track.solids.push(...guests);
    track.under=lowPass(layout,key,track.radius,guests);
    const rugs=layout.items.filter(f=>H.deckOf(f)===key.deck&&H.catalog[f.type].category===5);
    track.onRug=p=>rugs.some(f=>H.edge(f,p)>0);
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
      const q={x:from.x+sin(yaw)*r,z:from.z+cos(yaw)*r,...(space.deck?{deck:space.deck}:{})};
      if(space.clear(from,q))return q;
    }
  }
  return null;
}

export function doorstep(space,track,from,to,reach=.41){
  const front=atan2(to.x-from.x,to.z-from.z);
  for(const d of [reach,reach*.88,reach*1.14]){
    for(const turn of [0,.47,-.47,.94,-.94,1.41,-1.41,1.88,-1.88,2.35,-2.35,2.81,-2.81,PI]){
      const yaw=front+turn,point={x:to.x-sin(yaw)*d,z:to.z-cos(yaw)*d,...(track.deck?{deck:track.deck}:{})};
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
  const controlled=Number.isFinite(aim.pitch)&&!aim.tap;
  const bulky=!!aim.big;
  const compact=nook?.382:bulky?.52:1;
  const roll=controlled?aim.pitch<4:strength<.245;
  // Tapping the soft disc lobs it along a short lane. A swipe is still a
  // directed throw, so long, fast passes may outrun a dog.
  const lob=aim.lob&&id==='disc'&&!nook;
  const pitch=controlled?clamp(aim.pitch,0,66)*PI/180:0;
  const power=compact*(.32+strength*({disc:5.26,ball:6.49,wool:5.07,bird:5.61}[id]||5));
  const speed=controlled?power*cos(pitch):lob?1.49:compact*(.96+strength*(id==='disc'?4.95:id==='bird'?4.47:3.45));
  const gravity=id==='disc'?6.8:9.81;
  let vy=controlled?roll?0:power*sin(pitch):lob?2.36:roll?.17:.48+strength*(id==='disc'?2.08:3.55);
  let vx=aim.x*speed,vz=aim.z*speed;
  if(nook)vy*=.64;
  const dir=(weather.windDirection||0)*PI/180;
  const force=clamp((weather.windSpeed||0)/30,0,1.7)*(id==='disc'?2.1:id==='bird'?1.35:.42);
  let {x,z}=from,y=from.y||0,spin=0,ground=roll&&controlled&&!(from.y>.005);
  const collar=guard&&Math.min(guard.radius,hypot(x-guard.x,z-guard.z)*.97);
  const deck=track.deck?{deck:track.deck}:{};
  const frames=[{x,y,z,spin,ground,...deck}],events=[];
  let distance=0;
  for(let i=1;i<=294;i++){
    const outside=!nook&&H.outsideXZ(x,z),previous=y;
    if(outside&&!ground&&y>.024){
      vx-=sin(dir)*force*delta;vz+=cos(dir)*force*delta;
    }
    if(!ground){
      y+=vy*delta-gravity*delta*delta/2;
      vy-=gravity*delta;
      if(controlled&&track.under&&vy>0&&y+track.radius*2>.488&&!track.free({x,z})){
        y=Math.max(0,.487-2*track.radius);vy*=-.32;
        events.push({frame:i,kind:'wall'});
      }
      if(y<=0){
        y=0;
        if(vy<-.56)events.push({frame:i,kind:'bounce',speed:-vy});
        vy=-vy*bounce[id]*(outside?.66:1);
        if(vy<.59){ground=true;vy=0;}
        const slow=id==='ball'?.83:id==='bird'?.31:id==='wool'?.69:.61;
        vx*=slow;vz*=slow;
      }
    }
    const rug=!outside&&!!track.onRug?.({x,z});
    const loss=ground?resistance[id]*(rug?id==='wool'?2.91:1.75:outside?
      (weather.ground?.snow||weather.snow||weather.snowRate?2.85:weather.rainRate?1.86:1.53):1):.106;
    const ratio=ground&&controlled?1:Math.max(0,1-loss*delta);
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
    const lane=controlled&&track.under&&Math.max(previous,y)+track.radius*2<=.489?track.under:track;
    if(ground&&controlled){
      const step={x,z,vx,vz};
      const {bumps}=rollStep(lane,step,delta,{drag:loss,loss:.14,
        restitution:id==='ball'?.598:id==='wool'?.372:id==='disc'?.33:.104});
      ({x,z,vx,vz}=step);
      if(bumps&&hypot(vx,vz)>.16)events.push({frame:i,kind:'wall'});
    }else if(lane.clear(start,p)){x=p.x;z=p.z;}
    else{
      // Slide along the unblocked tangent. Use a normal impulse only on
      // blocked axes, including both axes at an outside corner.
      const xFree=lane.clear(start,{x:p.x,z}),zFree=lane.clear(start,{x,z:p.z});
      const kick=id==='ball'?.59:id==='bird'?.13:.365;
      if(xFree&&(!zFree||Math.abs(vx)>Math.abs(vz))){x=p.x;vz*=-kick;}
      else if(zFree){z=p.z;vx*=-kick;}
      else{vx*=-kick;vz*=-kick;}
      if(hypot(vx,vz)>.23)events.push({frame:i,kind:'wall'});
    }
    const advance=hypot(x-start.x,z-start.z);
    spin+=id==='ball'||id==='wool'?advance/(bulky?Math.max(.08,track.radius-.008):.062):(id==='disc'?16:7)*delta*(ground?.36:1);
    distance+=advance;
    frames.push({x,y,z,spin,ground,...deck});
    if(ground&&hypot(vx,vz)<.095)break;
  }
  return {frames,events,distance,duration:(frames.length-1)*delta,final:frames.at(-1)};
}

export function atTime(plan,seconds){
  const i=clamp(seconds/delta,0,plan.frames.length-1);
  const a=plan.frames[Math.floor(i)],b=plan.frames[Math.ceil(i)],t=i%1;
  return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t),
    spin:lerp(a.spin,b.spin,t),frame:Math.floor(i),ground:a.ground,...(a.deck?{deck:a.deck}:{})};
}

// Lip height and forward reach at the peak of the short fetch bound.
// In rig units, so a puppy's dimensions affect both grip and jump reach.
const muzzle={
  collie:[2.41,2.58],golden:[2.34,2.36],husky:[2.38,2.37],samoyed:[2.37,2.7],
  shiba:[2.25,2.59],bichon:[2.20,2.40],yorkie:[2.12,2.44]
};
export function catchDisc(plan,actor,walk,track,size,guests=[],item){
  const lip=muzzle[actor.breed];
  if(!lip||!actor.rig.S.dog||walk.moving||walk.perch||walk.at.stair||
    Math.abs(walk.at.y-H.baseY(walk.at))>.01||H.deckOf(walk.at)!==H.deckOf(track))return;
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
    const to={x:start.x+dx*travel/d,y:H.baseY(start),z:start.z+dz*travel/d,...(start.deck?{deck:1}:{})};
    if(!space.free(to)||!lane.clear(start,to)||!track.clear(start,to)||
       !track.clear(to,{x:to.x+dx*reach/d,z:to.z+dz*reach/d}))continue;
    // Reserve the whole approach and landing, including room for the jaw.
    const clear=guests.every(m=>{
      const p=m.walk?.sequence?.[0]?.to||m.at;
      if(!p||H.deckOf(p)!==H.deckOf(start))return true;
      const t=clamp(((p.x-start.x)*dx+(p.z-start.z)*dz)/d/(travel+reach));
      return hypot(p.x-start.x-t*(travel+reach)*dx/d,p.z-start.z-t*(travel+reach)*dz/d)>
        dims.radius+(m.walk?.space.radius||.29)+.14;
    });
    if(clear)return {to,yaw,contact:time,gather,span,height,lane};
  }
}
