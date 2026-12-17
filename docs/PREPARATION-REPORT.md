# Informe de preparación open source — 2026-12-15

Alcance: carpeta local `modern-times-msn-import-source-staging`. Es una copia del branch privado `import/source-staging` y **no** es un checkout Git. No se publicó, desplegó ni hizo push o merge. Tampoco se instalaron dependencias, se configuraron credenciales ni se modificaron otros proyectos. Las pruebas se ejecutaron en copias temporales para que esta carpeta no quede con archivos generados.

## Veredicto

**No está lista para publicar.** `python3 tools/oss-export.py gate` responde `PUBLICATION BLOCKED`, con las cinco aprobaciones pendientes en `docs/oss-approval.json`. Ninguna se marcó como aprobada en esta revisión.

## Licencia: alcance real

- **MIT**, confirmada por el titular el 2026-12-17, para el código y la documentación originales. El aviso de copyright ahora dice: `Sergio Obolevich (https://sergio.obolevich.dev) and Modern Times MSN contributors`.
- **Permite:** usar, copiar, modificar, replicar, redistribuir y vender el código original.
- **Exige:** conservar el aviso de copyright (que incluye nombre y enlace) y el texto de la licencia en toda copia o parte sustancial.
- **No exige legalmente:** mostrar el crédito dentro de la interfaz. El crédito visible se **pide** en `NOTICE.md`. Para volverlo obligatorio habría que cambiar de licencia (cláusula de atribución). Esa decisión es del titular y no se tomó aquí.
- **No cubre:** recursos de Microsoft o de terceros, marcas, fuentes, música, skins, juegos ni capturas históricas.
- **Confirmada:** el titular eligió MIT el 2026-12-17 («código abierto, de libre uso y redistribución, siempre que se haga referencia al creador»). Se registró en `docs/oss-approval.json` (`maintainer_license_confirmed`).

## Cambios realizados

Créditos visibles y discretos:

- `web/public/project.html`, `project.css`: pie con «Hecho por / Made by Sergio Obolevich · sergio.obolevich.dev» (11 px, bilingüe).
- `web/src/app.ts`, `desktop/mac/src/app.ts`: línea de crédito en *Acerca de* de Messenger. Android la hereda de `web/src/app.ts` mediante `android/tools/mobile.py`.
- `desktop/mac/app/main.cjs`: panel nativo *Acerca de* (`app.setAboutPanelOptions`) con autor, créditos y sitio.

Créditos no visibles (etiquetas y comentarios):

- `<meta name="author">` y comentario de cabecera en `web/index.html`. `<meta name="author">`, `<link rel="author">` y comentario en `web/public/project.html`, `desktop/mac/app/ui/index.html` y `desktop/mac/app/ui/chat.html`.
- Comentarios en `android/AndroidManifest.xml`, `android/src/dev/obolevich/messenger/{MessengerActivity,Deployment,DocumentPicker}.java`, `desktop/mac/app/main.cjs` y `web/public/project.js`.
- Campo `author` en `web/package.json`, `desktop/mac/package.json`, `desktop/mac/app/package.json` y `desktop/server/package.json`.
- `LICENSE`: línea de copyright.

Easter egg discreto:

- `shared/firma.ts` (nuevo; se sincroniza a `web/src/firma.ts` y `desktop/mac/src/firma.ts` con `tools/sync-locales.mjs`). Al escribir «sergio» fuera de un campo de texto aparece durante 4,2 s un globo «Hecho por Sergio Obolevich · sergio.obolevich.dev» (`role=status`, `pointer-events:none`, sin foco). No bloquea nada.
- `web/public/project.js`: el mismo gesto en la página de presentación.
- `shared/i18n.ts` (+ copias sincronizadas, `desktop/mac/app/ui/ui-en.json` regenerado): «Hecho por Sergio Obolevich» → «Made by Sergio Obolevich».
- `web/scripts/build.mjs`: agrega el módulo `firma` a la compilación y al HTML independiente.
- `web/tests/firma.test.mjs` (nuevo).

Documentación y publicación:

