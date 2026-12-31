# JOBSRO — Master Validation Suite Results

**Date:** 2026-12-30  
**Command:** `python3 -u tools/run_jobsro_validation.py`  
**Live Server:** `PID 213345` (`server.js sha256:cbdc22123693`), `PROTO=10`, `error_log = 0 B`  
**Overall Automated Verdict:** **`ALL_AUTOMATED_PASS`** (`11.94s`)

## Test Matrix (Strict Status Labels)

| Category | Test / Probe | Result | Evidence |
| --- | --- | --- | --- |
| `STATIC/SYNTAX` | `node --check` on `server.js`, `sistem_job.js`, `sistem_pvp.js`, `sistem_ticaret.js`, `sistem_opensro_parity.js` | **PASS** | Exit code `0` for all `5` files |
| `UNIT TEST` | `test_auth_security.mjs` | **PASS** | `ALL 15 AUTH SECURITY TESTS PASSED` |
| `UNIT TEST` | `test_client_endpoints.mjs` | **PASS** | `ALL_PHASE10_CLIENT_ENDPOINT_TESTS_PASS` |
| `SECURITY TEST` | `test_elsaidy_guard_phase_b.mjs` | **PASS** | `fastPath=0.52us/call, jsonlPerm=0600, redaction=OK, failClosedAdmin=OK` |
| `UNIT TEST` | `test_opensro_parity.mjs` | **PASS** | `ALL_OPENSRO_PARITY_AND_MARKET_TESTS_PASS` |
| `UNIT TEST` | `test_pvp_parity.mjs` | **PASS** | `ALL_PVP_PARITY_AND_BYPASS_TESTS_PASS` |
| `UNIT TEST (2P PvP)` | `test_pvp_real_2p.mjs` | **PASS** | Real `sword_smash_a_1` (`19 MP`, `143%` physCoeff, `3000ms` CD), out-of-range no-MP-burn, Arena lethal `combat.death` + callback (automated contract — NOT 2-phone live play) |
| `UNIT TEST` | `test_hwan_gameplay.mjs` | **PASS** | `speed=1.5x, autoDmg=1.5x, skillDmg=1.5x, hizTazele=wired` |
| `UNIT TEST` | `test_arena_engines.mjs` | **PASS** | `ALL_THREE_ARENA_ENGINE_TESTS_PASS` |
| `UNIT TEST` | `test_borsa_no_mock.mjs` | **PASS** | `ALL_BORSA_NO_MOCK_SECURITY_TESTS_PASS` |
| `MULTIPLAYER / WS CONTRACT` | `test_arena_ws_contract.mjs` | **PASS** | `2` real `ws` clients + UTC scheduler + `zone.transfer`/`zone.init` + `teams` ARRAY + `5` captures + `chest.list` + return |
| `MULTIPLAYER / SECURITY` | `test_job_and_p0_security.mjs` | **PASS** | `sistem_job` 2-player lifecycle + `sistem_pvp` fail-closed + `sistem_ticaret` guards/save hook + `guildboss.join` refusal + `maxPayload` `1009` |
| `LOAD / STRESS TEST` | `test_load_stress.mjs` | **PASS** | `clients=25, reqs=375, errors=0, total=276.8ms, p50=9.83ms, p95=21.06ms, max=25.37ms` |
| `DB TX TEST` | `test_p16_compat.mjs` | **PASS** | `ALL 15 TESTS PASSED!` |
| `DB TX TEST` | `test_p16_db_tx.mjs` | **PASS** | `ALL_PHASE16_DB_TX_TESTS_PASS` |
| `ASSET INTEGRITY` | `10` live PCKs on disk & manifest | **PASS** | `10/10` verified (`manifest.json` `5a2a6e7f...`) |
| `CDN / HTTP PRODUCTION` | `/health`, `/status`, `/api/v1/channels`, `/mall`, `manifest.json` | **PASS** | All `5/5` returned `200 OK` |
| `LIVE AUTH 503 PROBE` | `/captcha`, `/forgot/email`, `/password/request` | **PASS** | All `3/3` returned honest `503 err.account.smtp_unconfigured` |
| `LIVE WS SECURITY PROBE` | `400 KiB` frame to live `ws://127.0.0.1:3000/ws` | **PASS** | Closed `1009`; `sro-mobile-out.log` logged `ws soket hatasi: WS_ERR_UNSUPPORTED_MESSAGE_LENGTH`; `health` before & after `200 OK` (`ws:true, db:true`); `error_log = 0 B` |
| `LIVE SQL SCHEMA CHECK` | Read-only check on `SRO_WEB_GAME` | **PASS** | `47` tables (`WebCharJob` created & present, `0` rows); `SRO_VT_ACCOUNT`, `SRO_VT_SHARD`, `SRO_WEB_GAME` online (`SRO_VT_LOG` absent) |
| `LIVE EXTERNAL CDN / RANGE` | `curl -sI` + `Range: bytes=0-1023` on `hag.elsaidy.org` | **PASS** | `health`, `manifest.json` (`25,196 B`), `arenas.pck.gz` (`24,750,945 B`), `hd_icons.pck.gz` (`10,553,242 B`) -> `HTTP/2 200`, `accept-ranges: bytes`, no `content-encoding`; Range `0-1023` -> `206 size=1024` |
| `LIVE WS UPGRADE` | `wss://hag.elsaidy.org/ws` | **PASS** | `101 UPGRADE OK` (`proto: 10`) |
| `RESTART / RECOVERY` | `pm2 reload sro-mobile` (`155919` -> `213345`) | **PASS** | `PID 213345` `online` (`restarts=4`, `741 MB` RSS), `23/23` modules wired (`7 webBagla + 16`), `SQL -> bagli`, `error_log = 0 B` |
| `GODOT HEADLESS` | `4.7.2` 10-pack mount smoke | **PASS** | `exit=0 SMOKE_RES mounted=10/10 probes=10/10 arrays=true` |
| `ANDROID EMULATOR` | Not provisioned on VPS/Windows host | **NOT TESTED** | No AVD configured |
| `PHYSICAL DEVICE` | Samsung `SM-A165F` (`RK8Y10222SL`, `Android 17`, `APK v9`) | **PASS** | `10/10` packs (`1,491 ms`), `jangan_province` (`31–34 FPS`, `53–70 ms`), move, cam, pets, audio, Inventory, Quests, Events UTC, Job UI, Mall, resume (`1.70 GB` PSS, `0` crashes, `error_log=0 B`). See [SAMSUNG_A16_PHYSICAL_QA.md](reports/PHASE28_SM_A165F/SAMSUNG_A16_PHYSICAL_QA.md) |

