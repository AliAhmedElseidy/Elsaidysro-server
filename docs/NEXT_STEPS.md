# Next Steps (Synced with Phase 23 `UPDATED_MASTER_ROADMAP.md`)

1. **`M0` — Owner Actions & Disk Relief (URGENT):**
   - Back up `/opt/JOBSRO_BUILD/elsaidy_jobsro_test.keystore`, `config.json`, and SQL `.bak` files to encrypted off-VPS storage.
   - Relieve VPS disk (`/dev/sda1` at `95%`, `12G` free): archive/prune legacy `/opt/sro-mobile/app/client/assets/packs/` (`2.54 GiB`) and obsolete staging artifacts after verification.
   - Authenticate `gh auth login` on owner machine and upload `v7`, `v8`, and `v9` APKs + `elsaidy_s6_phase16_stabilization.pck` to `AliAhmedElseidy/Elsaidysro-releases` (`RELEASE_HISTORY.md`).
   - Enable branch protection on `main` and add Actions signing secrets (`ANDROID_KEYSTORE_B64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEYSTORE_PASS`) if CI-signed APKs are desired.

2. **`M1` — Real-Device `SM-A165F` Acceptance Gate (`v9`):**
   - Install `JOBSRO_ELSAIDY_TEST_v9.apk` (`0.9.0+9`) with live `manifest.json` (`7` PCKs) and test: login, 5-province `hot-swap`, water/ice `move.json`, **PvP Cape window**, **Market escrow**, `friend/block`, `pause/resume`, RAM/FPS, and peak WS rates per `rateClass`.

3. **`M2` — Deploy `ELSAIDY GUARD Phase B` (Monitor-Only):**
   - Deploy `server/guard/*` (`gh_only=7`) behind monitor-only flag, set `hizSiniri` thresholds from `M1`, and enforce `safe-areas.json` town-drop check. Zero APK rebuild.

4. **`M3` — Asset Pipeline & Incremental Download Upgrade (**Phase 24 M1 PoC PASSED** — awaiting approval for R2):**
   - Verified `content6.gd:267` `e.gz` block-gzip (`28.18%` saved on `phase9_core_assets.pck`), `Range 206` mid-block resume, negative `range ignored`, `SHA-256`, and Godot `4.7.2` restart/mount (`0` reqs, `5/5` assets). See [PHASE24_M1_CDN_POC_REPORT.md](reports/PHASE24_CDN_POC/PHASE24_M1_CDN_POC_REPORT.md).
   - **Phase 24 M2 Benchmark PASSED:** Recommended **`L6 / 1 MiB` (`mtime=0, OS=255`)** across all 7 packs (`990.32 -> 685.35 MiB`, **`30.80%` saved**). Upload pack-by-pack (peak `312.3 MiB` temp disk) once R2 is approved. See [PHASE24_M2_SEVEN_PACK_BENCHMARK.md](reports/PHASE24_CDN_POC/PHASE24_M2_SEVEN_PACK_BENCHMARK.md).
   - **Phase 24 M3-LOCAL PASSED:** All 7 `.pck.gz` built & verified end-to-end through unmodified `content6.gd` in Godot `4.7.2` (`24.07 s`, mid-file `Range 206` resume, `7/7` mounted on restart in `270 ms` with `0` HTTP calls). Ready for either scoped Nginx `e.gz` rollout OR `M3-A` R2 upload. See [PHASE24_M3_LOCAL_DELIVERY_REPORT.md](reports/PHASE24_CDN_POC/PHASE24_M3_LOCAL_DELIVERY_REPORT.md).
   - **Phase 24 Production Activation LIVE (`PRODUCTION PASS`):** `7/7` `.pck.gz` live on `https://hag.elsaidy.org/godot/production/` (`manifest.json` `5e81adee...`, **`685.35 MiB`**, `30.80%` saved, `6/7` Cloudflare `HIT`, zero APK rebuild). Rollback: `/opt/JOBSRO_STAGING/backups/phase24_prod_20261230_180602/rollback.sh`. See [PHASE24_PRODUCTION_ACTIVATION_REPORT.md](reports/PHASE24_CDN_POC/PHASE24_PRODUCTION_ACTIVATION_REPORT.md).
   - Add `jobsro_asset_ledger.json`, `codeStamp`, and `(size, mtime) -> sha256` hash cache to offline PCK build scripts.
   - Activate `e.gz` `4 MiB` block-gzip (already supported by `content6.gd:267`) and move immutable PCKs to **Cloudflare R2** (ensure NO `Content-Encoding` on `.pck`/`.bgz` so `HTTP 206 Range` stays exact!).
   - Target clean-install download ≤ `350 MiB` (`core-base` + `province-jangan`), keeping `v7`/`v8`/`v9` `Shell 6` backward-compatible.

