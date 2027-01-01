'use strict';
// Exercise the exact HTML/ES modules staged in the APK using Chromium touch
// events and a local stand-in for the Android view and permission callbacks.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {once} = require('node:events');
const wait = require('node:timers/promises').setTimeout;
const {spawnSync} = require('node:child_process');
const {stage,fixture:{web}} = require('../scripts/stage-android.cjs');
const dir = path.resolve(__dirname,'../dist/mobile-check');
if (!process.versions.electron) {
  stage(true);
  const p=spawnSync(require('electron'),[__filename],{stdio:'inherit',timeout:300000,windowsHide:true});
  if (p.error) throw p.error;
  process.exit(p.status ?? 1);
}
const {app,BrowserWindow,ipcMain,protocol}=require('electron');
const url='https://appassets.androidplatform.net/';
fs.mkdirSync(dir,{recursive:true});
app.setPath('userData',path.join(dir,'test-profile'));
app.commandLine.appendSwitch('force-device-scale-factor','1');
let save='', backup='', imported='', picker, floatingRequested=0, roomRequested=0, photoExports=0,photoBytes=0;
let qa='',authorized=false;
const version=require('../package.json').version;
const surface={platform:'android',version,tablet:false,floating:false,paused:false,docked:null,tilt:true};
let sensing=false,weatherCalls=0,locateCalls=0;
const errors=[];
const dragEvents=[];
let requestPermission=true;
const careConfig={private:true,allowed:false};
const modelProbes=[];
let incomingCare='';
let link={llm:{baseUrl:'https://test.invalid',model:'mock',enabled:false,contextSize:8192},autonomySeconds:45,sleepAutonomyMinutes:45};
// The settings sheet may be closed during a simulated network request.
const sendLater=(sender,script,ms)=>setTimeout(async()=>{
  if(sender.isDestroyed())return;
  try{await sender.executeJavaScript(script);}
  catch(error){if(!sender.isDestroyed())throw error;}
},ms);
ipcMain.on('test:mobile',(e,method,value,operation)=>{
  let reply=null;
  if(['beginDragAt','dragBy','endDrag'].includes(method)) dragEvents.push([method,value,operation]);
  if(method==='mediaPlayers') reply=1;
  if(method==='takeCare'){reply=incomingCare;incomingCare='';}
  if(method==='carePreferences')reply=JSON.stringify(careConfig);
  if(method==='careNotices'){
    if(careConfig.allowed)Object.assign(careConfig,JSON.parse(operation));
    const sender=e.sender;
    setTimeout(()=>sender.executeJavaScript('window.QPetSurface?.result('+value+','+
      JSON.stringify(JSON.stringify(careConfig))+')'),30);
  }
  if(method==='modelConfig')reply=JSON.stringify(link);
  if(method==='authorizeRouter'&&operation!=='cancel'){
    const sender=e.sender;
    setTimeout(()=>sender.executeJavaScript('window.QPetSurface?.result('+value+',null)'),90);
  }
  if(method==='saveModel'){
    const patch=JSON.parse(value);
    if(patch.modelKey)link.hasKey=true;
    link.llm={...patch.llm,configured:true};
    reply=JSON.stringify(link);
  }
  if(method==='modelRequest'||method==='modelHistory'){
    const sender=e.sender;
    const request=method==='modelRequest'?JSON.parse(operation):null;
    if(request?.kind==='test')modelProbes.push(request.messages);
    // A bare OK confirms the connection but fails the correction exercise.
    const content=request?.kind==='test'&&modelProbes.length===2?
      JSON.stringify({name:'小夏',action:'slow_blink'}):'OK';
    const data=method==='modelRequest'?{ok:true,content}:
        {rows:[{at:Date.now()-20,model:'mock',kind:'test',input:1024,output:8,total:1032,cached:128,limit:8192}]};
    sendLater(sender,'window.QPetSurface?.result('+value+','+JSON.stringify(JSON.stringify(data))+')',30);
  }
  if(method==='update'){
    const sender=e.sender;
    const newer=version.replace(/^\d+/,major=>String(Number(major)+1));
    const payload=['check','probe'].includes(operation)?{version:newer,latest:false,file:'qpet.apk',mb:30,notes:'<b>Hello</b>'}:
      operation==='download:'+newer?{file:'qpet.apk',downloaded:true}:
      operation==='open'&&requestPermission?{permission:true}:{opened:true};
    if(operation==='open')requestPermission=false;
    if(operation==='download:'+newer)sendLater(sender,'window.QPetSurface?.progress(63)',10);
    sendLater(sender,'window.QPetSurface?.result('+value+','+
      JSON.stringify(JSON.stringify(payload))+')',operation==='download:'+newer?320:50);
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
  if (method==='exportPhoto') {
    photoExports++;
    photoBytes=typeof operation==='string'?operation.length:0;
    const sender=e.sender,answer=JSON.stringify({saved:photoBytes>100});
    setTimeout(()=>sender.executeJavaScript('window.QPetSurface?.result('+value+','+JSON.stringify(answer)+')'),30);
  }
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
  const click=async sel=>{
    if(sel==='#roomFriends'){
      await click('#quickSwitch');
      await until("document.querySelector('#visitCards:not([hidden]) [data-op=visits]')");
      return click('#visitCards [data-op=visits]');
    }
    return js('document.querySelector('+JSON.stringify(sel)+')?.click()');
  };
  async function touch(type,...coords) {
    await wc.debugger.sendCommand('Input.dispatchTouchEvent',{
      type:'touch'+type, touchPoints:coords.map(([x,y],id)=>({x,y,id:id+1}))
    });
    await wait(68);
  }
  const middle = selector => js("(()=>{const b=document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()");
  const tap=async selector=>{
    await touch('Start',await middle(selector));
    await touch('End');
  };
  async function firstHome(){
    const before=await api('homeLayout()');
    if(!before.moveIn)return;
    await until(`document.querySelector('#moveIn[open][data-phase="choose"]')`,360);
    assert.ok(await js("!document.querySelector('#moveIn canvas')&&document.querySelector('#houseSample').clientWidth>0"));
    await snap('move-in');
    await click('#tourHome');
    await until(`document.querySelector('#moveIn[data-phase="inside"] #sampleFloors:not([hidden])')`);
    await click('[data-sample="1"]');
    await wait(740);
    await snap('move-in-loft');
    assert.ok((await api('homeLayout()')).moveIn);
    await click('#moveInConfirm');
    await until("!document.querySelector('#moveIn[open]')",360);
    assert.ok(!(await api('homeLayout()')).moveIn);
    const intro=(await api('bootstrap()')).keeper.intro||[];
    if(!intro.includes('skipAll')&&!intro.includes('estateUI')){
      // The original regression was deterministic on a clean install,
      // including after the player dismissed the care practice.
      await until("document.querySelector('#room.learning-estate')&&document.querySelector('.lesson-layer .lesson-rim:not([hidden])')",360);
      await snap('estate-highlight');
      for(const id of ['worldMove','findPet','overview','viewModes','seedBox','worldBag','places','quickSwitch','roomJournal','worldMode']){
        const hit=await js(`(()=>{
          const dot=document.getElementById('${id}').getBoundingClientRect();
          const rim=document.querySelector('.lesson-rim').getBoundingClientRect();
          return dot.width>0&&rim.width>=dot.width-1&&rim.left<=dot.left+1&&rim.right>=dot.right-1&&rim.top<=dot.top+1&&rim.bottom>=dot.bottom-1;
        })()`);
        assert.ok(hit,'manor tour highlights '+id);
        if(id==='worldMode')break;
        await tap('.lesson-next');
        await wait(90);
      }
      await tap('.lesson-all');
      await until("!document.querySelector('.lesson-layer')");
      assert.ok((await api('bootstrap()')).keeper.intro.includes('skipAll'));
    }
    await wait(350);
  }
  async function until(code,retries=80) {
    for(let n=0;n<retries;n++){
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
  const nestImage=()=>js("getComputedStyle(document.querySelector('#nestBackdrop')).backgroundImage");
  await w.loadURL(url+'renderer/welcome.html');
  w.show();
  await until("document.querySelectorAll('#choices button').length===15");
  await until("document.querySelector('#preview').dataset.breed==='siamese'");
  await until("!document.querySelector('#maker')");
  assert.equal(await js("!!document.body.dataset.parcel"),false);
  assert.ok(await js('qpetI18n.lang===QPetLocale.deviceLanguage(navigator.languages)'));
  await js(`(()=>{
    const picker=document.querySelector('select[data-language]');
    picker.value='fr-FR';picker.dispatchEvent(new Event('change'));
  })()`);
  assert.equal(await js("document.querySelector('select[data-language]').title"),'Langue');
  assert.equal(await js("document.querySelector('#name').value"),await js("qpetI18n.t('图图')"));
  await js("qpetI18n.apply('zh-CN',true)");
  await change({controlsInsets:[59,0,19,0]});
  const welcomeEdges=await js(`({
    close:document.querySelector('#close').getBoundingClientRect().top,
    adopt:document.querySelector('#adopt').getBoundingClientRect().bottom,
    top:document.body.getBoundingClientRect().top,height:innerHeight,
    density:devicePixelRatio,style:document.documentElement.style.cssText
  })`);
  assert.ok(welcomeEdges.close>=59&&welcomeEdges.adopt<=welcomeEdges.height-19&&welcomeEdges.top===0,
    'the oak background fills the cutout, both adoption controls stay clear '+JSON.stringify(welcomeEdges));
  await change({controlsInsets:[0,0,0,0]});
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
  wc.debugger.attach('1.3');
  assert.equal((await api('getState()')).pet.name,'柚子');
  assert.equal((await api('bootstrap()')).presence.surprisesReady,false);
  {
    assert.equal(await js("document.body.dataset.parcel"),'home');
    assert.ok(await js("['.room-top','.room-actions'].every(s=>{const el=document.querySelector(s);return el.getClientRects().length&&getComputedStyle(el).pointerEvents==='none'})"),'Opening shows the real nook with background actions locked');
    await wait(2100);
    assert.ok(await js("!document.querySelector('#openParcel').hidden"));
    assert.ok(await js("document.querySelector('#practiceShade').getBoundingClientRect().width>=innerWidth-1"));
    await snap('home-parcel');
    await touch('Start',[195,405]);
    await touch('End');
    assert.ok(await js("document.querySelector('#openParcel').hidden&&(!!document.body.dataset.parcel||matchMedia('(prefers-reduced-motion: reduce)').matches)"));
    await until("!document.body.dataset.parcel",240);
  }
  assert.ok(await js("document.querySelector('#firstSteps b').textContent.includes('柚子')"));
  assert.ok(await js("['.room-top','.room-actions'].every(s=>!document.querySelector(s).getClientRects().length) && !!document.querySelector('#nestBackdrop').getClientRects().length"),'Keep the shy introduction clear of the toolbar');
  // Sample the real off-axis camera from parcel -> card, independently of
  // screenshot timing. A 120 px jump in one frame used to look like a teleport.
  const layouts=await js(`(async()=>{
    const {House}=await import('../mobile/house.js');
    const reports=[];
    for(const fps of [15,30,60,120])for(const [x,y] of [[0,120],[-144,8]]){
      const view={setViewOffset(){},clearViewOffset(){}};
      const h={book:{open:false},ui:{guide:{space:{x,y,scale:.8}}},dt:1/fps,
        cardX:0,cardY:0,cardScale:1,introductionTime:0};
      const step=c=>House.prototype.frameBook.call(h,view,c||{});
      const progress=()=>x?h.cardX/x:h.cardY/y;
      const t=[0];
      for(let i=0;i<Math.ceil(fps*.45);i++){step();t.push(progress());}
      const monotone=t.slice(1).every((v,i)=>v>=t[i]&&v<=1);
      const peak=Math.max(...t.slice(1).map((v,i)=>v-t[i]));
      const framed=progress()===1&&Math.abs(h.cardScale-.8)<.001;
      step({floating:true});
      const reset=!h.cardX&&!h.cardY&&h.cardScale===1&&!h.lens;
      h.reducePeek=true;
      step();
      reports.push({fps,monotone,peak,framed,reset,reduced:progress()===1});
    }
    return reports;
  })()`);
  for(const r of layouts)assert.ok(r.monotone&&r.peak<.28&&r.framed&&r.reset&&r.reduced,JSON.stringify(r));
  await snap('guide');
  let overlayIntro=false;
  for(let step=0;step<8;step++){
    if(await js("!document.querySelector('.float-sample').hidden")){
      overlayIntro=true;
      await snap('overlay-intro');
      // The device stub records the request without granting the permission.
      if(await js("!!document.querySelector('#firstSteps [data-connect]')"))await click('#firstSteps [data-connect]');
      assert.equal(floatingRequested,1);
      assert.ok(await js("document.querySelector('#firstSteps').hidden && !document.querySelector('#firstCare').hidden"),'A permission round-trip returns to real care');
      break;
    }
    if(await js("!!document.querySelector('#firstSteps [data-next]')"))await click('#firstSteps [data-next]');
    else break;
  }
  assert.equal(overlayIntro,true,'The guide reaches the overlay permission step');
  assert.ok(await js("document.querySelector('#firstCare').dataset.goal==='pat'&&!document.querySelector('#firstSteps').getClientRects().length"));
  await until("document.querySelector('#practiceShade i').getBoundingClientRect().width>=24");
  await click('#firstCare button:last-child');
  assert.ok((await api('bootstrap()')).keeper.intro.includes('end'));
  assert.equal(await js("document.querySelector('#worldBag').getClientRects().length"),0,'the pantry belongs in the manor');
  await click('#roomInbox');
  await until("document.querySelector('#settingsSheet')?.contentDocument?.querySelector('#mailbox[open] .mail-empty')");
  await js("window.QPetSurface.back()");
  await until("!document.querySelector('#settingsSheet')");
  await click('#quickSwitch');
  await until("document.querySelector('#settingsSheet')?.contentDocument?.querySelector('#memoryBook[open]:not([aria-busy]) #petStory')?.placeholder");
  // Android may resize before or after dispatching the IME inset. The focused
  // text, close button and save button must stay usable without another swipe.
  const frame="document.getElementById('settingsSheet').contentDocument";
  const inside=expr=>js("(()=>{const d="+frame+"; const $=s=>d.querySelector(s); return "+expr+"})()");
  for(const [width,height,first] of [[640,145,true],[568,158,false]]){
    await resize(width,320);
    await inside("$('#petStory').focus()");
    if(first)await resize(width,height);
    await change({controlsInsets:[8,40,0,2],keyboardVisible:true});
    if(!first)await resize(width,height);
    await until(frame+".documentElement.hasAttribute('data-ime')");
    const visible=await inside(`['#petStory','#btnClose','#btnSaveSettings'].map(sel=>{
      const el=$(sel),r=el.getBoundingClientRect(),v=d.defaultView;
      return [sel,r.width>0 && r.height>=38 && r.left>=2 && r.top>=7 && r.right<=v.innerWidth-39 &&
        r.bottom<=v.innerHeight+1 && el.contains(d.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
        [r.x,r.y,r.width,r.height,v.innerWidth,v.innerHeight]];
    })`);
    assert.ok(visible.every(v=>v[1]),JSON.stringify(visible));
    assert.equal(await inside("d.activeElement.id"),'petStory');
    if(first){
      await snap('profile-keyboard');
      await change({controlsInsets:[0,0,0,0],keyboardVisible:false});
      await resize(width,320);
      assert.ok(await inside("!d.documentElement.hasAttribute('data-ime') && $('nav').offsetHeight>0"));
    }
  }
  // A failed write keeps the draft, then a double tap commits exactly once.
  await inside(`(()=>{
    const api=d.defaultView.qpet,original=api.notebook;
    d.attempts=0;
    api.notebook=edit=>edit?.id==='character'&&++d.attempts===1?Promise.resolve(null):original(edit);
    $('#petStory').value='喜欢晒太阳';
    $('#newMemory').value='这句话还没点记下来';
    $('#btnSaveSettings').click();
  })()`);
  await until(frame+".querySelector('#memoryStatus').textContent && !"+frame+".querySelector('#petStory').disabled");
  assert.equal(await inside("$('#petStory').value"),'喜欢晒太阳');
  assert.equal((await api('notebook()')).character,'');
  await inside("(window.lastNotebookDocument=d,$('#btnSaveSettings').click(),$('#btnSaveSettings').click())");
  await until("!document.querySelector('#settingsSheet')");
  assert.equal(await js("(()=>{const n=window.lastNotebookDocument.attempts;delete window.lastNotebookDocument;return n})()"),2);
  await change({controlsInsets:[0,0,0,0],keyboardVisible:false});
  await resize(390,825);
  await click('#quickSwitch');
  await until("document.querySelector('#settingsSheet')?.contentDocument?.querySelector('#memoryBook[open]:not([aria-busy]) #petStory')?.placeholder");
  assert.equal(await inside("$('#petStory').value"),'喜欢晒太阳');
  assert.ok(!(await api('notebook()')).rows.some(r=>r.id.startsWith('pin/')));
  await js("(()=>{const d=document.querySelector('#settingsSheet').contentDocument;d.querySelector('#petStory').value='慢热，但是亲人';d.querySelector('#saveStory').click()})()");
  await until("document.querySelector('#settingsSheet').contentDocument.querySelector('#memoryStatus').textContent");
  assert.equal((await api('notebook()')).character,'慢热，但是亲人');
  await js("document.querySelector('#settingsSheet').contentDocument.querySelector('#defaultStory').click()");
  await until("!document.querySelector('#settingsSheet').contentDocument.querySelector('#petStory').value");
  assert.equal((await api('notebook()')).character,'');
  assert.equal(await js("document.querySelector('#settingsSheet').contentDocument.querySelector('#gardenTouchRow').hidden"),false);
  await js("(()=>{const d=document.querySelector('#settingsSheet').contentDocument;d.querySelector('[data-tab=comfort]').click();const el=d.querySelector('#gardenTouch');el.value='0';el.dispatchEvent(new Event('change',{bubbles:true}))})()");
  assert.equal(await js("localStorage.getItem('qpet.garden.touch')"),'0');
  await js("(()=>{const el=document.querySelector('#settingsSheet').contentDocument.querySelector('#gardenTouch');el.value='2';el.dispatchEvent(new Event('change',{bubbles:true}))})()");
  assert.equal(await js("localStorage.getItem('qpet.garden.touch')"),'1');
  await js("window.QPetSurface.back()");
  await until("!document.querySelector('#settingsSheet')");
  if(await js("!!document.querySelector('#settingsSheet')")){
    await until("document.querySelector('#settingsSheet')?.contentDocument?.querySelector('#brain:not([hidden])') && document.querySelector('#settingsSheet').contentDocument.querySelector('#btnClose')");
    await js("document.querySelector('#settingsSheet')?.contentDocument?.querySelector('#btnClose')?.click()");
    await until("!document.querySelector('#settingsSheet')");
  }
  await snap('room');
  await click('#cameraMode');
  await until("document.querySelector('#viewfinder:not([hidden])')");
  assert.deepEqual(await js("Array.from(document.querySelectorAll('#viewfinder [data-crop]'),b=>b.dataset.crop)"),['photo','square','wide']);
  await click('#viewfinder [data-crop=square]');
  assert.equal(await js("document.querySelector('#viewfinder [data-crop=square]').getAttribute('aria-pressed')"),'true');
  await click('#cameraGrid');
  assert.ok(await js("document.querySelector('#viewfinder .crop').classList.contains('grid')"));
  await click('#cameraPan');
  assert.equal(await js("document.querySelector('#cameraPan').getAttribute('aria-pressed')"),'true');
  await click('#cameraPan');
  await click('#viewfinder [data-crop=photo]');
  await snap('camera');
  await click('#shutter');
  await until("document.querySelector('#shutter')?.disabled===false && document.querySelector('#toast').textContent.includes('已保存到图片文件夹')",120);
  assert.equal(photoExports,1);
  assert.ok(photoBytes>100,'the camera sends an encoded JPEG frame to the host');
  await click('#cameraExit');
  await until("document.querySelector('#viewfinder').hidden");
  const choose=id=>click('[data-choose="'+id+'"]');
  await click('#worldMode');
  await until("document.body.classList.contains('in-world')");
  await firstHome();
  await click('#roomFriends');
  await until("document.querySelectorAll('#visitCards .visit-list article').length===14");
  await snap('visitor-list');
  await click('#visitCards [data-op=invite][data-id=ragdoll]');
  // The invitation belongs to the little-world friendbook. It does not use
  // the separate close-up visitor dataset. Reopen the book and observe the
  // actual arrival state, then confirm that a guest can be sent home.
  await click('#roomFriends');
  await until("document.querySelector('#visitCards [data-guest=ragdoll] small')?.textContent==='来访中'",220);
  await wait(2390);
  await snap('friends');
  await click('#visitCards [data-op=bye][data-id=ragdoll]');
  await until("!document.querySelector('#visitCards [data-guest=ragdoll] small') || document.querySelector('#visitCards [data-guest=ragdoll] small')?.textContent==='正在道别'");
  assert.ok(!(await api('bootstrap()')).companions.ragdoll.stage,'inviting does not adopt');
  assert.equal((await api('getState()')).pet.breed,'orange');
  await wait(620);
  assert.ok(!(await api('bootstrap()')).config.capabilities.tracking);
  assert.equal(await js("getComputedStyle(document.querySelector('.float-controls')).display"),'none');
  const checkStrip=async()=>{
    assert.deepEqual(await js("Array.from(document.querySelectorAll('.room-actions button'),e=>e.id)"),
      ['roomFeed','roomWater','roomProfile','worldMode','roomChat']);
    assert.ok(await js(`Array.from(document.querySelectorAll('.room-actions button')).every(b=>{
      const r=b.getBoundingClientRect();
      return r.width>=44 && r.height>=44 && r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
        document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b;
    })`),'five reachable touch targets');
    assert.ok(!await js("document.querySelector('#roomYarn,#roomWalk')!==null"));
  };
  await checkStrip();
  // Reproduce the notch, system swipe and asymmetric landscape insets from
  // the Android host without ever shrinking the room canvas or the book.
  for(const edge of [[46,0,20,46],[0,46,20,0],[0,0,0,0]]){
    await resize(edge[3]||edge[1]?848:390,edge[3]||edge[1]?390:825);
    await change({controlsInsets:edge});
    assert.ok(await js(`(()=>{
      const [top,right,bottom,left]=${JSON.stringify(edge)};
      const r=document.getElementById('stage').getBoundingClientRect();
      return !r.x&&!r.y&&r.width===innerWidth&&r.height===innerHeight&&
        ['#cameraMode','#roomPreferences','#roomProfile','#roomChat'].every(key=>{
          const b=document.querySelector(key).getBoundingClientRect();
          return b.width>0 && b.left>=left && b.right<=innerWidth-right && b.top>=top && b.bottom<=innerHeight-bottom;
        });
    })()`),'only controls retreat from the display cutout');
  }
  const [px,py]=await middle('#roomProfile');
  assert.ok(Math.abs(px-195)<2 && py>700,'portrait is in the thumb area');
  await touch('Start',[px,py]);await wait(590);
  await until("document.querySelector('#radialMenu .radial-item')?.getClientRects().length");
  await touch('End');
  assert.ok(await js("document.querySelector('#roomProfile').getAttribute('aria-expanded')!=='true'"));
  await js("window.QPetSurface.back()");
  await until("!document.querySelector('#radialMenu .radial-item')?.getClientRects().length");
  await tap('#viewModes');
  await until("!document.querySelector('#viewSheet').hidden");
  await wait(260);await tap('#seeEyes');
  await until("!document.querySelector('#travelView').hidden");
  await snap('through-the-eyes');
  await tap('#leaveView');
  await tap('#viewModes');await wait(245);
  await tap('#flyPlane');
  await until("!document.querySelector('#travelView').hidden");
  await wait(320);await snap('folded-letter');
  await js("window.QPetSurface.back()");
  await until("document.querySelector('#travelView').hidden");
  if(await js("document.querySelector('#room').classList.contains('little-world')")){
    await tap('#cameraMode');await until("document.querySelector('#cameraPostcard').getClientRects().length");
    for(const key of ['season','roof']){
      await tap('#cameraPostcard');await wait(375);
      assert.equal(await js("document.querySelector('#cameraPostcard').getAttribute('aria-pressed')"),'true');
      assert.ok(await js("document.querySelector('#toast').getBoundingClientRect().height<88"));
      await snap('postcard-'+key);
    }
    await tap('#cameraExit');
    await until("document.querySelector('#viewfinder').hidden");
  }
  const stats=await api('getState()');
  await tap('#roomProfile');
  const hudOpen="document.querySelector('#roomProfile').getAttribute('aria-expanded')==='true' && !!document.querySelector('#hud:not(.hidden)')";
  await until(hudOpen);
  await snap('thumb-status');
  await tap('#hud .row');
  assert.ok(await js(hudOpen),'reading the card does not close it');
  await tap('#roomFeed');
  await until("document.querySelector('#hud.hidden')");
  assert.equal((await api('getState()')).life.lastCare.feed,stats.life.lastCare.feed,'tap outside never feeds');
  await tap('#roomProfile');
  await tap('#roomProfile');
  await until("document.querySelector('#hud.hidden')");
  await tap('#roomProfile');
  await touch('Start',[194,387]);
  await touch('End');
  await until("document.querySelector('#hud.hidden')");
  assert.equal((await api('getState()')).petStreak?.count,stats.petStreak?.count,'tap outside never pets');
  await tap('#roomProfile');
  await js('QPetSurface.back()');
  await until("document.querySelector('#hud.hidden')");
  await tap('#roomWater');
  await until("window.qpet && document.querySelector('#roomProfile').getAttribute('aria-expanded')==='false'");
  assert.ok((await api('getState()')).life.lastCare.water>(stats.life.lastCare.water||0));
  // Use the actual indoor basket, pathfinding, camera and user passes.
  assert.ok(!sensing);
  await until("document.body.classList.contains('in-world')");
  await wait(1200);
  await snap('ball-in-room');
  await click('#roomFriends');
  await until("document.querySelector('#visitCards:not([hidden]) .visit-list [data-id]')");
  assert.ok(await js("!document.body.dataset.guest && !document.querySelector('#nook .guest-list') && document.body.classList.contains('in-world')"),'The room must keep its own guests and scene');
  await click('#visitCards [data-op=close]');
  async function atlasPoint(item){
    const key='object'+item.id;
    if(await js("document.querySelector('#room.map-place')!==null"))await click('#atlasBack');
    if(!await js("document.querySelector('#room.map-open')!==null"))await click('#overview');
    await until("document.querySelector('#room.map-open #atlasPins .atlas-pin')");
    await click('#atlasIndex');
    await until("document.querySelector('#atlasShade:not([hidden]) #atlasItems [data-point=pier]')");
    const keys=await js("Array.from(document.querySelectorAll('#atlasItems [data-point]'),b=>b.dataset.point)");
    assert.equal(new Set(keys).size,keys.length,'map lists each place once');
    const layout=await api('homeLayout()');
    const H=require('../shared/habitat');
    for(const f of layout.items.filter(f=>H.catalog[f.type].category!==5))
      assert.ok(keys.includes('object'+f.id),'map omits '+f.type+' '+f.id);
    assert.equal(keys.filter(k=>k.startsWith('window')).length,H.windows.length*(layout.plan?.stairs?2:1));
    assert.deepEqual(keys.filter(k=>k.startsWith('plot')).sort(),H.gardenBeds.map(b=>'plot'+b.slots[0]).sort());
    assert.equal(keys.filter(k=>k==='pier').length,1);
    await click('#atlasItems [data-point="'+key+'"]');
    await until("document.querySelector('#room.map-place #atlasShade[hidden]') && !document.querySelector('#atlasBack').hidden");
    await wait(1000);
    assert.ok(await js("!document.querySelector('#viewSheet:not([hidden]),.river-underwater:not([hidden])')&&!document.body.classList.contains('playing-yarn')"),
      'choosing a place only moves the camera');
  }
  const touchPlace=async()=>{
    const point=await js("[innerWidth/2,innerHeight/2]");
    assert.equal(await js("document.elementFromPoint(innerWidth/2,innerHeight/2).id"),'stage');
    await touch('Start',point);await touch('End');
  };
  async function leaveAtlas(){
    if(await js("!!document.querySelector('#room.map-place')"))await click('#atlasBack');
    if(await js("!!document.querySelector('#room.map-open')"))await click('#atlasBack');
    await until("document.querySelector('#atlas').hidden&&!document.querySelector('#room.map-open,#room.map-place')");
  }
  const fixtures=(await api('homeLayout()')).items;
  const basket=fixtures.find(f=>f.type==='basket'&&!f.deck&&f.z<3.6);
  assert.ok(basket&&!fixtures.some(f=>f.type==='wool'),'new rooms store the yarn inside an indoor basket');
  let invitedFurniture;
  async function inviteBall(){
    invitedFurniture=(await api('homeLayout()')).items;
    await atlasPoint(basket);
    await touchPlace();
    await until("document.querySelector('#viewSheet:not([hidden]) #choose-wool')");
    assert.deepEqual(await js("Array.from(document.querySelectorAll('#viewOptions .pick-toy'),b=>b.id)"),
      ['choose-fetchBird','choose-fetchDisc','choose-fetchBall','choose-ball','choose-wool']);
    assert.ok(!sensing,'browsing toys must not start the motion sensor');
    await snap('basket-'+(await js('innerWidth')));
    await tap('#choose-wool');
    try {
      await until("document.body.classList.contains('playing-yarn')",265);
    } catch(err) {
      await snap('ball-invite-failed');
      const {activity,stats,sleeping,sick,doze,waking,behavior}=await api('getState()');
      console.error('Basket invitation',await js("['#waypoint','#worldTip','#toast','#bubble'].map(s=>document.querySelector(s).textContent)"),
        {activity,energy:stats.energy,sleeping,sick,doze:!!doze,waking:waking?.end-Date.now(),action:behavior.actionId});
      throw err;
    }
    await wait(740);
    assert.deepEqual((await api('homeLayout()')).items,invitedFurniture,'borrowing yarn keeps every installed piece in place');
  }
  await inviteBall();
  assert.ok(sensing);
  await snap('world-yarn');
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
  await checkStrip();
  await inviteBall();
  assert.ok(sensing);
  await snap('yarn-wide');
  await js("QPetSurface.back()");
  assert.ok(!sensing);
  await leaveAtlas();
  await change({tilt:false});
  await resize(712,340);
  await checkStrip();
  await tap('#roomProfile');
  await until(hudOpen);
  await snap('landscape-status');
  await js("QPetSurface.back()");
  await until("document.querySelector('#hud.hidden')");
  assert.ok(await js("document.body.classList.contains('in-world')"));
  await inviteBall();
  assert.ok(!sensing);
  await touch('Start',[320,204]);
  await touch('End');
  await until("/[1-9]/.test(document.querySelector('#yarnHits').textContent)");
  await click('#yarnStop');
  await wait(180);
  const afterPlay=await api('homeLayout()');
  assert.ok(!await js("document.body.classList.contains('playing-yarn')"));
  assert.deepEqual(afterPlay.items,invitedFurniture,'returning the borrowed toy must not move the basket or add loose yarn');
  await leaveAtlas();
  await resize(850,620);
  await click('#worldMode');
  await until("!document.body.classList.contains('in-world')");
  await resize(390,825);
  await change({tablet:false,tilt:true});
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
  assert.equal(await js("!!document.querySelector('#radialMenu [data-tool=pom]')"),false);
  const meters=await js(`(async()=>{
    const menu=document.getElementById('radialMenu');
    const {updateCareLevels}=await import('./careLevels.js');
    const controls=['feed','water'].map(id=>menu.querySelector('[data-func='+id+']'));
    const read=()=>controls.map(button=>{
      const fill=button.querySelector('[data-level]');
      return [button.title,fill.getAttribute('visibility'),fill.transform.baseVal.getItem(0).matrix.f];
    });
    const initial=read();
    updateCareLevels(menu,{fullness:50,hydration:0},s=>s);
    const half=read();
    updateCareLevels(menu,{fullness:-1,hydration:110},s=>s);
    const full=read();
    updateCareLevels(menu,(await qpet.getState()).stats,qpetI18n.t);
    return {initial,half,full};
  })()`);
  assert.ok(meters.initial.every(([title])=>/\d+%$/.test(title)));
  assert.deepEqual(meters.half,[['饱食 50%','visible',12.5],['水分 0%','hidden',22]]);
  assert.deepEqual(meters.full,[['饱食 0%','hidden',21],['水分 100%','visible',2]]);
  await snap('wheel');
  await touch('Start',await middle('[data-func=sleep]'));
  await touch('End');
  assert.ok((await api('getState()')).sleeping);
  assert.equal(await js("document.querySelector('#roomWater span').textContent"),'摸摸');
  assert.equal(await js("document.querySelector('#roomFeed span').textContent"),'盖毯');
  await click('#roomFeed');
  assert.ok((await api('getState()')).blanket);
  await change({controlsInsets:[59,0,19,0]});
  await click('#roomPreferences');
  await until(frame+".getElementById('btnSaveSettings')?.onclick");
  assert.ok(await inside(`$('#btnClose').getBoundingClientRect().top>=59 &&
    $('#btnSaveSettings').getBoundingClientRect().bottom<=innerHeight-19 &&
    d.defaultView.innerHeight===innerHeight`),'fresh settings sheet inherits edges while covering the screen');
  await change({controlsInsets:[0,0,0,0]});
  assert.ok(await inside("$('#btnClose').getBoundingClientRect().top<59"),'sheet loses old cutout when bounds change');
  assert.deepEqual(await inside(`['footer','main','input[type=text],input:not([type])'].map(s=>{
    const el=$(s);
    return [d.defaultView.getComputedStyle(el).userSelect,
      el.dispatchEvent(new d.defaultView.Event('selectstart',{bubbles:true,cancelable:true}))];
  })`),[['none',false],['none',false],['text',true]],'touch selection stays inside editable fields');
  await js(`(()=>{
    const canvas=document.getElementById('stage'),gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
    const clear=gl.clear;
    window.sceneClears=0;
    gl.clear=function(...args){window.sceneClears++;return clear.apply(this,args)};
    window.endClearCheck=()=>{gl.clear=clear;delete window.sceneClears;delete window.endClearCheck};
  })()`);
  await wait(360);
  assert.equal(await js('window.sceneClears'),0,'the opaque book must not repaint the hidden WebGL stage');
  await until(frame+".querySelector('#btnAbout.has-release')");
  assert.ok(await inside("$('#btnAbout').getAttribute('aria-label').includes('新版本')"));
  await inside("$('#btnAbout').click()");
  const checkVersion=async()=>assert.deepEqual(await inside("[$('#version').textContent,$('#aboutVersion').textContent]"),['v'+version,'v'+version]);
  await checkVersion();
  await snap('about-version');
  assert.equal(await inside("$('#releaseAction').dataset.op"),'download');
  await inside("$('#autoUpdates').click()");
  await until(frame+".querySelector('#autoUpdates:not(:disabled):not(:checked)')");
  assert.equal(JSON.parse(save).config.releaseNotice.auto,false);
  await inside("$('#autoUpdates').click()");
  await inside("$('#checkAgain').click()");
  const nextUpdate=expr=>until(frame+".querySelector('#releaseAction').dataset.op==='"+expr+"'");
  await nextUpdate('download');
  await checkVersion();
  assert.ok(await inside("$('#about').scrollWidth<=$('#about').clientWidth+1 && !$('#releaseNotes b') && $('#releaseNotes div').textContent==='<b>Hello</b>'"));
  // Cancel once during verification and again after transfer starts. A stale
  // native callback may not restart the transfer or block the next retry.
  await inside("($('#releaseAction').click(),$('#releaseAction').click())");
  assert.ok(await inside("$('#updateText').textContent.includes('取消')"));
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
  assert.ok(await inside(`[...d.querySelectorAll('nav [data-tab]')].every(tab=>{
    const svg=tab.querySelector('svg');
    return svg?.childElementCount && svg.getBBox().width>0 && svg.getBBox().height>0;
  })`),'All settings tabs, including the diary, have a visible icon');
  // Checking just the selected tab after release misses two superimposed
  // sheets. Measure both visible edges before lifting, including a drag
  // starting on a closed picker. The diary has its own nested sections.
  await inside("$('[data-tab=desktop]').click()");
  for(const [selector,dx,destination] of [['#inBedding',120,'comfort'],['#comfort>h3',-120,'desktop']]){
    const [x,y,origin]=await inside(`(()=>{
      const target=$('${selector}');
      target.scrollIntoView({block:'center'});
      const r=target.getBoundingClientRect(),f=d.defaultView.frameElement.getBoundingClientRect();
      return [r.x+f.x+r.width/2,r.y+f.y+r.height/2,$('main>section:not([hidden])').getBoundingClientRect().x];
    })()`);
    await touch('Start',[x,y]);
    for(const offset of [.25,.65,1])await touch('Move',[x+dx*offset,y]);
    if(!await inside("d.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches")){
      const [here,edge,next,far]=await inside(`['main>section:not([hidden])','main>section.beside'].flatMap(s=>{
        const r=$(s).getBoundingClientRect();
        return [r.left,r.right];
      })`);
      assert.ok(Math.abs(here-origin-dx)<2,'the outgoing settings page follows the finger');
      assert.ok(dx>0?far<=here:edge<=next,'neighbouring controls cannot cover the current page');
      assert.equal(await inside("$('#daybook').style.transform"),'');
    }
    await touch('End');
    await until(frame+".querySelector('[data-tab="+destination+"].active')&&!"+frame+".querySelector('main.turning')");
    assert.equal(await inside("!!$('dialog[open]')"),false);
  }
  await inside("$('[data-tab=family]').click()");
  const adopted=(await api('getState()')).life;
  const petDate=adopted.birthYear+'-'+adopted.birthday;
  assert.equal(await inside("$('#petBirthday').value"),petDate);
  const anniversary=new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'short',day:'numeric'}).format(new Date(petDate+'T12:00:00'));
  assert.ok((await inside("$('#diaryAge').textContent")).includes(anniversary),'Birthdays show the same day in local calendar format');
  await snap('family');
  await inside("($('[data-tab=diary]').click(),$('#memoryBook').open=true)");
  await until(frame+".querySelector('#memoryBook[open]:not([aria-busy])')&&"+frame+".querySelector('#bodyKind').textContent");
  await wait(240);
  await inside("($('#newMemory').value='wet paws <img> $&', $('#pinForm button').click())");
  await until(frame+".querySelector('#memoryEntries p')?.textContent==='wet paws <img> $&'");
  assert.equal(await inside("$('#memoryEntries img')"),null);
  await inside("$('#memoryEntries .paperEdit').click()");
  await inside("($('#memoryEntries textarea').value='snow', $('#memoryEntries article div button:last-of-type').click())");
  await until(frame+".querySelector('#memoryEntries p')?.textContent==='snow'");
  await inside("$('#memoryEntries').scrollIntoView({block:'center'})");
  await snap('memories');
  await inside("($('#memoryEntries .paperEdit').click(), $('#memoryEntries article>.paperEdit').click())");
  await until("!"+frame+".querySelector('#memoryBook[aria-busy]')&&"+frame+".querySelector('#memoryEntries p')?.textContent!=='snow'");
  assert.equal((await api('notebook()')).rows.filter(r=>r.id.startsWith('pin/')).length,0);
  await inside("$('[data-tab=brain]').click()");
  await until(frame+".querySelector('#usage svg')");
  assert.deepEqual(await inside("[$('#resonance :checked').value,$('#inEffort').value,$('#advancedModel').open]"),['natural','auto',false]);
  await inside("$('#resonance [value=deep]').click()");
  assert.ok(await inside("$('#resonanceHint').textContent.includes('回应') && $('#brain').scrollWidth<=$('#brain').clientWidth+1"));
  await snap('resonance');
  await inside("($('#editModel').click(), $('#advancedModel').open=true)");
  await inside("($('#startRouter').scrollIntoView({block:'center'}), $('#startRouter').click())");
  await until(frame+".querySelector('#routerResult').textContent.includes('保持不变')");
  await snap('router');
  assert.deepEqual(await inside("[$('#inBaseUrl').value,$('#inModel').value]"),['https://test.invalid','mock']);
  await inside("($('#inApiKey').value='never-forward', $('#inProvider').value='claude',$('#inProvider').dispatchEvent(new Event('change')))");
  assert.deepEqual(await inside("[$('#inProtocol').value,$('#inApiKey').value,$('#effortGroup').hidden]"),['anthropic','',true]);
  await inside("($('#inBaseUrl').value='https://test.invalid',$('#inModel').value='mock',$('#inProtocol').value='openai',$('#inProtocol').dispatchEvent(new Event('change')))");
  assert.ok(await inside("!$('#effortGroup').hidden && $('#inProvider').value==='custom'"));
  await inside("($('#inEffort').value='low', $('#inEffort').dispatchEvent(new Event('change')), $('#inEffort').scrollIntoView({block:'center'}))");
  assert.ok(await inside("$('#effortHint').textContent.includes('不支持') && $('#brain').scrollWidth<=$('#brain').clientWidth+1"));
  await snap('resonance-advanced');
  await inside("($('#inApiKey').value='test-only', $('#inLlmEnabled').checked=true, $('#testModel').click())");
  await until(frame+".querySelector('#modelLamp').dataset.status==='online'");
  await until(frame+".querySelector('#modelFeedback').textContent.includes('称呼纠正或动作测试未通过')");
  assert.deepEqual(modelProbes,[require('../shared/resonance').probeMessages()]);
  assert.equal(link.llm.resonance,'deep');
  assert.equal(link.llm.effort,'low');
  assert.equal(link.hasKey,true);
  assert.ok(!save.includes('test-only'));
  assert.equal(await inside("$('#inApiKey').value"),'');
  // Saving a profile again must neither erase the stored key nor forward it to a new endpoint.
  await inside("($('#resonance [value=light]').click(), $('#inBaseUrl').value='https://other.invalid', $('#testModel').click())");
  assert.ok(await inside("$('#modelFeedback').textContent.includes('服务地址已更改')"));
  assert.equal(modelProbes.length,1,'changing the endpoint must not forward the saved key');
  assert.equal(link.llm.resonance,'deep');
  await inside("($('#inBaseUrl').value='https://test.invalid', $('#inEffort').value='auto', $('#testModel').click())");
  await until(frame+".querySelector('#modelFeedback').textContent.includes('中文纠正和动作测试通过')");
  assert.deepEqual(modelProbes,[require('../shared/resonance').probeMessages(),require('../shared/resonance').probeMessages()]);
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
  assert.equal(await inside("$('#inWeatherEnabled').checked"),false,'real local weather starts disabled');
  await inside("$('#inWeatherEnabled').click()");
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
  await until('window.sceneClears>0');
  await js('window.endClearCheck()');
  await wait(7800); // The blanket settles after the sleep entrance, not while standing.
  await snap('bedtime');
  const reload=once(wc,'did-finish-load');
  wc.reload();
  await reload;
  await until('window.__qpetReady');
  assert.ok((await api('getState()')).blanket);
  assert.equal(await js("!!document.body.dataset.parcel"),false);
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
  await checkVersion();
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
  assert.ok(await js("!!document.querySelector('#chatInput').clientWidth&&!document.querySelector('#dictate,#chatMode,#voiceCaption')"));
  await js("document.querySelector('#chatInput').value='来只蝴蝶'");
  await click('#chatSend');
  await until("document.querySelector('#chatbar').classList.contains('hidden')");
  assert.equal(await js("document.querySelector('#chatInput').value"),'');
  // Changing rooms during a visitor's arrival must restore the actual furniture.
  await click('#worldMode');
  await until("document.body.classList.contains('in-world')");
  await firstHome();
  await wait(580);
  await click('#places');
  await until("document.body.classList.contains('arranging')");
  assert.ok(await js("!document.querySelector('#zoneTiles,#placeSheet,#houseTools,#roomCalendar')"));
  await click('#studioCancel');
  await click('#worldMode');
  await until("!document.body.classList.contains('in-world')");
  await resize(850,620);
  await change({tablet:true,tilt:false});
  await click('#roomPreferences');
  await until(frame+".getElementById('btnSaveSettings')?.onclick");
  await inside("$('[data-tab=desktop]').click()");
  assert.ok(await inside("!$('#tabletMode').hidden"));
  await checkVersion();
  await snap('tablet');
  assert.ok(await inside("!$('#localBackup').hidden"));
  await inside("$('#saveBackup').click()");
  assert.equal(picker,true);
  assert.equal(JSON.parse(backup).state.pet.name,'柚子');
  await inside("$('#soundLevel').value = '18'");
  await inside("$('[data-pref=remindWater]').click()");
  await inside("$('#startFloating').click()");
  await until("!document.querySelector('#settingsSheet')");
  assert.equal(floatingRequested,2);
  const prefs=JSON.parse(save).config.experience;
  assert.equal(prefs.volume,18);
  assert.equal(prefs.remindWater,false);
  assert.equal(prefs.voice,false);
  await click('#roomProfile');
  await until(hudOpen);
  await resize(168,224);
  await change({floating:true});
  assert.ok(await js("document.querySelector('#hud').classList.contains('hidden') && !document.querySelector('#roomShade').getClientRects().length"));
  assert.equal((await api('bootstrap()')).config.version,version);
  await js("window.presenceEvents=[]; window.stopPresence=qpet.onPresence(v=>presenceEvents.push(v)); true");
  await change({locked:true,paused:true});
  assert.deepEqual(await js("presenceEvents.at(-1)"),{away:true,surprisesReady:false});
  await change({locked:true,paused:false});
  assert.equal((await api('bootstrap()')).presence.away,true);
  assert.equal((await api('bootstrap()')).config.paused,true);
  await change({locked:false});
  assert.equal((await api('bootstrap()')).config.paused,false);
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
  assert.equal(await js("document.querySelector('#floatResize.large span').textContent"),'缩小');
  assert.deepEqual(await js("Array.from(document.querySelectorAll('#floatResize svg'),icon=>getComputedStyle(icon).display!=='none')"),[false,true]);
  await resize(43,62);
  await change({docked:'left'});
  assert.deepEqual((await api('bootstrap()')).presence,{away:true,surprisesReady:false});
  await snap('edge');
  assert.equal(await js("getComputedStyle(document.querySelector('#edgeTab svg')).animationName"),'none');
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
    const [x,y]=await js("(()=>{const r=document.querySelector('#floatBack').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");
    await touch('Start',[x,y]);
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
  // Home, unlike "start floating", reparents an existing WebView without
  // closing its modal dialogs. Exercise both orders of resize and resume.
  // DevTools touch input sets screenX/Y to zero. Supply the missing screen
  // coordinates for this stationary mock window while keeping real hit tests.
  await js(`for (const event of ['pointerdown','pointermove','pointerup']) {
    document.getElementById('floatTouch').addEventListener(event,e=>{
      if(!e.screenX && !e.screenY) Object.defineProperties(e,{
        screenX:{value:100+e.clientX},screenY:{value:200+e.clientY}
      });
    },true);
  } true`);
  await change({keepFloating:true});
  await click('#roomPreferences');
  await until(frame+".getElementById('btnClose')?.onclick");
  await inside("$('#inName').value='未保存的昵称'");
  await inside("$('#btnAbout').click()");
  for (const lab of [false,true]) {
    if (lab) {
      await inside("$('#debugLink').click()");
      await until("document.querySelector('#settingsSheet.lab')&&"+frame+".querySelector('[data-clip=loaf_paws]')");
      await inside("$('[data-clip=loaf_paws]').click()");
      await until("document.getElementById('stage').dataset.preview==='loaf_paws'");
      await inside("$('#clipPause').click()");
    }
    await change({paused:true,focused:false});
    assert.ok(await js("document.getElementById('settingsSheet').hidden && !document.getElementById('settingsSheet').getClientRects().length"));
    const [width,height]=lab?[148,192]:[88,112];
    if (!lab) await layout(width,height);
    await change({floating:true,paused:false,focused:true,large:lab});
    if (lab) await layout(width,height);
    await wait(150);
    await checkSurface(width,height);
    assert.equal((await api('bootstrap()')).config.settingsOpen,false);
    assert.ok(await js("!document.getElementById('settingsSheet').getClientRects().length && !document.getElementById('stage').dataset.preview"));
    assert.equal(await js("document.elementFromPoint(44,56).id"),'floatTouch');
    await snap(lab?'floating-from-debug':'floating-from-about');
    dragEvents.length=0;
    await js(`window.__gripTrace=[];for (const t of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])
      window.addEventListener(t,e=>__gripTrace.push([e.type,e.target.id,e.isPrimary,e.clientX,e.clientY,e.screenX,e.screenY,Math.round(performance.now())]),true);true`);
    await touch('Start',[34,40]);
    await touch('Move',[60,68]);
    await touch('End');
    assert.deepEqual(dragEvents.map(e=>e[0]),['beginDragAt','dragBy','endDrag'],JSON.stringify([await js('__gripTrace'),dragEvents]));
    assert.equal(dragEvents[0][1],34);
    assert.deepEqual(dragEvents[1].slice(1),[26,28]);
    // A quick release can be farther out than the last Android move.
    dragEvents.length=0;
    await js(`document.getElementById('floatTouch').addEventListener('pointerdown',
      e=>{window.__origin=[e.pointerId,e.screenX,e.screenY];},{once:true});true`);
    await touch('Start',[39,41]);
    await touch('Move',[18,47]);
    await js(`(()=>{const [pointerId,x,y]=window.__origin;
      document.getElementById('floatTouch').onpointerup({
        type:'pointerup',pointerId,screenX:x-39,screenY:y+6,clientX:0,clientY:47});
    })()`);
    await touch('End');
    assert.deepEqual(dragEvents.map(e=>e[0]),['beginDragAt','dragBy','dragBy','endDrag']);
    assert.deepEqual(dragEvents[2].slice(1),[-39,6]);
    await touch('Start',[44,50]);
    await until("document.querySelector('.float-controls.open')");
    await touch('End');
    await click('#floatBack');
    await change({floating:false,large:false});
    await layout(390,825);
    await wait(150);
    assert.equal((await api('bootstrap()')).config.settingsOpen,true);
    assert.ok(await js("document.getElementById('settingsSheet').clientWidth===390 && !document.getElementById('settingsSheet').inert"));
    assert.equal(await inside("$('#inName').value"),'未保存的昵称');
    assert.equal((await api('getState()')).pet.name,'柚子');
    if (!lab) {
      await checkSurface(390,825);
      assert.ok(await inside("$('#about').open"));
      await checkVersion();
      await inside("$('#closeAbout').click()");
    } else {
      assert.ok(await js("document.querySelector('#settingsSheet.lab') && document.getElementById('stage').clientHeight<400"));
      assert.ok(await inside("!$('#clipList .active') && $('#clipPause').textContent==='暂停'"));
    }
  }
  assert.equal(roomRequested,5);
  await inside("$('#btnClose').click()");
  await until("!document.querySelector('#settingsSheet')");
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
  await until("!document.querySelector('#settingsSheet') && (!!document.body.dataset.parcel || !document.getElementById('firstSteps').hidden)");
  if(await js("!!document.body.dataset.parcel")){
    await wait(650);
    const parcelFrame=wc.capturePage();
    const opened=await js(`(()=>{
      const stage=document.querySelector('#stage');
      if(!document.body.dataset.parcel)throw Error('Box already finished before pointer probe');
      let through=false;
      const probe=()=>{through=true};
      stage.addEventListener('pointerdown',probe);
      const consumed=!stage.dispatchEvent(new PointerEvent('pointerdown',{pointerId:47,
        pointerType:'touch',clientX:innerWidth/2,clientY:innerHeight/2,isPrimary:true,
        buttons:1,bubbles:true,cancelable:true}));
      stage.removeEventListener('pointerdown',probe);
      return {consumed,through};
    })()`);
    assert.deepEqual(opened,{consumed:true,through:false},'Unwrapping must consume the gesture before petting starts');
    fs.writeFileSync(path.join(dir,'new-slot-parcel.png'),(await parcelFrame).toPNG());
  }
  await until("document.querySelector('#firstSteps b').textContent.includes('端端')");
  assert.ok(await js("document.querySelector('#firstSteps p').textContent.includes('下巴')"));
  await snap('new-slot-hello');
  await click('#firstSteps [data-next]');
  await click('#firstSteps [data-next]');
  assert.equal(JSON.parse(save).state.arrival,undefined);
  assert.deepEqual(JSON.parse(save).keeper.slots,['orange','british',null]);
  assert.equal(JSON.parse(save).state.pet.name,'端端');
  assert.match(await nestImage(),/places\/british\.webp/);
  await snap('second');
  await click('#roomPreferences');
  await until(frame+".querySelector('#breedGrid .active')?.dataset.id==='british'");
  await inside("($('[data-tab=diary]').click(),$('#memoryBook').open=true)");
  await until(frame+".querySelector('#memoryBook[open]:not([aria-busy]) #petStory:not(:disabled)')?.placeholder");
  await inside("($('#petStory').value='未保存的端端草稿',$('[data-tab=family]').click())");
  await inside("($('#breedGrid [data-id=orange]').click(),$('#btnSaveSettings').click())");
  await until("!document.querySelector('#settingsSheet')");
  assert.equal(JSON.parse(save).state.pet.name,'柚子');
  assert.equal(JSON.parse(save).state.character||'','','a previous profile draft must not follow the new pet');
  assert.equal(await js("!!document.body.dataset.parcel"),false);
  assert.match(await nestImage(),/places\/orange\.webp/);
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
  // Both surfaces use one session, but the world and edit controls must
  // never escape the activity. A transient screen switch preserves a draft.
  const base=(await api('bootstrap()')).config;
  assert.equal(base.littleWorld,false);
  assert.equal(base.floatBedding,'off');
  assert.equal(base.bedding,'auto');
  // Test the pixels passed to Android, not just the WebView's bounds.
  // Pinching the app camera must not change the first visible overlay frame.
  async function pinchToOverlay(near){
    const apart=[[40,374],[350,374]],together=[[175,374],[215,374]];
    await touch('Start',...(near?together:apart));
    await touch('Move',...(near?apart:together));
    await until("document.querySelector('#stage.orbiting')");
    if(near)await touch('End');
    await change({paused:true,focused:false});
    if(!near)await touch('End');
    await js(`(()=>{
      const send=qpet.surfaceFrame;
      window.overlayFrame=null;
      qpet.surfaceFrame=(floating,stage,ratio)=>{
        if(floating && innerWidth===88 && innerHeight===112 &&
            Math.abs(stage.width/ratio-88)<2 && Math.abs(stage.height/ratio-112)<2){
          qpet.surfaceFrame=send;
          const gl=stage.getContext('webgl2'),w=stage.width,h=stage.height;
          const pixels=new Uint8Array(w*h*4);
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          let covered=0,edge=0;
          for(let i=0;i<w*h;i++){
            if(pixels[4*i+3]<180)continue;
            covered++;
            if(i<w || i>=w*(h-1) || i%w===0 || i%w===w-1)edge++;
          }
          window.overlayFrame={fraction:covered/(w*h),edge,orbit:stage.classList.contains('orbiting')};
        }
        return send(floating,stage,ratio);
      };
    })()`);
    if(near)await resize(88,112);
    await change({floating:true,large:false,paused:false,focused:true});
    if(!near)await resize(88,112);
    await until("window.overlayFrame");
    const frame=await js('window.overlayFrame');
    assert.ok(!frame.orbit&&frame.fraction>.08&&frame.fraction<.66&&!frame.edge,JSON.stringify(frame));
    await snap(near?'mini-from-near':'mini-from-far');
    await change({floating:false});
    await resize(390,825);
  }
  assert.equal(base.nestBackdrop,'auto');
  assert.match(await nestImage(),/places\/siamese\.webp/);
  await api("saveConfig({nestBackdrop:'plain'})");
  assert.equal(await nestImage(),'none');
  await api("saveConfig({nestBackdrop:'orange'})");
  assert.match(await nestImage(),/places\/orange\.webp/);
  await change({floating:true,large:false,paused:false});
  assert.equal(await nestImage(),'none');
  await change({floating:false});
  assert.match(await nestImage(),/places\/orange\.webp/);
  await api("saveConfig({nestBackdrop:'auto'})");
  await pinchToOverlay(true);
  await click('#worldMode');
  await until("document.body.classList.contains('in-world')");
  await firstHome();
  assert.equal(await nestImage(),'none');
  // A new room can take a frame to appear on Android. Its night fallback
  // should use the same neutral shadows as the 3D scene.
  const twilight=await js(`(()=>{
    const body=document.body,sky=body.dataset.sky;
    body.dataset.sky='night';
    const background=getComputedStyle(body).backgroundImage;
    if(sky===undefined)delete body.dataset.sky;
    else body.dataset.sky=sky;
    return [...background.matchAll(/rgb\\((\\d+), (\\d+), (\\d+)\\)/g)].map(m=>m.slice(1).map(Number));
  })()`);
  assert.ok(twilight.length>=2&&twilight.every(([r,g,b])=>b-g<=10&&Math.min(r,b)-g<8),JSON.stringify(twilight));
  await wait(800);
  await snap('little-world');
  await pinchToOverlay(false);
  await click('#overview');
  await until("document.querySelector('#atlasPins .atlas-pin')");
  await snap('map');
  await leaveAtlas();
  await click('#seedBox');
  await until("document.querySelector('#gardenBook[open][data-page=plots] [data-plot=\"0\"]')");
  await until("document.querySelector('#gardenBook[open] [data-plot=\"0\"][data-op=harvest]')");
  await wait(1100);
  await snap('garden');
  await click('#gardenBook [data-op=harvest]');
  await until("document.querySelector('#gardenBook [data-op=plant]')");
  assert.equal(JSON.parse(save).config.garden.stock.pumpkin,3);
  await click('#gardenBook [data-op=plant][data-id=carrot]');
  await click('#gardenBook [data-plot="0"][data-op=plant]');
  await until("document.querySelector('#gardenBook [data-plot=\"0\"][data-op=water]')");
  await click('#gardenBook [data-plot="0"][data-op=water]');
  assert.equal(JSON.parse(save).config.garden.homes.cat.plots[0].watered,true);
  await click('#gardenBook .gf [data-garden-tab=kitchen]');
  await click('#gardenBook [data-recipe=pumpkinMeal]');
  await click('#gardenBook [data-op=craft]');
  assert.equal(JSON.parse(save).config.garden.stock.pumpkinMeal,1);
  await click('#gardenClose');
  const furnishedCount=(await api('homeLayout()')).items.length;
  await click('#places');
  await until("document.body.classList.contains('arranging')");
  await click('#openBlueprint');
  await until("document.querySelector('.drawer.building #buildTools:not([hidden]) [data-pencil=wall][aria-pressed=true]')");
  await click('#buildTools [data-pencil=brush]');
  await until("document.querySelector('#buildTools .plan-stains:not([hidden])')");
  await click('#testPlan');
  await until("document.querySelector('#testPlan[aria-pressed=true]')&&document.querySelector('#planStatus:not(.problem)')?.textContent.includes('走通')");
  await snap('blueprint');
  await click('#planBack');
  await until("document.querySelector('#buildTools').hidden&&!document.querySelector('.drawer.building')");
  assert.equal(JSON.parse(save).config.habitat.items.length,furnishedCount,'testing paths keeps the room unchanged');
  await click('#catalog [data-type=cushion]');
  await click('#studioTurn');
  await click('[data-color="3"]');
  await snap('furnish');
  assert.ok(await js(`(async()=>{
    const sprite=new Image();
    sprite.src=new URL('../mobile/tiles.webp',document.baseURI).href;
    await sprite.decode();
    return sprite.naturalWidth>100&&sprite.naturalHeight>100;
  })()`));
  assert.equal(JSON.parse(save).config.habitat.items.length,furnishedCount,'drafting keeps the saved room untouched');
  await change({floating:true,large:false,paused:false});
  await resize(88,112);
  assert.ok(await js("['#studio','#worldMode','#waypoint','#roomHeart','#places'].every(s=>!document.querySelector(s).getClientRects().length)"));
  await snap('mini-from-editor');
  await resize(390,825);
  await change({floating:false});
  await until("document.body.classList.contains('arranging')");
  await until("document.querySelector('#placement:not([hidden]) #placeHere:enabled')");
  await click('#placeHere');
  await click('#studioSave');
  await until("!document.body.classList.contains('arranging')");
  const savedHouse=JSON.parse(save).config.habitat;
  assert.equal(savedHouse.items.length,furnishedCount+1);
  assert.equal(savedHouse.items.at(-1).color,3);
  assert.equal(savedHouse.items.at(-1).q,1);
  assert.ok(await js("['#seedBox','#worldBag','#places'].every(id=>document.querySelector(id).getClientRects().length)"));
  await click('#worldBag');
  await until("document.querySelector('#gardenBook[open][data-page=bag]')");
  await click('#gardenBook [data-recipe=pumpkinMeal]');
  await click('#gardenBook [data-op=serve]');
  await until("!document.querySelector('#gardenBook').open");
  assert.equal(JSON.parse(save).config.garden.stock.pumpkinMeal,0);
  assert.equal(JSON.parse(save).config.garden.stock.pumpkin,2);
  assert.equal(JSON.parse(save).config.habitat.items.length,furnishedCount+1);
  await click('#worldMode');
  assert.equal(JSON.parse(save).config.littleWorld,false);
  assert.match(await nestImage(),/places\/siamese\.webp/);
  assert.ok(await js("['#seedBox','#worldBag','#places'].every(id=>!document.querySelector(id).getClientRects().length)"));
  await click('#roomHeart');
  await until(frame+".querySelector('[data-tab=brain].active')");
  assert.deepEqual(errors,[]);
  wc.debugger.detach();
  assert.equal(weatherCalls,1);
  console.log('Mobile renderer: weather, editable world, 3D walk, adoption, real tap/stroke/orbit/hold, sleep, blanket, preferences, reload, phone/tablet, dock handoff, backup/restore and reduced-motion slot unlock passed.');
  app.quit();
}).catch(e=>{console.error(e);app.exit(1);});
