import * as T from './three.js';
import { TAU, smooth, clamp } from './math.js';
import { group, bead, star, heart, glow, mount, fade, discard } from './miniatures.js';
import { lightPoint } from './moves/companions.js';
import {personalTale,tales} from './tales.js';
import {startle} from './expressions/feelings.js';
import { personal, rollVisitor } from './keepsakes.js';
import { makeVisitor, visitors, sharedVisitors } from './visitors.js';

import { flightAt } from './flight.js';
import {readyForGuest,sawGuest} from './guestPace.js';
import { places, scenery } from './scenery.js';
import { keepsake } from './occasion.js';
export const welcomeTint = breed => places[breed].tint;
const {sin,cos,PI} = Math;
const calm = new Set(['idle','daze','loaf','loaf_paws','stand','sit','lie','look','chin_rest','listen','company','sunbathe']);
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
function stage(layer, breed) {
  const scene = scenery(layer,breed,{stage:true});
  const spotlights = dance(layer);
  return t => { scene(t); spotlights(t); };
}

const durations = {love:3.55, spark:2.55, moon:5.2, grove:4.7, stage:6.25, occasion:6.4};
export class Atmosphere {
  constructor(scene, clock = () => performance.now()/1000, random = Math.random, remember = null) {
    this.remember=remember;
    this.scene = scene;
    this.now = clock;
    this.random = random;
    this.nextVisit = clock() + 170 + 240*random();
    this.waitingForOwner = false;
    this.nextDetail = this.nextScene = 0;
    this.remaining = [];
    // Count actual, eligible visits rather than wall-clock time. Switching
    // pets, sleeping or spending the day in quiet mode cannot stack visits.
    this.beforeDove = random() < .55 ? 0 : 1;
    this.beforeTale = new Map();
  }
  clear() {
    discard(this.layer);
    discard(this.point);
    this.layer = this.point = this.feature = null;
  }
  suspend() {
    // No update frames while hidden, so remember to honour the return
    // interval even if both presence changes happened in the background.
    this.waitingForOwner = true;
    this.clear();
  }
  welcome(breed) {
    this.clear();
    this.layer = group(this.scene);
    this.feature = {kind:'welcome',start:this.now(),tick:scenery(this.layer,breed,{welcome:true}),depth:28};
  }
  play(event, breed, prefs, preview = false, furnished = false) {
    const id = event.actionId;
    const special=!!event.occasion?.id;
    if (this.point && id !== 'stalk') {
      discard(this.point);
      this.point=null;
    }
    if (this.feature?.visitor) {
      if (calm.has(id) && !event.directed && !preview && !special) return false;
      this.clear();
    }
    if (this.feature?.kind === 'moon' && id === 'wake') this.clear();
    const now=this.now();
    const kind=special?'occasion':event.source==='birthday'?'love':moments[id];
    if (!prefs.scenery || !kind || (id === 'sleep' && !event.enterSleep && !preview)) return false;
    const direct=event.directed || ['ui','command'].includes(event.source);
    const background = kind==='stage' || kind==='grove';
    // A quiet heart or crescent may follow the pet into the house. A
    // second backdrop cannot replace its actual sleeping or playing spot.
    if(furnished&&background)return false;
    if (!preview && !special && event.source!=='birthday' && (now < this.nextDetail || (background && now < this.nextScene))) return false;
    if (!preview && !special && event.source!=='birthday' && !direct && id !== 'sleep' && this.random() > (background ? 0.29 : 0.44)) return false;
    if (id==='pet' && !event.touch?.favorite && !preview) return false;
    this.clear();
    this.layer = group(this.scene);
    const tick = special ? keepsake(this.layer,event.occasion,breed)
      : kind==='stage' ? stage(this.layer,breed) : kind==='grove' ? scenery(this.layer,breed)
      : kind==='love' ? hearts(this.layer) : kind==='moon' ? night(this.layer) : sparkle(this.layer);
    const duration = Math.min(durations[kind], (event.dur || 6000)/1000 + 0.38);
    this.feature = {kind,tick,preview,depth:background ? 28 : 3, start:now, duration};
    if (!preview) this.nextDetail = now + (direct ? 16 : 45);
    if (!preview && background) this.nextScene = now + 210 + this.random()*180;
    return true;
  }
  flight(actor) {
    const f=this.feature;
    return f?.kind==='ufo' && this.canFly(actor) ? flightAt(this.now()-f.start) : null;
  }
  canFly(actor) {
    return calm.has(actor?.action) && !actor.layer && !actor.stroll && !actor.yarn && !actor.mods?.sleeping;
  }
  invite(kind, preview=false, pounce=true, manual=false) {
    if (!visitors.includes(kind)) return false;
    if((!preview||manual)&&!readyForGuest(kind,manual,Date.now(),'nook')){
      this.nextVisit=this.now()+38;return false;
    }
    this.clear();
    this.layer = group(this.scene);
    const direction = this.random()<0.5 ? 1 : -1;
    if(tales[kind]?.game==='hide')pounce=this.random()<.48;
    const obj=makeVisitor(this.layer,kind,direction,pounce);
    this.feature={kind,visitor:true,preview,manual,start:this.now(),duration:obj.duration,obj,tick:obj.update.bind(obj),depth:3};
    this.nextVisit=this.now()+310+this.random()*410;
    return true;
  }
  report(actor,outcome){
    const f=this.feature;
    if(!f||!outcome||f.reported||!this.remember||!actor?.breed||(f.preview&&!f.manual))return;
    f.reported=true;
    this.remember(actor.breed,f.kind,outcome);
  }
  nextGuest(actor,conditions) {
    const breed=actor.breed, favorite=personal[breed];
    const windowOpen=breed==='siamese' && !conditions.sick && !(conditions.energy<32 || conditions.mood<31);
    if(windowOpen && this.beforeDove===0) {
      this.beforeDove=2+Math.floor(this.random()*3);
      const urge=clamp(.69+((conditions.energy??65)-65)*.006,.42,.88);
      this.last='dove';
      this.invite('dove',false,this.random()<urge);
      return;
    }
    // Replace an occasional ordinary visit. Do not add timers, debt,
    // or extra interruptions. The window dove keeps its own cadence.
    const tale=personalTale[breed];
    const rested=!conditions.sick&&!(conditions.energy<35||conditions.mood<31);
    if(tale&&rested){
      const left=this.beforeTale.get(breed)??(this.random()<.56?0:1);
      if(!left&&this.last!==tale){
        this.beforeTale.set(breed,2+Math.floor(this.random()*3));
        if(windowOpen)this.beforeDove--;
        this.last=tale;
        this.invite(tale);
        return;
      }
      this.beforeTale.set(breed,Math.max(0,left-1));
    }
    if(!this.remaining.length)this.remaining=favorite?[...sharedVisitors,favorite]:visitors.slice();
    const desire=rollVisitor(breed,conditions,this.random);
    const allowed=id=>id!=='ufo'||!(conditions.energy<38);
    let pool=this.remaining.filter(id=>id!==this.last&&allowed(id));
    if(!pool.length)pool=this.remaining.filter(allowed);
    if(!pool.length){this.nextVisit=this.now()+150;return;}
    const pick=pool.includes(desire)?desire:pool[Math.floor(this.random()*pool.length)];
    this.last=pick;
    this.remaining.splice(this.remaining.indexOf(pick),1);
    if(windowOpen)this.beforeDove--;
    this.invite(pick);
  }
  at(clientX,clientY,canvas,tap=false) {
    const f=this.feature;
    if(!f?.obj?.targets?.length)return false;
    const {width,height,left,top}=canvas.getBoundingClientRect();
    const unit=Math.min(width,height)*.5;
    const x=(clientX-left-width*.5)/unit,y=(height*.5+top-clientY)/unit;
    if(tap){
      const hit=f.obj.tap(this.now()-f.start,x,y);
      if(hit)f.duration=f.obj.duration;
      return hit;
    }
    return f.obj.targets.some(a=>Math.hypot(x-a.x,y-a.y)<a.r);
  }
  update(camera, actor, conditions={}) {
    const now = this.now();
    // Readiness gates the entrance only. A few keystrokes or a moving
    // pointer must not tear down a scene the owner is already watching.
    const ready = conditions.surprisesReady !== false && !conditions.away;
    if (ready && this.waitingForOwner) {
      // Allow a birthday or festival greeting to take the stage first.
      // Keep the pending visitor and the original cooldown if still longer.
      this.nextVisit = Math.max(this.nextVisit,now+4);
    }
    this.waitingForOwner = !ready;
    const canVisit = conditions.visitors && this.canFly(actor) && !conditions.busy && !conditions.away && !conditions.hidden;
    if(actor)actor.moment=null;
    const breed=actor?.breed;
    if(breed!==this.breed){this.remaining=[];this.breed=breed;}
    if (ready && now >= this.nextVisit && canVisit && !this.feature && now > this.nextDetail) this.nextGuest(actor,conditions);
    this.updateLight(actor);
    const f=this.feature;
    if (!f) return;
    const t = now - f.start;
    const selection = f.kind === 'welcome';
    if (!selection && (t >= f.duration || (f.kind==='ufo' && !this.canFly(actor)) || (f.visitor && !f.preview && !canVisit) ||
        (!f.visitor && conditions.scenery === false) || conditions.hidden ||
        (f.kind==='occasion' && (actor?.mods?.sleeping || actor?.vitals?.quiet || (!f.preview && conditions.away))))) {
      discard(this.layer);
      this.layer = this.feature = null;
      return;
    }
    if(f.obj?.story && (actor?.mods?.sleeping||actor?.mods?.sick||actor?.touch||actor?.vitals?.quiet||
        actor?.stroll||actor?.yarn||actor?.encounter||!calm.has(actor?.action))){
      this.clear();return;
    }
    if(!f.obj?.world)mount(this.layer,camera,f.depth);
    if(f.obj?.tap)camera.updateMatrixWorld();
    const target=f.visitor?f.tick(t,camera.aspect,actor,camera):f.tick(t);
    if(f.visitor&&(!f.preview||f.manual)&&!f.counted&&t>.55){
      f.counted=true;sawGuest(f.kind,Date.now(),'nook');
    }
    if(actor&&target?.moment)actor.moment=target.moment;
    const surprise=target?.moment?.start;
    if(actor&&!f.reacted&&surprise){
      f.reacted=true;
      startle(actor,surprise.k,target.moment.side,surprise.age);
    }
    if(actor&&!f.reacted&&f.kind==='bubble'&&f.obj.at==null&&t>=4.04&&t<4.44){
      f.reacted=true;
      startle(actor,.51,target.moment.side,t-4.04);
    }
    const m=target?.moment;
    if(m?.story && m.outcome==='settle' && actor?.alarm && actor.alarm.comfort==null)
      actor.alarm.comfort=actor.now;
    if(m?.story && m.dt>(m.game==='box'?3.11:.85))this.report(actor,m.outcome);
    if(m?.kind==='dove'&&m.dt>1.48)this.report(actor,m.startled?'startled':m.pounce?'chased':'watched');
    if(f.kind==='ufo') f.flight=target.flight;
    if (f.visitor && (!f.obj?.story||t<.73) && (!conditions.busy || conditions.previewing) && (f.kind!=='ufo' || t<2.52) &&
        (f.kind!=='dove'||t<f.obj.takeoff+.76) && t < f.duration-0.74 && t>0.19)
      actor?.triggerNotice(target.moment?.held?0:target.x,target.moment?.held?0:target.y,true);
    const w = selection ? 1 : smooth(0,0.47,t)*smooth(0,0.64,f.duration-t);
    const fadeWindow=f.obj?.window&&f.obj.world?smooth(.07,1.03,t)*smooth(2.09,.67,target.moment.dt):1;
    fade(this.layer,w*fadeWindow);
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
