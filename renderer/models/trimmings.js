// The head socket follows the crown, independent of the ear bones and necklace.
import { TAU, smooth, V } from '../math.js';
import { CubicBezierCurve3 } from '../three.js';
import { hairJewels } from './jewels.js';
const {sin,cos}=Math;
export function trimHair(studio,head,face) {
  const {group,oval,velvet,fabric,gold,smoothMat,fur,tube,cream,ivory,sand,mix,S,rgb}=studio;
  const york=S.breed==='yorkie';
  const color=S.band[0], tint=rgb(color), trim=rgb(S.band[1]);
  if(york) {
    // The part is close to the crown. Tapered locks in front of the ears
    // bow out before curving back to the chin, following a brushed fringe.
    const {grid,mul,cocoa}=studio;
    const caramel=mix(cocoa,sand,.63);
    function lock(s,curve,width,depth,root,tip,count) {
      const path=new CubicBezierCurve3(...curve.map(([x,y,z])=>V(s*x,y,z)));
      const brush=grid(head,30,26,(u,t)=>{
        const center=path.getPoint(t);
        const n=path.getTangent(t);
        const a=u*TAU;
        const streak=sin(12*a+.46*t)+.494*sin(21*a+.67*t);
        const f=(.966+.034*streak)*Math.pow(Math.max(0,sin(t*Math.PI)),.467)*(.76+.427*t);
        const side=width*f*sin(a);
        const c=mul(mix(root,tip,smooth(.061,1.04,t+.072*streak)),.964+.039*streak);
        return [center.x+n.y*side,center.y-n.x*side,center.z+depth*f*cos(a),c];
      },velvet);
      fur(brush,count,.091,(p,n,d)=>{
        d.set(.153*s*cos(3*p.y),-1,.033);
        return .868;
      });
    }
    for(const s of [-1,1]) {
      lock(s,[[.81,.995,-.083],[1.241,.668,.082],[1.387,-.193,.294],[1.063,-.747,.319]],
        .301,.268,caramel,cream,5100);
      lock(s,[[.254,.918,.271],[1.258,.893,.474],[1.024,-.049,.765],[.747,-.944,.594]],
        .225,.191,sand,ivory,6100);
      lock(s,[[.683,.856,.28],[1.385,.658,.451],[1.074,-.56,.592],[1.39,-.525,.441]],
        .141,.127,cream,mix(ivory,cream,.451),3500);
      lock(s,[[.961,.216,.32],[1.111,-.203,.332],[.766,-.889,.23],[.428,-.968,.513]],
        .174,.153,caramel,cream,4100);
      lock(s,[[.053,.392,.875],[.084,.843,.714],[.393,.719,.723],[.747,.519,.702]],
        .12,.091,cream,ivory,2200);
      if(S.outfit.head!=='none') {
        lock(s,[[.003,.797,.351],[.096,1.317,.37],[.37,1.292,.066],[.532,.951,.055]],
          .187,.246,caramel,cream,3800);
      }
    }
  }
  if(S.outfit.head==='none')return null;
  const bow=S.outfit.head==='bow';
  const wreath=S.outfit.head==='wreath';
  const center=wreath||S.outfit.head==='tiara';
  const x=center||york?0:-.54,y=center?.87:york?.817:.693;
  const base=group(head,x,y,face.faceZ(x,y)+(york?.12:.065));
  base.rotation.set(-.39,york?0:-.29,york?-.052:.323);
  if(york&&!center)base.scale.setScalar(1.384);
  if(center)base.rotation.set(-.48,0,-.037);
  if(wreath){
    // A low crescent fitted between the ear roots. Keep the individual
    // petals under the socket so the existing sleep clearance still works.
    tube(base,[[-.71,-.126,-.14],[-.34,.028,.015],[0,.054,.05],[.33,.024,.015],[.71,-.128,-.14]],
      t=>.027+.006*sin(t*TAU*6),0xc99655,fabric,28,6);
    for(let i=-2;i<=2;i++){
      const x=i*.285,y=.062-.036*i*i,z=.068-.033*i*i;
      const r=i===0?.116:Math.abs(i)===2?.075:.094;
      for(let j=0;j<7;j++){
        const a=TAU*j/7+i*.16;
        const tint=i%2===0?0xfff8dc:0xffbeaa;
        oval(base,x+.79*r*sin(a),y+.79*r*cos(a),z+.022,.53*r,.86*r,.36*r,tint,velvet,12,9).rotation.z=-a;
      }
      oval(base,x,y,z+.068,.662*r,.625*r,.493*r,0xffae39,gold,14,9);
      oval(base,x-r*.191,y+r*.19,z+.068+.45*r,.162*r,.142*r,.09*r,0xffedbd,smoothMat,9,6);
    }
  } else if(bow) {
    for(const s of [-1,1]) {
      const wing=oval(base,.188*s,.026,0,.173,.16,.086,
        p=>mix(tint,trim,.22+.66*smooth(-.12,.126,p.y)),fabric,36,24,
        p=>{p.y*=1+.45*s*p.x/.173;p.z+=.024*cos(27*p.y);});
      wing.rotation.z=.22*s;
      tube(base,[[.086*s,.014,.084],[.198*s,.043,.102],[.283*s,.094,.072]],t=>.013*(1-.98*t),S.band[1],fabric,12,5);
      oval(base,s*.128,-.131,-.014,.077,.145,.04,color,fabric,24,16).rotation.z=s*.48;
    }
    oval(base,0,0,.041,.092,.113,.082,color,velvet,24,18);
    oval(base,0,0,.103,.063,.064,.031,0xffd582,gold,22,15);
  } else if(S.outfit.head==='flower') {
    for(let i=0;i<7;i++){
      const a=TAU*i/7;
      oval(base,.135*sin(a),.135*cos(a),.02,.082,.135,.051,
        p=>mix(ivory,trim,.36+.41*smooth(.102,-.07,p.y)),velvet,24,16).rotation.z=-a;
    }
    oval(base,0,0,.058,.093,.093,.072,0xffbb3f,smoothMat,28,20);
  }
  hairJewels(studio,base,S.outfit.head);
  // Each small piece has its own orientation. Cache its local corners so
  // that a bow can yield to the floor without lifting the sleeping animal.
  const corners=[];
  for(const part of base.children){
    part.updateMatrix();
    part.geometry.computeBoundingBox();
    const {min,max}=part.geometry.boundingBox;
    for(const i of [min.x,max.x])for(const j of [min.y,max.y])for(const k of [min.z,max.z])
      corners.push(V(i,j,k).applyMatrix4(part.matrix));
  }
  const home=base.position.clone(), scale=base.scale.x, anchor=V();
  base.settle=()=>{
    base.position.copy(home);
    base.scale.setScalar(scale);
    base.updateWorldMatrix(true,false);
    const m=base.matrixWorld.elements;
    const floor=studio.brush.contactFrame.value;
    const height=m[13]-floor.y;
    if(height>.88*floor.w)return;
    let depth=0;
    for(const p of corners)depth=Math.max(depth,-m[1]*p.x-m[5]*p.y-m[9]*p.z);
    const contact=.014*floor.w+depth-height;
    if(contact<=0)return;
    const squeeze=Math.min(.42,contact/Math.max(.001,depth));
    base.scale.setScalar(scale*(1-squeeze));
    const shift=contact-depth*squeeze;
    if(shift>0){
      anchor.setFromMatrixPosition(base.matrixWorld);
      anchor.y+=shift;
      base.position.copy(head.worldToLocal(anchor));
    }
  };
  return base;
}
