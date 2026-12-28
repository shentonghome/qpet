// One committed page per lateral swipe. Scroll views, controls and try-on
// canvases keep their own gestures. Do not turn the lift into a tap.
export function swipePages(panel, change, excluded='input,select,textarea,button,a,canvas,dialog,[role=slider]',preview){
  let origin,blocked=0;
  // Settings has a live neighbouring sheet. Move it on the first deliberate
  // horizontal samples, while still requiring a full stroke to turn the page.
  // The welcome carousel has no such preview and retains its own threshold.
  const slop=preview?2:24,vertical=preview?5:19;
  const cancel=()=>{if(origin?.swipe)preview?.cancel();origin=null;};
  panel.addEventListener('pointerdown',e=>{
    // The 340ms guard only belongs to the synthetic click of the finger
    // that just lifted. A fresh tap on the next page should always work.
    blocked=0;
    if(e.pointerType!=='touch'||!e.isPrimary||e.target.closest(excluded)||document.querySelector('dialog[open]'))return cancel();
    origin={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp};
  },true);
  panel.addEventListener('pointermove',e=>{
    if(!origin||origin.id!==e.pointerId)return;
    const x=e.clientX-origin.x,y=e.clientY-origin.y;
    if(!origin.swipe&&Math.abs(y)>vertical&&Math.abs(y)>Math.abs(x))return cancel();
    if(Math.abs(x)>slop&&Math.abs(x)>Math.abs(y)*1.35){
      if(!origin.swipe)try{panel.setPointerCapture(e.pointerId);}catch{}
      origin.swipe=true;
    }
    if(origin.swipe)preview?.move(x);
  },true);
  // Chromium can swallow a fast follow-up tap if the gesture is left to
  // coast after we change pages. Vertical scrolling and inputs stay native.
  panel.addEventListener('touchmove',e=>{
    if(origin?.swipe&&e.cancelable)e.preventDefault();
  },{passive:false});
  panel.addEventListener('pointerup',e=>{
    const start=origin;
    if(!start||e.pointerId!==start.id)return;
    origin=null;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    if(start.swipe)blocked=performance.now()+340;
    const min=e.timeStamp-start.at<280?32:Math.min(72,panel.clientWidth*.16);
    if(!start.swipe&&preview||Math.abs(dx)<min||Math.abs(dx)<1.45*Math.abs(dy)){preview?.cancel();return;}
    blocked=performance.now()+340;
    e.preventDefault();
    change(dx<0?1:-1);
  },true);
  panel.addEventListener('click',e=>{
    if(performance.now()<blocked&&e.detail&&e.pointerType!=='mouse'){
      e.preventDefault();e.stopImmediatePropagation();
    }
  },true);
  panel.addEventListener('pointercancel',cancel,true);
  document.addEventListener('pointerdown',e=>{
    if(origin&&e.pointerType==='touch'&&e.pointerId!==origin.id)cancel();
  },true);
  window.addEventListener('blur',cancel);
}
