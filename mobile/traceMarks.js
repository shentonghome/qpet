import * as T from '../renderer/three.js';
import {catalog} from '../renderer/catalog.js';
import {makeLovie} from '../renderer/lovies.js';
import {Craft,release} from './craft.js';
import {finish} from './surfaces.js';
import {materialAt} from './footfalls.js';
const H=globalThis.QPetHabitat;
const coats={
  siamese:['#f5ddba','#70483b'],british:['#efb459','#fff5dd'],orange:['#ef973d','#ffe5b7'],
  american:['#979193','#43363c'],calico:['#fff7e9','#e18a4b','#463132'],tuxedo:['#383246','#fffbf6'],
  ragdoll:['#fff4e3','#a37e6b'],devon:['#c29e78','#f9ebb5'],husky:['#788699','#f7eef1'],
  golden:['#eab360','#ffe7b2'],bichon:['#fffdf4','#f0e2d8'],collie:['#362f37','#fffcf6'],
  samoyed:['#fff9ec','#ece3da'],shiba:['#d47737','#ffdfae'],yorkie:['#e9ba71','#fff2ce']
};
const landing={
  sofa:[-.43,.23],bed:[.46,.52],nest:[.17,.08],cushion:[-.18,.05],bench:[.36,.11],
  tree:[.23,-.24],rug:[.36,.23],mat:[.29,.17],round:[-.35,.01],tent:[-.26,.32],box:[.213,.24]
};
const toyCorners={
  sofa:[-.63,.31],bed:[.572,.455],bench:[.574,.064],desk:[-.604,.243],tree:[-.321,.255],
  table:[-.428,.16],rug:[-.8,.415],mat:[.36,-.173],round:[.638,.32],tent:[.526,.538],box:[.272,.264]
};
// The visual floor has sharp boundaries. Use the same material map as
// paw sounds, then clear the glaze, rug stitching and door thresholds.
export function groundAt(layout,spot){
  const {x,z}=spot,surface=materialAt(layout,spot);
  const trim=Math.abs(x)<1.105&&Math.abs(z-3.575)<.064||
    Math.abs(x-2.3)<.035&&Math.abs(z+1.86)<.762;
  const y=surface==='fabric'?.024:trim?.012:surface==='stone'?.022:
    surface==='grass'?-.003:surface==='tile'?.007:.003;
  return {surface,y};
}
// Read the actual cover, including the quilt ridges, curved cushion and
// raised stitching. All raycasts use a local proxy: never change live meshes.
export function surface(furniture){
  const face=furniture.children.find(c=>c.isMesh&&c.geometry?.getAttribute('finish'));
  if(!face)return ()=>null;
  const mesh=new T.Mesh(face.geometry,face.material);
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  return (x,z,ceiling=2.1)=>{
    ray.ray.origin.set(x,ceiling,z);
    return ray.intersectObject(mesh,false)[0]?.point.y??null;
  };
}
// Four deterministic tufts per cushion at most. A recoloured or replaced
// piece gets a new mesh, and the old sample heights can be collected.
const tuftHeights=new WeakMap();
function tuft(p,item,breed,mark,site){
  const [x,z]=landing[item.type],tints=coats[breed]||coats.siamese;
  const long=catalog.byId[breed]?.coat==='long';
  let heights=tuftHeights.get(site),find;
  if(!heights)tuftHeights.set(site,heights=[]);
  p.surface='plush';
  for(let i=0;i<mark.n;i++){
    const dx=x+.034*Math.sin(i*2.41),dz=z+.023*Math.cos(i*3.63);
    if(i>=heights.length)heights[i]=(find||=surface(site))(dx,dz,H.catalog[item.type].h+.068);
    const y=heights[i];
    if(y===null)continue;
    // Sparse curves with turned-up ends keep a tuft legible in close-up.
    for(let j=0;j<7;j++){
      const angle=i*.72+j*.123,length=(long?.037:.024)*(.84+.145*Math.sin(j*1.24));
      const warp=length*Math.sin(angle),weft=length*Math.cos(angle);
      const a=dx+.0027*j,b=dz+.005*Math.cos(j*3.8);
      const strand=[[a-warp,y+.001,b-weft],[a-warp*.64,y+.004,b-.31*weft],
        [a+.23*weft,y+.005,b+.19*weft],[a+warp*.81+weft*.31,y+.003,b+.58*weft],
        [a+warp+.23*weft,y+.005+.004*Math.sin(j),b+weft-.25*warp]];
      const tint=new T.Color(tints[(i+j)%tints.length]).lerp(new T.Color(tints[0]),.61);
      p.cord(strand,.00102+.00027*Math.cos(j),tint,false,8);
    }
  }
}
function fray(p,count){
  // Tufts of sisal follow the radius of the tree's front ropes. Only the
  // outer fibres lift; the wooden support is left intact.
  p.surface='pile';
  for(let i=0;i<count;i++){
    const side=i%2?1:-1,mid=.389*side,y=.305+.14*(i===3?2:i%2)-.076*(i===2);
    for(let j=-1;j<=1;j++){
      const points=[];
      for(let k=0;k<5;k++){
        const a=j*.21+k*.101-.25+i*.135;
        points.push([mid+Math.sin(a)*.087,y-.034*k+.012*j,.296+.087*Math.cos(a)]);
      }
      p.cord(points,.0049,'#995124',false,7);
      const [x0,y0,z0]=points[2],[x,y1,z]=points[3];
      p.cord([[x0,y0,z0],[x-.003,y1+.017,z+.013],[x+.019,y1,z+.022],[x+.022,y1-.023,z+.013]],
        .0031,'#ffdfa0',false,7);
    }
  }
}
export function softToy(mats,breed){
  // Reuse the exact animal-specific pattern from the bedtime animation,
  // but receive the room's window, shadow and hearth light.
  const toy=makeLovie(breed),mesh=toy.children[0];
  mesh.material.dispose();
  mesh.material=mats.china;
  const geo=mesh.geometry;
  geo.setAttribute('finish',new T.Uint8BufferAttribute(new Uint8Array(geo.attributes.position.count).fill(finish.pile),1));
  geo.computeBoundingBox();
  toy.userData.height=geo.boundingBox.max.y;
  return toy;
}
function makeDen(mats,breed,item,site,layout){
  const toy=softToy(mats,breed),[x,z]=toyCorners[item.type]||[0,0];
  let y=toyCorners[item.type]?surface(site)(x,z,H.catalog[item.type].h+.074):null;
  const sign=x>0?1:-1,onShelf=y!==null;
  let px=x,pz=z;
  if(y===null){
    // For the small round beds place it *beside* the nest, not on its rim.
    const d=H.catalog[item.type],options=[[d.w*.44,d.d/2+.112],[-d.w*.43,d.d/2+.122],[d.w/2+.113,0],[-d.w/2-.111,0]];
    const blocks=[...H.walls,...H.doors,...H.fields(layout).plots,...H.landmarks,...layout.items.filter(f=>f!==item&&H.solid(f)).map(H.box)];
    const at=options.find(([a,b])=>{
      const q=H.local(item,a,b),margin=.087;
      if(q.x<H.bounds.l+margin||q.x>H.bounds.r-margin||q.z<H.bounds.b+margin||q.z>H.bounds.f-margin)return false;
      return !blocks.some(rect=>Math.abs(q.x-rect.x)<margin+rect.w/2&&Math.abs(q.z-rect.z)<margin+rect.d/2);
    });
    if(!at){release(toy);return null;}
    [px,pz]=at;
    y=groundAt(layout,H.local(item,px,pz)).y;
  }
  const p=new Craft(mats);
  p.shadow(px,pz,.22,.143,.51,y+.004);
  const group=p.group();group.add(toy);
  toy.rotation.set(-.152,-.45*sign,.087*sign,'YXZ');
  toy.scale.setScalar(.228);toy.position.set(px,y+toy.userData.height*.22,pz);
  group.userData={toy,spot:H.local(item,px,pz),y,onShelf};
  return group;
}

