// Consent, the OS service connection and the visible overlay have separate
// lifetimes. Returning from a permission screen alone proves none of them.
export function windowStatus(config) {
  const allowed=!!(config.signalsEnabled??config.signals);
  const connected=!!(config.signalsConnected??config.signals);
  const active=config.floating&&!config.paused&&!config.docked;
  return {
    checked:allowed&&connected,
    pending:allowed&&!connected,
    connected,
    grant:config.overlayGranted?'已允许':'未允许',
    service:connected?'已连接':'未连接',
    state:active?'显示中':config.docked?'已收边':config.keepFloating||config.floating?'暂时收起':'未开启',
    active
  };
}

export function setupWindowSignals(api,initial) {
  const $=selector=>document.querySelector(selector);
  const check=$('#windowSignals'),consent=$('#signalConsent');
  for(const id of ['signalRow','signalHint','signalOptions','signalStatus'])$('#'+id).hidden=false;
  function write(selector,value,good){
    const node=$(selector);
    if(node.dataset.source===value)return;
    node.dataset.source=value;
    node.textContent=value;
    node.classList.toggle('ready',!!good);
  }
  function refresh(config){
    const s=windowStatus(config);
    check.checked=s.checked;
    $('#signalPending').hidden=!s.pending;
    $('#signalSteps').hidden=s.connected;
    $('#stopFloating').hidden=!config.keepFloating;
    write('#overlayGrant',s.grant,config.overlayGranted);
    write('#signalConnection',s.service,s.connected);
    write('#floatState',s.state,s.active);
    write('#signalConsent [value=yes]',s.connected?'同意并开启':'同意并去系统开启');
  }
  check.onchange=()=>{
    if(!check.checked)return api.windowSignals(false);
    check.checked=false;
    consent.returnValue='cancel';
    consent.querySelector('details').open=false;
    consent.showModal();
    consent.scrollTop=0;
  };
  $('#signalRevoke').onclick=()=>api.windowSignals(false);
  consent.onclose=()=>{if(consent.returnValue==='yes')api.windowSignals(true);};
  refresh(initial);
  api.onConfig(refresh);
}
