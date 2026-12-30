# JOBSRO — System Architecture

**Date:** 2026-12-30  
**Production Host:** `hag.elsaidy.org` (`144.91.120.177`)

```mermaid
flowchart LR
  APK["Android APK v9\n(Godot 4.7.2 ARM64)\ncontent6.gd + PROTO=10"]
  CDN["Nginx + Cloudflare HTTPS\n/godot/production/*.pck.gz\n(10 immutable packs, Range 206)"]
  WS["Node.js v20.20.2 (PM2 sro-mobile)\nserver.js (maxPayload=256KiB)\n23 sistem_*.js modules"]
  SQL["SQL Server 2022\nSRO_VT_ACCOUNT (50)\nSRO_VT_SHARD (210)\nSRO_WEB_GAME (46 + WebCharJob)"]
  APK -->|"HTTPS GET/206 + SHA-256"| CDN
  APK <-->|"WSS /ws JSON {t,d,q} PROTO=10"| WS
  WS <-->|"mssql pooled TX"| SQL
```

## Core Layers
- **Client (`Elsaidysro-android`):** `219` GDScripts, `2` scenes, zero direct PK2 reading; streams `10` immutable `e.gz` packs (`1,040.74 MiB` raw / `727.16 MiB` compressed, `30.13%` saved) via `content6.gd`.
- **Server (`Elsaidysro-server`):** Single-process `10 Hz` game loop (`50` `*.js`, `50,967` lines), `23` modular systems wired via `SISTEM_ADLARI` (`7` with `webBagla` SQL pools + `16` reconstructed/wired):
  - Core: `world.js`, `gameloop.js`, `combat.js`, `bolge.js`, `giris.js`, `bacak.js`, `nav.js`, `terrain.js`, `kalicilik.js`, `routes_auth.js`, `client_endpoints.js`.
  - Gameplay modules: `envanter`, `stat-ustalik`, `dukkan`, `beceri`, `gorev`, `donus-isinlanma`, `banka-depo`, `arayuz-durumu`, `binek-pet`, `parti`, `ticaret`, `tezgah`, `borsa`, `lonca`, `gelistirme`, `meslek` (gathering/crafting), **`job`** (Trader/Hunter/Thief/Caravan), `yerinde-dirilis`, `dirilis-unique`, `kucuk-sistemler`, `market`, `opensro_parity` (+ `sistem_arena.js`), `p16_compat`, `sistem_pvp.js`.
  - Staged (`gh_only`, not active on live): `server/guard/*` (`ELSAIDY GUARD Phase B`).
- **Database (SQL Server 2022):** `SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_WEB_GAME` (incl. `WebCharInventory`, `WebCharInventoryEk`, `WebCharChest`, **`WebCharJob`**).
- **Security & Operations:** `hizKapisi` per-class rate limiter, `maxPayload: 256 KiB` + `ws.on('error')`, JSON fuzz guard, `borsa` mock lockdown, `sistem_pvp.js` fail-closed skill guard, `pm2-root.service` systemd auto-start, timestamped rollback scripts under `/opt/JOBSRO_STAGING/backups/`.
- **Clean-Room Isolation:** `/opt/opensro/repo/` (`621bf13`, `AGPL-3.0-or-later`) is strictly read-only architectural reference and completely isolated from JOBSRO services and DBs.
