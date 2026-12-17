"""Build a test ZIP and compressed DMG on macOS (Apple Silicon or Intel) with Python 3.12+.
Modern Times MSN · Sergio Obolevich · https://sergio.obolevich.dev

Same steps and checks as build.py (Linux), using macOS's own tools instead of the
pinned Linux binaries: codesign (ad hoc) instead of rcodesign, and hdiutil instead of
xorriso + libdmg-hfsplus. Electron is still downloaded and checked against tools.json.
The result is only an ad hoc signed test build: it is not signed with a Developer ID
or notarized, so Gatekeeper rejects it on other Macs.
"""
import argparse, os, subprocess, sys, tempfile
from pathlib import Path
sys.dont_write_bytecode = True
from bundle import APP, VER, setup
from verify import verify
from build import fetch, sha

HERE = Path(__file__).resolve().parent

def run(*cmd, cwd=None, capture=False):
    res = subprocess.run([str(c) for c in cmd], cwd=cwd, env=dict(os.environ, TZ='UTC'),
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    if res.returncode:
        raise RuntimeError('Error en '+str(cmd[0])+'\n'+res.stdout.decode(errors='replace')[-1800:])
    return res.stdout if capture else None

def build(src, out, cache, dmgenabled):
    assert sys.version_info >= (3, 12)
    assert sys.platform == 'darwin', 'Usá build.py en Linux x86-64'
    out.mkdir(parents=True, exist_ok=True)
    cache.mkdir(mode=0o700, parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        work = Path(tmp)
        run('ditto', '-x', '-k', fetch('runtime', cache), work/'runtime')
        disk = work/'disk'
        setup(work/'runtime', src, disk)
        app = disk/(APP+'.app')
        print('Firmando con codesign, en modalidad ad hoc.', flush=True)
        run('xattr', '-cr', app)
        run('codesign', '--force', '--deep', '--sign', '-', app)
        run('codesign', '--verify', '--deep', '--strict', app)
        basename = 'Messenger-Retro-'+VER+'-macOS-arm64'
        z = work/(basename+'.zip')
        run('zip', '-q', '-5', '-yr', z, app.name, cwd=disk)
        verify(app, src, z)
        outputs = [z]
        if dmgenabled:
            print('Creando DMG comprimido con hdiutil y verificando su contenido montado.', flush=True)
            dmg = work/(basename+'.dmg')
            assert os.readlink(disk/'Applications') == '/Applications'  # created by bundle.setup
            run('hdiutil', 'create', '-quiet', '-volname', APP, '-srcfolder', disk, '-fs', 'HFS+',
                '-format', 'UDZO', '-imagekey', 'zlib-level=6', '-ov', dmg)
            run('hdiutil', 'verify', '-quiet', dmg)
            mnt = work/'mnt'
            mnt.mkdir()
            run('hdiutil', 'attach', '-quiet', '-readonly', '-nobrowse', '-noautoopen', '-mountpoint', mnt, dmg)
            try:
                link = mnt/'Applications'
                assert link.is_symlink() and os.readlink(link) == '/Applications'
                assert sorted(p.name for p in mnt.iterdir() if not p.name.startswith('.')) == sorted([APP+'.app', 'Applications'])
                mounted = mnt/(APP+'.app')
                assert (mounted/'Contents/Resources/app/main.cjs').read_bytes() == (src/'main.cjs').read_bytes()
                for exe in (mounted/'Contents/MacOS').iterdir():
                    assert os.access(exe, os.X_OK), exe
                run('codesign', '--verify', '--deep', '--strict', mounted)
                verify(mounted, src)
            finally:
                run('hdiutil', 'detach', '-quiet', mnt)
            outputs.append(dmg)
        for path in outputs:
            print(sha(path), out/path.name)
            path.replace(out/path.name)

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--src', type=Path, default=HERE.parent/'mac/app')
    p.add_argument('--out', type=Path, default=HERE/'output')
    p.add_argument('--cache', type=Path, default=HERE/'.cache')
    p.add_argument('--zip-only', action='store_true')
    args = p.parse_args()
    build(args.src.resolve(), args.out.resolve(), args.cache.resolve(), not args.zip_only)
