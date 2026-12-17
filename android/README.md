# Messenger Retro para Android · 0.1.0 beta

App independiente para Android 8.0 en adelante, con Android System WebView actualizado. Abre Messenger directamente. Necesita conexión a Internet para comunicarse con otras personas.

## Cómo probarlo

1. Instalá el APK firmado de esta edición. La distribución es directa, fuera de Google Play.
2. Usá **Visitante** para entrar en la sala pública. Podés cambiar el apodo antes de conectarte.
3. Para hablar con alguien en privado, elijan **Sesión compartida** y usen la misma clave exclusiva del grupo. También podés pegar el enlace de invitación en el campo de la contraseña. Cualquiera con ese enlace puede entrar. Evitá reutilizar claves de otras cuentas.
4. Abrí el [escritorio XP](https://retro.example.com/) en otra computadora y entrá en la misma sala. En el teléfono, tocá el contacto para abrir el chat. Usá **Contactos** o el botón Atrás para regresar.
5. Probá un mensaje y un zumbido en ambas direcciones. Verificá la identidad de tu contacto con la opción **Verificar cifrado** por un canal de confianza.

## Alcance

- Identificador `dev.obolevich.messenger`, SDK mínimo 26, objetivo 35. El cliente de Messenger va integrado en el APK. El escritorio de XP y sus juegos se abren en la web.
- Usa el servicio de la web en `/http-bind` mediante el subconjunto XMPP sobre BOSH del proyecto. En una sesión compartida, la clave o invitación decide con quién te encontrás.
- La app pide los permisos de cámara y micrófono cuando se usan. Los archivos y llamadas necesitan una conexión WebRTC entre dispositivos. Hay STUN y falta un servidor TURN, por lo que algunas redes pueden impedirlas. Guardá los adjuntos que quieras conservar antes de salir.
- Las notificaciones de Android dependen de los permisos y de que el proceso mantenga la conexión. Esta beta carece de notificaciones push con la app cerrada.
- Se comprobaron la compilación, la firma v2/v3, la integridad de los 358 recursos y la interfaz en navegador a 320, 360 y 390 píxeles de ancho. En un entorno local se verificaron la presencia de dos visitantes, el envío de un mensaje, el aviso de lectura pendiente y la recepción de un zumbido. Queda pendiente probar la instalación en Android, los permisos, el teclado, las llamadas, los archivos y las notificaciones del sistema en un dispositivo real.

## Compilación desde este ZIP

Usá Linux x86_64 con OpenJDK 17 o 21, Python 3, Node.js 22 o posterior, Bash, curl, OpenSSL, zip, unzip y coreutils. Extraé el ZIP en una carpeta vacía y colocá el APK original junto a este README. El ZIP incluye Java, recursos nativos, adaptaciones móviles y herramientas de compilación. El resto de la interfaz se recupera del APK validado por SHA-256 sin necesitar acceso al repositorio del sitio.

```bash
sha256sum -c SHA256SUMS
bash tools/prepare-linux.sh ./android-tools
export T="$PWD/android-tools"
python3 tools/restore.py
bash build.sh
```

El APK nuevo queda en `build/`. Para modificar la interfaz después de restaurarla, editá `build/assets/` y volvé a ejecutar `bash build.sh`. Si tenés el código del sitio, podés regenerar la interfaz directamente con `bash build.sh /ruta/al/proyecto/web`. Esta variante reemplaza `build/assets/` y aplica los archivos de `mobile/`. La edición de referencia del sitio es `9da7841c947eeafe8310ac9e17f3d606a7a0959e`.

La primera compilación genera una clave de desarrollo en `$HOME/.local/share/retro-android-dev` o en el directorio privado indicado por `MSN_SIGN_DIR`. Conservá esa carpeta fuera del proyecto y protegé su contenido. La clave privada de esta beta queda excluida del ZIP. Una compilación firmada con otra clave requiere desinstalar antes la beta del mismo identificador, lo que elimina los datos locales.

La huella SHA-256 del certificado de la beta es `2380b7528ad4e991ec55ea65467ee2238a5d6f4e1f07d7fb8764562b6f149d8b`. Podés comprobarla con `"$T/bin/apksigner" verify --print-certs Messenger-Retro-0.1.0-Android.apk`.



## Paquete beta 0.1.2 sobre el APK 0.1.1

La herramienta `tools/repack-v2.py` permite crear una beta a partir de un APK
v0.1.1 validado y de `build/assets/`. Actualiza el manifiesto a 0.1.2 y la
interfaz WebView, conservando las clases Java/Dex del APK base. Por eso los
cambios en `src/.../MessengerActivity.java` aún requieren compilar con Android
SDK antes de declararse disponibles en la app instalada. Para uso público
recomendamos ejecutar `apksigner verify --verbose` y probar en teléfono real.
El certificado de desarrollo se guarda fuera del proyecto.
