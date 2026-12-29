#!/usr/bin/env python3
"""QPet 0.15.0 signed-APK transport and independent release checks. No downloads."""
import argparse, hashlib, json, os, re, shutil, struct, subprocess, sys, tempfile
from pathlib import Path
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
CI = HERE.name == '.delivery'
ROOT = HERE.parent if CI else HERE.parents[2]
VERSION, CODE = '0.15.0', 1500
APK = 'QPet-' + VERSION + '-android.apk'
CHUNK = 45 * 1024 * 1024
NAMES = [APK+'.chunk%02d' % i for i in (1,2,3)]
CERT = '3d0beb652b58d1be2d9163e914a52eb6713e06bb8ad17813dbd409785c8d7a93'
VOICE = 'vosk-model-small-cn-0.22'
VOICE_SHA = '3af8b0e7e0f835ae9d414ce5df580237a3cfb08d586c9fbbb0f7ff29ad5b14ba'
TABLE_SHA = 'f813abe67b0a8c892722ddd99eef5cfb55e177ff4a62f4aea831aa9a6db88e22'
NOTICE = {'Apache-2.0','CLAPACK','compiler-rt','f2c','GotoBLAS2','JNA','Kaldi','libcxx',
          'libcxxabi','libffi','libunwind','OpenBLAS','OpenFst','SimpleJSON','Voice'}

def need(condition, msg):
    if not condition: raise ValueError(msg)

def digest(data):
    return hashlib.sha256(data).hexdigest()

def filehash(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''): h.update(b)
    return h.hexdigest()

def validfile(p):
    need(p.is_file() and not p.is_symlink(), 'Missing/non-regular file: '+p.name)

def versions():
    pkg=json.loads((ROOT/'package.json').read_bytes())
    lock=json.loads((ROOT/'package-lock.json').read_bytes())
    need(pkg['version']==lock['version']==lock['packages']['']['version']==VERSION,'Wrong package version')
    gradle=(ROOT/'android/app/build.gradle').read_text(encoding='utf8')
    need(("def voicePack = '"+VOICE+"'") in gradle and ("def voiceDigest = '"+VOICE_SHA+"'") in gradle,
         'Voice pack pin differs from Android source')
    need("versionName pkg.version" in gradle and "versionCode numbers[0]*10000 + numbers[1]*100 + numbers[2]" in gradle,
         'Unexpected Android version mapping')

def voice_table(local=False):
    raw=(HERE/'model-files.json').read_bytes().replace(b'\r\n',b'\n')
    need(digest(raw)==TABLE_SHA,'Vosk table was modified')
    table=json.loads(raw)
    need(len(table)==14 and all(n.startswith(VOICE+'/') for n in table),'Vosk table layout')
    if local:
        # Derive each file independently from the original SHA-locked archive.
        archive=next((p for p in [ROOT/'android/.gradle/qpet'/(VOICE+'.zip'),ROOT/'dist/v10/cn.zip']
                      if p.is_file() and filehash(p)==VOICE_SHA),None)
        need(archive is not None,'Missing or altered pinned Vosk ZIP')
        with ZipFile(archive) as z:
            files=[e for e in z.infolist() if not e.is_dir()]
            need(len(files)==len(table) and {e.filename:digest(z.read(e)) for e in files}==table,
                 'Vosk table differs from upstream ZIP')
    return table

def write_parts(apk, target):
    validfile(apk)
    size=apk.stat().st_size
    need(2*CHUNK<size<=3*CHUNK,'APK must be 90–135 MiB for this release')
    parts=[]
    h=hashlib.sha256()
    with apk.open('rb') as src:
        for name in NAMES:
            data=src.read(CHUNK)
            h.update(data)
            dst=target/name
            need(not dst.is_symlink(),'Part symlink')
            dst.write_bytes(data)
            parts.append({'file':name,'bytes':len(data),'sha256':digest(data)})
        need(not src.read(1),'APK grew while splitting')
    sha=h.hexdigest()
    need(size==sum(p['bytes'] for p in parts) and filehash(apk)==sha,'APK changed while splitting')
    spec={'file':APK,'bytes':size,'sha256':sha,'parts':parts}
    (target/'apk.json').write_bytes((json.dumps(spec,indent=2)+'\n').encode())
    (target/'expected.txt').write_bytes((sha+'  '+APK+'\n').encode())
    return spec

