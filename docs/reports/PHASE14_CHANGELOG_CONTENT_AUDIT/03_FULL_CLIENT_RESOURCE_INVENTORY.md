# Phase 14 — Report 03: Full Client Resource Inventory (v8 APK + 6 Live PCKs)

**Audit Mode:** STRICT READ-ONLY  
**Date of Audit:** 2026-12-30  
**Method:** Direct binary `GDPC` v4 directory-table parsing of all 6 live PCKs in `/var/www/godot/production/` + ZIP inspection of `JOBSRO_ELSAIDY_TEST_v8.apk` + `.import` target resolution (`9,182` mapped import targets).  
**Confidence Level:** HIGH

---

## 1. Exact Client Footprint — Proof Against the "2–2.5 GB" Assumption

| Component | Exact Bytes | MiB (`÷1024²`) | GB (decimal) | Files / Entries | SHA-256 (Verified Live) |
|---|---:|---:|---:|---:|---|
| `JOBSRO_ELSAIDY_TEST_v8.apk` | `35,617,911` | `33.97` | `0.036` | `642` `assets/` entries (`23.62 MiB` raw) | `e4fb7ef806fd045ca132b81ca90714a3682b1d6ba42dd78b1b2becea70cc0153` |
| `elsaidy_s6_base_imported.pck` | `470,776,164` | `448.97` | `0.471` | `16,025` | `2cbdfd6b7aab449fcc98e67d13b65ac2c643029c687ea7a32c6af32f005994e8` |
| `elsaidy_s6_jangan_world.pck` | `42,655,652` | `40.68` | `0.043` | `491` | `d99345469beaa82b0e9d7241285cfc8e0dccd760a8630994485611bc85b6c6ed` |
| `elsaidy_s6_visual_recovery.pck` | `181,714,420` | `173.30` | `0.182` | `11,951` | `04114d83b131fff45610b517cf8d8a3098335dd1f4bc27acd89584bc09762289` |
| `elsaidy_s6_phase8_integration.pck` | `151,617,736` | `144.59` | `0.152` | `4,279` | `e30288bb81a572381db7d193642c7a6aee567abc74224f02073009885b572ba1` |
| `elsaidy_s6_phase9_core_assets.pck` | `7,999,716` | `7.63` | `0.008` | `169` | `fcd52c62eef755a4bdc030e5b2f932324490d7242a55ee90f485cf65ffd2bcb7` |
| `elsaidy_s6_phase9_provinces.pck` | `183,640,580` | `175.13` | `0.184` | `1,368` | `de4d469071a01b3d33932a229ef99b8cfc2f800448e9e6eb9b4224bc50b6c3a4` |
| **Sum: 6 Live PCKs (disk)** | **`1,038,404,268`** | **`990.30`** | **`1.038`** | `34,283` raw (`34,237` unique) | **6/6 match `manifest.json`** |
| **Grand Total: v8 APK + 6 PCKs** | **`1,074,022,179`** | **`1,024.27`** | **`1.074`** | **`34,877` unique paths** (`1,009.68 MiB` payload) | All verified |

- **Refutation of "2–2.5 GB":** The live Android download is **~1.00 GiB (`990.30 MiB` PCKs + `33.97 MiB` APK)**. No Android user downloads 2–2.5 GB.
- **Likely sources of that misconception (all separate from live Android):**
  - Legacy web client ZIP/packs folder (`/opt/sro-mobile/app/client/assets/packs/`): **`2.72 GB`** (`2,724,887,904` B noted in Phase 9 CSV)
  - Windows PC client `JOBSRO-PC-1.1.4/JOBSRO.pck`: **`1.30 GB`** (`1,302,817,120` B)
  - Raw extracted vSRO PK2s (`/opt/sro-mobile/extracted_pk2/`): **`4.21 GiB`** (`4,522,490,684` B)
- *(For reference, `JOBSRO_ELSAIDY_TEST_v7.apk` remains untouched on disk: `35,613,815` B, SHA-256 `b008ddc8fd82966a68e7cdb3c9192fccb31825c0bfd0cc1ebe0b68a99c8d290c`.)*

