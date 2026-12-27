import * as T from '../renderer/three.js';
import {Craft,daisy,palette,pot} from './craft.js';
import {borders,meadow} from './orchard.js';

const H=globalThis.QPetHabitat;
const fill=['#ffe4b6','#ffdfcc','#cfe7ea','#dfeac8','#ecdded','#e5c8a1'];
const wood=['#d6a26b','#e9ba95','#ddcbb8','#e7c694','#e5b69f','#a86e50'];
const white='#fff5d9',trim='#bd7e4a',ink='#674334';
function timber(p,x,y,z,w,h,d){
  p.b(x,y,z,w,h,d,trim,.014);
  p.b(x,y+h*.083,z+d*.49,w*.97,h*.34,.013,'#e2a76f');
}
// Full interior at eye height. Each stretch of wall is a separate batch so
// the roofless camera can lift a single obstruction on the way outdoors.
function panel(mats,wall,i,style){
  const p=new Craft(mats,'wall'),w=wall.along?wall.w:wall.d;
  const base=fill[style],foot=wood[style],heading=wall.along?(wall.z>3?Math.PI:0):(wall.x>0?-Math.PI/2:Math.PI/2);
  const size=w>7?2.53:w>3?1.75:0;
  let windows=w>10?[-3.95,0,3.95]:w>7?[-2.13,2.13]:size?[0]:[];
  let a=-w/2;
  p.b(0,.53,0,w,1.06,.12,base);
  for(const cx of [...windows,Infinity]){
    const right=cx===Infinity?w/2:cx-size/2;
    if(right>a)p.b((right+a)/2,1.705,0,right-a,1.29,.12,base);
    if(cx===Infinity)break;
    for(const s of [-1,1]){
      p.b(cx+s*size*.5,1.705,0,.093,1.385,.24,white,.025);
      p.b(cx+size*.242*s,1.71,0,.035,1.32,.12,white,.008);
    }
    p.b(cx,1.71,0,.053,1.32,.16,white);
    p.b(cx,1.702,0,size,.049,.16,white);
    p.surface='wood';
    timber(p,cx,1.047,.046,size+.213,.089,.362);
    timber(p,cx,2.362,0,size+.168,.089,.192);
    if(wall.outer){
      p.surface='cloth';
      // Gathered curtains with a pair of brass tassels.
      const [main,light,,pale]=palette[(style+i)%5];
      p.stick([cx-size*.65,2.508,.213],[cx+size*.65,2.508,.213],.021,ink);
      for(const side of [-1,1]){
        p.e(cx+side*size*.65,2.508,.213,.114,.091,.086,'#dea14e');
        const knot=cx+side*(size*.5+.012);
        for(let j=-1;j<=1;j++){
          p.b(knot+side*(j*.118-.064),2.057,.203+j*.041,.184,.867,.105,j===0?light:main,.045,0,0,side*(.156-j*.154));
          p.b(knot+side*j*.126,1.375,.204+j*.039,.189,.591,.121,j===0?light:main,.047,0,0,side*j*.17);
        }
        p.b(knot,1.66,.217,.431,.096,.188,pale,.041);
        p.e(knot,1.588,.317,.093,.177,.084,'#f2be5b');
      }
      if(i%2)pot(p,cx-.243*size,1.102,.096,.25,'#b06549');
    }
    p.surface='wall';
    // Continue after the glazing. Starting at its left edge filled the
    // opening with the very next wall panel (also blocking sunlight).
    a=cx+size/2;
  }
  p.b(0,2.57,0,w,.44,.12,base);
  p.surface='wood';
  for(const side of [-1,1]){
    p.b(0,.375,.068*side,w,.742,.023,foot);
    for(let x=-w/2+.158;x<w/2;x+=.267)
      p.b(x,.377,side*.087,.016,.71,.028,'#af724f');
    p.b(0,.093,.094*side,w,.154,.062,trim);
    p.b(0,.772,.095*side,w,.073,.079,white);
    if(!windows.length&&w>1&&side===1){
      const outer=w*.55;
      p.b(0,1.733,.128,outer,.788,.066,trim,.029);
      p.b(0,1.733,.166,outer-.077,.705,.033,white);
      p.e(0,1.74,.198,outer-.19,.563,.044,fill[(style+i+2)%5]);
      daisy(p,0,1.75,.225,.233,palette[(i+3)%5][0],'#ffc856',true);
    }
  }
  timber(p,0,2.774,0,w+.068,.147,.208);
  for(const side of [-1,1])p.b(side*(w*.5-.048),1.35,0,.097,2.71,.162,'#be8553');
  const g=p.group();
  g.rotation.y=heading;g.position.set(wall.x,0,wall.z);
  return g;
}
function floors(mats,layout){
  const p=new Craft(mats,'wood'),base=new T.Color(wood[layout.floor]);
  p.b(0,-.075,-.4,12.05,.138,8.025,'#a26846');
  p.surface='plank';
  for(let row=0;row<25;row++){
    const z=-4.24+row*.32;
    for(let col=-1;col<9;col++){
      const start=1.6*col-6+.53*(row%3),a=Math.max(start,-6),b=Math.min(start+1.598,6);
      if(b<=a)continue;
      const tint=base.clone().multiplyScalar(.941+.098*Math.cos(13*row+col*8));
      p.b((a+b)/2,-.006,z,b-a,.012,.317,tint);
    }
  }
  // Hand-glazed tiles sit below the carpet and foot contact planes.
  p.surface='stone';
  p.b(4.15,.0014,-2.4,3.7,.001,4,'#af9983');
  p.surface='tile';
  for(let x=0;x<8;x++)for(let z=0;z<9;z++){
    const a=2.3+(x+.5)*3.7/8,b=-4.4+(z+.5)*4/9;
    p.b(a,.0028,b,3.7/8-.007,.003,4/9-.007,(x+z)%2?'#f0e2c8':'#fff4d9');
    if(x*z){
      p.surface='glaze';
      p.b(a-3.7/16,.00443,b-2/9,.085,.001,.085,(x+z)%2?'#709f98':'#87afa4',0,0,.7854);
      p.surface='tile';
    }
  }
  p.surface='metal';
  p.b(2.3,.005,-1.86,.070,.009,1.523,'#d9a06d');
  // A small brass rail where the timber flooring meets the garden path.
  p.b(0,.004,3.575,2.21,.01,.128,'#ecbc72');
  for(const w of H.walls)p.shadow(w.x,w.z,w.w+.84,w.d+.84,.38,.002);
  return p.group();
}
function posts(mats){
  const result=[];
  for(const d of H.doors){
    const front=d.z>3;
    for(const sign of [-1,1]){
      const x=d.x+(front?1.064*sign:0),z=d.z+(front?0:sign*.735);
      const p=new Craft(mats,'wood');
      p.b(x,1.372,z,.14,2.746,.154,'#be8055');
      p.b(x,.168,z,.181,.333,.193,'#a26945');
      result.push({obj:p.group(),x,z,w:.181,d:.193,h:2.75});
    }
  }
  return result;
}
function garden(mats,trees){
  let p=new Craft(mats,'grass');
  const scenery=new T.Group();
  const leaf=['#799b57','#9bbb63','#689561','#bfd77a','#a2c45c'];
  let seed=3020;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  // Overscan past the hills for a rotated, fully zoomed out portrait view.
  p.b(0,-.233,1,112,.39,112,'#87ab5a');
  p.b(0,-.097,6,12.3,.18,4.95,'#9ec265');
  // Low, hand-worn pavers. The footprints are shared with the audio map.
  for(const [i,{x,z,angle,cos,sin}] of H.stones.entries()){
    p.surface='stone';
    p.c(x,-.024,z,.926,.082,.508,i%2?'#d6c398':'#ebddba',.917,17,0,angle);
    p.e(x,.005,z,.878,.028,.457,i%2?'#dfcca8':'#efe3c2',0,angle,0,true);
    p.e(x+.58,-.015,z+.093,.21,.064,.161,'#d9d0ad');
    p.surface='leaf';
    for(let j=0;j<12;j++){
      const a=j*.29+i*2.66,u=.441*Math.sin(a),v=.243*Math.cos(a);
      p.e(x+u*cos+v*sin,.006,z-u*sin+v*cos,.058+.052*random(),.027,.046+.027*random(),
        j%2?'#8eab59':'#748844',0,a);
    }
    p.shadow(x,z,1.35,.822,.34,.0);
  }
  scenery.add(p.group());
  const blades=meadow(mats,random);scenery.add(blades,borders(mats,random));
  p=new Craft(mats,'wood');
  for(let i=0;i<48;i++){
    const x=-5.89+.251*i,h=.562+.03*Math.cos(i*1.162);
    p.b(x,h/2,8.456,.179,h,.068,i%4?'#f5dfae':'#eed3a6',.02);
    p.c(x,h+.047,8.456,.254,.161,.096,'#ffedc1',.001,4,0,.785);
    for(const y of [.185,.497])p.e(x,y,8.412,.021,.021,.012,'#cc9359');
  }
  for(let i=0;i<7;i++){
    const x=-5.16+i*1.72;
    for(const h of [.185,.507])p.b(x,h,8.505,1.73,.122,.076,'#e3ae6f');
    p.b(x-.86,.351,8.51,.148,.762,.127,white);
    p.c(x-.86,.785,8.51,.207,.193,.207,trim,0,4);
  }
  p.b(6.02,.351,8.51,.148,.762,.127,white);
  p.c(6.02,.785,8.51,.207,.193,.207,trim,0,4);
  // Warm glass drops on a slack wire, batched with the fence. No point
  // lights, shadow maps or per-bulb draws are needed at dusk.
  for(let i=0;i<7;i++){
    const x=-5.16+i*1.72,wire=t=>[x+t*.86,.597+.179*t*t,8.367+.042*t*t];
    p.surface='metal';
    p.cord(Array.from({length:7},(_,k)=>wire(k/3-1)),.0066,ink,false,12);
    for(let j=-2;j<=2;j++){
      const [a,b,c]=wire(j*.41);
      p.surface='metal';
      p.c(a,b-.019,c,.036,.043,.035,trim,.75,7);
      p.surface='bulb';
      p.e(a,b-.063,c,.062,.076,.062,(i+j)%2?'#ffe2a2':'#ffaf58');
    }
  }
  // Keep the near rail clear of a low resting pet when looking inward.
  const fence=p.group();
  scenery.add(fence);
  trees.push({obj:fence,x:0,z:8.51,w:12.3,d:.16,h:.89,rail:true});
  // Break the canopy into short arcs for cheap frustum culling indoors.
  for(let i=0;i<70;i++){
    p=new Craft(mats,'leaf');
    const a=i*2.39996,x=8.56*Math.sin(a),z=1+9.23*Math.cos(a);
    const r=random()*.576+.65;
    if(i%3)p.e(x,.279,z,1.78*r,1.52*r,1.86*r,leaf[i%5]);
    else p.e(x+Math.cos(a)*.884,.15,z-Math.sin(a)*.884,1.41*r,.885*r,1.099*r,leaf[i%5]);
    if(i%3){
      const obj=p.group();scenery.add(obj);
      trees.push({obj,x,z,w:1.78*r,d:1.86*r,h:.28+.76*r});continue;
    }
    const y=2.53+random()*1.712;
    p.surface='bark';
    p.c(x,y*.5,z,.638,y,.553,'#9a673e',.457,9);
    p.stick([x,1.2,z],[x+.743,y,z],.121,trim);
    p.stick([x,1.45,z],[x-.681,y-.1,z+.471],.122,'#955b3b');
    for(let j=0;j<5;j++){
      const u=j*1.257;
      p.stick([x,.45,z],[x+.659*Math.sin(u),.005,z+.59*Math.cos(u)],.12,'#9c6745');
    }
    p.surface='leaf';
    for(let j=0;j<6;j++){
      const u=j*2.4;
      p.e(x+.79*Math.sin(u),y+j*.184,z+.835*Math.cos(u),2.14,1.888,1.93,leaf[(i+j)%5]);
    }
    for(let j=0;j<17;j++){
      const u=j*2.4,v=(j-8)/9,r=Math.sqrt(1-v*v);
      p.e(x+1.51*r*Math.sin(u),y+.55+v*1.47,z+1.491*r*Math.cos(u),
        .81+random()*.51,1.12,.929,leaf[(i+3*j)%5]);
    }
    for(let j=0;j<10;j++){
      const a=j*2.4,v=(j+3-8)/9,s=Math.sqrt(1-v*v),cx=Math.sin(a+7.2),cz=Math.cos(a+7.2);
      const ax=x+(1.51*s+.32)*cx,az=z+(1.491*s+.302)*cz,ay=y+.123+v*1.47;
      p.stick([ax,ay,az],[ax-.137*cx,ay+.218,az-.122*cz],.014,'#7c582f');
      const r=.204+.043*Math.cos(j*1.56);
      p.e(ax,ay,az,r,r*(i%2?.96:1.16),r,j%2?'#fe9b37':'#ef7847');
      p.e(ax+.054,ay+.118,az,.13,.073,.066,'#537e35',0,.54,.36);
    }
    const obj=p.group();
    scenery.add(obj);trees.push({obj,x,z,w:3.89,d:3.81,h:y+1.91});
  }
  p=new Craft(mats);
  for(let i=0;i<18;i++){
    const a=i*2.39996;
    p.e(17*Math.sin(a),-.41,2+16*Math.cos(a),10,5+3*Math.cos(i*6.79),9,i%2?'#93bec1':'#9cd2b2');
    p.e(18*Math.sin(a),5.68+.68*Math.sin(4*i),18*Math.cos(a),5.3,1.483,2.935,'#fff9e9');
  }
  scenery.add(p.group());
  return {scenery,blades};
}
export function cottage(mats,layout){
  const base=new T.Group();
  const trees=[],frames=posts(mats);
  const {scenery:grass,blades}=garden(mats,trees);
  const floor=floors(mats,layout);
  base.add(grass,floor);
  const partitions=H.walls.map((w,i)=>panel(mats,w,i,layout.walls));
  base.add(...partitions,...frames.map(f=>f.obj));
  return {base,partitions,trees,frames,blades};
}

// Test the sight line, not just which side the eye occupies. This also
// handles oblique views through both doorways without hiding the far wall.
export function blocks(rect,height,eye,target,padding=.065){
  let near=.002,far=.995;
  for(const [axis,dim] of [['x','w'],['z','d']]){
    const n=eye[axis]-target[axis],start=rect[axis]-target[axis],half=rect[dim]/2+padding;
    if(Math.abs(n)<1e-6){
      if(Math.abs(start)>half)return false;
      continue;
    }
    const t1=(start-half)/n,t2=(start+half)/n;
    near=Math.max(near,Math.min(t1,t2));far=Math.min(far,Math.max(t1,t2));
    if(near>far)return false;
  }
  return target.y+(eye.y-target.y)*near<height+.19;
}
