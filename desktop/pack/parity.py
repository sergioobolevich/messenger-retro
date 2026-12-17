"""Ensure release archives contain the exact same desktop client."""
from pathlib import Path
from zipfile import ZipFile
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
APP=HERE.parent/'mac/app'
VERSION=json.loads((APP/'package.json').read_text())['version']
def digests(root):
    return {str(p.relative_to(root)):hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob('*') if p.is_file()}
def packaged(path,prefix):
    with ZipFile(path) as z:
        files=[n for n in z.namelist() if n.startswith(prefix) and not n.endswith('/')]
        assert len(files)==len(set(files)),f'Entradas repetidas en {path}'
        return {n[len(prefix):]:hashlib.sha256(z.read(n)).hexdigest() for n in files}
def verify(out):
    original=digests(APP)
    assert original and 'ui/js/editions.js' in original and 'platform.cjs' in original
    for key,prefix in [('macOS-arm64','Messenger Retro.app/Contents/Resources/app/'),('Windows-x64','Messenger Retro/resources/app/')]:
        result=packaged(out/f'Messenger-Retro-{VERSION}-{key}.zip',prefix)
        if result!=original:
            diff=[k for k in sorted(set(original)|set(result)) if original.get(k)!=result.get(k)]
            raise ValueError(f'El cliente de {key} difiere en {diff!r}')
        print(key,len(result),'archivos del cliente comprobados por SHA-256')
    print('Messenger Retro',VERSION,'· Ambas plataformas incluyen el mismo cliente.')
if __name__=='__main__':verify(Path(sys.argv[1]) if len(sys.argv)>1 else HERE/'output')
