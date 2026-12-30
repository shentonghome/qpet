import {connection,autoSave,fillResonance} from './connection.js';
import {setupNotebook,showDaybook} from './notebook.js';
import {albumPages,showAlbum} from './keepsakeAlbum.js';
import '../mobile/gardenLabels.js';
let modelDraft;
import {icon} from './icons.js';
import {setupAbout} from './about.js';
import {setupUsage} from './usage.js';
import {setupHome} from './home.js';
import {setupAdminClear} from './adminClear.js';
import {catalog} from './catalog.js';
import {setupHelp,petRadar} from './settingsBook.js';
import {swipePages} from './swipe.js';
import {bookTurn} from './bookTurn.js';
import {setupWindowSignals} from './signalGuide.js';
import { chooseTrack, tracks } from './music.js';
import { installPickers } from './picker.js';
import {places,placeImage} from './places.js';
installPickers();
let audition,soundLoading;
function previewBlocked(prefs,c=config){
  return document.hidden||c?.paused||c?.floating||c?.audioInterrupted||prefs.muted||
    state?.preferences?.quiet||window.QPetPlatform.night(prefs);
}
async function prepareAudio(){
  if(previewBlocked(prefsFromForm()))return false;
  if(!audition){
    const {PetSound}=await (soundLoading??=import('./sound.js'));
    audition??=new PetSound();
    audition.configure(prefsFromForm());
  }
  return !previewBlocked(prefsFromForm())&&!$('#comfort').hidden&&!fittingParked;
}
const $ = (s) => document.querySelector(s);
const qpet = window.qpet;

let state = null;
let config = null;
let weatherSnapshot;
let breeds = [];
let selectedBreed = 'siamese';
let toastTimer = null;

function showErr(e) {
  const el = $('#err');
  if (!el) return;
  el.style.display = 'block';
  el.textContent += (e && (e.stack || e.message || e)) + '\n';
}
window.addEventListener('error', (e) => showErr(e.message || e.error));
window.addEventListener('unhandledrejection', (e) => showErr(e.reason));

function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

