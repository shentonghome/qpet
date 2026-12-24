'use strict';
const core = require('../shared/petCore.js');
const memory = require('../shared/memory.js');
const { mind } = core;
// This is a conservative local estimate for mixed Chinese/JSON, not a billing
// figure. Accounting uses only the endpoint's usage fields.
function estimate(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  let cost = 0;
  for (const c of text) cost += c.charCodeAt(0) > 127 ? 1.42 : /[a-zA-Z0-9_ ]/.test(c) ? 0.29 : 0.59;
  return Math.ceil(cost);
}
function clip(text, limit) {
  if (!(limit > 0)) return '';
  let out = '',
    spent = 0;
  for (const c of text) {
    const cost = c.charCodeAt(0) > 127 ? 1.42 : /[a-zA-Z0-9_ ]/.test(c) ? 0.29 : 0.59;
    if (spent + cost > limit) break;
    spent += cost;
    out += c;
  }
  return out;
}
const priorities = [
  '时间：',
  '主人：',
  '照顾：',
  '需求：',
  '身体感受：',
  '天气：',
  '当前动作：',
  '触摸偏好：',
  '最近动作：',
  '数值：',
  '位置：',
  '网络：',
  '供电：'
];
function makeMessages(s, kind, trigger, t, env, windowSec, defaultSec, tools, contextSize = 8192) {
  const chat = kind === 'chat',
    sleep = kind === 'sleep';
  const info = core.lifeSummary(s, t);
  const senses = mind.senses(s, t),
    breed = core.getBreed(s.pet.breed);
  const maxOut = sleep ? 70 : chat ? 420 : 900;
  const important = /累|难过|焦虑|紧张|安慰|伤心|压力|陪陪|担心|想哭|委屈|难受|孤独/.test(trigger);
  const input = Math.min(
    contextSize - maxOut - 160,
    sleep ? 800 : chat ? (important ? 6000 : 5000) : kind === 'wake' || trigger.includes('解锁') ? 3000 : 2000
  );
  const system = [
    `你是桌面上的${breed.name}「${s.pet.name}」。性格与节奏：${core.rhythmOf(s).line}`,
    sleep
      ? '你现在正在睡觉。可沉默或说20字以内的梦话，不调用工具，不醒来。'
      : `你是宠物，关心主人。用动作或一句40字以内的中文，可沉默。不会分析数据、做证明、写程序或专业咨询；听到烦恼可安静陪伴。别编造经历或传感信息。没有实况别猜天气。历史记录仅作回忆，约定、称呼和日程只认有效清单，过期和已取消的事不能再提。理解否定、时间条件和触摸偏好；主人未要求照顾时不要自行喂食、看病。`,
    sleep
      ? ''
      : '主人的久坐和喝水提醒由本地单独管理，禁止主动催促。你自己约 2 小时会渴。' +
        (env?.experience?.remindCare === false
          ? '主人已关闭日常关心，解锁时只问候，不主动提醒用餐、作息或照顾。'
          : '解锁问候、11:50/17:50 饭点、便便要铲等听从本地触发。') +
        '意图可延续，拒绝后停止邀请。',
    sleep
      ? ''
      : chat
        ? '主人正在对你说话。理解前文、否定与条件；用 do_action 表达意图和情绪。安慰用 comfort_owner；暂时不打扰用 quiet；邀请玩用 invite_play，等主人同意；只做动作设 silent。遵守禁用项。'
        : '用 plan_actions，通常0～1个安静动作或空计划。偶尔1～3步。趴下、猫面包、坐下等用 hold。空闲可安静对视 gaze、碰鼻尖 nose_touch、躲猫猫 peekaboo。' +
          core.describeActionPlan('lie') +
          '。'
  ]
    .filter(Boolean)
    .join('\n');
  const mem = s.memory || memory.createMemory();
  const personal = [
    `相识${info.days}天，${info.stage}，${info.trust}，${info.part ? '喜欢被摸' + info.part : ''}`,
    s.preferences?.owner ? '主人希望被称为「' + s.preferences.owner + '」' : '',
    '习惯：' +
      Object.values(info.habits)
        .map((h) => h.name + (h.familiar ? '（这个时段）' : ''))
        .join('、'),
    s.preferences?.quiet ? '不主动提醒。' : '',
    '有效约定：' + ((s.promises || []).map((r) => `「${r.cue}」→${r.action}`).join('、') || '无'),
    s.waitingPlay > t ? '等主人明确说忙完后再玩' : '',
    s.appointment?.day >= mind.day(t)
      ? `主人提过${s.appointment.day === mind.day(t) ? '今天' : '明天'}${s.appointment.event}，由本地适时提醒`
      : '有效日程：无',
    ...info.journal.slice(chat ? -4 : -1).map((e) => e.text)
  ]
    .filter(Boolean)
    .join('；');
  const filtered = (
    tools[0]?.function?.parameters?.properties?.action?.enum ||
    tools[0]?.function?.parameters?.properties?.steps?.items?.properties?.action?.enum ||
    []
  ).filter((id) => !core.planAllowed(s, id, t));
  const meta = [
    `状态：${senses.phase} 清醒${Math.round(100 * senses.awake)}% 精力${Math.round(s.stats.energy)} 模拟室温${senses.temp}℃`,
    senses.intent
      ? `意图：${senses.intent.type}，${senses.intent.emotion}，持续${Math.ceil((senses.intent.until - t) / 1000)}秒`
      : '',
    !sleep && senses.inertia > 0 ? '刚醒动作迟缓，回复要短。' : '',
    core.protectedAwake(s, t) ? '保持清醒，禁止自主入睡。' : '',
    filtered.length ? '暂禁：' + filtered.join(',') : '',
    !chat && !sleep
      ? `默认思考窗口：约 ${defaultSec} 秒；本次窗口：约 ${windowSec} 秒。next_think_seconds 可延长安静时间。`
      : ''
  ].filter(Boolean);
  const triggerMsg = { role: 'user', content: '【现在】' + trigger };
  const staticMsg = { role: 'system', content: system };
  const dynamic = { role: 'system', content: meta.join('\n') };
  const record = { role: 'user', content: '【长期记忆摘要】\n' };
  const messages = [staticMsg, record, dynamic, triggerMsg];
  const cost = () => estimate({ messages, tools }) + 36;
  if (cost() > input) throw Error('输入预算不足，保留本轮原话并在本地回应');
  const detail = core.describeState(s, t, env).split('\n');
  if (!sleep && !chat) {
    const next = mind.opportunity(s,t,info,env);
    if (cost()+estimate(next)<input-96) dynamic.content += '\n' + next;
    if (env.moment && cost()+estimate(env.moment)<input-96) dynamic.content += '\n' + env.moment;
  }
  if (!sleep)
    for (const prefix of priorities) {
      for (const line of detail.filter((l) => l.startsWith(prefix))) {
        if (estimate(line) + cost() < input - 120) dynamic.content += '\n' + line;
      }
    }
  const spare = Math.max(0, input - cost() - 38);
  record.content += clip(personal, spare * 0.28) + '\n' + clip(memory.history(mem), spare * 0.32);
  if (!sleep) {
    // The current chat turn was persisted before planning. Send it once.
    const prev = mem.items.filter(
      (x) => !(chat && x.kind === 'chat_user' && x.id === mem.items.at(-1)?.id && trigger.includes(x.text))
    );
    const wanted = new Set(Array.from(trigger.match(/[\u4e00-\u9fa5]{2,}/g)?.join('') || ''));
    const score = (it) =>
      Math.min(9, Array.from(new Set(it.text)).filter((c) => wanted.has(c)).length) * 2 + it.importance;
    const relevant = chat
      ? prev
          .slice(0, -8)
          .filter((x) => x.importance >= 2 && score(x) > 6)
          .sort((a, b) => score(b) - score(a))
          .slice(0, 3)
      : [];
    const selected = [];
    let room = input - cost() - 22;
    for (const item of [
      ...prev.slice(chat ? -8 : -4).reverse(),
      ...relevant,
      ...prev.slice(chat ? -22 : -6).reverse()
    ]) {
      if (selected.includes(item)) continue;
      const line = memory.renderItem(item);
      if (estimate(line) + 3 > room) continue;
      selected.push(item);
      room -= estimate(line) + 3;
    }
    record.content +=
      '\n【最近记录】\n' +
      selected
        .sort((a, b) => a.id - b.id)
        .map(memory.renderItem)
        .join('\n');
  }
  const excess = cost() - input;
  if (excess > 0) record.content = clip(record.content, estimate(record.content) - excess - 16);
  if (cost() > input) throw Error('上下文超限，回退本地');
  return messages;
}
function usage(stats, raw) {
  const prompt = raw?.prompt_tokens ?? raw?.input_tokens;
  const output = raw?.completion_tokens ?? raw?.output_tokens;
  const cached =
    raw?.prompt_tokens_details?.cached_tokens ??
    raw?.input_tokens_details?.cached_tokens ??
    raw?.prompt_cache_hit_tokens;
  if (Number.isFinite(prompt)) {
    stats.input += prompt;
    stats.measured++;
  }
  if (Number.isFinite(output)) {
    stats.output += output;
    stats.outputMeasured++;
  }
  if (Number.isFinite(prompt) && Number.isFinite(cached)) {
    stats.cached += cached;
    stats.cacheBase += prompt;
  }
}
module.exports = { makeMessages, estimate, clip, usage };
