'use strict';
// The planner speaks one language. Only the last outbound boundary converts
// system blocks, tool schemas, credentials and usage into a provider dialect.
const free=Object.freeze({baseUrl:'https://openrouter.ai/api/v1',model:'openrouter/free',protocol:'openai'});
const protocol=llm=>llm?.protocol==='anthropic'?'anthropic':'openai';
function endpoint(llm){
  const base=String(llm.baseUrl||'').trim().replace(/\/+$/,'');
  if(protocol(llm)==='anthropic')
    return /\/messages$/.test(base)?base:base+(/\/v1$/.test(base)?'/messages':'/v1/messages');
  return base.endsWith('/chat/completions')?base:base+'/chat/completions';
}
function headers(llm,key){
  const out={'Content-Type':'application/json'};
  if(protocol(llm)==='anthropic'){
    out['anthropic-version']='2023-06-01';
    if(key)out['x-api-key']=key;
  }else if(key)out.Authorization='Bearer '+key;
  return out;
}
function messages(body){
  const system=[],dialog=[];
  for(const row of body.messages){
    const text=String(row.content||'').trim();
    if(row.role==='system'||row.role==='developer'){if(text)system.push(text);continue;}
    if(row.role==='tool'&&row.tool_call_id){
      dialog.push({role:'user',content:[{type:'tool_result',tool_use_id:row.tool_call_id,content:text}]});
      continue;
    }
    const role=row.role==='assistant'?'assistant':'user';
    if(role==='assistant'&&row.tool_calls?.length){
      const content=text?[{type:'text',text}]:[];
      for(const call of row.tool_calls)content.push({type:'tool_use',id:call.id,name:call.function.name,
        input:JSON.parse(call.function.arguments||'{}')});
      dialog.push({role,content});
    }else if(text)dialog.push({role,content:text});
  }
  if(!dialog.length)throw Error('empty messages');
  const result={model:body.model,max_tokens:body.max_tokens||body.max_completion_tokens||512,messages:dialog};
  // These fields originate only from the DeepSeek adapter. Its Messages
  // endpoint defaults to thinking even on short, real-time turns.
  if(/^deepseek-(?:flash|v4-)/i.test(body.model)&&['enabled','disabled'].includes(body.thinking?.type)){
    result.thinking={type:body.thinking.type};
    if(body.thinking.type==='enabled'&&['low','high'].includes(body.reasoning_effort))
      result.output_config={effort:body.reasoning_effort};
  }
  if(system.length)result.system=system.join('\n\n');
  if(body.tools?.length){
    result.tools=body.tools.map(t=>t.function||t).map(fn=>({name:fn.name,description:fn.description||'',
      input_schema:fn.parameters||{type:'object',properties:{}}}));
    result.tool_choice={type:'auto'};
  }
  return result;
}
function completion(data){
  const content=[],tool_calls=[];
  for(const block of data?.content||[]){
    if(block.type==='text'&&typeof block.text==='string')content.push(block.text);
    if(block.type==='tool_use'&&typeof block.name==='string'&&block.input&&typeof block.input==='object')
      tool_calls.push({type:'function',id:block.id,function:{name:block.name,arguments:JSON.stringify(block.input)}});
  }
  const answer={choices:[{message:{role:'assistant',content:content.join('\n'),tool_calls}}]};
  if(data?.usage){
    const count=k=>Math.max(0,Math.floor(Number(data.usage[k])||0));
    const hit=count('cache_read_input_tokens'),created=count('cache_creation_input_tokens');
    const input=count('input_tokens')+hit+created,output=count('output_tokens');
    answer.usage={prompt_tokens:input,completion_tokens:output,total_tokens:input+output,
      prompt_tokens_details:{cached_tokens:hit},cache_creation_input_tokens:created};
  }
  return answer;
}
module.exports={endpoint,protocol,headers,messages,completion,free};
