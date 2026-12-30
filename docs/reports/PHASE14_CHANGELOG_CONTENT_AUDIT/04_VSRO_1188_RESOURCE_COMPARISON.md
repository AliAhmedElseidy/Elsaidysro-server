# Phase 14 — Report 04: Three-Way Resource Comparison (Mobile vs PC 1.1.4 vs vSRO 1.188 PK2)

**Audit Mode:** STRICT READ-ONLY  
**Date of Audit:** 2026-12-30  
**Sources Directly Inspected:**
1. **Mobile (`v8` APK + 6 Live PCKs):** `34,877` unique paths (`1,009.68 MiB` payload; `1,074,022,179 B` downloaded disk footprint)
2. **Windows PC (`JOBSRO-PC-1.1.4/JOBSRO.pck`):** `35,212` entries (`1,238.68 MiB` payload; `1,302,817,120 B` disk; `GDPC` v4, Godot `4.7.2`, `_custom_features=jobsro_pc`, `application/config/name="JOB SRO NATIVE TRIAL"`)
3. **Raw vSRO 1.188 (`/opt/sro-mobile/extracted_pk2/`):** `106,433` files (`4,522,490,684 B` ≈ `4.21 GiB`)

**Confidence Level:** HIGH

---

## 1. Raw vSRO 1.188 Archive Breakdown (`/opt/sro-mobile/extracted_pk2/`)

| Archive Folder | File Count | Size (MiB) | Exact Bytes | Dominant Extensions & Contents |
|---|---:|---:|---:|---|
| `Data` | `49,467` | `2,027.64` | `2,126,129,628` | `.bms` (`16,853`), `.ddj` (`12,163`), `.bsr` (`5,563`), `.nvm` (`5,040`), `.ban` (`3,564`), `.bmt` (`3,133`), `.wav` (`2,159`), `.bsk` (`810`), `.cpd` (`70`). `prim` `1.33 GiB`, `navmesh` `681.75 MiB`. |
| `Media` | `38,407` | `1,244.02` | `1,304,453,630` | `.png` (`18,908`), `.ddj` (`18,908` raw duplicates!), `.txt` (`435`), `.dat` (`106`), `.2dt` (`42`), `.ttf` (`3`). `minimap` `541.52 MiB`, `interface` `338.32 MiB`, `server_dep` `184.12 MiB`, `minimap_d` `126.93 MiB`, `icon` `23.53 MiB`, `icon64` `8.78 MiB`. |
| `Map` | `14,354` | `882.98` | `925,876,557` | `.o` (`3,442`), `.m` (`3,442`), `.t` (`3,432` baked lightmaps!), `.o2` (`3,300`), `.ddj` (`724`), `.ifo` (`7`), `.mfo` (`2`). `tile2d` `106.97 MiB`. |
| `Particles` | `4,160` | `101.05` | `105,960,964` | `.efp` (`2,086`), `.ddj` (`868`), `.png` (`868` converted!), `.bms` (`233`), `.ban` (`102`), `.bsk` (`1`). `textures` `67.04 MiB`, `monster` `11.55 MiB`, `skill` `10.98 MiB`. |
| `Music` | `45` | `57.29` | `60,069,905` | `.ogg` (`45` original soundtrack tracks). |
| **TOTAL** | **`106,433`** | **`4,312.98`** | **`4,522,490,684`** | *(Includes both raw `.ddj` and converted `.png` copies in `Media` & `Particles`!)* |

---

## 2. Mobile (`v8` + 6 PCKs) vs Windows PC (`JOBSRO-PC-1.1.4`)

| Metric | PC (`JOBSRO.pck`) | Mobile (`v8` APK + 6 PCKs) | Delta / Overlap |
|---|---:|---:|---|
| Total Paths | `35,212` | `34,877` | `21,560` common (`2,567` identical MD5, `18,993` diff MD5 — expected due to re-import/ASTC vs desktop/script edits) |
| Total Payload | `1,238.68 MiB` | `1,009.68 MiB` | Mobile is **`229.00 MiB` smaller** |
| PC-Only Paths | `13,652` (`844.63 MiB`) | — | Mostly desktop-format `.godot/imported` (`10,027` / `794.34 MiB`) + missing zones/assets below |
| Mobile-Only Paths | — | `13,317` (`619.30 MiB`) | Re-imported mobile `.godot/imported` (`8,977` / `576.85 MiB`) + **`assets/fx2` (`2,086` / `33.10 MiB`)** + mobile UI/boot scripts |
| Zones Present | **8** | **5** | Missing 3 event/arena zones in mobile (see below) |

