#!/usr/bin/env bash
set -euo pipefail
mkdir -p out
check_asar() {
  node - "$1" <<'NODE'
const asar=require('@electron/asar'),path=require('path'),fs=require('fs'),assert=require('assert/strict');
const file=process.argv[2]
assert.ok(asar.extractFile(file,'LICENSE').equals(fs.readFileSync('LICENSE')));
let count=0;
for(const dir of ['shared','renderer','assets','main','preload']){
  for (const n of fs.readdirSync(dir,{recursive:true})){
    const src=path.join(dir,n);
    if(!fs.statSync(src).isFile())continue;
    assert.ok(asar.extractFile(file,src).equals(fs.readFileSync(src)),src);
    count++;
  }
}
const three=path.join('node_modules','three','build','three.module.min.js');
assert.ok(asar.extractFile(file,three).equals(fs.readFileSync(three)));
assert.equal(JSON.parse(asar.extractFile(file,'package.json')).version,'0.8.2');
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
    cp 'dist/QPet-0.8.2-win-x64-setup.exe' out/QPet-0.8.2-win-x64-setup.exe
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
    cp dist/QPet-0.8.2-win-x64.zip out/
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
      dmg="out/QPet-0.8.2-mac-$cpu.dmg"
      hdiutil create -volname "QPet" -fs HFS+ -format UDZO -srcfolder "$volume" "$dmg"
      hdiutil verify "$dmg"
      mount="$RUNNER_TEMP/check-$cpu"
      mkdir -p "$mount"
      hdiutil attach -nobrowse -readonly -mountpoint "$mount" "$dmg"
      codesign --verify --deep --strict "$mount/QPet.app"
      test -L "$mount/Applications"
      hdiutil detach "$mount"
    done
    ;;
  linux)
    npm ci --ignore-scripts --no-fund --no-audit
    node node_modules/electron-builder/cli.js --linux AppImage --x64 --config.linux.category=Game --config.linux.icon=assets/icon.png --publish never
    test -x dist/linux-unpacked/qpet
    check_asar dist/linux-unpacked/resources/app.asar
    cp dist/*.AppImage out/QPet-0.8.2-linux-x64.AppImage
    chmod +x out/*.AppImage
    out/QPet-0.8.2-linux-x64.AppImage --appimage-extract >/dev/null
    test -x squashfs-root/qpet
    cmp dist/linux-unpacked/resources/app.asar squashfs-root/resources/app.asar
    ELECTRON_RUN_AS_NODE=1 squashfs-root/qpet -e 'if(!process.versions.electron)throw Error("electron")'
    ;;
  check)
    npm ci --no-fund --no-audit --ignore-scripts
    (cd .delivery && sha256sum -c expected.txt)
    unzip -tq .delivery/QPet-0.8.2-android.apk
    npm test
    npm run test:angles
    node scripts/stage-android.cjs
    python3 - <<'PY'
from zipfile import ZipFile
from pathlib import Path
root=Path('android/app/build/generated/qpet/assets')
files={'assets/'+f.relative_to(root).as_posix(): f for f in root.rglob('*') if f.is_file()}
def normalize(data,name):
    return data.replace(b'\r\n', b'\n') if name.endswith(('.txt','.js','.css','.html','.pem','.json')) else data
with ZipFile('.delivery/QPet-0.8.2-android.apk') as z:
    assert {k for k in z.namelist() if k.startswith("assets/")}==set(files)
    for name,p in files.items():
        assert normalize(p.read_bytes(),name)==normalize(z.read(name),name),name
    print(len(files),'Android assets verified')
PY
    ;;
  *) exit 2;;
esac