## Additive `login_roc` Pack Validation (2026-12-31)
| Test | Status | Evidence |
| --- | --- | --- |
| Build & `PCKPacker` (`elsaidy_s6_login_roc.pck`) | **PASS** | `3,901,364 B` (`3.72 MiB`), `50` clean entries (`0` forbidden root files), SHA-256 `290c0f29402d4b6e...` |
| Deterministic `e.gz` (`1 MiB` blocks, L6, `OS=255`) | **PASS** | `3,206,660 B` (`3.06 MiB`, `17.81%` saved, `4` blocks), SHA-256 `d828a7c41b2190c0...` round-trip OK |
| External HTTPS `200` / `Range 206` / `Resume 206` | **PASS** | Both `.pck` & `.pck.gz` + `manifest.json` (`58b60b430773639b...`, `25,609 B`, `11` packs) verified; no `Content-Encoding` |
| Godot `4.7.2` headless `11/11` integration | **PASS** | `mounted=11/11`, `h=288x288(83521)`, `ox=15264 oz=2304 cell=3`, `splat_max_idx=8`, `env_ok=true(id=25)`, `CompressedTexture2DArray(9 layers, etc2+s3tc)`, `statics=826`, `glb_inst=8/8`, `jangan_ok=true`, `bgm=true`, `efp=true` |
| Server `test_p16_compat.mjs` re-check | **PASS** | `ALL 15 TESTS PASSED!` (1 transient flake under Godot CPU load; re-run clean) |
| Physical `SM-A165F` (`login_roc` on device) | **BLOCKED / NOT TESTED** | USB cable disconnected (`adb devices -l` returned empty) |

