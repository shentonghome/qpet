// A small, serializable architectural drawing. Geometry, collision, sound and
// the studio all read the same line segments, apertures and 40 cm floor grid.
// The outside of the house never changes, even when the meadow gets larger.
(function(root,make){
  if(typeof module==='object'&&module.exports)module.exports=make();
  else root.QPetBlueprint=make();
})(globalThis,()=>{
'use strict';
const width=42,depth=28,count=width*depth,pitch=.4,height=3;
const left=-8.4,right=8.4,back=-7.6,front=3.6;
// Side terraces start behind the old front-door line. Callers may offset
// that line for an awning, but the edges of the two gables never move.
const outsideXZ=(x,z,threshold=front)=>z>threshold||x<left||x>right;
const outside=(point,threshold)=>outsideXZ(point.x,point.z,threshold);
const materials=['raw','plank','walnut','tile','jade','stone','vertical'];
const revisions=new WeakMap();
const revision=plan=>revisions.get(plan)||0;
const touch=plan=>{revisions.set(plan,revision(plan)+1);return true;};
const round=n=>Math.round(n*1000)/1000;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const snap=n=>round(Math.round(n*5)*.2);
const safe=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
const validPoint=p=>safe(p)&&p.x>=left&&p.x<=right&&p.z>=back&&p.z<=front;
const deckOf=p=>p?.deck===1?1:0;
const baseY=p=>height*deckOf(p);
const at=(i,j)=>({x:round(left+(i+.5)*pitch),z:round(back+(j+.5)*pitch)});
const cell=(x,z)=>[clamp(Math.floor((x-left)*2.5+1e-6),0,width-1),clamp(Math.floor((z-back)*2.5+1e-6),0,depth-1)];
const index=(i,j)=>i+j*width;
const clampPoint=p=>({x:clamp(snap(p.x),left,right),z:clamp(snap(p.z),back,front)});
const end=(line,s)=>line.along?{x:s,z:line.c}:{x:line.c,z:s};
const styleOf=layout=>layout?.plan?.style||layout?.kind||'cat';
const hasUpper=plan=>!!plan?.stairs;
const direction=q=>[{x:0,z:-1},{x:1,z:0},{x:0,z:1},{x:-1,z:0}][q];
const inside=(b,x,z)=>Math.abs(x-b.x)<b.w*.5-.0001&&Math.abs(z-b.z)<b.d*.5-.0001;
function baseTiles(empty){
  if(empty)return '0'.repeat(count);
  let out='';
  for(let j=0;j<depth;j++)for(let i=0;i<width;i++){
    const p=at(i,j);
    out+=p.x>2.3&&p.z<-.4?'3':'1';
  }
  return out;
}
function preset(style='cat',empty=false,loft=true){
  const lines=[];
  if(!empty)for(const sign of [-1,1]){
    lines.push({along:true,c:-.4,a:sign<0?left:2.3,b:sign<0?-2.3:right,slots:[]});
    lines.push({along:false,c:sign*2.3,a:back,b:front,slots:[[-6.06,-4.54],[-2.62,-1.1],[.83,2.36]].map(([a,b])=>({a,b,kind:'door'}))});
  }
  const plan={v:1,style:style==='dog'?'dog':'cat',decks:[
    {lines,tiles:baseTiles(empty)},{lines:[],tiles:'.'.repeat(count)}]};
  if(!empty&&loft){
    const dog=style==='dog';
    plan.stairs={x:dog?-4.4:4,z:-4,q:0};
    const upstairs=plan.decks[1];
    upstairs.lines.push({along:false,c:dog?2.4:-2.4,a:back,b:-.4,slots:[
      {a:-5.6,b:-4,kind:'door'},{a:-2.8,b:-1.2,kind:'window'}]});
    upstairs.tiles='';
    for(let j=0;j<depth;j++)for(let i=0;i<width;i++){
      const p=at(i,j);
      upstairs.tiles+=p.z>=.8&&Math.abs(p.x)<2?'.':(dog?p.x>2.4:p.x< -2.4)?'6':dog?'2':'1';
    }
  }
  return plan;
}

// A line keeps its identity through intersections, so moving a door cannot
// remove the adjacent wall or leave duplicated coplanar faces on the floor.
function join(list,line){
  const parts=list.filter(l=>l.along===line.along&&Math.abs(l.c-line.c)<.001&&l.b>=line.a-.001&&l.a<=line.b+.001);
  if(!parts.length){list.push(line);return;}
  line.a=Math.min(line.a,...parts.map(p=>p.a));line.b=Math.max(line.b,...parts.map(p=>p.b));
  const slots=[...line.slots,...parts.flatMap(p=>p.slots)].sort((a,b)=>a.a-b.a);
  line.slots=[];
  for(const s of slots)if(!line.slots.length||s.a>=line.slots.at(-1).b+.18)line.slots.push(s);
  for(const p of parts)list.splice(list.indexOf(p),1);
  list.push(line);
}
function crossings(line,lines){
  return lines.filter(l=>l.along!==line.along&&l.a<=line.c+.001&&l.b>=line.c-.001&&l.c>line.a+.001&&l.c<line.b-.001)
    .map(l=>l.c).sort((a,b)=>a-b);
}
function readLine(source){
  const along=source?.along===true,lo=along?left:back,hi=along?right:front;
  if(!source||![source.a,source.b,source.c].every(Number.isFinite))return;
  const a=round(clamp(source.a,lo,hi)),b=round(clamp(source.b,lo,hi)),c=round(source.c);
  if(b-a<.18||c<=(along?back:left)+.115||c>=(along?front:right)-.115)return;
  const slots=[];
  if(Array.isArray(source.slots))for(const s of source.slots.slice(0,10)){
    if(!s||!(s.kind==='door'||s.kind==='window')||!Number.isFinite(s.a)||!Number.isFinite(s.b))continue;
    const u=round(s.a),v=round(s.b);
    if(u<a+.09||v>b-.09||v-u<1.08||v-u>2.1||slots.some(p=>u<p.b+.18&&v>p.a-.18))continue;
    slots.push({a:u,b:v,kind:s.kind});
  }
  return {along,c,a,b,slots:slots.sort((u,v)=>u.a-v.a)};
}
function clean(value){
  if(value?.v!==1||!Array.isArray(value.decks)||value.decks.length!==2)return;
  const plan=preset(value.style,true);
  for(let deck=0;deck<=1;deck++){
    const d=value.decks[deck],next=plan.decks[deck];
    if(typeof d?.tiles!=='string'||d.tiles.length!==count||!(/^[.0-6]+$/.test(d.tiles))||!Array.isArray(d.lines))return;
    next.tiles=deck?d.tiles:d.tiles.replaceAll('.','0');
    for(const raw of d.lines.slice(0,64)){
      const l=readLine(raw);
      if(l)join(next.lines,l);
    }
  }
  if(value.stairs&&validStairs(value.stairs)){
    plan.stairs={x:value.stairs.x,z:value.stairs.z,q:value.stairs.q};
  }
  return plan;
}
function snapTo(p,lines,except){
  const v=clampPoint(p);
  for(const key of ['x','z']){
    const candidates=key==='x'?[left,right]:[back,front];
    for(const l of lines)if(l!==except){
      if(l.along===(key==='x'))candidates.push(l.a,l.b);
      else candidates.push(l.c);
    }
    let best=.295;
    for(const c of candidates){
      const d=Math.abs(c-p[key]);
      if(d<best){v[key]=c;best=d;}
    }
  }
  return v;
}
// Simplify a shaky freehand stroke before straightening it. Retain genuine
// corners, including a final segment returning to the initial point.
function cornerPath(points,tolerance=.37){
  if(points.length<=2)return points;
  const a=points[0],b=points.at(-1),dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz;
  let far=0,d=tolerance;
  for(let i=1;i<points.length-1;i++){
    const p=points[i],t=den?clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/den,0,1):0;
    const off=Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t);
    if(off>d){d=off;far=i;}
  }
  if(!far)return [a,b];
  return [...cornerPath(points.slice(0,far+1),tolerance).slice(0,-1),...cornerPath(points.slice(far),tolerance)];
}
function draw(plan,deck,stroke){
  const list=plan.decks[deck].lines;
  const raw=stroke.filter(safe);
  const sampled=raw.filter((p,i)=>i===raw.length-1||i%Math.max(1,Math.ceil(raw.length/128))===0);
  if(sampled.length<2)return false;
  const points=cornerPath(sampled);
  let start=snapTo(points[0],list),changed=false;
  const first=start;
  // When a roughly sketched loop ends on the first dot, align the last
  // corner as well. Otherwise the final straightened segment can leave a
  // narrow gap (or a short spur) next to that dot.
  const loop=points.length>=5&&Math.hypot(first.x-points.at(-1).x,first.z-points.at(-1).z)<.56;
  for(const next of points.slice(1,18)){
    if(list.length>=64)break;
    let to=snapTo(next,list);
    if(loop&&next===points.at(-2)){
      const axis=Math.abs(to.x-first.x)<Math.abs(to.z-first.z)?'x':'z';
      if(Math.abs(to[axis]-first[axis])<=.61)to[axis]=first[axis];
    }
    if(next===points.at(-1)&&Math.hypot(first.x-next.x,first.z-next.z)<.56)to=first;
    const along=Math.abs(to.x-start.x)>Math.abs(to.z-start.z),key=along?'x':'z';
    const c=along?start.z:start.x;
    const a=Math.min(start[key],to[key]),b=Math.max(start[key],to[key]);
    if(b-a<.385)continue;
    const l=readLine({along,a,b,c});
    start={...start,[key]:to[key]};
    if(!l)continue;
    // Do not bisect an existing door with the new wall.
    if(list.some(w=>w.along!==along&&w.c>=a-.01&&w.c<=b+.01&&w.slots.some(s=>c>s.a-.06&&c<s.b+.06)))continue;
    join(list,l);
    changed=true;
  }
  return changed&&touch(plan);
}
function pick(plan,deck,p,range=.46){
  let choice=null;
  for(const line of plan.decks[deck].lines){
    const t=line.along?p.x:p.z,v=line.along?p.z:p.x;
    const dist=Math.hypot(t-clamp(t,line.a,line.b),v-line.c);
    if(dist>range)continue;
    const slot=line.slots.find(s=>s.a<=t&&s.b>=t);
    choice={line,slot,t};range=dist;
  }
  return choice;
}
function aperture(plan,deck,p,kind,previous){
  const hit=pick(plan,deck,p);
  if(!hit||!['door','window'].includes(kind))return false;
  const {line,t}=hit,list=plan.decks[deck].lines;
  const width=kind==='door'?1.42:1.54;
  const coords=[line.a,...crossings(line,list),line.b];
  const i=Math.max(1,coords.findIndex(x=>x>=Math.min(t,line.b)));
  const lo=coords[i-1]+.14,hi=coords[i]-.14;
  if(hi-lo<width)return false;
  const a=round(clamp(snap(t-width/2),lo,hi-width)),b=round(a+width);
  if(line.slots.some(s=>s!==previous?.slot&&s!==hit.slot&&a<s.b+.19&&b>s.a-.19))return false;
  if(previous?.slot&&hit.slot&&previous.slot!==hit.slot)return false;
  if(previous?.slot)previous.line.slots=previous.line.slots.filter(s=>s!==previous.slot);
  else if(hit.slot)line.slots=line.slots.filter(s=>s!==hit.slot);
  line.slots.push({a,b,kind});line.slots.sort((u,v)=>u.a-v.a);
  return touch(plan);
}
function target(plan,deck,p){
  const hit=pick(plan,deck,p);
  if(!hit)return;
  const {line,t,slot}=hit;
  if(slot)return {line,slot,a:slot.a,b:slot.b};
  const list=plan.decks[deck].lines;
  const coords=[line.a,...crossings(line,list),line.b];
  const i=Math.max(1,coords.findIndex(x=>x>=Math.min(t,line.b)));
  return {line,a:coords[i-1],b:coords[i]};
}
function erase(plan,deck,p){
  const hit=target(plan,deck,p);
  if(!hit)return false;
  const {line,slot}=hit;
  if(slot){line.slots=line.slots.filter(s=>s!==slot);return touch(plan);}
  const list=plan.decks[deck].lines;
  list.splice(list.indexOf(line),1);
  for(const [a,b] of [[line.a,hit.a],[hit.b,line.b]]){
    if(b-a>=.18)list.push({...line,a,b,slots:line.slots.filter(s=>s.a>=a&&s.b<=b)});
  }
  return touch(plan);
}
function move(plan,deck,from,to){
  const hit=pick(plan,deck,from);
  if(!hit)return false;
  if(hit.slot)return aperture(plan,deck,to,hit.slot.kind,hit);
  const {line}=hit,list=plan.decks[deck].lines;
  const c=snapTo(to,list,line)[line.along?'z':'x'];
  if(c===line.c||!readLine({...line,c}))return false;
  const edits=[];
  for(const l of list){
    if(l.along===line.along&&l.c===c&&l.a<line.b&&l.b>line.a)return false;
    if(l.along===line.along||l.c<line.a||l.c>line.b)continue;
    if(l.a<=c&&l.b>=c&&line.slots.some(s=>l.c>s.a-.12&&l.c<s.b+.12))return false;
    const which=['a','b'].find(k=>l[k]===line.c);
    if(which){
      const next=readLine({...l,[which]:c});
      if(!next||next.slots.length!==l.slots.length)return false;
      edits.push([l,which]);
    }
    if(l.slots.some(s=>c>s.a-.12&&c<s.b+.12))return false;
  }
  for(const [l,which] of edits)l[which]=c;
  list.splice(list.indexOf(line),1);
  join(list,{...line,c});
  return touch(plan);
}

