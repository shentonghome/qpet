'use strict';

// Keep the menu, help text and registration in sync. Do not unregister a
// shortcut owned by anything else when an accelerator is already taken.
const bindings = [
  ['feed', '喂饭', 'Ctrl+Alt+1'],
  ['water', '喂水', 'Ctrl+Alt+2'],
  ['play', '陪玩', 'Ctrl+Alt+3'],
  ['gaze', '对视', 'Ctrl+Alt+4'],
  ['panel', '开关调试面板', 'Ctrl+Alt+D'],
  ['debug', '显示或隐藏托盘调试菜单', 'Ctrl+Alt+Shift+D']
].map(([id, label, key]) => [id, label,
  process.platform === 'darwin' ? key.replace('Ctrl+Alt', 'Command+Option') : key]);
function createShortcuts(service, run) {
  const registered = new Set();
  function stop() {
    for (const accelerator of registered) service.unregister(accelerator);
    registered.clear();
  }
  function enable(active) {
    stop();
    if (!active) return;
    for (const [id, , key] of bindings) {
      let last = 0;
      try {
        if (
          service.register(key, () => {
            const now = Date.now();
            if (now - last < 1000) return;
            last = now;
            run(id);
          })
        )
          registered.add(key);
      } catch {}
    }
  }
  function info() {
    return bindings.map(([id, label, key]) => ({ id, label, key, available: registered.has(key) }));
  }
  return { enable, info, stop };
}
const groups = [
  ['亲近与回应', 'gaze nuzzle nose_touch peekaboo invite flex_paw rub wave slow_blink wink giggle head_tilt come'],
  ['姿态与休息', 'stand sit lie loaf chin_rest curl daze sleep wake stretch yawn sunbathe'],
  ['玩耍与运动', 'dance welcome_wag stalk play tease play_bow hop roll pounce tailplay run wander dig knead sharpen_claws'],
  ['日常照顾', 'feed water heal bathe groom pat pet shake scratch'],
  ['表情与声音', 'look listen sniff blep pant sneeze meow hiss growl howl bark refuse']
];
function actionMenu(core, breed, preview) {
  const allowed = new Set(core.getBreedToolActions(breed));
  allowed.add('sneeze');
  return groups
    .map(([label, ids]) => ({
      label,
      submenu: ids
        .split(' ')
        .filter((id) => allowed.has(id))
        .map((id) => ({
          label: core.ACTIONS[id].name,
          id: 'preview:' + id,
          click: () => preview(id)
        }))
    }))
    .filter((group) => group.submenu.length);
}
module.exports = { createShortcuts, actionMenu };
