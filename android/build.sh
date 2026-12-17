#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
: "Pasá una carpeta web de XP como primer argumento y el directorio de SDK en T."
: "${T:?Indicá T con el directorio de herramientas Android}"
export PATH="$T/bin:$PATH"
A="$T/android.jar"
if [[ $# -gt 0 ]]; then python3 -B tools/mobile.py "$1"; fi
test -s build/assets/index.html
rm -rf build/classes build/gen build/dex build/*.zip build/*.apk
mkdir -p build/classes build/gen build/dex
for f in build/assets/js/*.js; do node --check "$f"; done
aapt2 compile --dir res -o build/res.zip
aapt2 link --manifest AndroidManifest.xml -I "$A" --java build/gen -A build/assets -o build/app.apk build/res.zip
javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options -bootclasspath "$A:$T/core-lambda-stubs.jar" -d build/classes $(find src build/gen -name '*.java')
d8 --release --lib "$A" --min-api 26 --output build/dex $(find build/classes -name '*.class')
(cd build/dex; zip -q -0 ../app.apk classes*.dex)
zipalign -f -P 16 4 build/app.apk build/aligned.apk
if [ -z "${MSN_SIGN_DIR:-}" ]; then MSN_SIGN_DIR="$HOME/.local/share/retro-android-dev"; fi
umask 077
mkdir -p "$MSN_SIGN_DIR"
KEY="$MSN_SIGN_DIR/sign.p12"
if [ ! -e "$KEY" ]; then
    test ! -e "$MSN_SIGN_DIR/pass"
    openssl rand -base64 32 > "$MSN_SIGN_DIR/pass"
    keytool -genkeypair -alias retro -keystore "$KEY" -storetype PKCS12 -storepass:file "$MSN_SIGN_DIR/pass" -keypass:file "$MSN_SIGN_DIR/pass" -dname "CN=Messenger Retro Android Beta" -validity 9600 -keyalg RSA -keysize 3072
fi
VERSION=$(python3 -c 'import xml.etree.ElementTree as E; print(E.parse("AndroidManifest.xml").getroot().get("{http://schemas.android.com/apk/res/android}versionName"))')
APK=build/Messenger-Retro-${VERSION}-Android.apk
apksigner sign --ks "$KEY" --ks-key-alias retro --ks-pass "file:$MSN_SIGN_DIR/pass" --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false --out "$APK" build/aligned.apk
apksigner verify --verbose --print-certs "$APK"
zipalign -c -P 16 4 "$APK"
aapt2 dump badging "$APK" >build/android-badging.txt
cat build/android-badging.txt |grep -E 'package:|Version|launchable-activity:|application-label:|uses-permission:'
unzip -tq "$APK"
sha256sum "$APK"

