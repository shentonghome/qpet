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
  constructor(done, connect) {
    const card = this.card = document.createElement('section');
    card.id = 'firstSteps';
    card.hidden = true;
    card.setAttribute('aria-label', '新手指引');
    card.innerHTML = `
      <div class="step-header"><b></b><button type="button" data-skip>跳过</button></div>
      <aside class="float-sample" aria-hidden="true" hidden><img alt=""></aside>
      <p aria-live="polite"></p>
      <div class="step-footer"><span></span><button type="button" data-connect hidden>去设置</button><button type="button" data-next></button></div>`;
    document.body.appendChild(card);
    this.done = done;
    this.practice=document.createElement('aside');
    this.practice.id='firstCare';this.practice.hidden=true;
    this.practice.innerHTML='<span aria-live="polite"></span><button type="button" hidden></button><button type="button" aria-label="稍后再看">×</button>';
    document.body.append(this.practice);
    this.practice.querySelector('button').onclick=()=>{this.mark('link');connect();};
    this.practice.lastElementChild.onclick=()=>this.mark('end');
    this.learned=new Set();
    window.addEventListener('qpet-language',()=>{
      if(this.open&&this.index===0&&this.meeting?.helloKey)this.title();
      this.hint();
    });
    card.querySelector('[data-connect]').onclick = () => {
      if(this.offering){
        // Returning from the system overlay permission screen should resume
        // this introduction, even if permission was refused.
        this.finish();
        window.qpet.requestFloat();
        return;
      }
      this.finish();
      connect();
    };
    card.querySelector('[data-skip]').onclick = () => {
      if(!this.meeting?.friend)this.mark('end');
      this.finish();
    };
    card.querySelector('[data-next]').onclick = () => {
      if (this.index + 1 === this.steps.length) this.finish();
      else this.go(this.index + 1);
    };
  }
  restore(keeper,config){
    this.learned=new Set(keeper?.intro||[]);
    this.touch=config.capabilities.touch;
    this.hint();
  }
  mark(step){
    if(this.learned.has(step))return;
    if(step!=='begin'&&step!=='end'&&!this.learned.has('begin'))return;
    this.learned.add(step);
    window.qpet.learn?.(step);
    this.hint();
  }
  hint(){
    const a=this.practice;
    document.querySelectorAll('[data-lesson]').forEach(el=>el.removeAttribute('data-lesson'));
    const known=k=>this.learned.has(k);
    a.hidden=true;
    if(!known('begin')||known('end')||this.open)return;
    const touched=known('pet')||known('pat')||known('care');
    const task=[
      ['pat',this.touch?'轻轻拍一下我的背吧。':'用左键轻轻拍拍我的背吧。'],
      ['pet',this.touch?'顺着我的毛滑一滑。':'按住右键，顺着我的毛滑一滑。'],
      ['menu',this.touch?'长按我或下方头像，打开环形菜单。轻点选择道具。':'按住右键滑选道具。睡着后，可以盖毯子。','#roomProfile'],
      ['care','一起吃点东西，或喝口水吧。','#roomFeed'],
      ['link','想让我记住更多一起做的事吗？','#roomHeart'],
      ['estate','一起去小小世界看看新家吧。','#worldMode']
    ].find(([id])=>!known(id)&&(id!=='link'||touched));
    if(!task)return;
    const [id,line,target]=task;
    a.dataset.goal=id;a.hidden=false;
    a.querySelector('span').textContent=line;
    const link=a.querySelector('button');
    link.hidden=id!=='link';link.textContent='心有灵犀';
    if(target)document.querySelector(target)?.setAttribute('data-lesson','');
    if(id==='link')a.lastElementChild.onclick=()=>this.mark('link');
    else a.lastElementChild.onclick=()=>this.mark('end');
  }
  get open() { return !this.card.hidden; }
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
  start(config,meeting,resume=false) {
    if(resume){
      // Replay the help cards, but only prompt for unfinished activities.
      this.learned.add('begin');this.learned.delete('end');
      window.qpet.learn?.('resume');
    }
    const touch = config.capabilities.touch;
    const overlay = config.capabilities.overlay;
    this.meeting = meeting;
    this.practice.hidden=true;
    if(meeting&&!meeting.friend){
      this.learned.add('begin');window.qpet.learn?.('begin');
    }
    const play = ['先打个招呼', touch ? '轻点拍拍，滑动顺毛。双击试试说「贴贴」。'
        : '左键拍拍，右键顺毛。点气泡说「贴贴」。'];
    const care = ['和我一起玩', touch ? '长按我或下方头像，打开环形菜单。轻点选择道具。'
        : '按住右键滑选道具。睡着后，可以盖毯子。'];
    const offer=touch&&overlay&&!config.keepFloating;
    this.steps = meeting?.friend ? [
      [meeting.hello, firstWords[meeting.breed][0]],
      ['今天起，我们是一家人啦', '听到你叫我，我就会过来。现在让我挨着你坐一会儿吧。', firstWords[meeting.breed][1]]
    ] : meeting ? [
      [meeting.hello, firstWords[meeting.breed][0]],
      ...(offer?[['想带我去桌面吗？','开启悬浮小窗后，我可以陪你看别的应用。要先允许我显示在其他应用上层哦。','gaze','overlay']]:[])
    ] : [
      play, care,
      ['换个角度看', touch ? '在空白处单指拖动环视，双指轻点回正。'
        : '按住 Shift 拖动环视，Shift 单击回正。'],
      touch ? (overlay ? ['换个地方陪你', '设置里可开启悬浮小窗，直接拖动，长按可放大或回小窝。']
        : ['看看我的状态','点我的头像看看心情，点旁边就能收起。'])
        : config.experience.snap ? ['留一点安静', '贴边后继续向左或右推才收起，拉出来就回来。提醒可在设置里关。']
        : ['小客人来啦', '点气泡说「来只蝴蝶」。设置里能调整提醒和声音。']
    ];
    this.card.hidden = false;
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
    progress.setAttribute('aria-label', `第 ${index + 1} 步，共 ${this.steps.length} 步`);
    progress.replaceChildren(...this.steps.map((step, i) => {
      const dot = document.createElement('i');
      if (i === index) dot.classList.add('current');
      return dot;
    }));
    el.querySelector('[data-next]').textContent = this.offering?'暂时不用':index + 1 === this.steps.length ? '知道啦' : '下一步';
  }
  finish() {
    if (!this.open) return;
    this.card.hidden = true;
    this.watch(false);
    this.meeting = null;
    this.done();
    this.hint();
  }
}