def restore(folder, dest):
    for n in ['apk.json','expected.txt',*NAMES]:validfile(folder/n)
    need(not (folder/APK).exists(),'Unexpected unsplit APK in delivery inputs')
    need(sorted(f.name for f in folder.iterdir() if '.chunk' in f.name)==NAMES,'Missing or extra APK chunk')
    spec=json.loads((folder/'apk.json').read_bytes())
    need(set(spec)=={'file','bytes','sha256','parts'} and spec['file']==APK and
         type(spec['bytes']) is int and 2*CHUNK<spec['bytes']<=3*CHUNK and len(spec['parts'])==3 and
         re.fullmatch('[0-9a-f]{64}',spec['sha256']),'Malformed APK specification')
    line=(spec['sha256']+'  '+APK+'\n').encode()
    need((folder/'expected.txt').read_bytes()==line,'Expected APK digest mismatch')
    need(dest.name==APK and not dest.exists() and not dest.is_symlink(),'Refusing to replace output APK')
    h=hashlib.sha256()
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        work=Path(tmp)/APK
        with work.open('xb') as out:
            for i,(name,p) in enumerate(zip(NAMES,spec['parts'])):
                path=folder/name
                size=CHUNK if i<2 else spec['bytes']-2*CHUNK
                need(set(p)=={'file','bytes','sha256'} and p['file']==name and type(p['bytes']) is int
                     and p['bytes']==size==path.stat().st_size,'Invalid APK chunk size/order: '+name)
                chunk=hashlib.sha256()
                with path.open('rb') as f:
                    for b in iter(lambda:f.read(1024*1024),b''):
                        chunk.update(b); h.update(b); out.write(b)
                need(chunk.hexdigest()==p['sha256'],'Modified APK chunk: '+name)
        need(work.stat().st_size==spec['bytes'] and h.hexdigest()==spec['sha256'],'Reassembled APK hash mismatch')
        work.replace(dest)
    return spec

def verify_signature(apk):
    roots=[ROOT/'dist/android-sdk/sdk'] if not CI else []
    roots.extend(Path(os.environ[k]) for k in ['ANDROID_HOME','ANDROID_SDK_ROOT'] if os.environ.get(k))
    tools=next((sdk/'build-tools'/v for sdk in roots for v in ['34.0.0','35.0.0','36.0.0','36.0.1','37.0.0']
                if (sdk/'build-tools'/v/'lib/apksigner.jar').is_file()),None)
    need(tools is not None,'Android SDK build-tools missing')
    exe='.exe' if os.name=='nt' else ''
    def run(args):
        result=subprocess.run(args,capture_output=True,timeout=150)
        need(result.returncode==0,'Android verification failed: '+Path(args[0]).name)
        return result.stdout.decode('utf8',errors='replace')
    report=run(['java','-Duser.language=en','-Duser.country=US','-jar',str(tools/'lib/apksigner.jar'),
                'verify','--min-sdk-version','23','--verbose','--print-certs',str(apk)])
    for v in (1,2,3):
        need(re.search(r'Verified using v%d scheme [^\n]+: true' % v,report),'Missing APK signature scheme v'+str(v))
    need(re.search(r'(?m)^Number of signers: 1\r?$',report) and
         re.findall(r'Signer #\d+ certificate SHA-256 digest: ([0-9a-f]+)',report)==[CERT],
         'APK signing identity changed')
    run([str(tools/('zipalign'+exe)),'-c','4',str(apk)])
    info=run([str(tools/('aapt2'+exe)),'dump','badging',str(apk)])
    need(("package: name='com.qpet.mobile' versionCode='%d' versionName='%s'" % (CODE,VERSION)) in info
         and "sdkVersion:'26'" in info and "targetSdkVersion:'35'" in info,'Android application ID/version/SDK changed')
    print('Verified com.qpet.mobile 0.15.0 (1500), zipalign, certificate, v1/v2/v3')

