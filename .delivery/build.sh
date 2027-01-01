#!/usr/bin/env bash
set -euo pipefail
test "$GITHUB_REPOSITORY" = 'shentonghome/qpet'
test "$(git rev-parse HEAD)" = "$GITHUB_SHA"
mkdir -p out
apk="$RUNNER_TEMP/QPet-0.17.3-android.apk"
case "$1" in
  windows) python -B .delivery/apk.py join "$apk" ;;
  linux|mac) python3 -B .delivery/apk.py join "$apk" ;;
esac
check_asar() {
  node - "$1" <<'NODE'
const asar=require('@electron/asar'),path=require('path'),fs=require('fs'),assert=require('assert/strict');
const file=process.argv[2]
assert.ok(asar.extractFile(file,'LICENSE').equals(fs.readFileSync('LICENSE')));
let count=0;
for(const dir of ['shared','renderer','assets','main','preload','mobile']){
  for (const n of fs.readdirSync(dir,{recursive:true})){
    const src=path.join(dir,n);
    if(!fs.statSync(src).isFile()||src===path.join('mobile','bridge.js'))continue;
    assert.ok(asar.extractFile(file,src).equals(fs.readFileSync(src)),src);
    count++;
  }
}
const three=path.join('node_modules','three','build','three.module.min.js');
assert.ok(asar.extractFile(file,three).equals(fs.readFileSync(three)));
assert.equal(JSON.parse(asar.extractFile(file,'package.json')).version,'0.17.3');
console.log(count,'app files verified');
NODE
}

case "$1" in
  windows)
    npm ci --no-fund --no-audit
    node node_modules/electron-builder/cli.js --config scripts/unpacked.cjs --win nsis --x64 --publish never
    node test/installer-path.cjs
    cmp dist/win-unpacked/resources/native/QPetCaret.exe build/native/release/QPetCaret.exe
    test "$(echo 0 | dist/win-unpacked/resources/native/QPetCaret.exe --playback | tr -d '\r')" = '0'
    check_asar dist/win-unpacked/resources/app.asar
    test -s dist/win-unpacked/QPet.exe
    cp 'dist/QPet-0.17.3-win-x64-setup.exe' out/QPet-0.17.3-win-x64-setup.exe
    python - <<'PY'
import json
from zipfile import ZipFile, ZIP_DEFLATED
from pathlib import Path
app=Path('dist/win-unpacked')
version=json.loads(Path('package.json').read_text(encoding='utf-8'))['version']
zip_path=Path('dist/QPet-'+version+'-win-x64.zip')
items={'QPet/'+p.relative_to(app).as_posix():p for p in sorted(app.rglob('*')) if p.is_file()}
for f in ['QPet.exe','resources/app.asar','resources/native/QPetCaret.exe','LICENSE.electron.txt']:
 assert 'QPet/'+f in items, f
with ZipFile(zip_path,'w',compression=ZIP_DEFLATED,compresslevel=6) as z:
 for key,p in items.items(): z.write(p,key)
with ZipFile(zip_path) as z:
 assert set(items)==set(z.namelist())
 for arc,p in items.items():
  with z.open(arc) as a,p.open('rb') as b:
   while True:
    chunk=a.read(1048576)
    assert chunk==b.read(1048576), arc
    if not chunk:break
 print(zip_path,len(items),'files verified',zip_path.stat().st_size)
