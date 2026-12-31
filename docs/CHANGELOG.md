# JOBSRO — Consolidated Changelog

> **Last Verified:** 2026-12-31 · **Repos:** Server `3a78227` · Android `6090600` · Releases `7939571` · **OpenSRO Ref:** `621bf13` (AGPL-3.0-or-later, read-only) · **Client:** APK v11 (0.11.0, versionCode=11, org.elsaidy.sro.jobsro.test, PROTO=10)


Historical phase entries are preserved in full in [PHASE_HISTORY.md](PHASE_HISTORY.md).

- **Phase 34 (`2026-12-31` — Docs & Full Audit):** Created unified 13-document master suite + safe `docs/data/v138_asset_manifest.json`, verified `SRO_VT_LOG` = **NOT REQUIRED** (`0` SQL/JS refs), updated all 3 repo READMEs. *No prod deploy, no APK v12.*
- **Phase 33 (`2026-12-31` — `v11` / `0.11.0+11`, `3a78227` / `6090600` / `7939571`):** Fixed `login_roc` continuity across Login/Select/Create, `+plus` & Devil Spirit preview, Return Buff confirmation (`return_confirm.gd` + one-shot `nonce` server checks). `17/17` suite PASS, Godot lifecycle `3/3` PASS. Published `APK v11` **before** server deploy (`PID 1259934`, `error_log=0 B`).
- **Phase 32 (`2026-12-30 UTC` — `v10` / `0.10.0+10`, `889e8ca` / `4aad138` / `0edb570`):** Client PK/Karma tabbed EN/AR UI, `pvp.pk.*` sync, `PK_PURPLE #FF58FE` in `name_colours.gd`, fixed Nginx `latest.apk` `no-store`.
- **CI/CD Pipeline (`2026-12-30 UTC` — `76c305a` / `bc0dcf4` / `fad4d57`):** Atomic `publish_apk.py` & `rollback_apk.py`, dynamic `/download` website, dynamic Nginx `/downloads/*.apk`, GitHub Actions auto-publish workflow (`7/7` staging PASS).
- **Phase 31 (`2026-12-30 UTC` — `8fd2a77`):** Server Open-World PK & Karma (`pk_store.js` `WebCharPK`, `pvp.pk.*`, murderer restrictions, `16/16` WS+DB PASS).
- **Phase 30 (`2026-12-30 UTC` — `d1ee1d8`):** Hardened PvP Cape (`switchLocked`, `10s` combat lock, atomic `revive`, `normCape`, disconnect/zone cleanup, `15/15` WS PASS).
- **Earlier Phases (`1 → 29`):** See [PHASE_HISTORY.md](PHASE_HISTORY.md) & [RELEASE_HISTORY.md](RELEASE_HISTORY.md) (preserved untouched).
- **Phase 35 (`2026-12-31` — Staging Conversion Pipeline):** Built reusable `tools/p35_asset_pipeline.py`, `p35_dxt2_batch.py`, `p35_pack_validate.py`. Achieved **`100%`** `.ddj` (`32,663/32,663`), `Music.pk2` (`45/45`), `prim/snd` (`2,159/2,159`), `.bmt/.bsr` graphs (`99.67%` refs), and validated staging `elsaidy_s6_p35_audio_ui_ext.pck` (`12/12` mounted). *No prod deploy, no APK v12.*
- **Phase 36 (`2026-12-31` — Staging JMXV 3D Conversion Pipeline):** Built independent pure-Python `tools/p36_jmxv_pipeline.py` & `tools/p36_pack_validate.py`. Converted **`23,691/23,719` (`99.88%`)** JMXV files: `.bms` **`17,072/17,086`** (`100%` of `0110`, incl. `4,062` `TEXCOORD_1` lightmap meshes + `2,540` skinned-with-BSK), `.bsk` **`807/811`** (`583` `Spine_Base` world poses recomputed), `.ban` **`3,663/3,666`**, `.cpd` **`70/70`**, `.efp` **`2,079/2,086`** (metadata only). Godot `4.7.2` validation: `5/5` sample + `24/24` diverse batch + `13/13` PCK mount smoke PASS. Staging `elsaidy_s6_p36_jmxv_3d.pck`: `585.16 MiB` raw / **`180.03 MiB` `e.gz`** (`69.23%` saved). *No prod deploy, no APK v12.*
