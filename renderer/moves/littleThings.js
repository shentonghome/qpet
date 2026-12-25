// Each gesture is a set of small, bounded targets. Kinematics owns the actual
// joints. The same targets are used when a human, a plan or the lab asks.
import {clamp,lerp,smooth,TAU} from '../math.js';
import {gate} from './gestures.js';
const {sin,cos,max,exp}=Math;
const beat=(u,c,w)=>exp(-(((u-c)/w)**2));
const once=(u,begin,end,attack,release=attack)=>smooth(begin,begin+attack,u)*smooth(end,end-release,u);

export const gestures=['shake_hands','keyboard','fortune','carried','bring_gift','twice_rub',
  'pretend','pillow_chin','ear_scout','dance_steps','herd_watch','sunny_smile','secret_look','parade'];

export function pawPhrase(p,u,dog,side,strength,accepted=false) {
  // First load the other shoulder, then offer a paw. A second clip begins
  // at the contact, continues the same arc and gently releases the wrist.
  const shift=accepted?1-smooth(.55,.92,u):once(u,.032,.961,.151,.184);
  const raise=accepted?1-smooth(.467,.82,u):once(u,.119,.887,.175,.158);
  const check=accepted?beat(u,.336,.17):beat(u,.169,.112);
  const touch=accepted?(beat(u,.191,.103)-.64*beat(u,.391,.119)):0;
  const glance=accepted?.28:gate(u,.063,.328,.093);
  p.give=raise;
  p.offerSide=side*raise;
  p.handshake=raise;
  p.offerHeight=raise*(strength-.5)*(dog?.222:.187);
  p.shift-=side*shift*(dog?.066:.092);
  p.hipShift-=side*shift*.033;
  p.wrist=touch+.164*raise*sin(4*TAU*u);
  p.ripple=dog?-.18:.42;
  p.gazeX=side*glance*.216;
  p.gazeY=-glance*.32;
  p.nod=.196*check-.091*raise;
  p.look=side*glance*.125;
  p.tilt=-side*(.14*raise-.073*check);
  p.earL+=.113*beat(u,.113,.08);
  p.eyes*=1-(accepted?.89*beat(u,.443,.094):.67*beat(u,.497,.036));
  p.headZ+=.086*raise;
  p.smile+=accepted?.747:.245*raise;
  p.wag+=sin(3*TAU*u)*(dog?.469:.156)*shift;
}

function keys(p,u,dog) {
  const ready=gate(u,.029,.97,.147);
  // Three uneven beats, a pause, then two pairs and a last, late tap.
  let left=0,right=0;
  for(const [at,high] of [[.154,1],[.329,.82],[.518,1],[.689,.89]])left+=high*beat(u,at,.038);
  for(const [at,high] of [[.239,.95],[.398,.77],[.603,.92],[.806,.694]])right+=high*beat(u,at,.039);
  const height=dog?.208:.245;
  p.tapKeys=ready;
  p.pawL+=height*left;
  p.pawR+=height*right;
  p.shift+=.048*(left-right);
  p.nod+=.275*ready+.03*(left+right)-.326*beat(u,.895,.083);
  p.gazeY-=.128*ready;
  p.gazeX=.119*(right-left);
  p.headY-=.082*ready;
  p.earR+=.235*beat(u,.462,.093);
  p.tilt+=.161*beat(u,.899,.094);
  p.eyes*=1-.929*beat(u,.458,.036);
  p.wag+=ready*.106*sin(TAU*u*2);
}

function fortune(p,u,dog) {
  const rise=once(u,.036,.972,.236,.224);
  const gather=once(u,.084,.913,.19,.169);
  const dips=beat(u,.423,.071)+beat(u,.646,.078);
  p.riseOnHinds=(dog?.71:.792)*rise-.079*dips;
  p.joinPaws=gather;
  p.prayerDip=dips;
  p.nod+=.35*dips-.098*rise;
  p.eyes*=1-smooth(.254,.796,dips);
  p.headY+=.146*rise;
  p.headZ+=.058*dips;
  p.smile+=.887*rise;
  p.ears+=.121*dips;
  p.tailLift+=rise*.138;
  p.wag+=.201*rise*sin(4*TAU*u);
}

