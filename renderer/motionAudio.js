// Follow actual motion so slow, repeated or interrupted jumps and meals do
// not make sounds at the wrong time. All angles and distances are from the rig.
const leaps = new Set(['hop','pounce','play','tease','tailplay','invite','dance','pom','bat_ball']);
const swing = new Set([...leaps,'shake','run','wander','wave','come','roll','stalk','dig','scratch','duck','glass_single','glass_pair','glass_high','reach_out','shake_hands']);
const calling = new Set(['meow','howl','talk_back','bark','hiss','growl']);
const faces = new Set(['calling','pleading','laugh']);
export const motionClips = ['tinkle','jingle','chime','cat_yawn','dog_yawn',
  'paw_soft','paw_wood','paw_dog','paw_pad','lap','crunch','land','sisal','keytap'];
export class MotionCues {
  constructor(event, dog, direct) {
    this.event=event;
    this.id = event.actionId;
    this.dog = dog;
    this.direct = direct;
    this.say = !!event.say && !['pet','pat','nuzzle','sleep','feed','water','groom','yawn','shake',
      'sneeze','dig','dance','meow','bark','howl','hiss','growl'].includes(this.id);
    this.chat = !!event.chat;
    this.peak = 0;
    this.bells = this.feeds = this.landings = 0;
    this.angle = null;
    this.lastBell = this.lastMeal = -10;
  }
  sample(actor, time, prefs, emit) {
    const p = actor.lastPose, id = this.id;
    if (!p || actor.action !== id || p.sleep > 0.5 || actor.mods?.sleeping) return;
    const voice = calling.has(id) || (prefs.replies && (this.say || faces.has(actor.expression)));
    if (!this.vocal && p.jaw > 0.148 && voice && id !== 'yawn' && id !== 'groom' &&
        id !== 'feed' && id !== 'water' && id !== 'pant' && !(p.tongue > 0.05)) {
      this.vocal = true;
      emit({ voice: true, actionId: id==='talk_back' ? 'howl' : calling.has(id) ? id : 'reply', chat: this.chat });
    }
    if (!this.yawn && id === 'yawn' && p.jaw > 0.5) {
      this.yawn = true;
      emit({ clip:this.dog ? 'dog_yawn' : 'cat_yawn', level:this.dog ? 0.29 : 0.38, rate:this.dog ? 0.83 : 0.94 });
    }
    if (id==='keyboard'&&p.tapKeys>.36) {
      for(const side of ['pawL','pawR']){
        if(p[side]>.104)this[side]=true;
        if(this[side]&&p[side]<.042){
          this[side]=false;
          emit({clip:'keytap',level:.17,rate:1.13+Math.sin(49*time)*.067});
        }
      }
    }
    if(id==='sharpen_claws' && p.claw>.7 && p.digLift<-.105 && time-(this.rakeAt??-1)>.48){
      this.rakeAt=time;
      emit({clip:'sisal',level:.207,rate:1.17+.14*Math.sin(7*time)});
    }
    if (leaps.has(id)) {
      this.peak = Math.max(this.peak, p.jump || 0);
      if (this.peak > 0.16 && p.jump < 0.065) {
        const clips = this.dog ? ['paw_dog','paw_pad','land'] : ['paw_soft','paw_wood'];
        const clip = clips[this.landings++ % clips.length];
        emit({clip, rate:this.dog ? 0.94 : 1.04, level:0.26 + 0.13 * Math.min(1,this.peak)});
        this.peak = 0;
      }
    }
    if (id === 'feed' || id === 'water') {
      const drinking = id === 'water';
      if (p.dine > 0.57 && p.bite > 0.45 && this.feeds < 2 && time - this.lastMeal > (drinking ? 1.92 : 1.44)) {
        this.lastMeal = time;
        emit({ clip:drinking ? 'lap' : 'crunch', level:drinking ? 0.33 : 0.31,
          rate:(this.dog ? 0.96 : 1.05) + 0.044 * this.feeds++ });
      }
    }
    if (!prefs.chimes || actor.rig?.S?.charm !== 'bell' || !swing.has(id) || this.bells >= 2) return;
    const r = actor.rig.charm.rotation;
    if (this.angle === null) this.angle = { x:r.x,z:r.z };
    const excursion = Math.hypot(r.x - this.angle.x,r.z - this.angle.z);
    if (time - this.lastBell > 1.23 && (excursion > 0.145 || p.jump > 0.26 ||
        (id === 'shake' && actor.motionU > 0.17 && actor.motionU < 0.53))) {
      this.lastBell = time;
      this.bells++;
      const clip = id === 'shake' ? 'chime' : p.jump > 0.26 || excursion > 0.28 ? 'jingle' : 'tinkle';
      emit({clip, rate:1.015 - 0.037*this.bells, level:clip === 'chime' ? 0.18 : 0.24});
      this.angle = { x:r.x,z:r.z };
    }
  }
}
