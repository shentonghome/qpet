import {V,lerp,smooth,clamp} from '../math.js';
import {bead,group,glow,stem,star} from '../miniatures.js';
import {toyBox,blossom} from '../littleGuests.js';
import {PI,sin,cos,abs,arc,peak,span,shade,size,visitor,ripple,glints,shot,aim,ice,moss,pink,butter,reward} from './stage.js';

function cookie(layer){
  const g=group(layer);
  bead(g,[0xb56330,0xffd18b],0,0,0,.225,.221,.069);
  for(let i=0;i<7;i++)bead(g,0x683927,.124*sin(i*2.4),.136*cos(i*2.4),.061,.026);
  return g;
}

// One biscuit rolls away, the chick gives chase, and a second biscuit
// turns up for the waiting cat. Catch the first one to share it.
export function biscuitChick(layer,cast,s){
  const tin=group(layer,s*1.31,0,1.67), lid=toyBox(tin,cast.hue,cast.guest);
  tin.rotation.y=-s*.37;
  shade(tin,0,0,1.6);
  const chick=visitor(layer,cast,1.18);
  const snack=cookie(layer), other=cookie(layer);
  const cheers=reward(layer);
  return ({t,at,early,dt,hit,m,win,result})=>{
    const roll=smooth(.81,4.26,t)*(1-.41*win*early);
    snack.position.set(s*(1.49-3.14*roll),.239+.09*abs(sin(t*6))*(1-roll),2.53+.39*sin(roll*PI));
    snack.rotation.set(0,.16,s*(roll*12.3+.06));
    const open=smooth(0,early?.83:.29,early?at:dt);
    lid.rotation.x=-open*1.98;
    const hop=smooth(.05,1.18,dt);
    const run=smooth(1.09,3.35,dt);
    const come=lerp(1.31,snack.position.x*s+.46,run);
    const chickAt=chick(m,s*come,.031+.69*open*(1-hop)+.58*arc(hop)+.109*abs(sin(t*11))*arc(run),
      1.66+.84*hop,-s*.73,arc(run),open,.08*sin(t*11)*arc(run));
    const share=smooth(1.96,3.34,dt);
    other.position.set(s*(1.34-.85*share),.237+.94*arc(share),1.88+.36*share);
    other.rotation.z=-s*share*5;
    size(other,smooth(1.85,2.23,dt));
    hit(t<3.67?snack.position:chickAt,.59);
    cheers(chickAt,result?at-1.11:dt-3.54);
    aim(m,dt<0?snack.position:chickAt,{paw:span(t,2,2.57,3.06,3.34),lick:peak(dt,3.42,.29),sit:0});
    m.sound=dt<0?['roll',t-.9,'paw_wood',.25,1.12]:['cluck',dt-.13,early?'tinkle':'bubble',.29,1.31];
    shot(m,[[0,0,1.65,.62,.13,.19,13.2],[2.33,.12,1.31,1.52,-.42,.064,10.5,.49],
      [3.47,.62,1.42,1.67,-.194,.19,10.75],[4.28,.21,1.63,1,.07,.16,13.8],
      [6.59,-.36,1.21,1.49,.48,.38,11.78],[8.62,-.36,1.82,1.16,.19,.11,11.57]]);
  };
}

export function lotusFrog(layer,cast,s){
  const pool=group(layer,0,0,2.02);
  const pond=bead(pool,[0x4eaeae,0xaff1e8],0,.031,0,2.47,.037,1.07);
  pond.material.userData.level=.53;
  const pads=[-1,0,1].map((i)=>{
    const g=group(pool,s*1.34*i,.085,i===0?.43:-.19);
    bead(g,moss,0,0,0,.496,.046,.365);
    for(let j=-2;j<=2;j++)stem(g,0x98d277,[[0,.047,0],[j*.125,.047,.142],[j*.166,.031,.238]],.008);
    return g;
  });
  const flower=blossom(pads[2],pink);flower.scale.setScalar(2.7);flower.position.y=.181;
  const frog=visitor(layer,cast,1.21),waves=ripple(layer), splash=glints(layer,9,0x74ccef);
  return ({t,dt,at,m,hit,early,result})=>{
    const a=smooth(.96,1.76,t),b=smooth(3.67,early?4.88:4.27,t),c=smooth(5.43,6.38,t);
    const hop=arc(a)+arc(b)+arc(c);
    const direction=early?-1:1;
    const x=s*(-1+a+direction*(b-c))*1.34;
    const pos=frog(m,x,.131+.47*arc(a)+(early?.36:1.36)*arc(b)+.61*arc(c),
      1.83+.62*(a-b+c),s*(.57-.88*c),hop,1,s*.14*hop,.18*hop);
    pads[1].position.y=.085-.085*(peak(t,1.83,.21)+peak(t,6.47,.26));
    pads[1+direction].rotation.z=s*.18*peak(dt,.71,.33)*sin(dt*17);
    flower.rotation.z=.16*sin(3*t)+.55*peak(dt,.78,.35);
    waves(0,.092,2.39,result?at:dt-2.63,1.22);
    splash(V(1.34*s*direction,.21,1.88),dt-(early?1.19:.61),.74);
    hit(pos,.61);
    aim(m,pos,{lie:span(t,.12,1.7,2.7,3.61),paw:span(t,5.02,5.49,5.84,6.09),
      nod:-.29*arc(b),eyes:1-.89*peak(dt,.87,.19)});
    m.sound=['drop',dt-(early?1.19:.61),'bubble',.32,.89];
    shot(m,[[0,0,1.42,1,.39,.43,14.33],[1.93,0,.59,1.94,.08,1.25,11.64],
      [3.26,0,.62,2.17,-.5,.42,8.74],[4.23,.27,1.54,1.34,-.28,.06,13],
      [6.37,0,1.22,1.76,.19,.277,10.12],[8.92,0,1.65,.961,.42,.46,11.36]]);
  };
}

