// An explicitly opened diary is the only place where stored conversation
// fragments are displayed. Never feed a nickname or memory through translation.
const $=selector=>document.querySelector(selector);
let openDay,openPet;
export function showDaybook(breed,book){
  const {t,format,lang}=window.qpetI18n;
  const d=new Date(),today=Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
  const pages=(book||[]).filter(page=>page.day<=today);
  if(pages.at(-1)?.day!==today)pages.push({day:today,entries:[]});
  const old=$('#dayOlder'),next=$('#dayNewer'),date=$('#dayStamp'),body=$('#dayEntry');
  const active=breed===openPet?pages.findIndex(p=>p.day===openDay):-1;
  openPet=breed;
  function show(index){
    const page=pages[index],stamp=new Date(page.day*86400000);
    openDay=index===pages.length-1?null:page.day;
    old.disabled=!index;
    next.disabled=index===pages.length-1;
    date.dateTime=stamp.toISOString().slice(0,10);
    date.textContent=new Intl.DateTimeFormat(lang,{timeZone:'UTC',year:'numeric',month:'short',day:'numeric',weekday:'short'}).format(stamp);
    const lines=page.entries.map(row=>row.event?format(row.text,t(row.event)):t(row.text));
    body.textContent=lines.join(/^zh|^ja/.test(lang)?'':' ')||t('今天这一页还是空的。');
    old.onclick=()=>show(index-1);
    next.onclick=()=>show(index+1);
  }
  show(active<0?pages.length-1:active);
}
const title={event:'一起做过的事',pin:'一直记着',summary:'旧事摘要',segment:'旧事摘要',chat:'聊天片段',owner:'对你的称呼',cue:'约定口令',date:'日程',pattern:'反复提到'};
const limit={event:300,pattern:40,pin:120,summary:1200,segment:500,chat:300,owner:12,cue:20,date:10};
const make=(type,text,css)=>{
  const node=document.createElement(type);
  if(css)node.className=css;
  if(text)node.textContent=text;
  if(type==='button')node.type='button';
  return node;
};
export function setupNotebook(api,breed){
  if(!api.notebook)return;
  const panel=$('#memoryBook'),list=$('#memoryEntries'),form=$('#pinForm'),note=$('#newMemory'),status=$('#memoryStatus');
  let snapshot,ticket=0,pending;
  const story=$('#petStory');
  story.disabled=note.disabled=true;
  const saveStory=value=>snapshot&&change({id:'character',before:snapshot.character,text:value});
  $('#saveStory').onclick=()=>saveStory(story.value);
  $('#defaultStory').onclick=()=>saveStory('');
  function change(edit){
    if(pending||!panel.open||edit&&breed()!==snapshot?.breed)return;
    const request=++ticket;
    pending=update(edit,breed(),request).finally(()=>{
      if(request!==ticket)return;
      pending=null;
      panel.removeAttribute('aria-busy');
      story.disabled=note.disabled=!snapshot;
    });
    return pending;
  }
  async function update(edit,pet,request){
    panel.setAttribute('aria-busy','true');
    story.disabled=note.disabled=true;
    try{
      const data=await api.notebook(edit?{...edit,breed:pet}:undefined);
      if(ticket!==request||!panel.open||pet!==breed())return false;
      if(data?.breed!==pet)throw Error();
      if(!snapshot||edit?.id==='character')story.value=data.character||'';
      story.placeholder=window.qpetI18n.t('可写性格、习惯和过往，也可以留空');
      snapshot=data;
      if(edit?.id==='add')note.value='';
      status.textContent=edit?'记忆已更新':'';
      render();
      return true;
    }catch{
      if(request===ticket)status.textContent='暂时无法更新，请重新打开记忆册';
      return false;
    }
  }
  function entry(row){
    const kind=row.id.split('/')[0];
    const el=make('article'),header=make('div'),caption=make('strong',title[kind]);
    const body=make('p',row.text),edit=make('button','修改','paperEdit');
    const cancel=make('button','取消','paperEdit'),remove=make('button','忘记这条','paperEdit');
    const input=make(kind==='date'||kind==='owner'||kind==='cue'?'input':'textarea');
    body.translate=input.translate=false;
    if(kind==='pattern')caption.append(' × '+row.count);
    const pin=make('button','珍藏','paperEdit');
    pin.onclick=()=>change({id:'add',text:row.text});
    const pinAllowed=['event','chat','pattern'].includes(kind)&&row.text.length<=120&&
      !snapshot.rows.some(r=>r.id.startsWith('pin/')&&r.text===row.text)&&
      snapshot.rows.filter(r=>r.id.startsWith('pin/')).length<8;
    input.maxLength=limit[kind];
    input.autocomplete='off';
    input.setAttribute('aria-label',window.qpetI18n.t(title[kind]));
    if(kind==='date'){
      input.type='date';
      const occasion=row.occasion||snapshot.occasion;
      if(occasion){
        caption.append(' · ',make('span',occasion));
        input.setAttribute('aria-label',window.qpetI18n.t(title[kind])+' · '+window.qpetI18n.t(occasion));
      }
    }
    if(input.tagName==='TEXTAREA')input.rows=kind==='summary'?5:3;
    const save=text=>change({id:row.id,before:row.text,at:row.at,occasion:row.occasion,text});
    const close=()=>{
      edit.textContent='修改';header.replaceChildren(caption,...(pinAllowed?[pin]:[]),edit);
      el.replaceChildren(header,body);
      if(row.examples?.length){
        const details=make('details');details.append(make('summary','查看片段'));
        for(const sample of row.examples){
          const source=make('small',sample);source.translate=false;details.append(source);
        }
        el.append(details);
      }
    };
    edit.onclick=()=>{
      if(el.contains(input)){
        if(input.value.trim())save(input.value);
        return;
      }
      edit.textContent='保存';
      header.replaceChildren(caption,cancel,edit);
      el.replaceChildren(header,input,remove);
      input.value=row.text;
      input.focus({preventScroll:true});
    };
    remove.onclick=()=>save('');
    cancel.onclick=close;
    close();
    return el;
  }
  let count=10;
  function render(){
    list.replaceChildren(...snapshot.rows.slice(0,count).map(entry));
    const full=snapshot.rows.filter(r=>r.id.startsWith('pin/')).length>=8;
    form.hidden=full;
    if(full&&!status.textContent)status.textContent='已经记了八件小事，可以修改或忘记一条。';
    if(snapshot.rows.length>count){
      const older=make('button','更早的回忆','mini-btn');
      older.onclick=()=>{count+=10;render();};
      list.append(older);
    }
  }
  form.onsubmit=e=>{
    e.preventDefault();
    if(note.value.trim()&&snapshot)change({id:'add',text:note.value});
  };
  panel.ontoggle=()=>{
    if(panel.open){count=10;change();}
    else{
      ticket++;pending=snapshot=null;
      panel.removeAttribute('aria-busy');
      story.disabled=note.disabled=true;
      list.replaceChildren();story.value=note.value=status.textContent='';
    }
  };
  // Switching to a different companion must not leave the old notes on screen.
  api.onState(s=>{if(snapshot&&s.pet?.breed!==snapshot.breed)panel.open=false;});
  // Explicit "Save & close" also commits this pet's visible personality
  // draft. A new memory still needs its own deliberate pin action.
  return async ()=>{
    if(!panel.open||panel.hidden)return true;
    if(pending&&!await pending)return false;
    if(!snapshot||!panel.open||snapshot.breed!==breed())return true;
    if(story.value===(snapshot.character||''))return true;
    return !!await saveStory(story.value);
  };
}
