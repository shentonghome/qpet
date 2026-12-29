// The canvas is a projection of the same measurements the 3D shell uses.
// Keeping one canvas also avoids a thousand focusable DOM tiles on Android.
const H=globalThis.QPetHabitat||globalThis.window.QPetHabitat,B=H.blueprint;
export const stains=['#ded8c9','#f3c58d','#bb8060','#d8e7e9','#acd5c8','#bfc3bd','#eab57b'];
const slat=['#c9bfa8','#d0985b','#844d39','#8bb5bf','#6ba997','#959996','#cc9152'];
const width=17.6,height=12;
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
function boards(c,plan,deck){
  for(let j=0;j<B.depth;j++){
    for(let i=0;i<B.width;i++){
      const k=B.tile(plan,deck,i,j);
      if(k==='.')continue;
      const x=B.left+i*.4,y=B.back+j*.4;
      c.fillStyle=stains[k];c.fillRect(x,y,.405,.405);
      c.fillStyle=slat[k];c.globalAlpha=.6;
      const wood=['1','2','6'].includes(k);
      if(!wood||k!=='6'||(i*3+j)%5===0)c.fillRect(x,y,.4,.013);
      if(!wood||k==='6'||(j*3+i)%5===0)c.fillRect(x,y,.013,.4);
      if(wood&&(i+j)%3===0){
        c.globalAlpha=.21;
        if(k==='6')c.fillRect(x+.23,y+.055,.02,.26);
        else c.fillRect(x+.055,y+.22,.26,.02);
      }
      c.globalAlpha=1;
    }
  }
}
function furniture(c,layout,deck){
  const objects=layout.items.filter(f=>H.deckOf(f)===deck&&f.z<=B.front);
  objects.sort((a,b)=>(H.catalog[b.type].category===5)-(H.catalog[a.type].category===5));
  for(const f of objects){
    const d=H.catalog[f.type],rug=d.category===5;
    c.save();c.translate(f.x,f.z);c.rotate(-(f.q||0)*Math.PI/2);
    const x=-d.w/2,y=-d.d/2,w=d.w,h=d.d;
    const round=['dish','water','waterBowl','plant','lamp','ball','round','basket','wool'].includes(f.type);
    c.globalAlpha=rug?.44:.89;
    c.fillStyle=rug?'#e99f6c':['dish','water','waterBowl','litter','nest','bed'].includes(f.type)?'#fff8e0':'#fbddb5';
    c.strokeStyle=rug?'#ad6e43':'#94674a';c.lineWidth=.044;
    c.beginPath();
    if(round)c.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);
    else if(c.roundRect)c.roundRect(x,y,w,h,.085);
    else c.rect(x,y,w,h);
    c.fill();c.stroke();
    if(f.type==='bed'||f.type==='sofa'||f.type==='bench'){
      c.fillStyle='#f7cfb1';c.fillRect(x+.1,y+.075,w-.2,h*.25);c.strokeRect(x+.1,y+.075,w-.2,h*.25);
    }else if(f.type==='plant')for(let k=0;k<4;k++)dot(c,Math.sin(k*1.56)*.087,Math.cos(k*1.56)*.087,.107,'#779770');
    else if(['water','waterBowl','dish'].includes(f.type))dot(c,0,0,Math.min(w,h)*.32,f.type==='dish'?'#bf7244':'#72bad2');
    else if(f.type==='litter'){c.fillStyle='#deb890';c.fillRect(x+.1,y+.1,w-.2,h-.2);}
    c.restore();
  }
}
function walls(c,plan,deck){
  const edge='#46536a',paint='#667087';
  c.strokeStyle=edge;c.lineWidth=.146;c.lineJoin='round';c.strokeRect(B.left,B.back,16.8,11.2);
  for(const w of H.windows){
    if(!w||!Number.isFinite(w.x)||!Number.isFinite(w.z))continue;
    const dx=w.nz?w.w/2:0,dz=w.nx?w.w/2:0;
    line(c,{x:w.x-dx,z:w.z-dz},{x:w.x+dx,z:w.z+dz},'#98d9e4',.119);
  }
  if(!deck){
    line(c,{x:-.93,z:B.front},{x:.93,z:B.front},'#fff0c7',.23);
    line(c,{x:-.88,z:B.front},{x:.88,z:B.front},'#528977',.049);
    c.beginPath();c.moveTo(0,3.39);c.lineTo(-.24,3.7);c.lineTo(.24,3.7);c.closePath();c.fillStyle='#317c70';c.fill();
  }
  for(const l of plan.decks[deck].lines){
    line(c,B.end(l,l.a),B.end(l,l.b),paint,.16);
    for(const s of l.slots){
      const a=B.end(l,s.a),b=B.end(l,s.b);
      line(c,a,b,s.kind==='door'?'#fff1d1':'#9edee3',.205);
      if(s.kind==='window')line(c,a,b,'#416f88',.034);
      else{
        c.save();c.translate(a.x,a.z);if(!l.along)c.rotate(Math.PI/2);
        c.beginPath();c.arc(0,0,s.b-s.a,-Math.PI/2,0);c.lineWidth=.038;c.strokeStyle='#99734c';c.stroke();
        line(c,{x:0,z:0},{x:0,z:a.x===b.x?a.z-b.z:a.x-b.x},'#95623f',.066);
        c.restore();
      }
      dot(c,a.x,a.z,.103,edge);dot(c,b.x,b.z,.103,edge);
    }
  }
  if(!plan.stairs)return;
  const {x,z,q}=plan.stairs;
  c.save();c.translate(x,z);c.rotate(q*Math.PI/2);
  c.fillStyle='#fff2d6';c.fillRect(-.8,-2,1.6,4);
  c.strokeStyle='#975a38';c.lineWidth=.046;c.strokeRect(-.8,-2,1.6,4);
  for(let i=1;i<13;i++)line(c,{x:-.8,z:-2+4*i/13},{x:.8,z:-2+4*i/13},'#bc8c63',.036);
  c.strokeStyle='#427268';c.lineWidth=.089;c.beginPath();c.moveTo(0,1.63);c.lineTo(0,-1.65);c.lineTo(-.28,-1.28);c.moveTo(0,-1.65);c.lineTo(.28,-1.28);c.stroke();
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
// The floor atlas is shared by the move-in sample and the cutaway overlay.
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

export class BlueprintBoard{
  constructor(canvas){this.node=canvas;}
  draw(layout,deck=0){
    const c=this.node.getContext('2d'),plan=layout.plan;
    if(!c)return;
    const scale=this.node.width/width;
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,this.node.width,this.node.height);
    c.setTransform(scale,0,0,scale,this.node.width*.5,this.node.height*.5+2*scale);
    c.lineJoin='round';
    if(deck&&!plan.stairs){
      c.globalAlpha=.24;boards(c,plan,0);furniture(c,layout,0);walls(c,plan,0);
      c.globalAlpha=1;
      guide(c,plan,deck);
    }else boards(c,plan,deck);
    furniture(c,layout,deck);walls(c,plan,deck);
  }
}
