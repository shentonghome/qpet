// Small stage actors. A shared scale (about half a paw across) makes a
// visitor work both on the desk and in an extreme nose-to-nose close-up.
import * as T from './three.js';
import {group,bead,glow,stem,star,heart} from './miniatures.js';
import {clamp,smooth} from './math.js';
const {sin,cos,PI}=Math;
const cream=0xffefd2,ink=0x352439,rose=0xff988f,gold=[0xe77d1d,0xffdb75];
const sides=[-1,1];
const spot=(g,color,x,y,z,r)=>bead(g,color,x,y,z,r,r,.62*r);

function eyes(g,x,y,z,size=.038) {
  const pair=sides.map(s=>{
    const eye=group(g,s*x,y,z);
    bead(eye,ink,0,0,0,size,size*1.15,size*.64);
    spot(eye,0xffffff,-size*.23,size*.39,size*.56,size*.31);
    return eye;
  });
  return t=>{for(const e of pair)e.scale.y=1-.97*smooth(.115,.024,Math.abs(t%3.41-1.76));};
}
function cuteFace(face,animal){
  const blink=eyes(face,.109,.026,.193);
  for(const s of sides)spot(face,rose,s*.145,-.023,.168,.031).scale.y=.015;
  if(animal==='chick'||animal==='penguin'){
    bead(face,[0xe05323,0xffae41],0,-.022,.227,.064,.036,.067);
  }else if(animal==='frog'||animal==='dino'){
    stem(face,0x573344,[[-.05,-.018,.22],[0,-.043,.23],[.05,-.018,.22]],.007);
    if(animal==='dino')for(const s of sides)spot(face,0x275972,.027*s,.005,.22,.007);
  }else{
    bead(face,cream,0,-.05,.19,.105,.069,.048);
    bead(face,animal==='mouse'?rose:ink,0,-.019,.235,.034,.023,.023);
    stem(face,ink,[[-.032,-.044,.236],[0,-.062,.239],[.032,-.044,.236]],.005);
  }
  return blink;
}
function mouseEars(head,tint){
  for(const s of sides){
    const ear=group(head,s*.176,.157);
    bead(ear,tint,0,0,0,.113,.114,.057);
    bead(ear,[0xd97786,0xffc6c1],0,0,.024,.089,.092,.046);
  }
}
const tones={
  chick:[0xf5ac29,0xfff088],penguin:[0x223557,0x52649a],frog:[0x469867,0xb9ef81],
  dino:[0x428db0,0x8fe2df],mouse:[0x685478,0xb8a9c5],vole:[0x885750,0xdeab7b],
  fox:[0xa6ccf0,0xffffff],hog:[0x9c6444,0xffdd9e],lamb:[0xbb8368,0xffd5b7],
  squirrel:[0xb64d29,0xffac52]
};