- `README.md` (reescrito con capturas e instrucciones verificadas), `NOTICE.md` (nuevo), `docs/BUILDS.md` (nuevo), `docs/PREPARATION-REPORT.md` (este archivo).
- `docs/screenshots/landing-en.png`, `landing-es.png`, `landing-mobile-es.png` y `SOURCES.json` (nuevos).
- `tools/oss-export.py`: admite solo las capturas listadas, por ruta y SHA-256. Cualquier otra imagen sigue bloqueada.
- `THIRD_PARTY_NOTICES.md` (se conservan todas las filas y se agregan las capturas y el crédito del autor), `CHANGELOG.md`, `CONTRIBUTING.md`, `IMPORT_STATUS.md`, `docs/OPEN_SOURCE.md`, `tools/sync-locales.mjs`.

Sin cambios: `docs/oss-approval.json`, `docs/asset-review.json`, `docs/third-party/Webamp-LICENSE.txt` y `shared/release.json` (origen de ejemplo).

## Imágenes

Solo se incluyen capturas generadas a partir de la página de presentación del propio proyecto. Esa página es HTML/CSS/JS original, sin imágenes, íconos ni medios de terceros. Se capturaron con Chrome headless (ya instalado) en 127.0.0.1. El escritorio XP, Messenger y los juegos no se capturaron: sin los recursos excluidos se ven como una pantalla azul vacía, y con ellos mostrarían material sin derechos acreditados. Las palabras «Windows XP», «MSN» y «Messenger» aparecen como texto descriptivo, sujeto a la revisión de marcas pendiente.

## Pruebas ejecutadas (Node 26.13.0, Python 3.9.6, Chrome 158, macOS arm64)

| Prueba | Resultado |
| --- | --- |
| 14 archivos de pruebas web que no dependen de recursos, incluido `firma.test.mjs` | 89/89 OK |
| Todas las pruebas web, antes y después, archivo por archivo | Mismos resultados: 10 archivos fallan con `ENOENT` por recursos excluidos, tanto en el original como ahora. Sin regresiones. `firma.test.mjs`: 3/3 |
| `node --test tools/release-manifest.test.mjs` | 2/2 OK |
| `python3 tools/oss-export.py verify-source` | OK (340 archivos). Rechaza un PNG no listado y una captura alterada (probado) |
| `python3 tools/oss-export.py export` (a una carpeta temporal) | OK. Incluye capturas y `firma.ts`, excluye recursos restringidos |
| `python3 tools/oss-export.py gate` | **BLOQUEADO** (esperado: 5 aprobaciones pendientes) |
| `python3 tools/asset-review.py check` | Falla: «Asset inventory differs», porque esta copia no tiene los recursos. Ya ocurría antes de los cambios |
| `python3 tools/check-release.py` | No ejecutable: requiere `web/dist` completo y la compilación Android |
| HTML independiente simulado (48 módulos concatenados como en `build.mjs`) | `node --check` OK, sin colisiones de nombres |
| `android/tools/mobile.py` con carpeta web simulada | OK: 23 módulos, `node --check` OK, crédito presente |
| `android/tests/test_i18n_sources.py` | 2/2 OK. `test_repack.py` no ejecutable (falta el módulo `cryptography`) |
| Navegador real (Chrome headless + DevTools Protocol) | Pie en ES/EN correcto. Easter egg en la página de presentación y en el módulo compartido en ES («Hecho por…») y EN («Made by…»). No se activa al escribir en un `<input>`, se cierra solo y no arroja excepciones JS |
| Comandos de la sección 2 del README, tal como están escritos | OK en una copia limpia |
| Búsqueda de correos o claves privadas en el árbol | Sin coincidencias |

No se ejecutó: `tsc --noEmit` (TypeScript no instalado), las pruebas de Electron, `tools/test-*.py` (Playwright no instalado), el escritorio XP completo, la app Electron ni las pruebas en dispositivos reales.

## Bloqueos para publicar (no resueltos)

1. ~~Faltan 25 archivos del import~~: **resuelto el 2026-12-16**. Ver la sección «Actualización 2026-12-16».
2. Aprobaciones pendientes en `docs/oss-approval.json`: licencia confirmada por el titular, procedencia del código, avisos de dependencias, contenido incrustado y secretos, y marcas.
3. Recursos: todos `review_required` en `docs/asset-review.json`. Hacen falta sustitutos propios o permisos documentados por hash.
4. Apps nativas: no hay instaladores distribuibles. Hay un `.app`, un APK y un `.exe` de prueba local que no son distribuibles (recursos sin derechos acreditados, sin firmas del titular). Hay además un DMG. El APK solo se probó en un emulador y el `.exe` no se ejecutó en Windows. El titular decidió no firmar las apps por ahora (ver `docs/BUILDS.md`).
5. Revisar el historial Git del repositorio que se abra. Los flujos de `.github/workflows` no se ejecutaron nunca en GitHub.
6. Revisar el complemento `desktop/extension/`, que modifica WhatsApp Web (marcas y términos de uso de terceros), antes de publicarlo.

