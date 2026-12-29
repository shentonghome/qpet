import { group, bead, stem, glow, star } from './miniatures.js';
import * as T from './three.js';
import { personal, keepsake } from './keepsakes.js';
import {namedGuest} from './guestNames.js';
import {tales,makeTale,invitedTale} from './tales.js';
import { doveVisit } from './windowWatch.js';
import { flightAt } from './flight.js';
import { TAU, smooth, clamp } from './math.js';

const { sin, cos, PI } = Math;

function butterfly(g) {
  const wings = [];
  for (const side of [-1, 1]) {
    const w = group(g);
    wings.push({ side, w });
    for (const upper of [true, false]) {
      const lobe = group(w, (upper ? 0.50 : 0.39) * side, upper ? 0.31 : -0.32);
      lobe.rotation.z = (upper ? -0.72 : 0.78) * side;
      const rx = upper ? 0.43 : 0.33, ry = upper ? 0.68 : 0.45;
      bead(lobe, 0x6a363d, 0, 0, 0, rx, ry, 0.092);
      bead(lobe, upper ? [0xde4360,0xffbc4a] : [0xbb244c,0xff7d6f], -0.02 * side, -0.035, 0.05, rx * 0.87, ry * 0.86, 0.071);
      bead(lobe, 0xffedac, 0.07 * side, upper ? 0.24 : -0.15, 0.108, 0.105, 0.136, 0.032);
      if (upper) {
        bead(lobe, 0xffefce, -0.084 * side, 0.38, 0.098, 0.055);
        bead(lobe, 0xffdb94, 0.22 * side, -0.018, 0.127, 0.061);
      }
    }
    stem(g, 0x513336, [[0,0.31],[side * 0.1,0.74],[side * 0.29,0.91]], 0.032);
    bead(g, 0x553337, side * 0.29, 0.91, 0, 0.065);
  }
  bead(g, 0x5d3032, 0, -0.029, 0.111, 0.113, 0.51, 0.114);
  bead(g, 0x402939, 0, 0.374, 0.14, 0.138);
  return (t) => {
    for (const {w, side} of wings) w.rotation.y = side * (0.23 + 0.98 * sin(t * 24));
    g.rotation.z = -0.35 + 0.45 * cos(4.3 * t);
    g.rotation.y = 0.34 * cos(3.1 * t);
  };
}
function bird(g) {
  const wings = [];
  for (const side of [-1, 1]) {
    const w = group(g, -0.085, 0.11, 0.3 * side);
    wings.push({w, side});
    for (let i = 0; i < 3; i++) {
      const feather = bead(w, [0x214a6b, 0x69b5ce], -0.12 - i * 0.17, 0.51 - i * 0.11, 0, 0.21, 0.622, 0.111);
      feather.rotation.z = 0.26 + 0.33 * i;
    }
  }
  bead(g, 0x23506b, -0.81, -0.08, 0, 0.61, 0.137, 0.182).rotation.z = -0.13;
  bead(g, [0x164869,0x58b7c6], 0, 0, 0, 0.758, 0.59, 0.48);
  bead(g, [0xe99c58,0xffdf9c], 0.12, -0.202, 0.1, 0.56, 0.415, 0.45);
  bead(g, [0x225176,0x75cee0], 0.48, 0.221, 0.03, 0.489, 0.476, 0.442);
  bead(g, 0xffebbf, 0.587, 0.093, 0.276, 0.269, 0.191, 0.187);
  bead(g, 0xe08022, 0.98, 0.166, 0.06, 0.244, 0.112, 0.13);
  bead(g, 0x1c202f, 0.648, 0.296, 0.446, 0.122);
  bead(g, 0xffffff, 0.68, 0.331, 0.547, 0.041);
  return t => {
    const phase = t * 15;
    for (const {w, side} of wings) w.rotation.x = side * (1.28 - sin(phase) * 1.107);
    g.rotation.z = sin(phase - 0.7) * 0.115;
  };
}
function ladybug(g) {
  const legs = [];
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const foot = group(g, (i - 1) * 0.39, -0.2, 0.21 * side);
    stem(foot, 0x362230, [[0,0],[-0.13,-0.19,side * 0.31],[0.007,-0.4,side * 0.41]],0.047);
    legs.push(foot);
  }
  bead(g, 0x251e29, 0.561, -0.047, 0, 0.415);
  bead(g, 0x392535, -0.092, 0.01, 0, 0.768, 0.563, 0.744);
  for (const side of [-1,1]) {
    bead(g, [0xa91738,0xff5333], -0.132, 0.116, 0.343 * side, 0.72, 0.589, 0.451);
    for (const [x,y,z] of [[-0.46,0.37,0.69],[-0.04,0.15,0.78],[0.14,0.54,0.58]])
      bead(g,0x2b202b,x,y,z*side,0.126);
    stem(g, 0x291f29,[[0.69,0.16,side * 0.117],[0.91,0.45,side * 0.232],[1.06,0.46,side * 0.352]],0.032);
    bead(g,0x32202d,1.06,0.46,side*0.352,0.072);
    bead(g,0xfaf2da,0.843,0.087,0.274*side,0.119);
    bead(g,0x30222c,0.895,0.095,0.339*side,0.065);
  }
  return t => {
    for (const [i,leg] of legs.entries()) leg.rotation.z = 0.58 * sin(t * 19 + i * PI);
    g.rotation.x = 0.53 + 0.042 * sin(t * 9);
    g.rotation.z = 0.075 * sin(t * 12);
  };
}
export function saucer(g) {
  const windows = [];
  bead(g,[0x6145b0,0xd3bcff],0,-0.04,0,1.106,0.313,0.907);
  bead(g,0x82d9ca,0,0.199,0,0.612,0.618,0.58);
  bead(g,0x75ad61,0,0.388,0.315,0.311,0.318,0.302);
  for (const s of [-1,1]) {
    bead(g,0x1d3042,s*0.133,0.423,0.578,0.075,0.11,0.066).rotation.z=0.34*s;
    stem(g,0x89ac52,[[0,0.562,0.21],[0.141*s,0.76,0.2],[0.2*s,0.877,0.143]],0.028);
    bead(g,0xffd864,s*0.2,0.88,0.155,0.086);
  }
  bead(g,0xefffff,-0.334,0.548,0.405,0.052,0.14,0.056).rotation.z=-0.55;
  for (let i=0; i<6; i++) {
    const theta=(i-2.5)*0.43;
    windows.push(bead(g,0xffde6b,1.06*sin(theta),-0.026,0.903*cos(theta),0.084));
  }
  const base=bead(g,[0x146585,0x9d93fc],0,-.204,0,.72,.19,.79);
  base.renderOrder=-1;
  bead(g,0xa9ffe6,0,-.342,.12,.351,.076,.42);
  return t => {
    const a=t*4;
    g.rotation.z=.077*sin(a)+.18*smooth(1.38,.41,t)-.315*smooth(4,4.57,t);
    g.rotation.x=.126;
    for (const [j,m] of windows.entries()) m.scale.setScalar(.065+.052*(sin(j+a*2)+1)*.5);
  };
}

