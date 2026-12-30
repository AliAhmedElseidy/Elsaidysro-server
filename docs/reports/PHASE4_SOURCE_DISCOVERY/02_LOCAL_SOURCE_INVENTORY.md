# 02 — Local Source Inventory (`Phase 4`)

> **Complete CSV:** [local_source_inventory.csv](file:///opt/JOBSRO_REVERSE_ENGINEERING/PHASE4_SOURCE_DISCOVERY/local_source_inventory.csv).  
> **Rule:** Missing files in a release archive are NOT assumed to prove closed-source rewrites — they may simply be build-time scripts omitted from distribution.

---

## 1. Directory-by-Directory Quantitative Inventory

| Location | `.js` | `.mjs` | `.ts` | `.json` | `.sql` | `.map` (outside `node_modules`) | `.md` | Notes |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| `/opt/sro-mobile/app/server/` *(excl. `node_modules`, `.bak*`, `config.json`)* | **`45`** | **`6`** | **`0`** | **`48`** | **`1`** | **`0`** | **`1`** | `41` identical to upstream + `9` modified + `2` Elsaidy-only (`sistem_pvp.js`, `test_auth_security.mjs`) |
| `PHASE2D_PUBLIC_SERVER_ARTIFACTS/public_source/FORUM-SHARE/server/` | **`44`** | **`5`** | **`0`** | **`0`** | **`1`** | **`0`** | **`0`** | Clean unmodified snapshot (`67/67` SHA-256 verified) |
| `/opt/sro-mobile/downloads/FORUM-SHARE.rar` *(total `21,960` files)* | *(incl. `server/` `59` non-data + `43` `data/`)* | *(5 in `server/`)* | **`0`** *(2,301 inside `node_modules/`)* | *(43+ in `data/`)* | `9` (`QUERY/` + `lonca_sema.sql`) | **`0`** *(2,547 inside `node_modules/`)* | `README.md` + `26` `.en.md` changelogs (`0001..0026`) | **`0` `LICENSE`/`COPYING` files outside `node_modules/`** (`75` inside npm deps) |
| `extracted_windows_client/JOBSRO_pck_files.txt` (`35,212` entries) | **`0`** | **`0`** | **`0`** | data JSONs | **`0`** | **`0`** | `26` `.en.md` changelogs (`0001..0026`) | **Zero leaked server source, SQL, PDB, or debug symbols** |

---

## 2. Version Markers & Debug Metadata (`AUTHORIZED_LOCAL_SOURCE` / `CONFIRMED_PUBLIC_SOURCE`)
- **Server version string:** `/opt/sro-mobile/app/server/server.js:1175`: `const VERSION = '1.0.0-son';`
- **Package metadata:** `package.json`: `"name": "son-server"`, `"version": "1.0.0"`, `"type": "module"`, deps `ws: ^8.18.0`, `mssql: ^11.0.1`.
- **Android / PC client version:** `VERSION="2026.09.03-d640b73"` (`JOBSRO.apk` & `JOBSRO-PC-1.1.4.zip`).
- **Live patch manifest version (Phase 2B passive GET):** `"2026.10.29-p9h440"`.
- **Source maps / TypeScript:** **`0` game-owned `.ts` or `.map` files** anywhere in `FORUM-SHARE.rar`, `/opt/sro-mobile/app/server/`, or `JOBSRO.pck`. (All `2,547` `.map` and `2,301` `.ts` inside `FORUM-SHARE.rar` belong strictly to third-party npm packages in `server/node_modules/`.)

## 3. Referenced External / Unbundled Tooling Files
*(These appear inside comments in `FORUM-SHARE` source files — they are build/setup scripts omitted from the public release, NOT missing runtime server imports!)*

| File Referenced | Cited At | Runtime Impact | Classification |
|---|---|---|---|
| `setup_web_schema.mjs` | `admin_bildirim.js:28` | None (replaced by `DATABASE/QUERY/01..02*.sql`) | `CONFIRMED_PUBLIC_SOURCE` (comment ref) |
| `setup_procs.mjs` | `admin_bildirim.js:29` | None (replaced by `DATABASE/QUERY/05_yordamlar.sql`) | `CONFIRMED_PUBLIC_SOURCE` (comment ref) |
| `gen_itemmap.mjs` | `kalicilik.js:12` | None (output `data/itemmap-tam.json` IS included!) | `CONFIRMED_PUBLIC_SOURCE` (comment ref) |
| `deploy_inventory_109_172.sql` | `kalicilik.js:78` | None (superseded by `06_shard_parite.sql`) | `CONFIRMED_PUBLIC_SOURCE` (comment ref) |
| `CleanDB.sql` | `routes_auth.js:361` | Included as `DATABASE/QUERY/07_bakim_CleanDB.sql` (DANGEROUS wiper) | `CONFIRMED_PUBLIC_SOURCE` |
| **Broken runtime relative imports (`import ... from './...'`)** | All `51` JS/MJS files checked | **`0` missing runtime imports** | `CONFIRMED_PUBLIC_SOURCE` |

## 4. Configuration Files Inventory
- `config.example.json` (`805 B`, `SHA-256` identical to `PHASE2D/configs/config.example.json`) — placeholders `"DEGISTIRIN"` only.
- `config.json` — live runtime config (never opened or printed in this audit).
- `data/sunucu-ayarlari.json` (`144 B`) — live admin override JSON (lacks `hizSiniri`, leaving WS rate limiter in `gozlem: true`!).
- `data/game-config.json` (`2,124 B`) — `tickHz=10`, `bagSlots=32`, `linkdeadGraceMs=15000`, `corpseDespawnMs=6000`.
- `charmap.json`, `itemmap.json`, `world.json`, `zones.json`, and `42` files in `data/` (including `schemas.json`, `items.json`, `skills.json`, `itemstats.json`, `drops.json`, `spawns.json`).
