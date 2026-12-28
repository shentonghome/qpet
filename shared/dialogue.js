(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./petCore.js'));
  else root.QPetDialogue = factory(root.QPetCore);
})(typeof self !== 'undefined' ? self : this, function (core) {
  'use strict';

  const { mind } = core;
  const confused = {
    siamese: ['head_tilt', '看不懂诶……我挨着你坐好不好？'],
    british: ['look', '唔，这个还是你比较在行。'],
    orange: ['sniff', '这么多……能换几条小鱼干？'],
    american: ['flex_paw', '这些符号会跑吗？我想抓！'],
    husky: ['head_tilt', '汪？'],
    golden: ['wave', '这个我不会，给你加个油！'],
    calico:['twice_rub','我只会蹭蹭。你需要两次吗？'],
    tuxedo:['pretend','等我先观察一下。'],
    ragdoll:['slow_blink','让我在你身边看你做吧。'],
    devon:['ear_scout','咦？这是我还没听过的词。'],
    bichon:['head_tilt','歪歪头，也没想明白。'],
    collie:['listen','我会帮你守着，别忘了歇一歇。'],
    samoyed:['sunny_smile','这可难倒我啦。给你一个笑脸吧！'],
    shiba:['secret_look','唔……我去旁边想一想。'],
    yorkie:['head_tilt','我只懂打扮自己呀。']
  };
  const comfort = {
    siamese: ['rub', '那我靠近一点，陪你歇一会儿。'],
    british: ['look', '这里刚好有个空位。我陪你坐会儿。'],
    orange: ['lie', '这里暖和，分你一半。'],
    american: ['head_tilt', '先不玩了，陪你。'],
    husky: ['lie', '呜……脑袋给你枕。'],
    golden: ['rub', '辛苦啦，靠着我歇一会儿吧。'],
    calico:['rub','靠着你坐一会儿，好吗？'],
    tuxedo:['slow_blink','今天就不捣乱了。我在这儿呢。'],
    ragdoll:['pillow_chin','我的毛很软，给你靠一会儿。'],
    devon:['listen','我听着呢。慢慢说。'],
    bichon:['come','我来啦，给你抱。'],
    collie:['company','这会儿我来守着，你闭上眼睛歇一歇。'],
    samoyed:['rub','我把暖呼呼的这面留给你。'],
    shiba:['lie','一起发会儿呆吧。'],
    yorkie:['chin_rest','我把下巴轻轻搁在这里，陪着你。']
  };
  const tricks = [
    'shake_hands','fortune','keyboard',
    'sit',
    'stand',
    'lie',
    'loaf',
    'dance',
    'stalk',
    'chin_rest',
    'welcome_wag',
    'nuzzle',
    'head_tilt',
    'wink',
    'slow_blink',
    'roll',
    'wave',
    'flex_paw',
    'shake',
    'come',
    'hop',
    'run',
    'wander',
    'yawn',
    'stretch',
    'groom',
    'blep',
    'sharpen_claws',
    'meow',
    'bark'
  ];
  const hard =
    /(?:帮我|给我|请你?|能否|能不能|麻烦|帮忙|^)(?:.{0,10})(?:分析.{0,10}(数据|报表|财报|销售|股票)|数据分析|数学.{0,6}(?:证明|推理|验证)|证明|推导|求解|求导|解方程|验算|写.{0,10}(?:程序|代码|脚本|报告|论文|函数|方案|SQL)|(?:编程|编写|优化|调试).{0,6}(?:代码|程序|函数|算法)|(?:算一下|计算|验证).{0,12}(?:公式|证明|定理|积分|方程)|(?:写|生成|实现).{0,8}(?:算法|爬虫|网站|脚本|接口|代码)|操作电脑|打开.{0,8}(软件|文件)|投资建议|诊断|开药)|(?:calculate|prove|write (?:code|a program)|analy[sz]e the data)/i;
  const distress =
    /好累|太累|累了|有点累|不开心|难过|想哭|伤心|压力|心烦|陪陪我|抱抱我|孤独|难受|焦虑|低落|什么都不想干|做不好|没精神|沮丧|委屈|紧张/;
  const noAction =
    /(不要|不用|不许|别|不想|先不|不能|禁止|不准|不喜欢|不要再|以后再|等一下|忙完|写完|开完会|再说|如果|的时候|明天)/;
  // Only the owner can change these records. The current structured records
  // take precedence over old conversation and over any generated summary.
  function forget(s, text) {
    const everything = /全部|所有|都忘/.test(text);
    const old = s.promises || [];
    const specific = old.filter((p) => text.includes(p.cue));
    let changed = false;
    if (everything || specific.length || /约定/.test(text)) {
      s.promises = everything || !specific.length ? [] : old.filter((p) => !specific.includes(p));
      changed = s.promises.length < old.length;
    }
    if (everything || /习惯/.test(text)) {
      s.habits = {};
      changed = true;
    }
    if (everything || /安排|日程/.test(text)) {
      mind.setAppointments(s,[]);
      changed = true;
    }
    if (everything || /偏好|称呼|名字|叫我/.test(text)) {
      s.preferences = {};
      changed = true;
    }
    if (changed) {
      s.intent = null;
      s.waitToWake = false;
      s.waitingPlay = 0;
      s.afterNap = 0;
    }
    return changed;
  }
  const workDone = /(?:忙完了|下班啦|下班了|写完了|结束了|收工|开完会了|散会了|可以玩了|不用安静了)/;
  const postpone = /(?:忙完|等我|写完|开完会|下班后).{0,16}玩/;
  const silence =
    /(?:我在|我要|正在|我去|等我|工作时|开会时|现在).{0,16}(?:开会|忙|工作|专心|休息|写(?:程序|代码|报告|论文))|开会了|开会中|别闹|安静|别打扰|别吵|不要吵|不想玩|不要玩|不玩了|别陪|别玩|别动|等一下|先别陪|不想.{0,5}玩|先不玩/;
  const negated = /别|不要|不用|不想|不许|不能|不准|别再|先不|下次|不喜欢|不需要|暂时不|停止|以后再/;
  const appointments = /面试|考试|比赛|答辩|汇报|会议/;
  const dateWord=/今天|明天|后天|(?:下|这)?(?:周|星期)[一二三四五六日天]|\d{1,2}月\d{1,2}[日号]/;
  function dateOf(word,t){
    const today=mind.day(t),now=new Date(t);
    if(!word)return;
    let target=today+['今天','明天','后天'].indexOf(word);
    if(/周|星期/.test(word)){
      const monday=today-(now.getDay()+6)%7;
      target=monday+'一二三四五六日'.indexOf(word.slice(-1).replace('天','日'))+(word.startsWith('下')?7:0);
      if(target<today&&!word.startsWith('这'))target+=7;
    }else if(word.includes('月')){
      const [m,d]=word.match(/\d+/g).map(Number),year=now.getFullYear();
      let stamp=Date.UTC(year,m-1,d);
      if(stamp<today*86400000)stamp=Date.UTC(year+1,m-1,d);
      if(new Date(stamp).getUTCMonth()!==m-1||d<1)return;
      target=stamp/86400000;
    }
    if(target>=today&&target<=today+365)return target;
  }
  function schedule(s,text,t,say){
    if(/如果|假如|要是|可能|朋友|同事|他|她|是不是|吗|几号|[?？]|还没|还未|并没|并未|别取消|不要取消|没取消|没改期|没推迟/.test(text))return;
    const named=text.match(appointments)?.[0];
    const outcome=/没(?:有|能)?(?:通过|过关|过了?|考过)|失败了|考砸了|没考上|落选了/.test(text)?'missed':
      /通过了|考过了|过关了|考上了|考得很好|过了[呀啦！!。]*$|成功了|拿到(?:了)?offer|赢了/i.test(text)?'passed':
      /完成了|已完成|结束了|考完了?|面完了?|搞定了|比完了|已办完/.test(text)?'done':'';
    const update=text.match(/(?:改期到?|改到|改成|推到|推迟到|延到|延期到|提前到|改为)(.*)$/);
    const cancel=/取消|不去|不用|没有了|推迟|改期|延期|撤销|忘记|忘了|清除|别再记/.test(text);
    if(!named&&!update&&!outcome)return;
    if(!named&&!update&&!/^(?:我|已经|我已经|终于|我终于)?(?:通过了|过了|没通过|没过|考完了|考过了|面完了|已完成|完成了|考上了)[呀啦哇！!。]*$/.test(text))return;
    const today=mind.day(t),rows=mind.appointments(s,today);
    const date=(update?update[1]:text).match(dateWord)?.[0];
    const before=update?text.slice(0,update.index).match(dateWord)?.[0]:date;
    const target=dateOf(date,t),previous=dateOf(before,t);
    const clarify=()=>say(['head_tilt','你说的是哪一天的哪件事呀？']);
    if(date&&!target||before&&!previous)return clarify();
    let candidates=rows.filter(p=>(!named||p.event===named)&&(!before||p.day===previous));
    if(outcome&&!update&&!cancel){
      if(!named||candidates.length>1)candidates=candidates.filter(p=>p.day===today);
      if(!named&&candidates.length>1){
        const last=candidates.filter(p=>p.pm&&t>=p.sentAt&&t-p.sentAt<15*60000)
          .sort((a,b)=>b.sentAt-a.sentAt)[0];
        if(last)candidates=[last];
      }
      if(candidates.length>1)return clarify();
      if(!candidates.length)return;
      const item=candidates[0];
      mind.setAppointments(s,rows.filter(p=>p!==item));
      mind.noteDay(s,outcome,t,item.event);
      if(outcome==='passed'){
        const joy=feeling(s,t,'分享喜讯');
        mind.intent(s,t,'celebrate',{duration:35,emotion:'happy'});
        return say(joy.quiet?['slow_blink','听见啦，替你开心。靠在一起庆祝一下吧。']:
          ['joy_turn','太好啦！我也开心得转圈圈。']);
      }
      if(outcome==='missed'){
        feeling(s,t,'需要安慰');
        mind.intent(s,t,'comfort_owner',{explicit:true,duration:180});
        return say(comfort[s.pet.breed]);
      }
      return say(['stretch','辛苦啦，一起伸个懒腰吧。']);
    }
    if(cancel&&(!update||!date)){
      if(!named&&!update)return;
      if(candidates.length!==1&&!/所有|全部/.test(text))return clarify();
      mind.setAppointments(s,rows.filter(p=>!candidates.includes(p)));
      return say(['slow_blink','嗯，我不会再提醒啦。']);
    }
    if(!date||!target||/没有|别记|不需要|不想|不用|昨天|成绩|结果/.test(text))return;
    if(update&&(candidates.length>1||!named&&!candidates.length||before&&!candidates.length))return clarify();
    const event=named||candidates[0].event;
    const existing=rows.find(p=>p.event===event&&p.day===target);
    if(update&&existing&&existing!==candidates[0])return clarify();
    if(!existing){
      const next=update?rows.filter(p=>p!==candidates[0]):rows;
      if(next.length>=24)return say(['head_tilt','日程记满啦，先帮我整理一下好吗？']);
      mind.setAppointments(s,[...next,{event,day:target,at:t}]);
    }else mind.setAppointments(s,rows);
    mind.intent(s,t,'comfort_owner',{explicit:true});
    if(distress.test(text)){
      feeling(s,t,'需要安慰');
      return say(comfort[s.pet.breed],false);
    }
    if(!update&&date==='明天')return say(['rub','明天'+event+'呀。今晚陪你早点休息。'],false);
    return say(['slow_blink','记下这一天啦，到时候给你加油！']);
  }
  // Let an explicit invitation go through immediately, including a repeat.
  // An open-ended invitation alternates the two little routines.
  function personalCue(s, text, t) {
    const breed=s.pet.breed;
    if (breed!=='calico' && breed!=='tuxedo') return;
    const moves=core.getBreed(breed).personalMoves;
    const previous=s.recentActions?.findLast(id=>Object.hasOwn(moves,id));
    let reply;
    if(breed==='calico'){
      const pose=['pretty_pose','这边有颗美人痣，拍到了吗？'];
      const tidy=['cheek_fluff','等一下，这边还有一撮毛没理好。'];
      if(/理理?脸|洗洗?脸|理理毛|整理.*毛|补个?妆/.test(text)) reply=tidy;
      else if(/美人痣|摆个?美人姿|摆个?造型|拍[张个]?照|摆个?pose/i.test(text)) reply=pose;
      else if(/大美女|臭美|真漂亮|好漂亮|最漂亮|真美|好美|真好看|美美哒/.test(text))
        reply=previous==='pretty_pose'?tidy:pose;
    }else{
      const catchAir=['air_catch','这次一定能逮住……咦？'];
      const inspect=['paw_mystery','嘘。刚才它自己动了一下。'];
      if(/谁动.*爪|查查.*爪|检查.*爪|爪子.*秘密/.test(text)) reply=inspect;
      else if(/扑空气|扑小?虫|抓小?虫|抓空气/.test(text)) reply=catchAir;
      else if(/搞个?怪|整[个点]?活|耍个?宝|逗我笑|发个?神经/.test(text))
        reply=previous==='air_catch'?inspect:catchAir;
    }
    if(!reply) return;
    const cmd=core.parseCommand(text);
    if(cmd && !(cmd==='groom' && reply[0]==='cheek_fluff')) return; // “大美女，先喝水” is a care request.
    if(negated.test(text)||noAction.test(text)||s.sleeping||s.sick||s.doze||
       s.waking?.end>t||mind.senses(s,t).quiet)
      return ['slow_blink','嗯，我听到啦。'];
    return reply;
  }
  // A short-lived reading of the owner's message, separate from the
  // companion's own mood. Neither a personality label nor a daily XP source.
  function feeling(s,t,kind) {
    const prev=s.ownerFeeling;
    const repeated=prev?.kind===kind&&prev.until>t;
    s.ownerFeeling={kind,until:t+180000};
    if(kind!=='需要安慰'&&!repeated&&!s.sleeping&&(!s.lastSharedJoy||t-s.lastSharedJoy>90000)){
      s.stats.mood=Math.min(100,s.stats.mood+(kind==='分享喜讯'?3:2));
      s.lastSharedJoy=t;
    }
    return {repeated,quiet:s.sleeping||s.sick||s.stats.energy<32||s.stats.mood<28||
      s.feeling?.until>t||s.preferences?.quiet||s.waking?.end>t};
  }

  function read(s, text, t) {
    const breed = s.pet.breed;
    const say = (response, strict = true) => ({ response, strict });
    const cleaned = text.replace(/[，。！～、,“”‘’：:!?「」\s]/g, '');
    const explicit = { explicit: true };
    const meeting=/开会|会议/.test(cleaned);
    if(meeting && /撤销|取消|忘[记掉]|恢复原来|不再需要/.test(cleaned)&&
       /约定|安静|陪伴|趴下|别叫|习惯|规矩/.test(cleaned)){
      mind.coach(s,{meet:''});
      if(s.intent?.type==='quiet')s.intent=null;
      return say(['slow_blink','好，开会时的约定已经取消了。']);
    }
    if(meeting&&/(?:时|时候|以后|每次|下次)/.test(cleaned)&&
       /别叫|不要叫|别出声|安静|趴着|趴下|坐好|猫面包|别吵|别打扰/.test(cleaned)&&
       !/如果|假如|朋友|同事|[他她]在/.test(cleaned)){
      const cat=core.getBreed(breed).species==='cat';
      const meet=cat&&/猫面包/.test(cleaned)?'loaf':/坐好|坐着/.test(cleaned)?'sit':'lie';
      mind.coach(s,{meet});
      return say(['slow_blink','记住了，你开会时我会安静'+({loaf:'收起小爪子',sit:'坐好',lie:'趴好'})[meet]+'。']);
    }
    if(s.corrections?.meet&&/^(我|现在|我现在|我正在|我在|我要|我去|我开始)?(开会中|开会了?|正在开会|在开会|会议开始了)[哦啊啦呀]?$/.test(cleaned)){
      mind.intent(s,t,'quiet',{...explicit,duration:3600});
      s.corrections.until=t+3600000;
      return say([mind.meetingPose(s),'我就在这里。']);
    }
    if(/^(?:我|已经|我已经)?(?:开完会了?|散会了?|忙完了?|下班了?|有空了?)/.test(cleaned)){
      const c=s.corrections||={};
      c.freeUntil=t+15*60000;
      if(c.until>t&&s.intent?.type==='quiet')s.intent=null;
      c.until=0;
    }
    const less=cleaned.match(/^(?:以后|请你|你)?(?:少|不要总|别老|别总|少一点)(?:跟我|找我|让我|主动)?(击掌|邀玩|玩耍|邀我玩|求摸摸|蹭我)/);
    if(less){
      mind.coach(s,{less:less[1]==='击掌'?'offer_paw':/摸|蹭/.test(less[1])?'seek_touch':'invite_play'});
      return say(['slow_blink','嗯，我会少主动邀请你做这件事。']);
    }
    if(/^(?:恢复|撤销|取消)(?:原来的?)?(?:邀请频率|少邀请|减少邀请|邀请偏好)$/.test(cleaned)){
      mind.coach(s,{less:''});return say(['slow_blink','好，像以前一样。']);
    }
    if (/^请?(?:你|能不能)?(?:(?:我?想|好想)?听听?(?:猫咪|你)?的?)?(?:给我)?(?:来|打)?个?(?:呼噜+|咕噜咕噜|purr)(?:声|一下|一会儿)?(?:吧|好吗|吗|呀)?[？~]*$/i.test(cleaned))
      return { cmd: 'purr' };
    const note=schedule(s,text,t,say);
    if(note)return note;
    if (
      /^(请|帮我|你)?(忘记|忘了|取消|清除|撤销|别再记)/.test(cleaned) &&
      !/^(忘了|忘记)(吃饭|喝水|带伞)/.test(cleaned)
    ) {
      return say(
        forget(s, cleaned) ? ['slow_blink', '好，这件事以后不提啦。'] : ['head_tilt', '你想取消哪件约定呀？']
      );
    }
    const nickname = cleaned.match(
      /^(?:以后|你可以|记得)?(?:就)?叫我([\p{L}\p{N}·]{1,12}?)(?:吧|就好|好了)?$/u
    );
    if (nickname && !/起床|睡觉|吃饭|喝水|工作|醒/.test(nickname[1])) {
      (s.preferences ||= {}).owner = nickname[1];
      return say(['head_tilt', `好呀，${nickname[1]}！`]);
    }
    if (/怎么称呼我|我叫什么|你叫我什么/.test(text) && s.preferences?.owner)
      return say(['look', s.preferences.owner + '呀！']);
    const pact = cleaned.match(
      /(?:以后|每次|下次|只要)(?:我)?(?:一)?(?:说|喊|叫)(.{1,20}?)(?:你就|就跟我|就和我|就|你|改成|改为)(.{1,18})/
    );
    if (pact) {
      const action = core.parseCommand(pact[2]);
      if (
        !tricks.includes(action) ||
        !core.getBreedToolActions(breed).includes(action) ||
        core.speciesCommand(breed, action) !== action
      )
        return say(confused[breed]);
      s.promises = [
        ...(s.promises || []).filter((p) => p.cue !== pact[1]),
        { cue: pact[1], action, at: t }
      ].slice(-8);
      return say(['slow_blink', `记住啦，听到「${pact[1]}」我就${core.ACTIONS[action].name}！`]);
    }
    if (
      /(?:以后|总是|经常|老是|频繁|别再|不喜欢|不要|少|不用|别).{0,10}(提醒|打扰|唠叨)|恢复提醒|继续提醒|允许提醒/.test(
        text
      )
    ) {
      const quiet = !/(可以|继续|恢复|记得|允许|要多).{0,6}提醒/.test(text);
      (s.preferences ||= {}).quiet = quiet;
      return say(['slow_blink', quiet ? '好，我会少打扰你。' : '好，又能提醒你啦。']);
    }
    if (/先睡|睡吧|睡觉/.test(text) && /等我叫|叫你再醒/.test(text) && !negated.test(text))
      return { cmd: 'sleep', wait: true };
    const cue = s.promises?.find(
      (p) =>
        p.cue === cleaned && tricks.includes(p.action) && core.getBreedToolActions(breed).includes(p.action)
    );
    if (cue) {
      if (workDone.test(cleaned)) {
        s.intent = null;
        s.waitingPlay = 0;
      }
      return { cmd: cue.action, agreed: true };
    }
    if (!negated.test(cleaned) && /^(再来一次|再来一个|再做一遍|再来一遍)|刚才.{0,14}再来/.test(cleaned)) {
      const last = [s.activity, ...(s.recentActions || []).slice().reverse()].find((id) => tricks.includes(id));
      return last ? { cmd: last, agreed: true } : say(['head_tilt', '嗯？你想看哪个呀？']);
    }
    if (
      workDone.test(cleaned) &&
      !/(?:写完了|忙完了|开完会了).{0,5}再玩/.test(text) &&
      !/(?:还没|没写完|别|不想|不要|之后|再说|如果|明天|等我|还要)/.test(text)
    ) {
      s.intent = null;
      if (s.waitingPlay > t || mind.habits(s, t).play?.familiar) {
        s.waitingPlay = 0;
        return say(['invite', '现在可以陪我玩了吗？']);
      }
      return say(
        mind.habits(s, t).highfive ? ['flex_paw', '收工！来碰个爪。'] : ['stretch', '辛苦啦，一起伸个懒腰吧。'],
        false
      );
    }
    if (/^(先)?(?:别|不要)睡[觉了啦吧啊哦～！!。]*$/.test(cleaned)) return { cmd: 'wake' };
    if (/^(?:先)?(?:不要|别|不用)(?:再)?(?:叫|喊)醒/.test(cleaned)) {
      s.waitToWake = !!s.sleeping;
      return say(['slow_blink', '嗯……']);
    }
    const tired = (distress.test(text)||/想被安慰|安慰我|需要安慰|有些失落|今天好难|想要抱抱|想要贴贴/.test(text))&&
      !/不(?:再|那么)?(?:难过|伤心|累|难受)了|不用安慰|别安慰/.test(text);
    if (
      hard.test(text) &&
      !negated.test(text) &&
      (/帮我|请你|给我|麻烦|能否|能不能/.test(text) ||
        (!tired && !/我在|我要|我刚|今天我|正在|刚刚|忙着|写完/.test(text)))
    ) {
      mind.intent(s, t, 'watch', { emotion: 'puzzled', duration: 12 });
      return say(confused[breed]);
    }
    if (postpone.test(text) || silence.test(text)) {
      s.waitingPlay = postpone.test(text) ? t + 12 * 3600000 : 0;
      s.afterNap = 0;
      const minutes = Number(text.match(/(\d{1,2})\s*分钟/)?.[1]);
      mind.intent(s, t, 'quiet', {
        ...explicit,
        duration: minutes ? minutes * 60 : /开会|写完|忙完/.test(text) ? 3600 : 300
      });
      if (/工作|开会|写|忙|专心/.test(text)) mind.learn(s, 'company', t);
      return say(['slow_blink', tired ? '好，我在这里陪你。' : '好，我会轻轻的。']);
    }
    if(!tired&&/我.{0,6}(?:好开心|好高兴|超开心|很开心|成功了|通过了|升职了|考上了|上岸了|拿到.{0,5}(?:奖|offer)|获奖了|做到了)|有个好消息|终于.{0,6}(?:成功|完成|做完|搞定|过了)|今天真开心/i.test(text)&&
        !/没有|没能|不太|没那么|并不|还没|如果|要是|失败/.test(text)){
      const {quiet,repeated}=feeling(s,t,'分享喜讯');
      mind.intent(s,t,'watch',{duration:35,emotion:'happy'});
      if(quiet)return say(['slow_blink','听见啦，替你开心。靠在一起庆祝一下吧。'],false);
      if(repeated)return say(['wink','这么开心，再跟我讲讲呀。'],false);
      const celebrate=s.pet.personality==='lazy'?'head_tilt':s.stats.mood>=52?'joy_turn':'rub';
      return say([celebrate,celebrate==='joy_turn'?'太好啦！我也开心得转圈圈。':'这份开心也分到我这儿啦。'],false);
    }
    const personal=!tired && personalCue(s,cleaned,t);
    if(personal) return say(personal);
    if (/真棒|好乖|好聪明|好厉害|做得好|太棒了|真能干|你好可爱|好漂亮|你最棒|喜欢你/.test(text) && !tired && !negated.test(text)) {
      const {quiet,repeated}=feeling(s,t,'得到夸奖');
      if(quiet||repeated)return say([quiet?'slow_blink':'wink',quiet?'听见了，心里暖暖的。':'再夸就要害羞啦。'],false);
      mind.intent(s, t, 'watch', {
        duration: 15,
        style: breed === 'golden' ? 'eager' : 'normal',
        emotion: breed === 'british' ? 'proud' : 'happy'
      });
      return say(
        {
          golden: ['wave', '听见啦！还要再来一次吗？'],
          husky: ['head_tilt', '嗷？是在夸我吗！'],
          british: ['slow_blink', '哼……当然啦。'],
          siamese: ['rub', '那，再摸一下嘛。'],
          orange: ['sniff', '有没有小鱼干奖励？'],
          american: ['wink', '嘿嘿，看见了吧！'],
          calico:['twice_rub','再夸一句好不好？'],
          tuxedo:['pretend','哼哼，早就算好啦。'],
          ragdoll:['pillow_chin','最喜欢听你这么说了。'],
          devon:['ear_scout','两只耳朵都听见啦！'],
          bichon:['dance_steps','高兴得停不下来啦。'],
          collie:['herd_watch','下次我也会好好看着。'],
          samoyed:['sunny_smile','笑一个给你看！'],
          shiba:['secret_look','才没有开心得摇尾巴呢。'],
          yorkie:['parade','那我再给你看看这一边。']
        }[breed],
        false
      );
    }
    if (tired) {
      mind.intent(s, t, 'comfort_owner', { ...explicit, duration: 180 });
      s.afterNap = 0;
      const {quiet,repeated}=feeling(s,t,'需要安慰');
      if(quiet)return say(['slow_blink','我在呢。我们一起歇一会儿。'],false);
      if(repeated)return say(['company','不用急，我就在这里。'],false);
      if(/贴贴|靠近|抱抱/.test(text)&&s.stats.mood>42)
        return say(['nuzzle','靠过来一点。今天辛苦啦。'],false);
      return say(comfort[breed], false);
    }
    if (
      /^(好|来吧|玩吧|可以|好呀|一起玩|走吧)$/.test(cleaned) &&
      s.intent?.type === 'invite_play' &&
      s.intent.until > t
    )
      return { cmd: core.getBreed(breed).species === 'dog' ? 'play' : 'tease' };
    if (
      (negated.test(text) || noAction.test(text)) &&
      (/摸|拍|挠|爪|喝|吃|击掌|跑|玩|睡|叫|闹/.test(text) || core.parseCommand(text.replace(noAction, '')))
    )
      return say(['slow_blink', '嗯，我听到啦。']);
    if (
      /^(?:我|主人)(?:刚|已经|想|正在|还没|要去)?.{0,2}(吃饭|喝水|睡觉|看病|洗澡|吃药)/.test(text) ||
      /提醒我|你.{0,3}(饿|渴|吃饭|喝水|生病).*[吗没？?]/.test(text)
    )
      return { converse: true };
    if (/^(?:早安|早上好|我回来了)/.test(text) && mind.habits(s, t).highfive?.familiar)
      return say(['flex_paw', '早安，老规矩！']);
    return {};
  }
  function petLine(line, breed) {
    const s = String(line || '').replace(/^\s*『[^』\n]{1,120}』\s*(?=\S)/u,'').replace(/[（(][^（）()\n]{1,80}[）)]/g,'').trim();
    if (!s) return '';
    if (
      s.length > 240 ||
      /```|作为(?:一个)?(?:AI|人工智能)|(?:第一步|步骤一|证明如下|数据表明|分析如下|解题思路)|(?:^|\n)1[.、]|\\(?:begin|frac)|function\s*\w*\(|<think>|^#{1,3}\s/i.test(
        s
      )
    )
      return confused[breed][1];
    return core.petText(s);
  }

  return { read, petLine };
});
