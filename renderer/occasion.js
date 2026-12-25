// Small, transient three-dimensional keepsakes, staged outside the eyes and
// muzzle. The app sends only the occasion, never a name or a date to draw.
import { TAU, smooth, clamp } from './math.js';
import { group, bead, stem, star, heart, glow } from './miniatures.js';
import { places } from './scenery.js';

const {sin,cos,PI,abs}=Math;
const gold=[0xdd7b23,0xffef9a], cream=[0xedb279,0xfffbec], red=[0xb9183e,0xff7160];
const blush=[0xeb4970,0xffc1bd], mint=[0x257465,0xbce79a];
function bow(g,x,y,z){
  for(const s of [-1,1]){
    stem(g,gold,[[x,y,z],[x+s*.099,y+.046,z],[x+s*.074,y,z],[x,y,z],[x+s*.047,y-.065,z]],.012);
  }
  bead(g,red,x,y,z+.008,.027);
}
function cake(g,palette,together) {
  // A little sponge with a jam layer and piped frosting. Lean the plate
  // toward the viewer so the berries are visible even in a tiny window.
  g.rotation.x=.19;
  bead(g,cream,0,-.089,0,.222,.033,.202);
  const tier=(color,y,r,h)=>bead(g,color,0,y,0,r,h,r,v=>{
    v.y=Math.tanh(3*v.y);
  });
  tier(cream,-.007,.171,.08);
  tier(blush,-.013,.178,.015);
  tier([0xffe3cc,0xfffdf3],.069,.179,.035);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    bead(g,0xfffae1,sin(a)*.153,.063,cos(a)*.153,.032,i%2?.042:.067,.031);
    if(i%4===2)bead(g,red,.117*sin(a),.117,.116*cos(a),.04,.05,.04);
  }
  const lights=(together?[-.052,.052]:[0]).map(x=>{
    stem(g,palette,[[x,.097,0],[x,.177,0],[x,.232,0]],.022);
    stem(g,0x68443b,[[x,.232],[x,.243]],.005);
    const wick=group(g,x,.24,0);
    glow(wick,0xffbd55,0,.036,-.014,.25,.25,.72);
    bead(wick,[0xff9a31,0xffef8a],0,.031,0,.026,.045,.023,v=>{v.x*=1-.63*v.y;});
    return wick;
  });
  return t=>lights.forEach((w,i)=>{
    w.scale.y=(1+.13*sin(11*t+i))*smooth(.18,.61,t);
    w.rotation.z=.19*sin(7*t+i);
  });
}
function balloon(g,paint){
  stem(g,0xeaa34b,[[0,-.119],[-.026,-.222],[.027,-.292],[.018,-.39]],.005);
  bead(g,paint,0,0,0,.112,.147,.114);
  bead(g,0xfff3d4,-.05,.057,.088,.018,.038,.011).rotation.z=-.36;
  bow(g,0,-.141,.012);
}
function lamp(g,tint){
  stem(g,gold,[[0,.115],[.006,.175],[0,.251]],.008);
  glow(g,0xffbb4c,0,-.007,-.16,.59,.56,.38);
  bead(g,tint,0,0,0,.139,.14,.115);
  for(const x of [-.096,-.036,.036,.096]){
    stem(g,0xffbf56,[[x*.41,.114,.056],[x,0,.117-abs(x)*.26],[x*.41,-.114,.056]],.005);
  }
  for(const s of [-1,1])bead(g,gold,0,s*.121,.015,.092,.024,.083);
  bead(g,gold,0,-.165,0,.021);
  const tassel=group(g,0,-.177,0);
  for(const i of [-1,0,1])bead(tassel,tint,i*.017,-.056,0,.012,.064,.013).rotation.z=i*.1;
  return t=>{tassel.rotation.z=.27*sin(t*2.6-.75);};
}
function dumpling(g){
  // Folded bamboo leaves, rice cap and two strands of cotton.
  bead(g,mint,0,0,0,.172,.184,.131,v=>{
    v.x*=1-.62*v.y;
    v.y=Math.max(-.8,v.y);
  });
  bead(g,cream,0,.074,.077,.091,.102,.048);
  for(const s of [-1,1]){
    bead(g,mint,s*.054,-.043,.092,.064,.169,.046).rotation.z=-s*.93;
    stem(g,0xffd781,[[s*.163,-.076,0],[s*.117,-.025,.116],[0,.006,.141],[-s*.136,.019,.02]],.011);
  }
  bow(g,0,.005,.162);
}
function moon(g){
  glow(g,0xffcc69,0,0,-.03,.65,.65,.61);
  bead(g,[0xf19844,0xffef9f],0,0,0,.168);
  for(const [x,y,r] of [[-.082,.061,.035],[-.027,.101,.017],[.057,-.07,.042]])
    bead(g,0xffdd8e,x,y,.135,r,r,.014);
  for(const s of [-1,1]){
    const cloud=group(g,.092*s,-.095+(s===1?.058:0),.177);
    for(const i of [-1,0,1])bead(cloud,cream,i*.062,i?0:.026,0,.067,i?.026:.046,.023);
  }
}
function bunny(g,egg){
  const white=[0xffd7cc,0xfff7df];
  for(const s of [-1,1]){
    const ear=group(g,.049*s,.143,0);
    ear.rotation.z=-s*.23;
    bead(ear,white,0,0,0,.042,.115,.04);
    bead(ear,blush,0,.011,.031,.022,.073,.012);
  }
  bead(g,white,0,.015,0,.133,.11,.089);
  for(const s of [-1,1]){
    bead(g,0x512735,.055*s,.027,.085,.012,.019,.014);
    bead(g,blush,.082*s,-.007,.071,.023,.011,.01);
  }
  bead(g,0xd77271,0,-.005,.089,.014,.01,.012);
  bead(g,white,0,-.107,-.006,.105,.089,.086);
  bead(g,egg?[0x946cd5,0xe3ceff]:gold,0,-.108,.093,.082,egg?.1:.065,.063);
  for(const s of [-1,1])bead(g,white,.076*s,-.09,.124,.036,.029,.029);
  star(group(g,0,-.097,.16),0,0,.036);
}
function pine(g){
  bead(g,0xb96b4a,0,-.176,0,.058,.066,.054);
  for(let i=0;i<3;i++){
    const r=.148-i*.024,y=-.066+i*.086;
    bead(g,[0x126566,0x7bc1a4],0,y,0,r,.103,r,v=>{v.x*=1-.84*v.y;v.z*=1-.84*v.y;});
    for(const side of [-1,1])bead(g,(side+i)%2?red:gold,.62*r*side,y-.026,r,.022);
    for(let j=-1;j<2;j++)bead(g,0xfff7ee,.66*r*j,y-.043+.033*abs(j),r*.71,.074,.017,.032);
  }
  star(g,0,.232,.079);
  glow(g,0xffdc87,0,.232,0,.271,.271,.55);
}
function wish(g,smile){
  glow(g,0xffbf42,0,0,-.078,.592,.578,.47);
  bead(g,gold,0,0,0,.179,.179,.071,p=>{
    const r=1-.39*Math.hypot(p.x,p.y)*(1-sin(5*Math.atan2(p.y,p.x)))*.5;
    p.x*=r;p.y*=r;
  });
  if(smile){
    for(const side of [-1,1]){
      bead(g,0x684134,.044*side,.014,.07,.009,.016,.009);
      bead(g,blush,.063*side,-.011,.063,.019,.011,.009);
    }
    stem(g,0x7e4739,[[-.014,-.006,.072],[0,-.015,.073],[.014,-.006,.072]],.005);
  }else{
    for(const side of [-1,1]){
      const ribbon=group(g,side*.051,-.166,-.036);
      ribbon.rotation.z=side*.336;
      bead(ribbon,red,0,0,0,.039,.118,.019,v=>{v.x*=1-.2*v.y;v.y=Math.max(v.y,-.61-.3*abs(v.x));});
    }
  }
  return t=>{g.rotation.z=.188*sin(t*2.33);};
}
function pumpkin(g,spooky){
  for(let i=-2;i<=2;i++)bead(g,[0xc54e1d,0xffb42c],i*.057,0,-abs(i)*.031,.081,.144-.016*abs(i),.083);
  stem(g,0x7d573e,[[0,.107],[.013,.16],[.052,.19]],.021);
  bead(g,mint,-.036,.137,.021,.067,.026,.018).rotation.z=-.4;
  if(spooky){
    for(const s of [-1,1])bead(g,0x532f47,.061*s,.026,.084,.021,.029,.014).rotation.z=s*.46;
    stem(g,0x532f47,[[-.063,-.031],[0,-.071],[.063,-.031]],.011).position.z=.087;
  }
}
function flower(g,paint,windmill){
  stem(g,windmill?gold:mint,[[0,.004],[.008,-.148],[0,-.259]],.012);
  if(!windmill)bead(g,mint,.054,-.155,0,.03,.079,.034).rotation.z=-.82;
  const head=group(g,0,0,.015),n=windmill?4:9;
  for(let i=0;i<n;i++){
    const a=TAU*i/n;
    const part=group(head,.088*sin(a),.088*cos(a),0);
    part.rotation.z=-a;
    if(windmill){
      const blade=bead(part,[red,gold,mint,blush][i],0,0,0,.056,.095,.024,v=>{v.x+=v.y*.59;v.z+=v.x*v.y;});
      blade.rotation.z=.31;
    }else bead(part,paint,0,0,0,.034,.082,.031);
  }
  bead(head,gold,0,0,.038,.056);
  if(windmill)return t=>{head.rotation.z=2.65*t+.36*sin(3*t);};
}
function willow(g,side){
  const stemAt=t=>side*.091*sin(t*3.4);
  stem(g,0x799667,Array.from({length:9},(_,i)=>[stemAt(i/8),-.584*i/8,0]),.005);
  for(let i=0;i<8;i++){
    const u=.117+i*.115, k=i%2?1:-1;
    const leaf=bead(g,mint,stemAt(u)+k*.034,-.584*u-.044,.004,.023,.076,.016);
    leaf.rotation.z=k*.61;
  }
  return t=>{g.rotation.z=side*.145*sin(1.61*t);};
}

