// A quiet, dismissible first-run card. It stays out of the way of direct
// manipulation and leaves no permanent controls on the desktop.
export class Guide {
  constructor(done) {
    const card = this.card = document.createElement('section');
    card.id = 'firstSteps';
    card.hidden = true;
    card.setAttribute('aria-label', '新手指引');
    card.innerHTML = `
      <div class="step-header"><b></b><button type="button" data-skip>跳过</button></div>
      <p aria-live="polite"></p>
      <div class="step-footer"><span></span><button type="button" data-next></button></div>`;
    document.body.appendChild(card);
    this.done = done;
    card.querySelector('[data-skip]').onclick = () => this.finish();
    card.querySelector('[data-next]').onclick = () => {
      if (this.index + 1 === this.steps.length) this.finish();
      else this.go(this.index + 1);
    };
  }
  get open() { return !this.card.hidden; }
  start(config,hello='') {
    const touch = config.capabilities.touch;
    const overlay = config.capabilities.overlay;
    this.steps = [
      [hello||'先打个招呼', touch ? '轻点拍拍，滑动顺毛。双击试试说「贴贴」。'
        : '左键拍拍，右键顺毛。双击说「贴贴」。'],
      ['和我一起玩', touch ? '长按再滑动选道具。睡着后，可以盖毯子。'
        : '按住右键滑选道具。睡着后，可以盖毯子。'],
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
    this.go(0);
  }
  go(index) {
    this.index = index;
    const el = this.card;
    const [title, line] = this.steps[index];
    el.querySelector('b').textContent = title;
    el.querySelector('p').textContent = line;
    const progress = el.querySelector('.step-footer span');
    progress.setAttribute('aria-label', `第 ${index + 1} 步，共 ${this.steps.length} 步`);
    progress.replaceChildren(...this.steps.map((step, i) => {
      const dot = document.createElement('i');
      if (i === index) dot.classList.add('current');
      return dot;
    }));
    el.querySelector('[data-next]').textContent = index + 1 === this.steps.length ? '知道啦' : '下一步';
  }
  finish() {
    if (!this.open) return;
    this.card.hidden = true;
    this.done();
  }
}
