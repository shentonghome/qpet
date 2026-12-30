// The mark, cut and word are outlined together so even the first offline
// frame is independent of system fonts and deferred asset loads.
// Separate small compositor layers. Animating an SVG path or a polygon
// mask in a single SVG forced a fresh raster on every WebView frame.
const studioMark=`<div class="ht-mark">
  <svg class="ht-h" viewBox="-10 -12 660 128" aria-hidden="true">
  <title>HyperTu Studio</title>
    <path fill="#f44222" transform="translate(18 0) skewX(-13)" d="M0 0H28V36H60L43 64H28V100H0Z"/>
  </svg>
  <svg class="ht-t" viewBox="-10 -12 660 128" aria-hidden="true">
    <path fill="#f44222" transform="translate(18 0) skewX(-13)" d="M39 0H122L105 28H84V100H56V65L78 28H39Z"/>
  </svg>
</div>
<svg class="ht-word" viewBox="-10 -12 660 128" aria-hidden="true">
  <g transform="translate(148 22) scale(0.54) skewX(-5.5)">
  <g fill="currentColor" fill-rule="evenodd">
      <path transform="translate(0)" d="M0 0H22V32H54V0H76V88H54V51H22V88H0Z"/>
      <path transform="translate(82)" d="M0 23H22L36 65L49 23H71L44 94Q38 112 19 112H8V95H16Q22 95 24 91L25 88Z"/>
      <path transform="translate(156)" d="M0 23H20V30Q27 21 40 21C59 21 71 35 71 55.5C71 76 59 90 40 90Q28 90 21 82V112H0ZM20 55.5C20 65.5 26 72 35 72S50 65.5 50 55.5S44 39 35 39S20 45.5 20 55.5Z"/>
      <path transform="translate(230)" d="M68 61H20Q22 74 36 74Q45 74 51 67L66 76Q56 90 35 90C14 90 0 76 0 55.5C0 35 14 21 35 21C57 21 69 36 68 57ZM20 49H48C47 41 42 37 35 37Q23 37 20 49Z"/>
      <path transform="translate(305)" d="M0 23H20V35Q25 21 43 22V42Q21 39 21 60V88H0Z"/>
      <path transform="translate(355)" d="M0 0H76L67 19H49V88H27V19H0Z"/>
      <path transform="translate(421)" d="M0 23H21V59Q21 72 32 72Q44 72 44 57V23H65V88H45V80Q38 90 25 90Q0 90 0 62Z"/>
    <g transform="translate(519)">
      <path transform="translate(0)" d="M0 74L9 63Q21 75 38 75C49 75 55 71 55 64C55 57 49 55 33 51Q3 44 3 24C3 8 16 -2 36 -2Q56 -2 68 9L60 21Q48 12 35 12C26 12 20 16 20 22C20 29 26 32 43 36Q72 42 72 62C72 79 59 90 37 90Q14 90 0 74Z"/>
      <path transform="translate(76)" d="M10 6H26V23H43V36H26V67Q26 76 35 76Q39 76 43 74V87Q38 90 31 90Q10 90 10 69V36H0V23H10Z"/>
      <path transform="translate(128)" d="M0 23H16V60Q16 76 31 76Q46 76 46 58V23H62V88H47V79Q39 90 25 90Q0 90 0 62Z"/>
      <path transform="translate(200)" d="M52 0H68V88H53V79Q45 90 31 90C13 90 0 76 0 55.5S13 21 31 21Q44 21 52 31ZM16 55.5C16 68 23 76 34 76S53 68 53 55.5S45 35 34 35S16 43 16 55.5Z"/>
      <path transform="translate(281)" d="M0 0H16V14H0ZM0 23H16V88H0Z"/>
      <path transform="translate(307)" d="M0 55.5C0 35 15 21 35 21S70 35 70 55.5S55 90 35 90S0 76 0 55.5ZM16 55.5C16 68 24 76 35 76S54 68 54 55.5S46 35 35 35S16 43 16 55.5Z"/>
    </g>
  </g>
  </g>
</svg>`;

