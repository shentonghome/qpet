// Recognition can finish on a pause, before the finger is lifted. Only a
// deliberate release commits the transcript. Keep it out of the input.
export function pushToTalk({start,stop,cancel,send,paint,error,allow,delay=210}) {
  let turn;
  const close=(item,discard=false)=>{
    if(!item||item!==turn)return;
    clearTimeout(item.timer);
    clearTimeout(item.deadline);
    turn=null;
    if(discard&&item.started)cancel();
    paint('idle');
  };
  const commit=item=>{
    if(turn!==item||!item.released||!item.result)return;
    const text=item.result.text?.trim();
    close(item);
    if(!allow())return;
    if(!text||text.length>300)return error(text?'这句话太长了，请分开说':item.result.error||'没有听清，请再说一次');
    send(text);
  };
  return {
    get active(){return !!turn;},
    press(){
      if(turn||!allow())return;
      const item=turn={};
      paint('press');
      item.timer=setTimeout(async()=>{
        if(turn!==item||!allow())return close(item);
        item.started=true;
        paint('listening');
        item.deadline=setTimeout(()=>{close(item,true);error('听写已结束，请再试一次');},21000);
        try{ item.result=await start()||{}; }
        catch{item.result={error:'听写暂时不可用，请用键盘输入'};}
        if(turn!==item)return;
        if(!item.result.text){
          close(item);
          if(item.result.error)error(item.result.error);
          return;
        }
        if(!item.released)paint('ready');
        commit(item);
      },delay);
    },
    release(){
      const item=turn;
      if(!item||item.released)return;
      if(!item.started){close(item);return error('按住说话，松开发送');}
      item.released=true;
      if(!item.result){paint('waiting');stop();}
      commit(item);
    },
    abort(){close(turn,true);}
  };
}

export function dictation(api,getConfig,toast,send,available){
  const button=document.querySelector('#dictate');
  const input=document.querySelector('#chatInput');
  const label=document.querySelector('#voiceState');
  const config=getConfig();
  const mobile=config.capabilities.touch;
  const hint=mobile||config.platform==='win32'||config.platform==='darwin'?'按住说话，松开发送':'可使用系统输入法的听写功能';
  button.title=hint;
  button.setAttribute('aria-label',hint);
  let pointer=null,keyboard=false,caption;
  const labels={press:'按住说话，松开发送',listening:'正在听 · 滑出取消',ready:'松开发送 · 滑出取消',waiting:'正在识别…'};
  const talk=pushToTalk({
    start:()=>api.dictate?.('start',document.documentElement.lang),
    stop:()=>api.dictate?.('stop'),
    cancel:()=>api.dictate?.('cancel'),
    allow:()=>available()&&!document.hidden,
    error:toast,
    paint(state){
      clearTimeout(caption);
      label.removeAttribute('translate');
      button.dataset.voice=state;
      button.setAttribute('aria-pressed',String(['press','listening','ready'].includes(state)));
      label.hidden=state==='idle';
      label.textContent=labels[state]||'';
    },
    send(text){
      if(getConfig().experience.voiceCaptions){
        label.setAttribute('translate','no');
        label.textContent=text;label.hidden=false;
        caption=setTimeout(()=>{label.hidden=true;label.textContent='';},3400);
      }
      send(text);
    }
  });
  function reset(){
    keyboard=false;pointer=null;talk.abort();
    clearTimeout(caption);label.hidden=true;label.textContent='';
  }
  if(!mobile&&!['win32','darwin'].includes(config.platform)){
    button.onclick=()=>{input.focus();toast(hint);};
    return reset;
  }
  const inside=e=>{
    const r=button.getBoundingClientRect(),slop=mobile?13:3;
    return e.clientX>=r.left-slop&&e.clientX<=r.right+slop&&e.clientY>=r.top-slop&&e.clientY<=r.bottom+slop;
  };
  button.oncontextmenu=e=>e.preventDefault();
  button.onpointerdown=e=>{
    if(e.button!==0||talk.active||!e.isPrimary)return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    pointer=e.pointerId;
    talk.press();
  };
  function discard(){
    const active=talk.active;
    reset();
    if(active)toast('已取消发送');
  }
  button.onpointermove=e=>{if(pointer===e.pointerId&&!inside(e))discard();};
  button.onpointerup=e=>{
    if(pointer!==e.pointerId)return;
    pointer=null;
    if(inside(e))talk.release();else discard();
  };
  button.onpointercancel=button.onlostpointercapture=e=>{if(pointer===e.pointerId)reset();};
  button.onkeydown=e=>{
    if([' ','Enter'].includes(e.key)&&!e.repeat&&!talk.active){
      e.preventDefault();keyboard=true;talk.press();
    }
  };
  button.onkeyup=e=>{if(keyboard&&[' ','Enter'].includes(e.key)){keyboard=false;talk.release();}};
  button.onblur=()=>{if(keyboard)reset();};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});
  window.addEventListener('blur',reset);
  window.addEventListener('pagehide',reset);
  return reset;
}
