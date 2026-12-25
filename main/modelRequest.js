'use strict';
const R=require('../shared/resonance');
const unsupported=new Set();
const service=llm=>llm.baseUrl.replace(/\/+$/,'').replace(/\/chat\/completions$/,'')+'|'+llm.model;
function prepare(llm,messages,opts={},latencyMs=0){
  const kind=opts.kind||'llm';
  const hints=unsupported.has(service(llm))?{}:
    R.options(llm,kind,messages.at(-1)?.content||'',latencyMs>3000);
  const body={model:llm.model,messages,...hints};
  const open=R.modern(llm);
  if(!open)body.temperature=opts.temperature??.85;
  body[open?'max_completion_tokens':'max_tokens']=R.outputLimit(llm,kind,opts.maxTokens||180,hints);
  if(opts.tools?.length){body.tools=opts.tools;body.tool_choice='auto';}
  return body;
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
    if(!attempt&&[400,422].includes(response.status)&&(body.reasoning_effort||body.thinking)&&
        /reasoning_effort|thinking\b/i.test(text)&&
        /unsupport|not (?:supported|permitted|allowed)|unknown (?:field|parameter|argument)|unrecognized|invalid (?:value|parameter)|不支持/i.test(text)&&!signal.aborted){
      rejected=service({baseUrl:url,model:body.model});
      const {thinking,reasoning_effort,...plain}=body;
      body=plain;
      continue;
    }
    throw Error('HTTP '+response.status);
  }
}
module.exports={prepare,send,reset:()=>unsupported.clear()};
