// The picker is deliberately local. Listing a provider, entering a key and
// choosing a model never send the credential, prompt or pet data anywhere.
// Run npm run check:providers before release. Key pages live in shared/providerPages.js.
// https://docs.bigmodel.cn/cn/guide/start/model-overview
// https://docs.bigmodel.cn/cn/guide/start/pricing
// https://api-docs.deepseek.com/quick_start/pricing
// https://developers.openai.com/api/docs/models/gpt-5.4-mini
// https://platform.claude.com/docs/en/about-claude/models/overview
export const providers = {
  glm: {title:'智谱开放平台',short:'GLM',note:'有免费模型',
    url:'https://open.bigmodel.cn/api/paas/v4',
    hint:'登录后创建「标准 API Key」。编程套餐的密钥不能用于此接口。',
    models:['glm-4.7-flash','glm-5.3-flash','glm-5.4'],free:['glm-4.7-flash']},
  siliconflow:{title:'硅基流动',short:'SF',note:'有免费模型',url:'https://api.siliconflow.cn/v1',
    hint:'登录中国站并完成实名认证，即可使用免费模型。带 Pro/ 前缀的版本另行计费。',
    models:['Qwen/Qwen3-8B','Qwen/Qwen3.5-4B','Qwen/Qwen2.5-7B-Instruct'],
    free:['Qwen/Qwen3-8B','Qwen/Qwen3.5-4B','Qwen/Qwen2.5-7B-Instruct']},
  doubao:{title:'豆包 · 火山方舟',short:'DB',note:'新人试用',url:'https://ark.cn-beijing.volces.com/api/v3',
    hint:'先登录火山方舟查看额度。符合条件的新用户可先开启「安心体验模式」，再创建方舟密钥。',
    models:['doubao-seed-2-0-mini-260428','doubao-seed-2-0-lite-260428'],
    cost:'推理额度按模型计算。安心体验模式下用完即停，已开通付费服务的账号可能产生费用。'},
  modelscope:{title:'魔搭社区',short:'MS',note:'每日体验额度',url:'https://api-inference.modelscope.cn/v1',
    hint:'绑定已实名的阿里云账号，每日登录领取魔粒。用魔搭访问令牌试用，额度和可用模型会变动。',
    models:['Qwen/Qwen3.5-35B-A3B','ZhipuAI/GLM-4.7-Flash','MiniMax/MiniMax-M3'],
    cost:'测试和自主陪伴都会消耗魔粒，请先查看今日余量。'},
  bailian:{title:'阿里云百炼',short:'QW',note:'新人试用',url:'https://dashscope.aliyuncs.com/compatible-mode/v1',
    hint:'使用北京地域密钥。新用户实名开通后可查看试用额度，建议先开启「免费额度用完即停」。',
    models:['qwen-flash','qwen-plus'],
    cost:'请先确认该模型有剩余额度。未开启「用完即停」时，超额或到期后会按量计费。'},
  deepseek:{title:'DeepSeek',short:'DS',note:'按量计费',url:'https://api.deepseek.com',
    models:['deepseek-flash','deepseek-v4-pro']},
  minimax:{title:'MiniMax',short:'MM',note:'按量计费',url:'https://api.minimax.cn/v1',
    hint:'登录 MiniMax 中国站，在「接口密钥」中创建按量付费密钥。',
    models:['MiniMax-M3.1-Flash','MiniMax-M4','MiniMax-M4-Highspeed']},
  kimi:{title:'Kimi',short:'K',note:'按量计费',url:'https://api.moonshot.cn/v1',
    models:['kimi-k3.2-flash','kimi-k3.1-pro']},
  openai:{title:'OpenAI',short:'AI',note:'按量计费',url:'https://api.openai.com/v1',
    models:['gpt-5.4-mini','gpt-5.5']},
  claude:{title:'Claude',short:'C',note:'按量计费',url:'https://api.anthropic.com',
    protocol:'anthropic',
    models:['claude-haiku-5-5','claude-sonnet-5-6','claude-opus-5-6']},
  xai:{title:'xAI · Grok',short:'xAI',note:'按量计费',url:'https://api.x.ai/v1',
    hint:'请先确认所在地区支持 xAI API，再登录控制台创建密钥并查看计费。',models:['grok-4.7','grok-4.6','grok-4.3']},
  openrouter:{title:'OpenRouter',short:'OR',note:'免费路由',url:'https://openrouter.ai/api/v1',
    models:['openrouter/free'],free:['openrouter/free']},
  local:{title:'Ollama',short:'PC',note:'本机运行',url:'http://127.0.0.1:11434/v1',models:['qwen3:4b','qwen3:8b']},
  custom:{title:'自定义',short:'+',note:'填写服务地址',models:[]}
};

