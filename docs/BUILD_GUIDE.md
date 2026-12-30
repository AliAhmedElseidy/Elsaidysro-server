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

## 3. Not Yet Verified
- Full headless Android export run on GitHub-hosted `ubuntu-latest` runner has not executed yet until pushed and Secrets configured (if signing release).
- **Next decision:** Trigger first Actions workflow run after push, inspect log & download artifact APK.
