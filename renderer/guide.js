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
      <p aria-live="polite"></p>
      <div class="step-footer"><span></span><button type="button" data-connect hidden>去设置</button><button type="button" data-next></button></div>`;
    document.body.appendChild(card);
    this.done = done;
    card.querySelector('[data-connect]').onclick = () => {
      this.finish();
      connect();
    };
    card.querySelector('[data-skip]').onclick = () => this.finish();
    card.querySelector('[data-next]').onclick = () => {
      if (this.index + 1 === this.steps.length) this.finish();
      else this.go(this.index + 1);
    };
  }
  get open() { return !this.card.hidden; }
  start(config,meeting) {
    const touch = config.capabilities.touch;
    const overlay = config.capabilities.overlay;
    this.meeting = meeting;
    const play = ['先打个招呼', touch ? '轻点拍拍，滑动顺毛。双击试试说「贴贴」。'
        : '左键拍拍，右键顺毛。双击说「贴贴」。'];
    const care = ['和我一起玩', touch ? '长按再滑动选道具。睡着后，可以盖毯子。'
        : '按住右键滑选道具。睡着后，可以盖毯子。'];
    this.steps = meeting ? [
      [meeting.hello, firstWords[meeting.breed][0]],
      ['靠近一点点',play[1],firstWords[meeting.breed][1]],
      [...care,'gaze'],
      ['想和我多聊聊吗？','可以在「心有灵犀」连接大模型。晚点再说也好，我会一直陪你。','slow_blink']
    ] : [
      play, care,
      ['换个角度看', touch ? '双指一起拖动环视，双指轻点回正。'
        : '按住 Shift 拖动环视，Shift 单击回正。'],
      touch ? (overlay ? ['换个地方陪你', '设置里可开启悬浮小窗，直接拖动，长按可放大或回小窝。']
        : ['一起拨毛线球', config.capabilities.tilt && config.experience.tilt
          ? '点毛线球，轻轻倾斜手机，也可以用手指拨给我。'
          : '点毛线球，用手指把球拨给我，看看我能接几次。'])
        : config.experience.snap ? ['留一点安静', '贴边后继续向左或右推才收起，拉出来就回来。提醒可在设置里关。']
        : ['小客人来啦', '双击说「来只蝴蝶」。设置里能调整提醒和声音。']
    ];
    this.card.hidden = false;
    this.card.toggleAttribute('data-meeting',!!meeting);
    this.go(0);
  }
  go(index) {
    this.index = index;
    const el = this.card;
    const [title, line, action] = this.steps[index];
    const connect = this.meeting && index === this.steps.length-1;
    el.querySelector('[data-connect]').hidden = !connect;
    if(action)this.meeting?.play(action);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.querySelector('p').animate([{opacity:.4,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:220});
    }
    el.querySelector('b').textContent = title;
    el.querySelector('p').textContent = line;
    const progress = el.querySelector('.step-footer span');
    progress.setAttribute('aria-label', `第 ${index + 1} 步，共 ${this.steps.length} 步`);
    progress.replaceChildren(...this.steps.map((step, i) => {
      const dot = document.createElement('i');
      if (i === index) dot.classList.add('current');
      return dot;
    }));
    el.querySelector('[data-next]').textContent = connect ? '以后再说' : index + 1 === this.steps.length ? '知道啦' : '下一步';
  }
  finish() {
    if (!this.open) return;
    this.card.hidden = true;
    this.meeting = null;
    this.done();
  }
}
