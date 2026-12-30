'use strict';
// Run against a temporary account and disposable verifier. No production
// secret, signing file, user profile or live model is needed to run this test.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {once}=require('node:events');
const {spawnSync}=require('node:child_process');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const wait=require('node:timers/promises').setTimeout;
const core=require('../shared/petCore');
const {createGate}=require('../main/admin');
const {createHold}=require('../main/adminData');
const sample='ABCDEFGHJKLMNPQRSTUVWXYZ';
const salt=crypto.randomBytes(16);
const proof={iterations:600000,salt:salt.toString('base64'),
  digest:crypto.pbkdf2Sync(sample,salt,600000,32,'sha256').toString('base64')};

async function run() {
  let now=100;
  const hold=createHold(()=>now),owner={},other={};
  assert(hold('arm-clear',owner));now+=2100;
  assert(!hold('clear',other));
  assert(hold('arm-reset',owner));now+=2100;
  assert(!hold('clear',owner));
  assert(hold('arm-clear',owner));now+=9600;
  assert(!hold('clear',owner));
  const gate=createGate(proof,()=>now);
  for(let i=0;i<4;i++)assert.equal((await gate('no')).reason,'password');
  assert.equal((await gate(sample.slice(0,-1)+'2')).reason,'wait');
  assert.equal((await gate(sample)).reason,'wait');
  now+=61000;
  const accepted=gate('abcd-efgh-jklm-npqr-stuv-wxyz');
  assert.equal((await gate(sample)).reason,'wait');
  assert.ok((await accepted).ok);
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'qpet-admin-'));
  const store=path.join(tmp,'home','.qpet');
  fs.mkdirSync(store,{recursive:true});
  try{
    fs.writeFileSync(path.join(store,'config.json'),JSON.stringify({
      debug:{unlocked:true},shortcuts:false,hintGestureSeen:true,clickThrough:false,experience:{sound:false,music:false,quietNight:false}
    }));
    const pet=core.createState('british','原来的端端');
    pet.life.bond=72;
    fs.writeFileSync(path.join(store,'state.json'),JSON.stringify(pet));
    for(const phase of ['login','reopen','cleanup','fresh']){
      if(phase==='cleanup'){
        fs.writeFileSync(path.join(store,'state.json.pre-update'),'{}');
        fs.writeFileSync(path.join(store,'secret.json'),'{}');
        fs.writeFileSync(path.join(store,'export.qpet'),'external');
        fs.writeFileSync(path.join(tmp,'userData','state.json'),'{}');
      }
      const p=spawnSync(require('electron'),[__filename],{
        env:{...process.env,QPET_PHASE:phase,QPET_ROOT:tmp},timeout:60000,windowsHide:true,encoding:'utf8'
      });
      if(p.error)throw p.error;
      assert.equal(p.status,0,p.stdout+'\n'+p.stderr);
      assert.ok(fs.existsSync(path.join(tmp,phase+'.ok')));
      if(phase==='cleanup'||phase==='fresh'){
        for(const name of ['state.json','state.json.bak','admin/state.json','state.json.pre-update','secret.json'])
          assert(!fs.existsSync(path.join(store,name)),name);
        assert(!fs.existsSync(path.join(tmp,'userData','state.json')));
        assert.equal(fs.readFileSync(path.join(store,'export.qpet'),'utf8'),'external');
        continue;
      }
      const normal=JSON.parse(fs.readFileSync(path.join(store,'state.json')));
      const qa=JSON.parse(fs.readFileSync(path.join(store,'admin','state.json')));
      assert.deepEqual(normal.keeper.slots,['british',null,null]);
      assert.equal(normal.pet.name,'原来的端端');
      assert.equal(normal.life.bond,72);
      assert.equal(qa.keeper.slots.length,core.BREEDS.length);
      assert.equal(qa.pet.name,'测试小狗');
      for(const file of ['config.json','state.json','admin/state.json'])
        assert.ok(!fs.readFileSync(path.join(store,file),'utf8').includes(sample));
    }
    console.log('Admin: local verifier, throttling, wrong password, all breeds, switching while previewing, independent saves and sign-out on restart passed.');
  } finally {fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5});}
}