export function liftPose(a,p,dt) {
  // Suspend the current pose while dragging. No replacement action,
  // wake-up, stat change or extra remote event on pickup or release.
  const demo=a.action==='carried';
  const target=demo?gate(a.motionU,.027,.919,.216):a.drag.active?1:0;
  const before=a.carried||0;
  a.carried=lerp(before,target,1-exp(-dt*(target>before?11:8.3)));
  if(a.carried<.001&&!target){a.carried=0;return;}
  const w=smooth(.002,.976,a.carried);
  const dog=a.rig.S.dog;
  const swing=(demo?sin(TAU*(a.motionU-.17)):(a.dragTx||0))*.83;
  const nod=dog?-.078:.197;
  const settle=target?0:beat(a.carried,.23,.096);
  const suspended={
    stand:dog?.735:.386,lie:0,loaf:0,cuffs:0,wave:0,waveShift:0,wash:0,scratch:0,itch:0,
    nest:0,flip:0,sideRest:0,bellyUp:0,bow:0,reach:0,curl:0,dine:0,knock:0,claw:0,
    digLift:0,digReach:0,run:0,walk:0,jump:0,land:0,give:0,joinPaws:0,pawL:0,pawR:0,
    tapKeys:0,swatL:0,swatR:0,riseOnHinds:dog?.14:.29,x:0,z:-.084,shift:0,hipShift:0,
    forward:0,arch:0,prayerDip:0,offerSide:0,handshake:0,waveReach:0,tuck:0,
    yaw:(dog?-.285:-.368)-.15*swing,sway:.036*swing,bounce:.01,tilt:.089*swing,
    look:(dog?.293:.213)+.09*swing,nod,headX:-.046*swing,headY:dog?.041:-.068,headZ:.138,
    ears:dog?.157:.066,earBack:(dog?-.09:-.219)+.052*swing,pitch:-.036,tailLift:dog?.19:-.26,
    wag:dog?.31*sin(a.now*8)-.15*swing:-.097*swing
  };
  for(const key in suspended)p[key]=lerp(p[key],suspended[key],w);
  p.lifted=w;
  p.suspendedSwing=w*swing;
  p.bounce-=.069*settle*(1-p.lie);
  p.brow+=w*.125;
  if(!a.mods.sleeping)p.pupil+=.297*w;
}

