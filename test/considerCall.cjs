'use strict';
const assert=require('node:assert/strict');
const core=require('../shared/petCore');
const H=require('../shared/habitat');
const {CallDecider,Link,callDeadline}=require('../shared/modelLink');
const now=new Date(2026,11,21,13).getTime();
const config={llm:{enabled:true,model:'deepseek-v4-flash',baseUrl:'https://api.deepseek.com',
  effort:'high',resonance:'deep',contextSize:8192},autonomySeconds:45};
const layout=H.fresh();
const item=type=>layout.items.find(f=>f.type===type);
const base={kind:'spot',room:'garden',recent:0,activity:'free',leaning:'come'};
function place(type){
  const f=item(type);
  return {...base,kind:'place',id:f.id,room:H.roomAt(f.x,f.z).id};
}
function fresh(s,p,request,current=()=>true,llm=config.llm){
  return new CallDecider(()=>now).decide(s,layout,p,llm,request,current);
}
async function exercise(){
  const secret='DO_NOT_FORWARD';
  Object.assign(item('tree'),{label:secret,name:secret,use:secret,room:secret});
  for(const breed of core.BREEDS){
    const s=core.createState(breed.id);
    s.pet.name=s.pet.personality=secret;
    s.memory={summary:secret};
    Object.assign(s.stats,{private:secret,mood:secret,energy:78.648109,attachment:{private:secret}});
    layout.likes[breed.id]={tree:99999};
    const snapshot=JSON.stringify(s);
    const proposal={...place('tree'),x:345.78,z:765.43,name:secret,note:secret,history:[secret]};
    assert.equal(await fresh(s,proposal,payload=>{
      assert.equal(payload.kind,'awake');
      assert.equal(payload.limit,32);
      assert.deepEqual(payload.options,{thinking:{type:'disabled'}});
      assert.deepEqual(payload.messages.map(m=>m.role),['system','user']);
      assert.doesNotMatch(JSON.stringify(payload),/DO_NOT_FORWARD|345\.78|765\.43|99999/);
      const info=JSON.parse(payload.messages[1].content);
      assert.equal(info.伙伴,breed.name);
      assert.equal(info.性格,core.PERSONALITIES[breed.temper].name);
      assert.equal(info.energy,79);
      assert.equal(info.直觉,'想靠近');
      assert.equal(info.邀请,H.catalog.tree.name);
      assert.equal(info.玩法,breed.species==='dog'?'sniff':'climb');
      assert.equal(info.去过几次,30);
      for(const key of ['mood','attachment','id','x','z'])assert.ok(!Object.hasOwn(info,key));
      return ' stay\n'; // A real decision can reverse the local leaning.
    }),'stay');
    for(const [target,activity,choice] of [[place('wool'),'resting','wait'],[place('ball'),'moving','stay'],[base,'curious','come']]){
      assert.equal(await fresh(s,{...target,activity,recent:2},()=>choice),choice);
    }
    assert.equal(JSON.stringify(s),snapshot);
  }
  const s=core.createState('siamese');
  const unavailable=async(p=base,pet=s,llm=config.llm)=>{
    let sent=false;
    assert.equal(await fresh(pet,p,()=>{sent=true;return 'come';},()=>true,llm),null);
    assert.ok(!sent);
  };
  await unavailable(base,s,{enabled:false});
  for(const patch of [{sleeping:true},{sick:true},{doze:{}},{waking:{end:now+1}},{preferences:{quiet:true}},
    {corrections:{meet:true,until:now+1}},{stats:{energy:15}},{stats:{energy:NaN}},{pet:{breed:'__proto__'}}]){
    await unavailable(base,{...s,...patch});
  }
  for(const patch of [{kind:'chat'},{kind:'yarn'},{kind:'stroll'},{kind:'place'},{kind:'place',id:'4'},{kind:'place',id:-1},{kind:'place',id:1e8},
    {kind:'place',id:item('tree').id,room:'kitchen'},{room:'__proto__'},{activity:'sit'},{recent:1.1},{recent:5},
    {recent:-1},{recent:'1'},{leaning:'now'},{leaning:['come']},{id:1}])await unavailable({...base,...patch});
  await unavailable(place('litter'),core.createState('golden'));
  for(const bad of ['come!', 'go', 'stay\ncome', 'Come', '{"answer":"come"}', '<tool_call>come</tool_call>',
    ['wait'],true,3,null,undefined])assert.equal(await fresh(s,base,()=>bad),null);
  assert.equal(await fresh(s,base,()=>{throw Error('offline');}),null);
  assert.equal(await fresh(s,base,req=>{
    assert.equal(req.messages[0].role,'developer');
    assert.equal(req.options.reasoning_effort,'low');
    assert.equal(req.limit,96);
    return 'come';
  },()=>true,{enabled:true,baseUrl:'https://api.openai.com/v1',model:'gpt-5-mini'}),'come');

  let time=now,resolve,sent=0,current=true;
  const statuses=[];
  const link=new Link({config,now:()=>time,send:(_,status)=>statuses.push(status),
    request:()=>new Promise(done=>{sent++;resolve=done;})});
  const ask=()=>link.considerCall(s,layout,base,()=>current);
  const pending=ask();
  assert.ok(link.status.busy&&!link.available('chat'));
  assert.equal(await ask(),null);
  assert.equal(sent,1);
  resolve({ok:true,content:'wait'});
  assert.equal(await pending,'wait');
  assert.ok(!link.status.busy&&link.status.connectedUntil>time&&link.available('chat'));
  assert.equal(await ask(),null);
  assert.equal(sent,1);
  for(const reason of ['interrupted','sleep','late','failed','reconfigured']){
    time+=61000;
    const task=ask();
    assert.ok(link.status.busy);
    if(reason==='interrupted')current=false;
    if(reason==='sleep')s.sleeping=true;
    if(reason==='late')time+=callDeadline;
    if(reason==='reconfigured')link.update(config,true);
    resolve({ok:reason!=='failed',content:'come'});
    assert.equal(await task,null,reason);
    assert.equal(link.status.busy,false);
    assert.equal(link.failures,0);
    current=true;s.sleeping=false;
  }
  assert.equal(sent,6);
  assert.ok(statuses.some(v=>v.busy)&&!statuses.at(-1).busy);
  time+=61000;
  link.failures=1;
  assert.equal(await ask(),null);
  assert.equal(sent,6);
  console.log('Room invitations passed for '+core.BREEDS.length+' pets, including privacy, cooldown, stale replies and provider limits.');
}
exercise().catch(error=>{console.error(error);process.exitCode=1;});
