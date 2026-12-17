# Recursos y marcas de Microsoft: investigación / Microsoft assets and trademarks

Investigación hecha el 2026-12-17 sobre las páginas oficiales de Microsoft. **No es asesoramiento legal.** Antes de publicar recursos o nombres de Microsoft, conviene consultar con un abogado de propiedad intelectual o pedir permiso por escrito a Microsoft.

## Decisión del titular (2026-12-17)

Con esta investigación a la vista, el titular, Sergio Obolevich, decidió **publicar el proyecto con los recursos inventariados**, como hacen otras recreaciones de aficionados. Asume el riesgo y se compromete a **retirar cualquier recurso si Microsoft u otro titular lo pide**. Las apps se publican sin firma de código por ahora. Esta decisión **no** es un permiso de Microsoft ni una revisión legal: `docs/oss-approval.json` mantiene `trademark_reviewed` y las demás revisiones en `false` y registra la decisión aparte (`publication_decision`).

Al publicar se tomaron estas medidas:
- aviso de marcas y propiedad de Microsoft en el README, `NOTICE.md`, `THIRD_PARTY_NOTICES.md`, `CREDITS.md`, el pie de la presentación y el cuadro *Acerca de* de las apps;
- créditos por autor y licencia de la música, las fotos y las skins, generados por `tools/write-credits.py`;
- nombre del repositorio sin «MSN» (`messenger-retro`);
- vía de contacto para pedir retiros.

## Conclusión de la investigación (previa a la decisión)

1. **Decir que los recursos pertenecen a Microsoft es correcto y necesario, pero no alcanza.** Un aviso de autoría no da permiso para copiar ni redistribuir. Las políticas publicadas por Microsoft no permiten usar sus íconos, logos, sonidos ni animaciones dentro de una aplicación sin una licencia o un permiso previo.
2. **El código propio sí se puede publicar bajo MIT**, siempre que el repositorio y las apps publicadas **no incluyan** esos recursos. Es lo que este repositorio ya hace: excluye los recursos y cada persona puede restaurar los suyos con `tools/oss-export.py restore`.
3. **Las apps armadas (`.app`, DMG, APK, `.exe`) no se pueden distribuir públicamente tal como están**, porque contienen esos recursos. Para distribuirlas hay dos caminos: reemplazar los recursos por arte original propio o conseguir un permiso escrito de Microsoft.
4. **Nombres:** se pueden mencionar Windows, MSN y Messenger para describir de qué se inspira el proyecto. Usarlos en el nombre del producto o del repositorio va en contra de las pautas de marca de Microsoft (ver abajo).

## Lo que dicen las páginas de Microsoft

### [Use of Microsoft copyrighted content](https://www.microsoft.com/en-us/legal/intellectualproperty/permissions/default)

- **Regla general:** solo se puede copiar, modificar o distribuir el contenido si lo permite expresamente el EULA o la licencia del producto, o las pautas de esa misma página.
- **Íconos** («Microsoft icons»): no pueden usarse «in software applications», no pueden modificarse y no pueden usarse como elemento gráfico o de diseño.
- **Logos y sonidos** («Microsoft logos and sounds»): los logos solo pueden usarse según las pautas de marca. Microsoft no permite distribuir por separado archivos de audio o video (.wav, .mid, .avi).
- **Capturas** («Screenshots»): no se permiten las pantallas de arranque o de bienvenida («splash screens»), ni recortes, ni capturas dentro de la interfaz de un producto.
- **Fuentes** («Fonts»): en general, las fuentes de los productos de Microsoft no pueden copiarse ni redistribuirse.
- **Redistribución de software** («Redistributing software»): no se permite, salvo que el EULA lo autorice expresamente.

### [Microsoft Trademark and Brand Guidelines](https://www.microsoft.com/en-us/legal/intellectualproperty/trademarks)

- **Permitido:** referirse de forma veraz a Microsoft y a sus productos, en texto y sin alterar la marca, siempre que nadie crea que Microsoft está afiliada al proyecto o lo respalda.
- **No permitido:**
  - usar los logos, íconos o diseños de Microsoft «in any manner» sin licencia;
  - usar sus íconos como ícono de una app;
  - usar sus marcas en el nombre de un producto, una app, un dominio o un grupo de fans, aunque no tenga fines de lucro;
  - sugerir afiliación, patrocinio o aprobación.
- **Nota de marcas recomendada:** «Microsoft, … are trademarks of the Microsoft group of companies.»
- **Contacto para pedir permiso:** trademarks@microsoft.com, o por escrito a Microsoft Corporation, One Microsoft Way, Redmond, WA 98052-6399.

### Argentina

