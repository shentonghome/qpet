'use strict';

// Use the same small, capability-checked scene description as the phone.
// The Electron host still owns network requests, cancellation and metering.
const model = require('../shared/modelLink');
const core = require('../shared/petCore');
const dialogue = require('../shared/dialogue');
const scene = require('../shared/sceneMind');

function request(world, s, kind, config, now, { text, event, phase, occasion, latency } = {}) {
  if (!world?.active || !['chat', 'awake'].includes(kind)) return null;
  const home = world.sense() || { items: [] };
  const { model: name, contextSize, baseUrl, effort, resonance } = config.llm;
  const llm = { model: name, baseUrl, effort, resonance, language: config.experience.language,
    contextSize: Math.min(128000, Math.max(2048, Number(contextSize) || 8192)) };
  const body = model.requestBody(kind, s, now, llm, text, event, latency, { home, phase, occasion });
  return {
    kind, home, phase, llm, text, messages: body.messages, maxTokens: body.limit,
    owner: s, lastOwnerAt: s.lastOwnerAt, breed: s.pet.breed, serial: world.serial
  };
}

function current(world, turn, s) {
  return !!world?.active && world.serial === turn.serial && s === turn.owner &&
    s.pet.breed === turn.breed && s.lastOwnerAt === turn.lastOwnerAt && !s.sleeping;
}

function resolve(turn, content, now, seconds, phase) {
  // Only IDs that were actually offered in this request may be selected.
  if (turn.phase === 'focused' || turn.phase === 'away') phase = turn.phase;
  // The attention clock can be as short as five seconds. As on mobile,
  // let the pet finish crossing the house before expiring its destination.
  const plan = model.performance(content, turn.owner, turn.kind, now, Math.max(45, seconds), turn.llm, turn.home, phase, turn.text);
  if (!plan) throw Error('无有效的小窝回应');
  plan.reply = dialogue.petLine(plan.reply, turn.breed);
  return plan;
}

function allows(world, action) {
  return !world?.active || model.canInWorld(action) && (!world.perch || model.canPerch(action));
}

function timeline(world, turn, plan, now, seconds, arrived) {
  const s = turn.owner;
  // Don't perform an object's private choreography in mid-air if the owner
  // moved it away. Recheck even the first pose after a long climb.
  const steps = !arrived && (plan.destination||plan.friend) ? [] : plan.steps.filter(step =>
    allows(world, step.action) && core.planAllowed(s, step.action, now) &&
    (!core.ACTIONS[step.action]?.cond || core.ACTIONS[step.action].cond(s)));
  if (arrived && !steps.length) return null;
  const total = steps.reduce((sum, step) => sum + step.seconds, 0);
  const attempt = steps.length ? plan.attempt : undefined;
  const left = Math.round((seconds - total) * 10) / 10;
  if (!steps.length || left >= .5) {
    const pose = steps.at(-1)?.action || s.behavior?.actionId;
    const hold = (core.resting(pose) || ['sit', 'stand', 'daze'].includes(pose)) && allows(world, pose);
    steps.push({ action: hold ? pose : 'sit', seconds: Math.max(1, left), mode: 'hold', autoQuiet: true });
  }
  const settled = core.settlePlan(s, steps, seconds);
  if (!arrived && plan.reply) settled.steps[0].say = plan.reply;
  return { ...settled, total, attempt, source: 'llm', planKind: turn.kind, nextThinkSeconds: seconds };
}

function dispatch(world, turn, plan, host) {
  const { now, state, available, start, seconds } = host;
  const valid = () => current(world, turn, state()) && now() < plan.windowEnd;
  if (!valid()) return { superseded: true };
  // Answer a question during owner-directed play without taking over the body.
  if (world.busy||scene.changed(turn.home,world.sense(),plan.destination))
    return { action: null, notice: !!plan.reply };
  const item = turn.home.items.find(f => f.id === plan.destination);
  const site=turn.home.sites?.includes(plan.destination)&&world.sense()?.sites?.includes(plan.destination);
  if(plan.friend&&available()&&scene.company(world.sense()).some(g=>g.breed===plan.friend)){
    const accepted=world.requestVisit(plan.friend,plan.windowEnd,()=>{
      if(!valid()||!available())return;
      const next=timeline(world,turn,plan,now(),seconds,true);
      return next&&start(next,true);
    });
    if(accepted)return {traveling:true,action:'walk',notice:!!plan.reply};
  }
  if (available() && (site||item&&world.sense()?.items.some(f => f.id === item.id && f.type === item.type))) {
    const accepted = world.requestVisit(plan.destination, plan.windowEnd, () => {
      // Returning false explicitly opts into the object's built-in pose.
      // An invalidated request must never trigger that fallback on arrival.
      if (!valid() || !available()) return;
      const next = timeline(world, turn, plan, now(), seconds, true);
      return next ? start(next, true) : false;
    },plan.companion,plan.returnHome);
    if (accepted) return { traveling: true, action: 'walk', notice: !!plan.reply };
  }
  const next = timeline(world, turn, plan, now(), seconds, false);
  const started = start(next, false);
  return { action: started ? next.steps[0].action : null, notice: !!plan.reply && !started };
}

module.exports = { request, current, resolve, allows, dispatch };