export function animal(parent,id){
  const g=group(parent), color=tones[id], face=group(g,0,.34,.044);
  const bird=id==='chick'||id==='penguin', feet=[],arms=[];
  const wool=id==='lamb', round=id==='hog';
  const body=group(g,0,.169,0);
  if(round){
    bead(body,[0x763327,0xb56d46],0,.072,-.116,.35,.307,.34);
    for(let i=-4;i<=4;i++){
      const a=i*.32;
      bead(body,[0x723226,0xce8151],.295*sin(a),.067+.28*cos(a),-.102,.092,.13,.14).rotation.z=-a;
    }
  }
  bead(body,wool?cream:color,0,0,0,.191,.19,.155);
  bead(body,cream,0,-.03,.098,.149,.151,.083);
  for(const s of sides){
    const leg=bead(g,bird?gold:wool?ink:color,.1*s,.042,.057,.073,.043,.086);
    feet.push(leg);
    const arm=group(g,.161*s,.221,0);
    arms.push(arm);
    bead(arm,color,0,-.057,.051,.063,.102,.055);
    if(!bird)bead(arm,cream,0,-.118,.085,.052,.044,.043);
  }
  const tail=group(g,-.14,.142,-.112);
  if(id==='squirrel'){
    const tip=group(tail,-.12,.132);
    tip.rotation.z=.82;
    bead(tip,color,0,.038,-.056,.136,.239,.133);
    bead(tip,color,.071,.201,-.03,.153,.15,.129);
    stem(tip,cream,[[.146,.17,.084],[.08,.236,.102],[-.033,.179,.078],[-.071,.043,.074]],.022);
    bead(body,0xb76327,0,.014,.215,.088,.116,.077);
    bead(body,0x603529,0,.087,.219,.106,.051,.088);
    stem(body,0x64411d,[[0,.116,.219],[0,.131,.217],[.019,.152,.216]],.014);
  }
  if(id==='mouse'||id==='vole'){
    mouseEars(face,color);
    stem(tail,0xeb999d,[[0,0,0],[-.183,-.073,.014],[-.251,.053,.055],[-.189,.11,.06]],.017);
  }
  if(wool||id==='fox'||id==='squirrel'){
    for(const s of sides){
      const ear=group(face,s*.184,wool?.083:.163,-.003);
      ear.rotation.z=-s*(wool?1.98:.37);
      bead(ear,color,0,.061,0,.083,.14,.062,p=>{if(!wool)p.x*=1-.6*p.y;});
      bead(ear,rose,0,.075,.028,.046,.086,.039);
    }
  }
  if(id==='frog')for(const s of sides)bead(face,color,.113*s,.145,0,.093,.096,.099);
  if(id==='dino'){
    for(let i=-1;i<=1;i++)bead(face,gold,.103*i,.183-.024*Math.abs(i),0,.06,.096,.044).rotation.z=-i*.47;
    for(const s of sides)spot(face,cream,.175*s,.084,.133,.022);
  }
  if(id==='chick')for(const s of sides)bead(face,gold,.032*s,.217,0,.03,.074,.034).rotation.z=-s*.66;
  bead(face,color,0,0,0,.25,.219,.212);
  if(id==='penguin'||id==='fox'){
    for(const s of sides)bead(face,cream,s*.076,-.014,.078,.137,.161,.135);
  }
  if(wool){
    for(let i=-3;i<=3;i++){
      const a=i*.369;
      bead(face,[0xf5d7aa,0xfff9e9],.187*sin(a),.18*cos(a)+.027,.053,.096,.085,.104);
    }
  }
  if(id==='mouse'){
    for(const s of sides)bead(face,[0x392d47,0x655072],s*.11,.03,.144,.099,.074,.055);
    star(face,0,.116,.042).position.z=.187;
  }
  const blink=cuteFace(face,id);
  return (t,energy=0,look=0)=>{
    blink(t);
    face.rotation.set(.05*sin(4*t),look*.26,.081*sin(3*t)+.144*look);
    tail.rotation.z=.22*sin(6*t);
    for(let i=0;i<2;i++){
      const s=sides[i];
      arms[i].rotation.z=s*(.386+energy*(.857+.462*sin(t*19)));
      feet[i].position.z=.064+.062*s*energy*sin(t*17);
    }
    return g;
  };
}

function petals(g,tint){
  for(let i=0;i<5;i++){
    const a=2*PI*i/5;
    bead(g,tint,.047*sin(a),.047*cos(a),0,.041,.056,.021).rotation.z=-a;
  }
  spot(g,0xffcc42,0,0,.026,.034);
}
export function flying(parent,id,hue){
  const g=group(parent), wings=[];
  const face=group(g,0,.017,0);
  const fluffy=id==='puff', bee=id==='bee', lamp=id==='glowfly';
  const jewel=group(g,0,-.084,-.054);
  const light=glow(jewel,hue[1],0,0,-.105,.93,.93,lamp?.63:.25);
  const body=bee?gold:lamp?[0xf69b2d,0xffff9a]:hue;
  bead(jewel,body,0,0,0,.084,.116,.076);
  if(bee)for(let i=0;i<2;i++)bead(jewel,0x603233,0,-.059+.057*i,.002,.089-.011*(1-i),.028,.078);
  bead(face,bee?gold:fluffy?0xfff9e7:hue,0,0,0,.119,.104,.097);
  const blink=eyes(face,.049,.002,.087,.019);
  for(const s of sides){
    if(!fluffy){
      const wing=group(g,.054*s,-.027,-.036);
      wing.scale.x=s;
      wings.push(wing);
      const clear=bee||lamp;
      const upper=bead(wing,clear?[0xbde5f1,0xffffff]:hue,.123,.109,0,.105,clear?.146:.199,.04);
      upper.rotation.z=-.74;
      if(clear)upper.material.userData.level=.83;
      else {
        bead(wing,hue,.111,-.062,0,.092,.119,.031).rotation.z=.861;
        bead(wing,0xfff5cf,.196,.151,.029,.049,.079,.02).rotation.z=-.71;
        spot(wing,hue[0],.216,.167,.049,.032);
        spot(wing,cream,.134,-.088,.029,.039);
      }
      stem(face,ink,[[.044*s,.074,.01],[.083*s,.146,.01],[.133*s,.158,0]],.007);
      bead(face,gold,.133*s,.158,0,.018);
    }
    spot(face,rose,.074*s,-.024,.07,.015);
  }
  if(fluffy){
    for(let i=0;i<21;i++){
      const a=i*2*PI/21, r=.214+.027*sin(6*i);
      stem(g,0xfff8dc,[[0,0,-.048],[.131*sin(a),.131*cos(a),-.036],[r*sin(a),r*cos(a),0]],.005);
      bead(g,[0xffe6aa,0xfffffb],r*sin(a),r*cos(a),0,.034,.083,.026).rotation.z=-a+PI/2;
    }
  }
  return (t,speed)=>{
    blink(t);
    for(const w of wings)w.rotation.y=.129+(.44+.232*speed)*sin(t*(bee?28:lamp?19:11));
    light.scale.setScalar(.82+.117*sin(t*5));
    jewel.rotation.z=.222*sin(t*6);
    g.rotation.z=.139*sin(3*t);
  };
}

