# Pruebas de la extensión

Desde la raíz del proyecto, corré estos comandos con Node.js 24.

    node --test check-addon/tests.mjs
    node check-mac/scripts/serve.mjs

Abrí [la prueba de la extensión](http://127.0.0.1:4173/check-addon/index.html) y pulsá **Probar extensión**. La página comparte preferencias con una vista previa local e incluye contactos ficticios. Para verificar el diseño en una versión concreta de WhatsApp Web hace falta cargar la extensión en Chrome y abrir el sitio con una cuenta. Las pruebas automatizadas no necesitan acceso a una cuenta de WhatsApp.
