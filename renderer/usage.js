const fmt=new Intl.NumberFormat('zh-CN');
const node=(tag,content,cls='')=>{
  const el=document.createElement(tag);
  if(content!==undefined)el.textContent=content;
  if(cls)el.className=cls;
  return el;
};
const value=(row,key)=>!row.known[key]?'未提供':(row.known[key]===row.requests?'':'≥ ')+fmt.format(row[key]);
const ratio=(v,base)=>base>0?(100*v/base).toFixed(1)+'%':'未提供';
const labels={chat:'聊天',compact:'记忆整理',awake:'自主陪伴',sleep:'浅睡',wake:'唤醒',reminder:'关心'};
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
export function setupUsage(api){
  if(!api.usage)return;
  const root=document.querySelector('#usage');
  const panel=document.querySelector('#advancedModel');
  let index=0,report;
  function render(){
    if(!report)return;
    const tabs=node('div',undefined,'usage-tabs');
    tabs.append(node('strong','Token 用量'));
    for(const [i,w] of report.windows.entries()){
      const b=node('button','近 '+w.days+' 天');
      b.setAttribute('aria-pressed',String(i===index));
      b.onclick=()=>{index=i;render();};
      tabs.append(b);
    }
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
    const l=report.latest;
    const fraction=l?.input!=null&&l.limit?l.input/l.limit:null;
    const text=fraction===null?'未提供':fmt.format(l.input)+' / '+fmt.format(l.limit)+' · '+ratio(l.input,l.limit);
    root.append(meter('最近一次上下文',text,fraction),
      meter('输入缓存命中率',ratio(w.cached,w.base),w.base?w.cached/w.base:null));
    const desc=node('details');
    desc.append(node('summary','按模型和用途查看'));
    for(const g of w.groups){
      const line=node('div',undefined,'usage-row');
      line.append(node('span',(g.model||'未知模型')+' · '+(labels[g.kind]||g.kind)),
        node('span',g.requests+' 次 · '+value(g,'total')+' Token'));
      desc.append(line);
    }
    root.append(desc);
    const note=['按最近 '+24*w.days+' 小时统计。上下文按当前模型最近一次输入与当时配置上限计算。'];
    if(w.known.total!==w.requests||w.known.input!==w.requests||w.known.output!==w.requests)
      note.push('仅统计服务返回的用量。≥ 表示部分请求缺少数据。');
    if(w.known.cached>0)note.push('缓存覆盖 '+w.known.cached+' / '+w.requests+' 次请求，命中部分已计入输入。');
    note.push('费用以服务商账单为准。');
    if(report.unsaved)note.push('部分统计未能写入本机。');
    root.append(node('p',note.join(''),'hint'));
  }
  async function load(){
    if(!panel.open||document.hidden)return;
    try{report=await api.usage();render();}
    catch{root.textContent='暂时无法读取本机统计。';}
  }
  panel.addEventListener('toggle',load);
  api.onLlm?.(load);
  document.addEventListener('visibilitychange',load);
}