---

## 2. Per-PCK Payload vs Header/Alignment Overhead

| PCK Name (Mount Order) | Disk Size (B) | Payload (MiB) | Overhead (MiB) | Entries | Primary Content |
|---|---:|---:|---:|---:|---|
| 1. `elsaidy_s6_base_imported.pck` | `470,776,164` | `447.09` | `1.88` | `16,025` | Core base textures, static models, monsters/NPCs, core audio |
| 2. `elsaidy_s6_jangan_world.pck` | `42,655,652` | `40.63` | `0.05` | `491` | Jangan heights/nav/env/statics/splat + tiles |
| 3. `elsaidy_s6_visual_recovery.pck` | `181,714,420` | `171.92` | `1.37` | `11,951` | Recovered UI, icons, characters/equip, FX, audio, statics |
| 4. `elsaidy_s6_phase8_integration.pck` | `151,617,736` | `144.12` | `0.48` | `4,279` | `fx2` (`2,086` files / `33.10 MiB`), sounds (`47.16 MiB`), UI HD (`hd_ui.json`) |
| 5. `elsaidy_s6_phase9_core_assets.pck` | `7,999,716` | `7.61` | `0.02` | `169` | 16 mounts/pets/mobs (`c_horse*`, `t_camel1`, `t_cow1`, `p_wolf_*`, `p_cat`, `p_goldpig`, `p_myowon`, `p_rabbit`, `archer*`), 4 landmarks, 13 space-named FX |
| 6. `elsaidy_s6_phase9_provinces.pck` | `183,640,580` | `175.02` | `0.11` | `1,368` | Donwhang, Hotan, Samarkand, Europe/Const (`heights`/`nav`/`env`/`statics`/`splat`/`water.json`/tile arrays/`1,335` minimap tiles) |

---

## 3. Compiled Asset Breakdown (`.godot/imported/` Across All 6 PCKs)

*(Includes the 46 overlapped entries; accurate measure of real GPU/audio/scene bytes shipped inside PCKs.)*

| Compiled Godot Extension | File Count | Total MiB | Meaning |
|---|---:|---:|---|
| `.ctex` | `10,179` | `501.33` | Compressed 2D textures (terrain, UI, icons, model diffuse, FX sprites) |
| `.scn` | `3,677` | `148.08` | Imported 3D scenes/meshes (buildings, items, characters, monsters, FX meshes) |
| `.oggvorbisstr` | `1,041` | `67.61` | Ogg Vorbis SFX / BGM streams |
| `.ctexarray` | `5` | `29.69` | 5 province `CompressedTexture2DArray` terrain tile atlases |
| `.fontdata` | `4` | `0.65` | Imported font atlases |
| `.sample` | `27` | `0.16` | Short WAV PCM SFX samples |

---

## 4. Category Inventory (Merged `v8` APK + 6 PCKs, Unique Paths)

*(Categorized via `.import` target resolution over `9,182` targets. Transparent caveat below for unattributed `.ctex`/`.scn`.)*

