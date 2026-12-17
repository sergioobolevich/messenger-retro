#!/usr/bin/env bash
# Compilación manual del APK en Linux x86_64 con OpenJDK 17/21.
# Usar: ./prepare-linux.sh ./android-tools
# Seguir con export T="$PWD/android-tools" y export PATH="$T/bin:$PATH"
set -euo pipefail
if [ "$(uname -sm)" != "Linux x86_64" ]; then echo 'Se requiere Linux x86_64.' >&2; exit 1; fi
for cmd in java keytool curl unzip zip base64 sha256sum; do command -v "$cmd" >/dev/null || { echo "Falta $cmd" >&2; exit 1; }; done
java com.sun.tools.javac.Main -version
mkdir -p "${1:-./android-tools}"
cd "${1:-./android-tools}"
mkdir -p bin/lib pkgs lib64
AOSP=https://android.googlesource.com/platform/prebuilts/sdk/+/3af7c93524be6f51e092b87b17f009f13ee98b43
MAVEN=https://dl.google.com/dl/android/maven2/com/android/tools
fetch() {
  local url="$1" out="$2" sha="$3"
  if [ -f "$out" ] && echo "$sha  $out" | sha256sum -c - >/dev/null 2>&1; then return 0; fi
  if [[ "$url" == *'?format=TEXT' ]]; then
    curl --proto '=https' --proto-redir '=https' --retry 2 -fsSL "$url" | base64 -d > "$out.part"
  else
    curl --proto '=https' --proto-redir '=https' --retry 2 -fsSL "$url" > "$out.part"
  fi
  echo "$sha  $out.part" | sha256sum -c -
  mv "$out.part" "$out"
}
fetch "$AOSP/35/public/android.jar?format=TEXT" android.jar ee568219aa3754977207a8fd849fdbf3a299658dd26dd0907d39ca830587f8aa &
p1=$!
fetch "$AOSP/tools/core-lambda-stubs.jar?format=TEXT" core-lambda-stubs.jar 48ebd3b6614a8e4367d1dbda1222aed5ffb6b874214922412af5c9fbcd5e877a &
p2=$!
fetch "$AOSP/tools/linux/bin/apksigner?format=TEXT" bin/apksigner b47549e373b895ce6ca620d0c7887e674d9615ffa837a86ac601dcfd04adb0f0 &
p3=$!
fetch "$AOSP/tools/linux/lib/apksigner.jar?format=TEXT" bin/lib/apksigner.jar 9469c60e5e40fc5c44a2f2338509cb6600cdf065e9b50f9fa3ca6c5be5bae6a9 &
p4=$!
fetch "$AOSP/tools/linux/bin/zipalign?format=TEXT" bin/zipalign db322ca007a4ceac0e34688ad896a6ba95166334324c3d8c9db30c4e73d6cf1b &
p5=$!
fetch "$AOSP/tools/linux/lib64/libc++.so?format=TEXT" lib64/libc++.so a7292b027ec262cefed580771f063f12d06bf9f40ccd50b3d1f57ffedc1d962e &
p6=$!
fetch "$MAVEN/build/aapt2/8.8.2-12006047/aapt2-8.8.2-12006047-linux.jar" pkgs/aapt2.jar be548b5ec223fc866ac8025bc782635531ded6f26f3681e2fec91c68e95608ba &
p7=$!
fetch "$MAVEN/r8/8.9.35/r8-8.9.35.jar" pkgs/r8.jar 204b2fc2b0f4e888dc0ef748b58090def1bf4185068d36abbb94841dbc7107a8 &
p8=$!
failed=0
for p in "$p1" "$p2" "$p3" "$p4" "$p5" "$p6" "$p7" "$p8"; do wait "$p" || failed=1; done
if [ "$failed" -ne 0 ]; then echo 'Algún componente falló. Revisá la conexión y repetí el comando.' >&2; exit 1; fi
unzip -p pkgs/aapt2.jar aapt2 > bin/aapt2
echo '5c2d1f8c7a78809bddac9be986b28f1d59c5d7bc6d3c28ce58a6dd13ff328bd5  bin/aapt2' | sha256sum -c -
printf '%s\n' '#!/bin/sh' 'exec java com.sun.tools.javac.Main "$@"' > bin/javac
printf '%s\n' '#!/bin/sh' 'exec java -cp "$(dirname "$0")/../pkgs/r8.jar" com.android.tools.r8.D8 "$@"' > bin/d8
printf '%s\n' '#!/bin/sh' 'exec java -m jdk.jartool/sun.tools.jar.Main "$@"' > bin/jar
chmod +x bin/{apksigner,zipalign,aapt2,d8,javac,jar}
bin/apksigner version
bin/aapt2 version
bin/d8 --version
bin/javac -version
echo "T=$PWD"
