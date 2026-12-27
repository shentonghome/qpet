// A short notification is not a listening session. Both signal loss
// and a stopped player return the score to its usual level gradually.
const stale=12500;
export class Listening {
  constructor(random=Math.random) {
    this.random=random;
    this.next=0;
    this.reset();
  }
  reset(){
    this.first=null;
    this.last=-Infinity;
    this.samples=0;
    this.active=false;
    this.waitUntil=0;
  }
  // Android samples media activity every ten seconds in a floating window.
  // After a mount or unlock, don't revive the score before a fresh reading.
  surface(floating,now=Date.now()){
    if(!!this.floating===floating)return;
    this.floating=floating;
    this.reset();
    if(floating)this.waitUntil=now+stale;
  }
  get pending(){
    return !!this.floating&&!!(this.waitUntil||this.samples&&!this.active);
  }
  receive(signal,ownAudio,now=Date.now()){
    if(typeof signal?.active!=='boolean'&&!(Number.isInteger(signal?.players)&&signal.players>=0))return;
    this.waitUntil=0;
    // Android anonymises stream owners. Reserve one player for the shared
    // Web Audio context and skip ambiguous single-stream observations.
    const on=signal.active===true || (Number.isInteger(signal.players)&&signal.players>(ownAudio?1:0));
    if(!on){
      if(this.floating)return this.reset();
      this.first=null;
      this.samples=0;
      return;
    }
    if(now<this.last||now-this.last>(this.floating?stale:6500))this.reset();
    if(this.first===null)this.first=now;
    this.last=now;
    if(++this.samples>=3 && now-this.first>=7200)this.active=true;
  }
  tick(actor,enabled,busy,now=Date.now()){
    if(!enabled){this.reset();return false;}
    if(this.waitUntil>now&&this.waitUntil-now<=stale)return false;
    if(this.waitUntil||now<this.last||now-this.last>stale)this.reset();
    if(!this.active || busy || !actor || actor.touch || now<this.next ||
       !['sit','idle','stand','lie','loaf','loaf_paws','daze','look'].includes(actor.action))return this.active;
    this.next=now+600000+this.random()*480000;
    if(this.random()<(actor.rig.S.dog?.82:.67)){
      actor.heardMusic=actor.now;
      actor.heardSide=this.random()<.5?-1:1;
    }
    return true;
  }
}

export function listeningPose(actor,p) {
  const t=actor.now-actor.heardMusic;
  if(!(t>=0&&t<3.5)||actor.touch||p.sleep>.05||actor.mods.sleeping)return;
  const lean=Math.sin(Math.PI*t/3.5)**2;
  const flick=t<1.5?Math.sin(Math.PI*t/1.5)**2:0;
  const side=actor.heardSide;
  const dog=actor.rig.S.dog;
  p.earL+=(side>0?-.23:.09)*flick-.045*lean;
  p.earR+=(side<0?-.23:.09)*flick-.045*lean;
  p.tilt+=side*(dog?.105:.055)*lean;
  p.gazeX+=side*.125*lean;
}
