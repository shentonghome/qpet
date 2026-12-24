import * as T from './three.js';
import { TAU, smooth, clamp } from './math.js';
import { group, bead, stem, star, heart, glow, mount, fade, discard } from './miniatures.js';
import { lightPoint } from './moves/companions.js';
import { makeVisitor, visitors } from './visitors.js';

// Pet-specific leaves, blossoms, afternoon light and a tint for first adoption.
const palettes = {
  siamese: [0x327e70,0x89c791,0xffa369,0xffd671,'#d9eee3'],
  british: [0x4c8094,0x99c4af,0xae95e2,0xfcd9a2,'#e4e5f5'],
  orange: [0x718636,0xb5cb5e,0xff7c3f,0xffb752,'#fae1ba'],
  american:[0x328779,0x8cd6c2,0xff7976,0xffcf64,'#d7eee9'],
  husky: [0x397ca1,0x9dc4de,0xfef4ff,0x9bcfff,'#d4e8fa'],
  golden: [0x799143,0xc6cc63,0xffc034,0xffc66e,'#ffebbb']
};
export const welcomeTint = breed => palettes[breed][4];
const {sin,cos,PI} = Math;
const calm = new Set(['idle','daze','loaf','stand','sit','lie','look','chin_rest','listen']);
const moments = {
  dance: 'stage', nuzzle: 'love', nose_touch:'love', rub:'love',
  slow_blink:'love', gaze:'love', pet:'love', welcome_wag:'grove',
  wave:'grove', invite:'grove', hop:'spark', flex_paw:'spark',
  highfive:'spark', giggle:'spark', play_bow:'spark', peekaboo:'spark',
  sleep:'moon'
};

