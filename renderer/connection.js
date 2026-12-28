const $=selector=>document.querySelector(selector);

const presets={
  openrouter:['https://openrouter.ai/api/v1','openrouter/free','openai'],
  glm:['https://open.bigmodel.cn/api/paas/v4','glm-4.7-flash','openai'],
  deepseek:['https://api.deepseek.com','deepseek-flash','openai'],
  claude:['https://api.anthropic.com','claude-haiku-5-5','anthropic'],
  local:['http://127.0.0.1:11434/v1','qwen3:4b','openai']
};
const hint={
  openrouter:'使用自己的密钥，或在上方登录授权。免费模型和可用次数由服务商决定。',
  glm:'可使用智谱开放平台的密钥，免费额度以平台为准。',
  local:'请先启动 Ollama，并填写本机已安装的模型名。',
  cloud:'需要你自己的服务密钥，使用时可能产生费用。'
};
function reflectProvider(base,name,protocol){
  const preset=Object.keys(presets).find(id=>{
    const [url,model,mode]=presets[id];
    return url===base?.replace(/\/+$/,'')&&model===name&&mode===protocol;
  });
  $('#inProvider').value=preset||'custom';
  $('#presetHint').textContent=preset?(hint[preset]||hint.cloud):'';
  $('#effortGroup').hidden=protocol==='anthropic';
  describeEffort();
}

const levels = {
  light: '平时多些安静陪伴，遇到重要的事再请模型帮忙。',
  natural: '顺着你们的互动节奏，有时凑近撒个娇，有时陪你安静地忙。',
  deep: '更常回想你们最近的相处，留意你对上次邀请的回应。'
};

function describeLevel() {
  $('#resonanceHint').textContent = levels[$('#resonance :checked').value];
}

function describeEffort() {
  const effort = $('#inEffort').value;
  const hint = $('#effortHint');
  if (effort === 'default') hint.textContent = '由服务商决定推理强度。';
  else if (effort === 'auto') hint.textContent = '优先及时回应，遇到复杂情况再多想一想。无法识别的服务沿用其默认设置。';
  else {
    const llm = { effort, baseUrl: $('#inBaseUrl').value.trim(), model: $('#inModel').value.trim() };
    const mapped = window.QPetResonance.options(llm,'chat').reasoning_effort;
    const note = effort === 'medium' && mapped === 'high' ? '此模型会按高强度处理。' : '';
    hint.textContent = note+'较高的强度可能增加等待时间和用量。模型明确不支持所选强度时，会改用服务默认设置。';
  }
}

export function fillResonance(llm) {
  const selected = window.QPetResonance.profile(llm).id;
  for (const input of document.querySelectorAll('#resonance input')) input.checked = input.value === selected;
  $('#inEffort').value = window.QPetResonance.effort(llm);
  describeLevel();
  $('#inProtocol').value=llm.protocol==='anthropic'?'anthropic':'openai';
  reflectProvider(llm.baseUrl,llm.model,$('#inProtocol').value);
}

