'use strict';
// Exercise the OS lock, not a stub of app.requestSingleInstanceLock().
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync, spawn } = require('node:child_process');
const { once } = require('node:events');
if (!process.versions.electron) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'qpet-single-'));
  try {
    const store = path.join(root, 'home', '.qpet');
    fs.mkdirSync(store, {recursive:true});
    fs.writeFileSync(path.join(store,'config.json'), JSON.stringify({
      shortcuts:false, hintGestureSeen:true, alwaysOnTop:false, clickThrough:false
    }));
    fs.writeFileSync(path.join(store,'state.json'),JSON.stringify(require('../shared/petCore').createState('american','银子')));
    const p = spawnSync(require('electron'), [__filename], {
      env:{ ...process.env, QPET_SINGLE_TEST:root }, timeout:30000, windowsHide:true, encoding:'utf8'
    });
    if (p.error) throw p.error;
    assert.equal(p.status,0,p.stdout + p.stderr);
    assert.ok(fs.existsSync(path.join(root, 'done')), p.stdout + p.stderr);
    console.log('Singleton: a second process restored the parked pet and exited without opening another window.');
  } finally {
    fs.rmSync(root,{recursive:true,force:true,maxRetries:3});
  }
} else {
  const { app, BrowserWindow } = require('electron');
  const root = process.env.QPET_SINGLE_TEST;
  assert.ok(root);
  const secondary = process.argv.includes('--secondary');
  for (const k of ['home','userData','sessionData','appData']) {
    const dir = path.join(root,k);
    fs.mkdirSync(dir,{recursive:true});
    app.setPath(k,dir);
  }
  os.homedir = () => path.join(root,'home');
  app.once('browser-window-created',(_, win)=>{
    if (secondary) app.exit(3);
    else win.webContents.once('did-finish-load',async()=>{
      try {
        const api = js => win.webContents.executeJavaScript('window.qpet.' + js);
        await api('hide()');
        assert.ok((await api('bootstrap()')).config.docked);
        const signal = once(app,'second-instance');
        const child = spawn(process.execPath, [__filename,'--secondary'], {windowsHide:true,stdio:'ignore'});
        const [status] = await once(child, 'exit');
        assert.equal(status,0);
        await signal;
        assert.equal(BrowserWindow.getAllWindows().length,1);
        assert.ok(win.isVisible());
        assert.equal((await api('bootstrap()')).config.docked,null);
        assert.equal((await api('getState()')).pet.name,'银子');
        fs.writeFileSync(path.join(root, 'done'),'ok');
        app.quit();
      } catch (e) {
        console.error(e);
        app.exit(1);
      }
    });
  });
  require('../main/main.js');
}
