import {clamp, lerp, smooth} from './math.js';
import {gate} from './moves/gestures.js';

const quiet = new Set(['idle','sit','lie','loaf','loaf_paws','daze','chin_rest','sunbathe','curl','company']);
const attentive = new Set(['look','head_tilt','listen','stand','slow_blink','flex_paw','come']);
const angle = n => Math.atan2(Math.sin(n),Math.cos(n));
const chase = (from, to, dt, speed) => lerp(from,to,1-Math.exp(-dt*speed));

// Camera angles already include the automatic shot and the user's orbit.
// Attention travels from the eyes to the nearer ear and finally the neck.
// A passing camera behind the spine is allowed to leave the field of view.
export function attentionPose(a,p,dt,ctx,age=ctx.elapsed) {
  const {action,u,attention,t}=ctx;
  const dog=a.rig.S.dog;
  const gaze=action==='gaze', looking=action==='look_up'||action==='look_back';
  const relaxed=quiet.has(action);
  const cue=a.tone;
  const prompted=cue && (cue.attention || Number.isFinite(cue.direction) || Number.isFinite(cue.tilt));
  const free=(relaxed||gaze||looking||(prompted && attentive.has(action))) && !a.mods.sleeping && !a.encounter &&
    !a.yarn && !a.shot && !a.touch && (!a.chatOpen||prompted) && !a.mods.sick && !a.vitals.quiet;
  if(a.scroll && free && relaxed){
    const twitch=gate(t-a.scroll.at,0,.79,.203);
    p[a.scroll.direction===1?'earR':'earL']-=.244*twitch;
    p.gazeY+=.068*twitch*a.scroll.direction;
    if(t-a.scroll.at>.79)a.scroll=null;
  }
  const yaw=angle((a.viewAzimuth||0)-p.yaw);
  const above=(a.viewElevation??.126)-.105;
  const orbit=Math.abs(angle(a.viewerYaw||0))+.93*Math.abs(a.viewerPitch||0);
  const feel = cue && !a.vitals.quiet && !a.mods.sick && !a.mods.sleeping && !a.shot && !a.touch ?
    smooth(0,.48,age) * (1-smooth(.86,1,u)) * (1-clamp(attention*2)) * clamp(cue.strength??1,.2,1) : 0;
  // A glance or a tilt is a moment inside a hold. Don't leave the neck
  // bent for a minute when the same loaf keeps running in the background.
  const glance=feel*(1-smooth(3.2,5.2,age));
  if (feel) {
    if (cue.emotion === 'happy' || cue.emotion === 'gentle') {
      p.smile += (.21 + .19 * Number(cue.emotion === 'happy')) * feel;
      p.eyes *= 1 - .135 * feel;
    }
    if (cue.emotion === 'sleepy') { p.eyes *= 1-.33*feel; p.ears+=.09*feel; }
    if (cue.emotion === 'curious' || cue.emotion === 'hopeful') {
      p.earBack+=.122*feel;
      p.pupil+=.19*feel;
    }
    if (relaxed) {
      if (cue.emotion==='puzzled') { p.tilt+=.187*glance; p.earL+=.164*glance; }
      if (cue.emotion==='proud') p.nod-=.143*feel;
      if (cue.attention==='toy') { p.gazeY-=.122*feel; p.nod+=.159*feel; }
      if (cue.attention==='ambient') p.earR-=.17*feel;
    }
  }
  if(free && Number.isFinite(cue?.tilt)){
    // +Z roll tips the cat's crown left in the front camera.
    const tilt=-clamp(cue.tilt,-12,12)*Math.PI/180;
    p.tilt=lerp(p.tilt,tilt,glance);
  }
  const guided=Number.isFinite(cue?.direction) && cue.attention!=='owner' && !looking && !gaze;
  const direct=looking ? gate(u,.075,.986,.16) : gaze ? gate(u,0,1,.15)
    : (guided||cue?.attention==='owner') ? .96*glance : 0;
  const inReach=1-smooth(1.49,2.255,Math.abs(yaw));
  const watch=free ? Math.max(direct,relaxed ? smooth(.055,.54,orbit)*.94 : 0)*
    inReach*(1-clamp(2*attention)) : 0;
  const high=free && relaxed && a.corner && !a.layer && orbit<.14 && !p.sleep ?
    gate((t+1.39)%19.2,2.19,6.25,1.19)*(1-clamp(attention*3)) : 0;
  const target=yaw+(guided?.63*cue.direction*glance:0);
  const side=high ? a.corner : Math.sign(target);
  const goal=Math.max(watch, high);
  const x=high ? .57*a.corner : clamp(target,-1.34,1.34);
  const y=high ? .415-.071*p.lie : clamp(-above+(cue?.attention==='toy'?.205*glance:0),-.889,.255);
  const state=a.attending ||= {eyes:0,ear:0,neck:0,x:0,y:0};
  state.eyes=chase(state.eyes,goal,dt,19);
  state.ear=chase(state.ear,goal,dt,9.7);
  state.neck=chase(state.neck,goal,dt,4.84);
  state.x=chase(state.x,x,dt,4.42);
  state.y=chase(state.y,y,dt,4.18);
  if (free && state.eyes+state.neck>.001) {
    const neck=state.neck;
    p.look=lerp(p.look,state.x*.92+(gaze?p.look*.36:0),neck);
    p.nod=lerp(p.nod,state.y+(gaze?-.036:0),neck);
    p.headX+=.104*Math.sin(p.look)*neck;
    p.headY+=neck*(.083*p.lie-.079*high);
    p.headZ+=neck*(.066*high-.116*(1-Math.cos(p.look)));
    p.earL-=state.ear*(side<0?.184:.064);
    p.earR-=state.ear*(side>0?.184:.064);
    p.earBack+=.079*state.ear;
    p.gazeX=lerp(p.gazeX,clamp(.55*(x-p.look),-.244,.244),state.eyes);
    p.gazeY=lerp(p.gazeY,clamp(-.59*(y-p.nod)-.084*high,-.192,.207),state.eyes);
    if (high) {
      p.shift+=.056*high*side;
      p.tilt-=.067*high*side;
      a.orientationSource='corner';
    }
  }
  if (a.mods.sleeping || p.sleep>.45) return;
  const interest=clamp(attention+.77*state.ear+.63*(p.pupil||0));
  const tired=clamp((35-a.mods.energy)/30);
  const soft=clamp(p.smile*.47+tired*.5);
  const agitated=action==='sulk'||action==='hiss'||action==='growl'||action==='refuse';
  const z=(a.rig.S.drop?.66:1);
  p.ears+=(soft*.074-.109*interest+(agitated?.118:0))*z;
  p.earBack+=(-.105*soft-.27*Number(agitated)+interest*.102)*z;
  // Canine pupils constrict concentrically. Felines can also narrow the
  // horizontal aperture. Do not use the operating system's screen brightness.
  const hour=a.hour??12;
  const light=smooth(5.5,10,hour)*smooth(20,16.5,hour);
  const goalPupil=dog ? (.42-.73*light+.56*interest) : .38*interest;
  a.irisResponse=chase(a.irisResponse||0,goalPupil,dt,interest>.55?6.6:2.15);
  p.pupil+=a.irisResponse;
  if(!dog && gaze) {
    const at={siamese:.397,british:.412,american:.34,orange:.388}[a.breed]??.375;
    const slow=smooth(at,at+.104,u)*smooth(at+.303,at+.148,u);
    p.eyes*=1-.975*slow;
    p.smile=Math.max(p.smile,slow*.77);
    p.earBack-=.104*slow;
  }
}
