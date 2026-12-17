# Messenger Retro para macOS

Paquete de prueba para Apple Silicon (ARM64) y macOS 13 o posterior. El DMG contiene `Messenger Retro.app` y un enlace a Aplicaciones. Abrí el DMG y arrastrá la app a Aplicaciones. Como alternativa, descomprimí el ZIP y copiá la misma app.

La firma ad hoc permite comprobar la integridad del código. No acredita la identidad del desarrollador. Apple no ha notarizado esta versión y Gatekeeper puede impedir que se abra. Para distribuirla al público, firmá el paquete y sus componentes con Developer ID Application, configurá el entorno de ejecución reforzado y los permisos de Electron y completá la notarización de Apple.

## Generar desde Linux

Se necesita Linux x86-64 con glibc, Python 3.12 o posterior, curl, zip y unzip. Desde la raíz del proyecto, ejecutá

```sh
python3 -B pack/build.py
```

El script toma `mac/app/` como fuente. Usa Electron 45.7.0 desde `runtime/` si está disponible y descarga las dependencias faltantes a `pack/.cache/`. Antes de utilizarlas, coteja los hashes SHA-256 indicados en `tools.json`. Los archivos se generan en `pack/output/`. Podés cambiar las rutas con `--src`, `--out` y `--cache`, o generar únicamente el ZIP con `--zip-only`.

El proceso verifica los hashes por página de los binarios ARM64 firmados, los sellos de recursos y la correspondencia de los archivos, permisos y enlaces del ZIP. Para el DMG, reconstruye la partición HFS+ desde la imagen comprimida, compara su SHA-256 con el original y comprueba el enlace a Aplicaciones, los permisos del ejecutable y el contenido de `main.cjs`.

## Comprobar en un Mac

Para verificar la imagen desde la carpeta de descarga y la firma de la aplicación ya copiada, ejecutá

```sh
hdiutil verify Messenger-Retro-0.1.5-macOS-arm64.dmg
codesign --verify --deep --strict --verbose=2 "/Applications/Messenger Retro.app"
```

Las comprobaciones en Linux no sustituyen la ejecución de estas pruebas en macOS.
