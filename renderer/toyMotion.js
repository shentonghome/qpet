import {family} from './catalog.js';
import {V,TAU,clamp,smooth,lerp} from './math.js';
const {sin,cos,exp,abs,max,min,atan2}=Math;
const gate=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t);
const bump=(t,m,w)=>exp(-(((t-m)/w)**2));
const up=V(0,1,0);
const blink=(t,u,len)=>gate(t,u,u+len*.32,u+len*.52,u+len);
const location=(p,x,y,z)=>V(x,y,z).applyAxisAngle(up,p.yaw).add(V(p.x,0,p.z));

// All coordinates before this rotation are in the direction of the hunt.
// The forepaws stay on their spots while the pelvis sways between the feet.
function hunt(p,t,clock,index,side,toys,pace=1){
  const start=[3.435,0,0,2.762,3.926,2.281][index]/pace;
  const end=start+.505, u=clamp((t-start)/(end-start));
  const travel=smooth(0,1,u),flying=4*u*(1-u);
  const rear=gate(t,.36,1.303,start-.19,start+.135);
  const crouch=gate(t,.077,1.426,start-.27,start+.178);
  const twitch=gate(t,.713,1.22,start-.36,start-.063);
  const wiggle=sin((t-.337)*TAU*(index===4?1.64:2.28)+.24*sin(4*t))*twitch;
  const land=smooth(end-.217,end+.087,t);
  const shock=bump(t,end+.058,.112);
  const proud=smooth(end+.716,end+1.746,t);
  const adapt=smooth(end+.152,end+.687,t);
  const angle=side*.153;
  const d=lerp(-1.051,.071,travel);
  p.yaw=angle;p.x=d*sin(angle);p.z=d*cos(angle);
  // Constant rolling friction. A small rebound begins only on contact.
  const f=1-(1-clamp(t/(end+.044)))**2;
  const toX=side*(index===4?.238:index===0?.198:.127);
  const toZ=2.094;
  const x=lerp(2.37*side,toX,f)-side*.092*adapt;
  const z=lerp(.772,toZ,f)+.102*adapt;
  const ball=V(x,0,z).applyAxisAngle(up,angle);
  const roll=Math.hypot(2.37*side-toX,toZ-.772)*f+.135*adapt;
  toys.pom.roll(ball.x,ball.z,angle+atan2(.772-toZ,toX-side*2.37),roll);
  p.stand=1;
  p.lie=clamp(.113+.381*crouch+.781*land+.096*shock+.191*flying);
  p.bow=.736*rear+.082*shock;
  p.arch=.078*rear;p.sway=.023*wiggle;p.hipShift=-.223*wiggle;
  p.headX=-.018*wiggle+.114*x*(1-land);
  p.headY=-.157*crouch-.225*flying-.073*shock+.132*proud;
  p.headZ=.118*crouch-.089*land+.128*flying;
  p.jump=.39*flying;p.tuck=.399*flying;
  p.pitch=(u-.46)*.463*flying;
  p.reach=(.315-.423*clamp(p.lie+p.bow))*(1-travel)+.228*travel+.474*flying;
  p.look=lerp(clamp(atan2(x-p.headX,max(.472,z-d-1.138)),-.973,.973),-.2*side,proud);
  p.nod=.271-.173*crouch+.132*land-.551*proud+.094*flying;
  p.gazeY=-.132+.199*proud;p.gazeX=clamp(.13*x,-.16,.16)*(1-proud);
  p.ears=.068+.188*crouch-.171*proud;
  p.earBack=-.123*crouch+.106*proud;
  p.earL=.152*bump(t,.372,.126);p.earR=.227*bump(t,end+.814,.143);
  p.aperture=.912+.119*crouch;p.pupil=.284+.45*crouch+.22*land;
  const close=max(blink(t,end-.033,.201),blink(t,end+2.08,.74));
  p.eyes=(.987-.107*crouch)*(1-close);
  p.tilt=.124*proud*side;p.smile=.831*close;
  p.wag=.074*wiggle+.186*sin(4*clock);
  return [0,1.262+.379*(1-land),.098,-.621-.174*crouch,.301+.069*land,5.779-.368*land,6.343];
}
function huntTail(rig,t,p){
  const {tail,tailBend,tailShade}=rig;
  // Trail along the ground beyond the haunches, curling just the last third.
  for(let i=1;i<8;i++){
    const u=i/7;
    tail[i].set(tail[0].x-1.336*u*u+.216*sin(6.97*t-2.21*u)*u**3,
      lerp(tail[0].y,.256,smooth(0,.684,u))+.16*u**6+.162*p.tuck,
      tail[0].z-.597*sin(u*3.121)+.222*u**3+.167*cos(6.97*t-2.21*u)*u**4);
  }
  tailBend(tail,.93,.93);
  tailShade.position.set(tail[5].x,-.013,tail[5].z);
  tailShade.material.uniforms.alpha.value=.26;
}

