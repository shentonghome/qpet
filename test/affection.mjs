import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import { typingDetectStep } from '../main/typing.js';
import platform from '../shared/platform.js';
import { createShortcuts } from '../main/shortcuts.js';
import { buildPet, disposePet } from '../renderer/petModel.js';
import { PetAnimator } from '../renderer/animator.js';
import { framePet } from '../renderer/framing.js';
import { PerspectiveCamera } from '../renderer/three.js';

// Repeated samples with an idle counter of zero used to trigger curiosity.
function samples(make, n = 50) {
  let prev = null;
  const rows = [];
  for (let i = 0; i < n; i++) {
    prev = typingDetectStep(prev, {
      cursor: { x: 200, y: 60 },
      idleSec: 0,
      now: 20000 + i * 200,
      ...make(i)
    });
    rows.push(prev.active);
  }
  return rows;
}
const advancing = (i) => ({ caret: { x: 150 + 9 * i, y: 130 } });
for (const [scenario, make] of [
  ['wheel, no provider', () => ({})],
  ['stationary cursor', () => ({ caret: { x: 88, y: 44 } })],
  ['scroll', (i) => ({ caret: { x: 66, y: 32 + i * 12 } })],
  ['click then stop', (i) => ({ caret: { x: i > 9 ? 84 : 66, y: 32 } })],
  ['repaint jitter', (i) => ({ caret: { x: i % 2 ? 32 : 35, y: 44 } })],
  ['pure mouse movement', (i) => ({ ...advancing(i), cursor: { x: 4 * i, y: 51 } })],
  ['drag to select', (i) => ({ ...advancing(i), cursor: { x: i, y: 51 } })],
  ['stale events', (i) => ({ ...advancing(i), idleSec: 4 })],
  ['own chat', (i) => ({ ...advancing(i), ownInput: true })],
  ['sleep', (i) => ({ ...advancing(i), sleeping: true })],
  ['lock', (i) => ({ ...advancing(i), locked: true })]
])
  assert.ok(!samples(make).some(Boolean), scenario);
const input = samples(advancing);
assert.equal(input.indexOf(true), 6);
assert.equal(samples((i) => ({ ...advancing(i), ownInput: i === 9 }))[9], false);
const stops = samples((i) => (i < 10 ? advancing(i) : { idleSec: 4 }));
assert.ok(stops[12] && !stops.at(-1));

const now = Date.now() - 60000;
const c = core.createState('siamese');
assert.deepEqual(core.lifeSummary(c).lastCare, {});
for (const [i, action] of ['feed', 'water', 'bathe'].entries()) {
  const t = now + i * 500;
  assert.ok(core.applyAction(c, action, t).ok);
  assert.equal(core.lifeSummary(c).lastCare[action], t);
  assert.equal(core.applyAction(c, action, t + 1).ok, false);
  assert.equal(core.lifeSummary(c).lastCare[action], t);
}
const bond = c.life.bond;
c.stats.fullness = 24;
core.applyAction(c, 'feed', now + 6000);
assert.equal(c.life.bond, bond);
assert.equal(c.life.lastCare.feed, now + 6000);
const saved = structuredClone(c);
delete saved.life.lastCare;
saved.lastScoopAt = now - 1300;
const incomplete = structuredClone(saved);
delete incomplete.lastMealAt;
incomplete.lastBatheAt = 0;
assert.deepEqual(core.sanitizeState(incomplete).life.lastCare, {
  water: c.life.lastCare.water,
  scoop: now - 1300
});
assert.deepEqual(core.sanitizeState({ lastScoopAt: now - 930 }).life.lastCare, { scoop: now - 930 });
const restored = core.sanitizeState(saved);
assert.deepEqual(restored.life.lastCare, { ...c.life.lastCare, scoop: now - 1300 });
core.resumeCare(restored, now + 6200, now + 38000);
assert.equal(core.lifeSummary(restored).lastCare.feed, now + 6000);
const newPet = core.createState('orange');
delete newPet.life.lastCare;
assert.deepEqual(core.sanitizeState(newPet).life.lastCare, {});
c.life.bond = 100;
const start = new Date(2022, 0, 1, 12);
for (let i = 0; i < 600; i++) {
  core.recordCare(c, 'chat', +start);
  start.setDate(start.getDate() + 1);
}
const mature = core.lifeSummary(core.sanitizeState(c));
assert.equal(mature.bond, 1300);
assert.equal(mature.level, 131);
assert.ok(mature.size <= 1);
assert.ok(mature.journal.length <= 12);

