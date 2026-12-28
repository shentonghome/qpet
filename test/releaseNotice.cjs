'use strict';
const assert=require('node:assert/strict');
const {ReleaseNotice,newer,ttl}=require('../shared/releaseNotice');
async function run(){
  assert(newer('0.12.10','0.12.9'));
  assert(!newer('0.13.0-beta.1','0.12.9'));
  assert(!newer('v0.13.0','0.12.9'));
  let now=Date.UTC(2026,11,28),calls=0,record,shown;
  const info={version:'0.12.10',file:'QPet-0.12.10-android.apk',latest:false,mb:123,notes:'hello',url:'ignored'};
  let data=info;
  const build=(version='0.12.9')=>new ReleaseNotice({record,version,now:()=>now,
    probe:async()=>{calls++;return data;},save:v=>record=v,notify:v=>shown=v});
  let watcher=build();
  await Promise.all([watcher.tick(),watcher.check(),watcher.check()]);
  assert.equal(calls,1);assert.equal(shown.available.version,info.version);
  assert(!('url' in record.available));
  for(let i=0;i<40;i++)await build().tick();
  assert.equal(calls,1);
  assert(!build('0.12.10').available);
  watcher=build();
  now+=ttl-1;await watcher.tick();
  assert.equal(calls,1);
  now+=1;data=null;await watcher.tick();
  assert.equal(calls,2);
  assert.equal(shown.available.version,info.version);
  await watcher.tick();assert.equal(calls,2);
  now+=900000;data={version:'0.11.1',latest:true};
  await watcher.tick();assert.equal(calls,3);assert.equal(shown.available,null);
  watcher.setAuto(false);now+=ttl;
  watcher=build();await watcher.tick();assert.equal(calls,3);
  data=info;await watcher.check();
  assert.equal(calls,4);assert(shown.available);
  data={version:'0.12.11',latest:false};await watcher.check();assert(!shown.available);
  watcher.setAuto(true);
  now-=ttl*3;data=info;await watcher.tick();assert(shown.available);
  console.log('Release notice: cold start, cache, concurrent refresh, withdrawal, offline backoff, opt out and upgrade passed.');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