export class KeepsakeMarks{
  rows=[];
  constructor(parent,mats){this.parent=parent;this.mats=mats;}
  reset(){
    for(const row of this.rows)release(row.group);
    this.rows.length=0;this.layout=this.den=null;
    this.breed=this.fur=this.scratch=this.toy=undefined;
  }
  rebuild(layout,breed,row,view){
    // A visit sends a fresh copy of all memories over the bridge. Reuse
    // matching meshes and rebuild only the tuft or post that changed.
    const previous=this.rows,sameLayout=this.layout===layout,onShelf=this.den?.group.userData.onShelf;
    this.rows=[];this.den=null;this.layout=layout;this.breed=breed;
    this.fur=row?.fur;this.scratch=row?.scratch;this.toy=row?.toy;
    const keep=(item,kind,build,reuse=true)=>{
      const key=breed+'/'+item.type+'/'+kind;
      const index=reuse?previous.findIndex(entry=>entry.id===item.id&&entry.key===key):-1;
      let entry;
      if(index>=0)entry=previous.splice(index,1)[0];
      else{
        const group=build();
        if(!group)return null;
        this.parent.add(group);
        entry={id:item.id,key,group};
      }
      this.rows.push(entry);
      return entry;
    };
    if(row)for(const f of layout.items){
      const home=view.furniture.get(f.id);
      if(!home)continue;
      const mark=row.fur?.find(m=>m.id===f.id&&m.type===f.type);
      const wear=row.scratch?.find(m=>m.id===f.id&&m.type===f.type);
      if(wear||mark)keep(f,(mark?.n||0)+'/'+(wear?.n||0),()=>{
        const p=new Craft(this.mats,'plush');
        if(mark&&landing[f.type])tuft(p,f,breed,mark,home);
        if(wear&&f.type==='tree')fray(p,wear.n);
        return p.group();
      });
      if(row.toy?.[0]?.id===f.id&&row.toy[0].type===f.type){
        this.den=keep(f,'toy',()=>makeDen(this.mats,breed,f,home,layout),sameLayout||!!onShelf);
      }
    }
    for(const {group} of previous)release(group);
  }
  update(layout,actor,walk,settings,view){
    const row=layout.traces?.[actor.breed];
    if(this.layout!==layout||this.breed!==actor.breed||this.fur!==row?.fur||this.scratch!==row?.scratch||this.toy!==row?.toy)
      this.rebuild(layout,actor.breed,row,view);
    for(const {id,group} of this.rows){
      const home=view.furniture.get(id);
      group.visible=!!home?.visible;
      if(!group.visible)continue;
      group.position.copy(home.position);group.rotation.copy(home.rotation);
      if(group===this.den?.group){
        const {spot,y,toy}=group.userData;
        const {x,z}=toy.position,c=Math.cos(group.rotation.y),s=Math.sin(group.rotation.y);
        spot.x=group.position.x+c*x+s*z;spot.z=group.position.z+c*z-s*x;
        const close=Math.abs(walk.at.y-y)<.17&&H.gap(spot,walk.at)<.312;
        group.visible=!close&&!actor.lastPose?.lovie&&!['teddy','blanket'].includes(settings.story?.id);
      }
    }
  }
}
