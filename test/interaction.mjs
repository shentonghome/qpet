// Deterministic planning and multi-frame contact tests using the shipped rigs.
import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import { typingAimAt } from '../main/caret.js';
import { PerspectiveCamera, Scene, Vector3 } from '../renderer/three.js';
import { buildPet, disposePet } from '../renderer/petModel.js';
import { PetAnimator } from '../renderer/animator.js';
import { Accessories } from '../renderer/accessories.js';
import { lovieNames } from '../renderer/lovies.js';
import { framePet } from '../renderer/framing.js';

const bounds = { x: -970, y: 35, width: 240, height: 350 };
const mouse = { x: 428, y: 390 };
const first = typingAimAt(bounds, { x: -1250, y: 40 }, mouse);
assert.ok(first.caret && first.tx < 0 && first.ty < 0);
assert.equal(typingAimAt(bounds, { x: -1249, y: 40 }, mouse, first), first);
const glyph = typingAimAt(bounds, { x: -1248, y: 40 }, mouse, first);
assert.ok(glyph.tx > first.tx);
const wrap = typingAimAt(bounds, { x: -1510, y: 92 }, mouse, glyph);
assert.ok(wrap.tx < glyph.tx && wrap.ty > glyph.ty);
const remote = typingAimAt(bounds, { x: 1542, y: 402 }, mouse, wrap);
assert.ok(remote.tx > 0.85 && remote.tx < 1 && remote.ty > 0);
const fallback = typingAimAt(bounds, null, mouse, remote);
assert.ok(!fallback.caret && fallback.tx < remote.tx);
assert.equal(typingAimAt(bounds, null, { x: 438, y: 390 }, fallback), fallback);
assert.ok(typingAimAt({ ...bounds, x: 900 }, null, mouse, fallback).tx < 0);
assert.equal(typingAimAt(bounds, null, null, fallback), null);
const now = new Date(2026, 6, 1, 23, 15).getTime();
const dogIds = core.BREEDS.filter(b=>b.species==='dog').map(b=>b.id);
const timings = new Set();
const choices = new Set();
assert.equal(new Set(Object.values(lovieNames)).size,core.BREEDS.length);
for(const text of ['阿贝贝','抱抱阿贝贝','叼来你的阿贝贝'])assert.equal(core.parseCommand(text),'lovie');
const thirsty = core.createState('golden');
thirsty.stats.fullness = 36;
thirsty.stats.hydration = 13;
assert.equal(core.needSpeech(thirsty, now).type, 'thirsty');
for (const { id } of core.BREEDS) {
  const state = core.createState(id);
  const pace = core.rhythmOf(state);
  const possible = core.getBreedPlanActions(id);
  assert.ok(possible.includes('lovie'));
  choices.add(possible.sort().join(','));
  for (const action of pace.favorites) assert.ok(possible.includes(action), id + ': ' + action);
  const rest = core.settlePlan(
    state,
    [
      { action: 'lie', seconds: 8 },
      { action: 'hop', seconds: 2 }
    ],
    45,
    () => 0.5
  );
  assert.equal(rest.steps.length, 1);
  assert.equal(rest.steps[0].mode, 'hold');
  assert.equal(rest.steps[0].seconds, rest.windowSec);
  assert.ok(rest.windowSec >= pace.rest[0] && rest.windowSec <= pace.rest[1]);
  timings.add(rest.windowSec);
  const tricks = ['hop', 'look', 'scratch', 'wink', 'shake', 'stretch', 'run'].map((action) => ({
    action,
    seconds: 3
  }));
  const plan = core.normalizePlanSteps(tricks, { state, breed: id, windowSec: 45, autonomous: true, now });
  assert.ok(plan.activeSteps > 0 && plan.activeSteps <= Math.ceil(45 / pace.gap));
  assert.ok(plan.activeSec <= plan.activeSecCap + 0.01);
  state.stats.energy = 6;
  assert.ok(core.applyAction(state, 'sleep', now).ok);
  for (let i = 1; i <= 3; i++) assert.equal(core.registerPat(state, now + 400 * i).woke, i === 3);
  assert.ok(!core.shouldSleep(state, now + 20000));
  assert.ok(core.temperamentPrompt(state, now + 20000).includes('保持清醒'));
  const until = state.awakeUntil;
  assert.equal(core.applyAction(state, 'sleep', until - 1, { autonomy: true }).ok, false);
  assert.equal(
    core.normalizePlanSteps([{ action: 'sleep', seconds: 300 }], {
      state,
      breed: id,
      now: until - 1,
      windowSec: 300
    }).steps.length,
    0
  );
  core.applyAction(state, 'pet', until - 1000);
  assert.ok(!core.shouldSleep(state, until + 3000));
  state.stats.energy = 42;
  assert.ok(core.shouldSleep(state, state.awakeUntil + 1), 'interrupted night');
  assert.ok(core.applyAction(state, 'sleep', until + 5000).ok, 'explicit bedtime');
  assert.ok(core.applyAction(state, 'wake', until + 6000).ok);
  assert.ok(core.protectedAwake(state, until + 6100));
  if (dogIds.includes(id) && state.pet.personality==='tsundere') {
    assert.equal(core.touchResponse(state,'chin',false,now).touch.style,'shy');
    assert.equal(core.touchResponse(state,'tail',false,now+220).touch.style,'dislike');
  } else if (dogIds.includes(id)) {
    let gain = 0;
    for (let n = 0; n < 25; n++) {
      const reply = core.touchResponse(state, Object.keys(core.PARTS)[n % 7], n % 2 === 0, now + n * 220);
      assert.equal(reply.over, false);
      assert.equal(reply.touch.style, 'delighted');
      assert.ok(reply.gainScale >= gain);
      gain = reply.gainScale;
    }
    assert.ok(gain > 1.5);
    assert.ok(!core.planAllowed(state, 'growl', now + 6500));
    assert.match(core.describeState(state, now + 6500), /越来越开心/);
  }
}
assert.equal(timings.size, core.BREEDS.length);
assert.equal(choices.size, core.BREEDS.length);
assert.ok(core.getBreedToolActions('orange').includes('pounce'));
assert.ok(core.getBreedToolActions('american').includes('knead'));
const friend = core.createState('siamese');
for (let i = 0; i < 30; i++) {
  const response = core.touchResponse(friend, Object.keys(core.PARTS)[i % 7], i % 2 === 1, now + 120 * i);
  assert.equal(response.over, false);
  assert.equal(response.touch.style, 'cuddle');
  assert.equal(response.tolerance, null);
}
const afterStroke = now + 5500;
for (const id of ['run', 'wander', 'come', 'hop', 'pounce', 'refuse', 'hiss']) {
  assert.ok(!core.planAllowed(friend, id, afterStroke), id + ' during a cuddle');
  assert.ok(core.planAllowed(friend, id, now + 29000), id + ' after a cuddle');
}
assert.ok(core.applyAction(friend, 'run', afterStroke).ok, 'direct cue can interrupt a cuddle');
assert.match(core.describeState(friend, afterStroke), /靠着主人的手/);
assert.doesNotMatch(core.describeState(friend, afterStroke), /耐受|不耐烦/);
assert.match(core.temperamentPrompt(friend, afterStroke), /只有喝水和舔爪/);
assert.equal(
  core.normalizePlanSteps([{ action: 'run', seconds: 3 }], {
    state: friend,
    breed: 'siamese',
    now: afterStroke,
    autonomous: true
  }).steps.length,
  0
);
const shy = core.createState('british');
core.applyAction(shy, 'rub', now, { autonomy: true, plan: true });
const dodge = core.touchResponse(shy, 'head', false, now + 1200);
assert.equal(dodge.touch.style, 'dodge');
assert.equal(core.planAllowed(shy, 'come', now + 1600), false);
assert.equal(core.touchResponse(shy, 'head', false, now + 29000).touch.style, 'shy');
assert.equal(core.touchResponse(shy, 'head', false, now + 29700).touch.style, 'dodge');

