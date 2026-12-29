import * as T from '../renderer/three.js';
import {Craft} from './craft.js';
const B=globalThis.QPetHabitat.blueprint;
const oak='#bf8052',cream='#fff5d7',dark='#704632',gold='#ffc668';

// The top of every finish is y=0. The wood and ceramic passes intentionally
// have different seams and directions but share the same supporting surface.
export function customFloor(mats,plan,deck,oakTint){
  const p=new Craft(mats,'wood'),{pitch:v,width,depth}=B;
  const board=new T.Color(),tint=new T.Color();
  const cut=(i,j)=>B.tile(plan,deck,i,j);
  const seen=new Uint8Array(B.count);
  const shade=(n)=>.938+.118*(.5+.5*Math.cos(n*4.38));
  for(let j=0;j<depth;j++)for(let i=0;i<width;i++){
    const key=B.index(i,j),type=cut(i,j);
    if(seen[key]||type==='.')continue;
    const vert=type==='6',plank=type==='1'||type==='2'||vert;
    const raw=type==='0',stone=type==='5',a=vert?j:i,b=vert?i:j;
    const span=raw?width:plank?4-((a+(b%3))%4):1;
    let run=1;
    while(run<span&&cut(i+(vert?0:run),j+(vert?run:0))===type){
      seen[B.index(i+(vert?0:run),j+(vert?run:0))]=1;
      run++;
    }
    const q=B.at(i,j),x=q.x+(vert?0:(run-1)*v*.5),z=q.z+(vert?(run-1)*v*.5:0);
    const w=vert?v:v*run,d=vert?v*run:v;
    p.surface=deck?'wood':'stone';
    p.b(x,-.083,z,w,.137,d,deck?'#a66946':'#9a8671');
    if(raw){
      p.surface='stone';
      p.b(x,-.0075,z,w,.015,d,'#e7d6c1');
    }else if(plank){
      p.surface=vert?'crossPlank':'plank';
      board.set(type==='2'?'#a06d4a':oakTint).multiplyScalar(shade(key));
      p.b(x,-.0075,z,v*run-.005,.015,v-.004,board,0,0,vert?Math.PI/2:0);
    }else{
      const darkSquare=(i+j)%2;
      const base=stone?'#b2a593':type==='4'?(darkSquare?'#7ba9a5':'#d6ebe2'):darkSquare?'#f3e3c7':'#fff5db';
      tint.set(base).multiplyScalar(shade(key));
      p.surface=stone?'stone':'tile';
      p.b(x,-.0075,z,v-.007,.015,v-.007,tint);
      if(!stone&&i&&j&&cut(i-1,j)===type&&cut(i,j-1)===type&&cut(i-1,j-1)===type){
        p.surface='glaze';
        p.b(x-.2,.0008,z-.2,.058,.0015,.058,type==='4'?'#f8e0ab':'#79a49c',0,0,Math.PI/4);
      }
    }
  }
  if(!deck){
    p.surface='metal';p.b(0,.004,3.575,2.21,.01,.128,'#ecbc72');
  }
  return p.group();
}

export function stairModel(mats,plan){
  const p=new Craft(mats,'wood'),n=20,run=4,rise=B.height;
  const s=plan.stairs;
  for(let i=0;i<n;i++){
    const y=rise*(i+.5)/n,z=run*(.5-(i+.5)/n);
    p.surface='wood';p.b(0,y-.112,z,1.44,.185,.2,i%2?oak:'#b87249');
    p.surface='plank';p.b(0,y-.023,z,1.53,.046,.223,'#efbf86',.012);
    p.surface='wood';p.b(0,y-.061,z+.106,1.44,.04,.015,cream);
    p.surface='metal';p.b(0,y-.006,z+.097,1.12,.012,.017,gold);
  }
  for(const side of [-1,1]){
    const x=side*.735;
    p.surface='wood';
    p.stick([x,-.112,2],[x,rise-.112,-2],.102,oak);
    p.stick([x,.58,2],[x,rise+.58,-2],.053,dark);
    p.stick([x,.61,2],[x,rise+.61,-2],.042,'#efa95c');
    for(let i=0;i<=10;i++){
      const z=2-i*.4,y=.3*i;
      p.c(x,y+.26,z,.056,.686,.056,cream,1,6);
      p.c(x,y+.455,z,.096,.042,.096,oak,1,8);
      if(!i||i===10)p.e(x,y+.66,z,.137,.137,.137,gold);
    }
    // Slatted stair sides block the low triangular gap without filling
    // the open view between the floor and the staircase with a solid box.
    for(let i=0;i<12;i++){
      const z=1.55-i*.31,y=(2-z)*.75;
      p.b(x,y*.5,z,.07,y,.079,i%2?cream:'#edbe87');
    }
  }
  const group=p.group();
  group.rotation.y=-s.q*Math.PI/2;
  group.position.set(s.x,0,s.z);
  group.userData.bounds={...B.stairBox(plan),y:0,h:rise+.68};
  return group;
}

