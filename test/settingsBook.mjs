import assert from 'node:assert/strict';
import {swipePages} from '../renderer/swipe.js';
import {radarValues} from '../renderer/settingsBook.js';
import {providers,identifyProvider,acceptableService} from '../renderer/settingsProviders.js';
import {autoSave} from '../renderer/connection.js';
import locale from '../shared/locale.js';
import platform from '../shared/platform.js';

globalThis.QPetLocale=locale;
await import('../shared/commonLabels.js');
await import('../renderer/locales/preferences.js');
await import('../renderer/locales/providers.js');

for(const [key,p] of Object.entries(providers)){
  for(const id of p.free||[])assert(p.models.includes(id));
  for(const language of Object.keys(locale.names).slice(1)){
    for(const label of [p.title,p.note])if(/[\u3400-\u9fff]/.test(label))
      assert.notEqual(locale.translate(label,language),label,language+' '+label);
  }
  if(key==='custom')continue;
  const service={baseUrl:p.url+'/',protocol:p.protocol};
  assert.equal(identifyProvider(service,false),key);
  assert.equal(identifyProvider(service,true),key==='local'?'custom':key);
  assert.equal(acceptableService(p.url,true),key!=='local');
  assert.equal(acceptableService(p.url,false),true);
}
assert.deepEqual(providers.glm.free,['glm-4.7-flash','glm-4.5-flash']);
assert.equal(providers.claude.protocol,'anthropic');
assert.equal(identifyProvider({baseUrl:providers.openai.url,protocol:'anthropic'},false),'custom');
assert.equal(identifyProvider({baseUrl:providers.openai.url+'2'},false),'custom');
for(const url of ['', 'https://a.invalid/v1?ref=1', 'https://a.invalid:443/v1#abc',
  'https://a:b@a.invalid/v1','file:///test','invalid']){
  assert.equal(acceptableService(url,false),false);
}
const form={conditionPct:46,coatPct:34};
assert.deepEqual(radarValues(form,{energy:99.5,mood:122,health:-2}),[46,34,100,100,0]);
assert.equal(radarValues(form,{energy:42}),null,'missing values cannot become fake scores');

globalThis.window=new EventTarget();
globalThis.document=new EventTarget();
document.querySelector=()=>null;
const panel=Object.assign(new EventTarget(),{clientWidth:393,closest:()=>false,setPointerCapture(){}});
const moved=[],turns=[];
let returns=0,now=0;
swipePages(panel,d=>turns.push(d),undefined,{move:x=>moved.push(x),cancel:()=>returns++});
const fire=(kind,x=0,y=0,target=panel,id=1)=>{
  const e=Object.assign(new Event(kind,{cancelable:true}),{pointerId:id,pointerType:'touch',isPrimary:id===1,clientX:x,clientY:y});
  Object.defineProperty(e,'timeStamp',{value:now+=20});target.dispatchEvent(e);
};
fire('pointerdown');fire('pointermove',-4);fire('pointerup',-4);
assert.deepEqual(moved,[-4]);assert.equal(returns,1);assert.equal(turns.length,0);
fire('pointerdown');fire('pointermove',-2,9);fire('pointermove',-38,14);fire('pointerup',-80,17);
assert.equal(turns.length,0,'a vertical scroll stays vertical');
fire('pointerdown');fire('pointermove',-9);fire('pointermove',-45);fire('pointerup',-60);
assert.deepEqual(turns,[1]);
fire('pointerdown');fire('pointermove',8);fire('pointerdown',0,0,document,2);fire('pointerup',95);
assert.equal(returns,2);assert.deepEqual(turns,[1],'a second finger cancels the page turn');

const prefs=platform.preferences();
const changes=[];
const controls=['language','followSystem'].map(pref=>Object.assign(new EventTarget(),{
  dataset:{pref},type:pref==='language'?'select-one':'checkbox',checkValidity:()=>true
}));
autoSave({saveConfig:async p=>changes.push(p.experience)},controls,()=>prefs,()=>{},assert.fail);
prefs.language='fr-FR';prefs.followSystem=false;
controls[0].dispatchEvent(new Event('input'));
controls[0].dispatchEvent(new Event('change'));
prefs.followSystem=true;
controls[1].dispatchEvent(new Event('input'));
await window.flushPreferences();
assert.deepEqual(changes,[{language:'fr-FR',followSystem:false},{followSystem:true}]);

console.log('Settings book: early swipe, scroll, cancellation, provider catalogs, five-axis growth chart and language preferences passed.');