// Each prop has a physical volume and independent swing. A few highlights
// drift at different depths. Leave the centre clear even at portrait scale.
export function keepsake(layer,occasion,breed){
  const {id}=occasion;
  const tint=places[breed]?.petals||blush;
  const updates=[];
  function add(x,y,size,make){
    const prop=group(layer,x,y);
    const tick=make(prop);
    const phase=updates.length*2.3;
    updates.push(t=>{
      const arrive=clamp((t-phase*.091)/.57);
      prop.scale.setScalar(size*(smooth(0,.81,arrive)+.094*sin(PI*arrive)));
      prop.position.y=y-.105*(1-arrive)+.035*sin(2.74*t+phase);
      prop.position.z=.12*cos(1.37*t+phase);
      prop.rotation.y=.195*sin(1.6*t+phase)-.41*(1-arrive);
      prop.rotation.z=.092*sin(2.56*t+phase);
      tick?.(t);
    });
  }
  const burst=['newYear','national','eve'].includes(id);
  if(['petBirthday','ownerBirthday','togetherBirthday'].includes(id)){
    const side=id==='ownerBirthday'?1:-1;
    add(.596*side,-.603,1.17,g=>cake(g,tint,id==='togetherBirthday'));
    add(-.768*side,.424,1.01,g=>balloon(g,id==='ownerBirthday'?blush:id==='togetherBirthday'?[0x8477d2,0xffd4f2]:tint));
    add(.765*side,.314,.88,g=>{heart(g,.1);});
  }else if(['spring','lantern','eve'].includes(id)){
    add(-.743,.45,1.07,g=>lamp(g,red));
    add(.792,.304,.808,g=>lamp(g,id==='lantern'?gold:red));
  }else if(id==='moon'||id==='easter'){
    add(-.739,.52,1,id==='moon'?moon:g=>flower(g,blush));
    add(.712,-.427,1.08,g=>bunny(g,id==='easter'));
  }else if(id==='dragonBoat'){
    add(-.694,-.542,1.19,dumpling);
    add(.78,.374,.827,dumpling);
  }else if(id==='qingming'){
    for(const side of [-1,1])add(.672*side,.83,1.14,g=>willow(g,side));
  }else if(id==='christmas'){
    add(.697,-.509,1.19,pine);
    add(-.733,.436,.89,g=>{star(g,0,0,.119);bow(g,0,-.103,.052);});
  }else if(id==='newYear'||id==='national'){
    add(-.721,-.362,1.1,g=>wish(g,id==='newYear'));
    add(.765,-.19,.82,g=>id==='newYear'?balloon(g,[0x769de2,0xdeecff]):lamp(g,red));
  }else if(id==='halloween'||id==='thanksgiving'){
    add(-.697,-.544,1.14,g=>pumpkin(g,id==='halloween'));
    add(.773,.462,.9,g=>flower(g,id==='halloween'?[0x734eaa,0xeaaaff]:gold));
  }else if(id==='valentine'||id==='qixi'){
    for(const side of [-1,1])add(.736*side,.43*side,.93,g=>{
      if(id==='qixi'&&side>0)return wish(g,true);
      heart(g,.138);bow(g,0,-.137,.06);
      return t=>{g.rotation.y=.37*sin(2.15*t+side);};
    });
  }else{
    const paint=id==='doubleNinth'?gold:tint;
    for(const side of [-1,1])add(.735*side,.438*side,side===1?.91:1.12,g=>flower(g,paint,id==='children'));
  }
  const dust=group(layer);
  const snow=id==='christmas', calm=id==='qingming';
  const n=burst?24:snow?13:8;
  for(let i=0;i<n;i++){
    const side=i%2?-1:1, angle=burst?TAU*Math.floor(i/2)/12:2.4*i, phase=(i*.618)%1;
    const light=group(dust);
    if(snow||calm)bead(light,snow?0xf0faff:mint,0,0,0,.019,.028,.018);
    else if(burst&&i%3)bead(light,i%4<2?gold:red,0,0,0,.014,.049,.015);
    else star(light,0,0,.034+.022*phase,i%2?0xffae33:id==='qixi'?0x7086da:0xff776f);
    updates.push(t=>{
      if(burst){
        const u=((t+(side>0?.51:1.515))%2.02)/2.02;
        const r=(.182+phase*.084)*(1-(1-u)**3);
        light.position.set(side*.658+r*sin(angle),.567+r*cos(angle)-.226*u*u,r*sin(2*angle));
        light.scale.setScalar(smooth(0,.18,u)*smooth(1,.58,u));
        light.rotation.z=-angle;
      }else{
        const u=(phase+t*(snow||calm?.205:.324))%1;
        light.position.set(side*(.722+.142*sin(3*u+angle)),(snow||calm?-1:1)*(1.602*u-.801),.131*cos(angle+4*u));
        light.rotation.z=angle+3*u;
        light.scale.setScalar(sin(PI*u));
      }
    });
  }
  return t=>{for(const f of updates)f(t);};
}