| Category | Unique Files | MiB | Bytes | Notes |
|---|---:|---:|---:|---|
| Imported (Textures/Meshes, unattributed) | `5,304` | `317.97` | `333,414,272` | `.ctex`/`.scn` whose source `.import` lived in `assets/models/`, `assets/items/`, or lacked prefix heuristic |
| Maps & Terrain | `3,502` | `261.65` | `274,359,775` | `zones/` (5 provinces), `terrain/`, `assets/map/`, `ctexarray`, minimaps |
| 3D Statics & Models | `9,102` | `108.02` | `113,262,191` | `assets/static/` (`1,356` `.glb`), `assets/models/` (`377` `.glb` incl. monsters/NPCs/mounts/drops/stalls!) |
| Skills & Effects | `5,885` | `89.00` | `93,323,374` | `assets/fx/` (`145` `.glb`, `665` `.json`, `446` img), `assets/fx2/` (`2,086` files), `assets/skills/` |
| Characters & Equipment | `1,787` | `70.77` | `74,204,580` | `assets/characters/` (`16` `.glb`), `assets/items/` (`426` `.glb`), `assets/items_eu/` (`368` per Phase 9 CSV) |
| Sounds & Music | `1,421` | `67.83` | `71,120,215` | `1,041` `.oggvorbisstr` + `27` `.sample` + `.import` refs (`monster`, `ca_mob`, `audio`, `music`) |
| Other | `2,242` | `63.61` | `66,699,275` | Misc `.glb`/`.ogg` at `assets/` root (`usk_*` skill sounds, `items_eu`, `sky`, `water`) |
| Quests & Game Data | `129` | `15.91` | `16,687,020` | `data/*.json` (mostly inside `v8` APK) |
| UI & Icons | `5,031` | `11.39` | `11,938,740` | `assets/ui/` (incl. `1,442` `assets/ui/hd/`), `assets/icons/`, `assets/fonts/`, `assets/changelog/`, `assets/charsel/` |
| Code / Shaders / Scenes | `451` | `3.54` | `3,717,182` | `.gdc`/`.gd.remap`, `.gdshader`, `.tscn` (inside `v8` APK) |
| Monsters & NPCs (explicitly prefixed paths only) | `23` | `0.00` | `3,736` | Most monster/NPC `.glb`s reside inside `assets/models/` (`377` `.glb.import`) and unattributed `.scn`/`.ctex` above — **do NOT misread `0.00 MiB` as missing monsters!** |
| **TOTAL (Unique Merged)** | **`34,877`** | **`1,009.68`** | **`1,058,730,360`** | Matches `v8` APK `assets/` + 6 PCKs after deduplicating `48` overlaps |

---

## 5. Exact Overlap & Conflict Audit (`46` PCK↔PCK + `2` APK↔PCK)

Because `early_tree.gd` and `boot.gd` mount packs with `replace_files = true`, **later packs silently overwrite earlier packs and the APK**.

### A. APK ↔ PCK Overlaps (CRITICAL — 2 Files)

#### 1. `data/hd_icons.json` — **CONFIRMED 13-ICON `@2x` DOWNGRADE (not a total wipeout)**
- **APK `v8`:** `170,203 B` (`1,791` keys), MD5 `5808c26faee6c579a0471f48856b6617`
  - Actual existence check against merged 6 PCKs + APK: **only `51` `@2x` PNGs exist** (`1,740` missing!).
- **Winner (`elsaidy_s6_visual_recovery.pck`):** `3,260 B` (`38` keys), MD5 `554ddaa0020d4ed543edbf3dc5a7504f`
  - Actual existence check: **`38 / 38` exist (`0` missing).**
  - `_doc`: `"Phase 7: unpopulated @2x/@4x entries removed so hd_ui.gd serves 1:1 res://assets/icons/<name>.png cleanly."`
- **Runtime behavior (`scripts/ui/hd_ui.gd`, L52–56):** Checks `_icons.get(name)` → if missing, falls back cleanly to `res://assets/icons/<name>.png`.
  - Of the `1,753` APK-only keys, **`1,479` exist as `1x` PNGs** and render normally.
  - **`274` keys lack both `@2x` and `1x` PNGs.**
  - **EXACT REAL REGRESSION:** **`13` mastery `@2x` icons DO exist inside our merged PCKs yet are masked/downgraded to `1x`** by `visual_recovery`'s trimmed `hd_icons.json`:
    1. `sro_mastery_bard` → `eu_bard@2x.png`
    2. `sro_mastery_bicheon` → `mastery_sword@2x.png`
    3. `sro_mastery_cleric` → `eu_cleric@2x.png`
    4. `sro_mastery_cold` → `mastery_cold@2x.png`
    5. `sro_mastery_fire` → `mastery_fire@2x.png`
    6. `sro_mastery_force` → `mastery_water@2x.png`
    7. `sro_mastery_heuksal` → `mastery_spear@2x.png`
    8. `sro_mastery_lightning` → `mastery_lightning@2x.png`
    9. `sro_mastery_pacheon` → `mastery_bow@2x.png`
    10. `sro_mastery_rogue` → `eu_rog@2x.png`
    11. `sro_mastery_warlock` → `eu_warlock@2x.png`
    12. `sro_mastery_warrior` → `eu_warrior@2x.png`
    13. `sro_mastery_wizard` → `eu_wizard@2x.png`

