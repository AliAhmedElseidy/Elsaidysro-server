# Phase 27 — Post-Reboot `sro-mobile` Recovery & Production Activation (Batch A + B)

**Date:** 2026-12-30  
**Target Host:** `hag.elsaidy.org` (`144.91.120.177`)  
**Recovery Verdict:** **`RECOVERY PASS`** (`sro-mobile` online, SQL connected, `/api/v1/public/health` `200`, `pm2-root.service` enabled)  
**Deployment Verdict:** **`PRODUCTION PASS`** (`9/9` packs live, `717.09 MiB` `e.gz`, all external HTTPS `200`/`206`/`SHA-256` checks passed, zero APK/Nginx/DB/OpenSRO changes)

---

## 1. Phase 1 — `sro-mobile` Post-Reboot Recovery (`RECOVERY PASS`)

- **Root cause:** After the VPS reboot (`19:41 CET`), `nginx` and Docker SQL Server (`127.0.0.1:1433`) restarted normally, but **`pm2-root.service` had never been registered with systemd**, so PM2 daemon and `sro-mobile` did not auto-start (causing `/api/v1/public/health` → `502 Bad Gateway`).
- **Pre-recovery inspection:**
  - `/root/.pm2/dump.pm2` (`9,219 B`, `2026-12-24`) contained the valid `sro-mobile` entry (`PWD=/opt/sro-mobile/app/server`).
  - `/root/.pm2/logs/sro-mobile-error.log`: **`0 B` (zero errors)**.
  - Last shutdown before reboot was clean (`18:40:11`).
- **Action taken:**
  1. `pm2 resurrect` → restored `/opt/sro-mobile/app/server/server.js` as `sro-mobile` (PID `19227`, `fork`, `0` restarts, `22/22` modules loaded including `market` and `opensro_parity`, SQL connected `127.0.0.1 / SRO_VT_SHARD`, `6/6` uniques spawned).
  2. Verified `http://127.0.0.1:3000/api/v1/public/health` = **`200`** (`{"status":"ok","checks":{"ws":true,"db":true}}`) and `https://hag.elsaidy.org/api/v1/public/health` = **`200`**.
  3. Configured persistence: `pm2 startup systemd -u root --hp /root` → `/etc/systemd/system/pm2-root.service` (**`enabled`**) + `pm2 save` (saved current `dump.pm2`).
- **Note on pre-reboot Git commit `8f283e1`:** When the VPS rebooted at `~18:41Z` during the hung SSH push, local commit `8f283e1` was lost prior to disk flush (`git log` returned to `840a6b4` and `origin/main` was `840a6b4`). Both the Phase 26 report and this Phase 27 report are committed cleanly once below with zero duplication.

---

## 2. Phase 2 — Production Activation of Batch A + B (`PRODUCTION PASS`)

- **Manifest URL:** `https://hag.elsaidy.org/godot/production/manifest.json`
- **Previous `manifest.json`:** `22,865 B`, SHA-256 `5e81adeed42651060abd0f9ec4f23a6070882897cce8b5b39fc82c5affb776ec`
- **New `manifest.json` (atomic `fsync` + `os.replace()`):** `24,523 B`, SHA-256 **`62fcc53405e3a2eca9fe5519a11e690494884c5985698437e6f68b6be7ce4641`**
- **Schema:** Exact match to existing `shell5.packs[]` entries (`["file", "gz", "sha256", "size"]` with `gz` keys `["block", "file", "gzs", "size"]`); all `7` previous packs and `shell6.base` preserved byte-for-byte.
- **Totals across all `9` live packs (`1` base + `8` `shell5.packs`):**
  - Raw: `1,080,126,488 B` (**`1,030.09 MiB`**)
  - Compressed (`e.gz`, `L6 / 1 MiB`): `751,927,287 B` (**`717.09 MiB`**)
  - Overall savings: **`30.39%`** (`+39.77 MiB` raw / **`+31.74 MiB` `e.gz`** delta)

