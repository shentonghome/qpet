'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {Updates}=require('../main/updates');
const {newer,assetFor,describe,origin,endpoint,manifest,publicKey}=require('../main/release');

const version='0.5.0';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'qpet-test-update-'));
const {publicKey:key,privateKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const checksums='SHA256SUMS.txt';
const signature=checksums+'.sig';
const base=origin+'/releases/download/v'+version+'/';
const ids=[['android','arm64'],['linux','x64'],['darwin','arm64'],['darwin','x64'],
  ['win32','x64',true],['win32','x64',false]];
const files=new Map(ids.map(a=>['QPet-'+version+'-'+assetFor(...a),crypto.randomBytes(4021)]));
const text=Buffer.from([...files].map(([name,data])=>hash(data)+'  '+name+'\n').join(''));
files.set(checksums,text);
files.set(signature,crypto.sign('sha256',manifest(version,text).payload,privateKey));
const data={draft:false,prerelease:false,tag_name:'v'+version,body:'<img src=x onerror=alert(1)>',
  assets:[...files].map(([name,b])=>({name,digest:'sha256:'+hash(b),size:b.length,state:'uploaded',browser_download_url:base+name}))};
const expected='QPet-0.5.0-win-x64-setup.exe';
assert.equal(assetFor('linux','arm64'),null);
assert.equal(assetFor('win32','x64',true),'win-x64-setup.exe');
assert.equal(newer('1.10.0','1.9.8'),true);
assert.equal(newer('1.1.0','2.0.0'),false);
assert.throws(()=>newer('1.2.0-beta','1.1.0'));
assert.throws(()=>newer('../bad','1.1.0'));
assert.throws(()=>manifest('0.6.0',text));
assert.throws(()=>manifest('0.5.0',Buffer.concat([text,text])));
assert.throws(()=>describe({...data,draft:true},'0.4.0','win-x64.zip'));
assert.equal(describe(data,'0.5.0','win-x64.zip').latest,true);
assert.throws(()=>describe({...data,assets:data.assets.map(a=>({...a,browser_download_url:'https://example.org'}))},'0.4.0','win-x64.zip'));
assert.ok(crypto.createPublicKey(publicKey()).asymmetricKeyDetails.modulusLength>=3072);
let mode='ok';
async function request(url,opts){
  assert.equal(opts.redirect,'manual');
  if(url===endpoint)return Response.json(data);
  assert.ok(url.startsWith(base));
  const id=url.slice(base.length);
  if(mode==='redirect')return Response.redirect('https://github.com.unrelated.invalid/download');
  if(mode==='cancel'){
    return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('canceled'))));
  }
  const bytes=Buffer.from(files.get(id));
  if(mode===id)bytes[7]^=1;
  return new Response(bytes);
}
async function test(){
  const progress=[];
  const updates=new Updates({version:'0.4.1',platform:'win32',arch:'x64',installed:true,
    request,key,downloads:root,progress:v=>progress.push(v)});
  const fresh=await updates.start('check');
  assert.equal(fresh.file,expected);
  for(mode of [signature,checksums,expected,'redirect']){
    assert.ok((await updates.start('download')).error);
    assert.equal(updates.path,null);
    assert.deepEqual(fs.readdirSync(root),[]);
  }
  mode='cancel';
  const op=updates.start('download');
  assert.ok((await updates.start('check')).error);
  updates.cancel();
  assert.ok((await op).error);
  // Even an attacker who replaces GitHub's signature digest cannot pass
  // the pinned public-key check.
  mode='ok';
  const wrong=Buffer.from(files.get(signature));
  wrong[0]^=1;
  updates.info.signature.digest=hash(wrong);
  const saved=files.get(signature);
  files.set(signature,wrong);
  assert.ok((await updates.start('download')).error);
  files.set(signature,saved);
  await updates.start('check');
  assert.ok((await updates.start('download')).downloaded);
  assert.equal(progress.at(-1),100);
  assert.deepEqual(fs.readFileSync(updates.path),files.get(expected));
  assert.ok((await updates.start('verify')).downloaded);
  fs.writeFileSync(updates.path,crypto.randomBytes(files.get(expected).length));
  assert.ok((await updates.start('verify')).error);
  assert.equal(updates.path,null);
  console.log('Update selection, versions, corrupt/incomplete files, forged signatures, redirects, cancel, post-download tamper passed.');
}
test().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>fs.rmSync(root,{recursive:true,force:true}));
