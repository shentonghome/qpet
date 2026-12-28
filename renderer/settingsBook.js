const $=selector=>document.querySelector(selector);

// Show each explanation at its original location. We move the original
// nodes so language changes, live feedback and accessible links stay intact.
export function setupHelp(){
  const help=(heading,...notes)=>{
    const text=notes.filter(Boolean);
    if(!heading||!text.length)return;
    const id='settingNote'+(++serial);
    const button=document.createElement('button'), box=document.createElement('div');
    button.type='button';
    button.className='helpButton';
    button.textContent='?';
    button.setAttribute('aria-controls',id);
    button.setAttribute('aria-expanded','false');
    button.setAttribute('aria-label','查看说明');
    box.id=id; box.className='settingNote hint';box.hidden=true;
    heading.append(button);
    (heading.closest('.slot-title')||heading).after(box);
    box.append(...text);
    button.onclick=()=>{
      box.hidden=!box.hidden;
      button.setAttribute('aria-expanded',String(!box.hidden));
    };
  };
  let serial=0;
  const before=selector=>$(selector)?.closest('.weather-box')?.previousElementSibling;
  help($('#tabletMode h3'),$('#tabletMode p'),$('#signalHint'));
  help($('#climateWeather h3'),$('#seasonHint'));
  help($('#desktop>#sceneHint')?.previousElementSibling,$('#sceneHint'),$('#climateHint'));
  help($('#petQualityRow').previousElementSibling,$('#floatingQualityRow + .hint'));
  help(before('#musicLevel'),$('#scoreHint'),$('[data-pref=listenAlong]')?.parentElement.nextElementSibling);
  help(before('#snapRow'),$('#dockingHelp'));
  help(before('[data-pref=waterMinutes]'),$('[data-pref=waterMinutes]').closest('.weather-box').querySelector('.hint'));
  help($('#careAlerts h3'),$('#careAlerts .hint'));
  help($('#closet h3'),$('#closet .hint'));
  help($('.slot-title h3'),$('#family .profile+.hint'));
  help($('#localBackup h3'),$('#localBackup p'));
  help($('#diaryBody h3'),$('#diary>.hint'));
}

const svg=(parent,name,attributes)=>{
  const node=document.createElementNS('http://www.w3.org/2000/svg',name);
  for(const [key,value] of Object.entries(attributes))node.setAttribute(key,value);
  parent.append(node);
  return node;
};
const marks=[0,1,2,3,4];
const angle=i=>i*2*Math.PI/5;
const point=(i,r)=>[90+Math.sin(angle(i))*r,90-Math.cos(angle(i))*r].map(v=>Math.round(v*10)/10);
const vertices=radial=>marks.map(i=>point(i,radial(i)).join(',')).join(' ');
export function radarValues(form,stats){
  const values=[form.conditionPct,form.coatPct,stats?.energy,stats?.mood,stats?.health];
  if(values.some(v=>!Number.isFinite(v)))return null;
  return values.map(v=>Math.max(0,Math.min(100,Math.round(v))));
}
export function petRadar(form,stats){
  const values=radarValues(form,stats);
  $('#petRadar').toggleAttribute('hidden',!values);
  $('#physique').classList.toggle('compact',!values);
  for(const [i,id] of ['#lifeEnergy','#lifeMood','#lifeHealth'].entries()){
    const el=$(id);
    el.parentElement.hidden=!values;
    if(values)el.textContent=values[i+2]+'%';
  }
  if(!values)return;
  const rings=$('#radarRings'), dots=$('#radarDots');
  if(!rings.childElementCount){
    for(const r of [18,36,54,72])svg(rings,'polygon',{points:vertices(()=>r),'stroke-dasharray':r<72?'3 3':'none'});
    for(const i of marks){
      const [x2,y2]=point(i,72),[x,y]=point(i,84);
      svg(rings,'line',{x1:90,y1:90,x2,y2});
      const color=['#a04232','#8b5940','#8c6619','#bd4950','#507465'][i];
      const number=svg(rings,'text',{x,y:y+4,fill:color,stroke:'none','text-anchor':'middle'});
      number.textContent=i+1;
      svg(dots,'circle',{r:4,fill:color,stroke:'#fff8eb','stroke-width':1.6});
    }
  }
  const radius=i=>values[i]*.72;
  $('#radarShape').setAttribute('points',vertices(radius));
  for(const i of marks){
    const [cx,cy]=point(i,radius(i));
    dots.children[i].setAttribute('cx',cx);
    dots.children[i].setAttribute('cy',cy);
  }
}
