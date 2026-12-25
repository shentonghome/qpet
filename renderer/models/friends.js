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
    head:[.992,1.005,1.032,2.388],shape:[2.201,.041,.026,1.021,1.047],
    ear:[.934,1.024,.734,.239,1.04,.035],eye:[.496,-.053,.306,.278,.012,.05],
    coat:['fff5de','fffcf6','ffbe64','996549','332d38','ffb19a'],
    fur:[2.18,1.36,.92,.19,.078],iris:[0x38433d,0x8da883,0xf2e8ab],
    nose:[0xe48673,0xffbea6],build:[1.034,1.111,1.047,.994,.972]
  },
  tuxedo:{
    head:[.991,1.013,1.034,2.394],shape:[2.187,.038,.017,1.03,.989],
    ear:[1,1.036,.741,.241,1.014,.02],eye:[.48,-.016,.291,.286,.017,.082],
    coat:['e4e6f4','fff9f1','615d69','262329','111016','fba598'],
    fur:[2.03,1.14,.939,.19,.091],iris:[0x583011,0xe29a32,0xffe695],
    leftIris:[0x234876,0x69bfeb,0xbafbff],nose:[0x53313b,0xce7179],
    build:[1.048,1.125,1.062,1.01,.89]
  },
  ragdoll:{
    // Seal bicolour. The blaze widens into the white cheeks and bib.
    head:[1.037,1.014,1.079,2.412],shape:[2.205,.013,.041,1.037,1.043],
    ear:[1.056,.948,.791,.384,1.08,.045],eye:[.502,-.034,.32,.30,.014,.047],
    earShape:[.452,3.75,.982],mane:'silk',
    coat:['ede8e2','fcfaf6','b3a39b','865b49','442d2b','ecaeae'],
    fur:[2.37,1.864,.875,.169,.072],iris:[0x102e60,0x247adb,0x8fe9ff],nose:rose,
    build:[1.175,1.175,1.036,1.091,1.53]
  },
  devon:{
    head:[.911,.906,.963,2.473],shape:[1.963,.023,.093,1.024,1.002],
    ear:[1.192,1.315,.701,.235,1.082,.016],eye:[.44,-.064,.274,.282,.001,.021],
    earShape:[.387,2.91,1.11],
    coat:['eae3de','fcf6ef','433d42','393336','1d1c21','fc9785'],
    fur:[2.248,1.337,1.021,.206,.098],iris:[0x43282a,0x8f5538,0xeeb782],nose:[0xc87575,0xffc6b2],
    build:[.914,1.042,1.04,.997,.799]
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
      // Honey hood, a narrow, broken tabby part and a tall white blaze.
      const crest=x-.103+.13*y+.61*edge;
      const part=smooth(.58,.806,y-.13*x)*smooth(.43,.12,abs(crest));
      const stripes=.5+.5*cos(44*crest+2.2*sin(y*7));
      const hood=mix(sand,apricot,.16+.39*smooth(.16,.97,y));
      c=mix(hood,mix(cocoa,seal,stripes),part*(.43+.54*stripes));
      const cheek=y+.149-.12*(u-.47)+edge;
      const flick=smooth(.634,.78,u)*(1-smooth(.976,1.12,u));
      c=mix(c,cocoa,flick*max(gauss(cheek/.047,0),.89*gauss((cheek+.181)/.055,0))*.57);
      c=mix(c,ivory,.52*gauss((u-.51)/.26,(y-.22)/.123));
      const width=.112+.107*smooth(.84,.12,y)+.47*smooth(.04,-.385,y);
      const blaze=smooth(width+.037,width-.024,abs(x+.017*sin(7*y)+edge))*smooth(.887,.628,y);
      const white=smooth(-.111,-.229,y+.232*(u-.476)+.79*edge);
      c=mix(c,ivory,max(max(blaze,white)*front,smooth(-.42,-.68,y)));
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
      const point=hypot((u-.498)/.557,(y+.013)/.658);
      const mask=mix(cocoa,seal,.19+.81*smooth(1.02,.46,point));
      const width=.063+.27*smooth(.612,-.24,y)+.26*smooth(-.157,-.492,y);
      const bridge=smooth(width+.052,width-.041,abs(x+.46*edge))*smooth(.694,.46,y);
      const cheek=smooth(-.264,-.508,y+.091*cos(5.85*a)+edge);
      c=mix(cream,sand,.53*smooth(.486,-.675,z));
      c=mix(c,mask,front*max(smooth(1.28,.793,point),.62*gauss(u/.459,(y-.24)/.62)));
      c=mix(c,ivory,max(bridge,cheek)*front);
    } else if(id==='devon') {
      // A continuous blaze from the crown to the nose, pinched between
      // the two dark eye patches. The white cheek feathers flare below it.
      const width=.151+.173*smooth(.064,.89,y)+.273*smooth(-.131,-.391,y);
      const blaze=smooth(width+.032,width-.022,abs(x+.023*sin(6*y)+.58*edge));
      const cheek=smooth(-.234,-.34,y+.097*(a-.6)+.69*edge);
      const eyes=smooth(.98,1.19,hypot((a-.44)/.296,(y+.064)/.29));
      const white=max(blaze*smooth(-.235,.1,z),cheek*smooth(-.57,.3,z))*eyes;
      c=mix(seal,cocoa,(.206+.398*smooth(.048,.924,y)+.104*edge)*(.102+.898*eyes));
      c=mix(c,ivory,max(white,smooth(-.718,-.967,y)));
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
      const edge=dapple(x,y,z);
      const freckle=max(ellipse(x+.73,y+.21+edge,.51,.29),ellipse(x-.38+edge,y-.34,.53,.39));
      const ginger=smooth(.33,-.03,z+.08*y+edge);
      return mix(mix(ivory,mix(sand,apricot,.43),ginger),seal,freckle*smooth(.24,-.076,z));
    }
    if(tux||border)return mix(seal,cocoa,smooth(-.812,.635,p.z));
    if(id==='yorkie')return mix(steel,rgb(0x858994),.311+.24*sin(p.x*34+p.z*4));
    if(id==='devon')return mix(seal,cocoa,.18+.26*smooth(-.731,.418,p.z));
    if(doll)return mix(cream,sand,.527*smooth(.421,-.822,p.z));
    return mix(cream,sand,(snow?.487:.96)*smooth(.747,-.322,p.z));
  };
  return {
    face,
    neck(p) {
      if(id==='devon')return mix(mantle(p),cream,smooth(-.188,.276,p.z-.142*abs(p.x)));
      if(tux)return mix(mantle(p),ivory,smooth(-.41,.17,p.z+.25*p.y));
      return mix(mantle(p),id==='yorkie'?cream:ivory,smooth(-.448,.177,p.z));
    },
    torso(p,bib) {
      if(tux||id==='devon'){
        // Carry the bib across the upper pole of the torso. During a nod
        // the ribcage, throat and bib overlap at the front of the neck.
        const shoulder=smooth(.591,.82,p.y)*smooth(-.354,-.089,p.z);
        const belly=smooth(.274,.531,p.z-.1*p.y+dapple(p.x,p.y,p.z));
        return mix(mantle(p),ivory,max(shoulder,belly,bib));
      }
      const white=smooth(.151,.47,p.z-.12*p.y+dapple(p.x,p.y,p.z));
      return mix(mantle(p),id==='yorkie'?cream:ivory,max(white,bib));
    },
    leg(t,a,front,s) {
      if(tri)return mix(front?cream:sand,ivory,smooth(.02,front?.24:.59,t));
      if(doll)return mix(cream,ivory,front?.961:smooth(.09,.58,t));
      if(tux&&front) {
        // Let the white bib flow into the front socks. A small, asymmetric
        // black patch continues from the outside of one shoulder.
        const cap=(s>0?.137:.093)-.038*cos(a)+.021*sin(a*3);
        return mix(mix(seal,cocoa,.43),ivory,smooth(cap-.137,cap+.119,t));
      }
      if(id==='devon'){
        if(front&&s>0)return mix(cream,ivory,.79+.17*t);
        return mix(mix(seal,cocoa,.29),ivory,smooth(.755,.838,t+.032*sin(a)));
      }
      if(id==='yorkie')return mix(sand,ivory,.561+.35*smooth(.249,.675,t)+.076*sin(a*6));
      const base=border||tux?seal:snow?cream:sand;
      return mix(base,id==='yorkie'?cream:ivory,smooth(.455,.671,t+.06*cos(a)+.09*(front?1:0)));
    },
    paw(p) {return mix(cream,ivory,.821+.158*smooth(.23,0,p.y));},
    tail(t,a) {
      if(tri){
        const rings=smooth(-.44,.44,cos(33*t+.43*sin(a*2+6*t)));
        return mix(mix(sand,cream,.38+.49*t),seal,max(smooth(.769,.824,t),rings*smooth(.14,.47,t)));
      }
      if(tux||border)return mix(seal,ivory,border?smooth(.655,.721,t):0);
      if(doll)return mix(cocoa,seal,.25+.478*smooth(.138,.791,t));
      if(id==='devon')return mix(seal,cocoa,.377-.246*smooth(.19,.952,t));
      if(id==='yorkie')return mix(steel,sand,smooth(.74,.921,t));
      return mix(snow?cream:sand,ivory,.622*smooth(-.762,.93,cos(a))+.322*t);
    }
  };
}

export function buildFriend(breed,density,outfit,geometry) {
  const dog=catalog.byId[breed].species==='dog';
  return createCompanion({...shapes[breed],breed,pattern:coat,dog,density,outfit,geometry});
}
