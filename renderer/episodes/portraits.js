import {V,lerp,smooth,clamp} from '../math.js';
import {bead,group,glow,star,stem,heart} from '../miniatures.js';
import {sin,cos,arc,PI,peak,span,size,visitor,glints,shot,aim,pink,moss,butter,blooms,reward} from './stage.js';

// The butterfly lands over a real moving collar rather than a screen point.
// A soft shutter briefly holds a rose frame in the guest's plane.
export function peonyWing(layer,cast,s){
  const wing=visitor(layer,cast,1.25);
  const glint=glints(layer,11,0xffaf88);
  const frame=group(layer,0,2.18,1.75);
  const light=glow(frame,0xffeddc,0,0,0,5.71,5.5,.38);
  for(const x of [-1,1])for(const y of [-1,1]){
    stem(frame,0xffcf90,[[1.59*x,1.09*y,0],[1.56*x,1.35*y,0],[1.32*x,1.36*y,0]],.018);
    star(frame,1.55*x,1.34*y,.072,0xd34360);
  }
  const petals=Array.from({length:14},()=>group(layer));
  petals.forEach(g=>bead(g,pink,0,0,0,.064,.119,.026));
  return ({t,at,hit,early,m,anchor,result,actor,scale})=>{
    const pose=span(t,1.42,3.77,6.61,8.66);
    const snap=result?at:t-6.37;
    const neck=actor?.rig?.bell?.getWorldPosition(V()).divideScalar(scale)||anchor(0,-1.07,.49);
    const land=early?anchor(s*.814,.89,.28):neck.add(V(.35*s,.084,.225));
    const path=V(1.54*s*cos(t*2),2.27+.92*sin(t*2.29),1.77+.36*cos(t));
    path.lerp(land,span(t,1.22,4.16,7.06,8.65));
    if(result==='send')path.lerp(V(-2.89*s,4.76,1.28),smooth(.11,2.68,at));
    const target=wing(m,path.x,path.y,path.z,.19*s,1-.83*pose,1-smooth(8.19,9.33,t),.29*pose*s);
    hit(target,.52);
    size(frame,span(snap,0,.31,1.47,2.3));
    light.scale.setScalar(.11+.87*peak(snap,.29,.144));
    glint(land,snap,.89);
    for(const [i,g] of petals.entries()){
      const k=(t*.23+i*.118)%1;
      g.position.set((i%2?1:-1)*(1.591+.48*cos(i+t)),4.31-4.29*k,1.71+.66*cos(13*i));
      g.rotation.set(2*k,i+k*9,i+t*1.66);
      size(g,arc(k)*span(t,.14,2.35,8.16,9.91));
    }
    m.owner=pose;
    aim(m,target,{sit:0,tilt:-s*.164*pose,eyes:1-.84*peak(snap,.23,.145),
      nod:-.119*pose,smile:.66*pose,ears:.15*pose,lookUp:early?pose:0});
    m.sound=['camera',snap-.21,'tinkle',.28,1.23];
    shot(m,[[0,0,1.9,.63,-.35,.22,13],[1.53,.17,1.99,1.18,-.71,.063,10.63],
      [3.97,.136,2.28,.75,.22,.134,8.95],[6.43,0,2.21,.95,.021,.077,8.781],
      [8.48,0,2.09,.73,-.272,.188,10.39]]);
  };
}

export function moonMoth(layer,cast,s){
  const moth=visitor(layer,cast,1.12);
  const moon=group(layer,1.43*s,3.44,-.92);
  const points=Array.from({length:21},(_,i)=>{
    const a=1.093+4.145*i/20;
    return [.571*cos(a),.571*sin(a),0];
  });
  stem(moon,0xffdea4,points,.11);
  glow(moon,0xffdfbe,0,0,-.09,2.66,2.66,.21);
  const constellation=group(layer,0,0,-.74);
  const orbit=[[-1.96,2.59],[-1.68,3.21],[-1.03,3.72],[-.11,3.93],[.69,3.72],[1.41,3.46]];
  const stars=orbit.map(([x,y],i)=>{
    const g=group(constellation,s*x,y,0);
    star(g,0,0,.111,0x98bbff);
    glow(g,0xa0b4ff,0,0,0,.517,.517,.55);
    if(i){
      const [a,b]=orbit[i-1];
      stem(g,0xbfc9ff,[[0,0,0],[s*(a-x)*.51,(b-y)*.5,0],[s*(a-x),b-y,0]],.01);
    }
    return g;
  });
  const trail=glints(layer,7,0xb2bfff);
  return ({t,win,at,hit,m,early,anchor})=>{
    const u=clamp((t-.62)/6.5+.19*win);
    size(moon,smooth(0,1.19,t));
    stars.forEach((g,i)=>size(g,smooth(i*.172,.129+i*.172,u)));
    const close=span(t,6.35,8.11,9.31,10.52);
    const p=V(s*(-1.75+3.18*u),1.85+1.59*smooth(0,.64,u)+.32*sin(t*3.41),1.39+.21*sin(t));
    if(early)p.lerp(anchor(-s*.781,.47,.93),span(at,.051,.93,1.47,2.97));
    p.lerp(V(1.44*s,3.47,-.63),close);
    moth(m,p.x,p.y,p.z,-s*.26,.45);
    trail(p,at,.53);hit(p);
    const rest=smooth(2.16,8.31,t);
    aim(m,p,{lie:rest,nod:-.216*(1-rest),eyes:1-rest*.979,headY:-.103*rest,
      tilt:.111*s*rest,ears:-.124*rest,listen:.14*peak(at,.25,.46)});
    m.sound=['glow',t-2.45,'chime',.24,.87];
    shot(m,[[0,0,1.61,.37,.09,.18,13.41],[2.31,-.68,2.87,.72,.412,.016,9.65],
      [4.57,.09,2.48,.181,.17,.004,12.87],[6.27,.74,2.33,.16,-.35,.086,12.36],
      [8.6,0,1.31,.817,-.51,.277,9.37,.22]]);
  };
}