#### 2. `data/hd_ui.json` — **SCALE OVERRIDE (`0.5` → `1.0`) + 1 DROPPED KEY**
- **APK `v8`:** `68,503 B`, MD5 `d2810bbba853872d5cc373738d772914` — `395` keys (`394` exist; scales `{0.5: 334, 1.0: 59, 0.25: 2}`), `97` files (`97` exist; scales `{0.5: 88, 1.0: 9}`).
- **Intermediate (`elsaidy_s6_visual_recovery.pck`):** `66,121 B`, MD5 `ffdc369df6d926d0fe8b00243077e218`.
- **Winner (`elsaidy_s6_phase8_integration.pck`):** `66,389 B`, MD5 `99840baa862dfc68e1afbb2c7ffc4402` — `394` keys (`394` exist; **all `scale: 1.0`**), `97` files (`97` exist; **all `scale: 1.0`**).
- **Exact difference:** Intentionally resets scale to `1.0` ("no half-size bug" per `_doc`), **but drops exactly 1 key: `qpt/slot`**. *(Verify visually before ever altering `scale` — do NOT blind-revert to APK's `0.5`!)*

### B. PCK ↔ PCK Overlaps (`46` Total: `44` Different MD5, `2` Identical MD5)

| Earlier PCK → Later (Winning) PCK | Identical MD5 | Different MD5 | Key Affected Files |
|---|---:|---:|---|
| `base_imported` → `phase8_integration` | 0 | 1 | `assets/map/dungeon/mm_dungeonfloor.webp.import` |
| `base_imported` → `visual_recovery` | 1 | 5 | `system_item_elixir.json` (same); `n-light-02red.png.import`, `jade.png.import`, `mm_sign_unique.png.import`, `tw_hp.png.import`, `tw_hp_npc.png.import` |
| `jangan_world` → `visual_recovery` | 0 | 10 | 10 minimap/worldmap UI icon `.import` files (`map_icon_tel01`, `mm_map_button`, `mm_sign_*`, `wmap_sign_location`) |
| `visual_recovery` → `phase8_integration` | 1 | 10 | `tw_job_trader_hd.ctex` (same); **`ranking.png` (`4,662B` `$` strip → `512B` red `!`), `alchemy.png` (`2,316B` → `1,538B`), `job.png` (`342B` → `340B`)**, `icon_disable@2x.png`, `data/hd_ui.json`, plus `.import` metadata |
| `visual_recovery` → `phase9_core_assets` | 0 | 18 | 5 space-named `summons_*.glb` `.scn` + `.import` files (10 entries, virtually identical 1–4 B diff) + 8 space-named FX texture `.import` files (`jilpung all`, `line oura sb_01..03`, `spin water-light-01..04`) |

*(Notable known visual impact from Phase 12: `phase8_integration` overwrites `visual_recovery`'s `ranking.png` — `4,662 B` vs `512 B`, a different icon asset!)*

---

## 6. Known Missing Static `res://` References (Cross-Reference)

From the Phase 12 script scan (not re-run in Phase 14; referenced for completeness): `27` static `res://` paths missing across scripts, including `shortsword_*@2x.png` in `pvp_cape.gd` (safely guarded in `v8`), `buff_families.json`, `jangan_lightmap_statics.json`, `name_mark.png`, `hit_flash.png`, `icon_edge_rare_hd2x.png`, `parchment_t0..2.png`, and `whispers_window.gd`.
