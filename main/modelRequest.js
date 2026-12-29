'use strict';
const R=require('../shared/resonance');
const {petText}=require('../shared/petCore');
const unsupported=new Set();
const service=llm=>llm.baseUrl.replace(/\/+$/,'').replace(/\/chat\/completions$/,'')+'|'+llm.model;
function prepare(llm,messages,opts={},latencyMs=0){
  const kind=opts.kind||'llm';
  const hints=unsupported.has(service(llm))?{}:
    R.options(llm,kind,messages.at(-1)?.content||'',latencyMs>3000);
  const body={model:llm.model,messages,...hints};
  const open=R.modern(llm);
  if(!open&&R.tuning(llm)!=='modelscope')body.temperature=opts.temperature??.85;
  body[open?'max_completion_tokens':'max_tokens']=R.outputLimit(llm,kind,opts.maxTokens||180,hints);
  if(opts.tools?.length){body.tools=opts.tools;body.tool_choice='auto';}
  return body;
}
// Some compatible models put a single action in the content channel.
// Only recover an entire JSON object under a tool offered on this turn.
// It still goes through the same species, care and gesture checks.
function spokenOnly(args){
  if(!args || args.silent===true || typeof args.say!=='string')return '';
  if(args.action!==undefined&&(typeof args.action!=='string'||args.action.trim()))return '';
  const say=petText(args.say);
  return /<\/?(?:do_action|plan_actions|tool_call)\b/i.test(say)?'':say;
}
function unpack(msg,names=[]){
  const content=typeof msg?.content==='string'?msg.content.trim():'';
  const toolCalls=Array.isArray(msg?.tool_calls)?msg.tool_calls:[];
  // A single chat call can contain speech with no chosen action. Preserve
  // its words, without assigning a tool or manufacturing an action.
  const fn=toolCalls.length===1&&toolCalls[0]?.function;
  if(!content&&fn?.name==='do_action'&&names.includes(fn.name)){
    let args=fn.arguments;
    if(typeof args==='string'){
      try{args=JSON.parse(args);}catch{return {content,toolCalls};}
    }
    const say=spokenOnly(args);
    if(say)return {content:say,toolCalls:[]};
  }
  if(!/<\/?(?:do_action|plan_actions|tool_call)\b/i.test(content))return {content,toolCalls};
  if(toolCalls.length)return {content:'',toolCalls};
  if(content.length>12000)throw Error('bad action envelope');
  const match=/^<(do_action|plan_actions)>\s*(\{[\s\S]*\})\s*(?:<\/\1>)?$/u.exec(content);
  if(!match||!names.includes(match[1]))throw Error('bad action envelope');
  let args;
  try{args=JSON.parse(match[2]);}catch{throw Error('bad action payload');}
  const say=match[1]==='do_action'&&spokenOnly(args);
  if(say)return {content:say,toolCalls:[]};
  if(match[1]==='do_action'?typeof args?.action!=='string':!Array.isArray(args?.steps))
    throw Error('bad action payload');
  return {content:'',toolCalls:[{type:'function',function:{name:match[1],arguments:match[2]}}]};
}
async function send(url,body,headers,signal,record,request=fetch){
  let rejected;
  for(let attempt=0;attempt<2;attempt++){
    record();
    const response=await request(url,{method:'POST',redirect:'error',headers,
      body:JSON.stringify(body),signal});
    const text=await response.text();
    if(response.ok){
      let data;
      try{data=JSON.parse(text);}catch{throw Error('bad response');}
      if(rejected&&data?.choices?.[0]?.message)unsupported.add(rejected);
      return data;
    }
    if(!attempt&&[400,422].includes(response.status)&&(body.reasoning_effort||body.thinking||Object.hasOwn(body,'enable_thinking'))&&
        /reasoning_effort|(?:enable_)?thinking\b/i.test(text)&&
        /unsupport|not (?:supported|permitted|allowed)|unknown (?:field|parameter|argument)|unrecognized|invalid (?:value|parameter)|不支持/i.test(text)&&!signal.aborted){
      rejected=service({baseUrl:url,model:body.model});
      const {thinking,reasoning_effort,enable_thinking,...plain}=body;
      body=plain;
      continue;
    }
    throw Error('HTTP '+response.status);
  }
}
module.exports={prepare,send,unpack,reset:()=>unsupported.clear()};
