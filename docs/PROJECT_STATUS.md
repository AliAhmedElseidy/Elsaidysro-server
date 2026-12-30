# Project Status — 2026-12-30 (Phase 23)

## Objective
Maintain one complete, reproducible, private GitHub reference baseline for **ELSAIDY SRO Mobile** — preserving the Godot `4.7.2` ARM64 client, **PROTO=10** JSON/WSS contract, **Market**, **PvP**, Node.js authoritative server, and SQL Server 2022 databases.

## Verified Live & Git State
- **Backend (`Elsaidysro-server` ↔ `/opt/sro-mobile/app/server/`):** `same=65 diff=0` (`live_only=1`: `config.json`; `gh_only=7`: `server/guard/*` + 3 test scripts). PM2 `sro-mobile` PID `3324546` (`online`, RSS `~859 MiB`).
- **Active Parity Systems:** `sistem_pvp.js` (`combat.hesaplaPvpHasari`), `sistem_market.js` (atomic SQL escrow buy/cancel), `sistem_opensro_parity.js` (`hwan`, `loadout`, `chest`, `trace`, `autowalk`, event queue).
- **Android Client (`Elsaidysro-android`):** Commit `68d7286` (`v0.9.0+9`), `org.elsaidy.sro.jobsro.test`, visible PvP HUD/menu + `pvp_window.gd`. Proven **`0` direct PK2 readers** — external `GDPC v4` PCK mounting via `boot.gd` + `content6.gd` + `early_tree.gd`.
- **Live CDN (`https://hag.elsaidy.org/godot/production/`):** `7` immutable `.pck` (`990.32 MiB`, preserved for rollback) + **`7` live `.pck.gz` (`685.35 MiB`, `30.80%` saved, `e.gz` `L6 / 1 MiB`!)**; `manifest.json` (`22,865 B`, SHA-256 `5e81adeed42651060abd0f9ec4f23a6070882897cce8b5b39fc82c5affb776ec`). Published test APK: `JOBSRO_ELSAIDY_TEST_v9.apk` (`35,642,710 B`, SHA-256 `37494f046fa272c6174f21cccd81007322f6412d8b7440973c6f8e13125de64b`). Staging-only (NOT published): `Elsaidy-JOBSRO-Parity-Test.apk` (`37,441,172 B`).
- **vSRO 1.188 PK2 Extraction:** Complete (`pk2_master_index.json`, `86,657` raw + `19,776` DDJ→PNG = `106,433` files, `0` failures). Do NOT re-extract.
- **OpenSRO v1.150 Reference (`/opt/opensro/`):** Untouched, read-only engineering reference (`AGPL-3.0`). Zero AGPL code copied.
- **VPS Disk:** `/dev/sda1` at **`95%`** (`9.9G` free) — flagged `URGENT` in `M0`.

See [MASTER_PROJECT_STATE.md](reports/PHASE23_UNIFIED_ASSET_ARCHITECTURE/MASTER_PROJECT_STATE.md) and [UPDATED_MASTER_ROADMAP.md](reports/PHASE23_UNIFIED_ASSET_ARCHITECTURE/UPDATED_MASTER_ROADMAP.md).
