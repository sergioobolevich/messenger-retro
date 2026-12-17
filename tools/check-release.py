"""Assert generated versions, origin and shared code are synchronized after a full build."""
from pathlib import Path
import json,xml.etree.ElementTree as E
R=Path(__file__).resolve().parents[1]
c=json.loads((R/'shared/release.json').read_text())
for name,key in [('web/package.json','web'),('web/package-lock.json','web'),('desktop/mac/package.json','desktop'),('desktop/mac/package-lock.json','desktop'),('desktop/mac/app/package.json','desktop')]:
    v=json.loads((R/name).read_text())['version'];assert v==c[key],(name,v,c[key])
android=E.parse(R/'android/AndroidManifest.xml').getroot();ns='{http://schemas.android.com/apk/res/android}'
assert android.get(ns+'versionName')==c['android'];assert android.get(ns+'versionCode')==str(c['androidVersionCode'])
for shared in ['editions.ts','i18n.ts']:
    for prefix in ['web/src/','desktop/mac/src/']:
        assert (R/'shared'/shared).read_bytes()==(R/(prefix+shared)).read_bytes(),prefix+shared
for name in ['desktop/mac/src/deployment.ts','desktop/mac/app/deployment.cjs','android/mobile/deployment.js']:
    assert c['guestOrigin'] in (R/name).read_text(),name
assert c['guestOrigin'].split('://')[1] in (R/'android/src/dev/obolevich/messenger/Deployment.java').read_text()
for m in ['sealed.js','i18n.js','editions.js']:
    assert (R/'web/dist/js'/m).read_bytes()==(R/'android/build/assets/js'/m).read_bytes(),m
print('Versions, guest origin, shared modules and Android protocol copies match.')
