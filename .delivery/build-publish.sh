#!/usr/bin/env bash
export LC_ALL=C
set -euo pipefail
tag=v0.17.1
repo="$GITHUB_REPOSITORY"
main=$(gh api "repos/$repo/commits/main" --jq .sha)
[ "$main" = "$SOURCE" ] || { echo "Source changed. Stop."; exit 1; }
test "$repo" = 'shentonghome/qpet'
test -s .delivery/notes.md
test -z "$(git ls-remote origin "refs/tags/$tag")"
test ! -e out/QPet-0.17.1-android.apk
python3 -B .delivery/apk.py join-signed out/QPet-0.17.1-android.apk
(cd out && sha256sum -c ../.delivery/expected.txt)
cat > "$RUNNER_TEMP/files" <<'LIST'
QPet-0.17.1-android.apk
QPet-0.17.1-linux-x64.AppImage
QPet-0.17.1-mac-arm64.dmg
QPet-0.17.1-mac-x64.dmg
QPet-0.17.1-win-x64-setup.exe
QPet-0.17.1-win-x64.zip
LIST
(cd out && LC_ALL=C ls -1 | LC_ALL=C sort) | diff -u "$RUNNER_TEMP/files" -
test "$(stat -c '%s' out/QPet-0.17.1-android.apk)" -gt 47185920
for f in out/*; do
  case "$f" in *.apk) continue;; esac
  test "$(stat -c '%s' "$f")" -gt 70000000
done
(cd out && sha256sum QPet-* > SHA256SUMS.txt && sha256sum -c SHA256SUMS.txt)
# Do not update an existing published release, or a draft belonging to another revision.
gh api "repos/$repo/releases" > "$RUNNER_TEMP/list.json"
if jq -e --arg tag "$tag" 'any(.[]; .tag_name==$tag)' "$RUNNER_TEMP/list.json" >/dev/null; then
  # Only replace the exact unsigned files from the cancelled first build.
  # Reject a published tag, a user draft, new files or any changed bytes.
  python3 - <<'PY'
import json, os, pathlib, subprocess
repo=os.environ['GITHUB_REPOSITORY']
sha=os.environ['SOURCE']
prior=json.loads('''{"tag_name":"v0.17.1","draft":true,"prerelease":false,"target_commitish":"c138847ba924bd7f68469493b7bf1cf4a5ca2b47","id":505772312,"assets":[{"name":"QPet-0.17.1-android.apk","size":56539120,"digest":"sha256:240753cc04c3db02c060eeeef36de7ed963fc299c0c6c80e5d5e722eb5d71851","state":"uploaded"},{"name":"QPet-0.17.1-linux-x64.AppImage","size":164311439,"digest":"sha256:37fbc6c344a2259181130bcdbd803f8c705063d4cb42e0aa4bf1a59298ea1f0b","state":"uploaded"},{"name":"QPet-0.17.1-mac-arm64.dmg","size":167155489,"digest":"sha256:7cb2ade3bbdb1689a7a2bf05960476b8e1737cca1301d0921f7773e69fbfd592","state":"uploaded"},{"name":"QPet-0.17.1-mac-x64.dmg","size":174285076,"digest":"sha256:b3be555ce5a7dfd1e5b96040ab52a1c398055bd4a166a045ebf7b047e6de7e13","state":"uploaded"},{"name":"QPet-0.17.1-win-x64-setup.exe","size":137659829,"digest":"sha256:a0e230c08e053e5794abcb628378ab93539e6086ecf079c089a6483624b87f60","state":"uploaded"},{"name":"QPet-0.17.1-win-x64.zip","size":171087016,"digest":"sha256:c50029cd6c97f3073791e7eb5d650fc7703a739a7bdc38d1914d6529ff91f099","state":"uploaded"},{"name":"SHA256SUMS.txt","size":555,"digest":"sha256:5a3f611e662a23008243f2be5d2ac0a6802d0316efae7241e822342f595c5c9d","state":"uploaded"}]}''')
assert repo=='shentonghome/qpet' and prior['id']==505772312
assert sha=='af92f9bdeb959af23819a054d79ef739bccd3467' and sha!=prior['target_commitish']
def check(d):
    assert d['author']['login']=='github-actions[bot]'
    assert not d['published_at']
    for key in ['id','draft','prerelease','tag_name','target_commitish']:
        assert d[key]==prior[key],key
    assets=sorted([{key:x[key] for key in ('name','size','digest','state')} for x in d['assets']],key=lambda a:a['name'])
    assert len(assets)==7 and assets==sorted(prior['assets'],key=lambda a:a['name'])
lst=json.loads((pathlib.Path(os.environ['RUNNER_TEMP'])/'list.json').read_text())
matches=[x for x in lst if x['tag_name']==prior['tag_name']]
assert len(matches)==1
check(matches[0])
url=f"repos/{repo}/releases/{prior['id']}"
check(json.loads(subprocess.check_output(['gh','api',url])))
assert not subprocess.check_output(['git','ls-remote','origin','refs/tags/v0.17.1']).strip()
assert subprocess.check_output(['gh','api',f'repos/{repo}/commits/main','--jq','.sha']).decode().strip()==sha
reply=json.loads(subprocess.check_output(['gh','api','--method','PATCH',url,'-f','target_commitish='+sha]))
prior['target_commitish']=sha
check(reply)
print('Retargeted our verified unsigned draft',prior['id'],sha)
PY
  gh api "repos/$repo/releases" > "$RUNNER_TEMP/list.json"
  jq -e --arg tag "$tag" --arg sha "$SOURCE" '[.[]|select(.tag_name==$tag)]|length==1 and .[0].id==505772312 and .[0].draft and (.[0].prerelease|not) and .[0].target_commitish==$sha' "$RUNNER_TEMP/list.json"
  jq -e --arg tag "$tag" --arg sha "$SOURCE" 'any(.[]; .tag_name==$tag and .draft and .target_commitish==$sha and .author.login=="github-actions[bot]")' "$RUNNER_TEMP/list.json"
  gh release edit "$tag" --notes-file .delivery/notes.md --title 'QPet 0.17.1'
  gh release upload "$tag" out/* --clobber
else
  test -z "$(git ls-remote origin "refs/tags/$tag")"
  gh release create "$tag" --target "$SOURCE" --draft --title 'QPet 0.17.1' --notes-file .delivery/notes.md out/*
fi
# Compare against GitHub's asset hashes; if the backend has no hash, fetch that file again.
gh api "repos/$repo/releases" --jq '.[]|select(.tag_name=="v0.17.1")' > "$RUNNER_TEMP/draft.json"
python3 - <<'PY'
import hashlib, json, os, subprocess, pathlib
r=json.loads((pathlib.Path(os.environ["RUNNER_TEMP"])/"draft.json").read_text())
assert r["draft"] and r["target_commitish"]==os.environ["SOURCE"]
assets={x["name"]:x for x in r["assets"] if x['name']!='SHA256SUMS.txt.sig'}
paths=list(pathlib.Path("out").iterdir())
assert len(assets)==7 and set(assets)=={p.name for p in paths}
for f in paths:
    a=assets[f.name]
    assert a["state"]=="uploaded" and a["size"]==f.stat().st_size, f
    digest=hashlib.sha256(f.read_bytes()).hexdigest()
    print(digest,f.name)
    if a.get("digest"):
        assert a["digest"]=="sha256:"+digest, f
    else:
        raw=subprocess.check_output(["gh","api","repos/"+os.environ["GITHUB_REPOSITORY"]+"/releases/assets/"+str(a["id"]),"-H","Accept: application/octet-stream"])
        assert hashlib.sha256(raw).hexdigest()==digest, f
PY
# Hand the complete six-platform manifest to the maintainer's account.
# This runner has only the shipping public key. Never run fetched code.
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
cp out/SHA256SUMS.txt .delivery/SHA256SUMS.txt
jq -c '{tag_name,draft,prerelease,target_commitish,id,assets:[.assets[]|select(.name!="SHA256SUMS.txt.sig")|{name,size,digest,state}]}' "$RUNNER_TEMP/draft.json" > .delivery/draft.json
git add .delivery/SHA256SUMS.txt .delivery/draft.json .delivery/receipt
git commit -m "Request local verification of the six QPet archives"
request=$(git rev-parse HEAD)
branch="refs/heads/$GITHUB_REF_NAME"
git push origin HEAD:"$branch"
echo 'Awaiting local release signature.'
for attempt in {1..400}; do
  remote="$(git ls-remote origin "$branch" | cut -f1)" || { sleep 10; continue; }
  if [ -n "$remote" ] && [ "$remote" != "$request" ]; then
    git fetch --no-tags --quiet origin "$branch" || { sleep 10; continue; }
    test "$(git rev-parse FETCH_HEAD^)" = "$request"
    test "$(git rev-parse FETCH_HEAD)" = "$remote"
    test "$(git show -s --format=%P FETCH_HEAD)" = "$request"
    test "$(git diff --name-only HEAD FETCH_HEAD)" = '.delivery/SHA256SUMS.txt.sig'
    test "$(git ls-tree FETCH_HEAD .delivery/SHA256SUMS.txt.sig | cut -d' ' -f1)" = 100644
    git show FETCH_HEAD:.delivery/SHA256SUMS.txt.sig > out/SHA256SUMS.txt.sig
    test "$(stat -c '%s' out/SHA256SUMS.txt.sig)" = 384
    { printf "QPet update for shentonghome/qpet %s\n" "$tag"; cat out/SHA256SUMS.txt; } > "$RUNNER_TEMP/payload"
    openssl dgst -sha256 -verify assets/release-public.pem -signature out/SHA256SUMS.txt.sig "$RUNNER_TEMP/payload"
    git merge --ff-only FETCH_HEAD
    break
  fi
  sleep 10
done
test -s out/SHA256SUMS.txt.sig
test "$(gh api "repos/$repo/commits/main" --jq .sha)" = "$SOURCE"
test -z "$(git ls-remote origin "refs/tags/$tag")"
gh release upload "$tag" out/SHA256SUMS.txt.sig --clobber
# Optional transport. Only a bit-exact reconstruction of the signed build is eligible.
patchdir="$RUNNER_TEMP/patches"
mkdir -p "$patchdir"
for previousVersion in 0.16.2 0.17.0; do
  previous="$RUNNER_TEMP/previous-$previousVersion"
  mkdir -p "$previous"
  for try in 1 2 3; do
    if gh release download "v$previousVersion" --repo "$repo" -p "QPet-$previousVersion-*.apk" -p "QPet-$previousVersion-*.exe" -p "QPet-$previousVersion-*.zip" -p "QPet-$previousVersion-*.dmg" -p "QPet-$previousVersion-*.AppImage" -p "SHA256SUMS.txt*" -D "$previous" --clobber; then break; fi
    sleep 5
  done
  env -u GH_TOKEN node scripts/update-delta.cjs "$previousVersion" 0.17.1 "$previous" out "$patchdir"
  test -s "$patchdir/QPet-0.17.1-android.apk.from-$previousVersion.qpd"
done
# Owners who skipped a patch still get the correct direct delta on Android.
for older in 0.16.0 0.16.1; do
  fromdir="$RUNNER_TEMP/from-$older"
  mkdir -p "$fromdir"
  for try in 1 2 3; do
    if gh release download "v$older" --repo "$repo" -p "QPet-$older-android.apk" -p "SHA256SUMS.txt*" -D "$fromdir" --clobber; then break; fi
    sleep 5
  done
  env -u GH_TOKEN node scripts/update-delta.cjs "$older" 0.17.1 "$fromdir" out "$patchdir" --android-only
  test -s "$patchdir/QPet-0.17.1-android.apk.from-$older.qpd"
done
cp "$patchdir"/*.qpd out/
gh release upload "$tag" out/*.qpd --clobber
gh api "repos/$repo/releases/$(jq -r .id .delivery/draft.json)" > "$RUNNER_TEMP/final.json"
python3 - <<'PY'
import hashlib,json,pathlib,os
d=json.loads((pathlib.Path(os.environ['RUNNER_TEMP'])/'final.json').read_text())
assert d['draft'] and not d['prerelease'] and d['tag_name']=='v0.17.1' and d['target_commitish']==os.environ['SOURCE']
paths=sorted(pathlib.Path('out').iterdir())
assert len(d['assets'])==len(paths) and 12<=len(paths)<=22
for a,p in zip(sorted(d['assets'],key=lambda x:x['name']),paths):
    assert a['name']==p.name and a['state']=='uploaded' and a['size']==p.stat().st_size, p
    with p.open('rb') as f: assert a['digest']=='sha256:'+hashlib.file_digest(f,'sha256').hexdigest(),p
PY
gh release edit "$tag" --draft=false --latest
gh api "repos/$repo/releases/tags/$tag" --jq  '{tag_name,draft,prerelease,target_commitish,html_url,assets:[.assets[]|{name,size,digest,state}]}' > .delivery/released
gh api "repos/$repo/commits/$tag" --jq .sha | grep -x "$SOURCE"
jq -e '(.draft==false) and (.prerelease==false) and (.assets | (length >= 12) and (length <= 22))' .delivery/released