## Actualización 2026-12-16: import completo

- **Origen:** `~/Downloads/Modern-Times-MSN-OSS-Private-Workspace.zip`, con 1097 entradas. Es el workspace privado completo e incluye recursos. Se leyó sin extraerlo entero y no se ejecutó código del ZIP.
- **Cómo se identificaron los 25:** se aplicaron las reglas de exclusión de `tools/oss-export.py` a la lista del ZIP. El resultado fue exactamente 353 candidatos, que coinciden con «328 de 353». Los 328 ya importados son idénticos byte a byte (tras el reemplazo de host que hace la exportación). El ZIP no tiene entradas absolutas, con `..` ni enlaces simbólicos.
- **Incorporación:** se extrajeron solo esos 25 archivos de código a una carpeta temporal. Se buscaron secretos y solo aparecieron hashes y un token fijo de prueba. Se copiaron sin cambios y sin sobrescribir nada. No se copió ningún recurso restringido. La lista está en `IMPORT_STATUS.md`.
- **Pruebas:**
  - `verify-source`: OK (365 archivos = 353 + 12 agregados en esta preparación).
  - `desktop/mac/tests/*.test.cjs`: 47 pruebas, igual que en `docs/OSS-VERIFICATION.json`. Pasan 38. Fallan 9 por causas ajenas al código: `historical75` necesita el JS compilado con `tsc` (no instalado), y `protocol` y `toasts` piden `/assets/extra/*.png`, que está excluido.
  - Los nuevos `transport` (16/16) y `windowing` (5/5) pasan.
  - `desktop/pack/**`: OK en `py_compile`, `node --check` y `bash -n`.
  - `desktop/qa-node` no se ejecutó porque requiere `jsdom` (no instalado).
- **Sigue bloqueado:** el empaquetado. `desktop/pack` está hecho para Linux x86-64 y descarga Electron y otras herramientas (`tools.json`). Ver `docs/BUILDS.md`.

## Actualización 2026-12-16: `.app` de macOS (con autorización para instalar)

- **Instalado, solo en una carpeta de trabajo fuera del repositorio:** dependencias de `desktop/mac` y `web` con `npm ci --ignore-scripts` (TypeScript 5.8.3, Electron 45.7.0; `npm` informó 0 vulnerabilidades) y el runtime `electron-v45.7.0-darwin-arm64.zip` desde la URL de `desktop/pack/tools.json`, con SHA-256 verificado contra el fijado.
- **Recursos:** restaurados con `tools/oss-export.py restore` (679 archivos verificados por hash) desde el workspace privado, **solo en la carpeta de trabajo**. No entraron al repositorio. Por eso el `.app` **no es distribuible**.
- **Armado:** `desktop/pack/bundle.py` (el ensamblador del proyecto) y firma ad hoc con `codesign` de macOS en lugar de `rcodesign`.
- **Resultado:** `Messenger Retro.app`, `dev.obolevich.retro.messenger` 0.1.8, arm64, macOS 13 o posterior, 267 MB.
- **Verificación:**
  - `codesign --verify --deep --strict`: válido.
  - `desktop/pack/verify.py`: 14 firmas Mach-O, 9 sellos de recursos, 574 entradas y ZIP íntegro.
  - La app arrancó y siguió corriendo 10 s, con la ventana «MSN Messenger» y sin errores en el log.
  - Créditos presentes en `app.js`, `firma.js`, `main.cjs` e `index.html` del paquete.
  - Gatekeeper (`spctl`): **rechazada**, como corresponde a una firma ad hoc sin Developer ID ni notarización.
