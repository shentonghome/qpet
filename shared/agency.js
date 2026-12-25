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
  paw:{type:'integer',enum:[-1,1],description:'伸爪一侧，按镜头的左右'}
};
const schema = {
  goal: { type: 'string', description: '可见的小目标，12字内。仅写想做的事。' },
  watch: { type: 'string', enum: signals, description: '希望观察的回应，可留空' },
  score: { type: 'string', enum: scores, description: '可选氛围。默认 auto，tea 晨光，clover 乡间，ripple 湖上，kite 和 socks 玩耍，rainbloom 和 mist 听雨，ember 炉边，snowglass 初雪，drift 和 moonmilk 睡前，candle 庆祝' }
};
const choose = (list, val) => list.includes(val) ? val : null;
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
    lead ||= parent;
    const emotion = choose(emotions, original.emotion) || choose(emotions, parent.emotion);
    const attention = choose(focus, original.attention) || choose(focus, parent.attention);
    const strength=original.strength??parent.strength;
    const paw=original.paw??parent.paw;
    if (emotion || attention || Number.isFinite(strength)||[-1,1].includes(paw)){
      step.tone = { emotion, attention };
      if(Number.isFinite(strength))step.tone.strength=Math.min(1,Math.max(.2,strength));
      if([-1,1].includes(paw))step.tone.paw=paw;
    }
  }
  if (!lead) return;
  const goal = typeof lead.goal === 'string' ?
    Array.from(lead.goal.replace(/[^\p{L}\p{N} ]/gu, '').trim()).slice(0, 16).join('') : '';
  const watch = choose(signals, lead.watch) || 'none';
  const score = choose(scores, lead.score);
  if (score && score !== 'auto') performed[0].score = score;
  if (!goal && watch === 'none') return;
  const bid = Object.hasOwn(invitations, lead.intent) ? lead.intent : '';
  plan.attempt = {goal, watch, bid};
  // A bid must have a visible anchor. Do not manufacture an extra gesture.
  if (bid && invitations[bid] === watch) {
    const anchor = bid === 'offer_paw' ? performed.find(s=>['flex_paw','shake_hands'].includes(s.action))
      : performed.find(s=>s.action==='invite'||s.action==='rub') || performed.at(-1);
    if (anchor) { anchor.offer = bid; anchor.wait = 6; }
  }
}

// A proposal is not a memory. Keep only recent enacted attempts per animal,
// never the owner's words, and do not write the model's goals to the save.
const sessions = new WeakMap();
function recent(s, t) {
  const rows = (sessions.get(s) || []).filter(row => t >= row.at && t - row.at < 30 * 60000);
  for (const row of rows)
    if (!row.result && t >= row.until) row.result = row.watch === 'none' ? '结束' : '未观察到回应';
  return rows;
}
function performed(s, timeline, step, t) {
  if (!timeline.attempt || step.autoQuiet || !core.ACTIONS[step.action]) return;
  if (!timeline.observation) {
    const rows = recent(s, t);
    const previous = rows.at(-1);
    if (previous && !previous.result) previous.result = '换了计划';
    timeline.observation = { ...timeline.attempt, at: t, until: Math.min(t+180000,
      Math.max(t+12000, timeline.windowEnd+2000)), actions: [] };
    sessions.set(s, [...rows.slice(-2), timeline.observation]);
  }
  const row = timeline.observation;
  if (!row.result && row.actions.length < 5) row.actions.push(step.action);
}
function observe(s, signal, t) {
  const row = recent(s, t).at(-1);
  if (!row || row.result || ![...signals, 'other','quiet','blocked'].includes(signal)) return;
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
function summary(s, t) {
  const rows = recent(s,t);
  if (!rows.length) return '';
  const brief = rows.map(r => ({
    秒前: Math.round((t-r.at)/1000), 目标:r.goal || undefined, 已做:r.actions,
    等待:r.watch === 'none' ? undefined : r.watch, 结果:r.result || '尚无反馈'
  }));
  return '【近期尝试，仅作回忆】' + JSON.stringify(brief) + '\n';
}
return { schema, expressionSchema, arrange, performed, observe, interacted, summary };
});
