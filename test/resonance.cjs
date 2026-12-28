'use strict';
const assert=require('node:assert/strict');
const R=require('../shared/resonance'),core=require('../shared/petCore');
const context=require('../main/context'),M=require('../main/modelTools'),http=require('../main/modelRequest');
const agency=require('../shared/agency');
// Occasional DeepSeek text envelopes must never reach the speech bubble.
{
  const args={action:'look_back',emotion:'wary',say:'是你吗？'};
  const raw='<do_action>\n'+JSON.stringify(args)+'\n</do_action>';
  const parsed=http.unpack({content:raw},['do_action']);
  assert.equal(parsed.content,'');
  assert.equal(parsed.toolCalls[0].function.name,'do_action');
  assert.deepEqual(JSON.parse(parsed.toolCalls[0].function.arguments),args);
  assert.equal(http.unpack({content:'  今天真好。 '}).content,'今天真好。');
  assert.deepEqual(http.unpack({content:raw,tool_calls:parsed.toolCalls}),parsed);
  for(const text of [raw+'尾巴',raw+raw,'<do_action>{}', '<do_action>{','<tool_call>','<do_action>{"action":null}'])
    assert.throws(()=>http.unpack({content:text},['do_action']));
  assert.throws(()=>http.unpack({content:raw},['plan_actions']));
  assert.throws(()=>http.unpack({content:raw},[]));
  const say='第二次找到了小羊。',words={content:say,toolCalls:[]};
  const call=a=>({type:'function',function:{name:'do_action',arguments:JSON.stringify(a)}});
  const speech=call({say,action:'  '});
  assert.deepEqual(http.unpack({tool_calls:[speech]},['do_action']),words);
  assert.deepEqual(http.unpack({content:'<do_action>'+JSON.stringify({say})+'</do_action>'},['do_action']),words);
  for(const [calls,names] of [
    [[speech],[]],[[speech,speech],['do_action']],[[call({say,silent:true})],['do_action']],
    [[call({say,action:'feed'})],['do_action']],[[call({say:raw})],['do_action']]
  ])assert.deepEqual(http.unpack({tool_calls:calls},names),{content:'',toolCalls:calls});
}
const base={baseUrl:'https://api.deepseek.com/v1',model:'deepseek-flash'};
const modern={baseUrl:'https://api.openai.com/v1',model:'gpt-5'};
const turns=[{role:'user',content:'你好'}];
const clock=new Date(2026,8,16,13).getTime();
assert.equal(R.profile().id,'natural');
assert.equal(R.profile({resonance:'constructor'}).id,'natural');
assert.equal(R.options(base,'awake').thinking.type,'disabled');
assert.equal(R.options(base,'chat','还记得面试吗').reasoning_effort,'low');
assert.equal(R.options(base,'chat','还记得面试吗',true).thinking.type,'disabled');
assert.deepEqual(R.options({...base,baseUrl:'https://api.deepseek.com.example'},'chat'),{});
assert.deepEqual(R.options({...base,effort:'default'},'chat'),{});
assert.equal(R.options(modern,'chat','上次面试').reasoning_effort,'medium');
assert.equal(R.options({...modern,resonance:'light'},'chat','面试').reasoning_effort,'low');
assert.equal(R.options({...modern,resonance:'deep'},'awake').reasoning_effort,'low');
assert.deepEqual(R.recall([{text:'工作面试'},{text:'面试失落'},{text:'钓鱼',importance:6}], '还记得我工作面试吗',1),[{text:'工作面试'}]);
assert.ok(!http.prepare(modern,turns,{kind:'chat'}).temperature);
assert.ok(http.prepare(modern,turns,{kind:'chat'}).max_completion_tokens);
assert.ok(http.prepare(base,turns,{kind:'chat'}).max_tokens);
for(const resonance of ['light','natural','deep']){
  const conf={llm:{...base,resonance},autonomySeconds:45};
  const free={...conf,llm:{...conf.llm,freeOnly:true}};
  assert.ok(R.interval(free,{engaged:true,requested:1})>=90);
  assert.ok(R.interval(free,{})>=300);
  assert.ok(R.interval(free,{unchanged:true,requested:1})>=600);
  assert.ok(R.interval(conf,{quiet:true})>R.interval(conf,{}));
  assert.ok(R.interval(conf,{engaged:true})<R.interval(conf,{}));
  assert.ok(R.interval(conf,{unchanged:true})>R.interval(conf,{}));
  assert.ok(R.interval(conf,{engaged:true,latencyMs:8500})>=60);
  assert.ok(R.interval(conf,{requested:.01})>=5);
  for(const breed of core.BREEDS){
    const s=core.createState(breed.id);
    const steps=['come','flex_paw','slow_blink'].map(action=>({action,seconds:2.4}));
    const plan=core.normalizePlanSteps(steps,{state:s,now:clock,breed:breed.id,adaptive:true,autonomous:true,windowSec:15,maxSteps:R.profile(conf.llm).maxSteps});
    assert.deepEqual(plan.steps.map(x=>x.action),steps.map(x=>x.action),breed.id);
    const exhausted=core.normalizePlanSteps(steps,{state:{...s,stats:{...s.stats,energy:12}},now:clock,breed:breed.id,adaptive:true,autonomous:true,windowSec:15});
    assert.ok(exhausted.activeSteps<=1);
    for(const [k,ctx] of [['awake',2048],['chat',2048],['awake',3500],['chat',4096],['awake',8192]]){
      const llm={...modern,contextSize:ctx,resonance};
      const tools=M.modelTools(k,s,{llm});
      const msg=context.makeMessages(s,k,'还记得面试吗？',clock,{},45,45,tools,ctx,llm);
      const opts=http.prepare(llm,msg,{kind:k,tools,maxTokens:context.responseLimit(k,ctx)});
      assert.ok(context.estimate({messages:msg,tools})+opts.max_completion_tokens<=ctx);
      const fields=tools[0].function.parameters.properties;
      if(k==='awake')assert.equal(fields.steps.maxItems,R.profile(llm).maxSteps);
      for(const id of (fields.steps?.items.properties||fields).action.enum)
        assert.ok(!['feed','water','bathe','heal','carried','shake_hands'].includes(id));
    }
    const malicious={name:'plan_actions',args:{goal:'试探',watch:'pet',onReply:'feed',onTimeout:'heal',steps}};
    const result={steps:[{action:'come',seconds:3}],windowEnd:clock+30000};
    agency.arrange(result,[malicious]);agency.performed(s,result,result.steps[0],clock);
    agency.observe(s,'pet',clock+1000);assert.equal(agency.followUp(s,clock+1500),null);
  }
}
// A planned wish is private to one animal and one real episode, including
// when the user gives a different answer from the one the planner hoped for.
for(const breed of core.BREEDS)for(const responded of [false,true]){
  const s=core.createState(breed.id),now=clock;
  const plan={steps:[{action:'flex_paw',seconds:3}],source:'llm',windowSec:30};
  const args={steps:plan.steps,watch:'highfive',intent:'offer_paw',goal:'伸爪',
    wish:'一起看窗外的云',revisit:'returned',onReply:'wink',onTimeout:'slow_blink'};
  agency.arrange(plan,[{name:'plan_actions',args}]);
  assert.equal(agency.summary(s,now),'');
  agency.performed(s,plan,plan.steps[0],now);
  core.mind.startOffer(s,now,'offer_paw',6);
  if(responded)agency.observe(s,'highfive',now+3000);
  else core.mind.resolveOffer(s,now+6500,null);
  const answer=agency.followUp(s,now+7000);
  assert.equal(answer.action,responded?'wink':'slow_blink');
  assert.equal(agency.followUp(s,now+7200),null);
  agency.sensed(s,'present',now+8000);
  assert.doesNotMatch(agency.summary(s,now+9000),/窗外的云/);
  agency.sensed(s,'returned',now+12000);
  const memory=agency.summary(s,now+12500);
  assert.match(memory,/窗外的云/);
  assert.match(memory,responded?/击掌有回应/:/击掌没等到/);
  assert.doesNotMatch(JSON.stringify(s),/窗外的云/);
  assert.doesNotMatch(agency.summary(core.createState(breed.id),now+14000),/窗外的云/);
  agency.performed(s,{source:'llm'},{action:'look'},now+14500);
  assert.doesNotMatch(agency.summary(s,now+15000),/窗外的云/);
  assert.match(agency.summary(s,now+3600000),responded?/击掌有回应/:/击掌没等到/);
}
async function fallback(){
  const url=base.baseUrl+'/chat/completions';
  let count=0;
  const retry=async(url,req)=>{
    assert.equal(req.redirect,'error');
    const actual=JSON.parse(req.body);
    if(++count===1){
      assert.ok(actual.thinking);
      return {ok:false,status:400,text:async()=>'Unsupported parameter thinking'};
    }
    assert.equal(actual.thinking,undefined);
    return {ok:true,text:async()=>'{"choices":[{"message":{"content":"OK"}}]}'};
  };
  const send=fn=>http.send(url,http.prepare(base,turns),{},new AbortController().signal,()=>{},fn);
  await send(retry);assert.equal(count,2);
  assert.equal(http.prepare({...base,baseUrl:url},turns).thinking,undefined);
  http.reset();
  assert.equal(http.prepare(base,turns).thinking.type,'disabled');
  for(const status of [400,401,429,500]){
    count=0;
    await assert.rejects(send(async()=>{count++;return {ok:false,status,text:async()=>'thinking timeout'};}),/HTTP/);
    assert.equal(count,1);
  }
  console.log('All 15 cats and dogs: 3 profiles, 225 prompts, gesture budgets, privacy, provider negotiation and fallback passed.');
}
fallback().catch(e=>{console.error(e);process.exitCode=1});