// A hole in the upper floor is derived from the same staircase rectangle
// used for placement and for reserving paw clearance at either landing.
function stairBox(plan){
  const s=plan?.stairs;
  if(!s)return;
  const odd=s.q%2===1;
  return {x:s.x,z:s.z,w:odd?4:1.6,d:odd?1.6:4,stair:true};
}
function landing(plan,deck){
  const s=plan?.stairs;
  if(!s)return;
  const d=direction(s.q),sign=deck?1:-1;
  return {x:round(s.x+sign*d.x*2.6),z:round(s.z+sign*d.z*2.6),...(deck?{deck:1}:{})};
}
function onFlight(plan,point){
  const s=plan?.stairs;
  if(!s||!safe(point))return;
  const d=direction(s.q),dx=point.x-s.x,dz=point.z-s.z;
  if(Math.abs(dx*d.z-dz*d.x)>.4)return;
  const run=dx*d.x+dz*d.z;
  if(Math.abs(run)>2.61)return;
  const y=height*clamp((run+2)/4,0,1);
  return {x:s.x+run*d.x,z:s.z+run*d.z,y,stair:true,...(run>=0?{deck:1}:{})};
}
function validStairs(s){
  if(!safe(s)||![0,1,2,3].includes(s.q)||Math.abs((s.x-left)/pitch-Math.round((s.x-left)/pitch))>.0001||
     Math.abs((s.z-back)/pitch-Math.round((s.z-back)/pitch))>.0001)return false;
  const d=direction(s.q);
  return s.x>=round(left+(d.x?3.2:1.2))&&s.x<=round(right-(d.x?3.2:1.2))&&
    s.z>=round(back+(d.z?3.2:1.2))&&s.z<=round(front-(d.z?3.2:1.2));
}
function staircase(plan,from,to,q=0){
  if(!safe(from)||!safe(to))return false;
  const dx=to.x-from.x,dz=to.z-from.z;
  const align=(v,lo)=>round(Math.round((v-lo)/pitch)*pitch+lo);
  if(Math.hypot(dx,dz)>.65)q=Math.abs(dx)>Math.abs(dz)?(dx>0?1:3):(dz<0?0:2);
  const center=Math.hypot(dx,dz)>2?{x:(from.x+to.x)/2,z:(from.z+to.z)/2}:from;
  const s={x:align(center.x,left),z:align(center.z,back),q};
  if(!validStairs(s))return false;
  plan.stairs=s;
  // Start with all of the second floor. The cut-out tool can open an atrium
  // or narrow the loft to a balcony. Moving the stairs restores the old hole.
  if(!/\d/.test(plan.decks[1].tiles))plan.decks[1].tiles='1'.repeat(count);
  return touch(plan);
}
function tile(plan,deck,i,j){
  if(!plan||i<0||j<0||i>=width||j>=depth)return '.';
  if(deck&&(!plan.stairs||inside(stairBox(plan),at(i,j).x,at(i,j).z)))return '.';
  return plan.decks[deck].tiles[index(i,j)];
}
function surface(plan,p){
  if(!validPoint(p))return;
  if(!plan)return p.x>2.3&&p.z<-.4?'tile':'wood';
  const key=tile(plan,deckOf(p),...cell(p.x,p.z));
  return key==='.'?undefined:key==='3'||key==='4'?'tile':key==='5'||key==='0'?'stone':'wood';
}
function paint(plan,deck,a,b,material,fill=false){
  if(!validPoint(a)||!safe(b)||!['0','1','2','3','4','5','6','.'].includes(String(material)))return false;
  if(String(material)==='.'&&!deck)return false;
  const level=plan.decks[deck],out=level.tiles.split('');
  const [i,j]=cell(a.x,a.z),[u,v]=cell(b.x,b.z);
  if(!fill){
    for(let x=Math.min(i,u);x<=Math.max(i,u);x++)
      for(let z=Math.min(j,v);z<=Math.max(j,v);z++)out[index(x,z)]=String(material);
  }else{
    // A door is a passage for a pet, but a boundary for filling a room.
    const queue=[[i,j]],seen=new Uint8Array(count);seen[index(i,j)]=1;
    const hole=deck&&stairBox(plan),voids=out[index(i,j)]==='.';
    for(let k=0;k<queue.length;k++){
      const [x,z]=queue[k],p=at(x,z);
      out[index(x,z)]=String(material);
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nx=x+dx,nz=z+dz,id=index(nx,nz);
        if(nx<0||nz<0||nx>=width||nz>=depth||seen[id]||(out[id]==='.')!==voids)continue;
        const next=at(nx,nz);
        if(hole&&inside(hole,next.x,next.z))continue;
        const blocked=level.lines.some(l=>{
          if(l.along===!!dx)return false;
          const t=l.along?p.x:p.z,v=l.along?p.z:p.x,n=l.along?next.z:next.x;
          return t>=l.a-.0001&&t<=l.b+.0001&&l.c>Math.min(v,n)&&l.c<=Math.max(v,n);
        });
        if(!blocked){queue.push([nx,nz]);seen[id]=1;}
      }
    }
  }
  const result=out.join('');
  if(result===level.tiles)return false;
  level.tiles=result;
  return touch(plan);
}
function segments(plan,deck=0){
  const walls=[],doors=[];
  for(const line of plan.decks[deck].lines){
    const {along}=line;
    const piece=(a,b,kind)=>{
      if(b-a<.001)return;
      const point=end(line,(a+b)/2);
      const size=kind==='door'?1.08:.12;
      const rect={x:round(point.x),z:round(point.z),w:along?round(b-a):size,d:along?size:round(b-a),along,outer:false};
      if(kind==='door')doors.push(rect);
      else walls.push(kind==='window'?{...rect,window:true}:rect);
    };
    let a=line.a;
    for(const s of line.slots){piece(a,s.a);piece(s.a,s.b,s.kind);a=s.b;}
    piece(a,line.b);
  }
  return {walls,doors};
}
function holes(plan){
  const out=[];
  if(!plan?.stairs)return out;
  for(let j=0;j<depth;j++){
    for(let i=0;i<width;){
      if(tile(plan,1,i,j)!=='.'){i++;continue;}
      const start=i;
      while(i<width&&tile(plan,1,i,j)==='.')i++;
      const p=at(start,j),w=round((i-start)*pitch);
      const x=round(p.x+(w-pitch)*.5);
      const prev=out.find(r=>r.w===w&&r.x===x&&Math.abs(r.z+r.d/2-(p.z-pitch/2))<.001);
      if(prev){prev.z=round(prev.z+pitch*.5);prev.d=round(prev.d+pitch);}
      else out.push({x,z:p.z,w,d:pitch});
    }
  }
  return out;
}
return {width,depth,count,pitch,height,left,right,back,front,outside,outsideXZ,materials,at,index,cell,tile,surface,paint,touch,revision,
  deckOf,baseY,styleOf,hasUpper,validPoint,preset,clean,snapTo,draw,pick,target,aperture,erase,move,end,
  direction,landing,onFlight,staircase,stairBox,validStairs,segments,holes};
});
