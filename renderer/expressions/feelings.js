import {clamp,lerp,smooth} from '../math.js';

// These signals sit over a quiet base pose, never a second skeleton. A
// startle is remembered for a few seconds even if a stroke ends the scene.
const still=new Set(['idle','daze','loaf','loaf_paws','stand','sit','lie','look','chin_rest','listen','company','sunbathe','gaze','head_tilt','slow_blink']);
const canComfort=new Set(['pet','pat','nuzzle','rub']);
const bump=(t,at,r)=>Math.exp(-(((t-at)/r)**2));
const wave=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
const gestures=new Set(['startled','wary','relieved','bashful','disappointed']);

function cautious(p,t,k,side,dog){
  const sniff=bump(t,.64,.159)+.82*bump(t,1.01,.14);
  p[side>0?'earR':'earL']-=.178*k;
  p[side>0?'earL':'earR']+=k*(.162+.113*bump(t,.71,.13));
  p.headZ+=k*(.097*sniff-.045);
  p.nod+=k*(.057+.055*sniff);
  p.gazeX+=k*side*.089;
  p.pupil+=k*.213;
  p.smile*=1-k*.847;
  p.tilt+=side*k*(dog?.109:.081);
}
function release(p,t,k,dog,speaking){
  // The exhale settles the shoulders first, followed by one slow blink.
  const sigh=wave(t,0,.37,.54,1.18);
  p.headY-=k*.079*sigh;
  p.nod+=k*(.097*sigh-.048);
  p.earBack-=.116*k;
  p.eyes*=1-k*((dog?.71:.973)*wave(t,.14,.58,.82,1.36));
  p.smile=lerp(p.smile,dog?1.06:.68,k);
  if(dog){
    if(!speaking){p.jaw+=k*.125;p.tongue+=k*.142;}
    p.wag+=.323*k*Math.sin(8.1*t);
  }else p.tailLift+=.156*k;
}
function response(p,id,t,k,side,dog,speaking){
  if(id==='wary')cautious(p,t,k,side,dog);
  if(id==='relieved')release(p,t,k,dog,speaking);
  if(id==='bashful'){
    // Avert the eyes before turning, peek back without straightening up.
    const peek=smooth(1.21,1.68,t);
    p.look+=k*.287*side;
    p.tilt-=k*.094*side;
    p.gazeX+=k*side*(.108-.278*peek);
    p.gazeY+=k*(-.07+.135*peek);
    p.nod+=.137*k;
    p.smile+=.41*k;
    p.eyes*=1-k*(.26+.64*bump(t,.69,.28));
    p[side<0?'earR':'earL']+=.128*k;
  }
  if(id==='disappointed'){
    const sink=smooth(.04,.52,t);
    p.headY-=.095*k*sink;
    p.nod+=.193*k*sink;
    p.eyes*=1-.32*k;
    p.gazeY+=k*(-.112+.235*smooth(1,1.55,t));
    p.ears+=(dog?.211:.163)*k;
    p.smile=lerp(p.smile,-.17,k);
    p.brow+=.244*k;
    p.tailLift-=.228*k;
    p.wag*=1-.884*k;
  }
}

