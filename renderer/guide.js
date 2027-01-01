import {showLesson} from './lesson.js';
const tasksTitle='任务手账',tutorialLine='点这里看任务、前往目标，或重看任意一节引导。';

export const firstWords = {
  siamese: ['我给你留了个窗边的位置。嘘，有只斑鸠常来找我。','slow_blink'],
  british: ['我只是看起来很严肃。要不要试试挠挠我的下巴？','wink'],
  orange: ['有阳光的地方就是我的座位。旁边也给你留了一半。','stretch'],
  american: ['我数到三，你来找我。一、二……我已经藏好啦！','peekaboo'],
  husky: ['先说好，我唱歌的时候，你可不许笑哦。','head_tilt'],
  golden: ['以后不管你回来多晚，我都要第一个迎接你。','flex_paw'],
  calico: ['戴上这串珍珠来见你，好看吗？我特意挑的。','pretty_pose'],
  tuxedo: ['我刚抓住了个小偷！咦，是我的尾巴……','paw_mystery'],
  ragdoll: ['你累的时候就靠着我吧，我一会儿都不动。','pillow_chin'],
  devon: ['刚才那声是你叫我吗？我的大耳朵什么都听得见。','ear_scout'],
  bichon: ['我排练了一路的见面舞，只记得这两步了。','dance_steps'],
  collie: ['有东西滚远了就叫我，我会把它们都赶回来。','herd_watch'],
  samoyed: ['你笑一下嘛。要不，我先来？','sunny_smile'],
  shiba: ['我才没有一直等你。尾巴，你别摇啦！','secret_look'],
  yorkie: ['我系好了蝴蝶结。好啦，我们去散步吧。','parade']
};

export class Guide {
  constructor(done,connect,hooks) {
    this.done=done;
    this.connect=connect;
    this.hooks=hooks;
    this.learned=new Set();
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const card=this.card=document.createElement('section');
    card.id='firstSteps';
    card.hidden=true;
    card.setAttribute('aria-label','新手指引');
    card.innerHTML=`
      <div class="step-header"><b></b><button type="button" data-skip>跳过</button></div>
      <aside class="float-sample" aria-hidden="true" hidden><img alt=""></aside>
      <p aria-live="polite"></p>
      <div class="step-footer"><span></span><button type="button" data-connect hidden>开启小窗</button><button type="button" data-next></button></div>`;
    const practice=this.practice=document.createElement('aside');
    practice.id='firstCare';practice.hidden=true;
    practice.innerHTML='<span aria-live="polite"></span><button type="button">跳过</button><button type="button" aria-label="跳过小窝指引">×</button>';
    const shade=this.shade=document.createElement('div');
    shade.id='practiceShade';shade.setAttribute('aria-hidden','true');
    shade.innerHTML='<i></i>';
    document.body.append(card,practice,shade);
    practice.querySelector('button').onclick=()=>this.advance(practice.dataset.goal);
    practice.lastElementChild.onclick=()=>this.finish();
    window.addEventListener('qpet-language',()=>{
      if(!this.card.hidden&&this.index===0&&this.meeting?.helloKey)this.title();
    });
    card.querySelector('[data-connect]').onclick=()=>{
      if(!this.offering)return;
      this.afterGreeting();
      window.qpet.requestFloat();
    };
    card.querySelector('[data-skip]').onclick=()=>this.finish();
    card.querySelector('[data-next]').onclick=()=>{
      if(this.index+1<this.steps.length)this.go(this.index+1);
      else this.afterGreeting();
    };
  }

