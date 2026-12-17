#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python tools/configure-deployment.py
node tools/sync-locales.mjs
python tools/write-native-locale.py
(cd web && npm run typecheck && npm test)
(cd desktop/mac && npm test)
python tools/test-i18n-dom.py
python tools/test-games-dom.py
python android/tools/mobile.py web/dist
python -m unittest discover -s android/tests -p 'test_*.py'
for f in android/build/assets/js/*.js; do node --check "$f" >/dev/null; done
node --test tools/release-manifest.test.mjs
python tools/check-release.py
python tools/asset-review.py check
printf '\nVerificación de fuentes completada. APK/DMG/EXE no compilados por este script.\n'
