import { V, PI, TAU, smooth, lerp } from './math.js';
import { gate } from './moves/gestures.js';
import { disposePet } from './petModel.js';
import { meetNoses, pairDistance, yarnBall } from './playdate.js';
import { discard } from './miniatures.js';
const { sin, cos } = Math;

const recent=new Map();
export function greetingKind(oldPet,newPet,roll=Math.random(),history={},quiet=false) {
  const a=oldPet.species,b=newPet.species;
  const key=[oldPet.breed,newPet.breed].sort().join('/');
  const last=recent.get(key);
  const both=a===b;
  const pair=history?.count>0;
  const options=quiet?['nod','blink']:both?
    a==='cat'?['blink','nose','circle','arch','cheek','blink']:
      ['sniff','bow','nose','circle','wag','bow']:
    a==='dog'?['sniff','wait','blink','nose','peek']:['wait','nod','peek','circle','nose'];
  if(!quiet){
    if(pair)options.push(both?a==='cat'?'cheek':'wag':'wait');
    if(history?.game==='ball'||key==='british/siamese'||key==='collie/golden')options.push('gift','gift');
    else if(pair)options.push('gift');
    if(newPet.breed==='shiba'||oldPet.breed==='devon')options.push('peek');
  }
  const fresh=options.filter(kind=>kind!==last);
  const kind=fresh[Math.min(fresh.length-1,Math.floor(roll*fresh.length))];
  recent.set(key,kind);
  return kind;
}

function approach(rig) {
  const q = rig.face.noseTip.clone().multiply(rig.head.scale);
  return (1.079 + q.z * cos(0.085) + q.y * sin(0.085)) * rig.root.scale.x;
}

