// Run with a recent Node (18+). Uses the shipped Three.js module and a
// controlled clock, with no Electron window, home directory or network access.
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import core from '../shared/petCore.js';
import { PerspectiveCamera, Vector3 } from '../renderer/three.js';
import { buildPet, disposePet, PET_MODELS } from '../renderer/petModel.js';
import { PetAnimator } from '../renderer/animator.js';
import { lowestVertex } from '../renderer/rigBounds.js';
import { framePet, hitsPet } from '../renderer/framing.js';

const commands = {
  站起来: 'stand',
  走一走: 'wander',
  跑起来: 'run',
  蹦一蹦: 'hop',
  舔舔爪子: 'groom',
  挠挠痒: 'scratch',
  抖抖毛: 'shake',
  挥挥手: 'wave',
  眨一只眼: 'wink',
  眨眨眼: 'slow_blink',
  母鸡蹲: 'loaf',
  猫面包: 'loaf',
  农民踹: 'loaf_paws',
  揣手手: 'loaf_paws',
  下巴枕爪: 'chin_rest',
  摇尾迎接: 'welcome_wag',
  跳支舞: 'dance',
  扑光点: 'stalk',
  贴贴: 'nuzzle',
  吐舌头: 'blep',
  动动耳朵: 'listen',
  歪歪头: 'head_tilt'
};

for (const [phrase, key] of Object.entries(commands)) {
  assert.equal(core.parseCommand(phrase), key);
  assert.ok(core.INTERACTIVE_LIST.includes(key));
}
for (const phrase of ['发呆', '傻笑', '我刚刚跑步回来']) assert.equal(core.parseCommand(phrase), null);
assert.deepEqual(Object.keys(PET_MODELS).sort(), core.BREEDS.map((b) => b.id).sort());

function checkPlanner(id, species) {
  const state = core.createState(id, 'Q');
  const specific = species === 'dog' ? 'blep' : 'loaf';
  const other = species === 'dog' ? 'loaf' : 'blep';
  assert.equal(core.speciesCommand(id, other), species === 'dog' ? 'lie' : 'wink');
  assert.equal(core.speciesCommand(id, specific), specific);
  const gestures = ['stand', 'run', 'wave', 'wink', 'scratch', specific, 'listen', 'shake'];
  const pool = core.getBreedPlanActions(id);
  assert.ok(!pool.includes(other) && !core.getBreedToolActions(id).includes(other));
  assert.equal(core.applyAction(state, other).ok, false);
  assert.equal(
    core.normalizePlanSteps([{ action: other, seconds: 40 }], { breed: id, windowSec: 60 }).steps.length,
    0
  );
  assert.ok(pool.includes(species === 'cat' ? 'meow' : 'bark'));
  assert.ok(!pool.includes(species === 'cat' ? 'bark' : 'meow'));
  for (const key of gestures) {
    assert.ok(pool.includes(key), id + '/' + key);
    const raw = { action: key, mode: core.ACTIONS[key].kind, seconds: 4 };
    const plan = core.normalizePlanSteps([raw], { breed: id, windowSec: 40 });
    assert.equal(plan.steps[0].action, key);
    assert.equal(plan.steps[0].mode, raw.mode);
  }
  state.stats.boredom = 90;
  const seen = new Map();
  let seed;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  // A single 600-plan sample can miss a rare gesture on a quiet breed.
  // Test multiple independent streams and require recurring appearances.
  for (const initial of [325, 7301, 18616, 901]) {
    seed = initial;
    for (let i = 0; i < 600; i++) {
      for (const step of core.localPlanSteps(state, Date.now(), 45, random).steps) {
        assert.ok(pool.includes(step.action), id + '/' + step.action);
        seen.set(step.action,(seen.get(step.action)||0)+1);
      }
    }
  }
  for (const key of gestures) assert.ok(seen.get(key)>=2, id + ' rarely scheduled ' + key);
  state.stats.energy = 8;
  assert.equal(core.applyAction(state, 'run').action, 'refuse');
  state.sleeping = true;
  assert.deepEqual(
    core.localPlanSteps(state, Date.now(), 60, random).steps.map((s) => s.action),
    ['sleep']
  );
}

const distinct = new Set(),
  expressions = new Set();
