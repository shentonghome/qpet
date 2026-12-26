'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('../shared/petCore');
const actions = require('../shared/interaction');
const model = require('../shared/modelLink');
const { LocalSession } = require('../shared/localSession');
const { DesktopWorld } = require('../main/world');
const locale = require('../shared/locale');
globalThis.QPetLocale = locale;
require('../shared/commonLabels');
const midday = new Date(2026, 10, 8, 14).getTime();

function fixture(breed = 'siamese', roll = 0) {
  const s = new LocalSession({ now: () => midday, random: () => roll,
    publish: type => s.events.push(type) });
  s.events = [];
  assert.ok(s.adopt({ breed }));
  s.home = { enabled: true, inRoom: true, busy: false,
    available: () => !s.home.busy, sense: () => ({ room: 'living', items: [] }) };
  return s;
}

function checkNotice(result) {
  assert.equal(result.ok, false);
  assert.equal(result.refused, true);
  assert.equal(result.notice, true);
  assert.equal(result.changed, false);
  assert.equal(result.action, null);
  assert.ok(result.reply);
  for (const lang of Object.keys(locale.names).slice(1)) {
    assert.notEqual(locale.translate(result.reply, lang), result.reply, lang + ' ' + result.reply);
  }
}

function refused(s, run) {
  const snapshot = () => [s.state, s.keeper, s.revision, s.nextAction, s.queue, s.active, s.events, s.config.garden];
  const before = structuredClone(snapshot());
  const { active, queue } = s;
  const result = run();
  checkNotice(result);
  assert.deepEqual(snapshot(), before, 'An invitation declined in place cannot spend or reward anything');
  assert.equal(s.active, active);
  assert.equal(s.queue, queue);
  return result.reply;
}

function checkChoices() {
  for (const { id } of core.BREEDS) {
    const s = fixture(id);
    s.state.stats.energy = 10;
    for (const key of ['shake_hands', 'flex_paw', 'play', 'tease', 'roll', 'wave', 'run', 'hop']) {
      refused(s, () => s.interact(key));
    }
    for (const text of ['握手', '击掌', 'High five!', '陪我玩', '跑起来', '阿贝贝']) {
      refused(s, () => s.chat(text));
    }
    s.state.stats.energy = 85;
    assert.equal(s.chat('握手').action, 'shake_hands');
    assert.equal(s.interact('shake_hands').ok, true);
    refused(s, () => s.chat('再来一次'));
    refused(s, () => s.chat('握手'));
    s.now = () => midday + 31000;
    assert.equal(s.interact('shake_hands').ok, true);
    for (const inRoom of [false, true]) {
      s.home.inRoom = inRoom;
      s.home.enabled = !inRoom;
      s.state.stats.energy = 10;
      assert.equal(s.interact('shake_hands').ok, true);
      assert.equal(s.chat('击掌').action, 'flex_paw');
    }
  }
  const lazy = fixture('ragdoll', .9);
  refused(lazy, () => lazy.interact('shake_hands'));
  lazy.random = () => 0;
  refused(lazy, () => lazy.chat('握手'));
  assert.equal(fixture('golden', .9).chat('握手').action, 'shake_hands');
  for (const [breed, text] of [['calico', '摆个造型'], ['tuxedo', '搞个怪']]) {
    const s = fixture(breed, .999);
    refused(s, () => s.chat(text));
  }
  const rests = fixture('siamese', .8);
  rests.start({ action: 'loaf', seconds: 40 }, 'auto', midday, false);
  assert.match(refused(rests, () => rests.interact('play')), /舒服/);
  const s = fixture('orange');
  for (const [key, value] of [['mood', 10], ['fullness', 30], ['hydration', 10]]) {
    const stats = { ...s.state.stats };
    s.state.stats[key] = value;
    refused(s, () => s.chat('击掌'));
    s.state.stats = stats;
  }
  s.start({ action: 'groom', seconds: 8 }, 'auto', midday, false);
  refused(s, () => s.chat('击掌'));
  const toy = fixture('golden', .99);
  refused(toy, () => toy.chat('阿贝贝'));
  toy.random = () => 0;
  refused(toy, () => toy.interact('lovie'));
  toy.now = () => midday + 91000;
  assert.equal(toy.interact('lovie').action, 'lovie');
}

function checkAnswers() {
  const s = fixture('siamese', .999);
  s.state.stats.mood = 20;
  assert.ok(s.interact('pet', 'head').ok);
  assert.ok(s.interact('pat', 'head').ok);
  s.state.stats.fullness = s.state.stats.hydration = 12;
  assert.ok(s.interact('feed').ok);
  assert.equal(s.chat('喝水').action, 'water');
  assert.ok(s.interact('sleep').ok);
  assert.ok(s.interact('blanket').ok);
  refused(s, () => s.chat('握手'));
  assert.ok(s.state.sleeping && s.state.blanket);
  assert.ok(s.interact('wake').ok);

  const offered = fixture('golden', .999);
  offered.start({ action: 'flex_paw', seconds: 5 }, 'auto', midday, false);
  assert.equal(offered.interact('pat', 'offered').touch.style, 'highfive');
  offered.start({ action: 'hide_box', seconds: 5 }, 'auto', midday, false);
  assert.ok(offered.interact('hide_box', 'found').ok);
  assert.equal(offered.interact('hide_box', 'found').ok, false);
  offered.start({ action: 'bring_gift', seconds: 5 }, 'auto', midday, false);
  assert.ok(offered.interact('play').ok);

  const invited = fixture('siamese', .999);
  invited.state.intent = { type: 'invite_play', until: midday + 5000 };
  const brain = { source: 'llm', windowEnd: midday + 30000, attempt: { bid: 'invite_play', watch: 'play' } };
  invited.start({ action: 'invite', offer: 'invite_play', wait: 6, seconds: 5, brain }, 'llm', midday, false);
  assert.equal(invited.chat('好呀').action, 'tease');
  assert.equal(invited.state.life.exchanges.at(-1).answered, true);
  assert.equal(invited.state.pendingOffer, null);
  assert.equal(brain.observation.result, '实际回应 play');
  assert.equal(invited.chat('以后说松果就击掌').action, 'slow_blink');
  invited.state.stats.mood = 15;
  assert.equal(invited.chat('松果').action, 'flex_paw');
  assert.equal(invited.chat('别玩了').action, 'slow_blink');
  assert.equal(invited.state.intent.type, 'quiet');
}