### Exact PC-Only Zones & Files Missing from Mobile `zones/`

1. **3 Missing Event/Arena Zones (`2.29 MiB` total):**
   - `zones/ctf/` (`7` files, `1.69 MiB`: `heights`, `nav`, `env`, `statics`, `splat`, `move.json`, `water.json`)
   - `zones/survival_colosseum/` (`7` files, `0.52 MiB`)
   - `zones/sook_ctf/` (`7` files, `0.08 MiB`)
2. **10 Missing Files Inside the 5 Existing Provinces (`34.69 MiB` total!):**
   - **`move.json` + `nav_p8.bin`** are present in PC for **all 5 provinces** and **missing in Mobile** for **all 5 provinces**:
     - `donwhang`: `move.json` (`19,213 B`), `nav_p8.bin` (`8,068,248 B`)
     - `europe`: `move.json` (`32,060 B`), `nav_p8.bin` (`7,688,552 B`)
     - `hotan`: `move.json` (`31,043 B`), `nav_p8.bin` (`7,492,040 B`)
     - `jangan`: `move.json` (`18,298 B`), `nav_p8.bin` (`6,960,072 B`)
     - `samarkand`: `move.json` (`59,354 B`), `nav_p8.bin` (`6,010,472 B`)
   - **Impact note (MEDIUM confidence):** Likely pathing/navigation upgrades from Phase 8 on PC (`nav_p8.bin`), explaining why river/bridge/cliff checks or auto-walk on mobile may lag PC parity unless verified against client scripts.

### Key PC-Only `assets/` Subdirectories (Not Present in Mobile PCKs)

| PC-Only Prefix | Files (incl. `.import`) | Size (MiB) | Significance |
|---|---:|---:|---|
| `assets/ui/hd` | `1,421` (`1,765` total PC vs `1,442` mobile) | `0.28` (+ `.ctex`) | Explains why **`1,740` of `1,791` entries** in APK `hd_icons.json` point to missing `@2x` textures! |
| `assets/audio/vsro` | `687` | `0.12` (+ `.oggvorbisstr`) | Additional authentic vSRO SFX |
| `assets/map/detail` | `390` | `8.47` | High-detail map tiles (also `1,716` unintegrated files in `app/client/assets/map` per Phase 9 CSV) |
| `assets/ui/orig` | `141` | `0.04` (+ `.ctex`) | Additional original UI textures |
| `assets/characters/presets` | `108` | `0.03` (+ `.scn`/`.ctex`) | Character presets |
| `assets/fx/effects` | `98` | `4.15` | Additional FX JSON definitions |
| `assets/event/sook` | `83` | `0.02` (+ `.scn`/`.ctex`) | SOOK / CTF event props |
| `assets/town_life/anim` | `82` | `0.02` (+ `.scn`) | Animated ambient town NPC/life clips |
| `assets/items/avatars` | `49` | `0.01` (+ `.scn`/`.ctex`) | Extra avatar models/icons |
| `assets/ui/login` / `mall` / `pvp` / `screens` | `112` | `0.03` (+ `.ctex`) | Extra UI artwork |
| `assets/models/ctf` | `23` | `0.01` (+ `.scn`) | CTF arena models |
| `assets/anims/loco` + `mobs` | `36` | `0.01` | Extra locomotion & mob animations |
| `assets/characters/hwan_hair_{man,woman}` | `6` | `0.00` (+ `.scn`) | Berserk hair meshes |

*(Note: `PC` `assets/ui/hd` `.png.import` totals `1,765`, while Mobile has `1,442` — meaning `323` HD UI textures are missing or renamed relative to PC; `.godot/imported` contains the bulk of actual image bytes.)*

### Category Comparison (PC vs Mobile, `.import`-Resolved)

| Category | PC `JOBSRO.pck` (MiB) | Mobile `v8 + 6 PCKs` (MiB) | Note |
|---|---:|---:|---|
| Maps & Terrain | `373.81` | `261.65` | Mobile omits `nav_p8.bin` (`34.5 MiB`), 3 event zones, and `map/detail` |
| UI & Icons | `39.01` | `11.39` | Mobile omits desktop-scale `@2x` icon packs (see `hd_icons.json`) |
| Skills & Effects | `52.20` | `89.00` | Mobile **exceeds** PC due to `assets/fx2` (`33.10 MiB`, `2,086` files) |
| Sounds & Music | `30.12` | `67.83` | Mobile **exceeds** PC due to `phase8_integration` audio (`47.16 MiB`) |
| Characters & Equipment | `19.56` | `70.77` | Mobile includes `items` + `items_eu` + higher-res imported character scenes |
| Quests & Game Data | `9.50` | `15.91` | Mobile APK holds extra converted JSON data tables |
| 3D Statics & Models | `112.41` | `108.02` | Very close parity (`1,356` statics + `377` models) |
| Unattributed Imported (`.ctex`/`.scn`) | `593.70` | `317.97` | Desktop vs mobile texture compression & resolution |

