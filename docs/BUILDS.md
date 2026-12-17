# Apps nativas: APK, macOS y Windows / Native apps

Verificado entre el 2026-12-15 y el 2026-12-17 desde una Mac Apple Silicon (macOS 27.2.1, arm64). **El 2026-12-17 se publicaron** en el [Release de GitHub](https://github.com/sergioobolevich/messenger-retro/releases/latest) un DMG y un ZIP de macOS, un instalador `.exe` y un ZIP de Windows, un APK y el escritorio web portátil, armados desde el árbol publicado. Son **versiones de prueba sin firma de código** (decisión del titular) y contienen recursos de Microsoft usados sin permiso como homenaje (ver `docs/LEGAL-MICROSOFT.md`). Las secciones de abajo conservan el registro de cada prueba. Donde dicen «no distribuible» describen la situación anterior a la decisión de publicar.

## Apps conectadas a la demo (2026-12-17)

Las apps del Release se volvieron a compilar para que chateen con quienes usan la [demo online](https://messenger-retro-75.purple-earth-5470.chatgpt.site). En una copia aparte del árbol publicado (sin `.git`) se ejecutó `python3 tools/configure-deployment.py --guest-origin https://messenger-retro-75.purple-earth-5470.chatgpt.site`. Después se recompilaron `web` y `desktop/mac` y se armaron los paquetes con los mismos scripts de esta guía. El repositorio sigue apuntando al origen de ejemplo `https://retro.example.com`, que es lo que exige la CI. **El origen real solo se configura al compilar y no se sube al repositorio.** El script reescribe `Deployment.java` y borra su comentario de autor, así que en la copia se volvió a agregar.

| Archivo | SHA-256 |
| --- | --- |
| `Messenger-Retro-0.1.8-macOS-arm64.dmg` | `bfb9e749e03cf0c63a7785225ea68bc099cfb77b7fa9c9d5fab44541641b4c19` |
| `Messenger-Retro-0.1.8-macOS-arm64.zip` | `674cfa17bab3cb6e6b93c9ed823eea75d1e6a5baef791e8ca1a39262ead2e5cf` |
| `Messenger-Retro-0.1.8-Windows-x64.exe` | `2becb2e595210ec8c35569a9b2719a1d8c9becfe99b84611584eb3edd8fcf628` |
| `Messenger-Retro-0.1.8-Windows-x64.zip` | `15f63c17870372a9eaa6d6368201e0571539b064e45c79e58348cad72c9b3c88` |
| `Messenger-Retro-0.1.4-Android.apk` | `8c6fb3bf7aae0aa57f55d9652683954dc4c5feaca95bae638cf4f1a6992b4eda` |

Verificado:

- El origen configurado está dentro de los paquetes: `resources/app/deployment.cjs` en el ZIP de Windows y `assets/js/deployment.js` en el APK.
- El empaquetador de Windows comprobó los 401 archivos del instalador y del ZIP. `apksigner verify`, `zipalign -c` y `unzip -t` pasan con el APK.
- **Chat real entre la app de macOS y la demo web.** La app se abrió desde el DMG y la demo en Chrome. Cada lado vio al otro conectado («Global · 2 personas conectadas»). Un mensaje de la app llegó a la web y la respuesta de la web llegó a la app, con el aviso «Cifrado de extremo a extremo».
- **Chat real entre el APK y la demo web.** El APK corrió en el emulador de Android 15 y se conectó a la demo. Su lista mostró a la vez a la persona de la web y a la de la app de macOS («2 personas en Windows XP»). «Hola desde Android» llegó a la web y la respuesta de la web llegó al teléfono.

No probado: llamadas, video y archivos entre apps, el `.exe` en una PC con Windows (el ZIP de Windows lleva el mismo origen) y el APK en un teléfono real. La demo se armó con la base 0.16.2. Los módulos de cifrado y de conexión entre equipos (`sealed`, `rooms`, `peer`, `local-peer`) son idénticos a los de las apps; `exchange` y `xmpp` tienen diferencias.

## Resumen

| Plataforma | Versión del código | ¿Se puede generar desde esta copia? | Bloqueos verificados |
| --- | --- | --- | --- |
| Android (APK) | 0.1.4 (`versionCode` 104) | **APK de prueba local: sí** (no distribuible, ver abajo) | Necesita los recursos web y los drawables excluidos (`web/public/assets/`, `web/public/vendor/`, `android/res/drawable*`, `mipmap-anydpi-v26`), un JDK 17/21 y las herramientas de Android. `android/tools/prepare-linux.sh` solo funciona en Linux x86_64. En macOS se usaron las build-tools oficiales (ver abajo). Firma solo con una clave de desarrollo; falta probarlo en un dispositivo real. |
| macOS arm64 (`.app`/DMG) | 0.1.8 | **`.app` y DMG de prueba local: sí** (no distribuibles, ver abajo) | El empaquetador `desktop/pack/build.py` ya está en la copia (se recuperó el 2026-12-16), pero está hecho **solo para Linux x86-64** con Python 3.12 o posterior. Descarga Electron 45.7.0, `rcodesign` y las herramientas de DMG que fija `desktop/pack/tools.json`, y en esta revisión no se permitieron descargas. Antes hay que compilar `desktop/mac` con `npm ci && npm run build` (TypeScript y Electron no están instalados). Faltan los recursos de UI excluidos (`desktop/mac/app/ui/assets/`, `AppIcon.icns`). Sin Developer ID ni notarización, el resultado es solo un candidato con firma ad hoc. |
| Windows x64 (EXE) | 0.1.8 | **Instalador y ZIP de prueba local: sí** (no distribuibles, ver abajo) | `desktop/pack/windows/build.py` está pensado para Linux x64 (Debian 13, `dpkg-deb`). En macOS funciona sin cambios mediante `desktop/pack/windows/build-on-macos.py` con `makensis` y `7zz` de Homebrew. Sin firma Authenticode. No se probó en Windows. Necesita los recursos de UI excluidos. |

Los 25 archivos que faltaban ya están incorporados (ver `IMPORT_STATUS.md`). Las 8 suites de pruebas de Node de `desktop/mac/tests` suman las 47 pruebas registradas: 38 pasan y 9 fallan únicamente porque falta el JS compilado con `tsc` o los recursos excluidos. Los scripts de `desktop/pack` pasan la verificación de sintaxis (`py_compile`, `node --check`, `bash -n`).

Herramientas disponibles en la máquina de verificación: Node.js 26.13.0, npm, Python 3.9.6 (el proyecto pide 3.12+), `codesign`, `hdiutil`, `pkgbuild`, `openssl` y Google Chrome. No estaban disponibles un JDK funcional, el Android SDK, Electron, TypeScript (`tsc`) ni Wine/NSIS.

## Qué sí se verificó

- La transformación Android `android/tools/mobile.py` corre con una carpeta web simulada (CSS/JS reales y carpetas de recursos vacías). Genera 23 módulos y todos pasan `node --check`. Incluye los créditos del autor y conserva el texto «Messenger Retro para Android 0.1.4». Esto **no** es un APK.
- `android/tests/test_i18n_sources.py` pasa. `android/tests/test_repack.py` no corre aquí porque falta el módulo Python `cryptography`.
- La sintaxis de los módulos del cliente de escritorio modificados (`desktop/mac/src/app.ts`, `firma.ts`) se comprobó quitando los tipos con Node (`node --check`) y `desktop/mac/app/main.cjs` pasa `node --check`. Sin Electron no se ejecutó la app.

## `.app` de macOS en una Mac Apple Silicon (probado el 2026-12-16)

Se generó y verificó un `.app` **de prueba local** (ver `docs/PREPARATION-REPORT.md`). No está en el repositorio ni se distribuye: contiene recursos sin derechos acreditados y tiene solo firma ad hoc. Pasos usados, en una copia de trabajo fuera del repositorio:

```bash
python3 tools/oss-export.py restore --from-dir /ruta/a/recursos-autorizados
(cd desktop/mac && npm ci --ignore-scripts && npx tsc)
curl -fsSLO https://github.com/electron/electron/releases/download/v45.7.0/electron-v45.7.0-darwin-arm64.zip
shasum -a 256 electron-v45.7.0-darwin-arm64.zip   # debe coincidir con desktop/pack/tools.json
mkdir runtime && ditto -x -k electron-v45.7.0-darwin-arm64.zip runtime
python3 -c 'import sys;sys.path.insert(0,"desktop/pack");from pathlib import Path;import bundle;bundle.setup(Path("runtime"),Path("desktop/mac/app"),Path("out"))'
xattr -cr "out/Messenger Retro.app" && codesign --force --deep --sign - "out/Messenger Retro.app"
codesign --verify --deep --strict "out/Messenger Retro.app"
```

**DMG (2026-12-17):** `desktop/pack/build-on-macos.py` hace en macOS lo mismo que `build.py` en Linux. Usa `codesign` ad hoc en lugar de `rcodesign` y `hdiutil` en lugar de `xorriso`/`libdmg`. Descarga Electron, lo verifica contra `tools.json`, arma la app con `bundle.setup` y la valida con `verify.py`. Después crea un DMG UDZO (HFS+), lo verifica con `hdiutil verify`, lo monta en modo de solo lectura y comprueba el enlace a Aplicaciones, `main.cjs`, los permisos de ejecución, `codesign --verify` y `verify.py` sobre la app montada.

```bash
python3.13 desktop/pack/build-on-macos.py --out ./candidate/macos   # o --zip-only
```

Resultado: `Messenger-Retro-0.1.8-macOS-arm64.dmg` (127 MB, SHA-256 `b2d7295e5dd4511a…`) y `.zip`. Todas las comprobaciones pasaron.

Para distribuirlo hace falta firmar con Developer ID Application, activar el runtime reforzado, notarizar y usar recursos con derechos acreditados.

## APK de Android en una Mac Apple Silicon (probado el 2026-12-17)

Se generó y verificó un APK **de prueba local** con el script del proyecto, `android/build.sh`, sin modificarlo. No está en el repositorio ni se distribuye: contiene recursos sin derechos acreditados y está firmado con una clave de desarrollo nueva, generada fuera del repositorio. Herramientas, todas en una carpeta de trabajo, sin instalarse en el sistema y con checksum verificado:

- JDK Temurin 21.0.13.1+2 aarch64 (SHA-256 según la API de Adoptium).
- `build-tools_r35.0.1_macosx.zip` de Google (SHA-1 según `repository2-3.xml`): aporta `aapt2`, `zipalign` y `apksigner`.
- `android.jar` (API 35), `core-lambda-stubs.jar` y `r8-8.9.35.jar`, con los mismos SHA-256 que fija `prepare-linux.sh`.

```bash
# T con bin/{aapt2,zipalign,apksigner,d8}, android.jar y core-lambda-stubs.jar; d8 = java -cp r8.jar com.android.tools.r8.D8
npm run build --prefix web        # con los recursos autorizados restaurados
export PATH="$T/bin:$JAVA_HOME/bin:$PATH" MSN_SIGN_DIR=/ruta/privada/fuera-del-repo
bash android/build.sh "$PWD/web/dist"
python3 tools/check-release.py
```

Resultado: `Messenger-Retro-0.1.4-Android.apk` (`dev.obolevich.messenger`, `versionCode` 104, SDK mínimo 26 y objetivo 35), 5,0 MB y 358 entradas, la misma cifra que documenta `android/README.md`. `apksigner verify` confirma las firmas v2 y v3, y pasan `zipalign -c`, `unzip -t` y `check-release.py`. Los créditos están en `assets/js/app.js`, `assets/js/firma.js` y `assets/index.html`. **Emulador (2026-12-17):** con el SDK oficial (`cmdline-tools` 17093898 con SHA-1 verificado, `emulator`, `platform-tools` y la imagen `system-images;android-35;google_apis;arm64-v8a`, todo en la carpeta de trabajo), el APK se instaló en Android 15 (`adb install`: *Success*) y arrancó en frío en 4,9 s. Mostró la pantalla de inicio de sesión. El cuadro *Acerca de* muestra «Made by Sergio Obolevich · sergio.obolevich.dev», y el log no tuvo cierres ni errores fatales. No se probaron la conexión con un servidor, los mensajes, los permisos, las llamadas ni las notificaciones, ni la app en un **teléfono real**.

Hallazgo previo, sin corregir: con el teléfono en inglés, el título «Acerca de MSN Messenger» y el párrafo que agrega `android/tools/mobile.py` («XMPP conecta esta aplicación…») quedan en español, porque no están en el catálogo `shared/i18n.ts`. El código original tiene el mismo comportamiento.

Para distribuirlo hace falta la clave de firma del titular: con otra clave, el APK no actualiza las instalaciones existentes de la beta.

## Instalador de Windows desde una Mac (probado el 2026-12-17)

`desktop/pack/windows/build.py` no se modificó. El envoltorio `desktop/pack/windows/build-on-macos.py` intercepta solo la extracción con `dpkg-deb`. Del paquete `nsis-common_3.11-1_all.deb` (independiente de la arquitectura y verificado por SHA-256 por `build.py`) extrae los stubs, plugins e includes de Windows, y usa `makensis` 3.13 y `7zz` de Homebrew en lugar de los binarios de Linux. Todo lo demás corre igual: descarga y verificación de Electron 45.7.0 para Windows x64, NSIS, 7-Zip, `resedit` y `pe-library`, ícono y metadatos PE con la sección `.text` intacta, y comprobación del hash de cada archivo extraído del instalador y del ZIP.

```bash
brew install makensis sevenzip python@3.13
(cd desktop/mac && npm ci --ignore-scripts && npx tsc)   # con los recursos de UI restaurados
python3.13 desktop/pack/windows/build-on-macos.py --out ./candidate/windows
```

Resultado: `Messenger-Retro-0.1.8-Windows-x64.exe` (PE32+ GUI x86-64, 164 MB) y `Messenger-Retro-0.1.8-Windows-x64.zip`, con 401 archivos verificados en ambos. Dos ejecuciones independientes dieron **los mismos bytes** (SHA-256 `8dac04d280a2b37e…` y `0f60b10c628fec6f…`). Los créditos están en `main.cjs`, `firma.js`, `app.js` e `index.html` del paquete. **No se ejecutó en Windows** y no tiene firma Authenticode.

## Cómo generarlos cuando se resuelvan los bloqueos

Pasos previos comunes:

1. (Hecho el 2026-12-16) Import completo.
2. Conseguí un árbol de recursos que tengas derecho a usar y restauralo con `python3 tools/oss-export.py restore --from-dir /ruta/a/recursos-autorizados`. El comando verifica los hashes; eso **no** constituye una autorización de derechos.
3. Configurá el origen real: `python3 tools/configure-deployment.py --guest-origin https://tu-dominio`.
4. Instalá dependencias en un entorno autorizado: `npm ci --prefix web --ignore-scripts` y `npm ci --prefix desktop/mac --ignore-scripts`. Después ejecutá `bash tools/verify-release.sh`.

Android (Linux x86_64, JDK 17/21):

```bash
npm run build --prefix web
bash android/tools/prepare-linux.sh "$PWD/android-tools"
T="$PWD/android-tools" bash android/build.sh "$PWD/web/dist"
```

La primera ejecución crea una clave de desarrollo **fuera** del repositorio (`$HOME/.local/share/retro-android-dev` o `MSN_SIGN_DIR`). No la subas ni la distribuyas. Un APK firmado con otra clave no actualiza instalaciones existentes.

macOS arm64 / Windows x64 (en Linux x86-64; los scripts descargan Electron y las herramientas verificando SHA-256):

```bash
python3 desktop/pack/build.py --out ./candidate/macos
python3 desktop/pack/windows/build.py --out ./candidate/windows
```

Antes de distribuir cualquier artefacto: firma y notarización con credenciales controladas por el titular, prueba de instalación en sistemas limpios y dispositivos reales, SHA-256 publicados, `python3 tools/asset-review.py gate` y `python3 tools/oss-export.py gate` en verde. Ver `docs/RELEASE.md`.

## English summary

A local test macOS `.app` (2026-12-16, ad hoc signed) and a local test APK (2026-12-17, signed with a new development key) were built and verified outside the repository on an Apple Silicon Mac. None of these builds is distributable: they contain uncleared assets and lack the owner's signing credentials. A local test Windows installer and ZIP (2026-12-17, unsigned, reproducible byte for byte) were built on macOS through `desktop/pack/windows/build-on-macos.py`. The APK was installed and launched on an Android 15 emulator; the About box shows the credit. None of them were tested on real devices or on Windows. A local test DMG was also built on macOS with `desktop/pack/build-on-macos.py` (all checks passed). The maintainer decided not to sign the apps for now; Microsoft's assets prevent public distribution without permission (see `docs/LEGAL-MICROSOFT.md`). Do not label older binaries with these version numbers.