function checkMobileJourney() {
  const s = fixture();
  s.model = { status: { ready: true }, available: () => { throw Error('Unexpected model call'); } };
  const id = s.config.habitat.items.find(item => item.type === 'rug').id;
  let arrive;
  s.home.visit = (target, callback) => {
    assert.equal(target, id);
    s.home.busy = true;
    arrive = callback;
    return true;
  };
  s.queue = [{ action: 'sit', seconds: 3, brain: { windowEnd: midday + 5000 } }];
  const plan = { destination: id, steps: [{ action: 'look', seconds: 4 }], windowEnd: midday + 30000 };
  assert.ok(s.travel(plan, 'llm'));
  refused(s, () => s.chat('握手'));
  refused(s, () => s.interact('play'));
  refused(s, () => s.chat('跳舞'));
  refused(s, () => s.chat('我有空了，握手'));
  s.home.busy = false;
  assert.ok(arrive());
  assert.equal(s.active.action, 'look');
  s.state.corrections = { meet: 'sit', until: midday + 40000 };
  s.state.intent = { type: 'quiet', until: midday + 40000 };
  s.home.busy = true;
  refused(s, () => s.chat('我有空了，握手'));
  s.home.busy = false;
  assert.equal(s.chat('我有空了，握手').action, 'shake_hands');
  assert.equal(s.state.corrections.until, 0);
  assert.equal(s.state.intent, null);
}

// Exercise the real IPC handler and desktop transitions without loading
// Electron, opening a window, accessing the network or writing a save.
async function checkDesktopJourney() {
  const s = fixture();
  const { state } = s;
  const desk = new DesktopWorld({ current: () => ({ state }), connected: () => true,
    send: () => {}, present: () => true, changed: () => {} });
  desk.set(true);
  const id = desk.sense().items.find(i => i.type === 'rug').id;
  let arrived = false;
  const visit = () => desk.requestVisit(id, midday + 45000, () => { arrived = true; });
  assert.ok(visit());
  const job = desk.arrival;
  const calls = [];
  const source = fs.readFileSync(require.resolve('../main/main.js'), 'utf8');
  const pick = name => source.match(new RegExp('(?:async )?function ' + name + '\\([^]*?\\n\\}'))[0];
  const ipc = source.match(/ipcMain\.handle\('qpet:chat',[^]*?\n  \}\);/)[0];
  let chat;
  const context = {
    require, Date, state, core, ...actions, desktopWorld: desk, timeline: { active: null },
    ipcMain: { handle: (_, handler) => { chat = handler; } },
    keeper: require('../shared/keeper'), dialogue: require('../shared/dialogue'), agency: require('../shared/agency'),
    parseCommand: core.parseCommand, desktopRoomBlock: (action, owner) => model.roomBlock(desk, action, owner),
    ...Object.fromEntries(['bumpCounter', 'memAdd', 'playImmediate', 'emitAction', 'beginSleepTimeline',
      'broadcastState', 'interruptBackground', 'credit', 'noteContact'].map(name => [name, () => calls.push(name)]))
  };
  vm.runInNewContext(['interactionHost', 'handleChat', 'handleInteract'].map(pick).join('\n') + '\n' + ipc, context);
  const before = structuredClone(state);
  checkNotice(await chat(null, '击掌'));
  checkNotice(context.handleInteract('shake_hands'));
  assert.equal(desk.arrival, job);
  assert.deepEqual(state, before);
  assert.deepEqual(calls, []);
  assert.ok(desk.finishVisit({ token: job.token, success: true, id }));
  assert.equal(arrived, true);
  assert.ok(visit());
  state.stats.hydration = 9;
  assert.equal((await chat(null, '喝水')).action, 'water');
  assert.equal(desk.arrival, null);
  assert.ok(calls.includes('interruptBackground') && calls.includes('credit'));
}

(async () => {
  const original = Date.now, random = Math.random;
  Date.now = () => midday;
  // Outside the world a husky may deliberately wave instead of high-fiving.
  // Fix that separate playful choice independently of the invitation draws.
  Math.random = () => .5;
  try {
    checkChoices();
    checkAnswers();
    checkMobileJourney();
    await checkDesktopJourney();
    console.log('World invitations passed: 15 pets, mood, repetition, care, promises, replies, mobile and desktop journeys.');
  } finally { Date.now = original; Math.random = random; }
})().catch(error => { console.error(error); process.exitCode = 1; });
