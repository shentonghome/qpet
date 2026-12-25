'use strict';
const {Tracker}=require('../shared/availability');

// Wake and unlock are distinct. A resume with the lock screen still up is
// not an invitation to greet. On hosts without lock events require input.
class PresenceGate {
  tracker=new Tracker();
  locked=false;
  suspended=false;
  welcome='';
  snapshot={surprisesReady:false,away:true,phase:'away',returned:false};
  pause(now,source){
    if(source==='lock')this.locked=true;
    if(source==='suspend')this.suspended=true;
    this.welcome='';
    this.snapshot=this.tracker.update(now,{locked:true});
  }
  resume(source){
    if(source==='unlock')this.locked=false;
    this.suspended=false;
    this.welcome=source;
  }
  sample(now,{systemState,...signals}){
    if(systemState==='locked'){
      this.systemLock=true;
    }else if(this.systemLock&&systemState==='active'){
      this.systemLock=false;
      this.welcome='unlock';
    }
    const locked=!!(this.locked||this.suspended||this.systemLock);
    const observation=this.tracker.update(now,{...signals,locked});
    const welcome=observation.surprisesReady?this.welcome:'';
    if(welcome)this.welcome='';
    this.snapshot={...observation,locked};
    return {...this.snapshot,welcome};
  }
}
module.exports={PresenceGate};