def check_native(z):
    names=set(z.namelist())
    wanted={'lib/'+abi+'/lib'+n+'.so' for abi in ('x86','x86_64','armeabi-v7a','arm64-v8a')
            for n in ('jnidispatch','vosk')}
    need({n for n in names if n.startswith('lib/')}==wanted,'Unexpected Android ABI or native libraries')
    for n in sorted(wanted):
        data=z.read(n)
        is64=n.split('/')[1] in ('arm64-v8a','x86_64')
        need(data[:4]==b'\x7fELF' and data[4]==(2 if is64 else 1) and data[5]==1,'ELF format: '+n)
        fmt='<Q' if is64 else '<I'
        start=struct.unpack_from(fmt,data,32 if is64 else 28)[0]
        size,count=struct.unpack_from('<HH',data,54 if is64 else 42)
        segments=[start+i*size for i in range(count) if struct.unpack_from('<I',data,start+i*size)[0]==1]
        need(bool(segments),'Missing ELF load segments')
        for i in segments:
            align=struct.unpack_from(fmt,data,i+(48 if is64 else 28))[0]
            need(align>=(16384 if is64 else 4096),'Insufficient ELF alignment: '+n)

def check_assets(apk,table,web,allow_stale=False):
    static=ROOT/'android/app/src/main/assets'
    wanted={'notices/'+name+'.txt' for name in NOTICE}
    notices={f.relative_to(static).as_posix():f for f in static.rglob('*') if f.is_file()}
    need(wanted.issubset(notices),'Source omits Android licenses')
    sources={p.relative_to(web).as_posix():p for p in web.rglob('*') if p.is_file()}
    need({'renderer/mix.js','shared/habitat.js','mobile/bridge.js','assets/NOTICES.txt',
          'mobile/photoSubject.js','renderer/parcel.js','renderer/guide.js','renderer/locales/meeting.js',
          'mobile/album.js','mobile/studioTiles.webp','shared/homes.js','shared/sceneMind.js',
          'renderer/maker.js','renderer/maker.css','renderer/keepsakeAlbum.js','mobile/atlas.js',
          'mobile/toyBasket.js','mobile/wingWake.js','mobile/riverTank.js','mobile/worldGuests.js',
          'assets/providerPages.json','assets/sounds/spotted-dove.wav','assets/music/sicily_square.mp3',
          'mobile/wildlife.js','mobile/retrieve.js','shared/releaseNotice.js','shared/seasons.js',
          'node_modules/three/build/three.module.min.js','LICENSE.txt'}<=set(sources),'Incomplete staged assets')
    need(not (set(sources)&set(notices) or (set(sources)|set(notices))&set(table)),'Asset collision')
    sources.update(notices)
    def normalize(data,name):
        return data.replace(b'\r\n',b'\n') if name.endswith(('.txt','.js','.css','.html','.pem','.json')) else data
    with ZipFile(apk) as z:
        names=z.namelist()
        need(len(names)==len(set(names)) and all('\\' not in n and '..' not in n.split('/') and not n.startswith('/') for n in names),
             'Duplicate or unsafe APK entry')
        need({'classes.dex','resources.arsc','AndroidManifest.xml'}.issubset(names),'Missing Android app contents')
        need(z.testzip() is None,'Corrupt APK ZIP')
        check_native(z)
        assets={n[7:] for n in names if n.startswith('assets/')}
        need({n for n in assets if n.startswith('vosk-')}==set(table),'Missing or extra voice-model data')
        for n,sha in table.items():
            need(digest(z.read('assets/'+n))==sha,'Voice file differs from pinned ZIP: '+n)
        delta=assets^(set(sources)|set(table))
        changed=[n for n,p in sources.items() if n in assets and
                 normalize(p.read_bytes(),n)!=normalize(z.read('assets/'+n),n)]
        if delta or changed:
            message='Stale APK: missing/extra=%d changed=%d notices=%d/%d' % (
                len(delta),len(changed),len(wanted&assets),len(wanted))
            print('Changed source assets:',', '.join(sorted(changed)[:18]))
            if allow_stale: print('NEGATIVE FIXTURE ONLY:',message); return False
            raise ValueError(message+'; rebuild signed APK from final source')
    print('Matched %d APK assets including %d license files and %d SHA-pinned Vosk entries' %
          (len(assets),len(notices),len(table)))
    return True

