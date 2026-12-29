'use strict';
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '..');
// The renderer test uses the exact APK asset pipeline without replacing
// any inputs of a Gradle task that may still be reading them.
function destination(fixture=false){
  const relative=fixture?'dist/mobile-check/generated':'android/app/build/generated/qpet';
  const generated=path.join(root,relative);
  return {relative,generated,web:path.join(generated,'assets'),res:path.join(generated,'res')};
}

function stage(fixture=false) {
  const {relative,generated,web,res}=destination(fixture);
  // Local assets are the same renderer and the npm-locked Three.js build.
  // Only these explicit subtrees are distributable. No config, test fixtures,
  // developer tools, recordings or keys from the working directory.
  const three = 'node_modules/three/build/three.module.min.js';
  if (!fs.existsSync(path.join(root,three))) throw Error('Missing three. Run npm ci in '+root);
  const put = (file, data) => {
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,data);
  };
  const get = rel => fs.readFileSync(path.join(root,rel));
  const copy = (rel, name=rel) => put(path.join(web,name),get(rel));
  function subtree(dir,pattern) {
    for (const f of fs.readdirSync(path.join(root,dir),{withFileTypes:true})) {
      const name = dir+'/'+f.name;
      if (f.isDirectory()) subtree(name,pattern);
      else if (f.isFile() && pattern.test(name) && !f.name.startsWith('debug')) copy(name);
    }
  }
  if (fs.existsSync(generated)) {
    if (fs.realpathSync(generated)!==path.join(fs.realpathSync(root),relative))
      throw Error('Unsafe output path '+generated);
    fs.rmSync(generated,{recursive:true,force:true});
  }
  subtree('assets/sounds',/\.(mp3|wav)$/);
  subtree('assets/music',/\.mp3$/);
  subtree('renderer',/\.(js|css|webp|png)$/);
  subtree('mobile',/\.(js|css|webp|png)$/);
  const shared=['locale','commonLabels','platform','catalog','traces','homeHabits','scroll','blueprint','habitat','angling','garden','companionship','calendar','availability','petCore','dialogue','interaction','memory','reminders','climate','keeper','testHome','agency','usage','resonance','seasons','sceneMind','modelLink','releaseNotice','homes','localSession','archive','visits'];
  for (const name of shared) copy('shared/'+name+'.js');
  copy('shared/providerPages.js');
  put(path.join(web,'assets/providerPages.json'),JSON.stringify(require('../shared/providerPages')));
  copy(three);
  copy('assets/release-public.pem');
  copy('assets/admin-verifier.json');
  copy('assets/NOTICES.txt');
  copy('LICENSE','LICENSE.txt');
  copy('node_modules/three/LICENSE','node_modules/three/LICENSE.txt');
  for (const page of ['welcome','index','settings']) {
    const rel='renderer/'+page+'.html';
    const deps = page==='settings'?['locale','commonLabels','platform','calendar','resonance','providerPages']:shared;
    // One game canvas moves between a 43dp tab, the overlay and the room.
    // Keep one CSS pixel per dp when Chromium changes its visual viewport.
    const scale = page==='index' ? ', minimum-scale=1, maximum-scale=1' : '';
    const html = get(rel).toString('utf8')
      .replace(/\s*<script src="\.\.\/shared\/\w+\.js"><\/script>/g,'')
      .replace('<meta name="viewport" content="width=device-width, initial-scale=1">',
        '<meta name="viewport" content="width=device-width, initial-scale=1'+scale+', viewport-fit=cover">')
      .replace('</head>', '<link rel="stylesheet" href="../mobile/touch.css">\n</head>')
      .replace('</head>',page==='index'?'<link rel="stylesheet" href="../mobile/house.css"><link rel="stylesheet" href="../mobile/gardenBook.css">\n</head>':'</head>')
      .replace('<body>', '<body class="touch '+page+'">')
      .replace('<script src="./locales/meeting.js">',deps.map(id=>'<script src="../shared/'+id+'.js"></script>').join('\n')+
        '\n<script src="./locales/meeting.js">')
      .replace('<script type="module"','<script src="../mobile/bridge.js"></script>\n<script type="module"');
    if (!html.includes('mobile/bridge.js')) throw Error('Missing module entry in '+rel);
    put(path.join(web, rel), html);
  }
  put(path.join(res,'drawable-nodpi/qpet.png'),get('assets/icon.png'));
  return {web,res};
}
module.exports={stage,...destination(),fixture:destination(true)};
if (require.main===module) console.log(stage());