function abduction(layer,direction) {
  const ship=group(layer), tick=saucer(group(ship));
  const shaft=group(layer);
  const cone=glow(shaft,0x7fffe8,0,0,-.27,2.27,2.51,.368,true);
  const halo=glow(shaft,0x9affef,0,0,-.09,1.61,.233,.59);
  const dust=Array.from({length:11},(_,i)=>star(shaft,0,0,.034,i%3?0x76eac7:0xffd057));
  return {
    duration:8.2,
    update(t,aspect=1) {
      const f=flightAt(t);
      if (!f) return {x:0,y:0};
      const tall=Math.min(.694,Math.max(0,1/aspect-1));
      const size=.292+.138*tall;
      const x=direction*(-1.26*(1-smooth(0,1.37,t))+.039*sin(t*3)+1.89*smooth(3.86,4.97,t));
      const y=.637+.703*tall+.021*sin(4.71*t)+.59*smooth(4.18,4.86,t);
      ship.position.set(x,y,0);
      ship.scale.setScalar(size);
      ship.visible=t<4.86;
      tick(t);
      shaft.visible=f.beam>.001;
      if(shaft.visible) {
        const ground=-.748-.439*tall,h=y-ground;
        shaft.position.set(x,(y+ground)*.5,0);
        cone.scale.set(.64+.36*f.beam,h/1.578,1);
        cone.material.uniforms.alpha.value=cone.material.userData.level*f.beam;
        halo.position.y=-.5*h;
        halo.scale.set(f.beam,f.beam,1);
        for(const [i,s] of dust.entries()) {
          const u=(i*.643+t*.539)%1;
          const angle=i*2.40+t*2.61;
          s.position.set(cos(angle)*(.52-.411*u),h*(u-.5),-.082+.23*sin(angle));
          s.rotation.z=angle;
          s.scale.setScalar(f.beam*sin(PI*u)*(.016+.028*(i%3)/2));
        }
      }
      return {x:clamp(x,-1,1),y:clamp(-y,-1,1),flight:{...f,x,y}};
    }
  };
}

function plane(g) {
  const nose=[1.23,.096,0],crease=[-.676,-.064,0];
  function panel(a,b,c,color) {
    const mesh=new T.Mesh(new T.BufferGeometry().setFromPoints([a,b,c].map(v=>new T.Vector3(...v))),
      new T.MeshPhongMaterial({color,transparent:true,side:T.DoubleSide,depthWrite:false,shininess:2}));
    mesh.geometry.computeVertexNormals();
    g.add(mesh);
  }
  for (const s of [-1,1]) {
    const ridge=[-.91,.119,.152*s];
    panel(nose,ridge,crease,0x5981b7);
    panel(nose,[-1.04,.199,.854*s],ridge,s===1?0xfde7ae:0x99cdf9);
    stem(g,0xf08a59,[[.855,.106,.14*s],[.341,.123,.31*s],[-.229,.16,.493*s]],.033);
  }
  return t=>{
    g.rotation.set(.51+.68*sin(t*2.07),.42*cos(t*1.58),.22*cos(t*2.91)-.19);
  };
}

