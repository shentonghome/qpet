'use strict';
const assert=require('node:assert/strict');
const core=require('../shared/petCore');
const habitat=require('../shared/habitat');
const {LocalSession}=require('../shared/localSession');
const {Link,performance,requestBody,canInWorld}=require('../shared/modelLink');
const {estimate}=require('../main/context');
const config={llm:{enabled:true,contextSize:8192},autonomySeconds:45,sleepAutonomyMinutes:15};
const midday=new Date(2026,11,21,14).getTime();
const layout=habitat.fresh(),start={x:0,z:.4};
const target=type=>layout.items.find(f=>f.type===type).id;
const homeFor=s=>({room:'living',items:habitat.choices(layout,s.pet,start,28)});
const proposal=(type,steps)=>JSON.stringify({destination:target(type),steps});
const run=(s,reply,home=homeFor(s),phase='present')=>
  performance(reply,s,'awake',midday,45,config.llm,home,phase);

const chores={plant:'播种',waterPlants:'浇水',harvest:'收获',cook:'做宠物加餐',craft:'编织',serve:'端来加餐',decorate:'布置'};
const tricks=['wave','dance','dance_steps','keyboard','carried','fortune','glass_single','glass_pair','glass_high'];
for(const id of [...tricks,...Object.keys(chores),'swing','play_piano','__proto__','toString',undefined,{}])
  assert.equal(canInWorld(id),false);
for(const id of ['sit','listen','sharpen_claws','welcome_wag','invite','rub','sniff','pom','bat_ball','look','groom',
  'play_bow','flex_paw','tailplay','scratch','hide_box','slow_blink','loaf','chin_rest'])assert.ok(canInWorld(id),id);

