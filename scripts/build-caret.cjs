'use strict';
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function build(ctx) {
  if (ctx && ctx.electronPlatformName !== 'win32') return;
  if (process.platform !== 'win32') return;
  const home = path.resolve(__dirname, '..');
  const dir = path.join(home, 'build', 'native');
  const file = path.join(dir, 'QPetCaret.exe');
  const source = path.join(home, 'native', 'QPetCaret.cs');
  const framework = ['Framework64', 'Framework']
    .map((name) => path.join(process.env.SystemRoot, 'Microsoft.NET', name, 'v4.0.30319'))
    .find((x) => fs.existsSync(path.join(x, 'csc.exe')));
  if (!framework) throw new Error('Windows .NET Framework 4.x compiler not found');
  if (!ctx && fs.existsSync(file) && fs.statSync(file).mtimeMs > fs.statSync(source).mtimeMs) return;
  fs.mkdirSync(dir, { recursive: true });
  const refs = [
    'Accessibility.dll',
    'WPF/UIAutomationClient.dll',
    'WPF/UIAutomationTypes.dll',
    'WPF/WindowsBase.dll'
  ];
  execFileSync(
    path.join(framework, 'csc.exe'),
    [
      '/nologo',
      '/optimize+',
      '/target:exe',
      '/out:' + file,
      ...refs.map((r) => '/reference:' + path.join(framework, r)),
      source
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
