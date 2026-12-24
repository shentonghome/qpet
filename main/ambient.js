'use strict';
const {byId}=require('../shared/catalog.js');

// One ephemeral signal per desk. Deliberately accept no native event payload,
// key, text, window name, display identifier, battery value or coordinates.
const cues = {
  returned: ['主人从一段离开中回来', 'look', 'slow_blink', 'welcome_wag'],
  pause: ['一段持续输入后安静下来', 'stretch', 'slow_blink', 'head_tilt'],
  connected: ['刚接上电源', 'listen', 'head_tilt', 'head_tilt'],
  unplugged: ['开始用电池', 'listen', 'look', 'sniff'],
  added: ['刚接入外屏', 'look', 'head_tilt', 'head_tilt'],
  removed: ['刚移开外屏', 'listen', 'slow_blink', 'look'],
  darker: ['刚切成深色外观', 'slow_blink', 'loaf', 'chin_rest'],
  lighter: ['刚切成浅色外观', 'look', 'stretch', 'stretch']
};
const calm = new Set(['idle','daze','look','sit','lie','loaf','loaf_paws','company','chin_rest','listen','stand']);
class DeskMoments {
  constructor() { this.reset(); }
  reset() {
    this.pending = this.recent = null;
    this.scrollUntil = 0;
    this.away = false;
    this.firstKey = this.lastKey = this.next = this.sampleAt = 0;
  }
  signal(id,now) {
    if (!Object.hasOwn(cues,id) || now<this.next) return;
    // Display enumeration and power changes often arrive in a cluster.
    this.pending={id,after:now+1150,until:now+15000};
  }
  observe(t,idleSec,typing) {
    if (idleSec>=300) this.away=true;
    if (this.away && idleSec<4) {
      this.away=false;
      this.signal('returned',t);
    }
    if (typing) {
      if (!this.firstKey || t-this.lastKey>21000) this.firstKey=t;
      this.lastKey=t;
    } else if (this.firstKey && t-this.lastKey>=12500) {
      if (this.lastKey-this.firstKey>=96000 && t-this.lastKey<21000 && idleSec<30)
        this.signal('pause',t);
      this.firstKey=this.lastKey=0;
    }
  }
  take(t,s,env) {
    const e=this.pending;
    if (!e) return;
    if (t>e.until || env.blocked || s.sleeping || s.doze || s.sick || s.waking?.end>t ||
        s.preferences?.quiet || s.pendingOffer || s.intent?.until>t) {
      this.pending=null;
      return;
    }
    if (t<e.after || env.busy || !calm.has(s.activity) || t-s.lastOwnerAt<13000) return;
    this.pending=null;
    this.next=t+4*60000;
    this.recent={id:e.id,until:t+75000};
    const dog=byId[s.pet.breed]?.species==='dog';
    const [_,intro,catEnd,dogEnd]=cues[e.id];
    const second=s.stats.energy<30 ? 'slow_blink' : (dog ? dogEnd : catEnd);
    const steps=[{action:intro,seconds:intro==='stretch'?3.6:1.94,mode:'once'}];
    if (intro!==second) steps.push({action:second,seconds:calm.has(second)?9:2.88,
      mode:calm.has(second)?'hold':'once'});
    return steps;
  }
  sawScroll(t) {
    // Keep no coordinates, app identity, count or direction. The next
    // ordinary planning turn can choose to notice it or leave it alone.
    this.scrollUntil=t+56000;
  }
  context(t) {
    if (t<this.scrollUntil) return '最近察觉到页面滚动。';
    if (!this.recent || t>this.recent.until) return '';
    return '刚才'+cues[this.recent.id][0]+'，已经用动作回应，可继续安静陪伴。';
  }
}
function observeDesktop({powerMonitor,screen,nativeTheme},callback) {
  const listeners=[];
  const on=(host,name,fn)=>{
    host.on(name,fn);
    listeners.push(()=>host.removeListener(name,fn));
  };
  on(powerMonitor,'on-ac',()=>callback('connected'));
  on(powerMonitor,'on-battery',()=>callback('unplugged'));
  on(screen,'display-added',()=>callback('added'));
  on(screen,'display-removed',()=>callback('removed'));
  let dark=nativeTheme.shouldUseDarkColors;
  on(nativeTheme,'updated',()=>{
    if(dark===nativeTheme.shouldUseDarkColors) return;
    dark=nativeTheme.shouldUseDarkColors;
    callback(dark?'darker':'lighter');
  });
  return ()=>listeners.forEach(off=>off());
}

module.exports={ DeskMoments, observeDesktop };
