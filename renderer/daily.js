import {clamp, lerp, smooth} from './math.js';
import {isDog,catalog} from './catalog.js';
import {rest,gate} from './moves/gestures.js';
import {signature as dinner} from './models/orange.js';
import {signature as reply} from './models/husky.js';
import {gestures,littleThings} from './moves/littleThings.js';
import {personalMoves} from './moves/personal.js';
import {groom} from './groom.js';
import {action as swipes,glassPose} from './glass.js';
import {toyFor,positionToy} from './toys.js';
import {toyMotion,finishToy} from './toyMotion.js';
import {reset,floorHead,reclining,tailPose} from './recline.js';

const {sin,cos,PI,max,exp}=Math;
const pulse=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t);
const kick=(t,c,w)=>exp(-(((t-c)/w)**2));
const signatures=catalog.map(b=>b.signature);
const movement={sniff_food:dinner,talk_back:reply};
const paws={glass_single:'single',glass_pair:'pair',glass_high:'high',reach_out:'single'};
const seated=()=>({});
const laying=()=>rest();
export const dailyLocks=['joy_turn','company','look_up','look_back','belly_sun','paws_sleep','nod_off','tidy','sulk','shy',
  'lovie','hide_box','pom','duck','shake_hands','fortune','keyboard','carried',...Object.keys(paws),...Object.values(signatures),...Object.keys(personalMoves)];

export function dailyMoves(breed){
  const dog=isDog(breed);
  const moves={
    // Follow the tangent of a small circle. Feet build cadence before the
    // turn, the ears lead, then the tail catches up after the last step.
    joy_turn:({u})=>{
      const k=clamp((u-.12)/.72), pace=4*k*(1-k), angle=2*PI*smooth(0,1,k);
      const side=['british','tuxedo','husky','bichon'].includes(breed)?-1:1;
      const r=dog?.48:.414;
      return {stand:1,yaw:side*angle,x:side*r*(1-cos(angle)),z:r*sin(angle),
        walk:.82*pace,run:.129*pace,sway:.045*side*pace,tilt:-side*.095*pace,
        look:side*.273*gate(u,.07,.83,.145),nod:-.12+.07*sin(angle*4)*pace,
        smile:.84,wag:(dog?.68:.36)*sin(u*PI*11),tailLift:.27*pace,earL:-.08,earR:.04};
    },
    lovie:seated,shake_hands:seated,fortune:seated,keyboard:seated,carried:seated,
    company:laying,look_up:seated,look_back:seated,hide_box:seated,sulk:seated,shy:seated
  };
  if(dog)moves.duck=seated;
  else Object.assign(moves,{
    loaf_paws:({t})=>({...rest(),loaf:1,cuffs:1,headY:.327,nod:-.084,
      tilt:-.064,look:.173+.066*sin(t*.451),tailFan:.061}),
    belly_sun:laying,nod_off:laying,paws_sleep:laying,tidy:seated,
    glass_single:seated,glass_pair:seated,glass_high:seated,reach_out:seated,pom:seated
  });
  if(signatures[breed])moves[signatures[breed]]=seated;
  for(const id of Object.keys(catalog.byId[breed]?.personalMoves||{}))moves[id]=seated;
  return moves;
}

// A round owns its direction and timing. Timeline refreshes do not randomise
// it, so paws, props and the camera still agree when a frame is skipped.
export function startDaily(a,id,opts){
  // A glass swipe turns the pet away from the viewer. Mirror the hinted
  // screen side, while retaining the local side of an actual user toss.
  const hint=opts.tone?.paw??Math.sign(opts.tone?.direction||0);
  const preferred=opts.side??(paws[id] && id!=='reach_out'?-hint:hint);
  const side=[-1,1].includes(preferred)?preferred:(a.round?.side===1?-1:1);
  const force=opts.strength??opts.tone?.strength;
  a.round={side:opts.touch?.style==='handshake'?(a.round?.side||-1):side,
    strength:clamp(Number.isFinite(force)?force:.54,.15,.93),found:Infinity,tipped:-10,push:1,pace:opts.pace||1,
    gentle:!!opts.gentle,sleepy:!!opts.sleepy};
  if(paws[id])a.round.swipe=swipes(paws[id],side,null,id!=='reach_out');
  if(opts.sleepStyle)a.sleepStyle=opts.sleepStyle;
  a.sceneShot=null;
  if(a.rig.toys)a.rig.toys.root.visible=false;
}

