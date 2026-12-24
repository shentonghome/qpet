import {createCompanion} from './companion.js';
import {catalog} from '../catalog.js';
import {smooth,clamp,gauss} from '../math.js';

const {sin,cos,abs,max,hypot}=Math;
const honey=[0x5f311e,0xc58a3b,0xffe787],hazel=[0x34242a,0x8b5032,0xf8bb66];
const darkNose=[0x2b202c,0x675155],rose=[0xd3666c,0xffb79e];
// Relative to the shared paw, eye and ear pivots. The two long coats have
// a close muzzle and long guard hairs at the chest, nape and haunches.
const shapes={
  calico:{
    head:[1.009,.99,1,2.36],shape:[2.26,.042,.024,1.04,1.02],
    ear:[1,.941,.738,.317,1.04,.04],eye:[.503,-.065,.32,.301,.019,.057],
    coat:['ffeacb','fff8ee','f8a054','705053','413846','ffafa3'],
    fur:[2.15,1.32,.88,.21,.081],iris:honey,nose:rose,build:[1.097,1.083,.998,1.014,.96]
  },
  tuxedo:{
    head:[.991,1.013,1.034,2.394],shape:[2.187,.038,.017,1.03,.989],
    ear:[1,1.036,.741,.241,1.014,.02],eye:[.48,-.016,.291,.286,.017,.082],
    coat:['e4e6f4','fff9f1','777388','443f52','29273b','fba598'],
    fur:[2.03,1.14,.939,.19,.091],iris:[0x504016,0xd3a740,0xffe896],nose:[0x53313b,0xce7179],
    build:[1.048,1.125,1.062,1.01,.89]
  },
  ragdoll:{
    // Blue colourpoint. A continuous smoke mask, matching extremities and
    // long, pale blue-ivory body hair. No bicolour blaze or white mittens.
    head:[1.037,1.014,1.079,2.412],shape:[2.205,.013,.041,1.037,1.043],
    ear:[1.056,.948,.791,.384,1.08,.045],eye:[.502,-.034,.32,.30,.014,.047],
    earShape:[.452,3.75,.982],mane:'silk',
    coat:['e7e1df','f7f1ec','ccc5c8','868192','565269','ecaeae'],
    fur:[2.37,1.864,.875,.169,.072],iris:[0x203961,0x4484cf,0x97e7fa],nose:[0x292039,0x82707a],
    build:[1.175,1.175,1.036,1.091,1.424]
  },
  devon:{
    head:[.996,.935,1.018,2.316],shape:[2.202,-.033,.037,1.027,.914],
    ear:[1.237,1.15,.862,.427,1.112,.097],eye:[.488,-.016,.337,.323,.014,.031],
    earShape:[.312,4,1.04],
    coat:['f0ece4','fff8f1','b7bfcb','858a9e','50586e','ffb2a6'],
    fur:[2.088,1.04,.994,.26,.106],iris:[0x17475b,0x5596a3,0xb9f5e3],nose:[0xc76876,0xffb4aa],
    build:[.982,1.071,1.083,.976,.827]
  },
  bichon:{
    head:[1.043,1.061,1.069,2.413],shape:[2.295,.011,.061,1.046,.139],
    ear:[.807,.822,.818,.301,1.039,.041],eye:[.5,-.021,.283,.296,.016,.039],
    coat:['fffbec','fffdf8','f5e6d9','dec8be','aa8b80','ffb09d'],
    fur:[2.34,1.79,.972,.367,.072],iris:[0x231527,0x613733,0xce884e],nose:darkNose,
    build:[1.041,1.019,.982,1.058,1.113],drop:true
  },
  collie:{
    head:[.998,1.012,1.065,2.418],shape:[2.13,.009,.044,1.022,.331],
    dogFace:[.183,.103,.118,1.295],earShape:[.483,3.86,1.078],
    ear:[1.019,1.129,.771,.291,1,.07],eye:[.484,.004,.262,.254,.009,.059],
    coat:['adb3c4','fff9ef','65677b','3e394b','282737','fc9992'],
    fur:[2.067,1.619,.887,.221,.107],iris:hazel,nose:darkNose,build:[1.02,1.171,1.221,1.046,1.174]
  },
  samoyed:{
    head:[1.065,.998,1.094,2.412],shape:[2.28,.032,.051,1.066,.346],
    ear:[.971,.836,.714,.209,1.032,.047],eye:[.507,.021,.234,.213,-.004,.087],
    dogFace:[.204,.119,.128,1.68],earShape:[.502,2.56,1.105],mane:'snow',
    coat:['f1ebdf','fffbf3','ebdfd6','ba9d92','8d767a','f09d91'],
    fur:[2.385,1.922,.962,.279,.067],iris:[0x221625,0x422934,0xa57050],nose:[0x151425,0x403c4c],
    build:[1.23,1.162,1.141,1.207,1.478]
  },
  shiba:{
    head:[1.023,1.006,1.062,2.38],shape:[2.21,.039,.064,1.064,.293],
    ear:[.953,.838,.754,.151,1.054,.011],eye:[.534,.028,.259,.236,.012,.096],
    dogFace:[.172,.104,.101,1.328],earShape:[.506,3.19,1.04],
    coat:['ffce89','fff4d9','ed883e','c65a29','853923','ff9584'],
    fur:[2.16,1.376,.938,.162,.074],iris:hazel,nose:darkNose,build:[1.082,1.088,1.038,1.04,1.205]
  },
  yorkie:{
    head:[.938,.917,1.005,2.296],shape:[2.23,.019,.035,1.04,.243],
    ear:[.973,.879,.756,.314,1.051,.056],eye:[.483,-.004,.28,.273,.002,.036],
    dogFace:[.162,.102,.105,1.135],earShape:[.432,4.35,1.023],
    coat:['ffedd7','fffdf8','f1cdac','c18d6c','756373','ffb5a4'],
    fur:[2.12,1.52,.917,.089,.065],iris:[0x2b1826,0x5a3833,0xe4ac7b],nose:[0x191522,0x50404e],
    build:[.942,.995,.938,.954,.885]
  }
};

