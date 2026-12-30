# VPS File Inventory & Git Classification

**Date:** 2026-12-30  
**Mode:** STRICT READ-ONLY (zero secret values inspected, zero files moved/uploaded/modified).  
**VPS Disk:** `/dev/sda1` — `193G` total, `182G` used, **`12G` free (`95%`)**.  
**Git Status:** `git 2.43.0` installed; `gh` CLI **not installed**. Only existing `.git` repo is legacy `/opt/sro-mobile/unity-app/.git` (untouched).

**Classifications:**
- **`TRACK`** — Normal Git history in a private repo.
- **`RELEASE_ASSET`** — Outside normal Git history; publish via GitHub Releases / object storage with SHA-256 manifest.
- **`EXTERNAL_STORAGE`** — Encrypted off-VPS backup / CDN / cold object storage (too large, proprietary, or legally restricted for normal Git).
- **`NEVER_UPLOAD`** — Secrets, keystores, live DB dumps, logs, player PII, or copyrighted third-party binaries.

---

## 1. Exact Source Roots & Runtime Directories

| Path | Size | Role | Classification | Target / Reason |
|---|---:|---|---|---|
| `/opt/sro-mobile/app/server/*.js`, `*.mjs` (`47` active `.js` + `gen_*.mjs` + `test_*.mjs`) | ~1.9 MB | **Authoritative Node.js backend source root** | **`TRACK`** | `jobsro-server` (excluding `*.bak_*`!) |
| `/opt/sro-mobile/app/server/package.json`, `package-lock.json` | ~34 KB | NPM manifest (`ws ^8.18.0`, `mssql ^11.0.1`) | **`TRACK`** | `jobsro-server` |
| `/opt/sro-mobile/app/server/config.example.json` | ~1 KB | Sanitized config template | **`TRACK`** | `jobsro-server` |
| `/opt/sro-mobile/app/server/sistem_lonca_sema.sql` | small | Guild additive SQL schema | **`TRACK`** | `jobsro-server/sql/` |
| `/opt/sro-mobile/app/server/data/*.json` (excl. `accounts.json` & `*.bak_*`) | ~32 MB | Authoritative game catalogs (`skills`, `items`, `spawns`, `world.json`, `schemas.json`, etc.) | **`TRACK`** *(or Git LFS if churn grows)* | `jobsro-server/data/` (check single-file size `< 10 MB`; `items.json` `5.9 MB`, `skills.json` `5.8 MB`) |
| `/opt/sro-mobile/app/server/data/gelistirme/*` | 224 KB | Alchemy/mastery JSON catalogs + doc | **`TRACK`** | `jobsro-server/data/gelistirme/` |
| `/opt/sro-mobile/app/server/node_modules/` | 68 MB | Installed npm dependencies | **`NEVER_UPLOAD`** | Rebuild via `npm ci` |
| `/opt/sro-mobile/app/server/*.bak_*`, `data/*.bak_*` (`13` files) | ~12 MB | Ad-hoc pre-patch backups | **`NEVER_UPLOAD`** | Git history replaces `.bak_*` files |
| `/opt/sro-mobile/app/server/config.json` (`0600`) | 834 B | Live DB credentials & server secrets | **`NEVER_UPLOAD`** | Keep strictly on VPS (`0600`) |
| `/opt/sro-mobile/app/server/data/accounts.json` | 64 B | Live account state file (touched today) | **`NEVER_UPLOAD`** | Player/account runtime data |
| `/opt/sro-mobile/.env` | 64 B | Environment secrets | **`NEVER_UPLOAD`** | Keep strictly on VPS |
| `/opt/sro-mobile/app/DATABASE/QUERY/` & `SURUM-UYARISI.txt` | ~4 KB+ | SQL scripts & version note | **`TRACK`** | `jobsro-server/sql/` *(audit for secrets first)* |
| `/opt/sro-mobile/app/DATABASE/03_SRO_WEB_GAME.bak` | 3.7 MB | SQL Server DB backup | **`NEVER_UPLOAD`** | Off-VPS encrypted backup (`EXTERNAL_STORAGE`) |
| `/opt/sro-mobile/backups/SRO_VT_ACCOUNT.bak`, `SRO_VT_SHARD.bak` | 88 MB | Live/snapshot SQL DB dumps | **`NEVER_UPLOAD`** | Encrypted off-VPS backup (`EXTERNAL_STORAGE`) |
| `/opt/sro-mobile/backups/index-DzRqDn3Z.js.bak` | 20 MB | Legacy browser bundle backup | **`EXTERNAL_STORAGE`** | Archive off-VPS if needed |
| `/opt/sro-mobile/app/loglar/sunucu-*.log` | ~1.4 MB | Production runtime logs | **`NEVER_UPLOAD`** | Rotate locally / off-VPS log sink |
| `/opt/sro-mobile/app/loglar/client-crashes.jsonl` (`0600`) | 212 KB | Real-device crash telemetry | **`NEVER_UPLOAD`** | Sensitive operational log |
| `/opt/sro-mobile/app/README.md`, `BASLAT.bat` | ~10 KB | App readme & Windows launch script | **`TRACK`** | `jobsro-server/` |
| `/opt/sro-mobile/app/client/` (`index.html`, `admin.html`, `assets/`, etc.) | 4.0 GB | Web client & static/media assets | **`TRACK`** *(code HTML/JS/CSS only)* / **`EXTERNAL_STORAGE`** *(heavy `assets/`)* | Keep `.br`/`.gz`/`.meta` generated artifacts out of Git |
| `/opt/sro-mobile/tools/` | 1.1 MB | Python converter/extraction scripts | **`TRACK`** *(code only; no PK2 outputs)* | `jobsro-server/tools/` or `jobsro-android/tools/` |
| `/opt/JOBSRO_STAGING/phase12/client_p12/` | 31 MB | **Latest Godot 4.7.2 `v8` Android client source** | **`TRACK`** | `jobsro-android` (after secret/binary audit) |
| `/opt/JOBSRO_STAGING/phase12/build_android_apk_v8_candidate.py` | 6.2 KB | Android APK build script | **`TRACK`** | `jobsro-android/build/` |
| `/opt/JOBSRO_STAGING/phase16/tools/build_phase16_pck.py` | 12.6 KB | Repeatable additive PCK builder | **`TRACK`** | `jobsro-android/tools/` |
| `/opt/JOBSRO_STAGING/phase17/staging/*.mjs`, `phase17/apply_*.mjs` | ~16 KB | Staged security guard & tests | **`TRACK`** | `jobsro-server/staging/` (after review) |
| `/opt/JOBSRO_STAGING/phase8/client_v7/`, `client/`, `client_v3/` | 93 MB | Older Godot client snapshots | **`EXTERNAL_STORAGE`** | Archive off-VPS; superseded by `client_p12` |
| `/opt/JOBSRO_STAGING/builds/`, `pck_out/`, `phase5–11` | ~4.2 GB | Historical staging build outputs | **`EXTERNAL_STORAGE`** | Prune/archive to reclaim VPS disk |
| `/opt/JOBSRO_BUILD/elsaidy_jobsro_test.keystore` | 2.8 KB | **Android APK signing keystore** | **`NEVER_UPLOAD`** | Encrypted offline backup + protected CI Secret only |
| `/opt/JOBSRO_BUILD/` (Godot engine binary/templates) | 210 MB | Build toolchain binaries | **`EXTERNAL_STORAGE`** | Download/pin in CI |
| `/var/www/jobsro-downloads/JOBSRO_ELSAIDY_TEST_v{5,6,7,8}.apk` | 136 MB (`34 MB` each) | Published Android APKs | **`RELEASE_ASSET`** | `jobsro-releases` (GitHub Releases) + CDN |
| `/var/www/godot/production/elsaidy_s6_*.pck` (`7` files) | 990.3 MB (`21 KB`–`449 MB`) | Published Godot PCK resource packs | **`EXTERNAL_STORAGE`** *(CDN + R2/S3)* + **`RELEASE_ASSET`** *(for `<100 MB` packs only)* | `449 MB` base pack stays in object storage/CDN; `manifest.json` + SHA-256 in `jobsro-releases` |
| `/var/www/godot/production/manifest.json` | 2.3 KB | Live PCK manifest | **`TRACK`** | `jobsro-releases/manifests/` |
| `/opt/JOBSRO_REVERSE_ENGINEERING/PHASE*/*.md`, `reports/*.md` | ~2 MB | Audit, architecture, Phase 14–19 docs | **`TRACK`** | `jobsro-server/docs/` *(scrub any private IPs/account names first!)* |
| `/opt/JOBSRO_REVERSE_ENGINEERING/extracted_apk/`, `apk_original/`, `apk_work/`, `original_windows_client/`, `extracted_windows_client/`, `gdre_tool/` | ~2.5 GB | Third-party/original client binaries & tools | **`NEVER_UPLOAD`** | Legal/size isolation |
| `/opt/sro-mobile/extracted_pk2/`, `pc-client/`, `downloads/` | 10.5 GB | Original vSRO Joymax PK2 game files & client | **`NEVER_UPLOAD`** | Copyrighted third-party assets |
| `/opt/STFILTER_AUDIT/` | 688 MB | Downloaded STFilter 2.6.5 RAR + extracted src/binaries | **`EXTERNAL_STORAGE` / `NEVER_UPLOAD`** | Only keep in a separate restricted private repo **if licensing explicitly permits**; never push `.exe`/`.dll`/`.rar` |
| `/etc/nginx/sites-available/hag.elsaidy.org`, `sro.elsaidy.org` | 17.5 KB | Nginx site templates | **`TRACK`** *(sanitized copies)* | `jobsro-server/infra/nginx/` |
| `/root/.pm2/dump.pm2` | 9.1 KB | PM2 process dump (may contain env vars!) | **`NEVER_UPLOAD`** | Runtime state |
| `/root/server-backups/*` | 3.4 MB | Pre-deploy rollback backups | **`EXTERNAL_STORAGE`** | Keep locally + encrypted off-VPS |
| `/opt/sro-mobile/unity-app/.git` | *(separate)* | Legacy Unity client repo | *(Leave untouched)* | Already version-controlled separately |

---

## 2. Pre-Commit Secret Audit Flag

`grep -rlE "password|secret|apikey|api_key|private_key|BEGIN.*PRIVATE KEY"` matched `12` filenames in `/opt/sro-mobile/app/server/` (`admin_bildirim.js`, `admin_karakter.js`, `admin_kutuk.js`, `client_endpoints.js`, `config.example.json`, `config.json`, `db.js`, `kalicilik.js`, `routes_auth.js`, `server.js`, `sistem_borsa.js`, `sistem_meslek.js`). Most are expected identifier/redaction code, **not confirmed leaked secrets**, because contents were not dumped. **Mandatory gate before any initial commit:** run `gitleaks detect` across the staged repo clone and manually verify `0` findings.
