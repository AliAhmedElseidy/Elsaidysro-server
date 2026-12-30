# Build & Local Verification Guide

## 1. Backend (`Elsaidysro-server`)
- **Runtime:** Node.js `20.x` LTS
- **Install & Test (no production DB required for unit tests):**
  ```bash
  cd server
  npm ci
  node --check *.js *.mjs
  node test_client_endpoints.mjs
  node test_auth_security.mjs
  node ../staging/phase17/test_p17_security_guard.mjs
  ```
- **SQL Integration Tests** (require disposable staging SQL Server 2022 + local `server/config.json` copied from `config.example.json` — never commit `config.json`!):
  ```bash
  node test_p16_compat.mjs
  node test_p16_db_tx.mjs
  ```

## 2. Android Client (`Elsaidysro-android`)
- **Engine:** Godot `4.7.2.stable` (exact version pinned)
- **Export Templates:** `4.7.2.stable` (`android_debug.apk`, `android_release.apk`)
- **JDK / Android SDK:** OpenJDK `17`, Android SDK `build-tools;35.0.0`, `platforms;android-35`, `platform-tools`
- **Project File:** `project.godot` (repo root)
- **Export Preset:** `Android-Elsaidy-Test-v8-Candidate` (`org.elsaidy.sro.jobsro.test`, `arm64-v8a`, `versionCode=8`, `versionName=0.8.0`)
- **Headless Export (unsigned/debug test):**
  ```bash
  godot --headless --path . --export-debug "Android-Elsaidy-Test-v8-Candidate" build/Elsaidy-JOBSRO-CI.apk
  ```
- **Signed Release Export (CI secrets ONLY — never commit keystores!):**
  Pass `GODOT_ANDROID_KEYSTORE_RELEASE_PATH`, `GODOT_ANDROID_KEYSTORE_RELEASE_USER`, `GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD` via protected GitHub Actions Secrets (`ANDROID_KEYSTORE_B64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEYSTORE_PASS`).

## 3. Release Promotion & Rollback
- **Never auto-publish from CI.** All workflows run with `permissions: contents: read` and only upload build artifacts (Android) or run validation checks (Server / Releases).
- **Android APK Promotion:**
  1. Download `elsaidy-jobsro-android-apk` from the green GitHub Actions run (`Elsaidysro-android`).
  2. Verify `sha256sum -c SHA256SUMS.txt`, inspect `apk_ci_verification.json` (`arm64-v8a`, `org.elsaidy.sro.jobsro.test`, `PROTO=10`, `https://hag.elsaidy.org`, zero embedded `.pck`), and confirm the signing cert matches the release keystore before upgrading over an existing install (debug-signed CI APKs require uninstalling a release-signed install first).
  3. Install and test on a real `arm64-v8a` Android device (login, character select, enter world, movement, combat, UI/HUD, reconnect).
  4. Record hashes and compatibility in `Elsaidysro-releases` (`manifests/manifest.json`, `checksums/SHA256SUMS.txt`, `releases/catalog.json`).
  5. Keep previous APK versions side-by-side (never overwrite historical APKs).
- **Rollback:**
  - **APK:** Direct testers back to the prior verified APK version (`v7` / `v8`); bump `version/code` forward when shipping a fix.
  - **PCK / `manifest.json`:** Keep timestamped backups of `manifest.json` and never overwrite immutable PCK filenames; restore the previous `manifest.json` (and remove only the newly added PCK entry if rolling back an additive patch).
  - **Server:** Revert to the previous tagged commit or pre-deploy backup directory, verify `node --check` + unit tests, restart the service, and verify `/api/v1/public/health` and `/api/v1/channels`.

## 4. CI Validation Status (Phase 20)
- `Elsaidysro-server` CI (`ci.yml`): **Verified green** on GitHub Actions (`npm ci`, `node --check`, JSON/`PROTO=10` check, unit & security tests, SQL lint, secret check).
- `Elsaidysro-android` CI (`android-build.yml`): **Verified green** on GitHub Actions using Godot `4.7.2-stable`, producing an `arm64-v8a` APK artifact (`elsaidy-jobsro-android-apk`) plus `SHA256SUMS.txt` and `apk_ci_verification.json`.
- `Elsaidysro-releases` CI (`verify-release.yml`): **Verified green** (`scripts/verify_release.py`).
- **Remaining owner verification:** Download the Actions APK artifact (requires GitHub authentication), verify SHA-256 & signing, configure release keystore secrets if in-place upgrades over `v8` are desired, and complete physical-device testing.
