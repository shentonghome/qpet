'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const release=require('./release');
const allowed=new Set(['api.github.com','github.com','release-assets.githubusercontent.com','objects.githubusercontent.com']);
const MB=1024**2;

async function read(fetchResource,url,signal,limit,write){
  // No tokens, cookies or renderer URLs. Only GitHub's asset hosts can
  // receive redirects. Avoid handing an untrusted URL to the system shell.
  for(let i=0;i<4;i++){
    const u=new URL(url);
    if(u.protocol!=='https:'||u.username||u.password||u.port||!allowed.has(u.hostname))break;
    const r=await fetchResource(u.href,{redirect:'manual',signal,credentials:'omit',headers:{
      'User-Agent':'QPet/updates',Accept:u.hostname==='api.github.com'?'application/vnd.github+json':'application/octet-stream'
    }});
    if([301,302,303,307,308].includes(r.status)&&r.headers.get('location')){
      await r.body?.cancel();
      url=new URL(r.headers.get('location'),url);
      continue;
    }
    if(!r.ok||!r.body||Number(r.headers.get('content-length'))>limit){
      await r.body?.cancel();
      throw Error('无法从 GitHub 取得更新');
    }
    let size=0;
    for await(const part of r.body){
      size+=part.length;
      if(size>limit||signal.aborted)throw Error('文件过大或已取消');
      await write(part,size);
    }
    return;
  }
  throw Error('下载地址验证失败');
}
async function bytes(get,url,signal,max){
  const chunks=[];
  await read(get,url,signal,max,b=>chunks.push(b));
  return Buffer.concat(chunks);
}
async function checkFile(filename,file,signal){
  const stat=await fs.promises.lstat(filename);
  if(!stat.isFile()||stat.size!==file.size)return false;
  const hash=createHash('sha256');
  for await(const data of fs.createReadStream(filename,{signal}))hash.update(data);
  return hash.digest('hex')===file.digest;
}
class Updates {
  constructor({version,platform,arch,installed,downloads,key,request=fetch,progress=()=>{}}){
    this.version=version;
    this.suffix=release.assetFor(platform,arch,installed);
    this.downloads=downloads;
    this.request=request;
    this.progress=progress;
    this.key=key;
  }
  cancel(){this.operation?.abort();}
  async start(op){
    if(this.operation)return {error:'上一次操作还没结束。'};
    const controller=this.operation=new AbortController();
    const timer=setTimeout(()=>controller.abort(),op==='download'?10*60*1000:25000);
    const {signal}=controller;
    try{
      if(op==='check'){
        this.info=this.path=null;
        const raw=await bytes(this.request,release.endpoint,signal,MB);
        this.info=release.describe(JSON.parse(raw),this.version,this.suffix);
      }
      const info=this.info;
      if(!info)throw Error();
      if(op==='download'){
        if(!info.file||info.latest)throw Error();
        const get=async a=>release.validAsset(a,await bytes(this.request,a.url,signal,a.size));
        const sums=await get(info.sums);
        const signature=await get(info.signature);
        release.trusted(this.key||release.publicKey(),info,sums,signature);
        const file=info.file;
        const dir=await fs.promises.mkdtemp(path.join(this.downloads,'QPet-'));
        const target=path.join(dir,file.name);
        const temp=target+'.part';
        const hash=createHash('sha256');
        let count=0,percent=-1;
        try{
          const handle=await fs.promises.open(temp,'wx',0o600);
          try{
            await read(this.request,file.url,signal,file.size,async(data,size)=>{
              await handle.writeFile(data);
              hash.update(data);
              count=size;
              const done=Math.floor(100*count/file.size);
              if(done!==percent)this.progress(percent=done);
            });
            await handle.sync();
          }finally{await handle.close();}
          if(signal.aborted||count!==file.size||hash.digest('hex')!==file.digest)throw Error();
          await fs.promises.rename(temp,target);
          this.path=target;
        }catch(error){
          await fs.promises.unlink(temp).catch(()=>{});
          await fs.promises.rmdir(dir).catch(()=>{});
          throw error;
        }
      }
      if(op==='verify'){
        if(!this.path||!await checkFile(this.path,info.file,signal)){
          this.path=null;
          return {error:'文件发生变化，请重新下载。'};
        }
      }
      return {version:info.version,latest:info.latest,notes:info.notes,
        file:info.file?.name,mb:info.file?Math.ceil(info.file.size/MB):0,downloaded:!!this.path};
    }catch{
      return {error:signal.aborted?'操作已取消或超时。':op==='check'?
        '未能获取正式版信息，请检查网络或稍后再试。':'下载或签名校验失败，已保留当前版本。'};
    }finally{
      clearTimeout(timer);
      this.operation=null;
    }
  }
}

