import * as THREE from './three.js';
import { buildPet, disposePet } from './petModel.js';
import { PetAnimator } from './animator.js';
import { framePet, stagePixelRatio } from './framing.js';
import { lightProps } from './accessories.js';
import { Atmosphere, welcomeTint } from './atmosphere.js';
import { places } from './scenery.js';
import { PetSound } from './sound.js';
import { tracks } from './music.js';

const core = window.QPetCore;
const $ = (id) => document.getElementById(id);
const canvas = $('preview');
const touch = document.body.classList.contains('touch');
const options = core.BREEDS;
const drafts = new Map();
const bio = {
  siamese: ['我喜欢挨着你的手坐。要是我慢慢眨眼，你也可以轻轻点一下我的脸。', 'wave', 'nose_touch', 'gaze'],
  british: ['我先坐这儿。等你忙完了，说不定我就愿意让你摸摸下巴。', 'slow_blink', 'gaze', 'wink'],
  orange: ['给我留个晒太阳的地方吧。要是开饭了，记得叫醒我哦。', 'stretch', 'rub', 'gaze'],
  american: ['来玩躲猫猫！猜猜看，下一秒我会从哪只爪子后面探头？', 'peekaboo', 'wink', 'wave'],
  husky: ['我听见你叫我了！等一下，刚刚是让我坐好，还是让我笑一个？', 'head_tilt', 'gaze', 'giggle'],
  golden: ['手给我！看到我伸出爪子，你就点一下。我们先来击个掌吧。', 'flex_paw', 'wave', 'gaze']
};
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene();
const atmosphere = new Atmosphere(scene);
const soundtrack = new PetSound();
let listen = false, demo;
const musicButton = $('audition');
function updateMusic() {
  const id = places[demo.pet.breed].music;
  soundtrack.configure({ sound:false, music:listen, musicVolume:18 });
  musicButton.setAttribute('aria-pressed',String(listen));
  musicButton.title = (listen ? '停止试听' : '试听') + '《' + tracks[id] + '》';
  musicButton.setAttribute('aria-label',musicButton.title);
  if (listen) soundtrack.unlock();
}
musicButton.onclick = () => { listen = !listen; updateMusic(); };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    listen = false;
    updateMusic();
  }
});
lightProps(scene);
const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
function resize() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = stagePixelRatio(w, h, window.devicePixelRatio, touch);
  if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
resize();
let index = -1,
  pet,
  actor,
  view,
  gesture,
  next,
  locked = false;
function greet() {
  const sequence = bio[pet.breed];
  const id = sequence[1 + (gesture++ % (sequence.length - 1))];
  const dur = core.ACTIONS[id].dur;
  actor.play(id, dur, core.ACTIONS[id].name);
  canvas.dataset.action = id;
  next = performance.now() + dur + 1150;
}
function select(i) {
  if (locked) return;
  if (index !== -1) drafts.set(options[index].id, $('name').value);
  index = (i + options.length) % options.length;
  const b = options[index];
  $('count').textContent = `0${index + 1}  /  06`;
  $('place').textContent = places[b.id].title;
  const picture = $('landscape');
  picture.src = './places/' + b.id + '.webp';
  picture.alt = places[b.id].alt;
  $('name').placeholder = core.NAMES[b.id];
  $('name').value = drafts.get(b.id) ?? core.NAMES[b.id];
  $('breed').textContent = b.name;
  $('story').textContent = bio[b.id][0];
  $('trait').textContent = b.desc.split(' · ')[0];
  for (const btn of $('choices').children)
    btn.setAttribute('aria-pressed', String(btn.dataset.breed === b.id));
  if (pet) disposePet(pet);
  $('stageBox').style.setProperty('--tint', welcomeTint(b.id));
  atmosphere.welcome(b.id);
  pet = buildPet(b.id, document.body.classList.contains('touch') ? .18 : .325);
  scene.add(pet.group);
  actor = new PetAnimator(pet.rig, pet);
  demo = core.createState(b.id);
  updateMusic();
  actor.setModifiers(demo, core.lifeSummary(demo), core.mind.senses(demo));
  view = { tx: 0, ty: 0, tz: 0, theta: 0, phi: 0, dist: 0 };
  gesture = 0;
  greet();
}
options.forEach((b, i) => {
  const btn = document.createElement('button');
  btn.title = b.name;
  btn.dataset.breed = b.id;
  btn.setAttribute('aria-label', b.name);
  const img = document.createElement('img');
  img.src = './portraits/' + b.id + '.webp';
  img.alt = '';
  btn.append(img);
  btn.onclick = () => select(i);
  $('choices').append(btn);
});
$('prev').onclick = () => select(index - 1);
$('next').onclick = () => select(index + 1);
$('close').onclick = () => window.intro.close ? window.intro.close() : window.close();
if (window.intro.chooseBackup) {
  const dialog = $('restoreRoom');
  $('bringHome').hidden = false;
  $('bringHome').onclick = () => window.intro.chooseBackup();
  $('cancelRestore').onclick = () => dialog.close();
  dialog.onclose = () => window.intro.cancelRestore();
  $('confirmRestore').onclick = () => {
    if (window.intro.restore()) return;
    $('restoreInfo').textContent = '保存失败了，请查看本机剩余空间，再试一次。';
  };
  window.addEventListener('qpet-restore', ({ detail }) => {
    $('confirmRestore').hidden = !detail;
    $('cancelRestore').textContent = detail ? '取消' : '知道了';
    $('restoreTitle').textContent = detail ? '带回小伙伴' : '没有读懂这份备份';
    $('restoreInfo').textContent = detail
      ? '要接「' + detail.name + '」回家吗？这份备份里有 ' + detail.count + ' 只伙伴，也会恢复成长记录、对话和偏好。请只用自己保存的备份。'
      : '请选取从 QPet 小窝导出的完整 JSON 文件。这里还没有写入任何内容。';
    dialog.showModal();
  });
  window.QPetSurface.importReady();
}
canvas.onclick = greet;
window.addEventListener('keydown', (e) => {
  if ($('restoreRoom').open || e.isComposing || e.repeat || e.target === $('name')) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    select(index + (e.key === 'ArrowLeft' ? -1 : 1));
  }
  if (e.target === canvas && ['Enter', ' '].includes(e.key)) {
    e.preventDefault();
    greet();
  }
});
$('name').onfocus = (e) => e.target.select();
document.querySelector('form').onsubmit = async (e) => {
  e.preventDefault();
  if (locked) return;
  locked = $('adopt').disabled = true;
  try {
    if (await window.intro.adopt({ breed: options[index].id, name: $('name').value })) return;
  } catch {}
  locked = $('adopt').disabled = false;
};
select(0);
const clock = new THREE.Clock();
let lastDraw = 0;
function tick(timestamp = 0) {
  requestAnimationFrame(tick);
  if (document.hidden || (touch && timestamp && timestamp - lastDraw < 30)) return;
  lastDraw = timestamp;
  const dt = Math.min(0.08, clock.getDelta());
  if (performance.now() > next) greet();
  actor.update(dt);
  if (listen) soundtrack.music.update(demo,actor,{welcome:true,previewTrack:places[demo.pet.breed].music});
  framePet(camera, actor, dt, view);
  atmosphere.update(camera, actor);
  renderer.render(scene, camera);
}
tick();
window.addEventListener(
  'pagehide',
  () => {
    disposePet(pet);
    atmosphere.clear();
    renderer.dispose();
  },
  { once: true }
);