---

## 3. What Was Transferred vs Still Untransferred from vSRO 1.188 (`extracted_pk2/`)

*(Cross-referenced with `/opt/JOBSRO_STAGING/phase9/reports/JOBSRO_PHASE9_ASSET_COVERAGE.csv` — do NOT blindly import raw PK2 files!)*

### Well-Covered
- **5 core provinces** (`jangan`, `donwhang`, `hotan`, `samarkand`, `europe`): terrain heights, nav, env, statics, splat, water, tile arrays, and `1,335` minimap tiles (`zoneReady` in `manifest.json`).
- **Core playable characters, equipment, FX, and icons:** `16` character GLBs (`100%` of `app/client/assets/characters`), `426` CH + `368` EU item GLBs (`100%` of web client's `items`/`items_eu`), `1,561` 1× icons (`99.94%`), `976` skill entries (`100%`), `1,207/1,220` FX (`98.93%`), `13/15` music tracks (`86.67%`).

### Verified Untransferred / Missing Gaps from vSRO 1.188
1. **Terrain baked lightmaps (`Map/*/*.t`):** `3,432` original baked lightmap files in `extracted_pk2/Map/`. Only `1` converted lightmap (`97_168.jpg`, Jangan South Gate) exists in `app/client/assets/lightmaps/` and **0%** are integrated into the Godot mobile PCKs.
2. **Original `.ban` animations (`3,564` in `Data/` + `102` in `Particles/`):** Only `3` raw files in `app/client/assets/anims/` (`100%` of those 3 imported), while PC `JOBSRO.pck` has `36` extra `loco`/`mobs` animation files not in mobile.
3. **Unconverted Music (`45` `.ogg` / `57.29 MiB` in `extracted_pk2/Music/`):** Only `13` tracks live in mobile PCKs (`v36b_jangan_field.ogg` & `v36b_jangan_town.ogg` skipped from `app/client/assets/music/`; `30+` other tracks in `Music/` never brought over).
4. **Raw SFX (`2,159` `.wav` in `extracted_pk2/Data/`):** Mobile has `1,041` `.oggvorbisstr` + `27` `.sample` (`app/client/assets/sounds/` has `735` unintegrated files per Phase 9 CSV, and PC has `687` extra `audio/vsro` entries).
5. **High-res UI & Minimap detail:** `extracted_pk2/Media/interface/` (`15,570` files incl. `.png`+`.ddj`), `minimap` (`8,964` files), `minimap_d` (`4,240` dungeon minimaps); `app/client/assets/map/` has `1,716` unintegrated files (`map/detail/*.webp`), and `app/client/assets/ui/` has `459` unintegrated files.
6. **Cap 120 / Special Zones / Dungeons:** `extracted_pk2/Map/` covers the full vSRO world (`3,442` sectors, beyond Cap 80's 5 provinces), while `extracted_pk2/Data/dungeon/` (`22` files) and `15` special/event zones (referenced in prior Phase 9 audit) are not converted for mobile; Cap 80 target deliberately excludes Taklamakan/Alexandria/Jupiter/Roc/etc. until explicitly approved.
7. **22+ raw `.glb` models in `app/client/assets/models/`** (`1,645/2,004` unintegrated in Phase 9 CSV — mostly Unity-side or extra NPCs/props; `16` key mounts/pets/mobs were recovered in `phase9_core_assets.pck`).
8. **Warning against blind import:** `extracted_pk2/` contains duplicate `.ddj`+`.png` pairs (`18,908` each in `Media/`, `868` each in `Particles/`), proprietary Joymax formats (`.bms`/`.bsr`/`.bsk`/`.ban`/`.nvm`/`.efp`), and Cap 120/unused content that would bloat Android RAM/VRAM and break the preserved JOBSRO visual baseline. **Every future import must be selective, converted, ASTC/mobile-compressed, and measured on `SM-A165F`.**
