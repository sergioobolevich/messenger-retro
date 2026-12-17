"""Checks ES/EN native strings ship with the Android source bundle."""
from pathlib import Path
import unittest
import xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
class AndroidLocales(unittest.TestCase):
    def test_translations_cover_default_strings(self):
        def names(path):
            root=ET.parse(ROOT/path).getroot()
            return {e.attrib["name"] for e in root.findall("string")}
        self.assertTrue(names("res/values/strings.xml"))
        self.assertEqual(names("res/values/strings.xml"),names("res/values-en/strings.xml"))
    def test_language_port_and_mobile_picker(self):
        self.assertIn("msn-ui-language",(ROOT/"mobile/bridge.js").read_text())
        self.assertIn("phone-language-picker",(ROOT/"mobile/mobile-ui.js").read_text())
if __name__=="__main__":unittest.main()
