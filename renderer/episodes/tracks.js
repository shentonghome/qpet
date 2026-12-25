import {V,lerp,smooth,clamp} from '../math.js';
import {bead,group,glow,stem,star} from '../miniatures.js';
import {shelter} from '../littleGuests.js';
import {sin,cos,abs,arc,PI,peak,span,size,shade,visitor,glints,shot,aim,ice,pink,butter,moss,reward} from './stage.js';

const sides=[-1,1];
function decision({t,hit,failed,winner,at,result},places,radius=.56){
  for(const side of sides)hit(places[side===1?1:0],radius,side);
  const after=result?at:t-6.93;
  return {
    move:smooth(.067,1.49,after),
    hint:peak(t,3.971,.24)+peak(t,5.514,.213)+peak(failed,.66,.26),
    wrong:peak(failed,.22,.19),
    after,
    place:places[winner===1?1:0]
  };
}

export function hayVole(layer,cast,s){
  const hay=sides.map(i=>{
    const g=group(layer,1.41*i,0,2.01);
    shelter(g,cast.hue,cast.guest);
    shade(g,0,0,1.58);
    return g;
  });
  const bumps=Array.from({length:16},(_,i)=>{
    const g=group(layer,1.54*s*cos(i*.394),.03,2.227+.431*sin(i*.394));
    bead(g,[0x975335,0xecab61],0,0,0,.23,.14,.203);
    return g;
  });
  const mouse=visitor(layer,cast,1.3);
  return ctx=>{
    const {m,t,winner}=ctx;
    const {move,hint,wrong,place,after}=decision(ctx,hay.map(g=>g.position.clone().add(V(0,.348,0))),.64);
    bumps.forEach((g,i)=>size(g,peak(t,.232+i*.185,.32)));
    for(let i=0;i<2;i++)hay[i].rotation.z=.17*sin(t*24)*(sides[i]===winner?hint:wrong);
    const p=mouse(m,winner*(1.41-1.16*move),.04+.39*arc(move),1.596+.85*move,-winner*.58,arc(move),
      .74*hint+smooth(0,.39,after),-.23*arc(move));
    const chase=V(1.54*s*cos(t*2.13),.21,2.327);
    const reach=peak(t,1.68,.23)+peak(t,2.98,.25);
    aim(m,t<3.07?chase:after>0?p:place,{lie:.712*span(t,.61,1.54,4.04,5.35),paw:reach,
      shift:.15*sin(2.137*t),ears:.29*hint,nod:.16*wrong,tilt:-winner*wrong*.19});
    m.sound=['rustle',t-.61,'paw_wood',.238,1.44];
    shot(m,[[0,0,1.4,.82,.411,.26,13.7],[1.76,0,.62,2,.11,.151,10.91],
      [3.42,0,.72,1.73,.01,.821,12.9],[6.61,0,1.173,1.53,0,.47,12.81],
      [8,.19,.601,2.09,-.56,.114,8.39],[9.33,0,1.48,.8,.18,.067,11.79]]);
  };
}

function acorn(parent,x,z){
  const g=group(parent,x,.214,z);
  bead(g,[0xb95015,0xffb547],0,0,0,.168,.206,.164);
  bead(g,[0x743424,0xc47c39],0,.111,0,.195,.107,.199);
  stem(g,0x794722,[[0,.133,0],[.03,.224,0],[.059,.251,0]],.023);
  bead(g,moss,.104,.211,0,.115,.048,.037).rotation.z=.38;
  return g;
}

