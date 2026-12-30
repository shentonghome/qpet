'use strict';
// Offline release signing on the maintainer's Windows account. No private
// files are sent to the build service. Only the public PEM is bundled.
const {execFileSync}=require('node:child_process');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {manifest,publicKey}=require('../main/release');
if(process.platform!=='win32')throw Error('Requires Windows user protection');
const dir=path.join(process.env.LOCALAPPDATA,'QPet','signing');
const file=path.join(dir,'qpet-updates.dpapi');
const pem=path.join(__dirname,'..','assets','release-public.pem');
function protect(data,mode){
  const code=[
    "$ErrorActionPreference='Stop'",
    'Add-Type -AssemblyName System.Security',
    '$stream=[IO.MemoryStream]::new()',
    '[Console]::OpenStandardInput().CopyTo($stream)',
    '$bytes=[System.Security.Cryptography.ProtectedData]::'+mode+'($stream.ToArray(),$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser)',
    '[Console]::OpenStandardOutput().Write($bytes,0,$bytes.Length)'
  ].join('; ');
  return execFileSync(path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),
    ['-NoProfile','-NonInteractive','-Command',code],{input:data,windowsHide:true});
}
const [op,version,checksums]=process.argv.slice(2);
if(op==='init'){
  if(fs.existsSync(file)||fs.existsSync(pem))throw Error('Existing key. Keep the original.');
  const keys=crypto.generateKeyPairSync('rsa',{modulusLength:3072});
  const data=keys.privateKey.export({type:'pkcs8',format:'der'});
  const sealed=protect(data,'Protect');
  data.fill(0);
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(file,sealed,{flag:'wx',mode:0o600});
  fs.writeFileSync(pem,keys.publicKey.export({type:'spki',format:'pem'}),{flag:'wx'});
}
if(!['init','check','sign','mirror'].includes(op))throw Error('Use init once, check, sign <version> <SHA256SUMS.txt> or mirror <version> <verified release folder>');
const mirror=op==='mirror'?require('./mirror-manifest.cjs').prepare(version,checksums):null;
const input=mirror?mirror.input:op==='sign'?manifest(version,fs.readFileSync(checksums)).payload:crypto.randomBytes(32);
const raw=protect(fs.readFileSync(file),'Unprotect');
const key=crypto.createPrivateKey({key:raw,format:'der',type:'pkcs8'});
raw.fill(0);
const signature=crypto.sign('sha256',input,key);
if(!crypto.verify('sha256',input,publicKey(),signature))throw Error('Public key mismatch');
if(mirror)require('./mirror-manifest.cjs').save(checksums,mirror.body,signature);
if(op==='sign')fs.writeFileSync(checksums+'.sig',signature,{flag:'wx'});
console.log('Verified release key',crypto.createHash('sha256').update(crypto.createPublicKey(key).export({type:'spki',format:'der'})).digest('hex'));
