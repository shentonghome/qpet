import * as T from './three.js';
import {group,bead,stem,star} from './miniatures.js';
import {inlay} from './souvenirs.js';
import {TAU} from './math.js';

const {cos,sin}=Math;
const brass=0xe3a443,cream=0xffefcc,wood=0x995039,red=0xc24844,denim=0x3e4e77;

// An individual still life sits on the ledge opposite each hanging piece.
// Bake its small rigid parts once. The petals and chimes remain independent.
export function nookSouvenir(layer,id,palette){
  const ledge=group(layer,0,0,-.085);
  ledge.name='Miniature · '+id;
  function solid(geometry,color,x,y,z,angle=0){
    if(!geometry.index)geometry.setIndex(Array.from({length:geometry.attributes.position.count},(_,i)=>i));
    const part=new T.Mesh(geometry,new T.MeshPhongMaterial({color}));
    part.position.set(x,y,z);
    part.rotation.z=angle;
    ledge.add(part);
    return part;
  }
  function box(color,x,y,z,w,h,d,angle=0){
    return solid(new T.BoxGeometry(w,h,d),color,x,y,z,angle);
  }
  function pot(color,x,y,z,top,bottom,h,angle=0){
    return solid(new T.CylinderGeometry(top,bottom,h,24),color,x,y,z,angle);
  }
  function bud(color,x,y,r){
    for(let i=0;i<5;i++){
      const a=i*TAU/5;
      bead(ledge,color,x+.67*r*sin(a),y+.67*r*cos(a),.042,.46*r,.68*r,.3*r).rotation.z=.33-a;
    }
    bead(ledge,brass,x,y,.054,r*.38);
  }
  function hoop(x,y,z,r,w,color){
    return solid(new T.TorusGeometry(r,w,6,22),color,x,y,z);
  }
  const line=(pts,r=.007,color=brass)=>stem(ledge,color,pts,r);
  const jewel=(color,x,y,z,r)=>bead(ledge,color,x,y,z,r);
  if(id==='siamese'){
    // Lotus offering bowl, gilt rim and three frangipani blooms.
    pot(0xc8832e,0,-.061,0,.111,.061,.072);
    for(const y of [-.024,-.093])pot(brass,0,y,0,y<-.05?.07:.117,y<-.05?.07:.117,.016);
    for(const s of [-1,1])bead(ledge,palette.leaf,s*.075,.015,-.012,.042,.078,.017).rotation.z=-s*.79;
    bud(0xfff5e1,-.058,.017,.043);
    bud(0xfff9ec,.047,.031,.053);
    bud(0xffddb0,-.012,.083,.033);
  }else if(id==='calico'){
    for(let i=0;i<4;i++)pot(i%2?red:cream,0,-.081+i*.048,0,.061-.005*i,.066-.005*i,.048);
    pot(denim,0,.108,0,.068,.067,.017);
    pot(0xffc75d,0,.139,0,.039,.04,.051);
    pot(red,0,.185,0,.002,.062,.051);
    jewel(brass,0,.212,0,.009);
    for(const s of [-1,1])box(denim,s*.018,.137,.035,.005,.046,.005);
    box(denim,0,-.075,.064,.028,.055,.009);
    for(let i=0;i<3;i++)bead(ledge,[0x7397ba,0xd6efff],.05*i-.048,-.11+.005*i,.058,.067,.025,.048);
  }else if(id==='british'||id==='shiba'){
    if(id==='british'){
      pot(cream,0,-.008,0,.105,.061,.112);
      pot(brass,0,.046,0,.109,.109,.009);
      pot(wood,0,.047,0,.098,.098,.008);
      hoop(.102,.005,0,.046,.012,cream);
      pot(cream,0,-.073,0,.144,.112,.018);
      pot(brass,0,-.068,0,.144,.144,.006);
      bud(0xe06486,-.012,-.014,.029);
      for(const p of ledge.children.slice(-6))p.position.z+=.051;
    }else{
      pot(0x686478,0,-.103,0,.06,.099,.036);
      pot(0x9f9394,0,-.046,0,.037,.04,.089);
      pot(0x756c75,0,0,0,.09,.087,.023);
      box(0xffba58,0,.051,0,.101,.081,.101);
      for(const s of [-1,1])for(const d of [-1,1])box(wood,s*.054,.051,d*.054,.012,.09,.012);
      pot(0x494557,0,.123,0,.027,.125,.062);
      jewel(0xc39453,0,.165,0,.019);
    }
  }else if(id==='orange'||id==='american'||id==='ragdoll'){
    if(id==='orange'){
      pot(0xba6337,0,-.045,0,.107,.074,.097);
      hoop(0,.011,-.028,.094,.009,wood);
      for(let i=0;i<4;i++)pot(0xeaaa53,0,-.087+.024*i,0,.08+i*.009,.08+i*.009,.007);
    }else if(id==='ragdoll'){
      bead(ledge,[0x7064a9,0xf1dfff],0,-.048,0,.075,.067,.061);
      pot(0xe6cbeb,0,.002,0,.043,.035,.046);
      pot(brass,0,.025,0,.048,.048,.01);
    }else{
      pot(0xb04735,0,-.046,0,.083,.071,.114);
      for(let i=-1;i<2;i++)pot(cream,0,-.051+.05*i,0,.083+i*.005,.083+i*.005,.009);
      hoop(0,.011,-.028,.078,.007,denim);
    }
    for(let i=-1;i<=1;i++){
      const x=i*.072,y=.096-Math.abs(i)*.042;
      line([[0,.001,0],[x*.7,.046,0],[x,y,.02]],.005,palette.leaf);
      bud(palette.petals,x,y,id==='american'?.048:.042);
      if(id==='american')jewel(0x60341f,x,y,.062,.023);
    }
  }else if(id==='tuxedo'){
    for(const s of [-1,1])line([[0,.031,0],[s*.049,-.044,0],[s*.094,-.121,0]],.011,wood);
    line([[0,.031,0],[0,-.068,.061],[0,-.121,.097]],.008,wood);
    const angle=.989;
    pot(denim,-.006,.08,0,.046,.029,.238,angle);
    for(const k of [-.104,.029,.114])pot(brass,-.006-k*sin(angle),.08+k*cos(angle),0,
      .046+.072*k,.046+.072*k,.021,angle);
    star(ledge,-.132,.189,.032,0xffcc42);
  }else if(id==='husky'||id==='samoyed'){
    if(id==='husky'){
      box(wood,0,-.025,0,.18,.13,.129);
      for(const s of [-1,1]){
        box(denim,.053*s,.076,0,.163,.043,.174,-s*.71);
        box(0xfff8eb,.056*s,.094,0,.164,.02,.181,-s*.71);
        box(0xffc568,.059*s,-.018,.068,.034,.043,.008);
      }
      box(0x73423a,0,-.052,.069,.046,.073,.014);
      box(0x93504a,.06,.097,-.03,.031,.11,.038);
      bead(ledge,0xe9f6fe,0,-.104,0,.144,.031,.119);
    }else{
      for(const s of [-1,1]){
        const z=.062*s;
        line([[-.17,-.036,z],[-.133,-.089,z],[.025,-.101,z],[.139,-.101,z]],.012,wood);
        for(const x of [-.077,.093])box(brass,x,-.069,z,.019,.073,.019);
      }
      box(wood,0,-.025,0,.272,.032,.16);
      for(let i=0;i<2;i++)bead(ledge,[0x8a2937,0xe7644c],.015,.005+.034*i,0,.108,.027,.079);
      box(cream,.044,.038,0,.022,.06,.163);
    }
  }else if(id==='golden'||id==='devon'){
    if(id==='golden'){
      bead(ledge,[wood,0xc57743],0,-.058,0,.158,.052,.082);
      line([[0,-.063,0],[0,.034,0],[0,.16,0]],.007,wood);
      for(const s of [-1,1]){
        const shape=new T.Shape();
        shape.moveTo(s*.009,-.012);shape.lineTo(s*.117,-.012);
        shape.quadraticCurveTo(s*.057,.042,s*.009,s===1?.106:.157);shape.closePath();
        solid(new T.ExtrudeGeometry(shape,{bevelEnabled:false,depth:.009}),s===1?red:cream,0,0,0);
      }
      line([[-.121,-.118,.04],[0,-.114,.061],[.12,-.118,.04]],.009,0x8db7dd);
    }else{
      pot(cream,0,-.021,0,.051,.085,.183);
      pot(red,0,.106,0,.001,.079,.081);
      box(denim,0,-.077,.078,.031,.062,.014);
      for(let i=0;i<4;i++){
        const a=.54+i*TAU/4;
        box(i%2?wood:brass,.076*sin(a),.079+.076*cos(a),.092,.038,.148,.012,-a);
      }
      jewel(denim,0,.079,.102,.022);
    }
  }else if(id==='bichon'){
    pot(cream,0,-.097,0,.134,.101,.019);
    for(let j=0;j<3;j++){
      const stack=group(ledge,j===2?-.016:.008,j*.069-.057,0);
      stack.rotation.z=[0,-.07,.1][j];
      for(const side of [-1,0,1])bead(stack,side?[0xff9094,0xebbd5a,0xc197e2][j]:cream,
        0,side*.018,0,.091,side?.021:.012,.083);
    }
    jewel(red,-.023,.141,0,.026);
    line([[-.023,.146,0],[-.024,.169,0],[-.004,.189,0]],.003,wood);
  }else if(id==='collie'){
    for(const x of [-.062,.06])for(const z of [-.036,.038])pot(wood,x,-.087,z,.021,.016,.094);
    for(let j=-2;j<=2;j++)bead(ledge,[0xe3caaf,0xfff6e8],j*.036,0,0,.065,.084,.08);
    bead(ledge,0x554049,-.095,.037,.058,.055,.068,.046);
    for(const s of [-1,1]){
      jewel(cream,-.095+s*.018,.049,.102,.009);
      bead(ledge,0x614b56,-.095+s*.055,.067,.052,.031,.013,.021).rotation.z=s*.52;
    }
    jewel(cream,-.092,.097,.057,.036);
  }else if(id==='yorkie'){
    box(0xea83a0,0,-.023,0,.187,.139,.138);
    box(0xffb2ae,0,.037,0,.208,.034,.166);
    box(cream,0,-.014,0,.039,.167,.171);
    for(const s of [-1,1]){
      const bow=hoop(s*.047,.089,0,.041,.014,red);
      bow.rotation.z=s*.467;bow.scale.set(1.31,.79,1);
    }
    jewel(brass,0,.068,.012,.026);
  }
  inlay(ledge);
  return ledge;
}
