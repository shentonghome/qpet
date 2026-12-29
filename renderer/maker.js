// A paper seal during the initial view only. Never delay the first frame,
// replay at a hand-off, or put a full background on a transparent pet.
export function maker({welcome=false,config={},state}={}){
  if(!welcome&&(location.hash==='#hello'||state?.arrival||config.paused||config.docked||config.floating||
      config.settingsOpen||document.body.classList.contains('floating')))return;
  const key='qpet.maker.shown';
  try{
    if(sessionStorage.getItem(key))return;
    sessionStorage.setItem(key,'1');
  }catch{}
  const seal=document.createElement('div');
  seal.id='maker';
  seal.setAttribute('translate','no');
  seal.setAttribute('aria-hidden','true');
  seal.className=welcome||config.capabilities?.touch?'paper':'seal';
  seal.innerHTML=`
    <div class="maker-print">
      <svg width="106" height="72" viewBox="0 0 106 72" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <g stroke="#693928" stroke-width="2.8">
          <path fill="#fff5d8" d="M19 43Q11 29 19 8Q21 3 37 18Q53 12 68 18Q84 3 87 8Q94 26 86 43Q73 60 52 60Q31 60 19 43Z"/>
          <path fill="#774b37" d="M20 12Q28 15 31 22L19 27Q18 17 20 12ZM85 12Q78 15 75 22L87 27Q87 18 85 12Z" stroke="none"/>
          <path d="M28 36Q33 29 39 36M66 36Q72 29 78 36" stroke-width="3.6"/>
          <path d="M49 36Q53 41 57 36Q53 34 49 36Z" fill="#693928"/>
          <path d="M22 36L10 33M20 40L8 42M84 36L96 33M86 40L98 42"/>
          <g class="maker-fish">
            <path fill="#f89858" d="M25 52Q48 32 70 49L83 41Q87 53 83 64L70 56Q48 72 25 52Z"/>
            <path d="M45 43Q50 52 44 61M53 43Q58 52 52 61" stroke="#ffeac8" stroke-width="3"/>
            <circle cx="37" cy="51" r="1.1" fill="#693928"/>
          </g>
          <path fill="#fff5d8" d="M16 55C16 42 33 43 33 54Q33 61 24 61Q16 61 16 55ZM68 55C68 43 85 42 85 55Q85 61 76 61Q68 61 68 55Z"/>
          <path d="M22 59V55M27 59V55M74 59V55M79 59V55" stroke-width="1.65"/>
        </g>
      </svg>
      <div>桐鱼游戏</div>
      <small>QPet</small>
    </div>`;
  const dismiss=()=>{
    seal.remove();
    window.removeEventListener('pointerdown',dismiss,true);
    window.removeEventListener('keydown',dismiss,true);
    window.removeEventListener('pagehide',dismiss);
    clearTimeout(deadline);
  };
  const deadline=setTimeout(dismiss,2300);
  window.addEventListener('pointerdown',dismiss,{capture:true,passive:true});
  window.addEventListener('keydown',dismiss,true);
  window.addEventListener('pagehide',dismiss);
  seal.addEventListener('animationend',e=>{if(e.target===seal)dismiss();});
  document.body.append(seal);
}
