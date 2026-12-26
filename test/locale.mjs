import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import locale from '../shared/locale.js';
import platform from '../shared/platform.js';
import core from '../shared/petCore.js';
import mobile from '../shared/modelLink.js';
import {firstWords} from '../renderer/guide.js';
import {setupAbout} from '../renderer/about.js';

globalThis.QPetLocale=locale;
await import('../shared/commonLabels.js');
for (const section of ['meeting','preferences']) await import('../renderer/locales/'+section+'.js');
assert.deepEqual(Object.keys(platform.languages),Object.keys(locale.names));
assert.equal(platform.preferences({language:'wrong'}).language,'zh-CN');
assert.equal(platform.preferences({language:'es-ES'},{language:false}).language,'es-ES');
assert.equal(platform.commandText('Cuddle!'),'贴贴');
assert.equal(platform.commandText("I need a cuddle today."),"I need a cuddle today.");
assert.equal(platform.commandText('サプライズ'),'我的彩蛋');
const {translate}=locale;
const labels=new Set();
for(const page of ['settings','welcome','index']){
  const src=readFileSync(new URL('../renderer/'+page+'.html',import.meta.url),'utf8');
  for (const m of src.matchAll(/>([^<>\n]*[\u3400-\u9fff][^<>\n]*)<|(?:title|placeholder|aria-label)="([^"]*[\u3400-\u9fff][^"]*)"/g)){
    const label=(m[1]||m[2]).trim();
    if(!['QPet','初次见面'].includes(label))labels.add(label);
  }
}
for(const b of core.BREEDS){
  labels.add(b.name);
  labels.add(firstWords[b.id][0]);
  labels.add(b.desc.split(' · ')[0]);
}
// These labels are built after the user opens About. Exercise the same
// strings the renderer sends to the translator, including placeholder data.
const updates=new Set();
const release={version:'2.14.7',mb:137,file:'QPet-2.14.7-win-x64-setup.exe'};
const controls={};
const link={dataset:{link:'releases'}};
const capture=()=>({dataset:{},set textContent(value){updates.add(value);}});
controls.releaseAction=capture();
controls.updateText=capture();
controls.about={querySelectorAll:()=>[link]};
controls.releaseNotes={querySelector:()=>({})};
let result,progress;
globalThis.document={getElementById:id=>(controls[id]??={})};
try{
  setupAbout({update:()=>result,onUpdate:f=>{progress=f;}},'1.0.0');
  const click=data=>{result=data;return controls.releaseAction.onclick();};
  await link.onclick();
  const checking=click({latest:true});
  controls.about.onclose();
  await checking;
  await click(null);
  await click({latest:true});
  await click({version:release.version});
  await click(release);
  const downloading=click({...release,downloaded:true});
  progress(47.6);
  progress(100);
  await downloading;
  for(const response of [{permission:true},{cancelled:true},{opened:true},{}])await click(response);
  await click(release);
  await click(null);
}finally{delete globalThis.document;}
assert(updates.has('正在下载更新 · 47%'));
assert(updates.has('发现 v2.14.7 · 约 137 MB'));
assert(updates.has(release.file+' 已验证。打开前将备份存档。'));
for(const text of updates)labels.add(text);
const missing=[...labels].filter(s=>translate(s,'en-US')===s);
assert.deepEqual(missing,[]);
for(const lang of Object.keys(locale.names)){
  if(lang==='zh-CN')continue;
  for(const label of labels)assert(translate(label,lang).length);
  for(const text of updates){
    const localized=translate(text,lang);
    assert.notEqual(localized,text,lang+' '+text);
    assert.doesNotMatch(localized,/\{\d+\}/);
    for(const value of [release.file,release.version,'137','47','%'])
      if(text.includes(value))assert(localized.includes(value),lang+' '+localized);
  }
  for(const name of ['花花','开心','小鱼','Tim','Kit · Kat','$&']){
    assert(translate('喵～我是'+name,lang).includes(name));
    assert(translate('带「'+name+'」回家？',lang).includes(name));
  }
  const req=mobile.messages('chat',core.createState('siamese'),Date.now(),8192,'hello',{language:lang});
  assert(req[0].content.includes(platform.languages[lang]));
}
assert.equal(translate('三花猫 · 领养后占用 1 / 3 个卡槽','en-US'),'Calico · 1 of 3 places filled');
assert.equal(translate('Lv.4 解锁第 5 个卡槽','en-US'),'Place 5 at Lv.4');
assert.equal(translate('默契 Lv.2  ·  11 点','en-US'),'Bond Lv.2 · 11 pts');
console.log('Locale: '+labels.size+' labels, 15 introductions, 6 languages, literal names, commands and mobile model requests passed.');
