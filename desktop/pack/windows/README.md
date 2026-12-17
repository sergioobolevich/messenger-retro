# Messenger Retro para Windows x64

El instalador `Messenger-Retro-0.1.5-Windows-x64.exe` está preparado para Windows 10 y 11 de 64 bits. Usa el mismo cliente y los mismos recursos que la aplicación de macOS, guardados en `mac/app`. El instalador y el ejecutable de esta edición de prueba carecen de firma Authenticode. Verificá el origen de los archivos y mantené activas las protecciones de Windows.

## Instalación y actualización

1. Guardá los adjuntos temporales que quieras conservar. Si Messenger Retro está abierto, usá el menú del ícono del área de notificaciones para salir.
2. Ejecutá el instalador en la cuenta de Windows donde vas a usar Messenger Retro. Instala en `%LOCALAPPDATA%\Programs\Messenger Retro` y crea un acceso directo en Inicio. El acceso directo del escritorio es opcional.
3. Para desinstalar, salí desde el mismo menú y usá **Configuración → Aplicaciones → Messenger Retro**. La desinstalación conserva las preferencias del perfil de usuario.

También podés descomprimir todo el ZIP en una carpeta y abrir `Messenger Retro\Messenger Retro.exe`. Si usás esa opción, conservá los archivos de esa carpeta juntos. Las preferencias se guardan en el perfil de Windows, igual que con la versión instalada.

## Compilación desde Linux x64

Probado con Debian 13, Node.js 24 y Python 3.12 o posterior. El armado requiere `curl` y `dpkg-deb`. Para compilar de nuevo el cliente compartido y generar ambos paquetes, ejecutá lo siguiente desde la raíz del proyecto.

```sh
(cd mac && npm ci --ignore-scripts && npm run build)
python3 -B pack/windows/build.py
```

Desde macOS (probado el 2026-12-17 en Apple Silicon), con `brew install makensis sevenzip python@3.13`, se puede ejecutar `python3.13 pack/windows/build-on-macos.py` con las mismas opciones. El script `build.py` no cambia. Solo reemplaza los binarios Linux de NSIS y 7-Zip por los de Homebrew y extrae del paquete `nsis-common` ya verificado los stubs de Windows.

La compilación ya está incluida en `mac/app`. Podés omitir el primer comando si no editaste el código TypeScript. La opción `--out` cambia el destino de los paquetes y `--cache` permite reutilizar los archivos descargados. Los directorios por defecto son `pack/windows/output` y `pack/windows/.cache`. Para regenerar el ícono con ImageMagick 7, ejecutá `sh pack/windows/icon.sh` antes del armado.

El script comprueba los SHA-256 de [Electron 45.7.0 para Windows x64](https://github.com/electron/electron/releases/download/v45.7.0/SHASUMS256.txt), NSIS 3.11 y 7-Zip para Debian, así como de las dos herramientas de recursos PE, `resedit` y `pe-library`. Personaliza el ícono y los datos de versión, confirma que la sección de código `.text` conserva el hash de Electron, valida el formato PE x64 y verifica por SHA-256 los archivos extraídos de los dos paquetes.

Antes de distribuir de forma pública, probá la instalación, las ventanas, los menús, la bandeja, los permisos y la desinstalación en equipos físicos. Para una entrega firmada, firmá primero el ejecutable de la aplicación y luego el desinstalador y el instalador con tu certificado de firma de código de Windows.
