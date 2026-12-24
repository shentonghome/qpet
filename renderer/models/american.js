// 图图的美短朋友。银色经典虎斑加白，左前腿有条纹，右前腿几乎全白。
import {createCompanion} from './companion.js';
import {clamp, gauss, smooth, TAU} from '../math.js';

const {abs, cos, sin, hypot, max}=Math;
const stroke=(d,w)=>smooth(1.34*w,.49*w,abs(d));

function pattern({S,ivory,cream,sand,mix,mul,rgb}){
  const [eyeX,eyeY,eyeW,eyeH]=S.eye;
  const silver=rgb(0xbac0c9), graphite=rgb(0x454855), ink=rgb(0x30303e);
  const pearl=rgb(0xf6f6f7), blush=rgb(0xffaaa3), liner=rgb(0x302433);

  function face(x,y,z){
    const a=abs(x), front=smooth(.02,.65,z);
    const d=a+.012*sin(19*x-7*y)+.009*sin(34*y+13*x);
    const streak=y+.014*sin(21*x+8*y)+.007*sin(37*x-11*y);
    let c=mix(cream,silver,.21+.57*smooth(-.46,.47,y));
    c=mix(c,sand,.84*smooth(.34,-.78,z));

    // Short broken points above the blaze, then longer dark guard hairs
    // on the crown. Leave light gaps between the roots of the markings.
    const wave=.016*sin(27*y+6*x)+.009*sin(49*y-28*x);
    const middle=stroke(x+.014*sin(16*y),.038+.014*cos(19*y))*smooth(.244,.522,streak);
    const inner=stroke(d-.08-.097*smooth(.29,.61,y)+wave,.038+.018*sin(19*y+3*x));
    const outer=stroke(d-.233-.08*smooth(.533,.824,y)-wave,.053+.014*cos(23*y-4*x));
    const branch=stroke(streak-.23-1.34*d,.047)*smooth(.256,.078,a)*smooth(.244,.384,y);
    const temple=stroke(d-.444-.236*(y-.582)+wave,.046)*smooth(.471,.685,y);
    const split=.25+.75*smooth(.018,.109,abs(streak-.61+.19*x));
    const m=max(.79*middle,.804*inner*smooth(.338,.549,y),.85*outer*split*smooth(.32,.49,y),
      .69*branch,.55*temple);
    c=mix(c,ink,m*smooth(-.726,.078,z));
    const nape=stroke(d-.109-.066*y,.103)+stroke(d-.451-.079*y,.092);
    c=mix(c,graphite,.73*clamp(nape)*smooth(.02,-.73,z)*smooth(-.642,.143,y));

    // Two curved cheek stripes and the dark line running out from the
    // eye corner drift towards the back of the head rather than stopping flat.
    const u=d-.804, profile=smooth(-.435,.498,z);
    const r=streak+.337*(1-z)+.021*sin(19*z-11*x);
    const outerEye=stroke(r-.125-.159*u+.337*u*u,.047+.044*u)*smooth(.783,1.111,d);
    const cheek=stroke(r+.148-.338*u-.512*u*u,.049+.024*sin(9*u+.42))*smooth(.694,1.04,d);
    const lower=stroke(r+.29-.18*u,.035)*smooth(.85,1.21,d)*smooth(.071,.48,z);
    c=mix(c,graphite,max(.63*outerEye,.51*cheek,.33*lower)*profile);
    const dx=(a-eyeX)/eyeW,dy=(y-eyeY-.031*dx)/eyeH;
    const orbit=hypot(dx,dy);
    c=mix(c,pearl,front*.79*gauss(dx/1.06,(dy+.17)/1.51));

    // White mask rises to an off-centre point. The chin, bib and white
    // shoulder meet under the jaw without a horizontal colour boundary.
    const bridge=abs(x-.025+.019*sin(y*10)-.012*sin(22*y));
    const width=.071+.103*smooth(.436,-.228,y);
    const blaze=smooth(width+.058,width-.04,bridge)*smooth(.447,.109,y);
    const muzzle=1.85*gauss((d-.112)/.382,(y+.433)/.269);
    const jaw=smooth(-.529,-.76,y+.121*a);
    c=mix(c,ivory,clamp(max(blaze,muzzle,jaw)*front+.856*jaw*(1-front)));
    c=mix(c,blush,.44*front*gauss((a-.798)/.169,(y+.339)/.112));
    // Just the tear ducts and outer corners carry dark pigment, so the
    // pale lids stay visible when the cat blinks or closes its eyes.
    const tear=gauss((a-.222)/.056,(y+.147+(.226-a)*1.23)/.091);
    const eyeRim=stroke(orbit-.904,.104)*smooth(.48,.9,abs(dx));
    c=mix(c,liner,front*clamp(.186*tear+.056*eyeRim));
    c=mix(c,liner,front*.83*gauss(x/.112,(y+.278)/.068));
    return mul(c,1-.052*front*gauss(dx/1.2,dy/1.21)-.065*smooth(-.747,-1.04,y));
  }

  function torso(p,bib){
    // A broad dark saddle, paired dorsal stripes and broken oyster-shaped
    // swirls around the two flanks are painted in the unbent mesh frame.
    const a=abs(p.x), side=smooth(.151,.579,a);
    const u=p.y+.133+.034*sin(7*p.z+3*p.x);
    const v=p.z+.068+.074*sin(6*u)+.018*cos(11*p.x);
    const oval=hypot(1.43*u,v);
    const center=stroke(oval,.215);
    const shell=stroke(oval-.46,.123)*(1-.76*gauss((u-.18)/.091,(v+.35)/.19));
    const upper=stroke(oval-.78,.101);
    const wing=stroke(p.y-.608+.192*cos(v*5.2),.1);
    const dorsal=max(stroke(a,.143),stroke(a-.346-.053*sin(7*u),.097));
    const marks=max(side*max(center,shell,upper,wing),dorsal*smooth(-.071,-.428,p.z));
    const c=mix(mix(silver,sand,smooth(.479,-.691,p.z)),ink,marks*.937);
    const white=smooth(.147,.408,p.z+.047*sin(9*a)+.052*p.y);
    return mix(c,ivory,max(white,.87*bib));
  }

  return {
    face,torso,
    neck(p){
      const back=smooth(-.131,-.504,p.z+.084*abs(p.x));
      return mix(ivory,mix(silver,graphite,.68*stroke(abs(p.x)-.251,.107)),back);
    },
    leg(t,a,front,s){
      if(front && s<0)return mix(cream,ivory,smooth(.061,.284,t));
      const u=t+.022*cos(a*2+.84)+.011*sin(a*4+t*8);
      const hoops=max(stroke(u-.195,.057),stroke(u-.377,.048),stroke(u-.527,.046));
      let c=mix(silver,ink,.945*hoops);
      if(front){
        const spot=gauss((t-.704)/.057,sin((a-.168)/2)/.417);
        const flecks=gauss((t-.61)/.034,sin((a-1.31)/2)/.279)
          +gauss((t-.633)/.035,sin((a+.796)/2)/.225);
        c=mix(c,ivory,smooth(.518,.664,u-.016*cos(a)));
        return mix(c,graphite,clamp(1.52*spot+1.04*flecks));
      }
      return mix(c,ivory,smooth(.522,.695,u));
    },
    paw(p){return mix(pearl,ivory,smooth(-.088,.174,p.y));},
    tail(t,a){
      const bands=cos(TAU*5.37*t+.241*sin(a*2+t*15));
      return mix(silver,ink,max(smooth(-.51,.152,bands),smooth(.915,.966,t)));
    }
  };
}

export function build(density){
  const cat=createCompanion({density,
    breed:'american',pattern,
    head:[.986,.993,.995,2.382],
    shape:[2.213,.041,.026,1.03,1.073],
    ear:[.976,1.018,.708,.358,1.009,.043],
    eye:[.496,-.035,.309,.295,.031,.054],
    coat:['e1e5e8','fffaf2','969da9','8e909e','474950','ffb8b2'],
    fur:[2.206,1.212,.842,.227,.081],
    iris:[0x66562a,0xd1c670,0xffee9f],
    nose:[0xc76662,0xffaba0],
    band:[0x385e76,0x71b4be],charm:'clover',
    build:[1.043,1.106,1.021,.985,.942]
  });
  // The rose-coloured nose has a fine charcoal outline in both photographs.
  const {nose,faceZ}=cat.rig.face;
  const {position,tint}=nose.geometry.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i), y=position.getY(i);
    const depth=position.getZ(i)-faceZ(x,y+nose.position.y);
    const k=smooth(.008,.029,depth);
    tint.setXYZ(i,.235+(tint.getX(i)-.235)*k,.135+(tint.getY(i)-.135)*k,.182+(tint.getZ(i)-.182)*k);
  }
  return cat;
}