export function littleThings(a,p,ctx){
  const {action:id,u,t}=ctx;
  const {side}=a.round;
  const dog=a.rig.S.dog;
  const k=gate(u,0,1,.141);
  const lean=gate(u,.174,.871,.135);
  const greet=beat(u,.318,.104)+beat(u,.697,.113);
  const wobble=sin(TAU*u*2);
  if(id==='shake_hands'){
    pawPhrase(p,u,dog,side,a.round.strength,a.touch?.style==='handshake');
    return [0,1.769,.227,side*.203,.187,4.91,3.845];
  }
  if(id==='keyboard')keys(p,u,dog);
  if(id==='fortune') {
    fortune(p,u,dog);
    return [0,1.986,.104,-.124,.157,5.29,3.875];
  }
  if(id==='bring_gift'){
    p.nod+=.364*lean-.383*beat(u,.629,.124);
    p.headZ+=.205*lean;p.headY-=.131*lean;
    p.eyes*=1-.8*beat(u,.39,.052);
    p.wag+=sin(6.47*t)*(.43*k+.38*lean);
    p.swatL+=.674*beat(u,.382,.09);
    p.tilt+=.146*beat(u,.782,.109);
    p.smile+=.451*lean;
    return [0,1.714,.284,.263,.281,4.956,4.06];
  }
  if(id==='twice_rub'){
    const pass=beat(u,.311,.124)-beat(u,.708,.118);
    p.closeUp=.754*lean;p.headZ+=.296*greet;
    p.tilt+=side*.195*pass;p.headX+=side*.256*pass;p.look-=side*.29*pass;
    p.eyes*=1-.982*greet;p.earBack-=.163*greet;p.smile+=.935*greet;
    p.nod-=.14*greet;
  }
  if(id==='pretend'){
    const glance=gate(u,.097,.573,.111);
    const near=beat(u,.623,.076)+.72*beat(u,.781,.058);
    p.look+=side*(.829*glance-.308*near);
    p.gazeX-=side*.16*glance;p.headY-=.16*near;
    p[side>0?'swatL':'swatR']+=.86*near;
    p[side<0?'earL':'earR']+=.252*glance;
    p.nod+=.247*near;p.pupil+=.358*near;p.tailFan+=side*.36*near;
  }
  if(id==='pillow_chin'){
    p.stand=1;p.lie=1;
    p.nod=.098*lean;p.headY+=.185-.394*lean;p.headZ+=.116*lean;
    p.tilt+=.121*side*lean;
    p.eyes*=1-.627*lean-.331*beat(u,.661,.131);
    p.smile+=.658*lean;p.tailFan+=.226*wobble*lean;
    p.earL-=.112*beat(u,.589,.053);
    return [0,1.163,.393,.303,.237,4.22,4.14];
  }
  if(id==='ear_scout'){
    const follow=beat(u,.336,.087)-.82*beat(u,.69,.099);
    p.earL-=.309*beat(u,.213,.064);p.earR-=.278*beat(u,.571,.061);
    p.gazeX+=.138*(beat(u,.258,.089)-beat(u,.632,.126));
    p.look+=.392*follow;p.tilt+=.176*follow;
    p.headZ+=.278*greet;p.headY+=.089*lean;p.pupil+=.335*greet;
    p.nod-=.134*greet;
  }
  if(id==='dance_steps'||id==='parade'){
    const dancing=id==='dance_steps';
    const b=gate(u,.184,.802,.116);
    const pulse=sin(TAU*(dancing?4:2.5)*u)*b;
    p.stand=k;
    p.walk=(dancing?.48:.392)*b;
    p.sway+=pulse*.073;
    p.bounce+=.076*pulse*pulse;
    p.wag+=.47*sin(6.712*t)*k;
    p.smile+=.831*k;
    p.yaw+=side*(dancing?.29*wobble:.946*sin(TAU*u))*k;
    p.look-=p.yaw*.705;p.headY+=.064*lean;
    p.tilt+=.165*(dancing?pulse:greet)*side;
    p.nod-=.111*greet;
    if(!dancing)p.earL+=.164*greet;
    p.jaw+=.181*lean;
  }
  if(id==='herd_watch'){
    const track=beat(u,.36,.147)-beat(u,.716,.151);
    p.stand=k;p.bow=.482*lean;
    p.gazeX+=.159*side*track;p.look+=.572*side*track;
    p.shift+=.118*track*side;p.tailLift-=.082*k;
    p.earR-=.214*beat(u,.238,.114);
    p.nod+=.061*lean;p.headY-=.072*lean;
    return [0,1.739,.258,-.201*side,.327,4.879,4.202];
  }
  if(id==='sunny_smile'){
    p.smile+=1.035*lean;p.jaw+=.439*lean;
    p.tongue+=.511*lean;p.corners+=.372*lean;
    p.eyes*=1-.825*beat(u,.472,.114);
    p.tilt+=side*.149*lean;p.headZ+=.096*greet;
    p.wag+=.364*sin(6.43*t)*k;p.earBack-=.129*lean;
  }
  if(id==='secret_look'){
    const turn=gate(u,.04,.966,.254);
    const check=gate(u,.349,.867,.183);
    p.yaw=side*1.722*turn;
    p.look-=side*1.224*check;
    p.earL+=.217*beat(u,.298,.048);
    p.gazeX-=side*.127*check;
    p.headX-=side*.215*check;p.nod-=.191*check;
    p.tilt+=side*.174*check;p.wag+=.252*check*sin(5.71*t);
    return [0,1.792,.027,.138*side,.313,4.731,4.51];
  }
  return [0,1.799,.172,0,.182,4.79,3.96];
}
