'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');

// Progress stays portably versioned. Private journals use the device vault,
// never a password stored next to the save. Companion slots get the same policy.
const privateKeys = ['memory','chatHistory','preferences','recentEvents','corrections','ownerDay','appointment','appointments','daybook','promises','behavior','intent','pendingOffer','answeredOffer'];
function supported(vault) {
  try {
    return !!vault?.isEncryptionAvailable() && vault.getSelectedStorageBackend?.() !== 'basic_text';
  } catch { return false; }
}
function visit(pet, fn) {
  fn(pet);
  for (const slot of Object.values(pet.companions || {})) fn(slot.petState);
}
function check(pet, known) {
  function newer() { throw Object.assign(Error('新版存档，请升级 QPet 后重试。'), {code:'NEWER'}); }
  function validate(s, breed) {
    if (s?.version > 2 || s?.storageVersion > 1) newer();
    if (!s || !s.pet || typeof s.pet.breed !== 'string' || (breed && s.pet.breed !== breed))
      throw Error('不完整的伙伴资料');
    if (!known(s.pet.breed)) newer();
    if (s.stats !== undefined && (!s.stats || typeof s.stats!=='object'||Array.isArray(s.stats)))
      throw Error('无效的伙伴状态');
  }
  validate(pet);
  if (pet.companions != null && (typeof pet.companions !== 'object'||Array.isArray(pet.companions)))
    throw Error('无效的伙伴列表');
  for (const [breed,slot] of Object.entries(pet.companions || {})) {
    if (pet.pet.breed===breed) throw Error('重复的伙伴资料');
    validate(slot?.petState,breed);
  }
  require('../shared/keeper').check(pet.keeper,[pet.pet.breed,...Object.keys(pet.companions||{})]);
}
// Guard the write boundary too. A late save from an older session must
// never free an occupied slot, even if both snapshots validate separately.
function addedPartners(old, next) {
  if (!old) return true;
  const owned = pet => [pet.pet.breed,...Object.keys(pet.companions||{})];
  const earlier=owned(old), later=owned(next);
  if (earlier.some(id=>!later.includes(id)) ||
      old.keeper?.slots.some((id,i)=>id!==null && id!==next.keeper?.slots[i]))
    throw Object.assign(Error('已领养的伙伴不能移除、替换或调换卡槽。'),{code:'ROSTER'});
  return later.length>earlier.length;
}
function parse(data) {
  const value = JSON.parse(data,(k,v)=>{
    if (['__proto__','prototype','constructor'].includes(k) || typeof v==='number'&&!Number.isFinite(v))
      throw Error('无效字段');
    return v;
  });
  if (!value || typeof value!=='object'||Array.isArray(value)) throw Error('文件不完整');
  return value;
}
function atomic(file, text) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const temp = path.join(dir,'.qpet-'+randomUUID()+'.tmp');
  try {
    const fd = fs.openSync(temp,'wx',0o600);
    try {
      fs.writeFileSync(fd,text,'utf8');
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
    if (fs.readFileSync(temp,'utf8')!==text) throw Error('写入校验失败');
    fs.renameSync(temp,file);
  } finally { fs.rmSync(temp,{force:true}); }
}

