import * as T from './three.js';
import {group, bead, stem} from './miniatures.js';
import {clamp, lerp, smooth} from './math.js';
import {leap} from './moves/gestures.js';
import {createDove, createCorn} from './dove.js';

import {buildBalcony} from './balcony.js';

const {sin,cos,PI}=Math;
export const windowAngle=1.02;
const pecks=[3.67,4.23,5.83,6.51,7.68];
const perch=.047, sillY=2.03, railZ=-3.15, birdSize=1.21;
const bell=(x,w)=>Math.exp(-((x/w)**2));

// Stage coordinates are in pet units. The window stays put as the lens
// moves from beside the cat to just behind its ears.
function windowsill(stage) {
  buildBalcony(stage);
  const rail=group(stage,0,sillY,railZ);
  function bar(color,x,y,z,w,h,d){
    const material=new T.MeshPhongMaterial({color,transparent:true,toneMapped:false,shininess:14});
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z);
    rail.add(mesh);
  }
  bar(0x546979,0,-.069,0,4.08,.126,.29);
  bar(0xa4bec1,0,-.01,0,4.09,.025,.304);
  bar(0xdbe6d4,0,-.026,.151,4.09,.012,.013);
  for(const side of [-1,1])bar(0x516675,side*1.37,-.673,0,.071,1.15,.108);
  return rail;
}

export function doveVisit(layer,side,pounce=true) {
  const stage=group(layer);
  stage.rotation.y=-side*windowAngle;
  const rail=windowsill(stage);
  const bird=createDove(), kernels=createCorn();
  stage.add(bird.group);
  rail.add(kernels.group);
  kernels.group.scale.setScalar(birdSize);
  const bowlX=side*(perch-.52*birdSize);
  kernels.group.position.set(bowlX,.049,.034);
  bead(rail,0xd19557,bowlX,.019,.041,.247,.049,.159);
  bead(rail,0xffcc7a,bowlX,.038,.041,.248,.027,.16);
  const shadow=bead(rail,0x4c3431,perch*side,.006,.013,.282,.006,.109);
  shadow.material.userData.level=.31;
  const center=new T.Vector3(),wing=new T.Vector3();
  const takeoff=8.48;
  return {
    world:true, window:true, duration:takeoff+3.18, takeoff, pounce, targets:[],
    tap(t,x,y) {
      if(t>=this.takeoff-.66 || !this.targets.some(a=>Math.hypot(x-a.x,y-a.y)<a.r))return false;
      this.pounce=false;
      this.startled=true;
      this.takeoff=t+.065;
      this.duration=this.takeoff+4.86;
      this.targets=[];
      return true;
    },
    update(t,aspect,actor,camera) {
      const scale=actor?.rig?.root?.scale.x || 1;
      stage.scale.setScalar(scale);
      const dt=t-this.takeoff;
      const landing=smooth(.3,1.88,t), lift=smooth(0,1.12,dt);
      const flap=1-smooth(1.56,2.07,t)+smooth(-.04,.085,dt);
      const phase=t<1.9?'in':dt<0?'watch':'out';
      const fly=1-landing;
      const x=side*(perch+1.42*fly-.123*sin(landing*PI)-2.49*lift*lift);
      const y=sillY+fly*(2.67-.27*sin(landing*PI))+3.31*lift+.51*sin(PI*lift);
      bird.group.visible=lift<1;
      bird.group.scale.setScalar(birdSize*(1-.18*lift));
      bird.group.scale.x*=side;
      bird.group.position.set(x,y,railZ-2.34*fly-3.71*lift*lift);
      bird.group.rotation.y=side*(.24-.59*lift-.77*fly+.09*sin(t*1.77));
      bird.group.rotation.z=side*(.153*fly-.51*sin(lift*PI)-.035*bell(t-1.88,.13));
      const settled=landing*(1-smooth(0,.25,dt));
      shadow.scale.x=.282*settled;
      let peck=0, eaten=0;
      for(const at of pecks) {
        peck+=smooth(at-.225,at,t)*smooth(at+.264,at+.044,t);
        if(t>at+.034 && this.takeoff>at+.034)eaten++;
      }
      peck*=smooth(.137,0,dt);
      bird.update(t,phase,clamp(flap),peck);
      kernels.update(t,eaten);
      // Project the moving bird itself for mouse and touch targeting.
      // Normalized coordinates are relative to the shorter canvas edge.
      const unit=Math.min(1,aspect);
      bird.group.localToWorld(center.set(-.072,.418-.165*peck,0));
      const distance=center.distanceTo(camera.position)/scale;
      wing.setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(.5*scale*birdSize).add(center).project(camera);
      center.project(camera);
      const position=this.soundPosition??={};
      position.pan=center.x;
      position.distance=distance;
      const bx=center.x*aspect/unit,by=center.y/unit;
      const r=clamp(Math.abs(wing.x-center.x)*aspect/unit,.16,.386);
      this.targets=phase==='watch'&&dt<-.66?[{x:bx,y:by,r}]:[];
      const leave=this.startled?smooth(3.29,4.81,dt):smooth(1.23,3.13,dt);
      return {x:clamp(bx,-1,1),y:clamp(-by,-1,1),
        moment:{kind:'dove',window:true,t,side,dt,leave,peck,pounce:this.pounce,lift,startled:this.startled}};
    }
  };
}

