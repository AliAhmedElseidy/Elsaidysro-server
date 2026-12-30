# JOBSRO — Master Completion Backlog & Engineering Report

**Date:** 2026-12-30  
**Target:** `https://hag.elsaidy.org` (`144.91.120.177`, Node.js `v20.20.2`, `PROTO=10`, SQL Server 2022, Godot `4.7.2` ARM64 `v0.9.0+9`)  
**Companion Docs:** [OPENSRO_VSRO_JOBSRO_COMPARISON.md](OPENSRO_VSRO_JOBSRO_COMPARISON.md) · [VSRO_1188_ASSET_LEDGER_SUMMARY.md](VSRO_1188_ASSET_LEDGER_SUMMARY.md)

---

## 1. Actual Current Project State (Verified Directly — Zero Blind Assumptions)
- **Backend Live ↔ Repo:** `PM2 sro-mobile` PID **`67117`** (`online`, `0` errors, `pm2-root.service` **`enabled`** after Phase 27 recovery). Live `/opt/sro-mobile/app/server/` matches `Elsaidysro-server/server/` (`same=107, diff=0` before this phase's 5-file Hwan fix; `gh_only=7` = `guard/*` + 3 tests, plus new `test_hwan_gameplay.mjs`).
- **Databases (SQL Server 2022, verified read-only):**
  - `SRO_VT_ACCOUNT`: `ONLINE` (compat `100`, `50` tables, `97` procs, `8` funcs; `TB_User: 2`)
  - `SRO_VT_SHARD`: `ONLINE` (compat `100`, `210` tables, `383` procs, `9` funcs; `_Char: 4`, `_RefObjCommon: 35,818`, `_RefSkill: 33,787`, `_RefQuest: 1,041`)
  - `SRO_WEB_GAME`: `ONLINE` (compat `160`, `46` tables, `42` procs; `WebMarketListing: 1`, `WebCharInventory: 44`, `WebExchangeOrder: 0`, `WebSession: 35`)
  - *(Note: `SRO_VT_LOG` is **NOT** attached/present in this SQL Server instance.)*
- **Live CDN (`https://hag.elsaidy.org/godot/production/`):** **`9` immutable `GDPC v4` packs** (`35,248` unique paths, `1,030.09 MiB` raw / **`717.09 MiB` `e.gz`**, `30.39%` saved; `manifest.json` SHA-256 **`62fcc53405e3a2eca9fe5519a11e690494884c5985698437e6f68b6be7ce4641`**).
- **Android Client (`APK v9`, UNCHANGED):** `JOBSRO_ELSAIDY_TEST_v9.apk` (`v0.9.0+9`, `org.elsaidy.sro.jobsro.test`, `35,642,710 B`, SHA-256 `37494f046fa272c6174f21cccd81007322f6412d8b7440973c6f8e13125de64b`).
- **OpenSRO Reference (`/opt/opensro/repo/`, UNTOUCHED):** `main` commit `621bf13bf54ab1a61212de8d35eb6431d28eaa37`, **`AGPL-3.0-or-later`** — architectural reference ONLY, zero AGPL code copied.
- **VPS Disk:** `/dev/sda1` `193G` total, `183G` used, **`~9.7G` free (`95%`)**.

---

## 2. Master Implementation Backlog (Single Source of Truth)

| Priority | Exact File(s) | Problem | Change Made / Required | Test | Status |
|---|---|---|---|---|---|
| **P0** | `server.js`, `sistem_binek-pet.js`, `sistem_opensro_parity.js`, `gameloop.js`, `sistem_beceri.js` | `Hwan / Berserk` activated timer & glow with **0× speed and 0× damage** (`gameloop.js`/`combat.js`/`oyuncuHizi` never called `hwanCarpan`) | Wired `hwanCarpan(ws)` (`1.5×`) into `oyuncuHizi(ws)`, `hizTazele(ws)` (ON+expiry live `selfSpeed`), `#hasarUygula` (auto dmg), and `vurusUygula` (skill dmg) | `test_hwan_gameplay.mjs` + live reload `error_delta=0 B` | **`DONE & LIVE`** (rollback ready) |
| **P0** | `server/test_p16_compat.mjs` | Failed (`actual: 'gray', expected: 'none'`) because Phase 22 added 5s `CAPE_SWITCH_CD_MS` | Preserved 5s anti-abuse cooldown; updated test to verify BOTH `ERR_COOLDOWN` block and clearing cape after `5.5s` | `test_p16_compat.mjs` (`15/15 PASS`) | **`DONE`** |
| **P1** | `tools/run_jobsro_validation.py` | No single repeatable validation suite distinguishing unit/DB/HTTP/WS/headless/physical-device | Built repeatable runner checking all `8` Node suites, `9/9` PCKs, `5/5` HTTPS endpoints, `wss://hag.elsaidy.org/ws` `PROTO=10`, and Godot `4.7.2` `9`-pack smoke | `ALL_AUTOMATED_PASS` (`12.26 s` post-deploy) | **`DONE`** |
| **P1** | `/opt/JOBSRO_STAGING/asset_ledger/jobsro_asset_ledger.csv` | Missing machine-readable vSRO 1.188 asset ledger vs 9 live PCKs | Generated `86,657`-row CSV (`10.55 MiB`, VPS-only) + summary JSON (`Music.pk2` `38/45`, `8/8` PC-client zones live) | Verified exact counts & `0` copyrighted files in Git | **`DONE`** |
| **P2** | `/opt/JOBSRO_STAGING/phase25_batch_d/elsaidy_s6_p25_hd_icons.pck{,.gz}` | `1,430` missing `@2x` HD UI/PvP icons (`1,421` `ui/hd`, `9` `ui/pvp`) | Recovered `1,430/1,430`, re-imported lossless Android-universal (`0` `.s3tc`, `0` overlaps), `10.65 MiB` / **`10.06 MiB` `e.gz`** | `T10_RES mounted=10/10 icons=5/5` (`imp_errs=0`, `exp_errs=0`) | **`STAGING PASS`** (awaiting deploy approval) |
| **P1** | Real `SM-A165F` (`ADB`) | No physical Android device / `adb` attached | Connect `SM-A165F` (USB or Wireless Debugging) and run Phase 28 real-device checklist | `PHYSICAL DEVICE TEST` | **`BLOCKED / NOT TESTED`** |
| **P2** | `server/guard/*` (`gh_only=7`) | Monitor-only `ELSAIDY GUARD Phase B` tested but not enabled on live | Deploy behind monitor-only flag + set `hizSiniri` after `SM-A165F` WS baseline | `test_elsaidy_guard_phase_b.mjs` (`PASS`) | **`REPO_READY`** |
| **P2** | `world.json`, `sistem_opensro_parity.js:580` | `ctf`, `survival_colosseum`, `sook_ctf` client assets LIVE, but server has only 5 provinces & returns `err.event.closed` | Build server zone entries (`world.json`) + match state machines (CTF flags, Survival timer, rewards) | Pending arena E2E | **`GAP`** |
| **P3** | `sistem_borsa.js` | RAM escrow (`WebExchangeOrder rows=0`) + `mockDeposit`/`mockWithdraw` | Migrate exchange order book to SQL `Transaction` against existing `WebExchangeOrder`/`WebExchangeTrade` | Needs staging DB test | **`GAP`** |
| **P3** | `server/kalicilik.js` | Avatars stored in `WebCharInventory` instead of `_InventoryForAvatar` | Versioned idempotent migration + staging DB test before touching `_InventoryForAvatar` | Needs staging DB copy | **`GAP`** |
| **P3** | `server/routes_auth.js` | 3 missing REST routes (`captcha`, `forgot/email`, `password/request`) | Requires SMTP decision/provider | N/A | **`BLOCKED (SMTP)`** |
| **P3** | `12` metadata-only zones in `data/zones.json` | Not present in `JOBSRO-PC-1.1.4/JOBSRO.pck` | Offline pipeline from `extracted_pk2/Map/` (`.m`/`.nvm`/`.o2` → `zones/*/`) | Pending pipeline | **`BLOCKED (OFFLINE EXPORT)`** |
| **P4** | `server/data/` (`44` deferred `PROTO=10` msgs) | Job/Caravan (`15`), Market v2 (`8`), Events/CTF (`4`), Auto-Walk/Trace (`4`), Avatar/Devil/Hwan (`5`), Loadouts (`3`), etc. | Implement prioritized subsets without breaking `v9` APK contract | Per-feature tests | **`GAP`** |
| **P4** | VPS Disk (`95%` used, `~9.7G` free) | Low headroom for large future builds/backups | Owner archives/prunes obsolete staging builds & legacy `/opt/sro-mobile/app/client/assets/packs/` (`2.54 GiB`) after encrypted off-VPS backup | `df -h /` | **`URGENT OWNER ACTION`** |

---

## 3. Repeatable Automated Test Matrix (Post-Deploy Results — `2026-12-30T19:22Z`)

| Layer | Check | Result | Evidence |
|---|---|---|---|
| **UNIT TEST** | `test_auth_security.mjs` | **`PASS`** | `ALL 15 AUTH SECURITY TESTS PASSED` |
| **UNIT TEST** | `test_client_endpoints.mjs` | **`PASS`** | `ALL_PHASE10_CLIENT_ENDPOINT_TESTS_PASS` |
| **UNIT TEST** | `test_elsaidy_guard_phase_b.mjs` | **`PASS`** | `fastPath=0.50us/call, jsonlPerm=0600, redaction=OK, failClosedAdmin=OK` |
| **UNIT TEST** | `test_opensro_parity.mjs` | **`PASS`** | `ALL_OPENSRO_PARITY_AND_MARKET_TESTS_PASS` |
| **UNIT TEST** | `test_pvp_parity.mjs` | **`PASS`** | `ALL_PVP_PARITY_AND_BYPASS_TESTS_PASS` |
| **UNIT TEST** | `test_hwan_gameplay.mjs` (**NEW**) | **`PASS`** | `speed=1.5x, autoDmg=1.5x, skillDmg=1.5x, hizTazele=wired` |
| **DB TX TEST** | `test_p16_compat.mjs` (updated) | **`PASS`** | `ALL 15 TESTS PASSED!` (incl. 5s `ERR_COOLDOWN` + clear + live `WebFriends` persistence) |
| **DB TX TEST** | `test_p16_db_tx.mjs` | **`PASS`** | `ALL_PHASE16_DB_TX_TESTS_PASS` (real SQL rollback on synthetic ID `999998`, `WebExchangeOrder rows=0`) |
| **PRODUCTION DISK/MANIFEST** | All `9` live PCKs SHA-256 + `.pck.gz` | **`PASS`** | `9/9` verified against `manifest.json` (`62fcc534...`) |
| **PRODUCTION HTTP TEST** | `health`, `status`, `/api/v1/channels`, `mall`, `manifest.json` | **`PASS`** | `5/5` `HTTP 200 OK` |
| **LIVE WS TEST** | `wss://hag.elsaidy.org/ws` | **`PASS`** | `101 UPGRADE OK`, `hello={"t":"hello","d":{"worldId":"world1","proto":10,...}}` |
| **HEADLESS TEST** | Godot `4.7.2` 9-pack smoke | **`PASS`** | `exit=0 SMOKE_RES mounted=9/9 probes=10/10 arrays=true` |
| **HEADLESS TEST** | Godot `4.7.2` 10-pack Batch D staging | **`PASS`** | `T10_RES mounted=10/10 icons=5/5` |
| **EMULATOR TEST** | Android emulator | **`NOT TESTED`** | None installed on host/VPS |
| **PHYSICAL DEVICE TEST** | Samsung `SM-A165F` (`ADB`) | **`NOT TESTED`** | No `adb` / USB device attached |

---

## 4. Production Changes & Rollback References
- **Hwan / Berserk fix deployed (`2026-12-30T19:22:47Z`):** `server.js`, `sistem_binek-pet.js`, `sistem_opensro_parity.js`, `gameloop.js`, `sistem_beceri.js` → `PM2 sro-mobile` PID **`67117`**, `health=200 db:true`, `error_log_delta_bytes=0`.
  - Rollback: `/opt/JOBSRO_STAGING/backups/master_hwan_20261230_192237/rollback.sh`
- **Phase 27 CDN activation rollback (unchanged):** `/opt/JOBSRO_STAGING/backups/phase27_prod_20261230_185056/rollback.sh`
- **Untouched:** `manifest.json` (`62fcc534...`), `9` live PCKs, `JOBSRO_ELSAIDY_TEST_v9.apk` (`37494f04...`), `Nginx`, SQL schemas/data, `/opt/opensro/repo/`.

---

## 5. Exact Next Actions Requiring User Involvement
1. **Attach `Samsung SM-A165F` (USB Debugging or Wireless Debugging + `adb`)** — unlocks Phase 28 real-device testing (FPS/RAM, touch controls, `Hwan 1.5×`, `PvP Cape`, `Market`, `ctf`/`survival_colosseum`/`sook_ctf`).
2. **Approve deploying `Batch D` (`elsaidy_s6_p25_hd_icons.pck`, `+10.06 MiB` `e.gz`, `1,430` missing `@2x` HD UI/PvP icons)** — already built, verified, and `10/10` mount-tested in staging (zero APK rebuild).
3. **Owner ops & security:** Back up `elsaidy_jobsro_test.keystore`, `config.json`, and SQL `.bak` off-VPS; authorize pruning obsolete staging archives to relieve `95%` disk usage; upload `v7`/`v8`/`v9` APK binaries to `Elsaidysro-releases` via `gh auth login`.