let companions = {};
let keeper;
let album,albumRequest=0;
async function keepSouvenir(edit){
  const id=++albumRequest;
  const updated=await qpet.album(edit).catch(()=>null);
  if(!updated)return toast('保存失败');
  if(id===albumRequest){album=updated;updatePage();}
}
const drafts=new Map();
const family=setupHome({select:choosePet,adopt:newCompanion});
function diaryDate(date,options){
  return new Intl.DateTimeFormat(window.qpetI18n.lang,options).format(date);
}
function diaryBirthday(info){
  // Birthdays are calendar dates. Parsing a YYYY-MM-DD string as UTC
  // would move the birthday to yesterday for some players.
  const [month,day]=String(info.birthday).split('-').map(Number);
  const date=new Date(2000,month-1,day,12);
  if(info.birthYear)date.setFullYear(info.birthYear);
  return Number.isFinite(date.getTime())?diaryDate(date,{year:info.birthYear?'numeric':undefined,
    month:'short',day:'numeric'}):petDay(info);
}
function showCareTimes(times = {}) {
  const {t}=window.qpetI18n;
  const list = $('#careTimes');
  list.replaceChildren();
  const labels={feed:'吃饭',water:'喝水',bathe:'洗澡',heal:'看病',play:'玩耍'};
  const now = new Date();
  const dateKey = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  for (const [key, label] of Object.entries(labels)) {
    const title = document.createElement('dt'),
      value = document.createElement('dd');
    const stamp = times[key];
    title.textContent=stamp&&key==='feed'&&times.ownFeed>=stamp?'自主吃饭':
      stamp&&key==='water'&&times.ownWater>=stamp?'自主喝水':label;
    if (stamp&&Number.isFinite(new Date(stamp).getTime())) {
      const d = new Date(stamp),
        time = document.createElement('time');
      const delta = dateKey(now) - dateKey(d);
      const date =
        delta === 0
          ? t('今天')
          : delta === 1
            ? t('昨天')
            : diaryDate(d,{year:now.getFullYear()===d.getFullYear()?undefined:'numeric',month:'short',day:'numeric'});
      time.dateTime = d.toISOString();
      time.translate=false;
      time.title = d.toLocaleString(window.qpetI18n.lang);
      time.textContent = date + ' ' + diaryDate(d,{hour:'2-digit',minute:'2-digit'});
      value.append(time);
    } else value.textContent = '暂无记录';
    list.append(title, value);
  }
}
function birthdayText(day, year) {
  if (!day) return '';
  return Number.isInteger(year) && year > 0 ? String(year).padStart(4,'0')+'-'+day : day;
}
function petDay(info) {
  return birthdayText(info.birthday, info.birthYear);
}
function ownerDay() {
  return birthdayText(state.ownerDay?.date, state.ownerDay?.year);
}
function showNestSwatch() {
  const mode=$('#inNestBackdrop').value;
  const place=mode==='auto'?selectedBreed:mode;
  $('#nestOptions').hidden=mode==='plain';
  const preview=$('#nestSwatch');
  if(preview.dataset.place===place)return;
  preview.dataset.place=place;
  preview.style.backgroundImage=placeImage(place);
}
function updatePage() {
  const {t,format,lang}=window.qpetI18n;
  if(config.capabilities.touch)showNestSwatch();
  const b = breeds.find((item) => item.id === selectedBreed);
  const info = companions[b.id];
  const name = $('#inName').value.trim() || info.name;
  $('#selectedInfo').textContent = info.days ? info.stage + ' · 相识第 ' + info.days + ' 天' : '初次见面';
  const selection=$('#selection'), nickname=document.createElement('span');
  nickname.translate=false;
  nickname.textContent=name;
  selection.replaceChildren(b.name, ' · ',nickname);
  const card=$('#breedGrid .breed-btn[data-id="'+selectedBreed+'"] b');
  if(card)card.textContent=name;
  $('#voiceLabel').translate=false;
  $('#voiceLabel').textContent=format('{0}的声音',name);
  $('#diaryTitle').textContent = name;
  $('#diaryPicture').src = './portraits/' + b.id + '.webp';
  $('#diary .cover').classList.toggle('anniversary',!!info.festive);
  $('#diaryAge').translate=false;
  $('#diaryAge').textContent=info.days?[t(info.stage),t('相识 '+info.days+' 天'),t('见过 '+info.visits+' 天'),
    info.birthday&&format('生日 {0}',diaryBirthday(info))].filter(Boolean).join(' · '):
    t('保存选择后，就从今天开始记吧。');
  $('#memoryBook').hidden=!qpet.notebook||selectedBreed!==state.pet.breed;
  $('#diaryBody').hidden = !info.days;
  showDaybook(b.id,albumPages(album,b.id,info.daybook));
  showAlbum(album,b.id,keepSouvenir);
  showGardenLetters(config.garden?.sharing,b.id);
  if (!info.days) return;
  const form=info.physique;
  $('#physique').hidden=!form;
  if(form){
    const siamese=b.id==='siamese';
    $('#bodyKind').textContent=({lean:'轻盈',fit:'匀称',round:'圆润'})[form.condition];
    $('#coatLabel').textContent=siamese?'重点色':'毛量';
    $('#coatKind').textContent=({soft:'柔浅',classic:'柔棕',deep:'深棕',light:'轻薄',normal:'柔软',plush:'蓬松'})[siamese?form.coat:form.season];
    petRadar(form,info.stats||(selectedBreed===state.pet.breed?state.stats:null));
  }
  $('#trust').textContent = info.trust;
  $('#bondScore').textContent = '默契 Lv.' + info.level + '  ·  ' + info.bond + ' 点';
  $('#progress').value = info.bond % 10;
  $('#progress').title = '距离下一级还差 ' + (10 - (info.bond % 10)) + ' 点';
  showCareTimes(info.lastCare);
  const details=$('#details');
  details.translate=false;
  const phrases=[info.part?format('最喜欢摸{0}。',t(info.part)):t('轻轻摸摸我的脑袋，看看我有什么反应。')];
  if(info.part)phrases.push(t('试着问我「喜欢摸哪里」或「还记得我们吗」。'));
  const habits=Object.values(info.habits||{}).map(h=>t(h.name));
  if(habits.length){
    const list=typeof Intl.ListFormat==='function'?new Intl.ListFormat(lang,{style:'short'}).format(habits):habits.join(', ');
    phrases.push(format('已养成：{0}。',list));
  }
  if(info.ritual)phrases.push(format('你们的小默契是{0}。',t(info.ritual)));
  details.textContent=phrases.join(' ');
  const list = $('#journal');
  list.replaceChildren();
  for (const event of info.journal.slice().reverse()) {
    const item = document.createElement('li');
    const time = document.createElement('time');
    const d = new Date(event.at);
    if(!Number.isFinite(d.getTime()))continue;
    time.translate=false;
    time.dateTime=d.toISOString();
    time.textContent=diaryDate(d,{month:'short',day:'numeric'});
    item.append(time, document.createTextNode(event.text));
    list.append(item);
  }
  if (!info.journal.length) list.textContent = '第一次一起吃饭、玩耍、聊天，都值得记下来。';
}
function showGardenLetters(history,breed){
  let page=$('#gardenLetters');
  if(!history?.contacts){
    page?.remove();return;
  }
  if(!page){
    page=document.createElement('details');
    page.id='gardenLetters';
    page.className='weather-box';
    page.translate=false;
    $('#journal').before(page);
  }
  const {t}=window.qpetI18n;
  const people=Object.values(history.contacts);
  const stars=people.length>=3||people.some(c=>c.guest||c.liked&&c.n>=2);
  const label=document.createElement('summary'),unlocks=document.createElement('p');
  label.textContent=t('爪印回信')+' · '+t('附近的伙伴')+' '+people.length;
  unlocks.textContent=t('已解锁双色雏菊')+' · '+t(stars?'已解锁星月花瓶':'招待来客或分享给三位邻居，可解锁星月花瓶。');
  page.replaceChildren(label,unlocks);
  for(const letter of history.letters.slice().reverse()){
    if(letter.from!==breed)continue;
    const entry=document.createElement('p'),who=breeds.find(b=>b.id===letter.to)?.name;
    const date=diaryDate(new Date(letter.at),{month:'short',day:'numeric'});
    entry.textContent=date+' · '+t(who||'附近的伙伴')+' ×'+letter.qty+' · '+
      t(letter.guest?'野餐真开心，下次再一起吃吧！':'谢谢你的心意，给你留了一份小礼物。');
    page.append(entry);
  }
}
// Reformat existing entries in place. This must never reset an unsaved
// name, birthday, outfit or a selection in the language picker.
window.addEventListener('qpet-language',()=>{
  if(companions[selectedBreed])updatePage();
});
const coachingDrafts=new Map();
function currentLesson(){
  return {meet:$('#meeting').value,less:$('#less').value,reset:$('#forgetHabits').checked};
}
for(const el of ['#meeting','#less','#forgetHabits'])$(el).onchange=()=>coachingDrafts.set(selectedBreed,currentLesson());
const wardrobeDrafts=new Map();
let fitting=null,renderLookTimer,holdFittingUntil=0,fittingVisible=false;
let pendingLook=0,previewBroken=false;
const fitPortrait=$('#fittingPortrait'), fitCanvas=$('#fitting');
// Only the wardrobe needs a WebGL context. Present a local portrait until
// the studio is actually in view and the player has finished scrolling.
const fitObserver=new IntersectionObserver(entries=>{
  fittingVisible=entries.at(-1).isIntersecting;
  if(fittingVisible)previewLook();
  else {clearTimeout(renderLookTimer);pendingLook++;}
},{root:$('main'),threshold:0});
fitObserver.observe(fitCanvas);
function deferLook(delay){
  if(fitting||previewBroken||!fittingVisible||$('#family').hidden)return;
  holdFittingUntil=Math.max(holdFittingUntil,performance.now()+delay);
  previewLook();
}
$('main').addEventListener('scroll',()=>deferLook(175),{passive:true});
$('main').addEventListener('pointerdown',()=>deferLook(330),true);
fitCanvas.addEventListener('pointerdown',()=>previewLook(true));
fitCanvas.addEventListener('focus',()=>previewLook(true));
const swatches=document.querySelectorAll('[data-dye]');
function reflectDye(){
  for(const button of swatches)button.setAttribute('aria-pressed',String(button.dataset.dye===$('#wearColor').value));
}
for(const button of swatches) {
  button.style.setProperty('--dye',button.dataset.dye);
  button.onclick=()=>{
    $('#wearColor').value=button.dataset.dye;
    $('#wearColor').dispatchEvent(new Event('input',{bubbles:true}));
  };
}
$('#wearColor').addEventListener('input',reflectDye);
function currentLook() {
  return catalog.outfit(selectedBreed,{neck:$('#wearNeck').value,head:$('#wearHead').value,color:$('#wearColor').value});
}
function rememberLook() {
  wardrobeDrafts.set(selectedBreed,{outfit:currentLook(),birthday:$('#petBirthday').value});
}
function fillLook() {
  const howl=$('#voiceMood option[value="howl"]');
  howl.hidden=selectedBreed!=='husky';
  if(howl.hidden && $('#voiceMood').value==='howl')$('#voiceMood').value='reply';
  $('#hearVoice').textContent='听叫声';
  const info=companions[selectedBreed];
  const draft=wardrobeDrafts.get(selectedBreed);
  const lesson=coachingDrafts.get(selectedBreed) || info.coaching;
  $('#meeting option[value=loaf]').hidden=catalog.byId[selectedBreed].species==='dog';
  $('#meeting').value=lesson?.meet||'';
  $('#less').value=lesson?.less||'';
  $('#forgetHabits').checked=!!lesson?.reset;
  $('#inferred').textContent=info.coaching?.notes?.join(' · ')||'还在慢慢熟悉你。试着告诉它「开会时别叫，趴着陪我就好」。';
  const outfit=catalog.outfit(selectedBreed,draft?.outfit||info.outfit);
  for(const [field,slot] of [['#wearNeck','neck'],['#wearHead','head']]) {
    const select=$(field);
    select.replaceChildren();
    for(const item of catalog.items) if(item.slot===slot && catalog.fits(item,catalog.byId[selectedBreed])) {
      if(item.id==='wreath'&&!config.garden?.stock?.wreath&&outfit.head!=='wreath')continue;
      select.add(new Option(item.title,item.id));
    }
    select.value=outfit[slot];
  }
  $('#wearColor').value=outfit.color;
  reflectDye();
  $('#petBirthday').value=draft?.birthday??petDay(info);
  $('#dayNote').replaceChildren(
    ...(info.estimated?['已按旧档相识时间推算，可以校正。',' ']:[]),
    '输入年月日（如 2000-02-14）或只填月日（02-14），也可以连续输入数字。按设备当地日期庆祝。',
    ...(info.birthZone?[' ','初遇时区 '+info.birthZone]:[]));
  fitPortrait.src='./portraits/'+selectedBreed+'.webp';
  if(!fitting)fitPortrait.hidden=false;
  previewLook();
}
let fittingParked=false;
// Android keeps the entire settings iframe (including unsaved inputs) while
// the WebView moves to the overlay. Its document may still report visible.
const panelChecks=new Set();
function syncPanels(){for(const check of panelChecks)check();}
function watchPanel(panel,resume,pause){
  let active=false;
  const visible=()=>!panel.hidden&&!document.hidden&&!window.frameElement?.hidden&&
    !fittingParked&&!config?.paused&&!config?.floating;
  const check=()=>{
    const now=visible();
    if(now===active)return;
    active=now;
    if(active)resume();
    else pause?.();
  };
  panelChecks.add(check);
  new MutationObserver(check).observe(panel,{attributeFilter:['hidden']});
  queueMicrotask(check);
  return ()=>active&&visible();
}
document.addEventListener('visibilitychange',syncPanels);
window.parkFitting=hidden=>{
  if(hidden===fittingParked)return;
  fittingParked=hidden;
  if(hidden){
    clearTimeout(renderLookTimer);
    pendingLook++;
    fitting?.dispose();
    fitting=null;
    fitPortrait.hidden=false;
  }else previewLook();
  syncPanels();
};
function previewLook(immediate=false) {
  clearTimeout(renderLookTimer);
  const version=++pendingLook;
  const ready=()=>version===pendingLook&&!previewBroken&&!fittingParked&&fittingVisible&&!document.hidden&&
    !window.frameElement?.hidden&&!$('#family').hidden&&!!companions[selectedBreed];
  if(!ready())return;
  const draw=async()=>{
    if(!ready())return;
    try{
      const module=await import('./fitting.js');
      if(!ready())return;
      if(!immediate&&performance.now()<holdFittingUntil){previewLook();return;}
      fitting ||= module.createFitting(fitCanvas);
      fitting.tryOn(selectedBreed,currentLook());
      fitPortrait.hidden=true;
    }catch{
      // Keep the book usable when a phone has no free graphics context.
      previewBroken=true;
      fitPortrait.hidden=false;
      fitCanvas.style.visibility='hidden';
      toast('试戴预览暂时不可用，仍可保存搭配。');
    }
  };
  renderLookTimer=setTimeout(draw,immediate?0:Math.max(fitting?75:460,holdFittingUntil-performance.now()+12));
}
for(const el of document.querySelectorAll('#closet input,#closet select'))el.oninput=()=>previewLook(!fitting);
// A four-digit entry can still be the start of a year. Format it only on blur.
function formatBirthday(input) {
  input.value = input.value.trim()
    .replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3')
    .replace(/^(\d{2})(\d{2})$/, '$1-$2');
  return input.value;
}
for(const id of ['#ownerBirthday','#petBirthday'])$(id).onblur=e=>formatBirthday(e.target);
$('#wearUndo').onclick=()=>{
  wardrobeDrafts.set(selectedBreed,{birthday:$('#petBirthday').value});
  fillLook();
};
$('#wearReset').onclick=()=>{
  wardrobeDrafts.set(selectedBreed,{birthday:$('#petBirthday').value,outfit:catalog.outfit(selectedBreed)});
  fillLook();
};
window.addEventListener('pagehide',()=>fitting?.dispose());
function choosePet(id) {
  drafts.set(selectedBreed,$('#inName').value);
  rememberLook();
  selectedBreed=id;
  fillLook();
  $('#inName').value=drafts.get(id)??companions[id].name;
  updatePage();
}
function buildBreedGrid() {
  family.render(keeper,selectedBreed,id=>drafts.get(id)?.trim()||companions[id].name);
  updatePage();
}
async function newCompanion(info) {
  const arrived=await qpet.adoptSlot(info);
  if(!arrived)return false;
  // The binding has already been durably committed. A refresh error must
  // never invite the owner to try adopting the same pet a second time.
  try {
    const data=await qpet.bootstrap();
    state=data.state;
    companions=data.companions;
    keeper=data.keeper;
    choosePet(info.breed);
    buildBreedGrid();
    // The adoption is already committed. Start the greeting only after
    // the settings window has stopped covering the live scene.
    await window.flushPreferences?.();
    setTimeout(()=>qpet.closeSettings(),0);
  } catch {
    toast('领养已保存，请重新打开设置查看');
    qpet.closeSettings();
  }
  return true;
}