// Two independent poses in world coordinates. Both are full-size, so the
// same feet, shadows and gaze controls work during a greeting and afterwards.
export function meetingPose(t, incoming, kind, rig) {
  const enter = smooth(0.25, 1.74, t),
    exit = smooth(4.39, 5.98, t);
  const turn = smooth(0.15, 1.36, t),
    leave = smooth(3.91, 4.72, t);
  const snuffle = gate(t, 1.41, 2.51, 0.28);
  const sniff = snuffle * (0.5 + 0.5 * sin(16.4 * t + (incoming ? 1.1 : 0)));
  const side = incoming ? 1 : -1;
  const x = approach(rig) + 0.064 - 0.082 * sniff;
  const arch = kind === 'arch' ? gate(t, 2.32, 4.05, 0.43) : 0;
  const moving = gate(t, 0.22, 1.86, 0.34) + gate(t, 4.28, 6.06, 0.31);
  const p = {
    stand: 1,
    walk: moving,
    x: incoming ? lerp(8.25, x, enter) : -x * enter,
    z: 0,
    yaw: incoming ? -PI / 2 : (turn * PI) / 2,
    look: 0,
    nod: 0.085 + 0.042 * sniff,
    headZ: 0.038 * sniff,
    headY: 0.025 * sin(14.3 * t) * snuffle,
    tailLift: -0.36 + 0.21 * sniff,
    earR: 0.087 * sin(9 * t),
    pawL: 0,
    pawR: 0,
    arch,
    ears: 0.38 * arch,
    earBack: -0.39 * arch,
    brow: -0.63 * arch,
    jaw: 0.28 * arch,
    pupil: 0.36 + 0.42 * arch,
    wag: 0.123 * sin(6.7 * t),
    smile: 0.41 * (1 - arch)
  };
  if (kind === 'circle') {
    const arc = TAU * smooth(2.11, 4.32, t);
    const tangent = gate(t, 1.96, 4.46, 0.37);
    const radius = lerp(x, 2.78, tangent);
    const k = gate(t, 1.74, 4.6, 0.23);
    p.x = lerp(p.x, side * radius * cos(arc), k);
    p.z = -side * radius * sin(arc);
    p.yaw += arc - (PI / 2) * tangent;
    p.look = -0.21 * tangent;
    p.walk += 0.2 * tangent;
    p.run = 0.79 * tangent;
    p.tailLift -= 0.26 * tangent;
  }
  if (kind === 'sniff') {
    const check = gate(t, 2.23, 4.5, 0.58);
    const spin = smooth(2.16, 3.03, t);
    p.walk += 0.76 * gate(t, 2.23, 3.35, 0.3);
    if (!incoming) {
      p.yaw -= PI * spin;
      p.tailLift += 0.71 * check;
      p.wag += 0.81 * check;
      p.look = -0.43 * check;
    } else {
      p.x -= 0.63 * check;
      p.bow = 0.57 * check;
      p.nod += check * (0.319 + 0.067 * cos(16 * t));
      p.earL = 0.13 * check;
    }
  }
  if (kind === 'arch') {
    p.x += side * 0.303 * arch;
    p.yaw += side * 0.42 * arch;
    p.look = -side * 0.396 * arch;
    p.headY -= 0.434 * arch;
    p.tailLift += 0.54 * arch;
  }
  const reply=t-(incoming?.468:0);
  const wait=gate(t,2.071,3.932,.462);
  const answer=gate(reply,2.22,3.466,.322);
  const dog=rig.S.dog;
  const towardOwner=k=>{
    p.yaw+=side*.526*k;
    p.look+=side*.746*k;
    p.tilt=side*.126*k;
    p.x+=side*.168*k;
  };
  if(kind==='nod'||kind==='blink'){
    const hello=gate(reply,2.203,3.38,.414);
    p.nod+=hello*(kind==='nod'?.219:.072);
    p.eyes=1-(dog?.62:.976)*hello;
    p.smile+=.418*hello;
    p.look+=side*.282*wait;
    p.tailLift+=.237*hello;
    p.headY-=.102*hello;
  }
  if(kind==='cheek'){
    const nudge=gate(t,2.116,3.947,.631);
    p.look=side*.529*nudge;
    p.nod+=.092*nudge*sin(t*4.16);
    p.z+=side*.575*nudge;
    p.headY+=.087*answer;
    p.x-=side*.173*nudge;
    p.tilt=-side*.155*nudge;
    p.eyes=1-.986*answer;
    p.tailLift+=.379*nudge;
    p.earBack=-.182*answer;
  }
  if(kind==='bow'||kind==='wait'){
    const play=kind==='bow';
    const yours=play?answer:gate(t,dog?2.116:2.754,dog?3.56:3.986,.361);
    const spring=play&&incoming?gate(t,3.286,3.876,.287):0;
    p.x+=side*(.453*wait-.104*yours);
    p.bow=dog?(play?.789:.629)*yours:0;
    p.reach=.235*p.bow;
    p.nod-=p.bow*.223;
    p.wag+=dog?.826*sin(12*t)*wait:0;
    p.tailLift+=.329*wait;
    p.jump=.334*spring;
    p.tuck=.196*spring;
    if(!dog){
      p.nod+=.257*wait;
      p[incoming?'pawR':'pawL']=.346*yours;
      p.earR-=.213*yours;
    }
  }
  if(kind==='wag'||kind==='peek'){
    const mirror=kind==='wag';
    const glance=mirror?answer:gate(t,2.58,3.99,.422);
    towardOwner(glance);
    p.wag+=dog?.956*sin(10.2*reply)*wait:.14*wait;
    p.earL=.196*answer;
    p.earR+=.154*glance;
    p.smile+=.37*glance;
    p.pupil+=.228*glance;
    if(mirror)p.nod-=.175*answer*sin(8*reply);
    else if(!dog)p[incoming?'pawR':'pawL']=.465*gate(t,2.234,3.335,.295);
  }
  if(kind==='gift'){
    const tap=gate(t,incoming?3.078:2.119,incoming?3.711:2.745,.199);
    p.nod+=.483*wait;
    p.gazeY=-.149*wait;
    p.gazeX=side*.092*wait;
    p[incoming?'pawR':'pawL']=.214*tap;
    p.reach=.206*tap;
    p.look+=side*.379*wait;
    p.x+=side*.222*wait;
    p.earL=-.171*tap;
  }
  if(dog){
    const smile=gate(t,2.56,4.731,.319);
    p.jaw=.341*smile;
    p.tongue=.425*smile;
  }
  if (!incoming) {
    if (kind !== 'sniff') p.yaw -= PI * leave;
    p.x -= exit * 8.31;
    p.walk = Math.max(p.walk, 0.67 * gate(t, 3.98, 5.07, 0.28));
  } else {
    p.x *= 1 - exit;
    p.yaw += (PI / 2) * smooth(4.82, 5.83, t);
    p.look += 0.27 * gate(t, 4.81, 5.94, 0.32);
    p.tilt = (p.tilt||0)-0.136 * gate(t, 5.09, 5.95, 0.31);
  }
  return p;
}

