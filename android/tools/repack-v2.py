#!/usr/bin/env python3
"""Reempaqueta solo los recursos web desde un APK base y firma como beta nueva.

No modifica código Dalvik ni capacidades del WebView. Requiere Python cryptography.
La nueva clave de desarrollo se guarda FUERA de la carpeta del proyecto.
Si la clave original de la APK no está disponible, Android requiere desinstalar
la versión anterior antes de instalar esta beta.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timedelta, timezone
import hashlib
import os
from pathlib import Path
import struct
import tempfile
from zipfile import ZipFile, ZipInfo, ZIP_STORED

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.x509.oid import NameOID

V2_ID = 0x7109871A
ALG = 0x0103 # RSA PKCS1v1.5 + SHA256
MAGIC = b'APK Sig Block 42'
CHUNK = 1024 * 1024


def u32(n): return struct.pack('<I', n)
def u64(n): return struct.pack('<Q', n)
def lp(data): return u32(len(data)) + data

def get_signer(path: Path):
    path.mkdir(parents=True, exist_ok=True, mode=0o700)
    key_file = path / 'signing-key.pem'
    cert_file = path / 'signing-cert.der'
    if key_file.exists() and cert_file.exists():
        key = serialization.load_pem_private_key(key_file.read_bytes(), password=None)
        cert = x509.load_der_x509_certificate(cert_file.read_bytes())
        return key, cert
    if key_file.exists() or cert_file.exists():
        raise RuntimeError('Clave y certificado incompletos; no se modificaron.')
    key = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    now = datetime.now(timezone.utc)
    subject = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'Modern Times MSN - Beta de desarrollo')])
    cert = (x509.CertificateBuilder().subject_name(subject).issuer_name(subject)
            .public_key(key.public_key()).serial_number(x509.random_serial_number())
            .not_valid_before(now - timedelta(days=1)).not_valid_after(now + timedelta(days=3650))
            .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
            .sign(key, hashes.SHA256()))
    key_file.write_bytes(key.private_bytes(serialization.Encoding.PEM,
                                           serialization.PrivateFormat.PKCS8,
                                           serialization.NoEncryption()))
    cert_file.write_bytes(cert.public_bytes(serialization.Encoding.DER))
    os.chmod(key_file, 0o600)
    os.chmod(cert_file, 0o600)
    return key, cert


def eocd_info(data: bytes):
    pos = data.rfind(b'PK\x05\x06')
    if pos < 0 or pos + 22 > len(data): raise ValueError('EOCD no encontrado')
    if int.from_bytes(data[pos + 20:pos + 22], 'little') != len(data) - pos - 22:
        raise ValueError('No se acepta comentario ZIP ni ZIP64')
    offset = int.from_bytes(data[pos + 16:pos + 20], 'little')
    if not (0 <= offset < pos and data[offset:offset+4] == b'PK\x01\x02'):
        raise ValueError('Directorio central incorrecto')
    return pos, offset


def digest_sections(parts: list[bytes]):
    digests = []
    for section in parts:
        for off in range(0, len(section), CHUNK):
            fragment = section[off:off+CHUNK]
            digests.append(hashlib.sha256(b'\xa5' + u32(len(fragment)) + fragment).digest())
    return hashlib.sha256(b'\x5a' + u32(len(digests)) + b''.join(digests)).digest()


def make_block(content_hash: bytes, key, cert):
    cert_der = cert.public_bytes(serialization.Encoding.DER)
    public_der = cert.public_key().public_bytes(serialization.Encoding.DER,
                                                serialization.PublicFormat.SubjectPublicKeyInfo)
    digest_record = lp(u32(ALG) + lp(content_hash))
    signed_data = lp(digest_record) + lp(lp(cert_der)) + lp(b'')
    signature = key.sign(signed_data, padding.PKCS1v15(), hashes.SHA256())
    signature_record = lp(u32(ALG) + lp(signature))
    signer = lp(signed_data) + lp(signature_record) + lp(public_der)
    v2_value = lp(lp(signer))
    pair = u64(len(v2_value) + 4) + u32(V2_ID) + v2_value
    size = len(pair) + 24
    return u64(size) + pair + u64(size) + MAGIC



def _android_string_pool(data: bytes):
    # Compiled Android XML: string pool usually UTF-16; supports UTF-8 as well.
    pos = 8
    assert struct.unpack_from('<H', data, pos)[0] == 0x0001
    count, _, flags, strings_start, _ = struct.unpack_from('<IIIII', data, pos + 8)
    offsets = [struct.unpack_from('<I', data, pos + 28 + 4 * i)[0] for i in range(count)]
    strings = []
    for off in offsets:
        start = pos + strings_start + off
        if flags & 0x100:
            c1 = data[start]; q = start + 1
            if c1 & 0x80: q += 1
            c2 = data[q]; q += 1
            length = ((c2 & 0x7f) << 8) | data[q] if c2 & 0x80 else c2
            if c2 & 0x80: q += 1
            q += 1
            strings.append(data[q:q+length].decode('utf-8'))
        else:
            length = struct.unpack_from('<H', data, start)[0]
            at = start + 2
            if length & 0x8000:
                length = ((length & 0x7fff) << 16) | struct.unpack_from('<H', data, at)[0]
                at += 2
            strings.append(data[at:at+length*2].decode('utf-16le'))
    return strings


def update_manifest_version(data: bytes, previous: str, current: str, code: int):
    # Keep UTF-16 byte length unchanged; no resource table reindexing.
    if len(previous) != len(current): raise ValueError('Cambiar versión manteniendo longitud del string pool')
    names = _android_string_pool(data)
    if previous not in names or 'versionCode' not in names: raise ValueError('Versión base de Android no coincide')
    old, new = previous.encode('utf-16le'), current.encode('utf-16le')
    if data.count(old) != 1: raise ValueError('VersionName no es único')
    b = bytearray(data)
    b[:] = b.replace(old, new, 1)
    pos = 8
    patched = False
    while pos < len(b):
        typ, header, size = struct.unpack_from('<HHI', b, pos)
        if size <= 0: raise ValueError('AXML con chunk inválido')
        if typ == 0x0102 and names[struct.unpack_from('<I', b, pos + 20)[0]] == 'manifest':
            attr_start, attr_size, attr_count = struct.unpack_from('<HHH', b, pos + 24)
            if attr_size != 20: raise ValueError('AXML atributos incompatibles')
            for i in range(attr_count):
                at = pos + 16 + attr_start + i * attr_size
                name_index = struct.unpack_from('<I', b, at + 4)[0]
                if names[name_index] == 'versionCode':
                    if b[at+15] != 0x10: raise ValueError('versionCode no numérico')
                    struct.pack_into('<I', b, at+16, code)
                    patched = True
        pos += size
    if not patched: raise ValueError('versionCode ausente del manifest')
    assert current in _android_string_pool(bytes(b))
    return bytes(b)

def repack(base: Path, assets: Path, dest: Path):
    with ZipFile(base) as zin, ZipFile(dest, 'w', allowZip64=False) as zout:
        expected = { 'assets/' + str(p.relative_to(assets)).replace('\\', '/') : p
                    for p in assets.rglob('*') if p.is_file() }
        installed = set()
        for item in zin.infolist():
            name = item.filename
            if name.upper().startswith('META-INF/') or name.endswith('/'):
                continue
            data = zin.read(item)
            if name == 'AndroidManifest.xml':
                previous_version = next((v for v in _android_string_pool(data) if v in ('0.1.0', '0.1.1')), None)
                if not previous_version: raise ValueError('Se esperaba la APK 0.1.0 o 0.1.1')
                data = update_manifest_version(data, previous_version, '0.1.2', 102)
            if name.startswith('assets/'):
                if name not in expected:
                    continue
                data = expected[name].read_bytes()
                installed.add(name)
            out = ZipInfo(name, date_time=item.date_time)
            out.compress_type = item.compress_type
            out.external_attr = item.external_attr
            out.create_system = item.create_system
            out.flag_bits = 0
            if out.compress_type == ZIP_STORED and name.endswith('.dex'):
                pos = zout.fp.tell()
                extra_len = (-(pos + 30 + len(name.encode('utf-8')) + 4)) % 4
                out.extra = struct.pack('<HH', 0xD935, extra_len) + bytes(extra_len)
            zout.writestr(out, data, compresslevel=9)
        for name in sorted(expected.keys() - installed):
            item = ZipInfo(name, date_time=(1980,1,1,0,0,0))
            item.compress_type = 8
            zout.writestr(item, expected[name].read_bytes(), compresslevel=9)
    with ZipFile(dest) as z:
        names = z.namelist()
        if len(names) != len(set(names)): raise ValueError('Entradas ZIP duplicadas')
        assert set(expected).issubset(names)
        assert z.testzip() is None
        assert any(n == 'classes.dex' for n in names)
        assert z.read('assets/index.html').startswith(b'<!doctype html>')
    return len(expected)


def sign(unsigned: Path, output: Path, key, cert):
    data = unsigned.read_bytes()
    end, offset = eocd_info(data)
    prefix = data[:offset]
    central = data[offset:end]
    eocd = data[end:]
    digest = digest_sections([prefix, central, eocd])
    block = make_block(digest, key, cert)
    new_eocd = bytearray(eocd)
    new_eocd[16:20] = u32(offset + len(block))
    output.write_bytes(prefix + block + central + new_eocd)
    return digest


def read_lp(data, offset=0):
    if offset + 4 > len(data): raise ValueError('Longitud truncada')
    size = struct.unpack_from('<I', data, offset)[0]
    offset += 4
    if offset + size > len(data): raise ValueError('Datos truncados')
    return data[offset:offset+size], offset+size


def verify(path: Path):
    data = path.read_bytes()
    end, central = eocd_info(data)
    sig_size = struct.unpack_from('<Q', data, central-24)[0]
    assert data[central-16:central] == MAGIC, 'Sin bloque de firma v2'
    start = central - 8 - sig_size
    assert start >= 0
    assert struct.unpack_from('<Q', data, start)[0] == sig_size
    pair_data = data[start+8:central-24]
    size = struct.unpack_from('<Q', pair_data, 0)[0]
    assert size + 8 == len(pair_data)
    assert struct.unpack_from('<I', pair_data, 8)[0] == V2_ID
    v2 = pair_data[12:]
    signers, off = read_lp(v2)
    assert off == len(v2)
    signer, off = read_lp(signers)
    assert off == len(signers)
    signed_data, off = read_lp(signer)
    signatures, off = read_lp(signer, off)
    public, off = read_lp(signer, off)
    assert off == len(signer)
    digest_records, off = read_lp(signed_data)
    certificates, off = read_lp(signed_data, off)
    attributes, off = read_lp(signed_data, off)
    assert not attributes and off == len(signed_data)
    cert_der, off = read_lp(certificates)
    assert off == len(certificates)
    cert = x509.load_der_x509_certificate(cert_der)
    assert cert.public_key().public_bytes(serialization.Encoding.DER,
        serialization.PublicFormat.SubjectPublicKeyInfo) == public
    drecord, off = read_lp(digest_records)
    assert off == len(digest_records)
    d_algo = struct.unpack_from('<I', drecord)[0]
    signed_hash, off = read_lp(drecord, 4)
    assert d_algo == ALG and off == len(drecord)
    srecord, off = read_lp(signatures)
    assert off == len(signatures)
    s_algo = struct.unpack_from('<I', srecord)[0]
    sig, off = read_lp(srecord, 4)
    assert s_algo == ALG and off == len(srecord)
    cert.public_key().verify(sig, signed_data, padding.PKCS1v15(), hashes.SHA256())
    adjusted_eocd = bytearray(data[end:])
    adjusted_eocd[16:20] = u32(start)
    actual_hash = digest_sections([data[:start], data[central:end], adjusted_eocd])
    assert signed_hash == actual_hash, 'Digest de contenidos incorrecto'
    with ZipFile(path) as archive:
        assert archive.testzip() is None
        contents = archive.namelist()
        assert 'classes.dex' in contents and 'assets/index.html' in contents
    return cert.fingerprint(hashes.SHA256()).hex(), len(contents)


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument('base', type=Path)
    cli.add_argument('assets', type=Path)
    cli.add_argument('output', type=Path)
    cli.add_argument('--sign-dir', type=Path, default=Path.home()/'.local/share/modern-times-msn/android-signing')
    args = cli.parse_args()
    with tempfile.TemporaryDirectory() as temp:
        unsigned = Path(temp)/'unsigned.apk'
        amount = repack(args.base, args.assets, unsigned)
        key, cert = get_signer(args.sign_dir)
        sign(unsigned, args.output, key, cert)
        fp, n = verify(args.output)
    print(f'APK Android v2 verificado: {args.output} ({args.output.stat().st_size} bytes)')
    print(f'Assets web: {amount}, entradas APK: {n}, certificado SHA-256: {fp}')
    print('AVISO: firma de desarrollo diferente. Desinstalar la beta anterior antes de instalar esta APK.')

if __name__ == '__main__':
    main()
