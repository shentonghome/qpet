(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./petCore.js'));
  else root.QPetInteraction = factory(root.QPetCore);
})(typeof self !== 'undefined' ? self : this, function (core) {
  'use strict';

  const LOCAL_REPLY = {
    chin_rest: '下巴在这儿歇一会儿。',
    welcome_wag: '你来啦！',
    dance: '跟我一起，一二、一二～',
    stalk: '刚刚跑到哪儿去了？',
    feed: '好香！谢谢主人～',
    water: '咕噜咕噜～解渴啦！',
    play: '耶！陪我玩～',
    bathe: '呜…好吧，冲水别冲脸！',
    heal: '苦…但我会乖乖吃药的。',
    sleep: '晚安…呼呼…',
    wake: '唔…醒啦～',
    pet: '呼噜呼噜～好舒服',
    pat: '唔…',
    come: '来啦来啦！',
    sit: '坐好啦！',
    lie: '趴一会儿～',
    daze: '……（发呆中）',
    meow: '喵～',
    look: '咦？那边是什么？',
    groom: '舔舔毛，整理一下～',
    stretch: '伸个大懒腰～',
    yawn: '哈啊——好困…',
    hop: '蹦！',
    tailplay: '尾巴尾巴别跑！',
    wander: '随便走走～',
    stand: '站好啦！',
    run: '看我跑得快不快！',
    scratch: '这里有点痒～',
    sharpen_claws: '沙沙沙……伸伸爪！',
    invite: '陪我玩一会儿吗？',
    shake: '抖一抖，松快啦！',
    wave: '嗨，主人！',
    wink: '收到暗号啦～',
    blep: '略略略～',
    listen: '嘘，我在听呢。',
    flex_paw: '伸个爪爪～',
    giggle: '嘿嘿…',
    tease: '逗猫棒！我扑！',
    roll: '咕噜咕噜～滚一圈！',
    pounce: '扑！',
    rub: '蹭蹭～最喜欢主人了',
    knead: '踩踩奶…好舒服～',
    sniff: '嗅嗅…什么味道？',
    hiss: '哈——！别惹我！',
    sneeze: '哈啾！',
    refuse: '才不要呢～',
    slow_blink: '（慢慢眨了眨眼）',
    bark: '汪！',
    howl: '嗷呜——',
    dig: '刨刨刨！',
    pant: '哈…哈…',
    play_bow: '来玩呀！',
    head_tilt: '嗯？',
    loaf_paws: '手手揣好了。',
    loaf: '爪爪藏好，变成小面包啦。',
    curl: '蜷起来暖乎乎的…',
    sunbathe: '晒太阳好舒服～',
    growl: '呜噜噜…（低吼）',
    scoop: '便便铲干净啦，舒服多了！'
  };
  function localReplyFor(id) {
    if (core.isAffection(id) || core.ACTIONS[id]?.daily) return '';
    return LOCAL_REPLY[id] || '嗯？';
  }
  function actionName(id) {
    const a = core.ACTIONS[id];
    return (a && (a.name || a.label)) || id;
  }
  const EMOTE_MAP = {
    feed: '🍖',
    water: '💧',
    play: '✨',
    bathe: '🫧',
    heal: '💊',
    sleep: '💤',
    wake: '☀️',
    pet: '❤️',
    pat: '💕',
    come: '🐾',
    lie: '💤',
    daze: '💭',
    meow: '❗',
    yawn: '💤',
    run: '💨',
    scratch: '🐾',
    shake: '💦',
    wave: '👋',
    wink: '😉',
    listen: '🎵',
    stretch: '🌿',
    hop: '✨',
    tailplay: '🌀',
    wander: '🎵',
    flex_paw: '🐾',
    giggle: '😄',
    tease: '✨',
    roll: '🌀',
    pounce: '❗',
    rub: '💕',
    knead: '💕',
    sniff: '❓',
    hiss: '💢',
    sneeze: '💦',
    refuse: '💢',
    come2: '🐾',
    slow_blink: '😌',
    bark: '❗',
    howl: '🎵',
    dig: '🐾',
    pant: '😮‍💨',
    play_bow: '🎾',
    head_tilt: '❓',
    loaf: '🍞',
    curl: '💤',
    sunbathe: '☀️',
    growl: '💢',
    scoop: '✨'
  };
  function emoteFor(id) {
    return EMOTE_MAP[id] || null;
  }
  function describeOwnerEvent(state, id, text, prev, after) {
    const name = state.pet.name || core.NAMES[state.pet.breed];
    const nm = '「' + actionName(id) + '」';
    if (id === 'feed')
      return (
        '主人喂了' +
        name +
        '吃东西（饱食度 ' +
        Math.round(prev.fullness) +
        '→' +
        Math.round(after.fullness) +
        '）'
      );
    if (id === 'water')
      return (
        '主人给' +
        name +
        '喂了水（水分 ' +
        Math.round(prev.hydration) +
        '→' +
        Math.round(after.hydration) +
        '）'
      );
    if (id === 'bathe')
      return (
        '主人给' + name + '洗了澡（清洁 ' + Math.round(prev.hygiene) + '→' + Math.round(after.hygiene) + '）'
      );
    if (id === 'heal')
      return (
        '主人给' + name + '看病喂了药（健康 ' + Math.round(prev.health) + '→' + Math.round(after.health) + '）'
      );
    return '主人点了' + nm + (text ? '（“' + String(text).slice(0, 30) + '”）' : '');
  }

  // A gentle action borrows an existing resting pose. Preserve that pose
  // across repeated pats, including the delay before a new autonomous plan.
  function continueRest(state, next, now) {
    if (state.sleeping || !['pat', 'pet', 'gaze', 'slow_blink', 'heal', 'tease', 'play'].includes(next)) return null;
    const prior = state.behavior;
    if (!prior || prior.endsAt <= now) return null;
    const base = prior.restingOn || prior.actionId;
    if (!core.resting(base) && !['stand', 'sit'].includes(base)) return null;
    if (['play', 'tease'].includes(next) &&
        (!['lie', 'sunbathe'].includes(base) || core.getBreed(state.pet.breed).species === 'dog')) return null;
    return { action: base, seconds: 12, mode: 'hold', resumePose: true };
  }

  // Validate an owner's request before applying a command, spending a toy,
  // counting a successful activity or handing its animation to either host.
  const decline = (state, reply) =>
    ({ ok: false, refused: true, changed: false, action: null, notice: true, reply, state });
  function roomRefusal(state, host, action) {
    if (state.sleeping || !action) return;
    const reason = host.roomBlock?.(action, true);
    if (!reason) return;
    const reply = reason === 'floor' ? '点一下地面，等我下来再玩吧。' : '在这里陪我玩点别的吧。';
    return decline(state, reply);
  }

  // Menu and chat share one short memory of invitations per pet. Keep it
  // outside the save and model context, including when the pet says no.
  const invitations = new WeakMap();
  const games = new Set(['play', 'tease', ...core.toyActions]);
  const tricks = new Set([...games, 'lovie', 'shake_hands', 'flex_paw', 'wave', 'wink', 'blep', 'head_tilt',
    'come', 'run', 'hop', 'roll', 'shake', 'joy_turn', 'stalk', 'play_bow', 'pounce', 'tailplay',
    'meow', 'bark', 'howl', 'talk_back', 'welcome_wag', 'bring_gift', 'pretend', 'sunny_smile',
    'pretty_pose', 'cheek_fluff', 'air_catch', 'paw_mystery']);
  const energetic = new Set([...games, 'run', 'hop', 'roll', 'joy_turn', 'pounce', 'air_catch']);
  const willingness = { clingy: .01, lively: .035, goofy: .005, mischievous: -.02,
    tsundere: -.075, lazy: -.09, glutton: -.045 };
  const asked = (s, kind, now) => s.intent?.type === kind && s.intent.until > now ||
    s.pendingOffer?.kind === kind && s.pendingOffer.at <= now && s.pendingOffer.until >= now;
  function invitationRefusal(s, host, id, now) {
    if (!host.inWorld || !tricks.has(id)) return;
    const rest = '让我先歇歇，待会儿再玩。';
    if (s.sleeping) return decline(s, '嘘，小家伙还在睡呢。');
    if (s.sick || core.ACTIONS[id]?.cond?.(s) === false) return decline(s, rest);
    const active = host.active?.endsAt > now ? host.active :
      s.behavior?.endsAt > now ? { action: s.behavior.actionId, directed: ['ui', 'command'].includes(s.behavior.source) } : null;
    const doing = active?.action;
    // An offered toy or paw is the pet's invitation. The owner is answering.
    if (games.has(id) && (asked(s, 'invite_play', now) || ['invite', 'bring_gift'].includes(doing))) return;
    if (['flex_paw', 'shake_hands'].includes(id) &&
        (asked(s, 'offer_paw', now) || doing === 'flex_paw' && !active.directed)) return;
    const { pet, stats } = s;
    if (host.worldBusy || ['feed', 'water', 'heal', 'bathe', 'groom', 'tidy', 'sharpen_claws', 'dig'].includes(doing))
      return decline(s, '等我忙完这件事，好吗？');
    const sport = energetic.has(id);
    if (s.doze || s.waking?.end > now || stats.energy < (sport ? 30 : 18)) return decline(s, rest);
    if (stats.hydration < 20) return decline(s, '我想先喝口水。');
    if (stats.fullness < (pet.personality === 'glutton' ? 34 : 20)) return decline(s, '肚子咕咕叫啦，先吃点吧。');
    if (stats.mood < 28 || s.feeling?.until > now || s.shyUntil > now || core.mind.senses(s, now).quiet)
      return decline(s, '我想安静地陪你一会儿。');

    const history = (invitations.get(pet) || []).filter(r => now >= r.at && now - r.at < (r.id === 'lovie' ? 90000 : 30000));
    if (id === 'lovie' && (!core.planAllowed(s, id, now) || (s.lovieAsked && now - s.lovieAsked < 90000) ||
        history.some(r => r.id === id))) return decline(s, '等一会儿再叫我吧。');
    const recent = history.filter(r => now - r.at < 30000);
    const same = recent.filter(r => r.id === id);
    if (recent.length >= 4 || same.length >= 2 || same.some(r => r.declined && now - r.at < 12000))
      return decline(s, '等一会儿再叫我吧。');
    const resting = ['lie', 'loaf', 'loaf_paws', 'chin_rest', 'curl', 'sunbathe', 'belly_sun'].includes(doing);
    let chance = .94 + (willingness[pet.personality] || 0) + (stats.mood - 75) * .002 +
      (stats.attachment - 18) * .001 - recent.length * .12 - same.length * .22;
    if (sport) chance += (stats.boredom - 20) * .002;
    if (stats.energy < 45) chance -= sport ? .35 : .17;
    if (resting) chance -= pet.personality === 'lazy' ? .42 : .25;
    if (id === 'lovie') chance = Math.min(chance, core.mind.lovieInterest(s));
    const declined = (host.random || Math.random)() >= Math.max(.06, Math.min(.98, chance));
    invitations.set(pet, [...history, { id, at: now, declined }]);
    if (declined) return decline(s, resting ? '这里好舒服，再赖一会儿。' :
      same.length ? '等一会儿再叫我吧。' : '爪爪想偷个懒。');
  }

  // A compound message such as “我有空了，握手” can end a quiet period
  // while the reader is still parsing the request. Stage those writes until
  // the physical and willingness checks have both succeeded. The pet and
  // memory stay shared, so a turn never clones the conversation history.
  function readCommand(state, text, now, host, read) {
    if (!host.inWorld) return read(state, text, now);
    const draft = Object.create(state);
    if (state.corrections) draft.corrections = { ...state.corrections };
    host.reading = draft;
    return read(draft, text, now);
  }
  function inviteLovie(state,host,now) {
    const decline=reply=>({ok:false,refused:true,action:null,reply,notice:true,state});
    if(state.sleeping)return decline(state.sleepToy==='hug'?'正搂着阿贝贝睡得香呢。':
      state.sleepToy==='beside'?'阿贝贝就在旁边，轻一点哦。':'已经睡着啦，让它好好休息吧。');
    if(!core.planAllowed(state,'lovie',now))return decline('这会儿想歇一歇。');
    if(state.lovieAsked && now-state.lovieAsked<90000)return decline('等我想玩了，自己去拿呀。');
    state.lovieAsked=now;
    if(!host.inWorld && Math.random()>=core.mind.lovieInterest(state)){
      host.broadcastState();
      return decline('等我想玩了，自己去拿呀。');
    }
    const result=core.applyAction(state,'lovie',now,{autonomy:true});
    if(!result.ok)return decline('这会儿想歇一歇。');
    host.playImmediate({actionId:'lovie',dur:result.dur,source:'command'},{preApplied:true});
    host.broadcastState();
    return {...result,reply:'',state};
  }

  // The host owns scheduling, storage and presentation. These transitions and
  // their timestamps must stay the same on a phone and on a desktop.
  function interact(state, id, part, host, now = Date.now()) {
    const { active, bumpCounter, memAdd, playImmediate, emitAction, beginSleepTimeline,
      broadcastState, interruptBackground } = host;
    if (typeof id !== 'string' || core.INTERACTIVE_LIST.indexOf(id) === -1) return { ok: false, state: state };
    id = core.speciesCommand(state.pet.breed, id);
    const blocked = roomRefusal(state, host, id);
    if (blocked) return blocked;
    if (!(id === 'hide_box' && part === 'found')) {
      const refused = invitationRefusal(state, host, id, now);
      if (refused) return refused;
    }
    host.beginInteraction?.();
    if(id==='lovie')return inviteLovie(state,host,now);
    const sleepStyle=core.sleepStyles.includes(id)?id:null;
    if (sleepStyle) id='sleep';
    if (id === 'blanket' || id === 'uncover') {
      const r = core.tuckIn(state, now, id !== 'uncover' && (part === 'cover' || !state.blanket));
      if (r.ok) {
        memAdd('event', r.covered ? '主人轻轻盖上小毯子' : '主人收好了小毯子', 1);
        broadcastState();
      }
      return { ...r, state };
    }
    // Finding a pet should finish the same game. A second click cannot
    // grant another reward, nor does it restart the animation.
    if(id==='hide_box' && part==='found'){
      if(active?.action!=='hide_box'||active.endsAt<=now||active.found) return {ok:false,state};
      active.found=true;
      state.missedBox=0;
      core.noteInteraction(state,now);
      state.stats.mood=Math.min(100,state.stats.mood+3);
      if(!active.directed)core.recordCare(state,'hide_box',now);
      memAdd('event','躲在纸箱后，只露出一点耳朵也被你找到啦。',2);
      broadcastState();
      return {ok:true,state};
    }
    interruptBackground(true);
    core.noteInteraction(state, now);
    if (id === 'play' || id === 'tease' || core.toyActions.includes(id)) {
      state.intent = null;
      state.waitingPlay = 0;
    }
    if (id === 'scoop') {
      const name = state.pet.name || core.NAMES[state.pet.breed];
      const cr = core.cleanPoop(state, now);
      if (cr.ok) {
        core.recordCare(state, 'scoop', now);
        core.pushEvent(state, name + '的便便被铲干净了', now);
        memAdd('event', '主人把' + name + '的便便铲干净了（' + cr.say + '）', 2, {
          actionId: 'scoop',
          ok: true
        });
        playImmediate(
          { actionId: 'sniff', dur: 2200, say: cr.say, source: 'ui', emote: '✨' },
          { preApplied: true }
        );
      } else {
        memAdd('event', '主人想铲屎，但现在没有便便', 1);
      }
      broadcastState();
      return { ok: cr.ok, action: cr.ok ? 'sniff' : null, dur: 2200, say: cr.say, reply: cr.say, state: state };
    }
    if (
      (id === 'pet' || id === 'pat') &&
      part === 'offered' &&
      !state.sleeping &&
      ['flex_paw','shake_hands'].includes(active?.action) && active.touch?.style!=='handshake' &&
      active.endsAt > now
    ) {
      bumpCounter('pats');
      const held=active.action==='shake_hands';
      const reply = held?'握住啦。':state.pet.personality === 'tsundere' ? '配合得还不错嘛。' : '啪！我们真有默契！';
      const res = core.applyAction(state, held?'shake_hands':'wave', now);
      core.recordCare(state, 'highfive', now);
      state.stats.mood = Math.min(100, state.stats.mood + 5);
      memAdd('event', held?'主人握住了我的爪子。':'我主动递出爪子，和主人击掌成功！', 3);
      const touch = { part: 'paw', style: held?'handshake':'highfive' };
      playImmediate({ actionId: held?'shake_hands':'wave', dur: 2160, touch, say: reply, emote: '✨', source: 'ui' });
      broadcastState();
      return { ...res, state, reply, touch };
    }
    if (part === 'offered') part = 'paw';

    if (state.sleeping && (id === 'pet' || id === 'pat')) {
      const pr = core.sleepingTouch(state, id, part, now);
      bumpCounter('pats');
      if (id === 'pet') {
        emitAction({ actionId: 'pet', touch: pr.touch, dur: pr.dur, mode: 'once', source: 'ui' });
      } else if (pr.woke) {
        memAdd('event', (state.pet.name || core.NAMES[state.pet.breed]) + '被主人拍醒了', 3, { actionId: 'wake', ok: true });
        playImmediate(
          { actionId: 'wake', dur: pr.dur, say: pr.say, source: 'ui', emote: '☀️' },
          { preApplied: true }
        );
      } else {
        memAdd(
          'action',
          '被主人拍了拍' + (core.PARTS[part] || '脑袋') + '（还差 ' + pr.needMore + ' 下就醒）',
          1,
          {
            actionId: 'pat',
            ok: true
          }
        );
        emitAction({
          actionId: 'pat',
          touch: pr.touch,
          dur: pr.dur,
          mode: 'once',
          say: pr.say + (pr.needMore > 0 ? '（还差 ' + pr.needMore + ' 下）' : ''),
          source: 'ui',
          emote: '💤'
        });
      }
      broadcastState();
      return { ok: true, ...pr, reply: pr.say, state };
    }
    if (id === 'pet' || id === 'pat') {
      bumpCounter('pats');
      const moodBefore = state.stats.mood;
      const np = core.touchResponse(state, part, id === 'pat', now);
      let res, reply, emote, importance, text;
      if (np.over) {
        const overAct = core.ACTIONS[np.action] ? np.action : 'refuse';
        res = core.applyAction(state, overAct, now, { autonomy: true, plan: !!np.dodge });
        if (!np.dodge) {
          state.stats.mood = Math.max(0, state.stats.mood - 4);
          state.stats.attachment = Math.max(0, state.stats.attachment - 1);
        }
        reply = np.say;
        emote = np.dodge ? '…' : '💢';
        importance = 2;
        text =
          '主人连续' +
          (id === 'pat' ? '拍' : '摸') +
          (state.pet.name || core.NAMES[state.pet.breed]) +
          '（8 秒内第 ' +
          np.count +
          ' 次，耐受约 ' +
          np.tolerance +
          ' 次）→ 不耐烦了：' +
          actionName(overAct) +
          '（说：“' +
          reply +
          '”）';
      } else {
        res = core.applyAction(state, id, now, {});
        if (res.ok) {
          const baseGain = core.ACTIONS[id].effects.mood;
          const scaled = baseGain * np.gainScale;
          state.stats.mood = Math.max(0, Math.min(100, moodBefore + scaled));
          reply = np.say;
          emote = id === 'pet' ? '❤️' : '💕';
          importance = 1;
          text =
            '主人' +
            (id === 'pat' ? '拍了拍' : '摸了摸') +
            (state.pet.name || core.NAMES[state.pet.breed]) +
            '（8 秒内第 ' +
            np.count +
            ' 次）→ 成功（说：“' +
            reply +
            '”）';
        } else {
          reply = res.say || '才不要呢～';
          emote = '💢';
          importance = 2;
          text = '主人尝试摸' + (state.pet.name || core.NAMES[state.pet.breed]) + ' → 失败：' + reply;
        }
      }
      if (np.dodge) text = '被轻摸时往旁边躲了躲：' + reply;
      res.dur = Math.round(res.dur * core.rhythmOf(state).pace * (1 + (np.delight || 0) * 0.17));
      if (np.sensitive) text = '碰到敏感部位，躲开了：' + reply;
      memAdd('event', '触碰' + np.region + '：' + text, importance, {
        actionId: np.over ? np.action : id,
        ok: np.over ? true : res.ok
      });
      playImmediate(
        {
          touch: np.touch,
          actionId: np.over ? np.action : res.ok ? id : 'refuse',
          dur: res.dur,
          say: reply,
          source: 'ui',
          emote: emote
        },
        { preApplied: true }
      );
      broadcastState();
      return Object.assign({ state: state, reply: reply, over: np.over, touch: np.touch }, res);
    }
    const a = core.ACTIONS[id] || {};
    const prev = Object.assign({}, state.stats);
    const wasGreet = !!state.greetOnWake && id === 'wake';
    const res = core.applyAction(state, id, now, {sleepStyle});
    const after = state.stats;
    const sleepy = core.mind.senses(state, now).inertia > 0.48;
    const reply = res.ok
      ? wasGreet
        ? '唔……你回来啦。'
        : sleepy && ['play', 'tease'].includes(id)
          ? '唔……先玩一下下。'
          : localReplyFor(id)
      : res.say || '才不要呢～';
    if (res.ok && id === 'wake') state.greetOnWake = false;
    if (res.ok) {
      const desc = describeOwnerEvent(state, id, '', prev, after);
      memAdd('event', desc + ' → 成功（' + actionName(id) + '）', a.importance || 2, {
        actionId: id,
        ok: true
      });
    } else {
      memAdd('event', '主人尝试' + (a.name || id) + ' → 失败：' + (res.say || '条件不满足'), 2, {
        actionId: id,
        ok: false
      });
    }
    if (res.ok && id === 'sleep') {
      state.lastAutoThink = now;
      beginSleepTimeline(now, reply, 'ui');
    } else {
      playImmediate(
        {
          actionId: res.action || id,
          dur: res.dur,
          say: reply,
          source: 'ui',
          emote: res.ok ? emoteFor(id) : '💢'
        },
        { preApplied: true, pace: res.ok }
      );
    }
    broadcastState();
    return Object.assign({ state: state, reply: reply }, res);
  }


  function reactionSteps(state, payload, opts = {}, now = Date.now()) {
    const resting = core.resting(payload.actionId);
    let durMs = Math.max(300, Math.round(payload.dur || 2000));
    const sense = core.mind.senses(state, now);
    if (resting) durMs = core.restSeconds(state) * 1000;
    else if (opts.pace) durMs = Math.round(core.pacedSeconds(state, payload.actionId, durMs / 1000) * 1000);
    if (
      [
        'pet',
        'pat',
        'play',
        'tease',
        'wave',
        'flex_paw',
        'come',
        'look',
        'head_tilt',
        'rub',
        'hop',
        'wake',
        'run'
      ].includes(payload.actionId)
    ) {
      durMs = Math.round(durMs * (1 + 0.64 * sense.inertia) * (sense.style === 'gentle' ? 1.13 : 1));
      if (sense.inertia > 0.43 && (payload.actionId === 'play' || payload.actionId === 'tease'))
        state.afterNap = now + 240000;
    }
    const step = {
      action: payload.actionId,
      label: payload.label || actionName(payload.actionId),
      seconds: Math.max(0.3, Math.round(durMs / 100) / 10),
      mode: resting ? 'hold' : payload.mode || 'once',
      shot: payload.shot,
      occasion:payload.occasion,
      touch: payload.touch,
      say: payload.say || '',
      emote: payload.emote || null,
      need: payload.need,
      payloadDur: durMs
    };
    // Return to the prior resting pose when a short gesture finishes.
    const steps = [step];
    const response = core.mind.answerMotion(state,now,step.action,step.touch);
    if (response && core.planAllowed(state,response,now))
      steps.push({ action:response, seconds:2.4, mode:'once', say:'' });
    if(payload.touch?.style==='comfort') {
      steps.push({action:'slow_blink',seconds:2.28,mode:'once',say:''},
        {action:'nuzzle',seconds:3.51,mode:'once',say:''});
    }
    const resume = continueRest(state, step.action, now);
    if (resume) {
      step.restingOn = resume.action;
      steps.push(resume);
    } else if (step.touch?.style === 'cuddle') steps.push({ action: 'idle', seconds: 15, mode: 'hold' });
    return steps;
  }

  function command(state, text, understood, request, host, now) {
    const { memAdd, beginSleepTimeline, playImmediate, broadcastState } = host;
    let cmd = core.speciesCommand(state.pet.breed, request);
    // Some breed-specific requests are recognized as a personal response
    // rather than a command. Keep unsolicited reactions to praise spontaneous.
    const personal = host.inWorld && !cmd && understood.strict &&
      Object.hasOwn(core.getBreed(state.pet.breed).personalMoves || {}, understood.response?.[0]) &&
      /摆|拍[张个]?照|补个?妆|搞个?怪|整[个点]?活|耍个?宝|逗我笑|发个?神经|扑空气|扑小?虫|抓小?虫|抓空气/.test(text)
      ? understood.response?.[0] : null;
    const blocked = roomRefusal(state, host, cmd || personal);
    if (blocked) return blocked;
    const invitation = host.inWorld && tricks.has(cmd || personal);
    if (invitation) {
      // The dialogue reader marks both a learned cue and “again” as agreed.
      // Only the former is an actual promise to the owner.
      const cue = text.replace(/[，。！～、,“”‘’：:!?「」\s]/g, '');
      const repeat = /^(再来一次|再来一个|再做一遍|再来一遍)|刚才.{0,14}再来/.test(cue);
      if (!understood.agreed || repeat && !state.promises?.some(p => p.cue === cue && p.action === request)) {
        const refused = invitationRefusal(host.reading || state, host, cmd || personal, now);
        if (refused) return { ...refused, state };
      }
    }
    if (host.reading) Object.assign(state, host.reading);
    // Count a spoken yes to a model-initiated game as play. Recording
    // generic chatter first would silently dismiss the pending offer.
    host.beginCommand?.(invitation && games.has(cmd) && asked(state, 'invite_play', now) ? 'play' : 'chat');
    if(request==='lovie')return inviteLovie(state,host,now);
    if (request === 'purr') {
      const dog = core.getBreed(state.pet.breed).species === 'dog';
      const reply = dog ? '想听呼噜声，可以在陪伴偏好里试听小猫的声音。' :
        state.sick ? '有点不舒服，先让我歇一会儿吧。' : '';
      // Keep the sleep clock, blanket and touch tolerance intact. An awake
      // companion settles where it is, without an imaginary hand appearing.
      if (!reply && !state.sleeping)
        playImmediate({actionId:'slow_blink', dur:3600, source:'command'}, {preApplied:true});
      broadcastState();
      return { reply, notice:!!reply, cue:reply ? null : 'purr', action:null, state };
    }
    const handleInteract = (id, part) => interact(state, id, part, host, now);
    const region =
      !understood.response &&
      !understood.cmd &&
      text.match(/(?:摸摸?|拍拍?|挠挠?)(?:你的|它的)?(头|脑袋|耳朵|下巴|后背|背|肚皮|肚子|爪子?|尾巴)/);
    const sleepStyle=core.sleepStyles.includes(cmd)?cmd:null;
    if(sleepStyle) cmd='sleep';
    if (region || cmd === 'pet') {
      const part = region
        ? {
            头: 'head',
            脑袋: 'head',
            耳朵: 'ear',
            下巴: 'chin',
            后背: 'body',
            背: 'body',
            肚皮: 'belly',
            肚子: 'belly',
            爪: 'paw',
            爪子: 'paw',
            尾巴: 'tail'
          }[region[1]]
        : 'head';
      const r = handleInteract(region?.[0].includes('拍') ? 'pat' : 'pet', part);
      const reply = r.reply || r.say;
      memAdd('chat_pet', reply, 3);
      return { reply,action:r.action,state,ok:r.ok,over:r.over,touch:r.touch,refused:r.refused };
    }
    if (['scoop', 'blanket', 'uncover'].includes(cmd)) {
      const sr = handleInteract(cmd, cmd === 'blanket' ? 'cover' : null);
      memAdd('chat_pet', sr.reply, 3);
      // The blanket stays on the sleeping pose. No new action will carry speech.
      return { reply: sr.reply, notice: !sr.action, action: sr.ok ? sr.action || cmd : null, changed:sr.changed, state };
    }
    if (cmd) {
      const requested = cmd;
      if (!understood.agreed && !invitation) cmd = core.speciesCommand(state.pet.breed, core.mind.mischief(state, cmd, now));
      if (cmd !== requested && host.roomBlock?.(cmd, true)) cmd = requested;
      const res = core.applyAction(state, cmd, now, {sleepStyle});
      const invite = res.ok && cmd === 'flex_paw' && (/击个?掌/.test(text) || understood.cmd === 'flex_paw');
      if (res.ok && cmd === 'sleep') state.waitToWake = !!understood.wait;
      if (res.ok && ['play', 'tease', 'run', 'hop'].includes(cmd)) {
        state.intent = null;
        state.waitingPlay = 0;
      }
      if (invite) res.dur = 6400;
      let reply = res.ok
        ? requested !== cmd
          ? cmd==='lie'?'先让我趴一小会儿吧。':cmd==='slow_blink'?'我想安静地陪你。':'嗯？换个玩法吧。'
          : request === 'blep' && cmd === 'wink'
            ? '我给你眨眨眼吧～'
            : invite
              ? '来，点一下我伸出来的小爪子！'
              : localReplyFor(cmd)
        : res.say || '才不要呢～';
      if (
        core.mind.senses(state, now).inertia > 0.48 &&
        res.ok &&
        ['tease', 'play', 'come', 'flex_paw'].includes(cmd)
      )
        reply = invite ? '嗯……慢慢碰一下。' : '唔……等我睁开眼睛。';
      memAdd(
        'event',
        '主人指令：“' +
          text.slice(0, 40) +
          '” → ' +
          (res.ok ? '成功：' + actionName(cmd) : '失败：' + (res.say || '不满足条件')),
        3,
        { actionId: cmd, ok: res.ok }
      );
      if (reply) memAdd('chat_pet', reply, 3);
      if (res.ok && cmd === 'sleep') {
        state.lastAutoThink = now;
        beginSleepTimeline(now, reply, 'command');
      } else {
        playImmediate(
          {
            actionId: res.action || cmd,
            dur: res.dur,
            say: reply,
            source: 'command',
            emote: res.ok ? emoteFor(cmd) : '💢'
          },
          { preApplied: true, pace: res.ok && !invite }
        );
      }
      broadcastState();
      return {
        reply: reply,
        action: res.ok ? (res.ok && cmd === 'sleep' ? 'sleep' : cmd) : null,
        state: state
      };
    }
    return null;
  }

  function localAnswer(state, text, understood, host, now, weatherReport) {
    const { memAdd, playImmediate, broadcastState } = host;
    const B = core.getBreedBehavior(state.pet.breed);
    const rhythm = core.rhythmOf(state);
    const localIds = [...rhythm.favorites, B.voice || 'meow', 'look', 'head_tilt'].filter(
      (id) =>
        !host.roomBlock?.(id) &&
        core.getBreedPlanActions(state.pet.breed).includes(id) &&
        core.planAllowed(state, id, now) &&
        (!core.ACTIONS[id].cond || core.ACTIONS[id].cond(state))
    );
    const asksWeather = /天气|下雨|会冷吗|带伞|气温|几度/.test(text);
    const report = asksWeather && weatherReport?.();
    const friendly =
      understood.response ||
      (asksWeather
        ? ['look', report?.say || '我还不知道外面的天气呀。']
        : core.friendlyReply(state, text, now));
    const proposed = friendly
      ? friendly[0]
      : core.mind.senses(state, now).quiet
        ? 'slow_blink'
        : localIds[Math.floor(Math.random() * localIds.length)] || 'look';
    // A happy or comforting response is still welcome on a narrow ledge.
    // Keep the sentiment even when spinning or running toward the owner isn't possible.
    const pick = host.roomBlock?.(proposed) ? (proposed === 'joy_turn' ? 'head_tilt' : 'slow_blink') : proposed;
    const res = core.applyAction(state, pick, now, {});
    const reply = res.ok
      ? friendly
        ? proposed === 'joy_turn' && pick !== proposed ? '这份开心也分到我这儿啦。' : friendly[1]
        : Math.random() < 0.43
          ? rhythm.reply
          : localReplyFor(pick)
      : res.say || '唔…';
    memAdd('chat_pet', reply, 3);
    memAdd(
      'action',
      '本地反应：' + actionName(pick) + '（' + pick + '）',
      (core.ACTIONS[pick] && core.ACTIONS[pick].importance) || 1,
      { actionId: pick, ok: res.ok }
    );
    playImmediate(
      {
        actionId: res.ok ? pick : res.action,
        dur: res.ok ? core.pacedSeconds(state, pick, res.dur / 1000) * 1000 : res.dur,
        say: reply,
        source: 'local',
        emote: res.ok ? emoteFor(pick) : '💢'
      },
      { preApplied: true }
    );
    broadcastState();
    return { reply: reply, action: res.ok ? pick : null, state: state };
  }

  return { actionName, emoteFor, localReplyFor, interact, continueRest, readCommand, command, localAnswer, reactionSteps };
});
