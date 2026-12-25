// The same last step is used by the welcome room and by a vacant slot.
// The default focus is always the non-destructive choice.
export function adoptionSheet() {
  const dialog=document.createElement('dialog');
  dialog.id='confirmAdoption';
  dialog.className='adoption-sheet';
  dialog.setAttribute('aria-labelledby','adoptHeading');
  dialog.setAttribute('aria-describedby','adoptTerms');
  dialog.innerHTML=`
    <div class="home-invite"><img alt=""><span></span></div>
    <h2 id="adoptHeading"></h2>
    <div id="adoptBreed"></div>
    <p id="adoptTerms"><b>一经领养，终身陪伴。</b>每个卡槽只住一位伙伴，领养后不能替换或删除。昵称和饰品仍可调整。</p>
    <div id="adoptFailure" role="alert" hidden>没能保存领养记录，请检查可用空间或重新打开小窝。</div>
    <div class="adopt-actions">
      <button type="button" id="adoptCancel" autofocus>再想想</button>
      <button type="button" id="adoptConfirm">确认领养</button>
    </div>`;
  document.body.append(dialog);
  const el=sel=>dialog.querySelector(sel);
  let busy=false;
  dialog.oncancel=e=>{if(busy)e.preventDefault();};
  el('#adoptCancel').onclick=()=>dialog.close();
  return ({breed,name,slot,used,capacity},commit)=>{
    if(dialog.open||busy)return;
    el('img').src='./portraits/'+breed.id+'.webp';
    el('span').textContent='卡槽 '+(slot+1);
    el('#adoptHeading').textContent='带「'+name+'」回家？';
    el('#adoptBreed').textContent=breed.name+' · 领养后占用 '+(used+1)+' / '+capacity+' 个卡槽';
    el('#adoptFailure').hidden=true;
    const yes=el('#adoptConfirm'),no=el('#adoptCancel');
    yes.onclick=async()=>{
      if(busy)return;
      busy=true;
      yes.disabled=no.disabled=true;
      yes.textContent='正在安家…';
      try {
        const ok=await commit({breed:breed.id,name,slot,confirmed:true});
        if(ok){dialog.close();return;}
      } catch { /* Keep the confirmation open and make failure visible. */ }
      finally {
        yes.disabled=no.disabled=false;
        busy=false;
        yes.textContent='确认领养';
      }
      el('#adoptFailure').hidden=false;
    };
    dialog.showModal();
    no.focus();
  };
}