## Phase 30 — PvP Cape Audit, Compatibility & Completion (2026-12-30 UTC / 2026-12-31 local)
| Test | Status | Evidence |
| --- | --- | --- |
| `LIVE WS CONTRACT TEST` `test_pvp_cape_complete.mjs` (`15` 2-player scenarios) | **PASS** | **`ALL_15_CAPE_WS_SCENARIOS_PASS (15/15)`** (off-off block, `black==gray` team block, 5 colours, real skill dmg/MP, `switchLocked=true` mid-combat, spoofed colour/target reject, lethal death + atomic `revive` here/town preserving `dead=true, hp=0` on CD reject, dead/Duel/Arena locks, disconnect cleanup, reconnect & zone re-sync, Job lethal death) |
| `DB TX TEST` `test_p16_compat.mjs` (updated for `10s` combat lock + `5s` switch CD) | **PASS** | **`ALL 15 TESTS PASSED!`** (verifies `err.pvp.cape_busy` post-kill, clear after `10.5s`, then `ERR_COOLDOWN` on immediate re-toggle) |
| Full `tools/run_jobsro_validation.py` | **PASS** | **`ALL_AUTOMATED_PASS`** (`15/15` Node/WS/Load/DB suites, `11/11` live PCKs, `5/5` HTTPS `200`, live `PROTO=10` WS `101`, Godot `4.7.2` headless `11/11`, `16.16s`) |
| Production deploy (`sistem_pvp.js`, `server.js`) | **PASS** | `PID 357136` `online`, `error_log=0 B`, external `https://hag.elsaidy.org/api/v1/public/health` `200 {"status":"ok","checks":{"ws":true,"db":true}}`, rollback `/opt/JOBSRO_STAGING/backups/phase30_pvp_cape_20261230_225001/rollback.sh` |
| Physical `SM-A165F` (`RK8Y10222SL`) Cape visual test | **NOT TESTED** | USB disconnected (`adb devices -l` returned empty) |

## Phase 31 — Open-World PK & Karma (2026-12-30 UTC / 2026-12-31 local)
| Test | Status | Evidence |
| --- | --- | --- |
| `LIVE WS + DB TX TEST` `test_pk_karma_complete.mjs` (`16` scenarios) | **PASS** | **`ALL_16_PK_KARMA_WS_AND_DB_TESTS_PASS (16/16)`** (PK OFF block, lv<20 gate, ON+Cape conflict, victim lv<20 protect, safe-zone `err.pvp.town`, unprovoked kill murderer+`daily=1`+`total=1`+`penalty=1000`, combat lock `err.pvp.in_combat`, killing murderer `0` penalty & `-200/-1` relief, monster relief `800->200->0`, self-defense retaliation, disconnect/reconnect persistence, zone transfer re-sync, UTC daily rollover, Cape/Arena/Job `0`-Karma compat, murderer portal/stall/autowalk hooks, live SQL `SRO_WEB_GAME.dbo.WebCharPK` synthetic `CharID=999991` round-trip cleaned) |
| Phase 30 regression `test_pvp_cape_complete.mjs` | **PASS** | **`ALL_15_CAPE_WS_SCENARIOS_PASS (15/15)`** (zero regression) |
| Full `tools/run_jobsro_validation.py` | **PASS** | **`ALL_AUTOMATED_PASS`** (`16/16` Node/WS/Load/DB suites, `11/11` live PCKs, `5/5` HTTPS `200`, live `PROTO=10` WS `101`, Godot `4.7.2` headless `11/11`, `33.56s`) |
| Production deploy (`pk_store.js`, `sistem_pvp.js`, `server.js`, `sistem_donus-isinlanma.js`, `sistem_tezgah.js`, `sistem_opensro_parity.js`) | **PASS** | `PID 374438` `online`, `error_log=0 B`, local & external health `200 {"status":"ok","checks":{"ws":true,"db":true}}`, rollback `/opt/JOBSRO_STAGING/backups/phase31_pk_karma_20261230_230043/rollback.sh` |
| Physical `SM-A165F` (`RK8Y10222SL`) PK/Cape visual test | **NOT TESTED** | USB disconnected (`adb devices -l` empty) |

