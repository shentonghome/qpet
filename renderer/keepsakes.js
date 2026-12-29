// The event owns its targets for exactly as long as its miniature is present.
// Coordinates use the shorter viewport side, independent of camera azimuth.
import * as T from './three.js';
import {group,bead,star,glow,stem} from './miniatures.js';
import {smooth,clamp,lerp,V} from './math.js';
import {actInTale} from './storyActing.js';
import {aquarium, watchWindow} from './windowWatch.js';
const {sin,cos,PI}=Math;
const tau=PI*2;
export const personal=Object.freeze({
  siamese:'goldfish',british:'napkin',american:'prism',orange:'citrus',golden:'stick',husky:'snowball',
  calico:'petal',tuxedo:'cups',ragdoll:'beam',devon:'page',bichon:'bubble',
  collie:'flock',samoyed:'crystal',shiba:'maple',yorkie:'ribbon'
});
export function rollVisitor(breed,conditions={},random=Math.random) {
  const {mood=60,energy=65,bond=0,weather,personality,hour=14}=conditions;
  const favorite=personal[breed];
  if(!favorite)return;
  // A gentle event can still happen when too sleepy to chase a UFO.
  if(energy<32||mood<31)return random()<.6?'feather':breed==='ragdoll'?'beam':'ladybug';
  if(weather==='snow'&&['husky','samoyed'].includes(breed))return favorite;
  if((hour>19||hour<7)&&random()<.17)return 'prism';
  return random()<Math.min(.52,.21+Math.min(.19,bond/1200)+
    (['lively','mischievous','goofy'].includes(personality)?.085:0))?favorite:null;
}
function paper(g,size,color,fold) {
  const geo=new T.PlaneGeometry(size*1.6,size,22,15);
  const m=new T.Mesh(geo,new T.MeshPhongMaterial({color,side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false}));
  g.add(m);
  const pos=geo.attributes.position;
  const art=group(g);
  for(let i=-2;i<=2;i++)stem(art,fold?0xe46861:0xa7bade,
    [[-.61*size,i*.137*size,.02],[.11*size,i*.137*size,.02],[(i%2?.59:.415)*size,i*.137*size,.02]],.007);
  if(fold)for(let i=-3;i<=3;i++)stem(art,0xf39a8c,
    [[i*.194*size,-.444*size,.019],[i*.194*size,.44*size,.019]],.006);
  art.traverse(o=>{if(o.isMesh)o.renderOrder=6;});
  return t=>{
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i);
      const corner=smooth(.3,1,(x+y)/size);
      pos.setZ(i,(.057+.057*sin(t*6))*corner+.013*sin(x*18+t*2));
    }
    pos.needsUpdate=true;
    geo.computeVertexNormals();
  };
}
function crystal(g) {
  for(let i=0;i<6;i++){
    const arm=group(g);
    arm.rotation.z=i*PI/3;
    stem(arm,0x9fd7fc,[[0,0],[0,.05],[0,.088]],.012);
    for(const s of [-1,1])stem(arm,0xa9e4ff,[[0,.046],[s*.01,.059],[s*.024,.068]],.008);
    bead(arm,0xffffff,0,.09,.01,.009);
  }
  glow(g,0xbddfff,0,0,-.07,.29,.29,.48);
}
function goldfish(g){
  const fish=group(g);
  const tail=group(fish,-.081,0,0);
  for(const s of [-1,1])bead(tail,[0xff6a46,0xffc359],-.054,.028*s,0,.066,.034,.024).rotation.z=-s*.62;
  bead(fish,[0xf95436,0xffbc3d],0,0,0,.116,.074,.055);
  bead(fish,0xffedb9,.041,-.034,.024,.059,.038,.034);
  bead(fish,0xf65e47,-.026,.069,.005,.043,.019,.016).rotation.z=-.21;
  const fin=bead(fish,0xff922d,-.013,-.012,.051,.041,.022,.016);
  bead(fish,0x422738,.068,.019,.052,.0175);
  bead(fish,0xffffff,.071,.024,.064,.006);
  const dots=[0,1,2].map(()=>bead(fish,0xb2efff,.12,.02,0,.01));
  return t=>{
    tail.rotation.y=.76*sin(11*t);fin.rotation.z=.38*sin(10*t);
    fish.rotation.z=.176*cos(2.6*t);
    dots.forEach((b,i)=>{const u=(i*.31+t*.91)%1;b.position.set(.131+u*.053,u*.124,.04);b.scale.setScalar(.016*(1-u));});
  };
}
function cup(g,tint){
  bead(g,tint,0,0,0,.104,.108,.084,p=>{
    p.x*=1-.225*p.y;
    p.y=Math.max(-.816,Math.min(.78,p.y));
  });
  bead(g,0xffefe1,0,-.083,.014,.121,.019,.09);
  bead(g,0xf4cfb8,0,.081,0,.076,.012,.064);
  const s=star(g,0,0,.033,0xffd165);s.position.z=.086;
}
function sphere(g,x,color){
  const m=group(g,x,0,0);
  bead(m,color,0,0,0,.078);
  for(let i=0;i<3;i++){
    const r=group(m);r.rotation.z=1.1*i;
    stem(r,0xffefdf,[[-.066,-.026,.026],[-.014,-.023,.074],[.067,.022,.036]],.006);
  }
  return m;
}
function makeParts(m,k) {
  const extras={};
  if(k==='goldfish')extras.swim=aquarium(m,goldfish);
  if(k==='napkin'||k==='page')extras.animate=paper(m,k==='page'?.39:.207,k==='page'?0xfff6d8:0xfff1ee,k==='napkin');
  if(k==='citrus'){
    bead(m,[0xee641a,0xffbc31],0,0,0,.114,.105,.106);
    bead(m,0x77aa53,.035,.115,0,.056,.022,.022).rotation.z=.44;
    bead(m,0xffeda6,-.032,.047,.094,.018,.011);
  }
  if(k==='prism'||k==='beam'){
    glow(m,0xffbc5e,0,0,0,k==='beam'?.962:.283,k==='beam'?.335:.21,.64);
    for(let j=0;j<4;j++){
      const d=k==='beam'?.087:.036;
      star(m,(j-1.67)*d*1.65,.54*d*sin(6*j),d/(1+.43*j));
    }
  }
  if(k==='stick'){
    stem(m,0xb57543,[[-.193,0],[.006,.01],[.18,-.012]],.031);
    stem(m,0xdf9555,[[.037,0],[.066,.04],[.138,.095]],.018);
    bead(m,0xeaaa64,-.189,.001,.008,.021,.03,.024);
    bead(m,0xcba844,.166,.086,.019,.049,.021,.015).rotation.z=-.45;
  }
  if(k==='snowball'){
    for(let i=0;i<4;i++)bead(m,[0x91c2ee,0xfffdf9],(i-1.52)*.057,i===1?.039:0,.01*i,.069,.062);
  }
  if(k==='crystal')crystal(m);
  if(k==='petal'){
    for(let i=0;i<5;i++){
      const a=i*tau/5;
      bead(m,[0xfe719f,0xffd1dd],.043*sin(a),.043*cos(a),0,.034,.049,.012).rotation.z=-a;
    }
    bead(m,0xffc75d,0,0,.017,.023);
  }
  if(k==='bubble'){
    const orb=bead(m,0x92deff,0,0,0,.137);
    orb.material.userData.level=.24;
    for(let i=0;i<2;i++){
      const rim=new T.Mesh(new T.TorusGeometry(.133,.006,6,34,PI),
        new T.MeshBasicMaterial({color:i?0xffbed9:0xb9f4ff,transparent:true,depthWrite:false}));
      rim.rotation.z=i*PI;m.add(rim);
    }
    bead(m,0xffffff,-.066,.077,.108,.039,.019,.012).rotation.z=.664;
    bead(m,0xffffff,-.016,.103,.092,.011);
  }
  if(k==='cups'||k==='flock'){
    extras.left=group(m,-.29);
    extras.right=group(m,.29);
    if(k==='cups'){
      bead(m,0xffb93d,.29,-.033,-.038,.056);
      cup(extras.left,0xfc817b);cup(extras.right,0x80bce4);
    } else {
      sphere(extras.left,0,[0xe7656a,0xffb17d]);
      sphere(extras.right,0,[0x708aed,0xb2ddff]);
    }
  }
  if(k==='maple'){
    for(let i=-2;i<=2;i++){
      const a=i*.78;
      bead(m,[0xd64e27,0xffae26],.058*sin(a),.058*cos(a),0,.042,.086-.011*Math.abs(i),.014,p=>{
        p.x*=1-.52*p.y;
      }).rotation.z=-a;
    }
    stem(m,0x8e4932,[[.017,-.087],[0,-.031],[0,.053]],.006);
  }
  if(k==='ribbon'){
    for(let i=0;i<3;i++){
      stem(m,[0xff9ba8,0xffd0ac],[[0,0],[.063,.046],[.158,.073],[.251,.029],[.311,.063]],.012-i*.002).position.y=.056*i;
    }
    star(m,.264,.144,.033,0xffeb96);
  }
  return extras;
}
function anchor(actor,camera,ear){
  if(actor?.propAnchor)return actor.propAnchor(ear);
  if(!actor?.rig?.head||!camera)return {x:0,y:.067};
  const {head,face}=actor.rig, ratio=Math.min(1,camera.aspect);
  const pos=ear?face.ears[1].localToWorld(V(.18,.84,.039)):head.localToWorld(face.noseTip.clone());
  pos.project(camera);
  return {x:clamp(pos.x*camera.aspect/ratio,-.74,.74),y:clamp(pos.y/ratio,-.66,.769)};
}
export function keepsake(layer,kind,dir) {
  const mover=group(layer);
  const m=group(mover);
  const parts=makeParts(m,kind);
  const sparks=Array.from({length:6},(_,i)=>star(layer,0,0,.042,i%2?0xffb345:0xff8d93));
  const two=!!parts.left;
  const duration=two?8.86:kind==='bubble'?5.43:kind==='goldfish'?10.24:6.72;
  const visit={
    duration, targets:[], choice:0,window:kind==='goldfish',
    tap(t,x,y){
      if(this.at!==undefined)return false;
      const target=this.targets.find(a=>Math.hypot(x-a.x,y-a.y)<a.r);
      if(!target)return false;
      this.at=t; this.choice=target.side||dir;
      return true;
    },
    update(t,aspect,actor,camera) {
      const k=kind, picked=this.at!==undefined,elapsed=picked?t-this.at:-1;
      const leave=picked&&!this.window?smooth(.12,.97,elapsed):smooth(duration-1.72,duration-.077,t);
      const travel=smooth(0,2.36,t);
      let x=dir*lerp(.922,.407,travel),y=-.679,size=1;
      const face=anchor(actor,camera,false);
      const floorY=-.672;
      if(k==='goldfish'){
        x=dir*.592;y=-.162;
        size*=smooth(0,.787,t);
        m.scale.x=dir;
        this.fish=parts.swim(t,elapsed);
      }else if(k==='petal'||k==='crystal'){
        const ear=anchor(actor,camera,true);
        const first=k==='crystal'?ear:face;
        const lift=k==='crystal'?smooth(2.9,3.47,t):0;
        x=lerp(.52*dir,first.x,travel)+.176*sin(t*4.4)*(1-travel);
        y=lerp(.94,first.y,travel);
        x=lerp(x,face.x,lift);
        y=lerp(y,face.y,lift)+.144*sin(lift*PI)+.047*travel;
        size=1-.394*travel;
        m.rotation.z=2.37*t*(1-travel)+.18;
      }else if(k==='bubble'){
        const bounce=smooth(1.7,3.9,t);
        x=lerp(-.81*dir,face.x+dir*.144,smooth(0,1.7,t))+.457*dir*bounce;
        y=lerp(.742,face.y-.027,smooth(0,1.7,t))+.416*sin(PI*.81*bounce);
        size*=1-smooth(4.014,4.09,t);
      }else if(k==='prism'||k==='beam'){
        x=dir*(k==='beam'?.48*sin(1.032*t-1.311):.694*sin(2.223*t));
        y=k==='beam'?-.728:-.45+.34*cos(t*4.06);
        size=.739+.269*cos(3.11*t);
      }else if(k==='stick'||k==='snowball'){
        const nose=travel*smooth(4.26,3.36,t);
        x=lerp(dir*lerp(.8,.212,travel),face.x,nose);y=lerp(-.693,face.y-.078,nose);
        m.rotation.z=.25*dir*sin(3.211*t);
        if(k==='snowball'&&t>3.41)size*=smooth(4,3.47,t);
      }else if(k==='cups'||k==='flock'){
        x=0;y=floorY;
        if(k==='cups'){
          const reveal=Math.max(smooth(5.82,6.55,t),picked?smooth(0,.53,elapsed):0);
          const mix=k==='cups'?smooth(1.35,3.34,t):0;
          parts.left.position.x=-.29*cos(mix*tau);
          parts.right.position.x=-parts.left.position.x;
          parts.right.position.y=.369*smooth(1.33,.53,t)+.294*reveal;
          parts.left.position.y=.149*sin(mix*PI);
          parts.left.rotation.z=.17*sin(mix*tau);
          parts.right.rotation.z=-.448*reveal;
          if(this.choice<0)parts.left.position.y+=.223*reveal;
          m.children[2].position.x=parts.right.position.x;
        }else {
          for(const side of [-1,1]){
            const ball=side<0?parts.left:parts.right;
            const returnAt=side===this.choice?smooth(.09,.955,elapsed):smooth(5.44,7.94,t);
            ball.position.x=side*(.072+.55*smooth(.125,2,t))*(1-.751*returnAt);
            ball.position.y=.202*sin(returnAt*PI);
            ball.rotation.z=-ball.position.x*11;
          }
        }
      }else if(k==='ribbon'){
        x=lerp(-.848,.158,travel);y=.528+.081*sin(t*3.24);
      }else if(k==='maple'){
        x=dir*(.642*cos(1.749*t));y=.706-.259*Math.min(5.3,t)+.086*sin(3.36*t);
        m.rotation.z=sin(t*3)*1.312;
      }else if(k==='napkin'||k==='page'){
        y=lerp(.857,k==='page'?-.415:floorY,travel);
        x+=dir*.116*sin(4.77*t)*(1-travel);
        m.rotation.z=-dir*(.172+(1-travel)*.468*sin(3.02*t));
        if(k==='page')x-=dir*.569*leave;
      }else if(k==='citrus'){
        x=dir*lerp(.96,.177,travel);y+=.042*Math.abs(sin(6.19*t))*(1-travel);
        m.rotation.z=dir*(1-travel)*-6.25;
      }
      const gone=two?(k==='cups'?0:smooth(7.8,8.86,t)):leave;
      size*=1-gone;
      mover.position.set(x,y,0);
      mover.scale.setScalar(Math.max(.0001,size));
      parts.animate?.(t);
      this.targets=!picked&&t>.35&&t<duration-1.15&&size>.41&&(!two||t>3.31)?
        (two?[-1,1].map(side=>({x:(side<0?parts.left:parts.right).position.x,y,r:.208,side})):
        [{x,y,r:k==='page'?.279:this.window?.299:.162}]):[];
      const blip=picked?elapsed:k==='bubble'?t-4.04:-1;
      for(const [i,s] of sparks.entries()){
        const a=i*tau/6,d=clamp(blip/.684);
        s.visible=blip>0&&d<1;
        if(!s.visible)continue;
        s.position.set((two?.29*this.choice:x)+sin(a)*(.134+.147*d),y+cos(a)*(.123+.129*d)+d*.155,.041);
        s.scale.setScalar(.034*sin(PI*d));
      }
      const side=this.choice||Math.sign(x)||dir;
      if(this.window){
        const {x:fishX,y:fishY}=this.fish;
        return {x:x+dir*fishX,y:-y-fishY,moment:{t,kind:k,side,leave,window:true,fishX,fishY}};
      }
      if(two)x=t>5.66?.29:sin(2.7*t)*.27;
      if(k==='maple'&&!picked&&t<2.43)x=-dir*.327;
      return {x:clamp(x,-.99,.99),y:clamp(-y,-.99,.99),moment:{t,kind:k,held:picked,side,elapsed,leave}};
    }
  };
  return visit;
}

