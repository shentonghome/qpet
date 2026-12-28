// Release metadata stays on this device. It can light a badge, but it never
// supplies URLs, signing keys or installer paths to the downloader.
(function(root,create){
  if(typeof module==='object'&&module.exports)module.exports=create();
  else root.QPetReleaseNotice=create();
})(globalThis,()=>{
'use strict';
const ttl=12*3600000;
const valid=v=>typeof v==='string'&&/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(v);
function newer(v,current){
  if(!valid(v)||!valid(current))return false;
  const a=v.split('.').map(Number),b=current.split('.').map(Number);
  return a[0]!==b[0]?a[0]>b[0]:a[1]!==b[1]?a[1]>b[1]:a[2]>b[2];
}
function offer(data,version){
  if(!data||data.latest||!newer(data.version,version)||typeof data.file!=='string'||
     !/^[a-zA-Z0-9_.-]{1,150}$/.test(data.file)||!Number.isFinite(data.mb)||data.mb<1)return null;
  return {version:data.version,file:data.file,mb:Math.ceil(data.mb),
    notes:typeof data.notes==='string'?data.notes.slice(0,3200):'',latest:false,cached:true};
}
class ReleaseNotice{
  constructor({version,identity=version,record,probe,save,notify,now=Date.now}){
    this.version=version;
    this.id=identity;
    this.now=now;
    this.probe=probe;
    this.save=save;
    this.notify=notify;
    this.auto=record?.auto!==false;
    const old=record?.id===identity?record:null;
    this.available=offer(old?.available,version);
    this.next=Number.isFinite(old?.next)&&old.next<=now()+ttl?old.next:0;
    this.failures=0;
    this.retry=false;
  }
  status(){return {available:this.available,auto:this.auto};}
  changed(){
    const state=this.status();
    try{this.save?.({...state,id:this.id,next:this.next});}catch{/* A temporary read-only profile can still check. */}
    this.notify?.(state);
    return state;
  }
  setAuto(on){
    this.auto=!!on;
    return this.changed();
  }
  tick(){
    if(!this.auto||this.flight||!valid(this.version))return;
    const at=this.now();
    if(at<this.next&&this.next-at<=ttl)return;
    return this.check(true);
  }
  record(data){
    const at=this.now();
    if(!valid(data?.version)||data.error){
      this.failures=Math.min(6,this.failures+1);
      this.next=at+Math.min(ttl,15*60000*2**(this.failures-1));
    }else{
      this.failures=0;
      this.next=at+ttl;
      this.available=offer(data,this.version);
    }
    this.changed();
    return data;
  }
  check(automatic=false){
    if(this.flight)return this.flight;
    this.flight=Promise.resolve().then(()=>this.probe(automatic)).catch(()=>null)
      .then(data=>this.record(data)).finally(()=>{this.flight=null;});
    return this.flight;
  }
}
return {ReleaseNotice,newer,ttl};
});
