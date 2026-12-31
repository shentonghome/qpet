(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./companionship.js'),require('./catalog.js'),require('./calendar.js'),require('./blueprint.js'));
  else root.QPetCore = factory(root.QPetLife,root.QPetCatalog,root.QPetCalendar,root.QPetBlueprint);
})(typeof self !== 'undefined' ? self : this, function (mind,catalog,calendar,blueprint) {
  'use strict';

  const BREEDS = catalog.breeds;

  const PERSONALITIES = {
    clingy: {
      id: 'clingy',
      name: '粘人',
      desc: '喜欢跟着主人、爱被摸，容易吃醋',
      petTolerance: null,
      petGain: 1.15,
      beatBias: { come: 1.8, meow: 1.7, rub: 2.2, look: 1.3, pounce: 1.3, lie: 1.0 }
    },
    tsundere: {
      id: 'tsundere',
      name: '傲娇',
      desc: '讲究仪态，嘴硬心软，被摸多了会不耐烦',
      petTolerance: 4,
      petGain: 0.8,
      overAction: 'hiss',
      beatBias: { daze: 1.5, look: 1.7, groom: 1.4, refuse: 1.3, rub: 0.6, come: 0.7, meow: 0.7 },
      overSay: ['哼！摸够了没有！', '别、别摸了！才不喜欢呢！']
    },
    lively: {
      id: 'lively',
      name: '活泼',
      desc: '聪明热情，学得快，喜欢接飞盘和递爪',
      petTolerance: null,
      petGain: 1.1,
      beatBias: {
        hop: 2.4,
        tailplay: 2.0,
        giggle: 2.0,
        flex_paw: 1.6,
        pounce: 2.0,
        wander: 1.4,
        lie: 0.6,
        daze: 0.7
      }
    },
    lazy: {
      id: 'lazy',
      name: '懒惰',
      desc: '能躺着绝不坐着，慢悠悠',
      petTolerance: 7,
      petGain: 0.9,
      overAction: 'refuse',
      sleepThreshold: 24,
      beatBias: {
        lie: 2.6,
        daze: 1.8,
        yawn: 2.2,
        stretch: 1.3,
        sleep: 1.8,
        hop: 0.4,
        tailplay: 0.4,
        wander: 0.6,
        pounce: 0.5
      },
      overSay: ['唔…别吵我睡觉…', '……（翻了个身不理你）']
    },
    mischievous: {
      id: 'mischievous',
      name: '调皮',
      desc: '好奇心重，爱捣蛋',
      petTolerance: 5,
      petGain: 1.0,
      overAction: 'hiss',
      beatBias: { wander: 1.9, tailplay: 1.8, hop: 1.5, pounce: 1.8, flex_paw: 1.5, giggle: 1.4, sit: 0.7 },
      overSay: ['再摸我就咬你哦！', '哼！我要开始捣蛋了！']
    },
    glutton: {
      id: 'glutton',
      name: '贪吃慵懒',
      desc: '爱晒太阳睡懒觉，闻到好吃的才舍得起来',
      petTolerance: 6,
      petGain: 1.0,
      overAction: 'refuse',
      beatBias: {
        sniff: 1.7,
        meow: 1.6,
        rub: 1.5,
        tailplay: 1.15,
        roll: 1.4,
        hop: 0.7,
        lie: 1.45,
        loaf: 1.35,
        sunbathe: 1.55
      },
      overSay: ['摸得我痒痒的！先给我吃的再说！', '哼，摸完要赔我小鱼干！']
    },
    goofy: {
      id: 'goofy',
      name: '憨憨戏精',
      desc: '威风又憨厚，好奇时偶尔会听错指令',
      petTolerance: null,
      petGain: 1.05,
      beatBias: {
        hop: 2.2,
        pounce: 2.2,
        giggle: 2.0,
        wander: 1.6,
        tailplay: 1.8,
        howl: 1.0,
        lie: 0.6,
        daze: 0.7
      }
    }
  };
  const DEFAULT_PERSONALITY = catalog.map(b=>b.temper);
  // Durations are in seconds except for the quiet time after an owner
  // interaction (minutes). A change of planner never changes temperament.
  const RHYTHMS = {
    clingy: {
      rest: [84, 146],
      gap: 32,
      pace: 1.03,
      active: 0.89,
      wake: 6,
      favorites: ['rub', 'come', 'meow', 'knead'],
      line: '喜欢抚摸，越摸越放松，抬眼、蹭手、慢眨眼。摸完留在主人身边，不跑开、不哈气、不拒绝。',
      reply: '嗯，我在听呢。再靠近你一点点。'
    },
    tsundere: {
      rest: [125, 178],
      gap: 57,
      pace: 1.19,
      active: 0.56,
      wake: 4,
      favorites: ['slow_blink', 'listen', 'groom', 'look'],
      line: '高傲优雅，安静爱面子，偶尔自己过来轻蹭。刚靠近时被摸会闪开、回头偷看；不喜欢连摸和碰爪、尾、肚皮。',
      reply: '耳朵朝着你呢。你接着说嘛。'
    },
    glutton: {
      rest: [118, 172],
      gap: 44,
      pace: 1.12,
      active: 0.71,
      wake: 5,
      favorites: ['sniff', 'roll', 'rub', 'tailplay'],
      line: '贪吃又慵懒，对香味格外好奇，饭后舔爪、伸懒腰，喜欢晒太阳。',
      reply: '我给你留了个最暖和的位置。'
    },
    mischievous: {
      rest: [69, 115],
      gap: 24,
      pace: 0.91,
      active: 1.14,
      wake: 6,
      favorites: ['tailplay', 'flex_paw', 'wink', 'pounce'],
      line: '爱藏爪再伸出来，先歪头瞄准，再轻扑，一会儿又装作若无其事。',
      reply: '我在猜你下一句，猜对有奖励吗？'
    },
    goofy: {
      rest: [58, 94],
      gap: 21,
      pace: 0.87,
      active: 1.23,
      wake: 7,
      favorites: ['howl', 'play_bow', 'hop', 'shake'],
      line: '威风又憨憨，好奇爱模仿，喜欢夸张歪头、抖耳、短跑。越摸越开心，摇尾、歪头，绝不因连摸拒绝或生气。',
      reply: '嗷呜～我试着学你刚才的语气！'
    },
    lively: {
      rest: [78, 131],
      gap: 28,
      pace: 0.96,
      active: 1.04,
      wake: 6,
      favorites: ['come', 'flex_paw', 'play_bow', 'rub'],
      line: '聪明热情，反应快，先摇尾再靠近，主动递爪。越摸越开心，绝不因连摸拒绝或生气。',
      reply: '我把爪子放在这里，陪你慢慢说。'
    },
    lazy: {
      rest: [142, 180],
      gap: 66,
      pace: 1.22,
      active: 0.45,
      wake: 4,
      favorites: ['stretch', 'yawn', 'slow_blink'],
      line: '动作舒缓，喜欢安静地趴着。',
      reply: '嗯……我听着呢。'
    }
  };
  const resting = (id) => ['chin_rest', 'lie', 'loaf', 'loaf_paws', 'curl', 'sunbathe'].includes(id);
  const individual=catalog.map(b=>{
    if(!b.habits)return null;
    const [rest,gap,pace,active,,favorites,reply]=b.habits;
    return {...RHYTHMS[b.temper],rest,gap,pace,active,favorites,reply,line:b.character||b.desc.replaceAll(' · ','，')+'。'};
  });
  function rhythmOf(state) {
    const base=individual[state?.pet?.breed],custom=RHYTHMS[personalityOf(state).id];
    if(!base||!state?.character||state.pet.personality===DEFAULT_PERSONALITY[state.pet.breed])return base||custom;
    return {...base,rest:custom.rest,gap:custom.gap,pace:custom.pace,active:custom.active,
      line:personalityOf(state).desc,favorites:[...new Set([...custom.favorites.slice(0,2),...base.favorites])]};
  }
  function restSeconds(state, rng = Math.random) {
    const [lo, hi] = rhythmOf(state).rest;
    return Math.round(lo + (hi - lo) * rng());
  }
  function noteInteraction(state, now = Date.now()) {
    state.lastOwnerAt = now;
    state.doze = null;
    state.napUntil = 0;
    if (['invite_play', 'seek_touch', 'offer_paw', 'greet', 'celebrate'].includes(state.intent?.type)) state.intent = null;
    if (!state.sleeping) state.awakeUntil = now + rhythmOf(state).wake * 60000;
  }
  function protectedAwake(state, now = Date.now()) {
    return !state.sleeping && now < (state.awakeUntil || 0);
  }
  function shouldSleep(state, now = Date.now()) {
    if (state.sleeping || protectedAwake(state, now)) return false;
    if (state.stats.energy < 12) return true;
    if (now - state.awakeSince >= 3.5 * 3600000 && state.stats.energy < 76) return true;
    const hour = new Date(now).getHours();
    return (
      !!state.interruptedNight &&
      now - state.awakeSince < 7 * 3600000 &&
      (hour >= 23 || hour < 6) &&
      state.stats.energy < 93
    );
  }
  const affection = new Set(['gaze', 'nose_touch', 'nuzzle', 'peekaboo']);
  const tricks = ['dance', 'stalk', 'welcome_wag'];
  const BLANKETS = catalog.map(b=>b.blanket);
  // The blanket belongs to the sleeping companion, never the selected tool.
  // Chat can request an explicit state. Repeating “盖好” must not uncover it.
  function tuckIn(state, now = Date.now(), cover = !state.blanket) {
    if (!state.sleeping) return { ok: false, reply: '等我睡着再盖毯子吧。' };
    const changed=!!cover!==!!state.blanket;
    let reward = '';
    if (cover && !state.blanket) {
      const first = state.life?.daily?.blanket !== calendarDay(now);
      const senses = mind.senses(state,now);
      recordCare(state, 'blanket', now);
      if (first) {
        const {stats} = state;
        const mood = Math.min(100-stats.mood, senses.cold > 0.25 ? 8 : senses.hot > 0.4 ? 2 : 5);
        const closeness = Math.min(100-stats.attachment,2);
        stats.mood += mood;
        stats.attachment += closeness;
        reward = [mood >= 0.5 && '心情 +' + Math.round(mood),
          closeness >= 0.5 && '好感 +' + Math.round(closeness)].filter(Boolean).join(' · ');
      }
    }
    state.blanket = !!cover;
    const reply = cover ? BLANKETS[state.pet.breed] + ' · ' + (reward || '已盖好') : '小毯子收好啦。';
    return { ok: true, covered: state.blanket, changed, reply, reward };
  }
  function sleepingTouch(state, id, part, now = Date.now()) {
    if (!state.sleeping || !['pet', 'pat'].includes(id)) return null;
    const result = id === 'pat' ? registerPat(state, now) :
      { woke: false, action: 'pet', dur: 2700, say: '', needMore: 0 };
    if (!result.woke) {
      result.touch = { part: Object.hasOwn(PARTS, part) ? part : 'head', style: 'asleep' };
      if (id === 'pet') recordCare(state, 'pet', now);
    }
    return result;
  }
  const userOnly=new Set(['shake_hands','fortune','carried','keyboard']);
  function planAllowed(state, id, now = Date.now()) {
    if(userOnly.has(id) || !Object.hasOwn(ACTIONS,id))return false;
    if(id==='lovie' && (state.sleeping || state.sick || state.doze || state.waking?.end>now ||
        state.stats.energy<22 || state.stats.hydration<20 || state.stats.fullness<20 ||
        state.preferences?.quiet || (state.lastLovie && now-state.lastLovie<9*60000)))return false;
    if(mind.meeting(state,now)&&!['lie','sit','loaf','loaf_paws','chin_rest','slow_blink','daze','sleep'].includes(id))return false;
    if (
      affection.has(id) &&
      (state.sleeping ||
        state.sick ||
        state.waking?.end > now ||
        state.doze ||
        state.preferences?.quiet ||
        mind.senses(state, now).quiet ||
        state.waitingPlay > now ||
        state.shyUntil > now ||
        state.stats.energy < 24 ||
        (state.lastAffection && now - state.lastAffection < 150000))
    )
      return false;
    if (activeGames.includes(id) && (state.sleeping || state.doze || state.sick ||
        state.stats.energy<28 || state.preferences?.quiet || state.waking?.end>now ||
        mind.senses(state,now).quiet || now-(state.lastGame||0)<150000)) return false;
    if (personalActions.has(id)) {
      const needs=needLevels(state,now);
      if(!supports(state.pet.breed,id) || state.sleeping || state.doze || state.sick ||
        state.waking?.end>now || state.shyUntil>now || state.feeling?.until>now ||
        state.stats.energy<30 || state.stats.mood<45 || needs.hunger || needs.thirst ||
        state.preferences?.quiet || mind.senses(state,now).quiet ||
        (state.lastPersonalMove && now-state.lastPersonalMove<120000))return false;
    }
    if (id==='hide_box' && (now-(state.lastBox||0)<900000 || state.missedBox>=2)) return false;
    if (tricks.includes(id) && (state.stats.energy < 36 || state.stats.mood < 42 ||
        state.preferences?.quiet || state.sick || now - (state.lastTrick || 0) < 240000)) return false;
    if (id === 'sleep') return !protectedAwake(state, now);
    if (
      (state.waking?.end > now || state.doze || mind.senses(state, now).quiet) &&
      [
        'run',
        'hop',
        'pounce',
        'play_bow',
        'bark',
        'howl',
        'giggle',
        ...tricks,
        'wander',
        'dig',
        'invite',
        'sharpen_claws',
        'blep'
      ].includes(id)
    )
      return false;
    const dog = getBreed(state.pet.breed).species === 'dog';
    if (
      (id === 'invite'||id==='bring_gift') &&
      (state.waitingPlay > now ||
        state.sick ||
        state.stats.energy < 29 ||
        now - (state.lastInvite || 0) < 360000 ||
        state.preferences?.quiet)
    )
      return false;
    if (id === 'pant' && mind.senses(state, now).pant < 0.08) return false;
    if (speciesCommand(state.pet.breed, id) !== id) return false;
    if (
      state.pet.personality === 'clingy' &&
      state.petStreak?.count &&
      now - state.petStreak.lastAt < 24000 &&
      ['run', 'wander', 'come', 'pounce', 'hop', 'hiss', 'refuse', 'growl'].includes(id)
    )
      return false;
    if (
      dog &&
      ['refuse', 'growl'].includes(id) &&
      state.petStreak?.count &&
      now - state.petStreak.lastAt < 30000
    )
      return false;
    if (state.pet.personality === 'tsundere' && ['come', 'rub'].includes(id) && now < state.shyUntil)
      return false;
    return true;
  }
  function temperamentPrompt(state, now = Date.now()) {
    const p = rhythmOf(state);
    const lines = [
      p.line,
      getBreed(state.pet.breed).species === 'cat'
        ? '只有喝水和舔爪才伸舌头。猫面包有揣手手（loaf_paws）和全收（loaf）两种姿势。'
        : '用耳朵和尾巴表达开心，安静时闭嘴，热或运动后才喘气。',
      `偏爱 ${p.favorites.join('、')}。自主动作平均间隔至少 ${p.gap} 秒。选好休息姿态后，一次停留 ${p.rest[0]}～${p.rest[1]} 秒，只动耳尖、眼睛、尾巴，之后留白。`
    ];
    if (protectedAwake(state, now))
      lines.push('主人正在和你互动，保持清醒。困了可以慢眨眼、轻轻回应，禁止自行睡觉。');
    if (state.shyUntil > now) lines.push('刚刚躲开了手，先留一点距离。');
    else if (state.approachedUntil > now) lines.push('你刚刚主动凑近，想待在身边，但不想被摸。');
    return lines.join('');
  }
  // The last posture can outlive a planning window. Keep the animation in
  // hold mode and defer the next plan until the pet has actually rested.
  function settlePlan(state, steps, windowSec, rng = Math.random) {
    let elapsed = 0;
    const result = [];
    for (const s of steps) {
      const step = { ...s };
      if (resting(step.action)) {
        step.mode = 'hold';
        step.seconds = Math.max(step.seconds, restSeconds(state, rng), windowSec - elapsed);
        step.seconds = Math.round(step.seconds * 10) / 10;
        result.push(step);
        elapsed += step.seconds;
        break;
      }
      result.push(step);
      elapsed += step.seconds;
    }
    return { steps: result, windowSec: Math.max(windowSec, Math.round(elapsed * 10) / 10) };
  }
  function pacedSeconds(state, id, seconds) {
    const a = ACTIONS[id],
      r = a.range;
    if (!r || a.kind === 'hold') return seconds;
    const profile = rhythmOf(state);
    const base = clamp(seconds, r[0], r[2]);
    const natural = a.kind === 'loop' ? Math.min(r[2], r[1] * 1.5) : r[1];
    return (
      Math.round(
        10 *
          clamp(
            (base * 0.65 + natural * 0.35) *
              (state.pet.breed === 'golden'
                ? 0.81
                : state.pet.breed === 'orange' && id === 'feed'
                  ? 0.8
                  : profile.pace),
            r[0],
            r[2]
          )
      ) / 10
    );
  }
  const PET_STREAK_RESET_MS = 8000;
  const NEED_SPEAK_COOLDOWN_MS = 230000;

  // Daily care rhythm shared by decay, local reflexes and LLM context.
  const CARE = {
    POOP_OVERDUE_HOURS: 24, // uncleaned poop harms health after 1 day
    POOP_MIN_INTERVAL_HOURS: 20, // roughly one poop a day
    POOP_MORNING_START: 6, // generally in the morning (06:00-12:00)
    POOP_MORNING_END: 12,
    BATH_MAX_HOURS: 7 * 24, // a bath about once a week
    STARVE_MAX_HOURS: 72, // can go at most 3 days without a meal
    MEAL_GAP_HOURS: 6, // daytime meals about every 6 hours
    HUNGER_URGENT_HOURS: 12,
    MEAL_SLOT_WINDOW_MIN: 30, // 11:50 / 17:50 meal windows stay open 30 min
    MEAL_TIMES: [
      { hour: 11, minute: 50, slot: 'lunch', label: '午饭' },
      { hour: 17, minute: 50, slot: 'dinner', label: '晚饭' }
    ],
    THIRST_HOURS: 2, // thirsty after about 2 hours without water
    THIRST_URGENT_HOURS: 4,
    TIRED_AWAKE_HOURS: 3.5, // gets sleepy every few hours awake
    TIRED_REMIND_COOLDOWN_MIN: 210,
    NIGHT_START_HOUR: 23,
    NIGHT_END_HOUR: 5,
    NIGHT_REMIND_COOLDOWN_MIN: 45,
    SEDENTARY_ACTIVE_MIN: 30, // remind to move after 30 min of continuous use
    SEDENTARY_REMIND_COOLDOWN_MIN: 60, // and at most once per hour
    DRINK_REMIND_COOLDOWN_MIN: 60,
    MEAL_REMIND_COOLDOWN_MIN: 60,
    UNLOCK_GREET_COOLDOWN_MS: 90000,
    OWNER_IDLE_ACTIVE_SEC: 120,
    OWNER_IDLE_RESET_SEC: 300
  };

  function dayKey(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function hoursSince(ts, now) {
    const t = Number(ts);
    if (!t || t > now) return 0;
    return (now - t) / 3600000;
  }
  // Event times are real dates. Only unmet needs and elapsed sleep pause
  // when another companion is on the desktop.
  const careTimers = { feed: 'lastMealAt', water: 'lastDrinkAt', bathe: 'lastBatheAt' };
  // Exclude only the part of the absence after the last real care action.
  // A call to feed or clean can arrive between resuming and the next tick.
  function pauseNeeds(state, from, now) {
    const gap = Math.max(0, now - from);
    state.restMs ||= {};
    for (const key of Object.values(careTimers)) {
      const age = Math.max(0, now - state[key]);
      state.restMs[key] = Math.min(age, (state.restMs[key] || 0) + gap);
    }
    if (state.awakeSince) state.awakeSince = Math.min(now, state.awakeSince + gap);
    if (state.poop?.has) state.poop.at = Math.min(now, state.poop.at + gap);
    state.lastPoopAt = Math.min(now, state.lastPoopAt + gap);
    state.lastTick = now;
  }
  function resumeCare(state, pausedAt, now = Date.now()) {
    const gap = Math.max(0, now - pausedAt);
    pauseNeeds(state, pausedAt, now);
    mind.pause(state, gap);
    if (state.awakeUntil > pausedAt) state.awakeUntil += gap;
    state.shyUntil = state.approachedUntil = 0;
    if (state.sleepSince) state.sleepSince = Math.min(now, state.sleepSince + gap);
  }
  function activeHours(state, key, now) {
    return hoursSince(state[key] + (state.restMs?.[key] || 0), now);
  }
  function careStatus(state, now) {
    now = now || Date.now();
    const s = (state && state.stats) || {};
    const poop = state && state.poop && state.poop.has ? state.poop : null;
    const poopHours = poop ? hoursSince(poop.at || now, now) : 0;
    const hoursSinceDrink = state ? activeHours(state, 'lastDrinkAt', now) : 0;
    const hoursSinceMeal = state ? activeHours(state, 'lastMealAt', now) : 0;
    const hoursSinceBathe = state ? activeHours(state, 'lastBatheAt', now) : 0;
    const awakeHours = state && state.awakeSince ? hoursSince(state.awakeSince, now) : 0;
    return {
      poop: { has: !!poop, hours: poopHours, overdue: !!poop && poopHours > CARE.POOP_OVERDUE_HOURS },
      hoursSinceDrink: hoursSinceDrink,
      hoursSinceMeal: hoursSinceMeal,
      hoursSinceBathe: hoursSinceBathe,
      awakeHours: awakeHours,
      hungry: hoursSinceMeal >= CARE.MEAL_GAP_HOURS || (s.fullness !== undefined && s.fullness < 38),
      thirsty: hoursSinceDrink >= CARE.THIRST_HOURS || (s.hydration !== undefined && s.hydration < 38),
      starveOverdue: hoursSinceMeal > CARE.STARVE_MAX_HOURS,
      bathOverdue: hoursSinceBathe > CARE.BATH_MAX_HOURS
    };
  }

  function personalityOf(state) {
    const breed = state && state.pet && state.pet.breed;
    const bound = DEFAULT_PERSONALITY[breed];
    if(state?.character&&Object.hasOwn(PERSONALITIES,state.pet?.personality))return PERSONALITIES[state.pet.personality];
    if (bound && PERSONALITIES[bound]) return PERSONALITIES[bound];
    const id = state && state.pet && state.pet.personality;
    return PERSONALITIES[id] || PERSONALITIES.clingy;
  }
  function personalityIdForBreed(breed) {
    return DEFAULT_PERSONALITY[breed] || 'clingy';
  }

  function getBreed(id) {
    return (
      BREEDS.find(function (b) {
        return b.id === id;
      }) || BREEDS[0]
    );
  }

  function clamp(v, a, b) {
    return Math.max(a === undefined ? 0 : a, Math.min(b === undefined ? 100 : b, v));
  }

  // A day starts at local midnight; using the calendar avoids DST and short-day errors.
  const PARTS = {
    head: '脑袋',
    ear: '耳朵',
    chin: '下巴',
    body: '后背',
    rump: '尾巴根',
    belly: '肚皮',
    paw: '爪子',
    tail: '尾巴'
  };
  const NAMES = catalog.map(b=>b.nick);
  const birthdayPattern=/^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
  function monthDay(t) {
    const d=new Date(t);
    return String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  function validDay(key) {
    if(typeof key!=='string'||!birthdayPattern.test(key))return false;
    const [m,d]=key.split('-').map(Number);
    return monthDay(new Date(2000,m-1,d))===key;
  }
  function specialDay(s,now=Date.now()) {
    const d=new Date(now), year=d.getFullYear(), today=monthDay(d);
    const match=key=>key===today || (key==='02-29'&&today==='02-28'&&new Date(year,1,29).getMonth()===2);
    const pet=!!s.life && match(s.life.birthday) && (!s.life.birthYear||year>s.life.birthYear);
    const owner=match(s.ownerDay?.date);
    return {year,pet,owner,festive:pet||owner};
  }
  function pendingOccasion(s,now=Date.now()) {
    if(!s.life || s.sleeping || s.waking || s.doze || s.preferences?.quiet || s.sick)return null;
    const day=specialDay(s,now);
    const owner=day.owner && s.ownerDay.greeted!==day.year;
    const pet=day.pet && s.life.greeted!==day.year;
    const event=calendar?.today(now);
    const date=calendarDay(now);
    if(!owner && !pet){
      if(day.festive||!event||s.life.festivalDay>=date||now-s.life.met<90000)return null;
      return {id:event.id,label:event.label,year:day.year,festival:true};
    }
    const id=pet&&owner?'togetherBirthday':owner?'ownerBirthday':'petBirthday';
    const label=pet&&owner?'一起过生日':owner?'生日快乐':s.pet.name+'的生日';
    return {id,label,year:day.year,owner,pet};
  }
  function celebrate(s,now=Date.now()) {
    const pending=pendingOccasion(s,now);
    if(!pending)return null;
    const {id,label,owner,pet,year}=pending;
    if(pending.festival){
      const event=calendar.today(now);
      s.life.festivalDay=calendarDay(now);
      const dog=getBreed(s.pet.breed).species==='dog';
      const actionId=event.id==='qingming'?'slow_blink':['spring','eve'].includes(event.id)?'fortune':
        dog?'welcome_wag':event.id==='moon'?'look_up':'wave';
      return {actionId,source:'festival',say:event.id==='spring'&&!dog?'给你拜年啦，好运喵喵来！':event.say,
        emote:event.emote,dur:5200,occasion:{id,label,year}};
    }
    if(owner)s.ownerDay.greeted=year;
    if(pet)s.life.greeted=year;
    const years=pet&&s.life.birthYear?year-s.life.birthYear:undefined;
    const say=pet && owner?'今天我们一起过生日！':owner?'生日快乐！今年也陪你一起许愿。':
      years?'我满'+years+'岁啦！陪我一起吹蜡烛吧。':'今天我过生日，抱抱我吧！';
    remember(s,'cake-'+year+'-'+monthDay(now),say,now);
    s.stats.mood=Math.max(s.stats.mood,88);
    return {actionId:owner?'nuzzle':'gaze',dur:5200,say,emote:'🎂',source:'birthday',occasion:{id,label,year,years}};
  }
  function personalize(s,info) {
    if(info.coaching)mind.coach(s,info.coaching);
    if(info.ownerBirthday==='')delete s.ownerDay;
    const owner=calendar.parseBirthday(info.ownerBirthday);
    if(owner)s.ownerDay={...owner,greeted:s.ownerDay?.date===owner.date?s.ownerDay.greeted:0};
    const pet=calendar.parseBirthday(info.birthday);
    if(pet&&s.life){
      if(s.life.birthday!==pet.date)s.life.greeted=0;
      s.life.birthday=pet.date;
      s.life.birthYear=pet.year||null;
      s.life.estimated=false;
    }
    if(info.outfit) s.outfit=catalog.outfit(s.pet.breed,info.outfit);
  }
  function calendarDay(time) {
    const d = new Date(time);
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }
  // Body condition is an appearance trend, separate from age and health.
  // Accumulate observed time, never the number of feed clicks or frames.
  // The daily exposure saturates so an idle desktop running all night
  // cannot change shape dramatically by the next morning.
  function bodyHistory(now,old) {
    const safe=(n,low=-1,high=1)=>Number.isFinite(n)?clamp(n,low,high):0;
    const live=Number.isFinite(old?.period)&&old.period<=now&&now-old.period<86400000;
    return {
      period:live?old.period:now,
      hours:live?safe(old.hours,0,24):0,
      condition:safe(old?.condition),
      winter:safe(old?.winter)
    };
  }
  function physique(state) {
    const history=state?.life?.body;
    const percent=v=>Math.round(50+50*clamp(Number.isFinite(v)?v:0,-1,1));
    const conditionPct=percent(history?.condition),coatPct=percent(history?.winter);
    return {
      condition:conditionPct<=38?'lean':conditionPct>=62?'round':'fit',
      conditionPct,
      coat:coatPct<=38?'soft':coatPct>=62?'deep':'classic',
      coatPct,
      season:coatPct<=38?'light':coatPct>=62?'plush':'normal'
    };
  }
  function trackBody(state,now,hours,climate) {
    if(!state.life||!(hours>0)||hours>24)return;
    if(climate?.preview)climate=null;
    const life=state.life;
    // A 24-hour observation window starts with the first check-in. A
    // midnight, time-zone change or time rollback never grants two days.
    if(now<life.body?.period)return;
    if(!life.body?.period||now-life.body.period>=86400000)life.body=bodyHistory(now,life.body);
    const b=life.body;
    const from=b.hours;
    // Only a short sample of a gap with no observations is meaningful.
    b.hours=Math.min(24,from+Math.min(hours,.35));
    const exposure=Math.exp(-from/2.8)-Math.exp(-b.hours/2.8);
    const current=state.behavior?.actionId||state.activity;
    const moving=climate?.world&&climate.at?.goal;
    const active=!!moving||['wander','run','play','come','pom','pounce','chase','hop','dance','stalk','bat_ball'].includes(current);
    const recent=key=>Math.max(0,1-Math.abs(now-(life.lastCare?.[key]||0))/7200000);
    const asleep=!!state.sleeping;
    const appetite=clamp(((state.stats?.fullness??71)-71)/29,-.91,.91);
    const effort=asleep?0:Math.max(active?.59:0,recent('play')*.54);
    const target=clamp(appetite+.129*recent('feed')+(asleep?.059:0)-effort,-1,1);
    b.condition+=(target-b.condition)*(1-Math.exp(-.248*exposure));
    // Use only the current indoor/outdoor warmth. No temperature, location
    // or activity log is retained in the save or shared with the model.
    const room=Number.isFinite(state.roomC)?clamp(state.roomC,10,36):23;
    const p=climate?.world&&climate.at;
    const outside=p&&blueprint?.outside(p);
    const coldAir=Number.isFinite(climate?.tempC)?clamp(climate.tempC,-28,48):room;
    let warmth=room+(coldAir-room)*(outside?.83:p&&climate.open?.19:0);
    if(p&&!outside&&climate.fire)warmth+=1.9;
    if(asleep&&state.blanket)warmth+=2.3;
    const thermal=clamp((23-warmth)/8,-1,1);
    b.winter+=(thermal-b.winter)*(1-Math.exp(-.205*exposure));
  }
  function newLife(now) {
    return {
      met: now,
      birthday: monthDay(now),
      birthYear:new Date(now).getFullYear(),
      birthZone:Intl.DateTimeFormat().resolvedOptions().timeZone || 'local',
      greeted:0,estimated:false,
      daysTogether: 1,
      lastVisit: calendarDay(now),
      exchanges: [],
      touches: {},
      memories: [],
      body: bodyHistory(now),
      firsts: {},
      lastCare: {},
      daily: {},
      bond: 0
    };
  }
  function restoreLife(state, now, saved = state) {
    const old = state.life;
    const known = [
      state.lastTick,
      ...(state.recentEvents || []).map((e) => e?.t),
      ...(Array.isArray(state.memory?.items) ? state.memory.items.map((e) => e?.t) : [])
    ].filter((t) => Number.isFinite(t) && t > 0);
    const start = Number(old && old.met) || Math.min(now, ...known);
    const life = newLife(Math.min(now, start > 0 ? start : now));
    life.estimated=!validDay(old?.birthday)||old.estimated===true;
    if (old && typeof old === 'object') {
      if(validDay(old.birthday))life.birthday=old.birthday;
      if(validDay(old.birthday))life.birthYear=Number.isInteger(old.birthYear)&&old.birthYear>0&&old.birthYear<=new Date(now).getFullYear()?old.birthYear:null;
      if(Number.isInteger(old.festivalDay))life.festivalDay=old.festivalDay;
      if(typeof old.birthZone==='string')life.birthZone=old.birthZone.slice(0,60);
      if(Number.isInteger(old.greeted))life.greeted=old.greeted;
      life.daysTogether = Math.max(1, Math.floor(Number(old.daysTogether) || 1));
      life.lastVisit = Number(old.lastVisit) || calendarDay(life.met);
      if (Number.isFinite(old.bond)) life.bond = Math.max(0, Math.floor(old.bond));
      life.body=bodyHistory(now,old.body);
      life.exchanges = mind.history(old.exchanges,now);
      for (const k of Object.keys(PARTS))
        life.touches[k] = clamp(Number(old.touches && old.touches[k]) || 0, 0, 1e7);
      if (old.firsts && typeof old.firsts === 'object') life.firsts = old.firsts;
      if (old.daily && typeof old.daily === 'object') life.daily = old.daily;
      if (Array.isArray(old.memories))
        life.memories = old.memories.filter((e) => e && e.at > 0 && typeof e.text === 'string').slice(-12);
    }
    // Read the original timestamps before sanitizeState's fallback timers
    // can be mistaken for successful care. A new pet also has need timers.
    for (const key of [
      'feed',
      'water',
      'ownFeed',
      'ownWater',
      'bathe',
      'heal',
      'scoop',
      'play',
      'pet',
      'highfive',
      'chat',
      'sleep',
      'wake',
      'nose_touch',
      'blanket',
      'dance',
      'nuzzle'
    ]) {
      const timer = careTimers[key];
      const stamp =
        old?.lastCare?.[key] ??
        (key === 'scoop' ? saved.lastScoopAt : timer && life.firsts[key] ? saved[timer] : null);
      if (Number.isFinite(stamp) && stamp > 0 && stamp <= now) life.lastCare[key] = stamp;
    }
    state.life = life;
    state.sleepSince = state.sleeping
      ? Math.min(now, Number(state.sleepSince) || Number(state.behavior && state.behavior.startedAt) || now)
      : 0;
    return life;
  }
  function lifeSummary(state, now = Date.now()) {
    const l = state.life || newLife(now);
    const days = Math.max(1, calendarDay(now) - calendarDay(l.met) + 1);
    let favorite = '';
    for (const k of Object.keys(PARTS)) {
      if ((l.touches[k] || 0) > (l.touches[favorite] || 0)) favorite = k;
    }
    const stage = days <= 7 ? '幼年' : days <= 30 ? '少年' : days <= 365 ? '成年' : '成熟';
    const bond = l.bond;
    const trust = bond < 12 ? '初相识' : bond < 35 ? '好朋友' : bond < 70 ? '很信任你' : '默契搭档';
    const size = 0.91 + 0.09 * clamp((days - 1) / 30, 0, 1);
    return {
      days,
      stage,
      size,
      physique: physique(state),
      bond,
      trust,
      level: 1 + Math.floor(bond / 10),
      lastCare: { ...l.lastCare },
      visits: l.daysTogether,
      birthday:l.birthday,birthYear:l.estimated?null:l.birthYear,estimated:l.estimated,birthZone:l.birthZone,festive:specialDay(state,now).festive,
      outfit: catalog.outfit(state.pet.breed,state.outfit),
      // Familiarity takes shared days as well as trust. It never gates an explicit request.
      familiarity: clamp(Math.min(l.daysTogether / 14, bond / 35), 0, 1),
      ritual: l.daysTogether >= 7 && bond >= 12
        ? (getBreed(state.pet.breed).species === 'cat' ? '慢眨眼后贴贴' : '摇尾后递爪')
        : '',
      favorite,
      part: PARTS[favorite] || '',
      habits: mind.habits(state, now),
      coaching:mind.lessons(state,now),
      get daybook(){return mind.dayPages(state);},
      journal: l.memories.slice()
    };
  }
  function remember(state, key, text, now) {
    const l = state.life;
    if (l.firsts[key]) return;
    l.firsts[key] = now;
    l.memories.push({ at: now, text });
    if (l.memories.length > 12) l.memories.shift();
    pushEvent(state, text, now);
  }
  function visit(state, now = Date.now()) {
    const l = state.life || restoreLife(state, now);
    const today = calendarDay(now);
    if (today > l.lastVisit) {
      l.daysTogether++;
      l.lastVisit = today;
    }
    const info = lifeSummary(state, now);
    const mark = [365, 100, 30, 7].find((n) => info.days >= n);
    if (mark) remember(state, 'day' + mark, '认识你已经有 ' + mark + ' 天啦', now);
    if (info.days > 1 && (info.days - 1) % 365 === 0)
      remember(state, 'year' + info.days, '又一起过了一个春夏秋冬', now);
  }
  function recordCare(state, action, now) {
    const label = {
      nose_touch: '和你碰了碰鼻尖',
      blanket: '睡着时被你盖上小毯子',
      dance: '和你一起踩节拍',
      nuzzle: '把脸贴到你手心',
      highfive: '和你击掌',
      feed: '一起吃饭',
      water: '喝你倒的水',
      play: '接住飞盘',
      tease: '追逐羽毛',
      pom:'伏低身子扑住小毛球',bat_ball:'跟你来回拨小毛球',duck:'和你轮流顶不倒鸭',hide_box:'和你玩纸箱躲猫猫',
      pet: '享受你的抚摸',
      pat: '被你轻轻拍了拍',
      bathe: '洗香香',
      heal: '被你照顾',
      scoop: '有你帮忙打扫',
      chat: '和你聊天'
    }[action];
    if (!label) return;
    visit(state, now);
    const l = state.life,
      day = calendarDay(now);
    const kind = action === 'pat' ? 'pet' : action === 'tease' || toyActions.includes(action) ? 'play' : action;
    mind.noteDay(state,kind,now);
    if (mind.resolveOffer(state,now,kind))
      remember(state, 'exchange', '第一次回应我的小邀请，我们越来愈有默契了', now);
    (l.lastCare ||= {})[kind] = now;
    if (kind === 'play' || kind === 'highfive') mind.learn(state, kind, now);
    if (kind === 'feed') mind.learn(state, 'meal', now);
    const hh = new Date(now).getHours();
    if (kind === 'pet' && (hh >= 21 || hh < 3)) mind.learn(state, 'bedtime', now);
    if (hh >= 6 && hh < 11) mind.learn(state, 'morning', now);
    if (l.daily[kind] === day) return;
    l.daily[kind] = day;
    const before = lifeSummary(state, now).trust;
    l.bond += kind === 'play' ? 3 : 2;
    remember(
      state,
      kind,
      '第一次' + (action === 'play' && getBreed(state.pet.breed).species === 'cat' ? '和你扑着玩' : label),
      now
    );
    const after = lifeSummary(state, now).trust;
    if (before !== after) remember(state, 'bond' + after, '我们更亲近了 · ' + after, now);
  }
  function touchResponse(state, part, isPat, now = Date.now()) {
    const info = nextPetting(state, isPat, now);
    part = Object.hasOwn(PARTS, part) ? part : 'head';
    if(mind.avoids(state,part)){
      return {...info,over:true,region:PARTS[part],touch:{part,style:'dodge',personality:info.personality},
        action:'refuse',dodge:true,say:'换个地方摸摸吧。',gainScale:0,delight:0};
    }
    if(state.feeling?.until<=now)state.feeling=null;
    if(state.feeling && !isPat && ['head','chin','body'].includes(part) && now-state.feeling.at>1400) {
      const mood=state.feeling.mood;
      state.feeling=null;
      state.shyUntil=0;
      return {...info,over:false,region:PARTS[part],touch:{part,style:'comfort',personality:info.personality},
        say:mood==='shy'?'有你在就安心了。':'嗯……再靠一会儿。',gainScale:1,delight:.4};
    }
    const shy = info.personality === 'tsundere',
      clingy = info.personality === 'clingy';
    const sensitive = shy && (part === 'tail' || part === 'paw' || part === 'belly');
    const dog = getBreed(state.pet.breed).species === 'dog';
    const invited = shy && now < (state.approachedUntil || 0);
    const retreat =
      shy &&
      (invited ||
        now < (state.shyUntil || 0) ||
        (info.count === 2 && !sensitive && !(part === 'chin' && mind.habits(state, now).chin)));
    const touch = { part, hipPat:part==='rump' && isPat, style: 'pleased', personality: info.personality, delight: info.delight || 0 };
    if (shy && (retreat || sensitive || info.over)) {
      state.approachedUntil = 0;
      if (!sensitive) state.shyUntil = now + 9400;
    }
    if (retreat && !sensitive && info.count <= info.tolerance) {
      touch.style = 'dodge';
      return {
        ...info,
        touch,
        region: PARTS[part],
        over: true,
        dodge: true,
        action: 'refuse',
        say: invited ? '我只是想挨着你坐，手先收回去嘛。' : '哼，碰不到了吧。'
      };
    }
    if (sensitive || info.over) {
      touch.style = 'dislike';
      if(info.over&&!sensitive&&info.count===info.tolerance+1) info.action='sulk';
      if (!info.over) {
        info.over = true;
        info.action = 'refuse';
        info.say = { tail: '哼，尾巴才不给摸！', paw: '爪爪收好，抓不到了。', belly: '肚皮可是秘密基地！' }[
          part
        ];
      }
    } else {
      const life = state.life || restoreLife(state, now);
      if (part === 'chin') {
        mind.learn(state, 'chin', now);
        mind.noteDay(state,'chin',now);
      }
      life.touches[part] = (life.touches[part] || 0) + 1;
      if (shy && (part === 'head' || part === 'chin')) {
        touch.style = 'shy';
        info.say = info.count % 2 ? '才没有很开心……再摸一下也行。' : '嗯……就当是你想摸吧。';
        info.gainScale *= 1.4;
      } else {
        if (clingy) touch.style = 'cuddle';
        if (dog) touch.style = 'delighted';
        const lines = {
          chin: dog ? '再往左挠一点点～' : '呼噜噜……就是这里。',
          ear: '耳朵尖尖有点痒！',
          paw: dog ? '拉个钩，明天也一起玩！' : '肉垫借你捏一小下。',
          tail: dog ? '尾巴停不下来啦！' : '尾巴尖也要蹭蹭你～',
          body: '顺着毛摸，好舒服呀。',
          rump: dog?'嘿嘿，尾巴要摇起来了。':'嗯，就这里，轻轻拍。',
          belly: '好痒呀，嘿嘿。',
          head: clingy ? '蹭蹭你的手心～' : info.say
        };
        if ((!dog || info.count < 4) && (info.count % 2 || part !== 'head')) info.say = lines[part];
      }
    }
    if (!info.over && mind.senses(state, now).inertia > 0.3) {
      touch.sleepy = true;
      info.say = clingy ? '唔……再摸一下下。' : dog ? '呜……醒啦。' : '呼噜……';
    }
    if (!info.over) {
      if(!isPat&&['head','chin','body'].includes(part))mind.reassure(state,now);
      const life = lifeSummary(state, now);
      touch.favorite = life.favorite === part && state.life.touches[part] >= 3;
      touch.familiarity = life.familiarity;
      if (touch.favorite && life.ritual && info.count === 1 && !touch.sleepy)
        info.say = shy ? '咦，你还记得我喜欢这里。' : dog ? '你一伸手，我就知道啦！' : '嗯，就是你常摸的地方～';
    }
    return { ...info, touch, region: PARTS[part], sensitive };
  }

  function friendlyReply(state, text, now) {
    const info = lifeSummary(state, now);
    if (/还记得|共同回忆|我们的回忆|想起什么/.test(text)) {
      const events = info.journal.filter((e) => e.text !== '第一次和你聊天');
      if (!events.length)
        return ['head_tilt', '今天是认识你的第 ' + info.days + ' 天，和我击个掌，留个纪念吧！'];
      const event = events[(info.visits - 1) % events.length];
      const d = new Date(event.at);
      return [
        'slow_blink',
        '我记得 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日。' + event.text + '，我记在日记里了。'
      ];
    }
    if (/几岁|多大了|认识多久|陪了我多久|一起多久/.test(text))
      return ['head_tilt', '今天是认识你的第 ' + info.days + ' 天，我们见过 ' + info.visits + ' 天啦！'];
    if (/喜欢摸哪|想摸哪|摸哪里|最喜欢哪/.test(text) && state.pet.personality === 'tsundere')
      return ['look', '耳朵、尾巴和爪子先留给我自己。偶尔可以摸一下头。'];
    if (/喜欢摸哪|想摸哪|摸哪里|最喜欢哪/.test(text))
      return [
        'slow_blink',
        info.part ? '你常摸我的' + info.part + '，再来一下好不好？' : '先试试轻轻摸摸头吧～'
      ];
    if (/累了|好累|不开心|难过|伤心|孤独|压力好大|想哭|抱抱我/.test(text))
      return [
        'rub',
        state.pet.personality === 'tsundere'
          ? '我只是刚好坐在这里。肩膀借你靠一下。'
          : '今天辛苦啦。我在这里，陪你慢慢歇一会儿。'
      ];
    if (/想你|喜欢你|爱你|想我吗/.test(text))
      return [
        info.bond >= 12 ? 'rub' : 'slow_blink',
        getBreed(state.pet.breed).species === 'cat'
          ? '眨一下眼睛，就是说我也喜欢你。'
          : '我的尾巴已经替我回答啦！'
      ];
    if (/早上好|早安|我回来了/.test(text))
      return [
        'stretch',
        info.bond >= 12 ? '听到你回来，我就伸好懒腰等你啦！' : '见到你真好，今天也一起慢慢来。'
      ];
    if (/陪陪我|陪着我|安静一会/.test(text)) return ['lie', '那我就在旁边趴着，陪你一起。'];
    return null;
  }

  function createState(breedId, name) {
    const now = Date.now();
    const bid = getBreed(breedId).id;
    return {
      version: 2,
      life: newLife(now),
      outfit:catalog.outfit(bid),
      sleepSince: 0,
      blanket: false,
      restMs: {},
      pet: {
        name: name || NAMES[bid],
        breed: bid,
        personality: DEFAULT_PERSONALITY[bid] || 'clingy'
      },
      stats: {
        fullness: 78,
        hydration: 76,
        energy: 72,
        hygiene: 84,
        health: 96,
        boredom: 20,
        mood: 76,
        attachment: 18
      },
      activity: 'idle',
      activityUntil: 0,
      sleeping: false,
      sick: false,
      lastTick: now,
      lastAutoThink: 0,
      lastActionAt: 0,
      lastOwnerAt: 0,
      awakeUntil: 0,
      interruptedNight: false,
      shyUntil: 0,
      approachedUntil: 0,
      totalInteractions: 0,
      recentActions: [],
      recentEvents: [],
      chatHistory: [],
      sleepPats: { count: 0, firstAt: 0, lastAt: 0 },
      petStreak: { count: 0, lastAt: 0 },
      needSpeakAt: 0,
      lastMealAt: now,
      lastDrinkAt: now,
      lastBatheAt: now,
      lastPoopAt: now, // Allow a full day together before the first morning clean-up.
      lastScoopAt: 0,
      poop: { has: false, at: 0 },
      awakeSince: now,
      greetOnWake: false,
      reminders: {
        mealSlots: {},
        lastDrinkAskAt: 0,
        lastMealAskAt: 0,
        lastTiredAskAt: 0,
        lastNightAskAt: 0,
        lastSedentaryAt: 0,
        lastUnlockGreetAt: 0,
        ownerActiveSince: 0
      },
      behavior: null
    };
  }

  // Abilities are keyed by permanent breed IDs. A saved name, relationship,
  // medical history or habit therefore survives a change of coat.
  const signature=catalog.map(b=>b.signature);
  const daily = {
    lovie:['抱抱阿贝贝',11600],
    company:['陪你忙',14000], look_up:['仰头望你',12000], look_back:['回头望你',12000],
    belly_sun:['晒肚皮',15000,'cat'], nod_off:['撑不住了',16000,'cat'],
    paws_sleep:['捂眼睡',16000,'cat'], tidy:['回身理毛',13800,'cat'],
    glass_single:['单爪扒屏幕',5600,'cat'], glass_pair:['双爪扒屏幕',5900,'cat'],
    glass_high:['站起来扒屏幕',6300,'cat'], reach_out:['朝你伸爪',4400,'cat'],
    pom:['扑小毛球',8320,'cat'], duck:['顶不倒鸭',8320,'dog'], hide_box:['纸箱躲猫猫',9700],
    soft_knead:['踩踩软垫',12000,'british'], bat_ball:['来回拨球',12000,'american'],
    sniff_food:['闻到饭香',12000,'orange'], talk_back:['我有话说',12000,'husky'],
    bring_gift:['叼来飞盘',7200,'golden'], twice_rub:['再蹭一下',6400,'calico'],
    pretend:['假装没看见',6200,'tuxedo'], pillow_chin:['靠着你',8200,'ragdoll'],
    ear_scout:['耳朵探路',5500,'devon'],dance_steps:['棉花小碎步',5800,'bichon'],
    herd_watch:['专注守候',7600,'collie'],sunny_smile:['暖暖的笑',7200,'samoyed'],
    secret_look:['偷偷回望',6300,'shiba'],parade:['展示新造型',6800,'yorkie'],
    joy_turn:['开心转圈',4900],shake_hands:['握握手',7400], fortune:['拜年作揖',5800],
    keyboard:['假装打字',5400],carried:['被抱起来',4600], sulk:['生闷气',8400], shy:['有点胆怯',5800]
  };
  const personalActions=new Set();
  for(const b of BREEDS)for(const [id,[name,dur]] of Object.entries(b.personalMoves)) {
    daily[id]=[name,dur,b.id];
    personalActions.add(id);
  }
  const sleepStyles = ['paws_sleep','nod_off'];
  const toyActions = ['pom','duck','bat_ball','hide_box'];
  const activeGames = [...toyActions,'glass_single','glass_pair','glass_high','reach_out','talk_back','shake_hands'];
  function supports(breed,id) {
    if (id==='howl') return breed==='husky';
    const who=daily[id]?.[2];
    return !who || who===breed || who===getBreed(breed).species;
  }
  const ACTIONS = {
    stand: { name: '站立', dur: 6300, effects: {}, autonomy: true, importance: 1 },
    run: {
      name: '奔跑',
      dur: 4500,
      effects: { energy: -3, boredom: -9, mood: 2 },
      autonomy: true,
      importance: 1,
      cond: function (s) {
        return !s.sick && s.stats.energy > 24;
      },
      failSay: '先让我歇歇，等有力气再跑～'
    },
    dance: {
      name: '踩点小舞步', dur: 6800, effects: { energy: -2, boredom: -7, mood: 4 },
      autonomy: true, importance: 1, cond: (s) => !s.sick && s.stats.energy > 22,
      failSay: '先歇一会儿，再一起踩节拍吧。'
    },
    chin_rest: { name: '下巴枕爪', dur: 12500, effects: {}, autonomy: true, importance: 1 },
    welcome_wag: { name: '摇尾迎接', dur: 4600, effects: { mood: 2 }, autonomy: true, importance: 1 },
    stalk: { name: '伏低扑光点', dur: 5300, effects: { boredom: -4 }, autonomy: true, importance: 1 },
    nuzzle: { name: '贴贴', dur: 4900, effects: { mood: 2 }, autonomy: true, importance: 1 },
    gaze: { name: '含情对视', dur: 8200, effects: {}, autonomy: true, importance: 1 },
    nose_touch: { name: '碰鼻尖', dur: 3800, effects: {}, autonomy: true, importance: 1 },
    peekaboo: { name: '躲猫猫', dur: 4800, effects: {}, autonomy: true, importance: 1 },
    invite: { name: '递来玩具', dur: 6400, effects: {}, autonomy: true, importance: 1 },
    sharpen_claws: {
      name: '磨爪子',
      dur: 6100,
      effects: { boredom: -4, mood: 3 },
      autonomy: true,
      importance: 1
    },
    scratch: { name: '挠痒痒', dur: 2900, effects: {}, autonomy: true, importance: 1 },
    shake: { name: '抖抖毛', dur: 2100, effects: {}, autonomy: true, importance: 1 },
    wave: { name: '招手', dur: 3220, effects: { mood: 1 }, autonomy: true, importance: 1 },
    wink: { name: '单眼眨眼', dur: 1780, effects: {}, autonomy: true, importance: 1 },
    blep: { name: '吐舌头', dur: 1850, effects: {}, autonomy: true, importance: 1 },
    listen: { name: '竖耳听', dur: 2600, effects: {}, autonomy: true, importance: 1 },
    feed: {
      label: '喂食',
      name: '喂食',
      dur: 4200,
      interactive: true,
      importance: 3,
      effects: { fullness: 34, mood: 5, hygiene: -3, attachment: 2 },
      cond: function (s) {
        return s.stats.fullness < 94;
      },
      failSay: '现在还不太饿，等会儿再吃吧～',
      event: '被喂了好吃的'
    },
    water: {
      label: '喝水',
      name: '喝水',
      dur: 3400,
      interactive: true,
      importance: 3,
      effects: { hydration: 38, mood: 3, attachment: 2 },
      cond: function (s) {
        return s.stats.hydration < 94;
      },
      failSay: '不渴啦，谢谢～',
      event: '喝了清凉的水'
    },
    play: {
      label: '陪玩',
      name: '陪玩',
      dur: 3800,
      interactive: true,
      importance: 2,
      effects: { boredom: -30, energy: -9, mood: 12, hygiene: -4, attachment: 5 },
      cond: function (s) {
        return s.stats.energy > 18 && !s.sick;
      },
      failSay: '太累了/不太舒服，先不玩啦…',
      event: '开心地玩了一会儿'
    },
    bathe: {
      label: '洗澡',
      name: '洗澡',
      dur: 4200,
      interactive: true,
      importance: 3,
      effects: { hygiene: 55, mood: 2, energy: -4, attachment: 2 },
      cond: function (s) {
        return s.stats.hygiene < 88;
      },
      failSay: '我现在干干净净的，不用洗！',
      event: '洗了个香香的澡'
    },
    heal: {
      label: '看病',
      name: '看病',
      dur: 3200,
      interactive: true,
      importance: 3,
      effects: { health: 42, mood: 8, energy: -3, attachment: 6 },
      cond: function (s) {
        return s.sick || s.stats.health < 78;
      },
      failSay: '我身体好着呢，不用吃药～',
      event: '被照顾着吃了药'
    },
    sleep: {
      label: '睡觉',
      name: '睡觉',
      dur: 6000,
      interactive: true,
      importance: 3,
      effects: {},
      special: 'sleep',
      cond: function (s) {
        return s.stats.energy < 98;
      },
      failSay: '现在还不困呢！',
      event: '睡着了'
    },
    wake: {
      label: '叫醒',
      name: '叫醒',
      dur: 2600,
      interactive: true,
      importance: 3,
      effects: { mood: -3 },
      cond: function (s) {
        return !!s.sleeping;
      },
      failSay: '我醒着呢～',
      event: '被叫醒了'
    },
    pet: {
      label: '摸摸',
      name: '摸摸',
      dur: 2600,
      interactive: true,
      importance: 2,
      effects: { mood: 9, boredom: -5, attachment: 4 },
      cond: function () {
        return true;
      },
      event: '被摸了摸，很舒服'
    },
    come: {
      label: '过来',
      name: '过来',
      dur: 3000,
      interactive: true,
      importance: 2,
      effects: { mood: 3, attachment: 1 },
      cond: function () {
        return true;
      },
      event: '乖乖凑了过来'
    },
    sit: {
      label: '坐下',
      name: '坐下',
      dur: 2000,
      interactive: true,
      importance: 1,
      effects: {},
      cond: function () {
        return true;
      },
      event: '坐好了'
    },
    loaf_paws: {
      name: '猫面包 · 揣手手',label:'揣手手',dur:5400,effects:{energy:2},
      interactive:true,autonomy:true,importance:1,event:'把两只前爪折在胸前'
    },
    loaf: {
      name: '猫面包 · 全收',
      label: '猫面包',
      dur: 5000,
      effects: { energy: 2 },
      interactive: true,
      autonomy: true,
      importance: 1,
      event: '收好爪子，团成了一块小面包'
    },
    lie: {
      label: '趴下',
      name: '趴下',
      dur: 5000,
      interactive: true,
      importance: 1,
      effects: { energy: 2 },
      cond: function () {
        return true;
      },
      event: '趴了下来'
    },
    daze: {
      label: '发呆',
      name: '发呆',
      dur: 4500,
      interactive: true,
      importance: 1,
      effects: { boredom: 4 },
      cond: function () {
        return true;
      },
      event: '在发呆'
    },
    meow: {
      label: '叫一声',
      name: '叫一声',
      dur: 1800,
      interactive: true,
      importance: 1,
      effects: { mood: 2 },
      cond: function () {
        return true;
      },
      event: '叫了一声'
    },
    look: { name: '看四周', dur: 2800, effects: {}, autonomy: true, importance: 1 },
    groom: {
      name: '舔爪理毛',
      dur: 4360,
      effects: { hygiene: 6, boredom: -5 },
      autonomy: true,
      importance: 1,
      event: '在理毛'
    },
    stretch: { name: '伸懒腰', dur: 2600, effects: { energy: 2 }, autonomy: true, importance: 1 },
    yawn: { name: '打哈欠', dur: 2200, effects: {}, autonomy: true, importance: 1, event: '打了个哈欠' },
    hop: {
      name: '蹦蹦跳跳',
      dur: 3490,
      effects: { boredom: -6, energy: -2, mood: 3 },
      autonomy: true,
      importance: 1
    },
    tailplay: {
      name: '追尾巴',
      dur: 3600,
      effects: { boredom: -14, energy: -5, mood: 4 },
      autonomy: true,
      importance: 2
    },
    wander: { name: '闲逛', dur: 4200, effects: { boredom: -8, energy: -2 }, autonomy: true, importance: 1 },
    pat: {
      label: '拍一拍',
      name: '拍一拍',
      dur: 1600,
      interactive: true,
      effects: { mood: 2, attachment: 1 },
      importance: 1
    },
    flex_paw: {
      label: '伸爪子',
      name: '伸爪子',
      dur: 2000,
      interactive: true,
      effects: {},
      autonomy: true,
      importance: 1
    },
    giggle: {
      label: '傻笑',
      name: '傻笑',
      dur: 2200,
      interactive: true,
      effects: { mood: 1 },
      autonomy: true,
      importance: 1
    },
    tease: {
      label: '逗猫棒',
      name: '逗猫棒',
      dur: 5200,
      interactive: true,
      effects: { boredom: -26, energy: -8, mood: 11, hygiene: -3, attachment: 4 },
      cond: function (s) {
        return s.stats.energy > 18 && !s.sick;
      },
      failSay: '现在没力气追逗猫棒啦…',
      importance: 2,
      event: '被逗猫棒逗得跳了起来'
    },
    roll: {
      label: '打滚',
      name: '打滚',
      dur: 3600,
      interactive: true,
      effects: { boredom: -12, mood: 4, hygiene: -3 },
      cond: function (s) {
        return s.stats.energy > 22 && !s.sick;
      },
      failSay: '唔…现在不想打滚…',
      autonomy: true,
      importance: 1
    },
    pounce: {
      name: '扑过去',
      dur: 2400,
      effects: { boredom: -8, energy: -3, mood: 3 },
      autonomy: true,
      importance: 1
    },
    rub: {
      name: '蹭蹭',
      dur: 2800,
      effects: { mood: 4, attachment: 3, boredom: -3 },
      autonomy: true,
      importance: 1
    },
    knead: {
      name: '踩奶',
      dur: 3600,
      effects: { mood: 4, boredom: -3 },
      autonomy: true,
      importance: 1
    },
    sniff: {
      name: '嗅闻',
      dur: 2600,
      effects: { boredom: -3 },
      autonomy: true,
      importance: 1
    },
    hiss: {
      label: '哈气',
      name: '哈气',
      dur: 2200,
      interactive: false,
      effects: { mood: -3 },
      cond: function () {
        return true;
      },
      importance: 2,
      event: '哈气了，有点生气'
    },
    sneeze: {
      name: '打喷嚏',
      dur: 1800,
      effects: {},
      autonomy: true,
      importance: 1
    },
    refuse: { name: '拒绝', dur: 2200, effects: { mood: -2 }, importance: 1 },
    slow_blink: {
      name: '慢眨眼',
      dur: 2000,
      effects: { mood: 1 },
      autonomy: true,
      importance: 1,
      event: '慢慢眨了眨眼'
    },
    bark: {
      name: '汪一声',
      dur: 1800,
      effects: { mood: 2 },
      autonomy: true,
      importance: 1,
      event: '叫了一声'
    },
    howl: {
      name: '狼嚎',
      dur: 2800,
      effects: { mood: 2, boredom: -4 },
      autonomy: true,
      importance: 2,
      event: '嗷呜地嚎了一声'
    },
    dig: {
      name: '刨地',
      dur: 2600,
      effects: { boredom: -5, energy: -1 },
      autonomy: true,
      importance: 1,
      event: '刨了刨地'
    },
    pant: { name: '喘气', dur: 2600, effects: {}, autonomy: true, importance: 1 },
    play_bow: {
      name: '前趴邀请',
      dur: 2200,
      effects: { boredom: -5, mood: 3 },
      autonomy: true,
      importance: 1,
      cond: function (s) {
        return s.stats.energy > 18 && !s.sick;
      },
      event: '做出邀请玩耍的姿势'
    },
    head_tilt: { name: '歪头', dur: 1600, effects: {}, autonomy: true, importance: 1 },
    curl: { name: '蜷成一团', dur: 5000, effects: {}, autonomy: true, importance: 1, event: '蜷成了一团' },
    sunbathe: {
      name: '晒太阳',
      dur: 6000,
      effects: { mood: 2 },
      autonomy: true,
      importance: 1,
      event: '懒洋洋地晒着太阳'
    },
    growl: {
      label: '低吼',
      name: '低吼',
      dur: 2200,
      effects: { mood: -3 },
      cond: function () {
        return true;
      },
      importance: 2,
      event: '低吼了一声，有点生气'
    }
  };

  for (const [id,[name,dur]] of Object.entries(daily)) {
    const toy=toyActions.includes(id);
    ACTIONS[id]={name,dur,importance:1,autonomy:!sleepStyles.includes(id) && !userOnly.has(id),daily:true,
      effects:toy ? {boredom:-11,mood:3,energy:-2} : {},
      cond:toy ? s=>!s.sick && s.stats.energy>=16 : id==='joy_turn'?s=>!s.sick&&s.stats.energy>=28:undefined,
      failSay:toy ? '让我歇一会儿，待会儿再玩。' : undefined};
  }
  // User-triggerable interactive actions (daze/giggle are autonomous only, never user-triggered)
  const INTERACTIVE_LIST = [
    ...Object.keys(daily).filter(id=>id!=='carried'),
    ...affection,
    ...tricks,
    'chin_rest',
    'blanket',
    'uncover',
    'rub',
    'feed',
    'water',
    'play',
    'bathe',
    'heal',
    'pet',
    'pat',
    'come',
    'sit',
    'lie',
    'loaf',
    'loaf_paws',
    'meow',
    'bark',
    'sleep',
    'wake',
    'flex_paw',
    'tease',
    'roll',
    'scoop',
    'stand',
    'wander',
    'run',
    'hop',
    'groom',
    'scratch',
    'shake',
    'wave',
    'wink',
    'blep',
    'listen',
    'slow_blink',
    'head_tilt'
  ];
  const TOOLS = [
    {
      id: 'hand',
      name: '手',
      icon: '✋',
      desc: '左键拍拍 · 右键摸摸',
      species: null,
      actionLeft: 'pat',
      actionRight: 'pet',
      anim: 'hand'
    },
    {
      id: 'wand',
      name: '逗猫棒',
      icon: '🪶',
      desc: '左键挥逗猫棒陪猫玩',
      species: 'cat',
      actionLeft: 'tease',
      actionRight: 'pet',
      anim: 'wand'
    },
    {
      id: 'frisbee',
      name: '飞盘',
      icon: '🥏',
      desc: '左键扔飞盘陪狗玩',
      species: 'dog',
      actionLeft: 'play',
      actionRight: 'pet',
      anim: 'frisbee'
    },
    { id:'pom', name:'小毛球', icon:'🧶', desc:'点一下滚过来，拖动后松手抛球',
      species:'cat', actionLeft:'pom', actionRight:'pet', anim:'pom' },
    { id:'duck', name:'不倒鸭', icon:'🐥', desc:'点一下，和我轮流顶小鸭',
      species:'dog', actionLeft:'duck', actionRight:'pet', anim:'duck' },
    { id:'box', name:'纸箱', icon:'📦', desc:'躲猫猫，点到耳朵就找到我了',
      species:null, actionLeft:'hide_box', actionRight:'pet', anim:'box' }
  ];
  function toolsForBreed(breedId) {
    const sp = getBreed(breedId).species;
    return TOOLS.filter(function (t) {
      return !t.species || t.species === sp;
    });
  }
  function getTool(toolId) {
    for (const t of TOOLS) if (t.id === toolId) return t;
    return null;
  }
  function toolAllowedForBreed(toolId, breedId) {
    const sp = getBreed(breedId).species;
    const t = getTool(toolId);
    return !!(t && (!t.species || t.species === sp));
  }

  const ACTION_PLAN = {
    chin_rest: { kind: 'hold', modes: ['hold', 'once'], range: [6, 22, 120], maxPerPlan: 1 },
    dance: { kind: 'once', modes: ['once'], range: [5.6, 6.8, 9], maxPerPlan: 1 },
    stand: { kind: 'hold', modes: ['hold', 'once'], range: [3, 9, 60], maxPerPlan: 1 },
    run: {
      kind: 'loop',
      modes: ['once', 'loop'],
      range: [2, 4.5, 9],
      maxPerPlan: 1,
      perMin: { energy: -2, boredom: -4 }
    },
    gaze: { kind: 'once', modes: ['once'], range: [5.6, 8.2, 12], maxPerPlan: 1 },
    nose_touch: { kind: 'once', modes: ['once'], range: [3, 3.8, 5], maxPerPlan: 1 },
    peekaboo: { kind: 'once', modes: ['once'], range: [3.5, 4.8, 6], maxPerPlan: 1 },
    invite: { kind: 'once', modes: ['once'], range: [4, 6.4, 9], maxPerPlan: 1 },
    sharpen_claws: { kind: 'once', modes: ['once'], range: [4, 6.1, 10], maxPerPlan: 1 },
    scratch: { kind: 'once', modes: ['once'], range: [2, 2.9, 4], maxPerPlan: 1 },
    shake: { kind: 'once', modes: ['once'], range: [1.6, 2.1, 3.6], maxPerPlan: 1 },
    wave: { kind: 'once', modes: ['once'], range: [2, 3.22, 4.5], maxPerPlan: 1 },
    wink: { kind: 'once', modes: ['once'], range: [1.1, 1.78, 2.6] },
    blep: { kind: 'once', modes: ['once'], range: [1, 1.85, 3.2] },
    listen: { kind: 'once', modes: ['once'], range: [1.6, 2.6, 4.8] },
    idle: { kind: 'once', modes: ['once'], range: [0.5, 1, 5] },
    sit: { kind: 'hold', modes: ['hold', 'once'], range: [5, 20, 90], perMin: { energy: 0.15 } },
    lie: { kind: 'hold', modes: ['hold', 'once'], range: [8, 35, 180], perMin: { energy: 0.5 } },
    loaf_paws: {kind:'hold',modes:['hold'],range:[12,55,180],perMin:{energy:.6,mood:.25},maxPerPlan:1},
    loaf: { kind: 'hold', modes: ['hold'], range: [12, 60, 180], perMin: { energy: 0.6, mood: 0.25 } },
    curl: {
      kind: 'hold',
      modes: ['hold', 'once'],
      range: [10, 45, 180],
      perMin: { energy: 0.6, boredom: 0.2 }
    },
    sunbathe: {
      kind: 'hold',
      modes: ['hold', 'once'],
      range: [15, 50, 240],
      perMin: { mood: 0.9, energy: 0.3 }
    },
    daze: { kind: 'hold', modes: ['hold', 'once'], range: [8, 25, 120], perMin: { boredom: 0.6 } },
    sleep: { kind: 'hold', modes: ['hold'], range: [300, 3600, 28800] },
    groom: {
      kind: 'loop',
      modes: ['once', 'loop'],
      range: [1.5, 4, 20],
      perMin: { boredom: -1.0, hygiene: 1.2 }
    },
    knead: { kind: 'loop', modes: ['once', 'loop'], range: [2, 5, 20], perMin: { mood: 0.6, boredom: -0.8 } },
    tailplay: {
      kind: 'loop',
      modes: ['once', 'loop'],
      range: [2, 4, 12],
      perMin: { boredom: -2.5, energy: -0.8 }
    },
    wander: {
      kind: 'loop',
      modes: ['once', 'loop'],
      range: [2, 5, 15],
      perMin: { boredom: -2.0, energy: -0.4 }
    },
    look: { kind: 'once', modes: ['once'], range: [2, 3, 6] },
    sniff: { kind: 'once', modes: ['once'], range: [2, 3, 6] },
    hop: { kind: 'once', modes: ['once'], range: [0.8, 3.49, 4] },
    flex_paw: { kind: 'once', modes: ['once'], range: [1.4, 2, 4] },
    rub: { kind: 'once', modes: ['once'], range: [2, 3, 5], maxPerPlan: 1 },
    dig: {
      kind: 'loop',
      modes: ['once', 'loop'],
      range: [1.5, 3, 10],
      perMin: { boredom: -2.5, energy: -0.6 }
    },
    pant: { kind: 'hold', modes: ['hold', 'loop', 'once'], range: [2, 6, 30], perMin: { boredom: -0.4 } },
    play: { kind: 'once', modes: ['once'], range: [2.5, 5, 15] },
    tease: { kind: 'once', modes: ['once'], range: [2.5, 5.2, 12] },
    pounce: { kind: 'once', modes: ['once'], range: [1.5, 2.4, 5] },
    roll: { kind: 'once', modes: ['once'], range: [2, 3.6, 8] },
    yawn: { kind: 'once', modes: ['once'], range: [1.5, 2.2, 4] },
    stretch: { kind: 'once', modes: ['once'], range: [1.5, 2.6, 5] },
    meow: { kind: 'once', modes: ['once'], range: [0.8, 1.6, 4] },
    bark: { kind: 'once', modes: ['once'], range: [0.8, 1.5, 4] },
    howl: { kind: 'once', modes: ['once'], range: [1.8, 2.8, 6] },
    giggle: { kind: 'once', modes: ['once'], range: [1.2, 2.2, 5] },
    slow_blink: { kind: 'once', modes: ['once'], range: [1.4, 2, 4] },
    head_tilt: { kind: 'once', modes: ['once'], range: [1.2, 1.6, 3.5] },
    play_bow: { kind: 'once', modes: ['once'], range: [1.5, 2.2, 5] },
    sneeze: { kind: 'once', modes: ['once'], range: [1, 1.8, 3] },
    hiss: { kind: 'once', modes: ['once'], range: [1, 2.2, 4] },
    growl: { kind: 'once', modes: ['once'], range: [1, 2.2, 4] },
    refuse: { kind: 'once', modes: ['once'], range: [1, 2.2, 4] },
    come: { kind: 'once', modes: ['once'], range: [1.5, 3, 5] },
    feed: { kind: 'once', modes: ['once'], range: [2, 4.2, 8] },
    water: { kind: 'once', modes: ['once'], range: [1.5, 3.4, 6] },
    bathe: { kind: 'once', modes: ['once'], range: [2, 4.2, 8] },
    heal: { kind: 'once', modes: ['once'], range: [1.5, 3.2, 6] },
    pet: { kind: 'once', modes: ['once'], range: [1.5, 2.6, 5] },
    pat: { kind: 'once', modes: ['once'], range: [0.8, 1.6, 4] },
    wake: { kind: 'once', modes: ['once'], range: [1.5, 2.6, 5] }
  };
  const PLAN_MAX_PER = {
    rub: 1,
    lie: 1,
    sit: 1,
    daze: 1,
    loaf: 1,
    curl: 1,
    sunbathe: 1,
    sleep: 1,
    knead: 1,
    tailplay: 1,
    wander: 1,
    dig: 1,
    hop: 1,
    pounce: 1,
    roll: 1,
    play_bow: 1,
    howl: 1,
    stretch: 1,
    yawn: 1,
    feed: 1,
    water: 1,
    heal: 1,
    bathe: 1,
    tease: 1,
    play: 1,
    groom: 2
  };
  const QUIET_HOLD_ACTIONS = ['chin_rest', 'stand', 'lie', 'loaf', 'daze', 'sit', 'loaf_paws', 'curl', 'sunbathe', 'sleep'];
  for (const id in ACTIONS) {
    const a = ACTIONS[id];
    const p = ACTION_PLAN[id] || {
      kind: 'once',
      modes: ['once'],
      range: [
        Math.max(0.8, ((a.dur || 2400) / 1000) * 0.7),
        (a.dur || 2400) / 1000,
        Math.max(3, ((a.dur || 2400) / 1000) * 1.6)
      ]
    };
    a.kind = p.kind || 'once';
    a.modes = p.modes || ['once'];
    a.range = p.range || [1, (a.dur || 2400) / 1000, 6];
    a.perMin = p.perMin || null;
    a.maxPerPlan = p.maxPerPlan || PLAN_MAX_PER[id] || (a.daily ? 1 : 2);
    if(a.daily) a.range=[a.dur*.00088,a.dur*.001,a.dur*.00116];
  }

  const BREED_BEHAVIOR = {
    siamese: {
      style: 'cat',
      species: 'cat',
      activeness: 0.55,
      quietHold: [14, 35, 120],
      quiet: [
        ['lie', 3],
        ['daze', 2],
        ['sit', 2],
        ['loaf', 2.2],
        ['loaf_paws', 1.8],
        ['curl', 1.5]
      ],
      extra: [
        'meow',
        'rub',
        'knead',
        'slow_blink',
        'tailplay',
        'pounce',
        'roll',
        'hop',
        'wander',
        'sniff',
        'head_tilt',
        'giggle',
        'flex_paw',
        'sunbathe',
        'curl'
      ],
      voice: 'meow',
      callName: '喵喵叫'
    },
    british: {
      style: 'cat',
      species: 'cat',
      activeness: 0.32,
      quietHold: [18, 45, 150],
      quiet: [
        ['sit', 3],
        ['daze', 3],
        ['lie', 1.5],
        ['loaf', 3.1],
        ['loaf_paws', 1.8],
        ['curl', 1],
        ['slow_blink', 1]
      ],
      extra: [
        'meow',
        'knead',
        'slow_blink',
        'tailplay',
        'rub',
        'sunbathe',
        'curl',
        'head_tilt',
        'flex_paw',
        'giggle'
      ],
      voice: 'meow',
      callName: '喵喵叫'
    },
    orange: {
      style: 'cat',
      species: 'cat',
      activeness: 0.45,
      quietHold: [20, 55, 170],
      quiet: [
        ['lie', 3],
        ['daze', 2],
        ['sunbathe', 2],
        ['sit', 1],
        ['loaf', 2.5],
        ['loaf_paws', 1.8],
        ['curl', 1]
      ],
      extra: [
        'meow',
        'sniff',
        'rub',
        'knead',
        'roll',
        'tailplay',
        'sunbathe',
        'curl',
        'giggle',
        'hop',
        'head_tilt'
      ],
      voice: 'meow',
      callName: '喵喵叫'
    },
    american: {
      style: 'cat',
      species: 'cat',
      activeness: 0.72,
      quietHold: [10, 29, 95],
      quiet: [
        ['stand', 1.2],
        ['sit', 2.7],
        ['lie', 1.4],
        ['loaf', 1.6],
        ['loaf_paws', 1.8],
        ['curl', 1],
        ['daze', 1]
      ],
      extra: [
        'meow',
        'sniff',
        'rub',
        'pounce',
        'roll',
        'tailplay',
        'sunbathe',
        'curl',
        'giggle',
        'head_tilt'
      ],
      voice: 'meow',
      callName: '喵喵叫'
    },
    husky: {
      style: 'dog',
      species: 'dog',
      activeness: 0.82,
      quietHold: [8, 22, 80],
      quiet: [
        ['lie', 2],
        ['sit', 2],
        ['chin_rest', 1.9],
        ['pant', 1.5],
        ['daze', 1],
        ['play_bow', 0.8]
      ],
      extra: [
        'bark',
        'howl',
        'dig',
        'play_bow',
        'pant',
        'pounce',
        'roll',
        'tailplay',
        'rub',
        'head_tilt',
        'hop',
        'wander',
        'giggle',
        'flex_paw',
        'sunbathe',
        'sniff'
      ],
      voice: 'bark',
      callName: '汪汪叫'
    },
    golden: {
      style: 'dog',
      species: 'dog',
      activeness: 0.65,
      quietHold: [10, 28, 100],
      quiet: [
        ['lie', 2.5],
        ['sit', 3],
        ['daze', 1.5],
        ['chin_rest', 3.2],
        ['pant', 1]
      ],
      extra: [
        'bark',
        'play_bow',
        'pant',
        'pounce',
        'roll',
        'tailplay',
        'rub',
        'head_tilt',
        'giggle',
        'hop',
        'wander',
        'sunbathe',
        'flex_paw',
        'sniff'
      ],
      voice: 'bark',
      callName: '汪汪叫'
    }
  };
  // The planner and tool schemas share the same breed filter. Chat additionally
  // excludes daze and giggle, which are spontaneous behaviours.
  const COMMON_ACTIONS = [
    'dance',
    'stand',
    'wander',
    'run',
    'hop',
    'scratch',
    'shake',
    'wave',
    'wink',
    'listen',
    'slow_blink',
    'look',
    'groom',
    'come',
    'flex_paw',
    'roll',
    'stretch',
    'yawn',
    'lie',
    'sit',
    'daze',
    'sleep',
    'refuse'
  ];
  for(const b of BREEDS){
    if(BREED_BEHAVIOR[b.id])continue;
    const base=BREED_BEHAVIOR[b.family];
    BREED_BEHAVIOR[b.id]={...base,activeness:clamp(base.activeness*individual[b.id].active,.42,.88),
      extra:[...base.extra,b.signature]};
  }
  function getBreedBehavior(breedId) {
    return BREED_BEHAVIOR[breedId] || BREED_BEHAVIOR[catalog.byId[breedId]?.family] || BREED_BEHAVIOR.siamese;
  }
  function getBreedPlanActions(breedId) {
    const B = getBreedBehavior(breedId);
    const list = [];
    const add = function (id) {
      if (ACTIONS[id] && !userOnly.has(id) && list.indexOf(id) === -1) list.push(id);
    };
    COMMON_ACTIONS.forEach(add);
    for(const id of Object.keys(daily))
      if (supports(breedId,id) && !sleepStyles.includes(id)) add(id);
    affection.forEach(add);
    add('invite');
    add('sunbathe');
    add(B.species === 'cat' ? 'loaf' : 'blep');
    if (B.species === 'cat') {
      add('loaf_paws');
      add('sharpen_claws');
      add('stalk');
    } else {
      add('chin_rest');
      add('welcome_wag');
    }
    (B.extra || []).filter(id=>supports(breedId,id)).forEach(add);
    return list;
  }
  function speciesReactionAction(breedId) {
    return getBreedBehavior(breedId).species === 'dog' ? 'growl' : 'hiss';
  }
  function getBreedPlanToolActions(breedId) {
    const list = getBreedPlanActions(breedId);
    const react = speciesReactionAction(breedId);
    if (ACTIONS[react] && list.indexOf(react) === -1) list.push(react);
    return list;
  }
  function getBreedToolActions(breedId) {
    const list = getBreedPlanToolActions(breedId);
    list.push('shake_hands','fortune','keyboard');
    if(getBreed(breedId).species==='cat') list.push(...sleepStyles);
    // A cue can still elicit a trick outside the pet's usual solo repertoire.
    if (breedId === 'orange') list.push('pounce');
    if (catalog.byId[breedId]?.family === 'american') list.push('knead');
    ['feed', 'water', 'play', 'bathe', 'heal', 'pet', 'pat', 'come', 'tease', 'wake'].forEach(function (id) {
      if (ACTIONS[id] && list.indexOf(id) === -1) list.push(id);
    });
    return getBreed(breedId).species === 'dog' ? list.filter((id) => id !== 'tease') : list;
  }
  function describeActionPlan(id) {
    const a = ACTIONS[id];
    if (!a) return id;
    const r = a.range || [1, 2, 5];
    const modes = (a.modes || ['once']).join('/');
    return (
      id + '=' + (a.name || a.label || id) + '[' + modes + ' ' + r[0] + '~' + r[2] + '秒，默认' + r[1] + '秒]'
    );
  }

  function applySustainEffects(state, id, seconds) {
    const a = ACTIONS[id];
    if (!a || !a.perMin || !(seconds > 0)) return;
    const k = Math.min(seconds, 600) / 60;
    for (const key in a.perMin) {
      state.stats[key] = clamp((state.stats[key] || 0) + a.perMin[key] * k, 0, 100);
    }
  }

  function arousalScore(state, opts) {
    opts = opts || {};
    const s = state.stats;
    const B = getBreedBehavior(state.pet && state.pet.breed);
    const P = personalityOf(state);
    let a = 0.12;
    a += clamp((s.boredom - 40) / 60, 0, 0.45);
    a += clamp((s.energy - 25) / 75, 0, 0.22);
    if (s.mood > 80) a += 0.12;
    else if (s.mood < 35) a -= 0.08;
    const nl = needLevels(state, opts.now);
    if (nl.hunger || nl.thirst) a += 0.18;
    const senses = mind.senses(state, opts.now);
    a *= senses.awake * (senses.quiet ? 0.1 : 1);
    a += 0.13 * senses.excitement;
    if (state.sick) a = Math.min(a, 0.16);
    if (opts.recentOwner) a += 0.25;
    a *= 0.7 + (B.activeness || 0.5) * 0.6;
    if (P.id === 'lazy') a *= 0.72;
    else if (P.id === 'lively' || P.id === 'goofy') a *= 1.16;
    else if (P.id === 'mischievous') a *= 1.08;
    return clamp(a, 0, 1);
  }

  // Discount the last few actual appearances, rather than candidate plans.
  function variety(state,id) {
    let weight=1;
    const recent=state.recentActions||[];
    for(let i=recent.length-1;i>=Math.max(0,recent.length-6);i--){
      if(recent[i]===id)weight*=.18+.125*(recent.length-1-i);
    }
    return Math.max(.045,weight);
  }
  function pickQuietAction(state, rng, wantMode) {
    rng = rng || Math.random;
    const B = getBreedBehavior(state.pet && state.pet.breed);
    const pool = [];
    if (!state.sick && state.stats.energy > 26) pool.push(['stand', B.activeness * 1.4]);
    for (const it of B.quiet || []) {
      const a = ACTIONS[it[0]];
      if (!a || (a.cond && !a.cond(state))) continue;
      if (wantMode && !a.modes.includes('hold')) continue;
      pool.push([it[0], it[1]]);
    }
    if(!state.sick&&!B.quiet.some(([id])=>id==='sunbathe'))pool.push(['sunbathe',.91]);
    return weightedPick(pool.map(([id,w])=>[id,w*variety(state,id)]), rng) || 'daze';
  }

  function addGestures(state, add) {
    if (state.sick || state.stats.energy < 27) return;
    const breed = getBreedBehavior(state.pet.breed);
    add('listen', 1.45);
    add('wink', 1.05);
    add('wave', 0.9);
    add('scratch', state.stats.hygiene < 45 ? 2.3 : 1);
    // Keep a full-body fur reset in the rotation even for quiet cats as the
    // pool grows. Dogs still shake off more often.
    add('shake', breed.species === 'dog' ? 1.5 : 1);
    if (breed.species === 'dog') add('blep', 1.47);
    add('run', breed.activeness * (state.stats.boredom > 65 ? 4 : 1.8));
  }

  function localPlanSteps(state, now, windowSec, rng) {
    now = now || Date.now();
    rng = rng || Math.random;
    windowSec = Math.max(6, Math.min(300, Number(windowSec) || 40));
    if (state.sleeping) {
      return {
        steps: [{ action: 'sleep', seconds: windowSec, mode: 'hold' }],
        nextThinkSeconds: windowSec,
        kind: 'quiet',
        arousal: 0
      };
    }
    const sense = mind.senses(state, now);
    if (sense.inertia > 0 || sense.doze > 0 || sense.quiet || sense.intent?.initiative === 'quiet') {
      const action = mind.meeting(state,now) ? mind.meetingPose(state) :
        sense.inertia > 0.38 ? 'daze' : state.pet.breed === 'british' ? 'sit' : 'lie';
      return {
        steps: [{ action, seconds: windowSec, mode: 'hold' }],
        nextThinkSeconds: windowSec,
        kind: 'quiet',
        arousal: 0
      };
    }
    const a = arousalScore(state, { now, recentOwner: protectedAwake(state, now) });
    const rhythm = rhythmOf(state);
    const steps = [];
    const quietAction = pickQuietAction(state, rng, true);
    const hour = new Date(now).getHours();
    const quietNight = (hour < 6 || hour >= 23) && !protectedAwake(state, now);
    const learned = mind.habits(state, now);
    const unhurried =
      learned.company?.familiar ||
      ((learned.meal?.familiar || state.pet.breed === 'orange') &&
        now - state.lastMealAt < 480000 &&
        state.life?.firsts?.feed);
    if (unhurried && rng() < 0.64) {
      const action = state.pet.breed === 'orange' ? 'loaf' : state.pet.breed === 'british' ? 'sit' : 'lie';
      return {
        steps: [{ action, seconds: windowSec, mode: 'hold' }],
        nextThinkSeconds: windowSec,
        kind: 'quiet',
        arousal: 0.08
      };
    }
    const chance = clamp((0.22 + 0.65 * a) * rhythm.active * (quietNight ? 0.55 : 1), 0.09, 0.93);
    if (state.interruptedNight && protectedAwake(state, now) && now - state.awakeSince < 10000) {
      const action = state.pet.personality === 'tsundere' ? 'look' : 'slow_blink';
      return {
        steps: [
          { action, seconds: 2.8, mode: 'once' },
          { action: 'sit', seconds: windowSec - 2.8, mode: 'hold' }
        ],
        nextThinkSeconds: windowSec,
        kind: 'wake',
        arousal: a
      };
    }
    if (state.sick || state.stats.energy < 13 || rng() >= chance || windowSec < 8) {
      // Rest after a quiet moment of eye contact when basic needs are met.
      const needs = needLevels(state, now);
      if (
        !quietNight &&
        windowSec >= 15 &&
        !sense.intent &&
        !needs.hunger &&
        !needs.thirst &&
        planAllowed(state, 'gaze', now) &&
        rng() < (state.pet.personality === 'tsundere' ? 0.13 : 0.24)
      ) {
        const seconds = pacedSeconds(state, 'gaze', 8.2);
        steps.push({ action: 'gaze', seconds, mode: 'once' });
      }
      steps.push({ action: quietAction, seconds: windowSec - (steps[0]?.seconds || 0), mode: 'hold' });
      return {
        steps,
        nextThinkSeconds: windowSec,
        kind: 'quiet',
        arousal: a
      };
    }
    // Finish with a single settled posture. Never put a short lie-down
    // between two tricks. More energetic breeds sometimes link two gestures.
    let remain = windowSec;
    const count = a > 0.63 && windowSec > rhythm.gap && rng() < 0.46 * rhythm.active ? 2 : 1;
    const lastActs = (state.recentActions || []).slice(-2);
    const activePool = [];
    const allowed = getBreedPlanActions(state.pet.breed);
    const addAct = function (id, w) {
      const act = ACTIONS[id];
      if (!act || allowed.indexOf(id) < 0 || !planAllowed(state, id, now)) return;
      if (act.cond && !act.cond(state)) return;
      if (act.kind === 'hold' && act.modes && act.modes.length === 1 && act.modes[0] === 'hold') return;
      activePool.push([id, w * ((personalityOf(state).beatBias || {})[id] || 1) *
        variety(state,id)*mind.preference(state,id,now)]);
    };
    [
      'groom',
      'yawn',
      'stretch',
      'look',
      'sniff',
      'hop',
      'tailplay',
      'wander',
      'come',
      'flex_paw',
      'giggle',
      'pounce',
      'roll',
      'rub',
      'head_tilt',
      'slow_blink',
      'pant',
      'play_bow',
      'dig',
      'howl',
      'bark',
      'meow',
      'knead'
    ].forEach(function (id) {
      addAct(id, 1);
    });
    addGestures(state, addAct);
    const history = lifeSummary(state, now);
    const h = history.habits;
    const isDog = getBreed(state.pet.breed).species === 'dog';
    if (history.ritual && !quietNight && !sense.intent && windowSec >= 18 &&
        state.ritualDay !== dayKey(now) && state.stats.energy > 45 &&
        state.stats.fullness > 32 && state.stats.hydration > 32 &&
        planAllowed(state, 'gaze', now) && (!isDog || planAllowed(state, 'welcome_wag', now)) && rng() < 0.24) {
      const dog = isDog;
      const opening = dog ? 'welcome_wag' : 'slow_blink';
      const answer = dog ? 'flex_paw' : 'nuzzle';
      const first = ACTIONS[opening].dur / 1000, second = dog ? 6.4 : ACTIONS[answer].dur / 1000;
      return {
        kind: 'ritual', arousal: a, nextThinkSeconds: windowSec,
        steps: [
          { action: opening, mode: 'once', seconds: first },
          { action: answer, mode: 'once', seconds: second },
          { action: dog ? 'chin_rest' : 'loaf', mode: 'hold', seconds: windowSec - first - second }
        ]
      };
    }
    const playful = ['goofy', 'mischievous', 'lively'].includes(state.pet.personality);
    if (!quietNight) {
      const joy = state.stats.mood >= 70 ? 1.5 : 0.65;
      addAct('dance', (playful ? 4.1 : 1.65) * joy * (history.stage === '成熟' ? 0.6 : 1));
      addAct('stalk', (playful ? 4.8 : 1.6) * (history.stage === '幼年' ? 1.5 : 0.85));
      addAct('welcome_wag', 1.35 + 4 * history.familiarity);
    }
    if (state.feeling?.until>now)addAct(state.feeling.mood,13);
    else if(state.stats.mood<39 || (state.pet.personality==='tsundere' && history.familiarity<.32)) addAct('shy',4.3);
    addAct('company',3+history.familiarity*6);
    addAct('lovie',mind.lovieInterest(state)*(quietNight || state.stats.mood<46 ? 6 : 4));
    addAct('look_up',2.2+history.familiarity*4);
    addAct('look_back',1.8+history.familiarity*4.5);
    addAct('tidy',1.5);
    addAct('belly_sun',history.bond>=8?5.4:1);
    if (!quietNight) {
      addAct(signature[state.pet.breed],(playful?4.3:3.1)+history.familiarity*4);
      if(h.play?.familiar || history.bond>=10) {
        addAct('pom',playful?3.7:2);
        addAct('duck',playful?3.4:2);
        addAct('hide_box',history.familiarity*2.2);
      }
    }
    if (history.visits >= 3 && history.bond >= 8) addAct('nuzzle', 1.7 + history.familiarity * 5);
    addAct('gaze', history.bond >= 12 ? 15 : 10);
    if (history.bond >= 12) addAct('nose_touch', state.pet.personality === 'clingy' ? 6 : 2);
    addAct('peekaboo', ['goofy', 'mischievous'].includes(state.pet.personality) ? 5 : 1.6);
    if (h.highfive?.familiar) addAct('flex_paw', 18 * h.highfive.strength);
    if (h.play?.familiar || state.stats.boredom > 68) addAct('invite', h.play?.familiar ? 13 : 4);
    if (h.play?.familiar)
      addAct(getBreed(state.pet.breed).species === 'dog' ? 'play_bow' : 'pounce', 15 * h.play.strength);
    if (h.bedtime?.familiar || h.chin?.familiar) addAct('rub', 13);
    if (h.morning?.familiar) addAct('wave', 7);
    if (history.stage === '成熟' || h.company?.familiar) addAct('slow_blink', 6);
    addAct('sharpen_claws', now - state.awakeSince < 360000 || lastActs.includes('stretch') ? 7 : 2.2);
    for (const id of rhythm.favorites) {
      if (!personalActions.has(id)) addAct(id,1.35);
      else if (!quietNight) {
        const lively=state.pet.breed==='tuxedo';
        const spark=lively ? state.stats.boredom>42 : state.stats.mood>=76;
        addAct(id,(lively?9:7)+(spark?4:0)+history.familiarity*2);
      }
    }
    if (state.pet.personality === 'tsundere' && state.stats.mood > 58 && rng() < 0.27) addAct('rub', 28);
    if (!state.sick && state.stats.energy > 25) {
      if (hour >= 22 || hour < 6) {
        addAct('slow_blink', 4);
        addAct('yawn', 4);
      } else if (hour < 10) {
        addAct('stretch', 3);
        addAct('groom', 2);
      }
      if (history.bond >= 12) {
        addAct('rub', 3);
        addAct(history.favorite === 'paw' ? 'flex_paw' : 'come', 2);
      }
      if (history.bond >= 35) {
        addAct('wink', 2.2);
        addAct('wave', 2.3);
      }
      if (history.stage === '幼年' && state.stats.boredom > 40) {
        addAct('pounce', 3);
        addAct('tailplay', 2);
      }
      if (history.stage === '少年') {
        addAct('sniff', 2);
        addAct('listen', 2);
      }
      if (history.stage === '成熟') {
        addAct('slow_blink', 2);
        addAct('stretch', 2);
      }
      if (activeHours(state, 'lastMealAt', now) < 0.025 && (state.recentActions || []).includes('feed'))
        addAct('groom', 6);
    }
    if (state.stats.boredom > 65) {
      addAct('hop', 2);
      addAct('tailplay', 2);
      addAct('wander', 2);
      addAct('pounce', 2);
    }
    if (state.stats.mood > 80) {
      addAct('giggle', 2.5);
      addAct('rub', 2);
      addAct('knead', 1.5);
    }
    if (state.sick) {
      addAct('daze', 2);
      addAct('pant', 1);
      addAct('groom', 0.5);
    }
    for (let i = 0; i < count; i++) {
      if (remain < 2 || !activePool.length) break;
      let filtered = activePool.filter(function (p) {
        return lastActs.indexOf(p[0]) === -1;
      });
      if (!filtered.length) filtered = activePool;
      filtered=filtered.filter(([id])=>ACTIONS[id].range[0]<=remain-1 &&
        (!personalActions.has(id)||!steps.some(step=>personalActions.has(step.action))));
      if(!filtered.length)break;
      const id = weightedPick(filtered, rng);
      const act = ACTIONS[id];
      const r = act.range || [1, 2, 5];
      let sec = r[0] + rng() * Math.max(0,Math.min(r[2], act.daily?act.dur/1000:8)-r[0]);
      sec = Math.max(r[0], Math.min(pacedSeconds(state, id, sec), remain - 1));
      sec = Math.round(sec * 10) / 10;
      if (sec < 0.8) break;
      let mode = 'once';
      if (act.kind === 'loop' && (act.modes || []).indexOf('loop') !== -1) mode = 'loop';
      else if (act.kind === 'hold' && (act.modes || []).indexOf('hold') !== -1) mode = 'hold';
      else if ((act.modes || []).indexOf('once') === -1 && (act.modes || []).indexOf('loop') !== -1)
        mode = 'loop';
      steps.push({ action: id, seconds: sec, mode: mode });
      lastActs.push(id);
      remain = Math.round((remain - sec) * 10) / 10;
    }
    if (remain >= 1.5) {
      const q3 = quietAction;
      steps.push({ action: q3, seconds: Math.round(remain * 10) / 10, mode: 'hold' });
    }
    return { steps: steps, nextThinkSeconds: windowSec, kind: 'cluster', arousal: a };
  }

  // Estimate effort separately from wall time. Settling into a restful
  // gesture costs one transition, even if the pet lingers there.
  const effort = Object.freeze({
    company:.21,look_back:.31,look_up:.29,pillow_chin:.24,belly_sun:.36,tidy:.44,
    soft_knead:.46,slow_blink:.36,gaze:.41,secret_look:.422,sunny_smile:.38,ear_scout:.45,
    shy:.42,sulk:.42,sniff_food:.474,herd_watch:.52
  });
  // Keep a complete thought whenever possible. The renderer can turn a
  // sentence into several small bubbles, so presentation never limits speech.
  function petText(value, limit = 90) {
    if (typeof value !== 'string') return '';
    const text = value.trim();
    if (text.length <= limit) return text;
    const letters = Array.from(text);
    if (letters.length <= limit) return text;
    const part = letters.slice(0, limit - 1).join('');
    const end = part.match(/^.*[。！？!?](?:[”」’"])?|^.*\.(?=\s)/su);
    if (end && end[0].length >= Math.min(7, limit / 3)) return end[0];
    const clause = part.match(/^.*(?=[，,、；;：:\s])/su);
    const stem = clause && clause[0].length > part.length / 2 ? clause[0] : part;
    return stem.trimEnd().replace(/[…，；、,:;。]+$/u, '') + '…';
  }

  function normalizePlanSteps(rawSteps, opts) {
    opts = opts || {};
    const breed = opts.breed || 'siamese';
    const allowed = getBreedToolActions(breed);
    const budget = Math.max(1, Math.min(300, Number(opts.windowSec) || 40));
    const maxSteps = opts.maxSteps || 24;
    const steps = [];
    const errors = [];
    if (!Array.isArray(rawSteps))
      return {
        steps: steps,
        total: 0,
        errors: errors,
        dropped: 0,
        activeSteps: 0,
        activeSec: 0,
        merged: 0,
        activeCap: 0,
        activeSecCap: 0
      };
    // Rate limits keep LLM plans calm: mostly quiet baseline, few active beats, no repetitive loops.
    const cadence = opts.state ? rhythmOf(opts.state) : null;
    let activeCap = cadence
      ? Math.min(maxSteps, Math.ceil(budget / cadence.gap))
      : budget >= 120
        ? Math.max(8, Math.min(maxSteps, Math.ceil(budget / 12)))
        : Math.max(2, Math.min(6, Math.ceil(budget / 12)));
    let activeSecCap = cadence
      ? Math.min(budget, Math.max(6, Math.round(budget * 0.29 * cadence.active)))
      : Math.round(budget * 0.6 * 10) / 10;
    // Short related gestures form one interaction. A shorter planning interval
    // must not cut a reach or the following blink off after the approach.
    if(opts.adaptive&&cadence){
      const calm=opts.state.sleeping||opts.state.sick||opts.state.preferences?.quiet||opts.state.stats.energy<22;
      activeCap=calm?1:Math.min(maxSteps,Math.max(3,Math.ceil(budget/12)));
      activeSecCap=Math.min(budget,calm?5:Math.max(9,Math.round(budget*.38*cadence.active)));
    }
    let dropped = 0,
      total = 0,
      activeCount = 0,
      activeSec = 0,
      merged = 0;
    const counts = {};
    for (const raw of rawSteps) {
      if (steps.length >= maxSteps) {
        dropped++;
        continue;
      }
      if (!raw || typeof raw !== 'object') {
        dropped++;
        continue;
      }
      const id = String(raw.action || '').trim();
      const a = Object.hasOwn(ACTIONS, id) ? ACTIONS[id] : null;
      if (!a) {
        errors.push('未知动作:' + id);
        dropped++;
        continue;
      }
      if (opts.filterBreed !== false && allowed.indexOf(id) === -1) {
        errors.push('该品种不支持:' + id);
        dropped++;
        continue;
      }
      if (opts.autonomous&&!getBreedPlanToolActions(breed).includes(id) ||
          opts.state && !planAllowed(opts.state,id,opts.now)){
        errors.push('当前状态或权限不允许:'+id);
        dropped++;
        continue;
      }
      if(opts.autonomous && personalActions.has(id) && steps.some(s=>personalActions.has(s.action))) {
        dropped++;
        continue;
      }
      if(opts.autonomous && opts.state && !QUIET_HOLD_ACTIONS.includes(id) &&
          !['sleep','slow_blink'].includes(id) && variety(opts.state,id)<.19){
        errors.push('刚刚已做:'+id);
        dropped++;
        continue;
      }
      const modes = a.modes || ['once'];
      let mode = String(raw.mode || '')
        .trim()
        .toLowerCase();
      const isQuietId = QUIET_HOLD_ACTIONS.indexOf(id) !== -1;
      // quiet postures (stand/lie/sit/daze/curl/sunbathe) are always "hold" and never a one-off flicker
      if (isQuietId && modes.indexOf('hold') !== -1) mode = 'hold';
      else {
        if (!mode) mode = a.kind === 'loop' ? 'loop' : a.kind === 'hold' ? 'hold' : 'once';
        if (modes.indexOf(mode) === -1) mode = modes[0];
      }
      const r = a.range || [1, 2, 5];
      const rawSec = Number(raw.seconds !== undefined ? raw.seconds : raw.duration);
      let sec =
        Number.isFinite(rawSec) && rawSec > 0
          ? rawSec
          : mode === 'once'
            ? Math.max((a.dur || 2000) / 1000, r[0])
            : r[1];
      if (cadence) sec = pacedSeconds(opts.state, id, sec);
      sec = Math.max(r[0], Math.min(r[2], sec));
      sec = Math.round(sec * 10) / 10;
      const say = petText(raw.say);
      const isQuiet = isQuietId;
      const last = steps.length ? steps[steps.length - 1] : null;

      if (isQuiet) {
        // merge consecutive quiet postures of the same action into one longer hold
        if (last && QUIET_HOLD_ACTIONS.indexOf(last.action) !== -1) {
          const prevRange = ACTIONS[last.action].range || [6, 20, 120];
          if (last.action === id) {
            const room = Math.max(0, Math.min(budget - total, prevRange[2] - last.seconds));
            const add = Math.min(sec, room);
            if (add > 0.3) {
              last.seconds = Math.round((last.seconds + add) * 10) / 10;
              total = Math.round((total + add) * 10) / 10;
              if (say && !last.say) last.say = say;
              merged++;
            } else dropped++;
            continue;
          }
          // different quiet posture right after another: only switch if of clear value and cap occurrence
          if ((counts[id] || 0) >= (a.maxPerPlan || 1)) {
            dropped++;
            continue;
          }
        }
        if ((counts[id] || 0) >= (a.maxPerPlan || 1)) {
          dropped++;
          continue;
        }
        let s2 =
          cadence && id !== 'sleep'
            ? Math.min(r[2], Math.max(sec, resting(id) ? cadence.rest[0] : cadence.gap * 0.64))
            : sec;
        if (total + s2 > budget) {
          const left = Math.round((budget - total) * 10) / 10;
          if (left >= Math.max(0.8, r[0] * 0.6)) s2 = left;
          else {
            dropped++;
            continue;
          }
        }
        if (s2 < 0.5) {
          dropped++;
          continue;
        }
        steps.push({ action: id, seconds: s2, mode: mode, say: say });
        counts[id] = (counts[id] || 0) + 1;
        total = Math.round((total + s2) * 10) / 10;
        continue;
      }

      // active (non-quiet) beats: strict per-occurrence, consecutive and rate limits
      if (last && last.action === id) {
        dropped++;
        continue;
      }
      if ((counts[id] || 0) >= (a.maxPerPlan || 2)) {
        dropped++;
        continue;
      }
      if (activeCount >= activeCap) {
        dropped++;
        continue;
      }
      let s2 = sec;
      const cost=effort[id]||1;
      const leftActive = Math.floor((activeSecCap - activeSec) * 10 / cost + 1e-6) / 10;
      // Preserve a full slow gesture instead of squeezing the final
      // release into a few frames to consume the remaining time.
      if (leftActive < Math.max(0.8, r[0] * (a.daily?.877:.70))) {
        errors.push('剩余活动额度不足:'+id);
        dropped++;
        continue;
      }
      if (s2 > leftActive) s2 = leftActive;
      if (total + s2 > budget) {
        const left = Math.round((budget - total) * 10) / 10;
        if (left >= Math.max(0.8, r[0] * 0.6)) s2 = Math.min(s2, left);
        else {
          dropped++;
          continue;
        }
      }
      s2 = Math.round(s2 * 10) / 10;
      if (s2 < 0.5) {
        dropped++;
        continue;
      }
      steps.push({ action: id, seconds: s2, mode: mode, say: say });
      counts[id] = (counts[id] || 0) + 1;
      activeCount++;
      activeSec = Math.round((activeSec + s2*cost) * 10) / 10;
      total = Math.round((total + s2) * 10) / 10;
    }
    return {
      steps: steps,
      total: total,
      errors: errors,
      dropped: dropped,
      activeSteps: activeCount,
      activeSec: activeSec,
      merged: merged,
      activeCap: activeCap,
      activeSecCap: activeSecCap
    };
  }

  const COMMAND_RULES = [
    [/^(?:给我看看|拿来|抱抱?|叼来|叼着)?(?:你的|自己的)?(?:阿贝贝|安抚玩具|lovie)[吧呀！!。~～ ]*$/i,'lovie'],
    [/^(?:来|请|你|给我|陪我|一起|玩|来个|宝宝)*(?:纸箱躲猫猫|躲进纸箱|躲猫猫|捉迷藏|hide_box)[吧啊呀！!。~～ ]*$/i,'hide_box'],
    [/晒肚皮|露肚皮|翻肚皮|四脚朝天|仰躺|^belly_sun$/,'belly_sun'],
    [/捂眼睡|捂着眼|蒙头睡|^paws_sleep$/,'paws_sleep'],
    [/打瞌睡|困得撑不住|^nod_off$/,'nod_off'],
    [/回身理毛|舔屁股|舔后腿|^tidy$/,'tidy'],
    [/回头望|回头看|^look_back$/,'look_back'],
    [/抬头看|仰头望|抬头望|^look_up$/,'look_up'],
    [/陪我忙|陪我工作|陪你忙|^company$/,'company'],
    [/站起来扒|起身扒|^glass_high$/,'glass_high'],
    [/单爪扒|一只爪子扒|^glass_single$/,'glass_single'],
    [/扒拉?屏幕|双爪扒|扒拉?玻璃|^glass_pair$/,'glass_pair'],
    [/朝我伸爪|朝外扒|^reach_out$/,'reach_out'],
    [/来回拨球|^bat_ball$/,'bat_ball'],
    [/小?毛球|扑球|^pom$/,'pom'],
    [/不倒鸭|顶小鸭|^duck$/,'duck'],
    [/踩踩软垫|^soft_knead$/,'soft_knead'],
    [/闻到饭香|^sniff_food$/,'sniff_food'],
    [/我有话说吧|说两句|^talk_back$/,'talk_back'],
    [/握握?手|递个爪|^shake_hands$/,'shake_hands'],
    [/拜拜|拜年|恭喜发财|作揖|^fortune$/,'fortune'],
    [/假装打字|学我打字|敲键盘|^keyboard$/,'keyboard'],
    [/^生闷气$|^sulk$/,'sulk'], [/^有点胆怯$|^shy$/,'shy'],
    [/^(?:请|来|给我|我们|一起|跳个|跟我|陪我)*(?:跳支舞|跳个舞|跳舞|小舞步|踩点小舞步|跳一支舞|dance\b|tiao\b)/i, 'dance'],
    [/下巴枕爪|枕着爪|趴爪|枕爪|^chin_rest\b/i, 'chin_rest'],
    [/摇摇?尾巴|摇尾迎接|^welcome_wag\b/i, 'welcome_wag'],
    [/扑光点|追光点|扑影子|^stalk\b/i, 'stalk'],
    [/^(?:来|快|请|你|和我|跟我|给我|想要|想)*(?:贴贴|贴一贴|nuzzle\b)/i, 'nuzzle'],
    [/^(?:来|快|请|你|和我|跟我|给我)*(?:蹭蹭|蹭一蹭|rub\b)/i, 'rub'],
    [/(掀开?|收好?|收起|拿开|揭开|去掉).{0,5}(毯|被)|^uncover\b/i, 'uncover'],
    [/(盖|裹).{0,6}(毯|被)|^blanket\b/i, 'blanket'],
    [/^(?:含情对视|对视一下)[呀吧！!。~～ ]*$/, 'gaze'],
    [
      /^(?:来|快|请|你|和我|跟我|给我|深情地?)*(?:对视|看看?我|看着我|盯着我|含情脉脉地?看着我|gaze)(?:吧|呀|哦|一眼|一会儿?|一下|[！!。~～ ])*$/i,
      'gaze'
    ],
    [
      /^(?:来|快|请|你|和我|跟我|给我)*(?:碰一?碰鼻(?:头|子|尖)?|碰鼻尖|nose_touch)[吧呀！!。~～ ]*$/i,
      'nose_touch'
    ],
    [/^(?:来|快|请|你|和我|跟我|陪我|玩)*(?:躲猫猫|捉迷藏|peekaboo)[吧呀！!。~～ ]*$/i, 'peekaboo'],
    // Anchor movement requests to leave ordinary conversation about walks and runs alone.
    [/^(?:请|来|给我|快|你|宝宝|帮我)*(?:站起来|站一站|站一会|站好|站立|起立|stand\b)/i, 'stand'],
    [/^(?:请|来|给我|快|你|宝宝|帮我)*(?:走路|走走|走两步|散步|溜达|走一走|走几步|闲逛|walk\b)/i, 'wander'],
    [/^(?:请|来|给我|快|你|宝宝|帮我)*(?:跑起来|跑一跑|跑步|跑跑|跑两步|跑一圈|奔跑|跑一下|run\b)/i, 'run'],
    [/蹦蹦|蹦一蹦|蹦一下|蹦跳|跳一下|跳一跳|跳起来|跳高|跳两下|^hop\b|^jump\b/i, 'hop'],
    [/舔舔?爪|舔毛|理毛|^groom\b/i, 'groom'],
    [/磨磨?爪|磨个爪|猫抓板|抓抓板|^sharpen_claws\b/i, 'sharpen_claws'],
    [/挠挠?痒|挠个痒|挠耳朵|抓痒|^scratch\b/i, 'scratch'],
    [/抖抖?毛|抖一抖|甩甩毛|甩甩头|^shake\b/i, 'shake'],
    [/招招?手|挥挥?手|挥爪|^wave\b/i, 'wave'],
    [/眨一只眼|眨单眼|单眼眨|抛媚眼|^wink\b/i, 'wink'],
    [/眨眨?眼|眨个眼|^blink\b/i, 'slow_blink'],
    [/吐吐?舌|伸舌|^blep\b/i, 'blep'],
    [/竖起?耳|动动耳|听一听|^listen\b/i, 'listen'],
    [/歪歪?头|歪个头|^tilt\b/i, 'head_tilt'],
    [/^(?:开心)?转(?:个)?圈/,'joy_turn'],
    [/铲屎|铲便便|清理便便|清理大便|便便|poop|scoop/i, 'scoop'],
    [/过来|过来呀|过来吧|come|here/i, 'come'],
    [/吃饭|吃点|喂食|喂我|吃吧|feed|food|eat/i, 'feed'],
    [/喝水|喝水吧|喝点|drink|water/i, 'water'],
    [/洗澡|洗个澡|洗洗|bath/i, 'bathe'],
    [/睡觉|去睡|睡吧|晚安|^哄睡[吧呀！!。~～ ]*$|sleep/i, 'sleep'],
    [/起床|醒醒|别睡|^叫醒(?:它|你|猫咪|狗狗)?[吧呀！!。~～ ]*$|wake/i, 'wake'],
    [/吃药|治病|看病|生病|药|heal|medicine/i, 'heal'],
    [/逗猫棒|逗它|逗逗|tease/i, 'tease'],
    [/打滚|滚一个|roll/i, 'roll'],
    [/陪我玩|玩吧|一起玩|玩耍|玩飞盘|接飞盘|扔飞盘|play/i, 'play'],
    [/摸摸|撸|抱抱(?!我)|rua|pet/i, 'pet'],
    [/坐下|坐好|sit/i, 'sit'],
    [/农民[揣踹]|[揣踹]揣?手手?|半收爪|^loaf_paws\b/i, 'loaf_paws'],
    [/猫面包|母鸡蹲|香箱坐|面包蹲|收好爪子|完全收起|把爪子藏起来|全收爪?|^loaf\b/i, 'loaf'],
    [/趴下|躺下|趴着|lie/i, 'lie'],
    [/击个?掌|伸爪|伸爪子|伸个爪|flex_paw|flex/i, 'flex_paw'],
    [/伸懒腰|伸个懒腰|stretch/i, 'stretch'],
    [/打哈欠|哈欠|yawn/i, 'yawn'],
    [/狼嚎|嚎一声|嗷呜|^howl$/i, 'howl'],
    [/汪一声|汪|bark|woof/i, 'bark'],
    [/叫一声|喵一声|叫一下|喵|meow/i, 'meow']
    // NOTE: 发呆(daze) and 傻笑(giggle) are autonomous pet behaviours and intentionally have no user command.
  ];

  function speciesCommand(breed, action) {
    const dog = getBreed(breed).species === 'dog';
    // Text, the direct interaction API, the planner and the animation lab
    // must agree, including when an old save replays a cross-species cue.
    if (dog) {
      if (action==='howl' && !supports(breed,action)) return 'bark';
      if (action === 'meow') return getBreedBehavior(breed).voice;
      if (action === 'tease') return 'play';
      if (action === 'hiss') return 'growl';
      if (action === 'knead') return 'play_bow';
    } else {
      if (action === 'bark' || action === 'howl') return 'meow';
      if (action === 'growl') return 'hiss';
      if (action === 'pant') return 'yawn';
      if (action === 'dig') return 'sharpen_claws';
      if (action === 'play_bow') return 'stalk';
    }
    if (Object.hasOwn(daily,action) && !supports(breed,action)) {
      if (sleepStyles.includes(action)) return 'sleep';
      if (toyActions.includes(action)) return dog ? 'duck' : 'pom';
      if (action==='shake_hands') return 'flex_paw';
      if (action==='sniff_food') return 'sniff';
      return action==='belly_sun' ? 'roll' : 'head_tilt';
    }
    if (dog && action === 'sharpen_claws') return 'dig';
    if (dog && action === 'stalk') return 'play_bow';
    if (!dog && action === 'chin_rest') return 'lie';
    if (!dog && action === 'welcome_wag') return 'tailplay';
    if (dog && (action === 'loaf' || action === 'loaf_paws')) return 'lie';
    if (!dog && action === 'blep') return 'wink';
    return action;
  }
  function parseCommand(text) {
    const t = String(text || '').trim();
    if (!t) return null;
    if (/^(先)?别睡[觉了啦吧啊哦～！!。]*$/.test(t)) return 'wake';
    if (/(别|不想|先不|不要|不用|不许|不能|不准|等我|以后|刚才|再说|的时候|如果|明天|暂时不)/.test(t))
      return null;
    for (const r of COMMAND_RULES) {
      if (r[0].test(t)) return r[1];
    }
    return null;
  }

  function pushRecent(state, id) {
    state.recentActions = state.recentActions || [];
    state.recentActions.push(id);
    if (state.recentActions.length > 10) state.recentActions.shift();
  }

  function pushEvent(state, text, now) {
    state.recentEvents = state.recentEvents || [];
    state.recentEvents.push({ t: now || Date.now(), text: text });
    if (state.recentEvents.length > 16) state.recentEvents.shift();
  }

  // Active hosts tick about every ten seconds. A missed minute and a half
  // also covers a suspended process with no final visibility callback.
  // Keep crops, mail, birthdays and room positions on their own clocks.
  function careTick(state, now, climate, absent = false) {
    const from = state.lastTick;
    if (!Number.isFinite(from) || from <= 0 || from > now) state.lastTick = now;
    else if (absent || now - from >= 90000) {
      pauseNeeds(state, from, now);
      if (state.sleeping) {
        state.stats.energy = clamp(state.stats.energy + 16 * (now - from) / 3600000);
      }
    }
    return applyDecay(state, now, climate);
  }

  function applyDecay(state, now, climate) {
    now = now || Date.now();
    if (!state.lastTick) state.lastTick = now;
    let dt = (now - state.lastTick) / 3600000;
    if (dt <= 0) {
      state.lastTick = now;
      return { dt: 0, becameSick: false, recovered: false, bad: false, badReasons: [] };
    }
    trackBody(state,now,dt,climate);
    dt = Math.min(dt, 36);
    state.lastTick = now;
    const s = state.stats;
    const sleeping = !!state.sleeping;
    // Normal rhythms: a meal every ~6h during the day, water every ~2h, a bath once a week.
    s.fullness -= 3.0 * dt * (sleeping ? 0.55 : 1);
    s.hydration -= 4.5 * dt * (sleeping ? 0.65 : 1);
    if (sleeping) s.energy += 16 * dt;
    else s.energy -= 5.2 * dt;
    s.hygiene -= 0.45 * dt * (sleeping ? 0.5 : 1);
    s.boredom += (sleeping ? 1.5 : 9.5) * dt;
    const cs = careStatus(state, now);
    const badReasons = [];
    if (cs.poop.overdue) badReasons.push('poop');
    if (cs.starveOverdue) badReasons.push('starve');
    if (cs.bathOverdue) badReasons.push('bath');
    if (s.fullness < 5) badReasons.push('fullness');
    if (s.hydration < 5) badReasons.push('hydration');
    const bad = badReasons.length > 0;
    if (bad || state.sick) {
      const mult = 1 + Math.max(0, badReasons.length - 1) * 0.5;
      s.health -= 4.0 * mult * dt;
    } else s.health += 2.2 * dt;
    for (const k in s) s[k] = clamp(s[k]);
    const needScore = (s.fullness + s.hydration + s.hygiene + s.health) / 4;
    const target = clamp(
      needScore * 0.55 + (100 - s.boredom) * 0.25 + s.attachment * 0.2 - (state.sick ? 18 : 0)
    );
    s.mood += (target - s.mood) * Math.min(1, dt * 1.2);
    s.mood = clamp(s.mood);
    if(!bad && !state.sick && specialDay(state,now).festive) s.mood=Math.max(s.mood,84);
    let becameSick = false,
      recovered = false;
    if (!state.sick && (s.health < 32 || (bad && s.health < 55))) {
      state.sick = true;
      becameSick = true;
    }
    if (state.sick && s.health > 72 && s.hygiene > 45 && s.fullness > 35 && s.hydration > 35) {
      state.sick = false;
      recovered = true;
    }
    if (state.sick) s.health = Math.min(s.health, 100);
    if (sleeping && s.energy >= 98) {
      s.energy = 100;
    }
    return { dt: dt, becameSick: becameSick, recovered: recovered, bad: bad, badReasons: badReasons };
  }

  // Once a day, generally in the morning: the pet poops and leaves an icon for the owner to scoop.
  function maybePoop(state, now) {
    now = now || Date.now();
    if (!state || state.sleeping) return false;
    if (state.poop && state.poop.has) return false;
    const h = new Date(now).getHours();
    if (h < CARE.POOP_MORNING_START || h >= CARE.POOP_MORNING_END) return false;
    const last = Number(state.lastPoopAt) || 0;
    if (last && dayKey(last) === dayKey(now)) return false;
    if (last && now - last < CARE.POOP_MIN_INTERVAL_HOURS * 3600000) return false;
    state.poop = { has: true, at: now };
    state.lastPoopAt = now;
    return true;
  }

  function cleanPoop(state, now) {
    now = now || Date.now();
    if (!state || !state.poop || !state.poop.has) {
      return { ok: false, say: '现在没有便便要铲～' };
    }
    const hours = hoursSince(state.poop.at || now, now);
    state.poop = { has: false, at: 0 };
    state.lastScoopAt = now;
    state.stats.hygiene = clamp((state.stats.hygiene || 0) + 2, 0, 100);
    state.stats.mood = clamp((state.stats.mood || 0) + 3, 0, 100);
    state.stats.attachment = clamp((state.stats.attachment || 0) + 1, 0, 100);
    return { ok: true, say: '便便铲干净啦，舒服多了！', hours: hours };
  }

  // Time-of-day care reminders. Pure and synchronous: updates reminder timestamps, returns due items.
  function careReminders(state, now, env) {
    now = now || Date.now();
    env = env || {};
    const out = [];
    if (!state || state.sleeping || env.locked) return out;
    const R = state.reminders || (state.reminders = {});
    if (!R.mealSlots || typeof R.mealSlots !== 'object') R.mealSlots = {};
    const cs = careStatus(state, now);
    const d = new Date(now);
    const hh = d.getHours(),
      mm = d.getMinutes();
    const mins = hh * 60 + mm;
    const today = dayKey(now);
    for (const k of Object.keys(R.mealSlots)) if (k.indexOf(today + ':') !== 0) delete R.mealSlots[k];
    const timeTxt = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    // 11:50 lunch / 17:50 dinner
    for (const slot of CARE.MEAL_TIMES) {
      const start = slot.hour * 60 + slot.minute;
      if (mins < start || mins > start + CARE.MEAL_SLOT_WINDOW_MIN) continue;
      const key = today + ':' + slot.slot;
      if (R.mealSlots[key]) continue;
      if (cs.hoursSinceMeal < 2) {
        R.mealSlots[key] = 'fed';
        continue;
      }
      R.mealSlots[key] = now;
      R.lastMealAskAt = now;
      const say =
        slot.slot === 'lunch'
          ? '到午饭时间啦～主人快去吃饭，我也饿啦！'
          : '到晚饭时间啦～主人辛苦一天了，我们一起吃饭吧！';
      out.push({
        type: 'mealSlot',
        slot: slot.slot,
        label: slot.label,
        emote: '🍚',
        say: say,
        llm:
          '现在是' +
          slot.label +
          '时间（' +
          timeTxt +
          '），你有点饿了，主动想吃' +
          slot.label +
          '，也想提醒主人按时吃饭。请用 plan_actions 安排一个讨食/期待的动作，并用 say 说一句自然简短的话（别太长、别唠叨）。'
      });
    }
    // general 6-hour daytime meal gap
    if (
      hh >= 7 &&
      hh < 22 &&
      cs.hoursSinceMeal >= CARE.MEAL_GAP_HOURS &&
      now - (R.lastMealAskAt || 0) >= CARE.MEAL_REMIND_COOLDOWN_MIN * 60000
    ) {
      R.lastMealAskAt = now;
      out.push({
        type: 'mealGap',
        emote: '🍖',
        say: '肚子咕咕叫了…主人，我们该吃饭啦～',
        llm:
          '距离上次吃饭已经约 ' +
          Math.round(cs.hoursSinceMeal) +
          ' 小时，你饿了。请用 plan_actions 安排讨食动作，并用 say 说一句提醒主人吃饭的话。'
      });
    }
    // water: thirsty after ~2 hours, also remind the owner to drink
    if (
      env.ownerBreaks !== false &&
      cs.hoursSinceDrink >= CARE.THIRST_HOURS &&
      now - (R.lastDrinkAskAt || 0) >= CARE.DRINK_REMIND_COOLDOWN_MIN * 60000
    ) {
      R.lastDrinkAskAt = now;
      out.push({
        type: 'drink',
        emote: '💧',
        say: '渴啦～主人也喝口水吧，别光顾着忙～',
        llm:
          '距离上次喝水已经约 ' +
          Math.round(cs.hoursSinceDrink * 10) / 10 +
          ' 小时，你渴了。请用 plan_actions 安排一个动作，并用 say 说一句想喝水、同时提醒主人也喝口水的话（简短）。'
      });
    }
    // sleepy after a few hours awake: also tell the owner to rest
    if (
      cs.awakeHours >= CARE.TIRED_AWAKE_HOURS &&
      now - (R.lastTiredAskAt || 0) >= CARE.TIRED_REMIND_COOLDOWN_MIN * 60000
    ) {
      R.lastTiredAskAt = now;
      out.push({
        type: 'tired',
        emote: '💤',
        say: '哈啊…好困…主人也休息一下吧～',
        llm:
          '你已经连续醒着约 ' +
          Math.round(cs.awakeHours * 10) / 10 +
          ' 小时，开始犯困了。请用 plan_actions 安排一个困倦的动作（打哈欠/趴下/伸懒腰），并用 say 说一句劝主人也休息一下的话（简短）。'
      });
    }
    // late night after 23:00 while the owner is still working: gentle, infrequent reminder
    const isNight = hh >= CARE.NIGHT_START_HOUR || hh < CARE.NIGHT_END_HOUR;
    if (
      isNight &&
      env.ownerActive !== false &&
      now - (R.lastNightAskAt || 0) >= CARE.NIGHT_REMIND_COOLDOWN_MIN * 60000
    ) {
      R.lastNightAskAt = now;
      out.push({
        type: 'night',
        emote: '🌙',
        say: '已经这么晚啦…主人早点休息吧，我也困了…',
        llm:
          '现在是深夜 ' +
          timeTxt +
          '，主人还在电脑前工作。你已经很困了，请用 plan_actions 安排一个困倦的动作。请用 say 说一句劝主人早点休息的话，简短温柔，不要唠叨。'
      });
    }
    // sedentary: continuous computer use >= 30 min, at most once per hour
    const activeSince = env.ownerActiveSince !== undefined ? env.ownerActiveSince : R.ownerActiveSince || 0;
    if (
      env.ownerBreaks !== false &&
      env.ownerActive &&
      activeSince &&
      now - activeSince >= CARE.SEDENTARY_ACTIVE_MIN * 60000 &&
      now - (R.lastSedentaryAt || 0) >= CARE.SEDENTARY_REMIND_COOLDOWN_MIN * 60000
    ) {
      R.lastSedentaryAt = now;
      const minsActive = Math.round((now - activeSince) / 60000);
      out.push({
        type: 'sedentary',
        emote: '🧍',
        say: '主人坐了好久啦，起来活动一下吧～',
        llm:
          '主人已经连续使用电脑约 ' +
          minsActive +
          ' 分钟，久坐了。请用 plan_actions 安排一个活动/关心类动作，并用 say 提醒主人起来活动一下（简短，不要唠叨）。'
      });
    }
    return out;
  }

  function applyAction(state, id, now, opts) {
    now = now || Date.now();
    opts = opts || {};
    const a = ACTIONS[id];
    if (!a) return { ok: false, action: 'refuse', dur: 2000, refused: true, say: '？' };
    if (speciesCommand(state.pet.breed, id) !== id) return { ok: false, refused: true, say: '换个动作吧～' };
    if (opts.autonomy && !planAllowed(state, id, now))
      return { ok: false, refused: true, say: '再陪你一会儿。' };
    if (id === 'wake') {
      if (!state.sleeping) {
        if (!opts.silent)
          return {
            ok: false,
            action: getBreedBehavior(state.pet.breed).voice,
            dur: 1800,
            refused: true,
            say: '我醒着呢～'
          };
      }
      const wasSleeping = state.sleeping;
      if (wasSleeping) {
        (state.life.lastCare ||= {}).wake = now;
        mind.wake(state, now, opts);
      }
      state.sleeping = false;
      state.sleepSince = 0;
      state.sleepStyle=null;
      state.sleepToy='none';
      state.blanket = false;
      state.awakeSince = now;
      const hour = new Date(now).getHours();
      state.interruptedNight = !!(wasSleeping && !opts.natural && (hour >= 23 || hour < 6));
      if (!opts.natural) noteInteraction(state, now);
      state.activity = 'wake';
      state.activityUntil = now + a.dur;
      if (wasSleeping) {
        const eff = { mood: opts.natural ? 0 : a.effects.mood || 0 };
        for (const k in eff) state.stats[k] = clamp((state.stats[k] || 0) + eff[k], 0, 100);
        pushRecent(state, 'wake');
        pushEvent(state, (state.pet.name || '它') + (opts.natural ? '睡饱醒来了' : '被叫醒了'), now);
      }
      return { ok: true, action: 'wake', dur: a.dur };
    }
    if (state.sleeping) {
      if (!opts.silent)
        return { ok: false, action: 'sleep', dur: 2200, refused: true, say: '呼…呼…（睡得好香，叫不醒）' };
      return { ok: false, refused: true };
    }
    if (a.cond && !a.cond(state)) {
      state.stats.mood = clamp(state.stats.mood - 2);
      pushRecent(state, 'refuse');
      pushEvent(state, (state.pet.name || '它') + '拒绝了：' + (a.label || id), now);
      return {
        ok: false,
        action: 'refuse',
        dur: 2400,
        refused: true,
        say: a.failSay || '才不要呢～',
        rejectedAction: id
      };
    }

    mind.exert(state, id, now);
    if (a.effects && !opts.plan) {
      for (const k in a.effects) {
        // boredom positive effect means MORE bored; negative means less bored. Direct add works for all.
        state.stats[k] = clamp((state.stats[k] || 0) + a.effects[k], 0, 100);
      }
      if (Object.hasOwn(careTimers, id)) {
        const key = careTimers[id];
        state[key] = now;
        state.restMs[key] = 0;
      }
    }
    if (id === 'sleep') {
      state.afterNap = 0;
      state.awakeUntil = 0;
      state.interruptedNight = false;
      (state.life.lastCare ||= {}).sleep = now;
      state.sleepSince = now;
      state.sleepStyle = sleepStyles.includes(opts.sleepStyle) && supports(state.pet.breed,opts.sleepStyle) ? opts.sleepStyle : null;
      state.blanket = false;
      state.sleeping = true;
      state.sleepPats = { count: 0, firstAt: 0, lastAt: 0 };
      state.activity = 'sleep';
      state.activityUntil = now + 8 * 3600 * 1000;
    } else {
      state.sleeping = false;
      state.sleepPats = { count: 0, firstAt: 0, lastAt: 0 };
      state.activity = id;
      state.activityUntil = now + (opts.plan && opts.planSec ? opts.planSec * 1000 : a.dur);
    }
    if (opts.autonomy && state.pet.personality === 'tsundere' && (id === 'rub' || id === 'come'))
      state.approachedUntil = now + 16500;
    if (!opts.autonomy) {
      noteInteraction(state, now);
      recordCare(state, id, now);
      state.totalInteractions = (state.totalInteractions || 0) + 1;
      if (id === 'come' || id === 'pet' || id === 'play')
        state.stats.attachment = clamp(state.stats.attachment + 1);
    }
    const last = state.recentActions?.at(-1);
    if (opts.autonomy && ((last === 'slow_blink' && id === 'nuzzle') ||
        (last === 'welcome_wag' && id === 'flex_paw'))) state.ritualDay = dayKey(now);
    if (id==='sulk'||id==='shy') state.feeling={mood:id,at:now,until:now+(id==='sulk'?52000:29000)};
    if (personalActions.has(id))state.lastPersonalMove=now;
    if (activeGames.includes(id)) state.lastGame=now;
    if (!opts.autonomy && ['pom','duck','tease','play','bat_ball'].includes(id)) state.missedBox=0;
    if (id==='hide_box') {
      state.lastBox=now;
      state.missedBox=opts.autonomy?Math.min(2,(state.missedBox||0)+1):0;
    }
    if (tricks.includes(id)) state.lastTrick = now;
    if (affection.has(id)) state.lastAffection = now;
    if (id === 'invite'||id==='bring_gift') {
      state.lastInvite = now;
      if (state.intent?.type !== 'invite_play' || state.intent.until <= now)
        mind.intent(state, now, 'invite_play', { duration: 35 });
      if (state.intent?.type === 'invite_play') state.intent.presented = true;
    }
    state.lastActionAt = now;
    pushRecent(state, id);
    if (a.event) pushEvent(state, (state.pet.name || '它') + a.event, now);
    return { ok: true, action: id, dur: a.dur, importance: a.importance || 1, name: a.name || id };
  }

  const PAT_NEED = 3;
  const PAT_WINDOW_MS = 4000;

  function registerPat(state, now) {
    now = now || Date.now();
    if (!state.sleeping) return null;
    const p = state.sleepPats || { count: 0, firstAt: 0, lastAt: 0 };
    if (now - p.firstAt > PAT_WINDOW_MS) {
      p.count = 0;
      p.firstAt = now;
    }
    if (!p.firstAt) p.firstAt = now;
    p.count += 1;
    p.lastAt = now;
    if (p.count >= PAT_NEED) {
      state.sleepPats = { count: 0, firstAt: 0, lastAt: 0 };
      const res = applyAction(state, 'wake', now, { silent: true, pat: true });
      pushEvent(state, (state.pet.name || '它') + '被主人拍醒了', now);
      return {
        woke: true,
        count: p.count,
        needMore: 0,
        say: '唔…被拍醒啦…',
        action: 'wake',
        dur: res.dur || 2600
      };
    }
    state.sleepPats = p;
    const need = PAT_NEED - p.count;
    let say = '唔…';
    if (p.count === 1) say = '唔…（翻了个身）';
    else if (p.count === 2) say = '唔…唔…（动了动耳朵）';
    return { woke: false, count: p.count, needMore: need, say: say, action: 'pat', dur: 1400 };
  }

  function chooseBeatAction(state, rng) {
    rng = rng || Math.random;
    if (!state || state.sleeping) return null;
    const s = state.stats;
    const P = personalityOf(state);
    const bias = P.beatBias || {};
    const pool = [];
    const add = function (id, w) {
      if (id === 'meow') id = getBreedBehavior(state.pet.breed).voice;
      if (id === 'knead' && getBreedBehavior(state.pet.breed).species === 'dog') id = 'play_bow';
      const a = ACTIONS[id];
      if (!a || !(w > 0) || !planAllowed(state, id)) return;
      if (a.cond && !a.cond(state)) return;
      pool.push([id, w * (bias[id] || 1)]);
    };
    const lv = needLevels(state);
    if (state.sick) {
      add('lie', 4);
      add('daze', 4);
      add('yawn', 2);
      add('groom', 1);
      add('sneeze', 1.5);
    } else if (s.energy < 30) {
      add('lie', 4);
      add('yawn', 4);
      add('daze', 3);
      add('stretch', 2);
      add('look', 1);
    } else if (lv.hunger || lv.thirst) {
      add('meow', 3.5);
      add('rub', 3);
      add('come', 2);
      add('pounce', 0.8);
      add('look', 1);
      add('daze', 1);
      add('sniff', 1);
      add('groom', 0.5);
    } else if (s.boredom > 72) {
      add('tailplay', 2);
      add('hop', 2);
      add('wander', 2);
      add('giggle', 2);
      add('flex_paw', 2);
      add('pounce', 1.5);
      add('roll', 1.2);
      add('look', 2);
      add('meow', 1);
    } else if (s.mood > 82) {
      add('giggle', 3);
      add('flex_paw', 2);
      add('hop', 2);
      add('knead', 1.5);
      add('roll', 1.2);
      add('look', 2);
      add('wander', 2);
      add('groom', 1);
      add('yawn', 1);
      add('daze', 1);
      add('rub', 1);
    } else {
      add('look', 3);
      add('groom', 3);
      add('daze', 3);
      add('flex_paw', 2);
      add('giggle', 2);
      add('stretch', 2);
      add('yawn', 2);
      add('sit', 2);
      add('lie', 2);
      add('hop', 1);
      add('wander', 2);
      add('meow', 1);
      add('tailplay', 1);
      add('sniff', 1.2);
      add('knead', 1.2);
    }
    addGestures(state, add);
    if (!pool.length) return 'daze';
    return weightedPick(pool, rng);
  }

  function weightedPick(pool, rng) {
    let total = 0;
    for (const p of pool) total += p[1];
    let r = (rng || Math.random)() * total;
    for (const p of pool) {
      r -= p[1];
      if (r <= 0) return p[0];
    }
    return pool.length ? pool[0][0] : 'daze';
  }

  function pettingLine(P, count, tol, isPat) {
    if (P.id === 'tsundere') {
      if (count <= 1) return isPat ? '…干嘛拍我。' : '哼…就一下哦。';
      if (count <= 2) return '…还行吧，别多想。';
      if (count < tol) return '唔…手拿开啦…';
      return '…再摸一下我就走开！';
    }
    if (P.id === 'clingy') {
      if (count <= 1) return isPat ? '嗯？主人～' : '呼噜呼噜～好舒服';
      if (count <= 4) return '再多摸一会儿嘛～';
      return count % 2 ? '呼噜噜……我就靠在你手边。' : '这边也蹭一蹭～';
    }
    if (P.id === 'lazy') {
      if (count <= 1) return '唔…';
      if (count <= 3) return '好舒服…眼皮好重…';
      if (count < tol) return '……（半睡半醒）';
      return '唔…让我再趴会儿…';
    }
    if (P.id === 'glutton') {
      if (count <= 1) return '嘿嘿，有吃的吗？';
      if (count <= 3) return '呼噜呼噜～摸完给点零食呗';
      if (count < tol) return '唔…肚子饿了，先摸到这里？';
      return '再摸下去我要去翻零食柜啦！';
    }
    if (count <= 1) return '嘿嘿～';
    if (count <= 3) return '抓到你的手啦！';
    if (count < tol) return '再摸我要反击咯～';
    return '哦？还摸？';
  }

  function nextPetting(state, isPat, now) {
    now = now || Date.now();
    const P = personalityOf(state);
    let st = state.petStreak || { count: 0, lastAt: 0 };
    if (now - st.lastAt > PET_STREAK_RESET_MS) st.count = 0;
    st.count += 1;
    st.lastAt = now;
    state.petStreak = st;
    if (getBreed(state.pet.breed).species === 'dog') {
      const delight = clamp((st.count - 1) / 6, 0, 1);
      const lines =
        P.id === 'goofy'
          ? ['嗷呜！再来！', '你看，耳朵也跟着动啦！', '尾巴要摇成风车啦！']
          : ['就这样，好舒服～', '再靠你近一点！', '还想把这边也给你摸！'];
      return {
        over: false,
        count: st.count,
        tolerance: null,
        say: lines[Math.min(2, Math.floor(st.count / 3))],
        gainScale: P.petGain * (1 + 0.75 * delight),
        delight,
        personality: P.id
      };
    }
    if (P.id === 'clingy') {
      const delight = clamp((st.count - 1) / 5, 0, 1);
      return {
        over: false,
        count: st.count,
        tolerance: null,
        say: pettingLine(P, st.count, null, isPat),
        gainScale: P.petGain * (1 + 0.24 * delight),
        delight,
        personality: P.id
      };
    }
    const tol = P.petTolerance || 8;
    if (st.count > tol) {
      const line = P.overSay[(st.count + (isPat ? 1 : 0)) % P.overSay.length];
      return {
        over: true,
        count: st.count,
        tolerance: tol,
        action: P.overAction || 'refuse',
        say: line,
        personality: P.id
      };
    }
    return {
      over: false,
      count: st.count,
      tolerance: tol,
      say: pettingLine(P, st.count, tol, isPat),
      gainScale: Math.max(0.25, 1 - st.count * 0.09) * (P.petGain || 1),
      personality: P.id
    };
  }

  function needLevels(state, now) {
    now = now || Date.now();
    const s = state.stats;
    const cs = careStatus(state, now);
    const hungerByTime =
      cs.hoursSinceMeal >= CARE.HUNGER_URGENT_HOURS ? 2 : cs.hoursSinceMeal >= CARE.MEAL_GAP_HOURS ? 1 : 0;
    const thirstByTime =
      cs.hoursSinceDrink >= CARE.THIRST_URGENT_HOURS ? 2 : cs.hoursSinceDrink >= CARE.THIRST_HOURS ? 1 : 0;
    const hunger = Math.max(s.fullness < 20 ? 2 : s.fullness < 38 ? 1 : 0, hungerByTime);
    const thirst = Math.max(s.hydration < 20 ? 2 : s.hydration < 38 ? 1 : 0, thirstByTime);
    return { hunger: hunger, thirst: thirst };
  }

  function needSpeech(state, now) {
    now = now || Date.now();
    // Stat-driven reflex only; timed care reminders (water/meal) live in careReminders with their own cooldown.
    const st = state.stats;
    const lv = {
      hunger: st.fullness < 20 ? 2 : st.fullness < 38 ? 1 : 0,
      thirst: st.hydration < 20 ? 2 : st.hydration < 38 ? 1 : 0
    };
    if (!lv.hunger && !lv.thirst) return null;
    if (state.sleeping) return null;
    const P = personalityOf(state);
    let type = null,
      hot = false;
    if (lv.hunger >= 2 && (lv.thirst < 2 || st.fullness <= st.hydration)) {
      type = 'hungry';
      hot = true;
    } else if (lv.thirst >= 2) {
      type = 'thirsty';
      hot = true;
    } else if (lv.thirst) {
      type = 'thirsty';
    } else {
      type = 'hungry';
    }
    const cd = hot ? 95000 : NEED_SPEAK_COOLDOWN_MS;
    if (now - (state.needSpeakAt || 0) < cd) return null;
    state.needSpeakAt = now;
    let say;
    if (type === 'hungry') {
      const base = hot ? '快饿扁了…' : '肚子咕咕叫…';
      if (P.id === 'clingy') say = '主人～' + base + '想吃东西…';
      else if (P.id === 'tsundere')
        say = hot ? '…才不是饿了呢！只是肚子在叫！' : '哼…我才没有饿…（肚子咕咕叫）';
      else if (P.id === 'lively') say = hot ? '好饿好饿好饿！开饭开饭！' : '肚子叫啦，想吃东西！';
      else if (P.id === 'lazy') say = hot ? '唔…饿得不想动了…' : '唔…有点饿…';
      else say = hot ? '再不喂我就要饿扁啦！' : '肚子咕咕叫…有没有吃的呀～';
    } else {
      // The owner's water break has its own clock and opt-out. A thirsty
      // companion asks for its own bowl without sending a second reminder.
      const base = hot ? '好渴呀…' : '有点渴…';
      if (P.id === 'clingy') say = '主人～' + base + '帮我添点水吧～';
      else if (P.id === 'tsundere')
        say = hot ? '…水…快给我水啦！' : '哼，才没有渴……顺便给我添点水吧。';
      else if (P.id === 'lively') say = hot ? '渴渴渴！我要喝水！' : '玩了好久，我想喝水啦～';
      else if (P.id === 'lazy') say = hot ? '…渴…水碗能近一点吗…' : '唔…想喝水…';
      else say = hot ? '我的水碗空啦！' : '好渴呀…想喝水～';
    }
    return { type: type, urgent: hot, say: say };
  }

  function chooseLocalAction(state, now, rng) {
    now = now || Date.now();
    rng = rng || Math.random;
    if (state.sleeping) return null;
    const s = state.stats;
    const P = personalityOf(state);
    const bias = P.beatBias || {};
    const pool = [];
    const add = function (id, w) {
      if (!(w > 0)) return;
      if (id === 'meow') id = getBreedBehavior(state.pet.breed).voice;
      if (id === 'knead' && getBreedBehavior(state.pet.breed).species === 'dog') id = 'play_bow';
      const a = ACTIONS[id];
      if (!a || !planAllowed(state, id, now)) return;
      if (a.cond && !a.cond(state)) return;
      pool.push([id, w * (bias[id] || 1)]);
    };
    if (shouldSleep(state, now)) return 'sleep';
    if (state.sick) {
      add('lie', 3);
      add('daze', 3);
      add('meow', 1);
      add('groom', 1);
      add('look', 1);
    } else if (s.energy < 30) {
      add('lie', 3);
      add('yawn', 3);
      add('daze', 2);
      add('look', 1);
      if (!protectedAwake(state, now)) add('sleep', s.energy < 22 ? 3 : 0.5);
    } else if (s.fullness < 38 || s.hydration < 38) {
      add('meow', 3);
      add('rub', 3);
      add('come', 2);
      add('look', 1);
    } else if (s.hygiene < 34) {
      add('groom', 3);
      add('bathe', 1);
      add('meow', 1);
    } else if (s.boredom > 72) {
      addGestures(state, add);
      add('tailplay', 2);
      add('hop', 2);
      add('wander', 2);
      add('come', 2);
      add('meow', 2);
      add('pounce', 2);
      add('play', 1);
      add('groom', 1);
    } else {
      add('daze', 3);
      add('look', 3);
      add('sit', 2);
      add('lie', 2);
      add('groom', 2);
      add('stretch', 2);
      add('wander', 2);
      add('tailplay', 1);
      add('hop', 1);
      add('meow', 1);
      add('yawn', 1);
      add('come', 1);
      add('sniff', 1);
      add('knead', 1);
      add('stand', 1);
      addGestures(state, add);
    }
    const last = (state.recentActions || []).slice(-2);
    let filtered = pool.filter(function (p) {
      return last.indexOf(p[0]) === -1;
    });
    if (!filtered.length) filtered = pool;
    return weightedPick(filtered, rng);
  }

  function statusWord(v, type) {
    if (type === 'boredom') {
      if (v < 20) return '不无聊';
      if (v < 50) return '有点无聊';
      if (v < 78) return '挺无聊的';
      return '非常无聊';
    }
    if (v < 15) return '很低';
    if (v < 35) return '偏低';
    if (v < 65) return '一般';
    if (v < 85) return '不错';
    return '很好';
  }

  function seasonOf(month) {
    if (month >= 3 && month <= 5) return '春天';
    if (month >= 6 && month <= 8) return '夏天';
    if (month >= 9 && month <= 11) return '秋天';
    return '冬天';
  }

  function feelingsOf(state, now) {
    now = now || Date.now();
    const s = state.stats;
    const cs = careStatus(state, now);
    const f = [];
    if (state.sleeping) f.push('正在睡觉');
    if (state.sick) f.push('生病了，身体不舒服');
    if (cs.starveOverdue) f.push('已经三天多没吃饭了，饿得发慌、身体不舒服');
    else if (cs.hoursSinceMeal >= CARE.MEAL_GAP_HOURS) f.push('到了该吃饭的时间，肚子饿');
    else if (s.fullness < 20) f.push('肚子饿得咕咕叫');
    else if (s.fullness < 42) f.push('有点饿');
    else if (s.fullness > 90) f.push('吃得很饱');
    if (cs.hoursSinceDrink >= CARE.THIRST_HOURS) f.push('两小时多没喝水了，口渴');
    else if (s.hydration < 20) f.push('很渴');
    else if (s.hydration < 42) f.push('有点渴');
    if (cs.poop.overdue) f.push('便便超过一天没铲，身上不舒服');
    else if (cs.poop.has) f.push('拉完便便还没铲，有点在意');
    if (cs.bathOverdue) f.push('一个多星期没洗澡了，身上脏脏的');
    else if (s.hygiene < 45) f.push('有点脏，想舔毛');
    if (cs.awakeHours >= CARE.TIRED_AWAKE_HOURS) f.push('醒了好几个小时，有点犯困');
    if (s.energy < 20) f.push('困得睁不开眼');
    else if (s.energy < 42) f.push('有点犯困、没力气');
    else if (s.energy > 88) f.push('精力充沛');
    if (s.health < 35) f.push('身体很虚弱');
    if (s.boredom > 82) f.push('无聊得发慌，想找事做');
    else if (s.boredom > 62) f.push('有点无聊');
    if (s.mood > 82) f.push('心情很好');
    else if (s.mood < 32) f.push('情绪低落');
    if (s.attachment > 75) f.push('非常粘人');
    if (state.justWoke) f.push('刚睡醒还迷迷糊糊');
    return f.length ? f.join('；') : '感觉普普通通';
  }

  function describeState(state, now, env) {
    now = now || Date.now();
    const s = state.stats;
    const d = new Date(now);
    const hh = d.getHours();
    let daypart = '深夜';
    if (hh >= 5 && hh < 8) daypart = '清晨';
    else if (hh >= 8 && hh < 12) daypart = '上午';
    else if (hh >= 12 && hh < 14) daypart = '中午';
    else if (hh >= 14 && hh < 18) daypart = '下午';
    else if (hh >= 18 && hh < 22) daypart = '傍晚';
    const wd = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
    const name = state.pet.name || NAMES[state.pet.breed];
    const breed = getBreed(state.pet.breed);
    const lines = [];
    if(state.ownerFeeling?.until>now)lines.push('刚才主人的感受（仅是短期线索）：'+state.ownerFeeling.kind);
    lines.push(
      '时间：' +
        (d.getMonth() + 1) +
        '月' +
        d.getDate() +
        '日 星期' +
        wd +
        ' ' +
        daypart +
        ' ' +
        hh +
        '点，' +
        seasonOf(d.getMonth() + 1) +
        '，' +
        (hh >= 6 && hh < 19 ? '天亮的' : '天黑的')
    );
    const life = lifeSummary(state, now);
    if (state.pet.personality === 'tsundere')
      lines.push('触摸偏好：偶尔接受轻摸头，靠近后被摸会躲开，讨厌碰尾巴、肚皮和爪子，自己主动递爪时例外。');
    else if (state.pet.personality === 'clingy') lines.push('触摸偏好：喜欢亲近和顺毛，开心时尾巴会翘起来。');
    else if (getBreed(state.pet.breed).species === 'dog')
      lines.push('触摸偏好：全身都乐意被轻摸，连续抚摸会更兴奋。');
    lines.push(
      '陪伴：认识第' +
        life.days +
        '天，' +
        life.stage +
        '，见面' +
        life.visits +
        '天，' +
        life.trust +
        (life.part ? '，常被摸' + life.part : '') +
        '。' +
        (life.journal.length
          ? '共同回忆：' +
            life.journal
              .slice(-4)
              .map((e) => e.text)
              .join('；')
          : '')
    );
    lines.push(
      '宠物：' +
        name +
        '（' +
        breed.name +
        '，' +
        (breed.species === 'cat' ? '猫' : '狗') +
        '，性格：' +
        personalityOf(state).name +
        '——' +
        personalityOf(state).desc +
        '）'
    );
    lines.push(
      '状态：' + (state.sleeping ? '正在睡觉' : '醒着') + (state.sick ? '，生病了不舒服' : '，没生病')
    );
    if (state.behavior && state.behavior.actionId) {
      const bh = state.behavior;
      const elapsed = Math.max(0, Math.round((now - (bh.startedAt || now)) / 1000));
      const left = bh.endsAt ? Math.max(0, Math.round((bh.endsAt - now) / 1000)) : 0;
      lines.push(
        '当前动作：' +
          ((ACTIONS[bh.actionId] && (ACTIONS[bh.actionId].name || ACTIONS[bh.actionId].label)) ||
            bh.actionId) +
          '（' +
          bh.actionId +
          '，' +
          (bh.mode === 'hold' ? '保持' : bh.mode === 'loop' ? '循环' : '一次性') +
          '），已持续 ' +
          elapsed +
          ' 秒' +
          (left ? '，预计还剩约 ' + left + ' 秒' : '')
      );
    }
    lines.push('身体感受：' + feelingsOf(state, now));
    const cs = careStatus(state, now);
    const fmtH = function (h) {
      if (h < 1) return Math.round(h * 60) + ' 分钟';
      return Math.round(h * 10) / 10 + ' 小时';
    };
    lines.push(
      '照顾：便便' +
        (cs.poop.has
          ? '还没铲（已 ' + fmtH(cs.poop.hours) + (cs.poop.overdue ? '，超过 24 小时正在损害健康' : '') + '）'
          : '已经清理干净') +
        '；距上次吃饭 ' +
        fmtH(cs.hoursSinceMeal) +
        '（白天约 6 小时一顿，11:50 午饭 / 17:50 晚饭会主动想吃，超过 3 天不吃会损害健康）' +
        '；距上次喝水 ' +
        fmtH(cs.hoursSinceDrink) +
        '（约 2 小时会渴）' +
        '；距上次洗澡 ' +
        Math.round((cs.hoursSinceBathe / 24) * 10) / 10 +
        ' 天（约一周洗一次）' +
        '；已连续清醒 ' +
        fmtH(cs.awakeHours) +
        '（3~4 小时会犯困）'
    );
    const nl = needLevels(state, now);
    if (nl.hunger >= 2) lines.push('需求：非常饿，很想吃东西，会主动讨食');
    else if (nl.hunger === 1) lines.push('需求：有点饿，会开始惦记吃的');
    if (nl.thirst >= 2) lines.push('需求：非常渴，很想喝水，会主动讨水');
    else if (nl.thirst === 1) lines.push('需求：有点渴');
    const ps = state.petStreak;
    if (ps && ps.count && now - ps.lastAt < PET_STREAK_RESET_MS) {
      const P = personalityOf(state);
      if (getBreed(state.pet.breed).species === 'dog')
        lines.push('刚刚被连续摸/拍了 ' + ps.count + ' 次，越来越开心，尾巴摇得很欢。');
      else if (P.id === 'clingy')
        lines.push('刚刚被摸了 ' + ps.count + ' 次，舒服地靠着主人的手，想继续待在身边。');
      else
        lines.push(
          '刚刚被连续摸/拍了 ' +
            ps.count +
            ' 次（这种性格的耐受大约是 ' +
            P.petTolerance +
            ' 次，' +
            (ps.count > P.petTolerance ? '已经不耐烦了' : '还可以接受') +
            '）'
        );
    }
    lines.push(
      '数值：饱食度 ' +
        Math.round(s.fullness) +
        '；水分 ' +
        Math.round(s.hydration) +
        '；精力 ' +
        Math.round(s.energy) +
        '；清洁 ' +
        Math.round(s.hygiene) +
        '；健康 ' +
        Math.round(s.health) +
        '；心情 ' +
        Math.round(s.mood) +
        '；无聊度 ' +
        Math.round(s.boredom) +
        '（越高越无聊）；亲密度 ' +
        Math.round(s.attachment)
    );
    if (env) {
      if (env.locked) lines.push('主人：电脑已锁屏，主人好像离开了');
      else if (typeof env.idleSec === 'number') {
        const m = Math.floor(env.idleSec / 60);
        if (env.ownerTyping)
          lines.push('主人：正在敲键盘打字（可能正专注输入内容），宠物会好奇地转头看向打字的方向');
        else if (env.idleSec < 20) lines.push('主人：刚刚还在用电脑（在电脑前）');
        else if (m < 10) lines.push('主人：大约 ' + m + ' 分钟没碰键鼠了，可能在旁边或暂时离开');
        else
          lines.push(
            '主人：已经 ' + Math.floor(m / 60) + ' 小时 ' + (m % 60) + ' 分钟没碰电脑了，好像离开了很久'
          );
      }
      if (env.ownerActiveMin >= 15 && env.experience?.remindStand !== false)
        lines.push('主人：已经连续使用电脑约 ' + env.ownerActiveMin + ' 分钟');
      if (env.locked) lines.push('时间提醒：主人已锁屏离开');
      else if (hh >= 23 || hh < 5)
        lines.push('时间提醒：已经过了 23 点，主人还在电脑前（深夜，可以偶尔温柔提醒早点休息，别唠叨）');
      else if (hh >= 11 && hh <= 13)
        lines.push('时间提醒：现在是午饭时间附近（11:50 会想吃午饭并提醒主人吃饭）');
      else if (hh >= 17 && hh <= 19)
        lines.push('时间提醒：现在是晚饭时间附近（17:50 会想吃晚饭并提醒主人吃饭）');
      if (env.onBattery === true) lines.push('电源：用电池供电中');
      else if (env.onBattery === false) lines.push('电源：插着电');
      if (env.online === false) lines.push('网络：离线');
      if (env.weatherText) lines.push(env.weatherText);
      if (env.windowPosText) lines.push('位置：' + env.windowPosText);
      if (env.dragCountToday) lines.push('今天被主人拖动过 ' + env.dragCountToday + ' 次');
      if (env.patsToday) lines.push('今天被拍/摸头 ' + env.patsToday + ' 次');
    }
    const recent = (state.recentEvents || []).slice(-4).map(function (e) {
      return e.text;
    });
    if (recent.length) lines.push('最近发生：' + recent.join('；'));
    const acts = (state.recentActions || []).slice(-4);
    if (acts.length) lines.push('最近动作：' + acts.join('、'));
    return lines.join('\n');
  }

  function sanitizeState(state) {
    const base = createState();
    if (!state || typeof state !== 'object') return base;
    const out = Object.assign({}, base, state, { version: 2, life: state.life });
    out.pet = Object.assign({}, base.pet, state.pet || {});
    if (
      !getBreed(out.pet.breed) ||
      BREEDS.every(function (b) {
        return b.id !== out.pet.breed;
      })
    )
      out.pet.breed = 'siamese';
    mind.character(out,state.character);
    out.outfit=catalog.outfit(out.pet.breed,state.outfit);
    if(!validDay(state.ownerDay?.date))delete out.ownerDay;
    else {
      out.ownerDay={date:state.ownerDay.date,greeted:Number(state.ownerDay.greeted)||0};
      const y=state.ownerDay.year;
      if(Number.isInteger(y)&&calendar.parseBirthday(String(y).padStart(4,'0')+'-'+out.ownerDay.date))out.ownerDay.year=y;
    }
    out.petStreak = { count: 0, lastAt: 0 };
    if (!out.behavior || typeof out.behavior !== 'object') out.behavior = null;
    out.stats = Object.assign({}, base.stats, state.stats || {});
    for (const k in out.stats) out.stats[k] = clamp(Number(out.stats[k]) || 0);
    out.recentActions = Array.isArray(out.recentActions) ? out.recentActions.slice(-10) : [];
    out.recentEvents = Array.isArray(out.recentEvents) ? out.recentEvents.slice(-16) : [];
    out.chatHistory = Array.isArray(out.chatHistory) ? out.chatHistory.slice(-24) : [];
    if (typeof out.sleeping !== 'boolean') out.sleeping = false;
    out.blanket = out.sleeping && state.blanket === true;
    out.sleepStyle = out.sleeping && sleepStyles.includes(state.sleepStyle) && supports(out.pet.breed,state.sleepStyle) ? state.sleepStyle : null;
    for (const stamp of ['lastGame','lastBox']) out[stamp]=clamp(Number(state[stamp])||0,0,Date.now());
    const nowS=Date.now();
    out.feeling=state.feeling && ['shy','sulk'].includes(state.feeling.mood) && state.feeling.until>nowS &&
       state.feeling.at<=nowS && state.feeling.until<=nowS+52000 ?
      {mood:state.feeling.mood,at:Number(state.feeling.at),until:Number(state.feeling.until)}:null;
    out.missedBox=clamp(Number(state.missedBox)||0,0,2);
    out.pendingOffer = out.answeredOffer = null;
    out.lastPersonalMove=clamp(Number(state.lastPersonalMove)||0,0,nowS);
    out.lastTrick = clamp(Number(state.lastTrick?.time ?? state.lastTrick) || 0, 0, nowS);
    out.lastReplyTrick=null;
    const remembered=state.lastReplyTrick || state.lastTrick;
    if(remembered?.id&&Object.hasOwn(ACTIONS,remembered.id)&&Number.isFinite(remembered.time))
      out.lastReplyTrick={id:remembered.id,time:clamp(remembered.time,0,nowS)};
    out.friends={};
    for(const [id,v] of Object.entries(state.friends||{})){
      if(!Object.hasOwn(catalog.byId,id)||!v||id===out.pet.breed)continue;
      out.friends[id]={
        count:clamp(Math.floor(Number(v.count))||0,0,99999),
        at:clamp(Number(v.at)||0,0,nowS),game:['ball','greet','nap','mimic'].includes(v.game)?v.game:'greet'
      };
    }
    if (typeof out.sick !== 'boolean') out.sick = false;
    out.sleepPats = { count: 0, firstAt: 0, lastAt: 0 };
    out.interruptedNight = !!state.interruptedNight;
    out.awakeUntil = clamp(Number(state.awakeUntil) || 0, 0, nowS + rhythmOf(out).wake * 60000);
    out.shyUntil = out.approachedUntil = 0;
    if (!out.poop || typeof out.poop !== 'object') out.poop = { has: false, at: 0 };
    out.poop = { has: !!out.poop.has, at: Number(out.poop.at) || 0 };
    for (const k of ['lastMealAt', 'lastDrinkAt', 'lastBatheAt', 'lastPoopAt', 'awakeSince']) {
      const v = Number(out[k]);
      if (!Number.isFinite(v) || v <= 0) out[k] = k === 'lastPoopAt' ? nowS - 20 * 3600000 : nowS;
      else out[k] = v;
    }
    out.lastScoopAt = Number(out.lastScoopAt) || 0;
    out.greetOnWake = !!out.greetOnWake;
    const rBase = base.reminders;
    const rSrc = state.reminders && typeof state.reminders === 'object' ? state.reminders : {};
    out.reminders = Object.assign({}, rBase, rSrc);
    out.reminders.mealSlots = rSrc.mealSlots && typeof rSrc.mealSlots === 'object' ? rSrc.mealSlots : {};
    for (const k of [
      'lastDrinkAskAt',
      'lastMealAskAt',
      'lastTiredAskAt',
      'lastNightAskAt',
      'lastSedentaryAt',
      'lastUnlockGreetAt',
      'ownerActiveSince'
    ]) {
      out.reminders[k] = Number(out.reminders[k]) || 0;
    }
    out.restMs = {};
    for (const key of Object.values(careTimers))
      out.restMs[key] = clamp(Number(state.restMs?.[key]) || 0, 0, Math.max(0, nowS - out[key]));
    restoreLife(out, nowS, state);
    mind.clean(out, nowS);
    if (state.memory && typeof state.memory === 'object') out.memory = state.memory;
    else delete out.memory;
    return out;
  }

  return {
    mind,
    BLANKETS,
    tuckIn,
    sleepingTouch,
    settlePlan,
    rhythmOf,
    resting,
    restSeconds,
    noteInteraction,
    protectedAwake,
    shouldSleep,
    planAllowed,
    temperamentPrompt,
    pacedSeconds,
    resumeCare,
    careTick,
    GREETING_MS: 6400,
    catalog,monthDay,validDay,specialDay,pendingOccasion,celebrate,personalize,
    PARTS,
    NAMES,
    lifeSummary,
    physique,
    visit,
    recordCare,
    touchResponse,
    friendlyReply,
    BREEDS: BREEDS,
    ACTIONS: ACTIONS,
    isAffection: (id) => affection.has(id),
    INTERACTIVE_LIST: INTERACTIVE_LIST,
    getBreed: getBreed,
    createState: createState,
    sanitizeState: sanitizeState,
    parseCommand: parseCommand,
    sleepStyles, toyActions, signature,
    speciesCommand,
    applyDecay: applyDecay,
    applyAction: applyAction,
    CARE: CARE,
    careStatus: careStatus,
    maybePoop: maybePoop,
    cleanPoop: cleanPoop,
    careReminders: careReminders,
    chooseLocalAction: chooseLocalAction,
    chooseBeatAction: chooseBeatAction,
    registerPat: registerPat,
    PAT_NEED: PAT_NEED,
    PAT_WINDOW_MS: PAT_WINDOW_MS,
    PERSONALITIES: PERSONALITIES,
    DEFAULT_PERSONALITY: DEFAULT_PERSONALITY,
    personalityOf: personalityOf,
    personalityIdForBreed: personalityIdForBreed,
    nextPetting: nextPetting,
    needLevels: needLevels,
    needSpeech: needSpeech,
    PET_STREAK_RESET_MS: PET_STREAK_RESET_MS,
    pushEvent: pushEvent,
    describeState: describeState,
    feelingsOf: feelingsOf,
    seasonOf: seasonOf,
    BREED_BEHAVIOR: BREED_BEHAVIOR,
    TOOLS: TOOLS,
    toolsForBreed: toolsForBreed,
    getTool: getTool,
    toolAllowedForBreed: toolAllowedForBreed,
    getBreedBehavior: getBreedBehavior,
    getBreedPlanActions: getBreedPlanActions,
    getBreedPlanToolActions: getBreedPlanToolActions,
    getBreedToolActions: getBreedToolActions,
    speciesReactionAction: speciesReactionAction,
    describeActionPlan: describeActionPlan,
    applySustainEffects: applySustainEffects,
    arousalScore: arousalScore,
    pickQuietAction: pickQuietAction,
    localPlanSteps: localPlanSteps,
    petText,
    normalizePlanSteps: normalizePlanSteps
  };
});
