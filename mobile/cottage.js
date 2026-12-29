import * as T from '../renderer/three.js';
import {Craft,daisy,palette,pot} from './craft.js';
import {borders,meadow,wetWindow,roofAir} from './orchard.js';
import {envelope,windmill} from './eaves.js';
import {horizon} from './horizon.js';
import {customFloor,stairModel,rails,doorPost} from './blueprintModels.js';
import {fitSash,bindSashes} from './sashes.js';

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
function panel(mats,wall,i,style,kind,deck=0){
  const p=new Craft(mats,'wall'),w=wall.along?wall.w:wall.d;
  const base=fill[style],foot=wood[style],heading=wall.along?(wall.z>3?Math.PI:0):(wall.x>0?-Math.PI/2:Math.PI/2);
  const cx=Math.cos(heading),sz=Math.sin(heading);
  const panes=wall.outer?H.windows.filter(p=>Math.abs((p.x-wall.x)*sz+(p.z-wall.z)*cx)<.28&&
    Math.abs((p.x-wall.x)*cx-(p.z-wall.z)*sz)<w*.5):[];
  const size=wall.window?w-.23:panes[0]?.w||0;
  const windows=wall.window?[0]:panes.map(p=>(p.x-wall.x)*cx-(p.z-wall.z)*sz).sort((a,b)=>a-b);
  const bays=[];
  let a=-w/2;
  p.b(0,.53,0,w,1.06,.12,base);
  for(const cx of [...windows,Infinity]){
    const right=cx===Infinity?w/2:cx-size/2;
    if(right>a)p.b((right+a)/2,1.705,0,right-a,1.29,.12,base);
    if(cx===Infinity)break;
    for(const s of [-1,1]){
      p.b(cx+s*size*.5,1.705,0,.093,1.385,.24,white,.025);
      if(!wall.outer)p.b(cx+size*.242*s,1.71,0,.035,1.32,.12,white,.008);
    }
    if(wall.outer){
      const sill=panes.find(s=>Math.abs((s.x-wall.x)*Math.cos(heading)-(s.z-wall.z)*sz-cx)<.001);
      bays.push(fitSash(p,cx,sill,deck));
    }else{
      p.b(cx,1.71,0,.053,1.32,.16,white);
      p.b(cx,1.702,0,size,.049,.16,white);
    }
    p.surface='wood';
    timber(p,cx,1.047,.046,size+.213,.089,.362);
    // A projecting oak lip below the outer track supports the dove's feet
    // and the corn even while both lights slide completely shut.
    if(wall.outer)timber(p,cx,1.047,-.242,size+.112,.089,.24);
    timber(p,cx,2.362,0,size+.168,.089,.192);
    if(wall.outer){
      p.surface='curtain';
      // Gathered curtains with a pair of brass tassels.
      const [main,light,,pale]=palette[kind==='dog'?[2,0,5][i%3]:[0,1,3][(style+i)%3]];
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
      const bay=bays.at(-1);
      for(let i=bay.after;i<p.finishes.length;i++)if(p.finishes[i]===22)p.finishes[i]=32+bay.index;
      if(i%2)pot(p,cx-.31*size,1.102,.167,.23,'#b06549');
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
  }
  timber(p,0,2.774,0,w+.068,.147,.208);
  for(const side of [-1,1])p.b(side*(w*.5-.048),1.35,0,.097,2.71,.162,'#be8553');
  const g=p.group();
  if(bays.length)bindSashes(g,bays,wetWindow(mats,bays));
  g.rotation.y=heading;g.position.set(wall.x,0,wall.z);
  g.userData.bounds={...wall,y:H.blueprint.height*deck,h:2.84};
  return g;
}
function floors(mats,layout){
  const p=new Craft(mats,'wood'),base=new T.Color(wood[layout.floor]);
  p.b(0,-.075,-2,16.85,.138,11.225,'#a26846');
  p.surface='plank';
  for(let row=0;row<35;row++){
    const z=-7.44+row*.32;
    for(let col=-1;col<11;col++){
      const start=1.6*col-8.4+.53*(row%3),a=Math.max(start,-8.4),b=Math.min(start+1.598,8.4);
      if(b<=a)continue;
      const tint=base.clone().multiplyScalar(.941+.098*Math.cos(13*row+col*8));
      p.b((a+b)/2,-.006,z,b-a,.012,.317,tint);
    }
  }
  // Hand-glazed tiles sit below the carpet and foot contact planes.
  p.surface='stone';
  p.b(5.35,.0014,-4,6.1,.001,7.2,'#af9983');
  p.surface='tile';
  for(let x=0;x<13;x++)for(let z=0;z<16;z++){
    const a=2.3+(x+.5)*6.1/13,b=-7.6+(z+.5)*.45;
    p.b(a,.0028,b,6.1/13-.007,.003,.443,(x+z)%2?'#f0e2c8':'#fff4d9');
    if(x*z){
      p.surface='glaze';
      p.b(a-6.1/26,.0051,b-.225,.085,.001,.085,(x+z)%2?'#709f98':'#87afa4',0,0,.7854);
      p.surface='tile';
    }
  }
  p.surface='metal';
  p.b(2.3,.005,-1.86,.070,.009,1.523,'#d9a06d');
  p.b(2.3,.005,-5.3,.070,.009,1.523,'#d9a06d');
  // A small brass rail where the timber flooring meets the garden path.
  p.b(0,.004,3.575,2.21,.01,.128,'#ecbc72');
  for(const w of H.walls)p.shadow(w.x,w.z,w.w+.84,w.d+.84,.38,.002);
  return p.group();
}
function posts(mats,layout,deck=0){
  const result=[];
  for(const d of H.doorsFor(layout,deck)){
    if(d.outer===false){result.push(doorPost(mats,d,deck));continue;}
    const front=d.z===3.6;
    for(const sign of [-1,1]){
      const x=d.x+(front?1.064*sign:0),z=d.z+(front?0:sign*.735);
      const p=new Craft(mats,'wood');
      p.b(x,1.372,z,.14,2.746,.154,'#be8055');
      p.b(x,.168,z,.181,.333,.193,'#a26945');
      const obj=p.group(),bounds={x,z,w:.181,d:.193,h:2.75,y:H.blueprint.height*deck};
      obj.userData.bounds=bounds;
      result.push({obj,...bounds});
    }
  }
  return result;
}
// A laminated, bevelled wooden base gives the whole garden a real edge
// even on a tall phone. Nothing beyond it is in the navigation mesh.
function plinth(p){
  function layer(w,d,y,height,r,lip,tint,surface='wood'){
    const s=new T.Shape(),a=w/2,b=d/2;
    s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);
    s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);
    s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);
    s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
    const g=new T.ExtrudeGeometry(s,{depth:height,bevelEnabled:true,bevelSegments:3,
      bevelThickness:lip,bevelSize:lip,curveSegments:8});
    // Craft applies a subtle tint in the source mesh's unit Y range.
    g.scale(1,1/d,1);
    p.surface=surface;p.cast(g,0,y-height-lip,8.4,1,d,1,tint,-Math.PI/2);g.dispose();
  }
  layer(21.02,36.54,-.038,.214,2.24,.118,'#88b460','grass');
  layer(21.53,37.02,-.217,.174,2.39,.066,'#efbf82');
  layer(21.41,36.89,-.469,.793,2.35,.066,'#a66a41');
  layer(21.60,37.06,-.633,.082,2.406,.03,'#f6c882','metal');
  layer(21.57,37.027,-1.183,.182,2.406,.078,'#774636');
  p.shadow(.1,8.7,41,58,.37,-1.95);
  p.shadow(.28,9.3,34,53,.49,-1.91);
  p.surface='metal';p.b(0,-.774,26.95,1.691,.577,.104,'#efb35f',.045);
  for(const side of [-1,1])p.e(.694*side,-.775,27.028,.1,.1,.063,'#ffe4b0');
  p.e(0,-.831,27.017,.281,.21,.04,'#a66337');
  for(let i=0;i<4;i++)p.e((i-1.5)*.133,-.667-.073*Math.abs(i-1.5),27.017,.105,.125,.04,'#a66337');
}
function garden(mats,trees){
  let p=new Craft(mats,'grass');
  const scenery=new T.Group();
  const leaf=['#799b57','#9bbb63','#689561','#bfd77a','#a2c45c'];
  let seed=3020;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  plinth(p);
  p.distant=true;
  p.surface='grass';
  p.b(0,-.097,12.6,17.09,.18,18.17,'#9ec265');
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
  p.distant=true;
  // Leave wide gaps to see the bobber and a lower pair of posts at each
  // fishing access. The fishing piers start at the outside of the lawn.
  const gate=i=>i===2||i===4||i===5||i===8;
  for(let i=0;i<67;i++){
    const x=-8.283+.251*i,h=.562+.03*Math.cos(i*1.162);
    if(gate(Math.round(x/1.524)+5))continue;
    p.b(x,h/2,10.856,.179,h,.068,i%4?'#f5dfae':'#eed3a6',.02);
    p.c(x,h+.047,10.856,.254,.161,.096,'#ffedc1',.001,4,0,.785);
    for(const y of [.185,.497])p.e(x,y,10.812,.021,.021,.012,'#cc9359');
  }
  for(let i=0;i<11;i++){
    const x=(i-5)*1.524;
    if(!gate(i))for(const h of [.185,.507])p.b(x,h,10.905,1.53,.122,.076,'#e3ae6f');
    p.b(x-.762,.351,10.91,.148,.762,.127,white);
    p.c(x-.762,.785,10.91,.207,.193,.207,trim,0,4);
  }
  p.b(8.382,.351,10.91,.148,.762,.127,white);
  p.c(8.382,.785,10.91,.207,.193,.207,trim,0,4);
  p.surface='powder';
  for(let j=0;j<11;j++){
    if(gate(j))continue;
    p.e((j-5)*1.524,.568,10.901,1.54,.032,.118,'#f7fbff');
    for(let k=-1;k<=1;k++)
      p.e((j-5)*1.524+k*.47,.011,10.686,.722,.052,.417,'#e1edff',0,.227*k);
  }
  // Warm glass drops on a slack wire, batched with the fence. No point
  // lights, shadow maps or per-bulb draws are needed at dusk.
  for(let i=0;i<11;i++){
    if(gate(i))continue;
    const x=(i-5)*1.524,wire=t=>[x+t*.762,.597+.179*t*t,10.767+.042*t*t];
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
  fence.position.z=10.8;
  scenery.add(fence);
  trees.push({obj:fence,x:0,z:21.71,w:17.16,d:.16,h:.89,rail:true});
  for(const s of [-1,1]){
    const post=new Craft(mats,'wood');
    for(let i=0;i<68;i++){
      const x=s*8.503,z=3.876+i*.264;
      post.b(x,.189,z,.066,.414,.173,white);
      post.c(x,.429,z,.134,.144,.221,white,.016,4,0,.785);
    }
    for(const y of [.147,.343])post.b(s*8.565,y,12.622,.094,.087,18.06,'#dfa46a');
    post.surface='powder';
    for(let j=0;j<30;j++){
      post.e(s*8.56,.393,3.95+j*.585,.156,.041,.707,'#f2f7ff');
      post.e(s*8.422,.016,4.072+j*.55,.273,.052,.836,'#e1edff',0,s*.13);
    }
    const obj=post.group();
    scenery.add(obj);trees.push({obj,x:s*8.514,z:12.59,w:.19,d:18.19,h:.56,rail:true});
  }
  // An orchard around the outer rim. Use short arcs for frustum culling,
  // and trim only the tall trees when orbiting over the gate.
  for(let i=0;i<56;i++){
    p=new Craft(mats,'leaf');
    p.distant=true;
    const a=4*(i%14)/14-2,k=Math.floor(i/14),side=k<2?1:-1;
    const x=k%2?side*(9.763+.165*random()):4.473*a;
    const z=k%2?6.21+7.38*a:side>0?26.05+.07*random():-8.97-.207*random();
    if(k===0)continue;
    const r=random()*.576+.65,bush=i%4!==1||z>10.83;
    p.shadow(x,z,3.458*r,3.227*r,.48,-.033);
    if(bush){
      for(let j=-1;j<=1;j++){
        const cx=x+j*.39,cz=z+.292*Math.sin(j*3.4+i);
        p.e(cx,.181,cz,.79*r,.74*r,.82*r,leaf[(i+j+5)%5]);
        p.e(cx+.27,.33,cz-.24,.54*r,.706*r,.695*r,leaf[(i+j+3)%5]);
      }
    }
    else p.e(x+Math.cos(a)*.884,.15,z-Math.sin(a)*.884,1.41*r,.885*r,1.099*r,leaf[i%5]);
    if(bush){
      const obj=p.group();scenery.add(obj);
      trees.push({obj,x,z,w:1.78*r,d:1.86*r,h:.28+.76*r,low:true});continue;
    }
    const y=1.851+random()*1.413;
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
    // Keep fruit and foliage out of windows even when wind bends branches.
    obj.position.set(x*.481,0,z*.481);
    obj.scale.set(.519,.88,.519);
    scenery.add(obj);trees.push({obj,x,z,w:3.89,d:3.81,h:y+1.91});
  }
  return {scenery,blades};
}
export function cottage(mats,layout,previous){
  const base=new T.Group();
  // Interior edits never rebuild the large orchard, meadow and distant sky.
  // Reparent the reusable batches before HomeView disposes the previous room.
  const kind=H.styleOf(layout),trees=previous?.trees||[],frames=posts(mats,layout);
  const {scenery:grass,blades}=previous?{scenery:previous.grass,blades:previous.blades}:garden(mats,trees);
  const floor=layout.plan?customFloor(mats,layout.plan,0,wood[layout.floor]):floors(mats,layout);
  const surroundings=previous?.kind===kind?previous.surroundings:horizon(mats,kind);
  base.add(grass,floor,surroundings);
  const walls=H.wallsFor(layout);
  const partitions=walls.map((w,i)=>panel(mats,w,i,layout.walls,kind));
  base.add(...partitions,...frames.map(f=>f.obj));
  let loft,stairs;
  if(layout.plan?.stairs){
    stairs=stairModel(mats,layout.plan);
    loft=new T.Group();
    loft.position.y=H.blueprint.height;
    loft.walls=H.wallsFor(layout,1);
    loft.frames=posts(mats,layout,1);
    loft.partitions=loft.walls.map((w,i)=>panel(mats,w,i,layout.walls,kind,1));
    loft.floor=customFloor(mats,layout.plan,1,wood[layout.floor]);
    loft.rails=rails(mats,layout.plan);
    loft.add(loft.floor,loft.rails,...loft.partitions,...loft.frames.map(f=>f.obj));
    base.add(stairs,loft);
  }
  const shell=previous?.kind===kind&&!!previous.loft===!!loft?previous.shell:envelope(mats,kind,!!loft);
  const mill=previous?.mill||windmill(mats);
  if(!shell.smoke){shell.smoke=roofAir(mats,shell.chimney);shell.group.add(shell.smoke);}
  base.add(shell.group,mill.obj);
  if(!previous)trees.push(mill);
  const bays=[...partitions,...(loft?.partitions||[])].flatMap(g=>g.bays||[]);
  return {base,kind,grass,floor,walls,partitions,trees,frames,blades,shell,mill,surroundings,stairs,loft,bays};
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
