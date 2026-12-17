<!-- Messenger Retro (Modern Times MSN) · Hecho por Sergio Obolevich · https://sergio.obolevich.dev -->
# Messenger Retro · Modern Times MSN

Escritorio retro y mensajería bilingüe (ES/EN), inspirados en Windows XP, MSN Messenger y Windows Live Messenger. Es un proyecto independiente de aficionados, **sin afiliación con Microsoft**. El escritorio es una recreación web, no una máquina virtual de Windows.

**[English below](#english)** · **[▶ Demo online](https://messenger-retro-75.purple-earth-5470.chatgpt.site)** · **[Descargas / Downloads](https://github.com/sergioobolevich/messenger-retro/releases/latest)** · Hecho por **[Sergio Obolevich](https://sergio.obolevich.dev)** usando ChatGPT Astra 6.3

> **Marcas y recursos de Microsoft.** Microsoft, Windows, Windows XP, MSN, MSN Messenger, Windows Live, Internet Explorer y Windows Media Player son marcas del grupo de empresas Microsoft. El arte, los íconos, logos, fondos, animaciones, guiños, emoticones, sonidos y fuentes de Windows XP y MSN/Windows Live Messenger pertenecen a **Microsoft Corporation**. Se incluyen como homenaje histórico, sin permiso de Microsoft, y **no los cubre la licencia MIT**. Si Microsoft o cualquier otro titular pide retirarlos, se retirarán. Los demás recursos de terceros (música, fotos, skins, íconos de juegos) pertenecen a sus autores: ver [CREDITS.md](CREDITS.md).

![Escritorio XP con MSN Messenger y una conversación](docs/screenshots/conversation-es.png)

<p>
  <img src="docs/screenshots/messenger-es.png" alt="Lista de contactos de MSN Messenger en el escritorio XP" width="49%">
  <img src="docs/screenshots/start-menu-es.png" alt="Menú Inicio de Windows XP" width="49%">
</p>
<p>
  <img src="docs/screenshots/about-es.png" alt="Cuadro Acerca de con el aviso de marcas de Microsoft y el crédito del autor" width="49%">
  <img src="docs/screenshots/xp-desktop-es.png" alt="Escritorio XP con la pantalla de inicio de sesión de Messenger" width="49%">
</p>
<p>
  <img src="docs/screenshots/android-en.png" alt="App de Android en un emulador, pantalla de inicio de sesión en inglés" width="190">
  <img src="docs/screenshots/landing-es.png" alt="Página de presentación en español" width="560">
</p>

*Capturas reales del proyecto (Chrome headless y emulador de Android 15). Procedencia y hashes: [`docs/screenshots/SOURCES.json`](docs/screenshots/SOURCES.json).*

## Demo online

Probalo sin instalar nada: **<https://messenger-retro-75.purple-earth-5470.chatgpt.site>**. Es la versión publicada como artifact de ChatGPT. Puede ir por detrás del código de este repositorio y no incluye la página de presentación. También tiene el relay de chat de invitados (`/http-bind`): ahí sí podés chatear con otras personas que estén en la demo.

## Descargas

| Plataforma | Versión | Archivo |
| --- | --- | --- |
| Escritorio web portátil (un solo HTML) | 0.16.4 | `Escritorio-Retro-v0.16.html` |
| macOS (Apple Silicon, macOS 13+) | 0.1.8 | `Messenger-Retro-0.1.8-macOS-arm64.dmg` / `.zip` |
| Windows 10/11 x64 | 0.1.8 | `Messenger-Retro-0.1.8-Windows-x64.exe` (instalador) / `.zip` (portátil) |
| Android 8+ | 0.1.4 | `Messenger-Retro-0.1.4-Android.apk` |

Todo está en la [última versión publicada](https://github.com/sergioobolevich/messenger-retro/releases/latest), con sus SHA-256. **Son versiones de prueba sin firma de código.** Es una decisión del autor, que por ahora no las firma:

- **macOS:** Gatekeeper las bloquea la primera vez. Abrí el DMG, arrastrá la app a Aplicaciones y hacé clic derecho → *Abrir* (o *Configuración del Sistema → Privacidad y seguridad → Abrir igualmente*).
- **Windows:** SmartScreen puede advertir «editor desconocido». Usá *Más información → Ejecutar de todas formas*.
- **Android:** permití instalar apps de origen desconocido. La firma es de desarrollo, así que no actualiza otras compilaciones de la beta.

Probado: armado y verificación de los paquetes, app de macOS abierta en una Mac Apple Silicon y APK en un emulador de Android 15. **No probado:** el `.exe` en una PC con Windows y el APK en un teléfono real. Detalle en [docs/BUILDS.md](docs/BUILDS.md).

**Chat entre personas:** el escritorio, los juegos y los contactos de prueba de Messenger funcionan sin servidor. Para chatear con otras personas hace falta un servicio de invitados HTTPS propio: las apps publicadas apuntan al origen de ejemplo `https://retro.example.com`. Ver [docs/RELEASE.md](docs/RELEASE.md) y `python3 tools/configure-deployment.py --guest-origin https://tu-dominio`.

## Probarlo desde el código

Requisitos: Node.js 22.16 o posterior (verificado con 26.13) y Python 3.12 o posterior para las herramientas.

```bash
npm ci --prefix web --ignore-scripts
npm run build --prefix web        # genera web/dist y web/Escritorio-Retro-v0.16.html
npm test --prefix web             # 139 pruebas
cd web/dist && python3 -m http.server 8000 --bind 127.0.0.1
# abrí http://127.0.0.1:8000/ (escritorio) o /project.html (presentación)
```

Escritorio Electron: `npm ci --prefix desktop/mac --ignore-scripts && npm run build --prefix desktop/mac && npm test --prefix desktop/mac` (47 pruebas). Paquetes nativos:

- **macOS:** `python3 desktop/pack/build-on-macos.py`, o `desktop/pack/build.py` en Linux x86-64.
- **Windows:** `python3 desktop/pack/windows/build-on-macos.py` en macOS con `brew install makensis sevenzip`, o `desktop/pack/windows/build.py` en Linux.
- **Android:** `android/build.sh` con JDK 17/21 y las build-tools de Android.

Los pasos completos están en [docs/BUILDS.md](docs/BUILDS.md).

`python3 tools/oss-export.py verify-source` comprueba la higiene del repositorio. Acepta recursos solo si figuran en `docs/asset-review.json` con su SHA-256 exacto.

## Estructura

- `web/`: escritorio, juegos, Messenger web, Worker/relay BOSH y migraciones.
- `desktop/mac/`: cliente Electron compartido por macOS y Windows. `desktop/pack/`: empaquetadores. `desktop/server/`: servicio opcional de cuentas verificadas. `desktop/extension/`: complemento opcional de navegador.
- `android/`: shell nativo y adaptación WebView.
- `shared/`: idioma (`i18n.ts`), ediciones (`editions.ts`) y firma del autor (`firma.ts`), sincronizados con `node tools/sync-locales.mjs`.
- `tools/`, `docs/`, `.github/`: verificación, créditos (`tools/write-credits.py`), guías y CI.

## Licencia y créditos

**Hecho por [Sergio Obolevich](https://sergio.obolevich.dev) usando ChatGPT Astra 6.3.**

- **Código y documentación originales: [MIT](LICENSE).** Podés usar, copiar, modificar, redistribuir y vender, siempre que conserves el aviso de copyright (nombre y enlace del autor) y el texto de la licencia.
- **Crédito visible (pedido):** «Hecho por Sergio Obolevich · sergio.obolevich.dev» aparece en el pie de la presentación y en *Acerca de*. Te pedimos mantenerlo en las réplicas, aunque MIT no lo vuelve obligatorio dentro de la interfaz. Ver [NOTICE.md](NOTICE.md).
- **Recursos de Microsoft y de terceros:** no están cubiertos por MIT. Créditos completos en [CREDITS.md](CREDITS.md), avisos en [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) y contexto legal en [docs/LEGAL-MICROSOFT.md](docs/LEGAL-MICROSOFT.md).
- **Pedidos de retiro:** abrí un issue o escribí desde <https://sergio.obolevich.dev>.

Hay además un pequeño detalle escondido para quien escriba el nombre correcto.

Contribuir: [CONTRIBUTING.md](CONTRIBUTING.md) · Conducta: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) · Seguridad: [SECURITY.md](SECURITY.md) · Historial: [CHANGELOG.md](CHANGELOG.md).

---

## English

A bilingual (ES/EN) retro desktop and messenger inspired by Windows XP, MSN Messenger and Windows Live Messenger. Independent fan project, **not affiliated with Microsoft**. The desktop is a web recreation, not a Windows virtual machine. Made by **[Sergio Obolevich](https://sergio.obolevich.dev)** using ChatGPT Astra 6.3.

> **Microsoft trademarks and assets.** Microsoft, Windows, Windows XP, MSN, MSN Messenger, Windows Live, Internet Explorer and Windows Media Player are trademarks of the Microsoft group of companies. The Windows XP and MSN/Windows Live Messenger artwork, icons, logos, wallpapers, animations, winks, emoticons, sounds and fonts belong to **Microsoft Corporation**. They are included as a historical tribute, without Microsoft's permission, and are **not covered by the MIT license**. They will be removed if Microsoft or any other rights holder asks. Other third-party assets (music, photos, skins, game icons) belong to their authors: see [CREDITS.md](CREDITS.md).

- **Online demo:** <https://messenger-retro-75.purple-earth-5470.chatgpt.site> (the version published as a ChatGPT artifact; it may lag behind this repository and includes the guest chat relay).
- **Download:** the [latest release](https://github.com/sergioobolevich/messenger-retro/releases/latest) has the portable web desktop, a macOS DMG (Apple Silicon), a Windows installer and ZIP, and an Android APK, with SHA-256 checksums. These are **unsigned test builds** (the author's choice for now): macOS Gatekeeper and Windows SmartScreen will warn on first launch. Tested: package verification, the macOS app on Apple Silicon and the APK on an Android 15 emulator. Not tested: the Windows build on Windows and the APK on a real phone.
- **Chatting with other people** needs your own HTTPS guest service. The released apps point to the example origin `https://retro.example.com`; the desktop, games and Messenger test contacts work offline. See `docs/RELEASE.md`.
- **Build from source:** `npm ci --prefix web --ignore-scripts && npm run build --prefix web && npm test --prefix web`, then serve `web/dist`. Native packaging: see [docs/BUILDS.md](docs/BUILDS.md).
- **License:** original code and docs are [MIT](LICENSE): use, modify, redistribute and sell, keeping the copyright notice with the author's name and link. A discreet visible credit is shown in the footer and About boxes; forks are asked, not required, to keep it. Microsoft and other third-party assets are not covered. See [CREDITS.md](CREDITS.md), [NOTICE.md](NOTICE.md) and [docs/LEGAL-MICROSOFT.md](docs/LEGAL-MICROSOFT.md). Takedown requests: open an issue or get in touch via <https://sergio.obolevich.dev>.