function crescent(layer, x, y, size) {
  const s = new T.Shape();
  s.moveTo(0.46,0.83);
  s.bezierCurveTo(-0.68,1.35,-1.58,-0.25,-0.55,-0.89);
  s.bezierCurveTo(0.06,-1.33,0.86,-0.94,0.94,-0.28);
  s.bezierCurveTo(-0.13,-0.68,-0.48,0.57,0.46,0.83);
  const mesh = new T.Mesh(new T.ExtrudeGeometry(s,{
    depth:0.24,bevelSize:0.068,bevelThickness:0.083,bevelSegments:4,curveSegments:24
  }), new T.MeshPhongMaterial({color:0xffcf57,emissive:0x653a0e,transparent:true,depthWrite:false,toneMapped:false}));
  mesh.position.set(x,y,0);
  mesh.scale.setScalar(size);
  layer.add(mesh);
  glow(layer,0xffdc90,x,y,-0.07,0.62,0.62,0.37);
  return mesh;
}
function lights(layer, locations) {
  const dots = locations.map(([x,y,r],i) => {
    const m = group(layer,x,y,0.045);
    star(m,0,0,r,i%2 ? 0xf69c2a : 0xffbf38);
    return m;
  });
  return t => dots.forEach((dot,i) => {
    const phase = t*2.68 + 2.17*i;
    dot.position.y = locations[i][1] + 0.027 * sin(phase);
    dot.rotation.z = 0.23 * sin(phase*0.67);
    dot.scale.setScalar(0.836 + 0.172 * cos(phase));
  });
}
function sparkle(layer) {
  return lights(layer,[[-0.72,0.48,0.104],[-0.831,0.233,0.048],[0.761,0.321,0.081],[0.55,0.603,0.052]]);
}
function hearts(layer) {
  const items = [-1,1,-1,1].map((side,i) => {
    const p = group(layer);
    heart(p, i%3===0 ? 0.105 : 0.079);
    return {p,side};
  });
  const glint = lights(layer,[[0.72,0.59,0.048],[-0.81,0.31,0.037]]);
  return t => {
    glint(t);
    items.forEach(({p,side},i) => {
      const u = clamp((t - (i%2) * 0.34 - (i>1 ? 0.9 : 0))/2.31);
      p.position.set(side*(0.66+0.12*sin(i+u*3)),0.022+0.759*u-0.13*(i%2),0);
      p.scale.setScalar(smooth(0,0.18,u) * smooth(1,0.716,u));
      p.rotation.set(-0.19,-0.37 * side * cos(u*4),0.26*side*cos(u*6));
    });
  };
}
function night(layer) {
  const moon = crescent(layer,-0.514,0.521,0.144);
  const glint = lights(layer,[[-0.752,0.276,0.068],[-0.211,0.646,0.043],[0.637,0.422,0.076]]);
  return t => {
    glint(t);
    moon.rotation.z = -0.12 + 0.093*sin(t*1.52);
    moon.rotation.y = 0.19*cos(1.29*t);
  };
}
function dance(layer) {
  const l = glow(layer,0x51d0ce,-0.472,0.05,-0.31,1.112,1.91,0.51,true);
  const r = glow(layer,0xff927b,0.437,0.03,-0.36,1.121,1.937,0.56,true);
  glow(layer,0xffce81,0,-0.684,-0.4,1.934,0.357,0.49);
  const glint = lights(layer,[[-0.72,0.51,0.11],[-0.814,-0.13,0.051],[-0.63,-0.32,0.084],[0.731,0.23,0.094],[0.539,0.69,0.059],[0.822,-0.223,0.055]]);
  return t => {
    glint(t*1.5);
    l.rotation.z=0.37+0.41*sin(2.37*t);
    r.rotation.z=-0.38+0.38*sin(2.37*t-0.861);
  };
}
function grove(layer, breed, full) {
  const [shade,leaf,flower,sun] = palettes[breed];
  const frozen = breed === 'husky';
  const stems = [];
  function sapling(x,y,h,dir,blossom) {
    const o = group(layer,x,y,0.01 + 0.114*y);
    o.scale.setScalar(h);
    stems.push(o);
    stem(o,shade,[[0,0],[dir*0.161,0.478,0.025],[dir*0.084,1]],0.019);
    for (let j=0; j<4; j++) {
      const side = j%2 ? dir : -dir;
      const tip = bead(o,[shade,leaf],0.114*dir+0.084*side,0.295+j*0.182,0.012,
        0.082,0.216-j*0.018,0.039,p => {
          p.z += 0.426*p.y*p.y;
          p.x *= 1 - Math.max(0,p.y)*0.58;
        });
      tip.rotation.z = side * (-0.76+j*0.084);
    }
    if (!blossom) return;
    const bloom = group(o,dir*0.081,1.016,0.083);
    bloom.rotation.z = dir*0.28;
    for (let j=0; j<5; j++) {
      const phi=j*TAU/5;
      bead(bloom,[flower,0xfff8db],0.097*sin(phi),0.097*cos(phi),0,0.074,0.117,0.054).rotation.z=-phi;
    }
    bead(bloom,0xffad26,0,0,0.047,0.088);
  }
  if (full) {
    glow(layer,sun,0.41,0.527,-0.37,1.114,1.114,0.58);
    const orb = bead(layer,[sun,0xfff9db],0.457,0.54,-0.306,0.267,0.267,0.035);
    orb.material.userData.level = 0.9;
    bead(layer,[shade,leaf],0.108,-0.621,-0.224,0.832,0.168,0.044).material.userData.level = 0.51;
    if (frozen) crescent(layer,-0.574,0.504,0.143);
  } else {
    glow(layer,leaf,0,-0.33,-0.61,1.968,1.188,0.44);
    glow(layer,sun,0.437,0.359,-0.573,0.94,1.134,0.316);
  }
  for (const side of [-1,1]) {
    const wide = side === (breed === 'american' ? 1 : -1);
    sapling(side*0.686,-0.577,wide ? 0.654:0.487,side,true);
    sapling(side*0.572,-0.548,wide ? 0.784:0.693,-side,false);
    sapling(side*0.793,-0.56,wide ? 0.367:0.292,side,false);
    if (full) {
      for (let j=0;j<4;j++) {
        const x=side*(0.432+j*0.117);
        bead(layer,[shade,leaf],x,-0.625+0.051*sin(j),0.036,0.123,0.102,0.054).rotation.z=-side*j*0.24;
      }
      const cap=group(layer,side*0.59,-0.613,0.152);
      bead(cap,0xffecc5,0,0.074,0,0.045,0.092,0.042);
      bead(cap,[flower,0xffcb9a],0,0.143,0,0.107,0.076,0.084,p=>{
        if (p.y < 0) p.y *= 0.28;
      });
      for (const [a,b] of [[-0.045,0.175],[0.016,0.201],[0.061,0.162]]) bead(cap,0xfff6da,a,b,0.07,0.014);
    }
  }
  const glint = lights(layer,[[-0.76,0.39,0.081],[-0.516,0.684,0.052],[0.75,0.319,0.069],[0.61,0.12,0.041]]);
  return t => {
    glint(t);
    stems.forEach((o,i) => { o.rotation.z = 0.079 * sin(1.67*t+i*0.3); });
  };
}

