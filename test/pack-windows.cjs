'use strict';
const assert = require('node:assert/strict');
const guard = require('../scripts/pack-windows.cjs');

async function test() {
  const file = 'dist/QPet.exe';
  const digest = { 'resources/app.asar': { algorithm: 'SHA256', hash: 'test' } };
  const locked = { syscall: 'open', path: file, code: 'UNKNOWN' };
  const delays = [];
  let remaining = 3;
  let failure = locked;
  const hook = { async addWinAsarIntegrity(exe, data) {
    assert.equal(exe, file);
    assert.equal(data, digest);
    if (remaining-- > 0) throw failure;
    return 'complete';
  }};
  guard(hook, ms => delays.push(ms));
  guard(hook);
  assert.equal(await hook.addWinAsarIntegrity(file, digest), 'complete');
  assert.deepEqual(delays, [250, 500, 1000]);
  for (const extra of [{code: 'ENOENT'}, {syscall: 'write'}, {path: 'other.exe'}, {code: 'EBUSY'}]) {
    remaining = 10;
    delays.length = 0;
    failure = { ...locked, ...extra };
    await assert.rejects(hook.addWinAsarIntegrity(file, digest), e => e === failure);
    assert.equal(delays.length, extra.code === 'EBUSY' ? 5 : 0);
  }
  console.log('Windows packaging retry scope and limits passed.');
}
test().catch(error => { console.error(error); process.exitCode = 1; });
