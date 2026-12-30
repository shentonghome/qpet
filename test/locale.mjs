import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import locale from '../shared/locale.js';
import platform from '../shared/platform.js';
import core from '../shared/petCore.js';
import calendar from '../shared/calendar.js';
import dialogue from '../shared/dialogue.js';
import climate from '../shared/climate.js';
import mobile from '../shared/modelLink.js';
import {firstWords} from '../renderer/guide.js';
import {places} from '../renderer/places.js';
import {setupAbout} from '../renderer/about.js';
import {Invitation} from '../renderer/invitation.js';

globalThis.QPetLocale=locale;
await import('../shared/commonLabels.js');
await import('../renderer/adminClear.js');
for (const section of ['meeting','preferences','providers']) await import('../renderer/locales/'+section+'.js');
assert.deepEqual(Object.keys(platform.languages),Object.keys(locale.names));
for(const [device,game] of [['zh-Hant-TW','zh-CN'],['ja','ja-JP'],['EN_au','en-US'],['fr-CA','fr-FR'],['ko-KR','ko-KR'],['es-419','es-ES'],[['pt-BR','fr-BE','en-US'],'fr-FR'],[['x','not-locale',null],'zh-CN']]){
  assert.equal(locale.deviceLanguage(device),game);
}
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
  labels.add(places[b.id].alt);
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
// The floating invitation is built after initial translation. Its tooltip
// and accessible name must both follow the selected language.
const prompts=new Set();
globalThis.document={body:{append(){}},createElement:()=>({
  dataset:{},setAttribute(key,value){this[key]=value;}
})};
try{
  const invite=new Invitation(()=>{});
  for(const [actionId,emote] of [['shake_hands'],['flex_paw'],['invite'],['meow','🍖'],['meow','💧']]){
    invite.observe({actionId,emote,source:'local'},{start:0});
    assert.equal(invite.button.title,invite.button['aria-label']);
    prompts.add(invite.button.title);
  }
}finally{delete globalThis.document;}
assert.equal(prompts.size,5);
for(const text of prompts)labels.add(text);
// Native dialogs can appear before WebView starts, so verify their actual
// Android resources independently of the browser’s fallback dictionary.
const android=lang=>{
  const suffix=lang==='zh-CN'?'':'-'+lang.slice(0,2);
  const xml=readFileSync(new URL('../android/app/src/main/res/values'+suffix+'/ui.xml',import.meta.url),'utf8');
  return new Map([...xml.matchAll(/<string name="([^"]+)">([^<]+)<\/string>/g)].map(([,id,value])=>[id,value]));
};
const base=android('zh-CN');
for(const lang of Object.keys(locale.names)){
  const actual=android(lang);
  for(const key of ['close','save_failed','save_protected','save_unreadable','save_recovered','update_not_installed']){
    assert(base.get(key),key);
    assert.equal(actual.get(key),translate(base.get(key),lang),lang+' '+key);
    if(lang!=='zh-CN')assert.notEqual(actual.get(key),base.get(key),lang+' '+key);
  }
  if(lang!=='zh-CN')for(const text of prompts)assert.notEqual(translate(text,lang),text,lang+' '+text);
}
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
for(const used of [0,1,2,3]){
  const notice=translate(`已用 ${used} / 3 个卡槽。每种伙伴只能领养一次，领养后不能替换或删除。`,'fr-FR');
  assert.ok(notice.startsWith(`Places occupées · ${used} sur 3.`),notice);
  assert.ok(notice.includes('sans échange ni suppression'),notice);
}
assert.equal(translate('默契 Lv.2  ·  11 点','en-US'),'Bond Lv.2 · 11 pts');
assert.equal(translate('默契 Lv.2  ·  1 点','en-US'),'Bond Lv.2 · 1 pt');
const live=new Set(['今天是我们认识的第 1 天啦！','相识第 1 天 · 初相识','我满1岁啦！陪我一起吹蜡烛吧。',
  '我满12岁啦！陪我一起吹蜡烛吧。','记下这一天啦，到时候给你加油！','给你拜年啦，好运喵喵来！',
  '保存失败：连接超时','消息发送失败：连接失败或回复格式不符','截至 2/17','1 次请求','2 次请求','无请求','分时段查看输入与输出',
  '按最近 72 小时统计。上下文按当前模型最近一次输入与当时配置上限计算。','缓存覆盖 1 / 2 次请求，命中部分已计入输入。']);
for(const fest of Object.values(calendar.festivals)){live.add(fest.label);live.add(fest.say);}
for(const event of ['考试','比赛','汇报','会议','面试','答辩']){
  live.add('明天'+event+'呀。今晚陪你早点休息。');
  for(const hour of [9,20]){
    const at=new Date(2026,1,26,hour).getTime();
    const state={appointment:{event,day:core.mind.day(at)}};
    const reply=core.mind.appointmentStep(state,at);
    live.add(reply.say);
  }
}
for(const b of core.BREEDS){
  live.add('卡槽 1 · '+b.desc);
  const s=core.createState(b.id),at=Date.now();
  const morning=new Date(2026,2,4,8).getTime();
  for(const [condition,tempC,forecast,hour=0] of [['大雪',-12],['小雨',12],['晴',25],['晴',31],['雾',8],
     ['多云',18,{wind:40}],['多云',15,{min:7,max:20}],['阴',20,{condition:'中雪'}],['阴',18,{change:-7}],
     ['多云',18,{rain:75}],['多云',18,{remainingRain:89},6],['多云',18,{},10]]){
    const report=climate.brief({condition,tempC,forecast:{date:'2026-03-04',...forecast}},b.id,morning+hour*3600000);
    live.add(report.say);
  }
  live.add(core.rhythmOf(s).reply);
  for(const query of ['帮我写代码','我有点累','干得好真棒','我通过考试啦','告诉你一个好消息','我在开会','帮我记住明天考试']){
    const answer=dialogue.read(core.createState(b.id),query,at);
    if(answer.response?.[1])live.add(answer.response[1]);
  }
  for(const part of ['head','ear','chin','paw','belly','body','rump','tail']){
    const pet=core.createState(b.id);
    for(let i=0;i<10;i++){
      const say=core.touchResponse(pet,part,Boolean(i%2),at+i*420).say;
      if(say)live.add(say);
    }
  }
  for(const need of ['fullness','hydration'])for(const pct of [35,12]){
    const pet=core.createState(b.id);
    pet.stats[need]=pct;
    live.add(core.needSpeech(pet,at).say);
  }
  for(const action of ['nose_touch','highfive','feed','water','play','dance','pat','pet','heal','bathe','chat',
    'blanket','scoop','nuzzle','tease','pom','duck','hide_box','bat_ball']){
    s.life.daily={};s.life.firsts={};
    core.recordCare(s,action,at);
    for(const entry of core.lifeSummary(s,at).journal){
      live.add(entry.text);
      live.add('我记得 2 月 28 日。'+entry.text+'，我记在日记里了。');
    }
  }
}
const missingLive=[];
for(const lang of Object.keys(locale.names)){
  if(lang==='zh-CN')continue;
  for(const label of live){
    const out=translate(label,lang);
    if(!out||/\{\d+\}/.test(out)||lang!=='ja-JP'&&/[\u3400-\u9fff]/.test(out))missingLive.push([lang,label,out]);
  }
  for(const name of ['花花','主人','开心  开心','Café · Kit','A · B · C','🙂🐾','<img> $1 $&','心情{0}']){
    for(const template of ['喵～我是{0}','汪！我是{0}','带「{0}」回家？','{0}的生日','{0}的声音','好呀，{0}！']){
      const formatted=locale.format(template,lang,name);
      assert(formatted.includes(name));
      assert.equal(translate(template.replace('{0}',()=>name),lang),formatted);
    }
  }
}
assert.deepEqual(missingLive,[]);
console.log('Locale: '+labels.size+' labels, '+live.size+' runtime messages, 15 introductions, 6 languages, literal names, commands and mobile model requests passed.');