export function oakSquirrel(layer,cast,s){
  const friend=visitor(layer,cast,1.17);
  const nuts=sides.map(i=>acorn(layer,i*1.16,2.35));
  const trail=Array.from({length:6},()=>group(layer));
  trail.forEach((g,i)=>bead(g,moss,0,0,0,.127,.229,.018));
  const thanks=reward(layer);
  return ctx=>{
    const {m,t,winner}=ctx;
    const {move,after,wrong,hint}=decision(ctx,nuts.map(n=>n.position));
    const toss=arc(move);
    const dir=winner*s;
    for(let i=0;i<2;i++){
      const ac=nuts[i],side=sides[i],right=side===winner;
      const roll=smooth(.49,2.799,t);
      ac.position.set(side*(1.133+.756*arc(roll)),.219+2.446*(1-roll)+.358*abs(sin(t*7))*arc(roll),2.327);
      ac.rotation.z=side*(6.281*roll+.47*sin(t*20)*(right?hint:wrong));
      if(right){
        ac.position.x-=side*.731*move;
        ac.position.y+=1.301*toss+.059*move;
        ac.position.z+=.173*move;
      }
    }
    const dest=nuts[winner===1?1:0].position;
    const f=friend(m,winner*(1.71-.821*move),.01+.21*toss,1.524+.86*move,-winner*.7,move,1,.08*sin(t*4));
    thanks(f,after-1.14);
    trail.forEach((g,i)=>{
      const u=(t*.219+.167*i)%1;
      g.position.set(s*(1.991-.169*i+.42*cos(u*7+i)),4.27-4.21*u,-.13+.421*i);
      g.rotation.set(1.3*u,5*u+i,i+u*2.1);size(g,arc(u));
    });
    aim(m,dest,{sit:.961,bow:.68*span(t,2.83,3.64,5.14,6.23),headY:-.097*hint,
      nod:.167*hint-.315*toss,shift:winner*.177*arc(move),wag:.545*sin(t*10),jaw:.351*move});
    m.sound=['catch',after-.24,'paw_wood',.29,1.1];
    shot(m,[[0,0,2.24,.92,.66,.23,13.41],[2.37,0,1.13,1.61,.376,.076,12.89],
      [4.39,0,.79,1.572,-.17,.43,11.92],[6.87,.17*dir,1.31,1.64,-.346,.29,12.65],
      [8.6,.47*dir,1.073,1.634,-.594,.17,9.26],[9.45,0,1.89,1,-.19,.09,11.36]]);
  };
}

export function woolly(layer,cast,s){
  const sheep=Array.from({length:3},()=>visitor(layer,cast,.92));
  const gates=sides.map(i=>{
    const g=group(layer,i*1.52,0,2.55);
    for(const sign of sides){
      bead(g,butter,.44*sign,.321,0,.051,.331,.05);
      bead(g,0xfff5c4,.44*sign,.637,0,.069);
    }
    const bar=group(g,-.43,.265,0);
    for(const sign of sides)bead(bar,[0x926241,0xf3ce82],.43,.092*sign,0,.471,.052,.042);
    return {bar,g};
  });
  const grass=bead(layer,moss,0,.029,1.54,2.51,.036,2.09);
  grass.material.userData.level=.29;
  const halo=glints(layer,10,0xf7e16f);
  return ctx=>{
    const {m,t,winner}=ctx;
    const {move,place,after,hint,wrong}=decision(ctx,gates.map(({g})=>g.position.clone().add(V(0,.36,0))),.71);
    for(let i=0;i<2;i++){
      const {bar}=gates[i],ok=sides[i]===winner;
      bar.rotation.y=ok?-1.509*move:.45*wrong;
      bar.rotation.z=ok?.169*hint:-.11*wrong;
    }
    const turn=smooth(.16,3.451,t);
    for(let i=0;i<3;i++){
      const a=turn*PI*1.02-.42*i;
      const out=smooth(.18*i,.18*i+1.17,after);
      const x=winner*lerp(-1.56*cos(a),1.52-i*.28,out);
      const z=lerp(1.86+.48*sin(a)+.116*i,3.21-i*.27,out);
      sheep[i](m,x,.068+.071*abs(sin(13*t+i*2))+.18*arc(out),z,winner*arc(turn),.8,1,.068*sin(5*t+i));
    }
    halo(place,after-.44);
    aim(m,place,{sit:1,yaw:.48*winner*(turn-.41),shift:.18*winner*turn,
      prance:arc(turn),bow:.71*(1-move),ears:.24*hint,jaw:.35*arc(move),wag:.31*sin(t*11)});
    m.sound=['gate',after-.29,'chime',.204,1.39];
    shot(m,[[0,0,1.7,.83,.31,.143,13.4],[1.981,0,.7,1.09,.52,.981,13.6],
      [3.711,0,.181,1.506,0,1.43,13.35],[6.59,0,.221,1.57,0,1.37,13.2],
      [7.91,1.07*winner*s,.567,2.133,-.168,.08,8.49],[9.32,0,1.419,.79,.238,.152,12.58]]);
  };
}

