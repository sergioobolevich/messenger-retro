# Modern Times MSN — español e inglés (copia editable, 12-12-2026)

## Estado de esta entrega

- **Windows XP web:** versión 0.16.4 del código y exportación HTML independiente.
- **Messenger para Windows/macOS:** código fuente 0.1.8 (no se generaron instaladores EXE/DMG de esta revisión).
- **Messenger para Android:** código fuente 0.1.4 y recursos de WebView sincronizados (no se generó APK 0.1.4).
- **Publicación:** NO desplegada al sitio público y NO publicada en GitHub. Son copias locales para continuar el desarrollo.

## Idiomas y experiencia

- Se detecta `navigator.languages` en la web y el idioma del sistema operativo en las aplicaciones nativas. Si no es español, la opción predeterminada es inglés.
- La preferencia manual (`msn-retro-v1:uiLanguage`) tiene prioridad. Un enlace web con `?lang=es` o `?lang=en` anula la selección solo durante la carga y sirve para probar el idioma.
- En el escritorio Windows XP, el usuario cambia con ES/EN en la pantalla de bienvenida o en la bandeja del reloj. En Messenger, Herramientas > Opciones > Idioma. En Android, el selector aparece en inicio de sesión y también se puede usar Opciones.
- La preferencia persiste entre sesiones y se sincroniza entre pestañas del mismo origen cuando hay almacenamiento disponible.
- No se traducen mensajes de chat, mensajes personales, nombres de contactos ni los datos redactados por el usuario.
- La barra ES/EN de Windows XP histórico se usaba para cambiar el **idioma de entrada/teclado**. La usamos como adaptación moderna para cambiar el idioma de la interfaz, sin modificar realmente el teclado.
- MSN clásico generalmente requería instalar la edición regional; el cambio en vivo desde Opciones es una mejora moderna de accesibilidad conservando la interfaz retro.

## Arquitectura

- `shared/i18n.ts`: catálogo único de 614 frases y motor DOM ES/EN con MutationObserver.
- `tools/sync-locales.mjs`: propaga el motor a `web/src/i18n.ts` y `desktop/mac/src/i18n.ts`.
- `tools/write-native-locale.py`: exporta el catálogo a `desktop/mac/app/ui/ui-en.json` para menús de Electron.
- `web/src/app.ts`, `web/src/bienvenida.ts`, `web/public/*`: selección ES/EN y persistencia en XP.
- `desktop/mac/src/app.ts`, `desktop/mac/app/main.cjs`: selección en Opciones, ventanas de conversación y menú nativo.
- `android/mobile/*`, `android/src/dev/obolevich/messenger/MessengerActivity.java`, `android/res/values[-en]`: UI táctil y mensajes de sistema por idioma.

El catálogo prioriza la navegación principal de XP y las funciones de Messenger. **Todavía pueden aparecer textos en español en aplicaciones o diálogos menos frecuentes.** Para corregirlos, agregar la frase exacta al diccionario y repetir la sincronización. No usar traductores automáticos sobre mensajes de usuario.

## Desarrollo y verificaciones

Requiere Node.js 22+ y TypeScript 5.8.3 según el proyecto.

```bash
node tools/sync-locales.mjs
python tools/write-native-locale.py
(cd web && npm run typecheck && npm test)
(cd desktop/mac && npm test)
python tools/test-i18n-dom.py
python android/tools/mobile.py web/dist
python -m unittest discover -s android/tests -p 'test_*.py'
```

Para una APK firmada, usar Android SDK (build tools + plataforma Android), JDK y `android/build.sh` con `T` configurado; **no** usar un APK de versiones anteriores etiquetándolo 0.1.4. Para EXE/DMG, usar el empaquetador de Electron en un entorno compatible y verificar firmas y arquitecturas.

Consultá el informe de esta revisión para los resultados exactos. No se ejecutaron pruebas E2E del sistema completo ni instalaciones en dispositivos físicos.

## Antes de publicar open source

Auditar licencias/derechos de íconos originales de Windows/MSN, imágenes, música, ROMs/juegos, skins y marcas de terceros. Una licencia libre del código fuente **no** otorga derecho a redistribuir recursos ajenos ni a usar marcas de Microsoft. Separar los recursos no redistribuibles de la versión pública antes de crear el repositorio. No subir contraseñas, firmas Android de desarrollo, llaves ni configuraciones privadas.
