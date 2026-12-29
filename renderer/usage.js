import {identifyProvider,nativeCapacity} from './settingsProviders.js';
const t=s=>window.qpetI18n.t(s);
const phrase=(key,...args)=>window.qpetI18n.format(key,...args);
let language,fmt,percent;
function setFormats(){
  if(language===window.qpetI18n.lang)return;
  language=window.qpetI18n.lang;
  fmt=new Intl.NumberFormat(language);
  percent=new Intl.NumberFormat(language,{style:'percent',minimumFractionDigits:1,maximumFractionDigits:1});
}
const node=(tag,content,cls='')=>{
  const el=document.createElement(tag);
  if(content!==undefined)el.textContent=content;
  if(cls)el.className=cls;
  return el;
};
const value=(row,key)=>!row.known[key]?t('服务商未返回'):(row.known[key]===row.requests?'':'≥ ')+fmt.format(row[key]);
const ratio=(v,base)=>base>0?percent.format(v/base):t('服务商未返回');
const requests=n=>n===1?t('1 次请求'):phrase('{0} 次请求',fmt.format(n));
const labels={test:'测试连接',chat:'对话',compact:'记忆整理',awake:'自主陪伴',sleep:'睡眠整理',wake:'唤醒',reminder:'关心'};
function meter(label,text,n){
  const row=node('div',undefined,'meter');
  row.append(node('span',label),node('b',text));
  if(Number.isFinite(n)){
    const bar=node('progress');
    bar.setAttribute('aria-label',label);
    bar.max=1;bar.value=n;
    row.append(bar);
  }
  return row;
}
// Values are the measured totals for disjoint intervals, not running sums.
// A missing measurement breaks the line. Blank hours really had no requests.
function history(w,previous){
  const buckets=w.buckets, n=buckets.length;
  const svg=(name,attrs={})=>{
    const el=document.createElementNS('http://www.w3.org/2000/svg',name);
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
    return el;
  };
  const pane=node('div',undefined,'usage-plot');
  const heading=node('div',undefined,'plot-labels');
  const graph=svg('svg',{viewBox:'0 0 364 100','aria-hidden':'true'});
  const top=Math.max(1,...buckets.map(b=>Math.max(b.input,b.output)));
  const x=i=>12+340*i/(n-1), y=v=>92-v*82/top;
  heading.append(node('span',n===24?'每小时':'每 24 小时'),node('span','输入','in-line'),node('span','输出','out-line'),
    node('span','刻度上限 '+fmt.format(top)));
  for(let i=0;i<=2;i++)graph.append(svg('path',{d:'M 12 '+(10+i*41)+' h 340',stroke:'#d9ded4','stroke-dasharray':i===2?'0':'3 3'}));
  for(const [key,color] of [['input','#287c72'],['output','#b36139']]){
    let path='',draw=false;
    buckets.forEach((b,i)=>{
      if(b.requests&&!b.known[key]){draw=false;return;}
      path+=(draw?'L':'M')+x(i)+' '+y(b[key])+' ';
      draw=true;
      if(b.requests)graph.append(svg('circle',{cx:x(i),cy:y(b[key]),r:key==='input'?3.3:2.6,fill:color}));
    });
    graph.append(svg('path',{d:path,stroke:color,'stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round',fill:'none'}));
  }
  const cursor=svg('path',{stroke:'#514941','stroke-width':'1.1','stroke-dasharray':'3 2'});
  graph.append(cursor);
  const readout=node('div',undefined,'plot-readout');
  const slider=node('input');
  Object.assign(slider,{type:'range',min:0,max:n-1,step:1,value:n-1});
  slider.setAttribute('aria-label','分时段查看输入与输出');
  const format=new Intl.DateTimeFormat(document.documentElement.lang,{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function show(i){
    const b=buckets[i];
    cursor.setAttribute('d','M '+x(i)+' 2 v 96');
    const text=[phrase('截至 {0}',format.format(b.end)),...(b.requests?
      [requests(b.requests),t('输入')+' '+value(b,'input'),t('输出')+' '+value(b,'output')]:[t('无请求')])].join(' · ');
    slider.value=i;
    slider.setAttribute('aria-valuetext',text);
    readout.textContent=text;
  }
  slider.oninput=()=>show(Number(slider.value));
  graph.onpointerdown=graph.onpointermove=e=>{
    if(e.type==='pointermove'&&e.pointerType!=='mouse'&&!e.buttons)return;
    const rect=graph.getBoundingClientRect();
    show(Math.max(0,Math.min(n-1,Math.round(((e.clientX-rect.left)/rect.width*364-12)*(n-1)/340))));
  };
  show(previous!=null&&previous>=0&&previous<n?Number(previous):n-1);
  pane.append(heading,graph,slider,readout);
  return pane;
}
export function setupUsage(api,watchPanel,current=()=>null){
  if(!api.usage)return;
  const root=document.querySelector('#usage');
  const panel=document.querySelector('#brain');
  let index=0,report;
  function render(previous){
    if(!report)return;
    setFormats();
    const tabs=node('div',undefined,'usage-tabs');
    tabs.append(node('strong','Token 用量'));
    for(const [i,w] of report.windows.entries()){
      const b=node('button','近 '+w.days+' 天');
      b.setAttribute('aria-pressed',String(i===index));
      b.onclick=()=>{index=i;render();};
      tabs.append(b);
    }
    const open=root.querySelector('details')?.open;
    root.replaceChildren(tabs);
    const w=report.windows[index];
    if(!w.requests) {
      root.append(node('p','暂无数据。调用模型后会在这里显示用量。','hint'));
      return;
    }
    const fields=node('div',undefined,'usage-fields');
    for(const [k,title] of [['input','输入'],['output','输出'],['total','合计'],['requests','请求次数']]){
      const stat=node('div');
      stat.append(node('small',title),node('strong',k==='requests'?fmt.format(w.requests):value(w,k)));
      fields.append(stat);
    }
    root.append(fields);
    if(w.buckets?.length && (w.known.input||w.known.output))root.append(history(w,previous));
    const l=report.latest;
    const fraction=l?.input!=null&&l.limit?l.input/l.limit:null;
    const text=fraction===null?'服务商未返回':fmt.format(l.input)+' / '+fmt.format(l.limit)+' · '+ratio(l.input,l.limit);
    const llm=current();
    const cap=llm&&nativeCapacity(identifyProvider(llm,false),llm.model);
    if(llm?.model){
      const summary=node('div',undefined,'hint'),name=node('span',llm.model);
      name.translate=false;
      summary.append(name,' · ',node('span','模型容量'),' ',cap||t('未确认'));
      root.append(summary);
    }
    root.append(meter('本次输入 / 本地上限',text,fraction),
      meter('输入缓存命中率',ratio(w.cached,w.base),w.base?w.cached/w.base:null));
    const desc=node('details');
    desc.open=!!open;
    desc.append(node('summary','按模型和用途查看'));
    for(const g of w.groups){
      const line=node('div',undefined,'usage-row');
      const model=node('span',g.model||t('未知模型'));
      model.translate=false;
      const source=node('span');
      source.append(model,' · ',node('span',labels[g.kind]||g.kind));
      const tokens=value(g,'total');
      const amount=!g.known.total?tokens:tokens==='1'?phrase('1 Token'):phrase('{0} Token',tokens);
      const missing=g.requests-g.known.cached;
      const amountNode=node('span',requests(g.requests)+' · '+amount);
      const coverage=missing?' · '+phrase('缺少缓存数据 {0} 次',fmt.format(missing)):'';
      amountNode.append(document.createElement('br'),node('small',t('输入缓存命中率')+' '+ratio(g.cached,g.base)+coverage));
      line.append(source,amountNode);
      desc.append(line);
    }
    root.append(desc);
    const note=['按最近 '+24*w.days+' 小时统计。上下文按当前模型最近一次输入与当时配置上限计算。'];
    if(w.known.total!==w.requests||w.known.input!==w.requests||w.known.output!==w.requests)
      note.push('仅统计服务返回的用量。≥ 表示部分请求缺少数据。');
    if(w.known.cached>0)note.push(phrase('缓存覆盖 {0} / {1} 次请求，命中部分已计入输入。',
      fmt.format(w.known.cached),fmt.format(w.requests)));
    note.push('费用以服务商账单为准。');
    if(report.unsaved)note.push('部分统计未能写入本机。');
    const help=node('p',undefined,'hint');
    for (const sentence of note)help.append(node('span',sentence),' ');
    root.append(help);
  }
  window.addEventListener('qpet-language',()=>{
    // Refresh units, decimals and the local calendar without asking for the
    // history again or moving the selected hour to the end of the graph.
    if(report&&root.querySelector('.usage-tabs'))render(root.querySelector('.usage-plot input')?.value);
  });
  let revision=0;
  const active=watchPanel(panel,load);
  async function load(){
    if(!active())return;
    const request=++revision;
    try{
      const latest=await api.usage();
      if(request!==revision||!active())return;
      report=latest;render();
    }catch{
      if(request===revision&&active())root.textContent='暂时无法读取本机统计。';
    }
  }
  api.onLlm?.(status=>{if(!status?.busy)load();});
}
