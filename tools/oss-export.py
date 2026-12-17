#!/usr/bin/env python3
"""Conservative source export and explicit release gate. No network access.

Assets under RESTRICTED paths (or with BLOCKED extensions) are accepted only when they are
listed in docs/asset-review.json or docs/local-test-fixtures.json with the exact SHA-256.
The maintainer decided on 2026-12-17 to publish those inventoried assets with attribution
(see CREDITS.md and docs/LEGAL-MICROSOFT.md); anything not inventoried stays excluded."""
import argparse, hashlib, json, re, subprocess, sys, zipfile
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
RESTRICTED = ('web/public/assets/', 'web/public/vendor/', 'desktop/mac/app/ui/assets/',
              'desktop/extension/assets/', 'desktop/capturas/', 'android/res/drawable/',
              'android/res/drawable-nodpi/', 'android/res/mipmap-anydpi-v26/', 'android/tests/fixtures/')
GENERATED = ('web/dist/', 'web/public/js/', 'desktop/mac/app/ui/js/', 'android/build/',
             'desktop/runtime/', 'candidate/', 'output/')
BLOCKED = {'.p12','.pfx','.jks','.keystore','.key','.pem','.apk','.dmg','.exe','.ttf','.otf',
           '.woff','.woff2','.ttc','.pyc','.sqlite','.sqlite3','.db','.log','.zip','.wsz',
           '.png','.jpg','.jpeg','.gif','.svg','.webp','.wav','.mp3','.webm','.ico','.icns','.axml'}
# The former private hosting target is kept only as a SHA-256, not in clear text.
OLD_HOST_SHA = '318a11f63a825baea31e34a0d6a2d83d7c759d4d29f32bd142e48ce29b6bc098'
OLD_HOST_RE = re.compile(rb'messenger-retro-75(?:\.[a-z0-9-]+)+')

# The original deployment is the public online demo (linked from the README since 2026-12-17).
# Markdown docs may link to it; code and configuration must keep the example origin so that
# builds and forks never target that server by accident.
DOC_SUFFIXES = {'.md'}

def old_hosts(data):
    return {m for m in set(OLD_HOST_RE.findall(data)) if hashlib.sha256(m).hexdigest() == OLD_HOST_SHA}
NEW_HOST = 'retro.example.com'
TEXT = {'.md','.txt','.ts','.js','.mjs','.cjs','.json','.html','.css','.java','.xml','.yml','.yaml','.toml','.py','.sh','.sql','.example','.nsi'}
APPROVALS = ('maintainer_license_confirmed','code_provenance_reviewed','dependency_notices_reviewed',
             'embedded_content_and_secrets_reviewed','trademark_reviewed')

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def inventory():
    return (json.loads((ROOT/'docs/asset-review.json').read_text())['assets'] +
            json.loads((ROOT/'docs/local-test-fixtures.json').read_text())['fixtures'])

def safe_rel(name):
    p = PurePosixPath(name)
    if p.is_absolute() or '..' in p.parts or '\\' in name or not p.parts:
        raise ValueError(f'Unsafe path: {name}')
    return p

_INVENTORY = None

def inventoried(name):
    # Published asset: exact path and SHA-256 recorded in the asset inventory.
    global _INVENTORY
    if _INVENTORY is None:
        _INVENTORY = {n: row['sha256'] for row in inventory() for n in row['paths']}
    f = ROOT/name
    return name in _INVENTORY and f.is_file() and not f.is_symlink() and sha(f) == _INVENTORY[name]

SCREENSHOTS = 'docs/screenshots/SOURCES.json'

def screenshot_hashes():
    # Project-made README screenshots: allowed only by exact path and SHA-256 (see the manifest).
    m = ROOT/SCREENSHOTS
    if not m.is_file():
        return {}
    return {row['path']: row['sha256'] for row in json.loads(m.read_text())['files']}

def excluded(name):
    p = safe_rel(name)
    if name.startswith(GENERATED) or name == 'web/Escritorio-Retro-v0.16.html':
        return True
    if name in screenshot_hashes() or inventoried(name):
        return False
    if name.startswith(RESTRICTED):
        return True
    if p.suffix.lower() in BLOCKED or any(x in {'.git','node_modules','__pycache__','.cache','android-tools','.DS_Store','wrangler.toml','pass'} or (x.startswith('.env') and x != '.env.example') for x in p.parts):
        return True
    return False

def candidates():
    for p in sorted(ROOT.rglob('*')):
        if p.is_symlink() or not p.is_file():
            continue
        name = p.relative_to(ROOT).as_posix()
        if not excluded(name):
            yield name, p

def source_bytes(name, p):
    data = p.read_bytes()
    # Code/config must not target the original deployment in a forkable snapshot (docs may link to the demo).
    if p.suffix in TEXT and p.suffix not in DOC_SUFFIXES:
        for old in old_hosts(data):
            data = data.replace(old, NEW_HOST.encode())
    return data

