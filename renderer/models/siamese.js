// 图图 · 奶油可可色重点色暹罗。沿用 QPet 暹罗的眼、耳、口鼻和关节系统。
import { createCompanion } from './companion.js';
import { smooth, clamp, gauss } from '../math.js';
const { abs, sin, cos, hypot }=Math;
function pattern({cream,ivory,sand,cocoa,seal,pink,mix,mul,rgb,S}){
  const [eyeX,eyeY]=S.eye;
  const caramel=rgb(0xd79971),mocha=rgb(0x895748),biscuit=rgb(0xedb78f);
  const blush=rgb(0xff9080),puff=rgb(0xffdeb8),brow=rgb(0xffe6bc);
  // Use one warm undercoat across the back of the head, neck and shoulders.
  const nape=rgb(0xe6c59e), saddle=rgb(0xc59776);
  function face(x,y,z){
    const a=abs(x), front=smooth(-.03,.68,z);
    const fx=a+.009*sin(x*9+y*14)+.006*cos(y*35-7*x);
    let c=mix(cream,sand,clamp(.021+.128*y+.383*gauss((a-.827)/.356,(y-.717)/.265)+.32*smooth(.447,-.88,z)));
    c=mix(c,ivory,.63*smooth(-.37,-.931,y));
    const down=smooth(.856,-.456,y);
    const rear=smooth(-.045,-.81+.329*down,z);
    c=mix(c,mix(cream,nape,.774+.226*down),rear);
    // One soft heart-shaped point, with the two warm outer sweeps of Tutu's mask.
    const mask=hypot(fx/.974,(y+.181)/.866)+.131*gauss(fx/.33,(y-.545)/.37)
      -.074*gauss((fx-.525)/.338,(y-.241)/.352);
    c=mix(c,caramel, .97*front*smooth(1.237,.783,mask));
    c=mix(c,mocha, front*smooth(1.075,.612,mask));
    c=mix(c,seal,.81*front*smooth(.921,.466,mask));
    c=mix(c,rgb(0x472d35),.782*front*gauss((a-eyeX)/.421,(y-eyeY)/.367));
    const browline=.473-.56*(fx-.52)**2+.067*(fx-.52);
    c=mix(c,brow,.435*front*gauss((fx-.516)/.293,(y-browline)/.134));
    // A warm, narrow blaze blends into the point above the nose.
    const h=.18+.082*smooth(.723,-.115,y);
    const taper=gauss(fx/h,(y-.267)/.425);
    c=mix(c,mocha,front*taper*.916);
    c=mix(c,rgb(0x4b2f36),front*gauss(fx/.187,(y-.163)/.511)*.922);
    c=mix(c,rgb(0x472c31),.812*front*gauss(fx/.176,(y+.131)/.218));
    // Rounded cream whisker pads and peach cheeks, with a softer pale chin.
    c=mix(c,blush,.765*front*gauss((fx-.812)/.183,(y+.351)/.116));
    c=mix(c,rgb(0xffb38d),.34*front*gauss((a-.848)/.223,(y+.38)/.07));
    c=mix(c,biscuit,.668*front*gauss(x/.386,(y+.507)/.27));
    c=mix(c,puff,.805*front*gauss((a-.151)/.212,(y+.431)/.144));
    c=mix(c,rgb(0xffdebb),.407*front*gauss(x/.238,(y+.61)/.133));
    c=mix(c,rgb(0x60353e),.76*front*gauss(x/.121,(y+.273)/.073));
    c=mix(c,biscuit,.362*front*smooth(-.622,-.941,y));
    return mul(c,1-.083*smooth(-.729,-1.044,y)-.11*gauss((a-.838)/.285,(y-.743)/.172));
  }
  return {face,
    neck(p,base,ruff=false){
      const back=smooth(-.035,-.666,p.z);
      const tone=ruff?mix(nape,saddle,.637):mix(nape,saddle,.117);
      return mix(base,tone,back);
    },
    torso(p,bib){
      const toBack=smooth(.37,-.847,p.z+.27*p.y);
      const biscuit=mix(sand,rgb(0xb88156),.825*toBack);
      const base=mix(biscuit,ivory,clamp(.414+.298*smooth(-.314,.687,p.y)+.258*bib+.138*p.z));
      const shoulder=smooth(-.78,.307,p.y);
      return mix(base,mix(saddle,nape,.551+.449*shoulder),smooth(-.03,-.674,p.z)*(.245+.562*shoulder));
    },
    leg(t,a,front){
      const start=mix(cream,ivory,.44), sock=mix(cocoa,seal,.418);
      if(!front)return mix(start,sock,smooth(.238,.668,t+.016*sin(4*a)));
      // The light underside continues down the forearm before the warmer
      // seal points deepen at the wrist. Avoid a straight cuff at the elbow.
      const q=t+.043*sin(3*a+.53)+.036*cos(a)+.016*sin(7*a+8*t);
      return mix(mix(start,mix(saddle,mocha,.36),smooth(.063,.62,q)),sock,smooth(.376,.855,q));
    },
    paw(p){return mix(seal,cocoa,.86*smooth(-.18,.17,p.y))},
    tail(t){return mix(rgb(0x8b5b49),mix(cocoa,seal,.72),smooth(0,.888,t))}
  };
}
export function build(density,outfit,geometry){
  return createCompanion({geometry,outfit,density,
    breed:'siamese',pattern,
    head:[.979,.993,.999,2.37],
    shape:[2.195,.044,.021,1.038,1.045],
    ear:[1.079,1.102,.742,.383,1.042,.028],
    eye:[.501,-.041,.311,.296,.031,.06],
    coat:['ffecd0','fff5e5','e6bc97','7b4b3d','4e3336','ffac99'],
    fur:[2.326,1.313,.814,.233,.081],
    iris:[0x172c54,0x3494d7,0x7ee3ff],
    nose:[0x462a34,0x965a5d],
    build:[1.112,1.112,1,1.031,.925]
  });
}