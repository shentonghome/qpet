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
const code=version.split('-')[0].split('.').reduce((acc,n)=>acc*100+Number(n),0);
if (info.versionName !== version || info.versionCode !== code)
  throw Error('Android version did not follow package.json');
const apk = path.join(out,info.outputFile);
const files = new Set(execFileSync(jdk('jar'),['tf',apk],{cwd,windowsHide:true,encoding:'utf8',env:buildEnv}).split(/\r?\n/));
const web = path.join(cwd,'app/build/generated/qpet/assets');
for (const file of fs.readdirSync(web, {recursive:true})) {
  if (fs.statSync(path.join(web,file)).isFile() && !files.has('assets/'+file.split(path.sep).join('/')))
    throw Error('Missing packaged file: '+file);
}
for (const file of files) {
  if (/vosk|libjnidispatch\.so$|notices\/Voice\.txt$|\/dictation\.js$/i.test(file))
    throw Error('Unexpected speech recognition file: '+file);
}
for (const file of ['classes.dex','AndroidManifest.xml','assets/node_modules/three/build/three.module.min.js',
  'assets/assets/sounds/pawsteps.wav','assets/assets/sounds/purr.mp3','assets/assets/music/court.mp3',
  'assets/renderer/places.js','assets/renderer/careLevels.js','assets/renderer/icons.js',
  ...require('../shared/petCore.js').BREEDS.map(({id})=>'assets/renderer/places/'+id+'.webp'),
  'assets/assets/music/veranda.mp3','assets/assets/music/lantern.mp3','assets/assets/music/windpath.mp3',
  'assets/mobile/textures/linen.png','assets/mobile/textures/oak.png',
  'assets/mobile/textures/glaze.png','assets/mobile/textures/grass.png',
  'assets/mobile/textures/limestone.png','assets/mobile/textures/boucle.png','assets/mobile/orchard.js',
  'assets/renderer/frameBudget.js','assets/renderer/miniDetail.js','assets/renderer/atHome.js','assets/mobile/sunlight.js','assets/mobile/traceMarks.js','assets/mobile/homeLife.js',
  'assets/mobile/tiles.webp','assets/mobile/house.css','assets/mobile/homeView.js','assets/mobile/house.js',
  'assets/mobile/gardenBook.js','assets/mobile/gardenBook.css','assets/shared/garden.js',
  ...['releaseNotice','homes','seasons','sceneMind','modelLink','memory','localSession'].map(id=>'assets/shared/'+id+'.js'),
  ...['notebook','souvenirs','locales/meeting','locales/providers','guide','parcel','connection','bookTurn'].map(id=>'assets/renderer/'+id+'.js'),
  ...['retrieve','toss','toyModels','neighbors','supper','wildlife','album','company','companyWalk','companyPlay',
      'companyMenu','roomPosition','scrapbook','eaves','nookWalk','studioLabels','photoSubject'].map(id=>'assets/mobile/'+id+'.js'),
  'assets/mobile/company.css','assets/mobile/scrapbook.css','assets/mobile/retrieve.css','assets/mobile/studioTiles.webp',
  'assets/mobile/growing.js','assets/mobile/surfaces.js','assets/shared/habitat.js','assets/shared/homeHabits.js','assets/shared/traces.js',
  'assets/renderer/portraitLens.js','assets/mobile/lookingGlass.js','assets/mobile/traces.js','assets/shared/scroll.js',
  'assets/mobile/rolling.js','assets/shared/climate.js','assets/renderer/flight.js',
  'assets/mobile/footfalls.js','assets/renderer/pawTiming.js','assets/renderer/pawSounds.js','assets/renderer/worldSound.js',
  'assets/renderer/actor.js','assets/mobile/labels.js',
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
    // Also sign the JAR entries for vendor package scanners. Keep the same release identity.
    '--ks-pass','env:QPET_ANDROID_PASSWORD','--v1-signing-enabled','true',
    '--v2-signing-enabled','true','--v3-signing-enabled','true','--v4-signing-enabled','false','--out',temp,apk],
    {...opts,env:{...buildEnv,QPET_ANDROID_PASSWORD:password}});
  // API 23 forces an independent JAR verification, even though minSdk is 26.
  const report=execFileSync(jdk('java'),[...signer,'verify','--min-sdk-version','23','--verbose','--print-certs',temp],
    {cwd,windowsHide:true,encoding:'utf8',env:buildEnv});
  console.log(report);
  for (const scheme of [1,2,3]) if(!new RegExp('Verified using v'+scheme+' scheme .*: true').test(report))
    throw Error('APK signature scheme v'+scheme+' is missing');
  if (!report.includes('Number of signers: 1')) throw Error('Expected a single APK signer');
  const expectedSigner=process.env.QPET_ANDROID_CERT_SHA256;
  if(expectedSigner&&(!/^[a-f0-9]{64}$/i.test(expectedSigner)||
    !report.toLowerCase().includes('certificate sha-256 digest: '+expectedSigner.toLowerCase())))
    throw Error('APK certificate does not match the expected signing identity');
  const meta=execFileSync(path.join(tools,process.platform==='win32'?'aapt.exe':'aapt'),
    ['dump','badging',temp],{cwd,windowsHide:true,encoding:'utf8',env:buildEnv});
  if(!meta.startsWith("package: name='com.qpet.mobile' versionCode='"+code+"' versionName='"+version+"'"))
    throw Error('Signed APK package or version mismatch');
  execFileSync(path.join(tools,process.platform==='win32'?'zipalign.exe':'zipalign'),['-c','4',temp],opts);
  fs.renameSync(temp,save);
} else fs.copyFileSync(apk,save);
console.log('Android '+variant+' APK:',save);
