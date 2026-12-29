import assert from 'node:assert/strict';
import memory from '../shared/memory.js';
import brain from '../shared/modelLink.js';
import desktop from '../main/context.js';
import core from '../shared/petCore.js';
import sessions from '../shared/localSession.js';
const {LocalSession}=sessions;
import R from '../shared/resonance.js';
import { savedChoices } from '../renderer/settingsProviders.js';

const now=new Date(2026,10,1,14).getTime();
const wait=()=>new Promise(resolve=>setImmediate(resolve));
const config={llm:{enabled:true,contextSize:16384},autonomySeconds:45,sleepAutonomyMinutes:45};
function fixture(breed='siamese'){
  const s=core.createState(breed);
  s.memory=memory.createMemory();
  s.promises=[{cue:'回家见',action:'listen',at:now-300000}];
  s.sleeping=true;s.sleepSince=now-100000;
  for(const [i,text] of ['下班想看小鸟','这里好暖和','又看到小鸟啦','明天会下雨吗'].entries()){
    memory.addItem(s.memory,{kind:'chat_user',text,importance:3},now-600000+i*110000);
  }
  memory.addItem(s.memory,{kind:'tool',text:'PRIVATE',importance:3},now-160000);
  return s;
}
const valid={groups:[{quote:'小鸟',refs:[1,3]}]};
for(const breed of core.BREEDS.map(p=>p.id)){
  const s=fixture(breed);
  const promises=structuredClone(s.promises);
  const begin=t=>memory.beginReview(s,t,45);
  assert(!begin(now-12000));
  assert(!memory.beginReview(s,now,0));
  const ticket=begin(now);
  const request=brain.requestBody('sleep',s,now,config.llm,'PRIVATE','PRIVATE',0,{ticket});
  assert.doesNotMatch(JSON.stringify(request),/PRIVATE|dream|梦话|回家见/);
  assert.equal(memory.applyReview(s,ticket,{groups:[{quote:'陌生事物',refs:[1,3]}]},now+1),false);
  assert.equal(memory.applyReview(s,ticket,{groups:[{quote:'小鸟',refs:[1,1]}]},now+1),false);
  assert(!memory.applyReview(s,ticket,valid,now+1,()=>false));
  assert(!memory.applyReview(s,ticket,valid,now+16001));
  assert(memory.applyReview(s,ticket,valid,now+3));
  assert.deepEqual(s.promises,promises);
  assert.equal(memory.patterns(s.memory),'「小鸟」×2');
  assert(!begin(now+6*3600000));
  s.memory=memory.sanitizeMemory(JSON.parse(JSON.stringify(s.memory)));
  s.sleepSince=now+300000;
  assert(!begin(now+500000));
  for(const text of ['看蝴蝶','吃一口','下雨了','又晴了'])memory.addItem(s.memory,{kind:'event',text,importance:2},now+500001);
  const repeat=begin(now+3700000);
  assert.ok(repeat.records.every(r=>r.id>5));
  const row=memory.notebook(s,core.mind.day(now)).rows.find(r=>r.id==='chat/1');
  assert(memory.revise(s,{...row,breed,text:'',before:row.text},now+3700001,core.mind.day(now)));
  assert(!memory.patterns(s.memory));
  assert(!memory.applyReview(s,repeat,{groups:[]},now+3700002));
}

// A saved conversation has no "success" flag. Only an explicitly failed
// action is ineligible after reopening. A correction invalidates old clues.
{
  const s=fixture();
  memory.addItem(s.memory,{kind:'event',text:'没完成',importance:3,ok:false},now-110000);
  s.memory=memory.sanitizeMemory(JSON.parse(JSON.stringify(s.memory)));
  const ticket=memory.beginReview(s,now,45);
  assert.deepEqual(ticket.records.map(r=>r.id),[1,2,3,4]);
  assert.equal(s.memory.items[0].ok,null);
  assert.equal(s.memory.items.at(-1).ok,false);
  assert(!memory.applyReview(s,ticket,{groups:[{quote:{trim:1},refs:[1,3]}]},now+1));
  assert(memory.applyReview(s,ticket,valid,now+2));
  memory.addItem(s.memory,{kind:'chat_user',text:'我不想再看小鸟了',importance:3},now+3);
  assert.equal(memory.patterns(s.memory),'');
}

{
  const s=fixture();
  s.memory.items[0].text='我想和你玩飞盘';
  s.memory.items[2].text='开心，明天还要和你玩飞盘';
  const ticket=memory.beginReview(s,now,45);
  assert(memory.applyReview(s,ticket,{groups:[{quote:'和你',refs:[1,3]},{quote:'玩飞盘',refs:[1,3]}]},now+15));
  assert.equal(memory.patterns(s.memory),'「玩飞盘」×2');
}

