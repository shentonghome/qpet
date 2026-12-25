'use strict';
// Exercise the exact HTML/ES modules staged in the APK using Chromium touch
// events and a local stand-in for the Android view and permission callbacks.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {once} = require('node:events');
const wait = require('node:timers/promises').setTimeout;
const {spawnSync} = require('node:child_process');
const {stage,web} = require('../scripts/stage-android.cjs');
const dir = path.resolve(__dirname,'../dist/mobile-check');
if (!process.versions.electron) {
  stage();
  const p=spawnSync(require('electron'),[__filename],{stdio:'inherit',timeout:140000,windowsHide:true});
  if (p.error) throw p.error;
  process.exit(p.status ?? 1);
}
const {app,BrowserWindow,ipcMain,protocol}=require('electron');
const url='https://appassets.androidplatform.net/';
fs.mkdirSync(dir,{recursive:true});
app.setPath('userData',path.join(dir,'test-profile'));
app.commandLine.appendSwitch('force-device-scale-factor','1');
let save='', backup='', imported='', picker, floatingRequested=0, roomRequested=0;
let qa='',authorized=false;
const surface={platform:'android',tablet:false,floating:false,paused:false,docked:null,tilt:true};
let sensing=false,weatherCalls=0,locateCalls=0;
const errors=[];
let requestPermission=true, dictateId=0;
const careConfig={private:true,allowed:false};
let incomingCare='';
let link={llm:{baseUrl:'https://test.invalid',model:'mock',enabled:false,contextSize:8192},autonomySeconds:45,sleepAutonomyMinutes:45};
ipcMain.on('test:mobile',(e,method,value,operation)=>{
  let reply=null;
  if(method==='mediaPlayers') reply=1;
  if(method==='takeCare'){reply=incomingCare;incomingCare='';}
  if(method==='carePreferences')reply=JSON.stringify(careConfig);
  if(method==='careNotices'){
    if(careConfig.allowed)Object.assign(careConfig,JSON.parse(operation));
    const sender=e.sender;
    setTimeout(()=>sender.executeJavaScript('window.QPetSurface?.result('+value+','+
      JSON.stringify(JSON.stringify(careConfig))+')'),30);
  }
  if(method==='dictate'){
    if(operation==='start'||operation.startsWith('start:'))dictateId=value;
    else if(dictateId){
      const id=dictateId,sender=e.sender;
      const data={text:operation==='stop'?'窗边的朋友':''};
      setTimeout(()=>sender.executeJavaScript('window.QPetSurface?.result('+id+','+JSON.stringify(JSON.stringify(data))+')'),40);
      dictateId=0;
    }
  }
  if(method==='modelConfig')reply=JSON.stringify(link);
  if(method==='saveModel'){
    const patch=JSON.parse(value);
    if(patch.modelKey)link.hasKey=true;
    link.llm={...patch.llm,configured:true};
    reply=JSON.stringify(link);
  }
  if(method==='modelRequest'||method==='modelHistory'){
    const sender=e.sender;
    const data=method==='modelRequest'?{ok:true,content:'OK'}:
        {rows:[{at:Date.now()-20,model:'mock',kind:'test',input:1024,output:8,total:1032,cached:128,limit:8192}]};
    setTimeout(()=>sender.executeJavaScript('window.QPetSurface?.result('+value+','+JSON.stringify(JSON.stringify(data))+')'),30);
  }
  if(method==='update'){
    const sender=e.sender;
    const payload=operation==='check'?{version:'0.5.1',latest:false,file:'qpet.apk',mb:30,notes:'<b>Hello</b>'}:
      operation==='download'?{file:'qpet.apk',downloaded:true}:
      operation==='open'&&requestPermission?{permission:true}:{opened:true};
    if(operation==='open')requestPermission=false;
    if(operation==='download')setTimeout(()=>sender.executeJavaScript('window.QPetSurface?.progress(63)'),10);
    setTimeout(()=>sender.executeJavaScript('window.QPetSurface?.result('+value+','+
      JSON.stringify(JSON.stringify(payload))+')'),operation==='download'?320:50);
  }
  if(method==='queryWeather'||method==='locateWeather'){
    const payload = method==='locateWeather'? (++locateCalls===1 ? null : {lat:31.2,lon:121.5}) :
      {current:{temperature_2m:9,weather_code:61}};
    if(method==='queryWeather')weatherCalls++;
    const sender=e.sender;
    setTimeout(()=>sender.executeJavaScript('window.QPetSurface?.result('+value+','+
      JSON.stringify(JSON.stringify(payload))+')'),45);
  }
  if (method==='environment') reply=JSON.stringify(surface);
  if (method==='store'||method==='commitHome') {save=value;reply=true;}
  if (method==='enterAdmin') {
    const sender=e.sender;
    authorized=operation==='temporary test only';
    const answer=JSON.stringify({result:authorized?'ok':'password'});
    setTimeout(()=>sender.executeJavaScript('window.QPetSurface?.result('+value+','+JSON.stringify(answer)+')'),30);
  }
  if(method==='leaveAdmin')authorized=false;
  if(method==='loadAdmin')reply=authorized?(qa||'null'):'';
  if(method==='storeAdmin'){if(authorized)qa=value;reply=authorized;}
  if (method==='load') reply=save;
  if (method==='chooseBackup') {
    picker=value;
    if (value) backup=save;
  }
  if (method==='takeBackup') { reply=imported; imported=''; }
  if (method==='restore') {
    reply=!save;
    if (reply) save=value;
  }
  if (method==='floatPet') floatingRequested++;
  if (method==='openApp') roomRequested++;
  if (method==='trackGravity') sensing=value;
  e.returnValue=reply;
});
app.whenReady().then(async()=>{
  const mime={html:'text/html',css:'text/css',js:'text/javascript',mp3:'audio/mpeg',webp:'image/webp',png:'image/png'};
  protocol.handle('https', req=>{
    const file=path.resolve(web,decodeURIComponent(new URL(req.url).pathname).slice(1));
    if (!req.url.startsWith(url) || !file.startsWith(web+path.sep) || !fs.existsSync(file))
      return new Response('Denied',{status:403});
    return new Response(fs.readFileSync(file),{headers:{'Content-Type':mime[file.split('.').at(-1)]||'text/plain'}});
  });
  const w=new BrowserWindow({width:390,height:825,useContentSize:true,frame:false,show:false,
    webPreferences:{preload:path.join(__dirname,'mobile-preload.cjs'),contextIsolation:true,sandbox:true,backgroundThrottling:false}});
  const wc=w.webContents;
  wc.setAudioMuted(true);
  wc.on('console-message',(_,level,text,line,source)=>{
    if(level>=3) {errors.push({text,line,source});console.error(String(text).slice(0,410),line);}
  });
  const js=(code)=>wc.executeJavaScript(code,true);
  const api=expr=>js('window.qpet.'+expr);
  const click=sel=>js('document.querySelector('+JSON.stringify(sel)+').click()');
  async function until(code) {
    for(let n=0;n<80;n++){
      if(await js('!!('+code+')')) return;
      await wait(90);
    }
    throw Error('Timed out waiting for '+code+' '+await js("document.querySelector('#err')?.textContent"));
  }
  const snap=async(name)=>{
    await wait(260);
    fs.writeFileSync(path.join(dir,name+'.png'),(await wc.capturePage()).toPNG());
  };
  async function resize(width,height) {
    w.setContentSize(width,height);
    await wait(170);
  }
  const change = async (cfg)=>{
    Object.assign(surface,cfg);
    await js('window.QPetSurface.set('+JSON.stringify(surface)+')');
    await wait(80);
  };
  await w.loadURL(url+'renderer/welcome.html');
  w.show();
  await until("document.querySelectorAll('#choices button').length===15");
  await until("document.querySelector('#preview').dataset.breed==='siamese'");
  await snap('welcome');
  const mounts={};
  for(const id of ['siamese','british','orange','ragdoll','devon','samoyed','yorkie']){
    if(id!=='siamese')await click('#choices [data-breed='+id+']');
    await until("document.querySelector('#preview').dataset.breed==='"+id+"'");
    mounts[id]=await js("Number(document.querySelector('#preview').dataset.wait)");
    assert.equal(await js("document.querySelector('#preview').dataset.worker"),'true');
    await wait(460);
  }
  console.log('Phone WebView layout, selection to mount (ms)',JSON.stringify(mounts));
  await resize(1130,800);
  await click('#choices [data-breed=samoyed]');
  await until("document.querySelector('#preview').dataset.breed==='samoyed'");
  await snap('welcome-tablet');
  assert.ok(await js("document.body.scrollWidth<=innerWidth && document.querySelector('#adopt').getBoundingClientRect().bottom<=innerHeight"));
  await resize(390,825);
  await click('[data-breed=orange]');
  await js("document.getElementById('name').value='柚子'");
  const loaded=once(wc,'did-finish-load');
  await click('#adopt');
  await until("document.querySelector('#confirmAdoption').open");
  await snap('adoption');
  await js('window.QPetSurface.back()');
  assert.equal(save,'');
  await click('#adopt');
  await click('#adoptConfirm');
  await loaded;
  await until("window.__qpetReady");
  assert.equal((await api('getState()')).pet.name,'柚子');
  assert.equal((await api('bootstrap()')).presence.surprisesReady,false);
  if(await js("document.body.dataset.parcel==='home'")){
    await wait(735);
    await snap('home-parcel');
    await click('#skipParcel');
  }
  assert.ok(await js("document.querySelector('#firstSteps b').textContent.includes('柚子')"));
  await snap('guide');
  await click('[data-skip]');
  await snap('room');
  const choose=id=>click('[data-choose="'+id+'"]');
  await click('#roomMenu');
  await click('[data-func=nook]');
  await choose('friends');
  await until("document.querySelectorAll('.guest-list button').length===14");
  await snap('visitor-list');
  await choose('invite-ragdoll');
  await until("document.body.dataset.guest==='ragdoll'");
  await wait(2390);
  await snap('friends');
  await click('#roomMenu');
  await click('[data-func=nook]');
  await choose('friends');
  await until("!document.body.dataset.guest");
  assert.ok(!(await api('bootstrap()')).companions.ragdoll.stage,'inviting does not adopt');
  assert.equal((await api('getState()')).pet.breed,'orange');
  await wait(620);
  assert.ok(!(await api('bootstrap()')).config.capabilities.tracking);
  assert.equal(await js("getComputedStyle(document.querySelector('.float-controls')).display"),'none');
  wc.debugger.attach('1.3');
  async function touch(type,...coords) {
    await wc.debugger.sendCommand('Input.dispatchTouchEvent',{
      type:'touch'+type, touchPoints:coords.map(([x,y],id)=>({x,y,id:id+1}))
    });
    await wait(68);
  }
  // The end of a visit can randomly leave the host gazing at us. A face
  // tap then offers a nose touch by design. Start from a known pose so a
  // single tap and a stroke test only the gesture they are meant to test.
  await api("chat('坐下')");
  assert.equal((await api('getState()')).activity,'sit');
  await wait(450);
  await touch('Start',[194,387]);
  await touch('End');
  await wait(420);
  assert.equal((await api('getState()')).activity,'pat','single tap');
  // A guest can leave the host resting on its mat. Stroke across the cheek
  // (the upper forehead is above the ears when the loaf pose settles).
  await touch('Start',[172,436]);
  await touch('Move',[207,431]);
  await until("window.__qpetReady && !document.body.dataset.guest");
  // Chromium may coalesce a touchmove into the next composited frame.
  for(let i=0;i<9&&(await api('getState()')).activity!=='pet';i++)await wait(40);
  await touch('End');
  assert.equal((await api('getState()')).activity,'pet','finger stroke');
  const count=(await api('getState()')).petStreak.count;
  await touch('Start',[143,401]);
  await touch('Start',[143,401],[249,391]);
  await touch('Move',[103,408],[209,398]);
  assert.ok(await js("document.querySelector('#stage').classList.contains('orbiting')"));
  await touch('End');
  await touch('Start',[146,401],[249,391]);
  await touch('End');
  assert.equal((await api('getState()')).petStreak.count,count,'orbit cannot count as a pat');
  await wait(390);
  await touch('Start',[194,390]);
  await wait(850);
  await touch('End');
  await until("document.querySelector('.radial:not(.hidden)')");
  await snap('wheel');
  const middle = selector => js("(()=>{const b=document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()");
  await touch('Start',await middle('[data-func=sleep]'));
  await touch('End');
  assert.ok((await api('getState()')).sleeping);
  await click('#roomFeed');
  assert.ok((await api('getState()')).blanket);
  await click('#roomPreferences');
  const frame="document.getElementById('settingsSheet').contentDocument";
  await until(frame+".getElementById('btnSaveSettings')?.onclick");
  const inside=expr=>js("(()=>{const d="+frame+"; const $=s=>d.querySelector(s); return "+expr+"})()");
  await inside("($('#btnAbout').click(), $('#releaseAction').click())");
  const nextUpdate=expr=>until(frame+".querySelector('#releaseAction').dataset.op==='"+expr+"'");
  await nextUpdate('download');
  assert.ok(await inside("$('#about').scrollWidth<=$('#about').clientWidth+1 && !$('#releaseNotes b') && $('#releaseNotes div').textContent==='<b>Hello</b>'"));
  await inside("$('#releaseAction').click()");
  await until(frame+".querySelector('#downloadProgress').value===63");
  await inside("$('#releaseAction').click()");
  assert.ok(await inside("$('#downloadProgress').hidden && $('#updateText').textContent.includes('取消')"));
  await inside("$('#releaseAction').click()");
  await nextUpdate('open');
  await inside("$('#releaseAction').click()");
  await until(frame+".querySelector('#updateText').textContent.includes('允许此来源')");
  await inside("$('#releaseAction').click()");
  await until(frame+".querySelector('#updateText').textContent.includes('已打开')");
  await inside("$('#closeAbout').click()");
  assert.ok(await inside("!$('#tabletMode').hidden && !$('[data-tab=brain]').hidden && !$('#snapRow').hidden"));
  const adopted=(await api('getState()')).life;
  const petDate=adopted.birthYear+'-'+adopted.birthday;
  assert.equal(await inside("$('#petBirthday').value"),petDate);
  assert.ok((await inside("$('#diaryAge').textContent")).includes(petDate));
  await snap('family');
  await inside("$('[data-tab=brain]').click()");
  await until(frame+".querySelector('#usage svg')");
  assert.deepEqual(await inside("[$('#resonance :checked').value,$('#inEffort').value,$('#advancedModel').open]"),['natural','auto',false]);
  await inside("$('#resonance [value=deep]').click()");
  assert.ok(await inside("$('#resonanceHint').textContent.includes('回应') && $('#brain').scrollWidth<=$('#brain').clientWidth+1"));
  await snap('resonance');
  await inside("($('#editModel').click(), $('#advancedModel').open=true)");
  await inside("($('#inEffort').value='low', $('#inEffort').dispatchEvent(new Event('change')), $('#inEffort').scrollIntoView({block:'center'}))");
  assert.ok(await inside("$('#effortHint').textContent.includes('服务默认') && $('#brain').scrollWidth<=$('#brain').clientWidth+1"));
  await snap('resonance-advanced');
  await inside("($('#inApiKey').value='test-only', $('#inLlmEnabled').checked=true, $('#testModel').click())");
  await until(frame+".querySelector('#modelLamp').dataset.status==='online'");
  assert.equal(link.llm.resonance,'deep');
  assert.equal(link.llm.effort,'low');
  assert.equal(link.hasKey,true);
  assert.ok(!save.includes('test-only'));
  assert.equal(await inside("$('#inApiKey').value"),'');
  // Saving a profile again must neither erase the stored key nor forward it to a new endpoint.
  await inside("($('#resonance [value=light]').click(), $('#inBaseUrl').value='https://other.invalid', $('#testModel').click())");
  assert.ok(await inside("$('#modelFeedback').textContent.includes('服务地址已更改')"));
  assert.equal(link.llm.resonance,'deep');
  await inside("($('#inBaseUrl').value='https://test.invalid', $('#inEffort').value='auto', $('#testModel').click())");
  await until(frame+".querySelector('#modelFeedback').textContent.includes('连接成功')");
  assert.equal(link.llm.resonance,'light');
  assert.equal(link.llm.effort,'auto');
  assert.equal(link.hasKey,true);
  await inside("($('#editModel').click(),$('#usage').scrollIntoView())");
  await snap('brain');
  await inside("($('#inLlmEnabled').checked=false,$('[data-tab=family]').click())");
  assert.equal(await inside("d.querySelectorAll('[data-slot]').length"),3);
  await inside("$('#keeperCard').click()");
  await snap('ranks');
  await js('QPetSurface.back()');
  await inside("$('.new-slot').click()");
  assert.ok(await inside("$('#slotPicker').open && $('#slotPicker').scrollWidth <= $('#slotPicker').clientWidth+1"));
  await snap('picker');
  await inside("($('#candidates [data-id=husky]').click(),$('#pickAdopt').click())");
  assert.ok(await inside("$('#confirmAdoption').open"));
  await js('QPetSurface.back()');
  assert.ok(await inside("!$('#confirmAdoption').open && $('#slotPicker').open"));
  await js('QPetSurface.back()');
  assert.deepEqual((await api('bootstrap()')).keeper.slots,['orange',null,null]);
  assert.equal(weatherCalls+locateCalls,0);
  await inside("$('[data-tab=desktop]').click()");
  assert.equal(await inside("$('#inWeatherEnabled').checked"),false);
  await inside("($('#inWeatherMode').value='open-meteo',$('#inWeatherMode').dispatchEvent(new Event('change')))");
  await inside("$('#getLocation').click()");
  await until(frame+".getElementById('locationHint').textContent.includes('无法定位')");
  assert.equal(await inside("$('#inWeatherLat').value"),'');
  await inside("$('#getLocation').click()");
  await until(frame+".getElementById('inWeatherLat').value==='31.2'");
  assert.equal(weatherCalls,0);
  await inside("$('#btnWeatherRefresh').click()");
  await until(frame+".getElementById('weatherStatus').textContent.includes('小雨')");
  assert.equal(weatherCalls,1);
  assert.equal(JSON.parse(save).config.weather.openMeteo.lon,121.5);
  await inside("$('#forgetLocation').click()");
  assert.equal(await inside("$('#inWeatherEnabled').checked"),false);
  assert.equal(await inside("$('#inWeatherLon').value"),'');
  await inside("$('[data-tab=comfort]').click()");
  assert.ok(await inside("!$('#tiltRow').hidden && !$('#eventsRow') && !$('#score') && !$('#hearPurr')"));
  assert.ok(await inside("!$('#careAlerts').hidden && $('[data-care=private]').checked && !$('[data-care=water]').checked"));
  await inside("$('[data-care=water]').click()");
  await until(frame+".getElementById('careHint').textContent.includes('未能开启')");
  assert.ok(!await inside("$('[data-care=water]').checked"));
  careConfig.allowed=true;
  await inside("$('[data-care=water]').click()");
  await until("!"+frame+".querySelector('[data-care=water]').disabled");
  assert.ok(careConfig.water);
  assert.equal(JSON.parse(save).config.careNotices,undefined);
  await snap('comfort');
  await inside("$('[data-pref=voice]').click()");
  await inside("$('#btnSaveSettings').click()");
  await until("!document.querySelector('#settingsSheet')");
  assert.equal(JSON.parse(save).config.experience.voice,false);
  assert.equal(JSON.parse(save).config.weather.enabled,false);
  assert.equal(JSON.parse(save).config.weather.openMeteo.lon,null);
  await wait(7800); // The blanket settles after the sleep entrance, not while standing.
  await snap('bedtime');
  const reload=once(wc,'did-finish-load');
  wc.reload();
  await reload;
  await until('window.__qpetReady');
  assert.ok((await api('getState()')).blanket);
  await api("chat('起床')");
  const lastDrink=(await api('getState()')).life.lastCare.water;
  await change({paused:true});
  incomingCare='water';
  await change({paused:false});
  await until("document.querySelector('.radial:not(.hidden) .requested[data-func=water]')");
  assert.equal((await api('getState()')).life.lastCare.water,lastDrink);
  await js("QPetSurface.back()");
  await until("!document.querySelector('.radial:not(.hidden)')");
  await api("chat('猫面包')");
  await api("chat('看着我')");
  assert.equal((await api('getState()')).behavior.restingOn,'loaf');
  await js("qpet.showGuide();document.querySelector('[data-skip]').click()");
  const beforeLab=(await api('getState()')).life.lastCare;
  await click('#roomPreferences');
  await until(frame+".getElementById('version')?.onclick");
  assert.ok(await inside("$('#debugLink').hidden"));
  await inside("Array.from({length:5},()=>$('#version').click())");
  await until("document.querySelector('#settingsSheet.lab')&&"+frame+".querySelector('[data-clip=loaf_paws]')");
  await inside("($('#clipFilter').value='农民踹',$('#clipFilter').dispatchEvent(new Event('input')))");
  assert.equal(await inside("$('#clipList button:not([hidden])').dataset.clip"),'loaf_paws');
  await inside("$('[data-clip=loaf_paws]').click()");
  await until("document.getElementById('stage').dataset.preview==='loaf_paws'");
  await wait(1200);
  await snap('debug-loaf');
  await inside("$('#adminOpen').click()");
  await snap('admin-login');
  await inside("($('#adminSecret').value='no',$('#adminEnter').click())");
  await until("!"+frame+".getElementById('adminError').hidden");
  assert.ok(!qa&&!authorized);
  const currentProgress=JSON.parse(save).keeper;
  const currentSummary=(await api('bootstrap()')).keeper;
  await inside("($('#adminSecret').value='temporary test only',$('#adminEnter').click())");
  await until("!"+frame+".getElementById('testBadge').hidden");
  assert.ok(!await js("document.getElementById('settingsSheet').classList.contains('lab')"));
  assert.equal(JSON.parse(qa).keeper.slots.length,15);
  assert.equal((await api('bootstrap()')).keeper.used,15);
  assert.deepEqual(JSON.parse(save).keeper,currentProgress);
  await snap('admin-home');
  await inside("$('#debugLink').click()");
  await until("document.querySelector('#settingsSheet.lab')&&"+frame+".querySelector('#testPet:not([hidden])')");
  await inside("($('#testPet').value='husky',$('#testPet').dispatchEvent(new Event('change')))");
  await until(frame+".querySelector('[data-clip=howl]')");
  await snap('admin-lab');
  await inside("$('#adminExit').click()");
  await until(frame+".getElementById('testBadge').hidden");
  assert.ok(!authorized);
  assert.equal((await api('getState()')).pet.name,'柚子');
  assert.deepEqual((await api('bootstrap()')).keeper,currentSummary);
  assert.deepEqual(JSON.parse(save).keeper,currentProgress);
  await inside("$('#debugLink').click()");
  await until("document.querySelector('#settingsSheet.lab')&&"+frame+".querySelector('[data-clip=loaf_paws]')");
  await inside("$('#clipGroups [data-group=guest]').click()");
  assert.ok(await inside("!!$('#clipFragment option[value=startled]')"));
  await inside("$('[data-clip=biscuitChick]').click()");
  await until("document.getElementById('stage').dataset.preview==='biscuitChick'");
  await wait(1580);
  await snap('debug-chick');
  await inside("$('[data-clip=ufo]').click()");
  await until("document.getElementById('stage').dataset.preview==='ufo'");
  await wait(2090);
  await inside("$('#clipPause').click()");
  assert.equal(await js("getComputedStyle(document.querySelector('.room-top')).display"),'none');
  assert.ok(await inside("$('#clipList').scrollWidth<=$('#clipList').clientWidth"));
  await snap('debug-ufo');
  await inside("$('#btnClose').click()");
  await until("!document.querySelector('#settingsSheet')&&!document.getElementById('stage').dataset.preview");
  assert.deepEqual((await api('getState()')).life.lastCare,beforeLab);
  assert.equal(JSON.parse(save).config.debugUnlocked,true);
  await click('#roomChat');
  await js("document.getElementById('dictate').dispatchEvent(new KeyboardEvent('keydown',{key:' '}))");
  await until("document.getElementById('dictate').dataset.voice==='listening'");
  await js("document.getElementById('dictate').dispatchEvent(new KeyboardEvent('keyup',{key:' '}))");
  await until("document.getElementById('voiceState').hidden&&!document.getElementById('chatSend').disabled");
  assert.ok(await js("!document.getElementById('chatInput').value && !document.getElementById('voiceState').textContent"));
  await js("document.querySelector('#chatInput').value='来只蝴蝶'");
  await click('#chatSend');
  assert.equal(await js("document.querySelector('#chatbar').classList.contains('hidden')"),true);
  await click('#roomYarn');
  await until("document.body.classList.contains('playing-yarn')");
  assert.ok(sensing);
  await wait(720);
  await snap('yarn');
  await touch('Start',[194,408]);
  await touch('End');
  await until("document.querySelector('#yarnHits').textContent.includes('1 次')");
  await js("QPetSurface.tilt(0.42,-0.76)");
  await snap('pass');
  await change({paused:true});
  assert.ok(!sensing);
  assert.ok(!await js("document.body.classList.contains('playing-yarn')"));
  await change({paused:false});
  assert.ok(JSON.parse(save).state.life.lastCare.play>0);
  await click('#roomWalk');
  await until("document.body.classList.contains('playing-yarn')");
  assert.equal((await api('getState()')).behavior.actionId,'stand');
  assert.ok(sensing);
  await js("window.walkTest=setInterval(()=>QPetSurface.tilt(.58,-.85),75)");
  await until("document.querySelector('#yarnHits').textContent.includes('步') && /[1-9]/.test(document.querySelector('#yarnHits').textContent)");
  await snap('walk');
  await js("clearInterval(window.walkTest)");
  await change({paused:true});
  assert.ok(!sensing && !(await js("document.body.classList.contains('playing-yarn')")));
  await change({paused:false});
  await resize(850,620);
  await change({tablet:true});
  await click('#roomYarn');
  await wait(600);
  assert.ok(sensing);
  await snap('yarn-wide');
  await js("QPetSurface.back()");
  assert.ok(!sensing);
  await change({tilt:false});
  await click('#roomWalk');
  await until("document.body.classList.contains('playing-yarn')");
  await wait(825);
  assert.ok(!sensing);
  await touch('Start',[320,407]);
  await touch('End');
  await until("/[1-9]/.test(document.querySelector('#yarnHits').textContent)");
  await snap('walk-wide');
  await click('#yarnStop');
  await click('#roomYarn');
  await until("document.body.classList.contains('playing-yarn')");
  assert.ok(!sensing);
  await click('#yarnStop');
  await click('#roomPreferences');
  await until(frame+".getElementById('btnSaveSettings')?.onclick");
  await inside("$('[data-tab=desktop]').click()");
  assert.ok(await inside("!$('#tabletMode').hidden"));
  await snap('tablet');
  assert.ok(await inside("!$('#localBackup').hidden"));
  await inside("$('#saveBackup').click()");
  assert.equal(picker,true);
  assert.equal(JSON.parse(backup).state.pet.name,'柚子');
  await inside("$('#soundLevel').value = '18'");
  await inside("$('[data-pref=remindWater]').click()");
  await inside("$('#startFloating').click()");
  await until("!document.querySelector('#settingsSheet')");
  assert.equal(floatingRequested,1);
  const prefs=JSON.parse(save).config.experience;
  assert.equal(prefs.volume,18);
  assert.equal(prefs.remindWater,false);
  assert.equal(prefs.voice,false);
  await resize(168,224);
  await change({floating:true});
  await js("window.presenceEvents=[]; window.stopPresence=qpet.onPresence(v=>presenceEvents.push(v)); true");
  await change({locked:true,paused:true});
  assert.deepEqual(await js("presenceEvents.at(-1)"),{away:true,surprisesReady:false});
  await change({locked:true,paused:false});
  assert.equal((await api('bootstrap()')).presence.away,true);
  await change({locked:false});
  assert.deepEqual(await js("presenceEvents.at(-1)"),{away:false,surprisesReady:false});
  await js("stopPresence()");
  assert.equal(await js("getComputedStyle(document.querySelector('.float-controls')).display"),'none');
  await snap('floating');
  await resize(88,112);
  await change({tablet:false});
  await snap('mini');
  assert.ok(await js("document.elementFromPoint(44,50).id==='floatTouch'"));
  wc.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,x:44,y:50});
  await until("document.querySelector('.float-controls').classList.contains('open')");
  wc.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,x:44,y:50});
  assert.ok(await js("[...document.querySelectorAll('.float-controls button')].every(b=>b.getBoundingClientRect().bottom<=innerHeight)"));
  await click('#floatResize');
  await change({large:true});
  assert.equal(await js("document.querySelector('#floatResize').textContent"),'缩小');
  await resize(43,62);
  await change({docked:'left'});
  assert.deepEqual((await api('bootstrap()')).presence,{away:true,surprisesReady:false});
  await snap('edge');
  assert.equal(await js("getComputedStyle(document.querySelector('#stage')).display"),'none');
  // Exercise Chromium's mobile visual viewport, not just a desktop window
  // resized to phone dimensions. Native surface and layout notifications
  // can arrive in either order when the same WebView changes parents.
  const layout = (width,height) => wc.debugger.sendCommand('Emulation.setDeviceMetricsOverride',
    {width,height,mobile:true,deviceScaleFactor:3});
  const checkSurface = async (width,height) => {
    await until(`document.documentElement.clientWidth===${width} &&
      document.documentElement.clientHeight===${height}`);
    const view=await js(`(()=>{
      const {width,height,scale}=visualViewport, canvas=document.querySelector('#stage');
      return {width,height,scale,stage:[canvas.clientWidth,canvas.clientHeight],
        buffer:[canvas.width,canvas.height],offset:[scrollX,scrollY]};
    })()`);
    assert.equal(view.scale,1);
    assert.deepEqual([view.width,view.height],[width,height]);
    assert.deepEqual(view.offset,[0,0]);
    assert.deepEqual(view.stage,[width,height]);
    assert.ok(Math.abs(view.buffer[0]/width-view.buffer[1]/height)<.02,JSON.stringify(view));
  };
  for (const [width,height,large] of [[88,112,false],[148,192,true],[88,112,false]]) {
    await layout(width,height);
    await change({floating:true,docked:null,tablet:false,large});
    await checkSurface(width,height);
    await js("document.querySelector('#emote').textContent='🐾';document.querySelector('#emote').classList.add('show')");
    await wait(260);
    assert.ok(await js("document.querySelector('#emote').getBoundingClientRect().bottom<=innerHeight"));
    await touch('Start',[44,50]);
    await until("document.querySelector('.float-controls').classList.contains('open')");
    await touch('End');
    assert.ok(await js("document.querySelector('.float-controls').classList.contains('open')"),
      'releasing the grip must not choose a menu action');
    await touch('Start',[Math.floor(width/2),Math.floor(height/2)]);
    await touch('End');
    await change({floating:false,large:false});
    await layout(390,825);
    // Model a page-scale adjustment retained from the small window.
    await wc.debugger.sendCommand('Emulation.setPageScaleFactor',{pageScaleFactor:390/width});
    await wait(180);
    await checkSurface(390,825);
    assert.ok(await js(`['#roomProfile','#roomPreferences','.room-actions'].every(sel=>{
      const box=document.querySelector(sel).getBoundingClientRect();
      return box.width>0 && box.left>=0 && box.top>=0 && box.bottom<=visualViewport.height && box.right<=visualViewport.width;
    })`));
  }
  assert.equal(roomRequested,3);
  await wc.debugger.sendCommand('Emulation.clearDeviceMetricsOverride');
  await resize(780,372);
  await change({floating:false,docked:null,tablet:false});
  await snap('landscape');
  assert.equal((await api('getState()')).pet.name,'柚子');
  assert.equal(await js("document.querySelector('#err').textContent"),'');
  await w.loadURL('about:blank');
  save='';
  await resize(390,825);
  await w.loadURL(url+'renderer/welcome.html');
  await until("window.intro && !document.querySelector('#bringHome').hidden");
  await click('#bringHome');
  assert.equal(picker,false);
  imported='{"version":1}';
  await js('window.QPetSurface.importReady()');
  assert.ok(await js("document.querySelector('#restoreRoom').open && document.querySelector('#confirmRestore').hidden"));
  await click('#cancelRestore');
  await wait(50);
  assert.equal(save,'');
  imported=backup;
  await js('window.QPetSurface.importReady()');
  assert.match(await js("document.querySelector('#restoreInfo').textContent"),/柚子/);
  await snap('restore');
  await js('window.QPetSurface.back()');
  assert.equal(save,'');
  await wait(50);
  imported=backup;
  await js('window.QPetSurface.importReady()');
  const restored=once(wc,'did-finish-load');
  await click('#confirmRestore');
  await restored;
  await until("window.__qpetReady");
  assert.equal((await api('getState()')).pet.name,'柚子');
  assert.equal(JSON.parse(save).state.life.met,JSON.parse(backup).state.life.met);
  assert.deepEqual(JSON.parse(save).keeper,JSON.parse(backup).keeper);
  await click('#roomPreferences');
  await until(frame+".getElementById('btnSaveSettings')?.onclick");
  await inside("($('.new-slot').click(),$('#candidates [data-id=british]').click(),$('#pickAdopt').click(),$('#adoptConfirm').click())");
  await until(frame+".querySelector('#breedGrid .active').dataset.id==='british'");
  assert.deepEqual(JSON.parse(save).keeper.slots,['orange','british',null]);
  assert.equal(JSON.parse(save).state.pet.name,'端端');
  await snap('second');
  await inside("($('#breedGrid [data-id=orange]').click(),$('#btnSaveSettings').click())");
  await until("!document.querySelector('#settingsSheet')");
  assert.equal(JSON.parse(save).state.pet.name,'柚子');
  await w.loadURL('about:blank');
  const home=JSON.parse(save);
  for(const fields of [{version:2},{slots:['orange','orange',null]}]) {
    const incompatible=JSON.stringify({...home,keeper:{...home.keeper,...fields}});
    save=incompatible;
    await w.loadURL(url+'renderer/index.html');
    await until("document.querySelector('#err')?.textContent.includes('已保留原存档')");
    assert.ok(!await js('!!window.__qpetReady || !!window.intro'));
    await w.loadURL('about:blank');
    assert.equal(save,incompatible);
  }
  // Exercise the real gesture -> save -> renderer path, including reduced
  // motion. A new slot is announced once. Re-opening a home is silent.
  const {LocalSession}=require('../shared/localSession');
  const room=new LocalSession({write:data=>{save=JSON.stringify(data);}});
  assert.ok(room.adopt({breed:'siamese'}));
  room.keeper.xp10=510;
  room.saveConfig({hintGestureSeen:true,experience:{sound:false,music:false,quietNight:false}});
  await wc.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[
    {name:'prefers-reduced-motion',value:'reduce'}
  ]});
  await w.loadURL(url+'renderer/index.html');
  await until('window.__qpetReady');
  assert.equal((await api('bootstrap()')).keeper.slots.length,3);
  assert.ok((await api("interact('pet','chin')")).ok);
  assert.equal(JSON.parse(save).keeper.slots.length,4);
  await until("!document.querySelector('#slotUnlock').hidden");
  const badge=await js(`(()=>{
    const el=document.querySelector('#slotUnlock');
    const style=getComputedStyle(el);
    return [el.querySelector('span').textContent,style.animationName,style.animationDuration,style.pointerEvents];
  })()`);
  assert.deepEqual(badge,['第 4 个卡槽已解锁','unlock-fade','2.65s','none']);
  await snap('unlock');
  await until("document.querySelector('#slotUnlock').hidden");
  await w.loadURL(url+'renderer/index.html');
  await until('window.__qpetReady');
  assert.deepEqual((await api('bootstrap()')).keeper.slots,['siamese',null,null,null]);
  await wait(900);
  assert.ok(await js("document.querySelector('#slotUnlock').hidden"));
  assert.deepEqual(errors,[]);
  wc.debugger.detach();
  assert.equal(weatherCalls,1);
  console.log('Mobile renderer: opt-in weather, 3D walk, adoption, real tap/stroke/orbit/hold, sleep, blanket, preferences, reload, phone/tablet, dock handoff, backup/restore and reduced-motion slot unlock passed.');
  app.quit();
}).catch(e=>{console.error(e);app.exit(1);});
