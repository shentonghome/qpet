'use strict';
const fs=require('node:fs');
const path=require('node:path');
const release=require('./release');
const {hashFile,applyDelta}=require('./updateDelta');
const {bytes,transfer,regular,enough,codeOf,fault,leg,routed}=require('./updateTransfer');
const MB=1024**2;
const clean=file=>fs.promises.unlink(file).catch(e=>{if(e.code!=='ENOENT')throw e;});
const tag=/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
class Updates {
  constructor({version,platform,arch,installed,downloads,cache,key,request=fetch,progress=()=>{},changed=()=>{},source}){
    this.version=version;
    this.suffix=release.assetFor(platform,arch,installed);
    this.downloads=downloads;
    this.request=request;
    this.progress=progress;
    this.changed=changed;
    this.key=key;
    this.source=source;
    this.cache=cache;
    this.task=null;
    this.path=null;
    if(cache&&this.suffix){
      this.partial=path.join(cache,'package.part');
      this.patch=path.join(cache,'delta.part');
      this.merged=path.join(cache,'merge.part');
      this.note=path.join(cache,'transfer.json');
      this.restore();
    }
  }
  package(v){return 'QPet-'+v+'-'+this.suffix;}
  restore(){
    try{
      const stat=fs.lstatSync(this.note);
      if(!stat.isFile()||stat.size>48000)return;
      const record=JSON.parse(fs.readFileSync(this.note,'utf8'));
      if(record.suffix!==this.suffix||!tag.test(record.version))return;
      if(record.version===this.version&&record.phase==='ready'){
        this.source=this.source||this.pathFor(record);
        this.baseFolder=record.folder;
        return;
      }
      if(!release.newer(record.version,this.version))return;
      if(!Number.isSafeInteger(record.size)||record.size<1||record.size>512*MB||!/^[a-f0-9]{64}$/.test(record.digest))return;
      this.memo=record;
      // A new transfer replaces the old receipt. Keep the previous package
      // location so that a cold restart can still finish a partial delta.
      if(record.baseVersion===this.version&&typeof record.baseFolder==='string'){
        this.baseFolder=record.baseFolder;
        try{this.source=this.source||this.pathFor({folder:record.baseFolder,version:this.version});}
        catch{/* The user may have moved the old installer. */}
      }
      const file={name:this.package(record.version),size:record.size,digest:record.digest};
      const seed={version:record.version,file:file.name,percent:Math.max(0,Math.min(100,Number(record.percent)||0))};
      this.task={...seed,phase:'paused',code:record.phase==='paused'?'PAUSED':'INTERRUPTED'};
      if(record.phase!=='ready'){
        const size=record.delta?record.deltaSize:record.size;
        const partial=fs.lstatSync(record.delta?this.patch:this.partial);
        this.task.percent=partial.isFile()&&Number.isSafeInteger(size)&&size>0&&partial.size<=size?
          Math.floor(partial.size*100/size):0;
        return;
      }
      const installer=this.pathFor(record);
      if(!installer)return;
      const info={version:record.version,file,latest:false};
      release.trusted(this.key||release.publicKey(),info,Buffer.from(record.sums,'base64'),Buffer.from(record.sig,'base64'));
      const actual=fs.lstatSync(installer);
      if(!actual.isFile()||actual.size!==file.size)return;
      // Verification occurs again, from disk, immediately before opening.
      this.info=info;
      this.path=installer;
      this.task={...seed,phase:'ready',percent:100};
    }catch{/* Re-fetch official metadata before any resumed transfer. */}
  }
  pathFor(record){
    if(!/^QPet-[A-Za-z0-9]{6}$/.test(record.folder))return null;
    const dir=path.join(this.downloads,record.folder);
    if(!fs.lstatSync(dir).isDirectory())return null;
    return path.join(dir,this.package(record.version));
  }
  remember(){
    if(!this.note||!this.memo)return;
    Object.assign(this.memo,{phase:this.task?.phase,percent:this.task?.percent});
    const temp=this.note+'.tmp';
    try{fs.unlinkSync(temp);}catch(e){if(e.code!=='ENOENT')throw e;}
    fs.writeFileSync(temp,JSON.stringify(this.memo),{flag:'wx',mode:0o600});
    fs.renameSync(temp,this.note);
  }
  report(phase,code='',percent=this.task?.percent||0){
    const info=this.info;
    this.task={phase,code,percent,version:info?.version||this.memo?.version,
      file:info?.file?.name||this.task?.file,delta:!!this.memo?.delta,
      reason:this.reason||''};
    try{this.changed(this.task);}catch{/* Window may have closed. */}
    if(phase==='downloading')this.progress(percent);
  }
  async discard(){
    this.task=null;
    this.memo=null;
    this.reason='';
    this.path=null;
    if(this.note)await Promise.all([this.partial,this.patch,this.merged,this.note].map(clean));
    this.changed(null);
  }
  cancel(){
    if(this.operation){this.stop='CANCEL';this.operation.abort();}
    else if(this.task?.phase!=='ready')return this.discard();
  }
  pause(){if(this.operation){this.stop='PAUSED';this.operation.abort();}}
  async readInfo(signal){
    const discover=(endpoint,limit,timeout,parse)=>leg(signal,timeout,async attempt=>{
      const raw=await bytes(this.request,endpoint,attempt,limit);
      try{return parse(raw);}catch{throw fault('MANIFEST');}
    });
    // Read both indexes concurrently. A missing, stale or invalid mirror
    // must not disable the original GitHub path.
    const [github,mirror]=await Promise.allSettled([
      discover(release.endpoint,MB,10500,raw=>release.describe(JSON.parse(raw),this.version,this.suffix)),
      discover(release.mirrorEndpoint,131072,5000,
        raw=>release.mirrorIndex(this.key||release.publicKey(),raw,this.version,this.suffix))
    ]);
    signal.throwIfAborted();
    const info=release.routes(github.value,mirror.value);
    if(!info)throw github.reason;
    return info;
  }
  async signed(info,signal){
    const get=a=>routed(a,signal,async(url,attempt)=>{
      const raw=await bytes(this.request,url,attempt,a.size);
      if(raw.length!==a.size)throw fault('SHORT');
      try{return release.validAsset(a,raw);}catch{throw fault('MANIFEST');}
    });
    const sums=await get(info.sums);
    const sig=await get(info.signature);
    try{release.trusted(this.key||release.publicKey(),info,sums,sig);}catch{throw fault('MANIFEST');}
    return {sums:sums.toString('base64'),sig:sig.toString('base64')};
  }
  async base(){
    const name=this.package(this.version);
    for(const file of [this.source,path.join(this.downloads,name)]){
      if(!file)continue;
      try{if((await regular(file))?.size>0)return file;}catch{/* Use the complete package. */}
    }
  }
  async download(info,signal,refresh){
    if(!info.file||info.latest)throw fault('CHANGED');
    const {file}=info;
    const signature=await this.signed(info,signal);
    signal.throwIfAborted();
    let temporary;
    try{
      if(this.cache){
        await fs.promises.mkdir(this.cache,{recursive:true,mode:0o700});
        if(!(await fs.promises.lstat(this.cache)).isDirectory())throw fault('STORAGE');
      }else{
        temporary=await fs.promises.mkdtemp(path.join(this.downloads,'QPet-'));
        this.partial=path.join(temporary,'package.part');
        this.patch=path.join(temporary,'delta.part');
        this.merged=path.join(temporary,'merge.part');
      }
      const previous=this.memo;
      const same=previous&&previous.version===info.version&&previous.size===file.size&&previous.digest===file.digest;
      const base=info.delta&&(!same||previous.delta)&&await this.base();
      let delta=base?info.delta:null;
      if(!same||previous.delta!==(delta?.digest||'')||previous.deltaSize!==(delta?.size||0)){
        if(previous)this.reason='CHANGED';
        await Promise.all([this.partial,this.patch].map(clean));
      }
      await clean(this.merged);
      this.memo={...signature,version:info.version,suffix:this.suffix,size:file.size,digest:file.digest,
        delta:delta?.digest||'',deltaSize:delta?.size||0,baseVersion:this.version,baseFolder:this.baseFolder};
      this.remember();
      const receive=(asset,filename)=>transfer({request:this.request,asset,filename,signal,refresh,
        progress:p=>this.report('downloading','',p),
        restart:why=>{this.reason=why;this.report('downloading','',0);}});
      if(delta){
        try{
          await enough(this.cache||temporary,file.size+Math.max(0,delta.size-((await regular(this.patch))?.size||0)));
          await receive(delta,this.patch);
          this.report('merging','',100);
          refresh();
          await applyDelta(base,this.patch,this.merged,file,signal);
          await fs.promises.rename(this.merged,this.partial);
          await clean(this.patch);
        }catch(error){
          await clean(this.merged);
          if(signal.aborted||this.task?.phase!=='merging'&&['NETWORK','SHORT'].includes(codeOf(error)))throw error;
          await clean(this.patch);
          this.reason='FULL';
          this.memo.delta='';
          this.memo.deltaSize=0;
          this.remember();
          delta=null;
        }
      }
      if(!delta)await receive(file,this.partial);
      this.report('verifying','',100);
      signal.throwIfAborted();
      const dir=temporary||await fs.promises.mkdtemp(path.join(this.downloads,'QPet-'));
      const target=path.join(dir,file.name);
      try{
        try{await fs.promises.rename(this.partial,target);}
        catch(e){
          if(e.code!=='EXDEV')throw e;
          await fs.promises.copyFile(this.partial,target,fs.constants.COPYFILE_EXCL);
          if(await hashFile(target,signal)!==file.digest)throw fault('VERIFY');
          await clean(this.partial);
        }
        this.path=target;
        this.memo.folder=path.basename(dir);
        this.report('ready','',100);
        this.remember();
      }catch(error){
        await clean(target).catch(()=>{});
        await fs.promises.rmdir(dir).catch(()=>{});
        this.path=null;
        throw error;
      }
    }finally{
      if(temporary&&!this.path){
        await Promise.all([this.partial,this.patch,this.merged].map(p=>clean(p).catch(()=>{})));
        await fs.promises.rmdir(temporary).catch(()=>{});
      }
    }
  }
  async start(op,expected){
    if(this.operation)return {error:'BUSY',code:'BUSY'};
    const controller=this.operation=new AbortController();
    this.stop='';
    let timer;
    const refresh=()=>{
      clearTimeout(timer);
      timer=setTimeout(()=>{this.stop='NETWORK';controller.abort();},op==='check'?25000:120000);
    };
    refresh();
    const {signal}=controller;
    try{
      if(op==='check'){
        this.info=this.path=null;
        this.info=await this.readInfo(signal);
      }
      if(op==='download'||op==='resume'){
        this.reason='';
        this.report('checking','',op==='resume'?this.task?.percent||0:0);
        if(expected||op==='resume'){
          const fresh=await this.readInfo(signal);
          if(!fresh.file||fresh.latest||expected&&(expected.version!==fresh.version||expected.file!==fresh.file.name)||
             !expected&&this.memo&&fresh.version!==this.memo.version){
            this.info=fresh;
            throw fault('CHANGED');
          }
          this.info=fresh;
        }
        if(!this.info)throw fault('CHANGED');
        await this.download(this.info,signal,refresh);
      }
      const info=this.info;
      if(!info)throw fault('CHANGED');
      if(op==='verify'){
        if(!this.path||(await regular(this.path))?.size!==info.file.size||
            await hashFile(this.path,signal)!==info.file.digest){
          this.path=null;
          throw fault('VERIFY');
        }
      }
      return {version:info.version,latest:info.latest,notes:info.notes,
        file:info.file?.name,mb:info.file?Math.ceil(info.file.size/MB):0,downloaded:!!this.path};
    }catch(error){
      const code=this.stop||codeOf(error);
      if(op!=='check'){
        if(code==='CANCEL'){
          await this.discard().catch(()=>{});
          return {cancelled:true,error:code,code};
        }
        if(code==='VERIFY'||code==='MANIFEST'){
          if(this.partial)await clean(this.partial).catch(()=>{});
          if(this.patch)await clean(this.patch).catch(()=>{});
        }
        this.report(code==='PAUSED'?'paused':'error',code,code==='VERIFY'?0:this.task?.percent);
        try{this.remember();}catch{/* The original storage error is more useful. */}
      }
      if(code!=='PAUSED')console.warn('[QPet update]',op,this.info?.version||this.version,code);
      return {error:code,code,task:this.task};
    }finally{
      clearTimeout(timer);
      this.operation=null;
    }
  }
}

