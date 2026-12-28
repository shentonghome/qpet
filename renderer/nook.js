import { icon } from './icons.js';
import { restful } from './ambience.js';
import { isDog } from './catalog.js';

export class Nook {
  constructor(api,{toast,refresh,snapshot,act}) {
    Object.assign(this,{api,toast,refresh,snapshot,act});
    this.box=document.createElement('section');
    this.box.id='nook';
    this.box.hidden=true;
    this.box.setAttribute('aria-label','小窝');
    document.body.appendChild(this.box);
    this.box.onclick=e=>{
      const id=e.target.closest('[data-choose]')?.dataset.choose;
      if(id)this.choose(id);
    };
    window.addEventListener('pointerdown',e=>{
      if(!this.box.contains(e.target))this.close();
    },true);
  }
  get opened(){return !this.box.hidden;}
  close(){
    if(!this.opened)return;
    this.box.hidden=true;
    this.refresh();
  }
  show() {
    const {state,weather}=this.snapshot();
    const button=(id,title,selected=false,ico='')=>'<button type="button" data-choose="'+id+'"'+
      (selected?' aria-pressed="true"':'')+'>'+(ico?icon(ico):'')+title+'</button>';
    const actions=state.sleeping||this.friend?'':`<div>${button('shake_hands','握手',false,'shake_hands')}${button('fortune','拜年',false,'fortune')}</div>`;
    const purr=this.friend||isDog(state.pet.breed)?'':`<div><span>呼噜</span>${this.purr?
      button('off','结束陪伴',true):button('timer','15 分钟')+button('keep','一直听')}</div>`;
    this.box.innerHTML=`<header>${icon('nook')}<b>小窝</b>${button('close','关闭')}</header>
      ${this.api.world?'<div>'+button('world',document.body.classList.contains('pc-world')?'回到桌面':'小小世界',false,'nook')+'</div>':''}
      ${actions}<div><span>窗景</span>${button('rain','雨窗',weather.pinned==='rain')}${button('snow','炉火',weather.pinned==='snow')}${weather.pinned?button('none','收起'):''}</div>
      ${purr}<div>${button('friends',this.friend?(this.friend==='loading'?'取消邀请':'送朋友回家'):'邀请朋友来玩',!!this.friend,'friends')}</div>`;
    this.box.scrollTop=0;
    this.box.hidden=false;
    this.refresh();
  }
  async friends(){
    const {busy,state,tiny}=this.snapshot();
    if(tiny){this.close();return this.toast('回小屋里再邀请朋友吧');}
    if(busy||state.sleeping||state.doze||state.sick||state.preferences?.quiet){
      this.close();
      return this.toast('等它休息好了，再请朋友来吧');
    }
    this.box.innerHTML='<header>'+icon('friends')+'<b>邀请朋友来玩</b><button data-choose="back">返回</button></header>'+
      '<div class="guest-list"></div>';
    const list=this.box.lastElementChild;
    this.box.scrollTop=0;
    const {companions,breeds}=await this.api.bootstrap();
    if(!this.opened||!list.isConnected)return;
    const others=breeds.filter(b=>b.id!==state.pet.breed);
    others.sort((a,b)=>!!companions[b.id]?.stage-!!companions[a.id]?.stage);
    for(const {id,name} of others){
      const btn=document.createElement('button');
      btn.dataset.choose='invite-'+id;
      const member=companions[id];
      const portrait=new Image();
      portrait.alt='';
      portrait.src='./portraits/'+id+'.webp';
      const label=document.createElement('span');
      label.translate=!member?.name;
      label.textContent=member?.name||name;
      const info=document.createElement('small');
      info.textContent=name+(member?.stage?' · 家人':'');
      btn.append(portrait,label,info);
      list.append(btn);
    }
  }
  choose(id){
    if(id==='friends'&&!this.friend&&this.worldGuests?.())return;
    if(id==='friends'&&!this.friend)return this.friends();
    if(id==='back')return this.show();
    this.close();
    const {state,weather}=this.snapshot();
    if(id==='close')return;
    if(id==='world')return this.api.world(document.body.classList.contains('pc-world')?'close':'open');
    if(id==='friends')return this.leave?.();
    if(id.startsWith('invite-'))return this.visit?.(id.slice(7));
    if(id==='snow'||id==='rain'||id==='none') {
      weather.pin(id==='none'||id===weather.pinned?'':id);
      return;
    }
    if(id==='off')return this.end();
    if(id==='timer'||id==='keep')return this.start(id==='timer'?15:0);
    if(id==='shake_hands'||id==='fortune'){
      if(!state.sleeping)this.act(id);
    }
  }
  start(minutes=0) {
    const {state,actor,sound,prefs,night,busy}=this.snapshot();
    if(isDog(state.pet.breed))return this.toast('狗狗可以陪你一起听雨');
    if(!prefs.sound||!prefs.volume||!prefs.purr||!prefs.purrVolume||!prefs.voice)
      return this.toast('先在陪伴偏好里打开呼噜声和音量吧');
    if(!actor||state.sick||busy||night||state.preferences?.quiet||sound.quiet||this.friend)
      return this.toast('现在不方便，等会儿再一起休息吧');
    sound.unlock();
    if(!sound.ctx)return this.toast('暂时没有声音输出');
    this.purr={until:minutes>0?Date.now()+minutes*60000:Infinity,breed:state.pet.breed};
    this.api.companionMode('purr');
    if(!state.sleeping){
      if(!restful.has(actor.action))actor.play('loaf',3600000,'陪我呼噜',{mode:'hold'});
      else actor.hold=true;
    }
    if(state.sleeping&&actor.action!=='sleep')actor.play('sleep',3600000,'睡觉',{mode:'hold'});
    this.toast(minutes?'陪你呼噜 '+minutes+' 分钟':'一直陪你呼噜 · 在小窝里可以停下');
    if(!state.sleeping)Object.assign(this.purr,{actor,started:actor.start});
  }
  end(){
    if(!this.purr)return;
    const {actor,started}=this.purr;
    if(actor&&actor.start===started&&actor.action!=='sleep'){
      actor.hold=false;
      actor.dur=Math.min(actor.dur,Math.max(.4,actor.now-actor.start+.25));
    }
    this.purr=null;
    this.api.companionMode('');
    this.snapshot().sound.breath.stop();
  }
  check(){
    if(!this.purr)return false;
    const {actor,night,state,prefs,sound}=this.snapshot();
    if(Date.now()>=this.purr.until||night||!prefs.sound||!prefs.volume||!prefs.voice||!prefs.purr||
       !prefs.purrVolume||state.preferences?.quiet||sound.quiet||state.sick||state.pet.breed!==this.purr.breed||
       !restful.has(actor?.layer?.base||actor?.action)){
      this.end();
    }
    return !!this.purr;
  }
  command(text){
    if(/^(?:停下|停止|结束)(?:呼噜|呼噜声|陪我呼噜)$/.test(text))this.end();
    else if(/^(?:陪我|一直|持续)呼噜(?:声|吧)?(?:\s*\d{1,3}\s*分钟)?$/.test(text))
      this.start(Math.min(180,Number(text.match(/\d+/)?.[0]||0)));
    else if(/^(?:听雨|雨窗|看雪|壁炉|炉火|收起窗景)$/.test(text))
      this.choose(/雨/.test(text)?'rain':text==='收起窗景'?'none':'snow');
    else return false;
    return true;
  }
}
