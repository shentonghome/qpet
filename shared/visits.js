// Local rules own willingness and safe actions. A model may suggest one
// shared activity. Only observable cues leave the two separate journals.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./petCore'));
  else root.QPetVisits=factory(root.QPetCore);
})(typeof self!=='undefined'?self:this,function(core){
  'use strict';
  const activities=['ball','nap','mimic','greet'];
  function record(state,peer,game,now) {
    const id=peer.pet.breed;
    const old=state.friends?.[id];
    if(old?.at>now-60000)return false;
    const count=Math.min(99999,(old?.count||0)+1);
    (state.friends||={})[id]={at:now,count,game};
    const note={ball:'一起推了小球',nap:'挨在一起打盹',mimic:'互相学着做动作',greet:'鼻尖碰了鼻尖'}[game];
    const text='和'+peer.pet.name+note;
    const life=state.life;
    if(life && (!old||old.at<now-86400000)){
      life.memories.push({at:now,text});
      if(life.memories.length>12)life.memories.shift();
      life.bond++;
      state.stats.mood=Math.min(100,state.stats.mood+2);
    }
    core.pushEvent(state,text,now);
    return true;
  }
  function willing(s){
    if(!s||s.sleeping||s.sick||s.doze||s.preferences?.quiet)return 'later';
    const {energy,mood,hydration,fullness}=s.stats;
    if(energy<27||mood<26||hydration<19||fullness<19)return 'nap';
    return 'ready';
  }
  function describe(s){
    return {breed:s.pet.breed,personality:s.pet.personality,mood:Math.round(s.stats.mood),
      energy:Math.round(s.stats.energy),willing:willing(s)};
  }
  function publicPet(guest,host){
    const id=guest.pet.breed;
    const life=core.lifeSummary(guest);
    return {pet:{breed:id,name:guest.pet.name,personality:guest.pet.personality},
      stats:{energy:guest.stats.energy,mood:guest.stats.mood},outfit:core.catalog.outfit(id,guest.outfit),
      life:{stage:life.stage,size:life.size,familiarity:life.familiarity},
      previous:host.friends?.[id]?.game,visits:host.friends?.[id]?.count||0};
  }
  function plan(a,b,suggestion,random=Math.random){
    if(willing(a)==='later'||willing(b)==='later')return null;
    const restful=[a,b].some(p=>willing(p)==='nap');
    const choices=activities.filter(id=>id!==a.friends?.[b.pet.breed]?.game&&id!=='greet');
    const wanted=suggestion?.game;
    const game=restful?'nap':activities.includes(wanted)?wanted:choices[Math.floor(choices.length*random())];
    const first=suggestion?.first==='guest'||(!suggestion?.first&&random()<.49)?'guest':'host';
    const shy=[a,b].some(p=>['tsundere','lazy'].includes(p.pet.personality));
    const pause=restful?1.19:shy?1.04:.43;
    return {game,first,pause};
  }
  function messages(a,b){
    const history=a.friends?.[b.pet.breed];
    return [{role:'system',content:'两只小动物初次见面或又见面了。想一想各自愿意做什么、谁会先开口、对方怎么回应。用 JSON 给场景导演一个建议，first 取 host 或 guest，game 取 ball（推球）、nap（陪伴休息）、mimic（学对方动作）、greet（友好碰鼻）。仅输出这两个字段。'},
      {role:'user',content:JSON.stringify({host:describe(a),guest:describe(b),met:history?.count||0,last:history?.game})}];
  }
  function suggestion(content){
    let o;
    try{o=JSON.parse(String(content).replace(/^`{3}(?:json)?\s*|\s*`{3}$/gi,''));}catch{return null;}
    return activities.includes(o?.game)&&['guest','host'].includes(o?.first)?{first:o.first,game:o.game}:null;
  }
  function invite(host,others,id) {
    if(!host||typeof id!=='string'||!Object.hasOwn(core.catalog.byId,id)||host.pet.breed===id)return null;
    // A newcomer visits for one afternoon. Inviting never adopts or replaces a slot.
    const known=others[id]?.petState;
    const guest=known||core.createState(id);
    if(willing(host)==='later'||willing(guest)==='later')return null;
    return {host,guest,adopted:!!known,view:publicPet(guest,host),plan:plan(host,guest)};
  }
  function finish(visit,game,now=Date.now()){
    if(!visit||visit.recorded||!activities.includes(game))return false;
    visit.recorded=true;
    const {host,guest,adopted}=visit;
    const ok=record(host,guest,game,now);
    if(adopted)record(guest,host,game,now);
    return ok;
  }
  function company(host,others){
    return Object.entries(others||{}).flatMap(([id,slot])=>{
      const s=slot?.petState;
      if(!s||s.pet?.breed!==id||!Object.hasOwn(core.catalog.byId,id)||host.pet.breed===id)return [];
      return [{...publicPet(s,host),sleeping:!!s.sleeping,sick:!!s.sick}];
    });
  }
  function socialize(host,others,{id,game}={},now=Date.now()){
    if(!host||typeof id!=='string'||id===host.pet.breed||!Object.hasOwn(core.catalog.byId,id))return false;
    const guest=others?.[id]?.petState;
    return finish({host,guest:guest||core.createState(id),adopted:!!guest},game,now);
  }
  // Spontaneous play builds the pets' friendship. Keeper XP is for a
  // completed invitation or a rally explicitly started by the player.
  const playerSocial=value=>value?.game==='ball'||value?.game==='greet'&&value.invited===true;
  return {invite,plan,suggestion,finish,messages,willing,company,socialize,playerSocial};
});
