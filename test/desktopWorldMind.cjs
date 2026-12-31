'use strict';
const assert = require('node:assert/strict');
const core = require('../shared/petCore');
const { DesktopWorld } = require('../main/world');
const brain = require('../main/worldMind');
const config = { llm: { contextSize: 8192, resonance: 'natural', token: 'PRIVATE' }, experience: { language: 'zh-CN' } };
const midday = new Date(2026, 10, 8, 13).getTime();

function room(breed) {
  const log = { sent: [], acted: [], furniture: [] };
  const host = {
    s: core.createState(breed), awake: true, clock: midday, now: () => host.clock, seconds: 45,
    state: () => host.s, available: () => host.awake,
    start(plan, arrived) { log.acted.push({ plan, arrived }); return true; }
  };
  const world = new DesktopWorld({
    current: () => ({ state: host.s }), send: x => log.sent.push(x),
    connected: () => true, present: () => true, changed() {},
    pose: action => log.furniture.push(action)
  });
  world.set(true);
  world.activity = { id: 'cook', until: midday + 60000 };
  function propose(kind, type, args, phase = 'present') {
    const turn = brain.request(world, host.s, kind, config, midday, { text: '陪我', phase });
    const destination = type && turn.home.items.find(i => i.type === type).id;
    const plan = brain.resolve(turn, JSON.stringify({ destination, ...args }), midday, 45, phase);
    const run = () => brain.dispatch(world, turn, plan, host);
    return { turn, plan, run };
  }
  const arrive = () => world.command('arrive', { ...log.sent.at(-1), success: true });
  return { world, host, log, propose, arrive };
}

