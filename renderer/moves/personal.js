// Breed-specific nonverbal stories. All curves use normalized time so that
// a shorter greeting and a full-length action share the same contacts.
import {TAU} from '../math.js';
import {gate} from './gestures.js';

const {exp,sin}=Math;
const beat=(u,at,width)=>exp(-(((u-at)/width)**2));

// Put the cheek with the beauty spot in the light, glance at the owner,
// and hold the pose for a photograph. A wink is a deliberate, single beat.
function prettyPose(p,u,side) {
  const decide=beat(u,.184,.095);
  const turn=gate(u,.213,.947,.174);
  const lift=gate(u,.331,.869,.127);
  const wait=gate(u,.451,.816,.10);
  p.yaw-=.112*turn;
  p.look-=.429*turn-.258*decide-.162*wait;
  p.gazeX+=.205*turn-.112*decide;
  p.gazeY+=.089*wait;
  p.nod+=.094*decide-.159*lift;
  p.tilt-=.123*lift-.083*decide;
  p.headZ+=.088*lift;
  p.headY+=.076*lift;
  p.eyes*=1-.804*beat(u,.29,.041);
  p.wink=gate(u,.561,.69,.052);
  p.smile+=.795*lift;
  p.earL+=.146*beat(u,.487,.068);
  p.earR-=.127*beat(u,.728,.053);
  p.tailFan+=side*.305*turn;
  p.wag+=.145*turn*sin(2.3*TAU*u);
  return [0,1.819,.184,.069,.145,4.59,3.923];
}

// One quick lick, then two different passes from the whisker pad out onto
// the cheek. The left forefoot follows the head, not a fixed world point.
function cheekFluff(p,u) {
  const load=gate(u,.03,.815,.157);
  const lick=beat(u,.231,.045);
  const first=beat(u,.438,.083);
  const second=beat(u,.643,.072);
  const admire=beat(u,.866,.074);
  p.wash=load;
  p.lick=p.tongue=lick;
  p.cheekBrush=load*(first+.819*second);
  p.look+=.124*p.cheekBrush-.285*admire;
  p.tilt-=.153*p.cheekBrush-.087*admire;
  p.nod+=.052*lick-.116*admire;
  p.eyes*=1-.875*lick-.986*first-.894*second;
  p.smile+=.472*load+.767*admire;
  p.earL+=.164*(first+second);
  p.headY+=.045*admire;
  p.pupil+=.22*admire;
  p.tailFan+=.245*load;
  return [0,1.746,.268,-.18,.176,4.719,3.908];
}

// The eyes lead an imaginary insect. The ears follow, then a single paw.
// Freeze in mid-air before the second, much smaller attempt.
function airCatch(p,u,side) {
  const track=gate(u,.057,.461,.093),reverse=gate(u,.387,.782,.119);
  const eyes=gate(u,.019,.409,.093)-gate(u,.349,.76,.096);
  const launch=beat(u,.512,.063),retry=beat(u,.694,.043);
  const reach=gate(u,.416,.754,.084);
  const turn=beat(u,.874,.054);
  p.look+=side*(.421*track-.446*reverse);
  p.nod-=.205*track+.106*reverse-.103*turn;
  p.gazeX+=side*.193*eyes;
  p.gazeY+=.166*track+.071*reverse;
  p[side>0?'earR':'earL']-=.276*beat(u,.093,.052);
  p[side>0?'earL':'earR']+=.224*beat(u,.414,.047);
  p.pupil+=.412*(track+reverse*.812);
  p.eyes*=1-.92*beat(u,.796,.032);
  p[side>0?'swatL':'swatR']+=.666*reach+.33*launch+.264*retry;
  p.airTap=.482*launch+.314*retry;
  p.wrist+=.48*launch-.348*retry;
  p.shift+=side*.077*gate(u,.354,.812,.097);
  p.hipShift+=side*.039*reach;
  p.headY+=.117*launch-.066*beat(u,.413,.053);
  p.tilt-=side*(.103*track-.172*turn);
  p.tailFan+=side*.364*reach;
  p.wag+=.231*(launch-retry);
  return [0,1.755,.225,-side*.095,.141,4.852,3.975];
}

// An ordinary toe twitch. Inspect the suspect, put it down, then catch it
// doing it again. Keep the other forefoot planted throughout the double take.
function pawMystery(p,u,side) {
  const twitch=beat(u,.136,.035)+.74*beat(u,.756,.028);
  const spy=gate(u,.168,.681,.102)+.83*beat(u,.824,.049);
  const hold=gate(u,.289,.653,.139);
  const startle=beat(u,.558,.049);
  const check=beat(u,.895,.057);
  p[side<0?'pawL':'pawR']+=.108*twitch;
  p.give=hold;
  p.offerSide=side*hold;
  p.offerHeight=.139*hold+.081*startle;
  p.wrist+=.566*sin(3.1*TAU*u)*hold;
  p.shift-=side*.082*gate(u,.224,.707,.104);
  p.hipShift-=side*.044*hold;
  p.gazeX+=side*.19*spy;
  p.gazeY-=.237*spy;
  p.look+=side*.285*spy;
  p.nod+=.336*spy-.146*startle-.079*check;
  p.headY-=.102*spy-.163*startle;
  p.headZ+=.118*hold-.197*startle;
  p.tilt+=side*(.154*hold-.144*check);
  p.pupil+=.197*spy+.396*startle;
  p.ears+=.248*startle;
  p.earR+=.192*check;
  p.eyes*=1-.9*beat(u,.677,.034);
  p.tailFan-=side*.236*spy;
  p.wag+=.357*startle;
  return [0,1.673,.219,side*.134,.245,4.78,3.958];
}

export const personalMoves={
  pretty_pose:prettyPose, cheek_fluff:cheekFluff,
  air_catch:airCatch, paw_mystery:pawMystery
};
