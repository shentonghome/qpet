// This runs once, before the page module creates controls. Keep the original
// label on its node so switching languages never needs a page reload.
(() => {
  const {translate, names} = window.QPetLocale;
  const storageKey='qpet.language';
  const valid=lang=>Object.hasOwn(names,lang);
  const originals=new WeakMap();
  const attrs=['aria-label','aria-description','aria-valuetext','title','placeholder','alt'];
  const exclude='textarea,script,style,[contenteditable],[translate=no],[data-verbatim],#chatHistory,#voiceCaption,#diaryTitle,#modelName[data-user],select[data-language]';
  let followSystem=true;
  let lang=document.querySelector('select[data-language][data-device-default]')
    ?window.QPetLocale.deviceLanguage(navigator.languages?.length?navigator.languages:navigator.language)
    :'zh-CN';
  try {
    const saved=localStorage.getItem(storageKey);
    followSystem=localStorage.getItem(storageKey+'.pinned')!=='yes';
    if(valid(saved)&&(!followSystem||!document.querySelector('select[data-device-default]')))lang=saved;
  } catch {}
  const t=s=>translate(s,lang);
  const format=(key,...args)=>window.QPetLocale.format(key,lang,...args);
  function change(node,key,current,assign) {
    if(!current)return;
    const memo=originals.get(node);
    const last=memo?.[key];
    const source=last?.value===current?last.source:current;
    if(!/[\u3400-\u9fff]/u.test(source))return;
    const value=t(source);
    if(current!==value)assign(value);
    if(value!==source||last){
      const group=memo||Object.create(null);
      group[key]={source,value};
      originals.set(node,group);
    }
  }
  function visit(node) {
    if(node.nodeType===3) {
      if(node.parentElement&&!node.parentElement.closest(exclude))change(node,'label',node.data,v=>{node.data=v;});
    } else if(node.nodeType===1&&!node.closest(exclude)) {
      for(const key of attrs)if(node.hasAttribute(key))change(node,key,node.getAttribute(key),v=>node.setAttribute(key,v));
    }
  }
  function scan(root) {
    if(root.nodeType===1&&root.closest(exclude))return;
    visit(root);
    const tree=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
    while(tree.nextNode())visit(tree.currentNode);
  }
  const observer=new MutationObserver(changes=>{
    for(const {type,target,addedNodes} of changes){
      if(type==='childList'){
        for(const el of addedNodes)if(el.isConnected)scan(el);
      }else if(target.isConnected)visit(target);
    }
  });
  const pickers=[...document.querySelectorAll('select[data-language]')];
  function apply(next,save=false) {
    if(!valid(next))return;
    const changed=lang!==next;
    lang=next;
    if(save)try{localStorage.setItem(storageKey,lang);}catch{}
    document.documentElement.lang=lang;
    for(const el of pickers){
      el.value=lang;
      if(el.getAttribute('aria-label'))el.setAttribute('aria-label',t('语言'));
      if(el.title)el.title=t('语言');
    }
    observer.disconnect();
    if(lang!=='zh-CN'||changed)scan(document.documentElement);
    if(lang!=='zh-CN')observer.observe(document.documentElement,{
      subtree:true,childList:true,characterData:true,attributeFilter:attrs
    });
    if(changed)window.dispatchEvent(new CustomEvent('qpet-language',{detail:lang}));
  }
  for(const picker of pickers){
    for(const [code,label] of Object.entries(names))picker.add(new Option(label,code));
    picker.onchange=()=>{
      if(picker.hasAttribute('data-device-default')){
        followSystem=false;
        try{localStorage.setItem(storageKey+'.pinned','yes');}catch{}
      }
      apply(picker.value,true);
    };
  }
  // With a pet and its settings open together, config is authoritative.
  // A storage echo may arrive before the owner saves the preference. If the
  // pet accepted it, the next state tick could write the old language back.
  // Keep the cache for first paint and for pages without the config bridge.
  window.addEventListener('storage',e=>{
    if(e.key!==storageKey||window.qpet?.onConfig)return;
    let current=e.newValue;
    try{current=localStorage.getItem(storageKey);}catch{}
    apply(current||'zh-CN');
  });
  window.qpetI18n=Object.freeze({t,format,get lang(){return lang;},get followSystem(){return followSystem;},apply});
  apply(lang);
})();