function installUpdater({app,shell,ipcMain,dialog,panel,backup,locked,version,record,save,translate=s=>s,refresh=()=>{}}){
  const installed=app.isPackaged&&process.platform==='win32'&&
    fs.existsSync(path.join(path.dirname(process.execPath),'Uninstall QPet.exe'));
  const options={version,platform:process.platform,arch:process.arch,installed};
  const send=(name,value)=>{
    const page=panel();
    if(page&&!page.isDestroyed()&&!page.webContents.isDestroyed())page.webContents.send(name,value);
  };
  const channel=new Updates({...options,downloads:app.getPath('downloads'),
    cache:path.join(app.getPath('userData'),'release-download',release.assetFor(options.platform,options.arch,installed)||'other'),
    source:app.isPackaged&&options.platform==='linux'?process.env.APPIMAGE:undefined,
    changed:task=>{send('qpet:update-progress',{task});refresh(task);}});
  const links={home:release.origin,contributors:release.origin+'/graphs/contributors',
    releases:release.origin+'/releases/latest',license:release.origin+'/blob/main/LICENSE'};
  const discovery=new Updates(options);
  const {ReleaseNotice}=require('../shared/releaseNotice');
  const watcher=new ReleaseNotice({
    version,identity:[version,channel.suffix].join('/'),record,save,
    probe:()=>discovery.start('check'),
    notify:data=>send('qpet:update-notice',{...data,task:channel.task})
  });
  let choosing=false;
  channel.tick=()=>{if(!locked()&&!choosing&&!channel.operation&&!channel.task)return watcher.tick();};
  channel.command=async op=>{
    if(locked()||choosing)return null;
    if(op==='pause'){channel.pause();return {task:channel.task};}
    if(op==='cancel'){await channel.cancel();return {cancelled:true};}
    if(op==='resume'&&channel.task&&['paused','error'].includes(channel.task.phase))
      return channel.start('resume');
    if(op==='download'&&watcher.available&&!channel.task)return channel.start(op,watcher.available);
    return {error:'BUSY',code:'BUSY'};
  };
  ipcMain.handle('qpet:update',async(e,op)=>{
    const valid=()=>e.sender===panel()?.webContents&&!e.sender.isDestroyed()&&
      e.senderFrame===e.sender.mainFrame&&panel()?.isVisible()&&!locked();
    if(e.sender!==panel()?.webContents||e.senderFrame!==e.sender.mainFrame||locked())return null;
    if(op==='status')return {...watcher.status(),task:channel.task};
    if(!valid()||typeof op!=='string')return null;
    if(op==='autoOn'||op==='autoOff')return watcher.setAuto(op==='autoOn');
    if(['pause','resume','download','cancel'].includes(op))return channel.command(op);
    if(Object.hasOwn(links,op)){
      try{await shell.openExternal(links[op]);return {};}
      catch{return {error:'请使用浏览器访问 '+release.origin};}
    }
    if(choosing||channel.operation)return {error:'BUSY',code:'BUSY'};
    if(op==='check'){
      const fresh=await watcher.check();
      if(channel.path&&channel.info?.version===fresh?.version&&channel.info.file?.digest===discovery.info?.file?.digest)
        return {...fresh,downloaded:true};
      if(!fresh?.error&&fresh?.version&&channel.task)await channel.discard();
      return fresh;
    }
    if(op!=='open'||!channel.path)return null;
    const isSetup=channel.suffix==='win-x64-setup.exe';
    const isDisk=channel.suffix.endsWith('.dmg');
    choosing=true;
    const failure=code=>{
      console.warn('[QPet update] open',channel.info.version,code);
      return {error:code,code,downloaded:true};
    };
    try{
      const message=isSetup?'保存进度并打开 Windows 安装程序？':isDisk?'保存进度并打开磁盘映像？':'保存进度并显示已验证的更新包？';
      const detail=isSetup?'确认后将退出 QPet，安装过程由你确认。':isDisk?
        '打开后退出 QPet，将新版拖到应用程序文件夹。':'请先退出当前版本，再用下载的新包替换。';
      const decision=await dialog.showMessageBox(panel(),{type:'question',buttons:[translate('继续'),translate('取消')],
        defaultId:1,cancelId:1,message:translate(message),detail:channel.info.file.name+'\n'+translate(detail)});
      if(decision.response!==0||!valid())return {cancelled:true};
      const verified=await channel.start('verify');
      if(verified.error||!valid())return verified;
      try{if(!backup())return failure('BACKUP');}catch{return failure('BACKUP');}
      if(isSetup||isDisk){
        const error=await shell.openPath(channel.path);
        if(error)return failure('INSTALL');
        if(isSetup)app.quit();
      }else shell.showItemInFolder(channel.path);
      return {opened:true};
    }catch{return failure('INSTALL');}
    finally{choosing=false;}
  });
  return channel;
}
module.exports={Updates,installUpdater};
