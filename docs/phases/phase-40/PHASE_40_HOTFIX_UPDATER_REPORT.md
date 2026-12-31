# JOBSRO Phase 40 Hotfix — Android Asset Auto-Updater & APK v13 Report

> **Date:** 2026-12-31  
> **Phase:** 40 Post-Release Hotfix — Android Asset Auto-Updater (`APK v13`, `0.13.0+13`)  
> **Repositories:**
> - `Elsaidysro-android`: `2cc89fc` (`2cc89fccb6d6fa18a61ed51a413a19e3f43d8287`)
> - `Elsaidysro-releases`: `fc9f49d` (`fc9f49db477d9baf9267a97d71ecafc9bf745233`)
> - `Elsaidysro-server`: this commit (`main`)  
> **Production Impact:** **APK v13 LIVE** (`manifest.json`, `16` deployed packs `P35–P39`, backend, `PROTO=10`, SQL, Nginx, `PM2 sro-mobile`, and `/opt/opensro/` untouched)  
> **Rollback:** `APK v12` preserved live at https://hag.elsaidy.org/downloads/JOBSRO_ELSAIDY_TEST_v12.apk (`HTTP 200`, `37,486,888 B`) · `python3 /opt/jobsro-release/rollback_apk.py --to-version-code 12`

## 1. Root Cause (Proven)

On `APK v12`, players saw `Check Update Attempt 2` and entered the game without downloading the newly deployed `P35–P39` asset packs (`478,483,862 B` = `478.48 MB` SI / `456.32 MiB`).

- **Smoking gun:** `Elsaidysro-android/scripts/boot/boot.gd:51` had:
  ```gdscript
  var channel: = "staging" if (OS.is_debug_build() or OS.has_feature("staging")) else "production"
  ```
- Because APKs are exported with Godot CLI `--export-debug` (then stripped, `zipalign`ed, and re-signed with `elsaidy_jobsro_test.keystore`), **`OS.is_debug_build()` evaluates to `true` on Android**.
- The client requested `https://hag.elsaidy.org/godot/staging/manifest.json?t=...`, which returned **`HTTP 404`** (`/var/www/godot/` only serves `production/`).
- `_fetch_manifest(2)` tried Attempt 1 (`HTTPClient` → 404), displayed attempt 2, tried Attempt 2 (`HTTPRequest` → 404), and returned `null`.
- `boot.gd` then fell back to cached `user://packs/current.json` (the old `11` packs, all `.ok`), saw `missing = []`, and entered the game immediately.
- `content6.gd` itself was confirmed intact (no pack limit; `view()` merges `shell6.base` + `shell5.packs[]`; `_get_blocks()` supports `Range: bytes=<gz>-` 206 resume, per-member gzip decompression, and full raw SHA-256 verification before atomic rename + `.ok` stamp).

## 2. Changes Applied (`Elsaidysro-android` `2cc89fc`)

1. **`scripts/boot/boot.gd`:**
   - Default `channel` strictly to `"production"` unless explicit `OS.has_feature("staging")` is set (matching `scripts/update_guard.gd:72–73`).
   - Ignore stale `user://updater.cfg` `channel=staging` when `OS.has_feature("staging")` is `false`, logging the override explicitly.
   - Upgraded download UI to a styled `PanelContainer` + `VBoxContainer` anchored center-bottom (`grow_vertical = GROW_DIRECTION_BEGIN`) displaying:
     - Required update size (`MB`) and missing pack count (`existing packs are kept and will NOT be re-downloaded`)
     - Current pack indicator (`Pack i / N: <filename>`)
     - Downloaded / total missing `MB`, percentage, progress bar, speed (`MB/s`), and resume offset notice (`Resuming from X.X MB`)
   - Placed `p6_btn` (`Retry`) inside the `VBoxContainer` so it cannot overlap wrapped error text.
   - Increased manifest fetch attempts from `2` to `4`.
   - Added explicit offline fallback logging (`JOBSRO boot p6: offline fallback using cached current.json (err=...)`).
   - Added visible status/delay on transient SHA-256 retry (`Checksum mismatch — retrying (k / 3)…`) instead of silently looping.
2. **`export_presets.cfg`:** Bumped `version/code=13`, `version/name="0.13.0"`, `export_path="build/JOBSRO_ELSAIDY_TEST_v13.apk"`.

