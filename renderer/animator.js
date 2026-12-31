import { react } from './keepsakes.js';
import { easeArrival, glance, sampleLayer, startLayer, watchVisitor } from './posture.js';
import americanMoves from './moves/american.js';
import siameseMoves from './moves/siamese.js';
import britishMoves from './moves/british.js';
import orangeMoves from './moves/orange.js';
import huskyMoves from './moves/husky.js';
import goldenMoves from './moves/golden.js';
import { catalog } from './catalog.js';
import { dailyMoves } from './daily.js';

import { pupilWidth, sleepingPose, respondToTouch, dine, replyBeats, speak } from './rhythm.js';
import { ProceduralBody } from './actor.js';
import { gate as gateTouch, gaze as meetEyes } from './moves/gestures.js';
import { progress, character, dogMouth } from './vitality.js';
import {dailyLocks,startDaily,sampleDaily} from './daily.js';
import {startledPose} from './flight.js';
import {brushShake,rebound} from './strokes.js';
import { visitPose } from './cursorVisit.js';
import { listeningPose } from './listening.js';
import { HappyTail } from './happyTail.js';
import {feelings} from './expressions/feelings.js';
import { facePhrase, dreamPose } from './expressions/fragments.js';
import { liftPose } from './moves/littleThings.js';
import { attentionPose } from './attention.js';
import { Habits } from './habits.js';
import {homeGesture} from './atHome.js';
import { smooth, clamp, lerp } from './math.js';

const MOVES = {
  siamese: siameseMoves,
  british: britishMoves,
  orange: orangeMoves,
  american: americanMoves,
  husky: huskyMoves,
  golden: goldenMoves
};
for(const b of catalog.breeds) {
  if(MOVES[b.id])continue;
  const base=MOVES[b.family];
  const [tempo,gaze,ears,smile]={
    calico:[1.035,.143,.079,.073],tuxedo:[.981,.111,-.045,.021],
    ragdoll:[.851,.057,.039,.057],devon:[1.181,.166,-.073,.098],
    bichon:[1.106,.152,.131,.095],collie:[1.022,.068,-.055,.011],
    samoyed:[.924,.071,.056,.264],shiba:[.947,-.05,-.021,.072],yorkie:[1.14,.059,.043,.109]
  }[b.id];
  const actions={...base.actions,...dailyMoves(b.id)};
  delete actions.howl;
  const familySignature=catalog.byId[b.family].signature;
  if(familySignature!=='glass_high')delete actions[familySignature];
  actions.gaze=ctx=>meetEyes(ctx,b.id);
  MOVES[b.id]={...base,actions,
    ambient:{...base.ambient,breathRate:base.ambient.breathRate*tempo,tailRate:base.ambient.tailRate*tempo},
    gait:{...base.gait,walkHz:base.gait.walkHz*tempo,runHz:base.gait.runHz*tempo},
    expression(ctx) {
      const face=base.expression(ctx);
      if(!['sleep','sad','angry','annoyed','sleepy'].includes(face.name)){
        face.pupil+=gaze;face.ears+=ears;face.smile+=smile;
        if(b.id==='samoyed')face.corners+=.42;
      }
      return face;
    }
  };
}

const quiet = new Set(['chin_rest', 'sleep', 'curl', 'lie', 'loaf','loaf_paws','company','belly_sun','paws_sleep','nod_off','sunbathe', 'roll', 'wake']);
const faceLocks = new Set([
  ...dailyLocks,
  'sleep',
  'wake',
  'pat',
  'pet',
  'flex_paw',
  'curl',
  'sunbathe',
  'roll',
  'groom',
  'knead',
  'scratch',
  'sharpen_claws',
  'invite',
  'gaze',
  'dance',
  'stalk',
  'welcome_wag',
  'nuzzle',
  'rub',
  'nose_touch',
  'peekaboo',
  'shake',
  'feed',
  'water',
  'heal',
  'bathe',
  'dig',
  'howl',
  'sneeze',
  'hiss',
  'growl',
  'refuse',
  'wander',
  'run',
  'pounce',
  'tease',
  'play'
]);
const bodyLocks = new Set([...faceLocks, 'hop', 'come', 'tailplay', 'play_bow', 'wave']);
const channels = `cheekBrush airTap tapKeys joinPaws prayerDip handshake offerSide offerHeight lifted suspendedSwing cuffs sideRest restRoll restHips restRelease restHead sideSleep sun hideEyes dropPaw ballAim shift riseOnHinds hipShift forward snuffle claw knock press closeUp nest bellyUp arch dine sip bite stand lie loaf bow reach curl sleep walk run yaw x z sway bounce flip tumbling pitch land jump tuck
 headX headY headZ look nod tilt pawL pawR digReach digLift swatL swatR give wash lick scratch itch wave waveShift waveReach wrist ripple
 eyes smile jaw tongue brow corners pupil wink ears earBack earL earR ask gazeX gazeY wag tailLift tailFan breath`;