// A hard start only follows a visible stimulus. A wary model hint or a
// skipped invitation can express hesitation without replaying a fright.
export function startle(actor,strength=1,side=1,elapsed=0){
  if(actor.mods?.sleeping || actor.mods?.sick || actor.vitals?.quiet ||
    actor.drag?.active || actor.encounter || actor.stroll || actor.yarn || actor.touch ||
    !still.has(actor.action))return false;
  const now=actor.now??0;
  if(actor.alarm && now-actor.alarm.at<5)return false;
  const quick=['lively','mischievous','goofy'].includes(actor.personality);
  actor.alarm={at:now-elapsed,side:side<0?-1:1,k:clamp(strength),rate:quick?1.16:actor.personality==='clingy'?.91:1};
  return true;
}
export function feelings(actor,p,ctx,speaking){
  const {dog,drop}=actor.rig.S;
  const age=actor.now-actor.start;
  const preview=actor.facePreview, m=actor.moment;
  const open=still.has(ctx.action), petting=canComfort.has(ctx.action);
  const unsafe=actor.mods.sleeping||actor.mods.sick||actor.vitals.quiet&&!actor.vitals.recovering||p.sleep>.02||actor.encounter||
    actor.drag.active||actor.stroll||actor.yarn||actor.shot||actor.carried>.01||actor.cursorVisit;
  if(unsafe){actor.alarm=null;return;}
  // Short pulses are anchored to their own clocks, never frame counts.
  const flight=actor.flight?.t;
  let hair=0;
  if(flight!=null) hair=.84*wave(flight,1.27,1.71,2.24,3.1)+.67*wave(flight,5.74,6.14,6.47,7.64);
  if(['hiss','growl'].includes(ctx.action))hair=.79*wave(ctx.u,0,.21,.51,.98);
  if(actor.touch?.style==='dodge')hair=.43*wave(age,0,.148,.26,1.05);
  const manual=gestures.has(preview?.fragment);
  const id=manual?preview.fragment:m?.feeling||(!m&&actor.tone?.emotion);
  const t=manual?age%6.4:m?.feeling?m.since:age;
  const power=clamp(manual?preview.strength??1:m?.feeling?1:actor.tone?.strength??.78);
  const side=m?.side||Math.sign(actor.tone?.direction)||1;
  if(!open&&!petting)actor.alarm=null;
  let alarm=actor.alarm;
  if(manual&&id==='startled'&&open)alarm={at:actor.now-t,k:power,rate:1,side};
  if(alarm){
    const now=actor.now, a=(now-alarm.at)*alarm.rate;
    const gentleTouch=(petting && !['dodge','dislike','annoyed'].includes(actor.touch?.style)) ||
      (actor.stroke && actor.stroke.at>=0 && actor.ambientTime-actor.stroke.at<.22 && actor.touch?.style!=='dodge');
    if(gentleTouch&&alarm.comfort==null&&a<3.5)alarm.comfort=now;
    const soothed=alarm.comfort==null?-1:now-alarm.comfort;
    const tension=1-smooth(0,.62,soothed);
    const k=alarm.k*tension;
    const flinch=wave(a,0,.127,.33,.86)*k;
    const braced=wave(a,.025,.346,1.03,2.64)*k;
    const watch=wave(a,.107,.379,1.27,2.61)*k;
    const curious=wave(a,1.24,1.87,2.58,3.53)*k;
    const exhale=soothed<0?a-2.86:soothed-.13;
    hair=Math.max(hair,k*wave(a,.062,.31,1.29,2.99));
    if(open&&!actor.touch){
      // Stay planted. A cat makes itself broadside, a dog rocks back
      // and lowers its head. Keep the feet and the tail on the same side.
      const weight=braced*(dog?.79:1);
      for(const c of ['lie','loaf','cuffs','nest','curl','bow'])p[c]*=1-weight;
      p.stand=lerp(p.stand,1,weight);
      p.yaw=lerp(p.yaw,alarm.side*(dog?.37:.91),weight);
      p.look=lerp(p.look,-alarm.side*(dog?.09:.354),weight);
      p.arch=lerp(p.arch,dog?.028:.596,weight);
      p.headZ-=.177*flinch;
      p.headZ-=.055*watch;
      p.earL+=.092*watch*alarm.side;
      p.earR-=.092*watch*alarm.side;
      p.tailLift-=.145*watch;
      p.headY+=.07*flinch-(dog?.157:.036)*braced;
      p.nod+=.094*braced-.12*flinch;
      p.brace=braced;
      p.braceSide=-alarm.side;
      p.wag*=1-braced;
      p.pupil+=.65*watch;
      p.eyes=lerp(p.eyes,1,watch)*(1-.85*alarm.k*bump(a,.081,.043));
      p.earBack-=.412*watch;
      p.ears+=(drop?.097:.319)*watch;
      p.smile=lerp(p.smile,.017,watch);
      if(!speaking){p.jaw*=1-watch;p.tongue*=1-watch;}
      cautious(p,a-1.45,curious,alarm.side,dog);
    }
    const relief=wave(exhale,0,.4,1.34,2.29)*(soothed<0?.8:1);
    if(relief)release(p,exhale,relief,dog,speaking);
    if(!manual&&exhale>2.29)actor.alarm=null;
  }else if(open&&!actor.touch&&gestures.has(id)&&t>=0){
    response(p,id,t,wave(t,0,.36,1.72,2.69)*power,side,dog,speaking);
  }
  p.hackles=hair*(dog?.47:1);
  p.tailPuff=hair*(dog?.086:actor.breed==='ragdoll'?.81:1);
}
