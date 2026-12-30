# vSRO 1.188 Asset Ledger Summary (vs 9 Live Production PCKs)

**Date:** 2026-12-30  
**Source Index:** `/opt/sro-mobile/extracted_pk2/pk2_master_index.json` (`8.4 MB`, `86,657` extracted records across `5` Joymax PK2 archives — zero re-extraction needed)  
**Full Machine-Readable Ledger (Authorized VPS ONLY — NOT committed to public GitHub):**  
`/opt/JOBSRO_STAGING/asset_ledger/jobsro_asset_ledger.csv` (`11,065,592 B` / `10.55 MiB`, columns: `source_archive,source_path,format,size_bytes,hash,status,live_pack,dest_path,dep_class`)  
**Summary JSON:** `/opt/JOBSRO_STAGING/asset_ledger/jobsro_asset_ledger_summary.json`

---

## 1. Live Production PCK Baseline (`manifest.json`: `62fcc534...`)
- **Live packs:** `9` immutable `GDPC v4` (`Godot 4.7.2`) packs (`35,295` raw entries / **`35,248` unique `res://` paths**, `1,030.09 MiB` raw / **`717.09 MiB` `e.gz`**).
- **`APK v9` embedded `assets/` entries:** `645` (`JOBSRO_ELSAIDY_TEST_v9.apk`, SHA-256 `37494f046fa272c6174f21cccd81007322f6412d8b7440973c6f8e13125de64b`).

---

## 2. Archive-by-Archive Ledger Breakdown (`86,657` Source Records)

| Archive | `INTEGRATED_CONVERTED_STEM` | `EXTRACTED_DATA_OFFLINE_COMPILED` | `EXTRACTED_NEEDS_CONVERSION_OR_FORMAT_UNSUPPORTED` | `NOT_INTEGRATED_IN_GODOT` | Total |
|---|---:|---:|---:|---:|---:|
| **`Data.pk2`** | `2,983` | `5,067` | `40,100` | `1,317` | **`49,467`** |
| **`Map.pk2`** | `72` | `10,183` | `652` | `3,447` | **`14,354`** |
| **`Media.pk2`** | `2,362` | `434` | `16,550` | `153` | **`19,499`** |
| **`Music.pk2`** | **`38`** (`84.4%`) | `0` | `0` | `7` | **`45`** |
| **`Particles.pk2`** | `2,612` | `0` | `678` | `2` | **`3,292`** |
| **Total** | **`8,067`** | **`15,684`** | **`57,980`** | **`4,926`** | **`86,657`** |

> **Methodology note:** Godot converts Joymax native formats (`.ddj` → `.png`/`.webp`/`.ctex`, `.bms`/`.bsr` → `.glb`/`.scn`, `.ogg`/`.wav` → `.oggvorbisstr`/`.sample`, `.m`/`.nvm`/`.o2` → `heights.bin`/`nav.bin`/`splat.bin`/`statics.json`). Stem-based matching (after stripping `.import`) provides a conservative lower-bound view of integrated assets; offline-compiled terrain/nav maps (`15,684` records) are already represented inside `zones/*/*.bin` and `data/*.json` rather than 1:1 filenames.

### Top Source Formats Across vSRO 1.188
- `.ddj`: `32,663` · `.bms`: `17,086` · `.bsr`: `5,563` · `.nvm`: `5,040` · `.ban`: `3,666` · `.m`: `3,442` · `.o`: `3,442` · `.t`: `3,433` · `.o2`: `3,300` · `.bmt`: `3,133` · `.wav`: `2,159` · `.efp`: `2,086` · `.bsk`: `811` · `.txt`: `440` · `.dat`: `125`

---

## 3. All `20` Zones in `APK v9` `assets/data/zones.json`

| Zone ID | `res://zones/` Dir | Kind | Live PCKs | In `JOBSRO-PC-1.1.4` |
|---|---|---|---|---|
| `jangan_province` | `jangan` | `field` | **YES** | YES |
| `donwhang_province` | `donwhang` | `field` | **YES** | YES |
| `hotan_province` | `hotan` | `field` | **YES** | YES |
| `samarkand_province` | `samarkand` | `field` | **YES** | YES |
| `europe_province` | `europe` | `field` | **YES** | YES |
| `ctf_arena` | `ctf` | `arena` | **YES** (Phase 27) | YES |
| `survival_colosseum` | `survival_colosseum` | `arena` | **YES** (Phase 27) | YES |
| `sook_ctf` | `sook_ctf` | `dungeon` | **YES** (Phase 27) | YES |
| `arena_1v1` | `arena_1v1` | `dungeon` | NO | NO (metadata only) |
| `arena_score_8` | `arena_score_8` | `arena` | NO | NO (metadata only) |
| `battle_arena_random` | `battle_arena_random` | `arena` | NO | NO (metadata only) |
| `charsel_create_ch` | `charsel_create_ch` | `instance` | NO | NO (metadata only) |
| `charsel_create_eu` | `charsel_create_eu` | `instance` | NO | NO (metadata only) |
| `charsel_select` | `charsel_select` | `instance` | NO | NO (metadata only) |
| `guild_boss_room` | `guild_boss_room` | `dungeon` | NO | NO (metadata only) |
| `kalia_hideout` | `kalia_hideout` | `dungeon` | NO | NO (metadata only) |
| `login_roc` | `login_roc` | `instance` | NO | NO (metadata only) |
| `styria_clash` | `styria_clash` | `arena` | NO | NO (metadata only) |
| `thief_village` | `thief_village` | `field` | NO | NO (metadata only) |
| `zealot_hideout` | `zealot_hideout` | `dungeon` | NO | NO (metadata only) |

**Result:** **`8/8` (`100%`)** of all zones available in `JOBSRO-PC-1.1.4/JOBSRO.pck` are now **LIVE in production**. The remaining `12` entries exist only as `data/zones.json` metadata and would require offline conversion from `extracted_pk2/Map/`.

---

## 4. Batch D — Missing `@2x` HD UI/PvP Icons (`STAGING PASS`)
- Built in `/opt/JOBSRO_STAGING/phase25_batch_d/` (NOT deployed to live `manifest.json` yet):
  - **`elsaidy_s6_p25_hd_icons.pck`**: `11,164,452 B` (`10.65 MiB`), SHA-256 `f99c204cef6f792fddd0f6e406a06d37359e2ba897ac24c7abec0c41c73b00b4`, **`2,861` entries** (`1,430` missing `@2x` HD icons recovered from `JOBSRO.pck`, `0` failed, lossless Android-universal `compress/mode=0`, `0` `.s3tc`, `0` overlaps with 9 live PCKs).
  - **`elsaidy_s6_p25_hd_icons.pck.gz`**: `10,553,242 B` (`10.06 MiB`), `5.47%` saved, `11` blocks (`L6 / 1 MiB`, `mtime=0`, `OS=255`), SHA-256 `afb6f353f83d683c475168a682c8a70d9a6740bf4bbdaa4de89d7f45f92a880d`.
  - **10-pack Godot `4.7.2` headless test:** `T10_RES mounted=10/10 icons=5/5` (`imp_errs=0`, `exp_errs=0`).

---

## 5. Copyright & Distribution Policy
No Joymax copyrighted PK2 archives, extracted binaries, `.pck` files, or `.apk` binaries are stored in GitHub. Only indexes, hashes, scripts, and documentation are tracked in `Elsaidysro-server`.