export class Handoff {
  constructor(
    previous,
    next,
    previousPet,
    camera,
    kind = greetingKind(previousPet, next.def),
    duration = 6.4
  ) {
    this.previous = previous;
    this.next = next;
    this.previousPet = previousPet;
    this.kind = kind;
    this.duration = duration;
    this.from = camera.position.clone();
    this.focus = this.from.clone().addScaledVector(camera.getWorldDirection(V()), 13);
    this.start = next.clock();
    if(kind==='gift')this.gift=yarnBall(previousPet.group.parent);
    this.elapsed = 0;
    for (const actor of [previous, next]) {
      actor.meetLift=0;
      actor.setModifiers({ sleeping: false });
      actor.setDragTarget({ active: false });
      actor.setCuriousTarget({ active: false });
      actor.play('stand', 9000, '见面');
    }
    this.next.blendFrom = null;
  }
  update(dt) {
    const t = (this.elapsed = Math.max(0, this.next.clock() - this.start));
    if (t >= this.duration) return false;
    const greeting=gate(t,1.237,this.kind==='circle'?2.278:2.587,.414);
    for(const actor of [this.previous,this.next]){
      actor.encounter=meetingPose(t,actor===this.next,this.kind,actor.rig);
      actor.encounter.headY+=actor.meetLift*greeting;
      actor.update(dt);
    }
    meetNoses(this.previous,this.next,greeting,dt);
    if(this.gift){
      const ball=this.gift;
      const k=gate(t,1.632,4.614,.351);
      ball.visible=k>0;
      if(k>0){
        const foot=(actor,side)=>actor.rig.legs.find(l=>l.front&&l.s===side).foot.getWorldPosition(V());
        const a=foot(this.previous,-1),b=foot(this.next,1);
        const roll=smooth(2.421,3.232,t);
        const away=smooth(3.509,4.763,t);
        const rest=t>3.451?(this.spot??=b):b;
        ball.position.lerpVectors(a,rest,roll);
        ball.position.x+=.306-.612*roll-3.913*away;
        ball.position.y=.198+.044*Math.abs(sin(PI*roll));
        ball.position.z+=.246+.127*sin(PI*roll)+.949*away;
        ball.rotation.z=-ball.position.x/.192;
        ball.scale.setScalar(k);
      }
    }
    return true;
  }
  frame(camera) {
    const w = gate(this.elapsed, 0, this.duration, 1.01);
    const turn = this.kind === 'circle' ? gate(this.elapsed, 1.87, 4.75, 0.68) : 0;
    const sniff = this.kind === 'sniff' ? gate(this.elapsed, 2.12, 4.53, 0.43) : 0;
    const sendoff = gate(this.elapsed, 4.03, 6.21, 0.75);
    const target = V(0.809 * sendoff - 0.31 * sniff, 2.11 - 0.298 * sniff, 0);
    const eye = V(0.27 + sendoff, 4.51 + 4.06 * turn, 15.08 + 3.59 * turn + 1.8 * sniff);
    const face=eye.clone().sub(target);
    const length=face.length();
    const d=pairDistance([this.previous,this.next],target,face.normalize(),camera);
    const fit=Math.max(length,lerp(length,d,gate(this.elapsed,.593,5.37,.967)));
    this.distance=lerp(this.distance||fit,fit,fit<this.distance?.078:.48);
    eye.copy(target).addScaledVector(face,Math.max(fit*.972,this.distance));
    const dir = camera.getWorldDirection(V());
    const normal = camera.position.clone().addScaledVector(dir, 13);
    if (this.elapsed < 1.2) {
      camera.position.copy(this.from);
      normal.copy(this.focus);
    }
    camera.position.lerp(eye, w);
    camera.lookAt(normal.lerp(target, w));
    camera.updateMatrixWorld();
  }
  dispose() {
    this.next.encounter = null;
    this.next.meetLift=0;
    discard(this.gift);
    // An early command may start a long crossfade (falling asleep takes
    // several seconds). Keep the joint pose, discard the entrance path.
    if (this.elapsed < this.duration && this.next.lastPose) {
      this.next.lastPose = { ...this.next.lastPose, x: 0, z: 0, yaw: 0 };
      this.next.petX = this.next.petYaw = 0;
      this.next.blendFrom = null;
    }
    disposePet(this.previousPet);
  }
}