export function icePenguin(layer,cast,s){
  const rink=group(layer);
  const sheet=bead(rink,ice,0,.026,1.84,2.58,.037,1.193);
  sheet.material.userData.level=.54;
  for(let j=0;j<3;j++){
    const line=Array.from({length:9},(_,i)=>[(i-4)*.447,.068,1.94+.246*sin(i*.85)+j*.119]);
    stem(rink,0xe1fcff,line,.011);
  }
  const penguin=visitor(layer,cast,1.36);
  const spray=glints(layer,13,0x75d5f6);
  const scarf=group(layer);
  bead(scarf,0xe44136,0,0,0,.236,.049,.194);
  const end=bead(scarf,0xff6555,.238,0,0,.209,.049,.061);
  return ({m,t,dt,early,at,hit,win})=>{
    const brake=early?win:0;
    const skate=1.88*cos(1.67*t)*span(t,0,.76,3.44,4.59);
    const spin=smooth(0,1.53,dt);
    const glide=smooth(1.48,3.2,dt);
    const x=s*(skate*(1-brake)+1.42*glide);
    const lean=.59*sin(1.67*t)*span(t,.27,1.12,3.31,3.88)*(1-brake);
    const turn=2*PI*spin*(early?.26:2);
    const height=.069+(early?.15:.56)*arc(spin);
    const z=1.96+.51*cos(2.92*t)*(1-glide);
    const atIce=penguin(m,x,height,z,-lean+turn,.93,1,.38*lean,early?0:.28*arc(spin));
    scarf.position.set(x-.21*sin(lean),height+.351,z+.008);
    scarf.rotation.set(.04,turn,.36*lean);
    end.rotation.z=.48*sin(t*7);end.position.x=s*.288;
    hit(atIce,.559);
    spray(atIce,early?at:dt-.15,.96);
    aim(m,atIce,{sit:.71,shift:.139*lean,yaw:.21*sin(1.68*t),tilt:lean*.23,
      jaw:.54*span(dt,.08,.71,2.11,2.78),wag:.37*sin(t*11)});
    m.sound=['ice',dt-.07,early?'chime':'huff',.31,1.15];
    shot(m,[[0,0,1.41,.93,.31,.25,14],[1.63,-.79,.73,2,-.44,.078,10.32],
      [3.5,.69,.72,2.09,.39,.089,11.44],[4.61,0,1.4,1.5,.06,.61,12.8],
      [6.33,.72,1.52,1.37,-.42,.19,11.34],[8.5,0,2.1,.73,-.14,.005,8.96]]);
  };
}

