import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import interactions from '../shared/interaction.js';
import { Orbit } from '../renderer/orbit.js';
import { buildPet, disposePet } from '../renderer/petModel.js';
import { PetAnimator } from '../renderer/animator.js';
import { framePet, stagePixelRatio } from '../renderer/framing.js';
import { Blanket } from '../renderer/blanket.js';
import { Group, PerspectiveCamera, Vector3 } from '../renderer/three.js';

const now = new Date(2026, 10, 2, 14).getTime();
// Default high-DPI portraits and the larger world have separate pixel budgets.
assert.equal(stagePixelRatio(420, 720, 3, true), Math.sqrt(2250000 / (420 * 720)));
assert.equal(stagePixelRatio(420, 720, 3, true, 'auto', true), Math.sqrt(1660000 / (420 * 720)));
assert.ok(stagePixelRatio(2560, 1440, 2, true) < 0.8);
assert.equal(stagePixelRatio(255, 342, 2, true), 2);
assert.equal(stagePixelRatio(420, 720, 3, false), 3);
assert.ok(stagePixelRatio(2560, 1440, 2, true, 'battery') < 0.4);
const none = () => {};
const host = { active: null, bumpCounter: none, memAdd: none, playImmediate: none, emitAction: none,
  beginSleepTimeline: none, broadcastState: none, interruptBackground: none };
