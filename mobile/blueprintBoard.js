// Grid and accessibility paths for the transparent in-world building overlay.
const H=globalThis.QPetHabitat||globalThis.window.QPetHabitat,B=H.blueprint;
export const stains=['#ded8c9','#f3c58d','#bb8060','#d8e7e9','#acd5c8','#bfc3bd','#eab57b'];
function line(c,a,b,color,w){
  c.beginPath();c.strokeStyle=color;c.lineWidth=w;c.moveTo(a.x,a.z);c.lineTo(b.x,b.z);c.stroke();
}
function dot(c,x,z,r,color){
  c.beginPath();c.arc(x,z,r,0,Math.PI*2);c.fillStyle=color;c.fill();
}
function paw(c,p,angle){
  c.save();c.translate(p.x,p.z);c.rotate(angle);
  for(const [x,y,r] of [[-.03,0,.084],[.045,.088,.043],[.083,0,.043],[.045,-.088,.043]])dot(c,x,y,r,'#226c65');
  c.restore();
}
export function trails(c,report,deck){
  if(!report)return;
  const segments=new Set();
  for(const route of report.paths)for(let i=1;i<route.points.length;i++){
    const a=route.points[i-1],b=route.points[i];
    if(H.deckOf(a)!==deck||H.deckOf(b)!==deck||b.z>4)continue;
    const id=[a.x,a.z,b.x,b.z].join();
    if(segments.has(id))continue;
    segments.add(id);
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    line(c,a,b,'#e3f4decc',.124);
    for(let s=.16;s<len;s+=.43)paw(c,{x:a.x+dx*s/len,z:a.z+dz*s/len},Math.atan2(dz,dx));
  }
  for(const {goal} of report.blocked)if(H.deckOf(goal)===deck){
    dot(c,goal.x,goal.z,.34,'#ad3735');
    line(c,{x:goal.x-.13,z:goal.z-.13},{x:goal.x+.13,z:goal.z+.13},'#fff',.075);
    line(c,{x:goal.x-.13,z:goal.z+.13},{x:goal.x+.13,z:goal.z-.13},'#fff',.075);
  }
}
export function guide(c,plan,deck,preview,report){
  const pending=deck&&!plan.stairs;
  const w=B.right-B.left,d=B.front-B.back;
  c.save();
  c.translate(B.left,B.back);
  if(pending){c.fillStyle='#c4f6ee50';c.fillRect(0,0,w,d);}
  c.lineWidth=.022;c.strokeStyle=pending?'#ffffffa6':'#703e2966';
  c.beginPath();
  for(let i=0;i<=B.width;i++){const x=i*B.pitch;c.moveTo(x,0);c.lineTo(x,d);}
  for(let i=0;i<=B.depth;i++){const z=i*B.pitch;c.moveTo(0,z);c.lineTo(w,z);}
  c.stroke();
  for(let n=0;n<B.count;n++){
    const tile=plan.decks[deck].tiles[n],next=preview?.decks[deck].tiles[n];
    const x=n%B.width*B.pitch,z=Math.floor(n/B.width)*B.pitch;
    if(next!=null&&next!==tile)c.fillStyle=next==='.'?'#f4704eb0':'#49c9acbd';
    else if(pending&&tile!=='.')c.fillStyle=stains[tile]+'df';
    else if(deck&&!pending&&tile==='.')c.fillStyle='#7dbcca4d';
    else continue;
    c.fillRect(x,z,.395,.395);
  }
  c.strokeStyle=pending?'#138479':'#fff4bd';c.lineWidth=.075;
  c.strokeRect(.04,.04,w-.08,d-.08);c.restore();
  trails(c,report,deck);
}