def verify_names(names):
    bad = [n for n in names if excluded(n)]
    if bad:
        raise SystemExit('Restricted/generated paths in source candidate: ' + ', '.join(bad[:10]))
    required = {'LICENSE','README.md','web/src/app.ts','desktop/mac/src/app.ts','android/AndroidManifest.xml','shared/release.json','desktop/server/package.json','docs/asset-review.json'}
    if not required.issubset(names):
        raise SystemExit('Missing source components: ' + ', '.join(sorted(required-set(names))))

def export(out):
    out=out.resolve()
    if out.is_relative_to(ROOT):
        raise SystemExit('Output must be outside the source directory')
    out.parent.mkdir(parents=True,exist_ok=True)
    items=list(candidates()); verify_names([n for n,_ in items])
    with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for n,p in items: z.writestr(n,source_bytes(n,p))
    with zipfile.ZipFile(out) as z:
        verify_names(z.namelist())
        if z.testzip(): raise SystemExit('Archive integrity failed')
        for n in z.namelist():
            if PurePosixPath(n).suffix not in DOC_SUFFIXES and old_hosts(z.read(n)): raise SystemExit('Old endpoint remained in '+n)
    print(f'Source candidate: {len(items)} files; {out.name}; SHA-256 {sha(out)}')

def verify_source(tracked):
    if tracked:
        names=subprocess.check_output(['git','ls-files','-z'],cwd=ROOT).decode().split('\0')
        names=[n for n in names if n]
    else:
        names=[p.relative_to(ROOT).as_posix() for p in ROOT.rglob('*') if p.is_file() and '.git' not in p.parts and 'node_modules' not in p.parts and '__pycache__' not in p.parts]
    verify_names(names)
    cfg=json.loads((ROOT/'shared/release.json').read_text())
    if cfg['guestOrigin']!='https://'+NEW_HOST:
        raise SystemExit('Source candidate must keep the example guest origin; configure deployments locally')
    for path,digest in screenshot_hashes().items():
        if not (ROOT/path).is_file() or sha(ROOT/path)!=digest:
            raise SystemExit('Screenshot missing or not matching docs/screenshots/SOURCES.json: '+path)
    for name in names:
        p=ROOT/name
        if p.is_symlink(): raise SystemExit('Symlink is not allowed: '+name)
        if p.suffix in TEXT and p.suffix not in DOC_SUFFIXES and old_hosts(p.read_bytes()):
            raise SystemExit('Old endpoint in '+name)
    print(f'Source hygiene: {len(names)} files checked ({sum(1 for n in names if inventoried(n))} inventoried assets verified by SHA-256); full provenance and secrets audit still required.')

def restore(folder):
    folder=folder.resolve()
    records=inventory(); files=[]
    for row in records:
        for n in row['paths']:
            rel=safe_rel(n); source=folder/rel; target=ROOT/rel
            if not source.is_file() or source.is_symlink() or not source.resolve().is_relative_to(folder) or sha(source)!=row['sha256']:
                raise SystemExit('Missing or mismatched authorized input: '+n)
            if not target.resolve().is_relative_to(ROOT) or target.is_symlink():
                raise SystemExit('Unsafe destination: '+n)
            if target.exists() and sha(target)!=row['sha256']:
                raise SystemExit('Refusing to overwrite modified asset: '+n)
            files.append((source,target))
    for source,target in files:
        target.parent.mkdir(parents=True,exist_ok=True)
        if not target.exists(): target.write_bytes(source.read_bytes())
    print(f'{len(files)} local asset/fixture files verified/copied; this is not a rights approval.')

def gate():
    approval=json.loads((ROOT/'docs/oss-approval.json').read_text())
    evidence=approval.get('evidence',{})
    pending=[k for k in APPROVALS if approval.get(k) is not True or not isinstance(evidence.get(k),str) or not evidence[k].strip()]
    if pending: raise SystemExit('PUBLICATION BLOCKED: '+', '.join(pending))
    subprocess.run([sys.executable,str(ROOT/'tools/asset-review.py'),'gate'],check=True)
    print('Recorded publication gates passed; release still requires maintainer authorization.')

def main():
    p=argparse.ArgumentParser(); sp=p.add_subparsers(dest='mode',required=True)
    e=sp.add_parser('export');e.add_argument('--out',required=True,type=Path)
    v=sp.add_parser('verify-source');v.add_argument('--tracked',action='store_true')
    r=sp.add_parser('restore');r.add_argument('--from-dir',required=True,type=Path)
    sp.add_parser('gate');a=p.parse_args()
    if a.mode=='export': export(a.out)
    elif a.mode=='verify-source': verify_source(a.tracked)
    elif a.mode=='restore': restore(a.from_dir)
    else: gate()
if __name__=='__main__':main()
