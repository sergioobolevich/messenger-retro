"""Build and verify the Windows x64 app, installer and zip from the shared Electron source."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import tarfile
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
APP = 'Messenger Retro'
RUNTIME = '45.7.0'
ARCHIVES = {
    f'https://github.com/electron/electron/releases/download/v{RUNTIME}/electron-v{RUNTIME}-win32-x64.zip':
        '911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82',
    'https://deb.debian.org/debian/pool/main/n/nsis/nsis_3.11-1_amd64.deb':
        'e6eb6ffb70f0df09e95dedb2d2cf55ad3c2679f7c2ae357d0c00cc4c83178690',
    'https://deb.debian.org/debian/pool/main/n/nsis/nsis-common_3.11-1_all.deb':
        '103a3284c1a5356efa0aba90fdfc391c3cde8e7df8726377cef0f98471584047',
    'https://deb.debian.org/debian/pool/main/7/7zip/7zip_25.01+dfsg-1~deb13u2_amd64.deb':
        'b2cb210bee3be6a10230b38b8645d71846d19364b157f44fd08e1a54cae1652f',
    'https://registry.npmjs.org/resedit/-/resedit-3.1.1.tgz':
        '11bbe2a8b75f7f57f15eaa18af4c0bcb124c60a1b9b7672d2d4255944a4bd15e',
    'https://registry.npmjs.org/pe-library/-/pe-library-2.0.3.tgz':
        'a0e56f1c62c6e813458923c8936e57e36f23a2075708e41c73e536448c428dd1',
}

def sha(path):
    with open(path, 'rb') as file:
        return hashlib.file_digest(file, 'sha256').hexdigest()

def fetch(cache, url):
    dest = cache / url.rsplit('/', 1)[1]
    if not dest.is_file():
        with tempfile.TemporaryDirectory(dir=cache) as tmp:
            part = Path(tmp) / 'download'
            subprocess.run(['curl','-fsSL','--proto','=https','--proto-redir','=https','--retry','3','-o',part,url],check=True)
            if sha(part) != ARCHIVES[url]:
                raise ValueError('SHA-256 incorrecto para '+url)
            part.rename(dest)
    if sha(dest) != ARCHIVES[url]:
        raise ValueError('SHA-256 incorrecto en caché para '+str(dest))
    return dest

def validate_pe(path):
    """Reject an unexpected architecture, damaged sections or console-only launchers."""
    with path.open('rb') as file:
        assert file.read(2)==b'MZ'
        file.seek(60)
        off=struct.unpack('<I',file.read(4))[0]
        file.seek(off)
        header=file.read(24)
        assert header[:4]==b'PE\0\0'
        machine,count=struct.unpack_from('<HH',header,4)
        assert machine==0x8664
        optional=file.read(struct.unpack_from('<H',header,20)[0])
        assert struct.unpack_from('<H',optional)[0]==0x20b
        assert struct.unpack_from('<H',optional,68)[0]==2
        sections=[]
        for _ in range(count):
            section=file.read(40)
            size,raw=struct.unpack_from('<II',section,16)
            assert raw+size<=path.stat().st_size
            sections.append((section[:8].rstrip(b'\0'),size,raw))
        text=next(s for s in sections if s[0]==b'.text')
        file.seek(text[2])
        return hashlib.sha256(file.read(text[1])).digest()

def write_zip(path,root,files):
    with zipfile.ZipFile(path,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=4) as z:
        for file in files:
            z.write(root/file, APP+'/'+file)
    with zipfile.ZipFile(path) as z:
        assert set(z.namelist()) == {APP+'/'+file for file in files}
        for name,digest in files.items():
            with z.open(APP+'/'+name) as f:
                assert hashlib.file_digest(f,'sha256').hexdigest()==digest

def build(src,out,cache):
    version=json.loads((src/'package.json').read_text())['version']
    assert re.fullmatch(r'\d+\.\d+\.\d+',version)
    assert (src/'Messenger.ico').is_file() and (src/'main.cjs').is_file()
    for f in src.rglob('*'):
        if f.is_symlink() or f.name in ('.git','node_modules','.env','.DS_Store') or f.suffix in ('.key','.pem','.p12'):
            raise ValueError('Revisá '+str(f))
    cache.mkdir(parents=True,exist_ok=True)
    out.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out) as tmp, ThreadPoolExecutor(max_workers=4) as pool:
        work=Path(tmp)
        data=work/'payload'
        tools=work/'tools'
        usr=tools/'usr'
        env=dict(os.environ,NSISDIR=str(usr/'share/nsis'),TZ='UTC')
        def run(*args):
            subprocess.run(args,cwd=work,env=env,check=True)
        for archive in pool.map(lambda u:fetch(cache,u), ARCHIVES):
            if archive.suffix=='.zip':
                with zipfile.ZipFile(archive) as z:
                    z.extractall(data)
            elif archive.suffix=='.deb':
                run('dpkg-deb','-x',archive,tools)
            else:
                name=archive.name.rsplit('-',1)[0]
                with tarfile.open(archive) as t:
                    t.extractall(work/'node_modules',filter='data')
                (work/'node_modules/package').rename(work/'node_modules'/name)
        assert (data/'version').read_text().strip()==RUNTIME
        print('Electron '+RUNTIME+' y herramientas verificados.',flush=True)
        (data/'resources/default_app.asar').unlink()
        shutil.copytree(src,data/'resources/app')
        for license in ('LICENSE','LICENSES.chromium.html'):
            shutil.copy(data/license,data/'resources'/license)
        original=work/'electron.exe'
        (data/'electron.exe').rename(original)
        executable=data/(APP+'.exe')
        shutil.copy(HERE/'pe.mjs',work)
        run('node',work/'pe.mjs',original,executable,src/'Messenger.ico',version)
        assert validate_pe(original)==validate_pe(executable)
        print('Ejecutable PE x64, icono, metadatos y sección .text comprobados.',flush=True)
        files={}
        dirs=[]
        for f in sorted(data.rglob('*')):
            if re.search(r'["$<>:|?*\\\x00-\x1F]',f.name) or f.name.rstrip(' .')!=f.name:
                raise ValueError('Ruta incompatible con Windows '+repr(f.name))
            os.utime(f,(1704067200,1704067200))
            rel=f.relative_to(data).as_posix()
            if f.is_file():
                files[rel]=sha(f)
            else:
                dirs.append(rel)
        assert len(files)==len(set(name.casefold() for name in files))
        basename=f'Messenger-Retro-{version}-Windows-x64'
        z=work/(basename+'.zip')
        packed=pool.submit(write_zip,z,data,files)
        with (work/'cleanup.nsh').open('w',encoding='utf-8-sig') as cleanup:
            for op,names in [('Delete',files),('RMDir',reversed(dirs))]:
                for n in names:
                    print(op+' "$INSTDIR\\'+n.replace('/','\\')+'"',file=cleanup)
        shutil.copy(HERE/'installer.nsi',work)
        run(usr/'bin/makensis','-WX','-V2','-INPUTCHARSET','UTF8','-DVERSION='+version,'installer.nsi')
        installer=work/'Messenger-Retro.exe'
        validate_pe(installer)
        run(usr/'lib/7zip/7z','x','-y','-bso0','-oextracted',installer)
        for name,digest in files.items():
            assert sha(work/'extracted'/name)==digest,name
        packed.result()
        print(f'Verificados {len(files)} archivos tanto en el instalador como en el ZIP.',flush=True)
        for path in (installer,z):
            dst=out/(basename+path.suffix)
            print(sha(path),dst)
            path.replace(dst)

if __name__=='__main__':
    if not __debug__:
        raise RuntimeError('Ejecutá sin -O para conservar las comprobaciones')
    parser=argparse.ArgumentParser()
    parser.add_argument('--src',type=Path,default=HERE.parents[1]/'mac/app')
    parser.add_argument('--cache',type=Path,default=HERE/'.cache')
    parser.add_argument('--out',type=Path,default=HERE/'output')
    args=parser.parse_args()
    build(args.src.resolve(),args.out.resolve(),args.cache.resolve())
