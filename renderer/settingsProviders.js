// The picker is deliberately local. Listing a provider, entering a key and
// choosing a model never send the credential, prompt or pet data anywhere.
// Catalogs checked against the provider model and pricing pages 2026-12-28.
// https://docs.bigmodel.cn/cn/guide/start/model-overview
// https://docs.bigmodel.cn/cn/guide/start/pricing
// https://api-docs.deepseek.com/quick_start/pricing
// https://developers.openai.com/api/docs/models/gpt-5.4-mini
// https://platform.claude.com/docs/en/about-claude/models/overview
export const providers = {
  glm: {title:'智谱开放平台',short:'GLM',note:'有免费模型',
    url:'https://open.bigmodel.cn/api/paas/v4',keys:'https://open.bigmodel.cn/usercenter/apikeys',
    models:['glm-4.7-flash','glm-4.5-flash','glm-5.3-flash','glm-5.4'],free:['glm-4.7-flash','glm-4.5-flash']},
  deepseek:{title:'DeepSeek',short:'DS',note:'按量计费',url:'https://api.deepseek.com',
    keys:'https://platform.deepseek.com/api_keys',models:['deepseek-flash','deepseek-v4-pro']},
  openai:{title:'OpenAI',short:'AI',note:'按量计费',url:'https://api.openai.com/v1',
    keys:'https://platform.openai.com/api-keys',models:['gpt-5.4-mini','gpt-5.5']},
  claude:{title:'Claude',short:'C',note:'按量计费',url:'https://api.anthropic.com',
    keys:'https://platform.claude.com/settings/keys',protocol:'anthropic',
    models:['claude-haiku-5-5','claude-sonnet-5-6','claude-opus-5-6']},
  openrouter:{title:'OpenRouter',short:'OR',note:'免费路由',url:'https://openrouter.ai/api/v1',
    keys:'https://openrouter.ai/settings/keys',models:['openrouter/free'],free:['openrouter/free']},
  local:{title:'Ollama',short:'PC',note:'本机运行',url:'http://127.0.0.1:11434/v1',models:['qwen3:4b','qwen3:8b']},
  custom:{title:'自定义',short:'+',note:'填写服务地址',models:[]}
};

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
  const sameService=()=>serviceKey(base.value)===serviceKey(readConfig().llm?.baseUrl);
  const canReuse=()=>sameService()&&readConfig().hasKey&&!erase.checked;
  const registered=()=>readConfig().llm?.configured||readConfig().hasKey||readConfig().llm?.enabled;
  function mark(){
    for(const button of $('providerChoices').children)
      button.setAttribute('aria-pressed',String(!!registered()&&button.dataset.provider===identifyProvider(readConfig().llm||{},touch)));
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
      const target=page===0?$('providerChoices').querySelector('[aria-pressed=true]')||$('providerChoices').firstElementChild:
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
    $('presetHint').textContent=id==='glm'?'可使用智谱开放平台的密钥，免费额度以平台为准。':
      id==='local'?'请先启动 Ollama，并填写本机已安装的模型名。':
      id==='openrouter'&&api.authorizeRouter?'可用密钥，也可以在下方登录授权。':
      custom?'服务无需验证时可留空。':'需要你自己的服务密钥，使用时可能产生费用。';
    $('getModelKey').hidden=!p.keys;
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
    $('costHint').textContent=p.free?.includes(model.value)?
      '服务商列为免费，受限时不会自动改用付费模型。':id==='local'?'请先启动 Ollama，并填写本机已安装的模型名。':
      '测试会发送一条简短请求，可能产生少量费用。请先确认服务地址。';
    $('costHint').classList.toggle('free',!!p.free?.includes(model.value));
    describeEffort();
  }
  function showModels(){
    const id=providerId(), p=providers[id];
    $('checkpoint').textContent=base.value;
    choices.replaceChildren();
    for(const name of p.models){
      const label=p.free?.includes(name)?name+' · '+window.qpetI18n.t('免费'):name;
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
    $('inContext').value=llm.contextSize||8192;
    $('inAutoSec').value=c.autonomySeconds||45;
    $('inSleepAuto').value=c.sleepAutonomyMinutes??45;
    key.value='';
    $('eraseModelKey').checked=$('replaceRouter').checked=false;
    $('advancedModel').open=false;
    select.value=identifyProvider(llm,touch);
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
      $('inContext').value=existing?old.contextSize||8192:8192;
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
    icon.setAttribute('aria-hidden','true');
    icon.textContent=provider.short;
    title.textContent=provider.title;note.textContent=provider.note;
    button.append(icon,title,note);
    button.onclick=()=>choose(id);
    $('providerChoices').append(button);
  }
  select.onchange=()=>choose(select.value);
  choices.onchange=()=>{
    model.value=choices.value;
    $('otherModelRow').hidden=!!choices.value;
    if(!model.value)model.focus();
    cost();
  };
  const revise=()=>{
    if(providerId()!=='custom')select.value=identifyProvider(current(),touch);
    showCredentials();
    cost();
  };
  model.oninput=cost;
  proto.onchange=revise;
  base.oninput=()=>{key.value='';revise();};
  key.oninput=()=>{if(key.value)erase.checked=false;};
  erase.onchange=()=>{if(erase.checked)key.value='';showCredentials();};
  $('getModelKey').onclick=async()=>{
    const id=providerId(), address=providers[id].keys;
    if(!address)return;
    try {
      await navigator.clipboard.writeText(address);
      feedback.textContent='已复制密钥申请页地址，请在浏览器中打开。';
    }catch{
      feedback.textContent=address;
    }
  };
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
    // Never forward a half-entered credential or an unconfirmed destination
    // when someone returns to a different tab and saves their pet's outfit.
    incomplete:()=>editing&&(page!==2||!model.value.trim()),
    finish:()=>{editing=false;accepted=false;showCredentials();mark();}
  };
}
