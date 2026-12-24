// Offline host for touch platforms. No WebView, native SDK or filesystem imports.
// Only this session advances the pet's simulated time, even in a floating window.
(function (root, factory) {
  if (typeof module === 'object' && module.exports)
    module.exports = factory(require('./petCore'),require('./interaction'),require('./dialogue'),
      require('./memory'),require('./platform'),require('./reminders'),require('./climate'));
  else root.QPetLocal = factory(root.QPetCore,root.QPetInteraction,root.QPetDialogue,
    root.QPetMemory,root.QPetPlatform,root.QPetReminders,root.QPetClimate);
})(typeof self !== 'undefined' ? self : this, function(core,actions,dialogue,memory,platform,reminders,climate) {
  'use strict';
  const known = id => core.BREEDS.some(b => b.id === id);
  const copy = data => JSON.parse(JSON.stringify(data));
  const cleanName = (name, fallback) => String(name || '').trim().slice(0,16) || fallback;
  function configFor(input = {}, defaults = {}) {
    const cfg = {...defaults, ...input};
    return {
      experience: defaults.experience ? platform.preferences(defaults.experience, input?.experience)
        : platform.preferences(input?.experience),
      weather: climate.preferences(cfg.weather),
      briefDay:typeof cfg.briefDay==='string'?cfg.briefDay.slice(0,10):'',
      bedding: ['always','off'].includes(cfg.bedding) ? cfg.bedding : 'auto',
      roomMode: ['cool','normal','warm','custom'].includes(cfg.roomMode) ? cfg.roomMode : 'auto',
      roomTemp: Math.max(10,Math.min(36, Number(cfg.roomTemp)||23)),
      debugUnlocked:cfg.debugUnlocked===true,
      hintGestureSeen: !!cfg.hintGestureSeen,
      tool: typeof cfg.tool === 'string' ? cfg.tool : 'hand'
    };
  }
  class LocalSession {
    constructor({data, now=Date.now, random=Math.random, write=()=>{}, publish=()=>{}}={}) {
      this.now=now;
      this.random=random;
      this.write=write;
      this.publish=publish;
      this.otherPets={};
      this.config=configFor(data?.config);
      this.breaks=new reminders.BreakClock();
      this.docked=false;
      this.queue=[];
      const stamp=now();
      if (known(data?.state?.pet?.breed)) {
        for (const [id,slot] of Object.entries(data.companions || {}))
          if (known(id) && id !== data.state.pet.breed && slot?.petState?.pet?.breed === id)
            this.otherPets[id]={pausedAt: Number(slot.pausedAt)||stamp,petState:slot.petState};
        this.activate(core.sanitizeState(data.state));
        this.decay(stamp);
      }
    }
    activate(s) {
      this.state=s;
      const now=this.now();
      s.memory=memory.sanitizeMemory(s.memory || memory.createMemory());
      s.behavior=null;
      s.activity=s.sleeping?'sleep':'idle';
      s.activityUntil=0;
      s.roomC=this.room();
      core.visit(s,now);
      if (!core.toolAllowedForBreed(this.config.tool,s.pet.breed)) this.config.tool='hand';
      this.active=null;
      this.queue=[];
      this.nextAction=now+core.GREETING_MS;
      this.lastNudge=now;
      this.lastDecay=now;
    }
    adopt(info) {
      if (this.state || !known(info?.breed)) return false;
      this.activate(core.createState(info.breed,cleanName(info.name,core.NAMES[info.breed])));
      core.pushEvent(this.state,this.state.pet.name+'和你见面啦',this.now());
      this.persist();
      return true;
    }
    updatePet(info, reset=false) {
      const now=this.now();
      const ownerDay=this.state.ownerDay;
      const breed=known(info?.breed)?info.breed:this.state.pet.breed;
      const changed=breed!==this.state.pet.breed;
      if (changed) {
        this.otherPets[this.state.pet.breed]={pausedAt:now,petState:this.state};
        const slot=this.otherPets[breed];
        delete this.otherPets[breed];
        if (!reset) {
          const s=slot?core.sanitizeState(slot.petState):core.createState(breed);
          if (slot) core.resumeCare(s,slot.pausedAt,now);
          this.activate(s);
        }
      }
      if (reset) this.activate(core.createState(breed, cleanName(info?.name,core.NAMES[breed])));
      this.state.pet.name=cleanName(info?.name,this.state.pet.name);
      this.state.ownerDay=ownerDay;
      core.personalize(this.state,info || {});
      for(const slot of Object.values(this.otherPets)) delete slot.petState.ownerDay;
      const tools=core.toolsForBreed(breed);
      this.publish('config');
      this.publish('reset',copy({state:this.state, tools,changed,reset}));
      this.broadcast();
      return copy(this.state);
    }
    companions() {
      return Object.fromEntries(core.BREEDS.map(({id})=>{
        const s=id===this.state.pet.breed?this.state:this.otherPets[id]?.petState;
        return [id,s ? {name:s.pet.name,...core.lifeSummary(s,this.now())} : {name:core.NAMES[id]}];
      }));
    }
    room() {
      const cfg=this.config;
      const recent=this.now()-this.fetchedAt<Math.max(60,cfg.weather.refreshMinutes*2)*60000;
      return core.mind.room(cfg.roomMode,cfg.roomTemp,cfg.weather.enabled && recent ? this.weather?.tempC : undefined);
    }
    updateWeather(data) {
      this.weather=data;
      this.fetchedAt=this.now();
      if(!this.state)return;
      this.state.roomC=this.room();
      this.broadcast();
    }
    brief(now) {
      const s=this.state,cfg=this.config,day=core.mind.day(now),hour=new Date(now).getHours();
      if (!cfg.weather.enabled || !cfg.weather.briefing || !this.weather || cfg.briefDay===day ||
          !this.fetchedAt || now-this.fetchedAt>Math.max(60,cfg.weather.refreshMinutes*2)*60000 ||
          now-this.lastNudge<60000 || hour<6 || hour>=23 || platform.night(cfg.experience,now) ||
          s.preferences?.quiet || s.waking || s.doze || s.sleeping || s.sick || core.mind.senses(s,now).quiet)
        return false;
      const rem=climate.brief(this.weather,s.pet.breed,now);
      if(!rem || !this.start({...rem,seconds:4.8},'weather',now,true))return false;
      this.lastNudge=now;
      cfg.briefDay=day;
      this.broadcast();
      return true;
    }
    saveConfig(patch) {
      if(patch?.weather) this.weather=null;
      this.config=configFor(patch,this.config);
      const s=this.state;
      if (!core.toolAllowedForBreed(this.config.tool,s.pet.breed)) this.config.tool='hand';
      s.roomC=this.room();
      this.publish('config');
      this.broadcast();
    }
    persist() {
      if (this.state) this.write({version:1,config:this.config,state:this.state,companions:this.otherPets});
    }
    broadcast() {
      this.persist();
      this.publish('state',copy(this.state));
    }
    memAdd(kind,text,importance,extra) {
      if (!text) return;
      const mem=this.state.memory;
      memory.addItem(mem,{kind,text,importance,...extra},this.now());
      memory.pruneItems(mem,this.now());
      const pressure=memory.pressure(mem);
      if (pressure==='partial') memory.condense(mem,this.now());
      else if (pressure==='full') {
        const {oldItems}=memory.splitForCompaction(mem,this.now());
        memory.applyCompaction(mem,oldItems,memory.fallbackSummary(oldItems,memory.history(mem)),this.now());
      }
    }
    host() {
      return {
        active:this.active,
        bumpCounter: kind=>{
          const c=(this.state.counters ||= {});
          c[kind]=(c[kind]||0)+1;
        },
        interruptBackground:()=>{this.queue=[];},
        memAdd:this.memAdd.bind(this), playImmediate:this.playImmediate.bind(this),
        beginSleepTimeline:this.beginSleep.bind(this), emitAction:this.emit.bind(this),
        broadcastState:this.broadcast.bind(this)
      };
    }
    interact(id,part) {
      return actions.interact(this.state,id,part,this.host(),this.now());
    }
    startToy(mode) {
      const now=this.now(), s=this.state;
      core.mind.resolveOffer(s,now,'play');
      core.noteInteraction(s,now);
      this.queue=[];
      this.start({action:mode==='stroll'?'stand':'sit',seconds:100,mode:'hold'},'toy',now,false);
      this.broadcast();
    }
    endToy(hits,mode) {
      const now=this.now(), s=this.state;
      const played=hits>=(mode==='stroll'?5:1) && !s.sleeping && !s.sick;
      if (played && now-(s.life.lastCare.play||0)>90000) {
        core.recordCare(s,'play',now);
        s.stats.boredom=Math.max(0,s.stats.boredom-9);
        s.stats.mood=Math.min(100,s.stats.mood+4);
        s.stats.energy=Math.max(0,s.stats.energy-2);
        core.pushEvent(s,mode==='stroll'? '跟着你的方向，一起散了会儿步' :
          '和你把毛线球拨来拨去，接了 '+Math.min(99,Math.floor(hits))+' 次',now);
      }
      if (s.behavior?.source==='toy') {
        this.active=null;
        this.nextAction=now+3000;
        if (!s.sleeping) {
          const dog=core.getBreed(s.pet.breed).species==='dog';
          this.start({action:played ? (dog?'head_tilt':'slow_blink') : 'sit',seconds:3.1,
            mode:played?'once':'hold',emote:played?'❤️':''},'toy',now,false);
        }
      }
      this.broadcast();
    }
    chat(input) {
      const now=this.now(), s=this.state;
      const text=String(input||'').trim().slice(0,300);
      if (!text) return {reply:'',action:null};
      this.queue=[];
      const understood=dialogue.read(s,text,now);
      this.memAdd('chat_user',text,3);
      core.noteInteraction(s,now);
      core.recordCare(s,'chat',now);
      const request=understood.cmd || (understood.response || understood.converse ? null : core.parseCommand(text));
      const host=this.host();
      const result = actions.command(s,text,understood,request,host,now) ||
        actions.localAnswer(s,text,understood,host,now);
      // Some commands append their final reply after publishing a pose change.
      this.persist();
      return result;
    }
    emit(payload) {
      const s=this.state;
      this.publish('action',copy({
        label:actions.actionName(payload.actionId),...payload,
        vitals:{...core.mind.senses(s,this.now()),seed:s.sleepSeed},
        sleepStyle:payload.actionId==='sleep'?s.sleepStyle:undefined,
        enterSleep:payload.actionId==='sleep' && this.now()-s.sleepSince<2000
      }));
    }
    beginSleep(now,say,source) {
      this.queue=[];
      this.start({action:'sleep',seconds:8*3600,mode:'hold',say,emote:'💤'},source,now,false);
    }
    playImmediate(payload,opts) {
      const now=this.now();
      if (this.state.sleeping && payload.actionId!=='wake') return this.emit(payload);
      this.queue=actions.reactionSteps(this.state,payload,opts,now);
      this.start(this.queue.shift(),payload.source||'ui',now,false);
    }
    start(step,source,now,apply) {
      const s=this.state;
      const id=step.action;
      if (step.offer && (platform.night(this.config.experience,now) ||
          !core.planAllowed(s,id,now) || s.preferences?.quiet)) return false;
      if (apply && id!=='idle' && !step.resumePose) {
        const res=core.applyAction(s,id,now,{autonomy:true,plan:true,silent:true});
        if (!res.ok) return false;
      }
      const dur=Math.round(Math.max(0.3,step.seconds||2)*1000);
      const mode=step.mode||'once';
      const directed=['ui','command','local'].includes(source);
      this.nextAction=now+dur;
      this.active={action:id,endsAt:this.nextAction,directed,startedAt:now,apply};
      if (step.offer) core.mind.startOffer(s,now,step.offer,step.wait);
      s.activity=id;
      s.activityUntil=this.nextAction;
      s.behavior={actionId:id,mode,restingOn:step.restingOn,source,startedAt:now,endsAt:this.nextAction};
      this.emit({actionId:id,dur:step.payloadDur||dur,source,mode,directed,shot:step.shot,
        touch:step.touch,say:step.say,emote:step.emote});
      return true;
    }
    decay(now) {
      const s=this.state;
      core.visit(s,now);
      core.applyDecay(s,now);
      core.maybePoop(s,now);
      this.lastDecay=now;
      if (s.sleeping && s.stats.energy>=97 && now-s.sleepSince>60000 && !s.waitToWake) {
        const wake=core.applyAction(s,'wake',now,{silent:true,natural:true});
        this.queue=[];
        if (this.docked) this.nextAction=now+2400;
        else this.playImmediate({actionId:'wake',dur:wake.dur||2600,source:'system'});
      }
    }
    checkBreak(now, active) {
      const message=this.breaks.tick(now,active,this.config.experience);
      if (message) {
        this.lastNudge=now;
        this.publish('ui',message);
      }
    }
    tick({visible=true,docked=false,busy=false,ownerActive=true}={}) {
      const now=this.now();
      const s=this.state;
      if (!s) return;
      if(s.pendingOffer) core.mind.resolveOffer(s,now,null,!visible || docked);
      if (docked!==this.docked) {
        this.docked=docked;
        this.queue=[];
        this.active=null;
        this.nextAction=now+1900;
      }
      if (!visible) {
        this.checkBreak(now,false);
        return;
      }
      if (now-this.lastDecay>=10000 || now<this.lastDecay) {
        s.roomC=this.room();
        this.decay(now);
        this.broadcast();
      }
      this.checkBreak(now,ownerActive);
      if (busy || docked || s.sleeping) return;
      const engaged=!!this.active?.directed && now<this.nextAction;
      const need=core.shouldSleep(s,now) || (!core.protectedAwake(s,now) && s.napUntil>now);
      if (need || s.waking || s.doze) {
        const act=core.mind.ritual(s,now,need,this.random,engaged);
        if (act && !engaged) {
          const r=core.applyAction(s,act,now,{autonomy:true,plan:true,silent:true});
          if (r.ok) {
            if (act==='sleep') {
              s.napUntil=0;
              this.beginSleep(now,'','ritual');
            } else this.playImmediate({actionId:act,dur:act==='daze'?6000:r.dur,source:'ritual'});
            this.broadcast();
            return;
          }
        }
      }
      if (now<this.nextAction) return;
      if (this.active?.apply) {
        const seconds=Math.min(60,(this.active.endsAt-this.active.startedAt)/1000);
        core.applySustainEffects(s,this.active.action,seconds);
      }
      this.active=null;
      if (ownerActive && !platform.night(this.config.experience,now)) {
        const birthday=core.celebrate(s,now);
        if(birthday) { this.playImmediate(birthday); this.broadcast(); return; }
      }
      if (ownerActive && !this.queue.length && this.brief(now)) return;
      if (now-this.lastNudge>360000 && now-s.lastOwnerAt>12000 &&
          !core.mind.senses(s,now).quiet && !platform.night(this.config.experience,now)) {
        const reminder=core.careReminders(s,now,{ownerActive,ownerBreaks:false})[0];
        if (reminder) {
          this.lastNudge=now;
          this.playImmediate({actionId:'look',say:reminder.say,emote:reminder.emote,source:'reminder',dur:3200});
          this.broadcast();
          return;
        }
      }
      if (!this.queue.length && ownerActive && !s.intent && now-Math.max(s.lastOwnerAt,this.lastNudge)>150000 &&
          !platform.night(this.config.experience,now) && this.random()<0.14) {
        const info=core.lifeSummary(s,now);
        const kind=core.mind.wish(s,now,info);
        if(kind) this.queue=core.mind.offerSteps(s,kind,info);
      }
      if (!this.queue.length) this.queue=core.localPlanSteps(s,now,45,this.random).steps.slice();
      while (this.queue.length) {
        const step=this.queue.shift();
        if (this.start(step,step.resumePose?'resume':'auto',now,true)) break;
      }
      if (!this.active) this.nextAction=now+1600;
      this.broadcast();
    }
  }
  // Validate the entire document, including inactive pets, before allowing
  // the native host to write anything. A damaged file must never look new.
  function decodeBackup(text) {
    const reject=()=>{throw new Error('小窝备份格式不正确');};
    const record=x=>x && typeof x==='object' && !Array.isArray(x);
    if (typeof text!=='string' || text.length>4*1024*1024) reject();
    const data=JSON.parse(text,(key,v)=>{
      if (['__proto__','constructor','prototype'].includes(key) ||
          (typeof v==='number' && !Number.isFinite(v))) reject();
      return v;
    });
    if (data?.version!==1 || !record(data.config) || !record(data.companions)) reject();
    const stats=Object.keys(core.createState().stats);
    function pet(s,id) {
      if (!known(id) || s?.version>2 || s?.journal!=null || s?.pet?.breed!==id || typeof s.pet.name!=='string' ||
          !s.pet.name.trim() || !record(s.life) || !Number.isFinite(s.life.met) ||
          !record(s.stats) || !stats.every(k=>Number.isFinite(s.stats[k])) ||
          !Number.isFinite(s.lastTick) || typeof s.sleeping!=='boolean') reject();
      const result=core.sanitizeState(s);
      delete result.companions;
      result.pet.name=cleanName(result.pet.name,core.NAMES[id]);
      result.memory=memory.sanitizeMemory(result.memory);
      result.recentActions=result.recentActions.filter(x=>typeof x==='string');
      result.recentEvents=result.recentEvents.filter(x=>typeof x?.text==='string');
      result.chatHistory=result.chatHistory.filter(record);
      return result;
    }
    const state=pet(data.state,data.state?.pet?.breed), companions={};
    for (const [id,slot] of Object.entries(data.companions)) {
      if (id===state.pet.breed || !Number.isFinite(slot?.pausedAt)) reject();
      companions[id]={pausedAt:slot.pausedAt,petState:pet(slot.petState,id)};
    }
    // Imported data may never turn on network access or select a location.
    const result={version:1,config:configFor({...data.config,weather:null}),state,companions};
    // Exercise activation and decay without a writer before offering import.
    new LocalSession({data:copy(result)}).companions();
    return result;
  }
  return { LocalSession, decodeBackup };
});
