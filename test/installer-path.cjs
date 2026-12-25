'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { nsis } = require('../package.json').build;

if (process.platform !== 'win32') throw new Error('Run on Windows after building the NSIS package.');
const cache = process.env.ELECTRON_BUILDER_CACHE || path.join(process.env.LOCALAPPDATA, 'electron-builder', 'Cache');
const compiler = process.env.ELECTRON_BUILDER_NSIS_DIR || path.join(cache, 'nsis', 'nsis-3.0.4.1');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist');
fs.mkdirSync(output, { recursive: true });
const dir = fs.mkdtempSync(path.join(output, 'qpet-check-'));
const marker = path.join(dir, 'reached.txt');

function check(target, expected, select = false) {
  fs.rmSync(marker, { force: true });
  const args = select ? ['/S', '/select'] : ['/S'];
  // NSIS requires /D to be last and unquoted, even with spaces.
  const result = spawnSync(path.join(dir, 'check.exe'), [...args, '/D=' + target],
    { windowsHide: true, windowsVerbatimArguments: true, timeout: 15000 });
  if (result.error) throw result.error;
  assert.equal(result.status, expected ? 0 : 5, target);
  assert.equal(fs.existsSync(marker), Boolean(expected), target);
  if (expected) assert.equal(fs.readFileSync(marker, 'utf16le'), expected);
}

try {
  assert.equal(nsis.oneClick, false);
  assert.ok(!nsis.allowToChangeInstallationDirectory, 'Only show the validated directory page');
  execFileSync(path.join(compiler, 'makensis.exe'), ['/V2', '/INPUTCHARSET', 'UTF8',
    '/DOUT=' + dir, '/DHOOK=' + path.resolve(root, nsis.include), path.join(__dirname, 'installer-path.nsi')],
    { windowsHide: true, stdio: 'inherit' });

  const parent = path.join(dir, '模拟 安装');
  const folder = path.join(parent, 'qpet');
  check(parent, folder, true);
  check(folder, folder, true);
  const mixed = path.join(parent, 'QPet');
  check(mixed + '\\', mixed, true);
  assert.deepEqual(fs.readdirSync(folder), []);
  const file = path.join(folder, 'keep.txt');
  fs.writeFileSync(file, 'keep');
  check(file, null);
  check(file, null, true);
  check(folder, null);
  check(parent, null, true);
  assert.equal(fs.readFileSync(file, 'utf8'), 'keep');
  fs.writeFileSync(path.join(folder, 'Uninstall QPet.exe'), '');
  check(folder, folder);
  assert.deepEqual(fs.readdirSync(folder).sort(), ['Uninstall QPet.exe', 'keep.txt']);
  console.log('Windows directory checks passed. No application was installed.');
} finally {
  if (path.dirname(fs.realpathSync(dir)) === fs.realpathSync(output)) {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}
