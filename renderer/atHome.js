import {clamp,lerp,smooth} from './math.js';
import {dine} from './rhythm.js';

const {sin,cos,abs}=Math;
const pulse=(time,peak,radius)=>smooth(radius,0,abs(time-peak));

// The pose owns support, limb limits and balance. These small accents link
// a glance or a moving ear to the actual object, in the pet's local frame.
export function homeGesture(p,g,actor,anim){
  if(g.id==='retrieve'){
    // A loose toy shares the placed-meal reach solver, with a single
    // grip rather than a chewing loop. Both paws remain weight-bearing.
    const k=g.dip||0,w=g.ready??1,dog=actor.rig.S.dog;
    p.stand=lerp(p.stand,1,w);p.lie*=1-w;p.loaf*=1-w;
    p.yaw*=1-w;p.tilt*=1-w;
    p.bow+=w*((dog?.41:.28)*(g.eager||0)+.72*k);
    p.look=lerp(p.look,(g.look||0)*(1-k),w);
    p.gazeX=lerp(p.gazeX,.7*p.look,w);
    p.gazeY=lerp(p.gazeY,.24*(g.watch||0)-.21*k,w);
    p.nod=lerp(p.nod,.052-.28*(g.watch||0)+.618*k,w);
    p.pupil+=w*(dog?.086:.264);p.earL+=w*.18;
    p.hipShift+=dog?0:.048*(g.eager||0)*sin(g.elapsed*14);
    p.wag+=w*(dog?.39:.12)*sin(g.elapsed*10.8);
    p.snuffle+=dog?.24*(g.eager||0):0;
    if(k>0){
      p.dine=k;p.bite=k;p.sip=0;p.bowlReach=g.reach;p.bowlSurface=g.surface;
    }
    p.jaw=Math.max(p.jaw,.31*k,g.carry?.26:0);
    p.smile+=.46*w;
    return;
  }
  if(g.id==='supper'){
    // A placed bowl has a real location and height. Use the same uneven
    // chewing rhythm as a hand-fed meal, without a second floating dish.
    const u=clamp(g.elapsed/g.duration);
    p.stand=1;p.bow=.63;
    dine(p,g.drink?'water':'feed',actor.breed,u);
    p.bowlReach=g.reach;p.bowlSurface=g.surface;
    p.yaw*=1-p.dine;p.tilt*=1-p.dine;
    p.smile+=.27*smooth(.76,.96,u);
    if(g.taste==='new'&&!g.bitten){
      const sniff=pulse(u,.108,.108);
      p.snuffle+=.32*sniff;p.earL+=.14*sniff;p.pupil+=.12*sniff;
    }
    if(g.taste==='favorite'&&g.bitten){
      const savor=pulse(u,.37,.12)+pulse(u,.87,.12);
      p.smile+=.28*savor;p.eyes*=1-.35*savor;p.earR+=.16*savor;
      if(actor.rig?.S?.dog)p.wag+=.36*savor*sin(13*g.elapsed);
      else p.tailFan+=.15*savor;
    }
    return;
  }
  if(g.use==='heard'){
    const a=g.age,k=g.weight;
    p.earL+=k*.24*pulse(a,.22,.21);
    p.earR+=k*.16*pulse(a,.39,.29);
    const glance=k*smooth(.14,.52,a)*smooth(1.55,.78,a);
    p.look-=.26*glance;p.nod-=.078*glance;p.pupil+=.104*glance;
    p.gazeX-=.38*k*pulse(a,.43,.42);
    return;
  }
  const {elapsed:t,beat,beatAge:b,weight:k}=g;
  // Stage poses assume a front-facing lens. In a room, keep the pelvis
  // planted on its real seat and let the head lead the turn to the owner.
  if(anim==='look_back'&&actor){
    const delta=(actor.viewAzimuth||0)-(actor.homeYaw||0);
    const turn=clamp(Math.atan2(sin(delta),cos(delta)),-1.48,1.48);
    const weight=smooth(.02,.72,b)*smooth(.03,.46,g.duration-t);
    p.yaw=.18*turn*weight;
    p.look=.82*turn*weight;
    p.gazeX=.081*turn*weight;
    p.nod=-.125*weight;
    p.headX=.152*turn*weight;
  }
  const watch=(x,y,attention=1)=>{
    const w=clamp(k*attention);
    p.look=lerp(p.look,.55*x,w);
    p.nod=lerp(p.nod,-.34*y,w);
    p.gazeX=lerp(p.gazeX,.64*x,w);
    p.gazeY=lerp(p.gazeY,.54*y,w);
  };
  const ears=(first,second)=>{
    p.earL+=.22*k*first;
    p.earR+=.19*k*second;
  };
  switch(g.id){
    case 'sill':{
      const time=t-(g.shooAt??g.takeoff??26.2);
      // Arrival, pecks and takeoff match the window dove's own clock.
      let dip=0;
      for(const when of g.kernels||[])dip+=pulse(t,when+.102,.37);
      const up=smooth(1.99,.09,t)+smooth(.09,1.28,time);
      const peek=smooth(.81,.24,time);
      watch(.1-.04*dip,(g.ground?.69:.11)+.79*up-.16*dip,peek);
      const alert=pulse(time,.18,.43);
      ears(pulse(t,.53,.24)+alert+.64*pulse(t,13.5,.44),pulse(t,.72,.32)+pulse(t,2.67,.34)+.74*pulse(t,19.9,.47));
      p.pupil+=k*(.23*peek+.26*alert);
      p.tailFan+=.13*k*peek*(1+.61*sin(t*7));
      p.wag+=.11*k*peek*sin(t*6.7)*(.36+.64*abs(sin(t*.87)));
      p.bow+=k*peek*(.13*dip+.16*pulse(t,15.78,2.6)+.09*pulse(t,8.12,1.5));
      // The tabletop is narrow. A single hovering paw, never a jump.
      if(!g.ground)p.swatR+=k*.41*pulse(time,-.65,.52)*peek;
      else if(g.pounce)p.bow+=k*.31*pulse(time,-.96,.65)*peek;
      if(g.shooAt!=null){
        const pout=smooth(.32,1.1,time)*k;
        p.earBack+=.21*pout;p.eyes*=1-.21*pout;
        p.tilt-=.11*pout;p.brow+=.13*pout;
      }
      break;
    }
    case 'firefly':{
      const away=smooth(7.5,8.9,t);
      const x=.35*sin(.91*t-.49)+.069*sin(t*3.52)+away*.21;
      const height=.305*smooth(.335,.043,abs(x))-.112*cos(t*1.56);
      watch(clamp(x*2.57,-1,1),clamp(.12+height*1.92+away*.65,-.4,1),.86);
      ears(pulse(t,2.18,.33),pulse(t,4.64,.41));
      p.tilt+=.074*k*sin(t*1.29);p.pupil+=.24*k;
      break;
    }
    case 'fishing':
      watch(.77*sin(.84*t)+.084*sin(1.44*t),-.12-.33*cos(t*1.9),.93*smooth(9.34,8.62,t));
      p.pupil+=.16*k;
      ears(pulse(t,3.6,.32),pulse(t,6.77,.42));
      break;
    case 'velvet':{
      // Extend the forelegs without sliding the hips off the soft seat.
      const stretch=k*smooth(10.32,11.32,t)*smooth(13.31,12.47,t);
      p.bow+=.52*stretch;p.reach+=.27*stretch;p.arch+=.12*stretch;
      p.eyes*=1-.63*stretch;p.tailLift+=.29*stretch;
      break;
    }
    case 'patrol':
      watch(.78*sin(2.36*t),-.47,.63*smooth(4.69,3.52,t));
      ears(pulse(t,1.28,.27),pulse(t,4.16,.28));break;
    case 'pantry':
      ears(pulse(t,.25,.21),pulse(t,.43,.21));
      p.snuffle+=.21*k*pulse(t,3.5,1.7);
      p.pupil+=.14*k*smooth(4.63,6.1,t);break;
    case 'reflection':case 'vanity':
      watch(.17*sin(2.14*t),.08,beat===0?.77:.23);
      p.tilt+=.074*k*sin(2*t)*smooth(3.1,1.76,t);break;
    case 'bouquet':
      watch(.31*sin(t*2.1),-.21,.64*smooth(3.5,2.9,t));
      p.snuffle+=.23*k*pulse(t,1.63,1.44);break;
    case 'ambush':{
      const stalk=k*smooth(.14,1.56,t)*smooth(5.14,4.65,t);
      p.bow+=.17*stalk;p.pupil+=.41*stalk;
      p.hipShift+=.033*stalk*sin(t*13.3);p.tailFan+=.36*stalk;
      watch(.58*sin(t*1.7),-.33,.79*smooth(5.5,4.26,t));break;
    }
    case 'blanket':case 'teddy':{
      const side=g.id==='teddy'?-1:1;
      const curl=k*smooth(.18,1.03,t)*smooth(g.duration-2,g.duration-4,t);
      watch(side*.55,-.58,.72*curl);
      p.tilt-=side*.09*curl;p.eyes*=1-.19*curl*smooth(1.1,3.91,b);
      p.smile+=.14*curl;
      break;
    }
    case 'north':case 'footfall':case 'doorstep':
      ears(pulse(t,.41,.31)+pulse(t,1.36,.28),pulse(t,.68,.42)+pulse(t,2.12,.34));
      watch(.52*cos(t*2.08),.36,.54*smooth(2.77,1.94,t));break;
    case 'roundup':
      watch(.85*cos(t*2.14)*smooth(6.06,3.8,t),-.71,.86);
      p.shift+=.023*k*cos(t*2.14);p.pupil+=.17*k;break;
    case 'fetch':case 'cache':
      watch(.18*sin(t*1.18),-.76,.76*smooth(5.25,3.68,t));
      p.wag+=k*.19*pulse(t,3.41,2.73);break;
    case 'patch':case 'fireside':case 'cool':case 'den':
      p.eyes*=1-.39*k*pulse(t,6.5,4.7);
      ears(pulse(t,3.8,.31),pulse(t,7.3,.42));break;
  }
}
