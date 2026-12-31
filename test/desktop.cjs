// npm run test:desktop. Launch the actual main process twice with private data
// directories. Exercise renderer IPC and deliver a late reply over loopback.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const http = require('node:http');

function launch() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'qpet-restart-'));
  const folder = path.join(root, 'home', '.qpet');
  const record = path.join(folder, 'state.json');
  try {
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(
      path.join(folder, 'config.json'),
      JSON.stringify({ alwaysOnTop: false, clickThrough: false, shortcuts: false, hintGestureSeen: true })
    );
    const now = Date.now();
    fs.writeFileSync(
      record,
      JSON.stringify({
        version: 1,
        life:{daysTogether:10,met:now-9*86400000,birthday:'02-29'},
        ownerDay:{date:'03-08',greeted:0},
        pet: { breed: 'siamese', name: '小贝' },
        lastTick: now,
        recentEvents: [{ t: now - 9 * 86400000, text: '旧日记' }]
      })
    );
    for (const phase of ['save', 'restore']) {
      const child = spawnSync(require('electron'), [__filename], {
        env: { ...process.env, QPET_TEST_ROOT: root, QPET_TEST_PHASE: phase },
        // The save pass plays complete guest and comfort animations and
        // restarts the rig several times. Allow the same process watchdog
        // as the welcome suite, without relaxing any interaction deadlines.
        timeout: 180000,
        encoding: 'utf8',
        windowsHide: true
      });
      if (child.error) {
        console.error(phase,child.stdout,child.stderr);
        throw child.error;
      }
      assert.equal(child.status, 0, phase + ': ' + child.stdout + '\n' + child.stderr);
      assert.ok(fs.existsSync(path.join(root, phase + '.ok')), phase + ' did not finish');
      const data = JSON.parse(fs.readFileSync(record, 'utf8'));
      assert.equal(data.version, 2);
      assert.ok(!data.companions[data.pet.breed]);
      for (const row of Object.values(data.companions)) assert.ok(!row.petState.companions);
      if (phase === 'save') {
        assert.equal(data.pet.breed, 'golden');
        const slot = data.companions.american;
        assert.equal(slot.petState.pet.name, '小麦');
        assert.ok(slot.petState.sleeping);
        // Simulate one week in the background, including a session restart.
        const week = 7 * 86400000;
        slot.pausedAt -= week;
        for (const key of [
          'lastTick',
          'lastMealAt',
          'lastDrinkAt',
          'lastBatheAt',
          'sleepSince',
          'awakeSince',
          'lastPoopAt'
        ])
          slot.petState[key] -= week;
        slot.petState.life.met -= week;
        slot.petState.life.lastVisit -= 7;
        fs.writeFileSync(record, JSON.stringify(data));
      } else {
        assert.equal(data.pet.name, '小贝');
        assert.ok(data.companions.american.petState.life.bond>0);
        assert.deepEqual(data.keeper.slots.slice(0,4),['siamese','american','british','golden']);
        assert.ok(data.companions.golden.petState.life.firsts.water);
      }
    }
    console.log(
      'Desktop: three sizes, separate debug, slide selection, loaf, typing, chat, screen shadow, cuddles, migration, late model reply, restart, inactive care, sleep and permanent slots passed.'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  }
}

