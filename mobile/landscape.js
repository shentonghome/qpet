import {marketDetails,trails} from './gardenTrails.js';
import {riverEdge} from './riverEdge.js';
// Walkable terraces share coordinates with the navigation grid. Beyond those
// terraces the land rolls down into the horizon; no box under the garden.
import * as T from '../renderer/three.js';
import {Craft} from './craft.js';
import {finish} from './surfaces.js';
const H=globalThis.QPetHabitat;
const {abs,sin,cos,max,min,hypot}=Math;
const ease=(a,b,x)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
function ground(x,z,sea){
  if(abs(x)<8.82&&z> -8.15&&z<3.93)return -.041;
  const wave=.61*sin(x*1.06+.29*z)+.44*cos(z*1.29-.43*x)+.32*sin(z*2.24+.94*x);
  const side=abs(x)-H.bounds.r,front=z-H.bounds.f;
  const outside=max(side,front,-7.6-z);
  // Keep the footbridge and both banks level. Fold the plateau at the path
  // to the gate so it flows naturally onto the distant mountain track.
  const [head,toe]=riverEdge(x);
  const verge=ease(0,2.35,side)*(.75+.31*wave)+ease(0,1.9,-7.66-z)*(.71+.46*wave);
  // A variable lip below the footbridge breaks the ruler-straight join
  // between the playable bank and the distant fields. Stay beyond the water.
  const lip=max(26.87,toe+.37)+.48+.31*cos(x*.79)+.14*sin(x*2.26);
  const hip=max(side+wave,z-lip+.7*wave,-7.61-z+wave);
  const bank=ease(.14,3.86,hip);
  const rim=max(ease(1.56,4.37,max(side,-7.6-z)),ease(lip-.36,29.65,z));
  const bankLift=ease(toe+.1,toe+1.18,z)*ease(4,13,abs(x))*(.41+.27*wave);
  const green=-.009+verge+bankLift+.009*ease(.2,1,outside)*wave;
  const opening=ease(26.46,29,z)*(1-ease(1.45,7,abs(x)));
  const slope=max(rim,bank,opening);
  const y=(green+H.relief(x,z))*(1-slope)-1.58*slope;
  if(z>21.5&&z>head-.5&&z<toe+.54)return Math.min(y,-.034);
  // Keep the west reservoir clear. Its back edge is beyond the walkable
  // terrace, where the hillside would otherwise poke through the water.
  if(z< -4.6&&x< -16.4){
    const lake=hypot((x+22.46)/4.88,(z+7.9)/2.47);
    return y-max(0,y+.015)*(1-ease(1.23,1.52,lake));
  }
  // Set the skyline well behind the buildable strips. The shoulder
  // of the hill dips at the steps and rises again under the orchard.
  const shoulder=(cx,cz,w,d,h)=>h*ease(1,.22,hypot((x-cx)/w,(z-cz)/d));
  if(z<-.41&&x>-16.31&&x< -8.59&&z> -6.42){
    const t=ease(.55,1.45,Math.min(abs(x+16.31),abs(x+8.59),abs(z+.41),abs(z+6.42)));
    return y+.53*t;
  }
  const crest=shoulder(21,-6.21,8,3.72,2.9)+shoulder(11.9,-7.16,3.65,2.8,1.54)
    +shoulder(30.84,8.41,2.42,7.61,2.38)
    +shoulder(-30.65,15.56,2.22,6.45,2.23);
  return y+crest*(1-slope)*(.95+.072*wave);
}
function hillside(mats,sea){
  const xEnd=H.bounds.r+5,w=Math.ceil(xEnd*4),d=86;
  const g=new T.PlaneGeometry(xEnd*2,d*.5,w,d);
  g.rotateX(-Math.PI/2);g.translate(0,0,8.25);
  const ps=g.attributes.position,shades=[],finishes=[];
  const color=new T.Color(),grass=new T.Color(sea?'#94c578':'#9abe53'),
    light=new T.Color(sea?'#dae393':'#d5dc72'),cool=new T.Color(sea?'#4da499':'#54955b'),
    soil=new T.Color(sea?'#ffe4a5':'#e5c47d'),rock=new T.Color(sea?'#ecb784':'#84715a');
  for(let i=0;i<ps.count;i++){
    const x=ps.getX(i),z=ps.getZ(i),y=ground(x,z,sea);
    ps.setY(i,y);
    const wash=.48+.24*sin(x*.64+z*.89)*cos(z*1.57-x*.21)+.18*cos(x*1.32-z*.77)+.1*sin(x*4+z*8);
    const shade=.4+.31*cos(x*.34+z*.74)+.27*sin(x*.44-z*.4);
    const bend=abs(z-road(x))+.14*sin(x*4.52-z);
    const lane=(1-ease(.32,1.32,bend))*ease(.32,2,abs(x))*(1-ease(25,29,abs(x)));
    const beach=ease(18,23,z+.72*sin(x))*ease(9,14,abs(x));
    color.copy(grass).lerp(light,wash*.79).lerp(cool,max(0,shade)*.61)
      .lerp(soil,max(lane*.87,beach*(sea?.89:.36))).lerp(rock,ease(.16,1.3,-y));
    color.multiplyScalar(.95+.048*sin(22*x+13*z)+.06*sin(x*3.54+z*7.5));
    shades.push(color.r,color.g,color.b);finishes.push(finish.grass);
  }
  g.computeVertexNormals();g.computeBoundingSphere();
  g.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  g.setAttribute('finish',new T.Uint8BufferAttribute(finishes,1));
  const mesh=new T.Mesh(g,mats.china);mesh.name=sea?'Saffron bluffs':'Cherry vale';
  return mesh;
}
const road=H.gardenPath;
function sakura(p,x,y,z,r,rnd,pink=true){
  const colors=pink?['#f27b94','#ffabb3','#ffd7ce','#ffbdc5']:['#ed9240','#ffc354','#ffda73','#e5ab36'];
  p.surface='bark';
  p.stick([x,y-.07,z],[x+.21*r,y+2.48*r,z],.34*r,'#744035');
  for(let j=0;j<4;j++){
    const a=j*1.571+.47;
    p.stick([x+.14*r,y+1.19*r,z],[x+sin(a)*1.34*r,y+2.65*r,z+cos(a)*1.28*r],.14*r,'#743d34');
  }
  p.surface='leaf';
  for(let j=0;j<11;j++){
    const a=j*2.4,l=Math.sqrt(j/10)*1.72;
    const cx=x+sin(a)*l*r,cz=z+cos(a)*l*r,cy=y+(3.76-.114*j+rnd()*.39)*r;
    p.e(cx,cy,cz,2.22*r,1.65*r,2.03*r,colors[j%2],.16,a,.21);
    p.e(cx,cy+.39*r,cz,1.87*r,1.17*r,1.62*r,colors[2+j%2],.1,a);
    for(let k=0;k<7;k++){
      const t=k*2.4,ax=cx+.94*r*sin(t),az=cz+.89*r*cos(t);
      p.e(ax,cy+(.21+.86*rnd())*r,az,r*.36,r*.14,.39*r,colors[1+k%3],.15,t,.28);
    }
  }
}
function lemon(p,x,y,z,r,rnd){
  p.surface='bark';
  p.stick([x,y-.1,z],[x+.05*r,y+2*r,z],.26*r,'#774330');
  for(let i=0;i<7;i++){
    const a=i*2.4,d=i===6?0:r*(.74+.23*rnd()),u=x+d*sin(a),v=z+d*cos(a);
    const h=y+(i===6?3.24:2.27+.55*rnd())*r;
    p.surface='bark';
    p.stick([x,y+1.02*r,z],[u,h,v],.1*r,'#87462c');
    p.surface='leaf';
    p.e(u,h,v,1.73*r,1.52*r,1.62*r,['#458740','#629636','#74ad40'][i%3],.17,a);
    p.e(u,h+.35*r,v,1.4*r,1.06*r,1.43*r,'#92c548',.24,a);
    for(let j=0;j<4;j++){
      const t=a-.94+.625*j,cx=u+.77*r*sin(t),cz=v+.74*r*cos(t),cy=h+(.24-.63*rnd())*r;
      p.e(cx,cy,cz,.235*r,.314*r,.246*r,j%2?'#fff062':'#ffc634',.26,t,-.24);
      p.e(cx+.061*r,cy+.154*r,cz,.228*r,.064*r,.126*r,'#276e3f',-.2,t,.39);
    }
  }
}

