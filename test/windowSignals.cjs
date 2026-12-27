const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {windowInterest}=require('../shared/scroll');
const core=require('../shared/petCore');
const {createState}=core;
const local=require('../shared/localSession');
const model=require('../shared/modelLink');
const s=createState('siamese');
s.stats.energy=99;
const cues=windowInterest(()=>0);
for(let i=0;i<4;i++)assert.equal(cues(1,1000+i*120,s),undefined);
assert.equal(cues(0,1700,s).action,'glass_high');
assert.equal(cues(0,1800,s),undefined);
assert.equal(cues(2,1900,s),undefined);
s.sleeping=true;
assert.equal(cues(4,100000,s),undefined);
s.sleeping=false;
assert.equal(cues(4,100001,s).mode,'ear');
assert.equal(cues(2,100510,s),undefined);
assert.equal(cues(2,100710,s),undefined);
assert.equal(cues(2,101010,s).action,'keyboard');
const busy=windowInterest(()=>0);
busy(-1,101000,s);busy(-1,101200,s);
assert.deepEqual(busy(0,101620,s,false),{mode:'look',direction:-1});
s.preferences={quiet:true};
assert.equal(busy(4,190000,s),undefined);

// Run the actual mobile bridge, including its action eligibility checks.
// The fake host receives no event payload other than the Android integer cue.
const source=fs.readFileSync(require.resolve('../mobile/bridge.js'),'utf8');
function overlay(breed='siamese',overrides={}){
  const surface={platform:'android',signals:true,floating:true,...overrides};
  const events=[],requests=[],writes=[],timers=new Map(),intervals=new Map();
  let now=Date.now(),serial=0,session;
  const state=createState(breed);
  state.stats.energy=99;
  const config={experience:{quietNight:false},weather:{enabled:false}};
  const host={
    environment:()=>JSON.stringify(surface),
    load:()=>JSON.stringify({version:1,state,companions:{},config}),
    store:text=>writes.push(text),
    modelConfig:()=>JSON.stringify({llm:{enabled:true}}),
    modelRequest:(id,body)=>requests.push(body)
  };
  class TestSession extends local.LocalSession {
    constructor(options){super({...options,now:()=>now});session=this;}
  }
  const context={
    QPetHost:host,QPetCore:core,QPetModel:model,QPetLocal:{LocalSession:TestSession},
    QPetPlatform:require('../shared/platform'),QPetClimate:require('../shared/climate'),
    QPetScroll:{windowInterest:()=>windowInterest(()=>0)},
    Date:class extends Date {static now(){return now;}},
    document:{hidden:false,querySelector:()=>null,addEventListener(){},
      body:{classList:{toggle(){},contains:()=>false}}},
    addEventListener(){},requestAnimationFrame:()=>1,
    setInterval(fn,ms){intervals.set(++serial,ms);return serial;},clearInterval(id){intervals.delete(id);},
    setTimeout(fn,ms){timers.set(++serial,{fn,at:now+ms});return serial;},
    clearTimeout(id){timers.delete(id);}
  };
  context.parent=context.window=context;
  vm.runInNewContext(source,context,{filename:'mobile/bridge.js'});
  const api=context.qpet,bridge=context.QPetSurface;
  api.onAction(payload=>events.push({kind:'action',...payload}));
  api.onScroll(payload=>events.push({kind:'notice',...payload}));
  function pass(ms){
    now+=ms;
    for(const [id,t] of timers)if(t.at<=now){timers.delete(id);t.fn();}
  }
  function cue(code){bridge.noticeMotion(code);pass(125);}
  return {api,session,events,requests,writes,pass,cue,intervals,
    type(){cue(2);cue(2);cue(2);},
    scroll(){cue(1);cue(1);cue(1);cue(1);},
    change(patch){bridge.set({...Object.assign(surface,patch)});},
    actions:()=>events.filter(e=>e.kind==='action').map(e=>e.actionId)
  };
}

function transientReaction(test,gesture,expected){
  const {session}=test;
  const before=JSON.stringify(session.state);
  const thought=()=>model.messages('awake',session.state,1234567890000,6000,'',{},'',{phase:'present'});
  const initial=thought();
  const schedule=[session.active,session.nextAction,session.queue,session.revision];
  test[gesture]();test.pass(345);
  assert.deepEqual(test.actions(),[expected],session.state.pet.breed);
  const event=test.events.find(e=>e.kind==='action');
  assert.equal(event.source,'system');
  assert.equal(event.mode,'once');
  assert.equal(event.dur,core.ACTIONS[expected].dur);
  assert.equal(JSON.stringify(session.state),before);
  assert.deepEqual([session.active,session.nextAction,session.queue,session.revision],schedule);
  assert.deepEqual(thought(),initial);
  assert.deepEqual(test.requests,[]);
  assert.deepEqual(test.writes,[]);
  session.persist(true);
  assert.equal(test.writes.length,1);
  assert.equal(JSON.stringify(JSON.parse(test.writes[0]).state),before);
  test.pass(3000);test[gesture]();test.pass(345);
  assert.deepEqual(test.actions(),[expected]);
}
for(const breed of core.BREEDS){
  const test=overlay(breed.id);
  assert.equal(core.planAllowed(test.session.state,'keyboard'),false);
  transientReaction(test,'type','keyboard');
}
transientReaction(overlay(),'scroll','glass_high');
const dog=overlay('husky');
dog.scroll();dog.pass(330);
assert.deepEqual(dog.actions(),[]);
assert.equal(dog.events[0].mode,'look');
const pacing=overlay();
for(let i=0;i<100;i++){
  pacing.change({floating:true,docked:null,paused:false,locked:false});
  assert.deepEqual([...pacing.intervals.values()],[800]);
  pacing.change({docked:'right'});
  assert.deepEqual([...pacing.intervals.values()],[4000]);
  pacing.change({paused:true,locked:true});
  assert.equal(pacing.intervals.size,0);
  pacing.change({paused:false,locked:false,docked:null,floating:false});
  assert.deepEqual([...pacing.intervals.values()],[500]);
}
const hidden=overlay();
hidden.scroll();hidden.change({signals:false});hidden.pass(600);
assert.deepEqual(hidden.events,[]);
for(const patch of [{signals:false},{floating:false},{locked:true},{paused:true},{docked:'left'}]){
  const blocked=overlay('siamese',patch);
  blocked.type();blocked.scroll();blocked.pass(600);
  assert.deepEqual(blocked.events,[]);
}
for(const setup of [t=>t.session.state.sleeping=true,t=>t.session.state.sick=true,
  t=>t.session.state.preferences={quiet:true},t=>t.session.active={directed:true},
  t=>t.session.queue.push({action:'look'}),t=>t.session.state.behavior={source:'llm'},
  t=>t.session.state.corrections={meet:'sit',until:Date.now()+30000},
  t=>t.api.connectHome({busy:true}),t=>t.api.setChatOpen(true)]){
  const blocked=overlay();setup(blocked);
  blocked.type();blocked.scroll();blocked.pass(600);
  assert.deepEqual(blocked.actions(),[]);
}
console.log('Mini-window attention: Android bridge, all breeds, scoped actions, privacy, cooldown and visibility passed.');
