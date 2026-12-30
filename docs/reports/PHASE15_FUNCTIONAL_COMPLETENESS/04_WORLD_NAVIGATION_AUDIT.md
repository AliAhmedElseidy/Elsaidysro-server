# Phase 15 — Report 04: World & Navigation Audit

**Audit Mode:** STRICT READ-ONLY (zero PC files imported, zero zone files changed)  
**Date:** 2026-12-30  
**Scope:** Exact tracing of `nav_p8.bin`, `move.json`, `nav.bin`, `heights.bin`, `water.json`, `env.bin`, `statics.json`, `splat.bin`, and pathfinding across all **5 provinces**.  
**Confidence Level:** HIGH

---

## 1. Definitive Answers: What Does Mobile Actually Use?

| File | Present in Mobile 6 PCKs? | Present in PC `JOBSRO.pck`? | Client Loader Behavior (`client_p12/scripts/`) | Server Behavior (`app/server/`) |
|---|---|---|---|---|
| **`nav.bin`** | **YES (5/5 provinces)** | Yes (5/5) | **ACTIVELY USED** via `nav.gd:1287` fallback when `nav_p8.bin` is missing! | **ACTIVELY USED** (`nav.js:57`, `gen_navbin_duvar.mjs` v1 embedded W5 derived walls; loaded `6,105–64,299` triangles per province!) |
| **`nav_p8.bin`** | **NO (0/5 provinces)** | Yes (`34.5 MiB` across 5 provinces) | `main.gd:285` sets `_nav_new.p24f_dev = true`, so `nav.gd:1284–1286` **checks for `nav_p8.bin` first**, misses, and silently falls back to `nav.bin`! | **NOT USED** (`nav.js` reads `nav.bin` only) |
| **`move.json`** | **NO (0/5 provinces)** | Yes (`160 KB` across 5 provinces) | `nav.gd:148` calls `_load_move_cfg(zone_dir + "/move.json")`; **`L165–166` silently returns if missing!** Leaves `radius=0.5`, `slope_up/down=SLOPE_DEFAULT`, **`_water` EMPTY**, **`_water_class` EMPTY**, **`_ovr` (`slope_overrides`) EMPTY**, **`_protect` EMPTY**! | Server reads equivalent data from **`server/world.json`** (`water=140/70/124/139/68`, `slopeOverrides`: `europe=2`, `hotan=1`)! |
| **`heights.bin`** | **YES (5/5)** | Yes | Loaded by `terrain.gd:54` and passed to `nav.gd:150–156` (`HeightsRef`) | Loaded by `terrain.js` (`bolge.js`) |
| **`env.bin`** | **YES (5/5)** | Yes | Loaded by `env_controller.gd:164,187` | — |
| **`splat.bin`** | **YES (5/5)** | Yes | Loaded by `terrain.gd:68` & `sro_audio.gd:744` (surface footsteps) | — |
| **`statics.json`** | **YES (5/5)** | Yes | Loaded by `statics.gd:72` | Used only by offline tool `gen_statik_carpisma.mjs` |
| **`water.json`** | **YES (5/5)** | Yes | Loaded by `water.gd` via `main.gd:272` (**visual water rendering only — NOT collision!**) | Server uses `world.json.water` |
| **`height_fix.json`** | Unknown/optional | Not listed in PC diff | `nav.gd:1300` silently returns if missing | — |

---

## 2. Actual Pathfinding Implementation (Both Client & Server)

- **Client (`client_p12/scripts/nav.gd`):** **NO A* / BFS / NavMesh graph pathfinding exists inside `nav.gd`!**
  - Movement uses **`move_circle_xz(fx, fz, tx, tz, max_dist, y, r)` (`L1108`)** — direct-line stepping with circle-vs-OBB/circle blockers (`_query`), surface-triangle height sampling (`_sample_y_seed`), slope clamping, and water-floor rejection (`if has_water and ny < water_floor(...)` at `L1120` & `L1212`).
  - **CRITICAL CONSEQUENCE OF MISSING `move.json`:** Because `_load_move_cfg()` returns early at `nav.gd:165–166`, **`has_water` (`_water_class.size() > 0` at `L1113`) is ALWAYS `false` on mobile!** The client lets players visually walk into deep water or across `europe`/`hotan` slope overrides until the **server** rejects/snaps them back!