async function check(app,win,phase) {
  win.webContents.setAudioMuted(true);
  const js=(code)=>win.webContents.executeJavaScript(code,true);
  if(phase==='fresh'){
    assert.match(win.webContents.getURL(),/welcome\.html$/);
    return;
  }
  const initial=await js('qpet.bootstrap()');
  assert.equal(initial.config.debug.admin,false);
  assert.deepEqual(initial.keeper.slots,['british',null,null]);
  if(phase==='login') {
    const ranks=require('../shared/keeper');
    const home=ranks.open(undefined,core.createState('british'));
    const now=Date.now();
    const award=key=>{const entry=ranks.reward(home,key,now);win.webContents.send('pet:progress',entry);return entry;};
    assert.equal(award('feed').up,false);
    assert.equal(award('bathe').up,true);
    await wait(950);
    assert.ok(await js("document.getElementById('slotUnlock').hidden"));
    assert.doesNotMatch(await js("document.getElementById('toast').textContent"),/陪伴者|经验|升级/);
    // Measure the actual visibility interval in the renderer. The main process
    // may see the first non-hidden frame late while the 3D scene is loading.
    await js(`(()=>{
      const badge=document.getElementById('slotUnlock');
      const record=window.slotTiming={};
      const observer=new MutationObserver(()=>{
        if(!badge.hidden)record.shown??=performance.now();
        else if(record.shown!=null){
          record.hidden=performance.now();
          observer.disconnect();
        }
      });
      observer.observe(badge,{attributes:true,attributeFilter:['hidden']});
      badge.addEventListener('animationend',e=>{
        if(e.target===badge&&!e.pseudoElement){
          record.name=e.animationName;
          record.duration=e.elapsedTime;
        }
      });
    })()`);
    award('water');award('play');award('heal');
    assert.ok(award('handshake').unlocked);
    for(let i=0;i<65 && await js("document.getElementById('slotUnlock').hidden");i++)await wait(90);
    const check=await js(`(()=>{const x=document.getElementById('slotUnlock');
      return [x.hidden,x.querySelector('span').textContent,getComputedStyle(x).pointerEvents];})()`);
    assert.deepEqual(check,[false,await js("qpetI18n.t('第 4 个卡槽已解锁')"),'none']);
    if(process.env.QPET_CAPTURE) {
      await wait(770);
      fs.mkdirSync(process.env.QPET_CAPTURE,{recursive:true});
      fs.writeFileSync(path.join(process.env.QPET_CAPTURE,'unlock.png'),(await win.webContents.capturePage()).toPNG());
    }
    for(let i=0;i<50 && !await js("document.getElementById('slotUnlock').hidden");i++)await wait(100);
    assert.ok(await js("document.getElementById('slotUnlock').hidden"));
    const timing=await js("window.slotTiming");
    assert.ok(timing.hidden-timing.shown>2250,'the sparkle must not dismiss the slot unlock early '+JSON.stringify(timing));
    assert.ok(timing.duration>2.25,'the main badge fade must finish '+JSON.stringify(timing));
    assert.equal((await js('qpet.bootstrap()')).keeper.xp,initial.keeper.xp);
  }
  // Only the settings window may request a switch.
  assert.equal((await js('qpet.testHome("enter","invalid")')).reason,'denied');
  const next=once(app,'browser-window-created');
  await js('qpet.openSettings()');
  const [,settings]=await next;
  const wc=settings.webContents;
  wc.setAudioMuted(true);
  const ui=expr=>wc.executeJavaScript("(()=>{const $=s=>document.querySelector(s);return "+expr+"})()",true);
  const click=id=>ui("$('"+id+"').click()");
  const until=async condition=>{
    for(let n=0;n<90;n++){if(await ui(condition))return;await wait(70);}
    throw Error('Timed out: '+condition+' '+await ui("$('#err').textContent"));
  };
  const snap=async name=>{
    if(!process.env.QPET_CAPTURE)return;
    await wait(270);
    fs.mkdirSync(process.env.QPET_CAPTURE,{recursive:true});
    fs.writeFileSync(path.join(process.env.QPET_CAPTURE,name+'.png'),(await wc.capturePage()).toPNG());
  };
  await until("$('#btnSaveSettings')?.onclick!=null");
  assert.equal((await ui('qpet.testHome("arm-clear")')).reason,'denied');
  assert.equal((await ui('qpet.testHome("clear")')).reason,'denied');
  const login=async wrong=>{
    await click('#debugLink');
    await until("!$('#debug').hidden && !$('#adminOpen').hidden");
    await click('#adminOpen');
    assert.equal(await ui("$('#adminSecret').type"),'password');
    if(wrong) {
      await ui("$('#adminSecret').value='invalid'");
      await click('#adminEnter');
      await until("!$('#adminError').hidden");
      assert.equal(await ui("$('#adminSecret').value"),'');
      assert.equal((await js('qpet.bootstrap()')).config.debug.admin,false);
      await snap('admin-check');
    }
    await ui("$('#adminSecret').value="+JSON.stringify(sample));
    await click('#adminEnter');
    await until("!$('#testBadge').hidden && !$('#family').hidden");
    assert.ok(await ui("!$('#adminLogin').open && $('#localBackup').hidden && $('#keeperCard').hidden"));
    assert.equal(await ui("document.querySelectorAll('.breed-btn').length"),core.BREEDS.length);
  };
  await login(phase==='login');
  assert.equal((await js('qpet.bootstrap()')).keeper.used,core.BREEDS.length);
  assert.equal(await ui("qpet.backup('')"),false);
  if(phase==='cleanup'){
    settings.show();
    await until("document.visibilityState==='visible'");
    assert.equal((await js('qpet.testHome("arm-clear")')).reason,'denied');
    assert.equal((await ui('qpet.testHome("clear")')).reason,'denied');
    const started=await ui('qpet.testHome("arm-clear")');
    assert.equal(started.ok,true,JSON.stringify({started,visible:settings.isVisible()}));
    assert.equal((await ui('qpet.testHome("clear")')).reason,'denied');
    const open=async scope=>{
      await click('#debugLink');
      await until("!$('#testBar').hidden&&!$('#debug').hidden");
      await click('#adminManage');
      await click('[data-wipe='+scope+']');
      await until("$('#adminClear').open&&!$('#clearWarning').hidden");
      await snap('admin-'+scope);
    };
    const key=type=>ui("$('#clearHold').dispatchEvent(new KeyboardEvent('"+type+"',{key:' '}))");
    await open('clear');
    await key('keydown');await until("$('#clearHold').classList.contains('holding')");
    await key('keyup');await wait(2050);
    assert(await ui("$('#adminClear').open&&!$('#clearHold').classList.contains('holding')"));
    assert.equal((await ui('qpet.testHome("clear")')).reason,'denied');
    await click('#clearCancel');
    await open('reset');
    await key('keydown');
    await until("$('#testBadge').hidden&&!$('#family').hidden");
    assert.equal((await js('qpet.bootstrap()')).state.pet.name,'原来的端端');
    assert.equal((await ui('qpet.testHome("arm-clear")')).reason,'denied');
    await login(false);
    assert.notEqual(await ui("$('#inName').value"),'测试小狗');
    await open('clear');
    await key('keydown');
    await wait(5500);
    throw Error('Expected a relaunch into the fresh profile');
  }
  if(phase==='reopen'){
    assert.equal(await ui("$('#inName').value"),'测试小狗');
    await click('#returnHome');
    await until("$('#testBadge').hidden");
    return;
  }
  await snap('admin-home');
  await click('#debugLink');
  await until("!$('#debug').hidden && $('[data-clip=wave]')!==null");
  await click('[data-clip=wave]');
  await ui("($('#testPet').value='husky',$('#testPet').dispatchEvent(new Event('change')))");
  await until("!$('#testPet').disabled && !!$('[data-clip=howl]') && $('[data-clip=wave]').classList.contains('active')");
  await snap('admin-lab');
  assert.equal(await js("document.querySelector('#stage').dataset.preview"),'wave');
  assert.ok(await ui("qpet.updatePet({breed:'husky',name:'测试小狗'})"));
  await click('#adminExit');
  await until("$('#testBadge').hidden && !$('#family').hidden");
  const ordinary=await js('qpet.bootstrap()');
  assert.equal(ordinary.config.debug.admin,false);
  assert.equal(ordinary.state.pet.name,'原来的端端');
  assert.equal(ordinary.state.life.bond,72);
  assert.equal(ordinary.keeper.xp,initial.keeper.xp);
  await login(false);
  assert.equal(await ui("$('#inName').value"),'测试小狗');
  assert.equal(await ui("$('#err').textContent"),'');
  // Quit while signed into QA to check that a restart never preserves access.
}
if(!process.versions.electron)run().catch(e=>{console.error(e);process.exitCode=1;});
else {
  const {app,powerMonitor}=require('electron');
  // Only this isolated UI fixture has an active test operator. Lock handling
  // is exercised separately by the desktop and presence tests.
  Object.defineProperty(powerMonitor,'getSystemIdleState',{value:()=> 'active'});
  const tmp=process.env.QPET_ROOT,phase=process.env.QPET_PHASE;
  assert.ok(tmp && ['login','reopen','cleanup','fresh'].includes(phase));
  assert.equal(fs.realpathSync(path.dirname(tmp)),fs.realpathSync(os.tmpdir()));
  assert.match(path.basename(tmp),/^qpet-admin-[a-zA-Z0-9]+$/);
  // The fixture launches a separate fresh process itself. A test must
  // never relaunch into a user's own profile or require their password.
  const intercept=()=>{
    assert.equal(phase,'cleanup');
    fs.writeFileSync(path.join(tmp,'cleanup.ok'),'ok');
  };
  app.relaunch=intercept;
  assert.equal(app.relaunch,intercept);
  for(const k of ['home','userData','appData','sessionData']) {
    const dir=path.join(tmp,k);
    fs.mkdirSync(dir,{recursive:true});
    app.setPath(k,dir);
  }
  os.homedir=()=>path.join(tmp,'home');
  // Fixture exists only in the isolated test process.
  Object.assign(require('../assets/admin-verifier.json'),proof);
  app.once('browser-window-created',(_,win)=>{
    win.webContents.once('did-finish-load',async()=>{
      try{
        await wait(450);
        await check(app,win,phase);
        fs.writeFileSync(path.join(tmp,phase+'.ok'),'ok');
        app.quit();
      } catch(e){console.error(e);app.exit(1);}
    });
  });
  require('../main/main.js');
}
