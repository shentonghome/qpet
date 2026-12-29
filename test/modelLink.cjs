'use strict';
const assert=require('node:assert/strict');
const core=require('../shared/petCore');
const agency=require('../shared/agency');
const {Link,performance,requestBody}=require('../shared/modelLink');
const resonance=require('../shared/resonance');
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
    ok:true,content:req.kind==='sleep'?'{"groups":[]}':good})});
  resting.start({action:'sit',seconds:45,mode:'hold'},'auto',now,true);
  resting.planAhead(now,'awake');
  await new Promise(r=>setImmediate(r));
  assert.ok(resting.nextAction-now<=3500);
  now+=4000;
  resting.tick();
  assert.equal(resting.state.behavior.source,'llm');
  assert.equal(resting.active.action,'gaze');
  resting.interact('sleep');
  resting.state.sleepSeed=0;
  now+=16*60000;
  // The timer alone cannot trigger a review. Sleep animation is local.
  resting.planAhead(now,'sleep');
  assert.equal(resting.model.status.busy,false);
  for(const text of ['喝了一点水','依偎在窗边','看斑鸠','在门口等主人'])resting.memAdd('event',text,3);
  now=resting.state.sleepSince+(68+4*268)*1000;
  resting.planAhead(now,'sleep');
  await new Promise(r=>setImmediate(r));
  assert.equal(resting.state.memory.review.since,resting.state.sleepSince);
  assert.ok(!events.some(e=>e.key==='ui'&&e.data.type==='dream'));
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
  await adaptive();
  console.log('Companion link: chat, autonomous plan, invalid actions, delayed replies, offline fallback, invitation and usage passed.');
}

