import { createCompanion } from './companion.js';
import { smooth, clamp, gauss } from '../math.js';

const { abs, sin, cos, max } = Math;
const pulse = (t,a,b,c,d) => smooth(a,b,t) * smooth(d,c,t);
const beat = (t,at,width) => gauss((t-at)/width,0);

function pattern({cream,ivory,sand,cocoa,seal,mix,mul,rgb,S}) {
  const gold=rgb(0xf59732), apricot=rgb(0xffbd5c), copper=rgb(0xbc4b1c);
  const toast=rgb(0x993b1d), peach=rgb(0xff8774), fleck=rgb(0x92401e);
  const [eyeX,eyeY]=S.eye;
  const band=u=>smooth(.13,.928,cos(u));
  const freckles=[[-.149,-.223,.032],[-.086,-.182,.024],[-.215,-.178,.021],
    [.113,-.213,.027],[.187,-.201,.022],[.162,-.146,.024]];

  function face(x,y,z) {
    const a=abs(x), front=smooth(.054,.702,z);
    const d=a+.012*sin(15*x+11*y)+.008*sin(27*y-19*x);
    let c=mix(sand,gold,.41+.53*smooth(-.47,.64,y));
    // A forked cinnamon crown continues over the scalp to the nape.
    const root=.136+.082*cos(7.4*y)+.083*y;
    const bars=gauss((d-root)/.086,0)+.83*gauss((d-.415-.122*y)/.082,0)
      +.64*gauss((d-.748-.059*y)/.071,0);
    const brow=smooth(.264,.54,y+.118*cos(15*d)-.173*d);
    c=mix(c,copper,.881*clamp(bars)*brow);
    const inner=gauss(x/.115,(y-.45)/.221);
    c=mix(c,copper,.68*inner*front);
    const flank=smooth(.641,.962,d)*smooth(-.658,.478,z);
    const cheek=y-.291*(d-.78)+.021*sin(8*d);
    const stripes=gauss((cheek+.144)/.073,0)+.83*gauss((cheek+.375)/.068,0)
      +.58*gauss((cheek+.578)/.048,0);
    c=mix(c,toast,.812*flank*clamp(stripes));
    c=mix(c,cream,.654*front*gauss((a-eyeX)/.321,(y-.289)/.124));
    c=mix(c,toast,.61*front*gauss((a-eyeX)/.34,(y-eyeY)/.28));
    // Two joined butter-coloured whisker pads. The forehead, bridge,
    // chin and paws remain ginger, without a white blaze or stockings.
    const pad=gauss((d-.18)/.277,(y+.446)/.192);
    const chin=gauss(x/.492,(y+.551)/.308);
    c=mix(c,ivory,front*clamp(.816*pad+.492*chin));
    c=mix(c,peach,.648*front*gauss((a-.799)/.181,(y+.32)/.127));
    for(const [fx,fy,r] of freckles) {
      c=mix(c,fleck,.928*front*gauss((x-fx)/r,(y-fy)/r));
    }
    return mul(c,1-.123*smooth(-.624,-1.039,y));
  }

  return {
    face,
    neck(p) {
      return mix(gold,cream,.853*smooth(-.13,.68,p.z)*smooth(.78,.236,abs(p.x)));
    },
    torso(p,bib) {
      const bars=band(19.4*p.y+3.33*p.z+.92*sin(p.x*6.504+.56*p.y));
      const chain=band(30*p.y+2*p.x)*smooth(-.056,.53,p.z);
      const body=mix(gold,copper,.083+.712*bars*smooth(.484,-.195,p.z)+.171*chain);
      return mix(body,apricot,clamp(.584*bib+.323*smooth(.128,.683,p.z)));
    },
    leg(t,a,front,s) {
      const stripe=band((front?29:22)*t+.54*sin(2*a)+.31*s);
      const bars=stripe*smooth(.04,.193,t)*smooth(.887,.67,t);
      return mix(mix(gold,apricot,smooth(.58,.921,t)),copper,.741*bars);
    },
    paw(p) {
      return mix(apricot,cream,.45*smooth(.009,.306,p.z));
    },
    tail(t) {
      const rings=mix(gold,cocoa,.882*band(36*t+.37*sin(8*t)));
      return mix(rings,seal,smooth(.887,.949,t));
    }
  };
}

export function build(density) {
  return createCompanion({
    density, breed:'orange', pattern,
    head:[1.026,1.014,1.01,2.367],
    shape:[2.247,.076,.034,1.016,1.012],
    ear:[.983,.992,.711,.324,1.019,.044],
    eye:[.493,-.038,.306,.296,.025,.047],
    coat:['ffd284','ffe2a0','ef852e','bf501b','9c3d1b','ffa284'],
    fur:[2.142,1.256,.846,.25,.086],
    iris:[0x13483a,0x48b87e,0xc1ef6a],
    nose:[0xa4493a,0xfa8c79],
    band:[0x1d7561,0xa1d896], charm:'fish',
    build:[1.227,1.071,.943,1.058,1.108]
  });
}

// 「闻到饭香」耳尖和眼神先追过去，短嗅一次，再探身深嗅，舔嘴后望向主人。
export function signature(p,t,clock=t) {
  const notice=pulse(t,.69,1.201,4.008,5.183);
  const follow=pulse(t,.988,1.77,4.159,5.884);
  const test=beat(t,2.166,.238), inhale=beat(t,3.381,.362);
  const sniff=.763*test+inhale;
  const stretch=pulse(t,1.636,3.23,3.8,5.162);
  const lick=pulse(t,5.435,5.697,5.829,6.105);
  const wait=pulse(t,6.049,6.855,9.688,11.403);
  const happy=pulse(t,8.817,9.213,9.627,10.329);
  const blink=max(beat(t,4.826,.146),happy);
  p.earL+=.209*beat(t,.706,.097)+.139*beat(t,6.18,.112);
  p.earR+=.136*beat(t,.912,.102)+.189*beat(t,8.252,.15);
  p.ears+=-.088*notice+.109*happy;
  p.earBack+=.093*follow-.097*inhale;
  p.gazeX+=-.144*notice+.062*follow;
  p.gazeY+=.11*notice+.118*wait-.098*lick;
  p.look-=.343*follow;
  p.sway-=.046*follow;
  p.headX-=.107*stretch;
  p.headY+=.056*stretch+.082*sniff+.054*wait-.052*lick;
  p.headZ+=.16*stretch+.071*sniff+.058*wait;
  p.tilt+=-.052*follow+.159*wait-.046*happy;
  p.nod+=-.129*stretch-.139*sniff+.087*lick-.122*wait;
  p.snuffle+=.91*beat(t,2.263,.128)+beat(t,3.478,.163);
  p.eyes*=(1-.203*sniff)*(1-blink);
  p.pupil+=.235*notice+.392*wait;
  p.aperture+=.081*notice+.107*wait;
  p.smile+=.811*blink+.162*sniff;
  p.corners+=.236*wait+.184*stretch;
  p.jaw+=.312*lick;
  p.tongue+=.843*lick;
  p.wag+=(.202*stretch+.243*wait)*sin(3.74*clock-.298);
  p.tailLift+=.128*follow+.068*sniff+.164*wait;
  p.tailFan+=.153*stretch+.098*wait*sin(3.127*clock);
  return p;
}
