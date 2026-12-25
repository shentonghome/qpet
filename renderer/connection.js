const $=selector=>document.querySelector(selector);

// Keep the model and its credential as one explicitly saved edit, separate
// from ordinary settings. Never echo the saved credential into the WebView.
export function connection(api,boot) {
  let status=boot.llmStatus||{}, config=boot.config;
  const form=$('#modelForm'), test=$('#testModel'),feedback=$('#modelFeedback');
  function view(){
    const conf=config.llm||{}, known=conf.configured||conf.enabled||config.hasKey;
    const alive=conf.enabled&&status.ready&&status.connectedUntil>Date.now();
    const error=conf.enabled&&status.lastError;
    $('#modelLamp').dataset.status=alive?'online':error?'error':conf.enabled?'waiting':'off';
    $('#modelState').textContent=!conf.enabled?(known?'已关闭 · 本地陪伴':'未配置 · 本地陪伴'):
      status.busy?'正在连接…':alive?'已连接':error?'连接失败 · 本地陪伴':'等待连接';
    $('#modelName').textContent=known?[conf.model,error||''].filter(Boolean).join(' · '):'离线也能互动和玩耍';
    $('#invitationRow').hidden=!!known;
    $('#eraseKeyRow').hidden=!config.hasKey;
  }
  function draft(){
    if(!config.capabilities.remoteChat)return {};
    const patch={llm:{
      enabled:$('#inLlmEnabled').checked,baseUrl:$('#inBaseUrl').value.trim(),
      model:$('#inModel').value.trim(),contextSize:Number($('#inContext').value)||8192},
      autonomySeconds:Number($('#inAutoSec').value)||45,sleepAutonomyMinutes:Number($('#inSleepAuto').value)
    };
    const {llm}=patch,key=$('#inApiKey').value.trim();
    if(key||$('#eraseModelKey').checked)patch.modelKey=key;
    const moved=llm.baseUrl.replace(/\/+$/,'')!==(config.llm?.baseUrl||'').replace(/\/+$/,'');
    if(llm.enabled&&(!llm.model||!llm.baseUrl))throw Error('请填写服务地址和模型名');
    if(moved&&config.hasKey&&patch.modelKey===undefined)throw Error('服务地址已更改，请重新输入密钥或勾选清除密钥');
    return patch;
  }
  api.onLlm?.(s=>{status=s||{};view();});
  api.onConfig(c=>{config=c;view();});
  if(config.capabilities.touch)$('#inBaseUrl').placeholder='https://服务地址/v1';
  $('#editModel').onclick=()=>{form.open=!form.open;};
  form.ontoggle=()=>{$('#editModel').textContent=form.open?'收起':'配置模型';};
  $('#inApiKey').oninput=()=>{if($('#inApiKey').value)$('#eraseModelKey').checked=false;};
  $('#eraseModelKey').onchange=()=>{if($('#eraseModelKey').checked)$('#inApiKey').value='';};
  test.onclick=async()=>{
    if(!$('#inLlmEnabled').checked){feedback.textContent='请勾选启用大模型后再测试';return;}
    test.disabled=true;
    feedback.textContent='正在保存并连接…';
    try{
      config=await api.saveConfig(draft());
      $('#inApiKey').value='';
      $('#eraseModelKey').checked=false;
      $('#inApiKey').placeholder=config.hasKey?'已保存（留空保持不变）':'可选';
      $('#keyHint').textContent=config.hasKey?(boot.safeStorage?'已用系统安全存储加密保存密钥。':'仅本次启动有效。'):'服务无需验证时可留空。';
      const result=await api.testLlm();
      feedback.textContent=result?.ok?'连接成功，伙伴可以回应你了。':(result?.error||'暂时无法连接，已切回本地陪伴。');
    }catch(error){feedback.textContent=error.message||'保存失败，请检查服务地址和模型名';}
    finally{test.disabled=false;view();}
  };
  function goToBrain(){if(config.capabilities.remoteChat)$('[data-tab=brain]').click();}
  if(location.hash==='#brain')goToBrain();
  api.onOpenBrain?.(goToBrain);
  setInterval(()=>{if(!$('#brain').hidden&&!document.hidden)view();},15000);
  view();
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
