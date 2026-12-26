import {createCompanion} from './companion.js';
import {catalog} from '../catalog.js';
import {smooth,clamp,gauss} from '../math.js';

const {sin,cos,abs,max,hypot}=Math;
const honey=[0x5f311e,0xc58a3b,0xffe787],hazel=[0x34242a,0x8b5032,0xf8bb66];
const darkNose=[0x2b202c,0x675155];
// Relative to the shared paw, eye and ear pivots. The two long coats have
// a close muzzle and long guard hairs at the chest, nape and haunches.
const shapes={
  calico:{
    head:[.992,1.005,1.032,2.388],shape:[2.201,.041,.026,1.021,1.047],
    ear:[.934,1.024,.734,.239,1.04,.035],eye:[.496,-.053,.306,.278,.012,.05],
    coat:['fff0d1','fffdf8','ffd285','ac7549','38313a','ffbaa2'],
    fur:[2.18,1.42,.918,.158,.076],iris:[0x525035,0xa0ab6c,0xf6e3a7],
    nose:[0xd87358,0xffad8d],build:[1.034,1.111,1.047,.994,.972]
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
    // Lynx bicolour, with a white blaze, silver guard hairs and blue eyes.
    head:[1.037,1.014,1.079,2.412],shape:[2.205,.013,.041,1.037,1.043],
    ear:[1.061,.953,.792,.449,1.061,.041],eye:[.502,-.034,.32,.30,.014,.047],
    earShape:[.452,3.15,.966],mane:'silk',
    coat:['f0e7da','fcfaf7','b9b0a9','827670','464043','e2c1bb'],
    fur:[2.37,1.912,.875,.166,.088],iris:[0x385775,0x92c5dd,0xd5f7ff],nose:[0xce8484,0xffbeb8],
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
      // A honey cap wraps behind both ears. A single smoky patch on the
      // far side of the right ear fades to caramel as it meets the blaze.
      const temple=x-.518-.092*y+.066*sin(8*z)+1.72*edge;
      const ink=hypot(temple/.457,(z+.417+.188*x)/.587,(y-.724)/.569);
      const ginger=mix(sand,apricot,.086+.29*smooth(.13,-.55,z)+.114*smooth(.52,.97,y));
      c=mix(ginger,cocoa,.72*smooth(1.416,.72,ink));
      c=mix(c,seal,smooth(1.063,.631,ink+.7*edge)*.915);
      const light=gauss((a-.568)/.359,(y-.218)/.141);
      c=mix(c,cream,front*(.68*light+.09*gauss((a-.55)/.59,(y+.1)/.46)));
      const outside=smooth(.655,.893,u)*smooth(.025,.55,z);
      const cheek=y+.091+.149*(a-.755)+.45*edge;
      c=mix(c,cocoa,outside*max(.53*gauss(cheek/.049,0),.31*gauss((cheek+.143)/.051,0)));
      // Asymmetric cheek freckle and white whisker pads. Restrict the
      // details to the face so they don't print through onto the nape.
      const smudge=hypot((x+1.196)/.215,(y+.207+edge)/.138,(z-.29-.251*y)/.173);
      c=mix(c,seal,.846*smooth(1.328,.45,smudge));
      const peak=.956-.097*sin(8*x+.629)+edge+.025*cos(41*x);
      const width=.212+.076*smooth(.773,.01,y)+.387*smooth(.136,-.295,y);
      const bridge=abs(x+.034+.035*sin(4.52*y)+.676*edge)+.082*smooth(.45,.925,y);
      const blaze=smooth(width+.063,width-.05,bridge)*smooth(peak+.028,peak-.125,y);
      const white=smooth(-.074,-.28,y+.36*(a-.529)+1.42*edge);
      c=mix(c,ivory,max(max(blaze,white)*front,smooth(-.464,-.71,y+.078*z+.64*edge)));
      // Her "pretty_pose" turns this cheek toward the viewer.
      const spot=hypot((x-.822)/.043,(y+.309)/.039);
      c=mix(c,seal,.775*front*smooth(1.246,.524,spot));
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
      // Broad silver roots join the ears. The darker points run diagonally
      // from the temples into the inner eye corners, with a pale brow above.
      const cap=smooth(-.691,.934,y+.074*x+.79*edge);
      c=mix(cream,sand,.22+.597*cap);
      const root=gauss((a-.799)/.473,(y-.479+.75*edge)/.342);
      c=mix(c,cocoa,.619*root+.175*smooth(.19,-.78,z));
      const brow=y-.132-.188*(u-.41);
      const band=smooth(-.41,.272,y+.047*x)*smooth(1.271,.602,u)*smooth(.926,.323,y);
      const temple=.78*gauss((u-.642)/.463,(y-.34)/.515);
      c=mix(c,cocoa,front*max(.89*band,temple));
      const arch=u-.211-.362*smooth(.168,.978,y)+.008*sin(13*y);
      const dark=.742*gauss(arch/.108,(y-.432)/.326);
      const fork=.594*gauss((u-.093-.063*y)/.069,(y-.503)/.349);
      const line=.524*gauss((u-.677-.4*brow)/.341,(brow-.091)/.071);
      c=mix(c,seal,front*max(dark,fork,line));
      const browLight=gauss((u-.613)/.298,(y-.345-.031*sin(8.96*u+2)+edge)/.095);
      c=mix(c,cream,.556*front*browLight);
      const liner=y+.107+.18*(u-.737)+edge;
      const cheekMark=.72*gauss(liner/.086,(u-.903)/.291)+.41*gauss((liner+.161)/.062,(u-.784)/.253);
      c=mix(c,cocoa,front*cheekMark);
      c=mix(c,seal,.597*front*gauss((a-.481)/.336,(y+.021)/.234));
      const ridge=y+.047*sin(8*x)+edge;
      const width=.139+.099*smooth(.637,.19,ridge)+.377*smooth(.088,-.283,ridge);
      const bridge=smooth(width+.051,width-.041,abs(x-.014+.79*edge))*smooth(.736,.504,ridge+.39*a);
      const white=smooth(-.126,-.396,y+.215*(a-.55)+1.49*edge);
      c=mix(c,ivory,max(front*max(bridge,white),smooth(-.235,-.779,y+.192*edge)));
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
      const shoulder=ellipse(x+.812+.145*y+1.31*edge,y+.193+.116*x-.069*sin(9*z),.182,.365);
      const saddle=ellipse(x-.323+.192*y+1.33*edge,y-.045+1.46*edge,.396,.361);
      const ginger=smooth(.246,-.158,z+.152*y+.18*cos(x*3.52)+edge);
      const white=smooth(-.721,-.94,y+.186*x+edge);
      const spot=max(shoulder,saddle*smooth(.11,-.322,z));
      return mix(mix(ivory,mix(sand,apricot,.348),ginger*(1-white)),seal,spot*smooth(.347,.036,z));
    }
    if(tux||border)return mix(seal,cocoa,smooth(-.812,.635,p.z));
    if(id==='yorkie')return mix(steel,rgb(0x858994),.311+.24*sin(p.x*34+p.z*4));
    if(id==='devon')return mix(seal,cocoa,.18+.26*smooth(-.731,.418,p.z));
    if(doll){
      const {x,y,z}=p;
      const edge=dapple(x,y,z);
      const cape=smooth(.285,-.641,z+.13*y+.075*x+edge);
      const haze=gauss((abs(x)-.643)/.465,(y+.197+edge)/.747);
      const silver=mix(cream,sand,.864*cape);
      return mix(silver,cocoa,clamp(.15*cape+.842*haze*smooth(.29,-.386,z)));
    }
    return mix(cream,sand,(snow?.487:.96)*smooth(.747,-.322,p.z));
  };
  return {
    face,
    neck(p) {
      if(tri)return mix(mix(sand,apricot,.33),ivory,smooth(-.817,-.133,p.z-.07*p.x+.11*p.y));
      if(doll){
        const ruff=smooth(-.823,.054,p.z+.14*p.y);
        const silver=smooth(.16,.843,abs(p.x))*(.221+.095*sin(18*p.x+10*p.y));
        return mix(mantle(p),mix(ivory,sand,silver),ruff);
      }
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
      if(tri){
        const sock=mix(front?cream:sand,ivory,smooth(.02,front?.24:.59,t));
        return front&&s<0?mix(sock,sand,.509*gauss((t-.75)/.058,(cos(a)-.89)/.27)):sock;
      }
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
        const rings=smooth(-.788,.848,cos(29*t+.53*sin(a*2+6*t)));
        const base=mix(sand,cream,.398+.414*t);
        return mix(base,seal,max(smooth(.763,.867,t),rings*(.412+.479*smooth(.271,.73,t))));
      }
      if(tux||border)return mix(seal,ivory,border?smooth(.655,.721,t):0);
      if(doll){
        const rings=.121*cos(29*t+.512*sin(a*2+4*t));
        return mix(sand,seal,.284+.504*smooth(.013,.79,t)+rings);
      }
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
