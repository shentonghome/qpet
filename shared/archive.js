// Portable, versioned save files shared by desktop and the local mobile room.
// Only a user's explicit password unlocks a private export on another device.
(function(root, factory) {
  if (typeof module==='object' && module.exports)
    module.exports=factory(require('node:crypto').webcrypto,require('./localSession'));
  else root.QPetArchive=factory(root.crypto,root.QPetLocal);
})(typeof self!=='undefined'?self:this,function(crypto, local) {
  'use strict';
  const limit=4*1024*1024, encoder=new TextEncoder(), format='qpet.private.1';
  function encode64(buffer) {
    const bytes=new Uint8Array(buffer);
    let binary='';
    for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(binary);
  }
  const decode64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
  function size(text) {
    if(typeof text!=='string'||text.length>limit||encoder.encode(text).length>limit)
      throw Error('备份超过 4 MB');
    return text;
  }
  async function key(password,salt) {
    if(!crypto?.subtle)throw Error('当前设备无法加密备份');
    const base=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},
      base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  function snapshot({state,companions,config,keeper},privateCopy) {
    const {experience,bedding,floatBedding,nestBackdrop,nestFrost,nestOrnaments,littleWorld,worldClock,habitat,otherHabitat,household,garden,roomMode,roomTemp,tool,hintGestureSeen}=config;
    const copy=JSON.parse(JSON.stringify({version:1,state,companions,keeper,config:{
      experience,bedding,floatBedding,nestBackdrop,nestFrost,nestOrnaments,littleWorld,worldClock,habitat,otherHabitat,household,garden,roomMode,roomTemp,tool,hintGestureSeen
    }}));
    if(!privateCopy&&copy.keeper?.album){
      const {pending=[],gifts=[]}=copy.keeper.album;
      for(const record of [...pending,...gifts]){delete record.text;delete record.lang;}
    }
    for (const pet of [copy.state,...Object.values(copy.companions).map(x=>x.petState)]) {
      delete pet.behavior;
      delete pet.arrival;
      delete pet.journal;
      if (!privateCopy) for (const field of ['character','memory','chatHistory','preferences','recentEvents','corrections','ownerDay','appointment','appointments','daybook','promises','behavior','intent','pendingOffer','answeredOffer'])
        delete pet[field];
    }
    return copy;
  }
  function locked(text) { return JSON.parse(size(text))?.format===format; }
  async function pack(document,password='') {
    const text=size(JSON.stringify(snapshot(document,!!password)));
    if(!password) return text;
    if(password.length<8||!password.trim()) throw Error('备份密码至少 8 位');
    const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(password,salt),encoder.encode(text));
    return size(JSON.stringify({format,salt:encode64(salt),iv:encode64(iv),payload:encode64(encrypted)}));
  }
  async function unpack(text,password='') {
    if(locked(text)) {
      const f=JSON.parse(text);
      const iv=decode64(f.iv),salt=decode64(f.salt);
      if (iv.length!==12 || salt.length!==16)throw Error('备份格式错误');
      const result=await crypto.subtle.decrypt({name:'AES-GCM',iv},await key(password,salt),decode64(f.payload));
      text=new TextDecoder('utf-8',{fatal:true}).decode(result);
    }
    return local.decodeBackup(text);
  }
  return {snapshot,locked,pack,unpack};
});
