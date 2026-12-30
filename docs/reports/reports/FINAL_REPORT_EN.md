# Final Report — `JOBSRO.apk` Recovery & Comparison with `hag.elsaidy.org`

## 1. Executive Summary
All 6 phases were executed **strictly read-only** with zero edits, deletions, or service restarts on production, without executing the APK, and without connecting to any external game server.

- **Actual `hag.elsaidy.org` project path:** `/opt/sro-mobile/app/` (`server/` + `client/` + `DATABASE/`), proxied by `/etc/nginx/sites-available/hag.elsaidy.org` -> PM2 `sro-mobile` (`PID 14792`, port `3000`) -> Docker `sro-mssql` (`127.0.0.1:1433`).
- **`JOBSRO.apk`:** Not previously present on the VPS; downloaded from the user-supplied GitHub release (`v1.3.0`) into `/opt/JOBSRO_REVERSE_ENGINEERING/apk_original/JOBSRO.apk` (`37,619,286` bytes, SHA256: `07b505a241de5d515150275e493c8a48eebb446ec22cbe165bb033575d1dec39`).
- **Source Recovery (`GDRE Tools v2.7.4`, Godot `4.7.2.stable.jobsro_glesfix`, GDSC v101):**
  - APK archive extraction: **`753 / 753` (100%)**
  - GDScript decompilation: **`218 / 218` (100%)** — all 10 priority scripts recovered completely (`0` empty/failed files)
  - Scene recovery (`.tscn`): **`2 / 2` (100%)**
  - Imported resource conversion: **`231 / 231` (100%)** (`11` lossy ETC2 re-exports, `0` failed)
  - JSON validation: **`124 / 124` (100%)**
  - Binary files retained alongside recovered output: `218` `.gdc`, `2` `.scn`, `11` `.ctex`, `2` `.bin`.
  - Recovery rate formula: `recovered / total` per category; remote `.pck` asset bundles (`13` entries in `BAKED_PACKS`) are not inside the APK.

## 2. Key Finding — Relationship Between `JOBSRO.apk` and `hag.elsaidy.org`
- **Different live backend:** `JOBSRO.apk` targets `https://game.job-sro.com` (`0` mentions of `elsaidy` or `hag.elsaidy.org`).
- **Conclusive shared `D:/FORUM-SHARE/` lineage:**
  - **`27 / 27`** English changelog files (`0001..0026*.en.md` + `index.json`) are **byte-for-byte SHA256 identical**.
  - **5 APK JSON files** (`audio.json`, `alchemy_data.json`, `item_defs.json`, `shop_data.json`, `skill_tree/index.json`) explicitly cite **`index-DzRqDn3Z.js`**, matching `/opt/sro-mobile/app/client/app/index-DzRqDn3Z.js`.
  - `audio.json` and `pet_data.json` explicitly reference **`D:/FORUM-SHARE/`**, and Turkish origin keys **`$kaynak`** and **`oneri`** remain present.
  - **`3,256 / 3,256` (100.0%)** skill ID overlap (`macro_skills.json` ↔ `skills.json`).
  - **`3,005 / 3,006` (99.97%)** item ID overlap (`item_defs.json` ↔ `items.json`).
  - **`159 / 194` (82.0%)** WS opcode name overlap under identical **`PROTO = 10`** `{t, d, q}` JSON framing (`81/100` C2S including 3 dynamic `bank.*` ops, `75/89` S2C, `3/5` SYS).

## 3. Major Divergence
- **JOBSRO-only:** Caravan trading (`trade.buy/sell/deliver/pick/transport/walk/shop`, `caravan.*`), Job PvP (`job.*`), Market (`market.*`), CTF/Battle Arena/Tower Defend/Guild Boss (`event.*`, `arena.*`, `guildboss.*`), multi-channel login + Captcha + email reset, `friend.*`/`block.*`/`chest.*`/`rank.list`, `devil.*`/`hwan.*`/`avatar.bless`/`pvp.cape*`, and a 6,421-line client macro (`scripts/macro.gd`).
- **`hag.elsaidy.org`-only (or unused by APK):** Full exchange orderbook/staking (`exch.*`), auction (`auction.op/list/mine`), gathering/professions (`gather.*`, `profession.learn/scroll`, `stone.craft`, `carrier.op`), `reverse_return_scroll`, and `zone.ready`.

## 4. Deliverables (`/opt/JOBSRO_REVERSE_ENGINEERING/`)
- Reusable script: `extract_jobsro.sh`
- Reports (`reports/`): `FINAL_REPORT_AR.md`, `FINAL_REPORT_EN.md`, `SERVER_PROJECT_ANALYSIS.md`, `APK_ANALYSIS.md`, `PROJECT_COMPARISON.md`, `API_AND_NETWORK_ANALYSIS.md`, `GAME_SYSTEMS_ANALYSIS.md`, `FILES_INDEX.csv`, `SCRIPTS_STATUS.csv`, `RECOVERY_ERRORS.md`, `SHA256SUMS.txt`.

## 5. Next Steps Requiring User Decision
1. Root disk has **`22G` free (`90%` used)** — confirm whether to retain or prune `/opt/JOBSRO_REVERSE_ENGINEERING/`.
2. Do not copy decompiled third-party code into your repo; use these architectural findings if you want clean-room implementations of missing features (e.g., `friend`/`block`, `market`, channels) in `/opt/sro-mobile/`.
3. The 13 remote `.pck` asset packs referenced by `boot.gd` are hosted on `game.job-sro.com` and were intentionally not fetched.
