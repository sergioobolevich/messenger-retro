"""Recupera el cliente integrado únicamente desde el APK original de esta edición."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile
import io, shutil, sys

base = Path(__file__).resolve().parents[1]
digest, name = (base / 'SHA256SUMS').read_text().split()
src = Path(sys.argv[1]) if len(sys.argv) > 1 else base / name
data = src.read_bytes()
if sha256(data).hexdigest() != digest:
    raise SystemExit('El APK no coincide con el SHA-256 de esta edición.')
out = base / 'build' / 'assets'
if out.exists():
    raise SystemExit('build/assets ya existe. Preservá tus cambios y mové esa carpeta antes de restaurar.')
out.mkdir(parents=True)
with ZipFile(io.BytesIO(data)) as z:
    for f in z.infolist():
        if not f.filename.startswith('assets/') or f.is_dir():
            continue
        dest = (out / f.filename[7:]).resolve()
        if out not in dest.parents:
            raise SystemExit('Ruta no válida.')
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(z.read(f))
for name in ('mobile-ui.js', 'bridge.js', 'android.css'):
    shutil.copyfile(base / 'mobile' / name, (out / 'js' if name.endswith('.js') else out) / name)
if not (out / 'index.html').is_file():
    raise SystemExit('No se encontró el cliente web.')
print('Interfaz lista para compilar en build/assets.')

