"""Package the current private source candidate, without credentials or native binaries."""
from pathlib import Path
import argparse,json,zipfile,shutil,hashlib
R=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);p.add_argument('--report',type=Path);a=p.parse_args();O=a.out.resolve();O.mkdir(parents=True,exist_ok=True)
cfg=json.loads((R/'shared/release.json').read_text());version=cfg['web'];prefix=f'Modern-Times-MSN-{version}'
# No private signing keys, package caches, earlier binaries, or font files may enter an export.
blocked_ext={'.p12','.pfx','.jks','.keystore','.key','.pem','.apk','.dmg','.exe','.ttf','.otf','.woff','.woff2','.ttc','.pyc'}
blocked_names={'node_modules','__pycache__','.cache','.git','output','candidate','android-tools','wrangler.toml','.env','SHA256SUMS'}
def allowed(path,source=False):
    rel=path.relative_to(R);parts=rel.parts
    if path.is_symlink() or path.suffix.lower() in blocked_ext or any(x in blocked_names or x.startswith('.env.') for x in parts):return False
    if source and any(parts[:len(x)]==x for x in [('web','dist'),('web','public','js'),('desktop','mac','app','ui','js'),('desktop','runtime'),('android','build')]):return False
    if source and rel.as_posix()=='web/Escritorio-Retro-v0.16.html':return False
    return True
def make_zip(dest,inputs,source=False):
    with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED,compresslevel=5,strict_timestamps=False) as z:
        for base,arc in inputs:
            files=sorted(base.rglob('*')) if base.is_dir() else [base]
            for f in files:
                if not f.is_file() or not allowed(f,source):continue
                name=(Path(arc)/f.relative_to(base)).as_posix() if base.is_dir() else arc
                z.write(f,name)
        if a.report and source:z.write(a.report,'docs/VERIFICATION.json')
    with zipfile.ZipFile(dest) as z:
        assert z.testzip() is None
        assert not any(Path(n).suffix.lower() in blocked_ext for n in z.namelist())
    return dest
html=O/f'{prefix}-XP.html';shutil.copyfile(R/'web/Escritorio-Retro-v0.16.html',html)
web=make_zip(O/f'{prefix}-Web.zip',[(R/'web/dist','dist'),(R/'web/worker','worker'),(R/'web/drizzle','drizzle'),(R/'web/wrangler.example.toml','wrangler.example.toml'),(R/'docs/RELEASE.md','DEPLOYMENT.md')])
full=make_zip(O/f'{prefix}-Fuentes.zip',[(R,'')],True)
artifacts={x.name:{'bytes':x.stat().st_size,'sha256':hashlib.file_digest(x.open('rb'),'sha256').hexdigest()} for x in (html,web,full)}
manifest={'project':'Modern Times MSN','versions':cfg,'stage':'private source candidate, not a public release','public_web_updated':False,'new_native_binaries':False,'artifacts':artifacts}
if a.report:manifest['verification']=json.loads(a.report.read_text())
report=O/f'{prefix}-Informe.json';report.write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
for x in (html,web,full,report):print(x.name,x.stat().st_size)
