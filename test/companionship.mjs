// One deterministic clock for the simulation, plus actual Three.js rigs.
import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import memory from '../shared/memory.js';
import dialogue from '../main/dialogue.js';
import context from '../main/context.js';
import weather from '../main/weather.js';
import { PerspectiveCamera, Scene, Vector3 } from '../renderer/three.js';
import { buildPet, disposePet } from '../renderer/petModel.js';
import { PetAnimator } from '../renderer/animator.js';
import { framePet } from '../renderer/framing.js';
import { Accessories } from '../renderer/accessories.js';
import { replyBeats } from '../renderer/rhythm.js';
import { lowestVertex } from '../renderer/rigBounds.js';

const { mind } = core;
const day = 86400000;
const now = new Date(2026, 1, 12, 9, 0).getTime();
const lengths = {};
for (const { id, species } of core.BREEDS) {
  const s = core.createState(id);
  const dog = species === 'dog';
  s.stats.energy = 8;
  assert.equal(
    mind.ritual(s, now, true, () => 0.5),
    'yawn'
  );
  const end = s.doze.end;
  assert.ok(end - now >= 30000 && end - now <= 120000);
  assert.equal(mind.ritual(s, now + 10000, true), 'daze');
  assert.equal(mind.ritual(s, end - 12000, true), dog ? 'lie' : 'loaf');
  assert.ok(!mind.ritual(s, end, true, Math.random, true));
  assert.equal(mind.ritual(s, end, true), 'sleep');
  core.applyAction(s, 'sleep', end, { autonomy: true });
  assert.equal(mind.senses(s, end + 14000).phase, '浅睡');
  assert.equal(mind.senses(s, end + 120000).phase, '熟睡');
  assert.equal(mind.senses(s, end + 120000).awake, 0);
  const turn = end + 1000 * (68 + s.sleepSeed * 109 + 5 * (268 + s.sleepSeed * 411));
  assert.equal(mind.senses(s, turn).phase, '浅睡');
  assert.equal(mind.senses(s, turn + 60000).phase, '熟睡');
  const duringTurn = structuredClone(s);
  core.applyAction(duringTurn, 'wake', turn, { pat: true, rng: () => 0 });
  assert.ok(duringTurn.waking.end - turn < 90000, 'a light sleeper wakes more easily');
  s.stats.energy = 98;
  const t = end + 125000;
  core.applyAction(s, 'wake', t, { natural: true, rng: () => 0.5 });
  const duration = s.waking.end - t;
  lengths[id] = duration;
  assert.ok(mind.senses(s, t).awake < 0.2);
  assert.ok(!core.planAllowed(s, 'invite', t));
  assert.equal(mind.ritual(s, t + duration * 0.05, false), 'yawn');
  assert.ok(!mind.ritual(s, t + duration * 0.49, false, Math.random, true));
  assert.equal(mind.ritual(s, t + duration * 0.5, false), 'stretch');
  assert.equal(mind.ritual(s, t + duration * 0.9, false), 'shake');
  const alert = mind.senses(s, t + duration * 0.9).awake;
  core.applyAction(s, 'shake', t + duration * 0.9, { autonomy: true });
  assert.ok(Math.abs(mind.senses(s, t + duration * 0.9).awake - alert) < 1e-4);
  const awakeAt = s.waking.end;
  mind.ritual(s, awakeAt, false);
  assert.equal(s.justWoke, false);
  assert.equal(mind.senses(s, awakeAt).awake, 1);
  s.stats.energy = 66;
  assert.ok(core.applyAction(s, 'sleep', awakeAt).ok);
  for (let k = 0; k < 3; k++) core.registerPat(s, awakeAt + 125000 + k * 330);
  assert.ok(s.waking.end - s.waking.start >= duration * 2);
  assert.ok(s.awakeUntil > s.waking.end);
  const pauseAt = s.waking.start + 2000;
  const startAlert = mind.senses(s, pauseAt).awake;
  core.resumeCare(s, pauseAt, pauseAt + day);
  assert.equal(startAlert, mind.senses(s, pauseAt + day).awake);
  s.waking = null;
  s.stats.energy = 78;
  s.awakeUntil = 0;
  s.roomC = 23;
  assert.equal(mind.senses(s, now).pant, 0);
  mind.exert(s, 'run', now);
  assert.equal(mind.senses(s, now + 1000).pant > 0, dog);
  assert.equal(mind.senses(s, now + 95000).pant, 0);
  s.roomC = 30;
  assert.equal(mind.senses(s, now + 95000).pant > 0, dog);
  assert.equal(core.planAllowed(s, 'sharpen_claws', now), !dog);
  assert.equal(core.parseCommand('去抓猫抓板'), 'sharpen_claws');
  for (let i = 0; i < 30; i++) mind.learn(s, 'highfive', now + i * 600);
  assert.ok(!mind.habits(s, now).highfive);
  for (let i = 1; i < 5; i++) mind.learn(s, 'highfive', now + i * day);
  assert.ok(mind.habits(s, now + 5 * day).highfive?.familiar);
  assert.ok(!mind.habits(s, now + 5 * day + 8 * 3600000).highfive.familiar);
  assert.ok(!mind.habits(s, now + 60 * day).highfive);
  const saved = core.sanitizeState(JSON.parse(JSON.stringify(s)));
  assert.ok(mind.habits(saved, now + 4 * day).highfive);
  dialogue.read(saved, '忘记习惯', now);
  assert.deepEqual(mind.habits(saved, now), {});
  assert.ok(!mind.habits(core.createState(id), now).highfive);
  for (const line of [
    '帮我做数据分析',
    '请证明这个数学定理',
    '帮我写代码',
    '给我写一份销售报告',
    '帮我求解方程'
  ]) {
    const result = dialogue.read(s, line, now);
    assert.ok(result.strict && result.response && !result.cmd, line);
  }
  assert.equal(dialogue.read(s, '写代码写得好累', now).strict, false);
  assert.equal(s.intent.type, 'comfort_owner');
  assert.ok(!core.planAllowed(s, 'run', now));
  assert.ok(!mind.senses(s, now + 181000).intent);
  const beats = replyBeats('主人，今天也要记得好好吃饭哦～', dog);
  assert.ok(beats.length === 4 || beats.length === 5);
  assert.ok(replyBeats('你好，主人。', dog, 0.15)[1].t > beats[1].t);
}
assert.ok(
  lengths.golden < lengths.american && lengths.american < lengths.siamese && lengths.siamese < lengths.orange
);
assert.equal(mind.room('custom', -10), 10);
assert.ok(
  [0, 500, -500].every((n) => mind.room('auto', null, n, now) >= 22 && mind.room('auto', null, n, now) <= 25)
);
const husky = core.createState('husky');
assert.equal(
  mind.mischief(husky, 'sit', now, () => 0),
  'lie'
);
assert.equal(
  mind.mischief(husky, 'sit', now + 5000, () => 0),
  'sit'
);
for (const id of ['feed', 'water', 'heal', 'wake', 'sleep'])
  assert.equal(
    mind.mischief(husky, id, now, () => 0),
    id
  );
