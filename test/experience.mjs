import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseSound, soundNames } from '../renderer/sound.js';
import platform from '../shared/platform.js';
import core from '../shared/petCore.js';
import reminders from '../shared/reminders.js';

const { capabilities, preferences, night } = platform;
const prefs = preferences();
assert.deepEqual(preferences({sound:42, purr:false, volume:183, secret:'x'}, {purr:true, volume:'1'}), {...prefs, volume:100});
assert.equal(preferences(prefs,{volume:-12.2}).volume,0);
assert.ok(night(prefs,new Date(2026, 1, 1, 23)));
assert.ok(!night(prefs,new Date(2026, 1, 1, 9)));
for (const os of ['win32', 'darwin', 'android', 'ios']) {
  const p = capabilities(os);
  assert.equal(p.tracking, p.desktop);
  assert.equal(p.caret, !p.touch);
  assert.equal(p.overlay, false);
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
assert.deepEqual(advance(30), [[false, true]]);
assert.deepEqual(advance(30), [[true, false]]);
assert.deepEqual(advance(120, {remindStand:false, remindWater:false}), []);
assert.deepEqual(advance(120, {remindWater:false}), [[true,false],[true,false]]);
assert.deepEqual(advance(120, {remindStand:false}), [[false,true],[false,true]]);
assert.deepEqual(advance(29), []);
assert.deepEqual(advance(60, {}, false), []);
assert.deepEqual(advance(2), []);
assert.deepEqual(advance(28), [[true,false]]);
now += 2 * 60 * minute;
assert.deepEqual(advance(1), []);
assert.equal(breaks.sitting,0);
console.log('Experience: four platform profiles, six voices, sleeping purr, mute options and independent active-time reminders passed.');