La ley 11.723 de propiedad intelectual no tiene una cláusula general de uso justo («fair use») como la de Estados Unidos. Sus excepciones están enumeradas y se interpretan de forma restrictiva: por ejemplo, la cita con fines didácticos o científicos del art. 10 y la copia de resguardo de software del art. 9. Esas excepciones no cubren redistribuir íconos, sonidos ni fondos de pantalla dentro de una app ([texto de la ley](https://argentina.justia.com/federales/leyes/ley-n-11723-sep-30-1933/gdoc/); [guía UTN/DNDA](https://utn.edu.ar/images/Secretarias/SCTYP/UGEPI/dnda/Mod-VII-Uso-de-Obras-en-entorno-Academico-y-Digital--N-Sommaruga.pdf)).

### Otros proyectos

Hay recreaciones de Windows XP publicadas en GitHub, como [ShizukuIchi/winXP](https://github.com/ShizukuIchi/winXP) o [react-xp](https://github.com/Cyanoxide/react-xp). No encontré avisos DMCA contra ellas. Eso muestra **tolerancia, no permiso**: Microsoft puede pedir que se retiren en cualquier momento, y GitHub es de Microsoft.

## Cómo comunicarlo (texto usado en el proyecto)

ES:

> Microsoft, Windows, Windows XP, MSN, MSN Messenger, Windows Live, Internet Explorer y Windows Media Player son marcas del grupo de empresas Microsoft. El arte, los íconos, logos, fondos, animaciones, guiños, emoticones, sonidos y fuentes de Windows XP y MSN/Windows Live Messenger pertenecen a Microsoft Corporation. Se incluyen como homenaje histórico, sin permiso de Microsoft, y no los cubre la licencia MIT. Si Microsoft o cualquier otro titular pide retirarlos, se retirarán.

EN:

> Microsoft, Windows, Windows XP, MSN, MSN Messenger, Windows Live, Internet Explorer and Windows Media Player are trademarks of the Microsoft group of companies. The Windows XP and MSN/Windows Live Messenger artwork, icons, logos, wallpapers, animations, winks, emoticons, sounds and fonts belong to Microsoft Corporation. They are included as a historical tribute, without Microsoft's permission, and are not covered by the MIT license. They will be removed if Microsoft or any other rights holder asks.

Este texto está en el README, `NOTICE.md`, `THIRD_PARTY_NOTICES.md` y `CREDITS.md`. El cuadro *Acerca de* de las apps y el pie de la presentación muestran una versión corta en español e inglés: «Microsoft, Windows, Windows XP, MSN y Windows Live son marcas de Microsoft Corporation. Proyecto independiente, sin afiliación con Microsoft. El arte y los sonidos de Windows XP y MSN pertenecen a Microsoft; los demás recursos, a sus autores (ver CREDITS.md).»

Si algún día se obtiene permiso de Microsoft, la página de permisos pide la frase «Used with permission from Microsoft.» **No usarla sin ese permiso escrito.**

## Créditos a terceros que corresponden

- **Microsoft:** la nota de marcas y la de autoría de arriba.
- **Webamp (MIT):** conservar `docs/third-party/Webamp-LICENSE.txt` si se incluye.
- **Electron, Chromium, TypeScript y dependencias de npm:** sus licencias van dentro de cada paquete (`LICENSE`, `LICENSES.chromium.html`). Hay que conservarlas en toda app distribuida.
- **Otros recursos:** no todo es de Microsoft. Hay música de artistas independientes (CC BY / CC BY-SA, de archive.org), fotos de Wikimedia Commons (dominio público, CC BY, CC BY-SA), skins de Winamp de distintos autores e íconos de juegos de Valve, Rockstar, EA, Epic, Gearbox y Pyro/Kalypso. Todos están acreditados en `CREDITS.md`. Las licencias CC exigen nombrar al autor, enlazar la licencia e indicar los cambios (los fragmentos de 36 s).

## Riesgos que siguen abiertos

- **Nombre:** el repositorio se publica como `messenger-retro`, pero el subtítulo «Modern Times MSN» y la ventana «MSN Messenger» siguen usando una marca de Microsoft. «Messenger» también es, hasta donde sé, una marca de Meta (no lo verifiqué en esta investigación). Para publicar con menos riesgo, conviene elegir un nombre propio y describirlo como «inspirado en MSN Messenger».
- **Arte:** los recursos de Microsoft se publican sin permiso. Si llega un aviso de retiro (DMCA), hay que quitarlos del repositorio **y de su historial** y de los Releases, y reemplazarlos por arte original o restaurables localmente con `tools/oss-export.py restore`.
- **Firma de apps:** el titular decidió el 2026-12-17 no firmar por ahora. Las apps sin firma muestran advertencias en macOS (Gatekeeper) y Windows (SmartScreen).
