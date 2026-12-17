"""Assemble Messenger Retro .app from an unmodified Electron for macOS."""
import json, os, plistlib, shutil, sys
from pathlib import Path
APP='Messenger Retro'
BUNDLE='dev.obolevich.retro.messenger'
VER=json.loads((Path(__file__).resolve().parents[1]/'mac/app/package.json').read_text())['version']

def identity(bundle:Path, helper=False):
    old=bundle.stem
    name=old.replace('Electron',APP,1)
    info=bundle/'Contents'/'Info.plist'
    data=plistlib.loads(info.read_bytes())
    data.update(CFBundleDisplayName=name,CFBundleName=name,CFBundleExecutable=name,
                CFBundleIdentifier=BUNDLE+('.helper' if helper else ''),
                CFBundleVersion=VER,CFBundleShortVersionString=VER,
                LSMinimumSystemVersion='13.0',
                NSCameraUsageDescription='Usá tu cámara cuando aceptes o inicies una videollamada.',
                NSMicrophoneUsageDescription='Usá tu micrófono para las llamadas y los clips de voz de Messenger.')
    for item in ('ElectronAsarIntegrity','NSAppTransportSecurity','NSAudioCaptureUsageDescription',
                 'NSBluetoothAlwaysUsageDescription','NSBluetoothPeripheralUsageDescription'):
        data.pop(item,None)
    if not helper:
        data.update(CFBundleIconFile='AppIcon.icns',
                    LSApplicationCategoryType='public.app-category.social-networking',
                    CFBundleDevelopmentRegion='es')
    info.write_bytes(plistlib.dumps(data))
    exe=bundle/'Contents'/'MacOS'/old
    exe.chmod(0o755)
    exe.rename(exe.with_name(name))
    result=bundle.with_name(name+'.app')
    bundle.rename(result)
    return result

def setup(runtime:Path,src:Path,output:Path):
    metadata=json.loads((src/'package.json').read_text())
    assert metadata['main']=='main.cjs' and (src/'main.cjs').is_file(),'Revisá main.cjs y package.json'
    assert metadata['version']==VER, 'La versión del código y el instalador difieren.'
    for f in src.rglob('*'):
        if f.is_symlink() or f.name in {'.git','node_modules','.env','.DS_Store'} or f.name.endswith(('.pem','.p12','.key')):
            raise ValueError(f'No se incluye este archivo en la app: {f}')
    icon=src/'AppIcon.icns'
    assert icon.read_bytes().startswith(b'icns')
    app=runtime/'Electron.app'
    r=app/'Contents'/'Resources'
    (r/'default_app.asar').unlink()
    (r/'electron.icns').unlink()
    shutil.copyfile(icon,r/'AppIcon.icns')
    shutil.copytree(src,r/'app')
    for f in ('LICENSE','LICENSES.chromium.html'):
        shutil.copyfile(runtime/f,r/f)
    helpers=list((app/'Contents'/'Frameworks').glob('Electron Helper*.app'))
    assert len(helpers)==4
    for helper in helpers:identity(helper,True)
    app=identity(app)
    output.mkdir(parents=True,exist_ok=True)
    app.rename(output/app.name)
    os.symlink('/Applications',output/'Applications')

if __name__=='__main__':
    setup(*map(Path,sys.argv[1:]))
