# Mensajero Retro · Servicio opcional de cuentas verificadas

Este módulo es para el operador del servidor. La red de invitados de XP sigue funcionando por separado. **En esta versión, todos los usuarios verificados y visibles del mismo servidor se ven entre sí en la sala general.** La app muestra apodos, avatares, estados y mensajes personales. No publica números de celular. No hay libreta de contactos permanente ni sincronización de historial. Si querés un grupo cerrado, restringí el acceso a la red del servidor o usá una sesión compartida del escritorio XP.

La primera verificación registra la cuenta. Cada nuevo ingreso válido cierra la sesión anterior de esa cuenta. El token vence en una hora y se pierde al reiniciar el servicio. Los demás ven un JID nuevo con cada conexión. El servidor no adjudica al apodo ninguna identidad civil o comercial. Una persona con acceso a la línea puede iniciar sesión por SMS. Para un despliegue abierto conviene agregar una segunda forma de acceso resistente al robo de línea y controles adicionales frente al abuso de SMS.

## Prueba local sin gastos

Con Node.js 24, en esta carpeta, ejecutá `npm test`. No hay paquetes que instalar. Las pruebas usan HTTP de bucle local, verificadores inyectados y una base temporal. Cubren el acceso, reintentos, revocación, cuotas, autenticación de cada solicitud, conexión BOSH y envío de mensajes entre dos clientes usando `XpSealed` del proyecto. Otro transporte simulado verifica la forma de las solicitudes a Twilio. No se llama al proveedor ni se despachan SMS durante las pruebas. El programa de servicio no contiene códigos fijos ni un modo de prueba que permita iniciar sesión.

## Puesta en marcha

1. Configurá un servicio de Twilio Verify con SMS, códigos de seis dígitos y permisos geográficos limitados a tu público. Creá una clave API con acceso al servicio. Habilitá alertas de gasto y evaluá Fraud Guard. El envío real puede tener costo.
2. Copiá `config.example` fuera del proyecto. Completá el SID del servicio (`VA…`), el SID de la clave (`SK…`) y el secreto de la clave. Usá la salida de `openssl rand -hex 32` para `IDENTITY_KEY`. Guardá la clave y su respaldo lejos de la base. Si la perdés, los alias de las cuentas dejan de ser reproducibles. Nunca envíes el archivo de variables junto con la app.
3. El ejemplo admite móviles argentinos (`+549`). `SMS_PREFIXES` admite varios prefijos separados por comas. `SMS_DAILY_LIMIT` fija un presupuesto global de **solicitudes** a Verify por 24 horas, no un límite monetario de la factura. Las solicitudes fallidas también consumen cuota.
4. Ejecutá una única instancia como un usuario sin privilegios. Para producción usá un directorio persistente privado en `IDENTITY_DIR`, con permisos de escritura sólo para ese usuario. Protegé el archivo de configuración con permisos `600` e iniciá desde la carpeta del servicio con `node --env-file=/ruta/privada/mensajero.env start.mjs`. La escucha está limitada a `127.0.0.1:8787`.
5. Publicá únicamente la entrada HTTPS. En `Caddyfile.example` reemplazá el dominio de ejemplo por el real y apuntá el DNS al host. El ejemplo presupone que Caddy recibe directamente las conexiones públicas, termina TLS y reemplaza `X-Real-IP` con la IP remota. Nunca confíes en una cabecera reenviada por el cliente. Configurá `TRUST_LOCAL_PROXY=no` si probás directamente en bucle local. No habilites registros de cuerpos, números, cabeceras de autorización ni códigos en la infraestructura.
6. La app necesita la URL HTTPS del origen, sin ruta. Antes de habilitar el acceso de usuarios, validá el certificado y hacé una prueba controlada del código SMS con una línea propia.

## API para la aplicación de escritorio

Todos los métodos son POST. Las rutas de identidad usan JSON y las solicitudes nativas omiten `Origin`. No hay soporte CORS. La ausencia de esa cabecera no prueba la identidad del dispositivo.

| Ruta | Solicitud | Resultado |
|---|---|---|
| `/v1/code` | `{"phone":"+5493510000001"}` | `{"ok":true}` |
| `/v1/verify` | `{"phone":"+5493510000001","code":"123456"}` | `{"token":"…","expiresAt":…}` en milisegundos Unix |
| `/http-bind` | XML y `Authorization: Bearer …` en **cada** llamada | XMPP sobre BOSH, subconjunto de Mensajero Retro |
| `/v1/logout` | `Authorization: Bearer …` | `{"ok":true}` y revocación del acceso |

Los datos de la tabla son ilustrativos. Se conservó el mecanismo SASL `ANONYMOUS` del protocolo interno para compatibilidad. La autenticación efectiva se realiza primero con el token de acceso en HTTP. El servidor asocia cada SID BOSH a la cuenta y su token. No admite usuarios anónimos ni clientes XMPP genéricos, federación o historial diferido.

Los errores de identidad devuelven `{"error":"…"}`. HTTP 400 indica entrada inválida o código incorrecto. 401 requiere volver a verificar, 429 señala cuota agotada y 503 indica que el servicio no está disponible. En BOSH se devuelven también errores de protocolo XML.

## Privacidad y límites de la primera versión

- El número viaja al servicio y a Twilio para verificarlo. El código viaja a Twilio para comprobarlo. El proveedor aplica su propia retención. SQLite almacena el alias HMAC estable de la cuenta y la fecha de alta, además de identificadores HMAC para limitar envíos y verificaciones durante las últimas 24 horas. No guarda el teléfono, la IP o el token en claro, el código, las fotos ni el contenido de los mensajes. Conservá `IDENTITY_KEY` fuera del servidor de distribución.
- Los tokens se generan con 32 bytes aleatorios y se comprueban a partir de su resumen. Las sesiones, claves públicas, perfiles, metadatos de entrega y sobres cifrados viven en memoria. La presencia de la sala general es visible al servidor. Se conservan el protocolo de cifrado actual entre clientes y la comparación de códigos de verificación del proyecto. Los SMS no cifran el chat ni reemplazan la comparación de claves. Este módulo no implementa OMEMO.
- Cada código se intenta como máximo cinco veces dentro de cinco minutos, sujeto a las restricciones adicionales de Verify. Se admite un pedido por minuto y por teléfono, tres por hora y seis por día. Por IP se admiten cinco pedidos en diez minutos y veinte por día. Hay cuotas adicionales para verificaciones y límites globales. Los reenvíos del proveedor pueden reutilizar el mismo código durante su vigencia.
- El servicio admite 128 conexiones BOSH activas. Una sesión BOSH o un sobre sin entregar caducan a los 180 segundos. Al cerrar sesión o reconectar se eliminan los datos de transporte de la conexión anterior. No hay recuperación de mensajes perdidos al desconectar. El acceso por SMS requiere instalar este servicio y configurar un proveedor. El código se probó con sustitutos locales, sin verificar una cuenta real de Twilio ni publicar una dirección de producción.

## Referencias

[Twilio Verify](https://www.twilio.com/docs/verify/api/verification) · [Comprobación](https://www.twilio.com/docs/verify/api/verification-check) · [Buenas prácticas de Verify](https://www.twilio.com/docs/verify/developer-best-practices) · [Gestión de sesiones de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) · [Caddy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)
