import * as THREE from './three.js';
import { PetGallery } from './gallery.js';
import { PetAnimator } from './animator.js';
import { framePet, stagePixelRatio } from './framing.js';
import { lightProps } from './accessories.js';
import { Atmosphere, welcomeTint } from './atmosphere.js';
import { places } from './scenery.js';
import { PetSound } from './sound.js';
import { tracks } from './music.js';
import { adoptionSheet } from './adoption.js';
import { installPickers } from './picker.js';

import {makerReady,makerComposed} from './maker.js';

installPickers();
const core = window.QPetCore;
const $ = (id) => document.getElementById(id);
const canvas = $('preview');
const touch = document.body.classList.contains('touch');
const options = core.BREEDS;
const confirmAdoption=adoptionSheet();
const capacity=window.QPetKeeper.initial;
$('slotTerms').textContent='一经领养，终身陪伴。初始 '+capacity+' 个卡槽，领养后不能替换或删除。';
const drafts = new Map();
const bio = {
  siamese: ['我喜欢挨着你的手坐。要是我慢慢眨眼，你也可以轻轻点一下我的脸。', 'wave', 'nose_touch', 'gaze'],
  british: ['我先坐这儿。等你忙完了，说不定我就愿意让你摸摸下巴。', 'slow_blink', 'gaze', 'wink'],
  orange: ['给我留个晒太阳的地方吧。要是开饭了，记得叫醒我哦。', 'stretch', 'rub', 'gaze'],
  american: ['来玩躲猫猫！猜猜看，下一秒我会从哪只爪子后面探头？', 'peekaboo', 'wink', 'wave'],
  husky: ['我听见你叫我了！等一下，刚刚是让我坐好，还是让我笑一个？', 'head_tilt', 'gaze', 'giggle'],
  golden: ['手给我！看到我伸出爪子，你就点一下。我们先来击个掌吧。', 'flex_paw', 'wave', 'gaze'],
  calico:['让我把珍珠摆正一点。你看，最中间这颗宝石会跟着我一起跳舞。','pretty_pose','cheek_fluff','twice_rub'],
  tuxedo:['刚才有东西动了！让我查查……咦，怎么是我的爪子？','paw_mystery','air_catch','pretend'],
  ragdoll:['让我把下巴搁在你旁边。你忙你的，我陪你慢慢来。','slow_blink','pillow_chin','rub'],
  devon:['听！是风车在转，还是你刚刚偷偷拆了一包零食？','ear_scout','wink','wave'],
  bichon:['见到你就忍不住想跳两步。你拍一下手，我再来一次。','dance_steps','wave','giggle'],
  collie:['你看向哪里，我就跟着看哪里。走散了也能找到你。','herd_watch','head_tilt','gaze'],
  samoyed:['今天也辛苦啦。来，我给你留了一块最暖和的位置。','sunny_smile','giggle','wave'],
  shiba:['我想坐得远一点。嗯，就隔你一只爪子那么远。','secret_look','gaze','wink'],
  yorkie:['风吹乱我的蝴蝶结了吗？帮我看看，左边还是右边好看？','parade','head_tilt','wave']
};
if(touch)await makerComposed();
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene();
const atmosphere = new Atmosphere(scene);
const passerby = new Atmosphere(scene);
const visited=new Set();
const soundtrack = new PetSound();
let listen = true, demo;
try{ listen=localStorage.getItem('qpet.intro.music')!=='mute'; }catch{}
const musicButton = $('audition');
function updateMusic() {
  if(!demo)return;
  const id = places[demo.pet.breed].music;
  const paused=!!(document.hidden||window.intro?.audioPaused?.());
  soundtrack.configure({ sound:false, music:true, muted:!listen, musicVolume:window.QPetPlatform.defaults.musicVolume },paused);
  musicButton.setAttribute('aria-pressed',String(listen));
  musicButton.title = (listen ? '停止试听' : '试听') + '《' + tracks[id] + '》';
  musicButton.setAttribute('aria-label',musicButton.title);
  if (listen&&!paused) soundtrack.unlock();
}
musicButton.onclick=()=>{
  listen=!listen;
  try{localStorage.setItem('qpet.intro.music',listen?'play':'mute');}catch{}
  updateMusic();
};
document.addEventListener('visibilitychange',updateMusic);
window.addEventListener('qpet-audio-surface',updateMusic);
for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>{
  if(listen)soundtrack.unlock();
},{passive:true});
lightProps(scene);
const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
let drawnDpr=0;
function resize() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  // The small portrait stage has room to supersample fur and whiskers.
  // The welcome canvas is shorter than the full-screen in-home portrait.
  drawnDpr=window.devicePixelRatio||1;
  const ratio=touch
    ? Math.min(stagePixelRatio(w,h,Math.max(1.75,drawnDpr),true,'fine'),Math.sqrt(1620000/(w*h)))
    : stagePixelRatio(w,h,drawnDpr,false);
  renderer.setDrawingBufferSize(w,h,ratio);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
