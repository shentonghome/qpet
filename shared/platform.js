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
      tray: desktop, shortcuts: desktop, remoteChat: desktop || platform === 'android'
    };
  }

  const scores = Object.freeze(['auto', 'court', 'lake', 'meadow', 'pudding', 'pillow', 'veranda', 'windpath', 'lantern',
    'tea','clover','ripple','kite','socks','rainbloom','mist','ember','snowglass','drift','moonmilk','candle',
  'theme_siamese','theme_british','theme_orange',
  'theme_american','theme_calico','theme_tuxedo',
  'theme_ragdoll','theme_devon','theme_husky',
  'theme_golden','theme_bichon','theme_collie',
  'theme_samoyed','theme_shiba','theme_yorkie',
  'sicily_morning','sicily_square','sicily_harbor']);
  const languages=Object.freeze({'zh-CN':'中文','en-US':'英语','ja-JP':'日语','ko-KR':'韩语','es-ES':'西班牙语','fr-FR':'法语'});
  const commands=new Map();
  for(const [meaning,...phrases] of [
    ['贴贴','cuddle','snuggle','すりすり','안아 줘','안아줘','abrazo','câlin'],
    ['跳舞','dance','踊って','ダンス','춤춰','baila','danse'],
    ['猫面包','loaf','cat loaf','香箱座り','식빵','pan de gato','pattes rentrées'],
    ['握手','shake','shake hands','お手','손','dame la pata','donne la patte'],
    ['击掌','high five','high-five','ハイタッチ','하이파이브','choca esos cinco','tape là'],
    ['打招呼','say hi','あいさつ','인사해','saluda','dis bonjour'],
    ['呼噜','purr','ゴロゴロ','골골송','ronronea','ronronne'],
    ['我不开心','i am sad',"i'm sad",'i’m sad','悲しい','슬퍼','estoy triste','je suis triste'],
    ['我爱你','i love you','大好き','사랑해','te quiero','je t’aime',"je t'aime"],
    ['来只蝴蝶','butterfly','ちょうちょ','나비','mariposa','papillon'],
    ['斑鸠','dove','spotted dove','カノコバト','점박이비둘기','tórtola','tourterelle'],
    ['鱼缸','fish tank','aquarium','水槽','어항','pecera'],
    ['我的彩蛋','my surprise','easter egg','サプライズ','깜짝 이벤트','sorpresa','surprise'],
    ['明天考试','i have an exam tomorrow','my exam is tomorrow','明日試験がある','明日は試験','내일 시험이야','mañana tengo un examen','tengo un examen mañana',"j’ai un examen demain","j'ai un examen demain",'mon examen est demain'],
    ['考试改到后天','my exam was moved to the day after tomorrow','試験は明後日に変更','시험이 모레로 미뤄졌어','el examen pasó a pasado mañana','mon examen est reporté à après-demain'],
    ['考试取消了','my exam was cancelled','my exam was canceled','試験は中止になった','시험이 취소됐어','se canceló el examen','mon examen est annulé'],
    ['玩毛线球','yarn','毛糸玉','털실','ovillo','pelote']
  ])for(const alias of phrases)commands.set(alias,meaning);
  function commandText(text){
    const phrase=text.trim().toLowerCase().replace(/[！。!.?？]+$/u,'');
    return commands.get(phrase)||text;
  }
  function systemLanguage(tags) {
    // Electron's main process and Android's host supply OS preferences.
    // Avoid Node's built-in English navigator when importing a portable save.
    const choices=tags??(typeof window!=='undefined'?
      (window.navigator?.languages?.length?window.navigator.languages:window.navigator?.language):[]);
    for(const tag of Array.isArray(choices)?choices:[choices]){
      const prefix=String(tag).trim().toLowerCase().split(/[-_]/)[0]+'-';
      const match=Object.keys(languages).find(k=>k.startsWith(prefix));
      if(match)return match;
    }
    return 'zh-CN';
  }
  const defaults = Object.freeze({
    language:'zh-CN', followSystem:true, realTime:false, muted:false, floatingMusic:false, floatingSound:true,
    voice:true, quietStart:'22:00',quietEnd:'08:00', standMinutes:30,waterMinutes:60,
    sound: true, purr: true, purrVolume:46, voiceVolume:100, effectVolume:100, ambiance:true, ambianceVolume:24, volume: 100, autoVoice: true, quietNight: false,
    music: true, musicVolume: 90, score: 'auto', chimes: true, replies: true,
    systemEvents: true, listenAlong: true, tilt: true, nestParallax: true, fingerOnly: false, modelInvitation: true, lastInvitationAt: 0,
    quality:'fine',worldQuality:'fine',floatingQuality:'fine',qualityPending:true, scenery: true, visitors: true, snap: true, voiceCaptions:false,
    remindStand: true, remindWater: true, remindCare: true, souvenirs:true
  });

  function preferences(current, patch) {
    const next = { ...defaults, language:systemLanguage() };
    // Version 0.12 and earlier stored a resolved language, with no indication
    // whether it was chosen by hand. Keep it until the owner opts into sync.
    if(current?.followSystem==null&&Object.hasOwn(languages,current?.language))next.followSystem=false;
    // Respect an existing installation's explicit choice to be silent.
    if (current?.music === undefined && (current?.sound === false || current?.volume === 0))
      next.music = false;
    for (const source of [current, patch]) {
      if (!source || typeof source !== 'object') continue;
      for (const k of Object.keys(defaults)) {
        const value = source[k];
        if(k==='language'){
          if(typeof value==='string'&&Object.hasOwn(languages,value))next[k]=value;
         }else if(k==='quality'||k==='worldQuality'||k==='floatingQuality'){
          if(['auto','battery','fine','ultra'].includes(value)){
            next[k]=value;
            // Pre-0.11 installations had one preference for all three views.
            if(k==='quality'&&current===source){
              if(source.worldQuality==null)next.worldQuality=value;
              if(source.floatingQuality==null)next.floatingQuality=value;
            }
          }
        }else if (k==='lastInvitationAt'){
          if(Number.isSafeInteger(value)&&value>=0)next[k]=value;
        }else if (k==='standMinutes'||k==='waterMinutes'){
          if(Number.isFinite(value))next[k]=Math.max(5,Math.min(240,Math.round(value)));
        }else if(k==='quietStart'||k==='quietEnd'){
          if(typeof value==='string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value))next[k]=value;
        }else if (['volume','musicVolume','purrVolume','voiceVolume','effectVolume','ambianceVolume'].includes(k)) {
          if (Number.isFinite(value)) next[k] = Math.min(100, Math.max(0, Math.round(value)));
        } else if(k!=='score' && k!=='remindCare' && typeof value === 'boolean') next[k] = value;
      }
    }
    // A saved tier from before hardware selection may be a player's explicit
    // preference. Only a fresh profile needs a first-run recommendation.
    const tierIn=o=>[o?.quality,o?.worldQuality,o?.floatingQuality].some(t=>['auto','battery','fine','ultra'].includes(t));
    if(current?.qualityPending===false||current?.qualityPending==null&&tierIn(current)||tierIn(patch))
      next.qualityPending=false;
    if(patch?.followSystem==null&&Object.hasOwn(languages,patch?.language))next.followSystem=false;
    if(patch?.followSystem===true&&!Object.hasOwn(languages,patch?.language))next.language=systemLanguage();
    return next;
  }

  function inviteMind(config,state,now=Date.now()){
    const pref=config.experience||defaults;
    return !!(config.capabilities?.remoteChat&&pref.modelInvitation&&!config.llm?.enabled&&
      !config.llm?.configured&&!config.hasKey&&!config.debug?.admin&&!config.debug?.enabled&&
      !config.settingsOpen&&!config.floating&&!config.docked&&!config.paused&&
      !state.preferences?.quiet&&!state.sick&&!state.sleeping&&state.stats.energy>26&&state.stats.mood>=55&&
      now-state.life?.met>=15*60000&&(!pref.lastInvitationAt||now-pref.lastInvitationAt>=5*86400000)&&
      !night(pref,now));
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
    ufo:'飞碟奇遇',plane:'纸飞机',feather:'飘落的羽毛',butterfly:'蝴蝶',bird:'小鸟',ladybug:'小瓢虫',
    lanternBug:'提灯萤火虫',biscuitChick:'小鸡追饼干',hayVole:'草垛里的田鼠',lotusFrog:'青蛙跳荷叶',
    oakSquirrel:'帮松鼠接橡果',icePenguin:'企鹅冰上舞',peonyWing:'蝴蝶照相馆',thiefMouse:'小鼠偷帽子',moonMoth:'月光蛾点星星',
    hatchling:'破壳的小恐龙',puffSeed:'蒲公英的喷嚏',woolly:'走丢的小羊',snowFox:'雪堆里的小雪狐',
    leafHog:'枫叶刺猬',honeyBee:'蝴蝶结和小蜜蜂',
    dove:'窗边的珠颈斑鸠',goldfish:'猫电视 · 小鱼缸',napkin:'餐巾一角',prism:'跳动的小光斑',citrus:'一颗小橘子',snowball:'鼻尖的雪团',stick:'捡到树枝',
    petal:'落花',cups:'猜猜小球',beam:'午后的暖光',page:'纸角捉迷藏',bubble:'吹泡泡',flock:'两颗毛球',crystal:'一片雪花',maple:'追枫叶',ribbon:'丝带和风'
  });
  const faces=Object.freeze({
    neutral:'平常',happy:'开心',excited:'雀跃',sleepy:'困倦',sleep:'熟睡',focused:'专注',
    sad:'委屈',pleading:'期待',annoyed:'闹别扭',angry:'生气',blank:'出神',bliss:'陶醉',
    laugh:'大笑',impish:'淘气',content:'满足',relief:'安心',curious:'好奇',calling:'呼唤',startled:'吃惊'
  });
  const fragments=Object.freeze({blink:'慢慢眨眼',listen:'转耳聆听',soften:'嘴角放松',hello:'听见你了',
    startled:'受惊 · 炸毛',wary:'小心试探',relieved:'松一口气',bashful:'害羞偷看',disappointed:'小失落'});
  function clips(core,breed){
    return [...new Set([...core.getBreedToolActions(breed),'sneeze','carried'])]
      .map(id=>({id,name:core.ACTIONS[id].name,
        group:core.ACTIONS[id].daily || id==='loaf_paws' || id==='loaf'?'daily':'normal'}))
      .concat(Object.entries(guests).map(([id,name])=>({id,name,group:'guest'})));
  }
  function previewControl(input,items){
    if(!input||!['play','pause','step','resume','stop','adjust','home','close'].includes(input.op))return;
    if(input.op==='play'&&!items.some(c=>c.id===input.id))return;
    return {op:input.op,id:input.op==='play'?input.id:null,
      face:Object.hasOwn(faces,input.face)?input.face:null,
      fragment:Object.hasOwn(fragments,input.fragment)?input.fragment:null,
      strength:[.38,.73,1].includes(input.strength)?input.strength:1,
      rate:[.25,.5,1].includes(input.rate)?input.rate:1,
      loop:input.loop===true,offline:input.offline===true,bones:input.bones===true,
      side:[1,-1].includes(input.side)?input.side:0};
  }
  return { capabilities, preferences, defaults, languages, systemLanguage, commandText, scores, night,inviteMind,unlockClicks,clips,guests,faces,fragments,previewControl };
});
