import * as T from '../renderer/three.js';
import {Craft,release} from './craft.js';
import {neighbourSite} from './horizon.js';

const H=globalThis.QPetHabitat;
const cream='#ffedc3',oak='#875637',honey='#ffb44b';
const side=[-1,1];

// The companion's house is a single distant batch, never a second active
// simulation. It shares the sun, seasons, lights and snow with the player.
function cottage(mats,style,loft,cliff){
  const p=new Craft(mats,'stone'),cat=style==='cat';
  p.distant=true;
  const roof=cat?'#438682':'#c35837',ridge=cat?'#245863':'#773c33',paint=cat?'#ffe6b7':'#edb46a';
  const level=loft?1.32:0,top=1.59+level,rise=cat?1.24:.93;
  if(cliff){
    p.c(0,-2.65,0,11.95,4.71,9.48,'#bfa67c',.82,13);
    for(let i=0;i<9;i++){
      const angle=i*2.39996;
      p.e(5.24*Math.cos(angle),-3.93,4.32*Math.sin(angle),2.13,1.89,1.84,i%2?'#aaa692':'#d9c092');
    }
  }
  p.surface='grass';
  p.c(0,-.39,0,10.42,.78,8.68,'#93b15b',.94,19);
  p.surface='stone';
  for(let i=0;i<5;i++)p.c(.1*Math.sin(3.6*i),.027,2.06+i*.421,.91,.077,.39,i%2?cream:'#dfbe8c',.96,8);
  p.c(0,.015,-.16,7.48,.089,4.51,'#845e40',.95,15);
  p.surface='wall';
  p.b(0,top*.5,-.19,6.42,top,3.85,paint);
  p.surface='wood';
  for(const s of side){
    p.b(s*3.175,top*.5,1.738,.143,top,.134,oak);
    p.b(s*3.21,top*.5,-2.08,.149,top,.131,oak);
  }
  if(loft)p.b(0,1.47,-.19,6.66,.13,4.01,cream);
  // Main ridge and white eaves, facing the same direction as the real home.
  const pitch=Math.atan2(rise,2.22),run=Math.hypot(rise,2.22);
  const ends=new T.Shape([new T.Vector2(-1.925,-.06),new T.Vector2(0,rise),new T.Vector2(1.925,-.06)]);
  ends.closePath();
  const attic=new T.ExtrudeGeometry(ends,{depth:6.45,bevelEnabled:false});
  p.cast(attic,-3.225,top,-.19,1,1,1,paint,0,Math.PI/2);
  attic.dispose();
  for(const s of side){
    p.surface='slate';
    p.b(0,top+.5*rise,-.19+s*1.11,7.11,.161,run+.1,roof,0,s*pitch);
    p.surface='wood';
    p.b(0,top-.02,-.19+s*2.22,7.17,.158,.134,cream);
    for(const r of side)p.b(r*3.53,top+rise*.5,-.19+s*1.11,.106,.173,run+.11,cream,0,s*pitch);
  }
  p.c(0,top+rise+.06,-.19,.21,7.21,.21,ridge,1,8,0,0,Math.PI/2);
  const outline=cat?[[-1.32,0],[-.86,1.62],[-.2,1.19],[.2,1.19],[.86,1.62],[1.32,0]]:
    [[-1.52,0],[0,1.13],[1.52,0]];
  const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));
  shape.closePath();
  const gable=new T.ExtrudeGeometry(shape,{depth:2.93,bevelEnabled:false});
  p.cast(gable,0,top-.14,-.53,1,1,1,paint);gable.dispose();
  for(let i=1;i<outline.length;i++){
    const [x,y]=outline[i-1],[a,b]=outline[i],angle=Math.atan2(b-y,a-x);
    const length=Math.hypot(a-x,b-y)+.145;
    p.surface='slate';
    p.b((x+a)*.5,top-.061+(y+b)*.5,.935,length,.125,3.15,roof,0,0,0,angle);
    p.surface='wood';
    p.b((x+a)*.5,top-.058+(y+b)*.5,2.533,length,.135,.097,cream,0,0,0,angle);
  }
  const badge=top+.309;
  p.c(0,badge,2.43,.877,.08,.877,ridge,1,14,Math.PI/2);
  p.surface='bulb';
  p.c(0,badge,2.482,.708,.037,.708,honey,1,14,Math.PI/2);
  p.surface='wood';
  if(cat){
    p.c(.139,badge+.072,2.506,.555,.042,.555,ridge,1,12,Math.PI/2);
    p.e(.19,badge+.103,2.549,.11,.23,.025,cream);
  }else{
    p.e(0,badge-.087,2.527,.362,.244,.049,ridge);
    for(let j=0;j<4;j++){
      const a=(j-1.5)*.68;
      p.e(Math.sin(a)*.224,badge+.201*Math.cos(a),2.527,.106,.138,.03,ridge,0,0,-a);
    }
  }
  p.b(0,.737,1.773,.961,1.442,.124,ridge);
  p.b(0,.691,1.849,.789,1.323,.052,roof);
  for(const s of side){
    p.b(s*.654,.762,2.237,.104,1.516,.121,cream);
    for(const y of loft?[.837,2.163]:[.837]){
      for(const xx of [1.478,2.56]){
        const x=s*xx;
        p.surface='wood';
        p.b(x,y,1.767,.807,.865,.08,oak);
        p.surface='pane';
        p.b(x,y,1.812,.692,.773,.052,honey);
        p.surface='wood';
        p.b(x,y,1.874,.062,.825,.103,cream);
        p.b(x,y+.053,1.871,.741,.068,.119,cream);
        p.b(x,y-.408,1.862,.915,.131,.247,cat?ridge:roof);
      }
      p.surface='pane';
      for(const t of side)p.b(3.222*s,y,-.273+t*.87,.051,.768,.818,honey);
    }
    if(!cat){
      p.surface='wood';
      p.b(s*1.966,.49,2.244,2.27,.084,.094,cream);
      for(let j=0;j<7;j++)p.b(s*(.931+j*.355),.25,2.244,.084,.49,.096,cream);
    }
    // A little yard, woods at the back and a hedge following the shore.
    for(let i=0;i<3;i++){
      const x=s*(3.761-i*.44),z=-1.79-i*.43,h=1.97+Math.sin(i*5+s)*.61;
      p.surface='wood';
      p.c(x,h*.19,z,.203,h*.38,.21,oak,.79,6);
      p.surface='leaf';
      p.c(x,h*.646,z,h*.59,h*.828,h*.59,i%2?'#2c775c':'#568559',.071,7);
      p.c(x,h*.953,z,h*.445,h*.676,h*.445,i%2?'#478f64':'#81a558',.01,7);
      p.e(s*(1.217+i*.674),.295,3.265-.202*i,.96,.677,.822,i%2?'#89b055':'#789c48');
    }
  }
  const flue=top+rise+.791;
  p.surface='stone';
  p.b(1.92,(top+flue)*.5,-1.46,.535,flue-top,.47,'#b3614b');
  p.b(1.92,flue,-1.46,.674,.146,.612,'#f6cd9e');
  p.b(1.92,flue+.074,-1.46,.414,.026,.337,'#563828');
  const group=p.group();
  group.name=cat?'Distant moon house':'Distant paw lodge';
  group.userData.noSun=true;
  group.position.set(neighbourSite.x,-1.26,neighbourSite.z);
  group.rotation.y=.527;
  return group;
}

export function updateNeighbour(view,layout){
  const room=view.room;
  const valid=layout&&layout.kind!==view.layout.kind&&['cat','dog'].includes(layout.kind);
  const style=valid?H.styleOf(layout):null,loft=!!layout?.plan?.stairs;
  const key=valid?style+(loft?'2':'1'):'';
  if(key===room.neighbourKey)return;
  room.neighbourKey=key;
  if(room.neighbour)release(room.neighbour);
  room.neighbour=valid?cottage(view.mats,style,loft,H.styleOf(view.layout)==='dog'):null;
  if(room.neighbour)room.base.add(room.neighbour);
}
