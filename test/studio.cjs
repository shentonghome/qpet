// npm run inspect:motion -- siamese,golden wave,groom 0.18,0.5,0.74 --side
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const dir = path.resolve(__dirname, '../dist/motion');
const { app, BrowserWindow } = require('electron');
if (!app) {
  const output = spawnSync(require('electron'), [__filename, ...process.argv.slice(2)], {
    stdio: 'inherit', windowsHide: true, timeout: 900000
  });
  if (output.error) throw output.error;
  process.exit(output.status ?? 1);
}
fs.mkdirSync(dir, { recursive: true });
app.setPath('userData', path.join(dir, 'studio'));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, backgroundThrottling:false } });
  const page = win.webContents;
  page.on('console-message', (_e, level, text) => { if (level >= 2) console.log(text); });
  await win.loadFile(path.join(__dirname, 'studio.html'));
  const [breeds, moves, times] = process.argv.slice(2).filter((v) => !v.startsWith('--'));
  const core = require('../shared/petCore');
  const samples = (times || '0.45').split(',').map(Number);
  const side = process.argv.includes('--side');
  for (const { id: breed } of core.BREEDS) {
    if (breeds && breeds !== 'all' && !breeds.split(',').includes(breed)) continue;
    const options = {
      breed, moves: moves && moves !== 'all' ? moves.split(',') : null, samples, side,
      scenery: process.argv.includes('--scene'),
      orbit: process.argv.includes('--orbit'),
      size: Number(process.env.STUDIO_SIZE) || 181, columns: Number(process.env.STUDIO_COLUMNS) || 6,
      offset: Number(process.env.STUDIO_OFFSET) || 0, bed: process.argv.includes('--bed') ? 'always' : process.argv.includes('--auto')?'auto':'off',
      portrait:process.argv.includes('--portrait'), cover: process.argv.includes('--cover')
    };
    if(options.moves?.some(key=>key.startsWith('occasion_')))options.events=require('./celebrations.cjs')(breed);
    const url = await page.executeJavaScript("import('./studio.js').then(m=>m.sheet(" + JSON.stringify(options) + '))');
    const suffix=options.moves?.some(k=>k.startsWith('personalTale'))?(options.portrait?'-portrait-tale':'-tale'):options.events?'-occasions':side?'-side':options.portrait?'-desk':'';
    const file = path.join(dir, breed + suffix + '.png');
    fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(file);
  }
  app.quit();
}).catch((err) => { console.error(err); app.exit(1); });
