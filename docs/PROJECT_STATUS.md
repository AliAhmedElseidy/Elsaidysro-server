# Project Status — 2026-12-30

## Objective
Maintain one complete, reproducible, private GitHub reference baseline for **ELSAIDY SRO Mobile** — preserving the Godot 4.7.2 ARM64 client, `PROTO=10` JSON/WSS contract, Node.js authoritative server, and SQL Server 2022 databases.

## Implemented & Verified in Production / Git
- **Backend (`Elsaidysro-server`):** Full Node.js backend imported from `/opt/sro-mobile/app/server/` (`47` active `.js` files, `gen_*.mjs`, `test_*.mjs`, `data/*.json` catalogs excl. `accounts.json`, `DATABASE/QUERY/*.sql`, `staging/phase17/` security guard, `130` Phase 1–19 audit/architecture reports).
- **Phase 16 Stabilization (LIVE, PID `2510009`):** `pvp.cape.{on,off,revive,state}`, `inv.{autostack,sell,drop}`, `shop.info`, `friend.*`, `block.*`, `party.{resync,assist}`, `unique.status.{open,close}`, `rank.list`, `settings.save`, `view.players`, `world.logout.cancel`, `client.diag`, `world.ready`, SQL transactions in `sistem_banka-depo.js` & `sistem_stat-ustalik.js`, `mall.buy` immediate flush, `10s` inventory debounce, Nginx `no-cache` for `changelog/index.json`, and `20,612 B` additive PCK (`5` `move.json` + `51/51` `hd_icons.json`).
- **Phase 17 Character & Security Audit:** `iBallo` (`CharID=3`) upgraded cleanly via SQL transaction to Level 80 European Wizard/Cleric (`421` legal skills, `514=80`, `518=80`, `STR=20`, `INT=257`, `HP=955`, `MP=12284`, `50,000` unspent SP); STFilter 2.6.5 audited statically (zero binaries executed, zero third-party source imported); `p17_security_guard.mjs` unit-tested in `staging/phase17/` (not deployed to production).
- **Android Source (`Elsaidysro-android`):** Full editable Godot `4.7.2` project imported (`project.godot`, `export_presets.cfg`, `216` `.gd` scripts, `scenes/`, `addons/`, `data/`, `rc_assets/`, `native/efpnative.android.arm64.so.bin`, `tools/`).
- **Releases Ledger (`Elsaidysro-releases`):** Live `manifest.json`, complete `SHA256SUMS.txt` (all `7` PCKs + `v7.apk` + `v8.apk` + `manifest.json`), `COMPATIBILITY_MATRIX.md`, `RELEASE_HISTORY.md`, release notes, and automated verification workflow.

## Affected Files / Repos
- `Elsaidysro-server`: `server/`, `DATABASE/QUERY/`, `staging/phase17/`, `docs/`, `.github/workflows/ci.yml`
- `Elsaidysro-android`: Godot project root, `tools/`, `.github/workflows/android-build.yml`
- `Elsaidysro-releases`: `manifests/`, `checksums/`, `releases/catalog.json`, `release-notes/`, `scripts/`, `.github/workflows/verify-release.yml`

## Tests & Results
- Server syntax/unit tests run on VPS pre-import: `test_client_endpoints.mjs` PASS, `test_auth_security.mjs` 15/15 PASS, `test_p16_compat.mjs` 15/15 PASS, `test_p16_db_tx.mjs` PASS, `test_p17_security_guard.mjs` PASS.
- Live endpoints verified: `/api/v1/public/health` `200`, `/api/v1/channels` `200`, `/api/v1/public/mall?client=godot` `200`, `wss://hag.elsaidy.org/ws` `hello proto:10`, `elsaidy_s6_phase16_stabilization.pck` `HTTP/2 200` / `Range 206`.

## Not Yet Verified
- **Real-device Samsung `SM-A165F` test** of `v8` + Phase 16 `20.6 KB` PCK + `iBallo` Lv 80 Wizard/Cleric gameplay.
- **GitHub Releases binary upload** of `JOBSRO_ELSAIDY_TEST_v7.apk` & `v8.apk` (no `gh` CLI / API token present on VPS — see `RELEASE_HISTORY.md`).
- **GitHub Actions CI/Android build run** on GitHub runners (requires `ANDROID_KEYSTORE_*` secrets for release signing; unsigned/debug build runs without secrets).

## Next Engineering Decision
Run `M0` real-device `SM-A165F` acceptance + capture peak WS message rates, upload `v7`/`v8` APKs to GitHub Releases via authenticated `gh` CLI, and configure protected signing secrets before promoting `M1` (`p17_security_guard.mjs` + active `hizSiniri`).