const preferenceFields = [...document.querySelectorAll('[data-pref]')];
const prefsFromForm = () => window.QPetPlatform.preferences(config?.experience,
  Object.fromEntries(preferenceFields.map(el=>[el.dataset.pref,el.type==='checkbox'?el.checked:el.dataset.pref==='realTime'?el.value==='true':
    ['number','range'].includes(el.type)?Number(el.value):el.value])));
let previewEnd,musicTicket=0;
function endMusic() {
  musicTicket++;
  clearTimeout(previewEnd);
  if(!audition||$('#hearMusic').getAttribute('aria-pressed')!=='true')return;
  audition.music.stop(.14);
  qpet.auditioning(false);
  $('#hearMusic').textContent = '试听';
  $('#hearMusic').setAttribute('aria-pressed','false');
}
async function listenMusic() {
  if(!await prepareAudio())return;
  if ($('#hearMusic').getAttribute('aria-pressed') === 'true') return endMusic();
  const prefs = prefsFromForm();
  const dog=catalog.byId[selectedBreed]?.species==='dog';
  const id = chooseTrack({...state,pet:{...state.pet,breed:selectedBreed}},state.activity,
    dog?{house:'dog',hour:window.QPetSeasons?.calendar(config).hour}:{});
  audition?.stop();
  audition.unlock();
  if (!audition.ctx) return toast('当前设备没有可用的声音输出');
  $('#hearMusic').textContent = '停止';
  $('#hearMusic').setAttribute('aria-pressed','true');
  qpet.auditioning(true);
  const ticket=++musicTicket;
  try{await audition.ctx.resume();}catch{if(ticket===musicTicket)endMusic();return;}
  if(ticket!==musicTicket)return;
  if(previewBlocked(prefsFromForm()))return endMusic();
  audition.music.volume(Math.pow(prefs.musicVolume/100,1.12));
  const started=await audition.music.start(id,.52);
  if(ticket!==musicTicket)return;
  if (started) {
    toast(window.qpetI18n.format('正在试听《{0}》',window.qpetI18n.t(tracks[id])));
    previewEnd = setTimeout(endMusic,17000);
  } else if ($('#hearMusic').getAttribute('aria-pressed') === 'true') {
    endMusic();
    toast('暂时无法播放音乐');
  }
}
function updateSoundControls() {
  const prefs = prefsFromForm();
  for(const slider of document.querySelectorAll('#comfort input[type=range]'))
    slider.style.setProperty('--level',slider.value+'%');
  $('#levelText').textContent = prefs.volume + '%';
  $('#hearVoice').disabled = prefs.muted || !prefs.sound || !prefs.voice || !prefs.volume || !prefs.voiceVolume;
  $('#quietHours').hidden=$('#quietHint').hidden=!prefs.quietNight;
  for(const [toggle,input] of [['remindStand','standMinutes'],['remindWater','waterMinutes']])
    document.querySelector('[data-pref='+input+']').disabled=!prefs[toggle];
  audition?.configure(prefs);
  for(const key of ['purrVolume','ambianceVolume','effectVolume','voiceVolume']){
    const input=document.querySelector('[data-pref='+key+']');
    const output=document.querySelector('[data-show='+key+']');
    output.textContent=prefs[key]+'%';
    input.disabled=!prefs.sound||(['purrVolume','voiceVolume'].includes(key)?!prefs.voice:key==='ambianceVolume'&&!prefs.ambiance);
  }
  $('#scoreLevelText').textContent = prefs.musicVolume + '%';
  $('#hearMusic').disabled = prefs.muted || !prefs.music || !prefs.musicVolume;
  if ($('#hearMusic').disabled) endMusic();
  else if (audition?.music.ctx) audition.music.volume(Math.pow(prefs.musicVolume / 100,1.12));
}
async function listen() {
  if(!await prepareAudio())return;
  const breed=selectedBreed,emotion=$('#voiceMood').value;
  const dog=catalog.byId[breed].species==='dog';
  const button=$('#hearVoice');
  if(button.disabled)return;
  audition.unlock();
  if (!audition.ctx) return toast('当前设备没有可用的声音输出');
  await audition.ctx.resume();
  const played=await audition.play({actionId:emotion==='howl'?'howl':dog?'bark':'meow',emotion,
    source:'preview'},{pet:{breed}},{preview:true});
  if(!played)toast('暂时无法播放，请检查声音设置');
  else button.textContent='换一声';
}