5. **`M4`–`M6` — Repair Button, On-Demand Zones, `PROTO=10` Gaps & Content Parity:**
   - `M4`: Settings `Verify / Repair Game Files` (full SHA-256 re-check) + on-demand province/arena downloads (`ctf`, `survival_colosseum`, `sook_ctf`).
   - `M5`: Wire `Hwan` speed/damage boost into `gameloop.js`/`combat.js`, move `sistem_borsa.js` escrow to SQL, close prioritized remainder of `44` deferred `PROTO=10` messages.
   - `M6`: Audit `nav_p8.bin` vs `nav.gd`, evaluate `15` special maps and selective `.ban`→`BSK` retargeting, unify server/client data catalogs with a CI diff gate.

See full details in [UPDATED_MASTER_ROADMAP.md](reports/PHASE23_UNIFIED_ASSET_ARCHITECTURE/UPDATED_MASTER_ROADMAP.md).

6. **Phase 25 Content Gap Audit COMPLETE (`READ-ONLY`):**
   - Execute **`Batch A`** (`elsaidy_s6_p25_detail_fx.pck`, `~14.5 MiB` raw / `~8–10 MiB` `e.gz`: `381` `map/detail` + `2,636` `fx/effects` + checked `61` `vfx`) in isolated staging using `content6.gd` + `e.gz` (`L6 / 1 MiB`), then **`Batch B`** (`ctf`, `survival_colosseum`, `sook_ctf`). See [PHASE25_VSRO_1188_CONTENT_GAP_REPORT.md](reports/PHASE25_CONTENT_GAP/PHASE25_VSRO_1188_CONTENT_GAP_REPORT.md).

7. **Phase 26 + Phase 27 LIVE (`RECOVERY PASS` / `PRODUCTION PASS`):**
   - `sro-mobile` recovered post-reboot with `pm2-root.service` enabled (`pm2 startup systemd` + `pm2 save`).
   - Batch A (`elsaidy_s6_p25_detail_fx.pck`) + Batch B (`elsaidy_s6_p25_arenas.pck`) deployed LIVE (`manifest.json` `62fcc534...`, **`9` packs**, **`717.09 MiB` `e.gz`**, zero APK/Nginx rebuild). Rollback: `/opt/JOBSRO_STAGING/backups/phase27_prod_20261230_185056/rollback.sh`.
   - Reports: [Phase 26](reports/PHASE26_BATCH_AB/PHASE26_BATCH_AB_IMPLEMENTATION_REPORT.md) · [Phase 27](reports/PHASE27_PRODUCTION/PHASE27_PRODUCTION_ACTIVATION_REPORT.md).
   - Next: real-device `SM-A165F` test (including `ctf`, `survival_colosseum`, `sook_ctf`), then plan `Batch C` (`12` special maps) and `Batch D` (`1,738` `@2x` icons).

