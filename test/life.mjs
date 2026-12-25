// Offline checks: elapsed time, diary migration, contact picking, table props and greetings.
import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import { PerspectiveCamera, Scene, Vector3 } from '../renderer/three.js';
import { PetAnimator } from '../renderer/animator.js';
import { buildPet, disposePet } from '../renderer/petModel.js';
import { contactAt, contactWorld } from '../renderer/contact.js';
import { framePet } from '../renderer/framing.js';
import { Accessories } from '../renderer/accessories.js';
import { pupilWidth } from '../renderer/rhythm.js';
import { lowestVertex } from '../renderer/rigBounds.js';
import { Handoff, greetingKind } from '../renderer/handoff.js';

const hour = 3600000;
const today = new Date(new Date().getFullYear() - 1, 5, 7, 12).getTime();
const yesterday = today - 24 * hour;
const legacy = core.sanitizeState({
  pet: { breed: 'british', name: '豆豆' },
  lastTick: yesterday,
  stats: { fullness: 41 },
  memory: { items: [] }
});
assert.equal(legacy.stats.fullness, 41);
assert.equal(legacy.stats.energy, 72);
assert.equal(legacy.pet.name, '豆豆');
assert.equal(core.lifeSummary(legacy, today).days, 2);
core.visit(legacy, today);
core.visit(legacy, today);
assert.equal(legacy.life.daysTogether, 2);
core.applyAction(legacy, 'feed', today);
const meal = legacy.lastMealAt;
core.resumeCare(legacy, today + hour, today + 48 * hour);
assert.equal(legacy.lastMealAt, meal);
assert.equal(core.careStatus(legacy, today + 48 * hour).hoursSinceMeal, 1);
assert.equal(core.lifeSummary(legacy, today + 48 * hour).days, 4);
core.applyAction(legacy, 'feed', today + 49 * hour);
assert.equal(core.careStatus(legacy, today + 49 * hour).hoursSinceMeal, 0);
const day1 = legacy.life.bond;
core.recordCare(legacy, 'feed', today + 49 * hour);
assert.equal(legacy.life.bond, day1, 'repeated care is not a second daily milestone');
core.recordCare(legacy, 'chat', today + 49 * hour);
assert.ok(legacy.life.bond > day1);
const after = core.sanitizeState(JSON.parse(JSON.stringify(legacy)));
assert.equal(after.life.bond, legacy.life.bond);
assert.deepEqual(after.life.memories, legacy.life.memories);
assert.equal(core.lifeSummary(after, today + 48 * 24 * hour).stage, '成年');
assert.equal(core.lifeSummary(after, today + 400 * 24 * hour).bond, after.life.bond);
assert.equal(core.touchResponse(after, 'tail', false, today).touch.style, 'dislike');
assert.equal(core.touchResponse(after, 'paw', true, today + 1).action, 'refuse');
assert.equal(core.touchResponse(after, 'head', false, today + 2).touch.style, 'shy');
assert.equal(core.lifeSummary(after, today).favorite, 'head');
assert.ok(core.describeState(after, today).includes('常被摸脑袋'));
assert.equal(core.friendlyReply(after, '今天好累', today)[0], 'rub');
assert.equal(core.parseCommand('击掌'), 'flex_paw');
assert.ok(core.BREEDS.some((b) => b.id === 'american'));
for (const region of Object.keys(core.PARTS)) {
  const response = core.touchResponse(core.createState('siamese'), region, false, today);
  assert.equal(response.touch.style, 'cuddle');
}
assert.ok(pupilWidth(12, 65, 0, false) < 0.2);
assert.ok(pupilWidth(22, 65, 0, false) > 0.94);
assert.ok(pupilWidth(8, 90, 1, false) > pupilWidth(8, 35, -0.4, false));
assert.equal(pupilWidth(12, 75, 0.6, true), 1);

const kitten = core.createState('american');
kitten.life.met = today;
assert.ok(core.lifeSummary(kitten, today).size < core.lifeSummary(kitten, today + 14 * 24 * hour).size);
assert.equal(core.lifeSummary(kitten, today + 30 * 24 * hour).size, 1);
assert.equal(core.friendlyReply(kitten, '还记得我们吗', today)[0], 'head_tilt');
core.applyAction(kitten, 'water', today);
assert.match(core.friendlyReply(kitten, '共同回忆', today)[1], /第一次喝你倒的水/);
core.applyAction(kitten, 'sleep', today);
core.resumeCare(kitten, today + hour, today + 25 * hour);
assert.equal(kitten.sleepSince, today + 24 * hour);
assert.equal(core.careStatus(kitten, today + 25 * hour).hoursSinceDrink, 1);
for (const ms of [0, 3200, 5300, 5500])
  assert.equal(core.registerPat(kitten, today + 25 * hour + ms).woke, false);