function pillow(g,tint,x,y,z,w,h,d){
  const box=new T.BoxGeometry(w,h,d,8,6,8),p=box.attributes.position;
  const r=Math.min(.058,w*.29,h*.27,d*.29),v=new T.Vector3(),inside=new T.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    inside.set(clamp(v.x,r-w/2,w/2-r),clamp(v.y,r-h/2,h/2-r),clamp(v.z,r-d/2,d/2-r));
    v.sub(inside).setLength(r).add(inside);
    p.setXYZ(i,v.x,v.y,v.z);
  }
  box.computeVertexNormals();
  const obj=new T.Mesh(box,new T.MeshPhongMaterial({color:tint,transparent:true,shininess:14,toneMapped:false}));
  obj.position.set(x,y,z);g.add(obj);
  return obj;
}

// A genuine hinge and open walls let the little animal peek around the
// lid without ever crossing an opaque front face.
export function toyBox(parent,hue,id){
  const g=group(parent),lid=group(g,0,.591,-.413);
  pillow(g,hue[0],0,.06,0,1.08,.12,.93);
  for(const s of sides){
    pillow(g,hue[1],s*.504,.336,0,.092,.534,.93);
    pillow(g,hue[1],0,.336,s*.424,1.02,.536,.091);
    pillow(g,hue[0],s*.502,.301,.421,.077,.54,.103);
    for(let i=-1;i<=1;i++)spot(g,cream,s*.351,.318+i*.15,.472,.023);
  }
  pillow(g,hue[0],0,.107,0,1.131,.092,.987);
  pillow(g,hue[0],0,.563,.424,1.12,.073,.102);
  pillow(lid,hue[0],0,.077,.42,1.17,.162,1.04);
  pillow(lid,cream,0,.154,.423,.173,.028,1.045);
  pillow(lid,cream,0,.155,.421,1.173,.03,.166);
  for(const s of sides)bead(lid,gold,s*.128,.207,.403,.149,.066,.083).rotation.z=s*.282;
  bead(lid,gold,0,.216,.405,.072);
  const badge=group(g,0,.318,.483);
  bead(badge,cream,0,0,0,.164,.164,.019);
  if(id==='chick'){
    bead(badge,[0xd07537,0xf8be6d],0,0,.021,.121,.121,.022);
    for(const [x,y] of [[-.04,.046],[.049,.032],[0,-.054]])spot(badge,0x894334,x,y,.044,.022);
  }else if(id==='frog')petals(badge,[0xf4768d,0xffb3ad]);
  else if(id==='mouse')heart(badge,.097).position.z=.041;
  else star(badge,0,0,.127,hue[0]).position.z=.028;
  return lid;
}

export function shelter(parent,hue,id){
  const g=group(parent);
  const snow=id==='fox',hay=id==='vole',maple=id==='hog';
  bead(g,hue,0,.146,0,.583,.205,.304);
  for(let i=-2;i<=2;i++){
    const a=i*.37;
    const b=bead(g,hue,.188*i,.234-.028*i*i,.027+.049*cos(4*i),.216,.24,.224);
    b.rotation.z=-a;
  }
  if(snow){
    for(let i=-1;i<=1;i++)bead(g,0xffffff,i*.238,.37-.05*i*i,.078,.181,.143,.156);
    star(g,-.125,.157,.063,0x68a7e3).position.z=.309;
  }else if(hay){
    for(let i=-4;i<=4;i++){
      const x=i*.108;
      stem(g,0xffcf74,[[x,.071,.25],[x,.34,.141],[x*1.19,.496-.012*i*i,.09]],.013);
      bead(g,0xffe7ac,x*1.19,.486-.012*i*i,.09,.042,.094,.039).rotation.z=-.17*i;
    }
  }else{
    for(let i=-3;i<=3;i++){
      const a=i*1.49;
      bead(g,hue,sin(a)*.421,.185+cos(a)*.098,.233+.053*cos(a),.068,.164,.058,p=>{p.x*=1-.54*p.y;}).rotation.z=-a;
    }
    if(maple)for(let i=-2;i<=2;i++)bead(g,gold,.087*sin(i*.62),.203+.087*cos(i*.62),.341,.046,.109,.025).rotation.z=-i*.62;
    else{
      const flower=group(g,.119,.232,.337);
      petals(flower,id==='lamb'?[0xfcb942,0xfff0a8]:[0xf37077,0xffb9a1]);
    }
  }
  return g;
}
export function blossom(parent,hue){
  const b=group(parent);
  petals(b,hue);
  return b;
}