### Deployed Files (`/var/www/godot/production/`, `chmod 644`)
| File | Size | SHA-256 |
|---|---:|---|
| `elsaidy_s6_p25_detail_fx.pck` | `8,813,860 B` | `69562624709ebda180337d8ac03467c5c5f7e0127c9d087d64839256e6c98d5b` |
| `elsaidy_s6_p25_detail_fx.pck.gz` | `8,535,746 B` | `f99bf71ed0f3fbe007f347725ef85195bef13b386103ab423f93accfb81abfe8` |
| `elsaidy_s6_p25_arenas.pck` | `32,887,748 B` | `8817b870d40470f99edc526f7877dee91799dfb7cc19c2eb64be80d60ca99f03` |
| `elsaidy_s6_p25_arenas.pck.gz` | `24,750,945 B` | `fc7c82f247427674b70d47b20e0f99309cf3751f680bdb7452a5eb84964b3d9e` |

---

## 3. External Live Verification Results (via Cloudflare from Outside VPS)

| Target | Test | Result |
|---|---|---|
| `manifest.json` | `GET` | **`200 OK`**, `len=24,523`, SHA-256 `62fcc534...`, `9` packs |
| `elsaidy_s6_p25_detail_fx.pck.gz` | Full `GET` | **`200 OK`**, `Content-Length: 8535746`, `Accept-Ranges: bytes`, **NO `Content-Encoding`**, SHA-256 **`f99bf71e...` OK** (`cf=MISS` on first pull) |
| `elsaidy_s6_p25_detail_fx.pck.gz` | `Range: bytes=0-1023` | **`206 Partial Content`**, `bytes 0-1023/8535746`, NO `Content-Encoding`, `1,024 B` |
| `elsaidy_s6_p25_detail_fx.pck.gz` | `Range: bytes=4083069-` | **`206 Partial Content`**, `bytes 4083069-8535745/8535746`, NO `Content-Encoding`, `4,452,677 B` |
| `elsaidy_s6_p25_arenas.pck.gz` | Full `GET` | **`200 OK`**, `Content-Length: 24750945`, `Accept-Ranges: bytes`, **NO `Content-Encoding`**, SHA-256 **`fc7c82f2...` OK** (`cf=MISS` on first pull) |
| `elsaidy_s6_p25_arenas.pck.gz` | `Range: bytes=0-1023` | **`206 Partial Content`**, `bytes 0-1023/24750945`, NO `Content-Encoding`, `1,024 B` |
| `elsaidy_s6_p25_arenas.pck.gz` | `Range: bytes=9327832-` | **`206 Partial Content`**, `bytes 9327832-24750944/24750945`, NO `Content-Encoding`, `15,423,113 B` |
| All `9` raw `.pck` files | `HEAD` | **`9/9` `HTTP 200 OK`** with exact `Content-Length` |
| `https://hag.elsaidy.org/api/v1/public/health` | `GET` | **`200 OK`** `{"status":"ok","checks":{"ws":true,"db":true}}` |

---

## 4. Safety, Backup & Rollback

- **Backup directory:** `/opt/JOBSRO_STAGING/backups/phase27_prod_20261230_185056/`
  - Contains `manifest.json` (`5e81adee...`), `sha256_before.txt`, and `rollback.sh` (`chmod 700`).
- **Rollback command (zero files deleted; atomically restores previous `manifest.json`):**
  ```bash
  /opt/JOBSRO_STAGING/backups/phase27_prod_20261230_185056/rollback.sh
  ```
- **Unchanged production components verified:**
  - `JOBSRO_ELSAIDY_TEST_v9.apk`: `37494f046fa272c6174f21cccd81007322f6412d8b7440973c6f8e13125de64b` (**UNCHANGED**, zero rebuild)
  - `Nginx` config: **UNCHANGED** (existing `\.pck(\.gz)?$` location served both new packs cleanly; zero post-boot errors after `19:49:12`)
  - `PM2 sro-mobile`: PID `19227`, `online`, `0` restarts, `sro-mobile-error.log` = `0 B`
  - `sistem_market.js` (`27,150 B`), `sistem_pvp.js` (`20,028 B`), `sistem modulu: 22/22`, `SQL bagli -> 127.0.0.1 / SRO_VT_SHARD`
  - `/opt/opensro/repo/`: `## main...origin/main` (**UNCHANGED**)
  - Disk: `193G` total, `183G` used, **`9.8G` free (`95%`)**
- **Not tested:** Real-device `SM-A165F` gameplay inside the 3 new arenas (`ctf`, `survival_colosseum`, `sook_ctf`).