const durations = {love:3.55, spark:2.55, moon:5.2, grove:4.7, stage:6.25};
export class Atmosphere {
  constructor(scene, clock = () => performance.now()/1000, random = Math.random) {
    this.scene = scene;
    this.now = clock;
    this.random = random;
    this.nextVisit = clock() + 170 + 240*random();
    this.nextDetail = this.nextScene = 0;
    this.remaining = [];
  }
  clear() {
    discard(this.layer);
    discard(this.point);
    this.layer = this.point = this.feature = null;
  }
  welcome(breed) {
    this.clear();
    this.layer = group(this.scene);
    this.feature = {kind:'welcome',start:this.now(),tick:grove(this.layer,breed,true),depth:28};
  }
  play(event, breed, prefs, preview = false) {
    const id = event.actionId;
    if (this.point && id !== 'stalk') {
      discard(this.point);
      this.point=null;
    }
    if (this.feature?.visitor) {
      if (calm.has(id) && !event.directed && !preview) return false;
      this.clear();
    }
    if (this.feature?.kind === 'moon' && id === 'wake') this.clear();
    const now=this.now();
    const kind=moments[id];
    if (!prefs.scenery || !kind || (id === 'sleep' && !event.enterSleep && !preview)) return false;
    const direct=event.directed || ['ui','command'].includes(event.source);
    const background = kind==='stage' || kind==='grove';
    if (!preview && (now < this.nextDetail || (background && now < this.nextScene))) return false;
    if (!preview && !direct && id !== 'sleep' && this.random() > (background ? 0.29 : 0.44)) return false;
    if (id==='pet' && !event.touch?.favorite && !preview) return false;
    this.clear();
    this.layer = group(this.scene);
    const tick = kind==='stage' ? dance(this.layer) : kind==='grove' ? grove(this.layer,breed,false)
      : kind==='love' ? hearts(this.layer) : kind==='moon' ? night(this.layer) : sparkle(this.layer);
    const duration = Math.min(durations[kind], (event.dur || 6000)/1000 + 0.38);
    this.feature = {kind,tick,depth:background ? 28 : 3, start:now, duration};
    this.nextDetail = now + (direct ? 16 : 45);
    if (background) this.nextScene = now + 210 + this.random()*180;
    return true;
  }
  invite(kind, preview=false) {
    if (!visitors.includes(kind)) return false;
    this.clear();
    this.layer = group(this.scene);
    const direction = this.random()<0.5 ? 1 : -1;
    const obj=makeVisitor(this.layer,kind,direction);
    this.feature={kind,visitor:true,preview,start:this.now(),duration:obj.duration,tick:obj.update,depth:3};
    this.nextVisit=this.now()+310+this.random()*410;
    return true;
  }
  update(camera, actor, conditions={}) {
    const now = this.now();
    const canVisit = conditions.visitors && calm.has(actor?.action) && !conditions.busy;
    if (now >= this.nextVisit && canVisit && !this.feature && now > this.nextDetail) {
      if (!this.remaining.length) this.remaining = visitors.slice();
      const pick = Math.floor(this.random() * this.remaining.length);
      this.invite(this.remaining.splice(pick,1)[0]);
    }
    this.updateLight(actor);
    const f=this.feature;
    if (!f) return;
    const t = now - f.start;
    const selection = f.kind === 'welcome';
    if (!selection && (t >= f.duration || (f.visitor && !f.preview && !canVisit) ||
        (!f.visitor && conditions.scenery === false) || conditions.hidden)) {
      discard(this.layer);
      this.layer = this.feature = null;
      return;
    }
    mount(this.layer,camera,f.depth);
    const target=f.tick(t);
    if (f.visitor && !conditions.busy && t < f.duration-0.74 && t>0.19)
      actor?.triggerNotice(target.x,target.y,true);
    const w = selection ? 1 : smooth(0,0.47,t)*smooth(0,0.64,f.duration-t);
    fade(this.layer,w);
  }
  updateLight(actor) {
    // The little dot is the target of a specific movement. Keep it on the
    // floor in rig coordinates even when the owner rotates the camera.
    if (actor?.action !== 'stalk') {
      if (this.point) { discard(this.point); this.point=null; }
      return;
    }
    if (!this.point) {
      this.point=group(actor.rig.root);
      const haze=glow(this.point,0xff2541,0,0.005,0,0.54,0.51,0.87);
      haze.rotation.x=-PI/2;
      bead(this.point,0xff163c,0,0.044,0,0.088,0.047,0.086);
      bead(this.point,0xffebae,0,0.079,0.028,0.039,0.018,0.049);
    }
    const u = actor.motionU, p = lightPoint(u);
    this.point.position.set(p.x,0.018,p.z);
    this.point.scale.setScalar(smooth(0,0.083,u)*smooth(1,0.897,u)*(1+0.095*sin(28*u)));
  }
}
