// A touch host owns one browser view. Settings is a same-origin sheet, not
// another pet session. Native code only handles persistence and OS surfaces.
(function () {
  'use strict';
  const $ = sel => document.querySelector(sel);
  if (window.parent !== window) {
    const api = window.parent.qpet;
    // A same-origin sheet has its own CSS root and no display cutout of
    // its own. Copy the current edges before first layout, even on reload.
    window.parent.QPetSurface?.fitControls?.(document);
    // Drop listeners when the sheet closes so a destroyed document cannot
    // continue receiving ticks from the live companion.
    const off = [];
    // The keyboard changes the WebView's height before or after insets
    // arrive. Keep the focused control inside the notebook's scrollport
    // without moving the outer pet camera or scrolling on every keystroke.
    let fitFrame;
    function revealField() {
      cancelAnimationFrame(fitFrame);
      fitFrame=requestAnimationFrame(()=>{
        const field=document.activeElement;
        if(!field?.matches('textarea,input:not([type=checkbox]):not([type=range]):not([type=radio])'))return;
        const main=field.closest('.wrap > main');
        if(!main||!main.clientHeight)return;
        const r=field.getBoundingClientRect(),box=main.getBoundingClientRect();
        if(r.top<box.top+5||r.bottom>box.bottom-5){
          const pad=Math.max(0,(main.clientHeight-r.height)/2);
          main.scrollTop+=r.top-box.top-pad;
        }
      });
    }
    window.addEventListener('resize',revealField);
    document.addEventListener('focusin',revealField);
    const insetChange=new MutationObserver(revealField);
    insetChange.observe(document.documentElement,{attributes:true,attributeFilter:['data-ime']});
    off.push(()=>{
      insetChange.disconnect();
      window.removeEventListener('resize',revealField);
      document.removeEventListener('focusin',revealField);
      cancelAnimationFrame(fitFrame);
    });
    window.qpet = { ...api };
    for (const name of ['onConfig','onState','onProgress','onUpdate','onOpenUpdate','onReleaseNotice','onLlm','onPresence'])
      window.qpet[name] = cb => off.push(api[name](cb));
    window.detachPetSheet = () => { for (const fn of off.splice(0)) fn(); };
    window.addEventListener('pagehide',window.detachPetSheet,{once:true});
    return;
  }
  const native = window.QPetHost;
  if (!native) throw Error('此页面需要通过 QPet 移动应用打开。');
  let surface = JSON.parse(native.environment());
  // Only use the fallback after the native host has identified this surface.
  // A floating window must never show an opaque loading card on the desktop.
  if(document.body.classList.contains('index')){
    document.body.classList.toggle('floating',!!surface.floating);
    document.body.classList.add('surface-known');
    setTimeout(()=>{
      if(document.getElementById('tinyFootsteps'))document.body.classList.add('loading-paws');
    },1800);
  }
  const sides=['top','right','bottom','left'];
  function fitControls(doc) {
    const style=doc?.documentElement?.style;
    if (!style) return;
    const density=window.devicePixelRatio||1;
    sides.forEach((side,i)=>{
      const key='--safe-'+side;
      const pixels=surface.floating?0:surface.controlsInsets?.[i];
      if (Number.isFinite(pixels)) style.setProperty(key,Math.ceil(Math.max(pixels,0)/density)+'px');
      else style.removeProperty(key);
    });
    if(doc!==document){
      doc.documentElement.toggleAttribute?.('data-ime',!!surface.keyboardVisible&&!surface.floating);
      return;
    }
    // The two tap groups can straddle a punch hole. Reserve three 44px
    // buttons with 5px gaps on each side. A wider or off-centre notch
    // falls back to the fully safe row, as do older hosts.
    const row=surface.controlsRow;
    let split=false;
    if(!surface.floating && Array.isArray(row) && row.length===5 && row.every(Number.isFinite)){
      let [top,left,right,start,end]=row.map(px=>Math.max(0,px/density));
      if(end>start){
        const roomLeft=start-Math.max(left,10),roomRight=innerWidth-end-Math.max(right,10);
        const clearance=Math.min(roomLeft,roomRight);
        if(clearance<148)top=Math.max(top,(surface.controlsInsets?.[0]||0)/density);
        else if(clearance<282)split=true;
      }
      [top,left,right].forEach((px,i)=>style.setProperty('--tap-'+['top','left','right'][i],Math.ceil(px)+'px'));
    }else{
      for(const side of ['top','left','right'])style.removeProperty('--tap-'+side);
    }
    doc.documentElement.toggleAttribute?.('data-camera-gap',split);
  }
  fitControls(document);
  const platform = window.QPetPlatform;
  const caps = () => ({...platform.capabilities(surface.platform,surface.tablet),
    remoteChat:surface.platform==='android'&&typeof native.modelRequest==='function',
    tilt:!!surface.tilt && typeof native.trackGravity==='function'});
  let playing=false, incoming=null, sealed=null;
  let wantsParallax=false, sensorOwner='';
  const versionTap=platform.unlockClicks();
  let lab=false;
  let guestVisit=null, visitSequence=0, parked=null, changingHome=false;
  let dwelling;
  let companionMode='', sheet = null, chatOpen = false, pending = null, lastSave = '';
  function fitSurface(){
    fitControls(document);
    if(sheet)fitControls(sheet.contentDocument);
  }
  window.addEventListener('resize',fitSurface);
  // Android can move the live WebView to the overlay without requestFloat().
  // Keep the room's form drafts, but never let a parked sheet own the overlay.
  const settingsVisible = () => !!sheet && !sheet.hidden;
  const listeners = new Map();
  const listen = key => cb => {
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key).add(cb);
    return () => listeners.get(key).delete(cb);
  };
  const send = (key, value) => {
    if (key === 'config') {
      value = config();
      setRefresh();
      syncGravity();
    }
    if(key==='reset'&&parked&&value?.changed)value={...value,changed:false,reset:true};
    if (key === 'ui' && value?.type === 'break' && surface.docked) native.notice();
    for (const cb of listeners.get(key) || []) cb(value);
  };
  const clone = data => JSON.parse(JSON.stringify(data));
  const config = () => ({
    ...clone(session.config), capabilities:caps(), platform:surface.platform,
    tool:session.config.tool==='pom'?'hand':session.config.tool,
    signals:!!surface.signals, floating:!!surface.floating, keepFloating:!!surface.keepFloating, floatLarge:!!surface.large, docked:surface.docked||null,
    overlayGranted:!!surface.overlayGranted, signalsEnabled:!!(surface.signalsEnabled??surface.signals),
    signalsConnected:!!(surface.signalsConnected??surface.signals),
    // During screen-on the Activity may resume before the keyguard goes away.
    // Keep audio and the render loop asleep throughout that gap.
    paused:!!(surface.paused||surface.locked),conserve:!!surface.conserve,settingsOpen:settingsVisible(),
    audioInterrupted:!!surface.audioInterrupted,
    refreshRate:surface.refreshRate||60,thermal:surface.thermal||0,
    clickThrough:false,shortcuts:false,keys:[],debug:{enabled:false,admin:!!parked,unlocked:session.config.debugUnlocked},...clone(link?.config||{llm:{enabled:false}}),weatherStatus:weatherStatus,
    petSize:'medium',bedding:session.config.bedding,version:surface.version
  });
  const core = window.QPetCore;
  // Older saves may have the desktop yarn cursor armed. Keep the save
  // portable, but the touch version plays with the actual ball in the room.
  const touchTools=()=>core.toolsForBreed(session.state.pet.breed).filter(t=>t.id!=='pom');
  const climate = window.QPetClimate;
  let requestId=0, weatherStatus=null, version=0, fetching, lastWeather=0;
  const callbacks = new Map();
  function askHost(key,op) {
    if (!native[key] || surface.paused || (surface.floating&&key!=='modelRequest') || !session.state) return Promise.resolve(null);
    const id=++requestId;
    return new Promise(resolve=>{
      const timer=setTimeout(()=>{callbacks.delete(id);resolve(null);},key==='update'?125000:key==='authorizeRouter'?252000:45000);
      callbacks.set(id,raw=>{
        clearTimeout(timer);
        callbacks.delete(id);
        try{ resolve(raw?JSON.parse(raw):null); }catch{resolve(null);}
      });
      if(['update','enterAdmin','adminData','modelRequest','careNotices','authorizeRouter','exportPhoto','providerPage'].includes(key))native[key](id,op);
      else native[key](id);
    });
  }
  async function fetchWeather() {
    const w=session.config.weather;
    if (!w.enabled) return null;
    const ticket=version;
    let data=null,source='手动',error='';
    lastWeather=Date.now();
    try {
      if (w.mode==='manual') data=climate.normalizeData({...w.manual,manual:true});
      else {
        source='Open-Meteo';
        if (!w.openMeteo.city && (w.openMeteo.lat==null || w.openMeteo.lon==null))
          throw Error('请先填写城市或获取大致位置');
        const response=await askHost('queryWeather');
        if (!response) throw Error('暂时无法获取天气，请检查城市或网络');
        data=climate.forecast(response);
      }
    } catch(e){error=e.message;}
    if(ticket!==version)return null;
    weatherStatus={source,error,data,hasData:!!data,line:data?climate.conditionSentence(data):'',fetchedAt:Date.now()};
    session.updateWeather(data);
    send('config');
    return weatherStatus;
  }
  function refreshWeather(){
    if (!fetching) {
      const job=fetchWeather();
      fetching=job;
      job.finally(()=>{if(fetching===job)fetching=null;});
    }
    return fetching;
  }
  // If a newer build added a pet or changed the slot ledger, keep the
  // existing home intact. Do not let a partial read become a new adoption.
  function loadRoom() {
    const data=JSON.parse(native.load()||'null');
    if(data) {
      const checkPet=(s,id)=>(s?.version??1)<=2 && s?.pet?.breed===id && core.BREEDS.some(b=>b.id===id);
      const active=data.state?.pet?.breed;
      if(data.version!==1 || !checkPet(data.state,active) || Array.isArray(data.companions) ||
        (data.companions!=null && typeof data.companions!=='object') ||
        Object.entries(data.companions||{}).some(([id,entry])=>id===active || !checkPet(entry?.petState,id)))
        throw Error('unsupported home');
    }
    return new window.QPetLocal.LocalSession({data,
      write(data,commit) {
        const encoded=JSON.stringify(data);
        if (encoded!==lastSave) {
          try{
            if ((commit && native.commitHome ? native.commitHome(encoded) : native.store(encoded))===false)return false;
          }catch{return false;}
          lastSave=encoded;
        }
      },
      publish:send
    });
  }
  let session,link=null;
  // Only one in-app activity can use motion at a time. Releasing the listener
  // also discards the previous grip's neutral angle before the next scene.
  function syncGravity() {
    const prefs=session.config.experience;
    const visible=session.state && surface.tilt && typeof native.trackGravity==='function' &&
      !document.hidden && !surface.paused && !surface.locked && !surface.floating &&
      !surface.docked && surface.focused!==false && !settingsVisible();
    let next='';
    if (visible && playing && prefs.tilt) next='toy';
    if (visible && !playing && wantsParallax && !session.config.littleWorld &&
        prefs.nestParallax && !surface.conserve && (surface.thermal||0)<3 && prefs.quality!=='battery') next='nest';
    if (next===sensorOwner) return;
    const previous=sensorOwner;
    sensorOwner=next;
    if (previous) native.trackGravity(false);
    if (next) native.trackGravity(true);
    if (previous==='nest') send('parallax',{x:0,y:0,reset:true});
    if (previous==='toy') send('gravity',{x:0,y:0});
  }
  let highRefresh;
  function setRefresh(){
    if(surface.floating||surface.paused||!native.highRefresh){highRefresh=undefined;return;}
    const prefs=session.config.experience;
    const high=!surface.locked&&!settingsVisible()&&
      (session.config.littleWorld?prefs.worldQuality:prefs.quality)==='ultra';
    if(high!==highRefresh){
      highRefresh=high;
      native.highRefresh(high);
    }
  }
  try {
    session=loadRoom();
    // Cold entry opens the nook. Surface changes (home, overlay, rotation)
    // reuse the live session and its current world, layout and pet positions.
    if (session.state) session.config.littleWorld=false;
    const prefs=session.config.experience;
    if(prefs.followSystem)prefs.language=platform.systemLanguage(surface.locales?.split(','));
    const w=session.config.weather;
    if(w.enabled&&!w.openMeteo.city&&w.openMeteo.lat==null)w.enabled=false;
  }
  catch {
    const message=['已保留原存档','小窝暂时无法读取。请先解锁设备或更新应用，原有数据不会被覆盖。']
      .map(text=>window.qpetI18n?.t(text)||text).join('\n');
    document.body.classList.add('home-locked');
    window.qpet={bootstrap:()=>Promise.reject(message)};
    // A late host callback can still arrive while the error page is visible.
    const ignore=()=>{};
    window.QPetSurface={back:()=>native.background(),set:ignore,tilt:ignore,error:ignore,
      result:ignore,progress:ignore,importReady:ignore};
    return;
  }
  setRefresh();
  if(session.state&&caps().remoteChat){
    link=new window.QPetModel.Link({language:()=>session.config.experience.language,config:JSON.parse(native.modelConfig()),send,
      request:payload=>askHost('modelRequest',JSON.stringify(payload))});
    session.model=link;
  }
  async function testHome(op,password) {
    const denied={ok:false,reason:'denied'},failure={ok:false,reason:'storage'};
    if(!settingsVisible()||!session.config.debugUnlocked||changingHome||!native.enterAdmin||
       (op==='enter'?!!parked:!parked))return denied;
    if(op!=='enter'&&op!=='leave'&&op!=='reset'){
      if(!['arm-clear','arm-reset','cancel','clear'].includes(op))return denied;
      return (await askHost('adminData',op))?.ok?{ok:true}:denied;
    }
    changingHome=true;
    let authenticated=false;
    const panel=sheet;
    try {
      if(op==='enter') {
        const answer=await askHost('enterAdmin',password);
        if(answer?.result!=='ok')return {ok:false,reason:answer?.result||'denied'};
        authenticated=true;
        if(sheet!==panel||surface.paused||surface.floating)return denied;
        if(!session.persist(true))return failure;
        const saved=JSON.parse(native.loadAdmin());
        const data=window.QPetTestHome.prepare(saved,session.state.pet.breed);
        data.config={...(saved?.config || session.config),debugUnlocked:true,hintGestureSeen:true};
        const test=new window.QPetLocal.LocalSession({
          data,write:(data,commit)=>native.storeAdmin(JSON.stringify(data),commit),publish:send
        });
        if(!test.persist(true))return failure;
        session.invalidateMind();
        parked={session,at:Date.now()};
        session=test;
      } else {
        if(op==='reset'){
          if(!(await askHost('adminData',op))?.ok)return failure;
        }else if(!session.persist(true))return failure;
        session.invalidateMind();
        native.leaveAdmin();
        session=parked.session;
        core.resumeCare(session.state,parked.at);
        session.activate(session.state);
        parked=null;
      }
      session.model=link;
      version++;
      playing=false;
      guestVisit=null;
      companionMode='';
      send('config');
      send('reset',clone({state:session.state,keeper:session.progress(),tools:touchTools(),
        changed:false,reset:true}));
      send('state',clone(session.state));
      return {ok:true};
    } catch { return failure; }
    finally {
      if(authenticated&&!parked)native.leaveAdmin();
      changingHome=false;
    }
  }
  // Android overlays have no access to touches in other apps. Give a reader
  // a grace period from the last real interaction with our own surface.
  const contacts=new Set();
  let lastContact=Date.now(),lastMovement=0;
  const welcoming=()=>!!session.state?.arrival||!!document.body?.dataset?.parcel||
    !!document.querySelector('#firstSteps:not([hidden])');
  const presence=()=>({away:session.presence.away,surprisesReady:!welcoming()&&session.presence.surprisesReady});
  function attention(){
    const now=Date.now();
    return {
      visible:!surface.paused&&!document.hidden,locked:!!surface.locked,docked:!!surface.docked,floating:!!surface.floating,
      homeOpen:!parked&&!changingHome&&!guestVisit&&surface.focused!==false,
      idleSec:Math.max(0,(now-lastContact)/1000),
      typing:chatOpen,engaged:contacts.size>0||settingsVisible()||playing,
      moving:contacts.size>0||now-lastMovement<300,
      busy:!!(session.state?.arrival||document.body?.dataset?.parcel||dwelling?.busy||contacts.size||companionMode||settingsVisible()||chatOpen||playing||(!surface.floating&&surface.focused===false)||
        $('.radial:not(.hidden),.hud:not(.hidden),dialog[open],#firstSteps:not([hidden]),#stage.orbiting,#holdRing:not(.hidden)'))
    };
  }
  function contact(){
    lastContact=Date.now();
    session.updatePresence(attention());
  }
  function pauseContacts(){
    contacts.clear();
    session.updatePresence(attention());
  }
  let layoutFrame=0;
  function syncLayout() {
    if (layoutFrame || surface.paused || surface.docked) return;
    layoutFrame=requestAnimationFrame(()=>{
      layoutFrame=0;
      if (surface.paused || surface.docked || !innerWidth || !innerHeight) return;
      if (scrollX || scrollY) scrollTo(0,0);
      window.dispatchEvent(new Event('resize'));
    });
  }
  // Android may reparent the same WebView before Chromium has resized its
  // drawing buffer. Never acknowledge a stale room frame, even on a slow GPU.
  let requestedFrame=null;
  function requestFrame(id,floating,width,height){
    if(!native.surfaceFrame||!Number.isSafeInteger(id)||width<=0||height<=0)return;
    requestedFrame={id,floating,width,height};
    if(surface.docked){
      // Edge tabs use DOM only and intentionally suspend the Three.js loop.
      requestAnimationFrame(()=>{if(surface.docked)surfaceFrame(true);});
    }else syncLayout();
  }
  function surfaceFrame(floating,canvas,ratio){
    const target=requestedFrame;
    if(!target||surface.paused||surface.locked||document.hidden||target.floating!==floating||
      floating!==!!surface.floating||document.body.classList.contains('floating')!==floating||
      (floating&&settingsVisible())||!!surface.docked!==document.body.classList.contains('docked'))return;
    // Allow CSS pixel rounding and non-integer display densities. Insets and
    // keyboard changes issue another request with the new physical size.
    const px=devicePixelRatio||1;
    if(Math.abs(innerWidth*px-target.width)>Math.max(6,px*2)||
       Math.abs(innerHeight*px-target.height)>Math.max(6,px*2))return;
    if(!surface.docked && !settingsVisible() && (!canvas||!(ratio>0)||
      Math.abs(canvas.width/ratio-innerWidth)>2||Math.abs(canvas.height/ratio-innerHeight)>2))return;
    requestedFrame=null;
    native.surfaceFrame(target.id,target.width,target.height);
  }
  function showSurface(data) {
    const switched=surface.floating!==data.floating;
    const changed=switched || surface.large!==data.large ||
      surface.docked!==data.docked || surface.paused!==data.paused || surface.locked!==data.locked ||
      surface.focused!==data.focused;
    const previous=surface;
    surface=data;
    if(switched || previous.keyboardVisible!==data.keyboardVisible ||
      sides.some((_,i)=>previous.controlsInsets?.[i]!==data.controlsInsets?.[i]) ||
      String(previous.controlsRow)!==String(data.controlsRow))fitSurface();
    if(window.intro&&(!session.state||document.body.classList.contains('welcome')))
      window.dispatchEvent(new Event('qpet-audio-surface'));
    const languageChange=data.locales!==previous.locales&&session.config.experience.followSystem;
    if(languageChange)session.config.experience.language=platform.systemLanguage(data.locales?.split(','));
    document.body.classList.toggle('floating',!!surface.floating);
    document.body.classList.toggle('edge-ready',!!(surface.floating && surface.atEdge && session.config.experience.snap));
    if (!session.state) return;
    // Edge hover only changes the CSS cue. Native drag events can arrive
    // much faster than a redraw and should never clone the save or run AI.
    if(previous!==data&&!changed&&!languageChange&&surface.keepFloating===previous.keepFloating&&
      surface.audioInterrupted===previous.audioInterrupted&&
      surface.conserve===previous.conserve&&surface.signals===previous.signals&&
      surface.overlayGranted===previous.overlayGranted&&surface.signalsEnabled===previous.signalsEnabled&&
      surface.signalsConnected===previous.signalsConnected&&
      surface.refreshRate===previous.refreshRate&&surface.thermal===previous.thermal&&
      surface.tilt===previous.tilt&&surface.tablet===previous.tablet&&!pending)return;
    // onPause can precede both onStop and the first tiny viewport. Hide
    // the sheet early so even a resize delivered before "floating" is safe.
    if (sheet) {
      const park=!!(surface.floating || (surface.keepFloating && surface.paused));
      if (park && !sheet.hidden) {
        const book=sheet.contentDocument;
        book?.activeElement?.blur();
        book?.getSelection()?.removeAllRanges();
      }
      sheet.hidden=sheet.inert=park;
      sheet.contentWindow?.parkFitting?.(park);
      sheet.classList.toggle('lab',lab && !park);
    }
    if(switched || surface.docked || surface.locked || surface.paused || !surface.signals){
      interest=window.QPetScroll.windowInterest();
      clearTimeout(interestTimer);clearTimeout(lastScroll);interestTimer=lastScroll=null;
    }
    if (switched && surface.floating) {
      if (lab) send('preview',{op:'close'});
      send('ui','dismiss');
    }
    if (surface.paused||surface.locked) {
      pauseContacts();
      if(changed){
        session.invalidateMind();
        session.persist();
      }
    }else if(changed){
      contacts.clear();
      lastMovement=lastContact=Date.now();
    }
    send('config');
    if (changed) syncLayout();
    if (pending && !surface.floating && !surface.paused && !surface.locked) {
      const cb=pending;
      pending=null;
      cb();
    }
    paceSession();
  }
  function inApp(cb) {
    if (!surface.floating) return cb();
    pending=cb;
    native.openApp();
  }
  function closeSettings() {
    if (!sheet) return;
    if(lab)send('preview',{op:'close'});
    lab=false;
    if(native.authorizeRouter)native.authorizeRouter(0,'cancel');
    sheet.contentWindow?.flushPreferences?.();
    sheet.contentWindow?.detachPetSheet?.();
    sheet.remove();
    sheet=null;
    contact();
    window.dispatchEvent(new Event('resize'));
    send('config');
  }
  function openSettings(tab) {
    inApp(()=>{
      if (sheet){if(tab==='update')send('openUpdate');return;}
      send('ui','dismiss');
      sheet=document.createElement('iframe');
      sheet.id='settingsSheet';
      sheet.title='陪伴手册';
      sheet.src='./settings.html'+(['brain','update','profile','inbox','newmail'].includes(tab)?'#'+tab:'');
      document.body.appendChild(sheet);
      contact();
      send('config');
    });
  }
  let nextPlayback=0,tickTimer,notices,nextProbe=0,downloading=false;
  function releaseWatch(){
    if(!notices&&window.QPetReleaseNotice){
      notices=new window.QPetReleaseNotice.ReleaseNotice({
        version:surface.version,record:session.config.releaseNotice,
        probe:()=>askHost('update','probe'),
        save:entry=>{
          const owner=parked?.session||session;
          owner.config.releaseNotice=entry;
          if(owner===session)owner.persist();
        },
        notify:value=>send('releaseNotice',value)
      });
    }
    return notices;
  }
  function paceSession(){
    clearInterval(tickTimer);
    // One transition informs the care/break clock. A locked WebView may
    // still process JS timers after onPause, so disarm our timer explicitly.
    if(!session.state)return;
    if(surface.paused||surface.locked||document.hidden){
      session.tick(attention());
      return;
    }
    tickTimer=setInterval(tick,surface.docked?4000:surface.floating?800:500);
    tick();
  }
  function tick() {
    if (!session.state) return;
    const prefs=session.config.experience;
    if (native.mediaPlayers && prefs.listenAlong && prefs.systemEvents && !settingsVisible() && !surface.paused && !surface.locked &&
        !surface.docked && !document.hidden && performance.now()>=nextPlayback) {
      nextPlayback=performance.now()+(surface.floating?10000:4000);
      send('ui',{type:'playback',players:native.mediaPlayers()});
    }
    if(window.__qpetReady&&native.update&&!downloading&&!parked&&!surface.floating&&!surface.docked&&
       !surface.paused&&!surface.locked&&!document.hidden&&Date.now()>=nextProbe){
      nextProbe=Date.now()+30000;
      releaseWatch()?.tick();
    }
    const w=session.config.weather;
    if (w.enabled && !surface.paused && !surface.locked && !surface.floating && !document.hidden && !sheet &&
        (!lastWeather || Date.now()-lastWeather>=w.refreshMinutes*60000)) refreshWeather();
    session.home=dwelling;
    session.tick(attention());
  }
  let interest=window.QPetScroll.windowInterest(),interestTimer,lastScroll;
  function canNotice(){
    const prefs=session.config.experience;
    return surface.signals&&surface.floating&&!surface.docked&&!surface.paused&&!surface.locked&&
      !document.hidden&&!chatOpen&&!contacts.size&&!playing&&!guestVisit&&!companionMode&&
      !dwelling?.busy&&prefs.systemEvents&&!platform.night(prefs);
  }
  function settle(){
    clearTimeout(interestTimer);clearTimeout(lastScroll);interestTimer=lastScroll=null;
    if(canNotice())reactToWindow(0);
  }
  function reactToWindow(code){
    const s=session.state,now=Date.now();
    if(!s||core.mind.meeting(s,now)||core.mind.senses(s,now).quiet)return;
    const free=!link?.status.busy&&!session.active?.directed&&!session.queue.length&&!s.pendingOffer&&s.behavior?.source!=='llm'&&
      ['idle','sit','stand','daze','lie','loaf','loaf_paws','company','chin_rest'].includes(s.activity);
    const cue=interest(code,now,s,free);
    if(!cue)return;
    // Keyboard imitation needs an actual edit burst, never an autonomous plan.
    // Render the reaction without changing the session, its save or model context.
    const keys=code===2&&cue.action==='keyboard';
    const paw=code===0&&['glass_single','glass_pair','glass_high'].includes(cue.action)&&
      core.planAllowed(s,cue.action,now);
    if(free&&(keys||paw)){
      const clip=core.ACTIONS[cue.action];
      send('action',{actionId:cue.action,dur:clip.dur,label:clip.name,mode:'once',source:'system'});
    }else send('scroll',cue.mode?cue:{mode:'look',direction:1});
  }
  window.QPetSurface = {
    set:showSurface,
    fitControls,
    gardenTouch:typeof native.gardenTouch==='function' ? kind=>{
      if(document.hidden || surface.floating || surface.docked || surface.paused || surface.locked ||
        surface.focused===false || parked || changingHome || settingsVisible())return false;
      native.gardenTouch(kind);
      return true;
    }:undefined,
    dismissFloatMenu:()=>send('dismissFloatMenu'),
    requestFrame,
    noticeMotion(code){
      const s=session.state;
      if(!s||!canNotice()||![-1,1,2,3,4].includes(code))return;
      reactToWindow(code);
      if(Math.abs(code)===1||code===3){
        if(!interestTimer)interestTimer=setTimeout(settle,630);
        clearTimeout(lastScroll);
        lastScroll=setTimeout(settle,320);
      }
    },
    openUpdate(){if(!session.state||surface.locked||surface.paused)return false;openSettings('update');return true;},
    progress(value){
      if(value&&typeof value==='object'&&'task' in value)
        downloading=['checking','downloading','verifying','merging'].includes(value.task?.phase);
      send('update',value);
    },
    result(id,data){callbacks.get(id)?.(data);},
    tilt(x,y,reset=false) {
      if (!sensorOwner || !Number.isFinite(x) || !Number.isFinite(y)) return;
      x=reset?0:Math.min(1,Math.max(-1,x));
      y=reset?0:Math.min(1,Math.max(-1,y));
      if (sensorOwner==='toy') send('gravity',{x,y});
      else send('parallax',{x,y,reset:!!reset});
    },
    error(message) { send('ui',{type:'notice',text:message}); },
    importReady() {
      if (session.state || !window.intro?.chooseBackup) return;
      const text=native.takeBackup();
      if (!text) return;
      incoming=sealed=null;
      try {
        if(window.QPetArchive.locked(text)) {
          sealed=text;
          window.dispatchEvent(new CustomEvent('qpet-restore',{detail:{locked:true}}));
          return;
        }
        incoming=window.QPetLocal.decodeBackup(text);
      } catch {}
      const detail=incoming ? {name:incoming.state.pet.name,count:1+Object.keys(incoming.companions).length} : null;
      window.dispatchEvent(new CustomEvent('qpet-restore',{detail}));
    },
    back() {
      if(!window.dispatchEvent(new Event('qpet-lesson-back',{cancelable:true})))return;
      if(surface.floating)return send('dismissFloatMenu');
      const dismiss=doc=>{
        const dialog=doc?.querySelector('#confirmAdoption[open]')||doc?.querySelector('dialog[open]');
        if(!dialog)return false;
        if(dialog.id==='mailbox'){dialog.dispatchEvent(new Event('cancel',{cancelable:true}));return true;}
        if(dialog.id==='gardenBook'){dialog.dispatchEvent(new Event('cancel',{cancelable:true}));return true;}
        if(dialog.id==='moveIn'){dialog.querySelector('#moveInLater')?.click();return true;}
        if(dialog.id==='adminClear'){dialog.querySelector('#clearCancel')?.click();return true;}
        if(!dialog.querySelector('#adoptConfirm:disabled,#adminEnter:disabled'))dialog.close();
        return true;
      };
      if(dismiss(document))return;
      const switcher=$('#changeCompanion:not([hidden])');
      if(switcher){switcher.querySelector('header button')?.click();return;}
      if (playing) return send('ui','stop-toy');
      if (!settingsVisible() && $('.hud:not(.hidden)')) return send('ui','dismiss');
      if(!settingsVisible()&&dwelling?.back())return;
      if (settingsVisible()) {
        if (!dismiss(sheet.contentDocument)) closeSettings();
      } else if (chatOpen || $('.radial:not(.hidden)')) send('ui','dismiss');
      else if ($('#firstSteps:not([hidden])')) $('#firstSteps [data-skip]').click();
      else native.background();
    }
  };
  if (document.body.classList.contains('welcome')) {
    window.intro = {
      audioPaused:()=>!!(surface.paused||surface.locked||surface.audioInterrupted),
      chooseBackup: !session.state && native.chooseBackup ? ()=>native.chooseBackup(false) : null,
      cancelRestore: ()=>{ incoming=sealed=null; },
      async unlockBackup(secret) {
        try {
          const text=sealed;
          const data=await window.QPetArchive.unpack(text,secret);
          if(text!==sealed)return null;
          incoming=data;
          return {name:data.state.pet.name,count:1+Object.keys(data.companions).length};
        } catch { return null; }
      },
      restore() {
        if (session.state || !incoming || !native.restore(JSON.stringify(incoming))) return false;
        incoming=null;
        location.replace('./index.html');
        return true;
      },
      adopt: async info => {
        if (info?.confirmed!==true || !session.adopt(info)) return false;
        session.saveConfig({experience:{language:info.language,followSystem:info.followSystem===true}});
        location.replace('./index.html#hello');
        return true;
      },
      close: () => native.background()
    };
    return;
  }
  if (!session.state) {
    location.replace('./welcome.html');
    return;
  }
  // Reparenting the Android view can notify JS before WindowManager has
  // finished layout. Refit the camera and render buffer at the actual size.
  if (window.ResizeObserver) new ResizeObserver(syncLayout).observe(document.documentElement);
  const capture={capture:true,passive:true};
  window.addEventListener('pointerdown',e=>{contacts.add(e.pointerId);contact();},capture);
  for(const type of ['pointerup','pointercancel'])
    window.addEventListener(type,e=>{contacts.delete(e.pointerId);contact();},capture);
  window.addEventListener('pointermove',e=>{
    if(e.isTrusted)lastContact=lastMovement=Date.now();
  },capture);
  window.addEventListener('keydown',contact,capture);
  window.qpet = {
    surfaceFrame,
    bootstrap:async()=>({
      presence:presence(),
      state:clone(session.state),config:config(),breeds:core.BREEDS,companions:session.companions(),keeper:session.progress(),
      tools:touchTools(),llmStatus:clone(link?.status||{}),safeStorage:true,interactive:core.INTERACTIVE_LIST
    }),
    getState:async()=>clone(session.state),
    connectHome:world=>{dwelling=session.home=world;},
    homeMode:()=>session.config.littleWorld,
    homeLayout:()=>clone(session.config.habitat),
    otherHome:()=>session.config.otherHabitat,
    household:()=>session.config.household?.[session.config.habitat.kind],
    company:async()=>clone(window.QPetVisits.company(session.state,session.otherPets)),
    social:async value=>{
      if(!dwelling?.inRoom||!window.QPetVisits.socialize(session.state,session.otherPets,value))return false;
      if(window.QPetVisits.playerSocial(value))session.credit('together');
      session.broadcast();return true;
    },
    homeChange:async value=>{
      if(value?.op==='watchFish'&&(!dwelling?.inRoom||surface.paused||surface.locked||surface.floating||sheet))return null;
      const life=window.QPetHomes.change(session.config,value,session.keeper,Date.now(),session.state);
      if(life&&value.op==='watchFish')window.QPetKeeper.offer(session.keeper,session.state,'fish',Date.now(),
        window.QPetSeasons.calendar(session.config).season,session.config.experience.souvenirs);
      if(life)session.persist();
      return life?clone(life):null;
    },
    gardenInfo:()=>clone(session.gardenInfo()),
    gardenAct:request=>{
      if(surface.floating||surface.paused||surface.docked||surface.locked||sheet||parked||changingHome)
        return {ok:false,message:'先回小窝吧'};
      return session.gardenAct(request);
    },
    saveLayout:layout=>session.furnish(layout),
    visitPlace:(id,action,seconds)=>session.visitPlace(id,action,seconds),
    homeIntent:()=>{session.invalidateMind();contact();},
    considerCall:async ()=>'come',
    homeWake:()=>{
      if(!window.QPetHomes.wake(session.state))return false;
      session.invalidateMind();
      session.playImmediate({actionId:'wake',dur:920,source:'system'});
      session.broadcast();return true;
    },
    retrieveDone:id=>{
      if(surface.floating||surface.paused||!window.QPetHomes.retrieve(session.state,id))return false;
      window.QPetKeeper.offer(session.keeper,session.state,'retrieve',Date.now(),
        window.QPetSeasons.calendar(session.config).season,session.config.experience.souvenirs);
      session.credit('play');session.broadcast();session.persist();return true;
    },
    saveHomePosition:record=>{
      if(!window.QPetHomes.remember(session.config,record,session.state.pet.breed,session.keeper))return false;
      session.persist();return true;
    },
    homeMotion:(action,seconds)=>{
      if(!session.state||session.state.sleeping||session.state.sick||!core.planAllowed(session.state,action))return false;
      return session.start({action,seconds,mode:core.ACTIONS[action]?.kind==='hold'?'hold':'once'},'habitat',Date.now(),false);
    },
    homeMind:()=>!!(link?.status.ready&&!link?.failures),
    onReleaseNotice:listen('releaseNotice'),
    onOpenUpdate:listen('openUpdate'),
    update:async op=>{
      if(!sheet)return null;
      const watch=releaseWatch();
      if(op==='status'){
        const data=await askHost('update','status');
        return {...watch?.status(),task:data?.task};
      }
      if(op==='autoOn'||op==='autoOff')return watch?.setAuto(op==='autoOn');
      if(op==='check')return watch?.record(await askHost('update','check'));
      if(op==='open'&&!session.persist(true))return {error:'BACKUP',code:'BACKUP',downloaded:true};
      if(op==='download'){
        const offer=watch?.available;
        if(!offer||downloading)return null;
        return askHost('update','download:'+offer.version);
      }
      return askHost('update',op);
    },
    onUpdate:listen('update'),
    windowSignals:native.windowSignals&&(enabled=>{if(settingsVisible()&&!surface.floating&&!surface.paused)native.windowSignals(!!enabled);}),
    onScroll:listen('scroll'),
    carePreferences:native.carePreferences&&(()=>JSON.parse(native.carePreferences())),
    careNotices:patch=>sheet?askHost('careNotices',JSON.stringify(patch)):null,
    takeCare:()=>surface.floating||surface.paused||parked?'':native.takeCare?.(),
    weatherCredit:target=>{if(sheet)native.weatherCredit(target==='license');},
    openProviderPage:async(id,page)=>!!(sheet&&await askHost('providerPage',JSON.stringify({id,page}))),
    locateWeather:()=>sheet?askHost('locateWeather'):null,
    weatherRefresh:async()=>({status:await refreshWeather(),config:config()}),
    testLlm:async(probe=false)=>{
      if(!sheet||!link)return {ok:false};
      if(!link.available('test'))return {ok:false,error:'请启用模型或稍后重试'};
      return await link.think('test',session.state,'','',{probe:probe===true})||{ok:false,error:link.status.lastError};
    },
    usage:async()=>{
      const report=await askHost('modelHistory');
      if(!report)throw Error('读取失败');
      return {...window.QPetUsage.aggregate(report.rows,Date.now(),link?.config.llm.model),unsaved:!!report.unsaved};
    },
    inbox:async edit=>{
      if(!session.state||surface.locked||surface.floating||surface.paused||(!settingsVisible()&&edit?.op!=='count'))return null;
      const reply=window.QPetKeeper.inbox(session.keeper,window.QPetGarden,session.config.garden,edit,()=>session.persist(true));
      if(edit&&reply.result==='ok')session.broadcast();
      return reply;
    },
    album:async edit=>{
      if(!settingsVisible()||!session.state||surface.locked||surface.floating||surface.paused)return null;
      if(edit&&!window.QPetKeeper.keep(session.keeper,edit,()=>session.persist(true)))return null;
      return window.QPetKeeper.journal(session.keeper);
    },
    notebook:async edit=>{
      if(!settingsVisible()||!session.state||surface.locked||surface.floating||surface.paused)return null;
      const now=Date.now(),day=core.mind.day(now);
      if(edit){
        if(!window.QPetMemory.revise(session.state,edit,now,day,()=>session.persist(true)))return null;
        session.invalidateMind();session.broadcast();
      }
      return window.QPetMemory.notebook(session.state,day);
    },
    authorizeRouter:native.authorizeRouter&& (async mode=>{
      if(mode==='cancel'){native.authorizeRouter(0,'cancel');return null;}
      if(!settingsVisible()||!link||!session.state)return null;
      const prev=link.generation;
      const reply=await askHost('authorizeRouter',mode);
      if(!reply||reply.error||prev!==link.generation)return null;
      // Re-read the current native config so a late callback cannot revive a replaced connection.
      const saved=JSON.parse(native.modelConfig());
      if(!saved?.llm?.freeOnly||!saved.hasKey)return null;
      link.update(saved,true);
      session.invalidateMind();
      send('config');
      return config();
    }),
    saveConfig:async patch=>{
      if(link&&patch.llm){
        if(!sheet)throw Error('请在配置页保存');
        const {llm,modelKey,autonomySeconds,sleepAutonomyMinutes,...rest}=patch;
        const next=JSON.parse(native.saveModel(JSON.stringify({llm,modelKey,autonomySeconds,sleepAutonomyMinutes})));
        if(next.error)throw Error(next.error);
        const epoch=link.generation;
        link.update(next,modelKey!==undefined);
        if(epoch!==link.generation){
          session.invalidateMind();
        }
        patch=rest;
      }
      if(patch.weather){version++;weatherStatus=null;lastWeather=0;fetching=null;}
      session.saveConfig(patch);
      if(patch.weather && !patch.refreshSeparately && !surface.floating) refreshWeather();
      if (!session.config.experience.snap && surface.docked) native.undock();
      return config();
    },
    setTool:async tool=>{
      if(touchTools().some(t=>t.id===tool))session.saveConfig({tool});
      return config();
    },
    introduced:async breed=>{
      if(breed!==session.state?.pet.breed||!session.state.arrival)return false;
      const pending=session.state.arrival;
      delete session.state.arrival;
      if(session.persist(true))return true;
      session.state.arrival=pending;
      return false;
    },
    markHintSeen:async()=>{session.saveConfig({hintGestureSeen:true});return config();},
    learn:async step=>!surface.locked&&window.QPetKeeper.learn(session.keeper,step,()=>session.persist(true),session.state?.pet?.breed),
    showGuide:chapter=>{closeSettings();send('ui',chapter?{type:'replay',chapter}:'guide');},
    adoptSlot: async info=>!!sheet && session.adoptSlot(info),
    testHome,
    onProgress:listen('progress'),
    updatePet: async info => session.updatePet(info),
    async tapVersion(){
      if(!sheet||!versionTap())return false;
      session.saveConfig({debugUnlocked:true});
      return true;
    },
    async preview(input){
      if(!settingsVisible()||!session.config.debugUnlocked)return;
      if(input?.op==='list'){
        lab=true;
        sheet.classList.add('lab');
        window.dispatchEvent(new Event('resize'));
        send('config');
        return platform.clips(core,session.state.pet.breed);
      }
      const cmd=platform.previewControl(input,platform.clips(core,session.state.pet.breed));
      if(!lab || !cmd)return;
      send('preview',cmd);
      if(cmd.op==='close'){
        lab=false;
        sheet.classList.remove('lab');
        window.dispatchEvent(new Event('resize'));
        send('config');
      }
    },
    interact: async (id,part)=>session.interact(id,part),
    chat: async text=>session.chat(text),
    invite:async id=>{
      if(guestVisit||surface.paused||surface.docked||surface.floating&&!surface.tablet)return null;
      const v=window.QPetVisits.invite(session.state,session.otherPets,id);
      if(!v)return null;
      guestVisit=v;
      companionMode='visit';
      v.token=++visitSequence;
      return clone({view:v.view,plan:v.plan,token:v.token});
    },
    visit:(token,op,game)=>{
      const v=guestVisit;
      if(!v||v.token!==token)return;
      if(op==='ready'&&!v.ready)v.ready=Date.now();
      if(op==='memory'&&v.ready&&Date.now()-v.ready>3500&&session.state===v.host&&window.QPetVisits.finish(v,game)){
        session.credit('together');
        session.broadcast();
      }
      if(op==='end'){guestVisit=null;companionMode='';}
    },
    rememberVisitor:(breed,id,outcome)=>{
      if(!guestVisit&&!surface.docked&&!surface.paused)window.QPetAgency.rememberVisitor(session.state,breed,id,outcome,Date.now());
    },
    companionMode:mode=>{if(!guestVisit)companionMode=mode;},
    auditioning:on=>send('ui',{type:'audition',on:!!on}),
    setChatOpen: value=>{ chatOpen=value;contact(); },
    onTilt:listen('gravity'),
    onParallax:listen('parallax'),
    trackParallax(enabled) {
      if (wantsParallax!==!!enabled) {
        wantsParallax=!!enabled;
        syncGravity();
      }
      return sensorOwner==='nest';
    },
    playYarn(enabled,hits=0,mode='yarn',id) {
      if (mode!=='yarn'||enabled&&(!dwelling?.inRoom||surface.locked||sheet||session.state.sleeping||
          session.state.sick||session.state.doze||session.state.stats.energy<16))return false;
      if (playing===enabled)return enabled;
      if (enabled&&!session.startToy(id))return false;
      playing=enabled;
      syncGravity();
      if (!enabled)session.endToy(hits);
      return playing;
    },
    backup: native.chooseBackup && (async(password='')=>{
      if(parked||changingHome)return false;
      session.persist();
      if(native.exportBackup) {
        const text=await window.QPetArchive.pack({state:session.state,config:session.config,companions:session.otherPets,keeper:session.keeper},password);
        native.exportBackup(text);
      } else native.chooseBackup(true);
    }),
    openSettings, closeSettings,
    exportPhoto:async data=>!surface.paused&&!surface.floating&&!sheet&&
      (await askHost('exportPhoto',data))?.saved===true,
    requestFloat() {
      if (!caps().overlay) return;
      closeSettings();
      send('ui','dismiss');
      native.floatPet();
    },
    returnToApp:()=>native.openApp(),
    closeFloat:()=>native.closePet(),
    resizeFloat:()=>native.resizePet(),
    onDismissFloatMenu:listen('dismissFloatMenu'),
    floatMenu(open){if(surface.floating)native.floatMenu?.(!!open);},
    compose:()=>inApp(()=>send('ui','chat')),
    undock:()=>native.undock(),
    expandWheel:async()=>({
      left:0,top:0,width:innerWidth,height:innerHeight,
      scale: Math.min(1.25,(Math.min(innerWidth,innerHeight)-12)/296)
    }),
    restoreWheel(){},
    onState:listen('state'),onAction:listen('action'),onReset:listen('reset'),onPreview:listen('preview'),
    onConfig:listen('config'),onUi:listen('ui'),onLlm:listen('llm'),onPresence:listen('presence'),
    setHover(){},setClickThrough(){},sendDebug(){},
    dragStart(x){ if(surface.floating) Number.isFinite(x)&&native.beginDragAt?native.beginDragAt(x):native.beginDrag(); },
    dragMove(dx,dy){ if(surface.floating) native.dragBy(dx,dy); },
    dragEnd(cancelled=false){ if(surface.floating) native.endDrag(!cancelled && session.config.experience.snap); },
    log:message=>console.log(message)
  };
  showSurface(surface);

  window.addEventListener('pagehide',()=>{
    wantsParallax=playing=false;
    syncGravity();
    clearInterval(tickTimer);
    session.persist(true);
    if(parked)native.leaveAdmin();
  });
  document.addEventListener('visibilitychange',()=>{
    syncGravity();
    if(document.hidden){pauseContacts();session.invalidateMind();session.persist();}
    else lastContact=Date.now();
    paceSession();
  });
})();
