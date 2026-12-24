'use strict';
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {version} = require('../package.json');
const root = path.resolve(__dirname, '..');
const cwd = path.join(root, 'android');
const checking = process.argv.includes('--check');
const jdk = name => process.env.JAVA_HOME ?
  path.join(process.env.JAVA_HOME,'bin',name + (process.platform === 'win32' ? '.exe' : '')) : name;
const tasks = checking ? [':app:testDebugUnitTest', ':app:lintDebug'] : [];
const opts = {cwd, stdio:'inherit', windowsHide:true};

// Use the pinned Gradle wrapper on either host without a shell-specific PATH.
execFileSync(jdk('java'), ['-Dfile.encoding=UTF-8', '-classpath', 'gradle/wrapper/gradle-wrapper.jar',
  'org.gradle.wrapper.GradleWrapperMain', '--no-daemon', '--console=plain', ...tasks, ':app:assembleDebug'], opts);
const out = path.join(cwd,'app/build/outputs/apk/debug');
const info = JSON.parse(fs.readFileSync(path.join(out,'output-metadata.json'),'utf8')).elements[0];
if (info.versionName !== version) throw Error('Android version did not follow package.json');
const apk = path.join(out,info.outputFile);
const files = new Set(execFileSync(jdk('jar'),['tf',apk],{cwd,windowsHide:true,encoding:'utf8'}).split(/\r?\n/));
const web = path.join(cwd,'app/build/generated/qpet/assets');
for (const file of fs.readdirSync(web, {recursive:true})) {
  if (fs.statSync(path.join(web,file)).isFile() && !files.has('assets/'+file.split(path.sep).join('/')))
    throw Error('Missing packaged file: '+file);
}
for (const file of ['classes.dex','AndroidManifest.xml','assets/node_modules/three/build/three.module.min.js',
  'assets/assets/sounds/purr.mp3','assets/renderer/index.html','assets/renderer/welcome.html'])
  if (!files.has(file)) throw Error('Android package missing '+file);
const save = path.join(root, 'dist', 'QPet-'+version+'-android-debug.apk');
fs.mkdirSync(path.dirname(save), {recursive:true});
fs.copyFileSync(apk,save);
console.log('Android debug APK:',save);