for(const breed of core.BREEDS){
  const s=core.createState(breed.id),home=homeFor(s);
  const dog=breed.species==='dog';
  const tree=target('tree'),fish=target('aquarium');
  const world={...home,ownerActivity:'cook',items:[...home.items,
    {id:901,type:'piano',room:'living'}, {id:902,type:'hammock',room:'garden'}]};
  const bodyOf=req=>JSON.parse(req.messages[1].content.split('\n')[0]);
  for(const [ownerActivity,label] of Object.entries(chores))for(const kind of ['awake','chat']){
    const req=requestBody(kind,s,midday,config.llm,'','',0,{home:{...world,ownerActivity}});
    const guide=req.messages[0].content,body=bodyOf(req);
    assert.ok(body.主人近一分钟的活动.includes(label));
    assert.match(guide,/真实猫狗/);
    const choices=guide.match(/action 只能从这里选 ([^。]+)/)[1].split(',');
    assert.ok(choices.every(canInWorld)&&choices.includes(dog?'welcome_wag':'sharpen_claws'));
    for(const id of ['listen','look','flex_paw','invite','rub'])assert.ok(choices.includes(id),breed.id+' '+id);
    assert.ok(body.偏爱.every(canInWorld));
  }
  for(const ownerActivity of ['PRIVATE','__proto__',{},['plant'],null]){
    const body=bodyOf(requestBody('awake',s,midday,config.llm,'','',0,{home:{...world,ownerActivity}}));
    assert.equal(body.主人近一分钟的活动,undefined);
  }
  for(const kind of ['sleep','awake']){
    const body=bodyOf(requestBody(kind,s,midday,config.llm,'','',0,{home:world,phase:'away'}));
    assert.equal(body.主人近一分钟的活动,undefined);
  }
  const stageOnly=JSON.stringify({steps:['dance']});
  assert.equal(performance(stageOnly,s,'awake',midday,45).steps[0].action,'dance');
  assert.doesNotMatch(requestBody('chat',s,midday,config.llm).messages[0].content,/小小世界/);
  for(const kind of ['awake','chat']){
    const perform=data=>performance(JSON.stringify(data),s,kind,midday,45,config.llm,world);
    const task=perform({steps:['cook','plant','dance'],goal:'代替主人做饭',wish:'给你做饭',revisit:'chat',
      watch:'play',intent:'invite_play',reply:'播种浇花就交给我啦！我先凑过去闻闻泥土。'});
    assert.ok(task.steps.some(step=>['sniff_food','sniff','look_up','sit'].includes(step.action)),breed.id);
    assert.equal(task.attempt,undefined);
    if(kind==='chat'){
      assert.equal(task.reply,'我先凑过去闻闻泥土。');
      assert.equal(perform({reply:'我不会做饭，但我会陪你做饭呀。',steps:['look']}).reply,'我不会做饭，但我会陪你做饭呀。');
      assert.equal(perform({reply:'我来替你种花！',steps:['look']}).reply,'我在旁边陪你呀。');
    }
    const piano=perform({destination:901,steps:['play_piano','flex_paw','hop','listen','wave']});
    assert.equal(piano.destination,901);
    assert.deepEqual(piano.steps.map(x=>x.action),['listen']);
    const hammock=perform({destination:902,steps:['swing','run','sharpen_claws','tailplay','lie']});
    assert.equal(hammock.destination,902);
    assert.deepEqual(hammock.steps.map(x=>x.action),['lie']);
    assert.deepEqual(perform({destination:902,steps:['dance']}).steps,[]);
    assert.deepEqual(perform({destination:fish,steps:['glass_high','pounce','look']}).steps.map(x=>x.action),['look']);
    const invite=perform({steps:['flex_paw'],watch:'highfive',intent:'offer_paw',onReply:'rub',onTimeout:'wave'});
    assert.equal(invite.steps[0].offer,'offer_paw');
    assert.equal(invite.attempt.onReply,'rub');
    assert.equal(invite.attempt.onTimeout,undefined);
    const natural=dog?'welcome_wag':'sharpen_claws';
    assert.equal(perform({steps:[natural]}).steps[0].action,natural);
  }
  const forged={...home,ownerAddress:'PRIVATE',items:home.items.map(item=>({
    ...item,label:'PRIVATE',position:'PRIVATE',use:'high'}))};
  const view=requestBody('awake',s,midday,config.llm,'','',0,{home:forged});
  assert.doesNotMatch(JSON.stringify(view),/PRIVATE/);
  assert.match(view.messages[1].content,/小鱼缸/);
  assert.ok(view.messages[1].content.includes(dog?'"sniff"':'"climb"'));
  assert.doesNotMatch(JSON.stringify(requestBody('sleep',s,midday,config.llm,'','',0,{home})),/小鱼缸/);
  // A scene-only choice lets the controller use the actual object. No
  // fabricated "look" should swallow the room's interaction after chat.
  const chosen=run(s,proposal('aquarium',[]));
  assert.equal(chosen.destination,fish);
  const askFish=(item,list,stock=0,owner='我们去看看小鱼，再来找我吧。')=>performance(
    JSON.stringify({reply:'出发啦',destination:item,steps:['look']}),s,'chat',midday,45,{},
    {...home,items:list,scene:{tankStock:stock}},'present',owner);
  const tub={type:'bath',id:981,room:'living'},options=[...home.items,tub];
  assert.equal(askFish(981,[tub]).destination,undefined);
  assert.equal(askFish(981,options,2).destination,fish);
  assert.equal(askFish(fish,options).destination,undefined);
  assert.equal(askFish(0,options,2).destination,undefined);
  assert.equal(askFish(981,options,1,'别去看鱼，我们去看看浴缸。').destination,981);
  assert.equal(askFish(981,options,1,'Shall we go watch the fish?').destination,fish);
  assert.deepEqual(chosen.steps,[]);
  const chat=performance(JSON.stringify({reply:'去看看',destination:fish,steps:[]}),s,'chat',midday,45,{},home);
  assert.equal(chat.reply,'去看看');
  assert.deepEqual(chat.steps,[]);
  for(const destination of [-1,'21',999,null,{},true]){
    assert.equal(run(s,JSON.stringify({destination,steps:[]})).destination,undefined);
  }
  // Species, body state and the current view are authoritative even when
  // a response references furniture from an earlier visit.
  assert.equal(run(s,proposal('litter',[])).destination,dog?undefined:target('litter'));
  if(!dog){
    for(const kind of ['awake','chat']){
      const bad={destination:target('litter'),steps:['stand','sit','lie','loaf','sleep','knead'],reply:'好呀'};
      const plan=performance(JSON.stringify(bad),s,kind,midday,45,{},home);
      assert.equal(plan.destination,target('litter'));
      assert.deepEqual(plan.steps,[],'a tray always uses its own short visit');
    }
  }
  const moves=['run','come','wander','hop','head_tilt'];
  for(const name of ['tree','desk','fridge','sofa']){
    const reply=JSON.stringify({destination:target(name),steps:moves,watch:'chat',onReply:'run'});
    const plan=run(s,reply);
    assert.equal(plan.destination,target(name));
    assert.ok(plan.steps.every(step=>!['come','wander','run'].includes(step.action)));
    assert.notEqual(plan.attempt?.onReply,'run');
    if(!dog||name==='sofa')assert.deepEqual(plan.steps.map(step=>step.action),['head_tilt']);
  }
  const staying={...home,perch:target('sofa')};
  assert.deepEqual(run(s,JSON.stringify({destination:0,steps:moves}),staying).steps.map(step=>step.action),['head_tilt']);
  assert.deepEqual(run(s,JSON.stringify({destination:0,steps:['run','hop']}),staying).steps,[]);
  assert.equal(run(s,proposal('sofa',[]),staying).destination,undefined);
  const grounded=run(s,proposal('rug',['hop']),staying);
  assert.equal(grounded.destination,target('rug'));
  assert.deepEqual(grounded.steps,[],'the room owns ground travel and jumps, including after dismount');
  for(const phase of ['focused','away']){
    const still=run(s,proposal('aquarium',['pounce']),home,phase);
    assert.deepEqual(still.steps,[]);
    assert.equal(still.destination,undefined);
  }
  const tired={...s,stats:{...s.stats,energy:21}};
  if(!dog)assert.equal(run(tired,proposal('tree',[])).destination,undefined);
  assert.equal(run(tired,proposal('sofa',[])).destination,target('sofa'));
  assert.equal(run(s,proposal('tree',[]),{items:home.items.filter(i=>i.id!==tree)}).destination,undefined);
  for(const changed of [{sleeping:true},{sick:true},{preferences:{quiet:true}}])
    assert.equal(run({...s,...changed},proposal('aquarium',[])).destination,undefined);
  for(const mode of ['perch','floor','overlay','off']){
    let now=midday;
    const received=[];
    const room=new LocalSession({now:()=>now,random:()=>.92,publish:(k,v)=>{if(k==='action')received.push(v);}});
    room.adopt({breed:breed.id});
    room.home={enabled:mode!=='off',available:()=>mode!=='overlay',
      sense:()=>mode==='floor'?home:staying};
    room.nextAction=now;
    room.queue=[{action:'run',seconds:3},{action:'hop',seconds:2}];
    room.tick();
    if(mode==='perch'){
      assert.equal(room.active.action,'sit');
      assert.equal(received.length,1);
      assert.ok(room.nextAction>now&&room.nextAction<=now+10000);
      now=room.nextAction+1;
      room.model={status:{ready:true},available:()=>false};
      const brain={windowEnd:now+20000};
      room.queue=[{brain,action:'run',seconds:3},{brain,action:'head_tilt',seconds:2}];
      room.tick();
      assert.equal(room.active.action,'head_tilt');
      assert.equal(received.at(-1).source,'llm');
      assert.ok(!received.some(v=>['hop','run'].includes(v.actionId)));
    }else assert.equal(room.active.action,'run',breed.id+' '+mode);
  }
  const text='还记得摄影比赛那天的故事吗'.repeat(25).slice(0,300);
  const memory={items:Array.from({length:30},(_,i)=>({
    kind:'chat_user',text:'摄影比赛时的小花猫'.repeat(10)+i,t:midday-60000+i
  }))};
  for(const resonance of ['light','natural','deep'])for(const contextSize of [2048,3500,4096,8192]){
    const llm={contextSize,resonance,baseUrl:'https://api.deepseek.com/v1',model:'deepseek-flash'};
    const req=requestBody('chat',{...s,memory},midday,llm,text,'刚轻轻摸了脑袋',0,{home:world,phase:'present'});
    assert.ok(estimate({messages:req.messages})+req.limit<=contextSize,breed.id+' '+contextSize);
    assert.ok(req.messages[1].content.includes(text));
    assert.match(req.messages[1].content,/小鱼缸/);
    assert.match(req.messages[1].content,/做宠物加餐/);
    assert.match(req.messages[0].content,/真实猫狗/);
  }
}