function fill() {
  const prefs = window.QPetPlatform.preferences(config.experience);
  const touch=!!config.capabilities.touch;
  $('#floatingQualityRow').hidden=!touch;
  $('#petQualityRow span').textContent=touch?'小窝画质':'桌宠画质';
  $('#petQualityRow select').setAttribute('aria-label',touch?'小窝画质':'桌宠画质');
  window.qpetI18n.apply(prefs.language,true);
  for (const el of preferenceFields) {
    if (el.type !== 'checkbox') el.value = prefs[el.dataset.pref];
    else el.checked = prefs[el.dataset.pref];
  }
  updateSoundControls();
  selectedBreed = state.pet.breed;
  if(touch){
    $('#inNestBackdrop').value=config.nestBackdrop||'auto';
    $('#inNestFrost').value=config.nestFrost||'soft';
  }
  $('#ownerBirthday').value=ownerDay();
  fillLook();
  $('#inName').value = state.pet.name || '';
  buildBreedGrid();
  fillResonance(config.llm);
  modelDraft?.reset(config);
  const w = config.weather || {};
  for (const input of document.querySelectorAll('#inPetSize input'))
    input.checked = input.value === (config.petSize || 'medium');
  $('#inBedding').value = config.bedding || 'auto';
  $('#inFloatBedding').value = config.floatBedding || 'off';
  $('#inRoomMode').value = config.roomMode || 'auto';
  $('#inRoomTemp').value = config.roomTemp ?? 23;
  $('#inRoomMode').onchange = () => {
    $('#roomField').hidden = $('#inRoomMode').value !== 'custom';
  };
  $('#inRoomMode').onchange();
  $('#inBriefing').checked = w.briefing !== false;
  $('#inWeatherEnabled').checked = !!w.enabled&&w.mode!=='manual';
  $('#inWeatherMode').value = !touch&&w.mode==='custom'?'custom':'open-meteo';
  $('#inWeatherCity').value = (w.openMeteo && w.openMeteo.city) || '';
  $('#inWeatherLat').value =
    w.openMeteo && w.openMeteo.lat !== null && w.openMeteo.lat !== undefined ? w.openMeteo.lat : '';
  $('#inWeatherLon').value =
    w.openMeteo && w.openMeteo.lon !== null && w.openMeteo.lon !== undefined ? w.openMeteo.lon : '';
  $('#inWeatherUrl').value = (w.custom && w.custom.url) || '';
  $('#inWeatherKey').value = '';
  $('#inWeatherKey').placeholder = config.weatherHasKey ? '已保存（留空保持不变）' : '可选';
  $('#inWeatherRefresh').value = w.refreshMinutes || 30;
  weatherSnapshot=JSON.stringify(weatherDraft());
  updateWeatherModeUi();
  renderWeatherStatus(config.weatherStatus);
  $('#keys').replaceChildren();
  const dbg = config.debug || {};
  $('#adminOpen').hidden=!!dbg.admin||!qpet.testHome;
  $('#testPet').hidden=$('#testBadge').hidden=$('#testBar').hidden=!dbg.admin;
  $('#keeperCard').hidden=!!dbg.admin;
  $('#localBackup').hidden=!!dbg.admin||!qpet.backup;
  if(dbg.admin) {
    $('#testPet').replaceChildren(...keeper.slots.map(id=>new Option(catalog.byId[id].name,id)));
    $('#testPet').value=selectedBreed;
  } else $('#testPet').replaceChildren();
  $('#inDebugEnabled').checked = !!dbg.enabled;
  $('#inDebugAction').checked = dbg.action !== false;
  $('#inDebugExpr').checked = dbg.expression !== false;
  $('#inDebugState').checked = !!dbg.state;
  $('#inDebugCamera').checked = !!dbg.camera;
  $('#inTop').checked = !!config.alwaysOnTop;
  $('#inShortcuts').checked = config.shortcuts;
  const keys = $('#keys');
  keys.replaceChildren();
  for (const { label, key, available } of config.keys) {
    const name = document.createElement('span'),
      kbd = document.createElement('kbd');
    name.textContent = label;
    kbd.textContent = key;
    if (config.shortcuts && !available) {
      name.className = 'unavailable';
      name.textContent += '（不可用）';
    }
    keys.append(name, kbd);
  }
  const ctRow = $('#ctRow');
  if (!config.capabilities.passthrough) {
    ctRow.style.display = 'none';
  } else {
    ctRow.style.display = 'flex';
    $('#inClickThrough').checked = !!config.clickThrough;
  }
}

