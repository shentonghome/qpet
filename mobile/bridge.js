// A touch host owns one browser view. Settings is a same-origin sheet, not
// another pet session. Native code only handles persistence and OS surfaces.
(function () {
  'use strict';
  const $ = sel => document.querySelector(sel);
  if (window.parent !== window) {
    const api = window.parent.qpet;
    // Drop listeners when the sheet closes so a destroyed document cannot
    // continue receiving ticks from the live companion.
    const off = [];
    window.qpet = { ...api };
    for (const name of ['onConfig','onState'])
      window.qpet[name] = cb => off.push(api[name](cb));
    window.detachPetSheet = () => { for (const fn of off.splice(0)) fn(); };
    window.addEventListener('pagehide',window.detachPetSheet,{once:true});
    return;
  }
  const native = window.QPetHost;
  if (!native) throw Error('此页面需要通过 QPet 移动应用打开。');
  let surface = JSON.parse(native.environment());
  const platform = window.QPetPlatform;
  const caps = () => ({...platform.capabilities(surface.platform,surface.tablet),
    tilt:!!surface.tilt && typeof native.trackGravity==='function'});
  let playing=false, incoming=null;
  const versionTap=platform.unlockClicks();
  let lab=false;
  let sheet = null, chatOpen = false, pending = null, lastSave = '';
  const listeners = new Map();
  const listen = key => cb => {
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key).add(cb);
    return () => listeners.get(key).delete(cb);
  };
  const send = (key, value) => {
    if (key === 'config') value = config();
    if (key === 'ui' && value?.type === 'break' && surface.docked) native.notice();
    for (const cb of listeners.get(key) || []) cb(value);
  };
  const clone = data => JSON.parse(JSON.stringify(data));
  const config = () => ({
    ...clone(session.config), capabilities:caps(), platform:surface.platform,
    floating:!!surface.floating, floatLarge:!!surface.large, docked:surface.docked||null, version:surface.version||'0.4.0',paused:!!(surface.paused || (sheet&&!lab)),
    clickThrough:false,shortcuts:false,keys:[],debug:{enabled:false,unlocked:session.config.debugUnlocked},llm:{enabled:false},weatherStatus:weatherStatus,
    petSize:'medium',bedding:session.config.bedding
  });
  const core = window.QPetCore;
  const climate = window.QPetClimate;
  let requestId=0, weatherStatus=null, version=0, fetching, lastWeather=0;
  const callbacks = new Map();
  function askHost(key) {
    if (!native[key] || surface.paused || surface.floating || !session.state) return Promise.resolve(null);
    const id=++requestId;
    return new Promise(resolve=>{
      const timer=setTimeout(()=>{callbacks.delete(id);resolve(null);},30000);
      callbacks.set(id,raw=>{
        clearTimeout(timer);
        callbacks.delete(id);
        try{ resolve(raw?JSON.parse(raw):null); }catch{resolve(null);}
      });
      native[key](id);
    });
  }
  async function fetchWeather() {
    const w=session.config.weather;
    if (!w.enabled) return null;
    const ticket=version;
    let data=null,source='手动',error='';
    lastWeather=Date.now();
    try {
      if (w.mode==='manual') data=climate.normalizeData(w.manual);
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
    weatherStatus={source,error,hasData:!!data,line:data?climate.conditionSentence(data):'',fetchedAt:Date.now()};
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
  const session = new window.QPetLocal.LocalSession({
    data:JSON.parse(native.load()||'null'),
    write(data) {
      const encoded=JSON.stringify(data);
      if (encoded!==lastSave) {
        native.store(encoded);
        lastSave=encoded;
      }
    },
    publish:send
  });
  function showSurface(data) {
    surface=data;
    document.body.classList.toggle('floating',!!surface.floating);
    document.body.classList.toggle('edge-ready',!!(surface.floating && surface.atEdge && session.config.experience.snap));
    if (!session.state) return;
    if (surface.paused) session.persist();
    send('config');
    if (pending && !surface.floating && !surface.paused) {
      const cb=pending;
      pending=null;
      cb();
    }
    if (!surface.paused) tick();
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
    sheet.contentWindow?.detachPetSheet?.();
    sheet.remove();
    sheet=null;
    window.dispatchEvent(new Event('resize'));
    send('config');
  }
  function openSettings() {
    inApp(()=>{
      if (sheet) return;
      send('ui','dismiss');
      sheet=document.createElement('iframe');
      sheet.id='settingsSheet';
      sheet.title='陪伴手册';
      sheet.src='./settings.html';
      document.body.appendChild(sheet);
      send('config');
    });
  }
  function tick() {
    if (!session.state) return;
    const w=session.config.weather;
    if (w.enabled && !surface.paused && !surface.floating && !document.hidden && !sheet &&
        (!lastWeather || Date.now()-lastWeather>=w.refreshMinutes*60000)) refreshWeather();
    session.tick({
      visible:!surface.paused && !document.hidden, docked:!!surface.docked,
      busy:!!(sheet || chatOpen || playing || $('.radial:not(.hidden)') || $('#firstSteps:not([hidden])') ||
        $('#stage.orbiting') || $('#holdRing:not(.hidden)')),
      ownerActive:!surface.paused && !document.hidden
    });
  }
  window.QPetSurface = {
    set:showSurface,
    weather(id,data){callbacks.get(id)?.(data);},
    tilt(x,y) { if (playing && !surface.paused && !surface.floating) send('gravity',{x,y}); },
    error(message) { send('ui',{type:'notice',text:message}); },
    importReady() {
      if (session.state || !window.intro?.chooseBackup) return;
      const text=native.takeBackup();
      if (!text) return;
      incoming=null;
      try { incoming=window.QPetLocal.decodeBackup(text); } catch {}
      const detail=incoming ? {name:incoming.state.pet.name,count:1+Object.keys(incoming.companions).length} : null;
      window.dispatchEvent(new CustomEvent('qpet-restore',{detail}));
    },
    back() {
      const dialog=$('dialog[open]');
      if (dialog) return dialog.close();
      if (playing) return send('ui','stop-toy');
      if (sheet) {
        const dialog=sheet.contentDocument?.querySelector('dialog[open]');
        if (dialog) dialog.close(); else closeSettings();
      } else if (chatOpen || $('.radial:not(.hidden),.hud:not(.hidden)')) send('ui','dismiss');
      else if ($('#firstSteps:not([hidden])')) $('#firstSteps [data-skip]').click();
      else native.background();
    }
  };
  if (document.body.classList.contains('welcome')) {
    window.intro = {
      chooseBackup: !session.state && native.chooseBackup ? ()=>native.chooseBackup(false) : null,
      cancelRestore: ()=>{ incoming=null; },
      restore() {
        if (session.state || !incoming || !native.restore(JSON.stringify(incoming))) return false;
        incoming=null;
        location.replace('./index.html');
        return true;
      },
      adopt: async info => {
        if (!session.adopt(info)) return false;
        location.replace('./index.html');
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
  window.qpet = {
    bootstrap:async()=>({
      state:clone(session.state),config:config(),breeds:core.BREEDS,companions:session.companions(),
      tools:core.toolsForBreed(session.state.pet.breed),safeStorage:false,interactive:core.INTERACTIVE_LIST
    }),
    getState:async()=>clone(session.state),
    weatherCredit:target=>{if(sheet)native.weatherCredit(target==='license');},
    locateWeather:()=>sheet?askHost('locateWeather'):null,
    weatherRefresh:async()=>({status:await refreshWeather(),config:config()}),
    saveConfig:async patch=>{
      if(patch.weather){version++;weatherStatus=null;lastWeather=0;fetching=null;}
      session.saveConfig(patch);
      if(patch.weather && !patch.refreshSeparately && !surface.floating) refreshWeather();
      if (!session.config.experience.snap && surface.docked) native.undock();
      return config();
    },
    setTool:async tool=>{session.saveConfig({tool});return config();},
    markHintSeen:async()=>{session.saveConfig({hintGestureSeen:true});return config();},
    showGuide:()=>{closeSettings();send('ui','guide');},
    resetState: async info => session.updatePet(info,true),
    updatePet: async info => session.updatePet(info),
    async tapVersion(){
      if(!sheet||!versionTap())return false;
      session.saveConfig({debugUnlocked:true});
      return true;
    },
    async preview(input){
      if(!sheet||!session.config.debugUnlocked)return;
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
    setChatOpen: value=>{ chatOpen=value; },
    onTilt:listen('gravity'),
    playYarn(enabled,hits=0,mode='yarn') {
      if (enabled && (surface.paused || surface.floating || sheet || session.state.sleeping ||
          session.state.sick || session.state.stats.energy<16)) return false;
      if (playing===enabled) return enabled;
      playing=enabled;
      if (caps().tilt) native.trackGravity(playing && session.config.experience.tilt);
      if (enabled) session.startToy(mode);
      else session.endToy(hits,mode);
      return playing;
    },
    backup: native.chooseBackup && (()=>{
      session.persist();
      native.chooseBackup(true);
    }),
    openSettings, closeSettings,
    requestFloat() {
      if (!caps().overlay) return;
      closeSettings();
      send('ui','dismiss');
      native.floatPet();
    },
    returnToApp:()=>native.openApp(),
    closeFloat:()=>native.closePet(),
    resizeFloat:()=>native.resizePet(),
    compose:()=>inApp(()=>send('ui','chat')),
    undock:()=>native.undock(),
    expandWheel:async()=>({
      left:0,top:0,width:innerWidth,height:innerHeight,
      scale: Math.min(1.25,(Math.min(innerWidth,innerHeight)-12)/296)
    }),
    restoreWheel(){},
    onState:listen('state'),onAction:listen('action'),onReset:listen('reset'),onPreview:listen('preview'),
    onConfig:listen('config'),onUi:listen('ui'),onLlm:listen('llm'),
    setHover(){},setClickThrough(){},sendDebug(){},
    dragStart(){ if(surface.floating) native.beginDrag(); },
    dragMove(dx,dy){ if(surface.floating) native.dragBy(dx,dy); },
    dragEnd(cancelled=false){ if(surface.floating) native.endDrag(!cancelled && session.config.experience.snap); },
    log:message=>console.log(message)
  };
  showSurface(surface);
  setInterval(tick,500);
  window.addEventListener('pagehide',()=>session.persist());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)session.persist();else tick();});
})();
