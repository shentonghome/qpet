// The mark, cut and word are outlined together so even the first offline
// frame is independent of system fonts and deferred asset loads.
const studioMark=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -12 540 128" aria-hidden="true">
  <title>HyperTong</title>
  <g class="ht-mark" fill="#f44222">
    <g transform="translate(18 0) skewX(-13)">
      <path class="ht-h" d="M0 0H28V36H60L43 64H28V100H0Z"/>
      <path class="ht-t" d="M39 0H122L105 28H84V100H56V65L78 28H39Z"/>
    </g>
  </g>
  <g transform="translate(149 22) scale(.57) skewX(-5.5)">
    <g class="ht-word" fill="currentColor" fill-rule="evenodd">
      <path transform="translate(0)" d="M0 0H22V32H54V0H76V88H54V51H22V88H0Z"/>
      <path transform="translate(82)" d="M0 23H22L36 65L49 23H71L44 94Q38 112 19 112H8V95H16Q22 95 24 91L25 88Z"/>
      <path transform="translate(156)" d="M0 23H20V30Q27 21 40 21C59 21 71 35 71 55.5C71 76 59 90 40 90Q28 90 21 82V112H0ZM20 55.5C20 65.5 26 72 35 72S50 65.5 50 55.5S44 39 35 39S20 45.5 20 55.5Z"/>
      <path transform="translate(230)" d="M68 61H20Q22 74 36 74Q45 74 51 67L66 76Q56 90 35 90C14 90 0 76 0 55.5C0 35 14 21 35 21C57 21 69 36 68 57ZM20 49H48C47 41 42 37 35 37Q23 37 20 49Z"/>
      <path transform="translate(305)" d="M0 23H20V35Q25 21 43 22V42Q21 39 21 60V88H0Z"/>
      <path transform="translate(355)" d="M0 0H78L69 19H49V88H27V19H0Z"/>
      <path transform="translate(413)" d="M0 55.5C0 35 15 21 36 21S72 35 72 55.5S57 90 36 90S0 76 0 55.5ZM21 55.5C21 66 27 72 36 72S51 66 51 55.5S45 39 36 39S21 45 21 55.5Z"/>
      <path transform="translate(492)" d="M0 23H20V31Q27 21 40 21Q65 21 65 49V88H44V53Q44 39 33 39Q21 39 21 54V88H0Z"/>
      <path transform="translate(563)" d="M70 23V80C70 102 57 113 34 113Q14 113 2 103L12 89Q22 96 33 96Q50 96 50 82V79Q43 87 30 87C13 87 0 73 0 54S13 21 31 21Q44 21 50 30V23ZM21 54C21 63 27 69 36 69S51 63 51 54S45 39 36 39S21 45 21 54Z"/>
    </g>
  </g>
</svg>`;

// Start while the 3D modules load, then reveal the first painted scene.
// Keep the desktop pet transparent and never replay during hand-off.
let shown=false, onPaint;
export function makerReady(){onPaint?.();}
export function maker({welcome=false,config={},state}={}){
  if(shown||document.getElementById('maker')||!welcome&&(location.hash==='#hello'||state?.arrival||config.paused||config.docked||config.floating||
      config.settingsOpen||document.body.classList.contains('floating')))return;
  const key='qpet.maker.shown';
  try{
    if(sessionStorage.getItem(key))return;
    sessionStorage.setItem(key,'1');
  }catch{}
  // Some Android WebViews disable sessionStorage. A skipped seal must stay skipped.
  shown=true;
  const seal=document.createElement('div');
  seal.id='maker';
  seal.setAttribute('translate','no');
  seal.setAttribute('aria-hidden','true');
  seal.className=welcome||config.capabilities?.touch?'paper':'seal';
  seal.innerHTML='<div class="maker-print">'+studioMark+'</div>';
  const dismiss=()=>{
    seal.remove();
    window.removeEventListener('pointerdown',dismiss,true);
    window.removeEventListener('keydown',dismiss,true);
    window.removeEventListener('pagehide',dismiss);
    clearTimeout(deadline);
    onPaint=null;
  };
  // The first GPU upload can block the main thread for seconds. Time the
  // fade from the first actual draw, not from the start of module loading.
  let deadline=setTimeout(dismiss,10000);
  const reveal=()=>{
    if(!seal.classList.contains('painted')||!seal.classList.contains('settled'))return;
    clearTimeout(deadline);
    deadline=setTimeout(dismiss,950);
  };
  onPaint=()=>{
    seal.classList.add('painted');
    onPaint=null;
    reveal();
  };
  window.addEventListener('pointerdown',dismiss,{capture:true,passive:true});
  window.addEventListener('keydown',dismiss,true);
  window.addEventListener('pagehide',dismiss);
  seal.addEventListener('animationend',e=>{
    if(e.target!==seal)return;
    if(e.animationName==='maker-leave')dismiss();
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