function weatherDraft() {
  const coordinate = id => $(id).value.trim() === '' ? null : Number($(id).value);
  return {
    enabled: $('#inWeatherEnabled').checked,
    briefing: $('#inBriefing').checked,
    mode: $('#inWeatherMode').value,
    refreshMinutes: Number($('#inWeatherRefresh').value) || 30,
    openMeteo: {
      city: $('#inWeatherCity').value.trim(),
      lat: coordinate('#inWeatherLat'),
      lon: coordinate('#inWeatherLon')
    },
    custom: { url: $('#inWeatherUrl').value.trim() }
  };
}

function updateWeatherModeUi() {
  const mode = $('#inWeatherMode').value;
  $('#weatherControls').hidden=!$('#inWeatherEnabled').checked;
  $('#wOpenMeteo').style.display = mode === 'open-meteo' ? 'block' : 'none';
  $('#wCustom').style.display = mode === 'custom' ? 'block' : 'none';
  $('#weatherCredit').hidden = mode !== 'open-meteo';
}

function renderWeatherStatus(st) {
  const el = $('#weatherStatus');
  if (!config.weather?.enabled) {
    el.textContent = '状态：天气感知未启用';
    return;
  }
  // Keep labels in separate nodes so a language switch also updates a
  // previously fetched reading, without another location or network request.
  const parts=[];
  if(st?.error)parts.push('天气刷新失败',String(st.error));
  if(st?.hasData){
    const words=String(st.line||st.data?.condition||'').replace(/^天气：/u,'').split('，');
    if(st.error)parts.push('上次记录（不播报）');
    parts.push(...words,st.source);
    const d=st.fetchedAt?new Date(st.fetchedAt):null;
    if(d&&Number.isFinite(d.getTime()))parts.push('更新于 '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'));
  }
  if(!parts.length)parts.push('状态：尚未获取');
  el.replaceChildren(...parts.filter(Boolean).flatMap((word,i)=>i?[' · ',word]:[word]));
}

async function save({ floatAfterSave = false } = {}) {
  const dates={};
  for(const [field,previous] of [['ownerBirthday',ownerDay()],['petBirthday',petDay(companions[selectedBreed])]]) {
    const input=$('#'+field);
    const value=formatBirthday(input);
    if(value===previous || (!value && field==='petBirthday'))continue;
    if(value && !window.QPetCalendar.parseBirthday(value)) {
      $('[data-tab=family]').click();
      $('#anniversary').open=true;
      input.focus(); toast('请填写有效生日，不能晚于今天'); return;
    }
    dates[field==='petBirthday'?'birthday':field]=value;
  }
  for(const el of preferenceFields) if(!el.disabled && !el.checkValidity()){
    $('[data-tab=comfort]').click();
    el.reportValidity();
    return;
  }
  const patch = {
    experience: prefsFromForm(),
    roomMode: $('#inRoomMode').value,
    roomTemp: Number($('#inRoomTemp').value) || 23,
    petSize: $('#inPetSize input:checked').value,
    bedding: $('#inBedding').value,
    ...(config.capabilities.touch?{nestBackdrop:$('#inNestBackdrop').value,nestFrost:$('#inNestFrost').value}:{}),
    ...($('#floatBeddingRow').hidden?{}:{floatBedding:$('#inFloatBedding').value}),
    alwaysOnTop: $('#inTop').checked,
    shortcuts: $('#inShortcuts').checked,
    debug: {
      enabled: $('#inDebugEnabled').checked,
      action: $('#inDebugAction').checked,
      expression: $('#inDebugExpr').checked,
      state: $('#inDebugState').checked,
      camera: $('#inDebugCamera').checked
    }
  };
  // Sending weather resets the live reading and may cause a network request.
  const weather=weatherDraft(),wkey=$('#inWeatherKey').value.trim();
  if(wkey||weatherSnapshot!==JSON.stringify(weather))patch.weather=weather;
  if (config.capabilities.passthrough) patch.clickThrough = $('#inClickThrough').checked;
  try {
    await window.flushPreferences();
    Object.assign(patch,modelDraft());
    if(wkey){
      config=await qpet.setWeatherApiKey(wkey);
      $('#inWeatherKey').value='';
    }
    config = await qpet.saveConfig(patch);
    if(patch.weather)weatherSnapshot=JSON.stringify(weather);
    $('#inApiKey').value='';
    $('#eraseModelKey').checked=false;
    const name = $('#inName').value.trim();
    const outfit=currentLook();
    const coaching=coachingDrafts.get(selectedBreed);
    if (coaching || (name && name !== state.pet.name) || selectedBreed !== state.pet.breed ||
        Object.keys(dates).length ||
        JSON.stringify(outfit)!==JSON.stringify(catalog.outfit(state.pet.breed,state.outfit))) {
      const saved=await qpet.updatePet({ name: name || companions[selectedBreed].name, breed: selectedBreed,
        ...dates,outfit,coaching });
      if(!saved)return toast('只能切换到已领养的伙伴');
    }
    if (floatAfterSave && config.capabilities.overlay) qpet.requestFloat();
    else qpet.closeSettings();
  } catch (e) {
    toast('保存失败：' + (e.message || e));
  }
}

function setupAdmin(showLab) {
  const login=$('#adminLogin'),password=$('#adminSecret'),message=$('#adminError');
  const enter=$('#adminEnter'),cancel=$('#adminCancel'),testPet=$('#testPet');
  let busy=false;
  const errors={password:'密码不正确，请重试。',wait:'请稍候再试。连续输错 5 次需等待 1 分钟。',
    storage:'存档暂时无法读写，请检查存储空间。',denied:'无法切换，请重新打开调试页面。'};
  async function switchHome(op) {
    if(busy||op==='enter'&&!password.value)return;
    busy=enter.disabled=cancel.disabled=true;
    enter.textContent='正在验证…';
    message.hidden=true;
    try {
      const result=qpet.testHome(op,password.value);
      password.value='';
      const response=await result;
      if(!response?.ok) {
        const warning=errors[response?.reason]||errors.denied;
        if(op!=='enter')return toast(warning);
        message.textContent=warning;
        message.hidden=false;
        password.focus();
        return;
      }
      if(login.open)login.close();
      await qpet.preview({op:'close'});
      drafts.clear();
      wardrobeDrafts.clear();
      coachingDrafts.clear();
      const data=await qpet.bootstrap();
      ({state,config,companions,keeper}=data);
      fill();
      $('[data-tab=family]').click();
      toast(config.debug.admin?'已进入管理员测试档':'已回到普通档');
    } finally {
      busy=enter.disabled=cancel.disabled=false;
      enter.textContent='验证并进入';
    }
  }
  $('#adminOpen').onclick=()=>{
    password.value='';
    message.hidden=true;
    login.showModal();
    password.focus();
  };
  cancel.onclick=()=>login.close();
  login.oncancel=e=>{if(busy)e.preventDefault();};
  login.onclose=()=>{password.value='';};
  password.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing){e.preventDefault();switchHome('enter');}
  };
  enter.onclick=()=>switchHome('enter');
  $('#returnHome').onclick=$('#adminExit').onclick=()=>switchHome('leave');
  setupAdminClear(qpet,()=>config,()=>switchHome('reset'));
  testPet.onchange=async()=>{
    if(!config.debug.admin||busy)return;
    busy=testPet.disabled=true;
    try {
      const id=testPet.value,previous=$('#clipList .active')?.dataset.clip;
      if(!await qpet.updatePet({breed:id}))return;
      const data=await qpet.bootstrap();
      ({state,companions,keeper}=data);
      choosePet(id);
      buildBreedGrid();
      await showLab();
      if(previous)$('#clipList [data-clip="'+previous+'"]')?.click();
    } finally {busy=testPet.disabled=false;}
  };
}

