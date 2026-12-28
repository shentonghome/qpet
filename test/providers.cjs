'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {authorize}=require('../main/routerAuth');
const protocol=require('../main/modelProtocol');
const sample=Object.freeze({protocol:'anthropic',baseUrl:'https://sample.invalid/v1/'});
assert.equal(protocol.endpoint(sample),'https://sample.invalid/v1/messages');
for(const path of ['','/v1','/v1/messages','/v1/messages/'])
  assert.equal(protocol.endpoint({...sample,baseUrl:'https://sample.invalid'+path}),'https://sample.invalid/v1/messages');
assert.equal(protocol.endpoint(protocol.free),'https://openrouter.ai/api/v1/chat/completions');
assert.equal(protocol.headers(protocol.free,'unit').Authorization,'Bearer unit');
assert.deepEqual(protocol.headers(sample,'unit'),{'Content-Type':'application/json','x-api-key':'unit','anthropic-version':'2023-06-01'});
const body=protocol.messages({model:'test',max_completion_tokens:124,reasoning_effort:'high',
  messages:[{role:'system',content:'QPet'},{role:'developer',content:'gentle'},{role:'user',content:'hello'},
    {role:'assistant',tool_calls:[{id:'door',function:{name:'visit',arguments:'{"id":4}'}}]},
    {role:'tool',tool_call_id:'door',content:'ok'}],
  tools:[{type:'function',function:{name:'visit',description:'go there',parameters:{type:'object'}}}]});
assert.equal(body.max_tokens,124);
const flash={model:'deepseek-flash',messages:[{role:'user',content:'hi'}],thinking:{type:'disabled'}};
assert.deepEqual(protocol.messages(flash).thinking,{type:'disabled'});
assert.deepEqual(protocol.messages({...flash,thinking:{type:'enabled'},reasoning_effort:'low'}).output_config,{effort:'low'});
assert(!protocol.messages({...flash,model:'claude-haiku-5-5'}).thinking);
assert.equal(body.system,'QPet\n\ngentle');
assert.equal(body.tools[0].input_schema.type,'object');
assert.deepEqual(body.messages[1].content[0].input,{id:4});
assert.equal(body.messages[2].content[0].tool_use_id,'door');
assert(!Object.hasOwn(body,'reasoning_effort'));
const parsed=protocol.completion({usage:{input_tokens:12,output_tokens:3,cache_read_input_tokens:65,cache_creation_input_tokens:2},
  content:[{type:'thinking',thinking:'private'},{type:'text',text:'mew'},{type:'tool_use',id:'act',name:'plan',input:{steps:[1]}}]});
assert.equal(parsed.usage.total_tokens,82);
assert.equal(parsed.usage.prompt_tokens_details.cached_tokens,65);
assert.equal(parsed.choices[0].message.content,'mew');
assert(!JSON.stringify(parsed).includes('private'));
assert.deepEqual(JSON.parse(parsed.choices[0].message.tool_calls[0].function.arguments),{steps:[1]});
async function run(){
  const challenges=new Set();
  for(const mode of ['approve','badKey','deny','cancel','serverFailure','timeout']){
    const control=new AbortController();
    let exchanges=0,challenge,returned,fail;
    const key=await authorize({
      language:'zh-CN',signal:control.signal,timeout:mode==='timeout'?100:4500,
      open:async url=>{
        try{
          const auth=new URL(url),params=auth.searchParams;
          assert.equal(auth.origin,'https://openrouter.ai');
          assert.equal(params.has('code_verifier'),false);
          assert.equal(params.get('code_challenge_method'),'S256');
          challenge=params.get('code_challenge');
          assert(!challenges.has(challenge)); challenges.add(challenge);
          if(mode==='cancel'){control.abort();return;}
          if(mode==='timeout')return;
          const callback=new URL(params.get('callback_url'));
          assert.equal(callback.hostname,'localhost');
          assert(callback.port);
          const res=await fetch(callback+'?state=incorrect&code=fake');
          assert.equal(res.status,400);
          assert.equal(exchanges,0);
          callback.search=mode==='deny'?'?error=access_denied':'?code=test-code&state='+params.get('state');
          returned=fetch(callback).then(async res=>{
            assert.equal(res.status,200);
            const message=await res.text();
            assert.match(message,/QPet/);
            assert(!message.includes('unit-only'));
          });
          await returned;
        }catch(e){fail=e;throw e;}
      },
      request:async(url,options)=>{
        try{
          exchanges++;
          assert.equal(url,'https://openrouter.ai/api/v1/auth/keys');
          assert.equal(options.redirect,'error');
          const body=JSON.parse(options.body);
          assert.equal(body.code,'test-code');
          assert.equal(createHash('sha256').update(body.code_verifier).digest('base64url'),challenge);
          return {ok:mode!=='serverFailure',json:async()=>({key:mode==='badKey'?'x':'unit-only'})};
        }catch(e){fail=e;throw e;}
      }
    });
    await returned;
    if(fail)throw fail;
    assert.equal(key,mode==='approve'?'unit-only':null,mode);
    assert.equal(exchanges,['approve','badKey','serverFailure'].includes(mode)?1:0,mode);
  }
  assert.equal(challenges.size,6);
  console.log('Providers: Messages, tool round-trip, usage, six loopback sign-in paths and cancellation passed.');
}
run().catch(err=>{console.error(err);process.exitCode=1;});