// Native windows use the labels published for these exact endpoints.
// Routers and aliases with a variable backend deliberately stay unknown.
const windows={
  glm:{'glm-4.7-flash':'200K'},
  deepseek:{'deepseek-flash':'1M','deepseek-v4-pro':'1M'},
  openai:{'gpt-5.4-mini':'400K'},
  kimi:{'kimi-k3.2-flash':'1M','kimi-k3.1-pro':'1M'},
  claude:{'claude-haiku-5-5':'1M','claude-sonnet-5-6':'1M','claude-opus-5-6':'1M'}
};
export function nativeCapacity(id,model){
  return Object.hasOwn(windows,id)&&Object.hasOwn(windows[id],model)?windows[id][model]:'';
}
export function modelSize(id,model){
  return nativeCapacity(id,model)?(id==='glm'?16384:32768):8192;
}
// Keep only built-in, public IDs on disk. A custom URL can contain private
// path segments, and a private deployment can reveal its owner's name.
export function savedChoices(store){
  const custom=new Map(),key='qpet.picker.v2';
  let saved={};
  try{saved=JSON.parse(store?.getItem(key))||{};}catch{}
  function entry(id,model,host){
    if(!Object.hasOwn(providers,id)||!providers[id].models.includes(model)){
      const customKey=JSON.stringify([id,model,host]);
      if(!custom.has(customKey))custom.set(customKey,{});
      return custom.get(customKey);
    }
    return saved[id+'/'+model]||={};
  }
  function remember(){try{store?.setItem(key,JSON.stringify(saved));}catch{}}
  return {
    get(id,model,host){return entry(id,model,host).size||modelSize(id,model);},
    set(id,model,host,size){
      if(!Number.isInteger(size)||size<2048||size>128000||!model)return;
      entry(id,model,host).size=size;
      remember();
    },
    assess(id,model,result){
      if(!providers[id]?.models.includes(model))return;
      const data=entry(id,model);
      if(result?.ok&&result.understood&&result.elapsed>=0&&result.elapsed<=3500)data.passed=Date.now();
      else delete data.passed;
      remember();
    },
    recommended(id,model){
      const stamp=entry(id,model).passed;
      return !!stamp&&Date.now()>=stamp&&Date.now()-stamp<7*86400000;
    }
  };
}

export const serviceKey = value => (value||'').trim().replace(/\/+$/,'');
export function identifyProvider(llm,touch) {
  return Object.keys(providers).find(id=>{
    const p=providers[id];
    return (!touch||id!=='local')&&p.url===serviceKey(llm.baseUrl)&&
      (p.protocol||'openai')===(llm.protocol||'openai');
  })||'custom';
}
export function acceptableService(value,touch){
  try{
    const url=new URL(value);
    return !url.username&&!url.password&&!url.search&&!url.hash&&
      (url.protocol==='https:'||!touch&&url.protocol==='http:');
  }catch{return false;}
}