const callbacks = new Map();
const ids = [];
const mock = createShortcuts(
  {
    register(key, fn) {
      if (key === 'Ctrl+Alt+2') return false;
      callbacks.set(key, fn);
      return true;
    },
    unregister: (key) => callbacks.delete(key)
  },
  (id) => ids.push(id)
);
mock.enable(true);
assert.equal(mock.info().filter((o) => !o.available).length, 1);
callbacks.get('Ctrl+Alt+1')();
callbacks.get('Ctrl+Alt+1')();
assert.ok(!callbacks.has('Ctrl+Alt+Shift+D'));
mock.enable(true,true);
callbacks.get('Ctrl+Alt+Shift+D')();
assert.deepEqual(ids, ['feed', 'debug']);
mock.stop();
assert.equal(callbacks.size, 0);

for (const [text, id] of [
  ['看着我', 'gaze'],
  ['和我对视', 'gaze'],
  ['碰鼻尖', 'nose_touch'],
  ['躲猫猫', 'hide_box'], ['peekaboo','peekaboo'],
  ['别盯着我', null],
  ['看看我的代码', null]
])
  assert.equal(core.parseCommand(text), id, text);

const unique = new Set();
for (const { id } of core.BREEDS) {
  const s = core.createState(id);
  const list=platform.clips(core,id);
  const preview=list.filter(x=>x.group!=='guest').map(x=>x.id);
  assert.deepEqual(list.filter(x=>x.group==='guest').map(x=>x.id),Object.keys(platform.guests));
  assert.deepEqual(preview.sort(), [...new Set([...core.getBreedToolActions(id), 'sneeze','carried'])].sort());
  for (const name of ['gaze', 'peekaboo', 'nose_touch']) {
    assert.ok(core.getBreedPlanActions(id).includes(name));
    assert.ok(core.planAllowed(s, name, now));
    for (const fields of [
      { preferences: { quiet: true } },
      { doze: { end: now + 100 } },
      { sleeping: true },
      { waitingPlay: now + 100 },
      { waking: { end: now + 50 } },
      { sick: true }
    ]) {
      assert.equal(core.planAllowed({ ...s, ...fields }, name, now), false);
    }
  }
  const got = core.applyAction(s, 'gaze', now, { autonomy: true });
  assert.ok(got.ok && !core.planAllowed(s, 'gaze', now + 8000));
  assert.ok(core.planAllowed(s, 'gaze', now + 151000));
  assert.equal(s.life.bond, 0);
  const pet = buildPet(id);
  let t = 0;
  const actor = new PetAnimator(pet.rig, pet, () => t);
  actor.setModifiers(s, core.lifeSummary(s), core.mind.senses(s));
  actor.setPresence({ rest: { yaw: 0.4, pitch: 0.12 } });
  actor.setPointer(-1, 1);
  actor.play('gaze', 8200);
  const view = { tx: 0, ty: 0, tz: 0, theta: 0, phi: 0, dist: 0 };
  const camera = new PerspectiveCamera(26, 240 / 350, 0.1, 80);
  for (let i = 0; i < 96; i++) {
    t += 1 / 30;
    actor.update(1 / 30);
    framePet(camera, actor, 1 / 30, view);
  }
  const p = actor.lastPose;
  // Switching to a mini window mid-greeting must use the same full-body
  // framing as the exact pose without a close-up cue.
  const mini=new PerspectiveCamera(26,88/112,.1,80);
  const previous=p.closeUp;
  p.closeUp=0;
  framePet(mini,actor,1/30,{fullBody:true});
  const expected=mini.position.clone();
  p.closeUp=1;
  framePet(mini,actor,1/30,{fullBody:true});
  assert.ok(expected.distanceTo(mini.position)<1e-6,id);
  p.closeUp=previous;
  assert.ok(Math.abs(view.theta) < 0.02 && Math.abs(p.look) < 0.085 && Math.abs(p.yaw) < 0.025, id);
  unique.add([p.tilt, p.headZ, p.close, p.wag, p.jaw].map((v) => v.toFixed(3)).join(':'));
  if (id === 'husky') assert.ok(p.jaw > 0.38 && p.smile > 1 && p.tongue === 0);
  disposePet(pet);
}
assert.equal(unique.size, core.BREEDS.length);
console.log(
  'Affection: distinct gazes for every companion, cooldown, quiet conditions, care timestamps, Lv.131, persistent preview list, shortcut conflicts and false typing triggers passed.'
);
