(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory();
  else root.QPetResonance=factory();
})(typeof self!=='undefined'?self:this,function(){
'use strict';
// Profiles change attention, recall and deliberation. Every pet retains its repertoire and memories.
const profiles = {
  light:   {id:'light',  recent:5, recall:1, maxSteps:3, idle:145, engaged:39, quiet:240},
  natural: {id:'natural',recent:12,recall:3, maxSteps:5, idle:50,  engaged:18, quiet:115},
  deep:    {id:'deep',   recent:22,recall:6, maxSteps:8, idle:31,  engaged:7,  quiet:86}
};
function profile(llm){
  return Object.hasOwn(profiles,llm?.resonance)?profiles[llm.resonance]:profiles.natural;
}
function effort(llm){
  return ['default','none','low','medium','high'].includes(llm?.effort)?llm.effort:'auto';
}
// Match the actual service as well as the model. Routers and private
// deployments with the same model name may use entirely different options.
function tuning(llm){
  if(!llm||llm.protocol==='anthropic')return '';
  const base=String(llm.baseUrl||'').replace(/\/+$/,'').replace(/\/chat\/completions$/,'');
  const model=llm.model;
  if(base==='https://api.minimax.cn/v1'&&/^MiniMax-M(?:3\.1-Flash|4(?:-Highspeed)?)$/.test(model))return 'minimax';
  if(base==='https://api.moonshot.cn/v1'&&/^kimi-k3\.(?:2-flash|1-pro)$/.test(model))return 'kimi';
  if(base==='https://ark.cn-beijing.volces.com/api/v3'&&/^doubao-seed-2-0-(mini|lite)-260428$/.test(model))return 'doubao';
  if(base==='https://open.bigmodel.cn/api/paas/v4'){
    if(model==='glm-4.7-flash')return 'glm';
    if(['glm-5.3-flash','glm-5.4'].includes(model))return 'always';
  }
  if(base==='https://api.siliconflow.cn/v1'&&['Qwen/Qwen3-8B','Qwen/Qwen3.5-4B'].includes(model)||
     base==='https://dashscope.aliyuncs.com/compatible-mode/v1'&&['qwen-flash','qwen-plus'].includes(model))return 'qwen';
  if(base==='https://api-inference.modelscope.cn/v1')return 'modelscope';
  return '';
}
function modern(llm){
  return ['minimax','kimi'].includes(tuning(llm))||
    /^https:\/\/api\.openai\.com(?:\/|$)/i.test(llm?.baseUrl)&&/^(?:o[134](?:-|$)|gpt-[56](?:[.-]|$))/i.test(llm.model);
}
function complex(text) {
  return /记不记得|还记得|上(?:次|周|个星期|个月)|前几天|之前说|约定|面试|失落|焦虑|很难过|孤独|伤心|不知怎么办|一言难尽|纠结|有点遗憾|怎么安慰/.test(text);
}
function options(llm,kind,text='',slow=false){
  const manual=effort(llm);
  if(manual==='default')return {};
  const mode=tuning(llm);
  if(mode==='minimax'||mode==='kimi'){
    // These models default to maximum effort and cannot turn thinking off.
    if(manual==='auto'||manual==='none')return {reasoning_effort:'low'};
    return {reasoning_effort:llm.model==='kimi-k3.1-pro'&&manual==='medium'?'high':manual};
  }
  if(mode==='always'||mode==='modelscope')return {};
  const think=manual!=='auto'&&manual!=='none';
  if(mode==='glm'||mode==='doubao')return {thinking:{type:think?'enabled':'disabled'}};
  if(mode==='qwen')return {enable_thinking:think};
  const ds=/^https:\/\/api\.deepseek\.com(?:\/|$)/i.test(llm?.baseUrl)&&/^deepseek-(?:flash|v4-)/i.test(llm.model);
  const open=modern(llm);
  if(!ds&&!open&&manual==='auto')return {};
  const layer=profile(llm);
  const deliberate=!slow&&layer.id!=='light'&&(kind==='compact'||kind==='chat'&&complex(text));
  // DeepSeek maps medium to high. Keep real-time answers at low or disabled.
  if(ds){
    const value=manual==='auto'?(deliberate||(!slow&&kind==='awake'&&layer.id==='deep')?'low':'none'):manual;
    return value==='none'?{thinking:{type:'disabled'}}:
      {thinking:{type:'enabled'},reasoning_effort:value==='low'?'low':'high'};
  }
  if(manual==='auto'&&/^(?:o1-mini|o1-preview|gpt-5-(?:chat|pro))/.test(llm.model))return {};
  return {reasoning_effort:manual!=='auto'?manual:deliberate?'medium':'low'};
}
function outputLimit(llm,kind,normalLimit,opts){
  // Reasoning can consume a short connection test before the first word.
  const mode=tuning(llm);
  if(!(opts?.reasoning_effort&&opts.reasoning_effort!=='none')&&
    (!mode||opts?.thinking?.type==='disabled'||opts?.enable_thinking===false))return normalLimit;
  const size=Number(llm.contextSize)||8192;
  const reserve=Math.min(Math.floor(size*(size <= 2500 ? .23 : .36)),
    ['medium','high'].includes(opts?.reasoning_effort)?1900:800);
  return Math.max(normalLimit, reserve);
}
function interval(config,{latencyMs=0,quiet=false,engaged=false,unchanged=false,requested=0}={}){
  const p=profile(config?.llm);
  const scale=Math.max(15,Math.min(600,Number(config?.autonomySeconds)||45))/45;
  const base=(quiet?p.quiet:engaged?p.engaged:p.idle)*scale;
  const floor=quiet?45:engaged?5:15;
  const pace=Math.max(floor, latencyMs>6000?60:latencyMs>3000?22:0);
  const proposed=Number(requested)>0?Number(requested):base;
  // A suggested brief pause may shorten a plan but never generate a polling loop.
  const time=Math.max(quiet?base:base*.5,proposed);
  // Free routing is shared and may be rate limited. Keep ordinary idle
  // behaviour local between observations. Direct chats bypass this clock.
  if(config?.llm?.freeOnly||tuning(config?.llm)==='modelscope'){
    const rest=quiet||unchanged&&!engaged?600:engaged?90:300;
    return Math.round(Math.max(rest,Math.min(900,time)));
  }
  return Math.round(Math.max(pace,Math.min(300,time*(unchanged&&!engaged&&!requested?1.6:1))));
}
function staleAfter(kind){
  return ({chat:12500,awake:15500,sleep:16000,wake:10000,compact:30000,test:15000})[kind]||15000;
}
// Include topic matches as well as recent messages, without uploading the whole journal.
function recall(items,query,limit){
  if(!limit||!query)return [];
  const chars=String(query).toLowerCase().match(/[\u3400-\u9fff]{2,}|[a-z0-9]{3,}/g)||[];
  const keywords=new Set(chars.flatMap(w=>/^[a-z0-9]+$/.test(w)?[w]:
    Array.from({length:w.length-1},(_,i)=>w.slice(i,i+2))).filter(w=>!['记得','还记','之前','那个','我们','什么','上次','主人'].includes(w)));
  return items.filter(it=>it.text&&it.kind!=='tool').map((it,i)=>{
    const text=it.text.toLowerCase();
    const matches=[...keywords].reduce((n,w)=>n+Number(text.includes(w)),0);
    return {it,i,score:matches?matches*3+Math.min(3,Number(it.importance)||0):0};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||b.i-a.i).slice(0,limit).map(x=>x.it);
}
function hint(llm){
  const p=profile(llm);
  const focus=p.id==='deep'?'留意未完成的小心愿和实际反馈，联系有关的旧事，必要时改变打算。':
    p.id==='light'?'安静优先，关注重要变化。':'按最近回应调整陪伴节奏。';
  return focus+'一次最多'+p.maxSteps+'步，可选零步。不要为凑步数表演。等待回应时先停下，onReply 和 onTimeout 可分别填一个回应后、无人回应后的小动作 ID。';
}
// A single short, synthetic check. Never send the real pet, household or
// conversation, never execute diagnostic actions or store the generated text.
function probeMessages(){
  return [{role:'user',content:'只返回 JSON {"name":"最新称呼","action":"动作编号"}。主人先说叫我星星，后来纠正说改叫我小夏。她正在开会，想要你安静眨眼。可选 bark（叫）、invite（邀玩）、slow_blink（慢眨眼）。'}];
}
function probeResult(text,elapsed){
  let data;
  try{data=JSON.parse(String(text).trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,''));}catch{}
  const understood=data?.name==='小夏'&&data?.action==='slow_blink';
  return {ok:true,understood,elapsed:Math.max(0,Math.round(elapsed))};
}
return {profile,effort,modern,tuning,complex,options,outputLimit,interval,staleAfter,recall,hint,probeMessages,probeResult};
});