def staged_copy(tmp):
    # Keep local preflight isolated from an in-progress Android build.
    work=Path(tmp)/'source'
    for rel in ['assets/music','assets/sounds','renderer','mobile','shared']:
        shutil.copytree(ROOT/rel,work/rel)
    for rel in ['scripts/stage-android.cjs','node_modules/three/build/three.module.min.js',
                'node_modules/three/LICENSE','assets/release-public.pem','assets/admin-verifier.json',
                'assets/NOTICES.txt','assets/icon.png','LICENSE']:
        out=work/rel
        out.parent.mkdir(exist_ok=True,parents=True)
        shutil.copyfile(ROOT/rel,out)
    subprocess.run(['node','scripts/stage-android.cjs'],cwd=work,stdout=subprocess.DEVNULL,check=True)
    return work/'android/app/build/generated/qpet/assets'

def negative_tests(folder):
    bad=folder/APK
    def rejects(msg):
        try: restore(folder,bad)
        except ValueError:
            need(not bad.exists(),'Invalid APK leaked into output')
            return
        raise ValueError('Failed tamper check: '+msg)
    extra=folder/(APK+'.chunk04')
    extra.write_bytes(b'x'); rejects('extra'); extra.unlink()
    last=folder/NAMES[-1]; b=last.read_bytes()
    last.unlink(); rejects('missing')
    last.write_bytes(b[:-1]); rejects('short')
    last.write_bytes(b[:-1]+bytes([b[-1]^1])); rejects('modified')
    last.write_bytes(b)
    data=(folder/'apk.json').read_bytes()
    meta=json.loads(data)
    meta['parts'].reverse()
    (folder/'apk.json').write_text(json.dumps(meta),encoding='utf8')
    rejects('reordered')
    meta=json.loads(data);meta['sha256']='0'*64
    (folder/'apk.json').write_text(json.dumps(meta),encoding='utf8')
    (folder/'expected.txt').write_bytes(('0'*64+'  '+APK+'\n').encode())
    rejects('forged overall digest')
    print('Rejected extra, missing, truncated, tampered, reordered chunks and forged aggregate digest')

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('op',choices=['prepare','audit','selftest','join','join-signed','verify'])
    parser.add_argument('output',nargs='?',type=Path)
    args=parser.parse_args()
    versions()
    if args.op in ('join','join-signed','verify'):
        need(CI and args.output is not None,'Checkout command requires .delivery and explicit destination')
        path=args.output
        spec=restore(HERE,path)
        print('Reassembled APK',spec['bytes'],spec['sha256'])
        if args.op!='join': verify_signature(path)
        if args.op=='verify':
            check_assets(path,voice_table(),ROOT/'android/app/build/generated/qpet/assets')
        return
    need(not CI and HERE==(ROOT/'dist/v150/ship').resolve() and args.output is None,'Local preflight only')
    src=ROOT/'dist'/APK
    validfile(src)
    table=voice_table(True)
    before=filehash(src)
    verify_signature(src)
    # The signed APK and delivery files stay on the project disk. Keep the
    # disposable source audit off the emulator disk on Windows.
    tmp_root=HERE
    if args.op=='audit' and os.name=='nt' and os.environ.get('LOCALAPPDATA'):
        scratch=Path(os.environ['LOCALAPPDATA'])/'Temp'
        if scratch.is_dir():
            tmp_root=scratch
    with tempfile.TemporaryDirectory(dir=tmp_root,prefix='QPet-asset-audit-') as tmp:
        target=Path(tmp)
        web=staged_copy(target)
        matched=check_assets(src,table,web,allow_stale=args.op=='selftest')
        need(before==filehash(src),'APK changed during preflight')
        if args.op=='audit':spec=restore(HERE,target/APK)
        else:
            spec=write_parts(src,target)
            restore(target,target/APK)
        need(before==spec['sha256']==filehash(target/APK),'APK does not match checked parts')
        if args.op=='selftest':
            (target/APK).unlink()
            negative_tests(target)
            print('Self-test only. Final source match:',matched)
        elif args.op=='prepare':
            for n in [*NAMES,'apk.json','expected.txt']:
                (target/n).replace(HERE/n)
            print('Prepared',len(NAMES),'45 MiB chunks (last may be smaller)')
        print('APK:',spec['bytes'],spec['sha256'])

if __name__=='__main__':
    try: main()
    except Exception as e:
        print('APK preflight stopped:',str(e) if isinstance(e,ValueError) else type(e).__name__,file=sys.stderr)
        sys.exit(1)