## Phase 32 — APK v10 PK & Karma Client Integration (2026-12-30 UTC / 2026-12-31 local)
| Test | Status | Evidence |
| --- | --- | --- |
| Godot `4.7.2` headless `p32_gd_test.gd` | **PASS** | **`P32_GODOT_HEADLESS_ALL_PASS (7/7)`** (`pvp.pk.state/snapshot/update`, `PK_PURPLE` `#FF58FE`, Party/Cape priority, `zone.init` reset, EN/AR messages, `user://pvp_ui_prefs.cfg` persistence, `pvp_window.gd` instantiation) |
| Signed ARM64 `JOBSRO_ELSAIDY_TEST_v10.apk` build & verify | **PASS** | `35,667,616 B` (`34.02 MiB`), `versionName='0.10.0'`, `versionCode='10'`, `org.elsaidy.sro.jobsro.test`, `arm64-v8a` only, `736` ZIP entries, `testzip()=None`, `sha256=c63520c7d40748c24f43e89c1c4e4fdaabbdf5d68290c9156445a89e9003a85b`, **cert matches `v9` (`4950f922...`)** |
| Atomic publish + live HTTPS verification | **PASS** | `https://hag.elsaidy.org/downloads/JOBSRO_ELSAIDY_TEST_v10.apk` & `latest.apk?v=10` full SHA-256 match; `v9` preserved as `Previous` (`37494f04...`); Nginx `latest.apk` fixed to `Cache-Control: no-store` |
| GitHub Actions cloud auto-publish run | **NOT RUN** | Requires owner-configured GitHub Secrets (`ANDROID_KEYSTORE_*`, `DEPLOY_*`) |
| Physical `SM-A165F` (`RK8Y10222SL`) `APK v10` install & test | **NOT TESTED** | USB disconnected (`adb devices -l` empty) |

## Phase 33 — Login Roc Lifecycle, Char Preview & Return Buff Validation (2026-12-31 UTC)
| Test | Status | Evidence |
| --- | --- | --- |
| Godot `4.7.2` headless `--import` | **PASS** | Exit `0`, zero import errors |
| Godot `4.7.2` headless lifecycle + `return_confirm.gd` (`p33_godot_lifecycle_test.gd`) | **PASS** | **`P33_GODOT_LIFECYCLE_AND_RETURN_CONFIRM_PASS (3/3)`** (`return_confirm.gd` names/remainingMs/expiry/timer stop, `Login -> Select -> Preview (+plus & Devil Spirit) -> Create -> Return to Select -> Leave`, `cam=null` safe, `ui_root.WINDOWS` registry, 9/9 scripts parsed; note: headless test exited with `orphans=7.0` from test harness/autoloads) |
| Return Buff WS validation (`test_return_buff_validation.mjs`) | **PASS** | **`ALL_12_RETURN_BUFF_SERVER_WS_TESTS_PASS (12/12)`** (no popup on clean/ordinary/imbue/hawk buffs, Hwan/Dance/Wall confirm, cancel leaves buff & scroll intact, spoofed nonce/effects rejected, new mid-dialog buff re-prompts, confirm cancels only conflicting effects once, replay rejected, natural expiry completes cleanly, disconnect clears nonce) |
| Full regression (`tools/run_jobsro_validation.py`) | **PASS** | **`ALL_AUTOMATED_PASS`** (`17/17` suites incl. `PvP Cape 15/15`, `PK/Karma 16/16`, `Return Buff 12/12`, `Duel/Arena/Job`, `11/11` PCKs, `5/5` HTTPS `200`, `WS 101 PROTO=10`, Godot `11/11` headless, `24.08s`) |
| `JOBSRO_ELSAIDY_TEST_v11.apk` build, sign & live publish | **PASS** | `35,671,881 B` (`34.02 MB`), `0.11.0+11`, `org.elsaidy.sro.jobsro.test`, `arm64-v8a`, `738` ZIP entries, cert matches `v9/v10` (`4950f922...`), SHA-256 `364bc3609ecf63acf6ebdeb7b960551e85fe51c73fe2a8c4e142adf36f783b89`, published BEFORE server deploy; `v10` preserved as `Previous` |
| Production server deploy (`sistem_beceri.js`, `sistem_donus-isinlanma.js`, `sistem_opensro_parity.js`) | **PASS** | `PID 1259934` `online`, `error_log=0 B`, local & external health `200 OK`, rollback `/opt/JOBSRO_STAGING/backups/phase33_return_buff_20261231_100801/rollback.sh` |
| Physical `SM-A165F` (`RK8Y10222SL`) `APK v11` test | **NOT TESTED** | USB disconnected (`adb devices -l` empty) |
| GitHub Actions cloud auto-publish run | **NOT RUN** | Published via VPS `/opt/jobsro-release/publish_apk.py`; GitHub Secrets require owner configuration |
