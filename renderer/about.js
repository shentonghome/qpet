// This dialog sends fixed verbs to the host. Release notes are untrusted plain text.
export function setupAbout(host,version) {
  const $=id=>document.getElementById(id);
  const dialog=$('about'), action=$('releaseAction'), status=$('updateText');
  const progress=$('downloadProgress'), notes=$('releaseNotes');
  $('version').textContent=$('aboutVersion').textContent=version?'v'+version:'—';
  $('btnAbout').onclick=()=>dialog.showModal();
  $('closeAbout').onclick=()=>dialog.close();
  $('aboutWeather').onclick=()=>host.weatherCredit?.('source');
  $('aboutWeatherLicense').onclick=()=>host.weatherCredit?.('license');
  const initial='从 GitHub 获取正式版本信息，下载后验证文件和发行签名。';
  const badge=$('btnAbout'),switcher=$('autoUpdates'),again=$('checkAgain');
  const request=async op=>{
    try { return await host.update?.(op); } catch { return null; }
  };
  let state='check', busy='', serial=0;
  const prompt=(op,text)=>{
    state=op;
    busy='';
    action.disabled=false;
    action.textContent={check:'检查更新',download:'下载更新',open:'打开更新包'}[op];
    action.dataset.op=op;
    status.textContent=text;
    progress.hidden=true;
    again.hidden=op==='check';
  };
  const display=data=>{
    notes.querySelector('div').textContent=data.notes||'';
    notes.hidden=!data.notes;
    prompt('download','发现 v'+data.version+' · 约 '+data.mb+' MB');
  };
  const paint=data=>{
    if(!data||typeof data.auto!=='boolean')return;
    const offer=data.available;
    switcher.checked=data.auto;
    badge.classList.toggle('has-release',!!offer);
    badge.setAttribute('aria-label',offer?'关于 QPet，有新版本':'关于 QPet');
    if(busy||state==='open')return;
    if(offer)display(offer);
    else if(state==='download'){notes.hidden=true;prompt('check',initial);}
  };
  prompt('check',initial);
  if(host.onReleaseNotice){
    let changed=false;
    host.onReleaseNotice(data=>{changed=true;paint(data);});
    request('status').then(data=>{if(!changed)paint(data);});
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
  const cancel=()=>{
    if(!busy||busy==='open')return;
    ++serial;
    void request('cancel');
    prompt(state,'已取消，当前版本未变。');
  };
  dialog.onclose=cancel;
  host.onUpdate?.(pct=>{
    if(busy!=='download'||!Number.isFinite(pct))return;
    progress.value=pct;
    status.textContent=pct>=100?'正在核对文件…':'正在下载更新 · '+Math.floor(progress.value)+'%';
  });
  action.onclick=async()=>{
    if(busy)return cancel();
    const op=busy=state, tick=++serial;
    action.dataset.op='busy';
    if(op==='check'){
      notes.hidden=true;
      notes.open=false;
    }
    progress.value=0;
    progress.hidden=op!=='download';
    again.hidden=true;
    action.disabled=op==='open';
    action.textContent=op==='open'?'请稍候…':'取消';
    status.textContent={check:'正在检查正式版本…',download:'正在验证发行清单…',open:'正在核对文件和备份进度…'}[op];
    const data=await request(op);
    if(tick!==serial)return;
    if(!data||data.error){
      const hint=op==='check'?'未能检查更新，请检查网络或稍后重试。':'未能验证更新包或备份进度，已保留当前版本。';
      return prompt('check',data?.error||hint);
    }
    if(op==='check'){
      if(data.latest)return prompt('check','当前已经是最新版本。');
      notes.querySelector('div').textContent=data.notes||'';
      notes.hidden=!data.notes;
      if(!data.file)return prompt('check','发现 v'+data.version+'。请到发布页查看可用安装包。');
      if(!data.downloaded)return display(data);
    }
    if(data.downloaded)return prompt('open',data.file+' 已验证。打开前将备份存档。');
    if(data.permission)return prompt('open','如需安装，请在系统中允许此来源，再点“打开更新包”。');
    if(data.cancelled)return prompt('open','更新已下载，随时可以继续。');
    if(data.opened)return prompt('open','已打开更新包。请按系统提示操作，安装前关闭旧版。');
    prompt('check','当前版本未变。');
  };
}
