// Each control occurs once in the wheel. Keep fill and outline separate so a
// low reading never erases the shape of the bowl or the water drop.
const meters={
  feed:{
    key:'fullness',action:'喂饭',label:'饱食',color:'#ffac43',line:'#c76319',top:4,bottom:21,
    shape:'M2 10H4Q3.8 6 8 6Q11 1 15 5Q20 4 20 10H22L19 18Q18 21 15 21H9Q6 21 5 18Z',
    detail:'<path d="M2 10H22" stroke-width="1.4"/><path d="M9 14.5h6" stroke="#fff" stroke-width="1.8"/>'
  },
  water:{
    key:'hydration',action:'喝水',label:'水分',color:'#50c4f6',line:'#147ea8',top:2,bottom:22,
    shape:'M12 2C9 7 4 10 4 14a8 8 0 0 0 16 0c0-4-5-7-8-12Z',
    detail:'<path d="M8 14q0 3 3 4" stroke="#fff" stroke-width="1.8"/>'
  }
};

export function careIcon(id){
  const m=meters[id];
  if(!m)return '';
  const clip='care-'+id;
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round">
    <defs><clipPath id="${clip}"><path d="${m.shape}"/></clipPath></defs>
    <g clip-path="url(#${clip})" stroke="none">
      <rect width="24" height="24" fill="#fffaf1"/>
      <g data-level><rect width="24" height="24" fill="${m.color}"/><path d="M0 0H24" stroke="${m.line}" stroke-width="1.8"/></g>
    </g>
    <path d="${m.shape}"/>${m.detail}
  </svg>`;
}

export function updateCareLevels(menu,stats,translate){
  for(const [id,m] of Object.entries(meters)){
    const button=menu.querySelector('[data-func="'+id+'"]');
    if(!button)continue;
    const level=Math.max(0,Math.min(100,Math.round(stats?.[m.key])||0));
    const label=translate(m.label)+' '+level+'%';
    if(button.title===label)continue;
    button.title=label;
    button.setAttribute('aria-label',translate(m.action)+' · '+label);
    const fill=button.querySelector('[data-level]');
    const y=m.bottom-(m.bottom-m.top)*level/100;
    fill.setAttribute('transform','translate(0 '+y.toFixed(2)+')');
    fill.setAttribute('visibility',level?'visible':'hidden');
  }
}