function nudge(p,t,clock,index,side,toys,state){
  const eager=index===1;
  const times=eager?[1.534,3.56,4.421]:[1.957,4.91];
  let rock=0,lean=0,impact=0,sideways=0,alert=0;
  for(const a of times){
    const age=t-a;
    lean=max(lean,gate(age,-.862,-.034,.004,.556));
    impact=max(impact,bump(age,0,.203));
    alert=max(alert,bump(age,.521,.239));
    if(age>0){
      const damp=exp(-2.64*age),snap=sin(9.97*age);
      rock+=(eager?.993:.716)*damp*snap;
      sideways+=.394*side*damp*sin(12.07*age);
    }
  }
  const age=clock-state.tipped;
  const wave=state.push*exp(-2.67*age)*sin(11.71*age);
  sideways+=.884*wave;
  const listen=gate(age,0,.145,.541,1.248);
  alert=max(alert,bump(age,.32,.143));
  const last=times[times.length-1];
  const finished=smooth(last+.677,last+1.348,t)*(1-listen);
  const puzzlement=gate(t,times[0]+.183,times[0]+.729,times[1]-.759,times[1]-.17);
  p.yaw=side*.087;p.z=-.48;p.stand=1;
  p.lie=.12+.268*lean;p.bow=.13+.553*lean;
  p.headY=-.105*lean+.037*alert;
  p.nod=.253+.19*lean-.425*finished;
  p.headZ=.117*lean;
  p.gazeX=-.164*sideways;p.gazeY=-.116+.189*finished;
  p.tilt=side*((eager?.394:.166)*puzzlement-.146*alert+.09*finished);
  p.look=-.069*side*finished-.112*wave*(1-lean);
  p.tilt+=.166*state.push*listen*(1-lean);
  p.earL=.254*alert;p.ears=.078*lean-.066*alert;
  p.earBack=.101*alert;p.pupil=.278+.162*alert;
  p.snuffle=bump(t,.65,.148)+.68*bump(t,.934,.126)+impact;
  const happy=finished*(.92+.072*sin(8.64*clock));
  p.jaw=.494*happy;p.tongue=.793*happy;
  p.wag=(.13+.36*alert+.296*finished)*sin(7.588*clock);
  const shut=max(blink(t,times[0]+.059,.238),blink(t,6.336,.496));
  p.eyes*=1-shut;p.smile=.795*shut;
  const duck=location(p,.036*side,.784,2.562);
  toys.duck.rock(duck.x,duck.z,-.183,rock,sideways);
  return {frame:[0,1.486,.102,-.782+.129*finished,.267,5.746,6.672],lean};
}
function meetDuck(rig,lean,side){
  if(lean<.0001)return;
  // The nose, not the centre of the head, must reach the rubber shell.
  const {head,face}=rig;
  const nose=face.noseTip.clone().multiply(head.scale).applyQuaternion(head.quaternion);
  const target=V(.036*side,.789-.054,2.562-.265).sub(nose);
  head.position.lerp(target,lean*lean);
}

function hide(p,t,clock,side,index,found){
  const dog=index===1||index===2;
  const down=smooth(0,1.217,t);
  // Without an answer the pet emerges anyway. A tap replaces the timer.
  const age=t-Math.min(found,6.85);
  const pop=smooth(0,.645,age),lift=bump(age,.558,.271);
  const sneak=gate(t,1.482,2.576,3.493,4.44)-gate(t,4.281,5.373,6.065,6.997);
  const hidden=down*(1-pop);
  const shift=sneak*(1-pop);
  p.stand=1;
  p.lie=((index===2?.675:.838)-.483*abs(shift))*hidden;
  p.z=-1.234;p.x=.057*side;
  p.yaw=side*.317*shift;
  p.headY=-.098*hidden+.216*abs(shift)+.184*lift+.227*pop+.054*sin(3.18*clock)*hidden;
  p.headX=side*.371*shift;p.headZ=-.102;
  p.look=-p.yaw+.083*side*pop;
  p.nod=-.046+.093*hidden-.086*lift;
  p.tilt=side*(.316*shift+.189*pop);
  p.earL=.267*bump(t,1.524,.124)+.161*bump(t,4.324,.16);
  p.earR=.178*bump(t,2.771,.138)+.241*bump(t,5.041,.126);
  p.ears=.088*hidden-.072*lift;
  p.pupil=.265+.217*hidden;p.gazeX=-.12*shift*side;
  p.wag=(.12+.21*hidden+.353*lift)*sin(clock*(dog?8.4:4.7));
  p.tailLift=.354*hidden;
  const shut=blink(age,1.082,.753);
  p.eyes*=1-shut;p.smile=.901*shut;p.corners+=.259*pop;
  if(dog){p.jaw=.452*pop;p.tongue=.698*pop}
  return [0,1.992,.406,.034,.109,5.929,5.972];
}

