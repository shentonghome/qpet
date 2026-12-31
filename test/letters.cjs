'use strict';
const assert=require('node:assert/strict');
const {LocalSession}=require('../shared/localSession');
const {DesktopWorld}=require('../main/world');
const core=require('../shared/petCore'),keeper=require('../shared/keeper');
const platform=require('../shared/platform'),seasons=require('../shared/seasons');
const model=require('../shared/modelLink'),archive=require('../shared/archive'),sync=require('../shared/saveSync');
const day=86400000,midnight=new Date(2026,4,13).getTime(),base=midnight+12*3600000;
const pass=()=>true,fail=()=>false;
const prefs=platform.preferences({souvenirs:true,language:'zh-CN',followSystem:false});
const privateWord='私人的对话和昵称';
const privateLetter='水里的小尾巴好好看。';
function pet(id='siamese'){
  const s=core.createState(id,privateWord);
  s.lastOwnerAt=base-200000;s.life.birthday='01-01';s.life.met=base-30*day;
  return s;
}
function family(){
  const s=pet(),dog=pet('golden'),companions={golden:{pausedAt:base,petState:dog}};
  return {s,dog,companions,h:keeper.open(undefined,s,companions)};
}
{
  const {s,dog,h,companions}=family(),before=structuredClone(h);
  assert(keeper.meet(h,s,midnight-1));
  assert(!keeper.meet(h,dog,midnight-1));
  assert(keeper.meet(h,dog,midnight));
  assert(!keeper.meet(h,s,midnight));
  assert(!keeper.meet(h,s,midnight-1));
  const clock={experience:{realTime:false}};
  for(let i=0;i<100;i++){
    clock.worldClock=seasons.changeTime(clock,6,base);
    assert(!keeper.meet(h,s,base));
  }
  s.life.daysTogether=30;
  assert(keeper.meet(h,s,base));
  assert(!keeper.meet(h,s,base));
  assert.equal(h.album.badges[0].id,'month');
  assert.deepEqual([h.xp10,h.days,h.today],[before.xp10,before.days,before.today]);
  assert.equal(keeper.reward(h,'feed',base).gift,8);
  assert.equal(keeper.reward(h,'touch',base+1).gift,0);
  assert(keeper.meet(h,s,base+9*day));
  const reloaded=keeper.open(JSON.parse(JSON.stringify(h)),s,companions);
  assert.deepEqual(reloaded,h);
  assert(!keeper.meet(reloaded,s,base+9*day+34));
  assert.equal(reloaded.album.stamps.length,3);
  const legacy={...before};delete legacy.album;
  assert.equal(keeper.open(legacy,s,companions).album.stamps.length,0);
  assert.equal(platform.preferences(prefs,{souvenirs:false}).souvenirs,false);
}
{
  const {s,h}=family(),tz=process.env.TZ;
  try{
    const at=Date.UTC(2026,4,6,15,32);
    process.env.TZ='America/Los_Angeles';assert(keeper.meet(h,s,at));
    process.env.TZ='Asia/Tokyo';assert(keeper.meet(h,s,at));
    process.env.TZ='America/Los_Angeles';assert(!keeper.meet(h,s,at));
    process.env.TZ='Asia/Tokyo';assert(!keeper.meet(h,s,at));
    assert.equal(h.album.stamps.length,2);
  }finally{if(tz===undefined)delete process.env.TZ;else process.env.TZ=tz;}
}
{
  const {s,dog,h}=family();
  assert(!keeper.offer(h,s,'invalid',base,'spring'));
  assert(keeper.offer(h,s,'retrieve',base,'autumn',false));
  assert.equal(h.album.pending.length,0);
  assert(!keeper.offer(h,s,'retrieve',base,'autumn',true,()=>.95));
  assert(keeper.offer(h,s,'fish',base,'winter',true,()=>.34));
  assert.equal(keeper.journal(h).gifts.length,0);
  assert.equal(keeper.journal(h).pending,undefined);
  assert.equal(keeper.deliver(h,s,base+100,true,pass),null);
  assert.equal(keeper.deliver(h,dog,base+30000,true,pass),null);
  assert.equal(keeper.deliver(h,s,base+30000,false,pass),null);
  for(const key of ['sleeping','sick','doze']){
    s[key]=true;assert.equal(keeper.deliver(h,s,base+30000,true,pass),null);s[key]=false;
  }
  assert(!keeper.deliver(h,s,base+30000,true,fail));
  assert.equal(h.album.pending.length,1);
  assert(keeper.deliver(h,s,base+30000,true,pass));
  assert(!keeper.offer(h,dog,'play',base+day,'spring',true,()=>0));
  assert(!keeper.deliver(h,s,base+50000,true,pass));
  assert.equal(h.album.badges.length,2);
  const keep={day:keeper.dayKey(base),breed:s.pet.breed,kept:true};
  assert(!keeper.keep(h,{...keep,breed:dog.pet.breed},pass));
  assert(!keeper.keep(h,keep,fail));assert(!h.album.gifts[0].kept);
  assert(keeper.keep(h,keep,pass));
  for(let n=1;n<=7;n++){
    const now=base+2*day*n;
    assert(keeper.offer(h,s,'feed',now,'summer',true,()=>0));
    assert.equal(keeper.deliver(h,s,now+19000,true,pass),'leaf');
  }
  assert.equal(h.album.gifts.length,8);assert(h.album.gifts[0].kept);
  const journal=keeper.journal(h);
  journal.gifts.length=0;assert.equal(h.album.gifts.length,8);
  const leaf=h.album.gifts.at(-1);
  assert(!leaf.read&&!leaf.claimed);
  assert(keeper.keep(h,{...leaf,op:'read'},pass));
  assert(leaf.read&&!leaf.claimed);
  assert(!keeper.keep(h,{...leaf,op:'claim'},fail));
  assert(!leaf.claimed);
  assert(keeper.keep(h,{...leaf,op:'claim'},pass));
  assert(leaf.claimed);
  assert(!keeper.keep(h,{op:'claim',breed:leaf.breed,day:leaf.day},pass));
}
{
  const {s,h,companions}=family();
  const config={experience:prefs};
  const world=new DesktopWorld({current:()=>({state:s,keeper:h,config,companions}),changed(){},present:pass});
  world.set(true);
  const request=(op,args)=>world.command(op,{serial:world.serial,...args});
  const id=world.data.habitat.items.find(i=>i.type==='aquarium').id;
  const value={op:'watchFish',breed:'siamese',kind:'cat',id};
  assert(!request('retrieve',{id:'wrong'}));
  assert(!request('household',{value}),'empty aquarium');
  world.data.garden.river.tank.push('moon');
  assert(!request('household',{value:{...value,id:-1}}));
  assert(!request('household',{value:{...value,breed:'golden'}}));
  s.sleeping=true;assert(!request('retrieve',{id:'disc'}));assert(!request('household',{value}));
  s.sleeping=false;
  assert(request('retrieve',{id:'disc'}));assert(!request('retrieve',{id:'disc'}));
  assert(request('household',{value}));assert(request('household',{value}));
  assert.deepEqual(h.album.badges.map(b=>b.id),['retrieve','fish']);
}
{
  let now=base,count=0;
  const calls=[];
  const room=new LocalSession({now:()=>now,random:()=>.91,write:()=>{count++;return true;},
    publish:(key,value)=>{if(key==='progress'&&value.souvenir)calls.push(value.souvenir);}});
  assert(room.adopt({breed:'siamese'}));
  const s=room.state;
  s.life.birthday='01-01';s.lastOwnerAt=now-100000;s.life.met=now-10*day;
  const advance=input=>{now+=6000;room.nextAction=now+1e5;room.tick(input);};
  room.tick({floating:true});room.tick({locked:true});room.tick({visible:false});room.tick({homeOpen:false});
  assert.equal(room.keeper.album.stamps.length,0);
  assert.equal(count,1);
  assert(keeper.offer(room.keeper,s,'fish',now,'spring',true,()=>0));
  advance({locked:true});advance({busy:true});advance({typing:true});advance({floating:true});
  room.config.experience.souvenirs=false;
  room.nextAction=0;room.tick({});assert.deepEqual(calls,[]);
  room.config.experience.souvenirs=true;
  for(let i=0;i<6&&!calls.length;i++){
    now+=5000;room.active=null;room.nextAction=0;room.queue=[];room.tick({});
  }
  assert.deepEqual(calls,['leaf']);
  assert.equal(room.keeper.album.stamps.length,1);
}
async function run(){
  for(const late of ['none','disabled','hidden','switched']){
    let tick=base,resolve,request;
    const room=new LocalSession({now:()=>tick});
    assert(room.adopt({breed:'siamese'}));
    room.state.life.birthday='01-01';room.state.lastOwnerAt=base-60000;
    room.state.chatHistory=[{role:'user',content:privateWord}];
    room.config.experience=prefs;
    if(late==='switched'){
      room.adoptSlot({slot:1,breed:'golden',confirmed:true});
      room.updatePet({breed:'siamese'});
    }
    room.nextAction=base+70000;
    tick+=6500;room.tick({});
    room.model=new model.Link({config:{llm:{enabled:true,contextSize:8192},autonomySeconds:45},send(){},
      now:()=>tick,request:req=>{request=req;return new Promise(done=>{resolve=done;});}});
    assert(keeper.offer(room.keeper,room.state,'fish',tick,'winter',true,()=>.4));
    room.moment={at:tick,label:privateWord,count:1};
    room.planAhead(tick,'awake');
    assert(request);assert(!JSON.stringify(request).includes(privateWord));
    assert.equal(room.moment.label,privateWord);
    if(late==='disabled')room.config.experience={...prefs,souvenirs:false};
    if(late==='hidden')room.tick({locked:true});
    if(late==='switched')room.updatePet({breed:'golden'});
    resolve({ok:true,content:JSON.stringify({note:privateLetter})});
    await new Promise(done=>setImmediate(done));
    assert.equal(room.keeper.album.pending[0].text,late==='none'?privateLetter:undefined,late);
    assert.equal(room.keeper.album.gifts.length,0,'a reply never awards an item');
  }
  const allItems=new Set();
  for(const {id} of core.BREEDS){
    const petState=pet(id);
    for(const season of ['spring','summer','autumn','winter']){
      const h=keeper.open(undefined,petState);
      const random=()=>({spring:0,summer:.22,autumn:.51,winter:.4})[season];
      assert(keeper.offer(h,petState,'fish',base,season,true,random));
      const g=h.album.pending[0];assert.equal(g.voice,petState.pet.personality);
      assert.equal(g.season,season);allItems.add(g.item);
    }
  }
  assert.equal(allItems.size,3);
  let data;
  const room=new LocalSession({now:()=>base,write:d=>{data=structuredClone(d);}});
  assert(room.adopt({breed:'siamese'}));
  const h=room.keeper,s=room.state;
  s.lastOwnerAt=base-100000;
  s.chatHistory=[{role:'user',content:privateWord}];
  assert(keeper.offer(h,s,'fish',base,'winter',true,()=>.4));
  assert.equal(h.album.pending[0].item,'letter');
  assert(!keeper.letterTurn(h,s,base,{...prefs,souvenirs:false}));
  const turn=keeper.letterTurn(h,s,base,prefs);
  assert(turn);assert(!keeper.letterTurn(h,s,base,prefs));
  const link=new model.Link({config:{llm:{enabled:true,contextSize:8192},autonomySeconds:45},
    request:req=>{
      assert.deepEqual(req.messages,turn.messages);
      assert(!JSON.stringify(req).includes(privateWord));
      assert(!JSON.stringify(req).includes('chatHistory'));
      return {ok:true,content:JSON.stringify({note:privateLetter,steps:[{action:'feed'}],item:'invented'})};
    },send(){},now:()=>base});
  const response=await link.think('awake',s,privateWord,privateWord,{letter:turn.messages});
  assert.deepEqual(response.steps,[]);
  assert(!keeper.finishLetter(h,s,base,prefs,turn,'{"note":"<script>"}'));
  assert(!keeper.finishLetter(h,s,base,prefs,turn,'{"note":"https://spam.invalid"}'));
  assert(!keeper.finishLetter(h,s,base,{...prefs,souvenirs:false},turn,response.letter));
  assert(!keeper.finishLetter(h,s,base,{...prefs,language:'en-US'},turn,response.letter));
  assert(keeper.finishLetter(h,s,base,prefs,turn,response.letter));
  assert.equal(keeper.deliver(h,s,base+19000,true,()=>room.persist(true)),'letter');
  assert(!keeper.finishLetter(h,s,base,prefs,turn,response.letter));
  assert.equal(h.album.gifts[0].text,privateLetter);
  assert(!JSON.stringify(s).includes(privateLetter));
  assert(!JSON.stringify(keeper.summary(h)).includes(privateLetter));
  assert(!JSON.stringify(archive.snapshot(data,false)).includes(privateLetter));
  assert(JSON.stringify(archive.snapshot(data,true)).includes(privateLetter));
  const portable=sync.portable(data);
  assert.equal(portable.keeper.album.gifts.length,1);
  assert(!JSON.stringify(portable).includes(privateLetter));
  assert(!JSON.stringify(portable).includes(privateWord));
  const reopened=new LocalSession({data,now:()=>base+day});
  assert.equal(reopened.keeper.album.gifts[0].text,privateLetter);
  const locale=globalThis.QPetLocale=require('../shared/locale');
  await import('../renderer/locales/meeting.js');
  const {albumPages}=await import('../renderer/keepsakeAlbum.js');
  const journal=keeper.journal(h);
  const pages=albumPages(journal,'siamese',[]);
  assert.equal(pages.length,1);assert.equal(pages[0].entries.length,1);
  assert.equal(albumPages(journal,'golden',[]).length,0);
  for(const lang of Object.keys(locale.names).slice(1))
    for(const {text} of pages[0].entries)assert.notEqual(locale.translate(text,lang),text);
  console.log('Letters: local day, time zones, clock changes, offline reload, 15 pets × 4 seasons, confirmed fetch and aquarium, quiet delivery, failed writes, model isolation, transfer and diary passed.');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
