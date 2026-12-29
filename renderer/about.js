// Send only fixed operations to the host. Treat all release notes as text.
const errors={
  NETWORK:'网络连接中断，请联网后重试。',
  SHORT:'下载不完整，请继续下载。',
  SPACE:'空间不足，请腾出空间后重试。',
  STORAGE:'无法写入文件，请检查下载目录和存储权限。',
  MANIFEST:'发行清单或签名校验失败，请重新检查更新。',
  VERIFY:'更新包校验失败，请重新下载。',
  BACKUP:'进度没有备份成功，已停止打开更新包。',
  INSTALL:'系统未能安装更新，请检查安装权限后重试。',
  DENIED:'系统拒绝了安装，请检查权限后再打开更新包。',
  CANCELLED_INSTALL:'没有安装更新，已保留原版本。',
  CHANGED:'版本有变化，请重新检查。',
  MISSING:'版本有变化，请重新检查。',
  PAUSED:'下载已暂停。',
  INTERRUPTED:'下载中断，已保留进度。',
  BUSY:'上一次操作还没结束。'
};
const reasons={
  NO_RANGE:'服务器不支持续传，已从头下载。',
  CHANGED:'文件已变化，已从头下载。',
  FULL:'无法使用差分包，已切换到完整包。'
};
export function setupAbout(host,version) {
  const $=id=>document.getElementById(id);
  const dialog=$('about'), action=$('releaseAction'), status=$('updateText');
  const progress=$('downloadProgress'), notes=$('releaseNotes'), detail=$('updateDetail'), extra=$('transferAction');
  $('version').textContent=$('aboutVersion').textContent=version?'v'+version:'—';
  const show=()=>{if(!dialog.open)dialog.showModal();};
  $('btnAbout').onclick=show;
  host.onOpenUpdate?.(show);
  if(globalThis.location?.hash==='#update')show();
  $('closeAbout').onclick=()=>dialog.close();
  $('aboutWeather').onclick=()=>host.weatherCredit?.('source');
  $('aboutWeatherLicense').onclick=()=>host.weatherCredit?.('license');
  const initial='从 GitHub 获取正式版本信息，下载后验证文件和发行签名。';
  const badge=$('btnAbout'),switcher=$('autoUpdates'),again=$('checkAgain');
  const request=async op=>{
    try{return await host.update?.(op);}catch{return null;}
  };
  let state='check',busy='',serial=0,offer=null,task=null,revision=0;
  const info=text=>{detail.hidden=!text;detail.textContent=text||'';};
  const more=(op,text)=>{
    extra.hidden=!op;
    extra.classList?.toggle('primary',op==='pause');
    action.classList?.toggle('primary',op!=='pause');
    extra.disabled=false;
    extra.textContent=text||'';
    extra.onclick=op?()=>control(op):null;
  };
  const prompt=(op,text)=>{
    state=op;
    busy='';
    action.disabled=false;
    action.textContent={check:'检查更新',download:'下载更新',resume:'继续下载',open:'打开更新包'}[op];
    action.dataset.op=op;
    status.textContent=text;
    progress.hidden=true;
    again.hidden=op==='check'||op==='resume';
    info('');
    more();
  };
  const display=data=>{
    notes.querySelector('div').textContent=data.notes||'';
    notes.hidden=!data.notes;
    prompt('download','发现 v'+data.version+' · 约 '+data.mb+' MB');
  };
  const reset=()=>{
    ++serial;
    task=null;
    prompt(offer?'download':'check','已取消，当前版本未变。');
  };
  const active=op=>{
    busy=op;
    action.dataset.op='busy';
    progress.hidden=!['download','resume'].includes(op);
    again.hidden=true;
    action.disabled=op==='open';
    action.textContent=op==='open'?'请稍候…':progress.hidden?'取消':'取消下载';
    more(progress.hidden?'':'pause','暂停下载');
  };
  const paintTask=value=>{
    task=value;
    if(!value){
      if(busy==='download'||busy==='resume'||state==='resume'||state==='open'&&!busy)reset();
      return;
    }
    if(busy==='open'||busy==='check')return;
    const {phase,code,percent,file,reason,delta}=value;
    if(phase==='ready'){
      ++serial;
      prompt('open',errors[code]||file+' 已验证。打开前将备份存档。');
      return;
    }
    if(phase==='paused'||phase==='error'){
      ++serial;
      const restart=['CHANGED','MISSING','MANIFEST'].includes(code);
      prompt(restart?'check':'resume',errors[code]||errors.NETWORK);
      more('cancel','取消下载');
      progress.hidden=!(percent>0&&percent<100);
      progress.value=percent||0;
      return;
    }
    state='download';
    active('download');
    progress.value=percent||0;
    status.textContent=phase==='checking'?'正在验证发行清单…':phase==='merging'?'正在合成更新包…':
      phase==='verifying'||percent>=100?'正在核对文件…':'正在下载更新 · '+Math.floor(progress.value)+'%';
    info(reasons[reason]||(delta?'正在下载差分包，合成后将验证完整文件。':'关闭此页后会继续下载。'));
  };
  const paint=data=>{
    if(!data||typeof data.auto!=='boolean')return;
    offer=data.available;
    switcher.checked=data.auto;
    badge.classList.toggle('has-release',!!offer||!!data.task);
    badge.setAttribute('aria-label',offer||data.task?'关于 QPet，有新版本':'关于 QPet');
    if(data.task)return paintTask(data.task);
    if(busy||state==='open'||task)return;
    if(offer)display(offer);
    else if(state==='download'){notes.hidden=true;prompt('check',initial);}
  };
  prompt('check',initial);
  if(host.onReleaseNotice){
    host.onReleaseNotice(data=>{++revision;paint(data);});
    request('status').then(data=>{if(!revision)paint(data);});
  }
  switcher.onchange=async()=>{
    switcher.disabled=true;
    try{paint(await request(switcher.checked?'autoOn':'autoOff'));}
    finally{switcher.disabled=false;}
  };
  again.onclick=()=>{if(!busy){state='check';action.onclick();}};
  for(const link of dialog.querySelectorAll('[data-link]'))link.onclick=async()=>{
    const data=await request(link.dataset.link);
    if(!busy&&(!data||data.error))status.textContent=data?.error||'无法打开链接，请检查系统浏览器。';
  };
  const control=async op=>{
    if(op==='cancel'){
      reset();
      await request('cancel');
      return;
    }
    extra.disabled=true;
    const data=await request(op);
    if(data?.task&&data.task.phase==='paused')paintTask(data.task);
    extra.disabled=false;
  };
  // The host owns the transfer and survives closing the dialog, settings or WebView.
  dialog.onclose=()=>{if(busy==='check'){++serial;prompt('check',initial);}};
  host.onUpdate?.(value=>{
    if(value&&typeof value==='object'&&'task' in value){++revision;paintTask(value.task);return;}
    if(!['download','resume'].includes(busy)||!Number.isFinite(value))return;
    progress.value=value;
    status.textContent=value>=100?'正在核对文件…':'正在下载更新 · '+Math.floor(progress.value)+'%';
  });
  action.onclick=async()=>{
    if(busy){if(busy!=='open')return control('cancel');return;}
    const op=state,tick=++serial;
    ++revision;
    if(op==='check'){
      notes.hidden=true;
      notes.open=false;
    }
    if(op!=='resume')progress.value=0;
    active(op);
    info(op==='download'||op==='resume'?'关闭此页后会继续下载。':'');
    status.textContent={check:'正在检查正式版本…',download:'正在验证发行清单…',resume:'正在验证发行清单…',open:'正在核对文件和备份进度…'}[op];
    const data=await request(op);
    if(tick!==serial)return;
    if(data?.task&&op!=='open')return paintTask(data.task);
    if(!data||data.error){
      const hint=op==='check'?'未能检查更新，请检查网络或稍后重试。':op==='open'?errors.INSTALL:errors.NETWORK;
      const code=data?.code;
      if(op==='open'&&data?.downloaded)return prompt('open',errors[code]||hint);
      if(op==='open'&&data?.task){busy='';return paintTask(data.task);}
      task=null;
      return prompt('check',errors[code]||data?.error||hint);
    }
    if(op==='check'){
      if(data.latest)return prompt('check','当前已经是最新版本。');
      notes.querySelector('div').textContent=data.notes||'';
      notes.hidden=!data.notes;
      if(!data.file)return prompt('check','发现 v'+data.version+'。请到发布页查看可用安装包。');
      if(!data.downloaded){offer=data;return display(data);}
    }
    if(data.downloaded)return prompt('open',data.file+' 已验证。打开前将备份存档。');
    if(data.permission)return prompt('open','如需安装，请在系统中允许此来源，再点“打开更新包”。');
    if(data.cancelled)return prompt('open','更新已下载，随时可以继续。');
    if(data.opened)return prompt('open','已打开更新包。请按系统提示操作，安装前关闭旧版。');
    prompt('check','当前版本未变。');
  };
}
