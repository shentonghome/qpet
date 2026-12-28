import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseSound, soundNames } from '../renderer/sound.js';
import platform from '../shared/platform.js';
import core from '../shared/petCore.js';
import reminders from '../shared/reminders.js';
import context from '../main/context.js';
import weather from '../main/weather.js';

const { capabilities, preferences, night } = platform;
const prefs = preferences();
assert.deepEqual(preferences({sound:42, purr:false, volume:183, secret:'x'}, {purr:true, volume:'1'}), {...prefs, volume:100});
assert.equal(preferences(prefs,{volume:-12.2}).volume,0);
assert.ok(!night(prefs,new Date(2026, 1, 1, 23)));
assert.ok(night(preferences({quietNight:true}),new Date(2026, 1, 1, 23)));
assert.ok(!night(prefs,new Date(2026, 1, 1, 9)));
for (const os of ['win32', 'darwin', 'android', 'ios']) {
  const p = capabilities(os);
  assert.equal(p.tracking, p.desktop);
  assert.equal(p.caret, !p.touch);
  assert.equal(p.overlay, os === 'android');
  assert.equal(capabilities(os, true).overlay, os === 'android');
}

for (const {id, species} of core.BREEDS) {
  const state = core.createState(id);
  const calls = new Set();
  for (let j=0; j<16; j++) {
    const call = chooseSound({actionId: species === 'dog' ? 'bark' : 'meow'},state,()=>j/16);
    calls.add(call.clip);
    assert.ok(soundNames.includes(call.clip));
  }
  assert.ok(calls.size >= 3);
  state.stats.fullness = 80;
  for (const hydration of [25, 12]) {
    state.stats.hydration = hydration;
    state.needSpeakAt = 0;
    const need = core.needSpeech(state, Date.now());
    assert.equal(need.type, 'thirsty');
    assert.doesNotMatch(need.say, /主人也|你也|记得喝|别忘了喝/);
  }
  state.sleeping = true;
  assert.ok(!chooseSound({actionId:'meow'},state));
  const chin = {actionId:'pet',touch:{part:'chin'}};
  assert.equal(chooseSound({actionId:'purr'},state)?.clip,species==='cat' ? 'purr' : undefined);
  assert.equal(chooseSound(chin,state)?.clip,species === 'cat' ? 'purr' : undefined);
  assert.ok(!chooseSound({...chin,touch:{style:'dislike'}},state));
}
for (const id of soundNames)
  assert.ok(readFileSync(new URL('../assets/sounds/' + id + '.mp3',import.meta.url)).length > 512);

const minute = 60000;
const lunch = new Date(2026, 8, 2, 12).getTime();
const cat = core.createState('siamese');
cat.lastDrinkAt = lunch - 150 * minute;
const env = { ownerActiveMin: 45, experience: preferences({ remindStand:false, remindWater:false, remindCare:false }) };
const details = core.describeState(cat, lunch, env);
assert.match(details, /口渴/);
assert.doesNotMatch(details, /提醒主人喝水|连续使用电脑|惦记主人有没有喝水/);
const prompt = context.makeMessages(cat, 'awake', '解锁', lunch, env, 45, 45, []);
assert.ok(env.experience.remindCare);
assert.doesNotMatch(prompt[0].content,/已关闭日常关心/);
assert.equal(preferences({score:'lake'}).score,'auto');
const work=preferences({quietNight:true,quietStart:'13:25',quietEnd:'14:15'});
assert.equal(night(work,new Date(2026,1,1,13,24)),false);
assert.equal(night(work,new Date(2026,1,1,13,25)),true);
assert.equal(night(work,new Date(2026,1,1,14,15)),false);
assert.doesNotMatch(weather.brief({ condition:'晴', tempC:32 }, 'orange', lunch).say, /喝水/);
const breaks = new reminders.BreakClock();
let now = Date.now();
const advance = (minutes, opts = {}, active = true) => {
  const out = [];
  for (let j=0; j<minutes; j++) {
    const message = breaks.tick(now += minute, active, {...prefs, ...opts});
    if (message) out.push([message.stand, message.water]);
  }
  return out;
};
breaks.tick(now, true, prefs);
assert.deepEqual(advance(30), [[true, false]]);
assert.deepEqual(advance(30), [[true, true]]);
assert.deepEqual(advance(30), [[true, false]]);
assert.deepEqual(advance(120, {remindStand:false, remindWater:false}), []);
assert.deepEqual(advance(120, {remindWater:false}), [[true,false],[true,false],[true,false],[true,false]]);
assert.deepEqual(advance(120, {remindStand:false}), [[false,true],[false,true]]);
assert.deepEqual(advance(29), []);
assert.deepEqual(advance(60, {}, false), []);
assert.deepEqual(advance(2), []);
assert.deepEqual(advance(28), [[true,false]]);
now += 2 * 60 * minute;
assert.deepEqual(advance(1), []);
assert.equal(breaks.sitting,0);
breaks.reset();
breaks.tick(now,true,prefs);
assert.deepEqual(advance(30,{standMinutes:10,waterMinutes:15}),[[true,false],[false,true],[true,false],[true,true]]);
console.log('Experience: four platform profiles, 15 voices, sleeping purr, mute options and independent active-time reminders passed.');
