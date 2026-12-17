"""Build a test ZIP and compressed HFS+ DMG on Linux x86_64 with Python 3.12+."""
import argparse, hashlib, json, os, re, shutil, struct, subprocess, sys, tarfile, tempfile
from pathlib import Path
sys.dont_write_bytecode=True
from bundle import APP, VER, setup
from verify import verify

HERE=Path(__file__).resolve().parent
TOOLSET=json.loads((HERE/'tools.json').read_text())
def sha(path):
    with path.open('rb') as fd:return hashlib.file_digest(fd,'sha256').hexdigest()

def fetch(name,cache):
    pinned=TOOLSET[name]
    filename=pinned['url'].split('/')[-1]
    runtime=HERE.parent/'runtime'/filename
    dest=runtime if name=='runtime' and runtime.is_file() else cache/filename
    if not dest.exists():
        with tempfile.TemporaryDirectory(dir=cache) as pending:
            tmp=Path(pending)/filename
            subprocess.run(['curl','--proto','=https','--proto-redir','=https','--fail','--silent','--show-error','--location','--retry','2','-o',str(tmp),pinned['url']],check=True)
            if sha(tmp)!=pinned['sha256']:raise ValueError('SHA-256: '+filename)
            tmp.rename(dest)
    if sha(dest)!=pinned['sha256']:raise ValueError('SHA-256: '+filename)
    return dest

def partition(iso,image):
    # The hybrid tree is an intermediate only. Extract the HFS+ partition from APM.
    with iso.open('rb') as handle:
        header=handle.read(512)
        assert header[:2]==b'ER'
        block=struct.unpack_from('>H',header,2)[0]
        assert block in [512,2048]
        for idx in range(1,64):
            handle.seek(block*idx)
            part=handle.read(512)
            if part[:2]!=b'PM':break
            if part[48:80].split(b'\0')[0]==b'Apple_HFS':
                start,blocks=struct.unpack_from('>II',part,8)
                handle.seek(start*block)
                remain=blocks*block
                with image.open('wb') as fd:
                    while remain:
                        data=handle.read(min(remain,1024*1024))
                        if not data:raise ValueError('HFS+ truncado')
                        fd.write(data)
                        remain-=len(data)
                with image.open('rb') as hdr:
                    hdr.seek(1024)
                    assert hdr.read(2)==b'H+'
                return
    raise ValueError('No hay partición HFS+')

def build(src,out,cache,dmgenabled):
    assert sys.version_info>=(3,12)
    out.mkdir(parents=True,exist_ok=True)
    cache.mkdir(mode=0o700,parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        work=Path(tmp)
        env=os.environ.copy()
        env['LD_LIBRARY_PATH']=str(work/'tools/lib')
        env['TZ']='UTC'
        def run(*cmd,loc=None):
            res=subprocess.run(cmd,cwd=loc or work,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
            if res.returncode:raise RuntimeError('Error en '+str(cmd[0])+'\n'+res.stdout.decode(errors='replace')[-1800:])
            return res.stdout
        for key in TOOLSET:
            if key=='runtime' or (not dmgenabled and key!='rcodesign'):continue
            with tarfile.open(fetch(key,cache)) as stream:
                stream.extractall(work/'tools',filter='data')
        tools=work/'tools/bin'
        rc=next((work/'tools').glob('apple-codesign-*/rcodesign'))
        run('unzip','-q',fetch('runtime',cache),'-d',work/'runtime')
        disk=work/'disk'
        setup(work/'runtime',src,disk)
        app=disk/(APP+'.app')
        print('Firmando con rcodesign, en modalidad ad hoc.',flush=True)
        run(rc,'sign','-C','/dev/null',app)
        basename='Messenger-Retro-'+VER+'-macOS-arm64'
        z=work/(basename+'.zip')
        run('zip','-q','-5','-yr',z,app.name,loc=disk)
        verify(app,src,z)
        outputs=[z]
        if dmgenabled:
            print('Creando imagen HFS+ comprimida y verificando el recorrido inverso.',flush=True)
            dmg=work/(basename+'.dmg')
            run(tools/'xorriso','-as','mkisofs','-V',APP,'-D','-R','-hfsplus','-o','hybrid.iso','disk')
            partition(work/'hybrid.iso',work/'image.hfs')
            run(tools/'dmg','-c','zlib','-l','6','build','image.hfs',dmg)
            run(tools/'dmg','extract',dmg,'check.hfs')
            assert sha(work/'image.hfs')==sha(work/'check.hfs')
            root=run(tools/'hfsplus','check.hfs','ls').decode()
            assert re.search(r'^120777 .* Applications$',root,re.M) and APP+'.app' in root,root
            assert run(tools/'hfsplus','check.hfs','cat',app.name+'/Contents/Resources/app/main.cjs')==(src/'main.cjs').read_bytes()
            assert '100755 ' in run(tools/'hfsplus','check.hfs','ls',app.name+'/Contents/MacOS').decode()
            outputs.append(dmg)
        for path in outputs:
            print(sha(path),out/path.name)
            path.replace(out/path.name)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--src',type=Path,default=HERE.parent/'mac/app')
    p.add_argument('--out',type=Path,default=HERE/'output')
    p.add_argument('--cache',type=Path,default=HERE/'.cache')
    p.add_argument('--zip-only',action='store_true')
    args=p.parse_args()
    build(args.src.resolve(),args.out.resolve(),args.cache.resolve(),not args.zip_only)
