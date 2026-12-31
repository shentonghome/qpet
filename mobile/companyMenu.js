window.QPetLocale.register(`
伙伴|Companions|仲間たち|친구들|Compañeros|Compagnons
我的伙伴|My pets|うちの子|내 반려동물|Mis mascotas|Mes compagnons
当前伙伴|Current pet|今の子|현재 친구|Mascota actual|Compagnon actuel
猫宅|Cat cottage|猫の家|고양이 집|Casa felina|Maison du chat
狗宅|Dog cottage|犬の家|강아지 집|Casa canina|Maison du chien
正在观察|Watching|見守り中|관찰 중|En seguimiento|En observation
原地跟随|Follow here|ここで追う|여기서 따라가기|Seguir aquí|Suivre ici
切到{0} · 回猫宅|Switch to {0} · Cat cottage|{0}に切替 · 猫の家へ|{0} 선택 · 고양이 집으로|Elegir a {0} · Casa felina|Choisir {0} · Maison du chat
切到{0} · 回狗宅|Switch to {0} · Dog cottage|{0}に切替 · 犬の家へ|{0} 선택 · 강아지 집으로|Elegir a {0} · Casa canina|Choisir {0} · Maison du chien
和{0}回猫宅|Go home with {0} · Cat cottage|{0}と猫の家へ帰る|{0}와 고양이 집으로|Volver con {0} a la casa felina|Rentrer avec {0} chez les chats
和{0}回狗宅|Go home with {0} · Dog cottage|{0}と犬の家へ帰る|{0}와 강아지 집으로|Volver con {0} a la casa canina|Rentrer avec {0} chez les chiens
切到{0}|Switch to {0}|{0}に切替|{0} 선택|Elegir a {0}|Choisir {0}
去邀请朋友|Invite friends|友だちを招待|친구 초대|Invitar amigos|Inviter des amis
来客|Guest|お客さん|손님|Visita|Invité
轻点场内伙伴就能跟随，切换后才会照顾它。|Tap a pet to follow. Switch to care for them.|タップで見守り、切り替えるとお世話できます。|화면에서 누르면 따라가고, 전환하면 돌볼 수 있어요.|Toca para seguir. Cambia de mascota para cuidarla.|Touche pour suivre. Change de compagnon pour t’en occuper.
小院朋友簿|Garden friends|お庭の友だち帳|정원 친구들|Amigos del jardín|Amis du jardin
来做客|Invite|招待|초대|Invitar|Inviter
一起住|Move in|一緒に暮らす|같이 살기|Compartir casa|Cohabiter
回自己的家|Move home|自分の家に戻る|자기 집으로|Volver a su casa|Rentrer chez soi
去门口送别|Say goodbye|見送る|배웅|Despedir|Raccompagner
一起过来|Come together|みんなおいで|다 같이 와|Venid todos|Tous ici
轮流传球|Pass the ball|ボールパス|공 주고받기|Pasar la pelota|Passes de balle
欢迎朋友来敲门|Let friends knock|友だちのノック|친구 방문 알림|Pueden llamar a la puerta|Les amis peuvent frapper
来客不占领养位，已领养的伙伴可以一起住。|Visits use no adoption slots. Adopted pets can move in.|訪問にお迎え枠は不要。お迎えした子とは一緒に暮らせます。|방문은 입양 칸을 쓰지 않아요. 입양한 친구와 같이 살 수 있어요.|Las visitas no ocupan plazas. Tus mascotas pueden compartir casa.|Les visites ne prennent pas de place d’adoption. Les compagnons adoptés peuvent cohabiter.
同住中|Lives here|同居中|함께 사는 중|Convive aquí|Habite ici
刚到院门|At the gate|門に着いたよ|대문 앞|En la puerta|Au portail
朋友簿暂时没打开|Couldn’t open the guestbook|友だち帳を開けませんでした|친구 목록을 열 수 없어요|No se pudo abrir la lista|Le carnet est indisponible
给朋友留一条过道吧|Leave a path for your friend|友だちが通れる道を空けてね|친구가 지나갈 길을 내 주세요|Deja un camino libre|Laisse un passage libre
给朋友留片空地再试试|Try again on a clear patch of floor|広い場所で試してね|빈 자리에서 다시 해보세요|Prueba en un lugar despejado|Réessaie sur un sol dégagé
已经有两位同住伙伴|Two friends already live here|同居できるのは２匹まで|이미 두 친구가 같이 살아요|Ya hay dos convivientes|Deux amis habitent déjà ici
来访中|Visiting|訪問中|방문 중|De visita|En visite
正在休息|Resting|休憩中|쉬는 중|Descansando|Au repos
正在道别|Leaving|見送り中|돌아가는 중|De vuelta|Sur le départ
借住一天也很开心|A visit makes my day|遊びに来られてうれしい|놀러 와서 기뻐요|Me alegra esta visita|Ravi de cette visite
{0}在门口等你呢|{0} is at your gate|{0}が門で待ってるよ|{0} 친구가 대문 앞에 있어요|{0} espera en la puerta|{0} attend au portail
请进|Come in|どうぞ|어서 와|Pasa|Entre
下次吧|Another time|また今度|다음에|Otro día|Plus tard
同屏伙伴已满|The room is full right now|今は満員です|지금은 자리가 가득 찼어요|Ahora no hay sitio|La salle est pleine
`);

