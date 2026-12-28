(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./catalog.js'));
  else root.QPetLife = factory(root.QPetCatalog);
})(typeof self !== 'undefined' ? self : this, function (catalog) {
  'use strict';
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, Number(v) || 0));
  const day = (t) => {
    const d = new Date(t);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  };
  // Local calendar days survive midnight, DST and a change of time zone.
  const occasions=['面试','考试','答辩','比赛','汇报','会议'];
  function appointmentStep(s,t){
    const p=s.appointment,hour=new Date(t).getHours();
    if(!p||p.day!==day(t)||!occasions.includes(p.event)||hour<6||hour>=23)return;
    if(!p.am&&hour<16)return {type:'promise',mark:'am',action:'rub',say:'今天要'+p.event+'啦，我给你加油！',emote:'✨'};
    if(!p.pm&&hour>=18)return {type:'promise',mark:'pm',action:'head_tilt',say:'今天的'+p.event+'还顺利吗？',emote:'💕'};
  }
  function calendarNote(s,t){
    const p=s.appointment;
    if(!p||!occasions.includes(p.event)||!Number.isInteger(p.day)||p.day<day(t)||p.day>day(t)+365)return;
    const when=['今天','明天','后天'][p.day-day(t)]||new Date(86400000*p.day).toISOString().slice(0,10);
    return when+p.event;
  }
  const hours = (t) => new Date(t).getHours();
  const DOGS=catalog.breeds.filter(b=>b.species==='dog').map(b=>b.id);
  const timing = { siamese: 1, british: 1.12, orange: 1.23, american: 0.77, husky: 1.13, golden: 0.72 };
  for(const {id,habits} of catalog.breeds)if(habits)timing[id]=habits[4];
  const habitNames = {
    play: '期待陪玩',
    highfive: '主动击掌',
    chin: '抬下巴等摸',
    bedtime: '睡前索摸',
    company: '安静陪工作',
    meal: '饭后休息',
    morning: '早晨问好'
  };
  const intentTypes = [
    'comfort_owner',
    'quiet',
    'invite_play',
    'greet',
    'rest',
    'seek_touch',
    'offer_paw',
    'watch',
    'celebrate'
  ];
  const hourGroup = (t) => Math.floor(hours(t) / 4);
  function learn(s, key, t) {
    if (!Object.hasOwn(habitNames, key)) return;
    const all = (s.habits ||= {});
    const bin = hourGroup(t);
    const stamp = day(t);
    const h = (all[key] ||= { last: 0, count: 0, bins: [0, 0, 0, 0, 0, 0] });
    if (h.last === stamp) return;
    const fade = Math.pow(0.5, Math.max(0, stamp - h.last - 1) / 16);
    h.bins = h.bins.map((n, i) => Math.min(12, n * fade + (i === bin ? 1 : 0)));
    h.count = Math.min(12, h.count * fade + 1);
    h.last = stamp;
  }
  function habits(s, t) {
    const out = {};
    for (const [key, h] of Object.entries(s.habits || {})) {
      if (!Object.hasOwn(habitNames, key) || !Array.isArray(h?.bins)) continue;
      const fade = Math.pow(0.5, Math.max(0, day(t) - h.last - 1) / 16);
      const strength = h.count * fade;
      if (strength < 2.75) continue;
      const familiar = h.bins[hourGroup(t)] * fade >= 2;
      out[key] = { name: habitNames[key], strength: clamp(strength / 7), familiar };
    }
    return out;
  }
  const answers=['offer_paw','seek_touch','invite_play'];
  const actions={flex_paw:'offer_paw',rub:'seek_touch',invite:'invite_play',bring_gift:'invite_play'};
  const sessions=['morning','day','evening','offwork'];
  const sessionLabels={morning:'早上',day:'白天',evening:'傍晚',offwork:'忙完后'};
  const responses={offer_paw:'击掌',seek_touch:'摸摸',invite_play:'玩耍'};
  const meeting=(s,t)=>!!s.corrections?.meet&&s.corrections.until>t;
  function meetingPose(s) {
    const pose=s.corrections?.meet;
    if(pose==='loaf'&&!DOGS.includes(s.pet.breed))return pose;
    return pose==='sit'?'sit':'lie';
  }
  function context(s,t) {
    return s.corrections?.freeUntil>t?'offwork':hours(t)<11?'morning':hours(t)<17?'day':'evening';
  }
  function strength(row,t){
    return clamp(row?.value,0,5)*Math.pow(.5,Math.max(0,t-(row?.at||0))/(21*86400000));
  }
  function noticeReply(s,kind,t){
    if(!answers.includes(kind))return;
    const c=s.corrections||={};
    const key=context(s,t)+'/'+kind;
    const weights=c.weights||={};
    // Repeated clicks in a single game are just one observation.
    if(weights[key]&&t-weights[key].at<120000)return;
    weights[key]={value:Math.min(5,strength(weights[key],t)+1),at:t};
  }
  function preference(s,id,t){
    const kind=actions[id]||id;
    if(!answers.includes(kind))return 1;
    const key=context(s,t)+'/'+kind;
    const c=s.corrections;
    if(c?.less===kind)return .34;
    return 1+.17*clamp(strength(c?.weights?.[key],t)-1,0,4);
  }
  function coach(s,opts){
    if(!opts||typeof opts!=='object')return;
    const c=s.corrections||={};
    if(['','lie','sit','loaf'].includes(opts.meet)){
      c.meet=opts.meet;
      if(!c.meet)c.until=0;
    }
    if(opts.less===''||answers.includes(opts.less))c.less=opts.less;
    if(opts.reset===true){
      c.weights={};
      s.habits={};
      if(s.life)s.life.exchanges=[];
      s.pendingOffer=s.answeredOffer=null;
    }
  }
  function lessons(s,t){
    const c=s.corrections||{};
    const notes=[];
    const poses={lie:'趴下',loaf:'收起爪子',sit:'坐好'};
    if(c.meet)notes.push('开会时安静'+poses[meetingPose(s)]);
    if(c.less)notes.push('少邀请'+responses[c.less]);
    const guesses=[];
    for(const session of sessions)for(const kind of answers){
      const power=strength(c.weights?.[session+'/'+kind],t);
      if(power>=1.6&&kind!==c.less)guesses.push({power,text:sessionLabels[session]+'容易回应'+responses[kind]});
    }
    notes.push(...guesses.sort((a,b)=>b.power-a.power).slice(0,3).map(g=>g.text));
    return {notes,meet:c.meet||'',less:c.less||''};
  }
  function clean(s, t) {
    const c=s.corrections;
    if(c&&typeof c==='object'){
      s.corrections={weights:{}};
      coach(s,{meet:c.meet,less:c.less});
      for(const key of ['until','freeUntil'])if(c[key]>t&&c[key]<=t+3600000)s.corrections[key]=c[key];
      for(const session of sessions)for(const kind of answers){
        const key=session+'/'+kind,row=c.weights?.[key];
        if(row&&Number.isFinite(row.at)&&row.at<=t&&strength(row,t)>.12)
          s.corrections.weights[key]={value:clamp(row.value,0,5),at:row.at};
      }
    }else delete s.corrections;
    const saved = s.habits;
    s.habits = {};
    for (const key of Object.keys(habitNames)) {
      const h = saved?.[key];
      if (Array.isArray(h?.bins) && h.bins.length === 6)
        s.habits[key] = {
          count: clamp(h.count, 0, 12),
          last: clamp(h.last, 0, day(t)),
          bins: h.bins.map((n) => clamp(n, 0, 12))
        };
    }
    if (!intentTypes.includes(s.intent?.type) || !(s.intent.until > t && s.intent.until <= t + 3600000))
      s.intent = null;
    if (!s.waking || !(s.waking.end > s.waking.start && s.waking.end - s.waking.start <= 300000))
      s.waking = null;
    if (!s.doze || !(s.doze.end > s.doze.start && s.doze.end - s.doze.start <= 180000)) s.doze = null;
    if (!(s.heat?.at > 0 && s.heat.at <= t)) s.heat = null;
    s.promises = (Array.isArray(s.promises) ? s.promises : [])
      .filter((p) => typeof p?.cue === 'string' && typeof p.action === 'string' && p.cue.length <= 24)
      .slice(-8);
    if(!calendarNote(s,t))s.appointment=null;
    s.preferences = {
      quiet: !!s.preferences?.quiet,
      owner: typeof s.preferences?.owner === 'string' ? s.preferences.owner.slice(0, 12) : ''
    };
    if (!(s.waitingPlay > t && s.waitingPlay <= t + 43200000)) s.waitingPlay = 0;
    s.sleepSeed = clamp(s.sleepSeed);
    s.lastLovie = clamp(s.lastLovie,0,t);
    s.lovieAsked = clamp(s.lovieAsked,0,t);
    s.sleepToy = s.sleeping && ['hug','beside'].includes(s.sleepToy) ? s.sleepToy : 'none';
    s.waitToWake = !!(s.sleeping && s.waitToWake);
  }
  function pause(s, gap) {
    for (const span of [s.waking, s.doze])
      if (span) {
        span.start += gap;
        span.end += gap;
      }
    if (s.heat) s.heat.at += gap;
    // An invitation on the old desktop is not a standing request.
    s.intent = null;
    s.afterNap = 0;
    s.waitingPlay = 0;
  }
  function room(mode, temp, outside, t = Date.now()) {
    if (mode === 'custom' && Number.isFinite(temp)) return clamp(temp, 10, 36);
    if (mode === 'cool') return 17;
    if (mode === 'warm') return 29;
    if (mode === 'normal') return 23;
    const season = -Math.cos(((new Date(t).getMonth() - 0.5) * Math.PI) / 6);
    return (
      Math.round(
        10 * clamp(23.5 + season * 0.6 + (Number.isFinite(outside) ? (outside - 18) * 0.045 : 0), 22, 25)
      ) / 10
    );
  }
  // While settling into a different position the animal sleeps more lightly.
  // Leave a long deep interval between turns, including the first few minutes.
  function sleepDepth(s, seconds) {
    const seed = clamp(s.sleepSeed);
    const first = 68 + seed * 109;
    const span = 268 + seed * 411;
    if (seconds < first + span - 49) return clamp((seconds - 18) / 92);
    const age = (seconds - first) % span;
    const distance = Math.min(age, span - age);
    const x = clamp((distance - 14) / 35);
    return 0.48 + 0.52 * x * x * (3 - 2 * x);
  }
  function wake(s, t, opts = {}) {
    const night = hours(t) >= 23 || hours(t) < 6;
    const deep = sleepDepth(s, (t - s.sleepSince) / 1000) >= 0.75;
    const [lo, hi] = opts.natural ? [20, 60] : opts.pat && deep ? [90, 180] : [45, 100];
    const r = (opts.rng || Math.random)();
    const sec = (lo + (hi - lo) * r) * timing[s.pet.breed] * (night && !opts.natural ? 1.18 : 1);
    s.waking = {
      start: t,
      end: t + Math.round(1000 * sec),
      natural: !!opts.natural,
      variant: Math.floor(6 * r),
      step: 0
    };
    s.justWoke = true;
    s.doze = null;
    s.waitToWake = false;
  }
  function heat(s, t) {
    return clamp((s.heat?.level || 0) * Math.exp(-Math.max(0, t - (s.heat?.at || 0)) / 24500));
  }
  function senses(s, t = Date.now()) {
    const temp = Number.isFinite(s.roomC) ? s.roomC : 23;
    const breed = s.pet.breed,
      dog = DOGS.includes(breed);
    const slept = s.sleeping ? Math.max(0, t - s.sleepSince) / 1000 : 0;
    const depth = sleepDepth(s, slept);
    const w = s.waking;
    const inertia = w && !s.sleeping ? clamp((w.end - t) / Math.max(1, w.end - w.start)) : 0;
    const doze = s.doze ? clamp((t - s.doze.start) / (s.doze.end - s.doze.start)) : 0;
    const awake = s.sleeping ? 0 : clamp(1 - inertia * 0.9 - doze * 0.64);
    const snowDog=breed==='husky'||breed==='samoyed';
    const hot = clamp((temp - (snowDog ? 24 : 26)) / 5);
    const insulation = s.sleeping && s.blanket ? 0.22 : 1;
    const cold = clamp(((snowDog ? 16 : 21) - temp) / 5) * insulation;
    const exercise = heat(s, t);
    const interest = clamp((s.stats.boredom + 25) / 100);
    const energy = s.stats.energy;
    const safety = clamp(0.36 + (s.life?.bond || 0) * 0.005 + s.stats.mood * 0.002);
    const intent = s.intent?.until > t ? s.intent : null;
    const quiet =
      meeting(s,t) ||
      intent?.initiative === 'quiet' ||
      intent?.type === 'comfort_owner' ||
      intent?.type === 'quiet' ||
      intent?.type === 'rest';
    const sleepiness = Math.max(doze, clamp((38 - energy) / 38), inertia * 0.65);
    const pant = dog && !s.sleeping && awake > 0.52 ? clamp((Math.max(hot, exercise) - 0.23) / 0.58) : 0;
    return {
      awake,
      inertia,
      depth,
      doze,
      sleepiness,
      hot,
      cold,
      temp,
      exercise,
      pant,
      safety,
      excitement: clamp(exercise + 0.24 * interest) * awake,
      curiosity: awake * interest * (quiet ? 0.18 : 1),
      social: clamp((s.stats.attachment + 25) / 100 + interest * 0.25),
      comfort: clamp(safety + 0.27 - 0.35 * (hot + cold) +
        (s.sleeping && s.blanket ? 0.12 * (1-hot) : 0)),
      focus: intent?.attention || 'ambient',
      intent,
      quiet,
      style: intent?.style || 'normal',
      phase: s.sleeping
        ? slept < 10
          ? '入睡'
          : depth < 0.75
            ? '浅睡'
            : '熟睡'
        : inertia > 0.5
          ? '迷糊'
          : inertia > 0
            ? '苏醒'
            : doze > 0
              ? '犯困'
              : '清醒'
    };
  }
  // A suggestion from the owner and an unprompted play bout draw on the
  // same preferences. Do not roll while enumerating possible actions.
  function lovieInterest(s) {
    const {energy,mood,boredom}=s.stats;
    const temperament={clingy:.14,lively:.07,mischievous:.09,goofy:.1,lazy:-.08,tsundere:-.13};
    return clamp(.4+(temperament[s.pet.personality]||0)+.003*boredom+
      .002*(energy-50)+.003*Math.max(0,54-mood),.22,.88);
  }
  function bedtimeToy(s,t) {
    const close=s.pet.personality==='clingy';
    const justPlayed=s.lastLovie && t-s.lastLovie<12*60000;
    const comfort=clamp((55-s.stats.mood)/44);
    const bring=clamp(.59+.14*close+.18*comfort+.21*!!justPlayed+.09*!!s.sick,.42,.94);
    const hold=clamp(.45+.18*close+.19*comfort+.09*!!justPlayed,.3,.84);
    // Mix the existing sleep seed so that pose and toy aren't tied together.
    const draw=(s.sleepSeed*97.41+.23)%1;
    return draw>=bring?'none':draw<bring*hold?'hug':'beside';
  }
  function exert(s, id, t) {
    if(id==='lovie')s.lastLovie=t;
    const added = {
      run: 0.93,
      play: 0.96,
      tease: 0.65,
      dance: 0.55,
      stalk: 0.24,
      welcome_wag: 0.32,
      hop: 0.36,
      pounce: 0.42,
      come: 0.19,
      dig: 0.44,
      roll: 0.23,
      wave: 0.08
    }[id];
    const joyful =
      DOGS.includes(s.pet.breed) && ['pet', 'pat'].includes(id) && s.petStreak?.count >= 3 ? 0.12 : 0;
    if (added || joyful)
      s.heat = { at: t, level: clamp(heat(s, t) + ((added || 0) + joyful) * senses(s, t).awake) };
    if (id === 'sleep') {
      s.waking = s.intent = s.doze = s.heat = null;
      s.justWoke = false;
      s.sleepSeed = Math.random();
      s.sleepToy = bedtimeToy(s,t);
    }
    if (id === 'shake' && s.waking?.end > t) {
      const w = s.waking,
        inertia = (w.end - t) / (w.end - w.start);
      w.end = Math.min(w.end, t + 2600);
      w.start = w.end - (w.end - t) / inertia;
      w.step = 5;
    }
  }
  // Advance the routine by wall time; no queued trick can replay after a long pause.
  function ritual(s, t, needed, rng = Math.random, engaged = false) {
    if (s.sleeping) return;
    if (s.waking) {
      const w = s.waking;
      if (t >= w.end) {
        s.waking = null;
        s.justWoke = false;
        return;
      }
      if (engaged) return;
      const u = (t - w.start) / (w.end - w.start);
      const sequence = [
        [0.04, 'yawn'],
        [0.22, w.variant % 2 ? 'daze' : 'look'],
        [0.43, 'stretch'],
        [0.66, w.variant % 3 ? 'daze' : 'groom'],
        [0.88, w.variant === 1 ? 'slow_blink' : 'shake']
      ];
      let action;
      while (w.step < sequence.length && u >= sequence[w.step][0]) action = sequence[w.step++][1];
      if (action && (t - s.lastOwnerAt > 2500 || w.natural)) return action;
      return;
    }
    if (!needed) {
      s.doze = null;
      return;
    }
    if (engaged) return;
    if (!s.doze) {
      const length = clamp((36 + 64 * rng()) * timing[s.pet.breed], 30, 120) * 1000;
      s.doze = { start: t, end: t + length, step: 0 };
      return 'yawn';
    }
    const d = s.doze;
    if (t >= d.end) return 'sleep';
    if (t > d.end - 14000 && d.step < 2) {
      d.step = 2;
      return DOGS.includes(s.pet.breed) ? 'lie' : 'loaf';
    }
    if (t > d.end - 23000 && d.step === 1 && ['siamese', 'orange'].includes(s.pet.breed)) {
      d.step = 1.5;
      return 'knead';
    }
    if (t > d.start + 8500 && !d.step) {
      d.step = 1;
      return 'daze';
    }
  }
  function intent(s, t, type, opts = {}) {
    if (!intentTypes.includes(type)) return;
    if (s.intent?.until > t && s.intent.explicit && !opts.explicit) return;
    const quiet = ['comfort_owner', 'quiet', 'rest'].includes(type);
    s.intent = {
      type,
      at: t,
      until: t + clamp(opts.duration || (quiet ? 180 : 60), 8, 3600) * 1000,
      attention: ['owner', 'toy', 'ambient'].includes(opts.attention)
        ? opts.attention
        : type === 'invite_play'
          ? 'toy'
          : 'owner',
      emotion: ['gentle', 'curious', 'happy', 'sleepy', 'puzzled', 'proud', 'hopeful', 'wary', 'relieved', 'bashful', 'disappointed'].includes(opts.emotion)
        ? opts.emotion
        : quiet
          ? 'gentle'
          : 'curious',
      style: ['gentle', 'slow', 'eager', 'normal'].includes(opts.style)
        ? opts.style
        : quiet
          ? 'gentle'
          : 'normal',
      initiative: quiet ? 'quiet' : opts.initiative === 'quiet' ? 'quiet' : 'normal',
      explicit: !!opts.explicit
    };
  }
  // A bid for contact is resolved by a real hand, toy or paw tap. Persist
  // just the last few outcomes, never an unfinished gesture across a restart.
  const bids = { seek_touch:'pet', invite_play:'play', offer_paw:'highfive' };
  const labels = { seek_touch:'求摸摸', invite_play:'邀玩', offer_paw:'伸爪击掌' };
  function history(list, now) {
    return !Array.isArray(list) ? [] : list.slice(-6).filter(e=>e &&
      Object.hasOwn(bids,e.kind) && Number.isFinite(e.at) && e.at>now-30*86400000 &&
      e.at<=now && typeof e.answered==='boolean').map(({kind,at,answered})=>({kind,at,answered}));
  }
  function startOffer(s, t, kind, seconds) {
    if (!Object.hasOwn(bids,kind) || s.sleeping || s.preferences?.quiet || s.pendingOffer) return false;
    s.pendingOffer = { kind, at:t, until:t+1000*clamp(seconds,4,19) };
    return true;
  }
  function resolveOffer(s, t, response, unavailable=false) {
    const offer=s.pendingOffer;
    if (!offer) return false;
    if (unavailable || s.sleeping || s.preferences?.quiet) {
      s.pendingOffer=null;
      return false;
    }
    const answered=response===bids[offer.kind] && t<=offer.until && t>=offer.at;
    if (t<=offer.until && !answered) return false;
    s.pendingOffer=null;
    if (t-offer.until>10000) return false;
    const result={kind:offer.kind,at:t,answered};
    s.life.exchanges=history([...(s.life.exchanges||[]),result],t);
    if (answered) {
      s.answeredOffer=result;
      noticeReply(s,offer.kind,t);
      s.stats.attachment=clamp(s.stats.attachment+1,0,100);
    }
    if (s.intent?.type===offer.kind) s.intent=null;
    return answered;
  }
  function answerMotion(s, t, action, touch) {
    const last=s.answeredOffer;
    if (!last || t-last.at>1600 || t<last.at || s.sleeping || s.sick) return;
    const actual=touch?.style==='highfive'?'highfive':action==='pat'?'pet':action==='tease'?'play':action;
    if (actual!==bids[last.kind]) return;
    s.answeredOffer=null;
    return DOGS.includes(s.pet.breed) ? (s.pet.breed==='husky'?'head_tilt':'welcome_wag')
      : (s.pet.breed==='american' && actual!=='pet'?'wink':'slow_blink');
  }

  function wish(s,t,info,env={}) {
    const {stats,pet} = s;
    const prior=s.life?.exchanges||[], last=prior.at(-1);
    const didNotRespond=last && !last.answered;
    const slow=didNotRespond && prior.at(-2)?.answered===false;
    const delay=(slow ? 42 : didNotRespond ? 20 : 9)*60000;
    const pause = s.sleeping || s.doze || s.waking?.end>t || s.waitingPlay>t ||
      s.sick || s.shyUntil>t || s.pendingOffer || s.preferences?.quiet || senses(s,t).quiet ||
      env.ownerTyping || env.locked || env.idleSec>120 || env.busy || env.night ||
      stats.energy<32 || stats.mood<35 || Math.min(stats.fullness,stats.hydration)<26 ||
      (last && t-last.at<delay);
    if (pause) return '';
    const habit=info.habits;
    const playful = stats.energy>54 && stats.boredom>42;
    const scores={
      seek_touch:(pet.personality==='clingy'?3:1)+Number(!!info.part)+
        Number(!!(habit.chin?.familiar || habit.bedtime?.familiar))*3,
      offer_paw:(pet.breed==='golden'||pet.breed==='american'?3:1)+Number(!!habit.highfive?.familiar)*3,
      invite_play:(playful?4:0)+Number(!!habit.play?.familiar)*3+Number(pet.breed==='husky')
    };
    for(const e of prior) if (e.answered) scores[e.kind]+=0.37;
    for(const kind of answers)scores[kind]*=preference(s,kind,t);
    if(last) scores[last.kind]-=last.answered?1.55:6;
    if (stats.energy<47 || t-(s.lastInvite||0)<360000) scores.invite_play=-1;
    if (stats.energy<38 || s.petStreak?.count>2 && t-s.lastOwnerAt<45000) scores.seek_touch=-1;
    return Object.keys(bids).filter(k=>scores[k]>0).sort((a,b)=>scores[b]-scores[a])[0]||'';
  }

  function opportunity(s,t,info,env) {
    const last=s.life?.exchanges?.at(-1);
    const recent=last && t-last.at<86400000 ?
      '上次'+labels[last.kind]+(last.answered?'有回应。':'没有回应，不追问。'):'';
    const wanted=wish(s,t,info,env);
    if(!wanted) return recent+'现在安静相伴，不索取互动。';
    return recent+'现在可提出互动。熟悉的玩法：'+Object.entries(info.habits)
      .filter(([,v])=>v.familiar).map(([,v])=>v.name).join('、')+'。';
  }

  function offerSteps(s, requested, info, initial) {
    const dog=DOGS.includes(s.pet.breed);
    const quiet=s.pet.breed==='british'||s.pet.personality==='lazy';
    const intro = ['look','listen','head_tilt','slow_blink','sniff'].includes(initial) ? initial :
      (dog?'head_tilt':quiet?'slow_blink':'look');
    const action = {offer_paw:'flex_paw',invite_play:'invite',
      seek_touch:quiet?'slow_blink':(info.favorite==='chin'||!dog?'rub':'head_tilt')}[requested];
    if(!action) return [];
    const seconds=requested==='offer_paw'?7.2:requested==='invite_play'?6.4:3.4;
    const wait=requested==='offer_paw'?0:info.familiarity>0.35?9:6;
    const rest=dog?'chin_rest':quiet?'loaf':'lie';
    const steps=[{ action:intro===action?'look':intro,seconds:2.36,mode:'once' },
      { action,seconds,mode:'once',offer:requested,wait:seconds+wait }];
    if(wait) steps.push({action:'sit',seconds:wait,mode:'hold'});
    steps.push({action:rest,seconds:19+8*info.familiarity,mode:'hold'});
    return steps;
  }

  function mischief(s, id, t, rng = Math.random) {
    // Treat energetic requests as invitations. Never reinterpret an actual
    // care action, a promised trick, or the owner's request to stop.
    if(!s.sleeping&&!s.sick&&['run','dance','hop','joy_turn','play','tease','pounce'].includes(id)){
      const repeated=s.lastInvitation?.id===id&&t-s.lastInvitation.at<18000;
      s.lastInvitation={id,at:t};
      const withdrawn=s.stats.mood<27||s.feeling?.until>t;
      if(s.stats.energy<24||s.waking?.end>t)return 'lie';
      if(withdrawn)return 'slow_blink';
      if(repeated&&rng()<(s.pet.personality==='lazy'?.74:.33))return 'head_tilt';
    }
    if (
      s.pet.breed !== 'husky' ||
      !['sit', 'come', 'run', 'flex_paw', 'hop'].includes(id) ||
      s.sleeping ||
      s.sick ||
      s.waking?.end > t
    )
      return id;
    const repeat = s.lastReplyTrick?.id === id && t - s.lastReplyTrick.time < 25000;
    s.lastReplyTrick = { id, time: t };
    if (repeat || rng() >= 0.12 - 0.07 * clamp((s.life?.bond || 0) / 70)) return id;
    return { sit: 'lie', come: 'head_tilt', run: 'roll', flex_paw: 'wave', hop: 'play_bow' }[id];
  }
  return {
    day,
    learn,
    habits,
    clean,
    pause,
    room,
    wake,
    senses,
    exert,
    ritual,
    intent,
    intentTypes,
    history, startOffer, resolveOffer, answerMotion, wish, opportunity, offerSteps,
    meeting, meetingPose, preference, coach, lessons,
    mischief, lovieInterest, calendarNote, appointmentStep
  };
});
