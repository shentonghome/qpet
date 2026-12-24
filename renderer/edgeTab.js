// Small silhouettes stay legible at the edge of a real 43 DIP window.
const paw = (fur, pad, stripes = '') => `
  <g fill="${fur}">
    <path d="M12 41Q7 33 16 24C22 16 28 17 33 24Q42 34 36 41Q30 46 24 43Q16 46 12 41Z"/>
    <ellipse cx="8" cy="22" rx="5.2" ry="7" transform="rotate(-22 8 22)"/>
    <ellipse cx="18" cy="12" rx="5.3" ry="7.1" transform="rotate(-9 18 12)"/>
    <ellipse cx="31" cy="12" rx="5.3" ry="7" transform="rotate(9 31 12)"/>
    <ellipse cx="41" cy="22" rx="5" ry="7" transform="rotate(22 41 22)"/>
  </g>
  <g fill="${pad}" stroke="none">
    <path d="M16 34Q23 20 31 33Q34 40 26 38Q23 37 20 39Q14 39 16 34Z"/>
    <ellipse cx="8" cy="22" rx="2.8" ry="4"/><ellipse cx="41" cy="22" rx="2.6" ry="4"/>
    <ellipse cx="18" cy="12" rx="3" ry="4.5"/><ellipse cx="31" cy="12" rx="3" ry="4.5"/>
  </g>${stripes}`;
const ear = (fur, inner, mask) => `
  <path fill="${fur}" d="M5 36Q1 22 7 6Q10 3 19 15Q24 14 29 15Q40 1 42 7Q47 19 43 36Q37 42 24 42Q10 42 5 36Z"/>
  <path fill="${inner}" stroke="none" d="M8 21L10 10L16 18ZM32 18L39 10L40 21Z"/>${mask}
  <path d="M11 30Q15 34 18 30M30 30Q34 34 37 30" fill="none" stroke="#412b29" stroke-width="2.5"/>
  <path fill="#452c29" stroke="none" d="M21 33Q24 31 27 33Q24 39 21 33Z"/>`;
const marks = {
  siamese: paw('#654537','#f6ada2'),
  american: paw('#d7d9d9','#ec9e98','<path d="M11 34L16 32M37 33L32 31M22 20L24 25L26 20" fill="none" stroke="#545058"/>'),
  calico:ear('#ffc585','#fca5a1','<path d="M26 15Q35 5 40 7L41 26Q28 31 26 15Z" fill="#4e4050" stroke="none"/><circle cx="36" cy="35" r="1.5"/>'),
  tuxedo:ear('#413c51','#f5b9b5','<path fill="#fffef4" stroke="none" d="M7 33Q19 27 24 16Q29 27 42 33Q26 49 7 33"/>'),
  ragdoll:paw('#79738b','#efa2af'),
  devon:ear('#fff5ee','#efb6bc','<path fill="#999db3" stroke="none" d="M22 16Q36 14 43 21L41 32Q24 31 22 16Z"/>'),
  shiba:ear('#eb934b','#fcaba0','<path fill="#fff3d9" stroke="none" d="M7 33Q10 28 13 34Q24 24 36 34L41 32Q25 49 7 33"/>'),
  samoyed:paw('#fff7f3','#544750'),
  bichon:paw('#fffaf1','#e587a1'),
  collie:paw('#484458','#ffd4c7','<path d="M19 22L24 18L29 22L25 27Z" fill="#fff4e9" stroke="none"/>'),
  yorkie:ear('#ffe7ce','#efa69b','<path fill="#bd386c" d="M16 11L32 20L32 11L16 20Z"/>'),
  british: ear('#eea85f','#ffb9b8','<path fill="#fff7e2" stroke="none" d="M15 36Q24 27 33 36Q24 44 15 36Z"/>'),
  husky: ear('#554f53','#d79082','<path fill="#fffaf0" stroke="none" d="M6 33Q9 19 20 28L24 17L28 28Q39 19 42 33Q35 42 24 41Q13 41 6 33Z"/>'),
  orange: `<path fill="#f59c49" d="M11 43C-1 25 15 20 27 18Q33 16 29 13C22 7 34 0 40 9Q50 23 32 30Q20 33 25 40C26 46 15 48 11 43Z"/>
    <path d="M10 30Q17 31 19 37L8 35ZM19 21L25 29L17 25ZM32 17L41 20L34 23Z" fill="#b96032" stroke="none"/>
    <path fill="#ffedc0" d="M29 13C22 7 34 0 40 9L42 13Q34 10 31 15Z" stroke="none"/>`,
  golden: `<path fill="#f1bc66" d="M8 25Q8 9 24 9Q40 9 40 25V34Q24 48 8 34Z"/>
    <path fill="#cb7937" d="M13 11Q1 15 3 35Q11 42 13 31L16 15ZM35 11Q47 15 45 35Q37 42 35 31L32 15Z"/>
    <path stroke="none" fill="#fff1ce" d="M15 34Q24 22 33 34Q24 45 15 34Z"/>
    <path d="M14 26Q16 29 19 26M29 26Q32 29 34 26" fill="none"/>
    <path fill="#3d2928" d="M21 31Q24 30 27 31Q24 37 21 31Z"/>`
};

export class EdgeTab {
  constructor(restore) {
    const button = this.button = document.createElement('button');
    button.id = 'edgeTab';
    button.type = 'button';
    button.title = '往屏幕内拉，或轻点唤回伙伴';
    button.setAttribute('aria-label', button.title);
    button.innerHTML = '<svg viewBox="0 0 48 48" fill="none" stroke="#4a302b" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"></svg>';
    this.text = document.createElement('div');
    this.text.id = 'edgeNotice';
    this.text.setAttribute('role','status');
    document.body.append(button, this.text);
    let down = null;
    button.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      down = e;
      button.setPointerCapture(e.pointerId);
    };
    button.onpointerup = (e) => {
      if (down?.pointerId !== e.pointerId) return;
      const dx = e.screenX - down.screenX, dy = e.screenY - down.screenY;
      down = null;
      const inward = { left: dx, right: -dx, top: dy, bottom: -dy }[this.side];
      if (inward > 10 || Math.hypot(dx, dy) < 6) restore();
    };
    button.onpointercancel = () => { down = null; };
    button.onclick = (e) => { if (e.detail === 0) restore(); };
  }
  set(side, breed) {
    if (this.side === side && this.breed === breed) return;
    this.side = side;
    this.breed = breed;
    document.body.classList.toggle('docked', !!side);
    document.body.dataset.edge = side || '';
    this.button.querySelector('svg').innerHTML = marks[breed] || marks.siamese;
    this.text.textContent = '';
  }
  notice(text) {
    this.text.textContent = text;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.text.textContent = ''; }, 5300);
  }
}