function installUpdater({app,shell,ipcMain,dialog,panel,backup,locked,version,record,save,translate=s=>s}){
  // A portable ZIP is not an NSIS installation even when both run on Windows.
  const installed=app.isPackaged&&process.platform==='win32'&&
    fs.existsSync(path.join(path.dirname(process.execPath),'Uninstall QPet.exe'));
  const channel=new Updates({version,platform:process.platform,arch:process.arch,
    installed,downloads:app.getPath('downloads'),
    progress:n=>panel()?.webContents.send('qpet:update-progress',n)});
  const links={home:release.origin,contributors:release.origin+'/graphs/contributors',
    releases:release.origin+'/releases/latest',license:release.origin+'/blob/main/LICENSE'};
  const discovery=new Updates({version,platform:process.platform,arch:process.arch,installed});
  const {ReleaseNotice}=require('../shared/releaseNotice');
  const watcher=new ReleaseNotice({
    version,identity:[version,channel.suffix].join('/'),record,save,
    probe:async automatic=>{
      const result=await discovery.start('check');
      if(!result?.error&&!channel.operation&&!channel.path){
        channel.info=discovery.info;
      }
      return result;
    },
    notify:data=>{const page=panel();if(page&&!page.isDestroyed())page.webContents.send('qpet:update-notice',data);}
  });
  let choosing=false;
  channel.tick=()=>{if(!locked()&&!choosing&&!channel.operation)return watcher.tick();};
  ipcMain.handle('qpet:update',async(e,op)=>{
    const valid=()=>e.sender===panel()?.webContents&&!e.sender.isDestroyed()&&
      e.senderFrame===e.sender.mainFrame&&panel()?.isVisible()&&!locked();
    if(e.sender!==panel()?.webContents||e.senderFrame!==e.sender.mainFrame||locked())return null;
    if(op==='status')return watcher.status();
    if(!valid()||typeof op!=='string')return null;
    if(op==='autoOn'||op==='autoOff')return watcher.setAuto(op==='autoOn');
    if(op==='cancel'){channel.cancel();return;}
    if(Object.hasOwn(links,op)){
      try{await shell.openExternal(links[op]);return {};}
      catch{return {error:'请使用浏览器访问 '+release.origin};}
    }
    if(choosing||channel.operation)return {error:'上一次操作还没结束。'};
    if(op==='check')return watcher.check();
    if(op==='download'){
      const offer=watcher.available;
      if(!offer)return null;
      if(channel.info?.version!==offer.version||!channel.info.file){
        const fresh=await discovery.start('check');
        if(!valid()||fresh?.error)return null;
        watcher.record(fresh);
        if(offer.version!==fresh.version||offer.file!==fresh.file||channel.operation)return {error:'版本有变化，请重新检查。'};
        channel.info=discovery.info;channel.path=null;
      }
      return channel.start(op);
    }
    if(op!=='open'||!channel.path)return null;
    const isSetup=channel.suffix==='win-x64-setup.exe';
    const isDisk=channel.suffix.endsWith('.dmg');
    choosing=true;
    try{
      const message=isSetup?'保存进度并打开 Windows 安装程序？':isDisk?'保存进度并打开磁盘映像？':'保存进度并显示已验证的更新包？';
      const detail=isSetup?'确认后将退出 QPet，安装过程由你确认。':isDisk?
        '打开后退出 QPet，将新版拖到应用程序文件夹。':'请先退出当前版本，再用下载的新包替换。';
      const decision=await dialog.showMessageBox(panel(),{type:'question',buttons:[translate('继续'),translate('取消')],
        defaultId:1,cancelId:1,message:translate(message),detail:channel.info.file.name+'\n'+translate(detail)});
      if(decision.response!==0||!valid())return {cancelled:true};
      const verified=await channel.start('verify');
      if(verified.error||!valid())return verified;
      if(!backup())return {error:'进度没有备份成功，已停止打开更新包。'};
      if(isSetup||isDisk){
        const error=await shell.openPath(channel.path);
        if(error)return {error:'无法打开安装包，可在下载目录中找到已验证的文件。'};
        if(isSetup)app.quit();
      }else shell.showItemInFolder(channel.path);
      return {opened:true};
    }catch{return {error:'打开更新包失败，当前版本不变。'};}
    finally{choosing=false;}
  });
  return channel;
}
module.exports={Updates,installUpdater};