// Start while the 3D modules load, then reveal the first painted scene.
// Keep the desktop pet transparent and never replay during hand-off.
let shown=false, onPaint, composed, finished;
export function makerReady(){onPaint?.();}
export function makerComposed(){return composed??Promise.resolve();}
export function makerFinished(){return finished??Promise.resolve(false);}
export function maker({welcome=false,config={},state}={}){
  if(shown||document.getElementById('maker')||!welcome&&(location.hash==='#hello'||state?.arrival||config.paused||config.docked||config.floating||
      config.settingsOpen||document.body.classList.contains('floating')))return;
  const key='qpet.maker.shown';
  try{
    if(sessionStorage.getItem(key))return;
    sessionStorage.setItem(key,'1');
  }catch{}
  // Some Android WebViews disable sessionStorage.
  shown=true;
  const seal=document.createElement('div');
  seal.id='maker';
  seal.setAttribute('translate','no');
  seal.setAttribute('aria-hidden','true');
  seal.className=welcome||config.capabilities?.touch?'paper':'seal';
  seal.innerHTML='<div class="maker-print">'+studioMark+'</div>';
  const touch=document.body.classList.contains('touch');
  let unlock,complete;
  if(touch)composed=new Promise(resolve=>{unlock=resolve;});
  finished=new Promise(resolve=>{complete=resolve;});
  const inputs=['pointerdown','pointerup','touchstart','touchend','click','dblclick','contextmenu','wheel','keydown','keyup'];
  function guard(e){
    if(!seal.getClientRects().length)return;
    if(e.cancelable)e.preventDefault();
    e.stopImmediatePropagation();
  }
  const dismiss=(played=false)=>{
    if(!seal.isConnected)return;
    seal.remove();
    if(touch)for(const type of inputs)window.removeEventListener(type,guard,true);
    window.removeEventListener('pagehide',cancel);
    clearTimeout(composeTimer);
    clearTimeout(deadline);
    onPaint=null;
    unlock?.();
    complete(played);
  };
  const cancel=()=>dismiss();
  // Wait for the lettering to land before starting WebGL. On cold boots
  // the very first CSS frame can be late. Only use a timer as a fallback
  // for a backgrounded WebView where animation events may be suspended.
  const composeTimer=touch?setTimeout(unlock,matchMedia('(prefers-reduced-motion:reduce)').matches?0:1700):0;
  // The first GPU upload can block the main thread for seconds. Time the
  // fade from the first actual draw, not from the start of module loading.
  let deadline=setTimeout(cancel,10000);
  const reveal=()=>{
    if(!seal.classList.contains('painted')||!seal.classList.contains('settled'))return;
    clearTimeout(deadline);
    deadline=setTimeout(()=>dismiss(true),950);
  };
  onPaint=()=>{
    seal.classList.add('painted');
    onPaint=null;
    reveal();
  };
  if(touch)for(const type of inputs)window.addEventListener(type,guard,{capture:true,passive:false});
  window.addEventListener('pagehide',cancel);
  seal.addEventListener('animationcancel',()=>{
    if(!seal.getClientRects().length)cancel();
  });
  seal.addEventListener('animationend',e=>{
    if(e.animationName==='ht-type'||e.animationName==='maker-hold'){
      clearTimeout(composeTimer);
      unlock?.();
    }
    if(e.target!==seal)return;
    if(e.animationName==='maker-leave')dismiss(true);
    else if(e.animationName==='maker-hold'){
      seal.classList.add('settled');
      reveal();
    }
  });
  document.body.append(seal);
}

if(document.documentElement.hasAttribute('data-studio')){
  maker({welcome:true});
  document.documentElement.removeAttribute('data-studio');
}else if(document.body.matches('.touch.index')&&window.QPetHost){
  try{maker({config:{...JSON.parse(window.QPetHost.environment()),capabilities:{touch:true}}});}
  catch{ /* Bootstrap retries with the validated surface state. */ }
}
