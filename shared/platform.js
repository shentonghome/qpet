(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QPetPlatform = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Only a host can advertise native capabilities. An iOS host can attach to
  // the same touch surface later without inheriting Android overlay APIs.
  function capabilities(platform, tablet = false) {
    const touch = ['android', 'ios'].includes(platform);
    const desktop = ['win32', 'darwin', 'linux'].includes(platform);
    return {
      platform, touch, desktop, tablet: touch && !!tablet,
      overlay: platform === 'android',
      tracking: desktop,
      caret: platform === 'win32' || platform === 'darwin',
      passthrough: platform === 'win32' || platform === 'darwin',
      tray: desktop, shortcuts: desktop, remoteChat: desktop
    };
  }

  const scores = Object.freeze(['auto', 'court', 'lake', 'meadow', 'pudding', 'pillow', 'veranda', 'windpath', 'lantern']);
  const defaults = Object.freeze({
    voice:true, quietStart:'22:00',quietEnd:'08:00', standMinutes:30,waterMinutes:60,
    sound: true, purr: true, volume: 28, autoVoice: true, quietNight: true,
    music: true, musicVolume: 14, score: 'auto', chimes: true, replies: true,
    systemEvents: true, tilt: true,
    scenery: true, visitors: true, snap: true,
    remindStand: true, remindWater: true, remindCare: true
  });

  function preferences(current, patch) {
    const next = { ...defaults };
    // Respect an existing installation's explicit choice to be silent.
    if (current?.music === undefined && (current?.sound === false || current?.volume === 0))
      next.music = false;
    for (const source of [current, patch]) {
      if (!source || typeof source !== 'object') continue;
      for (const k of Object.keys(defaults)) {
        const value = source[k];
        if (k==='standMinutes'||k==='waterMinutes'){
          if(Number.isFinite(value))next[k]=Math.max(5,Math.min(240,Math.round(value)));
        }else if(k==='quietStart'||k==='quietEnd'){
          if(typeof value==='string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value))next[k]=value;
        }else if (k === 'volume' || k === 'musicVolume') {
          if (Number.isFinite(value)) next[k] = Math.min(100, Math.max(0, Math.round(value)));
        } else if(k!=='score' && k!=='remindCare' && typeof value === 'boolean') next[k] = value;
      }
    }
    return next;
  }

  function night(prefs, time = Date.now()) {
    if(!prefs?.quietNight)return false;
    const d=new Date(time);
    const now=d.getHours()*60+d.getMinutes();
    const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
    const start=minutes(prefs.quietStart||defaults.quietStart);
    const end=minutes(prefs.quietEnd||defaults.quietEnd);
    return start<end ? now>=start && now<end : now>=start || now<end;
  }

  function unlockClicks(){
    let taps=0,at=0;
    return (now=Date.now())=>{
      if(now-at>1350 || now<at)taps=0;
      at=now;
      if(++taps<5)return false;
      taps=0;
      return true;
    };
  }
  // Only the preview picker can ask for a visitor. These IDs are never
  // offered to a planner or counted as care, actions or commands.
  const guests=Object.freeze({
    ufo:'飞碟奇遇',plane:'纸飞机',feather:'飘落的羽毛',butterfly:'蝴蝶',bird:'小鸟',ladybug:'小瓢虫'
  });
  function clips(core,breed){
    return [...new Set([...core.getBreedToolActions(breed),'sneeze'])]
      .map(id=>({id,name:core.ACTIONS[id].name,
        group:core.ACTIONS[id].daily || id==='loaf_paws' || id==='loaf'?'daily':'normal'}))
      .concat(Object.entries(guests).map(([id,name])=>({id,name,group:'guest'})));
  }
  function previewControl(input,items){
    if(!input||!['play','pause','step','resume','stop','adjust','home','close'].includes(input.op))return;
    if(input.op==='play'&&!items.some(c=>c.id===input.id))return;
    return {op:input.op,id:input.op==='play'?input.id:null,
      rate:[.25,.5,1].includes(input.rate)?input.rate:1,
      loop:input.loop===true,offline:input.offline===true,bones:input.bones===true,
      side:[1,-1].includes(input.side)?input.side:0};
  }
  return { capabilities, preferences, defaults, scores, night,unlockClicks,clips,guests,previewControl };
});
