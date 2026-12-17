# Messenger Retro · 0.1.6 (código fuente actualizado)

Esta entrega contiene el código actualizado de la versión 0.1.6 del cliente de escritorio. Revisá primero [CAMBIOS-0.1.6.md](CAMBIOS-0.1.6.md). **No incluye DMG ni EXE nuevos**: los instaladores 0.1.5 anteriores no contienen estas correcciones. La versión 0.1.6 corresponde al cliente de escritorio. La carpeta **extension** contiene el tema para Chrome, que mantiene su versión 0.1.0. La carpeta **mac** conserva su nombre original y contiene el cliente compartido por macOS para Apple Silicon y Windows x64. Son aplicaciones independientes. Cada una tiene su propia sesión y su propio almacenamiento. La app de escritorio no accede a WhatsApp.

## Instalar el tema en Chrome

Descomprimí el paquete y conservá la carpeta. En `chrome://extensions/` activá **Modo de desarrollador**, elegí **Cargar descomprimida** y seleccioná la carpeta que contiene `manifest.json`. Abrí o recargá [WhatsApp Web](https://web.whatsapp.com/). Desde el ícono de Messenger podés cambiar la versión, el tamaño de letra, el fondo, los marcos y los avisos, o abrir **Vista previa** sin iniciar sesión.

El único destino del tema es WhatsApp Web. Guarda tus preferencias en Chrome. El aviso opcional depende del contador de mensajes sin leer que WhatsApp muestre en el título de la pestaña. Los zumbidos de la extensión se oyen localmente. La interfaz del sitio puede cambiar. Si se desacomoda alguna zona, podés desactivar el tema desde el panel. Consultá [la guía completa](extension/LEEME.md).

## Instalar en tu Mac

Si ya tenés la versión anterior, guardá los archivos temporales que quieras conservar y cerrá la app con ⌘Q antes de reemplazarla.

En la distribución binaria anterior (0.1.5), abrí `Messenger-Retro-0.1.5-macOS-arm64.dmg` y arrastrá **Messenger Retro** a **Aplicaciones**. También podés descomprimir `Messenger-Retro-0.1.5-macOS-arm64.zip` y copiar la app. Se preparó para macOS 13 o posterior en Apple Silicon. La app tiene firma ad hoc, sin certificado Developer ID ni notarización de Apple. Gatekeeper podría bloquear la apertura. En ese caso podés ejecutar el proyecto desde el código fuente con Node.js 24. Mantené activas las protecciones de macOS.

## Instalar en Windows

En la distribución binaria anterior (0.1.5), ejecutá `Messenger-Retro-0.1.5-Windows-x64.exe` en Windows 10 u 11 x64. Se instala en tu cuenta de usuario y agrega un acceso directo en Inicio. El instalador incluye desinstalador. También podés descomprimir el archivo `Messenger-Retro-0.1.5-Windows-x64.zip` y ejecutar la versión portátil sin instalación. Los ejecutables de prueba aún no tienen firma Authenticode. Consultá [las instrucciones para Windows](pack/windows/README.md).

## Empezar una conversación

- **Visitante** te conecta a la sala de invitados del [escritorio XP](https://retro.example.com/). Cambiá el apodo sugerido antes de entrar. Los contactos de ejemplo se ocultan cuando hay otra persona visible.
- **Sesión compartida** acepta la clave del grupo o el enlace de invitación del sitio. Elegí una clave exclusiva para ese grupo. Desde **Archivo → Invitar amigos a la sesión** podés copiar un enlace. Quien lo reciba podrá entrar a la sesión compartida desde XP. El enlace también funciona si se pega en la app.
- **Probar sin conexión** abre la demostración local, sin entrar en una sala en línea.
- **Con mi celular** se habilita al configurar el servicio opcional. Las cuentas de ese servicio se encuentran en una sala distinta. El número no se usa como apodo.

Hacé doble clic en un contacto. Enter envía el mensaje y Mayús + Enter agrega una línea. En **Herramientas → Opciones → Apariencia** hay 27 ediciones, desde MSN Messenger Service 1.0 hasta Windows Live Messenger 2012. Los controles disponibles cambian con la edición. Para dibujar, enviar guiños, zumbidos y clips de voz, probá MSN Messenger 7.5.

MSN 7.5 abre cada conversación en una ventana independiente. Podés moverla, minimizarla y cerrarla por separado. Los menús de la ventana y de la barra de macOS corresponden a la ventana activa. Los avisos aparecen abajo a la derecha, en el monitor donde está el puntero. Al hacer clic en el aviso se abre la conversación. Para probarlo, minimizá un chat y elegí **Herramientas → Simular mensaje recibido** en la lista de contactos.

El botón de cierre de la lista de contactos la oculta y conserva la sesión. En Mac volvé a abrirla desde el Dock o la barra de menús. En Windows hacé doble clic en el ícono del área de notificaciones. El botón derecho muestra los estados, mensajes pendientes y opciones. Para terminar la sesión usá **Archivo → Cerrar sesión** o salí de la aplicación desde su menú. Guardá antes los adjuntos que quieras conservar. Las preferencias de apariencia quedan en el perfil de usuario de tu equipo.

## Cambios de la versión 0.1.5

- **Buscá en una conversación** con ⌘F en Mac o Ctrl+F en Windows. Si seleccionaste parte de tu borrador, la búsqueda arranca con ese fragmento. Probá escribir `sabado` para encontrar «sábado». Cada resultado muestra la hora y el autor. Usá las flechas y Enter, o hacé clic, para ir al mensaje sin perder lo que estabas escribiendo. Se busca solo en el texto disponible del chat abierto. La consulta no se guarda.
- **Encontrá contactos según la edición.** Con el foco en la lista de MSN y Windows Messenger, escribí una inicial para saltar de contacto en contacto. Desde Windows Live 8.0, al escribir se filtra la lista y al pasar el puntero sobre un contacto aparece su tarjeta. En la lista, ⌘F o Ctrl+F abre la búsqueda y Esc borra el filtro.
- **Elegí qué conversación leer.** En el menú del ícono de Messenger, **Leer mensajes pendientes** abre el único chat pendiente o permite elegir entre varios. Los demás siguen minimizados. Los mensajes tienen prioridad sobre los avisos de conexión. En una instalación nueva los nombres pendientes aparecen en negrita.
- **Personalizá los avisos.** En **Herramientas → Opciones → Sonidos y avisos** podés ocultar el texto del mensaje. De fábrica se muestra. Si lo ocultás, el aviso aún identifica al remitente. Podés quitar los avisos visuales y conservar el sonido de conexión.
- **Seguí la llamada.** La duración se cuenta desde que empieza a reproducirse el audio o video remoto. Podés silenciar el micrófono, pausar la cámara y consultar la duración al colgar. Si estás grabando un clip, cerrá la grabación antes de aceptar una llamada.
- **Volvé al chat.** Al volver a mostrar la ventana, el cliente reanuda la consulta de mensajes sin esperar a que termine la pausa de segundo plano.

### Qué se guarda en el equipo

Las conversaciones reales y los borradores quedan en memoria durante la sesión. Para guardar una copia de texto, elegí **Archivo → Guardar conversación**. Las copias que guardes en disco quedan bajo tu control.

**Guardar texto de prueba en este equipo** (`keepDemoText`) viene desactivado. Podés activarlo en **Herramientas → Opciones → Sonidos y avisos** para conservar el texto de los contactos de ejemplo. En sesiones compartidas y con celular se descarta al salir. Desactivar la opción evita nuevas escrituras. Para eliminar un historial de prueba que ya habías guardado, abrí ese chat y usá **Archivo → Borrar historial**.

**Archivos de esta sesión** está en el menú **Archivo**. Ahí podés guardar o quitar imágenes, dibujos y audios. Al cerrar sesión se descartan las copias temporales. Cada destinatario puede aceptar o rechazar la transferencia. La aplicación limita los archivos a 8 MB y los audios a dos minutos, verifica el formato y vuelve a codificar el contenido. Admite imágenes JPG, PNG y WebP, y audio MP3, WAV, Ogg, WebM con Opus o M4A con AAC. Los ejecutables quedan excluidos. Estos controles reducen el riesgo y no garantizan que todo archivo sea inocuo.

**Fondos recibidos.** Al aceptar una imagen como fondo se conserva una copia en memoria, incluso si quitás el adjunto de **Archivos de esta sesión**. Para eliminarla, entrá en **Herramientas → Crear fondos**, seleccioná la imagen, elegí **Quitar** y confirmá con **Aceptar**. Cerrar sesión también descarta los fondos personalizados.

### Capturas de la 0.1.5

[Buscar en Mac](capturas/ediciones15/find-mac.png) · [Buscar en Windows](capturas/ediciones15/find-win.png) · [MSN 7.5](capturas/ediciones15/msn75-chat.png) · [Windows Live 8.0](capturas/ediciones15/live80-lista.png)

La [galería completa](capturas/ediciones15/) incluye la lista y el chat de las 27 ediciones con el perfil visual de Windows, más dos capturas del buscador. Las imágenes se tomaron en Electron sobre Linux con datos de ejemplo.

## Cambios de la versión 0.1.4

- **Recuperá un chat cerrado** desde **Archivo → Volver a abrir la última conversación**, con **⌘ + Mayús + T** en Mac o **Ctrl + Mayús + T** en Windows. Durante la sesión, Messenger recuerda hasta 12 conversaciones individuales recientes con su texto, selección y dibujo pendiente. Al cerrar sesión se descartan los borradores.
- **Mensajes sin leer**. Si cerrás una ventana minimizada, el contacto sigue en la lista de pendientes. Hacé clic en su nombre para recuperar el mensaje. La oferta de una foto tampoco descarta el aviso de un mensaje nuevo.
- **Organizá tus contactos** desde **Contactos → Organizar contactos**, con el botón de la lista o con clic derecho en un espacio vacío. Elegí el orden por nombre, estado o grupo. En 7.5 podés mostrar miniaturas y mensajes personales, o filtrar para ver solo a quienes están conectados. La búsqueda reconoce nombres con y sin tilde. Las opciones disponibles dependen de la edición y se guardan en el equipo.
- **Elegí tu imagen para mostrar**. Hacé clic en tu retrato, elegí **Examinar** y abrí un JPG, PNG o WebP de hasta 8 MB. Ajustá el encuadre arrastrando la foto o con las flechas. Messenger genera una miniatura JPEG de 96 × 96 píxeles que se conserva en memoria durante la sesión.
- **Compartí tu foto si querés**. Cada foto nueva empieza como privada. Si activás **Mostrar mi foto a los contactos de esta sesión**, cada contacto podrá elegir **Ver foto** en una conversación individual. La miniatura se transfiere al confirmar, por una conexión directa que puede revelar tu IP. Desmarcá la opción para dejar de mostrarla o elegí **Quitar** para borrarla también de tu perfil. Los contactos pueden conservar copias que ya hayan guardado.
- **Mostrá la canción que escuchás** desde el menú de tu estado. Elegí **Mostrar lo que estoy escuchando** y escribí el artista y el título. Si activás la opción de compartir, tus contactos verán ese texto en lugar del mensaje personal. El permiso se restablece al cerrar sesión.

### Capturas de la 0.1.4

[Menú Organizar](capturas/lista-organizar.png) · [Lista con detalles](capturas/lista-detalles.png) · [Selector de imágenes](capturas/foto.png) · [Encuadre de la foto](capturas/recorte.png)

### Nuevas pruebas de escritorio

Desde la carpeta `mac`, con Electron instalado y el cliente compilado, ejecutá los recorridos por separado.

```sh
npx --no-install electron tests/roster-view.electron.cjs
npx --no-install electron tests/portrait.electron.cjs
npx --no-install electron tests/handwriting.electron.cjs
npx --no-install electron tests/windows.electron.cjs
npx --no-install electron tests/shared.electron.cjs
```

Los recorridos comprueban el orden y los filtros de contactos, la validación y el recorte de imágenes, la recuperación de borradores y la reapertura de mensajes pendientes. La prueba compartida abre dos clientes, los conecta al servicio XMPP del proyecto con una base SQLite en memoria y comprueba los mensajes, la aceptación y el retiro de una foto sintética. La transferencia predeterminada usa un canal local cifrado entre ventanas.

En un entorno de prueba que solo tenga la interfaz de red local de retorno, ejecutá también `npx --no-install electron tests/shared.electron.cjs --loopback-rtc`. Esta variante separa el almacenamiento de ambos clientes y transfiere la miniatura mediante un canal de datos WebRTC real por la interfaz local, sin STUN externo.

Las comprobaciones se realizaron en Electron sobre Linux con las interfaces de Mac y Windows. Quedan pendientes las pruebas en equipos físicos con ambos sistemas y la conexión entre redes distintas.

## Cambios de la versión 0.1.3

- **Conversaciones en pestañas**. En Live 2011 y 2012, Ctrl+Tab y Ctrl+Mayús+Tab recorren las pestañas. Ctrl o ⌘ con los números del 1 al 8 elige una pestaña, y con el 9 abre la última. Usá la cruz de cada pestaña para cerrarla. Si estás revisando un clip, terminá de escucharlo y elegí enviarlo o descartarlo antes de cambiar de chat. Al elegir 7.5 vuelven las ventanas individuales con sus borradores.
- **Escritura a mano**. De 7.0 a Live 2009 podés elegir entre 16 colores, tres grosores y tres gomas. Se admiten 20 pasos de deshacer y rehacer. El botón Enviar crea una imagen PNG. El dibujo pendiente y el texto se conservan al alternar entre ambos modos.
- **Sonidos**. En **Herramientas → Configurar sonidos** asigná uno de los tres tonos incluidos al mensaje, al aviso de conexión y al zumbido. Ajustá el volumen o silenciá el evento. La disponibilidad depende de la edición.
- **Presencia**. En **Herramientas → Opciones → Personal** podés activar el cambio automático a Ausente y elegir entre 1, 5, 10, 15, 30 y 60 minutos. Viene desactivado. Cuando está activo, el programa consulta localmente la inactividad del equipo y comunica únicamente los cambios de estado. Ocupado, Ausente manual y los demás estados que elijas tienen prioridad.
- **Lectura**. Si llega un mensaje mientras revisás el historial, la ventana conserva la posición. Usá el enlace en la barra inferior para ir al último mensaje. Las caras con guion como `:-)` y `;-)` conservan el texto que escribiste y respetan las direcciones web.

Las [capturas del cliente](capturas/) muestran las ventanas de prueba con datos locales.

## Versiones y controles

La primera vez se usa MSN Messenger 7.5. **Herramientas → Opciones → Apariencia** muestra una vista previa y guarda la edición en ese equipo. Podés aplicar el cambio antes de iniciar sesión o con varias conversaciones en curso.

| Familia | Perfiles disponibles |
| --- | --- |
| MSN Messenger Service | 1.0, 2.0, 2.1, 2.2, 3.0, 3.5 y 3.6 |
| MSN Messenger | 4.5, 4.6, 5.0, 6.0, 6.1, 6.2, 7.0 y 7.5 |
| Windows Messenger | 4.0, 4.5, 4.6, 4.7, 5.0 y 5.1 |
| Windows Live Messenger | 8.0, 8.1, 8.5, 2009, 2011 y 2012 |

Se recrean las generaciones de escritorio para Windows. Hay 17 diseños de base y 10 variantes por revisión, que comparten elementos y funciones de su familia. No se emulan cada compilación de mantenimiento, las betas ni los servicios retirados de Microsoft. El acceso, la conexión XMPP y los controles de privacidad actuales se conservan en todos los perfiles.

- En la serie 1.0 se usa texto simple. Cuando la edición lo admite, usá Ctrl o ⌘ con B, I o U para cambiar el formato, y con E para abrir emoticonos.
- En 7.5, mantené F2 para grabar hasta 15 segundos. Por defecto se muestra una vista previa. En **Herramientas → Opciones → Mensajes** podés activar el envío al soltar F2 para chats individuales durante la sesión actual. Esc cancela. Los grupos mantienen el paso de revisión.
- Los zumbidos sacuden la ventana activa cuando su estado, su ubicación y los ajustes de movimiento lo permiten. Los avisos de un chat minimizado permiten volver a la conversación sin abrir una segunda ventana.
- En Live 2009 y posteriores, la bandeja y la lista muestran cuatro estados. En 2011 y 2012 podés alternar Novedades y Compacta. Las conversaciones se agrupan en una sola ventana. En **Opciones → Apariencia** podés desactivar esa opción.
- En Windows, Ctrl+N permite elegir contacto, Ctrl+W cierra la conversación y Ctrl+coma abre las opciones. En Mac, el menú superior sigue la ventana activa.

Referencias de época y catálogos de versiones

- [Versiones de MSN Messenger](https://www.oldversion.com/windows/msn-messenger/) y [ramas de Messenger para XP](https://www.betaarchive.com/wiki/index.php/Microsoft_KB_Archive/330114).
- [MSN Messenger Service 3.5](https://news.microsoft.com/source/2000/11/15/msn-hotmail-now-in-korean-traditional-chinese-and-simplified-chinese-languages/) y [revisión 3.6](https://www.ntcompatible.com/story/msn-messenger-36/).
- [Funciones de MSN 7.5](https://kurtsh.com/2005/08/29/info-msn-messenger-7-5-whats-new-list/) y [lista de contactos de Windows Live](https://blogs.windows.com/windowsexperience/2009/08/12/customizing-your-windows-live-messenger-contact-list/).

## Acceso por celular

El servicio opcional requiere un servidor HTTPS y Twilio Verify. La [guía del servidor](server/README.md) documenta el despliegue, las cuotas y la configuración de las credenciales. No pongas claves de Twilio en la app. El operador debe confirmar los costos y probar el servicio antes de habilitarlo a terceros.

Cerrá Messenger y creá el archivo `~/Library/Application Support/Messenger Retro/servers.json` en macOS o `%APPDATA%\Messenger Retro\servers.json` en Windows con el origen de tu servidor. Usá tu dominio en lugar del ejemplo.

```json
{"phoneHost":"https://mensajero.example.org"}
```

También podés definir `RETRO_PHONE_SERVER` antes de arrancar el proceso. Al elegir **Con mi celular**, verificá el dominio que muestra la app antes de pedir un código. Usá el formato internacional, con +54 9 para móviles de Argentina. Cada sesión dura hasta una hora y un nuevo ingreso revoca el anterior. La app conserva el token solo en la memoria del proceso principal. Los mensajes SMS reales pueden generar cargos.

### Alcance del protocolo y privacidad

El cliente habla el subconjunto XMPP sobre BOSH del proyecto. No admite configurar un servidor XMPP arbitrario, federación, OMEMO ni una libreta de contactos sincronizada. Los participantes visibles de una misma sala pueden verse y escribirse. En el servidor pueden circular identificadores, destinatarios, datos de presencia y horarios. El contenido del chat entre clientes usa el cifrado del proyecto. Para reducir el riesgo de suplantación, compará el código de **Verificar cifrado** con tu contacto por otro medio de confianza. El apodo se puede repetir. El protocolo no cuenta con una auditoría de seguridad independiente.

Entre equipos, las llamadas y las transferencias de imágenes, dibujos y audio usan WebRTC. Pueden revelar tu IP al otro participante y requieren permisos de micrófono o cámara cuando corresponda. La conectividad directa depende de las dos redes. Se usa STUN y no se incluye un servidor TURN. Los contactos de prueba no son cuentas reales.

## Ejecutar desde el código

Usá Node.js 24 y npm en tu equipo. Desde la raíz del paquete ejecutá

```sh
cd mac
npm ci
npm start
```

Esto compila TypeScript y ejecuta el cliente en Electron 45.7.0. La primera ejecución requiere conexión para descargar dependencias. La carpeta `mac/app` ya incluye la compilación. Para reconstruir los paquetes desde Linux consultá [las instrucciones de empaquetado](pack/README.md). Para regenerar el ícono de macOS desde el gráfico de inicio usá `node scripts/icon.cjs` dentro de `mac` con ImageMagick instalado.

## Verificación

### 56 pruebas de Node.js

Desde la raíz del proyecto, con Node.js 24 y npm, ejecutá estos comandos en una terminal compatible con sh.

```sh
node --test check-addon/tests.mjs
(cd mac && npm ci && npm test)
(cd server && npm test)
(cd qa-node && npm ci && npm test)
```

La versión anterior informó 56 pruebas de Node.js. **Para el código 0.1.6**, en este entorno se ejecutaron 45 pruebas del cliente y 7 de la extensión, todas aprobadas. Las restantes requieren Node.js 24 y jsdom; todavía no se ejecutaron aquí. El recuento incluye 38 del cliente de escritorio, 8 del servicio de cuentas, 7 de la extensión y 3 de integración. Las de integración usan un DOM en memoria, SQLite temporal y proveedores simulados. Se ejecutan sin acceder a WhatsApp, al servidor público de XP ni a una cuenta de Twilio.

### Pruebas de Electron

Son recorridos adicionales y se cuentan por separado. Cerrá la app antes de probar. Si ya ejecutaste los comandos anteriores, desde la raíz entrá en `mac` y ejecutá cada prueba por separado en un entorno gráfico.

```sh
cd mac
npx --no-install electron tests/find.electron.cjs
npx --no-install electron tests/pending.electron.cjs
npx --no-install electron tests/editions.electron.cjs
npx --no-install electron tests/windows.electron.cjs
npx --no-install electron tests/toasts.test.cjs
npx --no-install electron tests/media-session.electron.cjs
```

Los recorridos comprueban la búsqueda, la lectura selectiva de pendientes, el teclado en las 27 ediciones, las ventanas independientes y los avisos. Para desplegar los menús durante la prueba de ventanas, definí `RETRO_QA_NATIVE=1`. Los recorridos `find` y `editions` permiten definir `RETRO_QA_IMAGES` con la carpeta de destino de las capturas.

La prueba `media-session` usa tres clientes locales, un servidor XMPP de prueba con SQLite en memoria y fuentes sintéticas de voz y video. Comprueba la entrega de mensajes, llamadas, audio y dibujos, y que el grupo pueda seguir conversando al salir quien lo creó. Por defecto usa un canal local cifrado. Solo en un entorno aislado con la interfaz de retorno como única red disponible, ejecutá además `npx --no-install electron tests/media-session.electron.cjs --loopback-rtc` para probar WebRTC entre clientes separados en el mismo equipo, sin STUN externo.

Las pruebas de interfaz se ejecutaron en Electron 45.7.0 sobre Linux con los perfiles de macOS y Windows. En Linux, para elegir el perfil de Windows, agregá `--retro-win-ui` al comando de interfaz. Por ejemplo, `npx --no-install electron tests/pending.electron.cjs --retro-win-ui`. La bandeja del sistema se simuló en el entorno de prueba. Queda pendiente verificar la instalación, la firma, los menús, la bandeja, las notificaciones y los permisos en equipos reales de ambos sistemas.

Para una comprobación manual en macOS y Windows, abrí dos chats e intentá moverlos y minimizarlos por separado. En el primero probá **Editar → Cambiar la fuente** y en el segundo **Acciones → Enviar un guiño**. Minimizá los chats, probá la simulación con la lista de contactos y hacé clic en el aviso. Debe restaurarse únicamente el chat del remitente. Para probar un aviso de inicio de sesión, usá **Herramientas → Simular conexión de un contacto** si hay contactos de prueba sin conexión.

Para la prueba visual opcional ejecutá `node check-mac/scripts/serve.mjs` y abrí [tres clientes locales](http://127.0.0.1:4173/check-mac/index.html) o [la demostración del tema](http://127.0.0.1:4173/extension/preview.html). El servidor escucha únicamente en el equipo local. Detenelo con Ctrl + C.

Desde `mac`, en Windows usá `npx --no-install electron tests/win-controls.electron.cjs` para comprobar botones, menús y atajos. En Linux, agregá `--retro-win-ui` para ese recorrido. El recorrido de voz en `tests/gestures.electron.cjs` se limita a Linux y usa un micrófono sintético. También podés ejecutar desde `mac` los recorridos `npx electron tests/handwriting.electron.cjs`, `npx electron tests/sounds.electron.cjs` y `npx electron tests/presence.electron.cjs`. Este último sustituye la medición de inactividad por un reloj de prueba.

### Generar las dos distribuciones desde la misma compilación en Linux

Volvé a la raíz del proyecto y ejecutá los siguientes comandos.

```sh
(cd mac && npm ci --ignore-scripts && npm run build)
python3 -B pack/build.py
python3 -B pack/windows/build.py --out pack/output
python3 -B pack/parity.py pack/output
```

Los scripts validan el contenido del DMG y del instalador de Windows. La última prueba contrasta por SHA-256 cada archivo del cliente de ambas plataformas con la compilación de `mac/app`.

Antes de distribuir, faltan pruebas en macOS y Windows físicos, la validación visual con la versión actual de WhatsApp Web, la conexión de la app a la instancia pública, las llamadas y adjuntos entre dos equipos reales y el envío de SMS con un proveedor activo.

Proyecto independiente sin afiliación oficial con Microsoft, Meta o WhatsApp. Los recursos visuales y sonoros proceden del proyecto anterior. Se incluyen sus referencias en `mac/*-sources.json` y `extension/credits.json`. Revisá los derechos y las licencias antes de redistribuirlos.

**Fuentes:** este paquete no redistribuye archivos de fuentes. Usa Tahoma cuando está instalada en el sistema y Arial como alternativa; en macOS esto puede alterar ligeramente el espaciado respecto de Windows XP.