export function snowFox(layer,cast,s){
  const snow=group(layer);
  const banks=sides.map(side=>{
    const g=group(snow,side*1.37,0,1.91);
    bead(g,ice,0,0,0,.679,.461,.575);
    bead(g,0xfffcfc,-.104,.213,.093,.518,.307,.382);
    return g;
  });
  const steps=Array.from({length:8},(_,i)=>{
    const step=group(snow);
    bead(step,0x6690c9,0,0,0,.073,.017,.071);
    for(let j=-1;j<=1;j++)bead(step,0x6b93d7,j*.061,0,.096-.031*abs(j),.029,.017,.04);
    return step;
  });
  const dust=Array.from({length:23},(_,i)=>bead(snow,ice,0,0,0,.026+.014*(i%3)));
  const fox=visitor(layer,cast,1.33);
  const glow=reward(layer);
  return ctx=>{
    const {m,t,winner}=ctx;
    const {move,after,place,wrong,hint}=decision(ctx,banks.map(g=>g.position.clone().add(V(0,.26,0))),.66);
    for(const [i,paw] of steps.entries()){
      const u=i/8;
      paw.position.set(winner*(.21+1.276*u)+.116*(i%2),.044,3.231-.953*u+.086*sin(i));
      paw.rotation.y=-winner;
      size(paw,smooth(.38*i,.38*i+.49,t));
    }
    for(const [i,f] of dust.entries()){
      const u=(t*.19+.207*i)%1;
      f.position.set(2.31*cos(7*i)+.174*sin(5*u),4.14-4.15*u,1.48+1.35*sin(2*i));
      f.visible=u<.93;
    }
    banks.forEach((g,i)=>{g.position.y=.12*(sides[i]===winner?hint:wrong);});
    const p=fox(m,winner*(1.37-.439*move),.038+.31*hint+.751*arc(move),
      1.711+.522*move,-.263*winner,arc(move),smooth(0,.36,after)+.93*hint,.247*winner*arc(move));
    glow(p,after-.98);
    aim(m,t<3?steps[Math.min(7,Math.floor(t/.38))].position:p,
      {lie:.918*smooth(.79,3.53,t),tilt:winner*(.09+.11*move),eyes:1-.79*peak(after,1.8,.41),
        nod:.14*wrong,smile:.6*move,jaw:.17*move});
    m.sound=['snow',after-.25,'bubble',.18,.83];
    shot(m,[[0,0,1.37,1,.19,.25,13.69],[1.263,0,.309,2.45,.04,1.17,8.66],
      [3.42,0,.866,1.75,-.139,.611,12.851],[6.39,0,.866,1.96,.076,.261,12.86],
      [8.26,.421*s*winner,1.041,1.36,.399*winner*s,.157,8.951,.34],[9.33,.31*s*winner,1.193,1.311,.139,.107,9.13]]);
  };
}

function maple(layer,i){
  const g=group(layer);
  for(let j=-2;j<=2;j++){
    const a=j*.638;
    bead(g,i%2?[0xca3323,0xff9b32]:[0xd46329,0xffcd52],sin(a)*.127,cos(a)*.12,0,.071,.173-.014*abs(j),.017).rotation.z=-a;
  }
  stem(g,0x963627,[[.041,-.109,.001],[0,0,.013],[0,.203,.02]],.01);
  return g;
}

export function leafHog(layer,cast,s){
  const mapleLeaves=Array.from({length:17},(_,i)=>maple(layer,i));
  const trails=sides.map(i=>V(i*1.363,.236,2.04));
  const hog=visitor(layer,cast,1.09);
  return ctx=>{
    const {m,t,winner,anchor}=ctx;
    const {move,after,hint,wrong,place}=decision(ctx,trails,.638);
    const snout=anchor(0,-.183,1.14);
    for(let i=0;i<mapleLeaves.length;i++){
      const g=mapleLeaves[i],dir=i%2?-1:1;
      const u=smooth(.132*i,1.19+.133*i,t);
      const drift=dir===winner?move:0;
      const spring=dir===winner?hint:wrong;
      g.position.set(dir*1.35+.27*sin(i*1.47)+.74*sin(i+6*u)*(1-u),.116+.032*(i%8)+
        (1-u)*3.29+.211*spring+(1.07+.3*sin(i))*arc(drift),2.036+.28*cos(i*3.11));
      g.position.x+=dir*drift*.484*sin(i);
      if(i===0)g.position.lerp(snout,smooth(.26,1.8,after));
      g.rotation.set(-u*.923*Number(i!==0||after<1.1),.39*sin(t+2*i),i+u*4+.19*spring+drift*5);
    }
    const p=hog(m,winner*(1.357-.52*move),.04,1.79+.46*move,-.44*winner,arc(move),move,-2*PI*winner*move);
    const flick=peak(after,2.013,.243);
    aim(m,move>.91?snout:move>0?p:place,{sit:.021,tilt:-winner*(.13+.091*hint),nod:.31*flick,
      eyes:1-.972*flick,listen:hint,smile:.314*move,ears:-.26*flick});
    m.sound=['leaves',after-.24,'huff',.193,1.276];
    shot(m,[[0,0,1.811,.83,-.413,.19,13.51],[1.398,.39,1.82,1.16,-.716,.121,11.21],
      [3.39,0,1.113,1.794,-.084,.22,12.86],[6.39,0,1.098,1.701,.11,.11,12.661],
      [8.831,.11*s*winner,2.26,.901,.18,.078,8.88],[9.98,0,2.141,.75,-.236,.11,10.64]]);
  };
}