const cat = core.createState('siamese');
mind.ritual(cat, now, true);
core.noteInteraction(cat, now + 500);
assert.equal(cat.doze, null);
const say = (q) => dialogue.read(cat, q, now);
assert.equal(say('明天要面试').strict, false);
assert.equal(cat.appointment.day, mind.day(now) + 1);
say('面试取消了');
assert.equal(cat.appointment, null);
say('以后说收工就击掌');
say('以后说晚霞就趴下');
assert.equal(say('收工').cmd, 'flex_paw');
say('以后我说收工你就挥手');
assert.equal(say('收工').cmd, 'wave');
say('取消收工的约定');
assert.ok(!say('收工').cmd);
assert.equal(say('晚霞').cmd, 'lie');
assert.equal(say('先睡，等我叫你').wait, true);
say('以后叫我小禾');
assert.match(say('我叫什么').response[1], /小禾/);
for (const q of ['别喝水', '今天先别陪我玩', '等我忙完再玩', '明天再磨爪子', '不要摸头', '写完再玩']) {
  assert.equal(core.parseCommand(q), null);
  assert.ok(say(q).strict, q);
}
assert.equal(cat.intent.type, 'quiet');
assert.equal(say('写完了').response[0], 'invite');
assert.ok(core.applyAction(cat, 'invite', now).ok);
assert.equal(say('好呀').cmd, 'tease');
say('不想玩');
assert.ok(!say('好呀').cmd);
assert.equal(cat.intent.type, 'quiet');
say('以后别再提醒我了');
assert.equal(cat.preferences.quiet, true);
say('恢复提醒');
assert.equal(cat.preferences.quiet, false);
assert.doesNotMatch(dialogue.petLine('```js\ncode\n```', 'golden'), /code/);
assert.equal(dialogue.petLine('', 'american'), '');
const d = weather.forecast({
  current: { time: '2026-02-12T09:00', temperature_2m: 12, weather_code: 0 },
  daily: {
    time: ['2026-02-11', '2026-02-12'],
    temperature_2m_min: [10, 6],
    temperature_2m_max: [23, 16],
    precipitation_probability_max: [0, 75]
  },
  hourly: { time: ['2026-02-12T08:00', '2026-02-12T18:00'], precipitation_probability: [90, 8] }
});
assert.equal(d.forecast.change, -7);
assert.match(weather.brief(d, 'orange', now).say, /6～16℃.*75%.*带伞/);
assert.doesNotMatch(weather.brief(d, 'orange', now + 10 * 3600000).say, /带伞/);
assert.doesNotMatch(weather.brief(d, 'orange', now + day).say, /6～16|降雨概率/);
assert.equal(weather.brief({ condition: '未知', tempC: null }, 'orange', now), null);
const cfg = { enabled: true, mode: 'manual', manual: { condition: '雪', tempC: null } };
await weather.fetchWeather(cfg, true);
assert.doesNotMatch(weather.brief(weather.current(cfg), 'siamese').say, /0℃/);
assert.equal(weather.current(cfg, Date.now() + day), null);
assert.equal(weather.current({ ...cfg, enabled: false }), null);
await weather.fetchWeather({ ...cfg, manual: {} }, true);
assert.equal(weather.current(cfg), null);

