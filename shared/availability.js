// Short-lived attention estimate shared by the desktop scheduler and WebView.
// No coordinates, keystrokes, app names, or timestamps leave this tracker.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.QPetAvailability=factory();
})(typeof self!=='undefined'?self:this,function(){
'use strict';
class Tracker {
  update(now,{locked=false,hidden=false,busy=false,typing=false,idleSec,moving=false,engaged=false}={}) {
    const first=this.last==null || this.last>now;
    const gap=!first&&now-this.last>90000;
    this.last=now;
    if(first){
      this.settleUntil=now+5000;
      this.focusUntil=this.returnUntil=0;
      this.away=false;
    }
    const idle=Number.isFinite(idleSec)&&!engaged;
    // A pet started by the system on a long-idle screen needs fresh evidence.
    const away=locked||hidden||idle&&(idleSec>=90||(first||this.away||gap)&&idleSec>20);
    if(away){
      this.away=true;
      this.returnUntil=this.focusUntil=0;
    }else if(this.away||gap){
      this.away=false;
      this.settleUntil=now+4000;
      this.returnUntil=now+32000;
    }
    if(!away&&(typing||busy||moving))
      this.focusUntil=Math.max(this.focusUntil,now+(typing||busy?3000:1500));
    const returned=now<this.returnUntil;
    const phase=away?'away':now<this.focusUntil?'focused':now<this.settleUntil?'settling':
      returned?'returned':'present';
    return {phase,returned,away,surprisesReady:phase==='returned'||phase==='present'};
  }
}
// Advice applies to an existing celebration only. It cannot invent a date,
// cancel a gift or put it off indefinitely, even with repeated suggestions.
class Timing {
  constructor(){this.decisions=new WeakMap();}
  suggest(s,now,occasion,decision){
    if(!occasion||!['later','now'].includes(decision))return;
    const key=new Date(now).toDateString();
    if(this.decisions.get(s)?.key===key)return;
    this.decisions.set(s,{key,id:occasion.id,until:now+(decision==='later'?20000:0)});
  }
  ready(s,now,occasion){
    if(!occasion)return false;
    const d=this.decisions.get(s);
    return !d||d.id!==occasion.id||d.key!==new Date(now).toDateString()||d.until<=now||d.until-now>20000;
  }
}
const cues={
  away:'主人暂时不在，留着惊喜等重逢。',
  settling:'主人还在安顿，先让对方缓一缓。',
  focused:'主人正忙，陪在身边即可，别催着回应。',
  returned:'主人刚回来，考虑先前没等到的回应，可以轻轻续上，也可以留出空间。',
  present:'主人在旁边，手边的事情暂时停了下来。'
};
return {Tracker,Timing,cues};
});
