'use strict';
const path=require('node:path');
const {spawn}=require('node:child_process');

// A separate helper lives for exactly one hold. The app receives UTF-8 text,
// never the audio stream, and discards results after cancellation.
exports.createDictation=function(app,launch=spawn,platform=process.platform){
  let active;
  const cancel=()=>active?.finish({});
  const fallback=platform==='win32'?'本机识别不可用，可在输入框按 Win + H 听写':'本机识别不可用，可使用系统听写';
  function start(sender,locale){
    cancel();
    if(!['win32','darwin'].includes(platform))return {error:fallback};
    const executable=path.join(app.isPackaged?process.resourcesPath:path.join(__dirname,'..','build'),
      'native',platform==='win32'?'QPetCaret.exe':'QPetCaret');
    const lang=typeof locale==='string'&&/^[a-z]{2}(-[A-Z]{2})?$/.test(locale)?locale:'zh-CN';
    return new Promise(resolve=>{
      const child=launch(executable,['--dictate',lang],{windowsHide:true,stdio:['pipe','pipe','ignore']});
      let text='';
      const timeout=setTimeout(()=>finish({error:'听写已结束，请再试一次'}),19000);
      function finish(result){
        if(active?.child!==child)return;
        active=null;
        clearTimeout(timeout);
        sender.removeListener('destroyed',cancel);
        if(child.exitCode===null)child.kill();
        resolve(result);
      }
      active={child,finish};
      sender.once('destroyed',cancel);
      child.on('error',()=>finish({error:fallback}));
      child.stdin.on('error',()=>{});
      child.stdout.setEncoding('utf8');
      child.stdout.on('data',data=>{
        text+=data;
        if(text.length>1500)finish({error:'这句话太长了，请分开说'});
      });
      child.on('close',code=>{
        if(code===0&&text.trim())finish({text:text.trim()});
        else finish({error:code===3?'授权后请重新按住说话':code===0?'没有听清，请再说一次':fallback});
      });
    });
  }
  function stop(){
    if(active&&!active.child.stdin.writableEnded)active.child.stdin.end('stop\n');
  }
  return {start,stop,cancel};
};