function setupLab(){
  const version=$('#version'), link=$('#debugLink');
  link.hidden=!config.debug.unlocked;
  version.onclick=async()=>{
    if(config.debug.unlocked)return;
    // Shader warm-up on a slow GPU must not split a sequence of taps.
    if(!fitting){holdFittingUntil=performance.now()+1380;previewLook();}
    if(await qpet.tapVersion()){
      link.hidden=false;
      if(!config.capabilities.touch)toast('已开启调试，下次打开仍可使用');
      link.click();
    }
  };
  const list=$('#clipList');
  for(const [input,labels] of [['clipFace',window.QPetPlatform.faces],['clipFragment',window.QPetPlatform.fragments]]){
    const select=document.getElementById(input);
    for(const [id,label] of Object.entries(labels))select.add(new Option(label,id));
  }
  const options=()=>({face:$('#clipFace').value,fragment:$('#clipFragment').value,
    strength:Number($('#clipStrength').value),rate:Number($('#clipRate').value),bones:$('#clipBones').checked,
    loop:$('#clipLoop').checked,side:Number($('#clipSide').value),offline:$('#clipOffline').checked});
  const send=(op,id)=>qpet.preview({op,id,...options()});
  let paused=false;
  function pause(on){paused=on;$('#clipPause').textContent=on?'继续':'暂停';}
  const open=async()=>{
    const clips=await qpet.preview({op:'list'});
    if(!Array.isArray(clips))return;
    endMusic();
    for(const el of document.querySelectorAll('nav button')){
      el.classList.remove('active');
      el.removeAttribute('aria-current');
    }
    for(const page of document.querySelectorAll('main > section'))page.hidden=page.id!=='debug';
    $('main').scrollTop=0;
    list.replaceChildren();
    $('#clipFilter').value='';
    for(const {id,name,group} of clips){
      const b=document.createElement('button');
      b.dataset.clip=id;b.dataset.group=group;b.textContent=name;
      b.onclick=()=>{
        list.querySelector('.active')?.classList.remove('active');
        b.classList.add('active');pause(false);
        send('play',id);
      };
      list.append(b);
    }
    filter('all');
  };
  setupAdmin(open);
  link.onclick=open;
  qpet.onOpenLab?.(open);
  if(location.hash==='#debug'&&config.debug.unlocked)open();
  const groups=document.querySelectorAll('#clipGroups button');
  let current='all';
  function filter(group){
    current=group;
    const key=$('#clipFilter').value.trim().toLowerCase().replaceAll('踹','揣');
    for(const b of groups)b.setAttribute('aria-pressed',String(b.dataset.group===group));
    for(const el of list.children){
      const id=el.dataset.clip;
      const label=id==='loaf_paws'?el.textContent+' 农民揣 揣手手':el.textContent;
      el.hidden=(group!=='all' && el.dataset.group!==group) || (!label.includes(key)&&!id.includes(key));
    }
    list.scrollTop=0;
  }
  for(const b of groups)b.onclick=()=>{
    $('#clipFilter').value='';
    filter(b.dataset.group);
  };
  $('#clipFilter').oninput=()=>filter(current);
  for(const el of document.querySelectorAll('#debug .lab-options input,#clipSide,#clipRate'))
    el.onchange=()=>send('adjust');
  for(const input of document.querySelectorAll('#debug .faces select')){
    input.onchange=()=>{
      const selected=list.querySelector('.active')||list.querySelector('[data-clip="sit"]');
      selected?.click();
    };
  }
  $('#clipPause').onclick=()=>{pause(!paused);send(paused?'pause':'resume');};
  $('#clipStep').onclick=()=>{pause(true);send('step');};
  $('#clipHome').onclick=()=>send('home');
  $('#exitPreview').onclick=()=>{
    pause(false);send('stop');
    list.querySelector('.active')?.classList.remove('active');
  };
}

