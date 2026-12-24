'use strict';

// Keep the menu, help text and registration in sync. Do not unregister a
// shortcut owned by anything else when an accelerator is already taken.
const bindings = [
  ['feed', '喂饭', 'Ctrl+Alt+1'],
  ['water', '喂水', 'Ctrl+Alt+2'],
  ['play', '陪玩', 'Ctrl+Alt+3'],
  ['gaze', '对视', 'Ctrl+Alt+4'],
  ['panel', '开关调试面板', 'Ctrl+Alt+D'],
  ['debug', '打开动作调试', 'Ctrl+Alt+Shift+D']
].map(([id, label, key]) => [id, label,
  process.platform === 'darwin' ? key.replace('Ctrl+Alt', 'Command+Option') : key]);
function createShortcuts(service, run) {
  const registered = new Set();
  function stop() {
    for (const accelerator of registered) service.unregister(accelerator);
    registered.clear();
  }
  let unlocked=false;
  const visible=()=>bindings.filter(([id])=>unlocked || !['debug','panel'].includes(id));
  function enable(active,debug=false) {
    unlocked=debug;
    stop();
    if (!active) return;
    for (const [id, , key] of visible()) {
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
    return visible().map(([id, label, key]) => ({ id, label, key, available: registered.has(key) }));
  }
  return { enable, info, stop };
}
module.exports = { createShortcuts };