export function puffSeed(layer,cast,s){
  const puff=visitor(layer,cast,1.44);
  const seeds=Array.from({length:19},(_,i)=>{
    const g=group(layer);
    stem(g,0xc4864d,[[0,-.12,0],[.012,-.073,0],[0,0,0]],.012);
    for(let j=-1;j<=1;j++)bead(g,0xfff7de,.048*j,0,0,.028,.079,.017).rotation.z=-j*.8;
    return g;
  });
  const sprout=blooms(layer,7,[0xefac32,0xffebb0]);
  return ({t,at,early,m,hit,result,anchor})=>{
    const blow=result?at:t-5.27;
    const land=span(t,.72,3.67,5.37,6.33);
    const nose=anchor(0,-.286,1.13);
    const pos=V(s*1.91,2.39+.54*cos(4*t),1.43).lerp(nose,land);
    const scatter=smooth(0,.36,blow);
    puff(m,pos.x,pos.y,pos.z,.11,.7,1-.998*scatter);
    hit(pos,.47);
    for(let i=0;i<seeds.length;i++){
      const u=clamp((blow-i*.014)/3.06),a=i*2.4;
      const g=seeds[i];
      const wind=s*(early?-1.72:1.72)*u;
      g.rotation.set(a+u*4,2*u,a-u*5);
      g.position.set(nose.x+wind+arc(u)*1.96*cos(a),lerp(nose.y,.14,u)+(1.13+.72*sin(a))*arc(u),
        1.59+1.61*arc(u)*sin(3*a)+u*.461);
      size(g,arc(u)**.5);
    }
    sprout(smooth(2.24,3.59,blow),i=>V((early?-s:s)*(1.08+.17*i),.118+.19*sin(i),1.78+.57*sin(i*2)));
    const sneeze=peak(blow,.127,.153)*(early?.14:1);
    aim(m,pos,{eyes:1-.95*sneeze-.48*peak(blow,-.32,.198),jaw:.57*sneeze,
      nod:.28*sneeze-.236*peak(blow,-.25,.224),headY:-.123*sneeze,
      ears:-.261*sneeze,tilt:s*.15*peak(blow,1.67,.517)});
    m.sound=['puff',blow,early?'tinkle':'huff',.28,1.32];
    shot(m,[[0,0,1.76,.97,.17,.11,12.8],[2.24,.44,2.245,1.06,.39,.059,9.68],
      [4.92,0,2.26,1.151,.023,.014,7.26],[5.88,0,1.94,1.126,-.071,.16,14.63],
      [8.92,.47,1.41,1.18,-.46,.35,12.51]]);
  };
}

export function honeyBee(layer,cast,s){
  const bee=visitor(layer,cast,1.25);
  const path=Array.from({length:7},(_,i)=>V(s*(i-3)*.551,.161+.099*cos(i*4),1.657+.757*sin(i*.516)));
  const flowers=blooms(layer,[...path].length,[0xf2816b,0xfdd5a1]);
  const gift=group(layer), bow=reward(layer);
  for(const side of [-1,1])bead(gift,pink,.119*side,0,0,.138,.101,.063).rotation.z=side*.34;
  bead(gift,butter,0,0,.027,.066);
  const sparks=glints(layer,11);
  return ({t,m,early,hit,win,at,anchor})=>{
    const fly=smooth(.18,6.08,t),curve=sin(PI*fly);
    const deliver=smooth(5.96,7.56,t);
    const a=V(s*(fly-.5)*3.41,.736+.31*cos(42*fly),1.83+.66*curve);
    const top=anchor(.063,.94,.36);
    a.lerp(top.clone().add(V(.321*s,.256,.15)),deliver);
    const exit=smooth(7.63,9.271,t);
    a.x-=s*exit*2.634;
    a.y-=exit*1.32;
    bee(m,a.x,a.y,a.z,-s*.31,1,1-smooth(8.84,9.64,t));
    hit(a,.46);
    gift.position.copy(a).add(V(0,-.28,0)).lerp(top,smooth(6.83,7.59,t));
    gift.rotation.z=.137*s*sin(t*6);
    size(gift,span(t,4.03,5.17,7.39,8.01));
    flowers(fly+.14+.31*win,i=>path[i]);
    sparks(a,at,early?.87:1.36);
    bow(top,t-7.29);
    aim(m,a,{sit:.55,shift:.136*sin(t*3.35)*curve,prance:curve,lookUp:deliver*(1-exit),
      tilt:-s*.136*deliver,smile:.55*win,jaw:.2*deliver,wag:.43*sin(9*t)});
    m.sound=['bloom',t-6.85,'tinkle',.28,1.24];
    shot(m,[[0,0,1.721,.93,.014,.19,13.18],[1.41,-1.03,.61,2,-.37,.26,8.96],
      [3.57,.08,.783,2.176,.071,.066,10.51],[5.89,.933,1.36,1.428,.713,.095,12.56],
      [7.45,.17,2.637,.761,.32,.26,9.14],[8.89,0,2.12,.65,0,.17,10.59]]);
  };
}