// The rim and refraction highlights frame the fish without an opaque panel.
export function aquarium(g,makeFish) {
  const bowl=group(g);
  const water=bead(bowl,[0x47b3d0,0xb5f6ff],0,0,0,.323,.271,.196,p=>{
    p.y=clamp(p.y,-.846,.772);
  });
  water.material.userData.level=.33;
  const rim=new T.Mesh(new T.TorusGeometry(.218,.011,8,48),
    new T.MeshPhongMaterial({color:0xd0fbff,transparent:true,depthWrite:false,toneMapped:false}));
  rim.position.y=.208;
  rim.rotation.x=1.33;
  bowl.add(rim);
  bead(bowl,0x98ecff,0,.204,0,.215,.012,.102).material.userData.level=.58;
  bead(bowl,0x6cacc2,0,-.224,0,.194,.025,.094);
  for(let i=0;i<9;i++)bead(bowl,[0xdeb384,0xffedbd],(i-4)*.047,-.199+.009*sin(i*2),.032,.034,.023,.029);
  for(const sign of [-1,1]){
    stem(bowl,0xe1fcff,[[.225*sign,.188,0],[.322*sign,0,0],[.249*sign,-.172,0]],.006);
    for(let i=0;i<3;i++) {
      const leaf=bead(bowl,[0x378d86,0x90e7b9],sign*(.193-.037*i),-.133,-.013,.018,.079-.014*i,.019);
      leaf.rotation.z=sign*(.44*i-.21);
    }
  }
  bead(bowl,0xffffff,-.242,.087,.113,.015,.047,.009).rotation.z=-.51;
  bead(bowl,0xffffff,-.264,.029,.12,.012);
  const swimmer=group(bowl);
  const tick=makeFish(swimmer);
  return (t,tap)=>{
    const phase=1.28*t+1.45*smooth(0,.91,tap);
    const x=.159*sin(phase), y=.028+.069*sin(phase*1.72);
    swimmer.position.set(x,y,.091+.026*cos(phase));
    swimmer.scale.set(.70*Math.tanh(5*cos(phase)),.70,.7);
    tick(t);
    return {x,y};
  };
}

// All poses use the existing paw IK and floor constraints. Move the centre
// of mass only during flight, and put the feet back down before relaxing.
export function watchWindow(actor,p,m) {
  const {side:s,t,leave}=m, bird=m.kind==='dove';
  const w=smooth(.17,1.53,t)*(1-leave);
  const dt=(m.dt??-10)-.137;
  const curl=bird&&m.pounce ? smooth(-1.4,-.34,dt)*smooth(.08,-.19,dt) : 0;
  const launch=bird&&m.pounce ? smooth(-.39,.04,dt)*smooth(1.54,.64,dt) : 0;
  const air=leap(dt,[[-.045,.427,.385]]);
  const forward=m.pounce?smooth(-.065,.455,dt)*smooth(2.51,1.27,dt):0;
  const turn=s*(bird?PI-windowAngle:.64);
  const blend=(key,value,weight=w)=>{p[key]=lerp(p[key],value,weight);};
  const attention=smooth(.14,.93,t)*(1-leave);
  const low=bird?smooth(.84,2.72,t)*(1-.83*launch-.19*curl):.71*smooth(.72,2.68,t);
  const track=bird ? -.23-.21*(1-smooth(.53,1.87,t))+.124*m.peck-.39*smooth(.025,.65,dt)*smooth(2.32,1.14,dt) :
    .1-.87*m.fishY;
  for(const key of ['curl','loaf','cuffs','pawL','pawR','headX','headY','headZ','arch','nest'])blend(key,0);
  blend('yaw',turn);
  blend('stand',1);
  blend('lie',low);
  blend('look',s*(bird?.025+.067*m.peck+.38*m.lift:.25+.76*m.fishX),attention);
  blend('tilt',s*(bird?.041*sin(t*3):.102*sin(t*2.04)));
  blend('nod',track,attention);
  blend('gazeX',s*(bird?.095-.12*m.lift:.052+.45*m.fishX),attention);
  blend('gazeY',-track*.29,attention);
  blend('earBack',-.12-.19*curl);
  blend('eyes',.99);
  p.pupil+=w*(.23+.34*curl);
  p.wag+=w*(.11*sin(t*3.1)+.052*sin(t*8.7));
  p.earL+=.17*bell(t-2.22,.109);
  p.earR+=.14*bell(t-2.53,.12);
  if(m.startled) {
    // Eyes first, then the cheek, then a single unimpressed blink.
    const eyes=smooth(.68,.98,m.dt)*w, glance=smooth(.83,1.57,m.dt)*w;
    blend('gazeX',-s*.056,eyes);
    blend('gazeY',.075,eyes);
    blend('yaw',s*.962,smooth(.56,1.63,m.dt)*w);
    blend('look',-s*1.005,glance);
    blend('nod',-.217,glance);
    blend('headY',.106,glance);
    blend('tilt',s*.142,glance);
    blend('earBack',.29,glance);
    blend('smile',0,glance);
    p.earL+=glance*(.17+.21*bell(m.dt-2.59,.089));
    p.earR-=glance*.13;
    p.eyes*=1-glance*(.21+.75*bell(m.dt-2.12,.186));
    p.wag+=.44*glance*sin(13*m.dt)*bell(m.dt-2.93,.254);
  }
  if(!m.pounce)return;
  p.hipShift+=curl*.102*sin(dt*19);
  p.tailLift+=.29*curl;
  blend('bow',.24*curl+.228*launch);
  const lunge=.77*forward*actor.rig.root.scale.x;
  blend('x',sin(turn)*lunge);
  blend('z',cos(turn)*lunge);
  blend('reach',.064+.251*launch+.133*air.tuck);
  blend('tuck',.57*air.tuck);
  for(const key of ['jump','pitch','land'])blend(key,air[key]);
  p.eyes*=1-.46*bell(dt-.45,.072);
}
