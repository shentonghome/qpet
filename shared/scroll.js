(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./catalog'));
  else root.QPetScroll=factory(root.QPetCatalog);
})(globalThis,function(catalog){
'use strict';
const {byId}=catalog;
// One decision per uninterrupted scroll. Time is in seconds and travel in CSS px.
function createInterest(random = Math.random) {
  const unit = n => Math.min(1, Math.max(0, n));
  let previous = -Infinity, familiar = 0, ready = -Infinity;

  function rest(now) {
    ready = Math.max(ready, now + 95 + 60 * random());
  }

  function decide({now, travel, total, drowsy = 0, curiosity = .65, busy = false, duration = .3}) {
    if (busy || drowsy >= .9 || !(travel > 0)) return 'ignore';

    // A familiar movement becomes background noise. A break renews curiosity.
    familiar *= Math.exp(-Math.max(0, now - previous) / 9);
    const novelty = 1 / (1 + .62 * familiar);
    familiar = Math.min(6, familiar + .7);
    previous = now;
    const pace = unit(travel / (Math.max(.14, duration) * 1700));
    const energy = .55 * unit(travel / 480) + .45 * pace;
    const awake = 1 - unit(drowsy);
    const keen = unit(curiosity);
    const attention = (.39 + .39 * keen + .18 * energy) * (.38 + .62 * novelty) * (.34 + .66 * awake);
    const r = random();
    if (r >= attention) return 'ignore';
    if (drowsy >= .68 || r >= attention * (.55 + .28 * energy) * awake) return 'ear';

    // Even very fast scrolling can be interesting without warranting a chase.
    const play = (.14 + .45 * keen) * (.66 + .5 * energy) * awake * awake * novelty;
    if (now < ready || travel < 126 || drowsy >= .52 || r >= play) return 'look';

    rest(now);
    if (total >= 480 && pace > .42 && random() < .59) return 'high';
    if (travel >= 310 && pace > .3 && random() < .68) return 'pair';
    return 'single';
  }

  return {decide, rest};
}


// Batch trackpad momentum and wheel detents together. A single continuous
// gesture has one chance to attract attention, even while a clip is playing.
function scrollInterest(random=Math.random){
  const interest=createInterest(random);
  let start=0,last=0,sum=0,direction=0,used=false,quietUntil=0;
  function add(now,travel,dir){
    if(!Number.isFinite(travel)||travel<=0)return;
    if(!last||now-last>743){
      start=now;sum=0;used=false;
    }
    last=now;
    direction=Math.sign(dir)||0;
    sum+=Math.min(2800,travel);
  }
  function take(now,state,busy=false){
    if(busy){used=true;return;}
    if(used||sum===0||now-last>810||now<quietUntil)return;
    if(now-last<269&&now-start<590)return;
    used=true;
    const {breed,personality}=state.pet;
    const {energy,mood,boredom}=state.stats;
    const sleepy=state.sleeping||state.doze||state.waking?.end>now||state.sick||
      state.preferences?.quiet||energy<19;
    if(sleepy)return;
    const curiosity=({siamese:.79,american:.85,orange:.59,british:.41,husky:.67,golden:.55}[breed]||.55)+
      ({playful:.15,clingy:.04,tsundere:-.08,goofy:.12,lazy:-.16}[personality]||0)+
      (boredom-50)*.0021+(mood-60)*.0016;
    let mode=interest.decide({now:now/1000,travel:sum,total:sum,curiosity,
      duration:(last-start+170)/1000,drowsy:Math.min(1,Math.max(0,(70-energy)/58))});
    if(mode==='ignore')return;
    if(byId[breed]?.species==='dog')mode=mode==='ear'?'ear':'look';
    quietUntil=now+13500+random()*17000;
    return {mode,direction};
  }
  return {add,take};
}
// Only the event family (+/- scroll, editing, focus) reaches this layer.
// A burst gets a single decision. Raw observations never enter the save or a prompt.
function windowInterest(random=Math.random){
  const scroll=scrollInterest(random);
  let lastEdit=-1e6,count=0,notice=0,perform=0;
  return function cue(code,now,state,free=true){
    if(!state||state.sleeping||state.doze||state.waking?.end>now||state.sick||
       state.preferences?.quiet||state.stats.energy<22)return;
    if(code===1||code===-1||code===3){
      scroll.add(now,code===3?180:230,code===3?0:code);
      return;
    }
    if(code===0){
      const interest=scroll.take(now,state);
      if(!interest||now<notice)return;
      const {mode,direction}=interest;
      notice=now+4800;
      if(free&&now>=perform&&['high','pair','single'].includes(mode)){
        perform=now+85000;
        return {action:'glass_'+mode};
      }
      return {mode:mode==='ear'?'ear':'look',direction};
    }
    if(code===2){
      count=now-lastEdit>2800?1:count+1;
      lastEdit=now;
      if(count===3&&free&&now>=perform&&state.stats.energy>33){
        const play={playful:.61,goofy:.59,clingy:.5,lazy:.2}[state.pet.personality]??.37;
        if(random()<play){
          perform=now+90000+random()*55000;notice=now+8000;
          return {action:'keyboard'};
        }
      }
    }
    if((code===4||code===2)&&now>=notice){
      notice=now+10500+random()*9000;
      if(random()<(code===4?.55:.7))return {mode:random()<.28?'ear':'look',direction:1};
    }
  };
}
return {createInterest,scrollInterest,windowInterest};
});