const wave=(t,k)=>sin(TAU*t/k),peak=bump,pulse=gate;
function knead(p,t){
  const busy=pulse(t,.31,1.52,9.68,11.34);
  const beat=TAU*(t*.827+.055*wave(t,4)),step=sin(beat)*busy;
  p.yaw=-.268;p.stand=.104;p.headZ=.18+.09*busy;p.headY+=.045*cos(2*beat)*busy-.115*busy;
  p.reach=.218;p.pawL=.273+.106*step;p.pawR=.273-.106*step;
  p.sway=-.048*step;p.headX=.064*step;p.tilt=.061*step;
  p.nod=.093+.175*busy+.056*busy*cos(beat*2-.3);p.look=.158*(1-busy);
  const close=max(.954*pulse(t,1.266,2.166,5.1,5.94),pulse(t,6.6,7.51,9.71,11.09));
  p.eyes*=1-close;p.smile+=.736*close;p.ears+=.103*busy;
}
// Travel begins on paw contact. The yarn decelerates to a stop before
// the next swat, with the head leading each change of direction.
function bat(p,t,props){
  let x=-.543;
  for(let i=0;i<4;i++){
    const start=1.22+2.68*i, s=i%2?1:-1;
    const touch=pulse(t,start-.62,start-.07,start+.041,start+.522);
    p[i%2?'swatR':'swatL']+=touch;
    if(t>=start)x=s*.543*(2*(1-clamp((t-start)/1.86))**2.21-1);
    p.tilt-=s*.124*peak(t,start-.14,.635);
    p.headY-=.082*touch;
  }
  p.ballAim=.779;p.yaw=-.153;p.nod=.381+.036*cos(t*2.3);p.gazeY=-.187;
  p.headZ=.19;p.look=.548*x;p.gazeX=.242*x;p.pupil+=.315;
  p.headX+=.167*x;
  const ball=location(p,x,0,1.869+.035*sin(4.2*x));
  props.pom.roll(ball.x,ball.z,p.yaw,-x);
}

export function toyMotion(a,p,id,t,clock,toys,round) {
  const index=['orange','husky','golden','siamese','british','american'].indexOf(family(a.breed));
  const side=round.side;
  if(id==='pom') {
    if(round.gentle) {
      const progress=smooth(0,3.26,t);
      const x=side*lerp(1.86,.426,progress)-side*.324*smooth(3.3,4.4,t);
      const tap=gate(t,2.69,3.23,3.48,4.132);
      p.stand=p.lie=1;p.headY=.213;
      p.nod=.173;p.look=.38*x;p.gazeX=.11*x;p.gazeY=-.18;
      p[side<0?'swatL':'swatR']=round.sleepy?0:.671*tap;
      p.earL=.135*bump(t,.52,.15);
      toys.pom.roll(x,1.923,0,-x);
      return [0,1.19,0,-.28,.34,5.69,5.97];
    }
    const shot=hunt(p,t,clock,index,side,toys,round.pace);
    if(t>5.58 && a.familiarity>.28) {
      const tap=gate(t,5.58,6.27,6.38,6.83);
      p[side<0?'swatL':'swatR']=.32*tap;
      const push=smooth(6.29,7.48,t);
      toys.pom.roll(side*.427,2.173+.538*push,-1.55,push*.538);
    }
    return shot;
  }
  if(id==='duck') {
    const {frame,lean}=nudge(p,t,clock,index,side,toys,round);
    round.lean=lean;
    return frame;
  }
  if(id==='hide_box')return hide(p,t,clock,side,index,round.found);
  if(id==='soft_knead')knead(p,t);else bat(p,t,toys);
  return [0,1.694,.17,.092,.28,5.6,5.06];
}
export function finishToy(rig,id,clock,p,round,weight) {
  if(id==='duck')meetDuck(rig,round.lean*weight,round.side);
  if(id==='pom'&&!round.gentle)huntTail(rig,clock,p);
}