async function journey(){
  globalThis.QPetHabitat=habitat;
  const {Journey}=await import('../mobile/journey.js');
  const actor={moves:{gait:{walkHz:2.7,stride:1}},avatar:{dimensions:()=>({step:.35})}};
  for(const scenario of ['arrive','object','touch','stale','disabled','sick','sleep','new-room']){
    let now=midday,arrived=false,acted=false;
    const events=[],session=new LocalSession({now:()=>now,publish:(k,v)=>{if(k==='action')events.push(v);}});
    session.adopt({breed:'siamese'});
    const nav=new Journey(session.config.habitat,.31);
    const s=session.state;
    session.home={
      enabled:true,available:()=>true,sense:()=>({...homeFor(s),perch:nav.perch?.id}),
      visit(id,cb){
        const item=session.config.habitat.items.find(f=>f.id===id);
        assert.equal(item.type,'tree');
        return nav.follow(null,item,habitat.affordance(item,s.pet),'cat',()=>{
          arrived=true;
          acted=cb();
          if(acted===false)assert.ok(session.visitPlace(item.id,'sit',9));
        });
      }
    };
    session.model=new Link({config,now:()=>now,send:()=>{},request:async()=>({
      ok:true,content:proposal('tree',scenario==='object'?[]:[{action:'come'},{action:'look_back',emotion:'curious'}])
    })});
    session.planAhead(now,'awake');
    await new Promise(resolve=>setImmediate(resolve));
    assert.ok(nav.moving);
    assert.ok(!events.some(e=>e.source==='llm'));
    if(scenario==='touch')session.interact('pet','head');
    if(scenario==='stale')now+=120000;
    if(scenario==='disabled')session.model.update({...config,llm:{enabled:false}});
    if(scenario==='sick')s.sick=true;
    if(scenario==='sleep')session.interact('sleep');
    if(scenario==='new-room')assert.ok(session.furnish({...session.config.habitat,floor:1}));
    const cues=[];
    for(let frame=0;frame<1500&&nav.moving;frame++){
      now+=1000/30;
      nav.advance(actor,1/30,cue=>cues.push(cue));
    }
    assert.ok(arrived);
    assert.deepEqual(cues,['scratch','land','land','land']);
    assert.equal(acted,scenario==='arrive'?true:scenario==='object'?false:null,scenario);
    assert.equal(session.config.habitat.likes.siamese?.tree,acted===null?undefined:1,scenario);
    assert.equal(events.filter(e=>e.source==='habitat').length,scenario==='object'?1:0,scenario);
    const used=events.filter(e=>e.source==='llm');
    assert.equal(used.length,scenario==='arrive'?1:0,scenario);
    if(acted){
      assert.equal(used[0].actionId,'look_back');
      assert.equal(used[0].tone.emotion,'curious');
    }
  }
  console.log('House mind: 15 breeds, 7 owner activities, natural poses, invitations, destination privacy, real climb and six preemptions passed.');
}
journey().catch(error=>{console.error(error);process.exitCode=1;});