const original = Date.now;
try {
  Date.now = () => midday;
  // A table/screen visit and a companion are independent capabilities.
  // Joint travel never takes the short "just meet this friend" branch.
  {
    const {world,log,propose,arrive}=room('siamese');
    world.report({scene:{guests:[{breed:'british',pose:'sit'}]}});
    const duo=propose('chat','aquarium',{friend:'british',returnHome:true,steps:['look']});
    assert.match(duo.turn.messages[1].content,/端端/);
    assert.ok(duo.run().traveling);
    assert.equal(log.sent.at(-1).id,duo.plan.destination);
    assert.equal(log.sent.at(-1).companion,'british');
    assert.equal(log.sent.at(-1).returnHome,true);
    assert.equal(log.acted.length,0);
    assert.ok(arrive());
    const view=propose('chat',null,{destination:10000001,steps:['look_up']});
    assert.ok(view.run().traveling);
    assert.equal(log.sent.at(-1).id,10000001);
    assert.ok(arrive());
    assert.equal(log.acted.at(-1).plan.steps[0].action,'look_up');
    assert.equal(propose('chat',null,{destination:10000011,steps:['sit']}).plan.destination,undefined);
    // Replay the area-only choice seen on a hosted Flash endpoint.
    const selected=brain.request(world,world.host.current().state,'chat',config,midday,
      {text:'去花园里玩球，玩累了回来靠着我。',phase:'present'});
    const accepted={destination:10000004,steps:['meow']};
    const replay=(args,turn=selected)=>brain.resolve(turn,JSON.stringify(args),midday,45,'present');
    const combo=replay(accepted);
    assert.equal(combo.destination,selected.home.items.find(i=>i.type==='basket'&&i.room==='garden').id);
    assert.equal(combo.returnHome,true);
    assert.equal(replay({...accepted,returnHome:false}).returnHome,undefined);
    assert.equal(replay({...accepted,destination:0}).destination,undefined);
    assert.equal(replay(accepted,{...selected,text:'去花园，不要玩球。'}).destination,10000004);
  }
  for(const friend of ['golden','calico']){
    const {world,log,propose,arrive}=room('siamese');
    const guests=['golden','calico'].map(breed=>({breed,pose:'sit'}));
    world.report({scene:{guests}});
    const first=propose('awake',null,{friend,steps:['slow_blink']});
    assert.ok(first.turn.messages[1].content.includes(friend));
    assert.ok(first.run().traveling);
    assert.equal(log.sent.at(-1).id,friend);
    assert.equal(log.acted.length,0);
    world.report({scene:{guests:guests.filter(g=>g.breed!==friend)}});
    assert.equal(arrive(),false);
    assert.equal(log.acted.length,0);
    world.report({scene:{guests}});
    assert.ok(propose('awake',null,{friend,steps:['listen']}).run().traveling);
    assert(arrive());
    assert.equal(log.acted[0].plan.steps[0].action,'listen');
    assert.equal(log.furniture.length,0);
  }
  for (const { id } of core.BREEDS) {
    for (const kind of ['chat', 'awake']) {
      const { world, host, log, propose, arrive } = room(id);
      const first = propose(kind, 'sofa', {
        steps: ['run', 'dance', { action: 'head_tilt', emotion: 'curious', tilt: 50 }],
        reply: '我去看看。'
      });
      assert.doesNotMatch(JSON.stringify(first.turn.messages), /PRIVATE/);
      assert.match(first.turn.messages[1].content, /做宠物加餐/);
      assert.match(first.turn.messages[1].content, core.getBreed(id).species==='dog'?/玩具筐/:/小鱼缸/);
      assert.equal(first.turn.maxTokens, kind === 'chat' ? 420 : 650);
      const outcome = first.run();
      assert.equal(outcome.action, 'walk');
      assert.equal(outcome.notice, kind === 'chat');
      assert.equal(log.acted.length, 0);
      assert.equal(world.busy, true);
      world.report({ perch: first.plan.destination });
      assert.equal(arrive(), true);
      assert.equal(arrive(), false);
      assert.equal(log.furniture.length, 0);
      assert.equal(log.acted.length, 1);
      const landing = log.acted[0];
      assert.equal(landing.arrived, true);
      assert.equal(landing.plan.steps[0].action, 'head_tilt');
      assert.equal(landing.plan.steps[0].tone.tilt, 12);
      assert.equal(landing.plan.steps[0].tone.emotion, 'curious');
      assert.ok(!landing.plan.steps.some(s => s.say), 'Do not repeat a chat line on arrival');
      assert.ok(landing.plan.steps.every(s => brain.allows(world, s.action)));
      assert.equal(brain.allows(world, 'pounce'), false);
      assert.equal(brain.allows(world, 'dance'), false);
      assert.equal(world.busy, false);
      const visit = propose(kind, core.getBreed(id).species==='dog'?'bath':'aquarium', { steps: [], reply: '鱼游过来啦！' });
      assert.equal(visit.run().traveling, true);
      world.report({ perch: null });
      assert.equal(arrive(), true);
      assert.deepEqual(log.furniture, ['look']);
      assert.equal(log.acted.length, 1);
      const invitation = propose(kind, null, {
        steps: ['flex_paw'], intent: 'offer_paw', watch: 'highfive', onReply: 'rub', reply: '击掌呀！'
      });
      assert.equal(invitation.run().action, 'flex_paw');
      const active = log.acted.at(-1).plan;
      assert.equal(active.attempt.watch, 'highfive');
      assert.equal(active.steps[0].offer, 'offer_paw');
      assert.equal(active.steps[0].say, kind === 'chat' ? '击掌呀！' : '');
      const removed = propose(kind, 'sofa', { steps: ['look_back'], reply: '我在呢。' });
      world.data.habitat.items = world.data.habitat.items.filter(i => i.type !== 'sofa');
      // A removed item invalidates an in-flight reply. Leave any newer
      // activity in place, just like a moved object or a changed aquarium.
      const beforeRemoved=log.acted.length;
      assert.deepEqual(removed.run(),{action:null,notice:kind==='chat'});
      assert.equal(log.acted.length,beforeRemoved);
      assert.equal(log.sent.length, 2);
      const unavailable = propose(kind, 'desk', { steps: ['head_tilt'], reply: '我在呢。' });
      host.awake = false;
      assert.equal(unavailable.run().action, 'sit');
      assert.ok(log.acted.at(-1).plan.steps.every(s => s.autoQuiet));
      host.awake = true;
      world.occupied = true;
      const count = log.acted.length;
      assert.deepEqual(unavailable.run(), { action: null, notice: kind === 'chat' });
      assert.equal(log.acted.length, count);
      assert.equal(log.sent.length, 2);
      world.set(false);
      assert.equal(brain.allows(world, 'dance'), true);
      assert.equal(brain.request(world, host.s, kind, config, midday), null);
      assert.equal(unavailable.run().superseded, true);
    }
    for (const mutate of [
      h => h.s.lastOwnerAt++, h => h.s = core.createState(id), h => h.awake = false,
      h => h.s.sleeping = true, h => h.clock += 46000, (h, w) => w.set(false)
    ]) {
      const { world, host, log, propose, arrive } = room(id);
      assert.equal(propose('awake', 'sofa', { steps: ['head_tilt'] }).run().traveling, true);
      mutate(host, world);
      arrive();
      assert.deepEqual(log.acted, []);
      assert.deepEqual(log.furniture, []);
      assert.equal(world.busy, false);
    }
    const { world, host, log, propose, arrive } = room(id);
    const lull = propose('awake', 'sofa', { steps: ['pounce'] }, 'focused');
    assert.equal(lull.run().action, 'sit');
    assert.equal(log.sent.length, 0);
    assert.equal(brain.request(world, host.s, 'sleep', config, midday), null);
    assert.equal(brain.request(world, host.s, 'wake', config, midday), null);
    assert.throws(() => brain.resolve(lull.turn, '{', midday, 45));
    const sofa = lull.turn.home.items.find(i => i.type === 'sofa');
    const request = JSON.stringify({ destination: sofa.id, steps: ['look'] });
    assert.equal(brain.resolve(lull.turn, request, midday, 5, 'present').destination, undefined);
    const active = brain.request(world, host.s, 'awake', config, midday, { phase: 'present' });
    const short = brain.resolve(active, request, midday, 5, 'present');
    assert.equal(brain.dispatch(world, active, short, host).traveling, true);
    host.clock += 12000;
    assert.equal(arrive(), true);
    assert.equal(log.acted.at(-1).plan.steps[0].action, 'look');
  }
  console.log('Desktop room model, chat, arrivals, invitations, cancellation and fallbacks OK (' +
    core.BREEDS.length + ' breeds)');
} finally { Date.now = original; }
