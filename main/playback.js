'use strict';

const {spawn,execFile}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');

function exclusions(app) {
  // Electron can restart its audio service. Obtain the current list for
  // every probe, not just when the main window was created.
  const pids=app.getAppMetrics().map(p=>p.pid);
  if(!pids.length || pids.length>250 || !pids.every(pid=>Number.isSafeInteger(pid)&&pid>0))return '';
  return [...new Set([process.pid,...pids])].join(',');
}

function observePlayback(app,enabled,notify) {
  let child,timeout,retry=0,closed=false,waiting=false,buffer='';
  const linux=process.platform==='linux';
  const exe=path.join(app.isPackaged ? process.resourcesPath : path.join(__dirname,'..','build'),
    'native',process.platform==='darwin'?'QPetCaret':'QPetCaret.exe');
  function stop(failed=false) {
    clearTimeout(timeout);
    buffer='';
    waiting=false;
    const c=child;
    child=null;
    if(c)c.kill();
    if(failed)retry=Date.now()+120000;
  }
  function deliver(on) {
    if(!closed && enabled())notify(on);
  }
  function probe(){
    if(closed)return;
    if(!enabled()) { if(child)stop(); return; }
    if(waiting || Date.now()<retry)return;
    if(linux) {
      // Ask MPRIS only for the playback status. playerctl is optional.
      const c=execFile('playerctl',['--all-players','--ignore-player=qpet,QPet,electron,Electron','status'],
        {timeout:1700,maxBuffer:4096},(error,out)=>{
          if(child!==c)return;
          child=null;
          waiting=false;
          if(error?.code==='ENOENT')retry=Date.now()+600000;
          deliver(!error && /^Playing\s*$/mi.test(out));
        });
      child=c;
      waiting=true;
      return;
    }
    try {
      const ids=exclusions(app);
      if(!ids)return;
      if(!child) {
        if(!fs.existsSync(exe)){retry=Date.now()+120000;return;}
        const c=spawn(exe,['--playback'],{windowsHide:true,stdio:['pipe','pipe','ignore']});
        child=c;
        const failed=()=>{if(child===c)stop(true);};
        c.once('error',failed);
        c.once('exit',failed);
        c.stdin.on('error',failed);
        c.stdout.on('error',failed);
        c.stdout.on('data',chunk=>{
          if(child!==c)return;
          buffer+=chunk;
          if(buffer.length>16)return failed();
          if(!buffer.includes('\n'))return;
          const bit=buffer.trim();
          if(!waiting || !/^[01]$/.test(bit))return failed();
          clearTimeout(timeout);
          waiting=false;
          buffer='';
          deliver(bit==='1');
        });
      }
      waiting=true;
      timeout=setTimeout(()=>stop(true),2400);
      child.stdin.write(ids+'\n');
    } catch { stop(true); }
  }
  const timer=setInterval(probe,4000);
  timer.unref();
  return ()=>{closed=true;clearInterval(timer);stop();};
}
module.exports={observePlayback,exclusions};