export function thiefMouse(layer,cast,s){
  const hat=group(layer);
  bead(hat,[0x30233b,0x573871],0,0,0,.55,.048,.46);
  bead(hat,[0x2f203a,0x644481],0,.137,0,.355,.216,.328);
  bead(hat,0xdd4566,0,.066,0,.374,.044,.356);
  star(hat,0,.079,.064).position.z=.35;
  const thief=visitor(layer,cast,1.26);
  const spot=glow(layer,0xffdd7c,0,.017,0,1.92,1.54,.49);
  spot.rotation.x=-PI/2;
  const coins=glints(layer,12);
  return ({t,early,win,hit,dt,m,anchor})=>{
    const race=span(t,.07,.98,3.65,5.08);
    const x=s*(1.58*sin(2*t)*race-1.43*smooth(4.33,6.69,t)),z=1.92+.67*abs(sin(1.91*t));
    const leap=smooth(.03,1.26,dt);
    const landing=anchor(0,.987,-.037);
    const pos=thief(m,x,.016+.18*arc(leap),z,s*cos(t*2),race,1,.123*sin(t*8)*race);
    const launch=V(x,.691+.19*arc(leap),z);
    const dest=early?V(s*.83,.066,2.2):landing;
    hat.position.copy(launch.lerp(dest,leap));
    hat.position.y+=1.26*arc(leap);
    hat.rotation.z=.21*sin(5*t)*race+s*(2*PI*leap+.207*leap)+.196*peak(dt,1.44,.31);
    hat.rotation.x=early?-.27*arc(leap):.097;
    spot.position.set(x,.023,z);spot.scale.setScalar(.74+.18*win);
    coins(pos,dt-.16);
    hit(hat.position,.682);
    if(leap>.4)hit(pos,.51);
    aim(m,pos,{sit:.44,shift:.102*sin(2*t)*race,paw:peak(t,1.26,.24)+peak(t,2.89,.26),
      tilt:s*(early?-.19:.213)*span(dt,1.16,1.75,3.88,4.44),
      lookUp:arc(leap),eyes:1-.74*peak(dt,1.23,.18),wag:.27*sin(t*7)});
    m.sound=dt<0?['race',t-.78,'paw_wood',.28,1.34]:['bonk',dt-1.21,early?'bubble':'chime',.33,.92];
    shot(m,[[0,0,1.43,1,0,.19,13],[1.6,0,1.52,1,.58,.77,12.64],
      [3.39,.02,.87,1.86,-.32,.08,10.89],[4.87,0,2.42,.56,.08,.06,11.07],
      [6.14,early?.53:0,early?1.04:2.67,.76,.33,.25,early?10.4:8.66,.13],[8.29,0,1.52,1.12,-.243,.137,13.8]]);
  };
}

export function hatchling(layer,cast,s){
  const nest=group(layer,s*1.24,0,1.72);
  for(let i=0;i<14;i++){
    const a=2*PI*i/14;
    bead(nest,[0x9c572d,0xe9ac58],.46*sin(a),.096,.423*cos(a),.217,.085,.063).rotation.y=a;
  }
  const shell=group(nest,0,.426,0),halves=[];
  for(const top of [-1,1]){
    const half=group(shell);
    bead(half,[0x8accca,0xfffbe0],0,0,0,.39,.469,.39,p=>{
      const edge=.084*cos(Math.atan2(p.x,p.z)*9);
      p.y=top>0?Math.max(p.y,edge):Math.min(p.y,edge);
      p.x*=1-.12*p.y;p.z*=1-.12*p.y;
    });
    for(let i=0;i<5;i++){
      const a=i*1.24;
      bead(half,0x5baca3,.34*cos(a),top*.163,.34*sin(a),.064,.059,.066);
    }
    halves.push(half);
  }
  const sparks=glints(layer,8,0x49d4c8),note=reward(layer);
  const baby=visitor(layer,cast,1.15);
  return ({t,m,hit,at,early,dt})=>{
    const hatch=early?smooth(.09,1.43,at):smooth(0,.52,dt);
    const step=peak(t,1.47,.135)+peak(t,1.87,.137)+peak(t,2.94,.18);
    shell.rotation.z=.24*sin(33*t)*step;
    halves[1].position.set(-s*.13*hatch,.994*hatch+(early?.125:.771)*arc(hatch),.041);
    halves[1].rotation.z=s*(.31*hatch+(early?.24:2*PI)*arc(hatch));
    size(halves[1],1-.44*hatch);
    const p=baby(m,1.24*s,.048+.55*hatch,1.72,-s*.4,hatch,hatch,.14*sin(5*t));
    const sing=span(dt,.93,1.32,1.98,2.52);
    hit(p,.62);
    note(p,dt-1.04);sparks(p,dt-.44);
    aim(m,p,{lie:.62*span(t,.36,1.56,2.96,3.59),tilt:s*(.14*step-.143*sing),
      ears:.416*step,listen:step,brow:.216*step,jaw:.348*sing,eyes:1-.42*sing});
    m.sound=dt<0?['knock',t-1.38,'paw_wood',.24,1.26]:['hatch',dt-.03,'tinkle',.298,1.47];
    shot(m,[[0,0,1.65,.72,.21,.14,13.2],[1.42,.911,.871,1.529,.67,.12,8.69],
      [2.71,.387,1.32,1.046,.91,.095,9.88],[3.91,.48,1.62,.94,.13,.19,13.61],
      [5.13,.51,1.74,1.14,-.36,.21,10.92,.41],[8.26,.36,1.68,.72,.109,.142,11.58]]);
  };
}
