'use strict';
const assert=require('node:assert/strict');
const core=require('../shared/petCore');
const {Link,performance}=require('../shared/modelLink');
const platform=require('../shared/platform');
const {aggregate,sample}=require('../shared/usage');
const {LocalSession}=require('../shared/localSession');

async function test(){
  let now=new Date(2026,11,21,14).getTime(), sent=0;
  const events=[],send=(key,data)=>events.push({key,data});
  const room=new LocalSession({now:()=>now,publish:send,random:()=>.93});
  assert.ok(room.adopt({breed:'siamese',name:'图图'}));
  const config={llm:{enabled:true,contextSize:8192},autonomySeconds:45,sleepAutonomyMinutes:15};
  const good=JSON.stringify({reply:'陪你看一会儿',goal:'多陪一会',watch:'pet',
    steps:[{action:'gaze',emotion:'gentle',paw:-1,strength:20},{action:'feed'},{action:'scoop'}]});
  let respond=()=>({ok:true,content:good});
  room.model=new Link({config,send,now:()=>now,request:req=>{
    sent++;
    assert.ok(!JSON.stringify(req).includes('apiKey'));
    return respond(req);
  }});
  const {state:s}=room;
  const reply=await room.chat('你觉得窗外会有什么呢');
  assert.equal(reply.reply,'陪你看一会儿');
  assert.equal(reply.action,'gaze');
  assert.equal(events.filter(e=>e.key==='action').at(-1).data.tone.strength,1);
  assert.equal(s.stats.fullness,78);
  assert.equal(sent,1);
  assert.ok(room.model.status.connectedUntil>now);
  for(const breed of core.BREEDS){
    const pet=core.createState(breed.id,breed.nick);
    for(const invalid of ['feed','heal','scoop','water','blanket','shake_hands','__proto__','not_a_clip']){
      const plan=performance(JSON.stringify({steps:[{action:invalid}]}),pet,'awake',now,45);
      assert.equal(plan,null);
    }
  }
  now+=60000;
  let accept;
  respond=()=>new Promise(resolve=>{accept=resolve;});
  const chat=room.chat('窗外的云是什么颜色的');
  room.interact('pet','head');
  accept({ok:true,content:good});
  assert.equal((await chat).reply,'');
  now+=60000;
  respond=()=>null;
  assert.ok((await room.chat('一起听风吹树叶好不好')).reply);
  assert.equal(room.model.status.connectedUntil,0);
  assert.ok(room.model.status.lastError);
  const before=sent;
  now+=65000;
  room.model.update({...config,llm:{enabled:false}});
  await room.chat('你好呀');
  assert.equal(sent,before);
  const next=new LocalSession({now:()=>now,publish:send,random:()=>.93});
  next.adopt({breed:'golden',name:'团子'});
  next.model=new Link({config,send,now:()=>now,request:async()=>({ok:true,content:good})});
  now+=20000;
  next.tick({docked:true});
  assert.equal(next.model.next,0);
  now+=10000;
  next.tick({});
  now+=4000;
  next.tick({});
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(next.model.next>now);
  assert.ok(next.queue.some(step=>step.brain));
  // A long local rest should hand the stage back before the plan expires.
  const resting=new LocalSession({now:()=>now,publish:send,random:()=>.93});
  resting.adopt({breed:'siamese'});
  resting.model=new Link({config:{...config,autonomySeconds:15},send,now:()=>now,request:async(req)=>({
    ok:true,content:req.kind==='sleep'?'{"dream":true}':good})});
  resting.start({action:'sit',seconds:45,mode:'hold'},'auto',now,true);
  resting.planAhead(now,'awake');
  await new Promise(r=>setImmediate(r));
  assert.ok(resting.nextAction-now<=3500);
  now+=4000;
  resting.tick();
  assert.equal(resting.state.behavior.source,'llm');
  assert.equal(resting.active.action,'gaze');
  resting.interact('sleep');
  now+=16*60000;
  resting.planAhead(now,'sleep');
  await new Promise(r=>setImmediate(r));
  assert.ok(events.some(e=>e.key==='ui'&&e.data.type==='dream'));
  const goodMood={...s,life:{...s.life,met:now-86400000},stats:{...s.stats,mood:80,energy:70}};
  const invite={capabilities:platform.capabilities('android'),llm:{enabled:false},experience:platform.preferences()};
  assert.ok(platform.inviteMind(invite,goodMood,now));
  assert.ok(!platform.inviteMind({...invite,llm:{configured:true}},goodMood,now));
  assert.ok(!platform.inviteMind({...invite,docked:'left'},goodMood,now));
  assert.ok(!platform.inviteMind({...invite,experience:{...invite.experience,lastInvitationAt:now-60000}},goodMood,now));
  const windows=aggregate([now,now-3600000,now-86400000,now-86400000*7].map(at=>
    sample({at,kind:'test',model:'mock'},{prompt_tokens:2,completion_tokens:1})),now).windows;
  assert.deepEqual(windows.map(w=>w.buckets.length),[24,3,7]);
  assert.deepEqual(windows.map(w=>w.total),[6,9,9]);
  for(const w of windows)assert.equal(w.buckets.reduce((n,b)=>n+b.total,0),w.total);
  assert.deepEqual(windows[0].buckets.slice(-2).map(b=>b.input),[2,2]);
  console.log('Companion link: chat, autonomous plan, invalid actions, delayed replies, offline fallback, invitation and usage passed.');
}
test().catch(e=>{console.error(e);process.exitCode=1;});
