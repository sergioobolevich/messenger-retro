"""Run build.py (unchanged) on macOS. Modern Times MSN · Sergio Obolevich · https://sergio.obolevich.dev

build.py extracts Debian packages with dpkg-deb to get Linux makensis/7z. On macOS
this wrapper intercepts only that step:
  * nsis-common_*_all.deb (architecture-independent Windows stubs, plugins and
    includes, already SHA-256-verified by build.py) is extracted with ar + tar;
  * the Linux binaries are replaced by Homebrew's makensis and 7zz.
Requires: Python 3.12+, Node.js, curl, `brew install makensis sevenzip`.
Usage: python3.13 desktop/pack/windows/build-on-macos.py [build.py options]
"""
import shutil, subprocess, sys, runpy
from pathlib import Path

HERE = Path(__file__).resolve().parent
MAKENSIS = shutil.which('makensis')
SEVEN = shutil.which('7zz')
if not (MAKENSIS and SEVEN):
    sys.exit('Falta makensis o 7zz: brew install makensis sevenzip')

real_run = subprocess.run

def run(args, *a, **k):
    if not args or str(args[0]) != 'dpkg-deb':
        return real_run(args, *a, **k)
    deb, tools = Path(args[2]), Path(args[3])
    for d in ('usr/bin', 'usr/lib/7zip'):
        (tools/d).mkdir(parents=True, exist_ok=True)
    if deb.name.startswith('nsis-common_'):
        members = real_run(['ar', 't', deb], check=True, capture_output=True, text=True).stdout.split()
        data = next(m for m in members if m.startswith('data.tar'))
        payload = real_run(['ar', 'p', deb, data], check=True, capture_output=True).stdout
        real_run(['tar', '-x', '-f', '-', '-C', tools, './usr/share/nsis'], input=payload, check=True)
    for link, target in ((tools/'usr/bin/makensis', MAKENSIS), (tools/'usr/lib/7zip/7z', SEVEN)):
        if not link.exists():
            link.symlink_to(target)
    print('[macOS] '+deb.name+' verificado; se usan '+MAKENSIS+' y '+SEVEN, flush=True)
    return subprocess.CompletedProcess(args, 0)

subprocess.run = run
sys.argv = [str(HERE/'build.py')] + sys.argv[1:]
runpy.run_path(str(HERE/'build.py'), run_name='__main__')
