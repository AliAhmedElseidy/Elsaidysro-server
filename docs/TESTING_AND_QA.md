# JOBSRO — Testing & QA Summary

> **Last Verified:** 2026-12-31 · **Repos:** Server `3a78227` · Android `6090600` · Releases `7939571` · **OpenSRO Ref:** `621bf13` (AGPL-3.0-or-later, read-only) · **Client:** APK v11 (0.11.0, versionCode=11, org.elsaidy.sro.jobsro.test, PROTO=10)


**Strict Policy:** Automated server/headless test pass does **NOT** prove real Android device UI behavior. Device tests are explicitly marked **`NOT TESTED`** whenever USB is disconnected.

## 1. Automated Validation Suite (`tools/run_jobsro_validation.py` — **`17/17 PASS`** in `24.08s`)
| Category | Suite | Status | Key Evidence |
| --- | --- | --- | --- |
| Security / Auth | `test_auth_security.mjs` | **PASS** | `15/15` |
| Client Endpoints | `test_client_endpoints.mjs` | **PASS** | Phase 10 contracts |
| Guard Phase B | `test_elsaidy_guard_phase_b.mjs` | **PASS** | `0.47 us/call`, `0600` perms, redaction |
| Parity & Market | `test_opensro_parity.mjs` | **PASS** | Atomic escrow & parity |
| PvP Parity & 2P | `test_pvp_parity.mjs`, `test_pvp_real_2p.mjs` | **PASS** | Real `sword_smash_a_1`, no OOR MP burn |
| PvP Cape (P30) | `test_pvp_cape_complete.mjs` | **PASS** | **`15/15`** 2P WS scenarios |
| PK & Karma (P31) | `test_pk_karma_complete.mjs` | **PASS** | **`16/16`** 2P WS + live `WebCharPK` SQL round-trip |
| Return Buff (P33) | `test_return_buff_validation.mjs` | **PASS** | **`12/12`** WS nonce/expiry/cancel/replay scenarios |
| Hwan / Arenas | `test_hwan_gameplay.mjs`, `test_arena_engines.mjs`, `test_arena_ws_contract.mjs` | **PASS** | `1.5×` Hwan + 3 arenas + 2P UTC WS E2E |
| Borsa / Job / P0 | `test_borsa_no_mock.mjs`, `test_job_and_p0_security.mjs` | **PASS** | Mock blocked + Job 2P lifecycle |
| Load / Stress | `test_load_stress.mjs` | **PASS** | `25` WS clients, `375` reqs, `0` errors (`p95=21.55ms`) |
| DB Compatibility | `test_p16_compat.mjs`, `test_p16_db_tx.mjs` | **PASS** | `15/15` + SQL tx |
| Live CDN & WS | `11/11` PCKs, `5/5` HTTPS `200`, `WS 101 PROTO=10` | **PASS** | All hashes & endpoints healthy |
| Godot Headless | 11-pack smoke + `p32_gd_test.gd` (`7/7`) + `p33_godot_lifecycle_test.gd` (`3/3`) | **PASS** | `mounted=11/11 probes=10/10 arrays=true` |

## 2. Physical Device QA (`Samsung SM-A165F` / `RK8Y10222SL`)
- **`APK v9` (Phase 28):** **PASS** (Android 17, Vulkan `Mali-G57 MC2`, `10/10` packs `1,491 ms`, `31–34 FPS`, `1.70 GB` PSS, `0` crashes, `error_log=0 B`).
- **`APK v10` (Phase 32 PK/Karma UI & `PK_PURPLE`):** **`NOT TESTED`** (USB disconnected).
- **`APK v11` (Phase 33 `login_roc` continuity, `+plus`/Devil preview, `return_confirm.gd`):** **`NOT TESTED`** (USB disconnected).
- **GitHub Actions Cloud Auto-Publish:** **`NOT RUN`** (awaiting owner Secrets; VPS `/opt/jobsro-release/publish_apk.py` verified `7/7` staging + live `v10`/`v11`).
