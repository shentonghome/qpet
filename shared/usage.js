(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.QPetUsage=factory();
})(typeof self!=='undefined'?self:this,function(){
'use strict';
const day=86400000;
const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
const category=k=>['chat','compact','sleep','awake','wake','reminder','test'].includes(k)?k:'awake';

// Store only measured counts and scope. The provider's total already
// includes cached input, so cached tokens never get added a second time.
function reading(raw={}){
  const input=count(raw?.prompt_tokens??raw?.input_tokens);
  const output=count(raw?.completion_tokens??raw?.output_tokens);
  const total=count(raw?.total_tokens)??(input!==null&&output!==null?input+output:null);
  const cached=count(raw?.prompt_tokens_details?.cached_tokens??
    raw?.input_tokens_details?.cached_tokens??raw?.prompt_cache_hit_tokens);
  return {input,output,total,cached:input!==null&&cached!==null&&cached<=input?cached:null};
}
function sample(request,raw){
  return {at:request.at,model:String(request.model||'').slice(0,120),
    kind:category(request.kind),limit:count(request.limit),...reading(raw)};
}
function blank(){
  return {requests:0,input:0,output:0,total:0,cached:0,base:0,
    known:{input:0,output:0,total:0,cached:0}};
}
function add(group,row){
  group.requests++;
  for(const key of Object.keys(group.known)){
    if(count(row[key])===null)continue;
    group.known[key]++;
    group[key]+=row[key];
  }
  if(count(row.cached)!==null&&count(row.input)!==null)group.base+=row.input;
}
function aggregate(rows,now=Date.now(),model){
  const windows=[1,3,7].map(days=>{
    const n=days===1?24:days, step=day*days/n;
    const buckets=Array.from({length:n},(_,i)=>({end:now-step*(n-1-i),...blank()}));
    return {days,...blank(),groups:new Map(),buckets};
  });
  let latest=null;
  for(const row of rows){
    if(!Number.isSafeInteger(row.at)||row.at>now||row.at<=now-day*7)continue;
    if((!model||row.model===model)&&(!latest||latest.at<=row.at))latest=row;
    for(const win of windows){
      if(row.at<=now-day*win.days)continue;
      let key=JSON.stringify([row.model,row.kind]);
      if(!win.groups.has(key))win.groups.set(key,{model:row.model,kind:row.kind,...blank()});
      // Half-open (start, end] intervals match the totals, including at exact boundaries.
      const n=win.buckets.length;
      add(win.buckets[n-1-Math.floor((now-row.at)/(day*win.days/n))],row);
      add(win,row);
      add(win.groups.get(key),row);
    }
  }
  for(const w of windows)w.groups=[...w.groups.values()].sort((a,b)=>b.requests-a.requests);
  return {windows,latest:latest&&{at:latest.at,model:latest.model,limit:latest.limit,input:latest.input}};
}


return {day,reading,aggregate,sample};
});