assert.equal(core.ACTIONS.loaf.name, '猫面包 · 全收');
assert.equal(core.ACTIONS.loaf_paws.name,'猫面包 · 揣手手');
assert.equal(new Set(Object.values(core.BLANKETS)).size, core.BREEDS.length);
for (const { id, species } of core.BREEDS) {
  const cat = species === 'cat';
  const s = core.createState(id);
  s.roomC = 12;
  const act = (cmd, part, t = now) => interactions.interact(s, cmd, part, host, t);
  assert.ok(!act('blanket').ok);
  act('sleep');
  const {cold, comfort} = core.mind.senses(s, now);
  const {mood,attachment} = s.stats;
  const bonus = act('blanket', 'cover');
  assert.ok(bonus.covered && bonus.reward);
  assert.ok(s.stats.attachment > attachment && s.stats.mood > mood);
  assert.ok(core.mind.senses(s,now).comfort > comfort);
  const firstMood = s.stats.mood, firstBond = s.life.bond;
  assert.ok(act('blanket', 'cover').covered);
  assert.ok(core.mind.senses(s, now).cold < cold);
  assert.ok(core.sanitizeState(s).blanket);
  for (let j = 0; j < 5; j++) assert.equal(act('pet', 'ear', now + j * 100).woke, false);
  assert.equal(s.sleepPats.count, 0);
  assert.ok(s.sleeping && s.blanket && s.activity === 'sleep');
  assert.equal(act('uncover').covered, false);
  assert.equal(act('blanket').reward,'');
  assert.equal(s.life.bond, firstBond+2); // A first ear rub also counts as care.
  assert.ok(s.stats.mood >= firstMood);
  for (const i of [1,2,3]) assert.equal(act('pat', 'paw', now + i * 800).woke, i === 3);
  assert.ok(!s.sleeping && !s.blanket);
  const profile = core.createState(id);
  assert.equal(core.lifeSummary(profile).ritual, '');
  profile.life.daysTogether = 8;
  profile.life.bond = 17;
  assert.ok(core.lifeSummary(profile).ritual);
  const plan = core.localPlanSteps(profile, now, 45, () => 0);
  assert.equal(plan.kind, 'ritual', id);
  assert.deepEqual(plan.steps.map((x) => x.action), cat
    ? ['slow_blink', 'nuzzle', 'loaf'] : ['welcome_wag', 'flex_paw', 'chin_rest']);
  for (const step of plan.steps) assert.ok(core.applyAction(profile, step.action, now, { autonomy: true }).ok);
  assert.notEqual(core.localPlanSteps(profile, now + 400000, 45, () => 0).kind, 'ritual');
  const moves = core.getBreedPlanActions(id);
  assert.equal(moves.includes('chin_rest'), !cat);
  assert.equal(moves.includes('stalk'), cat);
  profile.preferences = { quiet: true };
  assert.ok(!core.planAllowed(profile,'dance',now));
  profile.preferences.quiet = false;
  profile.behavior = {actionId: 'lie', endsAt: now + 45000};
  assert.equal(interactions.continueRest(profile, 'pet', now).action, 'lie');
  assert.equal(!!interactions.continueRest(profile, 'play', now), cat);

  const pet = buildPet(id);
  const clock = { t: 0 };
  const a = new PetAnimator(pet.rig, pet, () => clock.t);
  const tick = (n) => { for (let i = 0; i < n; i++) { clock.t += 1 / 30; a.update(1 / 30); } };
  const camera = new PerspectiveCamera(26, 0.79, 0.1, 80);
  for (const base of ['sit', 'stand', 'lie', 'sunbathe', 'curl', ...(cat?['loaf','loaf_paws']:['chin_rest'])]) {
    a.play(base, 50000, '', { mode: 'hold' });
    tick(58);
    const neutral = a.lastPose;
    for (const key of ['pet', 'pat', 'gaze', 'heal']) {
      a.play(key, 2500, '', { touch: ['pet', 'pat'].includes(key) ? { part: 'chin' } : null });
      tick(32);
      assert.equal(a.layer.base, base);
      for (const channel of ['stand','lie','loaf','cuffs','curl']) assert.equal(a.lastPose[channel], neutral[channel]);
      tick(51);
      assert.equal(a.action, base);
    }
    for (const aspect of [0.46, 0.85, 1.33, 2.18]) {
      for (const yaw of [-2, -0.87, 0, 0.58, 1.7, 3.14]) {
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        const view = { orbitYaw: yaw, orbitPitch: yaw === 1.7 ? 0.83 : 0 };
        framePet(camera, a, 1 / 30, view);
        camera.updateMatrixWorld();
        const point = pet.rig.head.getWorldPosition(new Vector3()).project(camera);
        assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y)) < 0.93, [id, base, aspect, yaw, point.toArray()].join(' '));
        const orbit = new Orbit(view);
        orbit.rotate(298, 90, 250);
        orbit.reset();
        assert.ok(!view.orbitYaw && !view.orbitPitch);
      }
    }
  }
  // Follow a high butterfly, then a ladybug on the ground, without getting up.
  a.play(cat ? 'loaf' : 'chin_rest', 16000, '', {mode:'hold'});
  tick(48);
  framePet(camera, a, 1 / 30, {});
  const resting = a.lastPose;
  for (const ty of [-0.8, 0.8]) {
    a.triggerNotice(0.24, ty, true);
    tick(19);
    assert.ok(ty * a.lastPose.gazeY < -0.07, id + ' visitor eye line');
    if (ty < 0) assert.ok(a.lastPose.nod < -0.42, id + ' visitor lift');
    else assert.ok(a.lastPose.nod > 0.02, id + ' visitor lowering');
    assert.equal(a.lastPose.lie, resting.lie);
    assert.equal(a.lastPose.loaf, resting.loaf);
  }
  tick(67);
  assert.ok(!a.watching);
  for (const key of ['run','hop','dance','wander']) {
    a.play(key, 5000);
    tick(38);
    a.play('pet', 2400, '', { touch: { part: 'ear' } });
    tick(6);
    assert.ok(!a.layer && a.motionU === 0, key + ' hand too early');
    tick(32);
    assert.ok(a.lastPose.jump === 0 && a.lastPose.stand === 0 && a.motionU > 0);
  }
  const root = new Group(), quilt = new Blanket(root);
  a.setModifiers({ sleeping: true, blanket: true });
  a.play('sleep', 60000);
  for (let i = 0; i < 66; i++) { tick(1); quilt.update(a, 1 / 30); }
  assert.ok(quilt.sheet.visible && a.quiltWeight === 1);
  assert.ok(quilt.sheet.geometry.attributes.position.array.every(Number.isFinite));
  for (const id of ['pat', 'pet']) {
    a.play(id, 1800, '', { touch: { part: 'chin', style: 'asleep' } });
    tick(30);
    assert.ok(a.lastPose.sleep > 0.99 && !a.lastPose.eyes && !a.lastPose.jaw && a.quiltWeight === 1);
    tick(31);
    assert.equal(a.action, 'sleep');
  }
  a.setModifiers({ sleeping: false, blanket: false });
  a.play('wake', 2200);
  for (let i = 0; i < 40; i++) { tick(1); quilt.update(a, 1 / 30); }
  assert.ok(!quilt.sheet.visible && !a.quiltWeight);
  disposePet({group: root});
  disposePet(pet);
}
console.log('Layers: all companions, postures, tool interruption, growth rituals, orbit, warm blankets and sleep passed.');
