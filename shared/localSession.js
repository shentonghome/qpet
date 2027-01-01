// Offline-first host for touch platforms. No WebView, native SDK or filesystem imports.
// Only this session advances the pet's simulated time, even in a floating window.
(function (root, factory) {
  if (typeof module === 'object' && module.exports)
    module.exports = factory(require('./petCore'),require('./interaction'),require('./dialogue'),
      require('./memory'),require('./platform'),require('./reminders'),require('./climate'),require('./keeper'),require('./agency'),require('./availability'),require('./habitat'),require('./modelLink'),require('./garden'),require('./homes'),require('./seasons'),require('./sceneMind'));
  else root.QPetLocal = factory(root.QPetCore,root.QPetInteraction,root.QPetDialogue,
    root.QPetMemory,root.QPetPlatform,root.QPetReminders,root.QPetClimate,root.QPetKeeper,root.QPetAgency,root.QPetAvailability,root.QPetHabitat,root.QPetModel,root.QPetGarden,root.QPetHomes,root.QPetSeasons,root.QPetSceneMind);
})(typeof self !== 'undefined' ? self : this, function(core,actions,dialogue,memory,platform,reminders,climate,keeper,agency,availability,habitat,modelLink,garden,homes,seasons,sceneMind) {
  'use strict';
  const known = id => core.BREEDS.some(b => b.id === id);
  const copy = data => JSON.parse(JSON.stringify(data));
  // A floating pet still publishes each action and change in its stats. Only
  // passive checkpoints share a deadline, never a copy of an old household.
  const floatingCheckpointMs=60000,saveRetryMs=8000;
  const cleanName = (name, fallback) => String(name || '').trim().slice(0,16) || fallback;
  function configFor(input = {}, defaults = {}, now=Date.now(),breed) {
    const cfg = {...defaults, ...input};
    return {
      experience: defaults.experience ? platform.preferences(defaults.experience, input?.experience)
        : platform.preferences(input?.experience),
      weather: climate.preferences(cfg.weather),
      yard:seasons.clean(cfg.yard),
      worldClock:seasons.checkpoint(cfg.worldClock,now,!!cfg.habitat),
      releaseNotice:cfg.releaseNotice,
      ...homes.load(cfg,breed,now),
      briefDay:Number.isSafeInteger(cfg.briefDay)?cfg.briefDay:'',
      bedding: ['always','off'].includes(cfg.bedding) ? cfg.bedding : 'auto',
      floatBedding:['auto','always'].includes(cfg.floatBedding)?cfg.floatBedding:'off',
      nestBackdrop:cfg.nestBackdrop==='plain'||known(cfg.nestBackdrop)?cfg.nestBackdrop:'auto',
      nestFrost:['off','deep'].includes(cfg.nestFrost)?cfg.nestFrost:'soft',
      littleWorld:cfg.littleWorld===true,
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
      this.config=configFor(data?.config,{},this.now(),data?.state?.pet?.breed);
      this.breaks=new reminders.BreakClock();
      this.gifts=new availability.Timing();
      this.docked=false;
      this.queue=[];
      const stamp=now();
      if (known(data?.state?.pet?.breed)) {
        for (const [id,slot] of Object.entries(data.companions || {}))
          if (known(id) && id !== data.state.pet.breed && slot?.petState?.pet?.breed === id)
            this.otherPets[id]={pausedAt: Number(slot.pausedAt)||stamp,petState:slot.petState};
        this.keeper=keeper.open(data.keeper,data.state,this.otherPets);
        this.activate(core.sanitizeState(data.state));
        this.decay(stamp,true);
      }
    }
    activate(s) {
      homes.select(this.config,s.pet.breed,this.state?.pet?.breed,this.now());
      this.state=s;
      this.revision=(this.revision||0)+1;
      this.moment=null;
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
      this.tracker=new availability.Tracker();
      this.updatePresence();
      this.nextAction=now+core.GREETING_MS;
      this.lastNudge=now;
      this.lastDecay=now;
    }
    adopt(info) {
      if (this.state || !known(info?.breed)) return false;
      this.activate(core.createState(info.breed,cleanName(info.name,core.NAMES[info.breed])));
      if(info.confirmed)this.state.arrival='first';
      core.pushEvent(this.state,this.state.pet.name+'和你见面啦',this.now());
      this.keeper=keeper.open(undefined,this.state);
      if(!this.persist(true)){
        this.keeper=this.state=null;
        return false;
      }
      return true;
    }
    progress() { return keeper.summary(this.keeper,this.now()); }
    credit(id,now=this.now()) {
      const receipt=keeper.reward(this.keeper,id,now);
      if(receipt){
        keeper.offer(this.keeper,this.state,receipt.key,now,seasons.calendar(this.config,now).season,
          this.config.experience.souvenirs);
        this.publish('progress',receipt);
      }
    }
    adoptSlot(info) {
      if(!this.state)return false;
      const next=keeper.reserve(this.keeper,info);
      if(!next)return false;
      const id=info.breed,now=this.now();
      const petState=core.createState(id,cleanName(info.name,core.NAMES[id]));
      petState.arrival='friend';
      core.pushEvent(petState,petState.pet.name+'和你见面啦',now);
      const candidates={...this.otherPets,[id]:{pausedAt:now,petState}};
      // A new permanent binding must hit the same durable snapshot as its pet.
      if(!this.persist(true,next,candidates))return false;
      this.keeper=next;
      this.otherPets=candidates;
      return this.updatePet({breed:id});
    }
    updatePet(info, reset=false) {
      if(!this.state || reset || (info?.breed!==undefined&&!this.keeper.slots.includes(info.breed)))return false;
      const now=this.now();
      const ownerDay=this.state.ownerDay;
      const breed=known(info?.breed)?info.breed:this.state.pet.breed;
      const changed=breed!==this.state.pet.breed;
      if (changed) {
        const slot=this.otherPets[breed];
        if(!slot)return false;
        const messages=[];
        const draft=Object.assign(Object.create(LocalSession.prototype),this,{
          config:{...this.config,household:copy(this.config.household)},
          otherPets:{...this.otherPets,[this.state.pet.breed]:{pausedAt:now,petState:copy(this.state)}},
          publish:(...args)=>messages.push(args)
        });
        delete draft.otherPets[breed];
        delete draft.otherPets[this.state.pet.breed].petState.ownerDay;
        const s=core.sanitizeState(copy(slot.petState));
        core.resumeCare(s,slot.pausedAt,now);
        draft.activate(s);
        s.pet.name=cleanName(info?.name,s.pet.name);
        s.ownerDay=ownerDay;
        core.personalize(s,info||{});
        if(!draft.persist(true))return false;
        delete draft.publish;
        Object.assign(this,draft);
        for(const args of messages)this.publish(...args);
      }else{
        this.state.pet.name=cleanName(info?.name,this.state.pet.name);
        core.personalize(this.state,info||{});
      }
      for(const slot of Object.values(this.otherPets)) delete slot.petState.ownerDay;
      const tools=core.toolsForBreed(breed);
      this.publish('config');
      this.publish('reset',copy({state:this.state,keeper:this.progress(),tools,changed,reset}));
      if(changed)this.publish('state',copy(this.state));
      else this.broadcast();
      return copy(this.state);
    }
    companions() {
      return Object.fromEntries(core.BREEDS.map(({id})=>{
        const s=id===this.state.pet.breed?this.state:this.otherPets[id]?.petState;
        return [id,s ? {...homes.companyStatus(this.config,id,this.now()),name:s.pet.name,outfit:s.outfit,stats:{energy:s.stats.energy,health:s.stats.health,mood:s.stats.mood},...core.lifeSummary(s,this.now())} : {name:core.NAMES[id]}];
      }));
    }
    room() {
      const cfg=this.config;
      const recent=this.now()-this.fetchedAt<Math.max(60,cfg.weather.refreshMinutes*2)*60000;
      return core.mind.room(cfg.roomMode,cfg.roomTemp,cfg.weather.enabled && recent ? this.weather?.tempC : undefined);
    }
    updateWeather(data) {
      const now=this.now();
      if(data){
        this.weather=data;
        this.fetchedAt=now;
        this.config.yard=seasons.observe(this.config.yard,this.config.weather,data,now);
        if(!seasons.calendar(this.config,now).welcoming)garden.rain(this.config.garden,data,now,this.config);
      }
      if(!this.state)return;
      this.state.roomC=this.room();
      this.broadcast();
    }
    brief(now) {
      const s=this.state,cfg=this.config,day=core.mind.day(now),hour=new Date(now).getHours();
      core.mind.pruneAppointments(s,now);
      if (now-this.lastNudge<60000 || hour<6 || hour>=23 || platform.night(cfg.experience,now) ||
          s.preferences?.quiet || s.waking || s.doze || s.sleeping || s.sick || core.mind.senses(s,now).quiet)
        return false;
      const note=core.mind.appointmentStep(s,now);
      if(!note&&(!cfg.weather.enabled||!cfg.weather.briefing||!this.weather||cfg.briefDay===day||
        !this.fetchedAt||now-this.fetchedAt>Math.max(60,cfg.weather.refreshMinutes*2)*60000))return false;
      const rem=note||climate.brief(this.weather,s.pet.breed,now);
      if(!rem||!this.start({...rem,seconds:4.8},note?'promise':'weather',now,true))return false;
      this.lastNudge=now;
      if(note)core.mind.markAppointment(s,note,now);
      else cfg.briefDay=day;
      this.broadcast();
      return true;
    }
    gardenInfo(){return garden.info(this);}
    gardenAct(req){return garden.act(this,req);}
    furnish(draft){
      if(!this.state||draft?.version!==1||!Array.isArray(draft.items))return false;
      // Visits may have landed after the editor opened. Preserve the live
      // memories, while accepting a deliberate cleanup of visual traces.
      const old=this.config.habitat;
      if(draft.kind!=null&&draft.kind!==old.kind)return false;
      const stored=draft.stored===undefined?old.stored||[]:draft.stored;
      if(!Array.isArray(stored)||stored.length>habitat.capacity||draft.items.length>habitat.capacity)return false;
      const layout=habitat.clean({...draft,stored,field:old.field,kind:old.kind,positions:old.positions,likes:old.likes,memories:old.memories,changes:old.changes},old.kind);
      // Import tolerates damaged entries. A live edit must never silently
      // discard part of a shelf or refund its contents on a failed save.
      if(layout.items.length!==draft.items.length||layout.stored.length!==stored.length||
         !new habitat.Floor(layout,.36).connected())return false;
      const gardenBefore=this.config.garden,other=this.config.otherHabitat;
      const placed=[...layout.items,...(layout.stored||[]),...(other?.items||[]),...(other?.stored||[])];
      for(const type of garden.placeables){
        if(placed.filter(f=>f.type===type).length>gardenBefore.stock[type])return false;
      }
      const nextGarden=copy(gardenBefore);
      if(!garden.reconcile(nextGarden,layout))return false;
      habitat.habits.notice(layout,old,this.now());
      this.config.habitat=layout;this.config.garden=nextGarden;
      if(!this.persist(true)){this.config.habitat=old;this.config.garden=gardenBefore;return false;}
      this.invalidateMind();
      return true;
    }
    notePlace(item,action){
      habitat.noteVisit(this.config.habitat,this.state.pet.breed,item,action,this.now());
    }
    visitPlace(id,action,seconds=4,source='habitat'){
      const now=this.now(),s=this.state;
      const item=this.config.habitat.items.find(f=>f.id===id);
      if(!item||!s||s.sleeping||s.sick||!habitat.affordance(item,s.pet,this.config.habitat,now)||
          item.type==='litter'&&action!=='stand'||
          !Object.hasOwn(core.ACTIONS,action)||!core.planAllowed(s,action,now))return false;
      const ok=this.start({action,seconds,mode:core.ACTIONS[action].kind==='hold'?'hold':'once'},source,now,false);
      if(ok){this.notePlace(item,action);this.broadcast();}
      return ok;
    }
    surroundings(){
      const home=this.home;
      if(!home||home.enabled===false||home.inRoom===false)return;
      const available=home.available();
      if(!available&&!home.inRoom)return;
      const now=this.now(),cfg=this.config;
      const actual=cfg.weather.enabled&&this.fetchedAt&&now-this.fetchedAt<Math.max(60,cfg.weather.refreshMinutes*2)*60000?this.weather:null;
      const viewSky=seasons.scene(cfg,cfg.household[cfg.habitat.kind],undefined,now);
      const sky=actual&&!viewSky.welcoming?{...viewSky,...seasons.profile(actual),isDay:viewSky.isDay,realWeather:true}:viewSky;
      const view=sceneMind.observe(cfg,this.state,home.sense(),home.liveScene?.(),sky,now);
      if(available)return view;
      // Temporarily unable to start a journey (e.g. sick, walking or
      // showing an editor) does not mean the pet left its ledge.
      if(home.inRoom)return {...view,items:[]};
    }
    onPerch(){
      // The same session and saved perch outlive the room when a phone
      // switches to its mini overlay. Only the visible world constrains it.
      return !!(this.home?.enabled&&this.surroundings()?.perch);
    }
    // Arrival is conditional. A newly touched or sleeping pet, another
    // companion or an expired plan must not resume an old gesture on landing.
    travel(plan,source){
      if(!(plan.destination||plan.friend)||!this.home?.available()||!this.state||this.state.sleeping||this.state.sick)return false;
      const revision=this.revision;
      const land=()=>{
        if(revision!==this.revision||!this.model?.status.ready||this.home?.inRoom===false||this.state.sleeping||this.state.sick||
          plan.windowEnd<this.now()||platform.night(this.config.experience,this.now())||this.state.preferences?.quiet)return null;
        this.queue=plan.steps.map(step=>({...step,brain:plan}));
        if(!this.queue.length)return false;
        const acted=this.performNext(this.now(),source);
        const item=this.config.habitat.items.find(f=>f.id===plan.destination);
        if(acted&&item)this.notePlace(item,this.active?.action);
        this.broadcast();
        return acted;
      };
      if(plan.friend)return sceneMind.company(this.surroundings()).some(g=>g.breed===plan.friend)
        &&!!this.home.visitFriend?.(plan.friend,land);
      return this.home.visit(plan.destination,land,plan.companion,plan.returnHome);
    }
    saveConfig(patch) {
      if(patch?.weather) this.weather=null;
      // Settings opened earlier must not roll back a newer harvest or layout.
      const now=this.now();
      const worldClock=seasons.changeTime(this.config,this.config.littleWorld?patch?.restUntil:null,now,patch?.firstSummer);
      this.config=configFor({...patch,...homes.fields(this.config),yard:this.config.yard,worldClock},this.config,now,this.state.pet.breed);
      if(seasons.zone(this.config.weather)!==this.config.yard.zone)this.config.yard=seasons.clean();
      const s=this.state;
      if (!core.toolAllowedForBreed(this.config.tool,s.pet.breed)) this.config.tool='hand';
      s.roomC=this.room();
      this.publish('config');
      this.broadcast();
    }
    persist(commit=false,profile=this.keeper,companions=this.otherPets) {
      if (!this.state) return false;
      const ok=this.write({version:1,config:this.config,state:this.state,companions,keeper:profile},commit)!==false;
      if(ok)this.pendingSave=null;
      else if(!commit){
        // The renderer keeps the current live state after a failed store.
        // A rejected transaction is rolled back by its caller, never replayed.
        const since=this.now();
        this.pendingSave={since,due:since+saveRetryMs,retry:true};
      }
      return ok;
    }
    broadcast(passive=false) {
      if(!passive)this.persist();
      else if(!this.pendingSave){
        const since=this.now();
        this.pendingSave={since,due:since+floatingCheckpointMs};
      }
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
    host(broadcastState) {
      const place=this.surroundings();
      return {
        active:this.active,
        inWorld:!!place,worldBusy:!!(place&&this.home?.busy),random:this.random,
        roomBlock:(id,owner)=>modelLink.roomBlock(place,id,owner),
        bumpCounter: kind=>{
          const c=(this.state.counters ||= {});
          c[kind]=(c[kind]||0)+1;
        },
        interruptBackground:()=>{this.queue=[];},
        memAdd:this.memAdd.bind(this), playImmediate:this.playImmediate.bind(this),
        beginSleepTimeline:this.beginSleep.bind(this), emitAction:this.emit.bind(this),
        broadcastState
      };
    }
    // Only carry a short, local gesture summary to the next eligible thought.
    // No touch coordinates or raw input are collected or written to a save.
    notice(label,now){
      if(!this.model?.status.ready||this.state.sleeping||this.state.preferences?.quiet||
          platform.night(this.config.experience,now))return;
      const again=this.moment?.label===label&&now-this.moment.at<12000;
      this.moment={label,at:now,count:again?Math.min(99,this.moment.count+1):1};
      this.model.notice(now);
    }
    invalidateMind(){
      this.revision++;
      this.moment=null;
      this.queue=this.queue.filter(step=>!step.brain);
      if(this.state)agency.observe(this.state,'quiet',this.now());
    }
    // Keep the transient activity estimate outside the save. The renderer
    // only needs two flags and never receives contact times or sensor data.
    updatePresence({visible=true,locked=false,docked=false,busy=false,ownerActive=true,
      moving=false,typing=false,engaged=false,idleSec}={}){
      const now=this.now(), previous=this.presence;
      const presence=this.presence=this.tracker.update(now,{locked,hidden:!visible||docked||!ownerActive,
        busy:busy||!!(this.active?.directed&&this.active.endsAt>now),moving,typing,engaged,idleSec});
      if(this.state&&previous?.phase!==presence.phase&&['returned','present'].includes(presence.phase))
        agency.sensed(this.state,presence.phase,now);
      if(previous?.away!==presence.away||previous?.surprisesReady!==presence.surprisesReady)
        this.publish('presence',{away:presence.away,surprisesReady:presence.surprisesReady});
      return presence;
    }
    serveMeal(meal) {
      // Inventory and the effects of feeding must be written together. Run
      // the normal feeding rules on a private snapshot; publish the gesture
      // only after the host has acknowledged that exact save.
      const messages=[];
      const draft=Object.assign(Object.create(LocalSession.prototype),this,{
        config:{...this.config,garden:copy(this.config.garden)},
        state:copy(this.state),keeper:copy(this.keeper),queue:[],model:null,
        publish:(...args)=>messages.push(args),broadcast:()=>{}
      });
      const result=draft.interact(meal.group==='soup'?'water':'feed',null,meal);
      if(!result.ok||!draft.persist(true))return false;
      for(const key of ['keeper','state','queue','active','revision','nextAction','pendingSave'])this[key]=draft[key];
      this.config.garden=draft.config.garden;
      for(const args of messages)this.publish(...args);
      this.notice('刚吃了主人亲手做的'+meal.name,this.now());
      this.publish('state',copy(this.state));
      return true;
    }
    interact(id,part,meal=null) {
      // Commit pet, memories and household XP together, once per gesture.
      let changed=false;
      const now=this.now(),host=this.host(()=>{ changed=true; });
      const before=meal&&{...this.state.stats};
      const res=actions.interact(this.state,id,part,host,now);
      if(res.refused&&res.changed===false)return res;
      if(res.ok){
        this.revision++;
        agency.interacted(this.state,id,part,res,now);
        if((id==='feed'||id==='water')&&meal&&this.config.garden.stock[meal.id]>0){
          const s=this.state,liked=garden.favorite(s.pet.breed,meal.id);
          this.config.garden.stock[meal.id]--;
          this.config.garden.farmRevision=(this.config.garden.farmRevision||0)+1;
          const n=garden.nutrition(meal.id);
          s.stats.fullness=Math.min(100,before.fullness+n.fullness*(meal.group==='meal'?2:1));
          s.stats.hydration=Math.min(100,before.hydration+n.hydration*(meal.group==='soup'?2:1));
          s.stats.mood=Math.min(100,s.stats.mood+(liked?5:3));
          this.memAdd('event','主人用自己种的食材做了'+meal.name+(liked?'，是我喜欢的味道。':'。'),3);
          this.queue.push(garden.reaction(this.config.garden,s.pet.breed,meal.id,now));
        }
        if(!meal&&['pet','pat','play','tease','feed','water','heal','bathe','wake',...core.toyActions].includes(id))
          this.notice(res.touch?.style==='highfive'?'和主人击了掌':'主人刚刚互动了'+actions.actionName(id),now);
      }
      this.credit(keeper.interaction(id,res),now);
      if(changed||res.ok)this.broadcast();
      return res;
    }
    startToy(id) {
      const item=this.config.habitat.items.find(f=>f.id===id);
      if(!item||(habitat.catalog[item.type].use!=='ball'&&item.type!=='basket')||!this.home?.inRoom||
        this.state.sleeping||this.state.sick||this.state.doze||this.state.stats.energy<16)return false;
      this.revision++;
      const now=this.now(), s=this.state;
      core.mind.resolveOffer(s,now,'play');
      agency.observe(s,'play',now);
      core.noteInteraction(s,now);
      this.queue=[];
      this.start({action:'sit',seconds:100,mode:'hold'},'toy',now,false);
      this.notePlace(item,'sit');
      this.broadcast();
      return true;
    }
    endToy(hits) {
      const now=this.now(), s=this.state;
      const played=hits>=1 && !s.sleeping && !s.sick;
      if (played) {
        this.credit('play',now);
        this.notice('和主人玩完了球',now);
      }
      if (played && now-(s.life.lastCare.play||0)>90000) {
        core.recordCare(s,'play',now);
        s.stats.boredom=Math.max(0,s.stats.boredom-9);
        s.stats.mood=Math.min(100,s.stats.mood+4);
        s.stats.energy=Math.max(0,s.stats.energy-2);
        core.pushEvent(s,'和你把球拨来拨去，接了 '+Math.min(99,Math.floor(hits))+' 次',now);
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
      const host=this.host(()=>{});
      const takeTurn=(signal='chat')=>{
        this.queue=[];
        this.revision++;
        agency.observe(s,signal,now);
      };
      if(!host.inWorld)takeTurn();
      const localText=platform.commandText(text);
      const understood=actions.readCommand(s,localText,now,host,dialogue.read);
      // A refused request must not expire an arrival callback, break an
      // ongoing model plan, or count as a new conversation.
      host.beginCommand=signal=>{
        if(host.inWorld)takeTurn(signal);
        this.memAdd('chat_user',text,3);
        core.noteInteraction(s,now);
        core.recordCare(s,'chat',now);
      };
      const request=understood.cmd || (understood.response || understood.converse ? null : core.parseCommand(localText));
      const direct=actions.command(s,localText,understood,request,host,now);
      if(direct?.refused&&direct.changed===false)return direct;
      this.credit(keeper.chat(request,direct),now);
      if(!direct&&!understood.strict&&!s.sleeping&&this.model?.available('chat')){
        this.playImmediate({actionId:'listen',dur:2100,source:'chat'},{preApplied:true});
        this.broadcast();
        const version=this.revision, link=this.model, generation=link.generation;
        const event=this.takeMoment(now),home=this.surroundings();
        return link.think('chat',s,text,event,{phase:this.presence.phase,home}).then(plan=>{
          if(this.revision!==version||link!==this.model||generation!==link.generation||s.sleeping)
            return {reply:'',action:null,state:this.state};
          if(!plan){
            const answer=actions.localAnswer(s,localText,understood,this.host(()=>{}),this.now());
            this.broadcast();
            return answer;
          }
          const reply=plan.reply;
          if(reply)this.memAdd('chat_pet',reply,3);
          if(sceneMind.changed(home,this.surroundings(),plan.destination)){
            this.broadcast();
            return {reply,action:null,notice:!!reply,state:s};
          }
          if(this.travel(plan,'chat')){
            this.broadcast();
            return {reply,action:'walk',notice:!!reply,state:s};
          }
          this.queue=plan.destination||plan.friend?[{action:'look',seconds:3}]:
            plan.steps.map(step=>({...step,brain:plan}));
          if(this.queue.length)this.queue[0].say=reply;
          const acted=this.performNext(this.now(),'chat');
          this.broadcast();
          return {reply,action:acted?this.active?.action:null,notice:!acted,state:s};
        });
      }
      const result=direct || actions.localAnswer(s,localText,understood,host,now);
      // Include the reply and XP in the same snapshot as the action.
      this.broadcast();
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
      this.invalidateMind();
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
      let id=step.action;
      // Recheck queued local, model and follow-up steps at execution time:
      // the animal could have climbed onto a desk since the plan was made.
      if(this.home?.enabled&&modelLink.roomBlock(this.surroundings(),id,
          !apply&&['ui','command','chat'].includes(source))){
        if(apply||source==='habitat')return false;
        // Preserve a birthday or a reminder without playing a stage trick
        // on the fridge. Never turn this substitute into a new invitation.
        id='slow_blink';
        step={action:id,mode:'once',seconds:3.4,say:step.say,need:step.need,occasion:step.occasion,emote:step.emote};
      }
      if (step.offer && (platform.night(this.config.experience,now) ||
          !core.planAllowed(s,id,now) || s.preferences?.quiet)) return false;
      if (apply && id!=='idle' && !step.resumePose) {
        const res=core.applyAction(s,id,now,{autonomy:true,plan:true,silent:true});
        if (!res.ok) return false;
      }
      const dur=Math.round(Math.max(0.3,step.seconds||2)*1000);
      const mode=step.mode||'once';
      const directed=['ui','command','local','chat'].includes(source);
      if(step.brain)agency.performed(s,step.brain,step,now);
      this.nextAction=now+dur;
      this.active={action:id,endsAt:this.nextAction,directed,startedAt:now,apply,autoQuiet:step.autoQuiet};
      if (step.offer) core.mind.startOffer(s,now,step.offer,step.wait);
      s.activity=id;
      s.activityUntil=this.nextAction;
      s.behavior={actionId:id,mode,restingOn:step.restingOn,source,startedAt:now,endsAt:this.nextAction};
      this.emit({actionId:id,dur:step.payloadDur||dur,source,mode,directed,shot:step.shot,
        touch:step.touch,say:step.say,emote:step.emote,occasion:step.occasion,need:step.need,tone:step.tone,
        score:step.score&&{id:step.score,until:Math.min(now+120000,step.brain?.windowEnd||now+45000)}});
      return true;
    }
    decay(now,absent=false) {
      const s=this.state;
      core.visit(s,now);
      const recent=this.config.weather.enabled&&this.fetchedAt>0&&
        now-this.fetchedAt<Math.max(60,this.config.weather.refreshMinutes*2)*60000;
      core.careTick(s,now,homes.climate(this.config,s.pet.breed,this.home?.inRoom,recent?this.weather?.tempC:undefined),absent);
      if(!absent)core.maybePoop(s,now);
      this.lastDecay=now;
      if (s.sleeping && s.stats.energy>=97 && now-s.sleepSince>60000 && !s.waitToWake) {
        const wake=core.applyAction(s,'wake',now,{silent:true,natural:true});
        if(wake.ok)this.notice('刚刚自然醒来',now);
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
    performNext(now,source){
      while(this.queue.length){
        const step=this.queue.shift();
        if(step.brain&&(!this.model?.status.ready||step.brain.windowEnd<now||
            this.state.preferences?.quiet||platform.night(this.config.experience,now)||
            !core.planAllowed(this.state,step.action,now)))continue;
        if(this.start(step,source||(step.brain?'llm':step.resumePose?'resume':'auto'),now,true))return true;
      }
      return false;
    }
    takeMoment(now){
      const event=this.moment;
      this.moment=null;
      return event&&now-event.at<60000?event.label+(event.count>1?'，共'+event.count+'次':''):'';
    }
    // Never block the room clock on a service. If the user has moved on, discard
    // the late plan instead of interrupting their new gesture or a sleeping pet.
    planAhead(now,kind) {
      const link=this.model,s=this.state;
      if(!link?.available(kind)||platform.night(this.config.experience,now)||
        s.preferences?.quiet||this.pausedMind)return;
      const sleep=kind==='sleep';
      const ticket=sleep&&memory.beginReview(s,now,link.config.sleepAutonomyMinutes,link.config.llm.contextSize);
      if(sleep&&!ticket)return;
      const version=this.revision,generation=link.generation;
      const pending=sleep?null:core.pendingOccasion(s,now);
      const note=this.homeOpen&&!sleep&&!pending&&this.presence.surprisesReady&&keeper.letterTurn(this.keeper,s,now,this.config.experience);
      const context={phase:this.presence.phase,occasion:!!pending,home:sleep||note?undefined:this.surroundings(),ticket,letter:note?.messages};
      link.think(kind,s,'',sleep||note?'':this.takeMoment(now),context).then(plan=>{
        if(!plan||link!==this.model||link.generation!==generation||this.revision!==version||
           this.pausedMind||this.docked||s.sleeping!==sleep||(!sleep&&this.active?.directed)||
           (!sleep&&!note&&sceneMind.changed(context.home,this.surroundings(),plan.destination))||
           platform.night(this.config.experience,this.now())||s.preferences?.quiet)return;
        const received=this.now();
        if(note){
          if(this.homeOpen&&s===this.state&&keeper.finishLetter(this.keeper,s,received,this.config.experience,note,plan.letter))this.persist();
          return;
        }
        if(pending&&plan.occasionTiming&&core.mind.day(now)===core.mind.day(received)&&
            core.pendingOccasion(s,received)?.id===pending.id)
          this.gifts.suggest(s,received,pending,plan.occasionTiming);
        if(sleep){
          if(s===this.state)memory.applyReview(s,ticket,plan,received,()=>this.persist(true));
        }else if(this.travel(plan,'llm')){
          this.queue=[];
          return;
        }else if(plan.destination||plan.friend){
          // The object disappeared or is now unreachable. Don't perform
          // a destination-specific routine on the spot.
          this.queue=[{action:'sit',mode:'hold',seconds:8,autoQuiet:true}];
        }else if(plan.steps.length){
          this.queue=plan.steps.map(step=>({...step,brain:plan}));
          // A local fallback can be a 45 s rest. Give a successful reply a
          // natural transition before its plan expires, even on a 15 s budget.
          // Never cut a moving gesture or the owner's interaction short.
          const current=this.active;
          if(current?.apply && s.behavior?.mode==='hold' && s.behavior.source==='auto'){
            const end=Math.max(current.startedAt+3300,this.now()+550);
            if(end<this.nextAction)this.nextAction=current.endsAt=s.activityUntil=s.behavior.endsAt=end;
          }
        }else if(this.active?.apply&&s.behavior?.mode==='hold'&&s.behavior.source==='auto'){
          // Silence is a successful decision too. Keep the chosen posture.
          this.queue=[];
          this.nextAction=this.active.endsAt=s.activityUntil=s.behavior.endsAt=Math.max(this.nextAction,link.next);
        }
      });
    }
    tick(input={}) {
      const now=this.now(),pending=this.pendingSave;
      if(this.state&&this.config.littleWorld&&!input.floating&&!input.locked&&input.visible!==false&&
          (!this.nextShower||this.nextShower<=now||this.nextShower>now+30000)){
        this.nextShower=now+30000;
        if(garden.shower(this.config,now)){this.persist();this.publish('config');}
      }
      this.advance(input,now);
      // Use the existing clock. A transaction or a direct action in this
      // tick already saved the latest state, including all pending changes.
      if(pending&&pending===this.pendingSave&&(now>=pending.due||now<pending.since||
          (!pending.retry&&(!input.floating||input.locked||input.visible===false))))this.persist();
    }
    advance(input,now) {
      const s=this.state;
      if (!s) return;
      const {docked=false,busy=false,floating=false}=input;
      const visible=input.visible!==false&&!input.locked;
      const presence=this.updatePresence(input);
      const ownerActive=input.ownerActive!==false&&visible&&(docked||!presence.away);
      this.homeOpen=!docked&&!floating&&ownerActive&&input.homeOpen!==false;
      if((docked||!visible)&&!this.suspended)this.invalidateMind();
      this.suspended=docked||!visible;
      this.pausedMind=this.suspended||busy||!ownerActive;
      if(s.pendingOffer) core.mind.resolveOffer(s,now,null,!visible || docked);
      if (docked!==this.docked) {
        this.docked=docked;
        this.queue=[];
        this.active=null;
        this.nextAction=now+1900;
      }
      if (!visible) {
        this.careHidden=true;
        this.checkBreak(now,false);
        return;
      }
      if(this.homeOpen&&keeper.meet(this.keeper,s,now))this.persist();
      if (now-this.lastDecay>=10000 || now<this.lastDecay) {
        const sleeping=s.sleeping,sick=s.sick,mess=s.poop?.has;
        s.roomC=this.room();
        this.decay(now,!!this.careHidden||presence.away);
        this.careHidden=false;
        this.broadcast(floating&&sleeping===s.sleeping&&sick===s.sick&&mess===s.poop?.has);
      }
      this.checkBreak(now,ownerActive);
      if (busy || docked) return;
      if(s.sleeping) { this.planAhead(now,'sleep');return; }
      const engaged=!!this.active?.directed && now<this.nextAction;
      const need=core.shouldSleep(s,now) || (!core.protectedAwake(s,now) && s.napUntil>now);
      if (need || s.waking || s.doze) {
        let act=core.mind.ritual(s,now,need,this.random,engaged);
        if (act && !engaged) {
          if(modelLink.roomBlock(this.surroundings(),act))act='slow_blink';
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
      if(this.model?.status.ready&&ownerActive&&!engaged&&!s.waking&&!s.doze&&
          !platform.night(this.config.experience,now)){
        // A real high-five or timeout can trigger one conditional gesture. It
        // waits for ongoing motion and never preempts a directed interaction.
        if(now>=this.nextAction||this.active?.autoQuiet){
          const follow=agency.followUp(s,now);
          if(follow&&this.start(follow,'llm',now,true)){
            // The selected follow-up replaces the generic local celebration.
            this.queue=this.queue.filter(step=>step.resumePose);
            this.revision++;
            this.broadcast();
            return;
          }
        }
        if(now<this.nextAction&&this.moment&&s.behavior?.source==='auto'&&
           s.behavior.mode==='hold'&&!this.queue.some(step=>step.brain))this.planAhead(now,'awake');
      }
      // A long quiet pose may outlast the idle grace period. Use a settled
      // hold as a natural opening, never interrupt a moving or directed step.
      const settled=this.active?.apply&&!this.active.directed&&s.behavior?.mode==='hold'&&
        now-this.active.startedAt>=4000;
      if(presence.surprisesReady&&!s.pendingOffer&&!this.queue.some(step=>step.brain&&!step.autoQuiet)&&
          (now>=this.nextAction||settled)&&!platform.night(this.config.experience,now)){
        const pending=core.pendingOccasion(s,now);
        if(this.homeOpen&&!pending&&!s.intent&&!this.model?.status?.busy&&!core.mind.senses(s,now).quiet){
          const souvenir=keeper.deliver(this.keeper,s,now,this.config.experience.souvenirs,()=>this.persist(true));
          if(souvenir){
            this.publish('progress',{progress:this.progress(),souvenir,
              breed:s.pet.breed,season:this.keeper.album.gifts.at(-1).season});
            this.lastNudge=now;
            return;
          }
        }
        if(this.gifts.ready(s,now,pending)){
          const greeting=core.celebrate(s,now);
          if(greeting){
            this.revision++;
            this.playImmediate(greeting);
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
      if (ownerActive && !this.queue.length && this.brief(now)) return;
      if (now-this.lastNudge>360000 && now-s.lastOwnerAt>12000 &&
          !core.mind.senses(s,now).quiet && !platform.night(this.config.experience,now)) {
        const want=ownerActive&&!this.queue.length&&core.needSpeech(s,now);
        if(want) {
          const actionId=core.getBreedBehavior(s.pet.breed).voice;
          this.lastNudge=now;
          this.playImmediate({actionId,need:want.type,say:want.say,emote:want.type==='hungry'?'🍖':'💧',
            source:'local',dur:3400});
          this.broadcast();
          return;
        }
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
      if (!this.queue.length) {
        this.planAhead(now,'awake');
        this.queue=core.localPlanSteps(s,now,45,this.random).steps.slice();
      }
      this.performNext(now);
      // If every proposed move needed floor space, hold a short stable
      // pose before reconsidering. Keep the next room trip free to start.
      if(!this.active&&this.onPerch())
        this.start({action:'sit',mode:'hold',seconds:8,autoQuiet:true},'auto',now,true);
      if (!this.active) this.nextAction=now+1600;
      this.broadcast(floating&&!['sleep','wake','feed','water','heal','scoop','bathe','blanket'].includes(this.active?.action));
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
    const result={version:1,config:configFor({...data.config,weather:{enabled:false},yard:null,releaseNotice:undefined},{},Date.now(),state.pet.breed),state,companions,
      keeper:keeper.open(data.keeper,state,companions)};
    // Exercise activation and decay without a writer before offering import.
    new LocalSession({data:copy(result)}).companions();
    return result;
  }
  return { LocalSession, decodeBackup };
});
