'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
const {openStore,atomic,supported}=require('../main/disk');
const core=require('../shared/petCore');
const archive=require('../shared/archive');
const store=fs.mkdtempSync(path.join(os.tmpdir(),'qpet-archive-'));
const known=id=>core.BREEDS.some(b=>b.id===id);
const map=new Map();
// Stub only the OS-bound vault. Portable encryption is tested end-to-end.
const vault={isEncryptionAvailable:()=>true,encryptString:s=>{
  const k=Buffer.from('key'+map.size);map.set(k.toString(),s);return k;
},decryptString:b=>{
  const s=map.get(b.toString());
  assert.ok(s);return s;
}};
const old=core.createState('british','小柚');
const guest=core.createState('golden','球球');
const prefs={weather:{city:'不导出城市'},llm:{secret:'不导出密钥'},tool:'hand'};
old.memory={items:[],summary:'私人记忆'};
old.promises=[{cue:'小秘密',action:'sit'}];
old.appointment={event:'秘密会议'};
guest.ownerDay={date:'01-09'};
old.chatHistory=[{role:'user',content:'这是秘密'}];
guest.chatHistory=[{role:'assistant',content:'另一只的秘密'}];
const slots={golden:{pausedAt:Date.now(),petState:guest}};
const disk=()=>openStore(store,vault,known);
const file=path.join(store,'state.json');
const legacy=JSON.stringify({...old,companions:slots});
(async()=>{
  // A legacy crash left these files at their previous lengths but all NUL.
  const crash=path.join(store,'outage'), cfg=path.join(crash,'config.json');
  const restart=()=>openStore(crash,vault,known);
  const broken=path.join(crash,'state.json');
  atomic(broken,'\0'.repeat(15710));
  atomic(cfg,'\0'.repeat(1838));
  atomic(path.join(crash,'secret.json'),'{"llm":{"data":"test"}}');
  const fresh=restart();
  assert.equal(fresh.read('state.json',null),null);
  assert.deepEqual(fresh.read('config.json',{}),{});
  assert.equal(fresh.read('secret.json',null),null);
  assert.equal(fs.readdirSync(crash).filter(n=>n.includes('.damaged-')).length,3);
  assert.ok(fresh.write('state.json',guest));
  assert.ok(fresh.write('config.json',{tool:'hand'}));
  atomic(broken,'\0');
  atomic(cfg,'');
  assert.equal(restart().read('state.json').pet.name,'球球');
  assert.equal(restart().read('config.json').tool,'hand');
  atomic(broken,'{"pet":');
  atomic(broken+'.bak','\0');
  assert.throws(()=>restart().read('state.json',null),SyntaxError);
  assert.equal(fs.readFileSync(broken,'utf8'),'{"pet":');

  atomic(file,legacy);
  const a=disk();
  const s=a.read('state.json',null);
  assert.equal(s.pet.name,'小柚');
  s.pet.name='端端';
  assert.equal(a.write('state.json',s),true);
  for(const filename of [file,file+'.bak',file+'.pre-0.5'])
    assert.doesNotMatch(fs.readFileSync(filename,'utf8'),/秘密|私人记忆/);
  const after=disk().read('state.json',null);
  assert.equal(after.chatHistory[0].content,'这是秘密');
  assert.equal(after.companions.golden.petState.chatHistory[0].content,'另一只的秘密');
  assert.throws(()=>openStore(store,null,known).read('state.json'),{code:'LOCKED'});
  assert.ok(!supported({...vault,getSelectedStorageBackend:()=>'basic_text'}));
  assert.equal(after.pet.name,'端端');
  assert.equal(after.promises[0].cue,'小秘密');
  assert.equal(after.appointment.event,'秘密会议');
  atomic(file,'{');
  assert.equal(disk().read('state.json').pet.name,'小柚');
  assert.ok(fs.readdirSync(store).some(n=>n.includes('damaged')));
  atomic(file,JSON.stringify({...old,version:20}));
  assert.throws(()=>disk().read('state.json'),{code:'NEWER'});
  assert.equal(JSON.parse(fs.readFileSync(file)).version,20);
  const ranks=require('../shared/keeper');
  const keeper=ranks.open(undefined,old,slots);
  ranks.reward(keeper,'chat');
  ranks.reward(keeper,'water');
  const room={state:old,companions:slots,config:prefs,keeper};
  // Old snapshot and a valid but reordered roster are both refused at the
  // disk boundary. A crash right after confirming cannot erase the new pet.
  const path2=path.join(store,'life'), second=openStore(path2,vault,known);
  const write=x=>second.write('state.json',x);
  assert.ok(write(old));
  assert.ok(fs.existsSync(path.join(path2,'state.json.bak')));
  assert.ok(write({...old,companions:slots,keeper}));
  assert.equal(write(old),false);
  assert.equal(write({...old,companions:slots,keeper:{...keeper,slots:keeper.slots.slice().reverse()}}),false);
  assert.equal(openStore(path2,vault,known).write('state.json',guest),false);
  atomic(path.join(path2,'state.json'),'{');
  const recovered=openStore(path2,vault,known).read('state.json');
  assert.deepEqual(recovered.keeper.slots,keeper.slots);
  assert.equal(recovered.companions.golden.petState.pet.name,guest.pet.name);
  const plain=await archive.pack(room);
  assert.equal((await archive.unpack(plain)).config.nestBackdrop,'auto');
  for(const [choice,expected] of [['plain','plain'],['orange','orange'],['unknown','auto']]){
    const packed=await archive.pack({...room,config:{...prefs,nestBackdrop:choice}});
    assert.equal((await archive.unpack(packed)).config.nestBackdrop,expected);
  }
  assert.doesNotMatch(plain,/秘密|私人记忆|不导出/);
  assert.equal((await archive.unpack(plain)).state.life.met,old.life.met);
  assert.deepEqual((await archive.unpack(plain)).keeper,keeper);
  const corrupt=JSON.parse(plain);
  corrupt.keeper.slots[0]='yorkie';
  await assert.rejects(archive.unpack(JSON.stringify(corrupt)));
  assert.equal(old.chatHistory.length,1);
  const full=await archive.pack(room,'Long-private-🐕');
  assert.ok(archive.locked(full));
  assert.doesNotMatch(full,/秘密|私人记忆|不导出|小柚|Long-private/);
  await assert.rejects(archive.unpack(full,'bad'));
  const unlocked=await archive.unpack(full,'Long-private-🐕');
  assert.equal(unlocked.state.chatHistory[0].content,'这是秘密');
  assert.deepEqual(unlocked.keeper,keeper);
  assert.equal(unlocked.companions.golden.petState.chatHistory[0].content,'另一只的秘密');
  assert.doesNotMatch(JSON.stringify(unlocked),/不导出/);
  await assert.rejects(archive.unpack(JSON.stringify({...JSON.parse(plain),version:12})));
  console.log('Storage: legacy migration, encrypted journals, interrupted writes, device lock, public/private room transfer and wrong password passed.');
})().finally(()=>fs.rmSync(store,{recursive:true,force:true})).catch(e=>{console.error(e);process.exitCode=1;});
