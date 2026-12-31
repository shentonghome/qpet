(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./catalog.js'));
  else root.QPetLife = factory(root.QPetCatalog);
})(typeof self !== 'undefined' ? self : this, function (catalog) {
  'use strict';
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, Number(v) || 0));
  // Free text stays in the private state. Only the locally understood
  // temperament and boundaries travel with a visitor's public pet card.
  const characterRules=[
    ['tsundere',/慢热|胆小|怕生|害羞|傲娇|保守|谨慎|独立|shy|cautious|timid|reserved|人見知り|臆病|낯가림|소심|tímid|timide|réserv/i],
    ['clingy',/亲人|热情|黏人|粘人|亲近|贴贴|clingy|affectionate|cuddly|friendly|甘えん坊|人懐|애교|다정|친근|cariños|affectueu/i],
    ['mischievous',/调皮|淘气|爱捣蛋|搞怪|mischievous|naughty|いたずら|장난꾸러기|travies|espiègle/i],
    ['lively',/活泼|好动|好奇|爱跑|精力旺盛|playful|energetic|active|元気|活発|활발|juguet|actif|joueu/i],
    ['lazy',/慵懒|贪睡|懒洋洋|安静|沉稳|lazy|calm|sleepy|のんびり|おとなしい|느긋|얌전|tranquil|paresseu/i],
    ['glutton',/贪吃|吃货|foodie|gourmand|食いしん坊|먹보|glotón/i],
    ['goofy',/憨憨|傻乎乎|呆萌|goofy|おとぼけ|엉뚱|torpe|maladroit/i]
  ];
  function character(s,source){
    const value=typeof source==='string'?source.trim().slice(0,360):'';
    const breed=catalog.byId[s.pet.breed];
    let temperament=breed?.temper||'clingy';
    if(value){
      const desc=value.replace(/(?:不再|不太|并不|不是|很少|不|never |not )(?:喜欢|那么|很|太)?(?:慢热|胆小|亲人|热情|黏人|粘人|安静|活泼|害羞|调皮|贪吃|shy|friendly|playful|calm)/ig,'');
      temperament=characterRules.find(([,pattern])=>pattern.test(desc))?.[0]||temperament;
      s.character=value;
    }else delete s.character;
    s.pet={...s.pet,personality:temperament};
  }
  const sensitiveParts={tail:/尾巴|尾っぽ|しっぽ|꼬리|tail|cola|queue/i,paw:/爪子|肉垫|爪爪|paw|肉球|발바닥|patas|pattes/i,
    belly:/肚|腹|belly|tummy|おなか|배를|barriga|ventre/i,ear:/耳朵|耳を|ear[s]?\b|귀를|oreja|oreille/i};
  function avoids(s,part){
    if(!s.character||!Object.hasOwn(sensitiveParts,part))return false;
    return s.character.split(/[，。；、,.!！\n]/).some(v=>sensitiveParts[part].test(v)&&
      /不.*[碰摸拍]|讨厌|不喜欢|不要|不让|别摸|敏感|dislike|avoid|don.t|hates?|sensitive|嫌|苦手|싫어|no le gusta|n.aime pas/i.test(v));
  }
  const day = (t) => {
    const d = new Date(t);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  };
  // Local calendar days survive midnight, DST and a change of time zone.
  const occasions=['面试','考试','答辩','比赛','汇报','会议'];
  const experiences={
    feed:'我吃了顿饭。',water:'我喝了水。',play:'我和你玩了一会儿。',chin:'你挠了挠我的下巴。',
    pet:'你轻轻摸了我。',highfive:'我和你碰了碰掌。',blanket:'我睡着时，你给我盖了小毯子。',
    nuzzle:'我把脸贴到了你手心。',bathe:'我洗了个澡。',nose_touch:'我和你碰了碰鼻尖。',
    glider:'今天，纸飞机上多了一枚小爪印。',moveIn:'今天，我们有了自己的小屋。',firstFish:'你钓到了第一条鱼，我在岸边陪着你。',
    sill:'我在窗边看见了斑鸠。',watched:'我看着斑鸠吃完玉米飞走了。',chased:'我往前一扑，斑鸠飞走了。',
    startled:'斑鸠飞走时，我回头看了你一眼。',surprise:'盒盖突然弹开，吓了我一跳。',
    settle:'盒盖弹开吓了我一跳，你陪我缓了过来。',called:'你叫我，我就来到了你身边。',
    interrupted:'你叫我时，我停下了追逐。',passed:'你告诉我，{0}很顺利！',
    missed:'你告诉我，{0}没能如愿。',done:'你告诉我，{0}已经结束了。'
  };
  const results=['passed','missed','done'];
  function cleanDaybook(book,t){
    if(!Array.isArray(book))return [];
    const today=day(t),seen=new Set(),clean=[];
    for(const page of book.slice(-90)){
      if(!Number.isInteger(page?.day)||page.day>today+1||page.day<0||seen.has(page.day)||!Array.isArray(page.entries))continue;
      seen.add(page.day);
      const entries=[];
      for(const row of page.entries.slice(0,18)){
        if(!row||!Object.hasOwn(experiences,row.kind)||!Number.isInteger(row.minute)||row.minute<0||row.minute>=1440)continue;
        if(results.includes(row.kind)&&!occasions.includes(row.event))continue;
        entries.push({kind:row.kind,minute:row.minute,...(results.includes(row.kind)?{event:row.event}:{})});
      }
      if(entries.length)clean.push({day:page.day,entries});
    }
    return clean.sort((a,b)=>a.day-b.day);
  }
  function noteDay(s,kind,t,event){
    if(!Number.isFinite(t)||!Object.hasOwn(experiences,kind)||results.includes(kind)&&!occasions.includes(event))return;
    const today=day(t),stamp=new Date(t),book=s.daybook||=[];
    if((kind==='moveIn'||kind==='firstFish')&&book.some(p=>p.entries.some(e=>e.kind===kind)))return;
    let page=book.find(p=>p.day===today);
    if(!page){
      page={day:today,entries:[]};
      book.push(page);
      if(book.length>90)book.shift();
    }
    const list=page.entries;
    if(event&&list.some(e=>e.event===event&&e.kind===kind))return;
    if(kind==='pet'&&list.some(e=>e.kind==='chin'))return;
    const replace=list.findIndex(e=>kind==='chin'?e.kind==='pet':event&&e.event===event);
    if(replace>=0)list.splice(replace,1);
    if(list.some(e=>e.kind===kind&&e.event===event))return;
    if(list.length>=18)list.splice(Math.max(0,list.findIndex(e=>!e.event)),1);
    list.push({kind,minute:stamp.getHours()*60+stamp.getMinutes(),...(event?{event}:{})});
  }
  function dayPages(s){
    return (s.daybook||[]).map(page=>({day:page.day,entries:page.entries.map(e=>({
      ...e,text:experiences[e.kind]
    }))}));
  }
  function dayNote(s,t){
    const entries=s.daybook?.find(p=>p.day===day(t))?.entries;
    return entries?.map(e=>experiences[e.kind].replace('{0}',e.event||'')).join('')||'';
  }
  // Keep the legacy single entry as a view of the next date. After JSON
  // round-trip only the list is authoritative, including a deliberate [].
  function appointments(s,today){
    const source=Array.isArray(s.appointments)?s.appointments:[s.appointment];
    const seen=new Set();
    return source.filter(p=>{
      if(!occasions.includes(p?.event)||!Number.isInteger(p.day)||p.day<today||p.day>today+365)return false;
      const key=p.day+p.event;
      if(seen.has(key))return false;
      seen.add(key);
      return true;
    }).sort((a,b)=>a.day-b.day||a.at-b.at).slice(0,24);
  }
  function setAppointments(s,rows){
    const next=rows.slice().sort((a,b)=>a.day-b.day||a.at-b.at);
    s.appointment=next[0]||null;
    if(next.length)s.appointments=next;
    else delete s.appointments;
  }
  function pruneAppointments(s,t){
    if(!s.appointment&&!s.appointments)return;
    const today=day(t);
    if(s.appointment&&s.appointment.day>=today&&s.appointments?.[0]===s.appointment)return;
    setAppointments(s,appointments(s,today));
  }
  function appointmentStep(s,t){
    const hour=new Date(t).getHours(),today=day(t);
    if(hour<6||hour>=23||hour>=16&&hour<18||s.preferences?.quiet||s.sleeping||s.sick||
       meeting(s,t)||s.intent?.type==='quiet'&&s.intent.until>t)return;
    const mark=hour<16?'am':'pm',rows=appointments(s,today);
    if(rows.some(p=>p.sentAt<=t&&t-p.sentAt<15*60000))return;
    const p=rows.find(p=>p.day===today&&!p[mark]&&!p.pm);
    if(!p)return;
    const note={type:'promise',mark,event:p.event,day:p.day,at:p.at};
    if(mark==='am')return {...note,action:'rub',say:'今天要'+p.event+'啦，我给你加油！',emote:'✨'};
    return {...note,action:'head_tilt',say:'今天的'+p.event+'还顺利吗？',emote:'💕'};
  }
  function markAppointment(s,note,t){
    const today=day(t),rows=appointments(s,today);
    const p=rows.find(p=>p.day===today&&p.day===note.day&&p.event===note.event&&p.at===note.at);
    if(!p||!['am','pm'].includes(note.mark)||p[note.mark])return false;
    p[note.mark]=true;
    p.sentAt=t;
    setAppointments(s,rows);
    return true;
  }
  function calendarNote(s,t){
    const today=day(t);
    return appointments(s,today).map(p=>{
      const when=['今天','明天','后天'][p.day-today]||new Date(86400000*p.day).toISOString().slice(0,10);
      return when+p.event+(p.pm?'（已问候，勿追问）':'');
    }).join('、')||undefined;
  }
  const hours = (t) => new Date(t).getHours();
  const DOGS=catalog.breeds.filter(b=>b.species==='dog').map(b=>b.id);
  const timing = { siamese: 1, british: 1.12, orange: 1.23, american: 0.77, husky: 1.13, golden: 0.72 };
  for(const {id,habits} of catalog.breeds)if(habits)timing[id]=habits[4];
  const habitNames = {
    play: '期待陪玩',
    highfive: '主动击掌',
    chin: '抬下巴等摸',
    bedtime: '睡前索摸',
    company: '安静陪工作',
    meal: '饭后休息',
    morning: '早晨问好'
  };
  const intentTypes = [
    'comfort_owner',
    'quiet',
    'invite_play',
    'greet',
    'rest',
    'seek_touch',
    'offer_paw',
    'watch',
    'celebrate'
  ];
  const hourGroup = (t) => Math.floor(hours(t) / 4);
  function learn(s, key, t) {
    if (!Object.hasOwn(habitNames, key)) return;
    const all = (s.habits ||= {});
    const bin = hourGroup(t);
    const stamp = day(t);
    const h = (all[key] ||= { last: 0, count: 0, bins: [0, 0, 0, 0, 0, 0] });
    if (h.last === stamp) return;
    const fade = Math.pow(0.5, Math.max(0, stamp - h.last - 1) / 16);
    h.bins = h.bins.map((n, i) => Math.min(12, n * fade + (i === bin ? 1 : 0)));
    h.count = Math.min(12, h.count * fade + 1);
    h.last = stamp;
  }
  function habits(s, t) {
    const out = {};
    for (const [key, h] of Object.entries(s.habits || {})) {
      if (!Object.hasOwn(habitNames, key) || !Array.isArray(h?.bins)) continue;
      const fade = Math.pow(0.5, Math.max(0, day(t) - h.last - 1) / 16);
      const strength = h.count * fade;
      if (strength < 2.75) continue;
      const familiar = h.bins[hourGroup(t)] * fade >= 2;
      out[key] = { name: habitNames[key], strength: clamp(strength / 7), familiar };
    }
    return out;
  }
  const answers=['offer_paw','seek_touch','invite_play'];
  const actions={flex_paw:'offer_paw',rub:'seek_touch',invite:'invite_play',bring_gift:'invite_play'};
  const sessions=['morning','day','evening','offwork'];
  const sessionLabels={morning:'早上',day:'白天',evening:'傍晚',offwork:'忙完后'};
  const responses={offer_paw:'击掌',seek_touch:'摸摸',invite_play:'玩耍'};
  const meeting=(s,t)=>!!s.corrections?.meet&&s.corrections.until>t;
  function meetingPose(s) {
    const pose=s.corrections?.meet;
    if(pose==='loaf'&&!DOGS.includes(s.pet.breed))return pose;
    return pose==='sit'?'sit':'lie';
  }
  function context(s,t) {
    return s.corrections?.freeUntil>t?'offwork':hours(t)<11?'morning':hours(t)<17?'day':'evening';
  }
  function strength(row,t){
    return clamp(row?.value,0,5)*Math.pow(.5,Math.max(0,t-(row?.at||0))/(21*86400000));
  }
  function noticeReply(s,kind,t){
    if(!answers.includes(kind))return;
    const c=s.corrections||={};
    const key=context(s,t)+'/'+kind;
    const weights=c.weights||={};
    // Repeated clicks in a single game are just one observation.
    if(weights[key]&&t-weights[key].at<120000)return;
    weights[key]={value:Math.min(5,strength(weights[key],t)+1),at:t};
  }
  // Only count days when the owner was available throughout the invitation.
  // A later reply can soften the inference without changing affection or XP.
  function noteWindow(s,t,answered){
    const c=s.corrections||={},key=context(s,t);
    const windows=c.windows||={},previous=windows[key];
    const weight=strength(previous,t);
    if(answered){
      if(weight<=1.4)delete windows[key];
      else windows[key]={value:weight-1.4,at:t};
    }else if(!previous||day(previous.at)!==day(t)){
      windows[key]={at:t,value:Math.min(5,weight+1)};
    }
  }
  function prefersSpace(s,t){
    return strength(s.corrections?.windows?.[context(s,t)],t)>=2.7;
  }
  function preference(s,id,t){
    const kind=actions[id]||id;
    if(!answers.includes(kind))return 1;
    const key=context(s,t)+'/'+kind;
    const c=s.corrections;
    const weight=c?.less===kind ? .34 : 1+.17*clamp(strength(c?.weights?.[key],t)-1,0,4);
    return weight*(prefersSpace(s,t)?.38:1);
  }
  function coach(s,opts){
    if(!opts||typeof opts!=='object')return;
    const c=s.corrections||={};
    if(['','lie','sit','loaf'].includes(opts.meet)){
      c.meet=opts.meet;
      if(!c.meet)c.until=0;
    }
    if(opts.less===''||answers.includes(opts.less))c.less=opts.less;
    if(opts.reset===true){
      c.weights={};
      delete c.windows;
      s.habits={};
      if(s.life)s.life.exchanges=[];
      s.pendingOffer=s.answeredOffer=null;
    }
  }
  function lessons(s,t){
    const c=s.corrections||{};
    const notes=[];
    const poses={lie:'趴下',loaf:'收起爪子',sit:'坐好'};
    if(c.meet)notes.push('开会时安静'+poses[meetingPose(s)]);
    if(c.less)notes.push('少邀请'+responses[c.less]);
    if(prefersSpace(s,t))notes.push('这个时段少打扰');
    const guesses=[];
    for(const session of sessions)for(const kind of answers){
      const power=strength(c.weights?.[session+'/'+kind],t);
      if(power>=1.6&&kind!==c.less)guesses.push({power,text:sessionLabels[session]+'容易回应'+responses[kind]});
    }
    notes.push(...guesses.sort((a,b)=>b.power-a.power).slice(0,3).map(g=>g.text));
    return {notes,meet:c.meet||'',less:c.less||''};
  }
  function clean(s, t) {
    if(s.daybook)s.daybook=cleanDaybook(s.daybook,t);
    const c=s.corrections;
    if(c&&typeof c==='object'){
      s.corrections={weights:{}};
      coach(s,{meet:c.meet,less:c.less});
      for(const key of ['until','freeUntil'])if(c[key]>t&&c[key]<=t+3600000)s.corrections[key]=c[key];
      for(const session of sessions){
        const row=c.windows?.[session];
        if(Number.isFinite(row?.at)&&row.at<=t&&strength(row,t)>.12)
          (s.corrections.windows||={})[session]={value:clamp(row.value,0,5),at:row.at};
      }
      for(const session of sessions)for(const kind of answers){
        const key=session+'/'+kind,row=c.weights?.[key];
        if(row&&Number.isFinite(row.at)&&row.at<=t&&strength(row,t)>.12)
          s.corrections.weights[key]={value:clamp(row.value,0,5),at:row.at};
      }
    }else delete s.corrections;
    const saved = s.habits;
    s.habits = {};
    for (const key of Object.keys(habitNames)) {
      const h = saved?.[key];
      if (Array.isArray(h?.bins) && h.bins.length === 6)
        s.habits[key] = {
          count: clamp(h.count, 0, 12),
          last: clamp(h.last, 0, day(t)),
          bins: h.bins.map((n) => clamp(n, 0, 12))
        };
    }
    if (!intentTypes.includes(s.intent?.type) || !(s.intent.until > t && s.intent.until <= t + 3600000))
      s.intent = null;
    if (!s.waking || !(s.waking.end > s.waking.start && s.waking.end - s.waking.start <= 300000))
      s.waking = null;
    if (!s.doze || !(s.doze.end > s.doze.start && s.doze.end - s.doze.start <= 180000)) s.doze = null;
    if (!(s.heat?.at > 0 && s.heat.at <= t)) s.heat = null;
    s.promises = (Array.isArray(s.promises) ? s.promises : [])
      .filter((p) => typeof p?.cue === 'string' && typeof p.action === 'string' && p.cue.length <= 24)
      .slice(-8);
    setAppointments(s,appointments(s,day(t)).map(p=>({
      event:p.event,day:p.day,at:Number.isFinite(p.at)?p.at:0,
      ...(p.am===true?{am:true}:{}),...(p.pm===true?{pm:true}:{}),
      ...(Number.isFinite(p.sentAt)&&p.sentAt>0?{sentAt:p.sentAt}:{})
    })));
    s.preferences = {
      quiet: !!s.preferences?.quiet,
      owner: typeof s.preferences?.owner === 'string' ? s.preferences.owner.slice(0, 12) : ''
    };
    if (!(s.waitingPlay > t && s.waitingPlay <= t + 43200000)) s.waitingPlay = 0;
    s.sleepSeed = clamp(s.sleepSeed);
    s.lastLovie = clamp(s.lastLovie,0,t);
    s.lovieAsked = clamp(s.lovieAsked,0,t);
    s.sleepToy = s.sleeping && ['hug','beside'].includes(s.sleepToy) ? s.sleepToy : 'none';
    s.waitToWake = !!(s.sleeping && s.waitToWake);
  }
  function pause(s, gap) {
    for (const span of [s.waking, s.doze])
      if (span) {
        span.start += gap;
        span.end += gap;
      }
    if (s.heat) s.heat.at += gap;
    // An invitation on the old desktop is not a standing request.
    s.intent = null;
    s.afterNap = 0;
    s.waitingPlay = 0;
  }
  function room(mode, temp, outside, t = Date.now()) {
    if (mode === 'custom' && Number.isFinite(temp)) return clamp(temp, 10, 36);
    if (mode === 'cool') return 17;
    if (mode === 'warm') return 29;
    if (mode === 'normal') return 23;
    const season = -Math.cos(((new Date(t).getMonth() - 0.5) * Math.PI) / 6);
    return (
      Math.round(
        10 * clamp(23.5 + season * 0.6 + (Number.isFinite(outside) ? (outside - 18) * 0.045 : 0), 22, 25)
      ) / 10
    );
  }
  // While settling into a different position the animal sleeps more lightly.
  // Leave a long deep interval between turns, including the first few minutes.
  function sleepDepth(s, seconds) {
    const seed = clamp(s.sleepSeed);
    const first = 68 + seed * 109;
    const span = 268 + seed * 411;
    if (seconds < first + span - 49) return clamp((seconds - 18) / 92);
    const age = (seconds - first) % span;
    const distance = Math.min(age, span - age);
    const x = clamp((distance - 14) / 35);
    return 0.48 + 0.52 * x * x * (3 - 2 * x);
  }
  function wake(s, t, opts = {}) {
    const night = hours(t) >= 23 || hours(t) < 6;
    const deep = sleepDepth(s, (t - s.sleepSince) / 1000) >= 0.75;
    const [lo, hi] = opts.natural ? [20, 60] : opts.pat && deep ? [90, 180] : [45, 100];
    const r = (opts.rng || Math.random)();
    const sec = (lo + (hi - lo) * r) * timing[s.pet.breed] * (night && !opts.natural ? 1.18 : 1);
    s.waking = {
      start: t,
      end: t + Math.round(1000 * sec),
      natural: !!opts.natural,
      variant: Math.floor(6 * r),
      step: 0
    };
    s.justWoke = true;
    s.doze = null;
    s.waitToWake = false;
  }
  function heat(s, t) {
    return clamp((s.heat?.level || 0) * Math.exp(-Math.max(0, t - (s.heat?.at || 0)) / 24500));
  }
  function senses(s, t = Date.now()) {
    const temp = Number.isFinite(s.roomC) ? s.roomC : 23;
    const breed = s.pet.breed,
      dog = DOGS.includes(breed);
    const slept = s.sleeping ? Math.max(0, t - s.sleepSince) / 1000 : 0;
    const depth = sleepDepth(s, slept);
    const w = s.waking;
    const inertia = w && !s.sleeping ? clamp((w.end - t) / Math.max(1, w.end - w.start)) : 0;
    const doze = s.doze ? clamp((t - s.doze.start) / (s.doze.end - s.doze.start)) : 0;
    const awake = s.sleeping ? 0 : clamp(1 - inertia * 0.9 - doze * 0.64);
    const snowDog=breed==='husky'||breed==='samoyed';
    const hot = clamp((temp - (snowDog ? 24 : 26)) / 5);
    const insulation = s.sleeping && s.blanket ? 0.22 : 1;
    const cold = clamp(((snowDog ? 16 : 21) - temp) / 5) * insulation;
    const exercise = heat(s, t);
    const interest = clamp((s.stats.boredom + 25) / 100);
    const energy = s.stats.energy;
    const safety = clamp(0.36 + (s.life?.bond || 0) * 0.005 + s.stats.mood * 0.002);
    const intent = s.intent?.until > t ? s.intent : null;
    const recovery=reactions.get(s);
    const recovering=!!recovery&&t>=recovery.at&&t<recovery.until;
    const quiet =
      recovering ||
      meeting(s,t) ||
      intent?.initiative === 'quiet' ||
      intent?.type === 'comfort_owner' ||
      intent?.type === 'quiet' ||
      intent?.type === 'rest';
    const sleepiness = Math.max(doze, clamp((38 - energy) / 38), inertia * 0.65);
    const pant = dog && !s.sleeping && awake > 0.52 ? clamp((Math.max(hot, exercise) - 0.23) / 0.58) : 0;
    return {
      awake,
      inertia,
      depth,
      doze,
      sleepiness,
      hot,
      cold,
      temp,
      exercise,
      pant,
      safety,
      excitement: clamp(exercise + 0.24 * interest) * awake,
      curiosity: awake * interest * (quiet ? 0.18 : 1),
      social: clamp((s.stats.attachment + 25) / 100 + interest * 0.25),
      comfort: clamp(safety + 0.27 - 0.35 * (hot + cold) +
        (s.sleeping && s.blanket ? 0.12 * (1-hot) : 0)),
      focus: intent?.attention || 'ambient',
      intent,
      quiet,
      recovering,
      offer:s.pendingOffer?.until>t?s.pendingOffer.kind:undefined,
      style: intent?.style || 'normal',
      phase: s.sleeping
        ? slept < 10
          ? '入睡'
          : depth < 0.75
            ? '浅睡'
            : '熟睡'
        : inertia > 0.5
          ? '迷糊'
          : inertia > 0
            ? '苏醒'
            : doze > 0
              ? '犯困'
              : '清醒'
    };
  }
  // The box scene already staged the initial recoil. Keep the next action
  // quiet while the animal investigates, without persisting a second scare.
  const reactions=new WeakMap();
  function recover(s,t,soothed=false){
    if(s.sleeping||s.sick)return;
    const span=soothed?4100:s.pet.personality==='clingy'?19500:13900;
    reactions.set(s,{at:t,until:t+span,soothed});
  }
  function reassure(s,t){
    const current=reactions.get(s);
    if(current&&t>=current.at&&t<current.until&&!current.soothed){
      current.until=Math.min(current.until,t+2800);
      current.soothed=true;
    }
  }
  // A suggestion from the owner and an unprompted play bout draw on the
  // same preferences. Do not roll while enumerating possible actions.
  function lovieInterest(s) {
    const {energy,mood,boredom}=s.stats;
    const temperament={clingy:.14,lively:.07,mischievous:.09,goofy:.1,lazy:-.08,tsundere:-.13};
    return clamp(.4+(temperament[s.pet.personality]||0)+.003*boredom+
      .002*(energy-50)+.003*Math.max(0,54-mood),.22,.88);
  }
  function bedtimeToy(s,t) {
    const close=s.pet.personality==='clingy';
    const justPlayed=s.lastLovie && t-s.lastLovie<12*60000;
    const comfort=clamp((55-s.stats.mood)/44);
    const bring=clamp(.59+.14*close+.18*comfort+.21*!!justPlayed+.09*!!s.sick,.42,.94);
    const hold=clamp(.45+.18*close+.19*comfort+.09*!!justPlayed,.3,.84);
    // Mix the existing sleep seed so that pose and toy aren't tied together.
    const draw=(s.sleepSeed*97.41+.23)%1;
    return draw>=bring?'none':draw<bring*hold?'hug':'beside';
  }
  function exert(s, id, t) {
    if(id==='lovie')s.lastLovie=t;
    const added = {
      run: 0.93,
      play: 0.96,
      tease: 0.65,
      dance: 0.55,
      stalk: 0.24,
      welcome_wag: 0.32,
      hop: 0.36,
      pounce: 0.42,
      come: 0.19,
      dig: 0.44,
      roll: 0.23,
      wave: 0.08
    }[id];
    const joyful =
      DOGS.includes(s.pet.breed) && ['pet', 'pat'].includes(id) && s.petStreak?.count >= 3 ? 0.12 : 0;
    if (added || joyful)
      s.heat = { at: t, level: clamp(heat(s, t) + ((added || 0) + joyful) * senses(s, t).awake) };
    if (id === 'sleep') {
      s.waking = s.intent = s.doze = s.heat = null;
      s.justWoke = false;
      s.sleepSeed = Math.random();
      s.sleepToy = bedtimeToy(s,t);
    }
    if (id === 'shake' && s.waking?.end > t) {
      const w = s.waking,
        inertia = (w.end - t) / (w.end - w.start);
      w.end = Math.min(w.end, t + 2600);
      w.start = w.end - (w.end - t) / inertia;
      w.step = 5;
    }
  }
  // Advance the routine by wall time; no queued trick can replay after a long pause.
  function ritual(s, t, needed, rng = Math.random, engaged = false) {
    if (s.sleeping) return;
    if (s.waking) {
      const w = s.waking;
      if (t >= w.end) {
        s.waking = null;
        s.justWoke = false;
        return;
      }
      if (engaged) return;
      const u = (t - w.start) / (w.end - w.start);
      const sequence = [
        [0.04, 'yawn'],
        [0.22, w.variant % 2 ? 'daze' : 'look'],
        [0.43, 'stretch'],
        [0.66, w.variant % 3 ? 'daze' : 'groom'],
        [0.88, w.variant === 1 ? 'slow_blink' : 'shake']
      ];
      let action;
      while (w.step < sequence.length && u >= sequence[w.step][0]) action = sequence[w.step++][1];
      if (action && (t - s.lastOwnerAt > 2500 || w.natural)) return action;
      return;
    }
    if (!needed) {
      s.doze = null;
      return;
    }
    if (engaged) return;
    if (!s.doze) {
      const length = clamp((36 + 64 * rng()) * timing[s.pet.breed], 30, 120) * 1000;
      s.doze = { start: t, end: t + length, step: 0 };
      return 'yawn';
    }
    const d = s.doze;
    if (t >= d.end) return 'sleep';
    if (t > d.end - 14000 && d.step < 2) {
      d.step = 2;
      return DOGS.includes(s.pet.breed) ? 'lie' : 'loaf';
    }
    if (t > d.end - 23000 && d.step === 1 && ['siamese', 'orange'].includes(s.pet.breed)) {
      d.step = 1.5;
      return 'knead';
    }
    if (t > d.start + 8500 && !d.step) {
      d.step = 1;
      return 'daze';
    }
  }
  function intent(s, t, type, opts = {}) {
    if (!intentTypes.includes(type)) return;
    if (s.intent?.until > t && s.intent.explicit && !opts.explicit) return;
    const quiet = ['comfort_owner', 'quiet', 'rest'].includes(type);
    s.intent = {
      type,
      at: t,
      until: t + clamp(opts.duration || (quiet ? 180 : 60), 8, 3600) * 1000,
      attention: ['owner', 'toy', 'ambient'].includes(opts.attention)
        ? opts.attention
        : type === 'invite_play'
          ? 'toy'
          : 'owner',
      emotion: ['gentle', 'curious', 'happy', 'sleepy', 'puzzled', 'proud', 'hopeful', 'wary', 'relieved', 'bashful', 'disappointed'].includes(opts.emotion)
        ? opts.emotion
        : quiet
          ? 'gentle'
          : 'curious',
      style: ['gentle', 'slow', 'eager', 'normal'].includes(opts.style)
        ? opts.style
        : quiet
          ? 'gentle'
          : 'normal',
      initiative: quiet ? 'quiet' : opts.initiative === 'quiet' ? 'quiet' : 'normal',
      explicit: !!opts.explicit
    };
  }
  // A bid for contact is resolved by a real hand, toy or paw tap. Persist
  // just the last few outcomes, never an unfinished gesture across a restart.
  const bids = { seek_touch:'pet', invite_play:'play', offer_paw:'highfive' };
  const labels = { seek_touch:'求摸摸', invite_play:'邀玩', offer_paw:'伸爪击掌' };
  function history(list, now) {
    return !Array.isArray(list) ? [] : list.slice(-6).filter(e=>e &&
      Object.hasOwn(bids,e.kind) && Number.isFinite(e.at) && e.at>now-30*86400000 &&
      e.at<=now && typeof e.answered==='boolean').map(({kind,at,answered})=>({kind,at,answered}));
  }
  function startOffer(s, t, kind, seconds) {
    if (!Object.hasOwn(bids,kind) || s.sleeping || s.preferences?.quiet || s.pendingOffer) return false;
    s.pendingOffer = { kind, at:t, until:t+1000*clamp(seconds,4,19) };
    return true;
  }
  function resolveOffer(s, t, response, unavailable=false) {
    const offer=s.pendingOffer;
    if (!offer) return false;
    if (unavailable || s.sleeping || s.preferences?.quiet) {
      s.pendingOffer=null;
      return false;
    }
    const answered=response===bids[offer.kind] && t<=offer.until && t>=offer.at;
    if (t<=offer.until && !answered) return false;
    s.pendingOffer=null;
    if (t-offer.until>10000) return false;
    const result={kind:offer.kind,at:t,answered};
    s.life.exchanges=history([...(s.life.exchanges||[]),result],t);
    noteWindow(s,offer.at,answered);
    if (answered) {
      s.answeredOffer=result;
      noticeReply(s,offer.kind,t);
      s.stats.attachment=clamp(s.stats.attachment+1,0,100);
    }
    if (s.intent?.type===offer.kind) s.intent=null;
    return answered;
  }
  function answerMotion(s, t, action, touch) {
    const last=s.answeredOffer;
    if (!last || t-last.at>1600 || t<last.at || s.sleeping || s.sick) return;
    const actual=touch?.style==='highfive'?'highfive':action==='pat'?'pet':action==='tease'?'play':action;
    if (actual!==bids[last.kind]) return;
    s.answeredOffer=null;
    return DOGS.includes(s.pet.breed) ? (s.pet.breed==='husky'?'head_tilt':'welcome_wag')
      : (s.pet.breed==='american' && actual!=='pet'?'wink':'slow_blink');
  }

  function wish(s,t,info,env={}) {
    const {stats,pet} = s;
    const prior=s.life?.exchanges||[], last=prior.at(-1);
    const didNotRespond=last && !last.answered;
    const slow=didNotRespond && prior.at(-2)?.answered===false;
    const delay=(prefersSpace(s,t) ? 105 : slow ? 42 : didNotRespond ? 20 : 9)*60000;
    const pause = s.sleeping || s.doze || s.waking?.end>t || s.waitingPlay>t ||
      s.sick || s.shyUntil>t || s.pendingOffer || s.preferences?.quiet || senses(s,t).quiet ||
      env.ownerTyping || env.locked || env.idleSec>120 || env.busy || env.night ||
      stats.energy<32 || stats.mood<35 || Math.min(stats.fullness,stats.hydration)<26 ||
      (last && t-last.at<delay);
    if (pause) return '';
    const habit=info.habits;
    const playful = stats.energy>54 && stats.boredom>42;
    const scores={
      seek_touch:(pet.personality==='clingy'?3:1)+Number(!!info.part)+
        Number(!!(habit.chin?.familiar || habit.bedtime?.familiar))*3,
      offer_paw:(pet.breed==='golden'||pet.breed==='american'?3:1)+Number(!!habit.highfive?.familiar)*3,
      invite_play:(playful?4:0)+Number(!!habit.play?.familiar)*3+Number(pet.breed==='husky')
    };
    for(const e of prior) if (e.answered) scores[e.kind]+=0.37;
    for(const kind of answers)scores[kind]*=preference(s,kind,t);
    if(last) scores[last.kind]-=last.answered?1.55:6;
    if (stats.energy<47 || t-(s.lastInvite||0)<360000) scores.invite_play=-1;
    if (stats.energy<38 || s.petStreak?.count>2 && t-s.lastOwnerAt<45000) scores.seek_touch=-1;
    return Object.keys(bids).filter(k=>scores[k]>0).sort((a,b)=>scores[b]-scores[a])[0]||'';
  }

  function opportunity(s,t,info,env) {
    const last=s.life?.exchanges?.at(-1);
    const recent=last && t-last.at<86400000 ?
      '上次'+labels[last.kind]+(last.answered?'有回应。':'没有回应，不追问。'):'';
    const wanted=wish(s,t,info,env);
    if(!wanted) return recent+'现在安静相伴，不索取互动。';
    return recent+'现在可提出互动。熟悉的玩法：'+Object.entries(info.habits)
      .filter(([,v])=>v.familiar).map(([,v])=>v.name).join('、')+'。';
  }

  function offerSteps(s, requested, info, initial) {
    const dog=DOGS.includes(s.pet.breed);
    const quiet=s.pet.breed==='british'||s.pet.personality==='lazy';
    const intro = ['look','listen','head_tilt','slow_blink','sniff'].includes(initial) ? initial :
      (dog?'head_tilt':quiet?'slow_blink':'look');
    const action = {offer_paw:'flex_paw',invite_play:'invite',
      seek_touch:quiet?'slow_blink':(info.favorite==='chin'||!dog?'rub':'head_tilt')}[requested];
    if(!action) return [];
    const chin=requested==='seek_touch'&&info.habits?.chin?.familiar?info.habits.chin.strength:0;
    const seconds=requested==='offer_paw'?7.2:requested==='invite_play'?6.4:3.4+chin*.8;
    const wait=requested==='offer_paw'?0:(info.familiarity>0.35?9:6)+chin*2.4;
    const rest=dog?'chin_rest':quiet?'loaf':'lie';
    const steps=[{ action:intro===action?'look':intro,seconds:2.36,mode:'once' },
      { action,seconds,mode:'once',offer:requested,wait:seconds+wait }];
    if(wait) steps.push({action:'sit',seconds:wait,mode:'hold'});
    steps.push({action:rest,seconds:19+8*info.familiarity,mode:'hold'});
    return steps;
  }

  function mischief(s, id, t, rng = Math.random) {
    // Treat energetic requests as invitations. Never reinterpret an actual
    // care action, a promised trick, or the owner's request to stop.
    if(!s.sleeping&&!s.sick&&['run','dance','hop','joy_turn','play','tease','pounce'].includes(id)){
      const repeated=s.lastInvitation?.id===id&&t-s.lastInvitation.at<18000;
      s.lastInvitation={id,at:t};
      const withdrawn=s.stats.mood<27||s.feeling?.until>t;
      if(s.stats.energy<24||s.waking?.end>t)return 'lie';
      if(withdrawn)return 'slow_blink';
      if(repeated&&rng()<(s.pet.personality==='lazy'?.74:.33))return 'head_tilt';
    }
    if (
      s.pet.breed !== 'husky' ||
      !['sit', 'come', 'run', 'flex_paw', 'hop'].includes(id) ||
      s.sleeping ||
      s.sick ||
      s.waking?.end > t
    )
      return id;
    const repeat = s.lastReplyTrick?.id === id && t - s.lastReplyTrick.time < 25000;
    s.lastReplyTrick = { id, time: t };
    if (repeat || rng() >= 0.12 - 0.07 * clamp((s.life?.bond || 0) / 70)) return id;
    return { sit: 'lie', come: 'head_tilt', run: 'roll', flex_paw: 'wave', hop: 'play_bow' }[id];
  }
  return {
    day,character,avoids,
    learn,
    habits,
    clean,
    pause,
    room,
    wake,
    senses,
    exert,
    ritual,
    intent,
    intentTypes,
    history, startOffer, resolveOffer, answerMotion, wish, opportunity, offerSteps,
    meeting, meetingPose, preference, coach, lessons, prefersSpace,
    mischief, lovieInterest, calendarNote, appointmentStep, appointments, setAppointments, pruneAppointments, markAppointment,
    noteDay,dayPages,dayNote,recover,reassure
  };
});
