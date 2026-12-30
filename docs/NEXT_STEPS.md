# Next Steps

1. **Immediate (Owner Action — GitHub UI / `gh` CLI):**
   - Authenticate `gh auth login` (or use GitHub Releases web UI) to upload `JOBSRO_ELSAIDY_TEST_v7.apk`, `JOBSRO_ELSAIDY_TEST_v8.apk`, and `elsaidy_s6_phase16_stabilization.pck` to `Elsaidysro-releases` and verify SHA-256 checksums.
   - Add protected GitHub Actions Secrets on `Elsaidysro-android` (`ANDROID_KEYSTORE_B64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEYSTORE_PASS`) if you want CI-signed release APKs (until then, CI produces unsigned/debug-signed test artifacts).
   - Enable branch protection on `main` & `staging` in all 3 repos.
   - Back up `/opt/JOBSRO_BUILD/elsaidy_jobsro_test.keystore` + SQL `.bak` files to encrypted off-VPS storage and relieve VPS disk (`95%` used).

2. **Milestone `M0` — Real-Device `SM-A165F` Gate:**
   - Test `v8` + Phase 16 `20.6 KB` PCK + `iBallo` Lv 80 Wizard/Cleric + capture peak WS message rates per `rateClass`.

3. **Milestone `M1` — Security Guard & Rate Limits (Zero APK Rebuild):**
   - Integrate `staging/phase17/p17_security_guard.mjs` into production behind log-only warmup flag first; enable `hizSiniri` in `sunucu-ayarlari.json`; enforce `safe-areas.json` town-drop check.

4. **Milestone `M2`–`M5` — Zero-APK-Rebuild Feature Wave:**
   - `M2`: Thin module loader shim + `EventBus` + `Scheduler` (check `sistem_npc-yasam.js` load path).
   - `M3`: Auto Text Events (`Trivia`, `FirstType`, `ReType`, `LuckyParty`, `LuckyStaller`).
   - `M4`: Chest Rewards (`chest.{list,claim}`) + Daily Login streak.
   - `M5`: Unique DPS top-3 announcements & `WebUniqueKill` / `WebUniqueDps` history.

5. **Later (`M6`–`M10`):** Market v2 (`market.*`), Job & Caravan (`job.*`/`caravan.*`), CTF/Events (`event.*`), and optional APK `v9` only if new client HUD overlays are required.
