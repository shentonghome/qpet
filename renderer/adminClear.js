globalThis.QPetLocale?.register(`
清理数据|Clear data|データ整理|데이터 정리|Borrar datos|Effacer les données
只重置测试档|Reset test save only|テストデータだけ初期化|테스트 저장만 초기화|Reiniciar solo las pruebas|Réinitialiser le test uniquement
清除本机全部数据|Erase all local data|この端末の全データを消去|이 기기의 데이터 모두 지우기|Borrar todos los datos locales|Effacer toutes les données locales
测试档的伙伴、房屋和记录会永久清除，随后返回普通档。普通档和模型设置会保留。|Test pets, homes and history will be deleted permanently. Your regular save and model settings will remain.|テストの仲間、家、記録を消して通常データに戻ります。通常データとモデル設定は残ります。|테스트의 친구, 집, 기록을 영구 삭제하고 일반 저장으로 돌아갑니다. 일반 저장과 모델 설정은 유지됩니다.|Las mascotas, casas e historias de prueba se borrarán para siempre. Tu partida normal y los ajustes del modelo se conservarán.|Les animaux, maisons et souvenirs de test seront définitivement effacés. La partie normale et les réglages du modèle seront conservés.
普通档与测试档的全部领养记录、房屋、记忆、设置、模型密钥及缓存都会永久清除。其他设备、已导出的备份和相册不受影响。|Permanently delete both regular and test saves, including adoptions, homes, memories, settings, model keys and caches. Other devices, exported backups and photos are unaffected.|通常とテストの全ての仲間、家、記憶、設定、モデルのキーとキャッシュを完全に消します。他の端末、書き出したバックアップや写真は残ります。|일반 및 테스트의 입양 기록, 집, 기억, 설정, 모델 키, 캐시를 영구 삭제합니다. 다른 기기와 내보낸 백업, 사진은 유지됩니다.|Se borrarán para siempre las adopciones, casas, recuerdos, ajustes, claves y cachés de la partida normal y de prueba. Otros dispositivos, copias exportadas y fotos no se verán afectados.|Les adoptions, maisons, souvenirs, réglages, clés et caches des parties normale et de test seront définitivement supprimés. Les autres appareils, sauvegardes exportées et photos seront préservés.
安卓会关闭应用并撤销运行时权限。请重新打开 QPet，从首次领养开始。|Android will close QPet and revoke runtime permissions. Reopen the app to start your first adoption.|Android がアプリを閉じ、実行時の権限を取り消します。再度開くと初回のお迎えに戻ります。|Android가 앱을 닫고 권한을 해제합니다. 다시 열면 처음부터 입양할 수 있습니다.|Android cerrará la aplicación y revocará los permisos. Vuelve a abrirla para iniciar la adopción.|Android fermera QPet et retirera ses autorisations. Rouvre l’application pour revenir à la première adoption.
清除后 QPet 会重新启动，回到首次领养。|QPet will restart at the first adoption screen.|QPet は再起動し、初回のお迎え画面に戻ります。|QPet이 다시 시작되고 첫 입양 화면이 열립니다.|QPet se reiniciará en la primera adopción.|QPet redémarrera à la première adoption.
未能完成清理，请重新打开调试页面检查。|Could not finish clearing. Reopen Debug to check.|消去できませんでした。デバッグ画面を開き直してください。|정리하지 못했습니다. 디버그를 다시 열어 확인하세요.|No se pudo completar el borrado. Revisa el panel de depuración.|Impossible de terminer. Rouvre la page de débogage.
按住 2 秒，松开取消|Hold 2 seconds • Release to cancel|2秒間長押し・離すとキャンセル|2초간 누르기 · 놓으면 취소|Mantén 2 s • Suelta para cancelar|Maintenir 2 s • Relâcher pour annuler
`);

export function setupAdminClear(api,current,resetTest){
  const $=id=>document.getElementById(id);
  const modal=$('adminClear'),button=$('clearHold'),error=$('clearError');
  const active=()=>!!current()?.debug?.admin&&!current().paused&&!current().floating&&
    !document.hidden&&!window.frameElement?.hidden&&!$('debug').hidden;
  let scope,held,pending=false;
  const cancel=()=>{
    if(!held)return;
    clearTimeout(held.timer);held=null;
    button.classList.remove('holding');
    void api.testHome('cancel').catch(()=>{});
  };
  const close=()=>{
    if(pending)return;
    cancel();
    if(modal.open)modal.close();
  };
  $('adminManage').onclick=()=>{
    if(!active()||pending)return;
    $('clearTitle').textContent=$('adminManage').textContent;
    $('clearOptions').hidden=false;$('clearWarning').hidden=true;
    error.hidden=true;button.disabled=false;
    modal.showModal();
  };
  $('clearBack').onclick=$('clearCancel').onclick=close;
  modal.oncancel=e=>{e.preventDefault();close();};
  modal.onclose=cancel;
  for(const option of modal.querySelectorAll('[data-wipe]'))option.onclick=()=>{
    scope=option.dataset.wipe;
    const all=scope==='clear',mobile=current().platform==='android';
    $('clearOptions').hidden=true;$('clearWarning').hidden=false;
    $('clearTitle').textContent=option.textContent;
    $('clearAll').hidden=!all;$('clearTest').hidden=all;
    $('clearAndroid').hidden=!all||!mobile;$('clearDesktop').hidden=!all||mobile;
    $('clearCancel').focus();
  };
  const begin=async id=>{
    if(!scope||!active()||!modal.open||held||pending||$('clearWarning').hidden)return;
    const press=held={id};
    error.hidden=true;
    const result=await api.testHome('arm-'+scope).catch(()=>null);
    if(held!==press)return;
    if(!result?.ok){cancel();error.hidden=false;return;}
    button.classList.add('holding');
    press.timer=setTimeout(async()=>{
      if(held!==press||!active()||!modal.open){cancel();return;}
      held=null;pending=true;
      button.classList.remove('holding');button.disabled=true;
      try{
        if(scope==='reset'){
          modal.close();
          await resetTest();
        }else{
          const done=await api.testHome('clear').catch(()=>null);
          if(!done?.ok)error.hidden=false;
        }
      }finally{pending=false;button.disabled=false;}
    },2000);
  };
  button.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    e.preventDefault();button.setPointerCapture(e.pointerId);void begin(e.pointerId);
  };
  button.onpointermove=e=>{
    if(held?.id!==e.pointerId)return;
    const r=button.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)cancel();
  };
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
    if(e.pointerId===held?.id)cancel();
  };
  button.oncontextmenu=e=>e.preventDefault();
  button.onkeydown=e=>{
    if(!['Enter',' '].includes(e.key))return;
    e.preventDefault();
    if(!e.repeat)void begin(e.key);
  };
  button.onkeyup=e=>{if(held?.id===e.key)cancel();};
  button.onblur=cancel;
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',cancel);
  api.onConfig(c=>{if(!c.debug?.admin||c.floating||c.paused)close();});
}
