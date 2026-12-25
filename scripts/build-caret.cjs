'use strict';
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function build(ctx) {
  const target = ctx?.electronPlatformName || process.platform;
  const home = path.resolve(__dirname, '..');
  // The dev app can keep its helper open while a release is being built.
  const dir = path.join(home, 'build', 'native', ctx && target === 'win32' ? 'release' : '');
  if (target === 'darwin') {
    const file = path.join(dir, 'QPetCaret');
    const source = path.join(home, 'native', 'QPetCaret.c');
    const climate = path.join(home, 'native', 'WeatherLocation.m');
    const speech = path.join(home,'native','Dictation.m');
    if (process.platform !== target) {
      if (!fs.existsSync(file)) throw new Error('Build the macOS input helper on a Mac before packaging.');
      return;
    }
    const metadata=path.join(home,'package.json');
    if (!ctx && fs.existsSync(file) && [source,climate,speech,__filename,metadata]
        .every(p=>fs.statSync(p).mtimeMs<fs.statSync(file).mtimeMs)) return;
    fs.mkdirSync(dir, { recursive: true });
    // Also embed the usage descriptions for launches outside QPet.app,
    // including npm start. A command-line helper has no separate app bundle.
    const {appId,mac}=JSON.parse(fs.readFileSync(metadata,'utf8')).build;
    const info=path.join(dir,'QPetCaret.plist');
    const plist={CFBundleIdentifier:appId+'.caret',CFBundleName:'QPet',...mac.extendInfo};
    const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    fs.writeFileSync(info,'<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict>'+
      Object.entries(plist).map(([k,v])=>'<key>'+k+'</key>'+
        (typeof v==='boolean'?'<'+v+'/>':'<string>'+xml(v)+'</string>')).join('')+'</dict></plist>');
    execFileSync('xcrun', [
      'clang', '-O2', '-Wall', '-arch', 'arm64', '-arch', 'x86_64',
      '-mmacosx-version-min=11.0', source, climate, speech, '-framework', 'ApplicationServices',
      '-framework','AVFoundation','-framework','Speech',
      '-framework', 'Foundation', '-framework', 'CoreLocation', '-framework', 'CoreAudio',
      '-framework', 'CoreFoundation', '-Xlinker', '-sectcreate', '-Xlinker', '__TEXT',
      '-Xlinker', '__info_plist', '-Xlinker', info, '-o', file
    ], { stdio: 'inherit' });
    return;
  }
  if (target !== 'win32' || process.platform !== 'win32') return;
  if (ctx) require('./pack-windows.cjs')();
  const file = path.join(dir, 'QPetCaret.exe');
  const source = path.join(home, 'native', 'QPetCaret.cs');
  const playback = path.join(home, 'native', 'Playback.cs');
  const speech = path.join(home,'native','Dictation.cs');
  const framework = ['Framework64', 'Framework']
    .map((name) => path.join(process.env.SystemRoot, 'Microsoft.NET', name, 'v4.0.30319'))
    .find((x) => fs.existsSync(path.join(x, 'csc.exe')));
  if (!framework) throw new Error('Windows .NET Framework 4.x compiler not found');
  if (!ctx && fs.existsSync(file) && [source,playback,speech,__filename].every(s=>fs.statSync(file).mtimeMs>fs.statSync(s).mtimeMs)) return;
  fs.mkdirSync(dir, { recursive: true });
  const refs = [
    'Accessibility.dll','System.Windows.Forms.dll','System.Device.dll',
    'WPF/UIAutomationClient.dll',
    'WPF/UIAutomationTypes.dll',
    'WPF/WindowsBase.dll',
    'WPF/System.Speech.dll'
  ];
  execFileSync(
    path.join(framework, 'csc.exe'),
    [
      '/nologo',
      '/optimize+',
      '/target:exe',
      '/out:' + file,
      ...refs.map((r) => '/reference:' + path.join(framework, r)),
      source, playback, speech
    ],
    { stdio: 'inherit', windowsHide: true }
  );
}
module.exports = build;
if (require.main === module) {
  try {
    build();
  } catch (error) {
    console.warn('插入光标定位不可用，将跟随鼠标。', error.message);
    if (process.argv.includes('--required')) process.exitCode = 1;
  }
}