function checkModel(pet) {
  const { breed: id, rig } = pet;
  const actions = ['idle', ...Object.keys(core.ACTIONS)].filter((key) => core.speciesCommand(id, key) === key);
  const camera = new PerspectiveCamera(26, 240 / 350, 0.1, 80);
  const view = { tx: 0, ty: 0, tz: 0, phi: 0, theta: 0, dist: 0 };
  let time = 1;
  const a = new PetAnimator(rig, pet, () => time);
  const accents={pretty_pose:'wink',cheek_fluff:'cheekBrush',air_catch:'airTap',paw_mystery:'give'};
  let accent=0;
  const step = (dt) => {
    time += dt;
    a.update(dt);
    // Inspect every simulated frame, including interruptions, before the
    // slower mesh and camera checks at the per-clip sampling points.
    const p = a.lastPose;
    if(accents[a.action])accent=Math.max(accent,p[accents[a.action]]);
    if(a.action!=='wink' && a.action!=='pretty_pose')assert.equal(p.wink,0,id+' stray wink during '+a.action);
    for (const leg of rig.legs) {
      const { front, base, joint, wrist, foot } = leg;
      if (!front || p.loaf > 0.005 || p.lie > 0.2 || p.bow > 0.3 || Math.cos(p.flip) < 0.9) continue;
      const lengthRatio = base.distanceTo(joint) / joint.distanceTo(wrist);
      assert.ok(lengthRatio > 0.51 && lengthRatio < 1.55, id + '/' + a.action + ' limb proportions ' + lengthRatio);
      if (foot.position.y > 0.184 || p.jump > 0) continue;
      const axis = wrist.clone().sub(base).normalize();
      const bend = joint.clone().sub(base);
      bend.addScaledVector(axis, -bend.dot(axis));
      assert.ok(bend.z < 0, id + '/' + a.action + ' planted elbow turned forward');
      assert.ok(Math.abs(bend.x) < 0.136, id + '/' + a.action + ' planted elbow buckled');
    }
    framePet(camera, a, dt, view);
    rig.root.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
  };
  const play = (name, ms = 3500, mode = 'once') => a.play(name, ms, name, { mode });
  a.nextBlink = 1e6;
  a.nextEar = [1e6, 1e6];
  a.habits.next = 1e6;
  assert.deepEqual(Object.keys(a.moves.actions).sort(), actions.slice().sort());
  distinct.add(a.moves.actions);
  expressions.add(a.moves.expression);
  let low = Infinity;
  const faces = new Set();
  const tailInBody = new Vector3();
  const wavingLeg = rig.legs.find((leg) => leg.front && leg.s < 0);
  const supports = rig.legs.filter((leg) => leg !== wavingLeg);
  const plantedFront = supports.find((leg) => leg.front);
  let restingForearm;
  let planted;
  const verify = (label) => {
    const { joint, wrist, foot } = wavingLeg;
    if (a.action === 'idle') {
      restingForearm = joint.distanceTo(wrist);
      planted = supports.map((leg) => leg.foot.position.clone());
    }
    if (a.action === 'wave' && !a.blendFrom) {
      supports.forEach((leg, i) => {
        assert.ok(leg.foot.position.distanceTo(planted[i]) < 0.002, id + ' wave moved a supporting paw');
      });
      if (a.lastPose.wave > 0.01) {
        // At elbow height, check both the front and side views of the support leg.
        const { base, joint: elbow, wrist: heel } = plantedFront;
        const axis = base.clone().lerp(heel, (base.y - elbow.y) / (base.y - heel.y));
        assert.ok(Math.abs(elbow.x - axis.x) < 0.03, id + ' supporting elbow buckled sideways');
        assert.ok(elbow.z < axis.z, id + ' supporting elbow bent forward');
      }
      const forearm = wrist.clone().sub(joint);
      assert.ok(Math.abs(forearm.length() - restingForearm) < 0.01, id + ' wave stretched the forearm');
      if (a.lastPose.wave > 0.99) {
        assert.ok(rig.head.position.x > 0.15 && rig.chest.position.x > 0.1, id + ' wave missing weight shift');
        assert.ok(foot.position.z > 1.1, id + ' wave missing forward reach');
        const toes = new Vector3(0, 0, 1).applyQuaternion(foot.quaternion);
        assert.ok(forearm.angleTo(toes) < Math.PI / 6, id + ' wave bent the paw back');
      }
    }
    // Both the tail centreline and the drawn curve start inside the hip.
    rig.torso.worldToLocal(rig.kit.localToWorld(tailInBody.copy(rig.tail[0])));
    assert.ok(
      Math.hypot(tailInBody.x / 0.849, tailInBody.y, tailInBody.z / 0.792) < 0.93,
      label + ' detached tail'
    );
    assert.ok(rig.tail[0].distanceTo(rig.tail[1]) < 0.84, label + ' tail root');
    const y = lowestVertex(rig);
    assert.ok(Number.isFinite(y) && y >= -0.08, `${id}/${label} ground: ${y}`);
    assert.ok(Object.values(a.lastPose).every(Number.isFinite), label);
    assert.ok(camera.matrixWorld.elements.every(Number.isFinite), label);
    const head = rig.head.getWorldPosition(new Vector3()).project(camera);
    assert.ok(Math.abs(head.x) < 0.9 && Math.abs(head.y) < 0.9, `${id}/${label} framing`);
    assert.ok(hitsPet(camera, rig, head.x, head.y), `${id}/${label} click`);
    low = Math.min(low, y);
    faces.add(a.expression);
  };
  for (const action of actions) {
    const def = core.ACTIONS[action];
    const ms = def?.dur || 2000;
    play(action, ms, def?.kind || 'once');
    a.wanderDir = 1;
    const samples = action === 'roll' ? 64 : 8;
    accent=0;
    for (let n = 0; n < samples; n++) {
      const target = a.start + ((n + 0.5) * ms) / 1000 / samples;
      while (target - time > 1 / 30) step(1 / 30);
      step(target - time);
      assert.equal(a.action, action);
      verify(action + '@' + n);
    }
    if(Object.hasOwn(core.getBreed(id).personalMoves,action)){
      assert.ok(accent>(action==='air_catch'?.4:.9),id+' missing motion in '+action);
      assert.equal(a.lastPose.wink,0,id+' held a wink after the pose');
    }
  }
  // Interrupt a gesture, even in the middle of another transition. Confirm
  // continuity at the exact cut, including the folded hind leg and the face.
  for (const [name, frames] of [
    ['sit', 30],
    ['scratch', 46],
    ['wave', 5],
    ['run', 39],
    ['roll', 55],
    ['dig', 90],
    ...(!rig.S.dog
      ? [
          ['loaf', 40],
          ['lie', 18],
          ['loaf', 17]
        ]
      : []),
    ['groom', 74],
    ['stand', 28]
  ]) {
    const prev = a.lastPose,
      position = rig.legs.map((l) => l.foot.position.clone());
    play(name);
    step(0.0001);
    for (const k of [
      'loaf',
      'lie',
      'stand',
      'yaw',
      'tilt',
      'eyes',
      'jaw',
      'tongue',
      'scratch',
      'waveShift',
      'waveReach',
      'digReach',
      'wash'
    ]) {
      assert.ok(Math.abs(a.lastPose[k] - prev[k]) < 0.001, `${id}/${name} cut: ${k}`);
    }
    rig.legs.forEach((l, j) =>
      assert.ok(position[j].distanceTo(l.foot.position) < 0.002, `${id}/${name} paw ${j}`)
    );
    for (let i = 0; i < frames; i++) step(1 / 30);
  }
  play('groom', 10000, 'loop');
  for (let i = 0; i < 150; i++) step(1 / 30);
  assert.ok(a.lastPose.wash > 0.95);
  const phase = a.lastPose.lick;
  play('groom', 10000, 'loop');
  step(0.0001);
  assert.ok(Math.abs(a.lastPose.lick - phase) < 0.005, 'repeated loop should preserve lick phase');
  a.setModifiers({ sleeping: true });
  for (let i = 0; i < 45; i++) step(1 / 30);
  assert.equal(a.action, 'sleep');
  assert.ok(a.lastPose.eyes < 0.001 && a.lastPose.tongue < 0.001);
  const sleepYaw = a.lastPose.look;
  play('pat', 900);
  for (let i = 0; i < 23; i++) step(1 / 30);
  assert.ok(a.lastPose.eyes === 0 && Math.abs(a.lastPose.look - sleepYaw) < 0.01);
  a.setModifiers({ sleeping: false });
  play('wake', 2000);
  for (let i = 0; i < 96; i++) step(1 / 30);
  assert.equal(a.action, 'idle');
  assert.ok(a.lastPose.eyes > 0.8);
  assert.ok(!hitsPet(camera, rig, -0.98, 0.99));
  // Involuntary gestures continue through held poses but stay out of sleep.
  a.habits.next = 0;
  a.nextBlink = time;
  a.nextEar = [time, time + 0.24];
  const chestY = rig.chest.position.y;
  step(0.01);
  assert.ok(a.habits.current && a.moves.habits.choices.includes(a.habits.current.kind));
  step(0.085);
  assert.ok(a.blinkStart > 0 && a.earStart[0] > 0 && a.earAmp[0] >= 0.06);
  for (let i = 0; i < 13; i++) step(1 / 30);
  assert.notEqual(chestY, rig.chest.position.y);
  a.setModifiers({ sleeping: true });
  step(1 / 30);
  assert.equal(a.habits.current, null);
  for (let i = 0; i < 35; i++) step(1 / 30);
  assert.equal(a.action, 'sleep');
  assert.ok(a.lastPose.eyes < 0.001);
  assert.equal(faces.size, 19);
  console.log(`${id}: ${actions.length} poses, ${faces.size} expressions, minimum y=${low.toFixed(3)}`);
}
// Seeded gesture coverage assumes daytime activity. Nighttime favors quiet poses.
const noon = new Date(2026, 1, 12, 12).getTime();
const clock = mock.method(Date, 'now', () => noon);
try {
  for (const { id, species } of core.BREEDS) checkPlanner(id, species);
} finally {
  clock.mock.restore();
}
for (const { id } of core.BREEDS) {
  const pet = buildPet(id);
  try {
    checkModel(pet);
  } finally {
    disposePet(pet);
  }
}
assert.equal(distinct.size, core.BREEDS.length);
assert.equal(expressions.size, core.BREEDS.length);