const neutral = Object.fromEntries(channels.split(/\s+/).map((k) => [k, 0]));
function add(p, extra) {
  if (extra) for (const key in extra) p[key] = (p[key] || 0) + extra[key];
}
function shortArc(a, b) {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

// The scheduler owns duration. A one-shot may start briskly and take more
// time settling, but its final frame (including a landing) must always fit.
const moving = new Set(['wander','run']);
function directGesture(p, ctx, tone) {
  if (!tone) return;
  const k = Number.isFinite(tone.strength) ? clamp(tone.strength,.2,1) : 1;
  if (ctx.action==='wave') {
    // Keep the planted limb and the load transfer at full strength. Only
    // the wrist arc and the reach soften for a more tentative greeting.
    p.ripple*=k;
    p.wrist*=k;
    p.waveReach*=.75+.25*k;
    if(tone.paw===1){
      for(const key of ['wave','waveShift','waveReach','look','tilt','headX']) p[key]*=-1;
      [p.earL,p.earR]=[p.earR,p.earL];
    }
  } else if (ctx.action==='knead') {
    p.pawL*=k;
    p.pawR*=k;
    p.sway*=k;
    if(tone.paw===1){
      [p.pawL,p.pawR]=[p.pawR,p.pawL];
      p.sway*=-1;
    }
  } else if (ctx.action==='come' && Number.isFinite(tone.direction)) {
    const side=clamp(tone.direction,-1,1), turn=gateTouch(ctx.u,0,1,.31);
    p.x+=.37*side*smooth(0,1,ctx.u);
    p.yaw+=.34*side*turn;
    p.look-=.21*side*turn;
  }
}
export class PetAnimator {
  constructor(rig, def, clock = () => performance.now() / 1000) {
    this.rig = rig;
    this.avatar=rig.avatar||new ProceduralBody(rig,def?.species);
    this.def = def || {};
    this.breed = (def && def.breed) || 'siamese';
    this.moves = MOVES[this.breed] || MOVES.siamese;
    this.layer = null;
    this.familiarity = 0;
    this.action = 'idle';
    this.actionLabel = '';
    this.start = 0;
    this.dur = 1;
    this.hold = false;
    this.loop = false;
    this.mode = 'once';
    this.cycleDur = 1;
    this.now = 0;
    this.pointer = { x: 0, y: 0 };
    this.mods = { sick: false, sleeping: false, energy: 100, mood: 75, hunger: 0, thirst: 0 };
    this.personality = 'clingy';
    this.vitals = { awake: 1 };
    this.clock = clock;
    this.phase = 0;
    this.phaseOffset = 0;
    this.rate = 1;
    this.habits = new Habits(this.moves.habits);
    this.ptrX = this.ptrY = 0;
    this.respiration = 0;
    this.fatigue = 0;
    this.ambientTime = 0;
    this.sleepStart = null;
    this.sleepToy = 'none';
    this.hour = null;
    this.nextLight = -1;
    this.touch = null;
    this.happyTail=new HappyTail();
    this.mood = {};
    this.blinkStart = -1;
    this.nextBlink = clock() + 1.8;
    this.earStart = [-1, -1];
    this.earAmp = [0, 0];
    this.nextEar = [clock() + 3, clock() + 5];
    this.petX = 0;
    this.petYaw = 0;
    this.wanderDir = 1;
    this.blendFrom = null;
    this.blendStart = -1;
    this.blendDur = 0.26;
    this.lastPose = null;
    this.expression = 'neutral';
    this.chatOpen = false;
    this.curiousTarget = { active: false, tx: 0, ty: 0 };
    this.curiousW = 0;
    this.curiousYaw = 0;
    this.curiousPitch = 0;
    this.curiousTx = 0;
    this.curiousTy = 0;
    this.presence = { rest: { yaw: 0, pitch: 0 }, cursor: { tx: 0, ty: 0 }, speed: 0 };
    this.drag = { active: false, tx: 0, ty: 0 };
    this.restYawSm = 0;
    this.restPitchSm = 0;
    this.dragW = 0;
    this.dragTx = 0;
    this.dragTy = 0;
    this.headYaw = 0;
    this.bodyYaw = 0;
    this.headPitch = 0;
    this.bodyPitch = 0;
    this.headYawVel = 0;
    this.bodyYawVel = 0;
    this.facingYaw = 0;
    this.facingPitch = 0;
    this.facingVel = 0;
    this.notice = { tx: 0, ty: 0, until: 0 };
    this.noticeW = 0;
    this.turnK = 0;
    this.turnDir = 1;
    this.turnPhase = 0;
    this.orientationSource = 'rest';
  }

  setBreed(breedId) {
    if (!breedId || this.breed === breedId) return;
    this.breed = breedId;
    this.moves = MOVES[breedId] || MOVES.siamese;
    this.habits = new Habits(this.moves.habits);
    this.mood = {};
  }

  play(action, durMs, label, opts) {
    opts = opts || {};
    const now = this.clock();
    const prior = this.action;
    action = Object.hasOwn(this.moves.actions, action) ? action : 'idle';
    this.layer = startLayer(this, action, opts);
    // Hold and loop refreshes retain phase. A new one-shot gets a fresh attack.
    const heading=moving.has(action)&&Number.isFinite(opts.tone?.direction)
      ? clamp(opts.tone.direction,-1,1) : null;
    const resume =
      prior === action && (this.hold || this.loop) && (opts.mode === this.mode || opts.hold || opts.loop) &&
      (heading===null || heading===this.wanderDir);
    if(!resume) startDaily(this,action,opts);
    // Count elapsed cycles at their original rate when a loop gets extended.
    this.phaseOffset = resume ? this.phaseOffset + Math.max(0, now - this.start)*this.rate : 0;
    this.rate = Number.isFinite(opts.tone?.speed) && !opts.touch && !this.mods.sleeping && !this.mods.sick
      ? clamp(opts.tone.speed,.75,1.25) : 1;
    if (this.lastPose && !resume) {
      this.blendFrom = this.lastPose;
      this.blendStart = now;
      const span =
        (action === 'loaf'||action === 'loaf_paws')
          ? 1.05
          : quiet.has(prior) || quiet.has(action)
            ? 0.68
            : this.lastPose.stand > 0 ||
                ['run', 'wander', 'hop', 'stand', 'pounce', 'come'].includes(prior) ||
                [
                  'run',
                  'wander',
                  'stand',
                  'come',
                  'feed',
                  'water',
                  'bathe',
                  'dig',
                  'play_bow',
                  'sniff',
                  'stretch',
                  'growl',
                  'hiss'
                ].includes(action)
              ? 0.525
              : 0.337;
      const facingOwner = opts.touch || opts.shot || bodyLocks.has(action);
      const turn = facingOwner ? Math.acos(Math.cos(this.lastPose.yaw)) : 0;
      this.blendDur = Math.min(Math.max(span, 0.31 * turn), Math.max(0.225, (durMs || 2400) * 0.0004));
    }
    if (heading!==null) this.wanderDir=heading;
    else if (moving.has(action) && !moving.has(prior))
      this.wanderDir = Math.random() < 0.5 ? -1 : 1;
    this.touch = opts.touch || null;
    this.happyTail.stroke(this.touch,this.mods.sleeping||action==='sleep');
    this.tone = opts.tone || null;
    this.shot = opts.shot || null;
    if (opts.vitals) this.vitals = opts.vitals;
    this.reply = replyBeats(opts.say, this.rig.S.dog, this.vitals.awake, this.vitals.style);
    if (action === 'sleep' && prior !== 'sleep' && prior !== 'pat' && opts.enterSleep && this.blendFrom)
      this.blendDur = this.sleepStyle || (!this.rig.S.dog && this.vitals.seed>.682) ? 1.04 : 8.6;
    if (
      action !== 'sleep' &&
      this.blendFrom?.sleep > 0.8 &&
      (action === 'wake' || !this.mods.sleeping) &&
      Math.abs(Math.sin(this.blendFrom.flip * 0.5)) > 0.45
    )
      this.blendDur = 1.12;
    if (action === 'sleep' && this.sleepStart === null) this.sleepStart = now;
    if (action !== 'sleep' && !(['pat', 'pet'].includes(action) && this.mods.sleeping)) this.sleepStart = null;
    this.chirp = null;
    this.action = action || 'idle';
    this.actionLabel = label || '';
    this.start = now;
    this.dur = Math.max(0.4, (durMs || 2400) / 1000);
    this.mode = opts.mode || (opts.hold ? 'hold' : opts.loop ? 'loop' : 'once');
    this.loop = this.mode === 'loop' || !!opts.loop;
    this.hold = this.mode === 'hold' || !!opts.hold || this.action === 'sleep';
    if (this.loop) this.hold = false;
    const cyc = this.moves.cycles && this.moves.cycles[this.action];
    this.cycleDur = Math.max(0.5, (cyc || 2400) / 1000);
  }

  setModifiers(state, life, senses) {
    if (!state) return;
    const body=state.life?.body,shape=life?.physique;
    this.condition=clamp(body?.condition??((shape?.conditionPct??50)-50)/50,-1,1);
    this.winter=clamp(body?.winter??((shape?.coatPct??50)-50)/50,-1,1);
    const pile=this.rig.brush?.season?.value;
    if(pile)pile.set(this.winter,this.breed==='siamese'?this.winter:0);
    if (life) {
      this.rig.root.scale.setScalar(life.size??1);
      this.stage = life.stage;
      this.familiarity = life.familiarity || 0;
      this.learned = life.habits;
    }
    if (senses) this.vitals = { ...senses, seed: state.sleepSeed };
    const s = state.stats || {};
    this.mods.sick = !!state.sick;
    this.mods.sleeping = !!state.sleeping;
    this.sleepToy = state.sleepToy || 'none';
    this.covered = !!(state.sleeping && state.blanket);
    this.sleepStyle=state.sleepStyle||null;
    if (state.sleeping && this.sleepSince !== state.sleepSince && state.sleepSince) {
      this.sleepStart = this.clock() - Math.max(0, Date.now() - state.sleepSince) / 1000;
    }
    this.sleepSince = state.sleepSince;
    this.mods.energy = s.energy === undefined ? 100 : s.energy;
    this.mods.mood = s.mood === undefined ? 75 : s.mood;
    const f = s.fullness === undefined ? 100 : s.fullness;
    const h = s.hydration === undefined ? 100 : s.hydration;
    this.mods.hunger = f < 20 ? 2 : f < 38 ? 1 : 0;
    this.mods.thirst = h < 20 ? 2 : h < 38 ? 1 : 0;
    if (state.pet && state.pet.personality) this.personality = state.pet.personality;
  }

  setPersonality(id) {
    if (id) this.personality = id;
  }
  setPointer(nx, ny) {
    this.pointer.x = clamp(nx, -1, 1);
    this.pointer.y = clamp(ny, -1, 1);
  }
  setChatOpen(open) {
    this.chatOpen = open;
    if (open) {
      this.curiousTarget.active = false;
      this.notice.until = 0;
    }
  }
  setCuriousTarget(t) {
    if (!t || this.chatOpen) return;
    this.curiousTarget.active = !!t.active;
    this.curiousTarget.tx = clamp(Number(t.tx) || 0, -1, 1);
    this.curiousTarget.ty = clamp(Number(t.ty) || 0, -1, 1);
  }
  setPresence(p) {
    if (!p) return;
    if (p.rest) {
      this.presence.rest.yaw = clamp(Number(p.rest.yaw) || 0, -1, 1);
      this.presence.rest.pitch = clamp(Number(p.rest.pitch) || 0, -1, 1);
    }
    if (p.cursor) {
      this.presence.cursor.tx = clamp(Number(p.cursor.tx) || 0, -1, 1);
      this.presence.cursor.ty = clamp(Number(p.cursor.ty) || 0, -1, 1);
    }
    this.presence.speed = Number(p.speed) || 0;
  }
  setDragTarget(d) {
    if (!d) return;
    this.drag.active = !!d.active;
    this.drag.tx = clamp(Number(d.tx) || 0, -1, 1);
    this.drag.ty = clamp(Number(d.ty) || 0, -1, 1);
  }
  triggerNotice(tx, ty, visitor = false) {
    this.notice.until = this.clock() + 0.9;
    this.notice.visitor = visitor;
    if(!visitor&&!this.mods.sleeping)this.greeting={at:this.ambientTime,side:Math.sign(tx)||1};
    this.notice.tx = clamp(Number(tx) || 0, -1, 1);
    this.notice.ty = clamp(Number(ty) || 0, -1, 1);
  }
  update(dt) {
    // The room may briefly rouse a sleeping animal to move out of rain.
    // Keep its sleep modifiers for all other surfaces and the care clock.
    if(!this.seekingShelter||!this.mods.sleeping)return this.updatePose(dt);
    this.mods.sleeping=false;
    try{
      if(['sleep','pat','pet','wake'].includes(this.action))
        this.play('stand',75000,'',{mode:'hold'});
      return this.updatePose(dt);
    }finally{this.mods.sleeping=true;}
  }
  updatePose(dt) {
    const t = (this.now = this.clock());
    dt = clamp(dt || 0.016, 0.0001, 0.1);
    this.ambientTime += dt;
    const amb = this.moves.ambient;
    if (this.mods.sleeping && !['sleep', 'wake', 'pat', 'pet'].includes(this.action))
      this.play('sleep', 3600000, '睡觉', { mode: 'hold' });
    if (!this.hold && this.action !== 'idle' && t - this.start >= this.dur) {
      if (this.mods.sleeping) this.play('sleep', 3600000, '睡觉', { mode: 'hold' });
      else if (this.layer && !['idle', 'daze'].includes(this.layer.base))
        this.play(this.layer.base, 12000, '', { mode: 'hold' });
      else this.play('idle', 1200, '');
    }
    // Stage clips assume an empty, fixed-size stage. In a furnished room a
    // route supplies the actual stride and leap, or a grounded glance when
    // there is no safe travel distance. Never apply the old clip as well.
    const anim = this.homeRoute===this.action?'stand':this.action;
    const age = Math.max(0, t - this.start),
      elapsed = age*this.rate + this.phaseOffset;
    const fraction=clamp(age/this.dur);
    const attack=fraction+(this.rate-1)*fraction*(1-fraction);
    const u = (this.motionU = this.loop
      ? (elapsed % this.cycleDur) / this.cycleDur
      : easeArrival(this, progress(this, attack), age));
    const lockFace =
      !!this.shot || !!this.layer || !!this.touch || faceLocks.has(anim) || this.mods.sleeping || !!this.encounter;
    const canBody = !lockFace && !bodyLocks.has(anim);
    const canFace = !lockFace;

    this.updateFacing(dt, t, lockFace, canBody);
    const { blinkFactor, earTwitch } = this.updateReflexes(t, amb);

    const attention = Math.max(this.curiousW, this.noticeW, this.dragW);
    const ctx = {
      t: this.ambientTime,
      u,
      elapsed,
      dur: this.dur,
      action: anim,
      forcedFace:this.facePreview?.face,
      loop: this.loop,
      mods: this.mods,
      attention,
      touch: this.touch,
      personality: this.personality,
      mature: this.stage === '成熟',
      familiarity: this.familiarity,
      dir: this.wanderDir
    };
    const p = { ...neutral, ...sampleLayer(this, moving.has(anim) ? {...ctx,t:elapsed} : ctx) };
    directGesture(p,ctx,this.tone);
    if (anim === 'rub') p.closeUp = 0.74 * gateTouch(u, 0, 1, 0.32);
    // Crossfade the actual paw travel. Interpolating an ever-increasing
    // digging angle would play many strokes backwards on interruption.
    if (p.dig) {
      p.digReach = p.dig * Math.cos(p.digPhase);
      p.digLift = p.dig * Math.sin(p.digPhase);
    }
    const desired = this.moves.expression(ctx);
    this.expression = desired.name;
    const faceRate = 1 - Math.exp(-dt * 7);
    // Mood can change during a held pose (hunger, health or attention).
    for (const key of Object.keys(desired)) {
      if (key === 'name') continue;
      const v = (this.mood[key] = lerp(this.mood[key] ?? desired[key], desired[key], faceRate));
      if (key === 'jaw' || key === 'tongue' || key === 'smile') p[key] = Math.max(p[key], v);
      else p[key] += v;
    }
    const awake = !this.mods.sleeping && anim !== 'sleep';
    // A sick or tired pet settles lower. Friends who like attention lean into
    // a visit; a reserved pet acknowledges it with a smaller ear movement.
    const settled = awake && ['idle', 'sit', 'stand', 'lie', 'loaf','loaf_paws', 'chin_rest', 'daze'].includes(anim);
    const tired = this.mods.sick ? 1 : clamp((35 - this.mods.energy) / 25);
    this.fatigue = lerp(this.fatigue, tired, 1 - Math.exp(-dt * 2.5));
    if (settled) {
      p.headY -= this.fatigue * 0.092;
      p.nod += this.fatigue * 0.101;
      p.earBack -= this.fatigue * 0.173;
      const interest = attention * (1 - this.fatigue);
      if (this.personality === 'clingy' || this.personality === 'lively') p.headZ += interest * 0.108;
      if (this.personality === 'goofy') p.tilt += interest * 0.117 * Math.sin(2.337 * t);
      if (this.personality === 'glutton' && (this.mods.thirst || this.mods.hunger)) p.ask += 0.75;
      if (this.personality === 'tsundere') p.earR += 0.093 * interest;
    }
    if (awake && !this.encounter && this.fatigue < 0.62 && !this.mods.sick && this.vitals.awake > 0.79 && !this.vitals.quiet)
      add(p, this.habits.sample(anim, this.ambientTime, attention));
    else this.habits.sample('sleep', this.ambientTime, 0);
    if (this.mods.sleeping && (anim === 'pat' || anim === 'pet')) {
      // A sleeping pat should not swivel a curled animal to face the camera.
      const rest = { ...neutral, ...this.moves.actions.sleep(ctx) };
      const touch = p.headY;
      Object.assign(p, rest);
      p.headY += 0.36 * touch * (1 - 0.91 * (this.vitals.depth || 0));
      p.eyes = p.jaw = p.tongue = 0;
    }
    if (anim === 'sleep' || (this.mods.sleeping && (anim === 'pat' || anim === 'pet'))) {
      const seconds = Math.max(0, t - (this.sleepStart ?? t));
      // Settle onto the belly before pulling a blanket over the back.
      const target = this.covered ? 1 : 0;
      this.tuckWeight = lerp(this.tuckWeight ?? target, target, 1 - Math.exp(-dt * 1.25));
      sleepingPose(p, seconds, this.breed, this.rig.S.dog, { ...this.vitals, covered: this.tuckWeight });
      if (anim === 'pet') {
        const k = gateTouch(u) * (1 - 0.63 * (this.vitals.depth || 0));
        p.tilt += 0.058 * k;
        p.earL += 0.108 * k;
        p.smile = 0.58 * k;
      } else if (anim === 'pat') {
        const k = gateTouch(u) * (1 - 0.86 * (this.vitals.depth || 0));
        const part = this.touch?.part;
        if (part === 'tail') p.wag += 0.47 * k;
        else if (part === 'paw') p.pawL += 0.13 * k;
        else if (part === 'chin') p.nod -= 0.164 * k;
        else p.earR += 0.253 * k;
      }
    } else if (this.touch) respondToTouch(p, this.touch, u);
    if (awake && this.rig.S.dog) dogMouth(this, p, age, u);
    const canSpeak =
      awake &&
      this.reply?.length &&
      !['meow', 'bark', 'howl', 'groom', 'yawn', 'feed', 'water', 'play', 'blep', 'lick', 'sneeze'].includes(
        anim
      );
    const voiceEnd = canSpeak ? this.reply.at(-1).t + this.reply.at(-1).d + 0.36 : 0;
    const speaking = canSpeak && age < voiceEnd;
    if (speaking) speak(p, this.reply, age);
    else if (canSpeak && this.rig.S.dog) {
      const resume = smooth(voiceEnd, voiceEnd + 0.49, age);
      p.jaw *= resume;
      p.tongue *= resume;
    }
    // Do not pant through food, the water or the rim of a caught disc.
    if (anim === 'feed' || anim === 'water') dine(p, anim, this.breed, u);
    if (anim === 'play' && this.rig.S.dog) {
      const catchDisc = smooth(0.175, 0.32, u) * smooth(0.997, 0.885, u);
      p.jaw = lerp(p.jaw, 0.54, catchDisc);
      p.tongue *= 1 - smooth(0.17, 0.247, u) * smooth(0.998, 0.905, u);
    }
    // A request begins with eye contact. Two little pad taps follow the
    // camera push-in, leaving the other paw planted under the shoulder.
    if (this.shot && awake && !this.encounter) {
      const w = smooth(0.015, 0.316, u) * smooth(1, 0.738, u);
      const reach = this.shot === 'tap' ? smooth(0.114, 0.353, u) * smooth(0.955, 0.746, u) : 0;
      const pulse = Math.pow(0.5 + 0.5 * Math.cos((u - 0.419) * Math.PI * 8.9), 3);
      p.closeUp = w;
      p.knock = reach;
      p.press = reach * pulse;
      p.headZ += 0.216 * w + 0.096 * w * pulse;
      p.headX += 0.096 * reach;
      p.nod -= 0.081 * w;
      p.gazeY *= 1 - w;
      p.tilt += 0.109 * w * (1 - pulse);
      p.ask += 0.164 * w;
      p.pupil += 0.162 * w;
      p.yaw *= 1 - 0.91 * w;
      p.look *= 1 - 0.79 * w;
      p.sway += 0.043 * reach;
    }
    if (awake && !this.encounter) character(this, p, ctx, settled, age);
    if (['loaf','loaf_paws'].includes(this.layer?.base)) {
      p.pawL = p.pawR = p.bounce = 0;
    }
    if (this.touch?.favorite && awake) {
      const joy = (0.5 + this.familiarity * 0.5) * gateTouch(u);
      p.smile += 0.28 * joy;
      p.tilt += 0.073 * joy;
      p.earL += 0.091 * joy;
    }
    p.snuffle =
      anim === 'sniff' ? Math.sin(12.4 * t) : 0.64 * Math.sin(9.7 * t) * gateTouch(t % 11, 3, 4.7, 0.21);
    if (this.encounter) Object.assign(p, this.encounter);
    if (this.chirp && awake && !speaking && !this.encounter) {
      const progress = (t - this.chirp.start) / this.chirp.duration;
      const response = gateTouch(progress,0,1,0.31);
      p.jaw = lerp(p.jaw,0.46,response);
      p.tongue *= 1-response;
      p.earL += 0.09*response;
      p.nod -= 0.052*response;
      if (progress >= 1) this.chirp = null;
    }
    const post=sampleDaily(this,p,ctx);
    if(anim==='flex_paw'){
      p.offerSide=p.give*(this.tone?.paw===1?1:-1);
      p.offerHeight=p.give*.219*(clamp(this.tone?.strength??.76)-.76);
      p.shift-=.039*p.offerSide;
    }
    glance(this, p, ctx, age);
    p.eyes *= 1 - clamp(p.close || 0);
    p.eyes = clamp(p.eyes);
    p.smile = clamp(p.smile, 0, 1.58);
    p.tongue = clamp(p.tongue);
    p.jaw = clamp(p.jaw);
    if (!lockFace && canBody) add(p, this.moves.turn(this.turnK, this.turnDir, this.turnPhase));
    const focus = canFace && !this.chatOpen ? 1 - 0.89 * attention : 0;
    const easePointer = 1 - Math.exp(-dt * 6.9);
    this.ptrX = lerp(this.ptrX, this.pointer.x * focus, easePointer);
    this.ptrY = lerp(this.ptrY, this.pointer.y * focus, easePointer);
    // A pose that owns the spine blends out the previous turn. Never
    // swivel the bowl, a contact gesture or the other animal with the gaze.
    if (canBody) p.yaw += this.bodyYaw;
    const orient = canFace ? 1 : 0;
    if (canBody && this.curiousW > 0.001) {
      const gaze = this.curiousW * (1 - this.dragW);
      p.look *= 1 - 0.89 * gaze;
      p.headY += 0.064 * gaze;
      p.earL -= 0.157 * gaze;
      p.earR -= 0.094 * gaze;
      p.gazeX += 0.047 * gaze * this.curiousTx;
      p.nod *= 1 - 0.68 * gaze;
    }
    p.look += orient * ((this.headYaw - this.bodyYaw) * 0.927 + 0.143 * this.ptrX);
    p.nod += orient * (this.headPitch * 0.793 - 0.083 * this.ptrY);
    p.gazeX = clamp(
      p.gazeX + 0.125 * this.ptrX + orient * 0.108 * (this.headYaw - this.bodyYaw),
      -0.189,
      0.189
    );
    p.gazeY = clamp(p.gazeY + 0.089 * this.ptrY - 0.085 * this.headPitch, -0.162, 0.162);
    watchVisitor(this, p, dt, canFace && !this.chatOpen);
    p.pupil += 0.226 * attention;
    p.earBack -= 0.103 * attention;
    p.tilt += 0.026 * this.curiousW * Math.sin(2.16 * t);
    if(this.nestMotion){
      const m=this.nestMotion;
      p.pendantLean=.18*m.sway;
      if(!lockFace&&!this.touch&&!this.chatOpen&&!this.mods.sleeping){
        p.gazeX=clamp(p.gazeX+.19*m.eyeX,-.235,.235);
        p.gazeY=clamp(p.gazeY+.114*m.eyeY,-.17,.17);
        p.look+=.216*m.headX;
        p.nod-=.109*m.headY;
        p.tilt-=.066*m.headX;
        p.earL+=.13*Math.max(0,-m.ear);
        p.earR+=.13*Math.max(0,m.ear);
      }
    }
    if (this.vitals.inertia > 0 && !lockFace) {
      const factor = 1 - 0.87 * this.vitals.inertia;
      p.yaw *= factor;
      p.look *= factor;
    }
    // A fresh cue can arrive while the same resting pose keeps its phase.
    attentionPose(this,p,dt,ctx,age);
    brushShake(this,p,ctx);
    startledPose(p,this.flight);
    // Ground support must fade with the rolling pose when it is interrupted.
    rebound(this,p);
    p.tumbling=anim==='roll'?1:0;
    const b = this.blendFrom;
    if (b) {
      const f = smooth(0, this.blendDur, t - this.blendStart);
      for (const key in neutral) {
        const end = key === 'flip' || key === 'yaw' ? shortArc(b[key], p[key]) : p[key];
        // Get the back under the shoulders before unfolding the legs on waking.
        const delayed =
          b.sleep > 0.8 && Math.cos(b.flip) < 0.42 && ['stand', 'lie', 'sleep', 'bellyUp'].includes(key);
        p[key] = lerp(b[key], end, delayed ? smooth(0.38, 1, f) : f);
      }
      if (f >= 1) this.blendFrom = null;
    }
    if(this.parcel){
      const u=this.parcel.age/this.parcel.duration;
      const peek=smooth(.26,.43,u)*(1-smooth(.62,.83,u));
      p.nod-=.17*peek;p.tilt+=.084*peek;
      p.pupil+=.19*peek;
      if(this.rig.S.dog){
        p.headZ+=.151*peek;p.wag+=.72*Math.sin(u*28)*peek;
        p.nod+=.054*peek*Math.sin(48*u);
      }else{
        p.pawL+=.34*peek;
        p.sway+=.057*peek;
      }
    }
    if(awake&&this.cursorVisit)visitPose(this.cursorVisit,p,this.rig.S.dog);
    if (this.stroll && awake) {
      const nav=this.stroll;
      const rest=nav.rising?1-nav.ready:0;
      p.x=rest?lerp(nav.x,p.x,rest):nav.x;
      p.z=rest?lerp(nav.z,p.z,rest):nav.z;
      // Store poses in body space. Putting the route yaw in lastPose here
      // would apply it a second time when blending to a seated action.
      p.yaw=rest?shortArc(0,p.yaw)*rest:0;
      p.walk=nav.walk;
      p.run=nav.run||0;
      p.stand=lerp(p.stand,1,nav.ready);
      p.lie*=1-nav.ready;
      p.loaf*=1-nav.ready;
      if(nav.stalk){
        p.bow+=.36*nav.stalk;p.nod+=.18*nav.stalk;
        p.pupil+=.177*nav.stalk;
      }
      p.sway+=.029*nav.turn;
      p.look=lerp(p.look,nav.look,.88*nav.ready);
      p.gazeX=lerp(p.gazeX,nav.gaze,nav.ready);
      p.nod=lerp(p.nod,.077-.58*nav.watch,.85*nav.ready);
      p.gazeY+=.046*nav.watch;
      p.earL-=.1*Math.max(0,-nav.turn);
      p.earR-=.1*Math.max(0,nav.turn);
      p.wag+=nav.walk*.14;
      if(nav.retrieve)p.jaw=Math.max(p.jaw,.26);
      if(nav.air||nav.spring||nav.hind){
        p.bow+=(nav.spring||0)*.24;
        p.tuck+=.44*(nav.air||0);
        p.homeHindTuck=.51*(nav.hind??nav.air??0);
        p.land+=nav.press||0;
        p.pitch+=nav.pitch||0;
        p.reach+=nav.reach||0;
        p.arch+=.13*(nav.air||0);
        p.earBack+=.134*(nav.air||0);
        p.tailLift+=.218*(nav.prepare||0)-.11*(nav.impact||0);
      }
    }
    if(this.habitatGesture&&awake&&!this.stroll){
      const {use,age,weight:k}=this.habitatGesture;
      if(use==='home'||use==='heard')homeGesture(p,this.habitatGesture,this,anim);
      else if(use==='call'){
        // One ear picks up the call before the head follows.
        const {towards:x}=this.habitatGesture;
        const turn=k*smooth(.034,.27,age);
        const twitch=k*(.36+.64*Math.exp(-Math.pow((age-.26)/.18,2)));
        p.earL+=twitch*(x<0?.29:.11);p.earR+=twitch*(x>0?.29:.11);
        p.look+=.28*x*turn;
        p.gazeX+=.45*x*k;
        p.nod-=.092*turn;
        p.pupil+=.09*turn;
      }else if(use==='dig'){
        const phase=age*11.6;
        p.digReach+=.6*k*Math.cos(phase);p.digLift+=.57*k*Math.sin(phase);
        p.nod+=.31*k;p.bow+=.22*k;p.sway+=.023*k*Math.sin(phase);
      }else if(use==='screen'){
        const {yaw,up,tap,reach,mirror,tv}=this.habitatGesture;
        p.look=lerp(p.look,yaw*.82,k);
        p.gazeX=lerp(p.gazeX,yaw*1.18,k);
        p.gazeY=lerp(p.gazeY,up,k);
        p.nod=lerp(p.nod,-up*.88,k);
        p.earL+=.16*k*Math.cos(age*2.1);p.earR+=.16*k*Math.sin(age*2.7);
        p.tilt+=k*(mirror?.19:tv?.068:.045)*Math.sin(age*1.32);
        p.pupil+=k*.155;
        if(tap>0){
          const weight=k*tap;
          p.riseOnHinds=weight*.62;
          p.tankTap=weight;
          p.tankSide=this.habitatGesture.paw;
          const unit=this.avatar.dimensions().step;
          p.tankReach=clamp(reach/unit-.312,1.12,1.89);
          p.tankHeight=clamp(.539/unit,2.68,3.19);
          p.shift-=.152*weight*p.tankSide;
        }
      }else if(use==='fish'&&this.habitatGesture.river){
        // A companion watches from dry ground. Keep glances in pet-local
        // space so a cast to either side never twists the shoulders.
        const {towards:x,dog,shy,paw,attentive,splash}=this.habitatGesture;
        const stare=k*(attentive?1:.73);
        const recoil=smooth(.0,.14,splash)*smooth(.66,.22,splash)*k*(dog?.22:shy?1:.63);
        const nose=dog?smooth(.26,.68,splash)*smooth(2.2,1.33,splash)*k:0;
        const tap=smooth(0,13,paw)*smooth(36,16,paw)*k;
        p.look=lerp(p.look,x*.57,stare);p.gazeX=lerp(p.gazeX,x*.88,stare);
        p.gazeY=lerp(p.gazeY,-.48,stare);
        p.nod+=.091*stare+.128*nose-.157*recoil;
        p.earBack+=.28*recoil;p.pupil+=.27*stare;
        p.pitch-=.096*recoil;p.z-=.146*recoil;
        p.wag+=dog?.349*stare:.094*stare;
        p.snuffle+=.49*nose;
        if(tap>0){
          p[x<0?'swatL':'swatR']=.72*tap;
          p.ballAim=.428;p.bow+=.102*tap;
        }
      }else if(use==='fish'){
        p.look+=k*.22*Math.sin(age*.96);
        p.gazeX+=k*.25*Math.sin(age*.96+.27);
        p.nod+=.088*k*Math.sin(age*1.77);
      }
    }
    if (this.yarn && awake) {
      const {x,z,paw,focus}=this.yarn;
      p.pupil += 0.45*focus;
      // Track the rolling toy in pet-local space. Camera or cursor gaze
      // must not twist the shoulders away from a paw already reaching.
      const bearing=Math.atan2(x,Math.max(.6,z-.58));
      p.yaw*=1-focus;
      p.look=lerp(p.look,lerp(this.lastPose?.look||0,.77*bearing,1-Math.exp(-dt*11)),focus);
      p.nod=lerp(p.nod,.112+.127*smooth(5.4,1.5,z),focus);
      p.gazeX = lerp(p.gazeX,clamp(0.38*x,-0.76,0.76),focus);
      p.gazeY = lerp(p.gazeY,-0.46,focus);
      if (paw) {
        const tap = smooth(0,0.147,paw.age)*smooth(0.52,0.192,paw.age);
        p[paw.side<0?'swatL':'swatR']=tap;
        p.ballAim=clamp(Math.abs(paw.x),0.155,1.02);
        p.nod+=0.061*tap;
        p.wag+=0.31*tap;
      }
    }
    liftPose(this,p,dt);
    // Expression, speech, habits and the previous pose have all blended.
    // A cat only extends its tongue during actual lapping / washing strokes.
    if (!this.rig.S.dog) p.tongue = clamp(p.lick);
    else if (speaking || ['bark', 'meow', 'howl'].includes(anim)) {
      // Retract before the first call, and stay retracted between syllables.
      const retract = smooth(0, 0.115, age);
      p.tongue *= 1 - retract;
      if (b?.tongue > 0.035 && age < 0.21) p.jaw *= 1 - gateTouch(age, 0, 0.21, 0.098);
    }
    react(this,p);
    facePhrase(this,p,ctx,speaking);
    feelings(this,p,ctx,speaking);
    dreamPose(this,p,ctx);
    listeningPose(this,p);
    const heartTime=this.now-this.heartbeatAt;
    if(heartTime>=0&&heartTime<2.2&&!this.touch&&!p.sleep){
      const ear=Math.sin(Math.PI*heartTime/2.2)**2;
      p.earL-=.19*ear;
      p.earR+=.08*ear;
      p.tilt+=.066*ear;
    }
    // A nap owns its toy, independently of eyelids, paws or blankets.
    // The lab can still show a hug without changing the real sleep choice.
    const cuddle=anim==='lovie';
    const nap=this.mods.sleeping?this.sleepToy:
      ['sleep','paws_sleep','nod_off'].includes(anim)?'hug':'none';
    const napAge=this.now-(this.sleepStart??this.start);
    const down=cuddle?smooth(.52,.66,u):1;
    p.lovie=cuddle?gateTouch(u,0,1,.071):nap!=='none'?smooth(.14,1.48,napAge):0;
    p.besideToy=Number(nap==='beside');
    if(this.carried>.01||this.encounter||this.stroll||this.yarn||this.habitatGesture?.id==='retrieve')p.lovie=0;
    p.carryToy=cuddle?1-down:0;
    if(this.stroll?.carry&&awake&&this.carried<.01&&!this.encounter&&!this.yarn){
      // The existing muzzle attachment follows the jaw through turns, with
      // no second copy at the toy's resting spot while it is being carried.
      p.lovie=this.stroll.carry;p.carryToy=1;
      p.jaw=.145*p.lovie;p.lick=p.tongue=0;
    }
    if(p.lovie>0){
      const hug=cuddle?down:nap==='hug'?smooth(.54,.98,p.sleep):0;
      p.cradle=p.lovie*hug*(1-smooth(.03,.56,Math.max(p.nest,p.sideRest,Math.abs(p.flip))));
      p.headY+=.093*p.cradle;
      if(cuddle){p.jaw=.145*p.carryToy;p.tongue=p.lick=0;}
    }
    if (t >= this.nextLight) {
      const date = new Date();
      this.hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
      this.nextLight = t + 15;
    }
    if(this.paperCatch){
      const v=this.paperCatch,age=2.06-(v.life-=dt);
      if(!awake||v.life<=0||this.carried>.02)this.paperCatch=null;
      else{
        const hold=smooth(0,.24,age)*smooth(2.06,1.36,age);
        if(v.dog){
          p.jaw+=.088*hold;p.wag+=.22*hold;
        }else if(!this.stroll){
          const tap=smooth(.02,.18,age)*smooth(.82,.29,age);
          p[v.side<0?'swatL':'swatR']=.69*tap;p.ballAim=.3;
          p.bow+=.116*tap;p.nod+=.102*hold;p.snuffle+=.43*hold;
        }
      }
    }
    if(this.interestCue){
      const v=this.interestCue,elapsed=1.84-(v.life-=dt);
      if(v.life<=0||!awake)this.interestCue=null;
      else{
        const ears=clamp(elapsed*12)*clamp(v.life*2.5);
        const turn=clamp((elapsed-.09)*4.1)*clamp(v.life*1.9);
        p.earL+=ears*(v.side<0?.28:.11);
        p.earR+=ears*(v.side>0?.28:.11);
        p.look=lerp(p.look,clamp(v.yaw,-.58,.58),turn);
        p.gazeX=lerp(p.gazeX,clamp(v.yaw*.27,-.19,.19),turn);
        p.nod=lerp(p.nod,-v.nod*.46,turn);p.pupil+=.15*turn;
      }
    }
    const aperture = pupilWidth(this.hour, this.mods.mood, p.pupil, this.rig.S.dog);
    this.aperture = lerp(this.aperture ?? aperture, aperture, 1 - Math.exp(-dt * 3.4));
    p.aperture = clamp(this.aperture*(p.aperture||1),.12,1.4);
    // One shared clock owns both eyelids. Purge residual wink weights
    // immediately on interruption, including during a slow gaze blink.
    const posing=anim==='pretty_pose'&&u>=.56&&u<=.69;
    if(!awake||(!posing&&anim!=='wink'))p.wink=0;
    if(!Number.isFinite(p.wink))p.wink=0;
    // Limit the head relative to the chest after adding reactions. Keep
    // full roll freedom for reclining poses supported by the floor.
    const loose=clamp(Math.max(p.sideRest,p.sleep,p.bellyUp,p.nest,Math.abs(p.flip)));
    const bound=lerp(.286-.064*p.lie,1.83,loose);
    p.tilt=clamp(p.tilt,-bound,bound);
    if(this.lastPose&&loose<.05&&Math.abs(this.lastPose.tilt)<=.30){
      const rate=dt*(anim==='shake'||this.stroke?.shaking?6.32:2.48);
      p.tilt=clamp(p.tilt,this.lastPose.tilt-rate,this.lastPose.tilt+rate);
    }
    p.condition=this.condition||0;
    this.lastPose = { ...p };
    // Blinks, ear flicks and breathing stay live through crossfades.
    const purr = this.purr || 0;
    if (purr && !this.rig.S.dog) {
      p.eyes *= 1 - 0.36 * purr;
      p.smile = lerp(p.smile, 0.78, 0.68 * purr);
      p.nod -= 0.027 * purr * (1 - p.sleep);
    }
    p.eyes *= lerp(blinkFactor, 1, clamp(p.wink));
    p.earL += earTwitch[0] * (1 - 0.75 * p.sleep);
    p.earR += earTwitch[1] * (1 - 0.75 * p.sleep);
    const tempo = (1 + (1 - this.rig.root.scale.x) * 0.85) * (1 - 0.22 * (this.vitals.inertia || 0));
    this.respiration +=
      dt *
      tempo *
      amb.breathRate *
      (1 - 0.34 * p.sleep + 0.57 * p.run + 0.62 * (this.vitals.pant || 0) - 0.12 * (this.mods.energy < 24));
    p.breath =
      amb.breathAmp *
      (1 + 0.19 * p.sleep + 0.21 * purr) *
      (0.81 * Math.sin(this.respiration) + 0.19 * Math.sin(this.respiration * 1.61));
    p.wag +=
      amb.tailAmp *
      (1 - 0.82 * p.sleep) *
      (1 - 0.62 * this.fatigue) *
      (Math.sin(this.ambientTime * amb.tailRate) + 0.26 * Math.sin(this.ambientTime * 2.76));
    this.happyTail.update(p,dt,this.rig.S.dog,this.mods.mood??70,
      this.mods.sleeping||this.mods.sick||p.brace>.08||['sulk','refuse','hiss','growl','sleep','paws_sleep','nod_off'].includes(this.action));
    if(this.stroll&&awake)p.yaw=this.stroll.yaw+(this.stroll.rising?p.yaw:0);
    else if(Number.isFinite(this.homeYaw))p.yaw+=this.homeYaw;
    this.petX = p.x;
    this.petYaw = p.yaw;
    const gait = this.moves.gait;
    const strideRate=moving.has(anim)||this.loop ? this.rate : 1+(this.rate-1)*(1-2*fraction);
    this.phase = (this.phase + dt * (this.stroll?.cadence ?? tempo * strideRate * (gait.walkHz * p.walk + gait.runHz * p.run))) % 1;
    this.avatar.apply(this,p,{...gait,tailRate:amb.tailRate},this.carried>.016?null:post,dt);
    // Keep the short walk outside the pose blend. Interaction targets and
    // contact shadows follow the same model transform without sliding home.
    if(this.nookAt){
      this.rig.root.position.x+=this.nookAt.x;
      this.rig.root.position.z+=this.nookAt.z;
    }
  }

  updateFacing(dt, t, lockFace, canBody) {
    const canFace = !lockFace;
    // typing curiosity weight/target (cooldown & min-hold are controlled by the main process)
    const wantCurious = this.curiousTarget.active && canFace ? 1 : 0;
    const kAim = 1 - Math.exp(-dt * 2.8);
    this.curiousTx += ((wantCurious ? this.curiousTarget.tx : 0) - this.curiousTx) * kAim;
    this.curiousTy += ((wantCurious ? this.curiousTarget.ty : 0) - this.curiousTy) * kAim;
    const rate = this.chatOpen ? 7 : wantCurious ? 3.4 : 1.1;
    this.curiousW += (wantCurious - this.curiousW) * (1 - Math.exp(-dt * rate));
    if (this.curiousW < 0.001) this.curiousW = 0;

    // drag facing
    const wantDrag = this.drag.active && canBody && !this.mods.sleeping ? 1 : 0;
    this.dragW += (wantDrag - this.dragW) * (1 - Math.exp(-dt * (wantDrag ? 7.0 : 2.0)));
    if (this.dragW < 0.001) this.dragW = 0;
    this.dragTx += ((wantDrag ? this.drag.tx : 0) - this.dragTx) * (1 - Math.exp(-dt * 5.0));
    this.dragTy += ((wantDrag ? this.drag.ty : 0) - this.dragTy) * (1 - Math.exp(-dt * 5.0));

    // resting bias based on screen position (always the quiet fallback)
    this.restYawSm += (this.presence.rest.yaw - this.restYawSm) * (1 - Math.exp(-dt * 1.5));
    this.restPitchSm += (this.presence.rest.pitch - this.restPitchSm) * (1 - Math.exp(-dt * 1.5));

    // Keep one continuous angular coordinate through the back of the head.
    // Crossing the pet's screen x (or wrapping a line) must not spin it 360°.
    if (wantCurious && canBody && !this.curiousSide)
      this.curiousSide = Math.sign(this.curiousTarget.tx) || Math.sign(this.bodyYaw) || 1;
    if ((!wantCurious || !canBody) && this.curiousSide) {
      if (Math.abs(this.bodyYaw) > Math.PI) {
        const turn = Math.sign(this.bodyYaw) * Math.PI * 2;
        this.bodyYaw -= turn;
        this.headYaw -= turn;
      }
      this.curiousSide = 0;
    }
    let totYaw = 0,
      totPitch = 0,
      source = this.chatOpen ? 'chat' : 'rest';
    // Aim forward immediately but use the same head/body angular limits
    // as a normal turn, including when the pet was looking behind itself.
    if (!lockFace && !this.chatOpen) {
      if (canBody) {
        // A reclined pet keeps its chin towards the owner, even at the
        // edge of the screen. Deliberate turns towards typing still win.
        const resting = ['loaf','loaf_paws', 'lie', 'chin_rest', 'curl'].includes(this.action);
        totYaw = this.restYawSm * (resting ? 0.28 : 1);
        totPitch = this.restPitchSm * (resting ? 0.46 : 1);
        if (this.curiousW > 0.001) {
          const side = this.curiousSide || Math.sign(this.bodyYaw) || 1;
          const ty = side * Math.PI - this.curiousTx * 1.57;
          const tp = clamp(this.curiousTy * 0.78, -0.57, 0.53);
          totYaw = totYaw * (1 - this.curiousW) + ty * this.curiousW;
          totPitch = totPitch * (1 - this.curiousW) + tp * this.curiousW;
          if (this.curiousW > 0.06) source = 'typing';
        }
        if (this.dragW > 0.001) {
          const dy = clamp(this.dragTx * 1.05, -1.05, 1.05);
          const dp = clamp(this.dragTy * 0.35, -0.3, 0.3);
          totYaw = totYaw * (1 - this.dragW) + dy * this.dragW;
          totPitch = totPitch * (1 - this.dragW) + dp * this.dragW;
          if (this.dragW > 0.08) source = 'drag';
        }
      } else if (this.curiousW > 0.001) {
        // body is owned by an action, but the face may still glance toward typing
        totYaw = clamp(this.curiousTx * 0.55, -0.6, 0.6) * this.curiousW;
        totPitch = clamp(this.curiousTy * 0.3, -0.28, 0.28) * this.curiousW;
        if (this.curiousW > 0.08) source = 'typing(head)';
      }
    }
    // brief cursor-notice pulse: head/eyes only, suppressed while typing/dragging
    const noticeActive =
      canFace && !this.chatOpen && t < this.notice.until && this.curiousW < 0.12 && this.dragW < 0.12;
    this.noticeW += ((noticeActive ? 1 : 0) - this.noticeW) * (1 - Math.exp(-dt * (noticeActive ? 10 : 5.5)));
    if (this.noticeW < 0.001) this.noticeW = 0;
    const nYaw = clamp(this.notice.tx * 0.5, -0.5, 0.5) * this.noticeW;
    const nPitch = clamp(this.notice.ty * 0.28, -0.25, 0.25) * this.noticeW;
    if (!this.chatOpen && this.noticeW > 0.08) source = 'notice';

    const watching = this.curiousW * (1 - this.dragW);
    const bodyYawT = canBody ? lerp(totYaw * 0.62, totYaw - 0.332 * this.curiousTx, watching) : 0;
    const bodyPitchT = canBody ? totPitch * 0.22 : 0;
    const headYawT = totYaw + nYaw;
    const headPitchT = totPitch + nPitch;

    // graded follow: head leads (faster), body catches up (slower); angular speed limited
    const prevHeadYaw = this.headYaw,
      prevBodyYaw = this.bodyYaw;
    this.headYaw += clamp((headYawT - this.headYaw) * (1 - Math.exp(-dt * 4.2)), -2.4 * dt, 2.4 * dt);
    this.bodyYaw += clamp((bodyYawT - this.bodyYaw) * (1 - Math.exp(-dt * 2.1)), -1.5 * dt, 1.5 * dt);
    this.headPitch += clamp((headPitchT - this.headPitch) * (1 - Math.exp(-dt * 4.0)), -1.8 * dt, 1.8 * dt);
    this.bodyPitch += clamp((bodyPitchT - this.bodyPitch) * (1 - Math.exp(-dt * 2.1)), -0.8 * dt, 0.8 * dt);
    this.headYaw = this.bodyYaw + clamp(this.headYaw - this.bodyYaw, -0.821, 0.821);
    if (Math.abs(this.headYaw) < 0.0008) this.headYaw = 0;
    if (Math.abs(this.bodyYaw) < 0.0008) this.bodyYaw = 0;
    if (Math.abs(this.headPitch) < 0.0008) this.headPitch = 0;
    if (Math.abs(this.bodyPitch) < 0.0008) this.bodyPitch = 0;
    const headVel = (this.headYaw - prevHeadYaw) / Math.max(dt, 0.001);
    const bodyVel = (this.bodyYaw - prevBodyYaw) / Math.max(dt, 0.001);
    this.headYawVel = headVel;
    this.bodyYawVel = bodyVel;
    this.facingYaw = this.headYaw;
    this.facingPitch = this.headPitch;
    this.facingVel = headVel;
    this.curiousYaw = this.headYaw;
    this.curiousPitch = this.headPitch;

    // turn micro-animation intensity (per-breed implementation is invoked after the action pose)
    let turnWant = 0;
    if (canBody && canFace) {
      const err = Math.abs(bodyYawT - this.bodyYaw) * 1.1 + Math.abs(headYawT - this.headYaw) * 0.7;
      turnWant = clamp(Math.max(Math.abs(bodyVel) / 1.1, err / 0.32), 0, 1);
      if (turnWant < 0.12) turnWant = 0;
    }
    this.turnK += (turnWant - this.turnK) * (1 - Math.exp(-dt * (turnWant > this.turnK ? 9 : 5)));
    if (this.turnK < 0.02) this.turnK = 0;
    if (turnWant > 0.08) {
      const d = bodyYawT - this.bodyYaw || bodyVel || headYawT - this.headYaw;
      if (Math.abs(d) > 0.008) this.turnDir = d > 0 ? 1 : -1;
    }
    this.turnPhase += dt * (5.5 + 7.5 * this.turnK);
    this.orientationSource = lockFace ? 'action-lock' : source;
  }

  updateReflexes(t, amb) {
    // timers: blink + ear twitch
    if (t > this.nextBlink) {
      this.blinkStart = t;
      const lo = (amb.blinkMin || 2.0) * (this.mods.energy < 30 ? 0.85 : 1);
      const hi = (amb.blinkMax || 3.6) * (this.mods.energy < 30 ? 0.85 : 1);
      this.nextBlink = t + lo + Math.random() * (hi - lo);
    }
    let blinkFactor = 1;
    if (this.blinkStart > 0) {
      const bt = t - this.blinkStart;
      const bd = Math.max(0.14, amb.blinkDur || 0.16);
      if (bt < bd) blinkFactor = 1 - 0.94 * Math.sin((bt / bd) * Math.PI);
      else this.blinkStart = -1;
    }
    const earTwitch = [0, 0];
    for (let i = 0; i < 2; i++) {
      if (t > this.nextEar[i]) {
        this.earStart[i] = t;
        this.earAmp[i] = 0.06 + Math.random() * 0.1;
        this.nextEar[i] = t + (2.4 + Math.random() * 4.2) / (amb.earRate || 1);
      }
      if (this.earStart[i] > 0) {
        const k = t - this.earStart[i];
        if (k < 0.3) earTwitch[i] = Math.sin((k / 0.3) * Math.PI) * this.earAmp[i];
        else this.earStart[i] = -1;
      }
    }

    return { blinkFactor, earTwitch };
  }
}