for(const interruption of ['paused','woke','switched','disabled','failed','new-record','none']){
  const room=new LocalSession({now:()=>now});
  room.adopt({breed:'siamese'});
  room.state=fixture();
  const owner=room.state;
  let reply,calls=0;
  room.model=new brain.Link({config,now:()=>now,send(){},request:()=>new Promise(resolve=>{calls++;reply=resolve;})});
  room.planAhead(now,'sleep');
  room.planAhead(now,'sleep');
  assert.equal(calls,1);
  if(interruption==='paused')room.advance({visible:false},now);
  if(interruption==='woke')room.state.sleeping=false;
  if(interruption==='switched')room.state=fixture('golden');
  if(interruption==='disabled')room.model.update({...config,llm:{enabled:false}});
  if(interruption==='new-record')room.memAdd('chat_user','我不喜欢小鸟了',3);
  reply({ok:interruption!=='failed',content:JSON.stringify(valid)});
  await wait();
  assert.equal(!!owner.memory.review?.at,interruption==='none',interruption);
}

const session=fixture();
session.sleeping=false;
for(let i=0;i<70;i++)memory.addItem(session.memory,{kind:'chat_user',text:i+' 一段曾经一起散步的记忆'.repeat(11),importance:3},now-6000+i);
for(const platform of ['mobile','desktop']){
  const create=(limit,kind,t)=>platform==='mobile'?
    brain.requestBody(kind,session,t,{contextSize:limit},'还记得昨天的事情吗').messages:
    desktop.makeMessages(session,kind,'还记得昨天的事情吗',t,{},45,45,[],limit);
  const counts=[8192,16384,32768].map(size=>{
    const msgs=create(size,'chat',now);
    assert.ok(desktop.estimate(msgs)+420<size);
    return desktop.estimate(msgs);
  });
  assert.ok(counts[0]<counts[1]&&counts[1]<counts[2],platform+' '+counts.join('/'));
  assert.equal(desktop.estimate(create(8192,'awake',now)),desktop.estimate(create(32768,'awake',now)));
  const a=JSON.stringify(create(8192,'chat',now));
  session.stats.energy-=5;
  const b=JSON.stringify(create(8192,'chat',now+65000));
  const at=[...a].findIndex((c,i)=>b[i]!==c);
  assert.ok(at<0||at>500);
  console.log(platform,'chat budget estimates',counts,'first difference',at);
}

// Reordering equally available objects, an owner message or body-state
// drift should not invalidate the entire layout prefix on the next turn.
{
  const s=fixture();s.sleeping=false;
  const items=[{id:12,type:'sofa',room:'living',visits:3},{id:4,type:'hearth',room:'living'}];
  const state=()=>JSON.parse(brain.requestBody('awake',s,now,config.llm,'','',0,
    {phase:'present',home:{room:'living',items}}).messages[1].content.split('\n')[0]);
  const a=state();assert.equal(items[0].id,12);
  items.reverse();s.stats.energy-=4;items[1].visits++;
  const b=state();
  assert.deepEqual(a.小窝['各房间 [id,物件,玩法]'],b.小窝['各房间 [id,物件,玩法]']);
  assert.equal(b.小窝.到访次数[12],4);
  assert(JSON.stringify(b).indexOf('小窝')<JSON.stringify(b).indexOf('心情与体力'));
  assert.notEqual(a.心情与体力.energy,b.心情与体力.energy);
}

let stored='';
const store={getItem:()=>stored,setItem:(k,v)=>{stored=v;}};
const prefs=savedChoices(store);
prefs.set('deepseek','deepseek-flash','',24000);
prefs.set('custom','PRIVATE','https://private.invalid',21000);
assert.equal(savedChoices(store).get('deepseek','deepseek-flash'),24000);
assert.equal(savedChoices(store).get('deepseek','deepseek-v4-pro'),32768);
assert.doesNotMatch(stored,/private/i);
const answered=R.probeResult('{"name":"小夏","action":"slow_blink"}',1100);
prefs.assess('deepseek','deepseek-flash',answered);
assert.ok(prefs.recommended('deepseek','deepseek-flash'));
prefs.assess('deepseek','deepseek-flash',{...answered,elapsed:5000});
assert.ok(!prefs.recommended('deepseek','deepseek-flash'));
console.log('Independent reviews, corrections, replay suppression, interruptions, prompt budgets and model selection passed.');
