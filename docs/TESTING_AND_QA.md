# JOBSRO — Testing & QA Status

> **Updated:** 2026-12-31 · **Client baseline:** APK v11 / `PROTO=10` · **Last reported comprehensive server suite:** Phase 33.

## 1. Automated Server / Protocol Validation

The last reported full `tools/run_jobsro_validation.py` result was **17/17 automated groups PASS** in Phase 33. Phase 39 did not rerun the complete gameplay suite; do not present 17/17 as a fresh Phase 39 execution.

| Test area | Last reported result | Evidence |
|---|---|---|
| Auth / security | PASS | 15/15 security scenarios |
| PvP Cape | PASS | 15/15 two-player WS scenarios |
| PK / Karma | PASS | 16/16 WS + SQL round-trip |
| Return Buff | PASS | 12/12 validation scenarios |
| Hwan / Arena / CTF | PASS | Existing gameplay and WS contract tests |
| Job / P0 guards | PASS | Job lifecycle and mock-deposit hard block |
| Load / stress | PASS | 25 WS clients, 375 requests, 0 errors |
| DB compatibility | PASS | 15/15 compatibility + SQL transaction tests |
| CDN / WebSocket | PASS (at last run) | 11 PCK baseline, HTTPS 200/206, WS 101 / PROTO10 |
| Godot lifecycle | PASS | 11-pack smoke and Phase 33 lifecycle 3/3 |

## 2. Asset Staging QA — Phases 35–39

| Phase | Evidence | Result |
|---|---|---|
| 35 | DDJ, audio conversion and PCK smoke | 32,663 textures, 45 music, 2,159 WAV; 12/12 mount |
| 36 | JMXV conversion, diverse GLB validation | 24/24 representative GLBs; 13/13 mount |
| 37 | OpenGL 4.5 rendered scenes + FX2 | 8 screenshots inspected; 14/14 mount |
| 38 | Actual EntityScript / CharacterScript / equipment / mount / animation / FX2 paths | 4 screenshots inspected; 15/15 mount; nodes_delta=0 |
| 39 | Male/female armor, entities, FX2, combined staging packs | 3 screenshots inspected; 16/16 mount; 826 modelmap keys; nodes_delta=0 |

All asset phases above are **staging**. They are not proof of a production deployment or physical Android acceptance.

## 3. Physical Device QA — Samsung SM-A165F

- **Phase 28 / APK v9:** PASS baseline (Android 17, Mali-G57 MC2, 10/10 then-live packs, 31–34 FPS, approximately 1.70 GB PSS, no crash/ANR reported).
- **APK v10:** NOT TESTED.
- **APK v11:** NOT TESTED.
- **Phase 35–39 additions:** NOT TESTED.
- **Latest device state in Phase 39:** USB disconnected; `adb devices -l` empty.

No new FPS, memory, thermal, crash, or rendering claims are made for the Phase 35–39 assets on the physical phone.

## 4. Release / CI

- APK v11 was previously reported published with matching signing certificate to v9/v10.
- GitHub Actions cloud auto-publish was previously NOT RUN because owner secrets were not configured; direct publisher was used.
- No APK v12 or production PCK promotion occurred in Phases 35–39.

## 5. Required QA for Phase 40

- Unit tests for every server state transition and validation rule.
- SQL transaction tests for purchase, cargo ownership, delivery and reward settlement.
- Replay/idempotency, race, invalid ownership, insufficient gold, disconnect/reconnect, death and zone-change cases.
- Two-player tests covering Trader/Hunter/Thief interactions.
- Client UI contract tests and Godot parse/headless checks.
- Staging only, with rollback artifact and report.
- Physical device acceptance after Samsung A16 reconnects; do not block server-side development on disconnected USB.

- **Phase 40 Live Release QA (`2026-12-31`):** `run_jobsro_validation.py` **`17/17` `ALL_AUTOMATED_PASS` (`23.23s`)**, `16/16` live PCKs, `5/5` new packs HTTPS `200`/`206`/`Range`/`no-CE`, `P40_LIVE_16` PASS (`mm=826, spawns=6/6, caps=0, eq_slots=8, fx=true, node_delta=0`), `APK v12` + `v11` rollback HTTPS `200`. `SM-A165F`: `NOT TESTED` (USB disconnected).

## Phase 40 Hotfix Updater Verification (`2026-12-31`, `APK v13`)
- **Automated live HTTPS updater suite (Godot `4.7.2` headless):** **PASS (`TEST_EXIT=0`)** — `boot.channel=production` with `OS.is_debug_build()=true`, manifest `HTTP 200` (`446 ms`, `16` packs), upgrade delta `5` missing packs (`478,483,862 B`), `P37` full download/SHA-256/mount (`397 ms`), `P38` mid-block truncation + `Range 206` resume/SHA-256/mount (`575 ms`).
- **Published HTTPS checks (`v13`, `latest.apk?vc=13`, `v12` rollback, `releases.json`, `manifest.json`, `health`):** **ALL HTTP 200 PASS**; exact SHA-256 verified.
- **Physical device (`SM-A165F`):** **NOT TESTED** (USB disconnected).

## Phase 41 Job Goods Delivery Verification (`2026-12-31`, `PRODUCTION`)
- **Real-SQL integration & exploit suite (`server/test_job_goods_delivery.mjs`):** **PASS (`8/8` groups, synthetic rows cleaned up)** — p2p trade isolation, safe-zone vs outdoor enforcement, shop/buy/price-spoof validation, same-town resell blocked, restart SQL persistence, concurrent 3× double-delivery blocked + Hunter `15%` escort share, outdoor Thief kill + concurrent 2× pick race + `0.75x` fence sell, Hunter Thief-kill bounty + `60s` owner recovery.
- **Full master validation suite (`tools/run_jobsro_validation.py`):** **PASS (`17/17` groups, `21.86s`)** — including `test_job_and_p0_security.mjs`, `test_load_stress.mjs` (`0` errors, `p95=17.12ms`), `16/16` live packs, `health` `200`, `ws` `101` (`proto=10`), Godot smoke `16/16`.
- **Physical device multi-player QA (`SM-A165F`):** **NOT TESTED** (USB disconnected).
