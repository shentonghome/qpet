'use strict';

const assert = require('node:assert/strict');
const core = require('../shared/petCore');
const actions = require('../shared/interaction');
const rules = require('../shared/modelLink');
const { LocalSession } = require('../shared/localSession');
const { DesktopWorld } = require('../main/world');
const worldMind = require('../main/worldMind');
const midday = new Date(2026, 10, 8, 14).getTime();
const floor = '点一下地面，等我下来再玩吧。';
const elsewhere = '在这里陪我玩点别的吧。';

function fixture(breed, mode = 'room') {
  const events = [];
  const s = new LocalSession({ now: () => midday, random: () => .82,
    publish: (type, payload) => { if (type === 'action') events.push(payload); } });
  s.adopt({ breed });
  const desk = new DesktopWorld({ current: () => ({ state: s.state }) });
  desk.set(true);
  const cat = core.getBreed(breed).species === 'cat';
  const item = desk.data.habitat.items.find(i => i.type === (cat ? 'fridge' : 'sofa'));
  desk.report({ x: item.x, z: item.z, perch: item.id, occupied: false });
  s.home = {
    enabled: mode !== 'off', inRoom: !['off', 'overlay'].includes(mode),
    available: () => mode === 'room',
    sense: () => desk.sense(), visit: () => false
  };
  return { s, events, desk, item, cat };
}

async function checkMeterPrivacy() {
  const { s, desk } = fixture('siamese');
  const expected = { fullness: 0, hydration: 100, energy: 75.4, hygiene: 84,
    health: 91, boredom: 42, mood: 88, attachment: 41 };
  s.state = core.sanitizeState({ ...s.state, stats: { ...expected, PRIVATE_futureMeter: 43 } });
  const config = { llm: { enabled: true, contextSize: 8192 }, experience: { language: 'zh-CN' } };
  const inspect = (messages, stats) => {
    assert.doesNotMatch(JSON.stringify(messages), /PRIVATE/);
    assert.deepEqual(JSON.parse(messages[1].content.split('\n')[0]).心情与体力, stats);
  };
  for (const invalid of [false, true]) {
    const meters = { ...expected };
    if (invalid) {
      Object.assign(s.state.stats, { health: NaN, hygiene: Infinity, attachment: { label: 'PRIVATE' },
        boredom: -9, hydration: 101, PRIVATE_telemetry: { label: 'PRIVATE' } });
      for (const id of ['health', 'hygiene', 'attachment', 'boredom', 'hydration']) delete meters[id];
    }
    for (const kind of ['chat', 'awake', 'sleep']) {
      // Inspect the exact mobile transport payload and Electron's messages.
      let outbound;
      const link = new rules.Link({ config, now: () => midday, send: () => {}, request: async body => {
        outbound = body;
        return { ok: true, content: '{"steps":[]}' };
      } });
      await link.think(kind, s.state, '', '', { home: s.surroundings() });
      if(kind==='sleep'){
        assert.equal(outbound,undefined,'Without an eligible sleep review no state may leave the device');
        continue;
      }
      assert.doesNotMatch(JSON.stringify(outbound), /PRIVATE/);
      inspect(outbound.messages, meters);
      if (kind !== 'sleep') inspect(worldMind.request(desk, s.state, kind, config, midday).messages, meters);
    }
    assert.equal(s.state.stats.PRIVATE_futureMeter, 43, 'Request building must not rewrite a local save');
  }
}

function refusal(s, events, run, reason) {
  const xp = s.progress().xp, stats = { ...s.state.stats }, stock = { ...s.config.garden.stock };
  const count = events.length, total = s.state.totalInteractions;
  const result = run();
  assert.equal(result.notice, true);
  assert.equal(result.ok, false);
  assert.equal(result.changed, false);
  assert.equal(result.action, null);
  assert.equal(result.reply, reason);
  assert.equal(s.progress().xp, xp);
  assert.equal(s.state.totalInteractions, total);
  assert.deepEqual(s.state.stats, stats);
  assert.deepEqual(s.config.garden.stock, stock);
  assert.equal(events.length, count);
}