async function boot() {
  const b = await qpet.bootstrap();
  state = b.state;
  config = b.config;
  breeds = b.breeds;
  companions = b.companions;
  keeper=b.keeper;
  if(config.capabilities.touch){
    const backdrop=$('#inNestBackdrop');
    for(const [breed,{title}] of Object.entries(places))backdrop.add(new Option(title,breed));
    const saveView=()=>{
      showNestSwatch();
      qpet.saveConfig({nestBackdrop:backdrop.value,nestFrost:$('#inNestFrost').value}).catch(()=>toast('保存失败'));
    };
    backdrop.onchange=$('#inNestFrost').onchange=saveView;
    $('#nestBackdropRow').hidden=false;
  }
  setupHelp();
  fill();
  let progressChanged=false,slotsChanged=false;
  function refreshProgress(){
    if(slotsChanged)buildBreedGrid();
    else if(progressChanged)family.rank(keeper);
    progressChanged=slotsChanged=false;
  }
  const familyOpen=watchPanel($('#family'),refreshProgress);
  qpet.onProgress?.(receipt=>{
    if(receipt.progress.slots.length!==keeper.slots.length)slotsChanged=true;
    keeper=receipt.progress;
    progressChanged=true;
    if(familyOpen())refreshProgress();
  });
  setupAbout(qpet,config.version);
  if(qpet.backup) {
    const secret=$('#backupPassword'),confirm=$('#backupConfirm'),button=$('#saveBackup');
    $('#privateCopy').onchange=e=>{
      $('#backupSecret').hidden=!e.target.checked;
      secret.value=confirm.value='';
    };
    button.onclick=async()=>{
      const protect=$('#privateCopy').checked;
      if(protect && (secret.value.length<8 || !secret.value.trim()))return toast('备份密码至少 8 位');
      if(protect && secret.value!==confirm.value)return toast('两次密码不同');
      button.disabled=true;
      try {
        if(await qpet.backup(protect?secret.value:''))toast('已导出小窝备份');
      } catch { toast('导出失败，请检查保存位置和文件大小'); }
      finally { button.disabled=false; secret.value=confirm.value=''; }
    };
  }
  if (config.capabilities.touch) {
    $('#fingerRow').hidden = false;
    if(qpet.carePreferences){
      const inputs=[...document.querySelectorAll('[data-care]')];
      $('#careAlerts').hidden=false;
      const refreshCare=c=>{
        for(const el of inputs){el.checked=!!c[el.dataset.care];el.disabled=false;}
        $('#careHint').textContent=c.allowed?'点通知后可以选择照顾方式。':'开启时需要系统通知权限。';
      };
      refreshCare(qpet.carePreferences());
      for(const el of inputs)el.onchange=async()=>{
        const key=el.dataset.care,checked=el.checked;
        for(const field of inputs)field.disabled=true;
        const saved=await qpet.careNotices({[key]:checked});
        refreshCare(saved||qpet.carePreferences());
        if(checked&&!el.checked)$('#careHint').textContent='未能开启。请在系统设置中允许 QPet 发送通知。';
      };
    }
    if(qpet.windowSignals)setupWindowSignals(qpet,config);
    $('#tiltRow').hidden = !config.capabilities.tilt;
    $('#nestParallaxRow').hidden = !config.capabilities.tilt;
    $('[data-tab=brain]').hidden = !config.capabilities.remoteChat;
    $('[data-tab=desktop]').textContent = '小窝';
    $('#snapRow').hidden = $('#dockingHelp').hidden = !config.capabilities.overlay;
    $('#tabletMode').hidden = !config.capabilities.overlay;
    $('#sceneHint').hidden=false;
    $('#beddingLabel').textContent='小窝里的窝垫';
    $('#floatBeddingRow').hidden = !config.capabilities.overlay;
    // Keep the two living spaces and both cushion choices together. Backups
    // are used much less often and can sit below the everyday controls.
    $('#climateWeather').before($('#tabletMode'));
    $('#desktop').append($('#localBackup'));
    $('#startFloating').onclick = () => save({ floatAfterSave: true });
    $('#stopFloating').hidden=!config.keepFloating;
    $('#stopFloating').onclick=()=>{ qpet.closeFloat(); $('#stopFloating').hidden=true; toast('已关闭悬浮陪伴'); };
    $('#inWeatherMode option[value=custom]').remove();
    $('.guide span').textContent = '长按宠物或头像选道具。小窝里单指旋转。小小世界里单指拖动平移，点视角切换旋转，双指捏合缩放。点地面召唤。';
  }
  const systemToggle=$('[data-pref=followSystem]'), language=$('[data-pref=language]');
  language.addEventListener('input',()=>{systemToggle.checked=false;});
  const followSystem=()=>{
    if(!systemToggle.checked)return;
    const code=window.QPetPlatform.systemLanguage();
    language.value=code;
    window.qpetI18n.apply(code,true);
  };
  systemToggle.addEventListener('input',followSystem);
  window.addEventListener('languagechange',followSystem);
  autoSave(qpet,preferenceFields,prefsFromForm,updateSoundControls,toast);
  $('#hearVoice').onclick = listen;
  $('#voiceMood').onchange=()=>{ $('#hearVoice').textContent='听叫声'; };
  $('#hearMusic').onclick = listenMusic;
  setupLab();
  setupUsage(qpet,watchPanel,()=>config?.llm);
  window.addEventListener('pagehide', () => { audition?.stop(); endMusic(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { audition?.stop(); endMusic(); }
    else previewLook();
  });
  $('#inName').oninput = updatePage;
  qpet.onConfig((c) => {
    if(audition&&previewBlocked(prefsFromForm(),c)){
      audition.stop(true);
      endMusic();
    }
    if (c.floating && !config.floating) {
      audition?.stop();
      endMusic();
      if (!$('#debug').hidden) $('#exitPreview').click();
    }
    if (c.debug.enabled !== config.debug.enabled) $('#inDebugEnabled').checked = c.debug.enabled;
    if (c.debug.camera !== config.debug.camera) $('#inDebugCamera').checked = c.debug.camera;
    const visibilityChanged=c.floating!==config.floating||c.paused!==config.paused;
    config = c;
    if(visibilityChanged)queueMicrotask(syncPanels);
    $('#debugLink').hidden=!config.debug?.unlocked;
  });
  let diaryRequest=0;
  const diaryOpen=watchPanel($('#diary'),refreshDiary);
  async function refreshDiary(){
    if(!diaryOpen())return;
    const id=++diaryRequest,request=albumRequest;
    let data,book;
    try{[data,book]=await Promise.all([qpet.bootstrap(),qpet.album?.()]);}
    catch(error){
      if(id===diaryRequest&&diaryOpen())showErr(error);
      return;
    }
    if(id!==diaryRequest||!diaryOpen())return;
    if(request===albumRequest)album=book;
    if(data.config)config.garden=data.config.garden;
    companions=data.companions;
    state=data.state;
    updatePage();
  }
  qpet.onState(s=>{if(selectedBreed===s.pet.breed)refreshDiary();});
  const scrollPositions=new Map();
  const tabs={family:'friends',diary:'diary',comfort:'settings',brain:'hud',desktop:'nook'};
  for(const el of document.querySelectorAll('nav [data-tab]'))
    el.insertAdjacentHTML('afterbegin',icon(tabs[el.dataset.tab]));
  for (const button of document.querySelectorAll('nav button'))
    button.onclick = () => {
      if(!$('#debug').hidden)qpet.preview({op:'close'});
      audition?.stop();
      endMusic();
      for (const el of document.querySelectorAll('nav button')) {
        el.classList.toggle('active', el === button);
        if(el===button)el.setAttribute('aria-current','page');
        else el.removeAttribute('aria-current');
      }
      const panel=$('main'),prior=panel.querySelector(':scope > section:not([hidden])');
      if(prior&&config.capabilities.touch)scrollPositions.set(prior.id,panel.scrollTop);
      for (const page of panel.querySelectorAll(':scope > section'))
        page.hidden = page.id !== button.dataset.tab;
      panel.scrollTop = scrollPositions.get(button.dataset.tab)||0;
      if(button.dataset.tab==='family')previewLook();
      button.scrollIntoView({block:'nearest',inline:'nearest'});
    };
  $('nav').addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    const visible=[...document.querySelectorAll('nav [data-tab]')].filter(b=>!b.hidden);
    const index=visible.indexOf(event.target);
    if(index<0)return;
    const next=event.key==='Home'?0:event.key==='End'?visible.length-1:
      (index+(event.key==='ArrowLeft'?-1:1)+visible.length)%visible.length;
    event.preventDefault();
    visible[next].focus();
    visible[next].click();
  });
  if(config.capabilities.touch){
    // Some WebViews start a selection on the root node, not the label that
    // received the pointer. Keep real text fields and release notes copyable.
    document.addEventListener('selectstart',event=>{
      const target=event.target.nodeType===1?event.target:event.target.parentElement;
      if(!target?.closest('input,textarea,[contenteditable="true"],#releaseNotes div'))event.preventDefault();
    },true);
    const turn=bookTurn($('main'),scrollPositions);
    swipePages($('main'),turn.change,undefined,turn);
  }
  modelDraft=connection(qpet,b,watchPanel);
  setupNotebook(qpet,()=>selectedBreed);
  $('#btnSaveSettings').onclick = () => save();
  $('#btnSaveSettings').disabled=false;
  $('#showGuide').onclick = () => qpet.showGuide();
  const close=async()=>{await window.flushPreferences();qpet.closeSettings();};
  $('#btnClose').onclick=close;
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('dialog[open]')) close();
  });
  for (const link of document.querySelectorAll('[data-credit]')) link.onclick=e=>{
    e.preventDefault();
    qpet.weatherCredit?.(link.dataset.credit);
  };
  const locate = $('#getLocation'), hint=$('#locationHint');
  let edit=0;
  for (const id of ['City','Lat','Lon','Mode']) $('#inWeather'+id).addEventListener('input',()=>{edit++;hint.textContent='';});
  $('#forgetLocation').onclick=()=>{
    edit++;
    for(const id of ['City','Lat','Lon']) $('#inWeather'+id).value='';
    $('#inWeatherEnabled').checked=false;
    updateWeatherModeUi();
    $('#clearLocationStatus').textContent='保存后会清除地点并停止天气查询。';
    hint.textContent='';
  };
  locate.hidden=!qpet.locateWeather;
  locate.onclick=async()=>{
    if(!$('#inWeatherEnabled').checked)return;
    const stamp=++edit;
    locate.disabled=true;
    hint.textContent='正在申请一次系统定位…';
    try {
      const point=await qpet.locateWeather();
      if(stamp!==edit)return;
      if(!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon)) throw Error();
      $('#inWeatherLat').value=point.lat.toFixed(1);
      $('#inWeatherLon').value=point.lon.toFixed(1);
      $('#inWeatherCity').value='';
      hint.textContent='大致位置已填入。确认后可启用并保存，或直接点刷新。';
    } catch {
      if(stamp===edit)hint.textContent='暂时无法定位，请检查系统授权或填写城市。';
    } finally { locate.disabled=false; }
  };
  $('#inWeatherEnabled').addEventListener('change',()=>{
    edit++;
    hint.textContent='';
    $('#clearLocationStatus').textContent='';
    updateWeatherModeUi();
  });
  $('#inWeatherMode').addEventListener('change', updateWeatherModeUi);
  const refresh=$('#btnWeatherRefresh');
  refresh.addEventListener('click',async()=>{
    const weather=weatherDraft();
    if(refresh.disabled||!weather.enabled)return;
    const el=$('#weatherStatus'), stamp=++edit;
    refresh.disabled=true;
    el.textContent='正在刷新天气…';
    try {
      const wkey=$('#inWeatherKey').value.trim();
      if(wkey){
        config=await qpet.setWeatherApiKey(wkey);
        $('#inWeatherKey').value='';
        if(stamp!==edit)return;
      }
      const pre=await qpet.saveConfig({refreshSeparately:true,weather});
      if(pre)config=pre;
      weatherSnapshot=JSON.stringify(weather);
      if(stamp!==edit)return;
      const r=await qpet.weatherRefresh();
      if(stamp!==edit)return;
      config=Object.assign({},config,r.config||{});
      renderWeatherStatus(r.status);
    } catch(e){
      if(stamp===edit)el.replaceChildren('天气刷新失败',' · ',String(e.message||e));
    } finally {
      refresh.disabled=false;
      if(stamp!==edit)renderWeatherStatus(config.weatherStatus);
    }
  });
}

boot().catch(showErr);
