import {V,clamp,smooth,lerp} from './math.js';
import {contactWorld} from './contact.js';

// The first light contact is visual only. A drag, second tap, hold or
// cancelled pointer must not credit care, wake a pet or start a full pat.
export function contactPreview(a,hit){
  if(!a?.rig?.brush||!hit?.parent||!hit.local||a.mods?.sleeping||a.carried>.04||
     a.encounter||a.stroke&&a.ambientTime-a.stroke.at<.34)return;
  a.previewTouch={hit,start:a.ambientTime};
}

// Keep the contact in the selected bone's coordinates so the impression
// follows a breathing chest and a moving ear after the pointer is released.
export function stroke(a,hit,x,y,pat=false){
  if(a?.avatar?.stroke)return a.avatar.stroke(a,hit,x,y,pat);
  if(!a?.rig.brush||!hit?.parent||a.touch?.style==='dodge')return;
  a.previewTouch=null;
  const at=a.ambientTime;
  const s=a.stroke ||= {ear:[0,0],speed:[0,0],angle:0,turn:0,pressure:0,rough:0,travel:0};
  const fresh=s.at===undefined||at-s.at>.33;
  // The gap between two taps is not a swipe against the grain. Keep the
  // rebound energy for rapid taps, but start a new path after each lift.
  if(fresh||pat||s.pat){
    s.travel=0;
    s.angle=s.turn=0;
    s.steer=0;
    s.direction=V(0,0,-1);
  }else{
    const dx=x-s.x,dy=y-s.y;
    const length=Math.hypot(dx,dy);
    if(length>1.2){
      // The fingers lead a stroke without turning the palm upside down.
      s.turn=clamp(-Math.atan2(dx,-dy+length*.54),-1.38,1.38);
      s.steer=smooth(1,9,length);
    }
    if(hit.parent===s.hit.parent && hit.local && s.hit.local && length>1.2) {
      // Using the local tangent accounts for the current camera orbit as
      // well as the head turning under the hand.
      const tangent=hit.local.clone().sub(s.hit.local);
      if(tangent.lengthSq()>.000009 && tangent.lengthSq()<.55){
        tangent.normalize();
        s.direction.lerp(tangent,.68);
        if(hit.part==='ear') {
          const i=a.rig.face.ears.indexOf(hit.parent);
          const sign=i===0?-1:1;
          const across=clamp(s.direction.x*1.33,-1,1);
          const rear=clamp(-s.direction.z+.5*Math.abs(s.direction.y),-.46,1);
          s.bends??=[];
          s.bends[i]=[.16*sign+.84*across,.22+.79*rear];
        }
      }
    }
    // In spine coordinates -Y points to the tail. Ignore crossing from a
    // different limb, belly rubs, and jumps across occluded geometry.
    if(hit.parent===a.rig.torso && hit.part==='body' && s.hit.parent===hit.parent && s.hit.part==='body'){
      const d=hit.local.y-s.hit.local.y;
      if(Math.abs(d)<.45){
        s.travel=clamp(s.travel+d,0,1.9);
        if(d>0 && s.travel>.145){
          s.rough=clamp(s.rough+d*2.8);
          s.patch=hit.local.clone();
          s.patch.y-=Math.min(.23,s.travel*.49);
          s.tangled=at;
        }else if(d<0)s.rough=max0(s.rough+d*.88);
      }
    }
  }
  s.x=x;s.y=y;s.hit=hit;s.at=at;
  s.until=at+(pat?.176:.219);
  s.pat=pat;
  if(pat){
    // A tap impulses a damped patch, rather than rescaling the skeleton.
    const part=hit.part;
    const back=part==='back'||part==='body'&&hit.parent===a.rig.torso&&hit.local?.z<-.29;
    const flank=(part==='body'||part==='belly')&&hit.parent===a.rig.torso&&!back;
    const weight=back||flank?1:part==='rump'?.83:part==='ear'?.28:part==='paw'?.32:.55;
    s.elastic=back?'back':flank?'flank':part;
    s.pulse=at;s.displacement=0;
    s.amplitude=Math.min(1.16,(fresh?0:(s.amplitude||0)*.26)+weight*(a.mods?.sleeping?.45:1));
    s.side=clamp((hit.local?.x||0)*1.3,-1,1);
  }
}
export function rebound(a,p){
  const s=a.stroke;
  if(!s?.amplitude||!s.pat)return;
  s.displacement=0;
  if(a.carried>.04||a.stroll?.walk>.03||a.stroll?.run>.03||a.touch?.style==='dodge'||a.touch?.style==='dislike')return;
  const t=a.ambientTime-s.pulse;
  if(t<0||t>.72)return;
  const soft=s.elastic==='flank'||['ragdoll','british','samoyed','bichon'].includes(a.breed);
  const wave=d=>d>0?s.amplitude*Math.sin(d*(soft?24:29))*Math.exp(-d*(soft?8.5:10.2))*smooth(.43,.23,d):0;
  s.displacement=wave(t);
  if(a.mods?.sleeping)return;
  const q=wave(t-.04),tip=wave(t-.084);
  const flank=s.elastic==='flank',rump=s.elastic==='rump';
  p.sway-=s.side*(flank?.066:.032)*q;
  p.arch-=(s.elastic==='back'?.102:rump?.063:.048)*s.displacement;
  p.headY-=.063*q;
  p.nod+=.045*q;
  p.earL+=.08*tip;p.earR+=.068*tip;
  p.tailLift+=(rump?.168:.085)*wave(t-(rump?.044:.128));
  p.tailFan-=.065*s.side*tip;
}
const max0=v=>Math.max(0,v);