const t=value=>window.qpetI18n?.t(value)||value;
const C=window.QPetCore;
function el(tag,cls,text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  return node;
}
function tab(label,op,id,cls=''){
  const b=el('button',cls,label);b.type='button';b.dataset.op=op;
  if(id)b.dataset.id=id;
  return b;
}
function portrait(id){
  const img=el('img','visit-portrait');
  img.alt='';img.draggable=false;img.src='./portraits/'+id+'.webp';
  return img;
}
function nameOf(card){return card.adopted?card.pet.name:t(card.pet.name);}
export class CompanyMenu{
  constructor(company){
    this.company=company;
    const root=company.home.root;
    const mask=this.mask=el('div'),sheet=this.sheet=el('section');
    mask.id='visitCards';mask.hidden=true;root.append(mask);mask.append(sheet);
    sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');
    sheet.setAttribute('aria-labelledby','guestbookTitle');
    const header=el('header'),stamp=el('span','visit-stamp'),title=el('b','','伙伴');
    stamp.append(portrait('siamese'),portrait('golden'));
    title.id='guestbookTitle';
    const close=this.closeButton=tab('×','close');close.setAttribute('aria-label','关闭');
    header.append(stamp,title,close);sheet.append(header);
    const intro=this.intro=el('p','visit-note');
    const tabs=this.tabs=el('nav','visit-tabs');
    tabs.append(tab('我的伙伴','mine'),tab('来做客','visits'));
    this.list=el('div','visit-list');this.list.setAttribute('role','list');
    this.tools=el('footer');this.status=el('output');
    sheet.append(tabs,intro,this.list,this.tools,this.status);
    for(const key of ['pointerdown','pointerup','touchstart','wheel'])mask.addEventListener(key,e=>e.stopPropagation());
    mask.addEventListener('click',e=>{
      e.stopPropagation();
      if(e.target===mask){this.close();return;}
      const button=e.target.closest('button');if(button)this.choose(button.dataset);
    });
    sheet.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.close();}
      if(e.key!=='Tab')return;
      const list=[...sheet.querySelectorAll('button:not(:disabled)')];
      if(e.shiftKey&&e.target===list[0]){e.preventDefault();list.at(-1).focus();}
      if(!e.shiftKey&&e.target===list.at(-1)){e.preventDefault();list[0].focus();}
    });
  }
  get visible(){return !this.mask.hidden;}
  close(){
    this.mask.hidden=true;
    this.status.textContent='';
    if(this.returnTo?.isConnected)this.returnTo.focus({preventScroll:true});
    this.returnTo=null;
  }
  show(section='visits'){
    this.section=section;
    this.returnTo=document.activeElement;
    this.mask.hidden=false;
    this.list.scrollTop=0;
    this.render();
    this.closeButton.focus({preventScroll:true});
  }
  message(text){this.status.textContent=text;}
  render(){
    if(!this.visible)return;
    const c=this.company,h=c.home,life=c.life,live=life.residents||[],mine=this.section==='mine';
    const {state}=h.ui.snapshot(),host=state.pet.breed,watch=h.navigator?.guest;
    const cards=c.cards.filter(card=>!mine||card.adopted);
    const weight=id=>c.peer(id)?4:c.loaders.has(id)?3:live.includes(id)?2:0;
    cards.sort((a,b)=>weight(b.pet.breed)-weight(a.pet.breed));
    if(mine)cards.unshift({pet:state.pet,adopted:true});
    this.intro.textContent=mine?'轻点场内伙伴就能跟随，切换后才会照顾它。':'来客不占领养位，已领养的伙伴可以一起住。';
    for(const b of this.tabs.children)b.setAttribute('aria-pressed',String(b.dataset.op===this.section));
    const next=document.createDocumentFragment();
    for(const card of cards){
      const id=card.pet.breed,m=c.peer(id),busy=c.loaders.has(id),stays=live.includes(id),current=id===host;
      const homeKind=C.getBreed(id).species==='dog'?'dog':'cat';
      const row=el('article');row.dataset.guest=id;row.setAttribute('role','listitem');
      const who=el('div','visit-label'),name=el('strong','',card.pet.name);
      if(card.adopted)name.translate=false;
      const working=busy||m?.leaving,resting=card.sleeping||card.sick;
      const status=current?'当前伙伴':m?.leaving?'正在道别':busy?'刚到院门':resting?'正在休息':stays?'同住中':
        m?'来访中':card.adopted?(homeKind==='cat'?'猫宅':'狗宅'):C.getBreed(id).name;
      who.append(name,el('small','',status));
      if(watch===id)who.append(el('small','watching','正在观察'));
      row.append(portrait(id),who);
      const actions=el('div','visit-actions');
      if(current)actions.append(tab('伙伴档案','profile',id));
      if(current||m&&!m.leaving){
        const follow=tab('原地跟随','follow',id);
        follow.disabled=current?!watch:watch===id;
        actions.append(follow);
      }
      if(!mine&&!stays){
        const call=tab(m?'去门口送别':'来做客',m?'bye':'invite',id);
        call.disabled=!!(working||!m&&(resting||c.count>=c.capacity));
        actions.append(call);
      }
      if(card.adopted&&!current&&!mine){
        const liveButton=tab(stays?'回自己的家':'一起住',stays?'moveOut':'moveIn',id,'visit-pin');
        liveButton.disabled=!!working;
        liveButton.setAttribute('aria-pressed',String(stays));actions.append(liveButton);
      }
      row.append(actions);
      if(card.adopted&&(mine||m||stays)){
        const key=homeKind===h.layout.kind?'切到{0}':homeKind==='dog'?
          m?'和{0}回狗宅':'切到{0} · 回狗宅':m?'和{0}回猫宅':'切到{0} · 回猫宅';
        const change=tab(current?'当前伙伴':window.qpetI18n.format(key,card.pet.name),'switch',id,'switch-home');
        change.dataset.breed=id;
        if(current){change.disabled=true;change.hidden=true;}
        else change.translate=false;
        row.append(change);
      }
      next.append(row);
    }
    this.list.replaceChildren(next);
    this.tools.replaceChildren();
    if(mine){this.tools.append(tab('去邀请朋友','visits'));return;}
    const present=c.others.some(m=>!m.leaving);
    if(present)this.tools.append(tab('一起过来','all'),tab('轮流传球','ball'));
    const bell=tab('欢迎朋友来敲门','bell');
    bell.setAttribute('aria-pressed',String(life.dropIns!==false));
    this.tools.append(bell);
  }
  async choose({op,id}){
    const c=this.company,record=c.cards.find(r=>r.pet.breed===id);
    if(op==='close'){this.close();return;}
    if(this.busy)return;
    this.busy=true;
    try{
      this.message('');
      if(op==='profile'){
        this.close();c.home.api.openSettings('profile');
      }else if(op==='visits'||op==='mine'){
        this.section=op;this.list.scrollTop=0;this.render();
      }else if(op==='follow'){
        const h=c.home;
        if(!c.peer(id)&&h.ui.snapshot().state.pet.breed!==id)return;
        this.close();
        h.navigator.focus(id);
      }else if(op==='switch'){
        if(!record?.adopted)return;
        this.sheet.inert=true;
        try{
          if(await c.home.ui.switchCompanion(id,record.outfit))this.close();
          else this.message('暂时无法切换伙伴');
        }finally{this.sheet.inert=false;}
      }else if(op==='invite'){
        if(record&&c.arrange(record))this.close();
        else this.message('同屏伙伴已满');
      }else if(op==='bye'){
        c.goodbye(c.peer(id));this.close();
      }else if(op==='moveIn'||op==='moveOut'){
        if(!record)return;
        if(op==='moveIn'&&c.life.residents?.length>=2){this.message('已经有两位同住伙伴');return;}
        if(await c.liveWith(record,op==='moveIn'))this.render();
        else this.message('朋友簿暂时没打开');
      }else if(op==='all'){
        if(!c.gather())this.message('给朋友留片空地再试试');
      }else if(op==='ball'){
        const available=c.others.filter(m=>!m.leaving);
        const m=available.find(m=>m.breed!==this.lastPlayer)||available[0];
        if(!c.relay(m))this.message('给朋友留片空地再试试');
        else this.lastPlayer=m.breed;
      }else if(op==='bell'){
        const result=await c.home.api.homeChange({kind:c.home.layout.kind,op:'dropIns',value:c.life.dropIns===false});
        if(result)this.render();else this.message('朋友簿暂时没打开');
      }
    }catch{this.message('朋友簿暂时没打开');}
    finally{this.busy=false;}
  }
  knock(card){
    if(this.waiting)return;
    const c=this.company,box=this.alert=el('aside');
    box.id='gardenGuest';box.setAttribute('role','status');
    this.waiting=c.home.age+18;
    const welcome=tab('请进','yes'),later=tab('下次吧','later');
    const message=el('span');
    message.translate=false;
    this.retitle=()=>{message.textContent=window.qpetI18n.format('{0}在门口等你呢',nameOf(card));};
    this.retitle();
    window.addEventListener('qpet-language',this.retitle);
    welcome.onclick=()=>{this.dismiss();c.arrange(card);};
    later.onclick=()=>this.dismiss();
    box.append(portrait(card.pet.breed),message,welcome,later);
    c.home.root.append(box);
  }
  dismiss(){
    if(this.retitle)window.removeEventListener('qpet-language',this.retitle);
    this.retitle=null;this.waiting=0;this.alert?.remove();this.alert=null;
  }
}
