// Launch the real desktop window and main-process store in a private profile.
// The same IPC as the shipping app handles transitions and all durable writes.
'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const sleep=ms=>new Promise(done=>setTimeout(done,ms));
const pkg=require('../package.json');
const H=require('../shared/habitat');
const phase=process.env.QPET_ROOM_STEP;
const root=process.env.QPET_ROOM_ROOT;
function launch(){
  const base=fs.mkdtempSync(path.join(os.tmpdir(),'qpet-room-'));
  const folder=path.join(base,'home','.qpet');
  fs.mkdirSync(folder,{recursive:true});
  const filename=path.join(folder,'state.json');
  try{
    fs.writeFileSync(path.join(folder,'config.json'),JSON.stringify({alwaysOnTop:true,shortcuts:false,
      hintGestureSeen:true,clickThrough:true,weather:{enabled:false},experience:{language:'zh-CN',quietHours:false}}));
    const core=require('../shared/petCore'),s=core.createState('siamese','小贝');
    s.stats.fullness=52;s.stats.energy=85;s.awakeUntil=Date.now()+300000;
    fs.writeFileSync(filename,JSON.stringify(s));
    for(const id of ['decorate','reopen']){
      const child=spawnSync(require('electron'),[__filename],{
        env:{...process.env,QPET_ROOM_ROOT:base,QPET_ROOM_STEP:id},encoding:'utf8',
        timeout:process.env.QPET_ROOM_SCREENSHOTS?360000:200000,windowsHide:true});
      if(child.error)throw child.error;
      assert.equal(child.status,0,id+' '+child.stdout+' '+child.stderr);
      assert.ok(fs.existsSync(path.join(base,id+'.ok')));
      const saved=JSON.parse(fs.readFileSync(filename));
      assert.equal(saved.dwelling.habitat.walls,2);
      assert.equal(saved.dwelling.garden.stock.pumpkin,2);
      assert.equal(saved.dwelling.garden.stock.pumpkinMeal,0);
      assert.equal(saved.dwelling.garden.homes.cat.plots[0].id,'carrot');
      assert.equal(saved.dwelling.garden.homes.cat.plots[0].watered,true);
      assert.ok(saved.stats.fullness>54);
      const cfg=JSON.parse(fs.readFileSync(path.join(folder,'config.json')));
      assert.ok(cfg.window.width<600);
      assert.equal(cfg.garden,undefined);assert.equal(cfg.worldActive,undefined);
    }
  }finally{
    const resolved=fs.realpathSync(base);
    assert.equal(path.dirname(resolved),fs.realpathSync(os.tmpdir()));
    assert.match(path.basename(resolved),/^qpet-room-[a-zA-Z0-9]+$/);
    fs.rmSync(resolved,{recursive:true,force:true,maxRetries:3});
  }
  console.log('Desktop room: compact window, title bar, orbit, zoom, resize, layout, food, plants, invitations, stale IPC and two independent app starts passed.');
}
async function check(win,errors){
  const wc=win.webContents;
  const js=source=>wc.executeJavaScript(source,true);
  const wait=async (expression,ms=25000)=>{
    const until=Date.now()+ms;
    while(Date.now()<until){
      if(await js('!!('+expression+')'))return;
      await sleep(90);
    }
    await shot('timeout');
    console.error('UI at timeout',await js('({room:document.querySelector("#room")?.className,open:Array.from(document.querySelectorAll("dialog[open]"),d=>d.id),attrs:Object.keys(document.body.dataset),switcher:document.querySelector("#quickSwitch")?.hidden})'));
    throw Error('timeout '+expression+' '+await js('document.body.className+" "+document.querySelector("#err").innerText')+' '+errors.join('; '));
  };
  const click=async selector=>{
    const el='document.querySelector('+JSON.stringify(selector)+')';
    await wait(el+'?.getClientRects().length&&!'+el+'.disabled');
    await js(el+'.click()');
  };
  const frame=()=>js('new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))');
  const snap=()=>js("qpet.world('snapshot')");
  const shot=async label=>{
    if(!process.env.QPET_ROOM_SCREENSHOTS)return;
    const out=process.env.QPET_ROOM_CAPTURE_DIR||path.join(__dirname,'..','dist','desktop-room');
    fs.mkdirSync(out,{recursive:true});await frame();await sleep(220);
    fs.writeFileSync(path.join(out,phase+'-'+label+'.png'),(await wc.capturePage()).toPNG());
  };
  const nativeReady=async (test,label)=>{
    const end=Date.now()+6500;
    while(!test()&&Date.now()<end)await sleep(60);
    assert.ok(test(),label);
  };
  const checkTitle=async()=>{
    const details=await js(`(()=>{
      const bar=document.querySelector('#worldTitlebar');
      const order=[...bar.querySelectorAll('button')].sort((a,b)=>a.getBoundingClientRect().x-b.getBoundingClientRect().x);
      const r=bar.getBoundingClientRect();
      const controls=order.map(button=>{
        const {x,y,width,height}=button.getBoundingClientRect();
        return [button.id,!!button.title&&button.title===button.getAttribute('aria-label')&&
          document.elementFromPoint(x+width/2,y+height/2)?.closest('button')===button];
      });
      const under=[...document.querySelectorAll('.room-top,.craftbar,.drawer,.place-page,#gardenBook,#yarnScore')]
        .filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden')
        .filter(el=>el.getBoundingClientRect().top<r.bottom-1).map(el=>el.id||el.className);
      return {controls,under,top:r.y,width:r.width-innerWidth,swapped:bar.classList.contains('traffic')};
    })()`);
    const mac=process.platform==='darwin';
    assert.equal(details.swapped,mac);
    assert.deepEqual(details.controls,(mac?['worldClose','worldMinimize']:
      ['worldMinimize','worldClose']).map(id=>[id,true]));
    assert.deepEqual(details.under,[]);
    assert.equal(details.top,0);assert.equal(details.width,0);
  };
  await wait('window.__qpetReady');
  const original=win.getBounds(),id=win.id,originalTop=win.isAlwaysOnTop();
  const originalFrame=wc.getProcessId();
  assert.equal(await js("(awaited=>awaited.then(b=>b.config.version))(qpet.bootstrap())"),pkg.version);
  assert.equal(originalTop,true,'initial companion should be topmost');
  assert.equal((await snap()).active,false);
  assert.equal(await js('!!document.querySelector("#room")'),false);
  assert.equal(await js("qpet.world('minimize')"),false);
  assert.equal(await js("qpet.world('open')"),true);
  await wait('document.body.classList.contains("pc-world")&&document.querySelector("#room.little-world")');
  await frame();
  assert.equal(win.isAlwaysOnTop(),false);
  assert.equal(win.isResizable(),true);
  if((await snap()).data.habitat.moveIn){
    await wait('document.querySelector("#moveIn[open][data-phase=choose]")');
    await shot('move-in');
    await click('#tourHome');
    await wait('document.querySelector("#moveIn[open][data-phase=inside]")');
    await frame();
    await shot('move-in-inside');
    await click('#moveInConfirm');
    await wait('!document.querySelector("#moveIn[open]")');
  }
  const world=await snap();
  assert.ok(!world.data.habitat.moveIn);
  assert.ok(world.active&&world.data.habitat.items.length>=25);
  const layout=world.data.habitat;
  const stageTap=async(x=.5,y=.5)=>{
    const pt=await js('({x:Math.round(innerWidth*'+x+'),y:Math.round(innerHeight*'+y+')})');
    assert.equal(await js('document.elementFromPoint('+pt.x+','+pt.y+')?.id'),'stage');
    for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,button:'left',clickCount:1,...pt});
    await frame();
  };
  const map=async()=>{
    if(await js('!!document.querySelector("#room.map-place")'))await click('#atlasBack');
    if(!await js('!!document.querySelector("#room.map-open")'))await click('#overview');
    await wait('document.querySelector("#room.map-open #atlasPins .atlas-pin")');
  };
  const leaveMap=async()=>{
    if(await js('!!document.querySelector("#room.map-place")'))await click('#atlasBack');
    if(await js('!!document.querySelector("#room.map-open")'))await click('#atlasBack');
    await wait('document.querySelector("#atlas").hidden&&!document.querySelector("#room.map-open,#room.map-place")');
  };
  const visit=async item=>{
    assert.ok(item,'expected an installed piece in the starter room');
    await map();
    await click('#atlasIndex');
    await wait('document.querySelector("#atlasShade:not([hidden]) #atlasItems [data-point=pier]")');
    const keys=await js('Array.from(document.querySelectorAll("#atlasItems [data-point]"),b=>b.dataset.point)');
    assert.equal(new Set(keys).size,keys.length,'the map must not list duplicates');
    for(const f of layout.items.filter(f=>H.catalog[f.type].category!==5))
      assert.ok(keys.includes('object'+f.id),'map omits '+f.type+' '+f.id);
    assert.equal(keys.filter(k=>k.startsWith('window')).length,H.windows.length*(layout.plan?.stairs?2:1));
    assert.deepEqual(keys.filter(k=>k.startsWith('plot')).sort(),H.gardenBeds.map(b=>'plot'+b.slots[0]).sort());
    assert.equal(keys.filter(k=>k==='pier').length,1);
    await click('#atlasItems [data-point="object'+item.id+'"]');
    await wait('document.querySelector("#room.map-place #atlasShade[hidden]")');
    await sleep(1000);
    assert.equal(await js('!!document.querySelector("#viewSheet:not([hidden]),.river-underwater:not([hidden]),body.playing-yarn")'),false,
      'the map should only move the camera');
    await stageTap();
  };
  if(phase==='decorate'){
    await wait('document.querySelector("#qpetSpotlight .lesson-next")');
    await checkTitle();
    await shot('estate-lesson');
    await click('#qpetSpotlight .lesson-all');
    await wait('!document.querySelector("#qpetSpotlight")');
  }
  await checkTitle();
  assert.equal(await js("qpet.world('garden',{serial:0,value:{op:'harvest',slot:0}})"),false);
  await shot('living');
  if(phase==='decorate'){
    const wide=win.getBounds();
    assert.ok(wide.width>original.width&&wide.height>original.height);
    const language=await js(`(() => {
      const local=window.qpetI18n, initial=local.lang;
      const texts=Object.keys(window.QPetLocale.names).map(lang=>{
        local.apply(lang);
        return ['worldMinimize','worldClose'].map(id=>document.getElementById(id).title);
      });
      local.apply(initial);
      return texts;
    })()`);
    assert.equal(language.length,6);
    assert.deepEqual(language[0],['最小化','关闭小小世界，回到桌面']);
    assert.deepEqual(language.map(row=>row[0]),['最小化','Minimize','最小化','최소화','Minimizar','Réduire']);
    assert.equal(new Set(language.map(row=>row[1])).size,6);
    const area=require('electron').screen.getDisplayMatching(wide).workArea;
    const matches=expected=>Object.keys(expected).every(k=>Math.abs(win.getBounds()[k]-expected[k])<=2);
    assert.ok(wide.width<=942&&wide.height<=662);
    assert.ok(!win.isMaximized()&&!win.isFullScreen());
    assert.equal(await js("qpet.world('size',{serial:"+world.serial+"})"),false);
    // Include desktop DIP coordinates. Electron otherwise reports screenX=0
    // for all synthetic mouse events, even if the client X changes.
    const titlePoint=x=>({x,y:17,globalX:wide.x+x,globalY:wide.y+17});
    const down=Math.floor(wide.width*.38);
    wc.sendInputEvent({type:'mouseDown',button:'left',clickCount:1,modifiers:['leftButtonDown'],...titlePoint(down)});
    await frame();
    wc.sendInputEvent({type:'mouseMove',modifiers:['leftButtonDown'],...titlePoint(down+27)});
    await frame();
    wc.sendInputEvent({type:'mouseUp',button:'left',clickCount:1,...titlePoint(down)});
    const rightEdge=area.x+area.width-wide.width;
    await nativeReady(()=>matches({...wide,x:Math.min(wide.x+27,rightEdge)}),'title bar drag stays in the work area');
    await js("qpet.world('move',{x:"+(area.x+area.width-1)+",y:"+(area.y+area.height-1)+",at:0,offset:4,serial:"+world.serial+"})");
    await nativeReady(()=>matches({...wide,x:rightEdge,y:area.y+area.height-wide.height}),'window stays completely on screen');
    win.setBounds(wide);
    await frame();
    const mid=titlePoint(Math.round(wide.width/2));
    for(const clickCount of [1,2])for(const type of ['mouseDown','mouseUp'])
      wc.sendInputEvent({type,button:'left',clickCount,...mid});
    await frame();
    assert.ok(matches(wide)&&!win.isMaximized(),'no double-click maximize in the compact world');
    await click('#worldMinimize');
    await nativeReady(()=>win.isMinimized(),'native minimize');
    win.restore();
    await nativeReady(()=>!win.isMinimized()&&win.isVisible(),'restore from the taskbar');
    assert.equal((await snap()).serial,world.serial,'minimizing must not leave the world');
    assert.equal(await js('document.querySelectorAll("#worldTitlebar").length'),1);
    await frame();
    const orbit=await js(`(()=>{
      const el=document.querySelector('#stage');
      function fire(type,x,y){el.dispatchEvent(new PointerEvent(type,{pointerId:2,pointerType:'mouse',button:0,
        buttons:type==='pointerup'?0:1,clientX:x,clientY:y,bubbles:true,cancelable:true}))}
      fire('pointerdown',116,200);
      const active=el.classList.contains('orbiting');
      fire('pointermove',206,214);fire('pointerup',206,214);
      const wheel=new WheelEvent('wheel',{deltaY:110,bubbles:true,cancelable:true});
      el.dispatchEvent(wheel);return active&&wheel.defaultPrevented&&!el.classList.contains('orbiting');
    })()`);
    assert.equal(orbit,true);
    await click('#viewModes');await click('#flyPlane');
    await wait('document.querySelector("#travelView:not([hidden])")');
    await checkTitle();
    await shot('flight');await click('#leaveView');
    await wait('document.querySelector("#travelView[hidden]")');
    await click('#cameraMode');await click('#cameraPostcard');
    await checkTitle();await shot('postcard');
    await click('#cameraPostcard');await shot('rooftop');
    await click('#cameraExit');await map();await shot('overview');
    await click('#atlasToggle');
    assert.ok(await js('document.querySelector("#atlasPins").hidden&&document.querySelector("#atlasToggle[aria-pressed=false]")!==null'));
    await click('#atlasToggle');
    assert.ok(await js('!document.querySelector("#atlasPins").hidden&&document.querySelector("#atlasToggle[aria-pressed=true]")!==null'));
    await visit(layout.items.find(f=>f.type==='clock'));
    await wait('/^[0-9]{2}:[0-9]{2}$/.test(document.querySelector("#worldTip:not([hidden])")?.textContent)');
    await shot('clock');
    await visit(layout.items.find(f=>f.type==='aquarium'));
    await wait('document.querySelector(".river-underwater .tank-record")?.textContent.includes("鱼缸里还没有鱼")');
    assert.ok(await js('document.querySelector(".river-underwater .tank-index").disabled&&document.querySelector(".tank-record button").textContent.includes("去钓鱼")'));
    await shot('aquarium');
    await click('.river-underwater .river-exit');
    await wait('!document.body.classList.contains("river-time")');
    await leaveMap();
    await click('#roomMenu');
    await wait('document.querySelector("#radialMenu [data-func=nook]")');
    await click('#radialMenu [data-func=nook]');
    await wait('document.querySelector("[data-choose=world]")?.textContent==="回到桌面"');
    await click('[data-choose=close]');
    await frame();
    await click('#furnish');
    await click('#openBlueprint');
    await wait('document.querySelector(".drawer.building #buildTools:not([hidden]) [data-pencil=wall][aria-pressed=true]")');
    for(const pencil of ['door','window','brush','stairs']){
      await click('#buildTools [data-pencil='+pencil+']');
      assert.equal(await js('document.querySelector("#buildTools [data-pencil][aria-pressed=true]").dataset.pencil'),pencil);
    }
    await click('#testPlan');
    await wait('document.querySelector("#testPlan[aria-pressed=true]")&&document.querySelector("#planStatus:not(.problem)")?.textContent.includes("走通")');
    await checkTitle();await shot('blueprint');
    await click('#planBack');
    await wait('document.querySelector("#buildTools").hidden&&!document.querySelector(".drawer.building")');
    assert.deepEqual((await snap()).data.habitat.items,layout.items,'previewing the plan leaves installed furniture intact');
    await click('[data-cat="6"]');await click('[data-walls="2"]');
    await checkTitle();await shot('edit');
    if(process.env.QPET_ROOM_SCREENSHOTS){
      win.setSize(640,460);await frame();
      await checkTitle();await shot('small-edit');
      win.setBounds(wide);
      await frame();
    }
    await click('#studioSave');
    await wait('document.querySelector("#studio").hidden');
    assert.equal((await snap()).data.habitat.walls,2);
    await click('#seedBox');
    await wait('document.querySelector("#gardenBook").open');
    await checkTitle();
    if(process.env.QPET_ROOM_SCREENSHOTS){
      win.setSize(640,460);await frame();
      await checkTitle();await shot('small-garden');
      win.setBounds(wide);
      await frame();
    }
    await click('#worldMinimize');
    await nativeReady(()=>win.isMinimized(),'minimize while a notebook is open');
    win.restore();
    await nativeReady(()=>!win.isMinimized()&&win.isVisible(),'restore notebook');
    assert.ok(await js('document.querySelector("#gardenBook").open'));
    await checkTitle();
    await shot('garden');
    await click('[data-plot="0"][data-op="harvest"]');
    await click('[data-op="plant"][data-id="carrot"]');
    await click('[data-plot="0"][data-op="plant"]');
    await click('[data-plot="0"][data-op="water"]');
    await wait('!document.querySelector("#gardenBook").hasAttribute("aria-busy")');
    await click('.gf [data-garden-tab="kitchen"]');
    await click('[data-recipe="pumpkinMeal"]');
    await click('[data-op="craft"]');
    await wait('!document.querySelector("#gardenBook").hasAttribute("aria-busy")');
    await click('[data-garden-tab="bag"]');
    await click('[data-recipe="pumpkinMeal"]');
    if(process.env.QPET_ROOM_SCREENSHOTS)await sleep(1100);
    await shot('meal');
    await click('[data-op="serve"]');
    await wait('!document.querySelector("#gardenBook").open');
    const result=await snap();
    assert.equal(result.data.garden.stock.pumpkin,2);
    assert.equal(result.data.garden.stock.pumpkinMeal,0);
    assert.ok(await js('qpet.getState().then(s=>s.stats.fullness>55)'));
  }else{
    assert.equal(world.data.habitat.walls,2);
    assert.equal(world.data.garden.stock.pumpkin,2);
    assert.equal(world.data.garden.homes.cat.plots[0].id,'carrot');
    assert.equal(await js("!!document.querySelector('#watchWorld,#roomWalk,#roomYarn,#visitList,#visitUse,#goArea')"),false);
    await click('#viewModes');await click('#autoFilm');
    await wait('document.querySelector("#viewSheet").hidden');
    await wait('document.querySelector("#room.quiet-controls")&&getComputedStyle(document.querySelector(".room-actions")).visibility==="hidden"');
    assert.equal(await js('getComputedStyle(document.querySelector("#viewModes")).pointerEvents'),'none');
    assert.equal(await js('getComputedStyle(document.querySelector("#toolVisual")).opacity'),'0');
    await checkTitle();await shot('movie');
    await stageTap(.27,.58);
    await wait('!document.querySelector("#room.quiet-controls")&&getComputedStyle(document.querySelector(".room-actions")).visibility==="visible"');
    await click('#viewModes');
    await wait('document.querySelector("#autoFilm[aria-pressed=true]")');
    await click('#everyday');await click('#viewModes');
    await wait('document.querySelector("#autoFilm[aria-pressed=false]")');
    await click('#viewSheet header button');
    assert.ok(await js("!document.querySelector('#placeSheet,#roomCalendar,#zoneTiles')"));
    await click('#worldBag');
    await wait('document.querySelector("#gardenBook[open][data-page=bag]")');
    await shot('inventory');await click('#gardenClose');
    const basket=layout.items.find(f=>f.type==='basket'&&!f.deck&&f.z<3.6);
    assert.ok(basket&&!layout.items.some(f=>f.type==='wool'),'starter rooms keep loose yarn in the basket');
    const toyArgs={serial:world.serial,start:true,mode:'yarn',id:basket.id};
    for(const args of [{...toyArgs,mode:'stroll'},{...toyArgs,id:layout.items.find(f=>f.type==='sofa').id},
      {...toyArgs,id:99999}])assert.equal(await js("qpet.world('toy',"+JSON.stringify(args)+")"),false);
    await visit(basket);
    await wait('document.querySelector("#viewSheet:not([hidden]) #choose-wool")');
    assert.deepEqual(await js('Array.from(document.querySelectorAll("#viewOptions .pick-toy"),b=>b.id)'),
      ['choose-fetchBird','choose-fetchDisc','choose-fetchBall','choose-ball','choose-wool']);
    assert.equal(await js('document.body.classList.contains("playing-yarn")'),false);
    await shot('basket');
    // Even a high random draw must not cancel an explicit invitation.
    await js(`(()=>{const original=Math.random;
      try{Math.random=()=>.999;document.querySelector('#choose-wool').click();}
      finally{Math.random=original;}
    })()`);
    await wait('!document.getElementById("waypoint").hidden');
    await wait('document.body.classList.contains("playing-yarn")');
    await frame();await sleep(420);
    assert.equal(await js('document.body.classList.contains("playing-yarn")'),true,'the game remains active after the desktop pose arrives');
    assert.equal(await js('getComputedStyle(document.getElementById("toolFx")).display'),'none');
    assert.deepEqual((await snap()).data.habitat.items,layout.items,'borrowing yarn does not install a loose toy');
    await checkTitle();await shot('together-wool');
    const point=await js('({x:Math.floor(innerWidth/2),y:Math.floor(innerHeight*.61)})');
    for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,button:'left',clickCount:1,...point});
    await wait('/1/.test(document.querySelector("#yarnHits").textContent)');
    await click('#yarnStop');
    await wait('!document.body.classList.contains("playing-yarn")');
    await frame();
    const saved=(await snap()).data.habitat;
    assert.deepEqual(saved.items,layout.items,'the toy was returned without altering any furniture');
    assert.ok(saved.likes.siamese?.basket>=1);
    assert.ok(await js('qpet.getState().then(s=>s.life.lastCare.play>0)'));
    // Tap the rug in front of the basket twice. A repeat should keep the
    // same request alive until the cat actually reaches the chosen place.
    await sleep(950);
    await shot('call-floor');
    await js('window.__roomRandom=Math.random;Math.random=()=>.999;true');
    try{
      await stageTap(.54,.76);
      await stageTap(.54,.76);
    }finally{await js('Math.random=window.__roomRandom;delete window.__roomRandom');}
    await wait('!document.getElementById("waypoint").hidden&&/来啦|在这里/.test(document.getElementById("waypoint").textContent)');
    const until=Date.now()+18000;
    let position;
    do{
      position=(await snap()).data.habitat.positions?.siamese;
      if(position?.reason==='arrive'&&!position.goal&&!position.perch)break;
      await sleep(90);
    }while(Date.now()<until);
    assert.equal(position?.reason,'arrive','the floor call really reached its goal');
    assert.ok(!position.goal&&!position.perch);
    assert.equal(await js('document.body.classList.contains("playing-yarn")'),false);
    await shot('answered-call');
    await leaveMap();
  }
  await click('#worldMode');
  await wait('!document.body.classList.contains("pc-world")');
  await frame();await sleep(530);
  assert.equal(await js('document.querySelector("#room").hidden'),true);
  assert.equal(await js('!!document.querySelector("#worldTitlebar")'),false);
  assert.equal(win.isAlwaysOnTop(),originalTop,'restore original topmost flag');
  assert.equal(win.isResizable(),false);
  for(const k in original)assert.ok(Math.abs(win.getBounds()[k]-original[k])<=2,JSON.stringify({original,now:win.getBounds()}));
  assert.equal(await js("qpet.world('open')"),true);
  await wait('document.body.classList.contains("pc-world")&&!document.querySelector("#room").hidden');
  await frame();
  const again=await snap();
  assert.ok(again.serial>world.serial);
  assert.equal(again.data.habitat.walls,2);
  assert.equal(await js("qpet.world('garden',{serial:"+world.serial+",value:{op:'harvest',slot:1}})"),false);
  assert.equal(await js('document.querySelectorAll("#room").length'),1);
  assert.equal(win.id,id);assert.equal(wc.getProcessId(),originalFrame);
  if(phase==='reopen'){
    // Foreign IPC from an old companion and an unsaved edit must not
    // change the room when another member of this family comes home.
    await click('#furnish');
    await click('[data-cat="6"]');await click('[data-walls="5"]');
    await click('#studioCancel');
    assert.equal((await snap()).data.habitat.walls,2);
    await click('#findPet');
    await frame();
    assert.ok(await js("qpet.adoptSlot({slot:1,breed:'golden',name:'松饼',confirmed:true})"));
    await wait('document.querySelector("#roomProfile b").innerText==="松饼"');
    assert.equal(await js("qpet.world('layout',{serial:"+again.serial+",value:QPetHabitat.fresh()})"),false);
    assert.equal((await snap()).data.habitat.walls,2);
    await wait('!document.body.classList.contains("handoff")');
    await wait('!!document.body.dataset.parcel||!document.querySelector("#firstSteps").hidden');
    if(await js('!!document.body.dataset.parcel')){
      await shot('new-family');
      assert.ok(await js('document.querySelector("#skipParcel").getBoundingClientRect().top>document.querySelector("#worldTitlebar").getBoundingClientRect().bottom'));
      await click('#skipParcel');
    }
    await wait('document.querySelector("#firstSteps b")?.textContent.includes("松饼")');
    await shot('introduction');
    await click('#firstSteps [data-next]');
    await click('#firstSteps [data-next]');
    await wait('document.querySelector("#firstSteps").hidden');
    const newHome=await snap();
    assert.equal(newHome.data.habitat.kind,'dog');
    if(newHome.data.habitat.moveIn){
      await wait('document.querySelector("#moveIn[open][data-phase=choose]")');
      await click('#tourHome');
      await click('#moveIn[open] #moveInConfirm');
      await wait('!document.querySelector("#moveIn[open]")');
    }
    await frame();
    await shot('after-introduction');
    await click('#quickSwitch');
    await wait('document.querySelector("#visitCards .visit-tabs [data-op=mine][aria-pressed=true]")');
    assert.ok(await js('!!document.querySelector("#visitCards [data-guest=golden] [data-op=switch][data-breed=golden][hidden]:disabled")'));
    await shot('roster');
    await click('#visitCards [data-guest=siamese] [data-op=switch][data-breed=siamese]:enabled');
    await wait('document.querySelector("#roomProfile b").innerText==="小贝"&&document.querySelector("#visitCards").hidden');
    assert.equal((await snap()).data.habitat.kind,'cat');
    assert.equal((await snap()).data.habitat.walls,2);
    assert.equal((await snap()).data.garden.stock.pumpkin,2);
    await js("qpet.saveConfig({alwaysOnTop:false})");
    await wait('!document.body.classList.contains("handoff")');
    await click('#seedBox');
    await wait('document.querySelector("#gardenBook").open');
    await checkTitle();
  }
  await click('#worldClose');
  await wait('!document.body.classList.contains("pc-world")');
  assert.equal(await js('!!document.querySelector("#worldTitlebar")'),false);
  assert.equal(await js("qpet.world('size')"),false);
  assert.equal(await js('!!document.querySelector("dialog[open]")'),false);
  for(const k in original)assert.ok(Math.abs(win.getBounds()[k]-original[k])<=2,'restored '+k);
  if(phase==='reopen')assert.equal(win.isAlwaysOnTop(),false);
  await shot('back');
  assert.equal(await js('document.querySelector("#err").textContent'),'');
  assert.deepEqual(errors,[]);
}
if(!process.versions.electron)launch();
else{
  const {app,powerMonitor}=require('electron');
  assert.ok(root&&['decorate','reopen'].includes(phase));
  for(const key of ['home','userData','appData','sessionData']){
    const dir=path.join(root,key);fs.mkdirSync(dir,{recursive:true});app.setPath(key,dir);
  }
  os.homedir=()=>path.join(root,'home');
  Object.defineProperties(powerMonitor,{getSystemIdleState:{value:()=>'active'},getSystemIdleTime:{value:()=>1}});
  app.once('browser-window-created',(_,win)=>{
    const errors=[];
    win.webContents.setAudioMuted(true);
    win.webContents.on('console-message',(_,level,msg,line,url)=>{
      if(level===3){errors.push(msg+' '+line+' '+url);console.error(msg,line,url);}
    });
    win.webContents.once('did-finish-load',async()=>{
      try{
        await check(win,errors);
        fs.writeFileSync(path.join(root,phase+'.ok'),'ok');app.quit();
      }catch(err){console.error(err);app.exit(1);}
    });
  });
  require('../main/main');
}
