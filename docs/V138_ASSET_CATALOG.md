# JOBSRO — Complete Original PK2 Asset Catalog

> **Last Verified:** 2026-12-31 · **Repos:** Server `3a78227` · Android `6090600` · Releases `7939571` · **OpenSRO Ref:** `621bf13` (AGPL-3.0-or-later, read-only) · **Client:** APK v11 (0.11.0, versionCode=11, org.elsaidy.sro.jobsro.test, PROTO=10)


> **Naming Note:** Filename matches the Phase 34 deliverable (`V138_ASSET_CATALOG.md`). Actual source archives on VPS are **vSRO 1.188** (`5` PK2 archives, `86657` ledger records, indexed `2026-12-26T10:08:51Z`). **No proprietary Joymax assets are uploaded to GitHub.** Safe machine-readable manifest: [data/v138_asset_manifest.json](data/v138_asset_manifest.json).

## 1. Discovered Original PK2 Archives (`/opt/sro-mobile/pc-client/VSRO_Client/`)
| Archive | Size | Ledger Entries |
| --- | --- | --- |
| `Data.pk2` | `2037.6 MiB` | `49467` |
| `Map.pk2` | `885.98 MiB` | `14354` |
| `Media.pk2` | `698.17 MiB` | `19499` |
| `Music.pk2` | `59.26 MiB` | `45` |
| `Particles.pk2` | `77.37 MiB` | `3292` |
| **Total** | **`3.67 GiB`** | **`86657`** |

*(No additional `.pk2` archives discovered in `/opt/sro-mobile/pc-client/VSRO_Client/`.)*

## 2. Asset Ledger Status Totals (`jobsro_asset_ledger.csv`)
| Status | Files | Meaning |
| --- | --- | --- |
| `EXTRACTED_NEEDS_CONVERSION_OR_FORMAT_UNSUPPORTED` | **`57,980`** | Raw `.ddj/.bmt/.bms/.bsr/.bsk/.ban/.efp` requiring conversion or verified compatibility |
| `EXTRACTED_DATA_OFFLINE_COMPILED` | **`15,684`** | Compiled offline into JSON/bin tables (maps, navmesh, textdata) |
| `INTEGRATED_CONVERTED_STEM` | **`8,067`** | Converted and packaged inside the `11` live Godot PCKs |
| `NOT_INTEGRATED_IN_GODOT` | **`4,926`** | Extracted on disk, not yet packaged inside live PCKs |

