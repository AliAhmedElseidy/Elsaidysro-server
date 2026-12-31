# JOBSRO Phase 40 — Direct Production Asset Release & APK v12 Report

> **Date:** 2026-12-31  
> **Phase:** 40 — Direct Production Release (5 Additive vSRO 1.188 PCKs + `APK v12` `0.12.0+12`)  
> **Repositories:** `Elsaidysro-server` · `Elsaidysro-android` · `Elsaidysro-releases` (`main`)  
> **OpenSRO Ref:** `621bf13` (`AGPL-3.0-or-later`, untouched)  
> **Production Impact:** **LIVE RELEASE** (additive 5 packs deployed `11 → 16` live packs; `APK v12` published; `APK v11` preserved for rollback; `PROTO=10`, SQL schemas, `PM2 sro-mobile`, and `/opt/opensro/` untouched)  
> **Backup & Rollback:** `/opt/JOBSRO_STAGING/backups/phase40_prod_release_20261231_115032/rollback.sh` (executable) · APK rollback: `python3 /opt/jobsro-release/rollback_apk.py --to-version-code 11`  
> **Safe Deploy JSON:** [phase40_production_release.json](../../data/phase40_production_release.json)

## 1. Release Summary & Exact Production URLs / Hashes
### Live Android Client — `APK v12` (`0.12.0`, `versionCode=12`)
- **Direct Download URL:** https://hag.elsaidy.org/downloads/JOBSRO_ELSAIDY_TEST_v12.apk (`HTTP/2 200`)
- **Latest Redirect/Link:** https://hag.elsaidy.org/downloads/latest.apk?vc=12 (`HTTP/2 200`)
- **Live Releases Feed:** https://hag.elsaidy.org/downloads/releases.json (`latest.versionCode = 12`)
- **Rollback Link (`v11` preserved):** https://hag.elsaidy.org/downloads/JOBSRO_ELSAIDY_TEST_v11.apk (`HTTP/2 200`, `35,671,881 B`)
- **Package ID:** `org.elsaidy.sro.jobsro.test` (unchanged)
- **File Size:** **`37,486,888 B` (`35.75 MB`)** (ARM64, zero embedded `.pck`s, ZIP CRC verified)
- **SHA-256:** **`626349f30a81f561950577e8a6a9b1004d64c4b1f0efc06831852517f76cacde`**
- **Signing Certificate (v1+v2+v3, matches `v9`/`v10`/`v11`):** **`4950f922e6d5babde377612d5b6d721d56d7abea622dfa4b9cf48b625471b0d6`** (`CN=Elsaidy JOBSRO Test`)

### Live CDN Manifest (`16` Total Live Packs = `1` Base + `15` `shell5.packs[]`)
- **Manifest URL:** https://hag.elsaidy.org/godot/production/manifest.json (`HTTP 200`)
- **Manifest Version:** `elsaidy-s6-fullworld-p40`
- **Previous Manifest SHA-256 (backed up):** `58b60b430773639bcd1e974a75951f861adc61c558b0f594770866049706c145`
- **New Live Manifest SHA-256 (verified via HTTPS):** **`30b22a7f168cef71edbfa2b0c1c85856e6464a0ed7d5138e738d04d409af236d`**
- **Total `shell5.packs[]` Size:** **`1,512.65 MiB` raw / `874.27 MiB` `e.gz`** (`42.20%` saved)

### Newly Deployed Additive Packs (`P35` → `P39`)
| Phase | Filename (`.pck` / `.pck.gz`) | Raw Size (B) | `e.gz` Size (B) | Blocks | Raw SHA-256 | HTTPS (`200`/`206`/`AR`/`noCE`/`CL`/`CR`) |
| --- | --- | ---: | ---: | ---: | --- | --- |
| **P35** | `elsaidy_s6_p35_audio_ui_ext.pck` | 124,698,960 | 105,309,687 | 119 | `5cc81b2f14e12695...` | **PASS** |
| **P36** | `elsaidy_s6_p36_jmxv_3d.pck` | 613,582,320 | 188,777,808 | 586 | `0ef8dcff5f9e6834...` | **PASS** |
| **P37** | `elsaidy_s6_p37_integrated_assets.pck` | 7,613,744 | 6,864,670 | 8 | `47b1efafa0241e66...` | **PASS** |
| **P38** | `elsaidy_s6_p38_runtime_activation.pck` | 9,658,848 | 7,865,355 | 10 | `1fa421b242b75d00...` | **PASS** |
| **P39** | `elsaidy_s6_p39_remaining_entities.pck` | 206,158,356 | 169,666,342 | 197 | `151fa3edb6335021...` | **PASS** |