function plume(g) {
  stem(g,0x996f63,[[-.28,-1.09,.03],[0,.02,.03],[.28,.921,0]],.041);
  for(const s of [-1,1]) for(let i=0;i<8;i++) {
    const u=i/8, y=-.622+1.403*u;
    const w=.218*(1-u*.69)+.066*sin(u*PI);
    const barb=bead(g,[0xb35a58,0xffdbc1],.265*y+s*w*.62,y+.072,-.025,w*.567,.312-u*.137,.068);
    barb.rotation.z=-.249-s*(.632-.349*u);
  }
  return t=>g.rotation.set(.246*cos(t*1.8),.74*cos(t*2.1),.85*sin(t*2.61)-.23);
}

const definitions = {
  butterfly: [butterfly, 7.3, 0.102],
  bird: [bird, 4.7, 0.106],
  ladybug: [ladybug, 8.8, 0.096],
  plane: [plane, 5.49, .162],
  feather: [plume, 7.47, .135],
  ufo: null
};
export const sharedVisitors=Object.keys(definitions);
export const visitors=[...sharedVisitors,...Object.values(personal),'dove',...Object.keys(tales)];
export function invitedVisitor(message,breed) {
  const named=namedGuest(message);
  if(named)return named;
  const tale=invitedTale(message,breed);
  if(tale)return tale;
  if (/^(?:图图[，, ]*)?(?:我?想看|看看|看|来一?只?|请来|叫来|邀请)?(?:窗边的|小)?(?:[珠朱]颈)?斑鸠(?:来玩|吧|呀)?[！!。]?$/u.test(message.trim())) return 'dove';
  if (/^(?:我?想看|看看|看)?(?:猫电视|小?鱼缸|鱼缸里的小鱼|小?鱼)(?:吧|呀)?[！!。]?$/u.test(message.trim())) return 'goldfish';
  const gifts={金鱼:'goldfish',小金鱼:'goldfish',餐巾:'napkin',光斑:'prism',小橘子:'citrus',雪团:'snowball',树枝:'stick',花瓣:'petal',
    猜球:'cups',猜猜小球:'cups',晒暖:'beam',纸角:'page',吹泡泡:'bubble',泡泡:'bubble',两颗毛球:'flock',雪花:'crystal',枫叶:'maple',丝带:'ribbon'};
  const gift=message.trim().replace(/^(?:我?想看|看看|来一[条根片只颗团]?)/,'').replace(/[吧呀！!]$/,'');
  if(Object.hasOwn(gifts,gift))return gifts[gift];
  const noun = /^(?:我?想看|看看|来[一只个架片根]*|请来|叫来|邀请|看)?(?:小)?(蝴蝶|鸟|瓢虫|纸飞机|羽毛|飞碟|ufo)(?:来玩|吧|呀|！|!)?$/iu.exec(message.trim())?.[1];
  return noun && ({'蝴蝶':'butterfly', '鸟':'bird', '瓢虫':'ladybug', '纸飞机':'plane', '羽毛':'feather', '飞碟':'ufo', ufo:'ufo'})[noun.toLowerCase()];
}
export function makeVisitor(layer, kind, direction = 1, pounce = true) {
  if(Object.hasOwn(tales,kind))return makeTale(layer,kind,direction,pounce);
  if(kind==='dove')return doveVisit(layer,direction,pounce);
  if(Object.values(personal).includes(kind))return keepsake(layer,kind,direction);
  if(kind==='ufo') return abduction(layer,direction);
  const [builder, duration, scale] = definitions[kind];
  const mover = group(layer);
  const tick = builder(group(mover));
  return {
    duration,
    update(t) {
      const u = t / duration;
      let x = -0.823 + 1.646 * u, y = 0;
      if (kind === 'ladybug') {
        x += sin(4*PI*u)*0.091;
        y = -0.81 + sin(12*t)*0.008;
      } else if (kind === 'butterfly') {
        x += 0.118 * sin(TAU * 2.4 * u);
        y = 0.716 + 0.126 * sin(3*TAU*u) - 0.425 * Math.pow(Math.abs(x), 4);
      } else if (kind === 'bird') {
        y = 0.629 + 0.163 * sin(PI * u) + 0.028 * cos(15 * t);
      } else if(kind==='plane') {
        x=-.952+1.899*u+.133*sin(TAU*u);
        y=.61+.197*sin(2.23*TAU*u)-.576*u**3;
      } else {
        x=.432*cos(1.89*t)*(.27+.73*(1-u))+.227-.48*u;
        y=.954-1.744*u+.079*cos(3*t);
      }
      mover.position.set(x*direction,y,0);
      mover.scale.set(scale*direction,scale,scale);
      tick(t);
      return { x:x*direction, y:-y };
    }
  };
}
