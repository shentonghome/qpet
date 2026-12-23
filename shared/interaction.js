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
    loaf: '爪爪藏好，变成小面包啦。',
    curl: '蜷起来暖乎乎的…',
    sunbathe: '晒太阳好舒服～',
    growl: '呜噜噜…（低吼）',
    scoop: '便便铲干净啦，舒服多了！'
  };
  function localReplyFor(id) {
    if (core.isAffection(id)) return '';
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
    const name = state.pet.name || '小暹';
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
    if (state.sleeping || !['pat', 'pet', 'gaze', 'heal', 'tease', 'play'].includes(next)) return null;
    const prior = state.behavior;
    if (!prior || prior.endsAt <= now) return null;
    const base = prior.restingOn || prior.actionId;
    if (!core.resting(base) && !['stand', 'sit'].includes(base)) return null;
    if (['play', 'tease'].includes(next) &&
        (!['lie', 'sunbathe'].includes(base) || core.getBreed(state.pet.breed).species === 'dog')) return null;
    return { action: base, seconds: 12, mode: 'hold', resumePose: true };
  }

  // The host owns scheduling, storage and presentation. These transitions and
  // their timestamps must stay the same on a phone and on a desktop.
  function interact(state, id, part, host, now = Date.now()) {
    const { active, bumpCounter, memAdd, playImmediate, emitAction, beginSleepTimeline,
      broadcastState, interruptBackground } = host;
    if (typeof id !== 'string' || core.INTERACTIVE_LIST.indexOf(id) === -1) return { ok: false, state: state };
    id = core.speciesCommand(state.pet.breed, id);
    if (id === 'meow') {
      const B0 = core.getBreedBehavior(state.pet.breed);
      if (B0.species === 'dog') id = B0.voice;
    }
    if (id === 'blanket' || id === 'uncover') {
      const r = core.tuckIn(state, now, id !== 'uncover' && (part === 'cover' || !state.blanket));
      if (r.ok) {
        memAdd('event', r.covered ? '主人轻轻盖上小毯子' : '主人收好了小毯子', 1);
        broadcastState();
      }
      return { ...r, state };
    }
    interruptBackground(true);
    core.noteInteraction(state, now);
    if (id === 'play' || id === 'tease') {
      state.intent = null;
      state.waitingPlay = 0;
    }
    if (id === 'scoop') {
      const name = state.pet.name || '小暹';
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
      active?.action === 'flex_paw' &&
      active.endsAt > now
    ) {
      bumpCounter('pats');
      const reply = state.pet.personality === 'tsundere' ? '配合得还不错嘛。' : '啪！我们真有默契！';
      const res = core.applyAction(state, 'wave', now);
      core.recordCare(state, 'highfive', now);
      state.stats.mood = Math.min(100, state.stats.mood + 5);
      memAdd('event', '我主动递出爪子，和主人击掌成功！', 3);
      const touch = { part: 'paw', style: 'highfive' };
      playImmediate({ actionId: 'wave', dur: 2160, touch, say: reply, emote: '✨', source: 'ui' });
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
        memAdd('event', (state.pet.name || '小暹') + '被主人拍醒了', 3, { actionId: 'wake', ok: true });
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
          (state.pet.name || '小暹') +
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
            (state.pet.name || '小暹') +
            '（8 秒内第 ' +
            np.count +
            ' 次）→ 成功（说：“' +
            reply +
            '”）';
        } else {
          reply = res.say || '才不要呢～';
          emote = '💢';
          importance = 2;
          text = '主人尝试摸' + (state.pet.name || '小暹') + ' → 失败：' + reply;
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
    const res = core.applyAction(state, id, now, {});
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

  return { actionName, emoteFor, localReplyFor, interact, continueRest };
});