- **Server (`app/server/nav.js` + `server.js:3144` + `gezinme.js`):**
  - Loads `nav.bin` (with embedded W5 derived walls, `TUREV_SURUM = 1`, `nav.js:72,249`) + `world.json` water rectangles + `slopeOverrides` (`bolge.js` + `sunucu` log).
  - Monster idle wander (`gezinme.js:149`) calls `nav.js` with `Y` seed so monsters on elevated platforms stay on their deck.
  - **Note on `gates`:** All 5 provinces have **`gates: []`** in `server/world.json` (`bolge.js:58–63`). Inter-province travel works **exclusively via teleporter NPCs** (`35` teleporters loaded), NOT walk-in portal gates.

---

## 3. Five-Province Readiness Table

| Province (`server/world.json`) | Bounds (`X`, `Z`) | Spawn `(x, z, y)` | Server `nav.bin` Triangles | Server `water` / `slopeOverrides` | Mobile `move.json` | Mobile `nav_p8.bin` | Real `SM-A165F` Visited | Status |
|---|---|---|---:|---|---|---|---|---|
| `jangan_province` | `5760..11520`, `-864..3168` | `(9649.35, 1645.35, auto)` | `14,754` | `140` / `0` | **MISSING** | **MISSING** | **Yes** (`Reports #1–3, #6–8`) | `PARTIALLY_WORKING` |
| `donwhang_province` | `2016..7776`, `-1152..4320` | `(5327.55, 3106.2, -12)` | `6,105` | `70` / `0` | **MISSING** | **MISSING** | **No** | `PARTIALLY_WORKING` |
| `europe_province` | `-19296..-15264`, `864..5472` | `(-15985.5, 3904.5, 12.6)` | `64,299` | `124` / **`2`** | **MISSING** | **MISSING** | **No** | `PARTIALLY_WORKING` |
| `hotan_province` | `-4320..2304`, `-2304..4032` | `(170.7, 22.95, 37.5)` | `11,157` | `139` / **`1`** | **MISSING** | **MISSING** | **Yes** (`Reports #5, #6`) | `PARTIALLY_WORKING` |
| `samarkand_province` | `-13536..-4032`, `1152..4896` | `(-7735.5, 4245.15, 27)` | `28,520` | `68` / `0` | **MISSING** | **MISSING** | **Yes** (`Report #4`) | `PARTIALLY_WORKING` |

*(Client `data/zones.json` also lists **15 extra arena/hideout/lobby zones** — `ctf_arena`, `sook_ctf`, `survival_colosseum`, `arena_score_8`, `arena_1v1`, `battle_arena_random`, `styria_clash`, `thief_village`, `zealot_hideout`, `kalia_hideout`, `guild_boss_room`, `login_roc`, `charsel_select`, `charsel_create_ch`, `charsel_create_eu` — none of which exist in `server/world.json`.)*
- **Note on `login_roc`:** `main.gd:8569` checks `FileAccess.file_exists("res://zones/login_roc/heights.bin")` (absent on mobile → fallback sky/camera mode).
- **Do NOT blindly import `nav_p8.bin`:** First check whether `server/nav.js` and `client/nav.bin` share exact W5 blocker parity — importing PC `nav_p8.bin` onto client *without* updating server `nav.js` would create **new wall desyncs**! Conversely, generating/exporting matching **`move.json`** directly from `server/world.json` eliminates the water/slope client-server desync cleanly with zero bloat (`~160 KB` total across 5 provinces)!
