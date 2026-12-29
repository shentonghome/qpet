// One committed page per lateral swipe. Scroll views, controls and try-on
// canvases keep their own gestures. Do not turn the lift into a tap.
export function swipePages(panel, change, excluded,preview){
  // Closed pickers, checkboxes and buttons are also page surfaces. A
  // horizontal drag captures the pointer before the control sees a click.
  excluded??=preview?
    'input:not([type=checkbox],[type=radio],[type=button]),textarea,[contenteditable]:not([contenteditable=false]),canvas,dialog,[role=slider],[role=listbox],select[multiple],[aria-expanded=true][aria-haspopup]':
    'input,select,textarea,button,a,canvas,dialog,[role=slider]';
  let origin,pickerTap,blocked=0;
  // Settings has a live neighbouring sheet. Move it on the first deliberate
  // horizontal samples, while still requiring a full stroke to turn the page.
  // The welcome carousel has no such preview and retains its own threshold.
  const slop=preview?3:24,vertical=preview?7:19;
  const supportsOpen=globalThis.CSS?.supports?.('selector(select:open)');
  const cancel=()=>{
    if(origin?.swipe)blocked=performance.now()+340;
    if(origin?.moving)preview?.cancel();
    origin=pickerTap=null;
  };
  panel.addEventListener('pointerdown',e=>{
    // The 340ms guard only belongs to the synthetic click of the finger
    // that just lifted. A fresh tap on the next page should always work.
    blocked=0;pickerTap=null;
    if(e.pointerType!=='touch'||!e.isPrimary||e.target.closest(excluded)||document.querySelector('dialog[open]')||
        (e.target.tagName==='SELECT'&&(e.target.size>1||supportsOpen&&e.target.matches(':open'))))return cancel();
    origin={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,scroll:panel.scrollTop,
      picker:preview&&e.target.tagName==='SELECT'&&e.target.getAttribute?.('aria-haspopup')==='dialog'?e.target:null};
  },true);
  panel.addEventListener('pointermove',e=>{
    if(!origin||origin.id!==e.pointerId)return;
    const x=e.clientX-origin.x,y=e.clientY-origin.y;
    if(!origin.swipe&&Math.abs(y)>vertical&&Math.abs(x)<Math.abs(y)*(preview?1.25:1))return cancel();
    if(Math.abs(x)>slop&&Math.abs(x)>Math.abs(y)*1.35){
      // Ease into the preview before taking the tap away from a control.
      origin.moving=true;
      if(!origin.swipe&&Math.abs(x)>=7){
        try{panel.setPointerCapture(e.pointerId);}catch{}
        origin.swipe=true;
      }
    }
    if(origin.moving)preview?.move(x);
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
    if(start.picker===e.target&&!start.swipe&&Math.hypot(dx,dy)<7&&start.scroll===panel.scrollTop&&
        e.timeStamp-start.at<500)pickerTap=start.picker;
    const min=e.timeStamp-start.at<280?32:Math.min(72,panel.clientWidth*.16);
    if(Math.abs(dx)<min||Math.abs(dx)<1.45*Math.abs(dy)){preview?.cancel();return;}
    blocked=performance.now()+340;
    e.preventDefault();
    change(dx<0?1:-1);
  },true);
  // Chromium sometimes omits the compatibility click on the first tap
  // after a fling. Only activate our own picker on a stationary, single
  // touch. Suppress the follow-up click before showing the dialog.
  if(preview)panel.addEventListener('touchend',e=>{
    const picker=pickerTap;
    pickerTap=null;
    if(!picker||e.target!==picker||e.touches.length||!e.cancelable||e.defaultPrevented)return;
    e.preventDefault();
    picker.click();
  },{passive:false});
  panel.addEventListener('click',e=>{
    if(performance.now()<blocked&&e.detail&&e.pointerType!=='mouse'){
      e.preventDefault();e.stopImmediatePropagation();
    }
  },true);
  panel.addEventListener('pointercancel',e=>{if(e.pointerId===origin?.id)cancel();},true);
  panel.addEventListener('lostpointercapture',e=>{
    // Setting capture on the panel first releases the touched child.
    if(e.target===panel&&e.pointerId===origin?.id)cancel();
  });
  document.addEventListener('pointerdown',e=>{
    if(origin&&e.pointerType==='touch'&&e.pointerId!==origin.id)cancel();
  },true);
  window.addEventListener('blur',cancel);
  window.addEventListener('resize',cancel);
  document.addEventListener('visibilitychange',cancel);
}