const $=id=>document.getElementById(id);
const input=id=>$(id).value.trim();
const current=()=>({baseUrl:input('inBaseUrl'),protocol:input('inProtocol'),model:input('inModel')});
const providerId=()=>input('inProvider');
export function setupProviders(api,boot,readConfig,describeEffort) {
  const form=$('modelForm'), feedback=$('modelFeedback'), key=$('inApiKey'), enable=$('inLlmEnabled');
  const erase=$('eraseModelKey'), router=$('quickRouter'), select=$('inProvider');
  const model=$('inModel'), choices=$('presetModel'), next=$('modelNext');
  const base=$('inBaseUrl'), proto=$('inProtocol'), touch=boot.config.capabilities.touch;
  let page=0,editing=false,accepted=false;
  let storage;
  try{storage=window.localStorage;}catch{}
  const history=savedChoices(storage);
  const context=$('inContext');
  function rememberSize(){history.set(providerId(),model.value,base.value,Number(context.value));}
  function loadSize(){context.value=history.get(providerId(),model.value,base.value);}
  context.onchange=rememberSize;
  const sameService=()=>serviceKey(base.value)===serviceKey(readConfig().llm?.baseUrl);
  const canReuse=()=>sameService()&&readConfig().hasKey&&!erase.checked;
  const registered=()=>readConfig().llm?.configured||readConfig().hasKey||readConfig().llm?.enabled;
  function mark(){
    for(const button of $('providerChoices').querySelectorAll('[data-provider]')){
      button.setAttribute('aria-pressed',String(!!registered()&&button.dataset.provider===identifyProvider(readConfig().llm||{},touch)));
      const id=button.dataset.provider;
      const passed=providers[id].models.find(name=>history.recommended(id,name));
      const badge=button.querySelector('em');
      badge.hidden=!passed;
      badge.title=passed?passed+' · '+window.qpetI18n.t('中文纠正和动作测试通过，响应及时。'):'';
    }
  }
  function changePage(n,scroll=true){
    page=n;
    for(const [index,step] of [...$('modelSteps').children].entries()){
      if(index===page)step.setAttribute('aria-current','step');
      else step.removeAttribute('aria-current');
      step.classList.toggle('complete',index<page);
    }
    for(const [index,id] of ['providers','modelCredentials','modelChoice'].entries())$(id).hidden=index!==page;
    $('modelBack').hidden=!page;
    next.hidden=page!==1;
    $('testModel').hidden=page!==2;
    $('modelEnableRow').hidden=!registered()&&page!==2;
    feedback.textContent='';
    if(page===0)mark();
    if(scroll&&form.open&&!$('brain').hidden){
      $('modelSteps').scrollIntoView({block:'nearest'});
      const target=page===0?$('providerChoices').querySelector('[aria-pressed=true]')||$('providerChoices').querySelector('button'):
        page===1?$('customHost').hidden?key:base:$('presetModelRow').hidden?model:choices;
      // Leave the phone keyboard down until a text field is explicitly tapped.
      if(!touch)target?.focus({preventScroll:true});
    }
  }
  function showCredentials(){
    const id=providerId(), p=providers[id], custom=id==='custom', saved=canReuse();
    $('customHost').hidden=!custom;
    $('chosenProvider').textContent=p.title;
    $('serviceDomain').textContent=custom?'':p.url;
    $('presetHint').textContent=p.hint||(id==='local'?'请先启动 Ollama，并填写本机已安装的模型名。':
      id==='openrouter'&&api.authorizeRouter?'可用密钥，也可以在下方登录授权。':
      custom?'服务无需验证时可留空。':'需要你自己的服务密钥，使用时可能产生费用。');
    const pages=window.QPetProviderPages[id];
    $('modelLinks').hidden=!pages?.keys;
    $('openModelQuota').hidden=!pages?.quota;
    $('openModelGuide').hidden=!pages?.guide;
    const allowErase=readConfig().hasKey&&(sameService()||custom||id==='local');
    $('eraseKeyRow').hidden=!allowErase;
    if(!allowErase)erase.checked=false;
    key.placeholder=saved?'已保存（留空保持不变）':custom||id==='local'?'可选':'API Key';
    $('keyHint').textContent=!boot.safeStorage?'安全存储不可用。新填写的密钥仅在本次启动有效，本机进度与对话未加密。':
      saved?'已用系统安全存储加密保存密钥。':'';
    router.hidden=id!=='openrouter'||!api.authorizeRouter||!boot.config.capabilities.remoteChat;
    $('effortGroup').hidden=proto.value==='anthropic';
    describeEffort();
  }
  function cost(){
    const id=providerId(), p=providers[id];
    const cap=nativeCapacity(id,model.value);
    $('nativeCapacity').textContent=window.qpetI18n.t('模型容量')+' · '+(cap||window.qpetI18n.t('未确认'));
    $('costHint').textContent=p.free?.includes(model.value)?
      '服务商列为免费，受限时不会自动改用付费模型。':id==='local'?'请先启动 Ollama，并填写本机已安装的模型名。':
      p.cost||'测试会发送一条简短请求，可能产生少量费用。请先确认服务地址。';
    $('costHint').classList.toggle('free',!!p.free?.includes(model.value));
    describeEffort();
  }
  function showModels(){
    const id=providerId(), p=providers[id];
    $('checkpoint').textContent=base.value;
    choices.replaceChildren();
    for(const name of p.models){
      const label=[name,p.free?.includes(name)&&window.qpetI18n.t('免费'),history.recommended(id,name)&&window.qpetI18n.t('本机推荐')].filter(Boolean).join(' · ');
      choices.add(new Option(label,name));
    }
    choices.add(new Option(window.qpetI18n.t('其他模型'),''));
    choices.value=p.models.includes(model.value)?model.value:'';
    $('presetModelRow').hidden=!p.models.length;
    $('otherModelRow').hidden=!!choices.value;
    cost();
  }
  function restore(){
    const c=readConfig(), llm=c.llm||{};
    base.value=llm.baseUrl||'';
    proto.value=llm.protocol==='anthropic'?'anthropic':'openai';
    model.value=llm.model||'';
    enable.checked=!!llm.enabled;
    $('inEffort').value=window.QPetResonance.effort(llm);
    $('inContext').value=llm.contextSize||modelSize(identifyProvider(llm,touch),llm.model);
    $('inAutoSec').value=c.autonomySeconds||45;
    $('inSleepAuto').value=c.sleepAutonomyMinutes??45;
    key.value='';
    $('eraseModelKey').checked=$('replaceRouter').checked=false;
    $('advancedModel').open=false;
    select.value=identifyProvider(llm,touch);
    if(registered())rememberSize();
    editing=accepted=false;
    showCredentials();
    changePage(0,false);
  }
  function choose(id){
    const p=providers[id];
    if(!p||touch&&id==='local')return;
    const old=readConfig().llm||{};
    const existing=registered()&&identifyProvider(old,touch)===id;
    const keepDraft=editing&&identifyProvider(current(),touch)===id;
    if(!keepDraft){
      accepted=false;
      key.value='';
      erase.checked=$('replaceRouter').checked=false;
      base.value=existing?old.baseUrl:p.url||'';
      model.value=existing?old.model:p.models[0]||'';
      proto.value=existing?old.protocol||'openai':p.protocol||'openai';
      $('inEffort').value=existing?window.QPetResonance.effort(old):'auto';
      context.value=existing?old.contextSize||modelSize(id,old.model):history.get(id,model.value,base.value);
    }
    select.value=id;
    $('routerResult').textContent='';
    editing=true;
    showCredentials();
    changePage(1);
  }
  for(const [id,provider] of Object.entries(providers)){
    if(touch&&id==='local')continue;
    select.add(new Option(provider.title,id));
    const button=document.createElement('button'), icon=document.createElement('i'),
      title=document.createElement('b'),note=document.createElement('small');
    button.type='button';
    button.dataset.provider=id;
    if(provider.free?.length)button.classList.add('free');
    icon.setAttribute('aria-hidden','true');
    icon.textContent=provider.short;
    title.textContent=provider.title;note.textContent=provider.note;
    const badge=document.createElement('em');
    badge.textContent='本机推荐';badge.hidden=true;
    title.append(badge);
    const body=document.createElement('span'),row=document.createElement('div');
    body.append(title,note);button.append(icon,body);
    button.onclick=()=>choose(id);
    row.append(button);
    if(window.QPetProviderPages[id]?.login){
      const login=document.createElement('button');
      login.type='button';login.className='providerLogin';login.textContent='注册或登录';
      login.onclick=()=>{choose(id);modelPage('login');};
      row.append(login);
    }
    $('providerChoices').append(row);
  }
  select.onchange=()=>choose(select.value);
  choices.onchange=()=>{
    model.value=choices.value;
    loadSize();
    $('otherModelRow').hidden=!!choices.value;
    if(!model.value)model.focus();
    cost();
  };
  const revise=()=>{
    if(providerId()!=='custom')select.value=identifyProvider(current(),touch);
    loadSize();
    showCredentials();
    cost();
  };
  model.oninput=()=>{loadSize();cost();};
  proto.onchange=revise;
  base.oninput=()=>{key.value='';revise();};
  key.oninput=()=>{if(key.value)erase.checked=false;};
  erase.onchange=()=>{if(erase.checked)key.value='';showCredentials();};
  async function modelPage(page,copy=false){
    const id=providerId(), address=window.QPetProviderPages[id]?.[page];
    if(!address)return;
    feedback.textContent='';
    try {
      if(copy)await navigator.clipboard.writeText(address);
      else if(!await api.openProviderPage(id,page))throw Error('No browser');
      if(copy&&id===providerId())feedback.textContent='已复制密钥申请页地址，请在浏览器中打开。';
    }catch{
      if(id===providerId())feedback.textContent=address;
    }
  }
  $('getModelKey').onclick=()=>modelPage('keys',true);
  $('openModelLogin').onclick=()=>modelPage('login');
  $('openModelKey').onclick=()=>modelPage('keys');
  $('openModelGuide').onclick=()=>modelPage('guide');
  $('openModelQuota').onclick=()=>modelPage('quota');
  next.onclick=()=>{
    if(!acceptableService(base.value,touch)){
      feedback.textContent=touch?'请使用不含参数和密码的 HTTPS 服务地址':'请检查服务地址';
      base.focus();return;
    }
    if(!key.value.trim()&&!canReuse()&&!['custom','local'].includes(providerId())&&!erase.checked){
      feedback.textContent='请填写服务密钥';key.focus();return;
    }
    if(!accepted)enable.checked=!erase.checked;
    accepted=true;
    showModels();
    changePage(2);
  };
  key.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();next.click();}};
  $('modelBack').onclick=()=>{
    if(page<1)return;
    editing=true;
    changePage(page-1);
  };
  $('discardModel').onclick=()=>{restore();form.open=false;};
  $('editModel').onclick=()=>{form.open=!form.open;};
  form.ontoggle=()=>{
    $('editModel').textContent=form.open?'收起':'配置模型';
    $('editModel').setAttribute('aria-expanded',String(form.open));
  };
  window.addEventListener('qpet-language',()=>{if(page===2)showModels();});
  restore();
  return {
    restore,mark,
    assess(result){history.assess(providerId(),model.value,result);showModels();mark();},
    // Never forward a half-entered credential or an unconfirmed destination
    // when someone returns to a different tab and saves their pet's outfit.
    incomplete:()=>editing&&(page!==2||!model.value.trim()),
    finish:()=>{rememberSize();editing=false;accepted=false;showCredentials();mark();}
  };
}