export function react(actor,p){
  const m=actor.moment;
  const ornament=actor.rig.ornament;
  if(ornament){
    ornament.userData.baseAngle??=ornament.rotation.z;
    ornament.rotation.z=ornament.userData.baseAngle;
  }
  if(!m||p.sleep>.02||actor.touch||actor.drag.active||actor.chatOpen)return;
  if(m.story)return actInTale(actor,p,m);
  if(m.window)return watchWindow(actor,p,m);
  const {side:s,t,kind:k,leave,elapsed:e,held}=m;
  const bump=(at,w,x=t)=>Math.exp(-(((x-at)/w)**2));
  const watch=smooth(.13,.81,t)*(1-leave),paw=watch*bump(2.441,.37);
  p.pupil+=.231*watch;
  p.earL+=.188*watch*bump(.805,.103);
  p.earR+=.186*watch*bump(1.216,.108);
  if(['citrus','napkin','prism','page','flock','cups'].includes(k)&&p.loaf<.22){
    const lift=.16*paw+.143*bump(.28,.148,e);
    if(s>0)p.pawR+=lift;else p.pawL+=lift;
    p.shift-=s*.23*lift;
    p.nod+=.122*watch;
  }
  if(k==='page'){
    p.headX+=s*.217*sin(t*3.4)*watch;
    p.tilt-=s*.163*watch;
    p.earL+=.21*watch*bump(2.51,.125);
    p.earR+=.24*watch*bump(2.73,.155);
  }
  if(k==='bubble'){
    p.nod-=.29*bump(1.768,.211);
    p.bounce+=.096*bump(1.92,.211);
    if(!held)p.eyes*=1-.96*bump(4.12,.111);
  }
  if(k==='citrus'){
    const sniff=watch*(bump(2.74,.137)+bump(3.21,.15));
    p.headZ+=.11*sniff-.16*watch*bump(3.62,.24);
    p.nod+=.099*sniff;
    p.eyes*=1-.64*watch*bump(3.61,.186);
  }
  if(k==='napkin'){
    const settle=watch*smooth(2.62,3.88,t);
    p.nod+=.097*settle;
    p.eyes*=1-.69*settle;
    p.smile+=.46*settle;
  }
  if(k==='cups'&&!held){
    // Check the wrong cup first, then do a double take at the reveal.
    const surprise=bump(6.47,.38);
    p.look+=watch*(-.34*bump(5.55,.44)+.26*surprise);
    p.gazeX+=watch*(-.18*bump(5.37,.49)+.12*bump(6.27,.62));
    p.nod-=.194*surprise;
    p.pupil+=.22*surprise;
  }
  if(k==='flock'||k==='prism'){
    const glance=watch*sin(t*(k==='flock'?2.7:2.223));
    p.look+=.142*glance;
    p.wag+=.18*watch*sin(7.54*t);
  }
  if(k==='beam'){
    p.shift+=.083*sin(1.032*t-1.311)*watch;
    p.eyes*=1-.72*watch;
    if(p.loaf<.28){
      p.pawL+=.074*watch*Math.max(0,sin(7.7*t));
      p.pawR+=.074*watch*Math.max(0,-sin(7.7*t));
    }
  }
  if(k==='snowball'||k==='stick') {
    const lift=bump(2.59,.784);
    p.nod+=.122*lift;
    p.jaw+=.224*lift;
    if(k==='snowball'){
      const sneeze=bump(3.66,.125);
      p.nod+=.22*sneeze;
      p.eyes*=1-.92*sneeze;
      p.ears-=.14*sneeze;
      p.tilt+=.111*watch*sin(22*t)*bump(4.1,.32);
    }else{
      p.wag+=.41*watch*sin(10*t)*bump(3.15,1.39);
    }
  }
  if(k==='petal'||k==='crystal') {
    p.eyes*=1-.524*bump(k==='petal'?2.18:3.45,.36);
    p.tilt+=.15*watch;
    if(k==='crystal'){
      p.earR+=.229*bump(2.91,.103);
      p.smile+=.57*watch*bump(4.06,.57);
    }else p.headX+=s*.105*watch*bump(2.78,.51);
  }
  if(k==='ribbon'){
    const wind=smooth(.64,1.7,t)*(1-leave);
    if(ornament)ornament.rotation.z+=.57*wind;
    p.tilt+=.148*wind;
    p.earL+=.21*wind*sin(13*t);
  }
  if(k==='maple'){
    p.tilt+=.151*watch*sin(3.17*t);
    p.wag+=.224*watch*sin(4.29*t);
  }
  if(held){
    p.smile+=.67*bump(.57,.365,e);
    p.eyes*=1-.86*bump(.486,.16,e);
    p.wag+=.264*sin(e*9.3)*bump(.522,.399,e);
    if(k==='bubble'||k==='crystal')p.sway+=.117*sin(e*28)*bump(.636,.294,e);
  }
}