// Attach the conservatory or the sea loggia to the existing, protected
// western ridge. Only the neighbouring counter accepts taps.
function gardenWing(mats,sea,scenery,trees,rnd){
  const p=new Craft(mats),glass=new Craft(mats),x=-15.04,z=-3.82,y=.53;
  p.distant=true;
  const trim=sea?'#fff2d4':'#357a70',wood=sea?'#bf5b32':'#ca8450';
  p.surface='stone';p.b(x,y-.32,z,2.44,.66,3.83,sea?'#e7b379':'#cba385',.08);
  p.surface='wood';
  for(let i=0;i<11;i++)p.b(x,y+.025,z+(i-5)*.331,2.39,.084,.307,wood);
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const a=x+s*1.12,b=z+(i-1.5)*1.17;
      p.surface=sea?'wall':'metal';
      p.b(a,y+.96,b,sea?.197:.081,1.93,sea?.21:.089,trim);
      if(sea){
        p.b(a,y+1.52,b,.256,.104,.26,'#ecbb7c');
        if(i<3)p.cord(Array.from({length:10},(_,j)=>[a,y+1.48+.406*sin(j*Math.PI/9),b+.59-.59*cos(j*Math.PI/9)]),.086,trim,false,12);
      }
      p.stick([a,y+1.88,b],[x,y+2.61,b],.086,trim);
    }
    p.b(x+s*1.12,y+1.89,z,.142,.15,3.85,trim);
    if(sea){
      p.surface='roof';p.b(x+s*.605,y+2.25,z,1.53,.15,3.94,'#df7540',0,0,0,-s*.563);
      p.surface='stone';p.c(x+s*.996,y+.39,z+1.64,.41,.7,.41,'#d98451',1.28,9);
    }else{
      glass.b(x+s*1.12,y+1.04,z,.027,1.56,3.53,'#b2f5e4');
      glass.b(x+s*.565,y+2.23,z,1.344,.028,3.51,'#b9f3ec',0,0,0,-s*.563);
      glass.b(x,y+1.03,z+s*1.75,2.16,1.53,.022,'#9ee7e2');
      p.b(x+s*.34,y+1,z+1.789,.06,1.88,.058,trim);
      for(const h of [.23,1.13,1.86])p.b(x,y+h,z+s*1.76,2.27,.063,.09,trim);
      p.b(x+s*1.12,y+.82,z,.092,.085,3.55,trim);
    }
    for(let j=0;j<4;j++){
      const u=x+s*.78,v=z+(j-1.5)*.84;
      p.surface='stone';p.c(u,y+.31,v,.41,.59,.41,'#cf7247',1.33,9);
      tuft(p,u,y+.67,v,.74,rnd,sea);
    }
  }
  p.surface='metal';p.b(x,y+2.62,z,.119,.126,3.83,trim);
  p.surface='bulb';
  for(let j=0;j<3;j++)p.e(x,y+1.76,z+(j-1)*1.4,.236,.32,.236,'#ffce64');
  const obj=p.group();
  if(!sea){
    const pane=glass.group();
    pane.traverse(c=>{if(c.isMesh)c.material=mats.glass;});
    obj.add(pane);
  }
  obj.name=sea?'Lemon loggia':'Fern house';
  trees.push({obj,x,z,w:2.53,d:3.97,h:2.81,y});
  scenery.add(obj);
}
function palm(p,x,y,z,r){
  p.surface='bark';
  for(let j=0;j<9;j++)p.c(x+.009*j*j*r,y+(.16+j*.35)*r,z,.344*r,.49*r,.363*r,j%2?'#a26a48':'#c5894c',.77,8,0,0,-j*.052);
  p.surface='leaf';
  for(let j=0;j<10;j++){
    const a=j*2.4;
    for(let k=0;k<4;k++){
      const h=(3.19+.44*sin((k+.29)*.93)+.19*(j%3))*r,l=(.26+.48*k)*r;
      p.e(x+.69*r+sin(a)*l,y+h,z+cos(a)*l,(.48+.16*sin(k))*r,.153*r,.96*r,
        ['#359875','#64b251','#98c846'][j%3],-.63+k*.49,a,0);
      // Align the frond axes with the spoke and droop their tips.
    }
    if(j<4)p.e(x+(.69+.3*cos(a))*r,y+3*r,z+.3*r*sin(a),.33*r,.47*r,.33*r,'#bc6e2b');
  }
}
function pine(p,x,y,z,r){
  p.surface='bark';p.c(x,y+1.4*r,z,.36*r,2.9*r,.34*r,'#855337',.56,8);
  p.surface='leaf';
  for(let i=0;i<4;i++){
    const l=(2.83-i*.48)*r;
    p.c(x,y+(1.72+i*.77)*r,z,l,2.12*r,l,['#236856','#398258','#55a45e','#8ebe63'][i],.07,10,0,i);
    p.surface='powder';p.c(x,y+(1.98+i*.77)*r,z,l*.88,1.81*r,l*.88,'#f0faff',.05,10,0,i);
    p.surface='leaf';
  }
}
function tuft(p,x,y,z,r,rnd,sea){
  p.surface='leaf';
  for(let j=0;j<5;j++){
    const t=j*2.4,u=x+sin(t)*r*.44,v=z+cos(t)*r*.49;
    p.e(u,y+.22*r,v,r*.84,r*(.62+rnd()*.34),r*.66,(sea?['#2c9081','#7eb655','#5aa968']:['#458c50','#7eae42','#a6c95b'])[j%3],.14,t);
    if(j%2)continue;
    for(let k=0;k<3;k++){
      const h=y+(.544+.27*rnd())*r,s=r*(.11+rnd()*.14);
      p.e(u+.14*sin(k*4),h,v+.19*cos(k*4),s,s*.81,s,sea?['#fff8cc','#bb9be3','#ed7c90'][k]:['#fff9d1','#ffbc40','#ff9285'][k]);
    }
  }
}
function lodge(p,x,y,z,r,sea){
  // Gabled honey stall or a shaded, striped seaside kiosk.
  const timber=sea?'#248599':'#934c30',trim=sea?'#fff8e2':'#ffc06a';
  const b=(u,v,t,w,h,d,c,a=0)=>p.b(x+u*r,y+v*r,z+t*r,w*r,h*r,d*r,c,0,0,0,a);
  p.surface=sea?'wall':'wood';b(0,.97,0,2.95,2.02,2.35,sea?'#fff7db':'#d38649');
  for(let i=-3;i<=3;i++)b(0,2.04+(.4+i*.11),0,2.96-(i+3)*.41,.145,2.36,trim);
  for(const s of [-1,1]){
    b(.83*s,2.38,0,2.02,.17,2.96,timber,-s*.51);
    for(let i=0;i<10;i++)b(.83*s,2.49,-1.34+i*.298,2,.115,.219,sea?'#ee7250':'#a73727',-s*.51);
    b(s*1.36,.94,1.16,.13,1.96,.17,timber);
  }
  b(0,1.15,1.2,2.39,1.1,.115,timber);
  p.surface='bulb';b(0,1.11,1.27,2.18,.89,.045,'#ffcb73');
  p.surface='wood';b(0,.62,1.44,2.64,.13,.62,trim);
  for(let i=-1;i<2;i++)b(.56*i,1.16,1.32,.063,.97,.08,timber);
  for(let i=-4;i<=4;i++){
    p.surface='cloth';const c=i%2?'#fff7da':sea?'#36a7b5':'#ef7140';
    b(i*.28,1.76,1.51,.28,.088,.68,c);
    p.e(x+i*.28*r,y+1.72*r,z+1.84*r,.295*r,.29*r,.096*r,c);
    p.surface='matte';p.e(x+i*.23*r,y+.794*r,z+1.52*r,.24*r,.24*r,.24*r,i%3?'#ffaa31':'#ec4b35');
  }
  p.surface='bulb';p.c(x,y+2.275*r,z+1.212*r,.385*r,.12*r,.385*r,'#ffe9a5',1,14,Math.PI/2);
}
export function valley(mats,kind,trees,scenery){
  const sea=kind==='dog';
  let seed=981;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  scenery.add(hillside(mats,sea));
  const batch=()=>{const p=new Craft(mats);p.distant=true;return p;};
  function clump(x,z,type,r){
    const p=batch(),y=ground(x,z,sea);
    if(type==='pine')pine(p,x,y,z,r);
    if(type==='pink'||type==='gold')sakura(p,x,y,z,r,rnd,type==='pink');
    if(type==='palm')palm(p,x,y,z,r);
    if(type==='lemon')lemon(p,x,y,z,r,rnd);
    const route=type==='hut'?(x<0?'share':'kitchen'):null;
    if(route){
      p.surface='stone';
      if(y>0)p.b(x,y-.38,z,3.39*r,.77,3.13*r,'#d4a573',.075);
      lodge(p,x,y,z,r,sea);
      marketDetails(p,x,y,z,r,sea,rnd,route);
    }
    const w=(type==='hut'?3.96:type==='pine'?2.8:5.6)*r,h=(type==='hut'?3.1:5)*r;
    if(y>-.02)p.shadow(x,z,w*1.33,w,type==='hut'?.38:.26,y+.014);
    for(let i=0;i<3;i++)tuft(p,x+cos(2.4*i)*.65,y,z+sin(2.4*i)*.63,.63,rnd,sea);
    const obj=p.group();scenery.add(obj);
    trees.push({obj,x,z,w,d:w,h,y,route});
  }
  H.outcrops.forEach(({x,z},i)=>{
    if(i===0)return; // reserved for the head of the pool
    const show=sea?['','palm','lemon','palm','hut','palm','lemon','lemon']:['','pink','pink','gold','hut','pine','pink','pink'];
    // On the west terrace, leave the flower bed's outermost row uncovered
    // in the overhead gardening lens, including a broad palm crown.
    clump(i===1?x-.265:x,z,show[i],[0,.672,.83,.88,.94,1,.72,.69][i]);
  });
  clump(-12,-3.86,'hut',1.13);
  gardenWing(mats,sea,scenery,trees,rnd);
  clump(18,-5.3,sea?'palm':'pine',1.25);
  // Make each shoulder asymmetrical. Landmark trees are cut away by the
  // same rules as the smaller trees and the house, including in flight.
  for(const [x,z,r,style] of [[12.4,-6.02,1.06,'pink'],[23.5,-5.4,1.2,'gold'],
    [26.19,-3.87,.95,'pine'],[-27.87,-7.31,1.24,'pine'],[-17.21,-7.32,.88,'pink']]){
    clump(x,z,sea?(style==='pink'?style:'palm'):style,r);
  }
  trails(mats,sea,scenery,rnd);
  for(const side of [-1,1]){
    for(let j=0;j<3;j++)clump(side*(29.35+rnd()*.7),j*8.8+.23,sea?'palm':j===1?'pink':'pine',.91+rnd()*.53);
    clump(side*14.05,27.4,sea?'palm':'pink',.84);
  }
  for(let part=0;part<6;part++){
    const p=batch(),sg=part%2?1:-1;
    for(let j=0;j<32;j++){
      const a=part<2?-6+j*.852:9.82+j*.62;
      const x=part<2?sg*(29.59+.83*cos(a*.75)):sg*a;
      const z=part<2?a:part<4?riverEdge(x)[1]+.49+.33*sin(x):-6.38+.74*sin(x);
      if(part>=4&&x< -16)continue;
      const y=ground(x,z,sea);
      p.surface='stone';
      p.e(x,y-.14,z,1.62,.87+rnd()*.65,1.76,sea?'#deb184':'#8d9075',.28,j*.86,.15);
      if(j%4||!sea)tuft(p,x,y+.15,z,.69+.61*rnd(),rnd,sea);
      if(part<2&&j%7<3||part>=4&&j%5===2){
        const u=x+(part<2?sg*.97:0),v=z-(part<2?0:1.18);
        if(sea)tuft(p,u,ground(u,v,sea)+.11,v,1.71+rnd(),rnd,true);
        else pine(p,u,ground(u,v,sea)-.13,v,.48+rnd()*.47);
      }
    }
    if(part===2||part===3){
      // Tuck low bracken and surf-worn stones into the river bend. Keep
      // the view and the exit of the bridge clear, even at pet height.
      for(let j=0;j<32;j++){
        const x=sg*(2.16+j*.79);
        const z=max(riverEdge(x)[1]+.82,28.06+.48*sin(.8*x)+.36*cos(1.82*x));
        const y=ground(x,z,sea);
        p.surface='stone';
        p.e(x,y-.21,z,1.51,1.03+rnd()*.43,1.38,sea?'#e9bd8b':'#8c986d',.231,j*.51,.17);
        if(j%4!==1)tuft(p,x,y+.15,z,.66+rnd()*.67,rnd,sea);
      }
    }
    scenery.add(p.group());
  }
}