*(Full 64-character SHA-256 hashes for both `.pck` and `.pck.gz` and direct URLs are stored in [phase40_production_release.json](../../data/phase40_production_release.json). All 5 packs passed exact per-member gzip decompression SHA-256 verification before manifest activation.)*

## 2. Android Client Runtime Changes (`Elsaidysro-android`)
- **`scripts/entity.gd`:**
  - `modelmap()`: loads additive `res://data/p38_modelmap_ext.json` **and** `res://data/p39_modelmap_ext.json` without overwriting any existing live key (**`826` merged keys**).
  - `_p38_set_owner_rec()` / `_p38_load_raw_glb()` / `_scene()`: checks `ResourceLoader.exists(p)` first (zero overhead for existing live packs), then falls back to cached `GLTFDocument.append_from_buffer()` + recursive `owner` + `PackedScene.pack()`.
- **`export_presets.cfg`:** bumped `version/code=12`, `version/name="0.12.0"`, `export_path="build/JOBSRO_ELSAIDY_TEST_v12.apk"` (same package ID, ARM64-only, zero embedded `.pck`s).

## 3. Release Order & Compatibility Verification
- **Safe order executed:**
  1. Timestamped backup + executable `rollback.sh` created before any live write.
  2. `APK v12` exported, re-aligned, signed with official `elsaidy_jobsro_test.keystore` (caught and fixed Godot `--export-debug` default cert!), and verified (`aapt2`, `apksigner`, ZIP CRC).
  3. All 5 additive `.pck` + `.pck.gz` packs copied atomically (`tmp → fsync → rename`) and SHA-256 verified.
  4. `manifest.json` updated atomically with exact `gzs[]` per-member lengths computed from the live `.pck.gz` files, then verified externally over HTTPS.
  5. `APK v12` published atomically via `/opt/jobsro-release/publish_apk.py` (keeps `v11` live as rollback target).
- **`APK v11` Compatibility:** All 5 deployed packs are **100% additive** (no script/scene/existing-asset overwrites), and `content6.gd` has no hard pack-count limit. `v11` users can safely mount the new manifest without crashing; `v12` users gain automatic runtime access to all `826` merged `modelmap` keys and raw `.glb` fallback loading.

## 4. Verification & Test Results
| Suite / Check | Status | Evidence |
| --- | --- | --- |
| **Master Automated Suite (`tools/run_jobsro_validation.py`)** | **PASS (`17/17`)** | `ALL_AUTOMATED_PASS` in `23.23s` · `25`-client WS load (`375` reqs, `0` errors, `p95=12.33 ms`) · `16/16` live packs on disk & HTTP · `5/5` HTTPS `200 OK` · live `PROTO=10` WS `101` · Godot `16/16` smoke (`probes=10/10 arrays=true`) |
| **Live Production `16/16` + Repo `entity.gd` Test** | **PASS** | `P40_LIVE_16 mounted=16/16 mm=826 spawns=6/6 caps=0 eq_slots=8 fx=true node_delta=0` *(pre-existing `bench.gd:234` exit warning after `quit(0)` noted)* |
| **External HTTPS (`v12`, `latest?vc=12`, `v11`, `releases.json`, `health`)** | **PASS** | All `HTTP/2 200`; `health={"status":"ok","checks":{"ws":true,"db":true}}`; `PM2 sro-mobile` `online` (`PID 1259934`) |
| **External HTTPS Range (`P35`–`P39` `.pck.gz`)** | **PASS (5/5)** | `HTTP 200`, `Range 206`, `Accept-Ranges: bytes`, no `Content-Encoding`, exact `Content-Length` & `Content-Range` |
| **Samsung `SM-A165F` Physical Install & QA** | **NOT TESTED** | `adb devices -l` empty — USB disconnected |

## 5. Known Notes & Remaining Blockers
- **Physical `SM-A165F` test (`NOT TESTED`):** Install `APK v12` and test in-game download of the 5 additive packs (~`457 MiB` extra `e.gz`), `Pegasus`/`Blue Tiger`/`heavy08` rendering, FPS, memory, and `login_roc` once USB is reconnected.
- **Pre-existing non-vSRO items:** `5` custom avatars (`avatar_abyss_king_*`, `avatar_sultan_*`), `1` empty BSR (`empty.bsr`), `27` BMT tex refs, `48` BSR `.bms` refs, `12` empty/obsolete pre-JMX files.
- **Pre-existing `bench.gd:234` editor-exit crash** (`get_node_or_null` during shutdown after `quit(0)` in headless editor binary; does not affect gameplay tests).
- **VPS Disk:** `/dev/sda1` `~80 GiB` free after copying `1.34 GiB` of live packs.
