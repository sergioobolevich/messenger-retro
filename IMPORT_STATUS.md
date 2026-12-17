# Import status / Estado de importación

**Complete (2026-12-16).** The private staging branch originally received 328 of 353 source-candidate files; one batch of 25 files had not been transferred. The 25 files were recovered from the private complete workspace `Modern-Times-MSN-OSS-Private-Workspace.zip` (local, not published). Verification:

- Applying the `tools/oss-export.py` exclusion rules to the archive's 1097 entries yields exactly **353** source candidates, and none are restricted assets.
- The 328 previously imported files are byte-for-byte identical to the archive (after the export's host redaction).
- The 25 recovered files were copied unchanged. A secrets scan found only verification hashes and a fixed test token.
- `python3 tools/oss-export.py verify-source` passes. Missing against the 353: **0**.

Recovered files: `desktop/mac/tsconfig.json`, `desktop/mac/wink-sources.json`, `desktop/mac/tests/{toasts,transport,windowing}.test.cjs`, `desktop/mac/tests/{win-controls,windows}.electron.cjs`, `desktop/pack/{README.md,build.py,bundle.py,parity.py,tools.json,verify.py}`, `desktop/pack/windows/{README.md,build.py,icon.sh,installer.nsi,pe.mjs}`, `desktop/patch-ui.py`, `desktop/qa-node/{package.json,package-lock.json,session.test.mjs}`, `desktop/server/{.gitignore,Caddyfile.example,README.md}`.

Restricted assets in the archive (artwork, sounds, vendor bundles, captures, Android drawables) were **not** copied. This is still not a validated build, and no binaries or uncleared third-party assets have been published. Do not merge into main or publish until the gates in `docs/OPEN_SOURCE.md` are cleared.

ES: Importación completa. Se recuperaron los 25 archivos que faltaban desde el workspace privado completo. Se verificó que los otros 328 coinciden byte a byte y que el total es exactamente 353. No se copiaron recursos restringidos. Sigue sin ser una compilación validada y no se publicó nada.
