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
let save='', backup='', imported='', picker, floatingRequested=0;
const surface={platform:'android',tablet:false,floating:false,paused:false,docked:null,tilt:true};
let sensing=false;
const errors=[];
ipcMain.on('test:mobile',(e,method,value)=>{
  let reply=null;
  if (method==='environment') reply=JSON.stringify(surface);
  if (method==='store') save=value;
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
  await until("document.querySelectorAll('#choices button').length===6");
  await snap('welcome');
  await click('[data-breed=orange]');
  await js("document.getElementById('name').value='柚子'");
  const loaded=once(wc,'did-finish-load');
  await click('#adopt');
  await loaded;
  await until("window.__qpetReady");
  assert.equal((await api('getState()')).pet.name,'柚子');
  await snap('guide');
  await click('[data-skip]');
  await snap('room');
  assert.ok(!(await api('bootstrap()')).config.capabilities.tracking);
  assert.equal(await js("getComputedStyle(document.querySelector('.float-controls')).display"),'none');
  wc.debugger.attach('1.3');
  async function touch(type,...coords) {
    await wc.debugger.sendCommand('Input.dispatchTouchEvent',{
      type:'touch'+type, touchPoints:coords.map(([x,y],id)=>({x,y,id:id+1}))
    });
    await wait(68);
  }
  await touch('Start',[194,387]);
  await touch('End');
  await wait(420);
  assert.equal((await api('getState()')).activity,'pat','single tap');
  await touch('Start',[182,361]);
  await touch('Move',[215,357]);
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
  assert.ok(await inside("$('#tabletMode').hidden && $('[data-tab=brain]').hidden && $('#snapRow').hidden"));
  await snap('family');
  await inside("$('[data-tab=comfort]').click()");
  assert.ok(await inside("!$('#tiltRow').hidden && $('#eventsRow').hidden"));
  await snap('comfort');
  await inside("$('[data-pref=purr]').click()");
  await inside("$('#btnSaveSettings').click()");
  await until("!document.querySelector('#settingsSheet')");
  assert.equal(JSON.parse(save).config.experience.purr,false);
  await wait(7800); // The blanket settles after the sleep entrance, not while standing.
  await snap('bedtime');
  const reload=once(wc,'did-finish-load');
  wc.reload();
  await reload;
  await until('window.__qpetReady');
  assert.ok((await api('getState()')).blanket);
  await api("chat('起床')");
  await api("chat('猫面包')");
  await api("chat('看着我')");
  assert.equal((await api('getState()')).behavior.restingOn,'loaf');
  await js("qpet.showGuide();document.querySelector('[data-skip]').click()");
  await click('#roomChat');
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
  await resize(850,620);
  await change({tablet:true});
  await click('#roomYarn');
  await wait(600);
  assert.ok(sensing);
  await snap('yarn-wide');
  await js("QPetSurface.back()");
  assert.ok(!sensing);
  await change({tilt:false});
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
  assert.equal(prefs.purr,false);
  await resize(255,342);
  await change({floating:true});
  assert.equal(await js("getComputedStyle(document.querySelector('.float-controls')).display"),'flex');
  await snap('floating');
  await resize(43,62);
  await change({docked:'left'});
  await snap('edge');
  assert.equal(await js("getComputedStyle(document.querySelector('#stage')).display"),'none');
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
  assert.deepEqual(errors,[]);
  wc.debugger.detach();
  console.log('Mobile renderer: adoption, real tap/stroke/orbit/hold, sleep, blanket, preferences, reload, phone/tablet, dock handoff and backup/restore passed.');
  app.quit();
}).catch(e=>{console.error(e);app.exit(1);});
