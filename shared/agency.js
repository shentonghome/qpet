(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./platform.js'),require('./petCore.js'));
  else root.QPetAgency=factory(root.QPetPlatform,root.QPetCore);
})(typeof self!=='undefined'?self:this,function(platform,core){
'use strict';
const {scores}=platform;
const signals = ['none', 'pet', 'highfive', 'play', 'found', 'chat'];
const emotions = ['gentle', 'curious', 'happy', 'sleepy', 'puzzled', 'proud', 'hopeful'];
const focus = ['owner', 'toy', 'ambient'];
const invitations = { seek_touch: 'pet', offer_paw: 'highfive', invite_play: 'play' };
const expressionSchema = {
  emotion: { type: 'string', enum: emotions },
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
function summary(s, t) {
  const rows = recent(s,t);
  const insight=reflection(s,t);
  if (!rows.length) return insight;
  const brief = rows.map(r => ({
    秒前: Math.round((t-r.at)/1000), 目标:r.goal || undefined, 已做:r.actions,
    等待:r.watch === 'none' ? undefined : r.watch, 结果:r.result || '尚无反馈'
  }));
  return insight+'【近期尝试，仅作回忆】' + JSON.stringify(brief) + '\n';
}
return { schema, expressionSchema, arrange, performed, observe, interacted, followUp, sensed, summary };
});
