(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./platform.js'),require('./petCore.js'));
  else root.QPetAgency=factory(root.QPetPlatform,root.QPetCore);
})(typeof self!=='undefined'?self:this,function(platform,core){
'use strict';
const {scores}=platform;
const signals = ['none', 'pet', 'highfive', 'play', 'found', 'chat'];
const emotions = ['gentle', 'curious', 'happy', 'sleepy', 'puzzled', 'proud', 'hopeful', 'wary', 'relieved', 'bashful', 'disappointed'];
const focus = ['owner', 'toy', 'ambient'];
const invitations = { seek_touch: 'pet', offer_paw: 'highfive', invite_play: 'play' };
const expressionSchema = {
  emotion: { type: 'string', enum: emotions, description:'可在安静姿势里表达试探 wary、放松 relieved、害羞 bashful 或小失落 disappointed' },
  attention: { type: 'string', enum: focus },
  strength:{type:'number',minimum:.2,maximum:1,description:'动作和表情的力度'},
  paw:{type:'integer',enum:[-1,1],description:'挥爪、伸爪或扒屏先用哪只爪，左负右正'},
  direction:{type:'number',minimum:-1,maximum:1,description:'走跑或望向哪侧，左负右正，0 正前'},
  speed:{type:'number',minimum:.75,maximum:1.25,description:'步频或出手速度，1 自然'},
  tilt:{type:'number',minimum:-12,maximum:12,description:'轻歪头的度数，左负右正'}
};
const occasions=['returned','present','pet','play','chat'];
const schema = {
  wish:{type:'string',description:'可选，留给之后的小心愿，16 字内，不含命令或隐私'},
  revisit:{type:'string',enum:occasions,description:'等主人回来/空闲/抚摸/玩耍/说话后再考虑这个心愿'},
  onReply: {type:'string',description:'等到指定回应再做的单次动作 ID'},
  onTimeout: {type:'string',description:'没有回应时安静收尾的动作 ID'},
  goal: { type: 'string', description: '可见的小目标，12字内。仅写想做的事。' },
  watch: { type: 'string', enum: signals, description: '希望观察的回应，可留空' },
  score: { type: 'string', enum: scores, description: '可选氛围。默认 auto，tea 晨光，clover 乡间，ripple 湖上，kite 和 socks 玩耍，rainbloom 和 mist 听雨，ember 炉边，snowglass 初雪，drift 和 moonmilk 睡前，candle 庆祝' }
};
const choose = (list, val) => list.includes(val) ? val : null;
const watches = args => args?.watch!=='none' && signals.includes(args?.watch);
// The body has already validated species, duration, cooldowns and action
// budget. Only attach performance hints to the surviving steps.
function arrange(plan, calls) {
  const chat = plan.planKind === 'chat';
  const list = calls.filter(c => !c.badArgs && c.name === (chat ? 'do_action' : 'plan_actions') && c.args);
  const performed = plan.steps.filter(s => !s.autoQuiet);
  if (!performed.length) return;
  const candidates = list.flatMap(c => (chat ? [c.args] : Array.isArray(c.args.steps) ? c.args.steps : [])
    .filter(x => x && typeof x.action === 'string').map(step => ({ step, parent: c.args })));
  let lead;
  for (const step of performed) {
    const i = candidates.findIndex(c => c.step.action === step.action);
    if (i < 0) continue;
    const { step: original, parent } = candidates.splice(i, 1)[0];
    // A chat may contain several do_action calls. The invitation often comes
    // after an approach with no observation fields of its own.
    if(!lead || (!watches(lead)&&watches(parent)))lead=parent;
    const emotion = choose(emotions, original.emotion) || choose(emotions, parent.emotion);
    const attention = choose(focus, original.attention) || choose(focus, parent.attention);
    const paw=original.paw??parent.paw;
    const tone={};
    for (const key of ['strength','direction','speed','tilt']) {
      const value=original[key]??parent[key];
      if(!Number.isFinite(value))continue;
      const {minimum,maximum}=expressionSchema[key];
      tone[key]=Math.min(maximum,Math.max(minimum,value));
    }
    if([-1,1].includes(paw))tone.paw=paw;
    if(emotion||attention||Object.keys(tone).length)step.tone={emotion,attention,...tone};
  }
  if (!lead) return;
  const goal = typeof lead.goal === 'string' ?
    Array.from(lead.goal.replace(/[^\p{L}\p{N} ]/gu, '').trim()).slice(0, 16).join('') : '';
  const watch = choose(signals, lead.watch) || 'none';
  const score = choose(scores, lead.score);
  if (score && score !== 'auto') performed[0].score = score;
  const revisit=choose(occasions,lead.revisit);
  const wish=revisit&&typeof lead.wish==='string'?
    Array.from(lead.wish.replace(/[^\p{L} ]/gu,'').trim()).slice(0,16).join(''):'';
  if (!goal && watch === 'none' && !wish) return;
  const bid = Object.hasOwn(invitations, lead.intent) ? lead.intent : '';
  plan.attempt = {goal, watch, bid};
  if(wish)Object.assign(plan.attempt,{wish,revisit});
  if(watch!=='none'){
    for(const key of ['onReply','onTimeout']){
      const id=lead[key];
      if(typeof id==='string'&&Object.hasOwn(core.ACTIONS,id)&&core.ACTIONS[id].kind==='once')
        plan.attempt[key]=id;
    }
  }
  const {onReply,onTimeout}=plan.attempt;
  const conditional=!!(onReply||onTimeout);
  const offer=bid&&invitations[bid]===watch;
  if(!offer&&!conditional)return;
  // Only an actual outstretched paw or an actual hiding place can be tapped.
  // In particular, never turn an approach into a successful high-five when
  // the paw step was rejected for species, fatigue or the action budget.
  const anchors={highfive:['flex_paw','shake_hands'],found:['hide_box'],
    pet:['rub','nuzzle'],play:['invite','play_bow']};
  const visible=performed.filter(s=>s.action!==onReply&&s.action!==onTimeout);
  const anchor=visible.find(s=>anchors[watch]?.includes(s.action)) ||
    (watch==='highfive'||watch==='found'?null:visible.at(-1));
  if(!anchor) {
    plan.attempt={goal,watch:'none',bid:''};
    if(!conditional)return;
  } else {
    if(offer)anchor.offer=bid;
    // A usual paw flick lasts only two seconds. Keep the paw clickable for
    // the full invitation instead of accepting a tap on a seated animal.
    if(watch==='highfive')anchor.seconds=6;
    anchor.wait=Math.max(offer||watch==='highfive'?6:9,anchor.seconds||0);
    if(conditional)anchor.awaitResponse=true;
  }
  if(conditional){
    // The two outcomes belong exclusively to followUp. Remove even a
    // premature copy of an outcome in the model's approach sequence.
    plan.steps=anchor?visible.slice(0,visible.indexOf(anchor)+1):visible;
  }
  const used=plan.steps.reduce((sum,s)=>sum+(s.seconds||0),0);
  if(conditional){
    const rest=Math.max(plan.steps.length?0:6,anchor?anchor.wait-(anchor.seconds||0):0,
      (plan.windowSec||0)-used);
    if(rest>0)plan.steps.push({action:'sit',mode:'hold',seconds:rest,autoQuiet:true});
    plan.total=used;
    plan.windowSec=used+rest;
  }else if(watch==='highfive'){
    plan.windowSec=Math.max(plan.windowSec||0,used);
  }
}

// A proposal is not a memory. Keep only recent enacted attempts per animal,
// never the owner's words, and do not write the model's goals to the save.
const sessions = new WeakMap();
// An encountered guest is a fact, not a command. Only the renderer that
// actually staged it reports the ending. The next normal request may use
// this memory, without waking the planner, recording input or granting XP.
const visitors=new WeakMap();
const endings={
  peek:'主人提前点开盒子，盖子慢慢打开，小伙伴探头。你没有受惊', settle:'盒盖突然打开，你吓了一跳。主人帮忙安抚了你',
  surprise:'盒盖自己弹开，你吓了一跳又慢慢放松', found:'主人一下就找到了藏起来的小伙伴',
  retry:'主人找了两次，第一次猜错。你看向正确的藏身处，主人第二次才找对', tracked:'你自己找到了躲起来的小伙伴',
  beckon:'主人招了招手，小伙伴飞来绕了一圈', send:'主人轻轻送走了停在你身上的小伙伴',
  perched:'小伙伴飞来在你身上停了一会儿', startled:'主人点了还在吃玉米的斑鸠，把它提前吓飞了。你回头看了主人一眼',
  chased:'你盯着斑鸠吃玉米，忍不住扑了一下，斑鸠飞走了', watched:'你安静地看着斑鸠吃完玉米飞走了'
};
// Facts only, keyed by the same resolution ids used by the touch handler.
const episodes={
  biscuitChick:['小鸡追着饼干跑','主人接住饼干，小鸡慢慢探头','主人点了追饼干的小鸡'],
  lotusFrog:['青蛙从荷叶上跳起来，溅起水花','主人点了青蛙，它改跳另一片荷叶','主人点了青蛙，水面泛起波纹'],
  icePenguin:['企鹅在冰上转了两个圈','主人让企鹅慢慢刹车','企鹅旋转时主人点了它'],
  thiefMouse:['怪盗鼠的帽子落到了你头上','主人提前拦下帽子，帽子落在地上','主人点了小鼠或帽子，帽子落在你头上'],
  hatchling:['小恐龙从蛋壳里探头','主人轻轻点了蛋壳，小恐龙慢慢出来了','小恐龙破壳时主人点了它'],
  peonyWing:['蝴蝶飞到你的胸前，花瓣落下来','主人给你拍了照，蝴蝶停在耳边','主人按下快门，蝴蝶飞走了'],
  moonMoth:['月光蛾点亮星星，你闭起眼睛休息','主人把月光蛾招到你脸旁','主人点了月光蛾，星星亮起来'],
  puffSeed:['绒球落在鼻尖，你打了个喷嚏','主人提前吹走了蒲公英','主人帮你吹散了种子'],
  honeyBee:['小蜜蜂沿路开花，飞到蝴蝶结旁','主人点了蜜蜂，花提前开了','主人点了送蝴蝶结的蜜蜂']
};
const tasks={hayVole:'找到小田鼠',oakSquirrel:'给松鼠挑出橡果',woolly:'选对羊圈的门',snowFox:'循脚印找到雪狐',leafHog:'找到落叶里的刺猬'};
function encounterText({guest,outcome}){
  const activity=tasks[guest];
  if(activity){
    const prefix=({found:'主人一下就帮你',retry:'主人试了两次才帮你',tracked:'你自己'})[outcome];
    if(prefix)return prefix+activity;
  }
  const event=episodes[guest];
  if(event)return event[['beckon','peek'].includes(outcome)?1:['settle','send'].includes(outcome)?2:0];
  return endings[outcome];
}
function rememberVisitor(s,breed,guest,outcome,now){
  if(!s?.pet||breed!==s.pet.breed||s.sleeping||s.sick||s.preferences?.quiet||
    typeof guest!=='string'||!Object.hasOwn(platform.guests,guest)||
    typeof outcome!=='string'||!Object.hasOwn(endings,outcome)||!Number.isFinite(now))return false;
  visitors.set(s,{guest,outcome,at:now});
  if(['settle','surprise'].includes(outcome))core.mind.recover(s,now,outcome==='settle');
  if(guest==='dove'&&['watched','chased','startled'].includes(outcome)||
     !episodes[guest]&&!tasks[guest]&&['settle','surprise'].includes(outcome))
    core.mind.noteDay(s,outcome,now);
  return true;
}
function visitorMemory(s,t){
  const v=visitors.get(s);
  if(!v)return '';
  if(t<v.at||t-v.at>8*60000){visitors.delete(s);return '';}
  return '【刚经历过的相遇】'+platform.guests[v.guest]+'。'+encounterText(v)+'。若被问起，按上述真实经过用第一人称回答，不要杜撰动作、原因或次数。\n';
}
// One private intention per companion. Only execution can create it. Reading
// a prompt or queuing a speculative plan never counts as fulfilling a wish.
const wishes=new WeakMap();
function wishAt(s,t){
  const w=wishes.get(s);
  if(!w)return;
  if(t<w.at||t-w.at>2*3600000||(w.ready&&t-w.ready>5*60000))wishes.delete(s);
  else return w;
}
function sensed(s,signal,t){
  const w=wishAt(s,t);
  if(w&&!w.ready&&w.revisit===signal&&t>w.at)w.ready=t;
}
function reflection(s,t){
  const w=wishAt(s,t);
  const facts=core.mind.history(s.life?.exchanges,t);
  const observations=[];
  if(w?.ready)observations.push('你之前想「'+w.wish+'」，等到了 '+w.revisit+'。这只是心愿，尚未实现。结合现在的情形，自己决定是否继续。');
  if(facts.length){
    const names={offer_paw:'击掌',seek_touch:'摸摸',invite_play:'玩耍'};
    const trail=facts.map(e=>names[e.kind]+(e.answered?'有回应':'没等到')).join('、');
    observations.push('你最近发出的邀请（由早到晚）'+trail+'。没等到不代表拒绝，不要追着讨回应。');
  }
  return observations.length?observations.join('\n')+'\n':'';
}
function recent(s, t) {
  const rows = (sessions.get(s) || []).filter(row => t >= row.at && t - row.at < 30 * 60000);
  for (const row of rows)
    if (!row.result && t >= row.until) row.result = row.watch === 'none' ? '结束' : '未观察到回应';
  return rows;
}
function performed(s, timeline, step, t) {
  if(step.autoQuiet||!core.ACTIONS[step.action])return;
  if(!timeline.considered&&(timeline.source==='llm'||timeline.attempt||timeline.reply!==undefined)){
    timeline.considered=true;
    const prior=wishAt(s,t);
    if(prior?.ready)wishes.delete(s);
    const {wish,revisit}=timeline.attempt||{};
    if(wish&&revisit&&(!prior||prior.ready))wishes.set(s,{wish,revisit,at:t});
  }
  if(!timeline.attempt)return;
  // An approach is not an invitation yet. Only start observing once the
  // designated gesture has actually reached the screen.
  if ((timeline.attempt.onReply||timeline.attempt.onTimeout)&&!step.awaitResponse) return;
  if (!timeline.observation) {
    const rows = recent(s, t);
    const previous = rows.at(-1);
    if (previous && !previous.result) previous.result = '换了计划';
    timeline.observation = { ...timeline.attempt, at: t, until: Math.min(t+180000,
      Math.max(t+12000, (timeline.windowEnd||t)+2000)), actions: [] };
    sessions.set(s, [...rows.slice(-2), timeline.observation]);
  }
  const row = timeline.observation;
  if (!row.result && row.actions.length < 8) row.actions.push(step.action);
  if(!row.result&&step.awaitResponse&&!row.armed){
    row.armed=true;
    row.until=t+1000*step.wait;
  }
}
function observe(s, signal, t) {
  sensed(s,signal,t);
  const row = recent(s, t).at(-1);
  if (!row || ![...signals, 'other','quiet','blocked'].includes(signal)) return;
  if(row.result){
    // Repeated strokes are one answer, not a reason to lose it or play it twice.
    if(signal!==row.watch||row.result!=='实际回应 '+signal)row.armed=false;
    return;
  }
  if(row.bid&&s.pendingOffer?.at===row.at&&s.pendingOffer.kind===row.bid)
    core.mind.resolveOffer(s,t,signal,signal!==row.watch);
  row.respondedAt=t;
  row.result = signal === 'other' ? '被其他操作打断' : signal === 'quiet' ? '进入勿扰'
    : signal === 'blocked' ? '动作受限' : '实际回应 ' + signal;
}
function interacted(s, id, part, res, t) {
  if (!res?.ok) return;
  observe(s, ['highfive','handshake'].includes(res.touch?.style) ? 'highfive' :
    id === 'hide_box' && part === 'found' ? 'found' :
    ['pet','pat'].includes(id) ? 'pet' :
    ['play','tease',...core.toyActions].includes(id) ? 'play' : 'other', t);
}
// Consume at most one contingent gesture. Recheck at execution, even when a
// different pet, a cooldown or an interruption changed what is possible.
function followUp(s,t){
  const row=recent(s,t).at(-1);
  if(!row?.armed||!row.result)return null;
  row.armed=false;
  const timeout=row.result==='未观察到回应';
  const id=timeout?row.onTimeout:row.result==='实际回应 '+row.watch?row.onReply:null;
  if(!id||s.sleeping||s.sick||s.preferences?.quiet||t-(row.respondedAt||row.until)>15000)return null;
  if(timeout&&!['slow_blink','look','head_tilt','yawn','ear_scout','secret_look','wink'].includes(id))return null;
  const checked=core.normalizePlanSteps([{action:id}],{state:s,breed:s.pet.breed,now:t,windowSec:14,
    maxSteps:1,autonomous:true});
  return checked.steps[0]||null;
}
function summary(s, t, includeVisitor=true) {
  const rows = recent(s,t);
  const insight=(includeVisitor?visitorMemory(s,t):'')+reflection(s,t);
  if (!rows.length) return insight;
  const brief = rows.map(r => ({
    秒前: Math.round((t-r.at)/1000), 目标:r.goal || undefined, 已做:r.actions,
    等待:r.watch === 'none' ? undefined : r.watch, 结果:r.result || '尚无反馈'
  }));
  return insight+'【近期尝试，仅作回忆】' + JSON.stringify(brief) + '\n';
}
return { schema, expressionSchema, arrange, performed, observe, interacted, followUp, sensed, summary, rememberVisitor, visitorMemory };
});
