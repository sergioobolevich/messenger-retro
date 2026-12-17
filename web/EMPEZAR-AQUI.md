# Modern Times MSN — copia editable del escritorio Windows XP + MSN

**Base:** código fuente 0.16.2, recuperado del paquete de trabajo del 11 de diciembre de 2026.

**Estado:** copia independiente, editable en esta conversación y en un editor local. **No es una bifurcación con permisos del editor de ChatGPT Sites**; cualquier modificación aquí no actualiza automáticamente la URL pública.

## Cómo continuar editando

- `src/*.ts` — lógica de Windows XP, MSN y aplicaciones.
- `public/*.css` — estilos de ventanas, MSN y juegos.
- `public/assets/` — imágenes, sonidos e iconos.
- `index.html` — estructura de la interfaz.
- `tests/*.test.mjs` — pruebas del comportamiento.
- `scripts/build.mjs` — compila el sitio y genera una copia HTML portable.

## Comandos

Requiere **Node.js 22.16 o superior** y **TypeScript 5.8.3** (instalar mediante `npm ci` si es necesario).

```sh
npm ci
npm run typecheck
npm test
npm run dev
```

Abrí la dirección local mostrada por el servidor. `npm run build` también genera `dist/` y un archivo `Escritorio-Retro-v0.16.html` portátil. La copia incluye recursos gráficos y de audio; no requiere que los vuelvas a proporcionar.

## Edición dentro de ChatGPT

Este ZIP queda como base de trabajo. Pedí por ejemplo **«modificá el Buscaminas sobre la copia editable de Modern Times MSN»** y se trabaja sobre estos archivos. Guardar el resultado de cada tanda como nuevo paquete/versionado en la Biblioteca, sin sobrescribir la referencia anterior. Para que un cambio aparezca en `https://retro.example.com/`, hay que publicarlo en el editor o hosting correspondiente y verificar el despliegue.

## Alcance

Esta copia se concentra en el emulador web, incluido su MSN integrado. El código de la app Electron y Android continúa en el paquete integral del proyecto; no se sustituye aquí. La copia **no garantiza** que el HTML de la URL pública actual tenga exactamente la misma versión: se parte de la última fuente disponible en la Biblioteca.
