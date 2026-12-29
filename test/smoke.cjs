'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

const packed = process.argv.includes('--packed');
const root = path.resolve(__dirname, '..');
const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'qpet-electron-'));
function packedPath() {
  const build = path.join(root, 'dist');
  if (process.platform === 'darwin') {
    const dir = process.arch === 'arm64' ? 'mac-arm64' : 'mac';
    return path.join(build, dir, 'QPet.app', 'Contents', 'MacOS', 'QPet');
  }
  if (process.platform === 'linux') return path.join(build, 'linux-unpacked', 'qpet');
  return path.join(build, 'win-unpacked', 'QPet.exe');
}
const exe = packed ? packedPath() : require('electron');
const report = path.join(root, 'smoke-result.json');
const before = fs.existsSync(report) ? fs.statSync(report).mtimeMs : 0;
try {
  if (packed) {
    const mac = process.platform === 'darwin';
    const resources = path.resolve(path.dirname(exe), mac ? '../Resources' : 'resources');
    const asar = require('@electron/asar');
    const archive = path.join(resources, 'app.asar');
    const version = JSON.parse(asar.extractFile(archive, 'package.json')).version;
    assert.equal(version, require('../package.json').version, 'outdated package');
    if (mac || process.platform === 'win32') {
      const helper = path.join(resources, 'native', mac ? 'QPetCaret' : 'QPetCaret.exe');
      assert.ok(fs.existsSync(helper) && fs.statSync(helper).size > 0, 'missing native helper ' + helper);
      fs.accessSync(helper, fs.constants.X_OK);
    }
    // Compare every shipping script and asset. A stale mesh worker,
    // portrait or update key can otherwise go unnoticed at boot.
    for (const dir of ['assets','renderer','main','preload','shared','mobile']) {
      for (const file of fs.readdirSync(path.join(root,dir),{recursive:true})) {
        if(dir==='mobile'&&file==='bridge.js')continue; // Android's native transport
        const name=path.join(dir,file);
        const local=path.join(root,name);
        if(fs.statSync(local).isFile())
          assert.ok(asar.extractFile(archive,name).equals(fs.readFileSync(local)),name);
      }
    }
    const three=path.join('node_modules','three','build','three.module.min.js');
    assert.ok(asar.extractFile(archive,three).equals(fs.readFileSync(path.join(root,three))),three);
    assert.ok(asar.extractFile(archive,'LICENSE').equals(fs.readFileSync(path.join(root,'LICENSE'))));
  }
  const child = spawnSync(exe, [...(packed ? [] : [root]), '--smoke'], {
    cwd: root,
    timeout: 265000,
    env: { ...process.env, TMP: sandbox, TEMP: sandbox, TMPDIR: sandbox },
    stdio: 'inherit'
  });
  if (child.error) throw child.error;
  assert.ok(fs.existsSync(report) && fs.statSync(report).mtimeMs > before,
    'missing new smoke report (exit '+child.status+', signal '+child.signal+')');
  const { res, settings, brain, data, logs } = JSON.parse(fs.readFileSync(report, 'utf8'));
  assert.ok(!brain?.error, brain?.error);
  assert.equal(res?.errAfter, '', res?.error || res?.err);
  assert.ok(
    res.ready &&
      res.rigOk &&
      res.interactOk &&
      res.radialOpen &&
      res.noClickChoice &&
      res.toolAfterWand &&
      res.toolAfterWheel &&
      res.rightClickNoMenu &&
      res.rightShortPetAnim &&
      res.radialClosedAfterPick &&
      res.poopUi.cleared
  );
  assert.equal(Object.keys(res.animTest).length, 15);
  assert.ok(Object.values(res.animTest).every((x) => x === 'ok'));
  assert.ok(
    res.debugShown && res.debugSeparate,
    JSON.stringify([res.debugText, res.noInlineDebug, res.debugHiddenWithPet, res.trayHud])
  );
  for (const size of ['small', 'medium', 'large'])
    assert.equal(res.sizes?.[size]?.ok, true, JSON.stringify(res.sizes));
  assert.deepEqual([res.winSize.w, res.winSize.h], res.sizes.medium.dims);
  assert.deepEqual(settings.sizeChoices, ['small', 'medium', 'large']);
  const expectedVersion='v'+require('../package.json').version;
  assert.deepEqual(settings.versions,[expectedVersion,expectedVersion]);
  assert.ok(res.lockedPet && res.rosterOk,'permanent slot guards');
  assert.ok(settings.hasNewControls && settings.breedBtns === 3 && settings.homeSlots>=3 && !settings.err, JSON.stringify(settings));
  assert.ok(data.cfgIsInQpet && data.hasRequest && data.hasResponse);
  assert.ok(brain.weather.ok && brain.chatTool.hasTool && brain.sleepTick.reviewed && !brain.sleepTick.dream && brain.compaction.usedLLM);
  assert.ok(brain.pat.third && !brain.pat.first && !brain.pat.second);
  for (const name of [
    'chatInterrupt',
    'chatIgnored',
    'noChatEcho',
    'externalResumed',
    'activeAfterTyping',
    'activeAfterRelocateMove',
    'activeDuringGrace',
    'blockedByCooldown',
    'reactivatedAfterCooldown',
    'mouseMoveNoTrigger',
    'activeBeforeLock',
    'lockedOff',
    'sleepingNever'
  ])
    assert.equal(brain.typingSense[name], true, 'typing.' + name);
  assert.equal(brain.typingSense.activeAfterStop, false);
  for (const group of ['context', 'carePrompts', 'companionship']) {
    assert.ok(Object.keys(brain[group]).length > 0);
    for (const [key, value] of Object.entries(brain[group])) assert.equal(value, true, group + '.' + key);
  }
  assert.deepEqual(
    logs.filter((x) => x.level >= 3),
    []
  );
  assert.equal(child.status, 0);
  console.log(
    `Electron ${packed ? 'packaged' : 'source'}: 15 rigs, three sizes, separate debug, UI, settings, care, loopback weather and LLM, ${Object.keys(brain.companionship).length} companionship checks passed.`
  );
} finally {
  fs.rmSync(sandbox, { recursive: true, force: true, maxRetries: 5 });
}