8. **Master Completion Status (2026-12-30):**
   - **Done & LIVE:** `Hwan / Berserk` `1.5×` speed + auto/skill damage + `hizTazele` (rollback: `/opt/JOBSRO_STAGING/backups/master_hwan_20261230_192237/rollback.sh`).
   - **Automated suite:** `python3 tools/run_jobsro_validation.py` (`ALL_AUTOMATED_PASS`).
   - **Awaiting user action/approval:** (a) attach `SM-A165F` (`adb`) for Phase 28 real-device test; (b) approve deploying `Batch D` (`elsaidy_s6_p25_hd_icons.pck`, `+10.06 MiB` `e.gz`); (c) off-VPS backup + disk relief (`95%` full).
   - Full backlog: [MASTER_COMPLETION_BACKLOG_AND_REPORT.md](reports/MASTER_COMPLETION/MASTER_COMPLETION_BACKLOG_AND_REPORT.md).

9. **Arena / CTF UTC Scheduler & Contract Fix LIVE (2026-12-30):**
   - Deployed `sistem_arena.js`, `sistem_opensro_parity.js`, and `server.js` (`arenaZoneTransfer`) atomically (`PID 155919`, `error_log` delta `0 B`, rollback: `/opt/JOBSRO_STAGING/backups/arena_sched_20261230_202751/rollback.sh`).
   - Validation: `python3 -u tools/run_jobsro_validation.py` → **`ALL_AUTOMATED_PASS`** (`11/11` incl. `test_arena_ws_contract.mjs` real 2-client WS E2E).
   - Zero APK v9 rebuild or `manifest.json` change required (`10` packs, `5a2a6e7f...`).
   - Next: verify Events UI registration button, match start, and `ctf_arena`/`sook_ctf`/`survival_colosseum` entry on physical `SM-A165F` (**currently `NOT TESTED`**), plus VPS disk relief (`95%` full).
   - Report: [ARENA_CTF_SCHEDULER_FIX_REPORT.md](reports/MASTER_COMPLETION/ARENA_CTF_SCHEDULER_FIX_REPORT.md).

