import assert from 'node:assert/strict';
import {setupAbout} from '../renderer/about.js';
import locale from '../shared/locale.js';
globalThis.QPetLocale=locale;
await import('../shared/commonLabels.js');
await import('../renderer/locales/preferences.js');
const offer={version:'0.15.0',mb:110,file:'QPet-0.15.0-android.apk',notes:'<b>hello</b>'};
const task={phase:'downloading',percent:34,version:offer.version,file:offer.file};
const listeners=[],calls=[],texts=new Set();
let current,answer;
function mount(){
  const ids={};
  let status;
  function control(){
    return {dataset:{},classList:{toggle(){}},setAttribute(){},querySelectorAll(){return [];},
      get textContent(){return this.label;},set textContent(text){this.label=text;if(text)texts.add(text);}};
  }
  const body={};
  ids.releaseNotes={querySelector:()=>body};
  globalThis.document={getElementById:id=>ids[id]??=control()};
  setupAbout({onReleaseNotice:()=>{},onUpdate:cb=>listeners.push(cb),
    update(op){
      calls.push(op);
      if(op==='status')return new Promise(resolve=>status=resolve);
      if(op==='pause')return {task:{...current,phase:'paused',code:'PAUSED'}};
      if(op==='cancel')return {cancelled:true};
      if(op==='open')return answer;
      return {task};
    }
  },'0.14.0');
  return {ids,body,status};
}
const event=value=>{current=value;listeners.at(-1)({task:value});};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
try{
  let page=mount();
  page.status({available:offer,auto:true});
  await flush();
  assert.equal(page.body.textContent,'<b>hello</b>');
  await page.ids.releaseAction.onclick();
  page.ids.about.onclose();
  assert.deepEqual(calls,['status','download']);
  page=mount();
  event({...task,percent:45});
  page.status({available:offer,auto:true,task});
  await flush();
  const {releaseAction:action,updateText:status,downloadProgress:bar,transferAction:extra}=page.ids;
  assert.equal(bar.value,45,'late initial state must not rewind a live transfer');
  await extra.onclick();
  assert.equal(action.dataset.op,'resume');
  assert.equal(extra.textContent,'取消下载');
  await action.onclick();
  assert.equal(calls.at(-1),'resume');
  assert.equal(action.dataset.op,'busy');
  for(const reason of ['NO_RANGE','FULL','CHANGED'])event({...task,reason});
  event({...task,delta:true});
  event({...task,phase:'merging'});
  assert.equal(status.textContent,'正在合成更新包…');
  const hints=new Set();
  for(const code of ['SHORT','NETWORK','VERIFY','STORAGE','SPACE','MANIFEST','CHANGED','INTERRUPTED']){
    event({...task,phase:'error',code});
    hints.add(status.textContent);
    assert.equal(action.dataset.op,['MANIFEST','CHANGED'].includes(code)?'check':'resume');
  }
  assert.equal(hints.size,8);
  event({...task,phase:'paused',code:'PAUSED'});
  await extra.onclick();
  assert.equal(calls.at(-1),'cancel');
  assert(bar.hidden);
  event({...task,phase:'ready',percent:100});
  assert.equal(action.dataset.op,'open');
  for(const code of ['BACKUP','DENIED','INSTALL','CANCELLED_INSTALL']){
    answer={error:code,code,downloaded:true};
    await action.onclick();
    assert.equal(action.dataset.op,'open','keep the verified file available after a failed installation');
    assert.notEqual(status.textContent,code);
  }
  assert(!calls.includes('check'));
  for(const lang of Object.keys(locale.names).slice(1)){
    for(const text of texts){
      if(text==='v0.14.0')continue;
      assert.notEqual(locale.translate(text,lang),text,lang+' '+text);
      assert.doesNotMatch(locale.translate(text,lang),/\{\d+\}/);
    }
  }
  console.log('About: background, transfer recovery, stale callbacks, pause/resume, explicit cancel, install retry and 6 languages passed.');
}finally{delete globalThis.document;}
