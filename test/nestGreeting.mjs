import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import QPetLocale from '../shared/locale.js';
import '../shared/commonLabels.js';
import { nestHello, setupNestGreeting } from '../renderer/nestGreeting.js';

const minute = 60000;
const noon = new Date().setHours(12, 0, 0, 0);
const species = new Set();
const motions = new Set();
for (const breed of core.BREEDS) {
  const state = core.createState(breed.id);
  const original = structuredClone(state);
  const plan = nestHello(state, core, noon, 0, false);
  species.add(breed.species);
  motions.add(plan.actionId);
  assert(core.planAllowed(state, plan.actionId, noon));
  assert(core.getBreedPlanActions(breed.id).includes(plan.actionId));
  assert(!['fortune', 'shake_hands', 'carried', 'keyboard'].includes(plan.actionId));
  assert.equal(nestHello(state, core, noon, 0, true).lookOnly, true);
  for (const language of ['en-US','ja-JP','ko-KR','es-ES','fr-FR'])
    assert.notEqual(QPetLocale.translate(plan.hello, language), plan.hello);
  assert.deepEqual(state, original);
}
assert.equal(species.size, 2);
assert(motions.size >= 5);
const cat = core.createState('siamese');
assert.equal(nestHello(cat, core, noon, 0, false).actionId, 'nose_touch');
cat.life.bond = 38;
assert.equal(nestHello(cat, core, noon, 2*60*minute, false).actionId, 'nuzzle');
assert.equal(nestHello(cat, core, new Date(noon).setHours(1), 0, false).lookOnly, true);
cat.habits = { morning: { count: 5, last: core.mind.day(noon), bins: Array(24).fill(3) } };
assert.equal(nestHello(cat, core, new Date(noon).setHours(8), 0, false).hello, '早安，老规矩！');
const dog = core.createState('golden');
assert.equal(nestHello(dog, core, noon, 0, false).actionId, 'welcome_wag');
for (const state of [{...dog, sleeping:true}, {...cat, doze:{start:noon,end:noon+200}},
  {...dog, waking:{end:noon+500}}, {...cat, preferences:{quiet:true}}, {...dog, intent:{type:'rest',until:noon+300}}])
  assert.equal(nestHello(state, core, noon, 0, false), null);

// One deterministic clock for WebView visibility, native overlay and user input.
let now = noon;
const timers = new Map();
Date.now = () => now;
globalThis.setTimeout = (fn, ms) => timers.set(fn, now + ms) && fn;
globalThis.clearTimeout = fn => timers.delete(fn);
function tick(ms) {
  const end = now + ms;
  for (const [fn, at] of timers) {
    if (at > end) continue;
    timers.delete(fn);
    now = at;
    fn();
  }
  now = end;
}
const storage = new Map();
Object.defineProperty(globalThis, 'localStorage', {value:{
  setItem:(key,value)=>storage.set(key,value), getItem:key=>storage.get(key), removeItem:key=>storage.delete(key)
}});
globalThis.window = { QPetLocale };
globalThis.document = new EventTarget();
const events = [];
const actor = { action:'idle', start:1, triggerNotice:()=>events.push('look') };
const config = {experience:{language:'en-US'}};
let busy = false;
const options = {
  core, busy:()=>busy, quiet:()=>false,
  api:{
    onConfig(fn){this.changed=fn; return ()=>{this.changed=()=>{};};},
    onReset(fn){this.reset=fn; return ()=>{this.reset=()=>{};};}
  },
  ui:{snapshot:()=>({actor,config,state:cat}), free:()=>true, stage:()=>true},
  play:p=>events.push(p.actionId), bubble:text=>events.push(text)
};
function hide() {
  config.paused = true;
  options.api.changed();
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
}
function show() {
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  config.paused = false;
  options.api.changed();
  options.api.changed();
}
let stop = setupNestGreeting(options);
tick(240);
assert.deepEqual(events, ['look']);
tick(800);
assert.deepEqual(events.splice(0), ['look','nose_touch','图图 · Mew! Hi there!']);
hide();
tick(minute);
show();
tick(1000);
assert.deepEqual(events, []);
hide();
tick(100*minute);
cat.lastOwnerAt = now;
show();
tick(1000);
assert.deepEqual(events.splice(0), ['look','nuzzle',"图图 · You're back! I saved you a spot."]);
hide();
stop();
tick(100*minute);
show();
stop = setupNestGreeting(options);
tick(1000);
assert.equal(events.splice(0)[1], 'nuzzle');
for (const interrupt of [
  () => { busy=true; }, () => { actor.start++; }, () => { actor.action='feed'; },
  () => { config.littleWorld=true; }, () => { cat.sleeping=true; },
  () => document.dispatchEvent(new Event('pointerdown')), () => options.api.reset()
]) {
  hide();
  tick(6*minute);
  show();
  tick(300);
  interrupt();
  tick(1000);
  assert.deepEqual(events.splice(0), ['look']);
  busy=false;
  actor.action='idle';
  config.littleWorld=false;
  cat.sleeping=false;
}
config.floating=true;
options.api.changed();
tick(6*minute);
assert.deepEqual(events, []);
config.floating=false;
options.api.changed();
tick(1000);
assert.equal(events.splice(0).length, 3);
stop();
stop=setupNestGreeting({...options,newlyAdopted:true});
tick(1000);
assert.deepEqual(events, []);
stop();
assert.equal(timers.size, 0);
console.log('Nest greetings passed: all breeds, six languages, habits, lifecycle, interruptions.');