10. **Master Audit P0/P1 & Job Engine LIVE (2026-12-30):**
    - Deployed `server.js`, `sistem_job.js`, `sistem_pvp.js`, `sistem_ticaret.js`, `sistem_opensro_parity.js` (`PID 213345`, `741 MB` RSS, `error_log = 0 B`, `WebCharJob` present in `SRO_WEB_GAME`, rollback: `/opt/JOBSRO_STAGING/backups/master_p0p1_20261230_210754/rollback.sh`).
    - Validation: `13/13` `ALL_AUTOMATED_PASS` incl. `test_job_and_p0_security.mjs` & `test_load_stress.mjs` (`25` WS clients, `375` reqs, `0` errors, `p95=21.06ms`), live `400 KiB` -> `1009` probe, external CDN `200`/`206`.
    - Functional score: **`79.0%`** (`30` complete, `19` partial, `1` missing across `50` systems).
    - Docs: [MASTER_FEATURE_MATRIX.md](MASTER_FEATURE_MATRIX.md) · [OPEN-SRO_COMPARISON.md](OPEN-SRO_COMPARISON.md) · [KNOWN_ISSUES.md](KNOWN_ISSUES.md) · [MASTER_TEST_RESULTS.md](MASTER_TEST_RESULTS.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [ROADMAP.md](ROADMAP.md).
    - Next: `SM-A165F` physical test (**`NOT TESTED`**), VPS disk relief (`95%`), Job goods `trade.*` route, PK/Karma, SMTP credentials.

11. **Phase 28 — Real Samsung `SM-A165F` Physical QA PASS (2026-12-31):**
    - Verified `APK v9` (`37494f04...`) on `RK8Y10222SL` (`Android 17`, Vulkan `1.3.303`, `Mali-G57 MC2`, `10/10` packs `1,491 ms`, `31–34 FPS`, `1.70 GB` PSS, `0` crashes, server `error_log = 0 B`).
    - Confirmed live: Char Select, Jangan entry, joystick movement, camera, `pet_wolf`/Rabbit, `jangan_field` music, Inventory (`Batch D`), Quests, Events UTC scheduler (`Next in 15:59`), Job UI (`job.info`), Item Mall, and background/resume.
    - Real findings logged (`char 3` `MaxStack` backup log every `10s`, `26` missing FX JSONs, `396` `invalid UID` warnings, Job/Inventory/Quest TR/EN P3 polish, `0` Arabic strings).
    - Report: [SAMSUNG_A16_PHYSICAL_QA.md](reports/PHASE28_SM_A165F/SAMSUNG_A16_PHYSICAL_QA.md).

12. **Baseline Continuation LIVE (2026-12-31):** Real `getSkillDef` + out-of-range MP-burn fix deployed (`rollback: /opt/JOBSRO_STAGING/backups/pvp_skills_20261230_221634/rollback.sh`, `14/14` `ALL_AUTOMATED_PASS`). `login_roc` root cause confirmed (needs additive zone export from already-extracted `Map.pk2` `188–190×100–102`). **Single next highest-priority task:** owner-approved VPS disk relief (`95%`, `9.7G` free) before building the additive `login_roc` pack and running an active-window 2-player Arena/PK match.

13. **Additive `login_roc` Pack LIVE (2026-12-31):** Deployed `elsaidy_s6_login_roc.pck` (`3.72 MiB` / `3.06 MiB` `e.gz`, `11` total packs, `manifest.json` `58b60b430773639b...`, rollback `/opt/JOBSRO_STAGING/backups/login_roc_prod_20261230_223240/rollback.sh`). External `200`/`206`/SHA-256 and Godot `4.7.2` headless `11/11` integration PASS. **Remaining:** reconnect `SM-A165F` via USB to visually test Roc Mountain login + `43s` camera + `roc_bgm_total.ogg` + `jangan_province` entry; owner VPS disk relief (`95%`).

14. **Phase 30 — PvP Cape Audit, Compatibility & Completion LIVE (2026-12-30 UTC):** Deployed `sistem_pvp.js` + `server.js` (`PID 357136`, `error_log=0 B`, rollback `/opt/JOBSRO_STAGING/backups/phase30_pvp_cape_20261230_225001/rollback.sh`). `15/15` `ALL_AUTOMATED_PASS` (`test_pvp_cape_complete.mjs` `15/15`, `test_p16_compat.mjs` `15/15`). **Next:** Reconnect Samsung `SM-A165F` for physical Cape + `login_roc` validation, then proceed to open-world PK/Karma and Job goods `trade.*` caravan delivery.

15. **Phase 31 — Open-World PK & Karma Server LIVE (2026-12-30 UTC):** Deployed `pk_store.js`, `sistem_pvp.js`, `server.js`, `sistem_donus-isinlanma.js`, `sistem_tezgah.js`, `sistem_opensro_parity.js` (`PID 374438`, `error_log=0 B`, rollback `/opt/JOBSRO_STAGING/backups/phase31_pk_karma_20261230_230043/rollback.sh`). `16/16` `ALL_AUTOMATED_PASS`. **Next:** Reconnect Samsung `SM-A165F` for real-device QA (`login_roc` + Phase 30 Cape + Phase 31 murderer toast checks), then implement Job goods `trade.*` caravan delivery or plan `APK v10` (`pvp.pk.*` UI + `PK_PURPLE` name colour + Arabic UI).

16. **Phase 32 — APK v10 LIVE (`0.10.0+10`):** Connect Samsung `SM-A165F`, install `JOBSRO_ELSAIDY_TEST_v10.apk` over `v9`, verify PK ON/OFF, Murderer badge, `#FF58FE` purple nameplate, EN/AR rendering, reconnect, zone change, safe zones, and Phase 30 Cape compatibility. Optionally purge Cloudflare cache for bare `/downloads/latest.apk` and configure GitHub Actions Secrets.

17. **Phase 33 — APK v11 LIVE (`0.11.0+11`):** Connect Samsung `SM-A165F`, install `v11` over `v10`/`v9`, verify Login Roc across Login/Select/Create, `+plus` & Devil Spirit preview, camera/audio handoff into Jangan, and `return.confirm` dialog with Berserk/Dance/Wall. Server rollback: `/opt/JOBSRO_STAGING/backups/phase33_return_buff_20261231_100801/rollback.sh`.
