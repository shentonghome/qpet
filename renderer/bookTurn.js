// Move the actual neighbouring page. Keeping its hidden flag intact means
// the model preview, diary and remote usage readers only wake on commitment.
export function bookTurn(panel,remembered){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const nav=panel.parentElement.querySelector('nav');
  let active,other,tab,offset=0,direction=0,width=0,animations=[];
  const visible=()=>[...nav.querySelectorAll('[data-tab]')].filter(b=>!b.hidden);
  function next(dir){
    if(!document.getElementById('debug')?.hidden)return;
    const tabs=visible(),i=tabs.findIndex(b=>b.classList.contains('active'));
    return i>=0?tabs[i+dir]:undefined;
  }
  function stop(){
    for(const a of animations)a.cancel();
    animations=[];
    for(const page of [active,other])if(page){
      page.style.removeProperty('transform');
      page.style.removeProperty('--sheet-y');
      page.classList.remove('beside');
      page.inert=false;
    }
    panel.classList.remove('turning');
    tab?.style.removeProperty('--sheet-progress');
    tab?.classList.remove('approaching');
    active=other=tab=null;
    offset=direction=0;
  }
  const translate=x=>'translate3d('+x+'px,0,0)';
  function beside(page,scroll){
    page.style.setProperty('--sheet-y',(panel.scrollTop-scroll)+'px');
    page.inert=true;
    page.classList.add('beside');
  }
  function move(dx){
    if(reduced.matches)return;
    const dir=dx<0?1:-1;
    if(dir!==direction||animations.length){
      stop();
      width=panel.clientWidth;
      tab=next(dir);
      if(!width||!document.getElementById('debug')?.hidden)return;
      // Only direct children are pages. A hidden diary still contains
      // visible-by-default subsections such as #daybook.
      active=panel.querySelector(':scope > section:not([hidden])');
      if(!active)return;
      direction=dir;
      panel.classList.add('turning');
      if(tab){
        other=document.getElementById(tab.dataset.tab);
        panel.style.setProperty('--sheet-edge',getComputedStyle(panel).paddingLeft);
        beside(other,remembered.get(other.id)||0);
        tab.classList.add('approaching');
      }
    }
    if(!active)return;
    offset=other?Math.max(-width,Math.min(width,dx)):Math.sign(dx)*Math.min(35,Math.sqrt(Math.abs(dx))*2);
    active.style.transform=translate(offset);
    if(other){
      other.style.transform=translate(offset+dir*width);
      tab.style.setProperty('--sheet-progress',Math.abs(offset/width).toFixed(3));
    }
  }
  function animate(page,a,b){
    if(!page)return;
    page.style.removeProperty('transform');
    animations.push(page.animate([{transform:translate(a)},{transform:translate(b)}],
      {duration:Math.round(105+118*Math.abs(b-a)/width),easing:'cubic-bezier(.2,.75,.22,1)',fill:'both'}));
  }
  function settle(commit){
    if(!active||animations.length)return;
    if(reduced.matches)return stop();
    if(!width||!active.animate){const target=commit&&tab;stop();target?.click?.();return;}
    if(commit&&other){
      const from=panel.scrollTop;
      tab.click();
      other.inert=false;other.classList.remove('beside');
      beside(active,from);
      animate(active,offset,-direction*width);
      animate(other,offset+direction*width,0);
    }else{
      animate(active,offset,0);
      animate(other,offset+direction*width,direction*width);
    }
    const current=animations;
    Promise.allSettled(current.map(a=>a.finished)).then(()=>{if(current===animations)stop();});
  }
  window.addEventListener('resize',stop);
  panel.addEventListener('touchcancel',stop,{passive:true});
  panel.addEventListener('pointerdown',()=>{if(animations.length)stop();},true);
  nav.addEventListener('pointerdown',stop,true);
  document.addEventListener('visibilitychange',stop);
  return {move,cancel:()=>settle(false),change:dir=>{
    if(active&&dir===direction&&!reduced.matches)settle(true);
    else{stop();next(dir)?.click();}
  }};
}