## 3. Release Artifact & Live Verification (`APK v13`)

| Field | Value |
|---|---|
| Direct URL | https://hag.elsaidy.org/downloads/JOBSRO_ELSAIDY_TEST_v13.apk (`HTTP 200`) |
| Latest URL | https://hag.elsaidy.org/downloads/latest.apk?vc=13 (`HTTP 200`) |
| Releases Feed | https://hag.elsaidy.org/downloads/releases.json (`HTTP 200`, `latest.versionCode = 13`) |
| Rollback URL (`v12`) | https://hag.elsaidy.org/downloads/JOBSRO_ELSAIDY_TEST_v12.apk (`HTTP 200`, `37,486,888 B`) |
| Package ID | `org.elsaidy.sro.jobsro.test` |
| Version | `0.13.0` (`versionCode=13`, `compileSdkVersion=36`) |
| File Size | **`37,490,984 B` (`35.75 MiB`)** |
| SHA-256 | **`fac75371470af1f917051f3a84824016c93aab3f8a9a83fbf1243a2abb1209c4`** |
| Official Signing Cert | **`4950f922e6d5babde377612d5b6d721d56d7abea622dfa4b9cf48b625471b0d6`** (`v1+v2+v3` verified) |
| Packaging Checks | `lib/arm64-v8a/libgodot_android.so` present · `0` embedded `.pck` files · ZIP CRC `OK` |
| Production Manifest | https://hag.elsaidy.org/godot/production/manifest.json (`HTTP 200`, `elsaidy-s6-fullworld-p40`, `16` packs, SHA `30b22a7f...`) |
| Health Check | https://hag.elsaidy.org/api/v1/public/health (`HTTP 200`, `{"status":"ok","checks":{"ws":true,"db":true}}`) |

## 4. Test Results

| Test | Status | Evidence |
|---|---|---|
| `boot.gd` default channel under `OS.is_debug_build()=true` | **PASS** | `OS.is_debug_build()=true OS.has_feature('staging')=false boot.channel=production` |
| Live HTTPS manifest fetch via `tls_trust.gd` | **PASS** | `HTTP 200` in `446 ms`, parsed `16` packs (`elsaidy-s6-fullworld-p40`) |
| Upgrade delta calculation (11 old `.ok` packs present) | **PASS** | `missing=5` (`P35–P39` only), `need_bytes=478,483,862` (`478.48 MB` SI / `456.32 MiB`) |
| Live HTTPS full download + SHA-256 + mount (`P37`) | **PASS** | `elsaidy_s6_p37_integrated_assets.pck.gz` downloaded, verified (`is_ok() == true`), mounted in `397 ms` |
| Live HTTPS `Range 206` resume + mid-block truncation + SHA-256 + mount (`P38`) | **PASS** | Seeded `1,053,576` raw bytes (`1 MiB` block + `5,000` extra bytes), truncated cleanly to `gz_have=835,992`, resumed `7,029,363 B`, verified, mounted in `575 ms` |
| `APK v13` export, strip, `zipalign`, re-sign, cert, badging, CRC | **PASS** | Official cert `4950f922...` matched, `versionCode=13`, `0` embedded PCKs, ZIP CRC `OK` |
| External HTTPS verification (`v13`, `latest`, `v12`, `releases.json`, `manifest.json`, `health`) | **PASS** | All `HTTP 200`; `v13` and `latest.apk?vc=13` SHA-256 exact match |
| Real device validation on Samsung `SM-A165F` (`RK8Y10222SL`) | **NOT TESTED** | USB disconnected (`adb devices -l` returned empty list both before and after build) |

> Note: Godot `4.7.2` headless test emitted the pre-existing `bench.gd:234` exit warning after `ALL_P40H_UPDATER_TESTS_PASS` and exited with code `0`.

## 5. Remaining Actions

1. Connect Samsung `SM-A165F` via USB, install `JOBSRO_ELSAIDY_TEST_v13.apk` (`adb install -r`), confirm logcat shows `channel=production`, manifest `HTTP 200`, visible download of `P35–P39` (`456.3 MiB`), SHA-256 verification, and `16/16` mounted packs.
2. Continue Phase 41 gameplay feature work on top of the live `16`-pack baseline.