resize();
let index = -1,
  suggestedName,
  pet,
  actor,
  view,
  gesture,
  next,
  locked = false;
function greet() {
  if(!pet||!isReady)return;
  passerby.clear();
  const sequence = bio[pet.breed];
  const id = sequence[1 + (gesture++ % (sequence.length - 1))];
  const dur = core.ACTIONS[id].dur;
  actor.play(id, dur, core.ACTIONS[id].name);
  canvas.dataset.action = id;
  next = performance.now() + dur + 1150;
}
let direction=1;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const gallery=new PetGallery(touch?.157:.259,touch?2:3);
const at=i=>options[(i%options.length+options.length)%options.length];
// The first frame is ordinary HTML, visible before Three.js and the mesh
// worker start. Reuse that same image and landscape through the first draw.
const warmArt=new Map([['siamese',$('landscape')]]);
let selectedAt=0, curtain, arrival=$('firstPortrait'), isReady=false;
let selection=0;
function prepareBackground(choices) {
  for(const [id] of warmArt)if(!choices.some(b=>b.id===id))warmArt.delete(id);
  for(const {id} of choices) {
    if(warmArt.has(id))continue;
    const image=new Image();
    image.src='./places/'+id+'.webp';
    warmArt.set(id,image);
    image.decode().catch(()=>{});
  }
}
// Crossfade a single outgoing surface. Never keep WebGL contexts per pet.
function depart(node,still=false) {
  const from=getComputedStyle(node).opacity;
  if(node===canvas){
    if(!pet||reduced)return;
    renderer.render(scene,camera);
    const old=document.createElement('canvas');
    old.width=canvas.width;old.height=canvas.height;
    old.getContext('2d').drawImage(canvas,0,0);
    canvas.after(old);
    node=old;
  }
  if(reduced){node.remove();return;}
  curtain?.remove();
  curtain=node;
  node.classList.add('outgoing');
  for(const a of node.getAnimations())a.cancel();
  const done=()=>{node.remove();if(curtain===node)curtain=null;};
  node.animate([{opacity:from,transform:'translateX(0)'},{opacity:0,transform:'translateX('+ (still?0:-direction*9)+'%)'}],
    {duration:still?119:147,easing:'ease-out',fill:'forwards'}).finished.then(done,done);
}
function arrive(node,first) {
  for(const a of node.getAnimations())a.cancel();
  if(reduced)return;
  // Separate the two faces at eye level, while the landscape dissolves
  // for slightly longer and the new actor settles into the frame.
  node.animate([{opacity:0,transform:'translateX('+(first?0:direction*7)+'%)'},
    {opacity:1,transform:'translateX(0)'}],
    {delay:first?0:87,duration:first?182:233,fill:'backwards',easing:'cubic-bezier(.23,.64,.28,1)'});
}
function place(id) {
  const picture=$('landscape');
  const incoming=warmArt.get(id);
  if(incoming)incoming.alt=places[id].alt;
  if(incoming && incoming!==picture){
    const previous=picture;
    previous.removeAttribute('id');previous.alt='';previous.className='pastPlace';
    incoming.id='landscape';
    previous.before(incoming);
    if(reduced||!pet)previous.remove();
    else {
      // Never remove a background that became current again on a quick reversal.
      for(const animation of incoming.getAnimations())animation.cancel();
      const hide=()=>{if(!previous.id)previous.remove();};
      previous.animate([{opacity:1},{opacity:0}],{duration:487,easing:'ease-out'}).finished.then(hide,hide);
    }
  }
  $('stageBox').style.setProperty('--tint',welcomeTint(id));
  $('place').textContent=places[id].title;
}
// When the target is not cached, decode just its opening frame. Swipe
// reversals invalidate both the old decode and the worker's queued choices.
async function introduce(id,request) {
  const image=new Image();
  image.src='./portraits/'+id+'.arrival.webp';
  image.alt='';
  image.className='arrival';
  image.dataset.forPet=id;
  try { await image.decode(); } catch {return;}
  if(request!==selection||isReady||gallery.closed)return;
  place(id);
  depart(arrival||canvas);
  for(const a of canvas.getAnimations())a.cancel();
  canvas.style.opacity='0';
  canvas.after(image);
  arrival=image;
  canvas.dataset.first=String(Math.round(performance.now()-selectedAt));
  arrive(image,!pet);
}
function reveal(nextPet) {
  const id=nextPet.breed;
  if(options[index].id!==id)return;
  const first=!pet;
  const staged=arrival?.dataset.forPet===id;
  if(!staged){
    if(arrival){depart(arrival);arrival=null;}
    else if(pet!==nextPet)depart(canvas);
    place(id);
  }
  if(pet)scene.remove(pet.group);
  atmosphere.welcome(id);
  passerby.clear();
  pet=nextPet;
  scene.add(pet.group);
  actor=new PetAnimator(pet.rig,pet);
  actor.setModifiers(demo,core.lifeSummary(demo),core.mind.senses(demo));
  view={tx:0,ty:0,tz:0,theta:0,phi:0,dist:0};
  if(staged) {
    actor.play('sit',6000,'',{mode:'hold'});
    actor.update(1/60);
    framePet(camera,actor,1/60,view);
    renderer.render(scene,camera);
    depart(arrival,true);
    arrival=null;
  }
  canvas.style.opacity='';
  isReady=true;
  makerReady();
  canvas.dataset.breed=id;
  canvas.dataset.wait=String(Math.round(performance.now()-selectedAt));
  canvas.dataset.first ||= canvas.dataset.wait;
  canvas.dataset.worker=String(Boolean(gallery.worker));
  $('stageBox').setAttribute('aria-busy','false');
  gesture=0;
  greet();
  if(!staged)arrive(canvas,first);
}
function centerPortrait(selected,animate=true) {
  const row=$('choices');
  if(!selected||!row.clientWidth||row.scrollWidth<=row.clientWidth)return;
  // scrollIntoView(nearest) and scroll-snap can disagree on which thumbnail
  // to align. Center only the strip, leaving the name field and page still.
  const icon=selected.getBoundingClientRect(),bounds=row.getBoundingClientRect();
  const left=row.scrollLeft+icon.left-bounds.left+(icon.width-row.clientWidth)/2;
  row.scrollTo({left,behavior:animate&&!reduced?'smooth':'instant'});
}
new ResizeObserver(()=>centerPortrait($('choices').querySelector('[aria-pressed=true]'),false)).observe($('choices'));
function select(i) {
  if(locked)return;
  const b=at(i);
  if(index!==-1&&b.id===options[index].id){ if(isReady)greet();return; }
  if(index!==-1&&$('name').value!==suggestedName)drafts.set(options[index].id,$('name').value);
  else if(index!==-1)drafts.delete(options[index].id);
  direction=i<index?-1:1;
  index=options.indexOf(b);
  selection++;
  selectedAt=performance.now();
  canvas.dataset.first='';
  canvas.dataset.breed='';
  isReady=false;
  $('count').textContent=String(index+1).padStart(2,'0')+'  /  '+String(options.length).padStart(2,'0');
  suggestedName=qpetI18n.t(core.NAMES[b.id]);
  $('name').placeholder=suggestedName;
  $('name').value=drafts.get(b.id)??suggestedName;
  $('breed').textContent=b.name;
  $('story').textContent=bio[b.id][0];
  $('trait').textContent=b.desc.split(' · ')[0];
  for(const btn of $('choices').children) {
    const selected=btn.dataset.breed===b.id;
    btn.setAttribute('aria-pressed',String(selected));
    if(selected)centerPortrait(btn);
  }
  const choices=[b,at(index+direction),at(index-direction)];
  prepareBackground(choices);
  $('stageBox').setAttribute('aria-busy','true');
  demo=core.createState(b.id);
  updateMusic();
  if(arrival?.dataset.forPet===b.id){
    place(b.id);
    canvas.style.opacity='0';
    const ticket=selection;
    const stamp=()=>{
      if(ticket===selection&&!isReady)canvas.dataset.first=String(Math.round(performance.now()-selectedAt));
    };
    if(arrival.complete&&arrival.naturalWidth)stamp();
    else arrival.addEventListener('load',stamp,{once:true});
  }else if(!gallery.cache.has(b.id))introduce(b.id,selection);
  if(pet?.breed===b.id)reveal(pet);
  gallery.select(choices,reveal);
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
async function fadeOut() {
  if(!soundtrack.music.playing||soundtrack.ctx?.state!=='running')return;
  soundtrack.music.stop(.64);
  await new Promise(resolve=>setTimeout(resolve,660));
}
$('close').onclick = async () => {
  if(locked)return;
  locked=true;
  await fadeOut();
  if(window.intro.close)window.intro.close();
  else window.close();
  locked=false;
};
if (window.intro.chooseBackup) {
  const dialog = $('restoreRoom');
  $('bringHome').hidden = false;
  const secret=$('restorePassword'), confirm=$('confirmRestore');
  function offer(detail) {
    $('restoreTitle').textContent = detail ? '带回小伙伴' : '没有读懂这份备份';
    secret.hidden=!detail?.locked;
    confirm.textContent=detail?.locked?'解锁':'恢复小窝';
    $('restoreInfo').textContent = detail?.locked?'这份小窝备份受密码保护。':detail ?
      '要接「' + detail.name + '」回家吗？这份备份里有 ' + detail.count + ' 只伙伴。请只恢复自己的备份。' :
      '请选取从 QPet 小窝导出的完整 JSON 文件。这里还没有写入任何内容。';
    $('cancelRestore').textContent = detail ? '取消' : '知道了';
    confirm.hidden = !detail;
    if(!dialog.open)dialog.showModal();
    if(detail?.locked)secret.focus();
  }
  $('bringHome').onclick = async() => {
    const detail=await window.intro.chooseBackup();
    if(detail!==false && detail!==undefined)offer(detail);
  };
  confirm.onclick = async() => {
    confirm.disabled=true;
    try {
      if(!secret.hidden) {
        const detail=await window.intro.unlockBackup(secret.value);
        if(!dialog.open)return;
        if(detail)offer(detail);
        else $('restoreInfo').textContent='密码不正确或备份已损坏。';
        secret.value='';
      } else {
        locked=true;
        try{
          await fadeOut();
          if (!await window.intro.restore()) $('restoreInfo').textContent = '保存失败，请检查剩余空间。';
        }finally{locked=false;}
      }
    } finally {confirm.disabled=false;}
  };
  $('cancelRestore').onclick = () => dialog.close();
  dialog.onclose = () => { secret.value='';window.intro.cancelRestore(); };
  window.addEventListener('qpet-restore', ({ detail }) => offer(detail));
  window.QPetSurface?.importReady();
}
canvas.onclick = greet;
if(touch)import('./swipe.js').then(({swipePages})=>
  swipePages(document.querySelector('main'),dir=>select(index+dir),'form,#choices,button,dialog'));
window.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.isComposing || e.repeat || e.target === $('name') || e.target.matches('select')) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    select(index + (e.key === 'ArrowLeft' ? -1 : 1));
  }
  if (e.target === canvas && ['Enter', ' '].includes(e.key)) {
    e.preventDefault();
    greet();
  }
});
window.addEventListener('qpet-language',()=>{
  // The language scanner may have translated the placeholder already.
  // Compare with the previous suggestion so custom nicknames stay intact.
  const input=$('name'),untouched=input.value===suggestedName;
  suggestedName=qpetI18n.t(core.NAMES[options[index].id]);
  input.placeholder=suggestedName;
  if(untouched)input.value=suggestedName;
});
$('name').onfocus = (e) => e.target.select();
document.querySelector('form').onsubmit = e => {
  e.preventDefault();
  if (locked) return;
  const breed=options[index],name=$('name').value.trim() || $('name').placeholder;
  confirmAdoption({breed,name,slot:0,used:0,capacity},async info=>{
    locked = $('adopt').disabled = true;
    try {
      await fadeOut();
      if (await window.intro.adopt({...info,language:qpetI18n.lang,followSystem:qpetI18n.followSystem})) return true;
    } catch {}
    locked = $('adopt').disabled = false;
    updateMusic();
    return false;
  });
};
select(0);
$('arrivalTrack').remove();
document.querySelector('main').removeAttribute('inert');
const clock = new THREE.Clock();
let lastDraw = 0;
function tick(timestamp = 0) {
  requestAnimationFrame(tick);
  if (document.hidden || (touch && timestamp && timestamp - lastDraw < 30)) return;
  lastDraw = timestamp;
  if(drawnDpr!==(window.devicePixelRatio||1))resize();
  const dt = Math.min(0.08, clock.getDelta());
  if (listen&&!locked) soundtrack.music.update(demo,actor,{welcome:true,previewTrack:places[demo.pet.breed].music});
  if(!actor||arrival)return;
  if (isReady && !locked && performance.now() > next){
    const id=pet.breed;
    if(!reduced&&!visited.has(id)&&performance.now()-selectedAt>12900){
      visited.add(id);
      passerby.invite(pet.species==='cat'?'butterfly':'plane',true);
      const duration=passerby.feature.duration*1000;
      actor.play('sit',duration+1200,'看一看',{mode:'hold'});
      next=performance.now()+duration+1020;
    } else greet();
  }
  actor.update(dt);
  framePet(camera, actor, dt, view);
  atmosphere.update(camera, actor);
  if(passerby.feature)passerby.update(camera,actor,{previewing:true});
  renderer.render(scene, camera);
}
tick();
window.addEventListener(
  'pagehide',
  () => {
    gallery.close();
    warmArt.clear();
    arrival?.remove();
    soundtrack.music.stop();
    curtain?.remove();
    passerby.clear();
    atmosphere.clear();
    renderer.dispose();
  },
  { once: true }
);