// Keep the model and its credential as one explicitly saved edit, separate
// from ordinary settings. Never echo the saved credential into the WebView.
export function connection(api,boot,watchPanel) {
  let status=boot.llmStatus||{}, config=boot.config;
  const form=$('#modelForm'), test=$('#testModel'),feedback=$('#modelFeedback');
  let expiry,authorizing=false;
  const authorize=$('#startRouter');
  const routerState=$('#routerResult');
  const replace=$('#replaceRouter');
  $('#quickRouter').hidden=!api.authorizeRouter||!config.capabilities.remoteChat;
  $('#inProvider [value=local]').hidden=!!config.capabilities.touch;
  function consent(){
    $('#replaceRouterRow').hidden=!config.hasKey;
    authorize.disabled=!authorizing&&config.hasKey&&!replace.checked;
    replace.disabled=authorizing;
  }
  replace.onchange=consent;
  consent();
  function resetCredential(){
    $('#inApiKey').value='';
    $('#eraseModelKey').checked=replace.checked=false;
    $('#inApiKey').placeholder=config.hasKey?'已保存（留空保持不变）':'可选';
    $('#keyHint').textContent=config.hasKey?(boot.safeStorage?'已用系统安全存储加密保存密钥。':'仅本次启动有效。'):'服务无需验证时可留空。';
  }
  authorize.onclick=async()=>{
    if(authorizing){
      await api.authorizeRouter('cancel');
      return;
    }
    if(config.hasKey&&!replace.checked)return;
    authorizing=true;
    const controls=[...form.querySelectorAll('input,select,button')].filter(e=>e!==authorize&&!e.disabled);
    controls.forEach(el=>{el.disabled=true;});
    consent();
    authorize.textContent='取消授权';
    feedback.textContent='';
    routerState.textContent='请在浏览器中完成授权，再回到 QPet。';
    try{
      const result=await api.authorizeRouter(config.hasKey?'replace':'new');
      if(!result?.llm?.freeOnly)throw Error();
      config=result;
      const {llm}=config;
      $('#inLlmEnabled').checked=llm.enabled;
      $('#inBaseUrl').value=llm.baseUrl;
      $('#inModel').value=llm.model;
      $('#inEffort').value='auto';
      $('#inProtocol').value='openai';
      reflectProvider(llm.baseUrl,llm.model,llm.protocol);
      resetCredential();
      routerState.textContent='授权成功，已启用免费模型。';
      const resultTest=await api.testLlm();
      if(!resultTest?.ok)routerState.textContent='已保存授权。免费服务暂时不可用，伙伴会先在本地陪你。';
    }catch{
      routerState.textContent='没有完成授权，原有连接保持不变。';
    }finally{
      authorizing=false;
      controls.forEach(el=>{el.disabled=false;});
      authorize.textContent='用 OpenRouter 免费连接';
      view();
      consent();
    }
  };
  const active=watchPanel($('#brain'),view,()=>clearTimeout(expiry));
  function view(){
    clearTimeout(expiry);
    if(!active())return;
    const conf=config.llm||{}, known=conf.configured||conf.enabled||config.hasKey;
    const remaining=status.connectedUntil-Date.now();
    const alive=conf.enabled&&status.ready&&remaining>0;
    if(alive)expiry=setTimeout(view,Math.min(2147483647,remaining+12));
    const error=conf.enabled&&status.lastError;
    $('#modelLamp').dataset.status=alive?'online':error?'error':conf.enabled?'waiting':'off';
    $('#modelState').textContent=!conf.enabled?(known?'已关闭 · 本地陪伴':'未配置 · 本地陪伴'):
      status.busy?'正在连接…':alive?'已连接':error?'连接失败 · 本地陪伴':'等待连接';
    const title=$('#modelName');
    if(!known)title.textContent='离线也能互动和玩耍';
    else{
      const name=document.createElement('span');
      name.translate=false;name.textContent=conf.model||'';
      title.replaceChildren(name);
      if(error){
        const reason=document.createElement('span');
        reason.textContent=error;
        title.append(' · ',reason);
      }
    }
    $('#invitationRow').hidden=!!known;
    $('#eraseKeyRow').hidden=!config.hasKey;
    consent();
  }
  function draft(){
    if(!config.capabilities.remoteChat)return {};
    if(authorizing)throw Error('请先完成或取消授权');
    const patch={llm:{
      enabled:$('#inLlmEnabled').checked,protocol:$('#inProtocol').value,baseUrl:$('#inBaseUrl').value.trim(),
      resonance:$('#resonance :checked').value,effort:$('#inEffort').value,
      model:$('#inModel').value.trim(),contextSize:Number($('#inContext').value)||8192},
      autonomySeconds:Number($('#inAutoSec').value)||45,sleepAutonomyMinutes:Number($('#inSleepAuto').value)
    };
    const {llm}=patch,key=$('#inApiKey').value.trim();
    if(key||$('#eraseModelKey').checked)patch.modelKey=key;
    const moved=llm.baseUrl.replace(/\/+$/,'')!==(config.llm?.baseUrl||'').replace(/\/+$/,'');
    if(llm.enabled&&(!llm.model||!llm.baseUrl))throw Error('请填写服务地址和模型名');
    if(config.llm?.freeOnly&&!('modelKey' in patch)&&(moved||llm.model!==presets.openrouter[1]||llm.protocol!=='openai'))
      throw Error('授权的免费连接只能使用免费路由，更换服务请另填密钥');
    if(moved&&config.hasKey&&patch.modelKey===undefined)throw Error('服务地址已更改，请重新输入密钥或勾选清除密钥');
    return patch;
  }
  api.onLlm?.(s=>{status=s||{};view();});
  api.onConfig(c=>{config=c;view();});
  if(config.capabilities.touch)$('#inBaseUrl').placeholder='https://服务地址/v1';
  $('#resonance').onchange=describeLevel;
  $('#inEffort').onchange=describeEffort;
  const sync=()=>reflectProvider($('#inBaseUrl').value.trim(),$('#inModel').value.trim(),$('#inProtocol').value);
  $('#inModel').oninput=$('#inProtocol').onchange=sync;
  $('#inBaseUrl').oninput=()=>{$('#inApiKey').value='';sync();};
  $('#inProvider').onchange=()=>{
    const preset=presets[$('#inProvider').value];
    if(!preset){$('#presetHint').textContent='';return;}
    if($('#inBaseUrl').value!==preset[0])$('#inApiKey').value='';
    [$('#inBaseUrl').value,$('#inModel').value,$('#inProtocol').value]=preset;
    $('#inEffort').value='auto';
    $('#eraseModelKey').checked=false;
    feedback.textContent=routerState.textContent='';
    sync();
  };
  $('#editModel').onclick=()=>{form.open=!form.open;};
  form.ontoggle=()=>{
    $('#editModel').textContent=form.open?'收起':'配置模型';
    $('#editModel').setAttribute('aria-expanded',String(form.open));
  };
  $('#inApiKey').oninput=()=>{if($('#inApiKey').value)$('#eraseModelKey').checked=false;};
  $('#eraseModelKey').onchange=()=>{if($('#eraseModelKey').checked)$('#inApiKey').value='';};
  test.onclick=async()=>{
    if(!$('#inLlmEnabled').checked){feedback.textContent='请勾选启用大模型后再测试';return;}
    test.disabled=true;
    feedback.textContent='正在保存并连接…';
    try{
      config=await api.saveConfig(draft());
      resetCredential();
      const result=await api.testLlm();
      feedback.textContent=result?.ok?'连接成功，伙伴可以回应你了。':(result?.error||'暂时无法连接，已切回本地陪伴。');
    }catch(error){feedback.textContent=error.message||'保存失败，请检查服务地址和模型名';}
    finally{
      test.disabled=false;
      view();
      if(form.open&&!$('#brain').hidden)feedback.scrollIntoView({block:'nearest'});
    }
  };
  function goToBrain(){if(config.capabilities.remoteChat)$('[data-tab=brain]').click();}
  if(location.hash==='#brain')goToBrain();
  api.onOpenBrain?.(goToBrain);
  return draft;
}

// Submit changed fields only. A range is coalesced during a gesture and
// flushed on release, Android Back, switching apps or closing the window.
export function autoSave(api,fields,readForm,preview,onFailure){
  let pending={},timer,saving=Promise.resolve();
  function flush(){
    clearTimeout(timer);
    if(!Object.keys(pending).length)return saving;
    const experience=pending;
    pending={};
    saving=api.saveConfig({experience}).catch(()=>{
      pending={...experience,...pending};
      onFailure('偏好还没有保存，请再试一次');
    });
    return saving;
  }
  window.flushPreferences=flush;
  for (const el of fields){
    el.addEventListener('input',()=>{
      preview();
      if(!el.checkValidity())return;
      const key=el.dataset.pref;
      pending[key]=readForm()[key];
      clearTimeout(timer);
      if(el.type==='checkbox')flush();
      else timer=setTimeout(flush,280);
    });
    el.addEventListener('change',flush);
  }
  window.addEventListener('beforeunload',flush);
  window.addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
}
