'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');

function coarse(value) {
  const match = /^(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)$/.exec(String(value).trim());
  if (!match || Math.abs(+match[1]) > 90 || Math.abs(+match[2]) > 180) return null;
  return { lat: Math.round(Number(match[1])*10)/10, lon: Math.round(Number(match[2])*10)/10 };
}

// Only called from the visible settings window. Never fall back to an IP
// service, store raw coordinates or expose stderr to the renderer.
function locate(app, platform = process.platform, run = execFile) {
  const linux = platform === 'linux';
  if (!linux && !['win32','darwin'].includes(platform)) return Promise.resolve(null);
  const helper = linux ? '/usr/bin/python3' :
    path.join(app.isPackaged ? process.resourcesPath : path.join(__dirname, '..', 'build'),
      'native', platform === 'darwin' ? 'QPetCaret' : 'QPetCaret.exe');
  const args = linux ? ['-I','-c',fs.readFileSync(path.join(__dirname,'portal.py'),'utf8')] : ['--locate'];
  return new Promise(resolve => {
    run(helper,args,{windowsHide:true,encoding:'utf8',timeout:21000,maxBuffer:16384},
      (err, data)=>resolve(err ? null : coarse(data)));
  });
}

module.exports = {coarse, locate};