const scene = new Scene();
const camera = new PerspectiveCamera(26, 240 / 350, 0.1, 80);
const v = new Vector3();
// Use the sculpted vertices, not a portrait thumbnail or a breed label.
function faceIdentity(id,{S,face,legs,chest,torso}) {
  const bounds=g=>{g.computeBoundingBox();return g.boundingBox;};
  const width=bounds(face.nose.geometry).getSize(v).x;
  assert.ok(S.dog?width>.3:width<.26,id+' nose width');
  assert.equal(face.whiskerTips.length>0,!S.dog,id+' whiskers');
  const [,,x,y,tilt]=S.eye;
  assert.ok(Math.abs(tilt)<.05&&x/y<1.15,id+' eye slope and aspect');
  function brightness(mesh,filter=()=>true){
    const {tint,position}=mesh.geometry.attributes;
    let sum=0,n=0;
    for(let k=0;k<tint.count;k++){
      if(!filter(position.getX(k),position.getY(k),position.getZ(k)))continue;
      sum+=tint.getX(k)+tint.getY(k)+tint.getZ(k);
      n++;
    }
    assert.ok(n>0);
    return sum/(3*n);
  }
  const mask=brightness(face.skull,(x,y,z)=>Math.abs(x)<.65&&Math.abs(y)<.43&&z>.6);
  const eyes=face.skull.parent.children.filter(m=>m.material?.uniforms?.mid).map(m=>m.material.uniforms);
  assert.equal(eyes.length,2);
  if(id==='tuxedo'){
    const [right,left]=eyes.map(u=>u.mid.value);
    assert.ok(left[2]>left[0] && right[0]>right[2],'ice blue left iris, honey right iris');
    assert.ok(eyes[0].curious && eyes[0].curious===eyes[1].curious && eyes[0].aperture===eyes[1].aperture);
    assert.ok(brightness(legs[0].pads.children[0])<.22,'dark beans');
  }else if(id==='calico'){
    const pink=legs[0].pads.children[0].geometry.attributes.tint;
    assert.ok(pink.getX(0)>.9 && pink.getZ(0)>pink.getY(0),'pink beans');
    const crown=brightness(face.skull,(x,y,z)=>Math.abs(x)<.17&&y>.71&&z>.24);
    const shoulder=brightness(torso,(x,y,z)=>x<-.66&&Math.abs(y)<.23&&z<.03);
    assert.ok(crown>.73&&shoulder<.41,'dark calico patch belongs on the shoulder, no striped fringe');
    assert.equal(S.charm,'pearls');
  }else if(id==='devon'){
    const attr=face.skull.geometry.attributes.position;
    let jaw=0;
    for(let k=0;k<attr.count;k++)if(Math.abs(attr.getY(k)+.54)<.025)jaw=Math.max(jaw,attr.getX(k));
    assert.ok(jaw>1&&S.ear[0]>1.1,'Devon rounded cheeks and broad ears');
    const blaze=brightness(face.skull,(x,y,z)=>Math.abs(x)<.105&&y>-.31&&y<.66&&z>.59);
    const dark=brightness(face.skull,(x,y,z)=>Math.abs(Math.abs(x)-.44)<.18&&Math.abs(y)<.19&&z>.62);
    const white=brightness(face.skull,(x,y,z)=>Math.abs(x)<.72&&y<-.46&&z>.54);
    assert.ok(Math.min(blaze,white)>.72&&dark<.13,'white blaze and cheeks surrounded by a dark cap');
  }else if(id==='ragdoll'){
    // The reference is a silver lynx bicolour. The blaze narrows into
    // a pale point on the forehead between two smoky tabby markings.
    const bridge=brightness(face.skull,(x,y,z)=>Math.abs(x)<.104&&y>-.31&&y<.45&&z>.59);
    const point=brightness(face.skull,(x,y,z)=>Math.abs(Math.abs(x)-.5)<.13&&Math.abs(y)<.17&&z>.62);
    const peak=brightness(face.skull,(x,y,z)=>Math.abs(x)<.09&&y>.505&&y<.598&&z>.61);
    const temples=brightness(face.skull,(x,y,z)=>Math.abs(Math.abs(x)-.16)<.045&&y>.43&&y<.65&&z>.61);
    const back=brightness(torso,(x,y,z)=>Math.abs(x)<.45&&z<-.51);
    assert.ok(bridge>.87&&brightness(chest)>.81&&peak>temples+.12,'white blaze, forehead peak and bib');
    assert.ok(point>.36&&point<.62&&back>.45&&back<.73,'soft smoky mask and silver saddle');
    for(const eye of eyes){
      const [red,green,blue]=eye.mid.value;
      assert.ok(blue>green&&green>red+.1&&red>.4,'pale ice blue irises');
    }
    for(const {foot} of legs)assert.ok(brightness(foot.children.find(c=>c.isMesh))>.8,'white mittens on the bicolour');
    assert.ok(bounds(face.skull.children.find(m=>m.userData.fur).geometry).min.y<-1.24,'long, falling cheek hair');
  }else if(id==='yorkie'){
    assert.ok(mask>.8&&S.outfit.head==='bow','pale Yorkie and tied fringe');
  }else if(id==='samoyed'){
    assert.ok(mask>.88&&width>.385&&S.build[4]>1.34,'snow coat, broad nose and plumed tail');
  }
}
for (const { id } of core.BREEDS) {
  const pet = buildPet(id),
    { rig } = pet;
  scene.add(pet.group);
  faceIdentity(id,rig);
  const dog = !!rig.S.dog;
  const props = new Accessories(scene, dog);
  let time = 0;
  const a = new PetAnimator(rig, pet, () => time);
  a.habits.next = a.nextBlink = a.nextEar[0] = a.nextEar[1] = 1e8;
  a.setModifiers(core.createState(id), { size: 0.91 });
  const view = { tx: 0, ty: 0, tz: 0, theta: 0, phi: 0, dist: 0 };
  const dt = 1 / 30;
  function advance(frames = 1) {
    for (let j = 0; j < frames; j++) {
      time += dt;
      a.update(dt);
      framePet(camera, a, dt, view);
      rig.root.updateMatrixWorld(true);
      camera.updateMatrixWorld();
    }
  }
  function clip(key, opts = {}) {
    a.play('idle', 3000);
    advance(25);
    a.play(key, 4000, '', opts);
  }
  const { head, face } = rig;
  const { oral } = face;
  if (!dog) {
    for (const action of [
      'pet',
      'pat',
      'roll',
      'giggle',
      'feed',
      'wave',
      'wink',
      'run',
      'yawn',
      'play',
      'idle'
    ]) {
      clip(action, { say: '今天也好开心。' });
      for (let f = 0; f < 45; f++) {
        advance(3);
        assert.ok(!oral.tongue.visible && !a.lastPose.tongue, `${id} showed tongue in ${action}`);
      }
    }
    assert.ok(!a.moves.habits.choices.includes('blep'));
    clip('loaf', { mode: 'hold' });
    advance(60);
    const tip = rig.tail.at(-1);
    // A thick tail needs a higher centreline to keep its fur above the floor.
    const clearance=tip.y-.244*rig.S.build[4];
    assert.ok(tip.z>.6 && tip.x<.7 && clearance>=-1e-5 && clearance<.13,id+' wrapped tail');
    for (const leg of rig.legs) {
      assert.ok(leg.tucked, id + ' folded paw should not be a touch target');
      const foot = leg.foot.position;
      const local = rig.torso.worldToLocal(leg.foot.getWorldPosition(v));
      assert.ok(Math.hypot(local.x / 0.85, local.y, local.z / 0.79) < 0.8, id + ' paw outside loaf');
      assert.ok(foot.y > 0.33 && Math.abs(foot.x) < 0.33 && foot.z < 0.4);
    }
    advance(120);
    assert.equal(a.lastPose.loaf, 1);
  } else {
    // The new spitz and shepherd sculpts have longer, projecting snouts.
    const muzzle=({samoyed:[1.5,1.61],collie:[1.43,1.55],shiba:[1.41,1.57],yorkie:[1.34,1.49]})[id]||[1.16,1.31];
    assert.ok(face.noseTip.z < muzzle[1] && face.noseTip.z > muzzle[0], id + ' muzzle length');
    const [x, y, w, h] = rig.S.eye;
    // A protruding bridge used to pull the lower inner lid into a hook.
    for (let i = 0; i <= 24; i++) {
      const a = (i * Math.PI) / 12;
      const z = face.faceZ(x + w * Math.cos(a), y + h * Math.sin(a));
      assert.ok(z < 1.033, id + ' orbit bulge');
    }
    clip('blep');
    advance(57);
    assert.ok(
      oral.tongue.visible && oral.tip.y > -0.716 && oral.tip.z < face.noseTip.z + 0.05,
      id + ' soft tongue'
    );
  }
  clip('run');
  advance(35);
  const sections = rig.torso.material.uniforms.sections.value;
  assert.ok(sections[6].x > sections[14].x && sections[23].x > sections[14].x, id + ' shoulders and waist');
  const waist = sections[14].w;
  advance(6);
  assert.ok(Math.abs(waist - sections[14].w) > 0.008, id + ' moving spine');
  clip('idle', { say: '你好呀，陪陪我。' });
  let maxJaw = 0,
    beats = 0,
    open = false;
  for (let i = 0; i < 54; i++) {
    advance();
    const jaw = a.lastPose.jaw;
    maxJaw = Math.max(maxJaw, jaw);
    if (jaw > 0.41 && !open) beats++;
    open = jaw > 0.41;
  }
  assert.equal(beats, 2, id + ' one call per short phrase');
  assert.ok(maxJaw > 0.53, id + ' spoken reply');
  for (const key of ['yawn', dog ? 'bark' : 'meow']) {
    clip(key);
    let depth = 0;
    for (let i = 0; i < 118; i++) {
      advance();
      if (!oral.cavity.visible) continue;
      const pos = oral.cavity.geometry.attributes.position;
      depth = Math.max(depth, face.faceZ(pos.getX(0), pos.getY(0)) - pos.getZ(0));
      assert.ok(oral.chin.visible);
    }
    assert.ok(depth > 0.083, id + ' ' + key + ' palate depth ' + depth);
  }
  clip('scratch');
  advance(55);
  const hind = rig.legs.find((l) => !l.front && l.s < 0).foot;
  const cheek = head.worldToLocal(hind.getWorldPosition(v));
  assert.ok(cheek.x < -1.25 && cheek.x > -1.42 && Math.abs(cheek.y + 0.392) < 0.18);
  assert.ok(
    rig.chest.rotation.z > 0.1 && head.position.x < -0.18 && head.rotation.z > 0.12,
    id + ' full-body scratch'
  );
  clip('groom');
  let touches = 0;
  for (let i = 0; i < 119; i++) {
    advance();
    if (a.lastPose.lick < 0.8 || !oral.tongue.visible) continue;
    const paw = rig.legs.find((l) => l.front && l.s < 0).foot;
    const tip = paw.worldToLocal(head.localToWorld(oral.tip.clone()));
    const radius = Math.hypot(tip.x / 0.302, tip.y / 0.188, tip.z / 0.361);
    if (radius > 0.83 && radius < 1.23) touches++;
  }
  assert.ok(touches > 1, id + ' grooming contact');
  // Check both the approach and the release, including getting up from
  // the floor and turning back to accept a meal in mid-typing.
  for (const [action, prior, frames] of [
    ['feed', 'idle', 120],
    ['water', 'idle', 120],
    ['feed', 'typing', 90],
    ['water', 'typing', 84],
    ['water', 'lie', 45],
    ...(!dog
      ? [
          ['feed', 'loaf', 64],
          ['water', 'loaf', 65]
        ]
      : [])
  ]) {
    a.play(prior === 'typing' ? 'sit' : prior, 9000, '', { hold: true });
    a.setCuriousTarget({ active: prior === 'typing', tx: 0.2, ty: -0.7 });
    advance(prior === 'typing' ? 108 : 34);
    a.play(action, (frames * 1000) / 30);
    let gap = Infinity,
      dips = 0;
    for (let i = 1; i < frames; i++) {
      advance();
      props.update(a, camera);
      const { g, rim, liquid } = props.current;
      g.updateWorldMatrix(true, true);
      const inv = g.matrixWorld.clone().invert();
      const frame = inv.clone().multiply(head.matrixWorld);
      for (const leg of rig.legs) {
        leg.foot.getWorldPosition(v).applyMatrix4(inv);
        if (v.y < 0.68) assert.ok(Math.hypot(v.x, v.z) > 1.05, `${id} ${prior} → ${action} paw ${i}`);
      }
      const r = rim.geometry.parameters;
      for (const mesh of [face.skull, oral.chin, oral.tongue, face.nose]) {
        if (!mesh.visible) continue;
        const pos = mesh.geometry.attributes.position;
        const transform = inv.clone().multiply(mesh.matrixWorld);
        for (let n = 0; n < pos.count; n += mesh === face.skull ? 9 : 4) {
          v.fromBufferAttribute(pos, n).applyMatrix4(transform);
          if (v.y > 0.78) continue;
          gap = Math.min(gap, Math.hypot(Math.hypot(v.x, v.z) - r.radius, v.y - rim.position.y) - r.tube);
        }
      }
      if (liquid && oral.tongue.visible) {
        const y = v.copy(oral.tip).applyMatrix4(frame).y;
        if (Math.abs(y - liquid.position.y - 0.045) < 0.032) dips++;
      }
    }
    assert.ok(gap > 0.01, `${id} ${prior} → ${action} rim clearance ${gap}`);
    if (action === 'water') assert.ok(dips >= 2, id + ' drinking after ' + prior);
  }
  clip(dog ? 'play' : 'tease');
  let nearest = Infinity;
  for (let i = 1; i < 120; i++) {
    advance();
    props.update(a, camera);
    const { g, rim } = props.current;
    g.updateWorldMatrix(true, true);
    const invHead = head.matrixWorld.clone().invert();
    if (!dog) {
      // The cord and stick must also remain in front during scale-in/out.
      g.traverse((mesh) => {
        if (!mesh.geometry) return;
        const transform = invHead.clone().multiply(mesh.matrixWorld);
        const pos = mesh.geometry.attributes.position;
        for (let j = 0; j < pos.count; j += 6) {
          v.fromBufferAttribute(pos, j).applyMatrix4(transform);
          if (Math.abs(v.x) > 1.4 || Math.abs(v.y) > 1.04) continue;
          assert.ok(v.z > face.faceZ(v.x, v.y) + 0.04, id + ' wand clipped face ' + i);
        }
      });
      continue;
    }
    const toHead = invHead.multiply(rim.matrixWorld);
    const pos = rim.geometry.attributes.position;
    for (let k = 0; k < pos.count; k += 2) {
      v.fromBufferAttribute(pos, k).applyMatrix4(toHead);
      const gap = v.z - face.faceZ(v.x, v.y);
      assert.ok(gap > 0.01, id + ' disc clipped muzzle ' + i);
      nearest = Math.min(nearest, v.distanceTo(face.lip));
    }
    const disc = g.matrixWorld.clone().invert();
    const { radius, tube } = rim.geometry.parameters;
    for (const mesh of [face.nose, oral.chin, oral.tongue, oral.cavity]) {
      if (!mesh.visible) continue;
      const toDisc = disc.clone().multiply(mesh.matrixWorld);
      const points = mesh.geometry.attributes.position;
      for (let j = 0; j < points.count; j++) {
        v.fromBufferAttribute(points, j).applyMatrix4(toDisc);
        const r = Math.hypot(v.x, v.z);
        assert.ok(Math.hypot(r - radius, v.y) > tube + 0.005, id + ' disc rim ' + i);
        assert.ok(Math.hypot(r / 0.519, v.y / 0.071) > 1, id + ' disc plate ' + i);
      }
    }
  }
  if (dog) assert.ok(nearest < 0.09, id + ' disc reaches mouth');
  clip('pet', { touch: { part: 'head', style: dog ? 'delighted' : 'pleased', delight: 1 } });
  advance(37);
  props.update(a, camera);
  assert.equal(props.current.fingers.length, 4);
  assert.ok(props.current.thumb.rotation.z > 0.45);
  clip('lie');
  advance(48);
  assert.ok(
    view.theta > 0.25 && view.theta < 0.45 && view.phi > 1.21 && view.phi < 1.4,
    id + ' reclining view'
  );
  clip('look', { shot: 'tap' });
  let pressed = false,
    taps = 0;
  for (let i = 0; i < 119; i++) {
    advance();
    const press = a.lastPose.press > 0.8;
    if (press && !pressed) taps++;
    if (press) {
      const paw = rig.legs
        .find((l) => l.front && l.s < 0)
        .foot.getWorldPosition(v)
        .project(camera);
      assert.ok(Math.abs(paw.x) < 0.98 && Math.abs(paw.y) < 0.96, id + ' tap outside window');
      assert.ok(camera.position.distanceTo(head.getWorldPosition(v)) < 9);
    }
    pressed = press;
  }
  assert.equal(taps, 2, id + ' taps');
  a.play('sit', 20000, '', { hold: true });
  a.setCuriousTarget({ active: true, tx: 0.43, ty: -0.61 });
  advance(105);
  assert.ok(a.bodyYaw > 1.8 && a.headPitch < -0.23);
  const from = a.bodyYaw;
  a.setCuriousTarget({ active: true, tx: -0.49, ty: 0.44 });
  for (let i = 0; i < 105; i++) {
    const last = a.bodyYaw;
    advance();
    assert.ok(Math.abs(a.bodyYaw - last) <= dt * 1.501 && a.bodyYaw > 1.74, id + ' turn across line');
    assert.ok(Math.abs(a.headYaw - a.bodyYaw) < 0.83);
  }
  assert.ok(a.bodyYaw > from + 0.8 && a.headPitch > 0.1);
  // Open chat after the caret has passed behind the pet. Ignore queued
  // samples without snapping, even if the yaw has crossed +/- pi.
  a.setPresence({ rest: { yaw: 0.42, pitch: -0.14 } });
  a.setChatOpen(true);
  for (let i = 0; i < 115; i++) {
    const old = a.bodyYaw;
    a.setCuriousTarget({ active: true, tx: 0.34, ty: 0.63 });
    advance();
    const change = a.bodyYaw - old;
    assert.ok(Math.abs(Math.atan2(Math.sin(change), Math.cos(change))) <= 1.501 * dt, id + ' chat turn');
    assert.equal(a.orientationSource, 'chat');
  }
  assert.ok(!a.curiousW && Math.abs(a.headYaw) < 0.03 && Math.abs(a.bodyYaw) < 0.03, id + ' facing chat');
  assert.ok(Math.cos(a.lastPose.yaw - view.theta) > 0.94, id + ' facing camera');
  a.setChatOpen(false);
  advance(25);
  assert.ok(!a.curiousW && a.orientationSource === 'rest', id + ' stale caret on exit');
  a.setPresence({ rest: { yaw: 0, pitch: 0 } });
  a.setCuriousTarget({ active: false });
  advance(160);
  assert.ok(Math.abs(a.bodyYaw) < 0.03 && Math.abs(a.headYaw) < 0.03);
  a.setCuriousTarget({ active: true, tx: -0.16, ty: -0.6 });
  advance(112);
  const lookingAway = a.lastPose.yaw;
  assert.ok(Math.abs(lookingAway) > 2.25);
  a.play('pet', 2940, '', { touch: { part: 'head', style: 'pleased' } });
  advance(1);
  assert.ok(Math.abs(a.lastPose.yaw - lookingAway) < 0.1, id + ' abrupt touch while typing');
  advance(44);
  assert.ok(Math.cos(a.lastPose.yaw) > 0.85, id + ' should turn to owner');
  a.play('flex_paw', 6400);
  advance(77);
  assert.ok(Math.cos(a.lastPose.yaw) > 0.85, id + ' offered paw faces owner');
  clip('lovie');
  advance(24);
  props.update(a,camera);
  const toy=props.comfort.toy;
  assert.equal(toy.name,lovieNames[id]);
  assert.ok(toy.visible&&a.lastPose.carryToy>.95);
  const mouth=rig.head.localToWorld(rig.face.lip.clone());
  assert.ok(mouth.distanceTo(toy.position)<.34,id+' carrying toy');
  advance(71);
  props.update(a,camera);
  assert.ok(toy.visible&&a.lastPose.cradle>.95);
  assert.ok(toy.position.y<.36&&toy.position.y>.09,id+' toy on the mat');
  for(const leg of rig.legs.filter(l=>l.front)){
    assert.ok(leg.foot.getWorldPosition(v).distanceTo(toy.position)<.81,id+' cradling toy');
  }
  for(const sleepToy of ['none','beside','hug']){
    a.setModifiers({sleeping:true,sleepToy,stats:{energy:56}});
    a.vitals.seed=.10;
    a.play('sleep',600000);
    let spot;
    for(const seconds of [12,42,90,200]){
      time=a.sleepStart+seconds;
      advance();
      props.update(a,camera);
      assert.equal(toy.visible,sleepToy!=='none',id+' '+sleepToy);
      assert.ok(toy.position.toArray().every(Number.isFinite));
      assert.ok(Object.values(a.lastPose).every(Number.isFinite));
      if(sleepToy==='beside'){
        spot??=toy.position.clone();
        assert.ok(toy.position.equals(spot)&&!a.lastPose.cradle,id+' toy stays at bedside');
      }
    }
    a.covered=true;
    a.play('pet',2100,'',{touch:{part:'chin',style:'asleep'}});
    advance(17);
    props.update(a,camera);
    assert.equal(toy.visible,sleepToy!=='none');
    if(spot)assert.ok(toy.position.equals(spot));
    a.setModifiers({sleeping:false});
    a.play('wake',2000);
    advance();
    props.update(a,camera);
    assert.equal(toy.visible,false);
  }
  props.dispose();
  disposePet(pet);
  assert.equal(scene.children.length, 0);
}
console.log(
  'Interaction: temperament, wake time, loaf, tongue, back, dog profile, speech, prop clearance, camera taps, chat focus and caret turns passed.'
);
