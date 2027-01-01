import * as T from '../renderer/three.js';
import {Craft,daisy} from './craft.js';
import {finish} from './surfaces.js';
import {keepsake} from './keepsakes.js';
import {fieldScenery,gravel,cluster} from './fieldScenery.js';

const {abs,cos,sin,PI,min,max,hypot}=Math;
const TAU=2*PI;
const smooth=(a,b,x)=>{
  const t=min(1,max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
// Local root offsets also drive the little contact shadows on damp soil.
export const roots=[[-.378,.097],[.003,-.149],[.366,.116]];

// All samples, including normals at a shared edge, come from one height
// field per bed. Individual meshes only exist for picking and moisture.
function margin(b,x,z){
  if(b.edges){
    // Distance to the nearest exposed boundary, not the enclosing box.
    // Shared edges stay continuous and erased corners go back to grass.
    let near=.5;
    for(const e of b.edges){
      const u=abs(x-e.x),v=abs(z-e.z);
      if(u>1.23||v>1.06)continue;
      near=min(near,hypot(max(0,u-(e.sz?b.dx*.5:0)),max(0,v-(e.sx?b.dz*.5:0))));
    }
    return near-.025+.014*sin(9*x+5*z)+.009*cos(18*z-14*x);
  }
  const u=abs(x)-b.w*.5+.36,v=abs(z)-b.d*.5+.36;
  return .331-hypot(max(0,u),max(0,v))-min(max(u,v),0)
    +.019*sin(9*x+5*z)+.011*cos(18*z-14*x)+.006*sin(33*x+16*z);
}
function earth(b,x,z){
  const wave=.169*sin(4*x+2*z)+.059*sin(17*x+4*z);
  const ridge=cos(TAU*(z/b.dz+b.rows*.5-.5)+wave);
  const ripples=.006*cos(TAU*x*3/b.dx+sin(8*z)*.22)+.003*cos(15*x+27*z)+.002*sin(41*x-25*z);
  const path=b.rows>1?.013*(1-smooth(.07,.403,abs(z))):0;
  const y=.081+.009*ridge+.017*cos(2*TAU*z/b.dz-wave*1.57)+ripples-path;
  return -.027+smooth(-.02,.122,margin(b,x,z))*(y+.027);
}
const clay=new T.Color('#9b5234'),sunlit=new T.Color('#df9660');
function furrow(mats,b,slot){
  const {x,z,w,d,offset}=slot;
  const geo=new T.PlaneGeometry(w,d,26,20);
  geo.rotateX(-PI/2);
  const {position,normal}=geo.attributes;
  const dry=new Float32Array(position.count*3);
  const weights=new Float32Array(position.count*2);
  const n=new T.Vector3(),tint=new T.Color();
  for(let i=0;i<position.count;i++){
    const u=position.getX(i),v=position.getZ(i),a=x-b.x+u,c=z-b.z+v;
    const y=earth(b,a,c);
    position.setY(i,y);
    n.set(earth(b,a-.027,c)-earth(b,a+.027,c),.054,earth(b,a,c-.027)-earth(b,a,c+.027)).normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
    const edge=min(w/2-abs(u),d/2-abs(v));
    const fade=smooth(0,.228,edge);
    let shadow=0;
    for(const [rx,rz] of roots)shadow=max(shadow,Math.exp(-28*((rx-u)**2+(rz+offset-v)**2)));
    const grain=1+.044*cos(9*a-13*c)+.059*sin(47*a+19*c)+.022*cos(81*a-83*c);
    tint.copy(clay).lerp(sunlit,smooth(.027,.132,y)).multiplyScalar(grain*(.93+.07*fade));
    tint.toArray(dry,i*3);
    // A capillary edge curling around each crop, not a rectangular decal.
    const patch=hypot(u/.715,(v-.56*offset)/.518)+.042*sin(24*c-13*a)+.052*cos(15*a+17*c);
    weights[2*i]=smooth(0,.105,edge)*max(1-smooth(.74,1.11,patch),shadow);
    weights[2*i+1]=fade*shadow;
  }
  const color=new T.Float32BufferAttribute(dry,3);
  geo.computeBoundingSphere();
  geo.setAttribute('color',color);
  geo.setAttribute('finish',new T.Uint8BufferAttribute(new Uint8Array(position.count).fill(finish.soil),1));
  const g=new T.Group(),ground=new T.Mesh(geo,mats.china);
  ground.receiveShadow=true;
  g.add(ground);
  g.position.set(x,slot.y||0,z);
  const moisten=(wet,planted)=>{
    for(let i=0;i<color.count;i++){
      const contact=weights[2*i+1];
      // Loosen three pockets of soil around the seedling bases. The soft
      // shadows join at the roots, not at the input rectangle's edge.
      const damp=wet*weights[2*i],base=planted?1-.65*contact:1-.22*contact;
      color.setXYZ(i,dry[i*3]*base*(1-.73*damp),dry[i*3+1]*base*(1-.65*damp),dry[i*3+2]*base*(1-.42*damp));
    }
    color.needsUpdate=true;
  };
  return {g,moisten,offset};
}

class Border extends Craft{
  e(x,y,z,w,h,d,col,rx,ry,rz){
    this.cast(max(w,h,d)<.18?gravel:cluster,x,y,z,w,h,d,col,rx,ry,rz);
  }
}
function trim(mats,b,lanterns,style,reserved){
  const p=new Border(mats,'soil');
  p.distant=true;
  let seed=372+b.slots[0];
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  const shades=['#8b4327','#a45a32','#ffc377','#ad653c','#db985f'];
  const stone=['#d5ab77','#a68b66','#cfb186','#bd8a5b'];
  if(b.edges){
    for(const {x,z,sx,sz} of b.edges){
      const count=sz?9:7;
      for(let i=0;i<count;i++){
        const t=((i+rand())/count-.5)*(sz?b.dx:b.dz),px=x+t*sz,pz=z+t*sx;
        p.surface='soil';
        const u=px-sx*(.11+rand()*.7),v=pz-sz*(.11+rand()*.7);
        p.e(u,earth(b,u,v),v,.061,.032,.048,shades[(rand()*5)|0]);
        p.surface='stone';
        p.e(px,.014,pz,.042+rand()*.04,.045,.071,stone[(rand()*4)|0]);
        if(rand()<.34){
          p.surface='leaf';
          p.blade([px,0,pz],[px+.06,.11+rand()*.06,pz-.03],[0,1,0],.044,'#84ab4b','fan');
          if(rand()<.32)daisy(p,px,.095,pz,.087,b.group==='flower'?'#ffa6b9':'#fff6b9');
        }
      }
      if(rand()<.63){
        p.surface='leaf';
        for(let j=0;j<4;j++){
          const px=x+sx*.038+.103*cos(j*2.4),pz=z+sz*.038+.121*sin(j*2.4);
          p.e(px,.051,pz,.228,.137,.24,j%2?'#699f44':'#85bf4b');
          daisy(p,px,.133+rand()*.039,pz,.093,j%2?'#ffad69':'#fff3ce');
        }
      }
    }
    const g=p.group();g.position.set(b.x,0,b.z);return g;
  }
  for(let i=0;i<19*b.slots.length;i++){
    const x=(rand()-.5)*b.w,z=(rand()-.5)*b.d;
    if(margin(b,x,z)<.09)continue;
    const r=.036+.079*rand()**2;
    p.e(x,earth(b,x,z)-.003,z,r,.46*r,.78*r,shades[i%5],.14,rand()*PI);
  }
  // A broken edge of gravel, clover and tiny blooms instead of four boards
  // around each plant. Keep the crossing and all seed tips clear.
  const stems=['#688942','#8bb048','#acc552','#72a650'];
  for(const side of [-1,1])for(const along of [true,false]){
    const length=along?b.w:b.d;
    for(let j=.18+rand()*.12;j<length-.125;j+=.062+.135*rand()){
      const u=j-length*.5,edge=side*(.013+.045*rand());
      const x=along?u:side*b.w/2-edge,z=along?side*b.d/2-edge:u;
      if(!along&&b.rows>1&&abs(z)<.37)continue;
      const r=.042+.082*rand()**2;
      p.surface='stone';
      p.e(x,.011,z,r,r*.56,r*.83,j%1<.48?stone[(rand()*4)|0]:shades[(rand()*5)|0],.038,rand()*PI);
      if(rand()>.27)continue;
      p.surface='leaf';
      for(let k=0;k<3;k++){
        const a=k*2.4+u,h=.033+.089*rand();
        p.blade([x,0,z],[x+.078*cos(a),h,z+.078*sin(a)],[0,1,0],.045,stems[(rand()*4)|0]);
      }
      if(rand()<.27)daisy(p,x,.082,z,.047,b.group==='flower'?'#ffb5c0':'#fff4c7');
    }
  }
  // Low, staggered bunches on both shoulders, never across the central walk.
  const blossom=['#fff7c5','#ff9322','#ffd031','#fff9e7','#ff8586'];
  for(const side of [-1,1]){
    const offsets=b.rows===1?[0]:[-.385,-.219,.177,.314];
    for(const [i,value] of offsets.entries()){
      const x=side*(b.w/2+.038),z=b.d*value+.089*side;
      for(let k=0;k<5;k++){
        const a=k*2.4+i+.28*side,dx=.096*cos(a),dz=.189*sin(a);
        p.surface='leaf';
        p.e(x+dx,.052,z+dz,.217,.154,.25,stems[k%4],.23,a);
        if(k%2===0)p.blade([x+dx,.04,z+dz],[x+dx*2,.155,z+dz*1.44],[0,1,0],.103,'#a7d642','fan');
      }
      for(let k=0;k<5;k++){
        const a=k*2.4+i;
        const u=x+cos(a)*.153,v=z+sin(a)*.221;
        daisy(p,u,.122+.077*rand(),v,.079+.045*rand(),blossom[(k+i*2)%5],k%2?'#ffc644':'#ffbc24');
      }
    }
  }
  const shrubs=new Border(mats,'leaf');
  shrubs.distant=true;
  const bridge=fieldScenery(p,b,style,rand,reserved,shrubs);
  const g=p.group();
  if(shrubs.p.length){
    // Keep tall foliage independent of the bridge, soil and stream. A
    // low camera can look through leaves without seeing under the ground.
    const hedge=shrubs.group();
    hedge.name='Field hedge';
    const mesh=hedge.children[0];
    mesh.geometry.computeBoundingBox();
    const {min:lo,max:hi}=mesh.geometry.boundingBox;
    hedge.userData.verge={x:b.x+(lo.x+hi.x)/2,z:b.z+(lo.z+hi.z)/2,w:hi.x-lo.x,d:hi.z-lo.z,h:hi.y};
    g.add(hedge);
  }
  if(bridge)g.userData.bridge=bridge;
  g.position.set(b.x,0,b.z);
  if(b.group!=='fiber'&&b.slots.length>=3&&lanterns.length<8){
    // The same little light that can be crafted after a pumpkin harvest.
    // Its bulb shader follows the existing sun uniform, with no extra lamp.
    for(const side of [-1,1]){
      const pumpkin=new Craft(mats);
      pumpkin.distant=true;
      keepsake(pumpkin,{type:'pumpkinLamp'},mats);
      const light=pumpkin.group();
      light.position.set(side*(b.w/2+.065),.103,side<0?b.d/2-.114:-b.d/2+.097);
      light.rotation.order='YXZ';
      light.rotation.y=-side*.39;
      light.scale.setScalar(1.239);
      lanterns.push(light);
      g.add(light);
    }
  }
  return g;
}

export function makeFurrows(mats,root,{gardenBeds,plots},lanterns,style,reserved=[]){
  const cells=[];
  for(const b of gardenBeds){
    for(const i of b.slots){
      cells[i]=furrow(mats,b,plots[i]);
      cells[i].bounds=plots[i];
      root.add(cells[i].g);
    }
    const occupied=reserved.concat(plots.filter((_,i)=>!b.slots.includes(i)));
    const border=trim(mats,b,lanterns,style,occupied);
    border.position.y=plots[b.slots[0]].y||0;
    root.add(border);
  }
  return cells;
}
