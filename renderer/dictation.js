// Voice is a way to enter text. It never presses Send for the owner.
export function dictation(api,config,toast){
  const button=document.querySelector('#dictate'), input=document.querySelector('#chatInput');
  const mobile=config.capabilities.touch;
  const hint=mobile?'按住说话 · 仅本机识别':config.platform==='win32'?'聚焦输入框后按 Win + H 进行系统听写':
    config.platform==='darwin'?'使用 Mac 键盘听写键或系统听写快捷键':'可使用系统输入法的听写功能';
  button.title=hint;
  button.setAttribute('aria-label',hint);
  const label=document.querySelector('#voiceState');
  let held=false,pending=false,revision=0;
  const paint=()=>{
    button.setAttribute('aria-pressed',String(held));
    label.hidden=!pending;
    label.textContent=held?'本机听写中 · 松开转为文字':'正在识别…';
  };
  function cancel(){
    if(!pending)return;
    revision++;held=pending=false;
    api.dictate?.('cancel');paint();
  }
  function release(){
    if(!held)return;
    held=false;
    api.dictate?.('stop');paint();
  }
  async function start(){
    if(pending)return;
    const original=input.value, id=++revision;
    const from=input.selectionStart??original.length,to=input.selectionEnd??from;
    held=pending=true;paint();
    try{
      const result=await api.dictate?.('start');
      if(revision!==id)return;
      if(!result?.text)return toast(result?.error||'可改用键盘输入');
      if(original!==input.value||document.hidden)return;
      const room=input.maxLength-original.length+(to-from);
      if(room<=0)return toast('输入框已满');
      input.setRangeText(result.text.slice(0,room),from,to,'end');
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.focus();
      toast('可编辑，点发送后才会聊天');
    }catch{if(revision===id)toast('听写暂时不可用，请用键盘输入');}
    finally{if(revision===id){held=pending=false;paint();}}
  }
  if(!mobile){
    button.onclick=()=>{input.focus();toast(hint);};
  }else{
    button.onpointerdown=e=>{
      if(e.button!==0||pending)return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      start();
    };
    button.onpointerup=release;
    button.onpointercancel=cancel;
    button.onlostpointercapture=()=>{if(held)cancel();};
    button.onkeydown=e=>{if(e.key===' '&&!e.repeat){e.preventDefault();start();}};
    button.onkeyup=e=>{if(e.key===' ')release();};
    document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
    window.addEventListener('pagehide',cancel);
  }
  return cancel;
}
