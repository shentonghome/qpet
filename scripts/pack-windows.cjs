'use strict';

const path = require('node:path');
const { setTimeout: wait } = require('node:timers/promises');
const installed = new WeakSet();

// In electron-builder 25 the executable is renamed immediately before the
// integrity resource is written. A Windows file scanner may still hold it.
// Retry only a failed open (no write occurred), never a failed write or the
// rename. Keep builder's ASAR calculation and PE resource writer intact.
module.exports = function guardExecutable(builder = require('app-builder-lib/out/electron/electronWin'), delay = wait) {
  if (installed.has(builder)) return;
  const write = builder.addWinAsarIntegrity;
  if (typeof write !== 'function') throw new Error('Check electron-builder Windows integrity hook');
  builder.addWinAsarIntegrity = async function (file, integrity) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await write(file, integrity);
      } catch (error) {
        if (attempt >= 5 || error.syscall !== 'open' || error.path !== file ||
            path.basename(file) !== 'QPet.exe' || !['EBUSY', 'EPERM', 'EACCES', 'UNKNOWN'].includes(error.code)) {
          throw error;
        }
        await delay(250 * 2 ** attempt);
      }
    }
  };
  installed.add(builder);
};
