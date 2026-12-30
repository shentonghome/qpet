import assert from 'node:assert/strict';
import {swipePages} from '../renderer/swipe.js';

// Exercise the same recognizer used by both the welcome album and settings.
// Make direction and timing explicit so a slow test runner cannot turn a
// deliberate swipe into a flick, or a multi-finger gesture into a page turn.
globalThis.window=new EventTarget();
globalThis.document=new EventTarget();
// The compatibility-click guard uses the monotonic clock, independently
// of pointer timestamps. Keep it deterministic on a busy build machine.
let elapsed=0;
globalThis.performance={now:()=>elapsed};
let modal=false,control=false;
document.querySelector=()=>modal;
const panel=Object.assign(new EventTarget(),{
  clientWidth:390,
  closest:()=>control,
  setPointerCapture(){}
});
const visited=[];
swipePages(panel,direction=>visited.push(direction));
const fire=(type,x=0,y=0,t=0,data={},target=panel)=>{
  const event=Object.assign(new Event(type,{cancelable:true}),{
    pointerId:1,pointerType:'touch',isPrimary:true,
    clientX:x,clientY:y,detail:1,...data
  });
  Object.defineProperty(event,'timeStamp',{value:t});
  return target.dispatchEvent(event);
};
function drag(dx,dy,duration=450,extra={}){
  fire('pointerdown',180,130,0,extra);
  fire('pointermove',180+dx*.65,130+dy*.65,duration*.65,extra);
  fire('pointerup',180+dx,130+dy,duration,extra);
}

drag(-130,2);
assert.deepEqual(visited,[1]);
elapsed+=100;
assert.equal(fire('click'),false,'ignore the compatibility click after a swipe');
assert.equal(fire('click',0,0,0,{detail:0}),true,'keyboard activation still works');
drag(1,1);
assert.equal(fire('click'),true,'a separate tap is never swallowed');
fire('pointerdown',175,183);
fire('pointermove',145,180,36);
assert.equal(fire('touchmove'),false,'only a recognized horizontal gesture cancels the fling');
fire('pointercancel');
assert.equal(fire('touchmove'),true,'native scrolling resumes when the gesture ends');
drag(39,3,160);
assert.deepEqual(visited,[1,-1]);
elapsed+=500;
assert.equal(fire('click'),true,'an expired swipe cannot suppress later input');
drag(-39,0,600);
drag(-160,175);
drag(-160,0,180,{pointerType:'mouse'});
drag(130,0,180,{isPrimary:false});
control=true;
drag(166,1);
control=false;
modal=true;
drag(120,0);
modal=false;
for(const cancel of ['pointercancel','blur','second finger']){
  fire('pointerdown',23,12);
  if(cancel==='second finger')fire('pointerdown',47,22,30,{pointerId:2,isPrimary:false},document);
  else fire(cancel,0,0,20,{},cancel==='blur'?window:panel);
  fire('pointerup',260,15,200);
}
assert.deepEqual(visited,[1,-1],'horizontal pages must not steal controls, scrolling, or multi-touch');
console.log('Companion book: taps, swipes, nested controls, modal dialogs and cancellation passed.');