async function check({ id }) {
  for (const mode of ['room', 'busy']) {
    const { s, events, desk, cat } = fixture(id, mode);
    // A room that cannot accept a new journey must still enforce balance.
    assert.equal(s.onPerch(), true);
    if (mode === 'busy') assert.deepEqual(s.surroundings().items, []);
    for (const action of ['play', 'tease', 'run', 'hop', 'lovie', cat ? 'pom' : 'duck']) {
      refusal(s, events, () => s.interact(action), floor);
    }
    for (const text of ['跑起来', '跳一下']) refusal(s, events, () => s.chat(text), floor);
    for (const text of ['跳舞', '拜年']) refusal(s, events, () => s.chat(text), elsewhere);
    // Electron routes interaction and local chat through the same host.
    const host = { ...s.host(() => {}), roomBlock: (key, owner) => rules.roomBlock(desk, key, owner) };
    refusal(s, events, () => actions.interact(s.state, 'tease', null, host, midday), floor);
    refusal(s, events, () => actions.command(s.state, '跑', {}, 'run', host, midday), floor);
    s.chat('我好开心');
    assert.ok(rules.canPerch(events.at(-1).actionId));
    assert.doesNotMatch(events.at(-1).say, /转圈圈/);
    s.playImmediate({ actionId: 'fortune', source: 'festival', say: '新年快乐！',
      occasion: { id: 'spring' }, dur: 5200 });
    assert.ok(rules.canPerch(events.at(-1).actionId));
    assert.equal(events.at(-1).occasion.id, 'spring');
    assert.equal(events.at(-1).say, '新年快乐！');
    assert.equal(s.start({ action: 'pounce', seconds: 3 }, 'llm', midday, true), false);
    assert.equal(s.start({ action: 'dance', seconds: 3 }, 'auto', midday, true), false);
    desk.report({ perch: null });
    assert.equal(s.onPerch(), false);
    assert.equal(s.interact('play').ok, true);
    assert.equal(events.at(-1).actionId, 'play');
    refusal(s, events, () => s.interact('dance'), elsewhere);
  }
  for (const mode of ['overlay', 'off']) {
    const { s, events } = fixture(id, mode);
    assert.equal(s.surroundings(), undefined);
    assert.equal(s.interact('dance').ok, true);
    assert.equal(events.at(-1).actionId, 'dance');
  }
  const { s, events } = fixture(id);
  s.state.stats.fullness = 22;
  s.state.stats.hydration = 26;
  // Let each first stroke stand on its own. A shy animal is allowed to
  // dodge a second stroke, even when a human is allowed to offer one.
  const pats = fixture(id);
  assert.ok(pats.s.interact('pat', 'head').ok);
  assert.equal(pats.events.at(-1).actionId, 'pat');
  for (const action of ['feed', 'water', 'pet', 'sleep']) {
    assert.equal(s.interact(action, 'head').ok, true, id + ' ' + action);
    assert.equal(events.at(-1).actionId, action);
  }
  assert.ok(s.interact('blanket').ok);
  assert.equal(s.state.blanket, true);
  assert.equal(s.interact('play').ok, false);
  assert.equal(s.state.sleeping, true);
  assert.equal(events.at(-1).actionId, 'sleep');
  assert.equal(s.state.blanket, true);
  assert.ok(s.interact('wake').ok);
  assert.equal(s.state.sleeping, false);
  // Neither an unreachable target nor a delayed model answer can turn into
  // a performance at the wrong location.
  const active = fixture(id);
  const choose = active.desk.sense().items.find(i => i.type === 'rug').id;
  let finish;
  active.s.model = new rules.Link({
    config: { llm: { enabled: true }, autonomySeconds: 45 },
    now: () => midday, send: () => {},
    request: () => new Promise(done => { finish = () => done({ ok: true,
      content: JSON.stringify({ destination: choose, steps: ['hop'], reply: '我在呀。' }) }); })
  });
  const blocked = active.s.chat('猜猜窗外有什么');
  finish();
  const answer = await blocked;
  assert.equal(answer.reply, '我在呀。');
  assert.equal(answer.action, 'look');
  const changed = active.s.chat('那边的小花开了吗');
  active.s.home.inRoom = false;
  finish();
  const result = await changed;
  assert.equal(result.action, null);
  assert.equal(result.notice, true);
  assert.ok(active.events.every(e => e.actionId !== 'hop'));
}

(async () => {
  const real = Date.now;
  Date.now = () => midday;
  try {
    await checkMeterPrivacy();
    for (const breed of core.BREEDS) await check(breed);
    console.log('Room safety: private stats, 15 breeds, controls, dialogue, delayed journeys, care, sleep and overlay passed.');
  } finally { Date.now = real; }
})().catch(error => { console.error(error); process.exitCode = 1; });
