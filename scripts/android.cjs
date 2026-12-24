'use strict';
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {version} = require('../package.json');
const root = path.resolve(__dirname, '..');
const cwd = path.join(root, 'android');
const checking = process.argv.includes('--check');
const release = process.argv.includes('--release');
const variant = release ? 'release' : 'debug';
const apkSuffix = release ? '' : '-debug';
const {QPET_ANDROID_KEYSTORE:key, QPET_ANDROID_PASSWORD:password, QPET_ANDROID_ALIAS:alias} = process.env;
if (release && (!key || !fs.existsSync(key) || !alias || !password))
  throw Error('Set the QPET_ANDROID signing variables or use scripts/sign-android.ps1');
const jdk = name => process.env.JAVA_HOME ?
  path.join(process.env.JAVA_HOME,'bin',name + (process.platform === 'win32' ? '.exe' : '')) : name;
const tasks = checking ? [':app:testDebugUnitTest', ':app:lintDebug'] : [];
const buildEnv = {...process.env};
for (const name of ['QPET_ANDROID_PASSWORD','QPET_ANDROID_KEYSTORE','QPET_ANDROID_ALIAS']) delete buildEnv[name];
const opts = {cwd, stdio:'inherit', windowsHide:true, env:buildEnv};

// Use the pinned Gradle wrapper on either host without a shell-specific PATH.
execFileSync(jdk('java'), ['-Dfile.encoding=UTF-8', '-classpath', 'gradle/wrapper/gradle-wrapper.jar',
  'org.gradle.wrapper.GradleWrapperMain', '--no-daemon', '--console=plain', ...tasks,
  release ? ':app:assembleRelease' : ':app:assembleDebug'], opts);
const out = path.join(cwd,'app/build/outputs/apk',variant);
const info = JSON.parse(fs.readFileSync(path.join(out,'output-metadata.json'),'utf8')).elements[0];
if (info.versionName !== version) throw Error('Android version did not follow package.json');
const apk = path.join(out,info.outputFile);
const files = new Set(execFileSync(jdk('jar'),['tf',apk],{cwd,windowsHide:true,encoding:'utf8',env:buildEnv}).split(/\r?\n/));
const web = path.join(cwd,'app/build/generated/qpet/assets');
for (const file of fs.readdirSync(web, {recursive:true})) {
  if (fs.statSync(path.join(web,file)).isFile() && !files.has('assets/'+file.split(path.sep).join('/')))
    throw Error('Missing packaged file: '+file);
}
for (const file of ['classes.dex','AndroidManifest.xml','assets/node_modules/three/build/three.module.min.js',
  'assets/assets/sounds/purr.mp3','assets/assets/music/court.mp3','assets/renderer/places/siamese.webp',
  'assets/assets/music/veranda.mp3','assets/assets/music/lantern.mp3','assets/assets/music/windpath.mp3',
  'assets/mobile/stroll.js','assets/shared/climate.js','assets/renderer/flight.js',
  'assets/mobile/yarn.js','assets/renderer/index.html','assets/renderer/welcome.html'])
  if (!files.has(file)) throw Error('Android package missing '+file);
const save = path.join(root,'dist','QPet-'+version+'-android'+apkSuffix+'.apk');
fs.mkdirSync(path.dirname(save), {recursive:true});
if (release) {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (!sdk) throw Error('Set ANDROID_HOME to the Android SDK directory');
  const tools = path.join(sdk,'build-tools','34.0.0');
  const signer = ['-jar',path.join(tools,'lib','apksigner.jar')];
  const temp = save+'.tmp';
  execFileSync(jdk('java'),[...signer,'sign','--ks',path.resolve(key),'--ks-key-alias',alias,
    '--ks-pass','env:QPET_ANDROID_PASSWORD','--v4-signing-enabled','false','--out',temp,apk],
    {...opts,env:{...buildEnv,QPET_ANDROID_PASSWORD:password}});
  execFileSync(jdk('java'),[...signer,'verify','--verbose','--print-certs',temp],opts);
  execFileSync(path.join(tools,process.platform==='win32'?'zipalign.exe':'zipalign'),['-c','4',temp],opts);
  fs.renameSync(temp,save);
} else fs.copyFileSync(apk,save);
console.log('Android '+variant+' APK:',save);
