'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {day,reading,aggregate,sample}=require('../shared/usage.js');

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
      fs.mkdirSync(path.dirname(this.file),{recursive:true});
      const tmp=this.file+'.new';
      fs.writeFileSync(tmp,this.rows.map(r=>JSON.stringify(r)+'\n').join(''),{mode:0o600});
      fs.renameSync(tmp,this.file);
      this.unsaved=false;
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
    // Retry after a transient write/rename failure. Replacing the complete
    // in-memory history also prevents appending a pending request twice.
    if(this.unsaved||row.at>=this.next)return this.compact(row.at);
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