// Atrium edges use a low rail, except where the stair actually arrives.
// Build long straight runs rather than separate objects for each square.
export function rails(mats,plan){
  const p=new Craft(mats,'wood'),{width,depth}=B,s=plan.stairs;
  const d=B.direction(s.q),hole=B.stairBox(plan);
  const edges=new Map();
  for(let j=0;j<depth;j++)for(let i=0;i<width;i++){
    if(B.tile(plan,1,i,j)==='.')continue;
    const c=B.at(i,j);
    for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]){
      if(i+u<0||i+u>=width||j+v<0||j+v>=depth||B.tile(plan,1,i+u,j+v)!=='.')continue;
      const x=c.x+u*.2,z=c.z+v*.2;
      const onSteps=Math.abs(x-hole.x)<hole.w*.5+.01&&Math.abs(z-hole.z)<hole.d*.5+.01;
      if(onSteps&&(x-hole.x)*d.x+(z-hole.z)*d.z>1.99)continue;
      const key=(u?'x':'z')+Math.round((u?x:z)*10);
      let group=edges.get(key);
      if(!group)edges.set(key,group=[]);
      group.push({x,z,along:!u});
    }
  }
  for(const group of edges.values()){
    for(let k=0;k<group.length;){
      const a=group[k],axis=a.along?'x':'z';
      let i=k;
      while(i+1<group.length&&group[i+1][axis]-group[i][axis]<.401)i++;
      const span=(i-k+1)*.4,from=a[axis]-.2;
      const pos=(u,y)=>a.along?[from+u,y,a.z]:[a.x,y,from+u];
      p.stick(pos(0,.532),pos(span,.532),.047,oak);
      p.stick(pos(0,.11),pos(span,.11),.032,dark);
      for(let t=0;t<span+.01;t+=.4){
        p.stick(pos(t,0),pos(t,.54),.031,cream);
        if(t===0||t>span-.01)p.e(...pos(t,.55),.113,.128,.113,gold);
      }
      k=i+1;
    }
  }
  return p.group();
}

export function doorPost(mats,door,deck=0){
  const p=new Craft(mats,'wood'),span=door.along?door.w:door.d;
  for(const s of [-1,1]){
    const u=s*(span*.5-.035);
    p.b(u,1.34,0,.108,2.68,.19,oak);
    p.b(u,.148,0,.157,.296,.229,dark);
    p.b(u,2.127,0,.184,.107,.233,cream,.012);
    p.b(u,.296,0,.146,.039,.226,gold);
    p.stick([u,2.19,0],[s*(span*.5-.232),2.389,0],.052,oak);
  }
  p.surface='wall';p.b(0,2.577,0,span,.43,.122,'#ffedcd');
  p.surface='wood';p.b(0,2.377,0,span+.082,.118,.195,oak,.019);
  p.b(0,2.777,0,span+.085,.137,.212,oak);
  p.surface='metal';p.b(0,.004,0,span-.124,.008,.068,'#d7a160');
  const obj=p.group();
  obj.rotation.y=door.along?0:Math.PI/2;
  obj.position.set(door.x,0,door.z);
  const b={x:door.x,z:door.z,y:deck*B.height,w:door.along?span:.21,d:door.along?.21:span,h:2.84};
  obj.userData.bounds=b;
  return {...b,obj};
}