async function adaptive(){
  let now=new Date(2026,11,21,14).getTime();
  const llm={model:'deepseek-flash',baseUrl:'https://api.deepseek.com/v1',enabled:true,contextSize:8192};
  const config={llm,autonomySeconds:45,sleepAutonomyMinutes:15};
  const send=()=>{},silent=async()=>({ok:true,content:'{"steps":[]}'});
  const pet=core.createState('siamese');
  pet.memory={items:[{kind:'event',text:'上周参加了摄影面试',t:now-1000},
    ...Array.from({length:25},(_,i)=>({kind:'chat_pet',text:'一起看晚霞'+i,t:now-100+i})),
    {kind:'tool',text:'private-tool-log',t:now-1}]};
  for(const level of ['light','natural','deep']){
    const settings={...llm,resonance:level};
    const req=requestBody('chat',pet,now,settings,'记得我的面试吗');
    assert.ok(req.messages[1].content.includes('摄影面试'));
    assert.ok(!JSON.stringify(req).includes('private-tool-log'));
    assert.equal(req.messages[1].content.match(/一起看晚霞/g).length,resonance.profile(settings).recent);
    assert.deepEqual(requestBody('test',pet,now,settings).messages,[{role:'user',content:'只回答 OK'}]);
    const noOp=performance('{"steps":[]}',pet,'awake',now,45,settings);
    assert.deepEqual(noOp.steps,[]);
  }
  assert.equal(requestBody('awake',pet,now,llm).options.thinking.type,'disabled');
  assert.equal(requestBody('chat',pet,now,llm,'记得我的面试吗','',6001).options.thinking.type,'disabled');
  const open=requestBody('chat',pet,now,{...llm,model:'gpt-5',baseUrl:'https://api.openai.com/v1'},'我很难过');
  assert.ok(open.modern&&open.limit>420);
  conditionalBranches(now);
  await giftAdvice(now,config);
  // A model bid must wait for actual feedback, on every cat and dog.
  const proposed=JSON.stringify({goal:'击掌',watch:'highfive',intent:'offer_paw',onReply:'wink',
    onTimeout:'slow_blink',steps:[{action:'flex_paw',seconds:3,paw:1,tilt:-99,direction:4,speed:3},{action:'come'}]});
  for(const breed of core.BREEDS)for(const answered of [true,false]){
    const actions=[];
    const session=new LocalSession({now:()=>now,publish:(id,v)=>{if(id==='action')actions.push(v);}});
    session.adopt({breed:breed.id});
    session.model=new Link({config,send,now:()=>now,request:silent});
    const plan=performance(proposed,session.state,'awake',now,45,llm);
    session.queue=plan.steps.map(step=>({...step,brain:plan}));
    session.performNext(now);
    assert.equal(actions[0].actionId,'flex_paw');
    assert.equal(actions[0].dur,6000);
    assert.equal(session.state.pendingOffer.until,session.active.endsAt);
    assert.deepEqual([actions[0].tone.paw,actions[0].tone.direction,actions[0].tone.speed,actions[0].tone.tilt],[1,1,1.25,-12]);
    if(answered){
      now+=5700;
      session.tick();
      assert.equal(session.active.action,'flex_paw');
      assert.equal(session.interact('pet','offered').touch.style,'highfive');
    }
    now+=3700;
    session.tick();
    if(!answered){now+=3000;session.tick();}
    const expected=answered?'wink':'slow_blink';
    assert.equal(actions.at(-1).actionId,expected,breed.id);
    assert.equal(session.state.pendingOffer,null);
    assert.ok(!session.queue.some(q=>q.action==='come'));
    session.tick();
    assert.equal(actions.filter(a=>a.actionId===expected).length,1);
  }
  const reqs=[];
  const session=new LocalSession({now:()=>now,random:()=>.97});
  session.adopt({breed:'siamese'});
  const link=session.model=new Link({config,send,now:()=>now,request:req=>{reqs.push(req);return silent();}});
  await link.think('awake',session.state);
  const before=link.next;
  for(let i=0;i<3;i++){now+=100;session.notice('轻摸头顶',now);}
  assert.ok(link.next<before);
  session.planAhead(now,'awake');
  assert.equal(reqs.length,1);
  now=link.next;
  session.planAhead(now,'awake');
  assert.ok(reqs[1].messages[1].content.includes('轻摸头顶，共3次'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(session.takeMoment(now),'');
  assert.ok(link.status.connectedUntil>now);
  // Reject stale callbacks after timeout and after disabling or changing the provider.
  let finish;
  link.request=()=>new Promise(resolve=>{finish=resolve;});
  const late=link.think('chat',pet,'好呀');
  now+=resonance.staleAfter('chat')+1;
  finish(await silent());
  assert.equal(await late,null);
  assert.equal(link.status.lastError,'回复已过期');
  const old=link.think('chat',pet,'你好');
  link.update({...config,llm:{...llm,enabled:false}});
  finish(null);
  assert.equal(await old,null);
  assert.equal(link.next,0);
}

async function giftAdvice(now,config){
  const requests=[],shown=[];
  const home=new LocalSession({now:()=>now,publish:(key,value)=>{
    if(key==='action'&&value.occasion)shown.push(value.occasion.id);
  }});
  home.adopt({breed:'siamese'});
  home.updatePet({ownerBirthday:'2000-12-21'});
  home.model=new Link({config,send:()=>{},now:()=>now,request:async req=>{
    requests.push(JSON.stringify(req.messages));
    return {ok:true,content:'{"steps":[],"occasionTiming":"later"}'};
  }});
  const prior=performance(JSON.stringify({wish:'带主人去看晚霞',revisit:'returned',steps:[{action:'look'}]}),
    home.state,'awake',now,45,config.llm);
  home.start({...prior.steps[0],brain:prior},'llm',now,true);
  assert.doesNotMatch(agency.summary(home.state,now),/带主人去看晚霞/);
  home.updatePresence({locked:true});
  now+=5000;
  home.updatePresence({idleSec:0});
  home.start({action:'sit',mode:'hold',seconds:80},'auto',now,true);
  now+=4200;
  home.updatePresence({idleSec:4});
  assert.equal(home.presence.phase,'returned');
  home.planAhead(now,'awake');
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(requests[0],/主人刚回来/);
  assert.match(requests[0],/带主人去看晚霞/);
  assert.match(requests[0],/occasionTiming/);
  assert.doesNotMatch(requests[0],/2000-12-21|ownerBirthday|idleSec|surprisesReady/);
  now+=19999;
  home.tick({idleSec:24});
  assert.deepEqual(shown,[]);
  home.gifts.suggest(home.state,now,core.pendingOccasion(home.state,now),'later');
  now+=1;
  home.tick({idleSec:24});
  assert.deepEqual(shown,['ownerBirthday']);
  assert.equal(requests.length,1);
}

function conditionalBranches(t){
  const args={watch:'highfive',intent:'offer_paw',onReply:'wink',onTimeout:'slow_blink'};
  const make=(actions,fields=args)=>{
    const steps=actions.map(action=>({action,seconds:2}));
    const plan={steps,windowSec:16,windowEnd:t+16000};
    agency.arrange(plan,[{name:'plan_actions',args:{...fields,steps}}]);
    return plan;
  };
  // A rejected or missing invitation cannot start its timer or celebrate.
  const rejected=make(['look','wink']);
  assert.equal(rejected.attempt.watch,'none');
  assert.ok(!rejected.steps.some(x=>x.offer||x.awaitResponse||x.action==='wink'));
  const s=core.createState('siamese');
  const p=make(['look','wink','flex_paw','come','slow_blink']);
  assert.deepEqual(p.steps.map(x=>x.action),['look','flex_paw','sit']);
  assert.equal(p.steps.reduce((sum,x)=>sum+x.seconds,0),p.windowSec);
  agency.performed(s,p,p.steps[0],t);
  agency.observe(s,'highfive',t+500);
  assert.equal(agency.followUp(s,t+1500),null);
  agency.performed(s,p,p.steps[1],t+2000);
  assert.equal(agency.followUp(s,t+7999),null);
  assert.equal(agency.followUp(s,t+8000).action,'slow_blink');
  agency.observe(s,'highfive',t+8001);
  assert.equal(agency.followUp(s,t+8100),null);
  // A multi-call chat can place observation metadata on a later call.
  const chat={planKind:'chat',steps:[{action:'look',seconds:2},{action:'flex_paw',seconds:2}]};
  agency.arrange(chat,[{name:'do_action',args:{action:'look'}},
    {name:'do_action',args:{...args,action:'flex_paw'}}]);
  agency.performed(s,chat,chat.steps[1],t+10000);
  assert.ok(core.mind.startOffer(s,t+10000,'offer_paw',6));
  agency.observe(s,'quiet',t+10500);
  assert.equal(s.pendingOffer,null);
  assert.equal(agency.followUp(s,t+17000),null);
  const pet=make(['look','rub','wink'],{watch:'pet',onReply:'wink',onTimeout:'slow_blink'});
  agency.performed(s,pet,pet.steps[0],t+20000);
  agency.performed(s,pet,pet.steps[1],t+22000);
  for(const dt of [22500,23000])agency.observe(s,'pet',t+dt);
  assert.equal(agency.followUp(s,t+23500).action,'wink');
  assert.equal(agency.followUp(s,t+23600),null);
  assert.equal(agency.followUp(s,t+35000),null);
}
test().catch(e=>{console.error(e);process.exitCode=1;});