  restore(keeper,config){
    this.dismiss();
    this.learned=new Set(keeper?.intro||[]);
    this.touch=config.capabilities.touch;
  }
  mark(id){
    if(!this.learned.has(id)){
      this.learned.add(id);
      window.qpet.learn?.(id);
      window.dispatchEvent(new CustomEvent('qpetLearned',{detail:id}));
    }
    if(!this.practicing)return;
    // Real actions advance the prompt, including a repeat during replay.
    // Skipping a practice never awards credit for doing it.
    if(id==='estate'||id==='skipAll'||id==='end')this.dismiss();
    else if(id===this.practice.dataset.goal)this.advance(id);
  }
  forget(id){
    if(!this.learned.delete(id))return;
    window.qpet.learn?.('-'+id);
    window.dispatchEvent(new CustomEvent('qpetLearned',{detail:id}));
  }
  get open(){return !this.card.hidden||!!this.lesson;}
  get practicing(){return !this.practice.hidden;}
  // Aim the practice light at the moving rig. Leave orbit preferences and
  // input hit-testing alone, including on the frame a gesture completes.
  frame(framePet,camera,animator,dt,view){
    const a=this.practice,active=this.practicing&&!document.body.matches('.in-world,.floating,.docked,.pc-world');
    const side=active&&['pat','pet'].includes(a.dataset.goal);
    const mix=this.reduced.matches?1:1-Math.exp(-dt*6);
    this.turn=(this.turn||0)+((side?1:0)-(this.turn||0))*mix;
    if(this.turn<.001)this.turn=0;
    const yaw=view.orbitYaw,pitch=view.orbitPitch;
    if(this.turn){
      view.orbitYaw=(yaw||0)*(1-this.turn)+1.43*this.turn;
      view.orbitPitch=(pitch||0)*(1-this.turn)+.18*this.turn;
    }
    framePet(camera,animator,dt,view);
    if(this.turn){view.orbitYaw=yaw;view.orbitPitch=pitch;}
    if(!active)return;
    let x=innerWidth/2,y=innerHeight*.56;
    const bounds=this.target?.getBoundingClientRect();
    if(bounds?.width){
      x=bounds.x+bounds.width/2;y=bounds.y+bounds.height/2;
    }else if(side&&animator?.rig?.torso){
      const body=animator.rig.torso,probe=this.probe??=body.position.clone();
      camera.updateMatrixWorld();
      body.localToWorld(probe.set(.56,-.23,-.61)).project(camera);
      if(Math.abs(probe.x)<1&&Math.abs(probe.y)<1){x=(probe.x+1)*innerWidth/2;y=(1-probe.y)*innerHeight/2;}
    }
    const key=Math.round(x)+'px '+Math.round(y)+'px';
    if(this.spot!==key){
      this.shade.style.setProperty('--spot-x',Math.round(x)+'px');
      this.shade.style.setProperty('--spot-y',Math.round(y)+'px');
      this.spot=key;
    }
  }
  get completed(){return this.learned.has('end')||this.learned.has('skipAll');}

  // Resume the actual section, never re-adopt or request a permission on
  // behalf of a player. Prior builds only saved "begin" and care actions.
  hint(){
    if(this.open||this.practicing||this.completed||!this.learned.has('begin'))return;
    if(this.learned.has('parcelSeen')&&!this.learned.has('nookMeet'))return this.hooks.arrival('resume');
    if(!this.learned.has('nookTouch'))return this.tryCare();
    this.whenReady(()=>this.learned.has('nookUI')?this.nextStop():this.buttons());
  }
  replay(chapter){
    this.dismiss();
    this.replaying=chapter;
    if(chapter==='parcel')return this.hooks.arrival('replay');
    if(chapter==='heart')return this.whenReady(()=>this.heart());
    this.tryCare();
  }

  tryCare(){
    const touch=this.touch;
    this.tasks=[
      ['pat',touch?'轻轻拍一下我的背吧。':'用左键轻轻拍拍我的背吧。'],
      ['pet',touch?'顺着我的毛滑一滑。':'按住右键，顺着我的毛滑一滑。'],
      ['menu',touch?'长按我或下方头像，打开环形菜单。轻点选择道具。':'按住右键滑选道具。睡着后，可以盖毯子。','#roomProfile'],
      ['care',touch?'一起吃点东西，或喝口水吧。':'按住右键，滑到饭碗或水碗再松开。','#roomFeed']
    ];
    this.advance();
  }
  advance(goal){
    this.target?.removeAttribute('data-lesson');
    this.target=null;
    if(goal)this.tasks.shift();
    while(!this.replaying&&this.tasks.length&&this.learned.has(this.tasks[0][0]))this.tasks.shift();
    const a=this.practice;
    if(!this.tasks.length){
      a.hidden=true;
      if(!this.replaying)this.mark('nookTouch');
      return this.whenReady(()=>this.buttons());
    }
    const [id,line,target]=this.tasks[0];
    a.dataset.goal=id;
    a.hidden=false;
    a.querySelector('span').textContent=line;
    if(target&&this.touch){
      this.target=document.querySelector(target);
      this.target?.setAttribute('data-lesson','');
    }
    this.hooks.refresh();
  }