const mem = (cat.memory = memory.createMemory());
function add(text, i, kind = 'event', importance = 1) {
  return memory.addItem(
    mem,
    { text, kind, importance, actionId: kind === 'event' ? 'pet' : null, ok: true },
    now + i * 1000
  );
}
for (let i = 0; i < 4; i++) add('触碰头：第' + i + '次', i);
add('触碰下巴：摸摸', 4);
assert.equal(mem.items.length, 2);
assert.match(memory.renderItem(mem.items[0]), /连续4次/);
for (let i = 5; i < 7; i++) add('同一句话', i, 'chat_user', 3);
assert.equal(mem.items.length, 4);
let partial = 0,
  full = 0;
for (let i = 7; i < 3007; i++) {
  const time = now + i * 1000;
  add('这是今天的第' + i + '次谈话。'.repeat(6), i, 'chat_user', 3);
  if (memory.condense(mem, time)) partial++;
  if (memory.pressure(mem) === 'full') {
    // Match the live compaction job's short recent history.
    const { oldItems } = memory.splitForCompaction(mem, time, { compactKeepRecent: 6, compactKeepHigh: 6 });
    memory.applyCompaction(mem, oldItems, memory.fallbackSummary(oldItems, memory.history(mem)), time);
    full++;
  }
  assert.ok(memory.contextChars(mem) < 5500);
}
assert.ok(partial > 30 && full > 10);
const trigger = '我有点紧张，今天窗边的月季开花啦';
add(trigger, 3007, 'chat_user', 3);
const messages = (kind, text, t) => context.makeMessages(cat, kind, text, t, {}, 45, 45, []);
const chat = messages('chat', trigger, now);
assert.equal(JSON.stringify(chat).split(trigger).length, 2);
assert.equal(chat[0].content, messages('chat', '另一句话', now + day)[0].content);
assert.match(chat[1].content, /小禾.*晚霞/);
assert.ok(context.estimate(chat) < 6000);
assert.ok(context.estimate(messages('sleep', '梦里', now)) < 800);
assert.ok(context.estimate(messages('awake', '思考时间', now)) < 2000);
assert.throws(() => messages('chat', '永远'.repeat(5000), now), /预算/);
const usage = { input: 0, output: 0, cached: 0, cacheBase: 0, measured: 0, outputMeasured: 0 };
context.usage(usage, { prompt_tokens: 400, completion_tokens: 18 });
assert.equal(usage.cacheBase, 0);
context.usage(usage, {
  prompt_tokens: 600,
  prompt_tokens_details: { cached_tokens: 190 },
  completion_tokens: 12
});
assert.deepEqual(usage, {
  input: 1000,
  output: 30,
  cached: 190,
  cacheBase: 600,
  measured: 2,
  outputMeasured: 2
});
console.log(
  `Companionship: individual temperaments, sleep and wake, habits, promises, weather, 3000 turns (${partial} partial / ${full} full compactions) passed.`
);
for (const { id, species } of core.BREEDS) {
  const pet = buildPet(id),
    rig = pet.rig;
  const dog = species === 'dog';
  const scene = new Scene();
  scene.add(pet.group);
  const props = new Accessories(scene, dog);
  const camera = new PerspectiveCamera(26, 240 / 350, 0.1, 80);
  let t = 0;
  const a = new PetAnimator(rig, pet, () => t);
  const view = { tx: 0, ty: 0, tz: 0, phi: 0, theta: 0, dist: 0 };
  a.nextBlink = 1e7;
  a.nextEar = [1e7, 1e7];
  a.habits.next = 1e7;
  function step(dt = 0.05, mode = 'auto') {
    t += dt;
    a.update(dt);
    props.bed.update(a, dt, mode);
    framePet(camera, a, dt, view);
    props.update(a, camera);
    rig.root.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    assert.ok(Object.values(a.lastPose).every(Number.isFinite), id + ' ' + a.action);
    return a.lastPose;
  }
  a.setModifiers({ sleeping: false }, { size: 1 }, { awake: 1, pant: dog ? 1 : 0 });
  a.play('sit', 20000);
  for (let i = 0; i < 65; i++) step(0.1);
  assert.equal(props.bed.level, 1);
  assert.ok(props.bed.seat.mat.uniforms.weight.value.z > 0.72);
  if (dog) {
    assert.ok(a.lastPose.tongue > 0.4);
    for (const action of id==='husky'?['bark','howl','idle']:['bark','idle']) {
      a.play(action, 4400, '', { say: '主人，今天也要记得好好吃饭哦～' });
      for (let k = 1; k <= 61; k++) {
        const p = step();
        if (k > 3) assert.ok(p.tongue < 0.001, id + ' speaking ' + action);
      }
    }
  }
  a.setModifiers({ sleeping: true, sleepSeed: 0 }, { size: 1 }, { awake: 0, safety: 0.9, cold: 1 });
  a.play('sleep', 500000, '', { enterSleep: true });
  const start = step();
  assert.ok(start.sleep < 0.2);
  for (let i = 0; i < 95; i++) step(0.1);
  assert.ok(a.lastPose.sleep > 0.95);
  step(35);
  assert.ok(a.lastPose.nest > 0.98);
  assert.ok(step(45).nest > 0.98);
  a.vitals.cold = 0;
  a.vitals.hot = 1;
  let yMin = Infinity,
    yMax = -Infinity;
  for (let i = 0; i < 110; i++) {
    const p = step(0.1);
    const y = lowestVertex(rig);
    yMin = Math.min(yMin, y);
    yMax = Math.max(yMax, y);
    assert.equal(p.tongue, 0);
    assert.ok(rig.head.getWorldPosition(new Vector3()).y < 1.76, id + ' lifted by ear');
  }
  assert.ok(yMin > -0.082 && yMax < 0.075, id + ' support ' + yMin + '..' + yMax);
  assert.ok(a.lastPose.bellyUp > 0.9);
  a.setModifiers({ sleeping: false }, { size: 1 }, { awake: 0.12, inertia: 0.95 });
  a.play('wake', 3600);
  for (let k = 0; k < 20; k++) step();
  a.play(dog ? 'play' : 'tease', 7500);
  for (let k = 0; k < 115; k++) {
    const p = step();
    assert.ok(p.jump < 0.36, id + ' sleepy jump');
    if (k > 35) {
      assert.ok(p.lie > 0.67, id + ' drowsy toy');
      assert.ok(props.current?.g.visible);
    }
    if (dog) {
      const center = props.current.g.getWorldPosition(new Vector3()).project(camera);
      assert.ok(Math.abs(center.x) < 0.78, id + ' disc frame ' + k);
    }
  }
  assert.equal(props.bed.level, 0);
  if (!dog) {
    a.setModifiers({ sleeping: false }, { size: 1 }, { awake: 1 });
    a.play('sharpen_claws', 6000);
    let low = Infinity,
      high = -Infinity,
      alternating = 0;
    for (let k = 0; k < 110; k++) {
      const p = step();
      if (k < 27 || k > 65) continue;
      assert.ok(p.claw > 0.9);
      const [l, r] = rig.legs.filter((l) => l.front);
      if (l.tips.visible !== r.tips.visible) alternating++;
      low = Math.min(low, l.foot.position.z - r.foot.position.z);
      high = Math.max(high, l.foot.position.z - r.foot.position.z);
      assert.ok(Math.min(l.foot.position.y, r.foot.position.y) > 0.25, id + ' board');
    }
    assert.ok(low < -0.18 && high > 0.18 && alternating > 6, id + ' alternating claw stroke');
  }
  a.setModifiers({ sleeping: false }, { size: 1 }, { awake: 1 });
  a.play('invite', 6400);
  for (let k = 0; k < 100; k++) step(0.05, 'always');
  const toy = props.items.offer.g;
  assert.ok(toy.visible);
  const position = toy.getWorldPosition(new Vector3()).project(camera);
  assert.ok(Math.abs(position.x) < 0.93 && Math.abs(position.y) < 0.93);
  for (let k = 0; k < 20; k++) step(0.1, 'off');
  assert.ok(!toy.visible && !props.bed.seat.g.visible);
  props.dispose();
  disposePet(pet);
}
console.log(
  'Vitality: all live rigs, bed pressure, contact through rolls, sleepy toys, invitations, scratch boards and dog speech passed.'
);