PY
    cp dist/QPet-0.17.3-win-x64.zip out/
    ;;
  mac)
    npm ci --ignore-scripts --no-fund --no-audit
    export CSC_IDENTITY_AUTO_DISCOVERY=false
    node node_modules/electron-builder/cli.js --mac dir --arm64 --x64 --publish never
    for cpu in arm64 x64; do
      if [ "$cpu" = arm64 ]; then arch=arm64; dir=mac-arm64; else arch=x86_64; dir=mac; fi
      source="dist/$dir/QPet.app"
      main="$source/Contents/MacOS/QPet"
      helper="$source/Contents/Resources/native/QPetCaret"
      test -x "$main" && test -x "$helper"
      lipo "$main" -verify_arch "$arch"
      lipo "$helper" -verify_arch x86_64 arm64
      check_asar "$source/Contents/Resources/app.asar"
      codesign --force --sign - --timestamp=none "$helper"
      codesign --force --deep --sign - --timestamp=none "$source"
      codesign --verify --deep --strict --verbose=2 "$source"
      if [ "$arch" = "$(uname -m)" ]; then
        test "$(echo 0 | "$helper" --playback)" = '0'
        ELECTRON_RUN_AS_NODE=1 "$main" -e 'if(!process.versions.electron)throw Error("electron")'
      fi
      volume="dist/volume-$cpu"
      mkdir -p "$volume"
      ditto "$source" "$volume/QPet.app"
      ln -s /Applications "$volume/Applications"
      dmg="out/QPet-0.17.3-mac-$cpu.dmg"
      # The hosted runner may still be scanning the newly copied bundle.
      # Limit retries to the temporary image. Verify and mount every result.
      for round in 1 2 3 4 5 6; do
        if hdiutil create -ov -volname "QPet" -fs HFS+ -format UDZO -srcfolder "$volume" "$dmg"; then break; fi
        test "$round" != 6 || exit 1
        sleep $((round * 4))
      done
      hdiutil verify "$dmg"
      mount="$RUNNER_TEMP/check-$cpu"
      mkdir -p "$mount"
      hdiutil attach -nobrowse -readonly -mountpoint "$mount" "$dmg"
      codesign --verify --deep --strict "$mount/QPet.app"
      test -L "$mount/Applications"
      for round in 1 2 3; do
        if hdiutil detach "$mount"; then break; fi
        test "$round" != 3 || exit 1
        sleep 5
      done
    done
    ;;
  linux)
    npm ci --ignore-scripts --no-fund --no-audit
    node node_modules/electron-builder/cli.js --linux AppImage --x64 --config.linux.category=Game --config.linux.icon=assets/icon.png --publish never
    test -x dist/linux-unpacked/qpet
    check_asar dist/linux-unpacked/resources/app.asar
    cp dist/*.AppImage out/QPet-0.17.3-linux-x64.AppImage
    chmod +x out/*.AppImage
    out/QPet-0.17.3-linux-x64.AppImage --appimage-extract >/dev/null
    test -x squashfs-root/qpet
    cmp dist/linux-unpacked/resources/app.asar squashfs-root/resources/app.asar
    ELECTRON_RUN_AS_NODE=1 squashfs-root/qpet -e 'if(!process.versions.electron)throw Error("electron")'
    ;;
  check)
    npm ci --no-fund --no-audit --ignore-scripts
    node scripts/stage-android.cjs
    python3 -B .delivery/apk.py verify "$apk"
    (cd "$RUNNER_TEMP" && sha256sum -c "$GITHUB_WORKSPACE/.delivery/expected.txt")
    # Execute exactly the npm test dependency tree. Split CPU-heavy suites on
    # hosted runners, and fail if a command would not be an independent test.
    node - > "$RUNNER_TEMP/test-list" <<'NODE'
const scripts=require('./package.json').scripts;
const expand=k=>scripts[k].split(' && ').flatMap(c=>c.startsWith('npm run ')?expand(c.slice(8)):[c]);
const list=expand('test');
if(list.length!==105||list.some(c=>!/^node test\/[A-Za-z0-9_-]+\.[cm]js$/.test(c)))throw Error('Unexpected suite');
const priority=['motion','life','companionship','interaction','layers','wardrobe','tales'];
const rank=c=>priority.indexOf(c.slice(10,-4))+1;
for(const c of list.sort((a,b)=>(rank(a)||20)-(rank(b)||20)))console.log(c.slice(5));
NODE
    xargs -n1 -P 4 node < "$RUNNER_TEMP/test-list"
    node test/audioMix.mjs
    npm run test:angles
    ;;
  *) exit 2;;
esac
