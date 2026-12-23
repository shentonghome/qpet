(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QPetLife = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, Number(v) || 0));
  const day = (t) => {
    const d = new Date(t);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  };
  const hours = (t) => new Date(t).getHours();
  const DOGS = ['husky', 'golden'];
  const timing = { siamese: 1, british: 1.12, orange: 1.23, american: 0.77, husky: 1.13, golden: 0.72 };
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
  function clean(s, t) {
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
    if (
      !['面试', '考试', '答辩', '比赛', '汇报', '会议'].includes(s.appointment?.event) ||
      ![day(t), day(t) + 1].includes(s.appointment.day)
    )
      s.appointment = null;
    s.preferences = {
      quiet: !!s.preferences?.quiet,
      owner: typeof s.preferences?.owner === 'string' ? s.preferences.owner.slice(0, 12) : ''
    };
    if (!(s.waitingPlay > t && s.waitingPlay <= t + 43200000)) s.waitingPlay = 0;
    s.sleepSeed = clamp(s.sleepSeed);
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
    const hot = clamp((temp - (breed === 'husky' ? 24 : 26)) / 5);
    const insulation = s.sleeping && s.blanket ? 0.22 : 1;
    const cold = clamp(((breed === 'husky' ? 16 : 21) - temp) / 5) * insulation;
    const exercise = heat(s, t);
    const interest = clamp((s.stats.boredom + 25) / 100);
    const energy = s.stats.energy;
    const safety = clamp(0.36 + (s.life?.bond || 0) * 0.005 + s.stats.mood * 0.002);
    const intent = s.intent?.until > t ? s.intent : null;
    const quiet =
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
      comfort: clamp(safety + 0.27 - 0.35 * (hot + cold)),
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
  function exert(s, id, t) {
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
      emotion: ['gentle', 'curious', 'happy', 'sleepy', 'puzzled', 'proud', 'hopeful'].includes(opts.emotion)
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
  function mischief(s, id, t, rng = Math.random) {
    if (
      s.pet.breed !== 'husky' ||
      !['sit', 'come', 'run', 'flex_paw', 'hop'].includes(id) ||
      s.sleeping ||
      s.sick ||
      s.waking?.end > t
    )
      return id;
    const repeat = s.lastTrick?.id === id && t - s.lastTrick.time < 25000;
    s.lastTrick = { id, time: t };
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
    mischief
  };
});
