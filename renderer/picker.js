// Keep each select as the real form field. Its options can change with
// breed and language, so read the list fresh whenever the sheet opens.
export function installPickers() {
  for (const field of document.querySelectorAll('select[data-language]')) {
    const describe = () => {
      const text = window.qpetI18n.t('语言');
      field.title = text;
      field.setAttribute('aria-label', text);
    };
    describe();
    window.addEventListener('qpet-language', describe);
  }
  if (!window.HTMLDialogElement?.prototype.showModal || matchMedia('(forced-colors: active)').matches) return;
  for (const field of document.querySelectorAll('select:not([multiple])')) {
    if (field.size > 1) continue;
    field.setAttribute('aria-haspopup', 'dialog');
    field.addEventListener('mousedown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      field.focus({ preventScroll:true });
    });
    field.addEventListener('click', event => {
      event.preventDefault();
      openPicker(field);
    });
    field.addEventListener('keydown', event => {
      if (event.isComposing || event.repeat || !['Enter', ' ', 'F4', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
      event.preventDefault();
      openPicker(field);
    });
  }
}

function openPicker(field) {
  if (field.disabled || document.querySelector('.pick-sheet[open]')) return;
  const options = Array.from(field.options).filter(opt => !opt.hidden && !opt.closest('optgroup[hidden]'));
  const dialog = document.createElement('dialog');
  dialog.className = 'pick-sheet';
  const top = document.createElement('div'), heading = document.createElement('strong'),
    close = document.createElement('button'), list = document.createElement('div');
  const label = field.labels?.[0]?.cloneNode(true);
  label?.querySelector('select')?.remove();
  const title = field.getAttribute('aria-label') || label?.textContent.trim() || field.selectedOptions[0]?.label || 'QPet';
  heading.textContent = title;
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', window.qpetI18n.t('取消'));
  close.addEventListener('click', () => dialog.close());
  top.append(heading, close);
  dialog.setAttribute('aria-label', title);
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', title);
  // Names in the language picker are autonyms.
  list.translate = false;
  const buttons = [];
  for (const opt of options) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', String(opt.selected));
    button.tabIndex = -1;
    button.textContent = opt.label;
    button.disabled = !!(opt.disabled || opt.closest('optgroup[disabled]'));
    if (field.dataset.language !== undefined) button.lang = opt.value;
    button.onclick = () => {
      dialog.close();
      if (opt.selected || !field.contains(opt)) return;
      field.selectedIndex = opt.index;
      field.dispatchEvent(new Event('input', { bubbles:true }));
      field.dispatchEvent(new Event('change', { bubbles:true }));
    };
    list.append(button);
    if (!button.disabled) buttons.push(button);
  }
  if (!buttons.length) return;
  field.setAttribute('aria-expanded','true');
  dialog.append(top, list);
  const refit = () => {
    if(dialog.open&&list.contains(document.activeElement))
      document.activeElement.scrollIntoView({block:'nearest'});
  };
  window.addEventListener('resize',refit);
  dialog.addEventListener('close', () => {
    window.removeEventListener('resize',refit);
    field.setAttribute('aria-expanded','false');
    dialog.remove();
    if (!document.querySelector('dialog[open]')) field.focus({ preventScroll:true });
  }, { once:true });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    }
  });
  const move = button => {
    for (const el of buttons) el.tabIndex = el === button ? 0 : -1;
    button.focus({ preventScroll:true });
    button.scrollIntoView({ block:'nearest' });
  };
  let keys = '', lastKey = 0;
  dialog.addEventListener('keydown', event => {
    const index = buttons.indexOf(document.activeElement);
    let target;
    if (event.key === 'ArrowDown') target = buttons[(index+1) % buttons.length];
    else if (event.key === 'ArrowUp') target = buttons.at(index <= 0 ? -1 : index-1);
    else if (event.key === 'Home') target = buttons[0];
    else if (event.key === 'End') target = buttons.at(-1);
    else if (event.key.length === 1 && event.key !== ' ' && !event.altKey && !event.metaKey && !event.ctrlKey) {
      keys = (event.timeStamp-lastKey > 650 ? '' : keys) + event.key.toLocaleLowerCase();
      lastKey = event.timeStamp;
      target = buttons.find(b => b.textContent.toLocaleLowerCase().startsWith(keys));
    }
    if (target) {
      event.preventDefault();
      event.stopPropagation();
      move(target);
    }
  });
  document.body.append(dialog);
  dialog.showModal();
  move(buttons.find(b => b.getAttribute('aria-selected') === 'true') || buttons[0]);
}