function coat({S,cream,ivory,sand,cocoa,seal,pink,mix,mul,rgb}) {
  const id=S.breed;
  const snow=id==='bichon'||id==='samoyed';
  const tux=id==='tuxedo',border=id==='collie',tri=id==='calico',doll=id==='ragdoll';
  const steel=rgb(0x697083),apricot=rgb(0xea833e);
  const ellipse=(x,y,a,b)=>smooth(1.1,.93,hypot(x/a,y/b));
  const dapple=(x,y,z)=>.018*sin(x*10+y*14)+.012*cos(25*x+z*13-8*y);
  function face(x,y,z) {
    const a=abs(x),edge=dapple(x,y,z),u=a+edge,front=smooth(-.13,.41,z);
    let c=cream;
    if(tri) {
      // Asymmetric jewel-like patches. Leave the brow and nose blaze pale.
      const part=x-.17+.48*y+edge;
      const cap=smooth(-.016,.083,y+.33+.084*sin(x*6)-.078*x+edge);
      const patch=mix(mix(sand,apricot,smooth(.34,.96,y)),mix(seal,cocoa,.261),smooth(-.051,.061,part));
      const blaze=smooth(.148,.047,abs(x-.118+.203*y+edge)-.612*smooth(.471,-.491,y));
      c=mix(ivory,patch,cap*(1-front*blaze));
      c=mix(c,seal,front*ellipse(x-.627,y+.436,.068,.059));
    } else if (tux || border) {
      const v=tux?.32:.232;
      const bridge=abs(x-.078*sin(y*4)+edge)-v-.31*smooth(.431,-.34,y)+(tux?.259:.141)*smooth(.19,.82,y);
      const cheek=smooth(-.141,-.244,y+.146*cos(a*4.7)+edge);
      const blaze=smooth(.036,-.033,bridge)*smooth(tux?.769:1.097,.495,y);
      const jaw=ellipse(x,y+.513,.592,.373);
      c=mix(seal,cocoa,.22+.754*smooth(.04,.944,y));
      c=mix(c,ivory,max(max(cheek,blaze,jaw)*front,smooth(-.62,-.863,y)));
      if(border)c=mix(c,cream,.414*front*gauss((a-.512)/.19,(y-.344)/.103));
    } else if(doll) {
      const distance=hypot(x/.937,(y+.063)/.959);
      const fade=front*smooth(1.247,.364,distance);
      const bridge=gauss(x/.235,(y+.041)/.616);
      const points=gauss((a-.482)/.422,(y-.017)/.324);
      c=mix(cream,sand,.476*smooth(.519,-.357,z));
      const slate=mix(cocoa,seal,clamp(.141+.56*points+.429*bridge-.114*smooth(-.234,-.477,y)));
      c=mix(c,slate,clamp(fade*1.18+front*.41*points));
      c=mix(c,cream,.19*front*gauss((a-.256)/.21,(y+.427)/.199));
      c=mix(c,cream,.54*front*gauss(a/.482,(y+.839)/.169));
    } else if(id==='devon') {
      const cap=x+.425*y-.257+edge;
      const brow=smooth(.036,.312,y+.437-.139*sin(4.5*x));
      const blaze=smooth(.209,.138,abs(x-.096+.274*y)-.195*smooth(.17,-.38,y));
      const spot=mix(cocoa,seal,.452*smooth(.76,.286,y));
      c=mix(ivory,spot,brow*(1-front*blaze)*max(smooth(-.097,.06,cap),.435*smooth(.47,.899,y+.051*x)));
      c=mix(c,sand,front*.32*ellipse(x+.166,y+.963,.239,.207));
    } else if(snow) {
      c=mix(ivory,sand,.562*smooth(.51,1.221,u));
      c=mix(c,cocoa,(id==='samoyed'?.514:.256)*front*gauss((a-.512)/.303,y/.251));
      if(id==='samoyed'){
        c=mix(c,sand,.83*front*gauss((a-.308)/.305,(y+.484)/.197));
        c=mix(c,cream,.373*smooth(.574,1.142,a));
        c=mix(c,ivory,.857*front*gauss((a-.483)/.288,(y-.338)/.19));
      }
      c=mix(c,ivory,.8*front*gauss(x/.518,(y+.455)/.408));
    } else if(id==='shiba') {
      c=mix(sand,cocoa,.483*smooth(-.075,.96,y));
      const cheeks=smooth(.101,-.063,y+.329-.378*smooth(.52,1.25,u)+edge);
      c=mix(c,ivory,max(cheeks,front*ellipse(x,y+.44,.626,.39)));
      c=mix(c,ivory,front*clamp(1.43*gauss((a-.534)/.143,(y-.343)/.093)));
    } else {
      // Parted hair radiates out from the bridge into a pale champagne bib.
      const v=a-.26*y;
      const streak=.081*sin(29*v+2*y)+.058*cos(49*v+sin(4*y));
      c=mix(cream,sand,clamp(.231+.283*y+streak));
      c=mix(c,cocoa,.442*gauss((a-.498)/.302,(y+.041)/.237));
      c=mix(c,steel,.524*smooth(.136,.86,y-.78*a+streak)*smooth(.46,.085,a));
      c=mix(c,ivory,.895*front*gauss(x/.549,(y+.452)/.314));
    }
    c=mix(c,pink,(snow?.436:.297)*front*gauss((a-.82)/.181,(y+.339)/.111));
    return mul(c,1-.066*smooth(-.489,-1.015,y));
  }
  const mantle=(p)=>{
    if(tri) {
      const {x,y,z}=p;
      const spot=max(ellipse(x+.457,y+.47,.5,.404),ellipse(x-.341,y-.49,.51,.531));
      const orange=max(ellipse(x+.26,y-.423,.55,.61),ellipse(x-.57,y+.499,.613,.503));
      return mix(mix(ivory,sand,orange),seal,spot*smooth(.73,.02,z));
    }
    if(tux||border)return mix(seal,cocoa,smooth(-.812,.635,p.z));
    if(id==='yorkie')return mix(steel,rgb(0x858994),.311+.24*sin(p.x*34+p.z*4));
    if(id==='devon')return mix(cocoa,seal,.431*smooth(.412,-.716,p.z));
    if(doll)return mix(cream,sand,.527*smooth(.421,-.822,p.z));
    return mix(cream,sand,(snow?.487:.96)*smooth(.747,-.322,p.z));
  };
  return {
    face,
    neck(p) { return mix(mantle(p),id==='yorkie'?cream:ivory,smooth(-.448,.177,p.z)); },
    torso(p,bib) {
      const white=smooth(.151,.47,p.z-.12*p.y+dapple(p.x,p.y,p.z));
      return mix(mantle(p),id==='yorkie'?cream:ivory,max(white,bib));
    },
    leg(t,a,front,s) {
      if(doll)return mix(cream,mix(cocoa,seal,.477),smooth(.238,.783,t+.019*cos(a)));
      if(id==='devon')return mix(cocoa,ivory,smooth(.239,.512,t+.035*sin(a)));
      if(id==='yorkie')return mix(sand,ivory,.561+.35*smooth(.249,.675,t)+.076*sin(a*6));
      const base=border||tux?seal:tri?(s>0?sand:ivory):snow?cream:doll?cocoa:sand;
      return mix(base,id==='yorkie'?cream:ivory,smooth(.455,.671,t+.06*cos(a)+.09*(front?1:0)));
    },
    paw(p) {if(doll)return mix(cocoa,seal,.492+.244*smooth(.12,-.071,p.y));return mix(cream,ivory,.821+.158*smooth(.23,0,p.y));},
    tail(t,a) {
      if(tri)return mix(mix(sand,seal,smooth(.56,.62,t)),ivory,smooth(.872,.93,t));
      if(tux||border)return mix(seal,ivory,border?smooth(.655,.721,t):0);
      if(doll)return mix(cocoa,seal,.25+.478*smooth(.138,.791,t));
      if(id==='devon')return mix(seal,cocoa,.468+.337*sin(t*21));
      if(id==='yorkie')return mix(steel,sand,smooth(.74,.921,t));
      return mix(snow?cream:sand,ivory,.622*smooth(-.762,.93,cos(a))+.322*t);
    }
  };
}

export function buildFriend(breed,density,outfit,geometry) {
  const dog=catalog.byId[breed].species==='dog';
  return createCompanion({...shapes[breed],breed,pattern:coat,dog,density,outfit,geometry});
}