function openStore(dir, vault, known, warn) {
  const previous = new Map();
  const notified = new Set();
  function notify(key,text) {
    if (!notified.has(key)) { notified.add(key); warn?.(text); }
  }
  const secure = supported(vault);
  function encode(name, value) {
    if(name!=='state.json'&&name!=='state.json.pre-update') return JSON.stringify(value,null,2);
    const copy = JSON.parse(JSON.stringify(value));
    check(copy,known);
    copy.storageVersion = 1;
    visit(copy,s=>{
      const fields = {};
      if (s.journal) throw Error('尚未解锁伙伴记录');
      if (!secure) return;
      for (const key of privateKeys) if (Object.hasOwn(s,key)) {
        fields[key]=s[key];
        delete s[key];
      }
      if (Object.keys(fields).length) {
        s.journal=vault.encryptString(JSON.stringify(fields)).toString('base64');
      }
    });
    return JSON.stringify(copy,null,2);
  }
  function decode(name, data) {
    const value = parse(data);
    if(name==='state.json') {
      check(value,known);
      visit(value,s=>{
        if (!Object.hasOwn(s,'journal')) return;
        if (!secure) throw Object.assign(Error('系统安全存储尚未解锁，已保留原存档。'),{code:'LOCKED'});
        try {
          const fields = parse(vault.decryptString(Buffer.from(s.journal,'base64')));
          for (const key of privateKeys) if (Object.hasOwn(fields,key)) s[key]=fields[key];
          delete s.journal;
        } catch {
          throw Object.assign(Error('无法解锁私人记录。请使用原系统账户或从小窝备份恢复。'),{code:'LOCKED'});
        }
      });
    }
    return value;
  }
  function read(name, fallback) {
    const file=path.join(dir,name);
    const blank=[];
    let invalid;
    for (const candidate of [file,file+'.bak']) {
      if (!fs.existsSync(candidate)) continue;
      let raw;
      try {
        raw=fs.readFileSync(candidate,'utf8');
        // An interrupted legacy write can leave a file of the right size
        // filled entirely with NULs. Always try the backup before starting over.
        if (['state.json','config.json','secret.json'].includes(name) && /^\0*$/.test(raw)) {
          blank.push(candidate);
          continue;
        }
        const value=decode(name,raw);
        previous.set(name,raw);
        if(candidate!==file) {
          if(fs.existsSync(file)) fs.copyFileSync(file,file+'.damaged-'+Date.now(),fs.constants.COPYFILE_EXCL);
          atomic(file,raw);
          notify(name+'-restored','已从上一份有效备份恢复 '+name+'。损坏的原文件已保留。');
        }
        return value;
      } catch (e) {
        if (e.code || candidate!==file || !fs.existsSync(file+'.bak')) throw e;
        invalid=e;
      }
    }
    if (invalid) throw invalid;
    if (blank.length) {
      const suffix='.damaged-'+randomUUID();
      // Never send an existing key to the default provider if the saved
      // provider settings are gone.
      if (name==='config.json') {
        for(const key of ['secret.json','secret.json.bak']) {
          const source=path.join(dir,key);
          if(fs.existsSync(source)) fs.renameSync(source,source+suffix);
        }
      }
      for(const source of blank) fs.renameSync(source,source+suffix);
    }
    return fallback;
  }
  function write(name,value) {
    try {
      const file=path.join(dir,name);
      const text=encode(name,value);
      if(name==='state.json' && !previous.has(name)) read(name,null);
      const before=previous.get(name);
      const added=name==='state.json' && addedPartners(before && parse(before),value);
      if (before===text && fs.existsSync(file)) return true;
      const protectOld=name==='state.json' && before && !parse(before).storageVersion;
      if (protectOld && !fs.existsSync(file+'.pre-0.5')) {
        // Keep the original fields, including pre-migration defaults.
        atomic(file+'.pre-0.5',secure?encode(name,decode(name,before)):before);
      }
      if(name!=='secret.json' && before) {
        atomic(file+'.bak',protectOld && secure ? encode(name,decode(name,before)) : before);
      }
      atomic(file,text);
      previous.set(name,text);
      // The primary rename is the commit point. From here on the adoption
      // succeeded. Refresh recovery immediately, even on the first adoption.
      if(added || (name==='config.json' && !before)) {
        try { atomic(file+'.bak',text); }
        catch { notify(name+'-backup','已保存 '+name+'，但自动备份未更新，请检查磁盘空间。'); }
      }
      return true;
    } catch (err) {
      if(err.code==='ROSTER') { notify('roster',err.message+'原存档已保留。'); return false; }
      notify(name+'-write','未能保存 '+name+'，请检查磁盘空间、目录权限和系统安全存储。');
      return false;
    }
  }
  return {read,write,secure};
}
module.exports={openStore,atomic,privateKeys,supported};
