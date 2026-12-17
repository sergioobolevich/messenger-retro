# Messenger Retro — auditoría histórica inicial

Fecha: 11 de diciembre de 2026
Base examinada: código fuente de Messenger Retro desktop 0.1.5 (macOS/Windows), recuperado de la Biblioteca del proyecto. **Esto es una auditoría, no un parche desplegado.**

## Objetivo

Priorizar la fidelidad visual, acústica y de interacción, dejando la migración de XMPP, el inicio por teléfono y el escalado para una fase posterior. El comportamiento original se reproduce sobre el transporte seguro actual; no se recuperarán mecanismos inseguros de 2005.

## Hallazgos comprobados en el código

1. **27 perfiles ≠ 27 skins independientes.** `mac/src/editions.ts` declara 17 diseños base y 10 variantes mediante `variant()`. Las variantes heredan colores, disposición y funcionalidades del diseño principal. No es correcto describirlas como reconstrucciones independientes pixel-perfect.
2. **MSN 7.5 ya es el valor predeterminado.** `mac/src/app.ts` carga `edition` con fallback a `msn75`.
3. **Las ventanas separadas ya están implementadas**, excepto en las ediciones Live 2011/2012 que usan pestañas. Hay pruebas Electron para ambas modalidades.
4. **La barra de conversación 7.5 existente coincide a grandes rasgos** con una captura de 2005: Invitar, Enviar archivos, Vídeo, Voz, Actividades y Juegos, a diferencia de variantes anteriores.
5. **La edición 7.5 activa** guiños, zumbidos, fondos, clip de voz y escritura a mano. La disponibilidad se decide en `messengerAction()` y por `edition.handwriting`.
6. **El menú Herramientas no coincide exactamente** con la lista documentada del cliente original, que incluye Mis emoticonos, Mis fondos, Cambiar imagen para mostrar, Mis guiños y Configuración de audio y vídeo; actualmente tiene comandos adicionales y de simulación.
7. **Las pruebas existentes validan flujo e interfaz**, pero no un error máximo en píxeles contra una referencia del ejecutable original en Windows XP. Las capturas de la suite se tomaron en Electron sobre Linux.

## Matriz de aceptación MSN 7.5

| Criterio | Estado de auditoría | Validación necesaria |
|---|---|---|
| Ventana contactos: tamaño, degradado, iconos, grupos | Parcial | Comparación visual a 96 DPI, escala 100 % |
| Chat: barra, panel de historial, compositor y retratos | Parcial | Captura con mismo idioma y contenido |
| Menús nativos y contextuales | Diferencias verificadas | Inventario opción por opción |
| Sonidos mensaje, conexión y zumbido | Recursos presentes | Comparación de reproducción y duración |
| Avisos emergentes y parpadeo minimizado | Implementado | Prueba en Windows XP de referencia |
| Guiños, fondos dinámicos y escritura manuscrita | Implementado | Comparación animación cuadro a cuadro |
| Zumbidos: vibración, foco y frecuencia | Implementado | Prueba con dos sesiones y ventana minimizada |
| Conversación grupal y archivos | Implementado en transporte actual | Prueba de regresión multiusuario, cifrado y seguridad |

## Orden de refinamiento

1. **MSN 7.5 (2005)**: referencia principal. Repetir capturas del ejecutable a 96 DPI, escala 100 %; fijar tamaños, márgenes, iconos y comportamiento de todos los menús y controles.
2. **MSN 7.0, 6.2, 6.0 y 4.6**: separar diferencias verdaderamente históricas de opciones heredadas.
3. **Windows Live Messenger 8.5 y 2009**: cabeceras, colores, estados, favoritos, escenas y anuncios.
4. **Live 2011/2012 y Windows Messenger**: ventanas/pestañas y funciones retiradas, sin atribuirlas a MSN 7.5.
5. **Resto de las revisiones**: solo declarar una apariencia propia cuando exista evidencia visual y una prueba de aceptación independiente; en caso contrario, mostrar explícitamente 'variante de la serie'.

## Pruebas de regresión obligatorias

- Abrir chat desde lista; minimizar; recibir mensaje; la ventana no roba foco; aviso y estado pendiente.
- Enviar zumbido en chat abierto y minimizado; verificar sonido, movimiento, cooldown y foco.
- Cambiar skin con dos chats abiertos; conservar borradores, dibujos, llamadas y selección.
- Cambiar entre ventana separada en MSN 7.5 y pestañas en Live 2011/2012.
- Enviar guiño, dibujo, foto y audio entre dos clientes; cerrar sesión y descartar datos temporales.
- Rechazar archivos no permitidos; aislar canales; comprobar que el servidor no recibe texto sin cifrar.

## Referencias históricas externas

- Neowin, captura del chat MSN Messenger 7.5 beta (2005): https://www.neowin.net/forum/topic/346590-msn-messenger-75-beta/
- Genbeta, «Un vistazo al nuevo MSN Messenger», 21 de julio de 2005: https://www.genbeta.com/a-fondo/un-vistazo-al-nuevo-msn-messenger
- WinFuture, cambios de MSN Messenger 7.5 beta: https://www.winfuture-forum.de/index.php?p=434166&showtopic=47209&st=0

Estas referencias permiten caracterizar el cliente, pero **no prueban fidelidad pixel-perfect** en todas las versiones. La comparación definitiva requiere capturas o ejecución controlada del binario original, respetando derechos de distribución de sus recursos.