- **Pruebas con dependencias instaladas:**
  - `tsc` limpio en web y escritorio.
  - Web `npm test`: 139/139, tras corregir una regresión mía: el `<link rel="author">` en `web/index.html` rompía la prueba del HTML autónomo y se quitó.
  - Escritorio `node --test`: 47/47.
  - `check-release.py`: OK.
  - Electron UI en macOS: 6 pasan (`find`, `handwriting`, `media-session`, `portrait`, `roster-view`, `shared`). 5 fallan (`editions`, `pending`, `presence`, `sounds`, `windows`) **igual que con el código original sin cambios**: están pensadas para Linux. `gestures` (voz, solo Linux) excede el tiempo y `win-controls` es para Windows.
- **Sigue sin hacer:** firma Developer ID y notarización (postergadas por decisión del titular), y pruebas de las Playwright/jsdom (`tools/test-*.py`, `desktop/qa-node`).

## Actualización 2026-12-17: APK de Android

- **Herramientas descargadas a la carpeta de trabajo, sin instalarse en el sistema:** JDK Temurin 21.0.13.1+2 aarch64, `build-tools_r35.0.1_macosx.zip`, `android.jar` API 35, `core-lambda-stubs.jar` y `r8-8.9.35.jar`. Todas tienen checksum verificado: los SHA-256 de los tres jar coinciden con los fijados en `android/tools/prepare-linux.sh`.
- **Armado:** `android/build.sh` del proyecto, sin cambios, sobre `web/dist` compilado con los recursos restaurados en la carpeta de trabajo. La clave de desarrollo se generó en esa carpeta (`MSN_SIGN_DIR`), no en el `$HOME` ni en el repositorio.
- **Resultado:** `Messenger-Retro-0.1.4-Android.apk`, `dev.obolevich.messenger`, `versionCode` 104, SDK mínimo 26 y objetivo 35, 5,0 MB y 358 entradas. SHA-256 `10f8f321f49598077f4f72ee8092f9e4ca88e18502d9bb69798aa5fd339017e7`. Ese valor identifica solo esta compilación local: no es un artefacto publicado.
- **Verificación:**
  - `apksigner verify`: firmas v2 y v3 válidas, un firmante con la clave de desarrollo nueva y distinta de la beta.
  - `zipalign -c -P 16 4`, `unzip -t` y `tools/check-release.py`: OK.
  - Créditos presentes en `assets/js/app.js`, `firma.js` e `index.html`.
- **No verificado:** uso en un teléfono real (permisos, teclado, llamadas, notificaciones). En un emulador solo se verificaron la instalación, el arranque y el crédito (ver más abajo). No es distribuible: tiene recursos sin derechos acreditados y no lleva la firma del titular.

## Actualización 2026-12-17: emulador Android y `.exe` de Windows

- **Instalado con Homebrew (en el sistema, se puede quitar con `brew uninstall makensis sevenzip python@3.13`):** `makensis` 3.13, `sevenzip` 26.06 y `python@3.13` (el empaquetador de Windows necesita Python 3.12 o posterior).
- **Descargado a la carpeta de trabajo:** el SDK de Android (`cmdline-tools` con SHA-1 verificado, más `emulator`, `platform-tools` y la imagen `android-35;google_apis;arm64-v8a`, 5,2 GB). Para eso se aceptaron las licencias del SDK de Android con `sdkmanager --licenses`.
- **Emulador:** el APK se instaló y arrancó en Android 15, mostró la pantalla de inicio de sesión y el crédito en *Acerca de*, y el log no registró cierres. Hallazgo previo: el título y un párrafo de *Acerca de* quedan en español con el teléfono en inglés (ver `docs/BUILDS.md`). No es una regresión: el original se comporta igual.
- **Windows:** se agregó `desktop/pack/windows/build-on-macos.py`, que permite usar `build.py` sin cambios en macOS. Generó `Messenger-Retro-0.1.8-Windows-x64.exe` (SHA-256 `8dac04d280a2b37e4892cbb6cec1d1f9d4308204944091f46e193def1ca418fc`) y el `.zip` (`0f60b10c628fec6fc153f1f37ef6f03f6bdc4ff36550f3fd9f9f496e07182882`), con 401 archivos verificados. Una segunda ejecución desde cero dio los mismos bytes. **No se ejecutó en Windows**, no tiene firma Authenticode y no es distribuible.

## Actualización 2026-12-17: DMG, licencia y recursos de Microsoft

