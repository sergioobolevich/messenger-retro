# Open-source preparation / Preparación de código abierto

> **Update 2026-12-17:** the maintainer published the project at <https://github.com/sergioobolevich/messenger-retro> **with the inventoried assets**, including Microsoft artwork and sounds used without permission as a tribute and removable on request, plus unsigned test builds. `tools/oss-export.py` now accepts assets only when the path and SHA-256 match `docs/asset-review.json`. See `docs/LEGAL-MICROSOFT.md` and `CREDITS.md`. The sections below describe the earlier source-only preparation and remain as history.

Status: **published 2026-12-17** (see the update note above). The project is intended to be open source. MIT is the license for original code, confirmed by the maintainer on 2026-12-17. No license is asserted over third-party materials. A private GitHub repository does not itself grant redistribution rights.

## Repository layout

- `web/`: XP recreation, games, guest messaging, Worker and migrations.
- `desktop/mac/`: common Electron client for Windows and macOS; `desktop/pack/`: native build tooling; `desktop/server/`: optional self-hosted identity service; `desktop/extension/`: optional browser add-on.
- `android/`: native shell, WebView adaptation and Android build tools.
- `shared/`: locale, edition and deployment configuration.
- `docs/`, `tools/`, `.github/`: documentation, checks and CI.

Keep existing directory names to preserve build paths. No proprietary OS binary is required or included by design. Do not confuse the XP recreation with a Windows virtual machine.

## Two distinct copies

1. **Private complete working archive:** retains the historical resources for development review. Do not upload this archive or its unchecked media to a Git repository intended to become public. Keep it access-controlled and use only material you have the right to use.
2. **Source-only repository candidate:** produced with `python tools/oss-export.py export --out ../repository.zip`. Retains application source, test code, migrations and provenance records but omits all unapproved asset directories, desktop captures, native icons, one binary Android test fixture and compiled artifacts. This is a conservative code snapshot, not a legal clearance or runnable distribution. Its guest origin is a placeholder; its full UI/build tests require locally supplied resources. The existing `.gitignore` intentionally excludes restricted resource locations.

The public candidate never silently downloads restricted assets. A developer can use `python tools/oss-export.py restore --from-dir /path/to/authorized-assets` to copy an independently lawfully obtained local tree with exact expected paths and SHA-256 hashes, including the local binary Android test fixture listed in `docs/local-test-fixtures.json`. This is an integrity check, not a grant of permission. For the current asset-based tests, every required asset must match the original expected hash. A clean replacement pack will require updating those tests, provenance metadata and the repository exclusion rules; no such pack is provided yet.

## Get started

Use the repository candidate in a newly initialized **private** repository. Select an appropriate license after maintainer approval. For local development follow `docs/RELEASE.md`; first populate the authorized resource tree if needed. Use `python tools/configure-deployment.py --guest-origin https://your-domain.example` to set a shared origin. Do not use the old project endpoint for forks. The test service runs locally and is separate from the hosted service. See the deployment guide before enabling production.

Run `python tools/oss-export.py verify-source` to check the extracted repository candidate. It checks excluded paths and placeholder guest origin, not authorship, all embedded content or all possible secrets. For Git checkouts, `python tools/oss-export.py verify-source --tracked` checks the index, including accidentally tracked historical assets. CI performs this check. Full-source build CI requires the asset gate to be cleared; developers can still run existing tests locally with authorized assets. See `docs/RELEASE.md` for test commands.

## Credits and screenshots

The author credit and its scope are described in `NOTICE.md`. MIT requires keeping the copyright notice; a visible in-app credit is requested, not legally required. README screenshots are limited to the files and hashes in `docs/screenshots/SOURCES.json`; `tools/oss-export.py` rejects any other image. Native build feasibility is recorded in `docs/BUILDS.md`.

## Public launch gates

- Confirm the maintainer's copyright/license decision, and audit copied source, dependencies and bundled notices. Record exact evidence in `docs/oss-approval.json`.
- Replace unclear assets with original or appropriately licensed equivalents; update source manifests, tests, and inventory. Approve each exact hash and record evidence. Do not label extracted or rehosted Microsoft media as MIT. Review trademarks and branding, game links, sample photos, music, and user-data fixtures.
- Review the candidate for secrets, embedded media, PII and deployment credentials; independently review Git history. Do not flip the visibility of a repository that has ever tracked restricted material without resolving the history. Deletion in the latest commit does not erase prior commits.
- Run all supported platform tests with redistributable assets and real devices. Build native installers, sign with protected keys, and publish only checked artifacts; see `docs/RELEASE.md`.
- `python tools/oss-export.py gate` requires explicit recorded approvals plus the existing per-hash asset gate. It does not establish legal compliance by itself. No automatic public release, deployment or visibility change is authorized.

## Español

Esta preparación conserva la estructura de las cuatro plataformas y separa el código del material histórico sin autorización acreditada. MIT (confirmada el 2026-12-17) cubre solo el código propio y no es una licencia de los recursos originales. La copia del repositorio excluye esos archivos; la copia privada conserva la base completa para revisión. Todavía se necesitan sustitutos distribuibles o permisos documentados, revisión de dependencias y código de terceros, pruebas completas, y aprobación expresa antes de abrir el repositorio. No se creó ni publicó ningún repositorio desde esta entrega.
