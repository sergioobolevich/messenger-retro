"""Verify ad hoc arm64 CodeDirectories, sealed resources, nested CDHashes and ZIP contents.
This checks the package bytes only. It is not a macOS Gatekeeper assessment.
"""
import hashlib, json, os, plistlib, stat, struct, sys, zipfile
from pathlib import Path
from bundle import APP, BUNDLE, VER
if not __debug__: raise ValueError("Keep Python assertions enabled.")

def digest(data): return hashlib.sha256(data).digest()

def signature(f):
    b=f.read_bytes()
    assert b[:8] == bytes.fromhex('cffaedfe0c000001'),f
    pos=32
    start=None
    for _ in range(struct.unpack_from('<I',b,16)[0]):
        cmd,size=struct.unpack_from('<II',b,pos)
        if cmd==29:
            assert not start
            start,length=struct.unpack_from('<II',b,pos+8)
        pos+=size
    assert start and start+length<=len(b),f
    tag,size,n=struct.unpack_from('>III',b,start)
    assert tag==0xfade0cc0 and size<=length,(f,tag,size,length)
    slots={}
    for i in range(n):
        slot,offset=struct.unpack_from('>II',b,start+12+8*i)
        j=start+offset
        slots[slot]=b[j:j+struct.unpack_from('>I',b,j+4)[0]]
    cd=slots[0]
    magic,total,version,flags,offset,identity,special,count,last=struct.unpack_from('>9I',cd)
    assert magic==0xfade0c02 and total==len(cd) and flags&2 and last==start,f
    assert cd[36:38]==b'\x20\x02'
    page=1<<cd[39]
    assert count==(last+page-1)//page
    name=cd[identity:].split(b'\0')[0].decode()
    for i in range(count):
        assert digest(b[i*page:min((i+1)*page,last)])==cd[offset+i*32:offset+(i+1)*32],(f,i)
    if special==3:
        folder=f.parent.parent if f.parent.name=='MacOS' else f.parent
        info=folder/('Info.plist' if f.parent.name=='MacOS' else 'Resources/Info.plist')
        slots[1]=info.read_bytes()
        slots[3]=(folder/'_CodeSignature/CodeResources').read_bytes()
        assert plistlib.loads(slots[1])['CFBundleIdentifier']==name,(name,info)
    for s in range(1,special+1):
        assert (digest(slots[s]) if s in slots else bytes(32))==cd[offset-s*32:offset-(s-1)*32],(f,s)
    return digest(cd)[:20]

def verify(app,source,z=None):
    hashes={}
    assert app.name==APP+'.app'
    info=plistlib.loads((app/'Contents/Info.plist').read_bytes())
    assert (info['CFBundleExecutable'],info['CFBundleIdentifier'],info['CFBundleVersion'])==(APP,BUNDLE,VER)
    r=app/'Contents/Resources'
    assert info['NSCameraUsageDescription'] and info['NSMicrophoneUsageDescription']
    assert not (r/'default_app.asar').exists() and 'ElectronAsarIntegrity' not in info
    assert (r/'AppIcon.icns').read_bytes()==(source/'AppIcon.icns').read_bytes()
    for f in source.rglob('*'):
        if f.is_file():assert (r/'app'/f.relative_to(source)).read_bytes()==f.read_bytes(),f
    links=0
    for f in app.rglob('*'):
        if f.is_symlink():
            links+=1
            assert f.resolve(strict=True).is_relative_to(app),f
        elif f.is_file():
            with f.open('rb') as fd:header=fd.read(4)
            if header==bytes.fromhex('cffaedfe'):
                assert os.access(f,os.X_OK)
                hashes[f]=signature(f)
    assert len(hashes)==14 and links>=14,(len(hashes),links)
    seals=list(app.rglob('CodeResources'))
    assert len(seals)==9
    checked=0
    for seal in seals:
        contents=seal.parent.parent
        for name,expected in plistlib.loads(seal.read_bytes())['files2'].items():
            f=contents/name
            if 'hash2' in expected:
                assert digest(f.read_bytes())==expected['hash2'],f
            elif 'cdhash' in expected:
                if f.is_dir():
                    f=(f/'Contents/MacOS'/f.stem if f.suffix=='.app' else f/f.stem)
                assert hashes[f.resolve()]==expected['cdhash'],f
            else:raise ValueError(name)
            checked+=1
    print(f'{len(hashes)} firmas Mach-O ARM64 ad hoc, {len(seals)} sellos de recursos, {checked} entradas y {links} enlaces verificados.')
    if z:
        with zipfile.ZipFile(z) as archive:
            for f in app.rglob('*'):
                if f.is_dir() and not f.is_symlink(): continue
                rel=str(f.relative_to(app.parent))
                item=archive.getinfo(rel)
                assert (item.external_attr>>16)&0o170777 == f.lstat().st_mode&0o170777,rel
                if f.is_symlink(): assert archive.read(rel).decode()==os.readlink(f),rel
                else:assert digest(archive.read(rel))==digest(f.read_bytes()),rel
        print('ZIP íntegro, incluidos los permisos y enlaces relativos.')
if __name__=='__main__':verify(*[Path(arg).resolve() for arg in sys.argv[1:]])