assert.equal(core.registerPat(kitten, today + 25 * hour + 5800).woke, true);
assert.equal(kitten.sleepSince, 0);
assert.ok(!core.getBreedToolActions('golden').includes('tease'));
const scene = new Scene(),
  camera = new PerspectiveCamera(26, 240 / 350, 0.1, 80);
function stage(id) {
  const pet = buildPet(id);
  const time = { t: 0 };
  scene.add(pet.group);
  const a = new PetAnimator(pet.rig, pet, () => time.t);
  a.nextBlink = a.nextEar[0] = a.nextEar[1] = a.habits.next = 1e6;
  const view = { tx: 0, ty: 0, tz: 0, dist: 0, phi: 0, theta: 0 };
  function step(t) {
    time.t = t;
    a.update(1 / 30);
    framePet(camera, a, 1 / 30, view);
    camera.updateMatrixWorld();
    pet.group.updateMatrixWorld(true);
  }
  return { pet, time, a, view, step };
}
for (const { id, species } of core.BREEDS) {
  const { pet, a, step, time } = stage(id),
    rig = pet.rig;
  const props = new Accessories(scene, species === 'dog');
  const fresh = core.createState(id);
  a.setModifiers(fresh, core.lifeSummary(fresh));
  step(0);
  const found = new Set();
  for (let x = -0.88; x < 0.96; x += 0.105)
    for (let y = -0.73; y < 0.9; y += 0.104) {
      const hit = contactAt(camera, rig, x, y);
      if (!hit) continue;
      const pos = contactWorld(hit, rig, hit.part).project(camera);
      assert.ok(Math.hypot(x - pos.x, y - pos.y) < 1e-5, id + ' contact offset');
      found.add(hit.part);
    }
  // The body must occlude the base of the tail from the front. Verify
  // a real rear view instead of punching a hit region through the chest.
  const rearCamera=camera.clone();
  const origin=rig.kit.localToWorld(rig.tail[0].clone());
  rearCamera.position.copy(origin).add(new Vector3(-3,4,-8));
  rearCamera.lookAt(origin);
  rearCamera.updateMatrixWorld(true);
  let base=false;
  for(let x=-.22;x<=.22;x+=.035)for(let y=-.19;y<=.19;y+=.035){
    const hit=contactAt(rearCamera,rig,x,y,true);
    if(hit?.part!=='rump')continue;
    const at=contactWorld(hit,rig,'rump').project(rearCamera);
    assert.ok(Math.hypot(x-at.x,y-at.y)<1e-5);
    base=true;
    found.add('rump');
  }
  assert.ok(base,id+' tail base must be reachable from behind');
  for (const part of Object.keys(core.PARTS)) assert.ok(found.has(part), id + ' ' + part);
  assert.equal(contactAt(camera, rig, -0.98, 0.98), null);
  a.play('flex_paw', 6400);
  for (let j = 1; j <= 20; j++) step(j * 0.17);
  const paw = rig.legs.find((l) => l.front && l.s < 0).foot;
  const screen = paw.getWorldPosition(new Vector3()).project(camera);
  assert.equal(
    contactAt(camera, rig, screen.x, screen.y)?.parent,
    paw,
    'offered paw must be clickable: ' + id
  );
  for (const [action, name] of [
    ['feed', 'feed'],
    ['water', 'water'],
    [species === 'dog' ? 'play' : 'tease', species === 'dog' ? 'disc' : 'wand'],
    ['pet', 'hand']
  ]) {
    a.play(action, 4000, '', { touch: action === 'pet' ? { part: 'head', style: 'cuddle' } : null });
    const start = time.t;
    let low = 10;
    for (let i = 1; i < 36; i++) {
      step(start + 0.1 * i);
      props.update(a, camera);
      assert.equal(props.current, props.items[name]);
      assert.ok(props.current.g.visible);
      if (a.lastPose.dine > 0.99) {
        const lip = rig.head.localToWorld(rig.face.lip.clone());
        const bowl = props.current.g.position;
        assert.ok(Math.hypot(lip.x - bowl.x, lip.z - bowl.z) < 0.16);
        const m = rig.face.tongue;
        const y =
          action === 'water' && m.visible ? rig.face.oral.tip.clone().applyMatrix4(m.matrixWorld).y : lip.y;
        low = Math.min(low, y / rig.root.scale.x);
      }
    }
    if (action === 'feed' || action === 'water')
      assert.ok(low > 0.33 && low < 0.515, `${id}/${action} lip or tongue: ${low}`);
  }
  a.setModifiers({ sleeping: true });
  const start = time.t;
  a.play('sleep', 3600000);
  step(start + 3);
  props.update(a, camera);
  assert.ok(!props.current.g.visible);
  assert.equal(a.lastPose.flip, 0);
  assert.ok(a.lastPose.curl < 0.26);
  step(start + 34);
  assert.equal(a.lastPose.nest, 1);
  let back = 0,
    side = 0;
  for (let i = 38; i < 171; i += 2) {
    step(start + i);
    assert.ok(a.lastPose.eyes === 0);
    assert.ok(lowestVertex(rig) > -0.08, `${id} sleep ${i}`);
    if (a.lastPose.bellyUp > 0.99) {
      back++;
      break;
    }
    if (Math.abs(a.lastPose.flip + 1.25) < 0.01) side++;
  }
  assert.ok(side && back);
  const before = time.t;
  a.play('pat', 900);
  step(before + 0.46);
  assert.ok(a.lastPose.eyes === 0 && a.lastPose.bellyUp > 0.91);
  a.setModifiers({ sleeping: false });
  a.play('wake', 2600);
  for (let i = 1; i <= 36; i++) {
    step(before + 0.46 + i / 30);
    assert.ok(lowestVertex(rig) > -0.08, `${id} wake frame ${i}`);
  }
  props.dispose();
  disposePet(pet);
  assert.equal(scene.children.length, 0);
}
const examples = {
  nose:['siamese','american'], arch:['british','devon'], circle:['siamese','american'],
  sniff:['siamese','golden'], nod:['orange','shiba'], blink:['calico','ragdoll'],
  cheek:['ragdoll','tuxedo'], bow:['collie','bichon'], wait:['husky','british'],
  wag:['yorkie','samoyed'], peek:['shiba','devon'], gift:['british','siamese']
};
const kinds=new Set();
for(const first of core.BREEDS)for(const second of core.BREEDS){
  if(first===second)continue;
  const pair=[first,second].map(p=>({breed:p.id,species:p.species}));
  let last='';
  for(let n=0;n<72;n++){
    const quiet=n>=60;
    const kind=greetingKind(...pair,((n*13)%37)/37,{count:1,game:n%3===2?'ball':''},quiet);
    assert.notEqual(last,kind);
    last=kind;
    if(quiet)assert.ok(['nod','blink'].includes(kind));
    if(kind==='arch'||kind==='cheek')assert.ok(pair.every(p=>p.species==='cat'));
    if(kind==='bow'||kind==='wag')assert.ok(pair.every(p=>p.species==='dog'));
    kinds.add(kind);
  }
}
assert.deepEqual(kinds,new Set(Object.keys(examples)));
for (const [kind,[from,to]] of Object.entries(examples)) {
  const old = stage(from), next = stage(to);
  if (kind === 'circle') {
    const fresh = core.createState('american');
    next.a.setModifiers(fresh, core.lifeSummary(fresh));
  }
  old.step(0);
  const h = new Handoff(old.a, next.a, old.pet, camera, kind, core.GREETING_MS / 1000);
  let maxArch = 0,
    minZ = 0,
    maxZ = 0,
    closest = 10;
  for (let i = 0; i < 96; i++) {
    old.time.t = next.time.t = i / 15;
    assert.ok(h.update(1 / 15));
    framePet(camera, next.a, 1 / 15, next.view);
    h.frame(camera);
    if(kind==='gift'&&i===42)assert.ok(h.gift.visible&&h.gift.position.toArray().every(Number.isFinite));
    const p = next.a.lastPose;
    maxArch = Math.max(maxArch, p.arch);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
    const nose = ({ pet: { rig } }) => rig.head.localToWorld(rig.face.noseTip.clone());
    if (i > 25 && i < 34) closest = Math.min(closest, nose(old).distanceTo(nose(next)));
    assert.ok(camera.position.toArray().every(Number.isFinite));
  }
  assert.ok(closest < 0.32, `${kind} noses ${closest}`);
  if (kind === 'arch') assert.ok(maxArch > 0.95);
  if (kind === 'circle') assert.ok(minZ < -2 && maxZ > 2);
  assert.ok(old.a.lastPose.x < -7 && Math.abs(next.a.lastPose.x) < 0.01);
  next.time.t = 7;
  assert.equal(h.update(1 / 15), false);
  h.dispose();
  assert.deepEqual(scene.children, [next.pet.group]);
  if(kind==='gift')assert.equal(h.gift.parent,null);
  next.a.play('idle', 1300);
  next.step(7.24);
  assert.ok(Math.cos(next.a.lastPose.yaw) > 0.99, 'must not unwind the circle');
  disposePet(next.pet);
}
for (const cut of [0.1, 1.35, 2.85, 4.44]) {
  const old = stage('siamese'),
    next = stage('american');
  old.step(0);
  const h = new Handoff(old.a, next.a, old.pet, camera, 'circle');
  old.time.t = next.time.t = cut;
  h.update(1 / 30);
  h.dispose();
  next.a.play('sleep', 3600000, '睡觉', { mode: 'hold', enterSleep: true });
  next.step(cut + 0.18);
  assert.ok(
    Math.abs(next.a.petX) < 0.05 && Math.abs(next.a.lastPose.z) < 0.05,
    'sleep after interrupted handoff ' + cut
  );
  assert.ok(Math.cos(next.a.lastPose.yaw) > 0.99);
  disposePet(next.pet);
}
console.log('Life: care, growth, touch, props, sleep, twelve greetings and interrupted handoffs passed.');
