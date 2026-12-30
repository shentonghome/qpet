// The tool owns the contact from down to up. The sheet stays modal until
// the last pointer lifts, so neither the orbit rig nor a pet gets the tail.
const tools=new Set(['plant','water','prune','harvest']);
export function workAt(brush,plants,slot){
  const p=plants[slot];
  if(!p||p.group!==brush.group||brush.seen.has(slot))return;
  const op=brush.op;
  if(op==='plant'?p.id:!p.id||(op==='water'?!p.canWater:!p.ready))return;
  if(op==='prune'&&p.group!=='flower')return;
  brush.seen.add(slot);
  return {slot,op,id:op==='plant'?brush.id:p.id,start:p.start};
}

export function sweep(a,b,visit){
  const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/7));
  for(let i=1;i<=steps;i++)visit(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps);
}

export function bindBrush(book,art){
  const {sheet,home}=book;
  const point=e=>({x:e.clientX,y:e.clientY});
  let brush,ignoreUntil=0;
  const cancel=()=>{
    if(!brush)return;
    const prev=brush;
    brush=book.brush=null;
    prev.sign.remove();
    for(const badge of prev.marks)badge.remove();
    sheet.classList.remove('gb-working');
    for(const id of prev.contacts)if(sheet.hasPointerCapture(id))sheet.releasePointerCapture(id);
    if(prev.dragging)ignoreUntil=performance.now()+380;
  };
  const visit=(x,y)=>{
    const box=brush.rect;
    const over=x>=box.left&&x<box.right&&y>=box.top&&y<box.bottom;
    if(!over)brush.outside=true;
    const cell=over?document.elementFromPoint(x,y)?.closest('.gb-field[data-plot]'):null;
    // Do not seed an incidental plot row on the way out of the drawer.
    if(over&&(!cell||!brush.outside))return;
    const slot=cell?Number(cell.dataset.plot):home.world.bedAt(x,y);
    const job=workAt(brush,book.plants,slot);
    if(!job)return;
    brush.jobs.push(job);
    brush.counter.textContent='×'+brush.jobs.length;
    const badge=document.createElement('i');
    badge.className='gb-check';badge.textContent='✓';
    badge.style.left=x+'px';badge.style.top=y+'px';
    sheet.append(badge);brush.marks.push(badge);
    home.ui.foley?.('place',{surface:'soil'});
  };
  const move=e=>{
    if(!brush||brush.idPointer!==e.pointerId||brush.done)return;
    const cur=point(e),last=brush.last;
    if(!brush.dragging){
      if(Math.hypot(cur.x-last.x,cur.y-last.y)<10)return;
      brush.dragging=true;
      sheet.setPointerCapture(e.pointerId);
      sheet.classList.add('gb-working');
      sheet.append(brush.sign);
    }
    brush.sign.style.transform='translate('+(cur.x-23)+'px,'+(cur.y-67)+'px)';
    sweep(last,cur,visit);brush.last=cur;
  };
  sheet.addEventListener('pointerdown',e=>{
    if(brush){
      brush.contacts.add(e.pointerId);sheet.setPointerCapture(e.pointerId);
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    ignoreUntil=0;
    const target=e.target.closest('button[data-op]');
    if(!target||target.disabled||e.button!==0||e.isPrimary===false||book.tab!=='plots'||book.panel||
       book.swapping||book.pending||!tools.has(target.dataset.op))return;
    const {op,id}=target.dataset;
    const sign=document.createElement('span'),counter=document.createElement('b');
    sign.className='gb-brush';sign.append(art(op==='water'?'water':id),counter);
    brush=book.brush={idPointer:e.pointerId,contacts:new Set([e.pointerId]),op,id,
      group:book.view.group,seen:new Set(),jobs:[],last:point(e),marks:[],sign,counter,rect:sheet.getBoundingClientRect()};
    target.setPointerCapture(e.pointerId);
  },true);
  sheet.addEventListener('pointermove',move,true);
  sheet.addEventListener('pointerup',e=>{
    if(!brush||!brush.contacts.has(e.pointerId))return;
    if(e.pointerId===brush.idPointer&&!brush.done){move(e);brush.done=true;}
    brush.contacts.delete(e.pointerId);
    if(brush.dragging||brush.contacts.size){e.stopPropagation();e.preventDefault();}
    if(brush.contacts.size)return;
    const {jobs,dragging}=brush;
    cancel();
    if(dragging&&jobs.length)book.commitStroke(jobs);
  },true);
  sheet.addEventListener('click',e=>{
    if((brush?.dragging||performance.now()<ignoreUntil)&&e.detail){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  sheet.addEventListener('pointercancel',cancel,true);
  for(const name of ['orientationchange','resize','pagehide','blur'])window.addEventListener(name,cancel);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
  return cancel;
}