- **DMG:** se agregó `desktop/pack/build-on-macos.py`, el equivalente para macOS de `build.py`. Generó `Messenger-Retro-0.1.8-macOS-arm64.dmg` (SHA-256 `b2d7295e5dd4511ac2c52acf8eba2c0a5a1f041d77e61fd19c702f56b057633f`), que pasó `hdiutil verify`, la verificación montada, `codesign --verify` y `verify.py`. No es distribuible.
- **Decisiones del titular (2026-12-17):**
  - Licencia MIT para el código propio, con crédito al creador. Se registró en `docs/oss-approval.json`. Ahora `gate` muestra 4 aprobaciones pendientes en lugar de 5.
  - Por ahora no se firman las apps.
- **Recursos de Microsoft:** investigación con fuentes oficiales en `docs/LEGAL-MICROSOFT.md`. Conclusión: atribuirlos a Microsoft es necesario pero no da permiso para redistribuirlos. El repositorio sigue sin incluirlos. Para publicar las apps hay que reemplazarlos o pedir permiso escrito. Se agregó la nota de marcas y autoría en `NOTICE.md`, `THIRD_PARTY_NOTICES.md` y `README.md`. `trademark_reviewed` sigue en `false`: requiere revisión del titular, idealmente con asesoramiento legal.

## Actualización 2026-12-17: publicación con recursos

- **Decisión del titular:** publicar en `sergioobolevich/messenger-retro` con los 679 archivos inventariados y apps sin firma. Los recursos de Microsoft se publican sin permiso, como homenaje, y se retirarán si lo piden. Queda registrada en `docs/oss-approval.json` → `publication_decision`. Las revisiones siguen en `false`: es una decisión del titular, no una aprobación.
- **Corrección propia:** había dicho que `sierras.mp3` no tenía origen conocido. En realidad es una composición del proyecto, generada por `web/scripts/musica.py` (las etiquetas ID3 coinciden), así que se mantuvo y se acreditó al proyecto.
- **Revisión de secretos antes de publicar:** búsqueda de claves privadas, tokens (AWS, GitHub, Slack, Google, OpenAI), contraseñas, correos, rutas personales y metadatos EXIF/GPS. Solo apareció un valor de prueba, correos `@example.test` y los EXIF originales de los fondos de MSN, sin GPS. El dominio privado anterior se reemplazó por su SHA-256 en `tools/oss-export.py`.
- **Pruebas en el árbol publicado:**
  - `verify-source`: 679 recursos verificados por hash.
  - Web `npm test`: 139/139.
  - Escritorio: 47/47.
  - `check-release.py` y `release-manifest`: OK.
  - Apps rearmadas con el aviso nuevo: DMG/ZIP, `.exe`/ZIP y APK, todas con sus verificaciones internas.
- **Capturas:** 9 capturas reales en `docs/screenshots/` con hash en `SOURCES.json`.


## Actualización 2026-12-17: apps conectadas a la demo y README para usuarios

- Las apps del Release (macOS, Windows y Android) se recompilaron con el origen de la demo online. La configuración se hizo en una copia aparte. El repositorio conserva `retro.example.com`, como exige la CI. Los hashes y las pruebas están en `docs/BUILDS.md`.
- **Prueba real:** la app de macOS, el APK en el emulador de Android 15 y la demo web en Chrome se vieron conectados en la misma sala. Cada app intercambió mensajes con la web en los dos sentidos, con el aviso de cifrado de extremo a extremo.
- **No probado:** llamadas, video y archivos entre apps, la versión de Windows en Windows y el APK en un teléfono real.
- README reescrito para el público general, con capturas nuevas: versiones de Messenger, Fotolog, MercadoLibre, Google, Winamp, Windows Media Player, Paint, la conexión telefónica y el chat real Mac↔web. Todas quedaron registradas con su hash en `docs/screenshots/SOURCES.json`, y `verify-source --tracked` pasa con 1060 archivos.
- El README describe XMPP (RFC 6120/6121 y BOSH, XEP-0124/0206) como protocolo abierto. **XMPP no es cifrado por sí mismo:** el cifrado lo dan HTTPS, el cifrado de extremo a extremo propio del proyecto (ECDH P-256 y AES-256-GCM, sin auditoría independiente) y WebRTC (DTLS-SRTP). El README lo explica así.
