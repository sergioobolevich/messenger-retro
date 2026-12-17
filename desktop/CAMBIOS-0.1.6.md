# Messenger Retro 0.1.6 · Refinamiento histórico

Base: cliente compartido 0.1.5 para macOS y Windows. Esta entrega incluye **código fuente compilado y pruebas**, no instaladores nativos actualizados ni cambios en el sitio Windows XP público.

## Comportamiento ajustado

- **Herramientas → MSN 7.5**: restaurados el orden y las opciones documentadas en una guía de época: Siempre visible, Mis emoticonos, Mis fondos, Cambiar imagen para mostrar, Mis guiños, historial de alertas, MSN Direct, configuración de audio/vídeo, configuración de cámara, facturación y Opciones. Los servicios comerciales que ya no existen muestran información en lugar de conectarse a Microsoft.
- **Asistente de audio y vídeo**: pasos para altavoces, micrófono y cámara con permisos explícitos; al cambiar de paso o cerrar se liberan las pistas locales.
- **Simulaciones**: se separan de los comandos históricos y quedan en Ayuda; no se envían mensajes falsos a otros usuarios.
- **Doble clic en Voz/Vídeo**: en la barra de MSN 7.5 se ignora un segundo clic accidental dentro de 560 ms para el mismo chat y botón. En otra conversación o botón funciona sin bloqueo.
- **Agregar contacto**: en 7.0 y anteriores aparece debajo de la lista; en 7.5 y posteriores pasa arriba, junto a Buscar. Esta diferencia estaba documentada en agosto de 2005.

## Validaciones

- TypeScript compilado sin errores.
- 45/45 pruebas unitarias del cliente de escritorio aprobadas con Node.js 22 + TypeScript 5.8.3.
- 7/7 pruebas de extensión Chrome aprobadas.
- El servidor de cuentas requiere Node.js 24 para ejecutar su código TypeScript; las pruebas de integración requieren la dependencia `jsdom`, no instalada en el entorno de creación. **No se consideran aprobadas** en esta entrega.
- La validación visual real y los instaladores de Mac/Windows están pendientes. El navegador de pruebas no permitió acceder a archivos ni a servicios locales.

**Fuentes:** no se redistribuyen archivos tipográficos; se utiliza Tahoma del sistema o Arial como alternativa.

## Límite de fidelidad

Los 27 perfiles siguen siendo 17 diseños base y 10 variantes. Esta entrega corrige comportamientos concretos documentados, **no demuestra fidelidad píxel por píxel** contra el ejecutable original. Para ello se requieren capturas comparables en Windows XP a 96 DPI, junto con pruebas de sonido y animación cuadro a cuadro.

## Fuentes de referencia

- Kurt Shintaku (29/08/2005), novedades de MSN 7.5: https://kurtsh.com/2005/08/29/info-msn-messenger-7-5-whats-new-list/
- Genbeta (21/07/2005), MSN Messenger 7.5: https://www.genbeta.com/a-fondo/un-vistazo-al-nuevo-msn-messenger
- Manual de Hercules para MSN 7.5, captura del menú Herramientas: https://ts.hercules.com/faqs/eng/her_eng_00199.pdf
