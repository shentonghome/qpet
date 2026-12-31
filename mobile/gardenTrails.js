import {Craft} from './craft.js';
const H=globalThis.QPetHabitat;
const {cos,sin,abs}=Math;

function crate(p,x,y,z,r,rnd,sea){
  p.surface='wood';
  for(const side of [-1,1]){
    p.b(x+side*r*.44,y+r*.27,z,.09*r,.52*r,.76*r,'#985332');
    for(const h of [.12,.34])p.b(x,y+h*r,z+side*r*.394,.94*r,r*.17,.067*r,'#d69850');
  }
  p.surface='leaf';
  for(let i=-1;i<2;i++)for(let j=-1;j<=1;j++){
    const u=x+.258*i*r,v=z+.21*j*r,h=y+r*(.48+.107*rnd());
    p.e(u,h,v,.27*r,.26*r,.276*r,sea?'#ffb31f':i%2?'#e95037':'#f48d37');
    p.e(u+.051*r,h+.134*r,v,.156*r,.048*r,.083*r,'#75a72a',.42,.22,.81);
  }
}
function pennants(p,x,z,r,sea){
  const tints=sea?['#4bbbc2','#fff3d2','#e97b54']:['#f5b64d','#fa8254','#fff0b7'];
  const y=2.52*r;
  for(const d of [-1,1]){
    p.surface='wood';p.c(x+d*2*r,y*.5,z,.092*r,y,.092*r,'#89452b',1,7);
    p.surface='metal';p.c(x+d*2*r,y,z,.168*r,.18*r,.168*r,'#b06933',1,8);
    p.surface='bulb';p.e(x+d*2*r,y+.143*r,z,.23*r,.294*r,.23*r,'#ffda67');
  }
  const path=u=>[x+r*2*u,y-(1-u*u)*.356*r,z+.104*cos(u*3)];
  p.surface='cloth';p.cord(Array.from({length:13},(_,i)=>path((i-6)/6)),.018,'#82523e',false,15);
  for(let i=-5;i<=5;i++){
    const [a,b,c]=path(i/5.8);
    p.c(a,b-.18*r,c,.384*r,.33*r,.088*r,tints[(i+6)%3],.018,4,Math.PI,.71,.24*i/5);
  }
}
export function marketDetails(p,x,y,z,r,sea,rnd,route){
  // The same two counters can be reached from the field notebook. A red
  // letter box marks deliveries, preserves and fruit mark the kitchen.
  if(y>0)for(let i=0;i<5;i++){
    const t=i*.2;
    p.surface='stone';
    p.b(x,y*(1-t)-.116,z+(1.48+.29*i)*r,(1.77+.12*i)*r,.255,.37*r,sea?'#f6cb95':'#cb9164',.045);
  }
  crate(p,x-1.4*r,y,z+1.51*r,.89*r,rnd,sea);
  p.surface='metal';
  if(route==='share'){
    p.b(x+1.317*r,y+.664*r,z+1.4*r,.72*r,1.34*r,.62*r,'#c43725',.12*r);
    p.b(x+1.317*r,y+1.1*r,z+1.715*r,.452*r,.088*r,.025*r,'#6b2e26');
    p.b(x+1.317*r,y+.766*r,z+1.716*r,.44*r,.26*r,.02*r,'#fff6d9');
    for(const s of [-1,1])p.b(x+(1.317+s*.103)*r,y+.8*r,z+1.743*r,.236*r,.024*r,.03*r,'#8b653f',0,0,0,s*.577);
  }else{
    for(const s of [-1,1]){
      p.c(x+(1.23+s*.25)*r,y+.358*r,z+1.5*r,.436*r,.67*r,.43*r,s===1?'#df7d37':'#2a9688',.72);
      p.c(x+(1.23+s*.25)*r,y+.703*r,z+1.5*r,.376*r,.072*r,.38*r,'#ffefca');
    }
  }
}
export function trails(mats,sea,scenery,rnd){
  for(const s of [-1,1]){
    const p=new Craft(mats,'stone');p.distant=true;
    const lane=s===-1?-17.5:21;
    for(let i=0;i<51;i++){
      const x=s*(1.31+i*.477),z=H.gardenPath(x);
      // Flat chips and roadside petals are walkable and sit below furniture.
      for(const d of [-1,1]){
        const u=x+rnd()*.46,v=z+d*(.61+.31*rnd());
        const size=.036+.167*rnd();
        const above=H.relief(u,v);
        p.e(u,above-.005,v,size,.026,size*.63,i%3?'#edd09c':'#ab985e',0,rnd()*5);
        if(i%4===1)p.e(u+.093,above+.011,v-.04,.074,.018,.051,'#fff7c3',0,-.38);
      }
    }
    const k=s<0?-1:1;
    for(let j=0;j<14;j++){
      const a=j/13;
      const x=lane+.69*cos(6.3*a)+.19*sin(15.8*a);
      const z=H.gardenPath(lane)-a*(s===-1?9.66:8.33);
      const dy=H.relief(x,z+.1)-H.relief(x,z-.1);
      p.c(x,H.relief(x,z)-.021,z,.69+.255*rnd(),.055,.472,s===-1?'#dbbd8b':'#efce96',1,9,-Math.atan(5*dy),k*(rnd()-.44));
    }
    for(let j=0;j<4;j++){
      const x=s*(13.8+j*3.61),z=22.06+.06*sin(j);
      p.surface='wood';
      for(const dx of [-.48,.48]){
        p.c(x+dx,.206,z,.118,.8,.125,'#986439',.92,7);
        p.c(x+dx,.626,z,.146,.07,.148,'#fff1bd',.83,9);
      }
      for(let i=0;i<6;i++)p.b(x,.106,z+(i-3)*.19,1.051,.105,.168,i%2?'#de9455':'#bc733b');
      if(j%2===0){
        p.surface='bulb';p.e(x-.48,.78,z,.196,.236,.192,'#ffe780');
      }
    }
    // Seasonal stalls stand on protected pockets. Nothing solid is added
    // on the editable lawn, even when the player brings their own furniture.
    if(s===1)pennants(p,24.05,10.86,.91,sea);
    else pennants(p,-12.53,-1.46,1.16,sea);
    scenery.add(p.group());
  }
}