async function check(win, phase) {
  win.webContents.setAudioMuted(true);
  const run = async (js) => {
    try {return await win.webContents.executeJavaScript(js);}
    catch(error){
      console.error('Desktop renderer failed in',phase,js.trim().slice(0,128));
      throw error;
    }
  };
  const api = (js) => run('window.qpet.' + js);
  async function checkSounds() {
    const out = await win.webContents.executeJavaScript(`(async()=>{
      const {PetSound, soundNames} = await import('./sound.js');
      const s = new PetSound(), prefs = QPetPlatform.preferences();
      s.configure(prefs);
      s.unlock();
      await s.ctx.resume();
      const clips = await Promise.all(soundNames.map(id=>s.buffer(id)));
      const {voices} = await import('./voices.js');
      const signatures=Object.entries(voices).map(([id,voice])=>{
        const seconds=mood=>clips[soundNames.indexOf(voice.pools[mood][0])]?.duration;
        return [id,seconds('reply'),seconds('hungry')];
      });
      const {tracks} = await import('./music.js');
      const {loadDoves,cooBuffer,doveTakes}=await import('./doveSounds.js');
      const dove=await loadDoves()?Array.from({length:doveTakes},(_,i)=>cooBuffer(s.ctx,i).duration):[];
      const recordings = {};
      s.music.volume(0);
      for (const id of Object.keys(tracks)) {
        if (await s.music.start(id,0.02)) recordings[id] = s.music.playing.source.buffer.duration;
      }
      s.music.stop();
      const state = await qpet.getState();
      const sound = {actionId:'pet',touch:{part:'chin'},source:'ui'};
      const started = await s.play(sound,state);
      const clip = s.clip;
      await new Promise(r=>setTimeout(r,440));
      const soothing = s.purrLevel > 0 && s.purrLevel <= 1;
      s.configure({...prefs,purr:false});
      const off = !s.source && !s.purrLevel && !(await s.play(sound,state,{preview:true}));
      s.configure(prefs,true);
      const silent = !(await s.play({actionId:'meow'},state,{preview:true}));
      await s.ctx.close();
      return {started, clip, soothing, off, silent, recordings, signatures, dove, files:clips.map(x=>x?.duration)};
    })()`, true);
    assert.equal(out.files.length, 119);
    assert.equal(out.signatures.length,15);
    for(const [id,reply,hungry] of out.signatures)
      assert.ok(hungry>reply, id+' should ask for food longer than a reply '+[reply,hungry]);
    assert.equal(Object.keys(out.recordings).length, 38);
    for(const id of ['sicily_morning','sicily_square','sicily_harbor'])
      assert.ok(out.recordings[id]>60&&out.recordings[id]<67,id+' must decode completely');
    assert.equal(out.dove.length,3);
    assert.ok(out.dove.every(seconds=>Math.abs(seconds-1.18)<.001));
    assert.ok(Object.values(out.recordings).every(x => x > 40 && x < 102), JSON.stringify(out.recordings));
    assert.ok(out.files.every(x => x > 0.1 && x < 40), JSON.stringify(out));
    assert.ok(out.started && out.clip === 'purr' && out.soothing && out.off && out.silent, JSON.stringify(out));
  }
  async function checkEdge() {
    const { screen } = require('electron');
    const before = win.getBounds();
    const area = screen.getDisplayMatching(before).workArea;
    const dx = area.x + 6 - before.x;
    await run(`qpet.dragStart(); qpet.dragMove(${dx},-72); qpet.dragEnd()`);
    const read = async () => (await api('bootstrap()')).config.docked;
    assert.equal(await read(), null, 'ordinary edge placement');
    await run('qpet.dragStart();qpet.dragMove(-177,0);qpet.dragMove(-3,0);qpet.dragEnd()');
    assert.equal(await read(), null, 'pulling back cancels the hint');
    await run('qpet.dragStart();qpet.dragMove(-53,0);qpet.dragEnd()');
    assert.equal(await read(),null,'keep a partially visible pet in place');
    assert.ok(win.getBounds().x<area.x);
    await run('qpet.dragStart();qpet.dragMove(-157,0);qpet.dragEnd()');
    assert.equal(await read(), 'left');
    assert.ok(win.getBounds().width <= 45 && win.getBounds().height <= 64, JSON.stringify(win.getBounds()));
    assert.ok(await run("document.body.matches('.docked') && document.querySelector('#edgeTab svg path') !== null"));
    win.webContents.send('pet:ui', {type:'break', water:true, text:'喝水'});
    assert.equal(await run("document.querySelector('#edgeNotice').textContent"), await run("qpetI18n.t('喝水')"));
    await run("document.querySelector('#edgeTab').click()");
    assert.equal(await read(), null);
    assert.equal(win.getBounds().width, before.width);
    await api('hide()');
    assert.equal(await read(), 'left');
    await api("saveConfig({experience:{snap:false}})");
    assert.equal(await read(), null);
    assert.equal(win.getBounds().height, before.height);
    await api("saveConfig({experience:{snap:true}})");
    win.setBounds(before);
  }
  async function ring(expected) {
    // Switching companions can include a handoff. Wait for the actual new rig
    // rather than hitting an animal still in transit.
    await run(`new Promise(resolve=>{
      const ready=()=>document.body.classList.contains('handoff') ? requestAnimationFrame(ready) : resolve(true);
      ready();
    })`);
    // Let the newly loaded rig reach its pose and update its hit volumes.
    await require('node:timers/promises').setTimeout(expected === 'wake' ? 1450 : 330);
    const before = win.getBounds();
    const pos = {
      x: Math.round(before.width / 2),
      y: Math.round(before.height * (expected === 'wake' ? 0.57 : 0.54))
    };
    win.webContents.sendInputEvent({
      type: 'mouseDown',
      button: 'right',
      ...pos,
      modifiers: ['rightButtonDown'],
      clickCount: 1
    });
    const wait = require('node:timers/promises').setTimeout;
    // The 560 ms hold is followed by a main-process window resize. Wait
    // for the visible menu, not header nodes left over from a previous hold.
    const deadline=Date.now()+1900;
    await wait(580);
    while(Date.now()<deadline&&!await run("!!document.querySelector('#radialMenu:not(.hidden) header')"))
      await wait(40);
    await wait(170);
    const info = await run(`(()=>{
      const panel=document.querySelector('#radialMenu');
      if (panel.classList.contains('hidden')||!panel.querySelector('header')) return {error:'no menu',hold:!document.getElementById('holdRing').classList.contains('hidden'),focus:document.hasFocus(), expected:'${expected}', classes:document.body.className, dim:[innerWidth,innerHeight], message:document.getElementById('err').textContent};
      const items=Array.from(panel.querySelectorAll('.radial-item'));
      const center=panel.querySelector('header').getBoundingClientRect();
      const origin=[center.x+center.width/2,center.y+center.height/2];
      const data=items.map(b=>{
        const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        return {id:b.dataset.tool||b.dataset.func,inside:r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,
          clear:document.elementFromPoint(x,y)?.closest('button')===b,
          radius:Math.hypot(x-origin[0],y-origin[1])};
      });
      const r=panel.getBoundingClientRect();
      panel.querySelector('[data-func=feed]').click();
      return {items:data,name:panel.querySelector('strong').textContent,w:r.width,h:r.height,open:!panel.classList.contains('hidden')};
    })()`);
    assert.ok(!info.error, JSON.stringify(info));
    assert.ok(info.items.some(b=>b.id==='world'),'desktop radial shortcut to the house');
    const size=['wake','blanket'].includes(expected)?13:15;
    assert.equal(info.items.length, size);
    assert.equal(new Set(info.items.map((b) => b.id)).size, size);
    assert.ok(info.items.some(b=>b.id===(['wake','blanket'].includes(expected)?'blanket':'box')));
    assert.ok(info.items.some((b) => b.id === expected));
    assert.equal(info.w, info.h);
    assert.ok(info.open, 'left click ignored');
    assert.ok(
      info.items.every((b) => b.inside && b.clear && Math.abs(b.radius - 111) < 0.2),
      JSON.stringify(info)
    );
    assert.ok(info.name);
    const actual = win.getBounds();
    win.webContents.sendInputEvent({
      type: 'mouseUp',
      button: 'right',
      x: Math.round(actual.width / 2),
      y: Math.round(actual.height / 2),
      clickCount: 1
    });
    await wait(180);
    assert.ok(await run("document.querySelector('#radialMenu').classList.contains('hidden')"));
    assert.deepEqual(win.getBounds(), before);
  }
  async function chooseSmall() {
    const { app } = require('electron');
    const { once } = require('node:events');
    const created = once(app, 'browser-window-created');
    await api('openSettings()');
    const [, settings] = await created;
    const wc = settings.webContents;
    if (wc.isLoading()) await once(wc, 'did-finish-load');
    await wc.executeJavaScript(`new Promise(resolve=>{
      const ready=()=>document.getElementById('btnSaveSettings').onclick?resolve(true):requestAnimationFrame(ready);
      ready();
    })`);
    const closed = once(settings, 'closed');
    assert.equal(await wc.executeJavaScript("document.getElementById('version').textContent"),
      'v'+require('../package.json').version);
    const about=await wc.executeJavaScript(`(()=>{
      const d=document.getElementById('about');
      document.getElementById('btnAbout').click();
      const checks=[d.open, d.querySelector('#aboutVersion').textContent===document.getElementById('version').textContent,
         d.scrollWidth<=d.clientWidth+1, !d.querySelector('#releaseAction').disabled];
      document.getElementById('closeAbout').click();
      return [...checks,!d.open];
    })()`);
    assert.deepEqual(about,[true,true,true,true,true]);
    assert.equal(await wc.executeJavaScript("document.getElementById('debugLink').hidden"),true);
    assert.equal(await wc.executeJavaScript("!document.querySelector('#score, [data-pref=remindCare]') && !document.querySelector('#advancedModel').open"),true);
    const delay = require('node:timers/promises').setTimeout;
    await wc.executeJavaScript("for(let i=0;i<4;i++)document.getElementById('version').click()");
    await delay(120);
    assert.equal(await wc.executeJavaScript("document.getElementById('debugLink').hidden"),true);
    await wc.executeJavaScript("document.getElementById('version').click()");
    // Unlock crosses IPC, persists the preference and broadcasts config.
    // Wait for that acknowledgement, even on a busy software renderer.
    for(let i=0;i<60&&await wc.executeJavaScript("document.getElementById('debugLink').hidden");i++)
      await delay(60);
    assert.equal(await wc.executeJavaScript("document.getElementById('debugLink').hidden"),false);
    const dates = await wc.executeJavaScript(`(() => {
      const $ = selector => document.querySelector(selector);
      const owner = $('#ownerBirthday'), pet = $('#petBirthday');
      const old = [owner.value, pet.value];
      owner.value = '20010229';
      $('#btnSaveSettings').click();
      const leap = $('#anniversary').open && document.activeElement === owner;
      owner.value = '20000229';
      pet.value = '9999-01-01';
      $('#btnSaveSettings').click();
      const future = document.activeElement === pet;
      pet.value = '2020-12-02';
      return [...old, leap, future, owner.value];
    })()`);
    assert.deepEqual(dates,['03-08','02-29',true,true,'2000-02-29']);
    const selected = await wc.executeJavaScript(`(()=>{
      document.querySelector('[data-tab="desktop"]').click();
      const options=[...document.querySelectorAll('#inPetSize input')];
      const current=options.find(el=>el.checked).value;
      options.find(el=>el.value==='small').click();
      document.getElementById('btnSaveSettings').click();
      return current;
    })()`);
    assert.equal(selected, 'medium');
    await closed;
    assert.equal((await api('bootstrap()')).config.petSize, 'small');
    const profile=await api('getState()');
    assert.deepEqual([profile.ownerDay.date,profile.ownerDay.year,profile.life.birthday,profile.life.birthYear],
      ['02-29',2000,'12-02',2020]);
    await checkSize('small');
    await ring('sleep');
    const config = await api(`saveConfig({petSize:'__proto__'})`);
    assert.equal(config.petSize, 'small');
    await api(`saveConfig({petSize:'medium'})`);
    await checkSize('medium');
  }
  async function checkSize(size) {
    const { screen } = require('electron');
    const { petBounds } = require('../main/windowLayout.js');
    const b = win.getBounds(),
      area = screen.getDisplayMatching(b).workArea;
    const expected = petBounds(size, area);
    // setBounds is synchronous in the main process. Windows can deliver the
    // renderer resize after the two compositor frames already in flight.
    const dim = await run(`new Promise(resolve=>{
      const until=performance.now()+4000, canvas=document.querySelector('#stage');
      function measure(){
        const ready=Math.abs(innerWidth-${expected.width})<=1&&Math.abs(innerHeight-${expected.height})<=1;
        if(!ready&&performance.now()<until)return requestAnimationFrame(measure);
        requestAnimationFrame(()=>resolve([innerWidth,innerHeight,canvas.width,canvas.height,devicePixelRatio]));
      }
      requestAnimationFrame(measure);
    })`);
    const current=await api('bootstrap()');
    const quality=current.config.experience.quality||'fine';
    const [scale,limit,megapixels]=({
      battery:[1,1.2,.72],auto:[2,3,3.8],fine:[2.5,3.5,5.5],ultra:[3,4.25,7.8]
    })[quality]||[2.5,3.5,5.5];
    const ratio=Math.min(dim[4]*scale,limit,Math.sqrt(megapixels*1000000/(dim[0]*dim[1])));
    for (const [i, key] of ['width', 'height'].entries()) {
      assert.ok(Math.abs(b[key] - expected[key]) <= 1, size + ' bounds: ' + JSON.stringify(b));
      assert.ok(Math.abs(dim[i] - expected[key]) <= 1, size + ' viewport: ' + dim);
      assert.ok(Math.abs(dim[i + 2] - ratio * dim[i]) <= 1, size + ' canvas: ' + dim);
    }
  }
  async function testRightSlide() {
    const wait = require('node:timers/promises').setTimeout;
    const mouse = (type, x = 96, y = 140) =>
      win.webContents.sendInputEvent({
        type,
        x,
        y,
        button: 'right',
        clickCount: 1,
        modifiers: type !== 'mouseUp' ? ['rightButtonDown'] : []
      });
    const buttonAt = async (id) =>
      run(`(()=>{
      const b=document.querySelector('#radialMenu [data-func="${id}"]');
      const r=b.getBoundingClientRect();
      return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)];
    })()`);
    const menuOpen = () => run(`!document.querySelector('#radialMenu').classList.contains('hidden')`);
    const hold = async () => {
      // Measure from the delivered event. Under concurrent GPU stress the
      // synthetic mouseDown itself may be queued for a whole compositor frame.
      await run(`window.ringDown=new Promise(resolve=>{
        const timer=setTimeout(()=>resolve(false),1600);
        addEventListener('pointerdown',e=>{clearTimeout(timer);resolve(e.button===2);},{once:true,capture:true});
      });true`);
      mouse('mouseDown');
      assert.equal(await run('window.ringDown'),true,'the pet received the press');
      await wait(560);
      for(let i=0;i<12&&!await menuOpen();i++)await wait(40);
      assert.ok(await menuOpen(), 'held right button opens menu');
    };
    // Releasing at the original screen point always cancels.
    const start = win.getBounds();
    await hold();
    const afterHold = win.getBounds();
    mouse('mouseUp', 96 + start.x - afterHold.x, 140 + start.y - afterHold.y);
    await wait(160);
    assert.ok(!(await menuOpen()));
    assert.deepEqual(win.getBounds(), start);
    // The first hovered action must never fire as we slide to the second.
    await hold();
    const meal = await buttonAt('feed'),
      drink = await buttonAt('water');
    const hoverSlice=async ([x,y],expected)=>{
      // sendInputEvent can return before the compositor has delivered its
      // coalesced pointermove. Read the slice on that event, even under load.
      await run(`(()=>{
        window.radialMove=new Promise(resolve=>{
          const timer=setTimeout(()=>finish('no pointermove'),2000);
          const finish=value=>{clearTimeout(timer);removeEventListener('pointermove',move,true);resolve(value);};
          function move(e){
            if(Math.abs(e.clientX-${x})>1||Math.abs(e.clientY-${y})>1)return;
            setTimeout(()=>finish(document.querySelector('#radialMenu .aimed')?.dataset.func),0);
          }
          addEventListener('pointermove',move,true);
        });
      })()`);
      mouse('mouseMove',x,y);
      assert.equal(await run('window.radialMove'),expected);
    };
    await hoverSlice(meal,'feed');
    await hoverSlice(drink,'water');
    assert.ok(!(await api('getState()')).life.firsts.water);
    mouse('mouseUp', ...drink);
    await wait(195);
    assert.ok(!(await menuOpen()));
    const after = await api('getState()');
    assert.ok(after.life.firsts.water && !after.life.firsts.feed);
    assert.equal(after.behavior.actionId, 'water');
    assert.equal(after.petStreak.count, 0);
    await api("chat('坐好')");
    await wait(760);
    await hold();
    mouse('mouseMove', ...meal);
    await wait(90);
    mouse('mouseMove', 158, 158);
    mouse('mouseUp', 158, 158);
    await wait(185);
    assert.ok(!(await menuOpen()));
    const cancelled = await api('getState()');
    assert.ok(!cancelled.life.firsts.feed && !cancelled.petStreak.count);
    // Clicking a DOM button cannot execute or leave a persistent menu.
    await hold();
    await run("document.querySelector('#radialMenu [data-func=feed]').click()");
    await wait(90);
    assert.ok(await menuOpen());
    mouse('mouseMove', ...meal);
    await wait(80);
    mouse('mouseUp', 2, 2);
    await wait(180);
    assert.ok(!(await menuOpen()));
    assert.ok(!(await api('getState()')).life.lastCare.feed);
    // Escape can cancel a live selection. A late mouseUp must do nothing.
    await hold();
    mouse('mouseMove', ...meal);
    await wait(90);
    win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
    win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    await wait(110);
    assert.ok(!(await menuOpen()));
    mouse('mouseUp', ...meal);
    await wait(130);
    const escaped = await api('getState()');
    assert.ok(!escaped.life.firsts.feed && !escaped.petStreak.count);
    // A stroke cannot turn back into a hold even when the user pauses mid-stroke.
    mouse('mouseDown');
    await wait(80);
    mouse('mouseMove', 106, 139);
    await wait(80);
    mouse('mouseMove', 96, 140);
    await wait(710);
    assert.ok(!(await menuOpen()));
    mouse('mouseUp');
    await wait(200);
    const stroked = await api('getState()');
    assert.equal(stroked.life.lastCare.pet > 0, true);
    assert.equal(stroked.petStreak.count, 1);
    for (const type of ['mouseDown', 'mouseUp'])
      win.webContents.sendInputEvent({ type, x: 96, y: 140, button: 'middle', clickCount: 1 });
    await wait(120);
    assert.ok(!(await menuOpen()));
    await api("chat('坐好')");
    await wait(820);
    await hold();
    const nook=await buttonAt('nook');
    mouse('mouseMove',...nook);
    await wait(100);
    mouse('mouseUp',...nook);
    await wait(190);
    assert.equal(await run("document.querySelector('#nook').hidden"),false);
    await run("document.querySelector('[data-choose=friends]').click()");
    for(let i=0;i<40&&!await run("document.querySelectorAll('.guest-list button').length===14");i++)await wait(60);
    await run("document.querySelector('[data-choose=invite-devon]').click()");
    for(let i=0;i<95&&!await run("!!document.body.dataset.guest");i++)await wait(80);
    assert.equal(await run("document.body.dataset.guest"),'devon');
    await wait(8830);
    assert.equal((await api('getState()')).friends?.devon?.count,1);
    assert.equal((await api('bootstrap()')).companions.devon.stage,undefined);
    await api("chat('坐好')");
    await wait(360);
    assert.ok(!await run("!!document.body.dataset.guest"));
    assert.equal((await api('getState()')).pet.breed,'siamese');
  }
  async function checkTyping(eager) {
    win.webContents.send('pet:typing', { active: true, tx: -0.31, ty: -0.42 });
    // Let the short action emote fade. The speech bubble is still present.
    await require('node:timers/promises').setTimeout(2250);
    const visible = await run(`(()=>{
      const el=document.querySelector('#curiosity.show');
      const bubble=document.querySelector('#bubble.show');
      if (!el || !bubble) return null;
      const r=el.getBoundingClientRect();
      return {
        inside:r.right<=innerWidth && r.top>bubble.getBoundingClientRect().bottom && r.x>innerWidth/2 && r.bottom<=innerHeight,
        shown:parseFloat(getComputedStyle(el).opacity)>.95,
        bang:getComputedStyle(el.querySelector('.bang')).display!=='none',
        spark:getComputedStyle(el.querySelector('.spark')).display!=='none'
      };
    })()`);
    assert.deepEqual(
      visible,
      { inside: true, shown: true, bang: eager, spark: !eager },
      'curiosity beside the head'
    );
  }
  async function checkChat() {
    const wait = require('node:timers/promises').setTimeout;
    const wc = win.webContents;
    {
    const {once}=require('node:events');
    const created=once(require('electron').app,'browser-window-created');
    await api('openSettings()');
    const [,settings]=await created;
    const wc=settings.webContents;
    if(wc.isLoading())await once(wc,'did-finish-load');
    const inside=body=>wc.executeJavaScript(body);
    await inside("new Promise(resolve=>{const ready=()=>document.getElementById('version').onclick?resolve(true):requestAnimationFrame(ready);ready()})");
    assert.equal(await inside("document.getElementById('debugLink').hidden"),false);
    await inside("document.querySelector('[data-tab=brain]').click()");
    await wait(182);
    const panel = () => inside("document.getElementById('usage').textContent");
    const heading=await inside("qpetI18n.t('Token 用量')"),windows=await inside("[1,3,7].map(n=>qpetI18n.format('近 {0} 天',[n]))");
    const escaped=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    assert.match(await panel(),new RegExp(escaped(heading)+'.*'+windows.map(escaped).join('.*')));
    assert.equal(await inside("!document.getElementById('advancedModel').open && !!document.querySelector('#usage svg')"),true);
    assert.deepEqual(await inside(`(() => {
      const $ = selector => document.querySelector(selector);
      const original = [$('#resonance :checked').value, $('#inEffort').value];
      const levels = [...document.querySelectorAll('#resonance input')].map(r => {
        r.click();
        return [r.value, $('#resonanceHint').textContent];
      });
      $('#resonance [value=natural]').click();
      return [...original,levels.map(x=>x[0]),new Set(levels.map(x=>x[1])).size,
        $('#brain').scrollWidth <= $('#brain').clientWidth + 1];
    })()`),['natural','auto',['light','natural','deep'],3,true]);
    assert.match(await panel(),/2,048.*12\.5%.*50\.0%/);
    await inside("document.querySelectorAll('.usage-tabs button')[1].click()");
    assert.ok((await panel()).includes(windows[1]),'the selected usage window follows the active language');
    await inside("document.getElementById('debugLink').click()");
    await wait(240);
    for(const id of ['chin_rest','duck','hide_box']){
      assert.equal(await inside("!document.getElementById('debug').hidden"),true);
      await inside("document.querySelector('[data-clip="+id+"]').click()");
      await wait(165);
      assert.equal(await run("document.getElementById('stage').dataset.preview"),id);
    }
    await inside("document.querySelector('#clipGroups [data-group=guest]').click()");
    assert.equal(await inside("document.querySelectorAll('#clipList button:not([hidden])').length"),Object.keys(require('../shared/platform.js').guests).length);
    assert.equal(await inside("!!document.querySelector('#clipList button[data-clip=dove]:not([hidden])')"),true);
    assert.ok(await inside("!!document.querySelector('#clipFragment option[value=startled]')"));
    for(const id of ['biscuitChick','woolly','lanternBug']){
      await inside("document.querySelector('[data-clip="+id+"]').click()");
      await wait(253);
      assert.equal(await run("document.getElementById('stage').dataset.preview"),id);
    }
    await inside("document.querySelector('[data-clip=ufo]').click()");
    await wait(190);
    assert.equal(await run("document.getElementById('stage').dataset.preview"),'ufo');
    await inside("for(const k of ['clipBones','clipPause','clipStep'])document.getElementById(k).click()");
    await wait(128);
    assert.equal(await inside("!document.getElementById('debug').hidden"),true);
    const closed=once(settings,'closed');
    await inside("document.getElementById('btnClose').click()");
    await closed;
    assert.equal((await api('bootstrap()')).config.debug.unlocked,true);
    }
    await api(`saveConfig({debug:{enabled:true}})`);
    wc.send('pet:ui', 'chat');
    await wait(185);
    assert.equal(await run('document.activeElement.id'), 'chatInput');
    await wc.insertText('陪我聊聊');
    // A typing notification may already have been queued before focus changed.
    wc.send('pet:typing', { active: true, tx: 0.05, ty: 0.8 });
    // Let the same typing notification that shows curiosity outside chat
    // reach the renderer. Opening chat also turns a pet that was watching
    // the keyboard back toward us. That turn uses capped animation steps,
    // so a fixed wall-clock sleep can catch it halfway through on a slow GPU.
    await wait(720);
    const forward = /朝向: 面向主人 .*正前/;
    const deadline = Date.now() + 8000;
    let panel, report = '';
    do {
      panel = win.getChildWindows().find((w) => w.webContents.getURL().endsWith('/debug.html'));
      if (panel?.isVisible()) {
        report = await panel.webContents.executeJavaScript("document.querySelector('#debugBox').textContent");
        if (forward.test(report)) break;
      }
      await wait(125);
    } while (Date.now() < deadline);
    assert.ok(panel?.isVisible() && !panel.isFocused());
    assert.match(report, forward);
    assert.equal(await run(`document.querySelector('#chatInput').value`), '陪我聊聊');
    assert.ok(!(await api('bootstrap()')).typing.active);
    assert.ok(!(await run(`!!document.querySelector('#curiosity.show')`)));
    assert.equal(await run("document.querySelector('#debugBox')===null"), true);
    const area = require('electron').screen.getDisplayMatching(win.getBounds()).workArea;
    const b = win.getBounds();
    for (const x of [area.x + 4, area.x + area.width - b.width - 4]) {
      win.setPosition(x, b.y);
      await wait(150);
      const d = panel.getBounds();
      assert.ok(
        d.x + d.width <= x || x + b.width <= d.x || d.y + d.height <= b.y || b.y + b.height <= d.y,
        'debug follows drag'
      );
    }
    assert.equal(await run('document.activeElement.id'), 'chatInput');
    wc.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
    wc.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    await wait(500);
    assert.ok(await run(`document.querySelector('#chatbar').classList.contains('hidden')`));
    assert.ok(!(await run(`!!document.querySelector('#curiosity.show')`)));
    wc.send('pet:typing', { active: true, tx: 0.65, ty: -0.3 });
    await wait(720);
    assert.ok(await run(`!!document.querySelector('#curiosity.show')`));
    wc.send('pet:typing', { active: false });
    await api(`saveConfig({debug:{enabled:false}})`);
    assert.ok(panel.isDestroyed());
  }
  async function checkShadow() {
    // Check the actual shader on a known opaque shape in a transparent canvas.
    const samples = await run(`(async()=>{
      const T=await import('./three.js');
      const {ScreenShadow}=await import('./screenShadow.js');
      const r=new T.WebGLRenderer({alpha:true,antialias:true});
      r.setSize(240,350,false);
      const shadow=new ScreenShadow(r);
      const gl=r.getContext(),pixel=new Uint8Array(4),out=[];
      try {
        for(const ratio of [1,2]){
          r.setPixelRatio(ratio);
          shadow.resize();
          function read(x,y){
            gl.readPixels(x*ratio,y*ratio,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            return Array.from(pixel);
          }
          r.setClearColor(0,0);r.clear();
          r.setScissor(72,165,70,82);r.setScissorTest(true);
          r.setClearColor(0xff0000,1);r.clear();r.setScissorTest(false);
          shadow.draw();
          const solid=read(110,200), right=read(150,190)[3], left=read(64,190)[3];
          const below=read(115,158)[3], far=read(190,190)[3];
          r.setClearColor(0,0);r.clear();
          shadow.draw();
          out.push({solid,right,left,below,far,cleared:read(150,190)[3],error:gl.getError()});
        }
      }finally{shadow.dispose();r.dispose();r.forceContextLoss()}
      return out;
    })()`);
    for (const s of samples) {
      assert.deepEqual(s.solid, [255, 0, 0, 255]);
      assert.ok(s.right > 30 && s.right < 115 && s.below > 30 && s.left < 5 && s.far < 3, JSON.stringify(s));
      assert.equal(s.cleared, 0);
      assert.equal(s.error, 0);
    }
    assert.ok(Math.abs(samples[0].right - samples[1].right) < 6, 'matching shadow at 1x and 2x');
  }
  const seed = await api('bootstrap()');
  assert.equal(seed.breeds.length, 15);
  assert.ok(!seed.state.companions);
  assert.equal(seed.companions.siamese.stage, '少年');
  if (phase === 'save') {
    assert.equal(seed.state.pet.name, '小贝');
    assert.equal(seed.config.petSize, 'medium');
    await checkSounds();
    {
      const {once}=require('node:events');
      const pending=once(require('electron').app,'browser-window-created');
      assert(await run("!!document.querySelector('#desktopInbox.inbox-button')"));
      await run("document.querySelector('#desktopInbox').click()");
      const [,inbox]=await pending;
      inbox.webContents.on('console-message',(_,severity,message)=>{if(severity>=3)console.warn('inbox error:',String(message).slice(0,300))});
      if(inbox.webContents.isLoading())await once(inbox.webContents,'did-finish-load');
      const shown=await inbox.webContents.executeJavaScript(`new Promise(resolve=>{
        const timer=setTimeout(()=>resolve(false),6000);
        const ready=()=>{
          if(document.querySelector('#mailbox[open] .mail-empty,#mailbox[open] .mail-row')){
            clearTimeout(timer);resolve(true);
          }else requestAnimationFrame(ready);
        };ready();
      })`);
      if(!shown)console.warn('Inbox state',inbox.isVisible(),await inbox.webContents.executeJavaScript(`({
        page:location.pathname+location.hash,dialog:document.querySelector('#mailbox')?.open,
        status:document.querySelector('.mail-status')?.textContent,api:typeof window.qpet?.inbox,
        ready:!!document.querySelector('#btnSaveSettings')?.onclick
      })`));
      assert(shown,'the desktop envelope opens a usable personal inbox');
      const closed=once(inbox,'closed');
      await inbox.webContents.executeJavaScript("document.querySelector('.mail-close').click()").catch(()=>{});
      await closed;
    }
    await checkEdge();
    await chooseSmall();
    await ring('sleep');
    await testRightSlide();
    assert.equal((await api("chat('吐舌头')")).action, 'wink');
    const loaf = await api("chat('猫面包')");
    assert.equal(loaf.state.behavior.actionId, 'loaf');
    assert.equal(loaf.state.behavior.mode, 'hold');
    assert.ok(loaf.state.behavior.endsAt - loaf.state.behavior.startedAt >= 84000);
    await checkTyping(false);
    const hug = await api("interact('pet','head')");
    assert.equal(hug.touch.style, 'cuddle');
    await require('node:timers/promises').setTimeout(120);
    assert.ok(!(await run(`!!document.querySelector('#curiosity.show')`)));
    win.webContents.send('pet:typing', { active: false });
    await require('node:timers/promises').setTimeout(hug.dur + 1300);
    assert.equal(hug.state.behavior.restingOn, 'loaf');
    assert.equal((await api('getState()')).behavior.actionId, 'loaf', 'cuddle returned to the folded posture');
    assert.ok(!(await api("interact('blanket')")).ok);
    const lying = await api("chat('趴下')");
    assert.equal(lying.state.behavior.mode, 'hold');
    assert.ok(lying.state.behavior.endsAt - lying.state.behavior.startedAt >= 84000);
    await api(`chat('小贝今天听到了海浪声')`);
    assert.equal(await api("updatePet({breed:'american'})"),false);
    assert.ok(await api("adoptSlot({slot:1,breed:'american', name:'小麦',confirmed:true})"));
    assert.ok((await api(`interact('feed')`)).ok);
    await api(`interact('pet','chin')`);
    await api(`chat('小麦今天看见了蒲公英')`);
    assert.ok((await api(`interact('sleep')`)).ok);
    await ring('wake');
    await ring('blanket');
    assert.ok((await api("interact('blanket')")).covered);
    for (let i = 0; i < 4; i++) assert.ok(!(await api("interact('pet','chin')")).woke);
    assert.ok((await api('getState()')).blanket);
    assert.ok(!(await api("interact('uncover')")).covered);
    assert.ok(await api("adoptSlot({slot:2,breed:'british',confirmed:true})"));
    // Hold the response until a different animal is on the desktop.
    const server = http.createServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const received = new Promise((resolve) => server.once('request', (req, res) => resolve({ req, res })));
      await api(
        `saveConfig({llm:{enabled:true,baseUrl:'http://127.0.0.1:${server.address().port}/v1',model:'mock'}})`
      );
      const pending = api(`chat('窗外是什么颜色')`);
      const { req, res } = await Promise.race([
        received,
        pending.then(() => {
          throw Error('Missing chat request');
        })
      ]);
      let text = '';
      req.setEncoding('utf8');
      for await (const chunk of req) text += chunk;
      assert.match(text, /窗外是什么颜色/);
      assert.match(text, /触摸偏好/);
      assert.match(text, /性格与节奏/);
      assert.match(text, /保持清醒/);
      const chatSchema = JSON.parse(text).tools[0].function.parameters;
      assert.ok(!chatSchema.properties.action.enum.includes('sleep'));
      assert.ok(!chatSchema.properties.action.enum.includes('blep'));
      assert.ok(chatSchema.properties.action.enum.includes('loaf'));
      assert.doesNotMatch(text, /海浪声|蒲公英/);
      assert.ok(await api("adoptSlot({slot:3,breed:'golden',name:'小晴',confirmed:true})"));
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content: '旧伙伴的迟到回复',
                tool_calls: [
                  {
                    id: 'obsolete',
                    type: 'function',
                    function: { name: 'do_action', arguments: '{"action":"feed"}' }
                  }
                ]
              }
            }
          ]
        })
      );
      assert.equal((await pending).action, null);
      // Respect the application's 1.2 s interval between model requests.
      await require('node:timers/promises').setTimeout(1250);
      // The same pet is touched before its chat comes back. An earlier
      // request must not reset the new pose, start a meal or change the bond.
      const late = new Promise((resolve) =>
        server.once('request', (req, res) => {
          req.resume();
          resolve(res);
        })
      );
      const waiting = api(`chat('左边的云像什么')`);
      const response = await Promise.race([
        late,
        waiting.then(() => {
          throw Error('Missing follow-up chat request');
        })
      ]);
      const touch = await api("interact('pet','head')");
      assert.ok(touch.ok);
      response.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content: '之前的动作',
                tool_calls: [
                  {
                    id: 'late',
                    type: 'function',
                    function: { name: 'do_action', arguments: '{"action":"feed"}' }
                  }
                ]
              }
            }
          ]
        })
      );
      assert.equal((await waiting).action, null);
      const after = await api('getState()');
      assert.equal(after.behavior.actionId, touch.state.behavior.actionId);
      assert.equal(after.behavior.startedAt, touch.state.behavior.startedAt);
      assert.ok(!after.life.firsts.feed);
      assert.doesNotMatch(JSON.stringify(after.memory), /之前的动作/);
      await require('node:timers/promises').setTimeout(1250);
      server.once('request',(req,res)=>{
        req.resume();
        res.end(JSON.stringify({
          usage:{input_tokens:1024,output_tokens:35,input_tokens_details:{cached_tokens:512}},
          choices:[{message:{content:'',tool_calls:[{id:'chat-expression',type:'function',
            function:{name:'do_action',arguments:JSON.stringify({action:'sit',seconds:16,
              goal:'坐在身边等摸摸',watch:'pet',score:'lake',emotion:'happy',attention:'owner',silent:true})}}]}}]
        }));
      });
      const fresh=await api("chat('你猜云朵躲到哪里去了')");
      assert.equal(fresh.action,'sit');
      const usage = await api('usage()');
      assert.equal(usage.latest.input,1024);
      assert.equal(usage.windows[0].total,1059);
      assert.equal(usage.windows[0].cached,512);
      assert.ok(usage.windows[0].requests>=3);
      // A real invitation followed by two canvas clicks. Observe the
      // renderer's projected targets without calling any of its hit methods.
      const ending=await run(`(async()=>{
        const {Atmosphere}=await import('./atmosphere.js');
        const proto=Atmosphere.prototype, original=proto.update;
        let taps=0, stage=document.getElementById('stage');
        return new Promise(resolve=>{
          const done=value=>{clearTimeout(timer);proto.update=original;resolve(value);};
          const timer=setTimeout(()=>done('timed out after '+taps+' taps'),12500);
          proto.update=function(...args){
            original.apply(this,args);
            const f=this.feature;
            if(f?.kind!=='oakSquirrel')return;
            if(f.reported)return done(f.obj.outcome);
            const t=this.now()-f.start;
            if(taps===2||t<4.02+taps*.83)return;
            const hit=f.obj.targets.find(h=>h.choice===(taps?1:-1)*f.obj.winner);
            if(!hit)return;
            const {width,height,left,top}=stage.getBoundingClientRect();
            const u=Math.min(width,height)/2;
            taps++;
            for(const type of ['pointerdown','pointerup'])
              stage.dispatchEvent(new PointerEvent(type,{pointerId:1,pointerType:'mouse',bubbles:true,cancelable:true,
                clientX:left+width/2+hit.x*u,clientY:top+height/2-hit.y*u,button:0,buttons:type==='pointerdown'?1:0}));
          };
          document.getElementById('chatInput').value='来个彩蛋';
          document.getElementById('chatSend').click();
        });
      })()`);
      assert.equal(ending,'retry');
      let transcript='';
      server.once('request',async(req,res)=>{
        req.setEncoding('utf8');
        for await(const chunk of req)transcript+=chunk;
        res.end(JSON.stringify({
          usage:{input_tokens:1024,output_tokens:16,input_tokens_details:{cached_tokens:512}},
          choices:[{message:{content:'',tool_calls:[{type:'function',
            function:{name:'do_action',arguments:JSON.stringify({action:'',say:'第二次就找到小松鼠啦。'})}}]}}]
        }));
      });
      const answer=await api("chat('刚才我找了几次呀')");
      assert.match(transcript,/帮松鼠接橡果。主人试了两次才帮你给松鼠挑出橡果/);
      assert.match(answer.reply,/第二次/);
      assert.equal(answer.action,null);
      await api(`saveConfig({llm:{enabled:false}})`);
      await api(`saveConfig({petSize:'large'})`);
      await checkSize('large');
      await ring('frisbee');
      for (let i = 0; i < 14; i++) {
        const r = await api("interact('pet','tail')");
        assert.ok(r.ok && !r.over && r.touch.style === 'delighted');
      }
      assert.ok((await api(`interact('water')`)).ok);
      await api('hide()');
      assert.ok((await api('bootstrap()')).config.docked);
    } finally {
      server.close();
    }
  } else {
    const core = require('../shared/petCore.js');
    assert.equal(seed.state.pet.name, '小晴');
    assert.deepEqual([seed.state.ownerDay.year,seed.companions.siamese.birthYear],[2000,2020]);
    assert.equal(seed.config.petSize, 'large');
    assert.equal(seed.config.debug.unlocked,true);
    assert.ok(seed.config.docked);
    await api('undock()');
    await checkSize('large');
    assert.ok(seed.state.life.firsts.water);
    assert.ok(!seed.state.life.firsts.feed);
    assert.doesNotMatch(JSON.stringify(seed.state.memory), /迟到回复|窗外是什么颜色/);
    assert.equal((await api("chat('吐舌头')")).action, 'blep');
    assert.equal((await api("chat('母鸡蹲')")).action, 'lie');
    await checkTyping(true);
    await checkChat();
    await checkShadow();
    const monitor=require('electron').powerMonitor;
    monitor.emit('lock-screen');
    monitor.emit('suspend');
    monitor.emit('resume');
    await require('node:timers/promises').setTimeout(420);
    assert.equal((await api('bootstrap()')).presence.away,true);
    monitor.emit('unlock-screen');
    await require('node:timers/promises').setTimeout(470);
    const presence=(await api('bootstrap()')).presence;
    assert.equal(presence.away,false);
    assert.equal(presence.surprisesReady,false,'give the owner a moment after unlocking');
    const restored = await api(`updatePet({breed:'american'})`);
    assert.equal(restored.pet.name, '小麦');
    assert.ok(restored.sleeping);
    assert.ok(Date.now() - restored.sleepSince < 60000);
    assert.ok(core.careStatus(restored).hoursSinceMeal < 0.1);
    assert.ok(core.lifeSummary(restored).days >= 8);
    assert.equal(restored.life.daysTogether, 2);
    assert.equal(restored.life.touches.chin, 1);
    assert.match(JSON.stringify(restored.memory), /蒲公英/);
    assert.doesNotMatch(JSON.stringify(restored.memory), /海浪声/);
    for (const woke of [false, false, true]) assert.equal((await api(`interact('pat','paw')`)).woke, woke);
    const awake = await api('getState()');
    assert.ok(awake.awakeUntil - Date.now() > 300000);
    assert.equal(await run("typeof window.qpet.resetState"),'undefined');
    assert.equal(await api("adoptSlot({slot:1,breed:'orange',confirmed:true})"),false);
    assert.match(JSON.stringify((await api('getState()')).memory), /蒲公英/);
    const original = await api(`updatePet({breed:'siamese'})`);
    assert.equal(original.pet.name, '小贝');
    assert.match(JSON.stringify(original.memory), /海浪声/);
  }
  assert.equal(await run(`document.getElementById('err').textContent`), '');
}

if (!process.versions.electron) launch();
else {
  const { app, powerMonitor } = require('electron');
  // These are synthetic foreground interactions. Do not inherit CI's locked
  // screen or its idle counter. Exercise a real lock transition below.
  Object.defineProperties(powerMonitor,{
    getSystemIdleState:{value:()=> 'active'},
    getSystemIdleTime:{value:()=>3}
  });
  const root = process.env.QPET_TEST_ROOT,
    phase = process.env.QPET_TEST_PHASE;
  assert.ok(root && ['save', 'restore'].includes(phase));
  for (const k of ['home', 'userData', 'appData', 'sessionData']) {
    const dir = path.join(root, k);
    fs.mkdirSync(dir, { recursive: true });
    app.setPath(k, dir);
  }
  os.homedir = () => path.join(root, 'home');
  app.once('browser-window-created', (_, win) => {
    win.webContents.once('did-finish-load', async () => {
      try {
        await check(win, phase);
        fs.writeFileSync(path.join(root, phase + '.ok'), 'ok');
        app.quit();
      } catch (e) {
        console.error(e);
        app.exit(1);
      }
    });
  });
  require('../main/main.js');
}