## 3. Catalog Grouped by Category (10 Required Groups + Other Tables)
| Group | Files | Raw Size | Top Formats | Conversion Status Breakdown |
| --- | --- | --- | --- | --- |
| `01_characters_body_hair` | `193` | `5.25 MiB` | `.bms` (124), `.bsr` (54), `.cpd` (9), `.bsk` (6) | NOT_INTEGRATED_IN_GODOT: `9`, EXTRACTED_NEEDS_CONVERSION_OR_FORMAT_UNSUPPORTED: `184` |
| `02_equipment_weapons_armor` | `3262` | `22.37 MiB` | `.bsr` (1574), `.bms` (1434), `.bsk` (254) | EXTRACTED_NEEDS_CONVERSION_OR_FORMAT_UNSUPPORTED: `2879`, INTEGRATED_CONVERTED_STEM: `383` |
| `03_avatar_devil_pet_mount` | `907` | `13.65 MiB` | `.bms` (470), `.bsr` (408), `.bsk` (27), `.txt` (2) | EXTRACTED_DATA_OFFLINE_COMPILED: `2`, EXTRACTED_NEEDS_CONVERSION_OR_FORMAT_UNSUPPORTED: `888`, INTEGRATED_CONVERTED_STEM: `17` |
| `04_npcs_monsters` | `2754` | `33.89 MiB` | `.bms` (1847), `.bsr` (531), `.bsk` (375), `.cpd` (1) | EXTRACTED_NEEDS_CONVERSION_OR_FORMAT_UNSUPPORTED: `2219`, INTEGRATED_CONVERTED_STEM: `534`, NOT_INTEGRATED_IN_GODOT: `1` |
| `05_maps_terrain_env` | `14354` | `882.98 MiB` | `.m` (3442), `.o` (3442), `.t` (3432), `.o2` (3300), `.ddj` (724), `.ifo` (7) | EXTRACTED_DATA_OFFLINE_COMPILED: `10183`, NOT_INTEGRATED_IN_GODOT: `3447`, INTEGRATED_CONVERTED_STEM: `72`, EXTRACTED_NEEDS_CONVERSION_OR_FORMAT_UNSUPPORTED: `652` |
| `06_textures_materials` | `17421` | `748.75 MiB` | `.ddj` (14285), `.bmt` (3131), `.tga` (2), `.bms` (2), `.bsk` (1) | EXTRACTED_NEEDS_CONVERSION_OR_FORMAT_UNSUPPORTED: `16554`, INTEGRATED_CONVERTED_STEM: `866`, NOT_INTEGRATED_IN_GODOT: `1` |
| `07_animations` | `3596` | `136.44 MiB` | `.ban` (3563), `.bms` (30), `.bsk` (3) | EXTRACTED_NEEDS_CONVERSION_OR_FORMAT_UNSUPPORTED: `3534`, INTEGRATED_CONVERTED_STEM: `62` |
| `08_fx_particles` | `3382` | `87.21 MiB` | `.efp` (2086), `.ddj` (942), `.bms` (237), `.ban` (103), `.txt` (9), `.c` (2) | EXTRACTED_NEEDS_CONVERSION_OR_FORMAT_UNSUPPORTED: `755`, INTEGRATED_CONVERTED_STEM: `2616`, NOT_INTEGRATED_IN_GODOT: `2`, EXTRACTED_DATA_OFFLINE_COMPILED: `9` |
| `09_ui_icons_fonts` | `16765` | `395.99 MiB` | `.ddj` (16712), `.dat` (45), `.ttf` (3), `.tga` (2), `.txt` (2), `(none)` (1) | NOT_INTEGRATED_IN_GODOT: `50`, EXTRACTED_NEEDS_CONVERSION_OR_FORMAT_UNSUPPORTED: `14358`, INTEGRATED_CONVERTED_STEM: `2355`, EXTRACTED_DATA_OFFLINE_COMPILED: `2` |
| `10_audio_music` | `2204` | `222.97 MiB` | `.wav` (2159), `.ogg` (45) | INTEGRATED_CONVERTED_STEM: `1033`, NOT_INTEGRATED_IN_GODOT: `1171` |
| `other_data_tables` | `21819` | `1163.55 MiB` | `.bms` (12942), `.nvm` (5040), `.bsr` (2996), `.txt` (425), `.bsk` (144), `.dat` (79) | EXTRACTED_DATA_OFFLINE_COMPILED: `5488`, INTEGRATED_CONVERTED_STEM: `129`, NOT_INTEGRATED_IN_GODOT: `245`, EXTRACTED_NEEDS_CONVERSION_OR_FORMAT_UNSUPPORTED: `15957` |

## 4. Largest Internal Directories (Top 15 by Size)
| Archive : Directory | Files | Raw Size |
| --- | --- | --- |
| `Data.pk2:prim/mtrl` | `11018` | `599.87 MiB` |
| `Data.pk2:prim/mesh` | `16791` | `355.52 MiB` |
| `Media.pk2:server_dep/silkroad` | `161` | `184.12 MiB` |
| `Data.pk2:prim/snd` | `2159` | `165.68 MiB` |
| `Data.pk2:prim/ani` | `3595` | `136.5 MiB` |
| `Data.pk2:prim/lightmap` | `4215` | `70.41 MiB` |
| `Media.pk2:interface/loading` | `55` | `61.23 MiB` |
| `Media.pk2:interface/worldmap` | `5063` | `57.73 MiB` |
| `Media.pk2:minimap_d/jinsi` | `1748` | `54.87 MiB` |
| `Media.pk2:interface/mall` | `180` | `28.56 MiB` |
| `Data.pk2:navmesh/ainavdata_32773.dat` | `1` | `20.36 MiB` |
| `Data.pk2:navmesh/ainavdata_32775.dat` | `1` | `17.24 MiB` |
| `Media.pk2:interface/event` | `186` | `16.41 MiB` |
| `Media.pk2:interface/outer` | `130` | `15.89 MiB` |
| `Media.pk2:interface/image` | `43` | `10.68 MiB` |

## 5. Physical In-Game Verification
- Verified on `SM-A165F` (`APK v9`): Jangan terrain/buildings, player/pet models, inventory icons, `jangan_field` music (`31–34 FPS`, `1.70 GB` PSS).
- **Not yet verified on phone:** `login_roc` pack (`v11`), `PK/Karma` UI (`v10/v11`), `return_confirm` (`v11`), `ctf`/`sook_ctf`/`survival_colosseum` full matches.