function company(p,id,u,clock,layer,dog) {
  const friend=id==='company',back=id==='look_back';
  const lean=friend?pulse(u,.321,.441,.507,.647):0;
  const ask=gate(u,.094,.97,.164);
  const blink=pulse(u,.382,.456,.501,.612);
  if(friend)Object.assign(p,{
    yaw:-1.16,x:.074,z:.17,headX:.175+.207*lean,headY:.163-.126*lean,headZ:.162,
    look:.42+.671*ask,nod:.07-.27*ask,tilt:.145*ask+.262*lean,
    tailFan:.215*sin(clock*1.63),gazeX:.105*ask
  });
  if(back){
    if(!layer)Object.assign(p,{...rest(),loaf:dog?0:.78});
    p.yaw=-1.77;
    p.headX+=.204*ask;p.headZ-=.053*ask;p.headY+=.165*ask;
    p.look=.108+1.321*ask;p.tilt=.172*ask;p.nod=-.226*ask;
    p.earR-=.232*pulse(u,.052,.13,.295,.472);
    p.gazeX=.13*ask;
  }
  if(!friend&&!back){
    p.headY+=.133*ask;
    p.look+=.142*ask;p.nod=-.79*ask;p.tilt=-.173*ask;
    p.gazeY=.124*ask;
  }
  p.tilt+=.032*sin(clock*1.264);
  p.eyes*=1-.976*blink;p.smile+=.743*blink+.144*lean;
  p.earBack-=.177*lean;p.pupil+=.226*ask;
  return friend?[0,1.335,.273,-.175,.396,4.65,5.1]:back?
    [-.156,1.443,.07,-.254,.563,4.72,5.22]:[0,1.914,.108,.057,.947,4.67,4.57];
}

// Torso, pelvis and ankles turn at different times. A change to a blanket,
// sleep cycle or another action fades the same joint targets out together.
function resting(p,id,t,clock,w,stroking) {
  const wait=id==='nod_off',asleep=id==='paws_sleep',supine=id==='belly_sun';
  const dip=wait?.66*pulse(t,1,2.816,2.91,3.347)+.787*pulse(t,4.31,6.23,6.46,6.92)+smooth(7.57,10.163,t):0;
  const wake=wait?kick(t,3.43,.292)+.61*kick(t,6.996,.35):0;
  const sleep=wait?smooth(7.275,9.661,t):+asleep;
  const flop=wait?smooth(7.926,10.77,t):+asleep;
  const shift=supine?pulse(t,9.14,10.83,11.38,13.51):0;
  const roll=supine?smooth(.368,2.722,t)-.054*shift:0;
  const hips=supine?smooth(.585,3.212,t)-.035*shift:0;
  const release=supine?smooth(2.242,3.804,t)-.196*shift:0;
  const cover=asleep?smooth(.838,3.715,t):0;
  const nest=asleep?smooth(.352,4.211,t)-.076*pulse(t,9.8,11.16,11.354,12.443):0;
  const drop=wait?smooth(8.307,11.852,t):0;
  const closing=max(pulse(t,wait?1.95:5.34,wait?2.31:5.95,wait?2.54:6.38,wait?2.94:7.47),
    pulse(t,9.03,9.162,9.25,9.47),wait?clamp(1.389*dip):sleep);
  const offset=stroking?.058*sin(t*2.23):0;
  const target={stand:1,lie:1,loaf:0,cuffs:0,sleep,flip:0,bellyUp:0,nest:0,curl:0,
    sideRest:1,restRoll:roll,restHips:hips,restRelease:release,hideEyes:cover,dropPaw:drop,
    restHead:wait?flop:1,sideSleep:+asleep,sun:+supine,
    yaw:supine?-1.493:wait?-1.512:-1.378,x:supine?-.31:.04,z:supine?.079:wait?.777:.364,
    eyes:(1-closing)*(.94-.115*roll+.056*wake-.148*dip+.013*cos(clock*1.814)),
    smile:.042+closing*(.892-.327*sleep),jaw:0,tongue:0,lick:0,
    pupil:.17+.238*wake+.032*sin(clock*1.66),earBack:-.102-.188*sleep,
    ears:.152+.101*sleep,earL:.14*kick(t,3.45,.127),earR:offset-.152*wake,
    wag:.113,headY:wait?.271-.428*dip+.105*wake:.328,
    headZ:wait?.531:asleep?.509-.077*nest:.658,
    headX:wait?.051+.069*flop:asleep?.056+.066*nest:.118+.033*roll,
    look:(supine?1.374:asleep?1.305+.362*nest:.908+.32*flop)+.021*sin(clock*1.447),
    nod:(supine?-.892:asleep?.067+.937*nest:.042+.318*dip-.248*wake-.591*flop)+.035*closing+.011*cos(1.536*clock),
    tilt:(wait?.104+.145*dip+1.218*flop:asleep?1.385+.092*nest:1.116+.351*roll)+offset};
  for(const k in target)p[k]=lerp(p[k]||0,target[k],w);
  const ease=smooth(.12,5.3,t);
  return supine?[-.396,.927,.266,-.614-.088*ease,.783+.167*ease,4.92+.171*ease,4.64]:
    wait?[-.11,1.32-.449*ease,.66,-.27+.14*clamp(t/16),.396,4.46,4.97]:
      [-.143,1.055,.518,-.284-.118*ease,.476-.092*ease,4.27,4.81];
}

