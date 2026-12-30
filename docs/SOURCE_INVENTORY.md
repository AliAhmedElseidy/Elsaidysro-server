# Source Inventory

## Imported vs Excluded Summary

| Repository | Source Origin | Imported | Excluded (Reason) |
|---|---|---|---|
| `Elsaidysro-server` | `/opt/sro-mobile/app/server/`, `DATABASE/QUERY/`, `staging/phase17/`, `PHASE*` reports | `116` code/data/SQL/test files + `130` `.md` reports | `node_modules/` (npm ci), `config.json` (secrets), `data/accounts.json` (live account data), `*.bak*` (ad-hoc backups), `DATABASE/*.bak` (SQL backup), `loglar/` (runtime/crash logs), `.env` (secrets), `extracted_pk2/` & `pc-client/` (copyrighted Joymax files), `STFILTER_AUDIT/` (unlicensed/restricted third-party source & binaries) |
| `Elsaidysro-android` | `/opt/JOBSRO_STAGING/phase12/client_p12/` + build/PCK tools | `654` editable Godot files (`216` `.gd`, `scenes/`, `addons/`, `data/`, `rc_assets/`, `legal/`, `native/efpnative.android.arm64.so.bin`, `project.godot`, `export_presets.cfg`, `tools/*.py`) | `.godot/`, `.autoconverted/`, `*.gdc`, `assets.sparsepck`, `gdre_export.log` (caches/generated), `*.apk`, `*.pck`, `*.keystore` (release/signing artifacts) |
| `Elsaidysro-releases` | `/var/www/godot/production/manifest.json` + SHA-256 ledger | `manifest.json`, `SHA256SUMS.txt`, `catalog.json`, `COMPATIBILITY_MATRIX.md`, release notes, `verify_release.py` | Large binaries (`*.pck` `990 MiB`, `*.apk` `136 MiB`) kept outside normal Git history |

## Affected Files
- `server/` (`47` `.js` + `gen_*.mjs` + `test_*.mjs` + `data/*.json` + `sistem_lonca_sema.sql`)
- `DATABASE/QUERY/` (`01`–`08` `.sql` + `SURUM-UYARISI.txt`)
- `staging/phase17/` (`p17_security_guard.mjs`, `test_p17_security_guard.mjs`)
- `docs/reports/` (`130` Phase 1–19 markdown reports)

## Verification
- Custom regex secret scan executed across staged server & Android trees: **0** real secrets, **0** private keys, **0** DB credentials, **0** live player logs (`REAL_IP` false positives confirmed as Turkish gold cap `999.999.999.999`).
- Legacy `/opt/sro-mobile/unity-app/` remains in its own separate Git repository.

## Not Yet Verified
- External `gitleaks` binary was not installed on the VPS; CI workflow runs a secret-pattern check on every push/PR (install `gitleaks` for deeper scanning).

## Next Engineering Decision
Keep future assets in object storage/CDN and never commit `.bak`, `config.json`, or keystores.
