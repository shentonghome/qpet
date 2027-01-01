// One live spotlight. Keep target geometry in viewport space, even inside a
// transformed top-layer dialog or while the phone changes orientation.
let active;
export const lessonOpen=()=>!!active;
export function showLesson(options={}){
  active?.close();
  const {target,title,text,primary='下一步',secondary='跳过本节',extra,step,interactive=false}=options;
  const translate=s=>window.qpetI18n?.t?.(s)||s;
  const host=document.createElement('div');
  host.id='qpetSpotlight';host.className='lesson-layer';host.translate=false;
  // Popovers sit above the farm's modal without moving or reparenting it.
  const pop=typeof host.showPopover==='function';
  if(pop)host.setAttribute('popover','manual');
  const find=()=>typeof target==='string'?document.querySelector(target):target;
  const node=(cls,parent=host,tag='div',label='')=>{
    const el=document.createElement(tag);el.className=cls;el.textContent=label;parent.append(el);return el;
  };
  const panes=Array.from({length:4},()=>node('lesson-shade'));
  const rim=node('lesson-rim');
  if(interactive)rim.style.pointerEvents='none';
  const card=node('lesson-card',host,'section');
  card.setAttribute('role','dialog');card.setAttribute('aria-label',translate(title||text||primary));
  const head=node('lesson-head',card);
  if(step)node('lesson-count',head,'small',String(step));
  if(title)node('lesson-title',head,'strong',translate(title));
  if(text)node('lesson-text',card,'p',translate(text));
  const actions=node('lesson-keys',card);
  const run=fn=>{if(active===handle){close();fn?.();}};
  const button=(key,name,fn)=>{
    if(!name)return;
    const el=node('lesson-'+key,actions,'button',translate(name));
    el.type='button';el.onclick=()=>run(fn);return el;
  };
  button('all',extra,options.onExtra);
  button('skip',secondary,options.onSkip);
  const next=button('next',primary,options.onNext);
  const handle={close};
  active=handle;
  const root=find()?.closest?.('dialog[open]')||document.body;
  const bar=document.getElementById('worldTitlebar');
  root.append(host);
  if(pop)host.showPopover();
  let raf,last='';
  const box=(el,x,y,w,h)=>Object.assign(el.style,{left:x+'px',top:y+'px',width:Math.max(0,w)+'px',height:Math.max(0,h)+'px'});
  function layout(){
    if(active!==handle)return;
    if(!host.isConnected||root.tagName==='DIALOG'&&!root.open){close();return;}
    const el=find(),rect=el?.isConnected?el.getBoundingClientRect():null;
    const W=innerWidth,H=innerHeight,gap=10;
    const visible=rect&&rect.width>0&&rect.height>0&&rect.right>0&&rect.left<W&&rect.bottom>0&&rect.top<H;
    const x=visible?Math.max(0,rect.left-7):W/2,y=visible?Math.max(0,rect.top-7):H/2;
    const r=visible?Math.min(W,rect.right+7):x,b=visible?Math.min(H,rect.bottom+7):y;
    const top=bar?.isConnected?Math.max(0,bar.getBoundingClientRect().bottom):0;
    const key=[W,H,top,x,y,r,b,card.offsetHeight,card.offsetWidth].join();
    if(last!==key){
      last=key;
      host.style.clipPath=top?'inset('+top+'px 0 0)':'none';
      host.classList.toggle('has-target',!!visible);
      box(panes[0],0,top,W,y-top);box(panes[1],0,y,x,b-y);
      box(panes[2],r,y,W-r,b-y);box(panes[3],0,b,W,H-b);
      box(rim,x,y,r-x,b-y);rim.hidden=!visible;
      const css=getComputedStyle(host);
      const inset=key=>Math.max(gap,parseFloat(css.getPropertyValue('padding-'+key))||0);
      const l=inset('left'),right=inset('right'),t=Math.max(top+gap,inset('top')),bottom=inset('bottom');
      card.style.width=Math.min(338,W-l-right)+'px';
      const cw=card.offsetWidth;
      const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
      const up=y-t-14,down=H-b-bottom-14,space=H-t-bottom;
      let cx=clamp((x+r-cw)/2,l,W-right-cw),cy,limit=space;
      const side=visible&&Math.max(up,down)<Math.min(202,card.scrollHeight+14)&&(x>cw+l+10||W-r>cw+right+10);
      if(side)cx=x>cw+l+10?x-cw-12:r+12;
      else if(visible&&Math.max(up,down)>96)limit=Math.max(up,down);
      card.style.maxHeight=Math.max(70,limit)+'px';
      const ch=card.offsetHeight;
      if(!visible||side)cy=(y+b-ch)/2;
      else cy=down>=up?b+13:y-ch-13;
      card.style.left=cx+'px';card.style.top=clamp(cy,t,H-bottom-ch)+'px';
    }
    raf=requestAnimationFrame(layout);
  }
  function escape(e){
    if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();run(options.onSkip||options.onNext);}
    if(e.key==='Tab'&&!interactive){
      const keys=Array.from(actions.children);
      if(!keys.length)return;
      e.preventDefault();keys[(keys.indexOf(document.activeElement)+(e.shiftKey?-1:1)+keys.length)%keys.length].focus();
    }
  }
  function back(e){e.preventDefault();run(options.onSkip||options.onNext);}
  function close(){
    if(active!==handle)return;
    active=null;cancelAnimationFrame(raf);
    window.removeEventListener('keydown',escape,true);
    window.removeEventListener('qpet-lesson-back',back);
    host.remove();
  }
  window.addEventListener('keydown',escape,true);
  window.addEventListener('qpet-lesson-back',back);
  for(const name of ['pointerdown','pointerup','click','wheel','touchstart','touchmove'])host.addEventListener(name,e=>e.stopPropagation());
  layout();
  if(!interactive)next?.focus({preventScroll:true});
  return handle;
}