  // A menu or a settings sheet can still own the pointer on the frame
  // that receives a care event. Never put a dialog over either one.
  whenReady(next,delay=0){
    clearTimeout(this.pending);
    const resume=()=>{
      this.pending=null;
      if(document.body.matches('.in-world,.pc-world'))return this.dismiss();
      if(this.hooks.ready())return next();
      this.pending=setTimeout(resume,240);
    };
    if(delay)this.pending=setTimeout(resume,delay);else resume();
  }
  explain(props){
    this.hideLesson();
    document.body.toggleAttribute('data-nook-tour',!this.touch);
    this.lesson=showLesson({
      primary:'下一步',secondary:'跳过本节',onSkip:()=>this.finish(),
      ...(this.replaying?{}:{extra:'跳过全部',onExtra:()=>{this.mark('skipAll');this.finish();}}),
      ...props
    });
    // A direct tap on the outline leaves the action to the real control.
    // Finish our chapter first, without clicking the control a second time.
    if(props.interactive&&props.target){
      this.spotlight=new AbortController();
      document.querySelector(props.target)?.addEventListener('click',props.onTarget,
        {capture:true,signal:this.spotlight.signal});
    }
    this.hooks.refresh();
  }
  buttons(index=0){
    const items=this.touch?[
      ['roomProfile','伙伴状态','点我的头像看看心情，点旁边就能收起。'],
      ['roomFeed','喂饭','肚子饿了点饭碗，渴了点旁边的水碗。'],
      ['roomChat','聊天','和我说说今天的事，或者试试说「贴贴」。'],
      ['quickSwitch','我的伙伴','在这里换个伙伴陪你，也能迎接新朋友。'],
      ['roomInbox','收件箱','偶尔我会给你写信。拆开看看，也许藏着小礼物。'],
      ['roomJournal',tasksTitle,tutorialLine],
      ['cameraMode','摄影','在空白处单指拖动环视，双指轻点回正。'],
      ['roomMute','静音','点一下安静下来，再点就能听到我的声音。'],
      ['roomPreferences','设置','想换饰品或重看引导，就点这里。']
    ]:[
      ['desktopChat','聊天','鼠标在我身上停一会儿，这排按钮就出现啦。点气泡和我说话。'],
      ['desktopSwitch','我的伙伴','在这里换个伙伴陪你，也能迎接新朋友。'],
      ['desktopInbox','收件箱','偶尔我会给你写信。拆开看看，也许藏着小礼物。'],
      ['desktopJournal',tasksTitle,tutorialLine],
      [null,'换个角度看','按住 Shift 拖动环视，Shift 单击回正。']
    ];
    if(index>=items.length){
      if(!this.replaying)this.mark('nookUI');
      return this.nextStop();
    }
    const [id,title,text]=items[index];
    this.explain({target:id?'#'+id:null,title,text,step:(index+1)+' / '+items.length,onNext:()=>this.buttons(index+1)});
  }
  nextStop(){
    if(this.replaying==='nook'||this.learned.has('link'))return this.world();
    this.heart();
  }
  heart(){
    const ready=()=>this.replaying?this.finish():this.world();
    const select=(connect,direct=false)=>{
      if(!this.replaying)this.mark('link');
      if(!connect)return ready();
      this.hideLesson();
      if(!direct)this.connect();
      if(this.replaying)return this.finish();
      this.whenReady(ready,600);
    };
    this.explain({target:this.touch?'#roomHeart':null,title:'心有灵犀',interactive:this.touch,
      text:'接入 AI 后，我能结合我们相处的经历来聊天。不接入也能一起玩。',
      primary:'去设置',secondary:'暂时不用',onNext:()=>select(true),onSkip:()=>select(false),onTarget:()=>select(true,true)});
  }
  world(){
    const target=this.touch?'#worldMode':'#desktopHome';
    this.explain({target,title:'小小世界',text:'一起去小小世界看看新家吧。',interactive:true,
      primary:'一起去看看',secondary:'留在小窝',onSkip:()=>this.finish(),
      onTarget:()=>this.finish(),onNext:()=>{this.finish();this.hooks.world();}});
  }
  hideLesson(){
    this.spotlight?.abort();
    this.spotlight=null;
    this.lesson?.close();
    this.lesson=null;
    delete document.body.dataset.nookTour;
  }
  dismiss(){
    clearTimeout(this.pending);this.pending=null;
    this.target?.removeAttribute('data-lesson');this.target=null;
    this.hideLesson();
    this.practice.hidden=this.card.hidden=true;
    this.watch(false);
    this.meeting=this.replaying=null;
    this.offering=false;
  }
  finish(){
    const complete=!this.replaying&&!this.meeting?.friend&&!this.meeting?.replay;
    this.dismiss();
    if(complete)this.mark('end');
    this.done();
  }
  afterGreeting(){
    const initial=!this.replaying&&!this.meeting?.friend&&!this.meeting?.replay;
    this.dismiss();
    this.done();
    if(initial){
      this.mark('nookMeet');
      this.hint();
    }
  }
  // The introduction varies in height with language, nickname and system font.
  // Measure only on layout changes, never inside the render loop.
  reserve = () => {
    const card=this.card.getBoundingClientRect();
    if(!card.width||!card.height){this.space=null;return;}
    const w=innerWidth,h=innerHeight,side=w>h&&h<=520;
    const top=(document.querySelector('#room .room-top')?.getBoundingClientRect().bottom||56)+8;
    const rail=document.querySelector('#room .room-actions')?.getBoundingClientRect();
    const left=side?card.right+6:0,right=side?(rail?.left||w-80)-6:w;
    const bottom=side?h-12:card.top-8;
    const size=Math.min(w*1.24,h*.79);
    this.space={x:(w-left-right)*.5,y:h*.53-(top+bottom)*.5,
      scale:Math.max(.38,Math.min(.98,(bottom-top)/size,(right-left)/(.87*size)))};
  };
  watch(on){
    this.observer?.disconnect();
    window.removeEventListener('resize',this.reserve);
    this.space=null;
    if(!on||typeof ResizeObserver==='undefined')return;
    this.observer??=new ResizeObserver(this.reserve);
    this.observer.observe(this.card);
    window.addEventListener('resize',this.reserve);
    this.reserve();
  }
  title(){
    const heading=this.card.querySelector('b');
    const welcome=this.index===0&&this.meeting?.helloKey;
    heading.translate=!welcome;
    heading.textContent=welcome?window.qpetI18n.format(welcome,this.meeting.name):this.steps[this.index][0];
  }
  start(config,meeting,resume=false){
    this.touch=config.capabilities.touch;
    if(resume)return this.replay('nook');
    if(!meeting&&this.learned.has('begin'))return this.hint();
    this.dismiss();
    this.meeting=meeting;
    const first=!meeting?.friend&&!meeting?.replay;
    if(first){
      this.mark('begin');
      if(meeting)this.mark('parcelSeen');
    }
    if(meeting?.replay)this.replaying='parcel';
    const touch=this.touch;
    const offer=first&&meeting&&touch&&config.capabilities.overlay&&!config.keepFloating;
    const words=meeting&&firstWords[meeting.breed];
    this.steps=meeting?[
      [meeting.hello,words[0]],
      ['今天起，我们是一家人啦',meeting.friend||meeting.replay?
        '听到你叫我，我就会过来。现在让我挨着你坐一会儿吧。':'第一次见面，有一点点紧张。你愿意摸摸我吗？',words[1]],
      ...(offer?[['想带我去桌面吗？','开启悬浮小窗后，我可以陪你看别的应用。要先允许我显示在其他应用上层哦。','gaze','overlay']]:[])
    ]:[
      ['先打个招呼',touch?'轻点拍拍，滑动顺毛。双击试试说「贴贴」。':'左键拍拍，右键顺毛。点气泡说「贴贴」。']
    ];
    this.card.hidden=false;
    this.card.toggleAttribute('data-meeting',!!meeting);
    this.go(0);
    this.watch(touch&&!!meeting);
  }
  go(index) {
    this.index = index;
    const el = this.card;
    const [, line, action] = this.steps[index];
    this.offering=this.steps[index][3]==='overlay';
    const preview=el.querySelector('.float-sample');
    preview.hidden=!this.offering;
    if(this.offering)preview.querySelector('img').src='./portraits/'+this.meeting.breed+'.webp';
    const link=el.querySelector('[data-connect]');
    link.hidden = !this.offering;
    link.textContent=this.offering?'开启小窗':'去设置';
    if(action)this.meeting?.play(action);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.querySelector('p').animate([{opacity:.4,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:220});
    }
    this.title();
    el.querySelector('p').textContent = line;
    const progress = el.querySelector('.step-footer span');
    progress.setAttribute('aria-label', window.qpetI18n.format('第 {0} 步，共 {1} 步',index+1,this.steps.length));
    progress.replaceChildren(...this.steps.map((step, i) => {
      const dot = document.createElement('i');
      if (i === index) dot.classList.add('current');
      return dot;
    }));
    el.querySelector('[data-next]').textContent = this.offering?'暂时不用':index + 1 === this.steps.length ? '知道啦' : '下一步';
  }
}