const restful = new Set(['idle','sit','stand','lie','loaf','loaf_paws','daze','chin_rest','sunbathe','company']);
// Overlay the existing breed-specific shake on the planted body. The host
// clock, current pose and next scheduled action stay intact.
export function brushShake(a,p,ctx){
  const s=a.stroke;
  if(!s || !(s.rough>.01 || s.shaking))return;
  const t=a.ambientTime;
  const free=restful.has(a.action) && !a.mods.sleeping && !a.mods.sick && !a.chatOpen &&
    !a.layer && !a.encounter && !a.yarn && !a.stroll && !a.shot && !a.vitals.quiet;
  if(!free || t-s.at<1.25){s.shaking=null;return;}
  if(!s.shaking && t-s.tangled>4.4 && t-s.tangled<20)s.shaking=t;
  if(!s.shaking)return;
  const u=(t-s.shaking)/2.16;
  if(u>=1){s.shaking=null;return;}
  const clip=a.moves.actions.shake({...ctx,action:'shake',u});
  const amount=1-.42*Math.max(p.loaf,p.lie);
  for(const key of ['look','tilt','sway','earL','earR','tailFan','tailLift','wag']){
    if(Number.isFinite(clip[key]) && Number.isFinite(p[key]))p[key]+=clip[key]*amount;
  }
  if(u>.28)s.rough=0;
}

export function settleStroke(a,dt){
  const s=a.stroke;
  const {rig,ambientTime:at}=a;
  const {brush}=rig;
  if(brush.pat)brush.pat.value.w=0;
  if(a.previewTouch){
    const {hit,start}=a.previewTouch;
    const age=at-start;
    if(age<.19&&!a.mods?.sleeping&&!(a.carried>.04)){
      const p=contactWorld(hit,rig,hit.part);
      brush.press.value.set(p.x,p.y,p.z,.29*smooth(0,.03,age)*smooth(.19,.065,age));
      return;
    }
    brush.press.value.w=0;
    a.previewTouch=null;
  }
  if(!s)return;
  const accepted=!['dodge','dislike'].includes(a.touch?.style);
  const pressing=at<=s.until&&accepted&&['pet','pat'].includes(a.action);
  const target=pressing?(s.pat?.58:.92):0;
  s.pressure=lerp(s.pressure,target,1-Math.exp(-dt*(pressing?23:5.3)));
  s.angle=lerp(s.angle,s.turn,1-Math.exp(-dt*9));
  s.influence=(s.steer||0)*smooth(.49,.08,at-s.at);
  const ear=rig.face.ears.indexOf(s.hit.parent);
  // A lightly damped return, integrated in substeps on slow displays.
  for(let i=0;i<2;i++){
    const load=ear===i?target:0;
    let left=dt;
    while(left>.00001){
      const h=Math.min(left,1/100);
      s.speed[i]+=((load-s.ear[i])*315-s.speed[i]*(load?29:13.5))*h;
      s.ear[i]+=s.speed[i]*h;
      left-=h;
    }
    const k=clamp(s.ear[i],-.236,.96);
    const e=rig.face.ears[i],side=i?1:-1;
    const [across,rear]=s.bends?.[i]||[side*.47,.83];
    const drop=rig.S.drop;
    const depth=clamp(.58+.57*Math.abs(s.hit.local?.y||0),.65,1);
    const drive=k*depth;
    e.rotation.x+=drive*rear*(drop?.24:-.648);
    e.rotation.z+=drive*across*(drop?.17:-.54);
    e.userData.bend?.value.set(across*drive*(drop?.087:.249),
      drive*(drop?.069:-.23),-rear*drive*(drop?.102:.249));
    if(!drop)e.scale.y*=1-drive*.082;
  }
  const pressure=s.pat&&accepted?.37*s.pressure+1.56*(at-s.pulse<.63?s.displacement||0:0):s.pressure;
  if(Math.abs(pressure)>.001){
    const q=contactWorld(s.hit,rig,s.hit.part);
    if(s.hit.part==='ear' && s.hit.parent.userData.bend){
      const y=smooth(.06,1.15,Math.abs(s.hit.local.y));
      q.copy(s.hit.parent.localToWorld(s.hit.local.clone().addScaledVector(s.hit.parent.userData.bend.value,y)));
    }
    brush.press.value.set(q.x,q.y,q.z,clamp(pressure,-.5,1.38));
    if(brush.pat&&accepted&&s.pat&&at-s.pulse<.43&&
       ['back','body','flank','rump'].includes(s.elastic)){
      const k=(brush.contactFrame?.value.w||1)*rig.root.scale.y;
      const flank=s.elastic==='flank',back=s.elastic==='back';
      const radius=(flank?.64:back?.59:.5)*k;
      // The side of a standing waist sits farther inside the pick volume
      // than the spine. Leave enough depth for a softer flank on thin coats.
      const depth=clamp(s.displacement||0,-.38,.76)*(flank?.224:back?.17:.128)*k;
      brush.pat.value.set(radius,0,0,depth);
    }
    if(brush.strokeDir) {
      const direction=s.direction.clone().transformDirection(s.hit.parent.matrixWorld);
      brush.strokeDir.value.copy(direction).multiplyScalar(s.influence||0);
    }
  }else brush.press.value.w=0;
  if(a.action==='shake' && a.motionU>.28)s.rough=0;
  if(s.rough>.01 && s.patch){
    brush.ruffle.value.set(s.patch.x,s.patch.y,s.patch.z,s.rough);
    if(at-s.tangled>22||a.mods.sleeping)s.rough*=Math.exp(-dt*1.65);
  }else brush.ruffle.value.w=0;
  if(!s.shaking&&s.rough<=.01&&s.pressure<=.001&&at-s.at>1.43) {
    for(const ear of rig.face.ears)ear.userData.bend?.value.set(0,0,0);
    a.stroke=null;
  }
}
