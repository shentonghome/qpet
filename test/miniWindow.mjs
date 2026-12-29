import assert from 'node:assert/strict';
import {windowStatus} from '../renderer/signalGuide.js';
import locale from '../shared/locale.js';
import {swipePages} from '../renderer/swipe.js';

globalThis.QPetLocale=locale;
await import('../shared/commonLabels.js');
await import('../renderer/locales/preferences.js');
const translations = new Set(['同意并开启','同意并去系统开启','撤回同意']);
for(const signalsEnabled of [false,true])for(const signalsConnected of [false,true]){
  for(const overlayGranted of [false,true])for(const mode of ['off','parked','visible','docked','paused']){
    const config={signalsEnabled,signalsConnected,overlayGranted,keepFloating:mode!=='off',
      floating:['visible','docked','paused'].includes(mode),docked:mode==='docked'?'left':null,
      paused:mode==='paused'};
    const state=windowStatus(config);
    assert.equal(state.checked,signalsEnabled&&signalsConnected);
    assert.equal(state.pending,signalsEnabled&&!signalsConnected);
    assert.equal(state.active,mode==='visible');
    assert.equal(state.grant,overlayGranted?'已允许':'未允许');
    assert.equal(state.service,signalsConnected?'已连接':'未连接');
    assert.equal(state.state,({off:'未开启',parked:'暂时收起',visible:'显示中',docked:'已收边',paused:'暂时收起'})[mode]);
    for(const key of ['grant','service','state'])translations.add(state[key]);
  }
}
for(const lang of Object.keys(locale.names).slice(1)){
  for(const key of translations)assert.notEqual(locale.translate(key,lang),key,lang+': '+key);
}
assert(windowStatus({signals:true}).checked);

globalThis.window=new EventTarget();
globalThis.document=new EventTarget();
document.querySelector=()=>null;
globalThis.CSS={supports:()=>true};
const panel=Object.assign(new EventTarget(),{clientWidth:390,tagName:'SELECT',size:1,open:false,
  matches:()=>panel.open,closest:()=>null,setPointerCapture(){}});
const changes=[],follow=[];
let cancel=0,t=0;
swipePages(panel,dir=>changes.push(dir),undefined,{move:x=>follow.push(x),cancel:()=>cancel++});
function fire(type,x=0,y=0,element=panel){
  const event=Object.assign(new Event(type,{cancelable:true}),{pointerId:1,pointerType:'touch',isPrimary:true,
    clientX:x,clientY:y,detail:1});
  Object.defineProperty(event,'timeStamp',{value:t+=24});
  return element.dispatchEvent(event);
}
fire('pointerdown');fire('pointermove',4);fire('pointerup',4);
assert.equal(fire('click'),true,'a tiny tremor still allows a tap');
fire('pointerdown');fire('pointermove',50);fire('pointermove',2);fire('pointerup',2);
assert.equal(fire('click'),false,'returning to the original tab must not open a picker');
assert.equal(cancel,2);
fire('pointerdown');fire('pointermove',-65);fire('pointermove',80);fire('pointerup',92);
assert.deepEqual(follow,[4,50,2,-65,80]);
assert.deepEqual(changes,[-1]);
assert.equal(fire('click'),false);
fire('pointerdown');fire('pointerup',-78);
assert.deepEqual(changes,[-1,1],'flick coalesced into down/up');
for(const [type,target] of [['resize',window],['visibilitychange',document],['lostpointercapture',panel]]){
  fire('pointerdown');fire('pointermove',41);fire(type,0,0,target);fire('pointerup',90);
}
panel.open=true;
fire('pointerdown');fire('pointermove',70);fire('pointerup',120);
panel.open=false;
fire('pointerdown');fire('pointermove',16,16);fire('pointermove',65,16);fire('pointerup',123,17);
assert.deepEqual(changes,[-1,1],'rotation, lost capture, an open picker and a diagonal scroll cannot turn pages');
let picks=0;
panel.getAttribute=key=>key==='aria-haspopup'?'dialog':null;
panel.click=()=>picks++;
function endTouch(){
  const e=Object.assign(new Event('touchend',{cancelable:true}),{touches:[]});
  return panel.dispatchEvent(e);
}
fire('pointerdown');fire('pointerup',1);
assert.equal(endTouch(),false,'a custom picker takes a stationary tap before Chromium can drop or duplicate it');
assert.equal(endTouch(),true,'tap is one-shot');
fire('pointerdown');fire('pointermove',50);fire('pointermove',2);fire('pointerup',2);
endTouch();
fire('pointerdown');panel.scrollTop=33;fire('pointerup',0);endTouch();
assert.equal(picks,1,'a retracted drag or a moving scroll view cannot open a picker');
console.log('Mini window: 40 permission/visibility combinations, 6 languages, taps, reversal and rotation passed.');
