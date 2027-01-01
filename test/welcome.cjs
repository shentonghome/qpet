'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { once } = require('node:events');
const wait = require('node:timers/promises').setTimeout;
const core = require('../shared/petCore');
const shots = process.env.QPET_CAPTURE;
const scale = process.env.QPET_SCALE || '1';
async function snap(w, name) {
  if (!shots) return;
  await wait(130);
  fs.mkdirSync(shots, { recursive: true });
  fs.writeFileSync(
    path.join(shots, scale + '-' + name + '.png'),
    (await w.webContents.capturePage()).toPNG()
  );
}
function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qpet-onboarding-'));
  try {
    if(process.argv.includes('--outage')) {
      const base=path.join(dir,'home','.qpet');
      fs.mkdirSync(base,{recursive:true});
      fs.writeFileSync(path.join(base,'state.json'),Buffer.alloc(15710));
      fs.writeFileSync(path.join(base,'config.json'),Buffer.alloc(1838));
    }
    for (const phase of ['cancel', 'adopt', 'restart']) {
      const p = spawnSync(require('electron'), [__filename], {
        windowsHide: true,
        encoding: 'utf8',
        timeout: shots ? 360000 : 180000,
        env: { ...process.env, QPET_PHASE: phase, QPET_ROOT: dir }
      });
      if (p.error) throw p.error;
      assert.equal(p.status, 0, phase + ' ' + p.stdout + '\n' + p.stderr);
      assert.ok(fs.existsSync(path.join(dir, phase + '.done')), phase + ' not completed');
      const file = path.join(dir, 'home', '.qpet', 'state.json');
      if (phase === 'cancel') assert.ok(!fs.existsSync(file));
      else {
        const s = JSON.parse(fs.readFileSync(file, 'utf8'));
        assert.equal(s.pet.breed, 'husky');
        assert.equal(s.pet.name, '雪糕');
        assert.deepEqual(Object.keys(s.companions), phase === 'restart' ? ['orange'] : []);
        assert.deepEqual(s.keeper.slots.slice(0,3),['husky',null,phase==='restart'?'orange':null]);
      }
    }
    console.log(
      'Welcome: cancel, all animated previews, name drafts, adoption and restart, tray, shortcuts, animation preview, diary and second adoption unboxing passed.'
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
}
async function ready(w) {
  if (w.webContents.isLoading()) await once(w.webContents, 'did-finish-load');
  await wait(420);
}
async function nativeFrame(w,label,exercise=false) {
  if(!['win32','darwin'].includes(process.platform))return;
  const bounds=w.getBounds(),content=w.getContentBounds();
  assert.ok(bounds.height>content.height,`${label} has a native frame`);
  assert.ok(w.isMinimizable()&&w.isMaximizable()&&w.isClosable(),label+' window controls');
  if(!exercise)return;
  const waitUntil=async(test,op)=>{
    const stop=Date.now()+6000;
    while(!test()&&Date.now()<stop)await wait(75);
    assert.ok(test(),label+' '+op+' '+JSON.stringify(w.getContentBounds()));
  };
  w.minimize();
  await waitUntil(()=>w.isMinimized(),'minimize');
  w.restore();
  await waitUntil(()=>!w.isMinimized()&&w.isVisible(),'restore');
  w.maximize();
  await waitUntil(()=>w.isMaximized(),'maximize');
  // Windows marks the state before its native zoom animation has settled.
  // Wait on actual content dimensions before immediately reversing it.
  if(process.platform==='win32'){
    const area=require('electron').screen.getDisplayMatching(bounds).workArea;
    await waitUntil(()=>w.getContentBounds().width>=area.width-24,'maximized width');
  }
  await wait(180);
  await snap(w,label+'-max');
  w.unmaximize();
  await waitUntil(()=>!w.isMaximized()&&Math.abs(w.getContentBounds().height-content.height)<=2&&
    Math.abs(w.getContentBounds().width-content.width)<=2,'restore size');
  await wait(180);
  if(label==='welcome'&&content.width>=640&&content.height>=460){
    w.setContentSize(640,460);
    await waitUntil(()=>Math.abs(w.getContentBounds().width-640)<=2,'small album');
    await w.webContents.executeJavaScript('new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))');
    await snap(w,'welcome-small');
    const ok=await w.webContents.executeJavaScript(`(()=> {
      const button=document.querySelector('#adopt').getBoundingClientRect();
      return button.width>0&&button.bottom<=innerHeight&&document.body.scrollWidth<=innerWidth;
    })()`);
    assert.equal(ok,true,'small-screen adoption controls');
    // A narrow desktop can use the stacked card. Both the irreversible
    // adoption notice and the action must fit without a hidden scrollbar.
    if(content.height>=570){
      const minimum=w.getMinimumSize();
      try{
        w.setMinimumSize(490,400);
        w.setContentSize(584,570);
        await waitUntil(()=>Math.abs(w.getContentBounds().width-584)<=2&&
          Math.abs(w.getContentBounds().height-570)<=2,'narrow album');
        await w.webContents.executeJavaScript('new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))');
        await snap(w,'welcome-narrow');
        const visible=await w.webContents.executeJavaScript(`['#slotTerms','#adopt'].every(id=>{
          const el=document.querySelector(id),r=el.getBoundingClientRect();
          return el.textContent.trim()&&r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&
            r.left>=0&&r.right<=innerWidth&&document.body.scrollWidth<=innerWidth;
        })`);
        assert.equal(visible,true,'narrow adoption notice and controls');
      }finally{w.setMinimumSize(...minimum);}
    }
    w.setBounds(bounds);
  }
}
async function check(w, app, phase, getMenu, press) {
  let wc = w.webContents;
  const js = (code) => wc.executeJavaScript(code);
  const api = (expr) => js('window.qpet.' + expr);
  const findDebug = () => getMenu().items.find((i) => ['调试','Debug'].includes(i.label));
  if (phase !== 'restart') {
    assert.match(wc.getURL(), /welcome.html/);
    await nativeFrame(w,'welcome',phase==='cancel');
    assert.equal(await js("document.querySelector('#close').getClientRects().length"),0,'one native close control');
    assert.equal(await js("!!document.body.dataset.parcel"),false);
    assert.equal(await js('typeof qpet'), 'undefined');
    if (phase === 'cancel') return;
    assert.ok(await js("qpetI18n.lang===(localStorage.getItem('qpet.language')||QPetLocale.deviceLanguage(navigator.languages))"));
    await js("qpetI18n.apply('zh-CN',true)");
    const choices = await js('document.querySelectorAll("#choices button").length');
    assert.equal(choices,core.BREEDS.length);
    assert.equal(await js("document.getElementById('audition').getAttribute('aria-pressed')"),'true');
    const settled=async id=>{
      for(let i=0;i<160;i++) {
        if(await js("document.getElementById('preview').dataset.breed")===id)return;
        await wait(65);
      }
      throw Error('Timed out waiting for '+id);
    };
    const portraits = await js(`Promise.all([...document.querySelectorAll('#choices img')].map(async img => {
      await img.decode();
      return img.naturalWidth;
    }))`);
    assert.equal(portraits.filter(width => width > 0).length, choices, 'missing pet portraits');
    const greeting = [];
    const timings=[];
    for (const b of core.BREEDS) {
      await settled(b.id);
      await wait(shots ? 1040 : 430);
      assert.equal(await js("document.getElementById('preview').dataset.worker"),'true',b.id+' mesh worker fallback');
      timings.push({
        breed:b.id,
        firstMs:await js("Number(document.getElementById('preview').dataset.first)"),
        mountMs:await js("Number(document.getElementById('preview').dataset.wait)"),
        rendererKiB:app.getAppMetrics().find(p=>p.pid===wc.getOSProcessId())?.memory.workingSetSize
      });
      const info = await js(`(()=>{
       const canvas=document.querySelector('#preview');
       return [document.querySelector('#choices [aria-pressed=true]').dataset.breed,canvas.dataset.action,document.querySelector('#breed').textContent,canvas.width,document.body.scrollWidth-innerWidth,document.querySelector('#adopt').getBoundingClientRect().bottom-innerHeight];
     })()`);
      assert.equal(info[0], b.id);
      assert.ok(core.ACTIONS[info[1]] && info[3] > 0, JSON.stringify(info));
      assert.equal(info[2], b.name);
      const place = await js(`(async () => {
        const img = document.getElementById('landscape');
        await img.decode();
        return [img.naturalWidth, img.src, document.getElementById('place').textContent];
      })()`);
      assert.ok(place[0]>900 && place[1].endsWith('/'+b.id+'.webp') && place[2]);
      assert.equal(info[4], 0);
      assert.ok(info[5] <= 0, JSON.stringify(info));
      if(b.id==='siamese')assert.equal(await js("document.getElementById('name').value"),'图图');
      greeting.push(info[1]);
      await snap(w, b.id);
      // Check the rendered animal, not just the presence of a WebGL canvas.
      const crop = await js(`(()=>{
        const r=document.querySelector('#preview').getBoundingClientRect();
        return {x:Math.round(r.x+r.width*.2),y:Math.round(r.y+r.height*.22),width:Math.round(r.width*.6),height:Math.round(r.height*.56)};
      })()`);
      const bitmap = (await wc.capturePage(crop)).toBitmap();
      let solid = 0;
      for (let j = 0; j < bitmap.length; j += 4) if (bitmap[j] + bitmap[j + 1] + bitmap[j + 2] < 515) solid++;
      assert.ok(solid > bitmap.length / 400, b.id + ' preview was blank: ' + solid);
      await js("document.getElementById('next').click()");
    }
    assert.ok(new Set(greeting).size >= 5);
    wc.sendInputEvent({ type: 'keyDown', keyCode: 'Left' });
    wc.sendInputEvent({ type: 'keyUp', keyCode: 'Left' });
    await wait(190);
    assert.equal(await js("document.querySelector('#choices [aria-pressed=true]').dataset.breed"), core.BREEDS.at(-1).id);
    await js(
      `document.querySelector('[data-breed=husky]').click();document.querySelector('#name').value='雪糕';document.getElementById('next').click();document.querySelector('[data-breed=husky]').click()`
    );
    assert.equal(await js("document.querySelector('#name').value"), '雪糕');
    await wait(242);
    if(shots)await snap(w,'husky-arrival');
    await settled('husky');
    const jumpFirst=await js("Number(document.querySelector('#preview').dataset.first)");
    assert.ok(jumpFirst<=await js("Number(document.querySelector('#preview').dataset.wait)"));
    // Rapid reversals may finish an earlier background fade after the
    // new one. Only the last choice should own the live pet and backdrop.
    await wait(595);
    assert.ok(await js("document.querySelector('#landscape').src.endsWith('/husky.webp')"));
    assert.equal(await js("document.querySelectorAll('#stageBox img').length"),1);
    assert.equal(await js("document.querySelectorAll('#stageBox canvas').length"),1);
    if(shots){
      const jumpMs=await js("Number(document.querySelector('#preview').dataset.wait)");
      fs.writeFileSync(path.join(shots,scale+'-metrics.json'),JSON.stringify({timings,jumpMs,jumpFirst},null,2));
    }
    const before = await js("document.querySelector('#preview').dataset.action");
    await js("document.querySelector('#preview').click()");
    await wait(300);
    assert.notEqual(await js("document.querySelector('#preview').dataset.action"), before);
    const created = once(app, 'browser-window-created');
    assert.match(await js("document.getElementById('slotTerms').textContent"),/3 个卡槽.*不能替换或删除/);
    await js("document.getElementById('adopt').click()");
    assert.equal(await js("document.activeElement.id"),'adoptCancel');
    assert.match(await js("document.getElementById('adoptHeading').textContent"),/雪糕/);
    await snap(w,'adoption');
    await js("document.getElementById('adoptCancel').click()");
    assert.equal(await js("document.getElementById('confirmAdoption').open"),false);
    await js("document.getElementById('adopt').click();document.getElementById('adoptConfirm').click()");
    [, w] = await created;
    wc = w.webContents;
    await ready(w);
  }
  assert.match(wc.getURL(), /index.html/);
  // The first visible frame can follow did-finish-load by several frames
  // while a cold GPU creates the pet. Wait for the actual hand-off.
  for(let i=0;i<160&&!await js("window.__qpetReady");i++)await wait(50);
  assert.equal(await js('window.__qpetReady'),true,'pet viewport should finish starting');
  const b = await api('bootstrap()');
  assert.equal(b.state.pet.breed, 'husky');
  assert.equal(b.state.pet.name, '雪糕');
  assert.deepEqual(b.keeper.slots,['husky',null,null]);
  assert.deepEqual(Object.values(b.companions).filter((c) => c.days).length, 1);
  assert.ok(!findDebug());
  assert.equal(b.config.keys.length,4);
  if (phase === 'adopt') {
    assert.equal(b.config.hintGestureSeen,false);
    {
      for(let i=0;i<120&&!await js("document.body.dataset.parcel");i++)await wait(35);
      assert.equal(await js("document.body.dataset.parcel"),'home',
        await js("JSON.stringify([document.visibilityState,document.body.dataset,document.querySelector('#err')?.textContent])"));
      // A bedtime reminder that was queued before admission must not
      // end the welcome. It may be flagged directed by the scheduler.
      wc.send('pet:action',{actionId:'yawn',source:'local',directed:true,dur:2400});
      await wait(130);
      assert.equal(await js("document.body.dataset.parcel"),'home','ignore an unsolicited nighttime reminder');
      await wait(3700);
      assert.equal(await js("document.body.dataset.parcel"),'home','the box never opens on a timer');
      assert.ok(await js("document.querySelector('#openParcel svg').getBoundingClientRect().width>36"));
      await snap(w,'unbox');
      await js(`document.querySelector('#stage').dispatchEvent(new PointerEvent('pointerdown',{
        button:0,clientX:2,clientY:innerHeight-3,bubbles:true,cancelable:true}))`);
      assert.equal(await js("document.querySelector('#openParcel').hidden"),false,'a stray touch leaves the box closed');
      await js(`document.querySelector('#stage').dispatchEvent(new PointerEvent('pointerdown',{
        button:0,clientX:innerWidth/2,clientY:innerHeight/2,bubbles:true,cancelable:true}))`);
      assert.equal(await js("document.querySelector('#openParcel').hidden"),true);
      if(!await js("matchMedia('(prefers-reduced-motion: reduce)').matches"))
        assert.equal(await js("document.body.dataset.parcel"),'home','tap starts the actual unwrapping');
      for(let i=0;i<320&&await js("!!document.body.dataset.parcel");i++)await wait(50);
    }
    assert.ok(await js("document.getElementById('firstSteps').querySelector('b').textContent.includes("+JSON.stringify(b.state.pet.name.slice(0,9))+")"));
    await snap(w, 'guide');
    for (let i=0; i<2; i++) {
      assert.ok(await js("document.querySelector('#firstSteps [data-connect]').hidden"));
      const title = await js(`(() => {
        const panel = document.querySelector('#firstSteps');
        const r = panel.getBoundingClientRect();
        if (panel.hidden || r.top < 0 || r.bottom > innerHeight || r.width < 64) return '';
        const t = panel.querySelector('b').textContent;
        panel.querySelector('[data-next]').click();
        return t;
      })()`);
      assert.ok(title);
    }
    assert.ok((await api('bootstrap()')).config.hintGestureSeen);
    assert.ok(await js("document.getElementById('firstSteps').hidden"));
    assert.ok(await js("!document.getElementById('firstCare').hidden&&document.getElementById('firstCare').dataset.goal==='pat'"));
    assert.ok((await api('bootstrap()')).keeper.intro.includes('nookMeet'));
    return;
  }
  assert.ok(b.config.hintGestureSeen);
  assert.equal(await js("!!document.body.dataset.parcel"),false);
  assert.ok(await js("document.getElementById('firstSteps').hidden"));
  assert.equal(await js("document.querySelector('#firstCare').dataset.goal"),'pat','restart resumes unfinished practice');
  const step=()=>js("document.querySelector('#firstCare button').click()");
  for(const goal of ['pat','pet','menu','care']){
    assert.equal(await js("document.querySelector('#firstCare').dataset.goal"),goal);
    await step();
  }
  for(let i=0;i<80&&!await js("!!document.querySelector('.lesson-card')");i++)await wait(65);
  for(const [index,title] of ['聊天','我的伙伴','收件箱','任务手账','换个角度看','心有灵犀','小小世界'].entries()){
    assert.equal(await js("document.querySelector('.lesson-title')?.textContent"),await js("window.qpetI18n.t("+JSON.stringify(title)+")"));
    if(index<4)assert.ok(await js("document.querySelector('.lesson-rim').getBoundingClientRect().width>=30"));
    assert.ok(await js(`(()=>{
      const card=document.querySelector('.lesson-card'),r=card.getBoundingClientRect();
      const next=card.querySelector('.lesson-next').getBoundingClientRect();
      return next.left>=r.left&&next.right<=r.right+1&&next.bottom<=r.bottom+1;
    })()`),'the desktop lesson must keep its action visible: '+title);
    if(index===0&&shots){
      await wait(700);
      await snap(w,'buttons');
    }
    await js("document.querySelector('.lesson-"+(index>=5?'skip':'next')+"').click()");
  }
  const progress=(await api('bootstrap()')).keeper.intro;
  for(const id of ['nookTouch','nookUI','link','end'])assert.ok(progress.includes(id),id);
  for(const id of ['pat','pet','menu','care','estate','skipAll'])assert.ok(!progress.includes(id),id+' must not be falsely credited');
  await api('showGuide()');
  assert.equal(await js("document.getElementById('firstCare').hidden"),false);
  await js("document.querySelector('#firstCare button:last-child').click()");
  assert.deepEqual((await api('bootstrap()')).keeper.intro,progress,'review does not change milestones');
  await api("showGuide('heart')");
  for(let i=0;i<100&&!await js("!!document.querySelector('.lesson-card')");i++)await wait(50);
  assert.equal(await js("document.querySelector('.lesson-title')?.textContent"),await js("window.qpetI18n.t('心有灵犀')"));
  await js("document.querySelector('.lesson-skip').click()");
  await api("showGuide('parcel')");
  for(let i=0;i<120&&!await js("!!document.body.dataset.parcel||!document.querySelector('#firstSteps').hidden");i++)await wait(50);
  if(await js("!!document.body.dataset.parcel")){
    assert.ok(await js("!document.querySelector('#openParcel').hidden"));
    await js("document.querySelector('#skipParcel').click()");
  }
  assert.ok(await js("document.querySelector('#firstSteps b').textContent.includes('雪糕')"));
  await js("document.querySelector('#firstSteps [data-next]').click();document.querySelector('#firstSteps [data-next]').click()");
  assert.ok(await js("document.querySelector('#firstSteps').hidden&&document.querySelector('#firstCare').hidden"));
  assert.deepEqual((await api('bootstrap()')).keeper.intro,progress,'replaying the parcel grants no credits');
  assert.equal((await api('getState()')).arrival,undefined);
  async function settingsPage(start){
    const opened=once(app,'browser-window-created');
    await start();
    const [,page]=await opened;
    await ready(page);
    const run=stmt=>page.webContents.executeJavaScript(stmt);
    return {run,async close(){
      const gone=once(page,'closed');page.close();await gone;await wait(95);
    }};
  }
  const unlock=await settingsPage(()=>api('openSettings()'));
  assert.ok(await unlock.run("document.getElementById('debugLink').hidden"));
  await unlock.run("for(let n=0;n<5;n++)document.getElementById('version').click()");
  await wait(760);
  assert.equal((await api('bootstrap()')).config.debug.unlocked,true,'five version taps persist debug access');
  assert.ok(findDebug());
  assert.equal(await unlock.run("document.getElementById('debug').hidden"),false);
  const list=page=>page.run("Array.from(document.querySelectorAll('[data-clip]'),b=>b.dataset.clip)");
  const clips=await list(unlock);
  for(const id of ['gaze','nose_touch','peekaboo','howl','talk_back','feed']) assert.ok(clips.includes(id),id);
  assert.ok(!clips.includes('loaf')&&!clips.includes('loaf_paws'));
  await unlock.run("document.querySelector('[data-clip=feed]').click()");
  await wait(400);
  assert.equal(await js('document.querySelector("#stage").dataset.preview'), 'feed');
  assert.deepEqual((await api('getState()')).life.lastCare, {});
  await unlock.close();
  press('Ctrl+Alt+1');
  await wait(190);
  assert.equal(await js('document.querySelector("#stage").dataset.preview'), undefined);
  press('Ctrl+Alt+2');
  await wait(190);
  const current = await api('getState()');
  assert.ok(current.life.lastCare.feed && current.life.lastCare.water);
  press('Ctrl+Alt+4');
  await wait(150);
  assert.equal((await api('getState()')).behavior.actionId, 'gaze');
  await wait(1050);
  // Tap the face in the real gaze pose. It should answer with a nose touch.
  // Startup uses showInactive so the app does not take focus while typing.
  w.focus();
  await wait(150);
  const { width, height } = w.getContentBounds();
  const face = { x: Math.round(width * 0.5), y: Math.round(height * 0.41) };
  wc.sendInputEvent({ type: 'mouseMove', ...face });
  await wait(100);
  for (const type of ['mouseDown', 'mouseUp']) {
    wc.sendInputEvent({ type, button: 'left', clickCount: 1, ...face });
  }
  await wait(510);
  const reply = await api('getState()');
  assert.equal(reply.behavior.actionId, 'nose_touch');
  assert.ok(reply.life.lastCare.nose_touch);
  assert.ok(!(await js("!!document.querySelector('.bubble.show,.emote.show')")));
  press('Ctrl+Alt+3');
  await wait(190);
  assert.ok((await api('getState()')).life.lastCare.play);
  await api("chat('躲猫猫')");
  assert.equal((await api('getState()')).behavior.actionId, 'hide_box');
  press('Ctrl+Alt+D');
  const debugPanel=w.getChildWindows()[0];
  assert.ok(debugPanel,'debug helper window created');
  await ready(debugPanel);
  for(let n=0;n<200 && !debugPanel.isVisible();n++)await wait(50);
  assert.ok((await api('bootstrap()')).config.debug.enabled);
  assert.ok(debugPanel.isVisible()&&!debugPanel.isFocused(),'debug helper is visible without taking focus');
  await api("interact('sleep')");
  const again=await settingsPage(()=>press('Ctrl+Alt+Shift+D'));
  await again.run("document.querySelector('[data-clip=peekaboo]').click()");
  await wait(270);
  assert.equal(await js("document.querySelector('#stage').dataset.preview"), 'peekaboo');
  assert.ok((await api('getState()')).sleeping);
  findDebug()
    .submenu.items.find((i) => ['结束动作预览','Stop preview'].includes(i.label))
    .click();
  await wait(180);
  assert.equal(await js("document.querySelector('#stage').dataset.preview"), undefined);
  assert.ok((await api('getState()')).sleeping);
  assert.equal(await again.run("document.getElementById('debug').hidden"),false);
  await again.close();
  const created = once(app, 'browser-window-created');
  await api('openSettings()');
  let [, settings] = await created;
  await ready(settings);
  await nativeFrame(settings,'settings');
  const ui = (code) => settings.webContents.executeJavaScript(code);
  settings.webContents.setAudioMuted(true);
  await snap(settings,'home');
  const selectLanguage=async(code)=>{
    const selected=await ui(`(async()=>{
      document.querySelector('[data-tab=comfort]').click();
      const field=document.querySelector('select[data-language]');
      const previous=document.documentElement.lang;
      if(field.getAttribute('aria-haspopup')==='dialog'){
        field.click();
        document.querySelector('.pick-sheet[open] [role=option][lang="${code}"]').click();
      }else{
        field.value='${code}';
        for(const event of ['input','change'])field.dispatchEvent(new Event(event,{bubbles:true}));
      }
      await window.flushPreferences();
      const data=await qpet.bootstrap();
      // A late cross-window storage event must not undo a newer preference.
      window.dispatchEvent(new StorageEvent('storage',{key:'qpet.language',newValue:previous}));
      return [document.documentElement.lang,data.config.experience.language,field.value];
    })()`);
    assert.deepEqual(selected,[code,code,code],'persist the language picked in settings');
    const stop=Date.now()+5000;
    while(await js('document.documentElement.lang')!==code&&Date.now()<stop)await wait(65);
    assert.equal(await js('document.documentElement.lang'),code,'desktop pet receives the saved language');
  };
  await selectLanguage('en-US');
  if(shots) {
    const labels={};
    for(const tab of ['family','diary','comfort','brain','desktop']){
      await ui("document.querySelector('[data-tab="+tab+"]').click()");
      await snap(settings,'en-'+tab);
      labels[tab]=await ui(`(function(){
        const visible=document.body.innerText.split('\\n').filter(s=>/[\\u3400-\\u9fff]/.test(s));
        const oversized=[...document.querySelectorAll('button,label,h2,summary')].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+1).map(el=>el.textContent.trim().slice(0,32));
        return {visible,oversized};
      })()`);
    }
    fs.writeFileSync(path.join(shots,'language.json'),JSON.stringify(labels,null,2));
    assert.equal(await ui("document.documentElement.lang"),'en-US');
  }
  await selectLanguage('zh-CN');
  await ui("document.querySelector('[data-tab=family]').click()");
  assert.ok(await ui("document.querySelectorAll('.new-slot').length===2 && !document.querySelector('#btnResetPet')"));
  await ui("document.querySelector('#keeperCard').click()");
  assert.ok(await ui("document.querySelector('#keeperDetails').open && document.querySelectorAll('#unlockList li').length===13"));
  await snap(settings,'ranks');
  await ui("document.querySelector('#keeperDetails [data-dismiss]').click()");
  await ui("document.querySelector('[data-tab=comfort]').click()");
  assert.ok(await ui("!document.querySelector('#voiceMood option[value=howl]').hidden"));
  await ui("document.querySelector('#voiceMood').value='howl'");
  await snap(settings,'audition');
  async function auditionThree(mood) {
    const clips = await settings.webContents.executeJavaScript(`(async()=>{
      const {PetSound}=await import('./sound.js');
      const original=PetSound.prototype.play,played=[];
      const button=document.querySelector('#hearVoice'),select=document.querySelector('#voiceMood');
      select.value=${JSON.stringify(mood)};
      select.dispatchEvent(new Event('change'));
      PetSound.prototype.play=async function(...args) {
        const started=await original.apply(this,args);
        if(started && this.source?.buffer?.duration>0)played.push(this.clip);
        return started;
      };
      try {
        for(let n=0;n<3;n++) await button.onclick();
        return {played,label:button.textContent};
      } finally {PetSound.prototype.play=original;}
    })()`,true);
    assert.equal(clips.label,'换一声');
    assert.equal(new Set(clips.played).size,3,JSON.stringify(clips));
  }
  await auditionThree('howl');
  await ui("document.querySelector('[data-tab=diary]').click()");
  await wait(300);
  const diary = await ui("document.querySelector('#careTimes').textContent");
  assert.ok(
    diary.includes('吃饭今天') && diary.includes('喝水今天') && diary.includes('洗澡暂无记录'),
    diary
  );
  assert.deepEqual(await ui("Array.from(document.querySelectorAll('#careTimes dt'),e=>e.textContent)"),
    ['吃饭','喝水','洗澡','看病','玩耍']);
  assert.equal(await ui("document.querySelectorAll('#keys kbd').length"), 6);
  await snap(settings, 'diary');
  await ui("document.querySelector('[data-tab=family]').click()");
  assert.equal(await api("updatePet({breed:'orange'})"),false);
  await ui("document.querySelector('[data-slot=\"2\"]').click()");
  assert.ok(await ui("document.querySelector('#slotPicker').open && document.querySelector('#pickAdopt').disabled"));
  assert.equal(await ui("document.querySelectorAll('#candidates button').length"),14);
  assert.ok(!(await ui("!!document.querySelector('#candidates [data-id=husky]')")));
  await snap(settings,'picker');
  assert.ok(await ui("innerWidth<481 || innerHeight<725 || document.querySelector('#candidates').scrollHeight<=document.querySelector('#candidates').clientHeight+1"));
  await ui("document.querySelector('.pick-filters [data-kind=cat]').click();document.querySelector('#candidates [data-id=orange]').click()");
  assert.equal(await ui("document.querySelector('#slotName').value"),'橘饼');
  await snap(settings,'picker-choice');
  await ui("document.querySelector('#pickAdopt').click()");
  await snap(settings,'final-confirmation');
  await ui("document.querySelector('#adoptCancel').click()");
  assert.deepEqual((await api('bootstrap()')).keeper.slots,['husky',null,null]);
  // A permanent adoption closes the picker before the box starts. Only
  // switching established companions uses the short two-pet handoff.
  const closed=once(settings,'closed');
  await ui("document.querySelector('#pickAdopt').click();document.querySelector('#adoptConfirm').click()");
  await closed;
  for(let i=0;i<120&&!await js("document.body.dataset.parcel || !document.querySelector('#firstSteps').hidden");i++)await wait(35);
  if(!await js("matchMedia('(prefers-reduced-motion: reduce)').matches")){
    assert.equal(await js("document.body.dataset.parcel"),'home');
    await wait(1030);
    await snap(w,'slot-box');
  }
  for(let i=0;i<300&&await js("!!document.body.dataset.parcel");i++)await wait(65);
  assert.ok(await js("!document.querySelector('#firstSteps').hidden && document.querySelector('#firstSteps b').textContent.includes('橘饼')"));
  await snap(w,'slot-intro');
  await js("document.querySelector('#firstSteps [data-next]').click()");
  assert.ok(await js("document.querySelector('#firstSteps [data-connect]').hidden"));
  await js("document.querySelector('#firstSteps [data-next]').click()");
  assert.equal((await api('getState()')).arrival,undefined);
  assert.deepEqual((await api('bootstrap()')).keeper.slots,['husky',null,'orange']);
  const reopened=once(app,'browser-window-created');
  await api('openSettings()');
  [,settings]=await reopened;
  await ready(settings);
  settings.webContents.setAudioMuted(true);
  assert.ok(await ui("document.querySelector('#breedGrid .active').dataset.id==='orange'"));
  assert.ok(await ui("document.querySelector('#voiceMood option[value=howl]').hidden"));
  await snap(settings,'family-2');
  await ui("document.querySelector('[data-tab=comfort]').click()");
  await auditionThree('affection');
  settings.close();
  await wait(160);
  assert.deepEqual((await api('getState()')).life.lastCare, {});
  const orange=await settingsPage(()=>findDebug().submenu.items.find(i=>['动作调试…','Motion lab…'].includes(i.label)).click());
  const orangeClips=await list(orange);
  assert.ok(!orangeClips.includes('bark') && ['loaf','loaf_paws','sharpen_claws','sniff_food'].every(k=>orangeClips.includes(k)));
  await orange.close();
  await api("updatePet({breed:'husky'})");
  assert.equal((await api('getState()')).life.lastCare.nose_touch, reply.life.lastCare.nose_touch);
  await api('saveConfig({shortcuts:false})');
  assert.ok(findDebug());
  assert.ok((await api('bootstrap()')).config.keys.every((k) => !k.available));
}
if (!process.versions.electron) run();
else {
  const { app, Tray, globalShortcut, powerMonitor } = require('electron');
  const dir = process.env.QPET_ROOT,
    phase = process.env.QPET_PHASE;
  assert.ok(dir && ['cancel', 'adopt', 'restart'].includes(phase));
  app.commandLine.appendSwitch('force-device-scale-factor', scale);
  for (const k of ['home', 'userData', 'appData', 'sessionData']) {
    const d = path.join(dir, k);
    fs.mkdirSync(d, { recursive: true });
    app.setPath(k, d);
  }
  os.homedir = () => path.join(dir, 'home');
  // This fixture replays an active user's clicks, even on a locked build host.
  powerMonitor.getSystemIdleState = () => 'active';
  powerMonitor.getSystemIdleTime = () => 0;
  let menu;
  const callbacks = new Map(),
    orig = Tray.prototype.setContextMenu;
  Tray.prototype.setContextMenu = function (m) {
    menu = m;
    return orig.call(this, m);
  };
  // Route key callbacks within this isolated app. No OS-wide test keystrokes.
  globalShortcut.register = (key, cb) => {
    callbacks.set(key, cb);
    return true;
  };
  globalShortcut.unregister = (key) => callbacks.delete(key);
  const errors = [];
  app.on('web-contents-created', (_, wc) =>
    wc.on('console-message', (_, level, msg) => {
      if (level >= 3) errors.push(msg);
    })
  );
  app.once('browser-window-created', (_, w) => {
    w.webContents.once('did-finish-load', async () => {
      try {
        await wait(500);
        await check(
          w,
          app,
          phase,
          () => menu,
          (key) => callbacks.get(process.platform === 'darwin' ? key.replace('Ctrl+Alt','Command+Option') : key)()
        );
        assert.deepEqual(errors, []);
        fs.writeFileSync(path.join(dir, phase + '.done'), 'ok');
        if (phase === 'cancel') w.close();
        else app.quit();
      } catch (e) {
        console.error(errors, e);
        app.exit(1);
      }
    });
  });
  require('../main/main.js');
}
