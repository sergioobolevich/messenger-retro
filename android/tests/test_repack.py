"""Regresiones de integridad al versionar el APK sin Android SDK."""
import importlib.util
from pathlib import Path
import struct
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('retro_repack', ROOT/'tools/repack-v2.py')
repack = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(repack)


def manifest_version_code(raw):
    names = repack._android_string_pool(raw)
    pos = 8
    while pos < len(raw):
        typ, header, size = struct.unpack_from('<HHI',raw,pos)
        if typ == 0x0102 and names[struct.unpack_from('<I',raw,pos+20)[0]]=='manifest':
            start, stride, count=struct.unpack_from('<HHH',raw,pos+24)
            for i in range(count):
                at=pos+16+start+i*stride
                if names[struct.unpack_from('<I',raw,at+4)[0]]=='versionCode':
                    return struct.unpack_from('<I',raw,at+16)[0]
        pos += size
    raise AssertionError('versionCode no encontrado')


class ManifestVersionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.original=(ROOT/'tests/fixtures/manifest-0.1.0.axml').read_bytes()

    def test_versioned_manifest_keeps_axml_structure_and_changes_code(self):
        previous=[v for v in repack._android_string_pool(self.original) if v.startswith('0.1.')]
        self.assertEqual(previous,['0.1.0'])
        updated=repack.update_manifest_version(self.original,'0.1.0','0.1.2',102)
        self.assertEqual(len(updated),len(self.original))
        self.assertIn('0.1.2',repack._android_string_pool(updated))
        self.assertNotIn('0.1.0',repack._android_string_pool(updated))
        self.assertEqual(manifest_version_code(updated),102)
        self.assertEqual(manifest_version_code(self.original),100)
        self.assertEqual(updated[:8],self.original[:8])

    def test_refuses_wrong_input_or_changed_length(self):
        with self.assertRaises(ValueError):
            repack.update_manifest_version(self.original,'0.1.1','0.1.2',102)
        with self.assertRaises(ValueError):
            repack.update_manifest_version(self.original,'0.1.0','0.1.20',102)


if __name__ == '__main__': unittest.main()
