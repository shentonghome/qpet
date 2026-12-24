import {createCompanion} from './companion.js';
import {clamp,gauss,smooth} from '../math.js';

const {abs,cos,sin,max,hypot}=Math;
const pulse=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t);
const beat=(t,at,width)=>Math.exp(-(((t-at)/width)**2));

function pattern({cream,ivory,sand,cocoa,seal,mix,mul,rgb,S}){
  const [eyeX,eyeY]=S.eye;
  const frost=rgb(0xe4edf4), charcoal=rgb(0x293043), rose=rgb(0xffaaa1);
  function face(x,y,z){
    const a=abs(x), front=smooth(-.16,.49,z);
    const d=a+.008*sin(12*x+19*y)+.007*cos(27*y-7*x);
    const brow=.401+.144*(d-eyeX)-.59*(d-eyeX)**2;
    // The white cheeks sweep back from the muzzle under the eye masks.
    const cheek=-.115-.234*gauss((d-.55)/.31,0)+.094*smooth(.71,1.06,d);
    const edge=y-cheek+.17*smooth(.31,-.77,z);
    const pale=max(smooth(.065,-.095,edge)*front,smooth(-.28,-.693,y));
    let c=mix(seal,cocoa,.27+.73*smooth(-.11,.94,y));
    c=mix(c,sand,.65*smooth(.574,1.167,d)*smooth(-.412,.224,y));
    c=mix(c,frost,.86*smooth(.224,-.027,edge)*front);
    c=mix(c,charcoal,.84*front*gauss((d-eyeX)/.419,(y-eyeY)/.314));
    c=mix(c,ivory,pale);
    // A small tapered snow diamond grows out of the narrow white blaze.
    const width=.064+.193*smooth(.357,-.255,y);
    const bridge=smooth(width+.042,width-.021,d)*smooth(.649,.385,y);
    const diamond=smooth(1.25,.74,d/.151+abs(y-.622)/.241);
    const snout=smooth(1.27,.73,hypot(d/.506,(y+.491)/.447));
    c=mix(c,ivory,front*max(bridge,diamond,snout));
    const crescent=gauss((d-eyeX)/.188,(y-brow)/.086);
    c=mix(c,ivory,front*clamp(1.43*crescent));
    c=mix(c,rose,.383*front*gauss((a-.857)/.169,(y+.371)/.098));
    return mul(c,1-.062*gauss(x/.229,(y+.333)/.116)-.078*smooth(-.68,-1.015,y));
  }
  return {
    face,
    neck(p){
      const mantle=smooth(-.171,-.597,p.z-.067*abs(p.x));
      return mix(ivory,mix(sand,cocoa,smooth(-.29,-.683,p.z)),mantle);
    },
    torso(p,bib){
      const f=p.z-.139*p.y+.086*cos(6*p.y)+.029*sin(13*p.x+7*p.y);
      const saddle=mix(seal,sand,smooth(-.756,.031,f));
      return mix(saddle,ivory,max(bib,smooth(-.16,.185,f)));
    },
    leg(t,a,front){
      const edge=t+.024*sin(a*3+t*8);
      return mix(front?cream:sand,ivory,smooth(.058,front?.29:.527,edge));
    },
    paw(p){return mix(frost,ivory,smooth(-.17,.091,p.y));},
    tail(t,a){
      const silver=mix(cocoa,sand,smooth(.072,.848,t));
      const underside=smooth(.118,.85,cos(a-.34*sin(5.2*t)));
      return mix(silver,ivory,max(underside,smooth(.694,.838,t+.032*cos(3*a))));
    }
  };
}

export function build(density){
  return createCompanion({
    breed:'husky',dog:true,density,pattern,
    head:[1.013,.994,1.014,2.433],
    shape:[2.208,.029,.047,1.019,.214],
    ear:[.971,1.067,.709,.201,1.043,.018],
    eye:[.516,-.012,.301,.281,.024,.076],
    coat:['dbe4ea','fffaf2','8393a8','4d5c75','263044','ffb4aa'],
    fur:[2.13,1.456,.854,.257,.092],
    iris:[0x204272,0x5bb5e2,0xc5ffff],
    nose:[0x231d2b,0x605968],
    band:[0x9e3931,0xff765a],charm:'star',
    build:[1.058,1.117,1.183,1.074,1.254]
  });
}

// 「我有话说」 先侧耳确认两次，抬头回嘴，最后吐舌摇尾巴。
export function signature(p,t,clock=t){
  const ask=u=>pulse(u,.42,1.074,2.121,2.842)-pulse(u,2.352,3.06,3.988,4.65);
  const tilt=ask(t), listen=ask(t+.22), alert=pulse(t,3.901,4.4,4.832,5.29);
  const reply=u=>max(.664*pulse(u,4.743,4.925,5.046,5.262),
    .846*pulse(u,5.298,5.519,5.808,6.064),.962*pulse(u,6.159,6.538,7.071,7.511));
  const yap=reply(t), chin=reply(t+.091), grin=pulse(t,7.524,8.252,10.539,11.483);
  const pant=grin*(.5+.5*sin(clock*8.149));
  const shut=max(pulse(t,2.189,2.287,2.326,2.481),
    .76*pulse(t,6.409,6.68,6.982,7.43),pulse(t,9.391,9.65,9.90,10.292));
  p.gazeX-=.132*listen;
  p.gazeY+=.077*alert-.107*chin;
  p.earL+=.242*beat(t,.424,.117)+.142*beat(t,2.435,.136);
  p.earR+=.247*beat(t,2.294,.116)+.173*beat(t,7.353,.139);
  p.ears+=.094*abs(tilt)-.119*alert+.167*yap+.137*grin;
  p.earBack+=.127*alert-.185*chin-.102*grin;
  p.tilt+=.383*tilt+.096*grin;
  p.look-=.171*listen;
  p.sway-=.051*tilt;
  p.headX-=.102*tilt;
  p.headZ+=.124*abs(tilt)-.058*alert+.129*grin;
  p.headY+=.089*alert+.048*chin-.036*abs(tilt)-.023*pant;
  p.nod-=.036*abs(tilt)+.121*alert+.312*chin-.037*pant;
  p.eyes*=1-shut;
  p.pupil+=.192*abs(listen)+.35*alert;
  p.aperture+=.052*alert;
  p.jaw=max(p.jaw,yap,.492*grin+.143*pant);
  p.tongue=max(p.tongue,.836*grin+.158*pant);
  p.corners+=.154*abs(tilt)+.421*grin;
  p.smile+=.745*shut+.186*grin;
  p.snuffle+=.84*beat(t,1.458,.123)+.63*beat(t,1.802,.117);
  p.tailLift+=.097*alert+.202*grin;
  p.wag+=(.183*abs(tilt)+.192*chin+.504*grin)*sin(7.36*clock-.661);
  return p;
}
