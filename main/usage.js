'use strict';
const fs=require('node:fs');
const path=require('node:path');
const day=86400000;
const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
const category=k=>['chat','compact','sleep','awake','wake','reminder'].includes(k)?k:'awake';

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
  const windows=[1,3,7].map(days=>({days,...blank(),groups:new Map()}));
  let latest=null;
  for(const row of rows){
    if(!Number.isSafeInteger(row.at)||row.at>now||row.at<=now-day*7)continue;
    if((!model||row.model===model)&&(!latest||latest.at<=row.at))latest=row;
    for(const win of windows){
      if(row.at<=now-day*win.days)continue;
      let key=JSON.stringify([row.model,row.kind]);
      if(!win.groups.has(key))win.groups.set(key,{model:row.model,kind:row.kind,...blank()});
      add(win,row);
      add(win.groups.get(key),row);
    }
  }
  for(const w of windows)w.groups=[...w.groups.values()].sort((a,b)=>b.requests-a.requests);
  return {windows,latest:latest&&{at:latest.at,model:latest.model,limit:latest.limit,input:latest.input}};
}

// Compact once per day. An interrupted last line does not spoil earlier
// usage, and a read-only home still gets a session-local count.
class UsageLedger{
  constructor(file,now=Date.now()){
    this.file=file;
    this.rows=[];
    this.pending=new Set();
    let raw='';
    try{raw=fs.readFileSync(file,'utf8');}catch{}
    for(const line of raw.split('\n')){
      if(!line)continue;
      try{
        const row=JSON.parse(line);
        if(Number.isSafeInteger(row?.at)&&row.at<=now&&row.at>now-7*day)
          this.rows.push(sample(row,{input_tokens:row.input,output_tokens:row.output,total_tokens:row.total,
            prompt_cache_hit_tokens:row.cached}));
      }catch{}
    }
    if(raw)this.compact(now);
    this.next=now+day;
  }
  compact(now){
    this.rows=this.rows.filter(x=>x.at>now-7*day);
    this.next=now+day;
    try{
      const tmp=this.file+'.new';
      fs.writeFileSync(tmp,this.rows.map(r=>JSON.stringify(r)+'\n').join(''),{mode:0o600});
      fs.renameSync(tmp,this.file);
    }catch{this.unsaved=true;}
  }
  start(request){
    const row=sample(request);
    this.pending.add(row);
    return row;
  }
  finish(row,raw){
    if(!this.pending.delete(row))return;
    Object.assign(row,reading(raw));
    this.rows.push(row);
    if(row.at>=this.next)return this.compact(row.at);
    try{
      fs.mkdirSync(path.dirname(this.file),{recursive:true});
      fs.appendFileSync(this.file,JSON.stringify(row)+'\n',{mode:0o600});
    }catch{this.unsaved=true;}
  }
  report(model,now=Date.now()){
    if(now>=this.next)this.compact(now);
    return {...aggregate([...this.rows,...this.pending],now,model),unsaved:!!this.unsaved};
  }
}
module.exports={UsageLedger,reading,aggregate,sample};
