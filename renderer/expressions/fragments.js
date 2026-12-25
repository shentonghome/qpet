import {clamp,lerp,smooth} from '../math.js';
import {gate} from '../moves/gestures.js';

// All times are seconds within a phrase. A word can borrow an ear while
// eye contact continues. Food, speech and sleep keep exclusive channels.
const words={
  listen:{channel:'ears',start:0,span:.99,fade:.219,apply(p,k,side,dog){
    p[side>0?'earR':'earL']-=k*(dog?.166:.232);
    p.earBack+=.105*k;
  }},
  find:{channel:'gaze',start:.18,span:2.76,fade:.452,apply(p,k){
    p.gazeX=lerp(p.gazeX,0,.78*k);
    p.gazeY=lerp(p.gazeY,.061,.7*k);
    p.pupil+=k*.16;
  }},
  blink:{channel:'eyes',start:1.08,span:1.593,fade:.71,apply(p,k,side,dog){
    p.eyes*=1-(dog?.64:.989)*k;
    p.brow*=1-.76*k;
  }},
  soften:{channel:'mouth',start:.591,span:2.454,fade:.741,apply(p,k,side,dog){
    p.smile=lerp(p.smile,dog?1.115:.794,k);
    p.corners+=k*(dog?.414:.094);
    p.jaw*=1-.59*k;
  }}
};
const phrases={hello:['listen','find','blink','soften'],blink:['blink'],listen:['listen'],soften:['soften']};
const quiet=new Set(['sit','idle','loaf','loaf_paws','lie','chin_rest','company','sunbathe','look_back','look_up']);
export function facePhrase(actor,p,ctx,speaking) {
  const {tone,facePreview:preview}=actor;
  if(actor.mods.sleeping||p.sleep>.08||ctx.action==='sleep'||p.sideRest>.09)return;
  if(preview?.face){
    const face=actor.moves.expression({...ctx,action:'idle',forcedFace:preview.face});
    const f=clamp(preview.strength??1);
    for(const key of ['pupil','ears','eyes','smile','brow','corners','jaw','tongue']){
      if((key==='jaw'||key==='tongue')&&(speaking||p.dine||p.wash||p.lick||ctx.action==='play'))continue;
      p[key]=lerp(p[key],face[key],f);
    }
  }
  const event=actor.greeting;
  const elapsed=event?actor.ambientTime-event.at:Infinity;
  if(elapsed>3.5)actor.greeting=null;
  const kind=preview?.fragment || (quiet.has(ctx.action)&&!actor.vitals.quiet && !actor.touch &&
    ((event&&elapsed<=3.5)||tone?.attention==='owner'&&['gentle','happy'].includes(tone.emotion))?'hello':null);
  if(!kind||!Object.hasOwn(phrases,kind))return;
  const t=preview?.fragment?ctx.elapsed%4.15:event?elapsed:ctx.elapsed;
  const k=clamp(preview?.strength??tone?.strength??1);
  for(const id of phrases[kind]){
    const word=words[id];
    if(word.channel==='mouth'&&(speaking||p.dine||p.wash||p.lick||p.jaw>.39))continue;
    if(word.channel==='eyes'&&ctx.action==='wink')continue;
    const start=kind==='hello'?word.start:.12;
    const weight=k*gate(t,start,start+word.span,word.fade);
    if(weight>0)word.apply(p,weight,event?.side||actor.round?.side||1,actor.rig.S.dog);
  }
}

const pulse=(t,at,width)=>Math.exp(-(((t-at)/width)**2));
const roll=n=>{const x=Math.sin(n*183.153+201.765)*43758.53;return x-Math.floor(x);};
// The same nap can be resumed after reopening without replaying its first dream.
export function dreamAt(seconds,seed=.5) {
  if(seconds<84)return null;
  const slot=Math.floor((seconds-84)/414);
  const s=seed*701+slot*71;
  if(roll(s)>.444)return null;
  const t=seconds-84-slot*414-175*roll(s+1);
  if(t<0||t>=4.88)return null;
  return {slot,t,kind:['chase','snack','owner'][Math.floor(3*roll(s+2))]};
}
export function dreamPose(actor,p,ctx){
  actor.dream=null;
  if(ctx.action!=='sleep'||actor.touch||actor.drag.active||actor.chatOpen||actor.encounter)return;
  const since=actor.now-actor.nextDream;
  const dream=since>=0&&since<4.88?{t:since,kind:'owner',slot:actor.nextDream}:dreamAt(actor.now-(actor.sleepStart??actor.now),actor.vitals.seed);
  if(!dream || p.sleep<.62 || (p.flip && Math.abs(Math.sin(p.flip*2))>.89))return;
  const {t,kind}=dream;
  actor.dream=dream;
  const taps=pulse(t,1.25,.154)+.822*pulse(t,1.719,.187);
  const settle=gate(t,1.67,4.49,1.078);
  const free=(1-.81*(actor.tuckWeight||0))*(1-p.sideRest);
  if(kind==='chase'){
    p.pawR+=.081*free*taps;
    p.pawL+=.042*free*pulse(t,1.507,.158);
    p.earL-=.147*taps;
    p.wag+=.156*free*settle;
  }else if(kind==='snack'){
    p.jaw+=.16*taps+.094*pulse(t,2.189,.211);
    p.nod+=.026*taps;
    p.corners+=.112*settle;
  }else{
    p.jaw+=.185*gate(t,1.022,2.352,.436);
    p.earR+=.099*taps;
    p.smile+=.412*settle;
  }
  p.eyes=0;
}
