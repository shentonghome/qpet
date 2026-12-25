import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {EventEmitter} from 'node:events';
import {PassThrough} from 'node:stream';
import {pushToTalk} from '../renderer/dictation.js';
import {createDictation} from '../main/dictation.js';
const sent=[],issues=[];
let resolve, allowed=true,aborted=0;
const t=pushToTalk({
  start:()=>new Promise(r=>{resolve=r;}),stop(){},cancel(){aborted++},
  send:v=>sent.push(v),paint(){},error:e=>issues.push(e),delay:1,allow:()=>allowed
});
t.press();t.release();await wait(5);
assert(!resolve);
t.press();await wait(6);resolve({text:'  你好 '});await wait(2);
assert.deepEqual(sent,[]);
t.release();t.release();
assert.deepEqual(sent,['你好']);
t.press();await wait(6);t.abort();resolve({text:'cancelled'});await wait(3);
assert.equal(aborted,1);
t.press();await wait(6);t.release();resolve({text:'after'});await wait(3);
t.press();await wait(6);t.release();allowed=false;resolve({text:'closed'});await wait(3);
assert.deepEqual(sent,['你好','after']);
assert.equal(issues.length,1);
let stream;
const host=new EventEmitter();
const speech=createDictation({},(exe,args)=>{
  assert.deepEqual(args,['--dictate','en-US']);
  stream=Object.assign(new EventEmitter(),{stdin:new PassThrough(),stdout:new PassThrough(),
    exitCode:null,kill(){this.killed=true;}});
  return stream;
},'win32');
const a=speech.start(host,'en-US');
speech.stop();
assert.equal(stream.stdin.read().toString(),'stop\n');
stream.stdout.write('hello');
stream.emit('close',0);
assert.deepEqual(await a,{text:'hello'});
const b=speech.start(host,'en-US');
host.emit('destroyed');
assert.deepEqual(await b,{});
assert(stream.killed);
assert(!host.listenerCount('destroyed'));
console.log('Press, release, early result, late result, draft isolation, native IPC and cancellation passed.');
