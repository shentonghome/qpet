import {providers,setupProviders} from './settingsProviders.js';
const $=selector=>document.querySelector(selector);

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
    const warning='强度越高，可能等得越久、用量越多。若模型不支持该强度，会用服务商默认设置。';
    hint.replaceChildren(...(note?[note,' ']:[]),warning);
  }
}

export function fillResonance(llm) {
  const selected = window.QPetResonance.profile(llm).id;
  for (const input of document.querySelectorAll('#resonance input')) input.checked = input.value === selected;
  $('#inEffort').value = window.QPetResonance.effort(llm);
  describeLevel();
  $('#inProtocol').value=llm.protocol==='anthropic'?'anthropic':'openai';
  $('#effortGroup').hidden=llm.protocol==='anthropic';
  describeEffort();
}

// Keep the model and its credential as one explicitly saved edit, separate
// from ordinary settings. Never echo the saved credential into the WebView.
export function connection(api,boot,watchPanel) {
  let status=boot.llmStatus||{}, config=boot.config;
  const form=$('#modelForm'), test=$('#testModel'),feedback=$('#modelFeedback');
  let expiry,authorizing=false,connecting=false;
  const authorize=$('#startRouter');
  const routerState=$('#routerResult');
  const replace=$('#replaceRouter');
  const wizard=setupProviders(api,boot,()=>config,describeEffort);
  function consent(){
    $('#replaceRouterRow').hidden=!config.hasKey;
    authorize.disabled=connecting||(!authorizing&&config.hasKey&&!replace.checked);
    replace.disabled=authorizing||connecting;
  }
  replace.onchange=consent;
  consent();
  function resetCredential(){
    $('#inApiKey').value='';
    $('#eraseModelKey').checked=replace.checked=false;
    wizard.finish();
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
      wizard.restore();
      $('#inProvider').value='openrouter';
      $('#inProvider').dispatchEvent(new Event('change'));
      resetCredential();
      routerState.textContent='授权成功，已启用免费模型。';
      const resultTest=await api.testLlm().catch(()=>null);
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
    wizard.mark();
    consent();
  }
  function draft(testing=false){
    if(!config.capabilities.remoteChat)return {};
    if(authorizing)throw Error('请先完成或取消授权');
    // A person may be halfway through choosing a new host and then use
    // Save to exit the book. Only apply a finished wizard configuration.
    if(!testing&&(connecting||wizard.incomplete()))return {};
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
    if(config.llm?.freeOnly&&!('modelKey' in patch)&&(moved||llm.model!==providers.openrouter.models[0]||llm.protocol!=='openai'))
      throw Error('授权的免费连接只能使用免费路由，更换服务请另填密钥');
    if(moved&&config.hasKey&&patch.modelKey===undefined)throw Error('服务地址已更改，请重新输入密钥或勾选清除密钥');
    return patch;
  }
  api.onLlm?.(s=>{status=s||{};view();});
  api.onConfig(c=>{config=c;view();});
  if(config.capabilities.touch)$('#inBaseUrl').placeholder='https://服务地址/v1';
  $('#resonance').onchange=describeLevel;
  $('#inEffort').onchange=describeEffort;
  test.onclick=async()=>{
    if(connecting||authorizing)return;
    if(!$('#inLlmEnabled').checked){feedback.textContent='请勾选启用大模型后再测试';return;}
    const controls=[...form.querySelectorAll('input,select,button'),$('#inLlmEnabled')].filter(e=>!e.disabled);
    connecting=true;
    for(const field of controls)field.disabled=true;
    feedback.textContent='正在保存并连接…';
    try{
      config=await api.saveConfig(draft(true));
      resetCredential();
      const result=await api.testLlm(true).catch(()=>null);
      wizard.assess(result);
      feedback.textContent=result?.ok?
        window.qpetI18n.t(result.understood===false?'已连接，称呼纠正或动作测试未通过。':
          result.understood&&result.elapsed<=3500?'中文纠正和动作测试通过，响应及时。':'连接成功，伙伴可以回应你了。')+
          (Number.isFinite(result.elapsed)?' · '+result.elapsed+' ms':''):
        (result?.error||'暂时无法连接，已切回本地陪伴。');
    }catch(error){feedback.textContent=error.message||'保存失败，请检查服务地址和模型名';}
    finally{
      connecting=false;
      for(const field of controls)field.disabled=false;
      consent();
      view();
      if(form.open&&!$('#brain').hidden)feedback.scrollIntoView({block:'nearest'});
    }
  };
  function goToBrain(){if(config.capabilities.remoteChat)$('[data-tab=brain]').click();}
  if(location.hash==='#brain')goToBrain();
  api.onOpenBrain?.(goToBrain);
  draft.reset=next=>{config=next; wizard.restore();view();};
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
      const prefs=readForm();
      if(key==='language'||key==='followSystem'){
        pending.followSystem=prefs.followSystem;
        if(prefs.followSystem)delete pending.language;
        else pending.language=prefs.language;
      }else pending[key]=prefs[key];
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