function sleepShot(a,p,ctx){
  if(a.rig.S.dog)return;
  const seed=a.vitals.seed||0;
  const seconds=max(0,a.now-(a.sleepStart??a.now));
  const phase=seconds%634;
  let id=a.sleepStyle;
  let t=seconds,weight=1;
  if(!id && seed>.682 && seconds<44) {
    id='nod_off';
    weight=smooth(44,39,seconds);
  } else if(!id && seed>.28 && phase>106 && phase<221) {
    id='paws_sleep';
    t=phase-106;
    weight=smooth(0,3.1,t)*smooth(115,111,t);
  }
  if(!id)return;
  weight*=1-smooth(.015,.84,a.tuckWeight||0);
  if(weight<.001)return;
  const shot=resting(p,id,t,ctx.t,weight,!!a.touch);
  if(weight>.45)return shot;
}

export function sampleDaily(a,p,ctx){
  const {action:id,t:clock,u}=ctx;
  const {rig,round}=a;
  a.sceneShot=null;
  if(id==='sleep'||(a.mods.sleeping&&['pet','pat'].includes(id))){
    a.sceneShot=sleepShot(a,p,ctx);
    return;
  }
  if(!dailyLocks.includes(id))return;
  p.aperture=1;
  if(id==='lovie'){
    const step=pulse(u,.04,.11,.235,.314), down=smooth(.33,.56,u);
    const dip=pulse(u,.393,.515,.574,.657), hug=smooth(.54,.71,u);
    const proud=pulse(u,.054,.165,.266,.365), blink=pulse(u,.69,.81,.89,.989);
    Object.assign(p,{stand:1,lie:down,walk:.53*step,
      x:-.18*round.side*(1-down),z:-.69*(1-smooth(.053,.31,u)),
      yaw:round.side*(.19-.33*down),look:-round.side*.143*proud,
      headY:.122*proud+.125*down-.079*dip,headZ:-.109*down,
      nod:-.14*proud+.29*dip+.089*hug,tilt:round.side*(.114*proud-.081*blink),
      reach:.24*down,tailLift:.32*proud,smile:.23+.59*blink,
      eyes:p.eyes*(1-.993*blink),jaw:.151*(1-hug),tongue:0});
    p.wag+=.41*proud*sin(clock*(rig.S.dog?9:3.1));
    // Set the toy down, nose it to one side and catch it with the other paw.
    const play=smooth(29,64,a.mods.energy);
    p.lovieTap=play*round.side*(pulse(u,.61,.655,.662,.711)-.65*pulse(u,.71,.735,.742,.79));
    p.gazeX+=.124*p.lovieTap;
    p.nod+=.084*Math.abs(p.lovieTap);
    a.sceneShot=[0,1.913-.603*down,.342,.04,.171+.122*down,5.02-.84*down,4.44];
  }else if(['company','look_back','look_up'].includes(id)){
    a.sceneShot=company(p,id,u,clock,a.layer,rig.S.dog);
  }else if(['belly_sun','nod_off','paws_sleep'].includes(id)){
    a.sceneShot=resting(p,id,u*(id==='belly_sun'?15:16),clock,1,false);
  }else if(id==='sulk'||id==='shy'){
    const shy=id==='shy',side=round.side;
    const peek=gate(u,.54,.876,.091);
    p.yaw=side*(shy?.309:1.1);p.look=side*((shy?-.209:.373)-peek*.86);
    p.headY-=.136;p.headZ-=.11;p.nod=.217-.167*peek;p.tilt=side*(.057+.138*peek);
    p.gazeX=-side*(.047+.122*peek);p.gazeY=-.08+.13*peek;
    p.pupil+=shy?.475:.052;p.ears+=.262;p.earBack-=.223;
    p.tailLift-=.395;p.tailFan=.296*side;p.wag=.055+.12*sin(11*clock);
    p.eyes*=shy?.954:.679+.193*peek;p.brow-=.174;
  }else if(id==='tidy'){
    a.sceneShot=[0,1.654,0,.193,.456,5.28,5.38];
    return groom(rig,13.8*u,clock,p);
  }else if(round.swipe){
    const hit=round.swipe;
    const offset=hit.inward?.608:0;
    const time=u*(hit.span+offset)-offset;
    const rear=hit.inward?smooth(-offset,.24,time):0;
    p.yaw=PI*rear;
    a.sceneShot=[0,hit.high?2.218:1.978,0,0,.064,hit.high?5.38:4.84,4.115];
    return glassPose(rig,clock,hit,time,{x:0,y:0,rear},p);
  }else if(Object.hasOwn(personalMoves,id)){
    a.sceneShot=personalMoves[id](p,u,round.side);
  }else if(gestures.includes(id)){
    a.sceneShot=littleThings(a,p,ctx);
  }else if(movement[id]){
    movement[id](p,12*u,clock);
    if(id==='sniff_food')p.lick=p.tongue;
    a.sceneShot=[0,1.88,.143,.108,.204,5.21,4.73];
  }else{
    const toys=toyFor(rig,id,p);
    if(!toys)return;
    const t=u*({hide_box:9.7,soft_knead:12,bat_ball:12}[id]||8.32);
    a.sceneShot=toyMotion(a,p,id,t,clock,toys,round);
    return weight=>{
      finishToy(rig,id,clock,p,round,weight);
      positionToy(rig,p,id,weight*(1-smooth(.947,1,u)));
    };
  }
}
export function prepareRig(a){
  if(!a.special)return;
  reset(a.rig);
  a.special=false;
}
export function finishDaily(a,p,post){
  const {rig,ambientTime:t}=a;
  const w=p.sideRest;
  if(w>.0001){
    floorHead(rig,p.restHead,.004+.074*(p.sun-p.restRoll));
    reclining(rig,p,p.restRoll,p.hideEyes,p.dropPaw,t,p.sideSleep>.48,p.restHips,p.restRelease,w);
    tailPose(rig,t,1-.8*p.sleep,false,p.sun<.5,p.sun>.5,w);
    rig.bodyShade.scale.y=lerp(rig.bodyShade.scale.y,1.73,w);
    rig.bodyShade.position.z=lerp(rig.bodyShade.position.z,-.446,w);
    rig.bodyShade.material.uniforms.alpha.value=lerp(rig.bodyShade.material.uniforms.alpha.value,.53,w);
    a.special=true;
  }
  if(post){
    post(a.blendFrom?smooth(0,a.blendDur,a.now-a.blendStart):1);
    a.special=true;
  }
}
